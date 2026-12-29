import Peer from 'peerjs';

function sanitizeId(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'chandil';
}

function simpleHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export const SLOT_COLORS = ['#f59e0b', '#ec4899', '#38bdf8', '#22c55e', '#a855f7'];

export class MultiplayerManager {
  constructor() {
    this.peer = null;
    this.conn = null; // Guest -> Host reliable
    this.stateConn = null; // Guest -> Host unreliable
    this.peers = new Map(); // Host: peerId -> { peerId, slot, conn, stateConn, char, name, lastSeq, lastRecvAt, latestState }
    this.mode = 'solo'; // 'host' | 'join' | 'solo'
    this.roomMode = 'couple'; // 'couple' | 'squad'
    this.maxPlayers = 2;
    this.localSlot = 0;
    this.roomCode = 'COUPLE05';
    this.pin = '0505';
    this.connected = false;
    this.onStatusChange = null;
    this.onMessage = null;
    this.sendTimer = 0;
    this.relayTimer = 0;
    this.sendSeq = 0;
    this.lastRemoteSeq = -1;
    this.pingMs = null;
    this.serverTimeOffset = 0;
    this.lastRecvAt = 0;
    this.retryCount = 0;
    this.maxRetries = 5;
    this._pingTimer = null;
    this._retryTimer = null;
    this._lastStateSig = '';
    this._idleSkip = 0;
    this._localState = null;
    this._clientId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this._destroyed = false;
  }

  getSyncedTimeMs() {
    return Date.now() + this.serverTimeOffset;
  }

  getSyncedTimeSec() {
    return this.getSyncedTimeMs() * 0.001;
  }

  getPeerCount() {
    if (this.mode === 'host') return 1 + this.peers.size;
    if (this.mode === 'join' && this.connected) return 2;
    return 1;
  }

  validateCredentials(roomCode, pin) {
    const cleanCode = String(roomCode || '').trim();
    const cleanPin = String(pin || '').trim();
    if (!/^[a-zA-Z0-9_-]{3,16}$/.test(cleanCode)) {
      return { ok: false, error: 'Room Code must be 3-16 letters or digits.' };
    }
    if (cleanPin.length < 3 || cleanPin.length > 12) {
      return { ok: false, error: 'Secret PIN must be 3-12 characters.' };
    }
    return { ok: true, roomCode: cleanCode.toUpperCase(), pin: cleanPin };
  }

  getHostPeerId(roomCode, pin) {
    return `chandil_${sanitizeId(roomCode)}_${simpleHash(`${roomCode}:${pin}`)}`;
  }

  start({ mode, roomMode = 'couple', maxPlayers = 2, roomCode, pin, localChar, playerName }, onStatusChange, onMessage) {
    this.destroy();
    this._destroyed = false;
    this.mode = mode;
    this.roomMode = roomMode === 'squad' ? 'squad' : 'couple';
    this.maxPlayers = this.roomMode === 'squad' ? Math.max(2, Math.min(5, Number(maxPlayers) || 5)) : 2;
    this.localSlot = mode === 'host' ? 0 : 1;
    this.localChar = localChar;
    this.playerName = playerName || '';
    this.onStatusChange = onStatusChange;
    this.onMessage = onMessage;
    this.sendSeq = 0;
    this.lastRemoteSeq = -1;
    this.pingMs = null;
    this.serverTimeOffset = 0;
    this.retryCount = 0;
    this._lastStateSig = '';
    this._localState = null;

    if (mode === 'solo') {
      this.connected = false;
      this.emitStatus('offline', 'SOLO + AI PARTNER');
      return;
    }

    const valid = this.validateCredentials(roomCode || 'COUPLE05', pin || '0505');
    if (!valid.ok) {
      this.emitStatus('error', `${valid.error} (Switched to Solo fallback)`);
      return;
    }
    this.roomCode = valid.roomCode;
    this.pin = valid.pin;

    const iceConfig = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
      ],
    };

    const hostId = this.getHostPeerId(this.roomCode, this.pin);

    if (mode === 'host') {
      this.emitStatus('waiting', `Room "${this.roomCode}" ready — waiting for players (1/${this.maxPlayers})...`);
      this.peer = new Peer(hostId, { config: iceConfig });

      this.peer.on('open', () => {
        this.emitStatus('waiting', `Room "${this.roomCode}" open (1/${this.maxPlayers}) — share Code & PIN.`);
      });

      this.peer.on('connection', (conn) => {
        if (conn.metadata?.channel === 'state') {
          if (conn.metadata?.pin !== this.pin) {
            try { conn.close(); } catch (_) {}
            return;
          }
          this._attachHostStateChannel(conn);
          return;
        }
        this._attachHostReliableChannel(conn);
      });

      this.peer.on('disconnected', () => {
        if (this._destroyed) return;
        this.emitStatus('waiting', 'Signaling reconnecting...');
        this._scheduleReconnect(hostId);
      });

      this.peer.on('error', (err) => {
        if (err.type === 'unavailable-id') {
          this.emitStatus('error', `Room "${this.roomCode}" is already hosted! Switch to Join Room or use another code.`);
        } else {
          this.emitStatus('error', `Network error (${err.type || err.message}).`);
        }
      });
    } else if (mode === 'join') {
      this.emitStatus('waiting', `Connecting to room "${this.roomCode}"...`);
      const guestId = `${hostId}_g_${Math.random().toString(36).slice(2, 8)}`;
      this.peer = new Peer(guestId, { config: iceConfig });

      this.peer.on('open', () => {
        this._dialHost(hostId);
      });

      this.peer.on('disconnected', () => {
        if (this._destroyed) return;
        this._scheduleReconnect(hostId);
      });

      this.peer.on('error', (err) => {
        if (err.type === 'peer-unavailable' && this.retryCount < this.maxRetries) {
          this._scheduleReconnect(hostId);
          return;
        }
        this.emitStatus('error', `Could not reach room (${err.type || err.message}). Check Code & PIN or host status.`);
      });
    }
  }

  _allocateFreeSlot() {
    const used = new Set([0]);
    for (const p of this.peers.values()) used.add(p.slot);
    for (let s = 1; s < this.maxPlayers; s++) {
      if (!used.has(s)) return s;
    }
    return -1;
  }

  _attachHostReliableChannel(conn) {
    const pid = conn.peer;
    const existing = this.peers.get(pid);
    if (!existing && this.peers.size >= this.maxPlayers - 1) {
      conn.on('open', () => {
        try { conn.send({ type: 'room_full', maxPlayers: this.maxPlayers }); } catch (_) {}
        setTimeout(() => { try { conn.close(); } catch (_) {} }, 100);
      });
      return;
    }

    const slot = existing ? existing.slot : this._allocateFreeSlot();
    if (slot < 0) {
      conn.on('open', () => {
        try { conn.send({ type: 'room_full', maxPlayers: this.maxPlayers }); } catch (_) {}
        setTimeout(() => { try { conn.close(); } catch (_) {} }, 100);
      });
      return;
    }

    const entry = existing || {
      peerId: pid,
      slot,
      conn,
      stateConn: null,
      char: conn.metadata?.char || 'riya',
      name: '',
      lastSeq: -1,
      lastRecvAt: Date.now(),
      latestState: null,
    };
    entry.conn = conn;
    this.peers.set(pid, entry);

    conn.on('open', () => {
      entry.lastRecvAt = Date.now();
      this.connected = this.peers.size > 0;
      this._startHostHeartbeat();
    });

    conn.on('data', (data) => {
      if (!data || typeof data !== 'object') return;
      entry.lastRecvAt = Date.now();
      if (data.type === 'bye') {
        this._removeHostPeer(pid);
        return;
      }
      if (data.type === 'ping') {
        try { conn.send({ type: 'pong', ts: data.ts }); } catch (_) {}
        return;
      }
      if (data.type === 'clock_ping') {
        try { conn.send({ type: 'clock_pong', t0: data.t0, t1: Date.now() }); } catch (_) {}
        return;
      }
      if (data.type === 'hello') {
        if (data.pin !== this.pin) {
          try { conn.close(); } catch (_) {}
          this.peers.delete(pid);
          return;
        }
        entry.char = data.char || 'riya';
        entry.name = String(data.name || '').trim().slice(0, 18);
        entry.lastSeq = -1;
        this.connected = true;

        const peerList = [
          { peerId: 'host', slot: 0, char: this.localChar, name: this.playerName },
        ];
        for (const p of this.peers.values()) {
          if (p.peerId !== pid) {
            peerList.push({ peerId: p.peerId, slot: p.slot, char: p.char, name: p.name });
          }
        }
        try {
          conn.send({
            type: 'welcome',
            slot: entry.slot,
            maxPlayers: this.maxPlayers,
            roomMode: this.roomMode,
            peers: peerList,
            serverNow: Date.now(),
          });
        } catch (_) {}

        this.broadcastReliable({
          type: 'peer_join',
          peerId: pid,
          slot: entry.slot,
          char: entry.char,
          name: entry.name,
        }, pid);

        this.emitStatus('online', `${this.peers.size + 1}/${this.maxPlayers} ONLINE`);
        if (this.onMessage) {
          this.onMessage({
            type: 'hello',
            peerId: pid,
            slot: entry.slot,
            char: entry.char,
            name: entry.name,
          });
        }
        return;
      }

      if (data.type === 'state') {
        this._handleHostStatePacket(entry, data);
        return;
      }

      // Reliable world/chat events: attach sender metadata, apply on Host, and relay to other guests
      const enriched = { ...data, peerId: pid, slot: entry.slot };
      if (this.onMessage) this.onMessage(enriched);
      this.broadcastReliable(enriched, pid);
    });

    conn.on('close', () => this._removeHostPeer(pid));
    conn.on('error', () => this._removeHostPeer(pid));
  }

  _attachHostStateChannel(sConn) {
    const pid = sConn.peer;
    let entry = this.peers.get(pid);
    if (!entry) {
      // Wait briefly or create placeholder if state channel opens before reliable
      const slot = this._allocateFreeSlot();
      if (slot < 0) {
        try { sConn.close(); } catch (_) {}
        return;
      }
      entry = {
        peerId: pid,
        slot,
        conn: null,
        stateConn: sConn,
        char: sConn.metadata?.char || 'riya',
        name: '',
        lastSeq: -1,
        lastRecvAt: Date.now(),
        latestState: null,
      };
      this.peers.set(pid, entry);
    } else {
      if (entry.stateConn && entry.stateConn !== sConn) {
        try { entry.stateConn.close(); } catch (_) {}
      }
      entry.stateConn = sConn;
    }

    sConn.on('data', (data) => {
      if (!data || typeof data !== 'object' || data.type !== 'state') return;
      entry.lastRecvAt = Date.now();
      this._handleHostStatePacket(entry, data);
    });
    sConn.on('close', () => {
      if (entry.stateConn === sConn) entry.stateConn = null;
    });
    sConn.on('error', () => {
      if (entry.stateConn === sConn) entry.stateConn = null;
    });
  }

  _handleHostStatePacket(entry, data) {
    if (typeof data.seq === 'number') {
      if (data.seq <= entry.lastSeq) return;
      entry.lastSeq = data.seq;
    }
    const state = { ...data, peerId: entry.peerId, slot: entry.slot };
    entry.latestState = state;
    if (this.onMessage) this.onMessage(state);
  }

  _removeHostPeer(pid) {
    const entry = this.peers.get(pid);
    if (!entry) return;
    this.peers.delete(pid);
    try { entry.conn?.close(); } catch (_) {}
    try { entry.stateConn?.close(); } catch (_) {}
    this.connected = this.peers.size > 0;
    this.broadcastReliable({ type: 'peer_leave', peerId: pid, slot: entry.slot });
    if (this.onMessage) this.onMessage({ type: 'peer_leave', peerId: pid, slot: entry.slot });
    if (this.connected) {
      this.emitStatus('online', `${this.peers.size + 1}/${this.maxPlayers} ONLINE`);
    } else {
      this.emitStatus('waiting', `Room "${this.roomCode}" open (1/${this.maxPlayers}) — waiting...`);
    }
  }

  _startHostHeartbeat() {
    if (this._pingTimer) return;
    this._pingTimer = setInterval(() => {
      if (this._destroyed || this.mode !== 'host') return;
      const now = Date.now();
      for (const [pid, entry] of this.peers.entries()) {
        if (now - entry.lastRecvAt > 11000) {
          this._removeHostPeer(pid);
        }
      }
      if (this.peers.size === 0) {
        clearInterval(this._pingTimer);
        this._pingTimer = null;
      }
    }, 2500);
  }

  _dialHost(hostId) {
    if (!this.peer || this.peer.destroyed) return;
    const conn = this.peer.connect(hostId, { reliable: true, metadata: { pin: this.pin, char: this.localChar } });
    if (conn) this._attachGuestReliableChannel(conn);
    try {
      const sConn = this.peer.connect(hostId, {
        reliable: false,
        metadata: { pin: this.pin, char: this.localChar, channel: 'state' },
      });
      if (sConn) this._attachGuestStateChannel(sConn);
    } catch (_) {}
  }

  _attachGuestReliableChannel(conn) {
    this.conn = conn;
    conn.on('open', () => {
      this.connected = true;
      this.retryCount = 0;
      this.lastRemoteSeq = -1;
      this.lastRecvAt = Date.now();
      conn.send({
        type: 'hello',
        pin: this.pin,
        char: this.localChar,
        name: this.playerName || '',
        clientId: this._clientId,
      });
      conn.send({ type: 'clock_ping', t0: Date.now() });
      this._startGuestHeartbeat();
      if (conn.peerConnection) {
        conn.peerConnection.oniceconnectionstatechange = () => {
          const st = conn.peerConnection?.iceConnectionState;
          if ((st === 'failed' || st === 'closed') && this.conn === conn && this.connected) {
            try { conn.close(); } catch (_) {}
          }
        };
      }
      this.emitStatus('online', 'CONNECTED');
    });

    conn.on('data', (data) => {
      if (!data || typeof data !== 'object') return;
      this.lastRecvAt = Date.now();
      if (data.type === 'bye') {
        if (this.conn === conn) {
          clearInterval(this._pingTimer);
          this._pingTimer = null;
          this.connected = false;
          this.conn = null;
          this.pingMs = null;
          this.emitStatus('offline', 'Host closed room');
          try { conn.close(); } catch (_) {}
        }
        return;
      }
      if (data.type === 'ping') {
        this.send({ type: 'pong', ts: data.ts });
        return;
      }
      if (data.type === 'clock_pong' && typeof data.t0 === 'number' && typeof data.t1 === 'number') {
        const t2 = Date.now();
        const rtt = Math.max(1, Math.min(2000, t2 - data.t0));
        this.pingMs = this.pingMs === null ? rtt : Math.round(this.pingMs * 0.65 + rtt * 0.35);
        const estOffset = data.t1 + rtt * 0.5 - t2;
        this.serverTimeOffset = Math.round(this.serverTimeOffset * 0.4 + estOffset * 0.6);
        return;
      }
      if (data.type === 'room_full') {
        this.connected = false;
        this.emitStatus('error', `Room is full (Max ${data.maxPlayers || this.maxPlayers} players).`);
        try { conn.close(); } catch (_) {}
        return;
      }
      if (data.type === 'welcome') {
        this.localSlot = data.slot ?? 1;
        this.maxPlayers = data.maxPlayers || this.maxPlayers;
        this.roomMode = data.roomMode || this.roomMode;
        if (typeof data.serverNow === 'number') {
          this.serverTimeOffset = data.serverNow - Date.now();
        }
        this.emitStatus('online', `SLOT P${this.localSlot + 1} ONLINE`);
      }
      if (data.type === 'players_state' && typeof data.seq === 'number') {
        if (data.seq <= this.lastRemoteSeq) return;
        this.lastRemoteSeq = data.seq;
      }
      if (this.onMessage) this.onMessage(data);
    });

    conn.on('close', () => {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
      if (this.conn === conn) {
        this.connected = false;
        this.conn = null;
        this.pingMs = null;
        this.emitStatus('offline', 'Disconnected from host');
        if (!this._destroyed && this.mode === 'join' && this.peer && !this.peer.destroyed) {
          this._scheduleReconnect(this.getHostPeerId(this.roomCode, this.pin));
        }
      }
    });

    conn.on('error', () => {
      this.connected = false;
      this.pingMs = null;
      this.emitStatus('offline', 'Connection interrupted');
    });
  }

  _attachGuestStateChannel(sConn) {
    if (this.stateConn && this.stateConn !== sConn) {
      try { this.stateConn.close(); } catch (_) {}
    }
    this.stateConn = sConn;
    sConn.on('data', (data) => {
      if (!data || typeof data !== 'object') return;
      this.lastRecvAt = Date.now();
      if (data.type === 'players_state' && typeof data.seq === 'number') {
        if (data.seq <= this.lastRemoteSeq) return;
        this.lastRemoteSeq = data.seq;
      }
      if (this.onMessage) this.onMessage(data);
    });
    sConn.on('close', () => {
      if (this.stateConn === sConn) this.stateConn = null;
    });
    sConn.on('error', () => {
      if (this.stateConn === sConn) this.stateConn = null;
    });
  }

  _scheduleReconnect(hostId) {
    if (this._destroyed || this.retryCount >= this.maxRetries) return;
    this.retryCount++;
    clearTimeout(this._retryTimer);
    this._retryTimer = setTimeout(() => {
      if (this._destroyed || !this.peer || this.peer.destroyed) return;
      try {
        if (this.peer.disconnected) this.peer.reconnect();
        else if (this.mode === 'join' && !this.connected) this._dialHost(hostId);
      } catch (_) {}
    }, 1500 * this.retryCount);
  }

  _startGuestHeartbeat() {
    clearInterval(this._pingTimer);
    this.lastRecvAt = Date.now();
    this._pingTimer = setInterval(() => {
      if (this._destroyed || !this.connected || !this.conn || !this.conn.open) return;
      if (Date.now() - this.lastRecvAt > 11000) {
        this.emitStatus('offline', 'Host connection timed out');
        try { this.conn.close(); } catch (_) {}
        return;
      }
      this.send({ type: 'clock_ping', t0: Date.now() });
    }, 4500);
  }

  broadcastReliable(payload, excludePeerId = null) {
    if (this.mode !== 'host') return;
    for (const [pid, entry] of this.peers.entries()) {
      if (pid === excludePeerId) continue;
      if (entry.conn && entry.conn.open) {
        try { entry.conn.send(payload); } catch (_) {}
      }
    }
  }

  sendToPeer(peerId, payload) {
    if (this.mode !== 'host') return;
    const entry = this.peers.get(peerId);
    if (entry?.conn?.open) {
      try { entry.conn.send(payload); } catch (_) {}
    }
  }

  send(payload) {
    if (this.mode === 'host') {
      this.broadcastReliable(payload);
      return;
    }
    if (this.conn && this.conn.open) {
      try { this.conn.send(payload); } catch (_) {}
    }
  }

  sendStateThrottled(dt, stateObj) {
    if (this.mode === 'solo') return;
    const isMoving = stateObj.vehIdx >= 0 || stateObj.anim === 'walk' || stateObj.anim === 'run' || stateObj.anim === 'swim' || stateObj.anim === 'jump';
    this._localState = {
      peerId: 'host',
      slot: this.localSlot,
      char: this.localChar,
      name: this.playerName,
      ...stateObj,
    };

    if (this.mode === 'host') {
      if (this.peers.size === 0) return;
      this.relayTimer += dt;
      const relayInterval = isMoving ? 0.04 : 0.14;
      if (this.relayTimer >= relayInterval) {
        this.relayTimer = 0;
        this.sendSeq += 1;
        const states = [this._localState];
        for (const p of this.peers.values()) {
          if (p.latestState) states.push(p.latestState);
        }
        const batch = { type: 'players_state', seq: this.sendSeq, t: this.getSyncedTimeMs(), states };
        for (const p of this.peers.values()) {
          const ch = p.stateConn?.open ? p.stateConn : p.conn;
          if (ch && ch.open) {
            try { ch.send(batch); } catch (_) {}
          }
        }
      }
      return;
    }

    if (!this.connected) return;
    this.sendTimer += dt;
    const interval = isMoving ? 0.045 : 0.20;
    if (this.sendTimer >= interval) {
      this.sendTimer = 0;
      const sig = `${stateObj.x},${stateObj.y},${stateObj.z},${stateObj.yaw},${stateObj.anim},${stateObj.vehIdx}`;
      if (!isMoving && sig === this._lastStateSig) {
        this._idleSkip = (this._idleSkip || 0) + 1;
        if (this._idleSkip < 3) return;
      }
      this._idleSkip = 0;
      this._lastStateSig = sig;
      this.sendSeq += 1;
      const payload = { type: 'state', seq: this.sendSeq, t: this.getSyncedTimeMs(), ...stateObj };
      if (this.stateConn && this.stateConn.open) {
        try {
          this.stateConn.send(payload);
          return;
        } catch (_) {}
      }
      this.send(payload);
    }
  }

  emitStatus(state, text) {
    if (this.onStatusChange) this.onStatusChange(state, text);
  }

  destroy() {
    this._destroyed = true;
    clearInterval(this._pingTimer);
    this._pingTimer = null;
    clearTimeout(this._retryTimer);
    this._retryTimer = null;
    for (const entry of this.peers.values()) {
      if (entry.conn?.open) {
        try { entry.conn.send({ type: 'bye' }); } catch (_) {}
      }
      try { entry.conn?.close(); } catch (_) {}
      try { entry.stateConn?.close(); } catch (_) {}
    }
    this.peers.clear();
    if (this.stateConn) {
      try { this.stateConn.close(); } catch (_) {}
      this.stateConn = null;
    }
    if (this.conn) {
      if (this.conn.open) {
        try { this.conn.send({ type: 'bye' }); } catch (_) {}
      }
      try { this.conn.close(); } catch (_) {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    this.connected = false;
    this.pingMs = null;
    this.lastRemoteSeq = -1;
  }
}
