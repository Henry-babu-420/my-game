import Peer from 'peerjs';

function sanitizeId(str) {
  return String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'chandil';
}

function finiteNum(v, fallback = 0) {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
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
const REJOIN_GRACE_MS = 12000;
const HOST_HEARTBEAT_INTERVAL_MS = 2500;
const GUEST_KEEPALIVE_INTERVAL_MS = 3500;
const HOST_TIMEOUT_MS = 45000;

export function getSharedIceServers() {
  const servers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun3.l.google.com:19302' },
    { urls: 'stun:global.stun.twilio.com:3478' },
  ];
  try {
    const env = typeof import.meta !== 'undefined' ? import.meta.env : null;
    if (env?.VITE_TURN_URL) {
      const urls = String(env.VITE_TURN_URL).split(',').map((u) => u.trim()).filter(Boolean);
      if (urls.length) {
        const turn = { urls };
        const user = env.VITE_TURN_USERNAME || env.VITE_TURN_USER;
        const cred = env.VITE_TURN_CREDENTIAL || env.VITE_TURN_PASS;
        if (user) turn.username = String(user);
        if (cred) turn.credential = String(cred);
        servers.push(turn);
      }
    }
  } catch { /* ignore env check */ }
  return servers;
}

export class MultiplayerManager {
  constructor() {
    this.peer = null;
    this.conn = null; // Guest -> Host reliable
    this.stateConn = null; // Guest -> Host unreliable
    this.peers = new Map(); // Host: peerId -> { peerId, slot, conn, stateConn, char, name, playerId, reconnectToken, lastSeq, lastRecvAt, latestState }
    this.reservedSlots = new Map(); // Host: playerId -> { slot, playerId, reconnectToken, char, name, oldPeerId, expiresAt }
    this.mode = 'solo'; // 'host' | 'join' | 'solo'
    this.roomMode = 'couple'; // 'couple' | 'squad'
    this.maxPlayers = 2;
    this.localSlot = 0;
    this.roomCode = '';
    this.pin = '';
    this.connected = false;
    this.lastStatus = 'offline';
    this.lastStatusText = 'SOLO + AI PARTNER';
    this.lastStatusShort = '';
    this._hasJoinedOnce = false;
    this.onStatusChange = null;
    this.onMessage = null;
    this.onIncomingMediaCall = null;
    this.sendTimer = 0;
    this.relayTimer = 0;
    this.sendSeq = 0;
    this.critSeq = 0;
    this.lastRemoteSeq = -1;
    this.lastRemoteCritSeq = -1;
    this.lastSnapshotSeq = -1;
    this.pingMs = null;
    this.clockOffsetMs = 0;
    this.serverTimeOffset = 0;
    this._rttSamples = [];
    this.lastRecvAt = 0;
    this.guestPeerCount = 1;
    this.hostPeerId = 'host';
    this.retryCount = 0;
    this.maxRetries = 6;
    this._pingTimer = null;
    this._hostHbTimer = null;
    this._retryTimer = null;
    this._dialTimeout = null;
    this._helloTimeout = null;
    this._lastSendAt = 0;
    this._lastStateSig = '';
    this._idleSkip = 0;
    this._localState = null;
    this._clientId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.playerId = this._clientId;
    this.reconnectToken = `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    this.isRejoin = false;
    this._hostClosedRoom = false;
    this._destroyed = false;
  }

  getServerNowMs() {
    return Date.now() + this.clockOffsetMs;
  }

  getSyncedTimeMs() {
    return this.getServerNowMs();
  }

  getSyncedTimeSec() {
    return this.getServerNowMs() * 0.001;
  }

  getLocalPeerId() {
    if (this.mode === 'host') return 'host';
    return this.peer?.id || this.playerId || `slot_${this.localSlot}`;
  }

  getActivePeerCount() {
    let count = 0;
    for (const p of this.peers.values()) {
      if (p.slot >= 1) count += 1;
    }
    return count;
  }

  getPeerCount() {
    if (this.mode === 'host') return 1 + this.getActivePeerCount();
    if (this.mode === 'join' && this.connected) return Math.max(2, this.guestPeerCount);
    return 1;
  }

  nextCritSeq() {
    this.critSeq += 1;
    return this.critSeq;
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
    const cleanCode = String(roomCode || '').trim().toUpperCase();
    const cleanPin = String(pin || '').trim();
    return `chandil_${sanitizeId(cleanCode)}_${simpleHash(`${cleanCode}:${cleanPin}`)}`;
  }

  _formatPeerError(err, isHost = false) {
    const type = err?.type || '';
    const msg = err?.message || type || 'Unknown error';
    if (type === 'unavailable-id') {
      return {
        short: 'ROOM EXISTS',
        text: `Room "${this.roomCode}" is already hosted! Switch to Join Room or use another code.`,
      };
    }
    if (type === 'peer-unavailable') {
      return {
        short: 'NOT FOUND',
        text: `Room "${this.roomCode}" not found — check Code & PIN or start Host first.`,
      };
    }
    if (type === 'network') {
      return {
        short: 'NET ERROR',
        text: `Network error contacting PeerJS server (${msg}). Check internet/firewall.`,
      };
    }
    if (type === 'server-error') {
      return {
        short: 'SERVER ERROR',
        text: `Signaling server error (${msg}). Please retry in a moment.`,
      };
    }
    if (type === 'webrtc') {
      return {
        short: 'WEBRTC ERROR',
        text: `WebRTC connection error (${msg}). If across different networks, configure TURN or check firewall.`,
      };
    }
    if (type === 'socket-closed' || type === 'disconnected') {
      return {
        short: 'SOCKET CLOSED',
        text: `Signaling socket closed (${msg}).`,
      };
    }
    if (type === 'ssl-unavailable') {
      return {
        short: 'SSL ERROR',
        text: `Secure WebSocket unavailable (${msg}).`,
      };
    }
    return {
      short: 'CONN ERROR',
      text: isHost ? `Host connection error (${msg}).` : `Could not reach room (${msg}). Check Code & PIN or host status.`,
    };
  }

  start({ mode, roomMode = 'couple', maxPlayers = 2, roomCode, pin, localChar, playerName, playerId = null, reconnectToken = null, isRejoin = false }, onStatusChange, onMessage) {
    this.destroy({ sendLeave: false });
    this._destroyed = false;
    this._hostClosedRoom = false;
    this._hasJoinedOnce = false;
    this.lastStatusShort = '';
    this.mode = mode;
    this.roomMode = roomMode === 'squad' ? 'squad' : 'couple';
    this.maxPlayers = this.roomMode === 'squad' ? Math.max(2, Math.min(5, Number(maxPlayers) || 5)) : 2;
    this.localSlot = mode === 'host' ? 0 : 1;
    this.localChar = localChar;
    this.playerName = playerName || '';
    if (playerId) this.playerId = String(playerId);
    if (reconnectToken) this.reconnectToken = String(reconnectToken);
    this.isRejoin = !!isRejoin;
    this.onStatusChange = onStatusChange;
    this.onMessage = onMessage;
    this.sendSeq = 0;
    this.critSeq = 0;
    this.lastRemoteSeq = -1;
    this.lastRemoteCritSeq = -1;
    this.lastSnapshotSeq = -1;
    this.pingMs = null;
    this.clockOffsetMs = 0;
    this.serverTimeOffset = 0;
    this._rttSamples = [];
    this.guestPeerCount = 1;
    this.retryCount = 0;
    this._lastStateSig = '';
    this._lastSentChar = '';
    this._lastSentName = '';
    this._localState = null;

    if (mode === 'solo') {
      this.connected = false;
      this.emitStatus('offline', 'SOLO + AI PARTNER');
      return;
    }

    const valid = this.validateCredentials(roomCode || 'COUPLE05', pin || '0505');
    if (!valid.ok) {
      this.emitStatus('error', `${valid.error}`, 'INVALID ROOM');
      return;
    }
    this.roomCode = valid.roomCode;
    this.pin = valid.pin;

    const iceConfig = { iceServers: getSharedIceServers() };
    const hostId = this.getHostPeerId(this.roomCode, this.pin);
    this.hostPeerId = hostId;

    if (mode === 'host') {
      this.emitStatus('waiting', `Initializing peer for "${this.roomCode}"...`, 'INITIALIZING');
      this.peer = new Peer(hostId, { config: iceConfig });

      this.peer.on('open', () => {
        this._startHostHeartbeat();
        this.emitStatus('waiting', `Room "${this.roomCode}" open (1/${this.maxPlayers}) — share Code & PIN.`);
      });

      this.peer.on('connection', (conn) => {
        if (conn.metadata?.channel === 'state') {
          if (String(conn.metadata?.pin ?? '') !== String(this.pin)) {
            try { conn.close(); } catch (_) {}
            return;
          }
          this._attachHostStateChannel(conn);
          return;
        }
        this._attachHostReliableChannel(conn);
      });

      this.peer.on('call', (call) => {
        if (this.onIncomingMediaCall) {
          try { this.onIncomingMediaCall(call); } catch (_) {
            try { call.answer(); } catch (_) {}
          }
        } else {
          try { call.answer(); } catch (_) {}
        }
      });

      this.peer.on('disconnected', () => {
        if (this._destroyed) return;
        this.emitStatus('waiting', 'Signaling reconnecting...');
        this._scheduleReconnect(hostId);
      });

      this.peer.on('error', (err) => {
        if (this._destroyed) return;
        const formatted = this._formatPeerError(err, true);
        if ((err?.type === 'network' || err?.type === 'socket-closed') && this.retryCount < 3) {
          this.emitStatus('waiting', `${formatted.text} Reconnecting...`, formatted.short);
          this._scheduleReconnect(hostId);
          return;
        }
        this.emitStatus('error', formatted.text, formatted.short);
      });
    } else if (mode === 'join') {
      this.emitStatus('waiting', this.isRejoin ? `Reconnecting to "${this.roomCode}"...` : `Initializing peer for "${this.roomCode}"...`, 'INITIALIZING');
      const guestId = `${hostId}_g_${Math.random().toString(36).slice(2, 8)}`;
      this.peer = new Peer(guestId, { config: iceConfig });

      this.peer.on('open', () => {
        this.emitStatus('waiting', this.isRejoin ? `Reconnecting to host "${this.roomCode}"...` : `Connecting to host "${this.roomCode}"...`);
        this._dialHost(hostId);
      });

      this.peer.on('call', (call) => {
        if (this.onIncomingMediaCall) {
          try { this.onIncomingMediaCall(call); } catch (_) {
            try { call.answer(); } catch (_) {}
          }
        } else {
          try { call.answer(); } catch (_) {}
        }
      });

      this.peer.on('disconnected', () => {
        if (this._destroyed || this._hostClosedRoom) return;
        this.emitStatus('waiting', 'Signaling disconnected — retrying...');
        this._scheduleReconnect(hostId);
      });

      this.peer.on('error', (err) => {
        if (this._destroyed || this._hostClosedRoom) return;
        if (err?.type === 'peer-unavailable') {
          if (this.retryCount < (this.isRejoin ? 4 : this.maxRetries)) {
            this.emitStatus('waiting', `Searching for host "${this.roomCode}" (${this.retryCount + 1}/${this.maxRetries})...`);
            this._scheduleReconnect(hostId);
            return;
          }
          if (!this._hasJoinedOnce) {
            this._hostClosedRoom = true;
            this.emitStatus('error', `Room "${this.roomCode}" not found — check Code & PIN or start Host first.`, 'NOT FOUND');
            return;
          }
          this._hostClosedRoom = true;
          this.emitStatus('host_closed', 'Host disconnected — room closed', 'HOST CLOSED');
          return;
        }
        const formatted = this._formatPeerError(err, false);
        if ((err?.type === 'network' || err?.type === 'socket-closed') && this.retryCount < 3) {
          this.emitStatus('waiting', `${formatted.text} Retrying...`, formatted.short);
          this._scheduleReconnect(hostId);
          return;
        }
        this.emitStatus('error', formatted.text, formatted.short);
      });
    }
  }

  _recordClockSample(clientSendTs, hostNowMs) {
    if (typeof clientSendTs !== 'number' || typeof hostNowMs !== 'number') return;
    const t2 = Date.now();
    const rtt = Math.max(1, Math.min(2000, t2 - clientSendTs));
    const offset = hostNowMs - (clientSendTs + rtt * 0.5);
    this._rttSamples.push({ rtt, offset });
    if (this._rttSamples.length > 6) this._rttSamples.shift();

    // Pick lowest-RTT best samples to eliminate Wi-Fi / mobile spike bias
    const sorted = [...this._rttSamples].sort((a, b) => a.rtt - b.rtt);
    const best = sorted[0];
    const second = sorted[1] || best;
    const smoothedOffset = Math.round((best.offset * 0.68) + (second.offset * 0.32));
    this.clockOffsetMs = smoothedOffset;
    this.serverTimeOffset = smoothedOffset;
    this.pingMs = this.pingMs === null ? Math.round(best.rtt) : Math.round(this.pingMs * 0.55 + best.rtt * 0.45);
  }

  _pruneExpiredReservations(now = Date.now()) {
    for (const [key, res] of this.reservedSlots.entries()) {
      if (now >= res.expiresAt) {
        this.reservedSlots.delete(key);
        this.broadcastReliable({
          type: 'peer_leave',
          peerId: res.oldPeerId,
          slot: res.slot,
          playerId: res.playerId,
          reason: 'timeout',
        });
        if (this.onMessage) {
          this.onMessage({
            type: 'peer_leave',
            peerId: res.oldPeerId,
            slot: res.slot,
            playerId: res.playerId,
            reason: 'timeout',
          });
        }
      }
    }
  }

  _allocateFreeSlot(preferredSlot = -1) {
    this._pruneExpiredReservations();
    const used = new Set([0]);
    for (const p of this.peers.values()) {
      if (p.slot >= 1) used.add(p.slot);
    }
    for (const r of this.reservedSlots.values()) used.add(r.slot);
    if (preferredSlot >= 1 && preferredSlot < this.maxPlayers && !used.has(preferredSlot)) {
      return preferredSlot;
    }
    for (let s = 1; s < this.maxPlayers; s++) {
      if (!used.has(s)) return s;
    }
    // If room appears full ONLY because disconnected tabs are inside REJOIN_GRACE_MS, reclaim oldest stale reservation
    if (this.reservedSlots.size > 0) {
      let oldestKey = null;
      let oldestExp = Infinity;
      for (const [k, r] of this.reservedSlots.entries()) {
        if (r.expiresAt < oldestExp) {
          oldestExp = r.expiresAt;
          oldestKey = k;
        }
      }
      if (oldestKey) {
        const evicted = this.reservedSlots.get(oldestKey);
        this.reservedSlots.delete(oldestKey);
        this.broadcastReliable({
          type: 'peer_leave',
          peerId: evicted.oldPeerId,
          slot: evicted.slot,
          playerId: evicted.playerId,
          reason: 'evicted',
        });
        if (this.onMessage) {
          this.onMessage({
            type: 'peer_leave',
            peerId: evicted.oldPeerId,
            slot: evicted.slot,
            playerId: evicted.playerId,
            reason: 'evicted',
          });
        }
        return evicted.slot;
      }
    }
    return -1;
  }

  _countUsedSlots() {
    this._pruneExpiredReservations();
    return 1 + this.getActivePeerCount() + this.reservedSlots.size;
  }

  _rejectHostChannel(entry, conn, payload) {
    if (payload) {
      try { conn.send(payload); } catch (_) {}
    }
    this.peers.delete(entry.peerId);
    try { entry.stateConn?.close(); } catch (_) {}
    setTimeout(() => { try { conn.close(); } catch (_) {} }, 100);
    this.connected = this.getActivePeerCount() > 0;
  }

  _finalizeHostHello(entry, conn, data, matchedSlot, pId, rToken, isRejoinMsg, reserved, replacedOldPid) {
    const pid = entry.peerId;
    entry.slot = matchedSlot;
    entry.char = data.char || reserved?.char || 'riya';
    entry.name = String(data.name || data.playerName || reserved?.name || '').trim().slice(0, 18);
    entry.playerId = pId;
    entry.reconnectToken = rToken;
    entry.lastSeq = -1;

    const peerCount = 1 + this.getActivePeerCount();
    this.connected = peerCount > 1;

    const peerList = [
      { peerId: 'host', slot: 0, char: this.localChar, name: this.playerName, playerId: this.playerId },
    ];
    for (const p of this.peers.values()) {
      if (p.peerId !== pid && p.slot >= 1) {
        peerList.push({ peerId: p.peerId, slot: p.slot, char: p.char, name: p.name, playerId: p.playerId });
      }
    }

    try {
      conn.send({
        type: isRejoinMsg ? 'ROOM_REJOIN_ACK' : 'welcome',
        slot: entry.slot,
        maxPlayers: this.maxPlayers,
        roomMode: this.roomMode,
        peers: peerList,
        peerCount,
        serverNow: Date.now(),
        hostNowMs: Date.now(),
        rejoined: isRejoinMsg,
        replacedOldPid,
      });
    } catch (_) {}

    if (replacedOldPid && replacedOldPid !== pid) {
      this.broadcastReliable({
        type: 'peer_replace',
        oldPeerId: replacedOldPid,
        peerId: pid,
        slot: entry.slot,
        char: entry.char,
        name: entry.name,
        playerId: entry.playerId,
        peerCount,
        maxPlayers: this.maxPlayers,
      }, pid);
    } else {
      this.broadcastReliable({
        type: 'peer_join',
        peerId: pid,
        slot: entry.slot,
        char: entry.char,
        name: entry.name,
        playerId: entry.playerId,
        peerCount,
        maxPlayers: this.maxPlayers,
      }, pid);
    }

    this.emitStatus('online', `${peerCount}/${this.maxPlayers} ONLINE`);
    if (this.onMessage) {
      this.onMessage({
        type: isRejoinMsg ? 'ROOM_REJOIN' : 'hello',
        peerId: pid,
        replacedOldPid,
        slot: entry.slot,
        char: entry.char,
        name: entry.name,
        playerId: entry.playerId,
        peerCount,
        maxPlayers: this.maxPlayers,
      });
    }
  }

  _attachHostReliableChannel(conn) {
    const pid = conn.peer;
    const existing = this.peers.get(pid);
    if (existing?.conn && existing.conn !== conn) {
      try { existing.conn.close(); } catch (_) {}
    }

    const entry = existing || {
      peerId: pid,
      slot: -1,
      conn,
      stateConn: null,
      char: conn.metadata?.char || 'riya',
      name: '',
      playerId: '',
      reconnectToken: '',
      lastSeq: -1,
      lastRecvAt: Date.now(),
      latestState: null,
    };
    entry.conn = conn;
    entry.lastRecvAt = Date.now();
    this.peers.set(pid, entry);

    const onOpen = () => {
      entry.lastRecvAt = Date.now();
      this._startHostHeartbeat();
    };
    if (conn.open) onOpen();
    conn.on('open', onOpen);

    conn.on('data', (data) => {
      if (!data || typeof data !== 'object') return;
      entry.lastRecvAt = Date.now();

      if (data.type === 'keepalive' || data.type === 'pong') return;
      if (data.type === 'bye' || data.type === 'PLAYER_LEFT') {
        this._removeHostPeer(pid, true);
        return;
      }
      if (data.type === 'ping') {
        try { conn.send({ type: 'pong', ts: data.ts }); } catch (_) {}
        return;
      }
      if (data.type === 'SYNC_PING' || data.type === 'clock_ping') {
        const clientTs = data.clientSendTs ?? data.t0;
        const now = Date.now();
        try {
          conn.send({
            type: data.type === 'SYNC_PING' ? 'SYNC_PONG' : 'clock_pong',
            clientSendTs: clientTs,
            t0: clientTs,
            hostNowMs: now,
            t1: now,
          });
        } catch (_) {}
        return;
      }
      if (data.type === 'hello' || data.type === 'ROOM_REJOIN') {
        if (String(data.pin ?? '').trim() !== String(this.pin)) {
          this._rejectHostChannel(entry, conn, { type: 'wrong_pin' });
          return;
        }
        if (data.roomMode && data.roomMode !== this.roomMode) {
          this._rejectHostChannel(entry, conn, {
            type: 'mode_mismatch',
            expectedMode: this.roomMode,
            guestMode: data.roomMode,
          });
          return;
        }
        const isRejoinMsg = data.type === 'ROOM_REJOIN';
        const pId = String(data.playerId || data.clientId || pid);
        const rToken = String(data.reconnectToken || '');

        // Check if this player is reclaiming a reserved/stale slot (deduplicate seamlessly!)
        let matchedSlot = -1;
        let replacedOldPid = null;

        const reserved = this.reservedSlots.get(pId);
        if (reserved && (!reserved.reconnectToken || reserved.reconnectToken === rToken)) {
          matchedSlot = reserved.slot;
          replacedOldPid = reserved.oldPeerId;
          this.reservedSlots.delete(pId);
        } else {
          for (const [oldPid, other] of this.peers.entries()) {
            if (oldPid === pid || other.slot < 1) continue;
            if (other.playerId && other.playerId === pId && (!other.reconnectToken || other.reconnectToken === rToken)) {
              matchedSlot = other.slot;
              replacedOldPid = oldPid;
              try { other.conn?.close(); } catch (_) {}
              try { other.stateConn?.close(); } catch (_) {}
              this.peers.delete(oldPid);
              break;
            }
          }
        }

        if (entry._probingRoomFull) return;

        if (matchedSlot < 0) {
          if (entry.slot >= 1) {
            matchedSlot = entry.slot;
          } else {
            matchedSlot = this._allocateFreeSlot();
          }
        }

        if (matchedSlot < 0) {
          // Room appears full: probe all existing guests (abruptly closed tabs may still report conn.open until ICE fails)
          entry._probingRoomFull = true;
          const probeSentAt = Date.now();
          for (const [oldPid, other] of Array.from(this.peers.entries())) {
            if (oldPid === pid || other.slot < 1) continue;
            const iceSt = other.conn?.peerConnection?.iceConnectionState;
            if (!other.conn?.open || iceSt === 'failed' || iceSt === 'closed') {
              this._removeHostPeer(oldPid, true);
              continue;
            }
            try {
              other.conn.send({ type: 'ping', ts: probeSentAt, probe: true });
            } catch (_) {
              this._removeHostPeer(oldPid, true);
            }
          }
          matchedSlot = this._allocateFreeSlot();
          if (matchedSlot >= 0) {
            entry._probingRoomFull = false;
            this._finalizeHostHello(entry, conn, data, matchedSlot, pId, rToken, isRejoinMsg, reserved, replacedOldPid);
            return;
          }
          setTimeout(() => {
            entry._probingRoomFull = false;
            if (this._destroyed || this.mode !== 'host' || this.peers.get(pid) !== entry || !conn.open) return;
            for (const [oldPid, other] of Array.from(this.peers.entries())) {
              if (oldPid === pid || other.slot < 1) continue;
              const iceSt = other.conn?.peerConnection?.iceConnectionState;
              const unresponsive = other.lastRecvAt < probeSentAt;
              if (unresponsive || !other.conn?.open || iceSt === 'disconnected' || iceSt === 'failed' || iceSt === 'closed') {
                this._removeHostPeer(oldPid, true);
              }
            }
            const retriedSlot = this._allocateFreeSlot();
            if (retriedSlot < 0) {
              this._rejectHostChannel(entry, conn, { type: 'room_full', maxPlayers: this.maxPlayers });
              return;
            }
            this._finalizeHostHello(entry, conn, data, retriedSlot, pId, rToken, isRejoinMsg, null, null);
          }, 1100);
          return;
        }

        this._finalizeHostHello(entry, conn, data, matchedSlot, pId, rToken, isRejoinMsg, reserved, replacedOldPid);
        return;
      }

      if (data.type === 'state') {
        this._handleHostStatePacket(entry, data);
        return;
      }

      // Targeted peer-to-peer signaling relay (e.g. WebRTC voice offers/answers/ICE)
      if (data.toPeerId) {
        const enriched = { ...data, fromPeerId: pid, peerId: pid, slot: entry.slot };
        if (data.toPeerId === 'host') {
          if (this.onMessage) this.onMessage(enriched);
        } else {
          this.sendToPeer(data.toPeerId, enriched);
        }
        return;
      }

      // Reliable world/chat events: attach sender metadata, apply on Host, and relay to other guests
      const enriched = { ...data, peerId: pid, slot: entry.slot };
      if (this.onMessage) this.onMessage(enriched);
      this.broadcastReliable(enriched, pid);
    });

    conn.on('close', () => this._removeHostPeer(pid, false));
    conn.on('error', () => this._removeHostPeer(pid, false));
  }

  _attachHostStateChannel(sConn) {
    const pid = sConn.peer;
    let entry = this.peers.get(pid);
    if (!entry) {
      // Create placeholder with slot = -1; never allocate slots until reliable `hello` authenticates
      entry = {
        peerId: pid,
        slot: -1,
        conn: null,
        stateConn: sConn,
        char: sConn.metadata?.char || 'riya',
        name: '',
        playerId: '',
        reconnectToken: '',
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
    if (entry.slot < 0) return;
    if (typeof data.seq === 'number') {
      if (data.seq <= entry.lastSeq) return;
      entry.lastSeq = data.seq;
    }
    const state = {
      ...data,
      peerId: entry.peerId,
      slot: entry.slot,
      char: data.char || entry.char,
      name: data.name || entry.name,
    };
    entry.latestState = state;
    if (this.onMessage) this.onMessage(state);
  }

  _removeHostPeer(pid, explicitLeave = false) {
    const entry = this.peers.get(pid);
    if (!entry) return;
    this.peers.delete(pid);
    try { entry.conn?.close(); } catch (_) {}
    try { entry.stateConn?.close(); } catch (_) {}

    const hasValidIdentity = entry.slot >= 1 && entry.playerId;
    if (!explicitLeave && !this._destroyed && hasValidIdentity) {
      // Hold slot during temporary refresh/network drop grace window (25s) so squad teammates aren't disrupted
      this.reservedSlots.set(entry.playerId, {
        slot: entry.slot,
        playerId: entry.playerId,
        reconnectToken: entry.reconnectToken,
        char: entry.char,
        name: entry.name,
        oldPeerId: pid,
        expiresAt: Date.now() + REJOIN_GRACE_MS,
      });
      this.broadcastReliable({
        type: 'peer_reconnecting',
        peerId: pid,
        slot: entry.slot,
        playerId: entry.playerId,
        name: entry.name,
        graceMs: REJOIN_GRACE_MS,
      });
      if (this.onMessage) {
        this.onMessage({
          type: 'peer_reconnecting',
          peerId: pid,
          slot: entry.slot,
          playerId: entry.playerId,
          name: entry.name,
        });
      }
      this.connected = this.getActivePeerCount() > 0;
      if (!this.connected) {
        this.emitStatus('waiting', `Room "${this.roomCode}" open — teammate reconnecting...`);
      }
      return;
    }

    if (entry.playerId) this.reservedSlots.delete(entry.playerId);
    const activePeers = this.getActivePeerCount();
    this.connected = activePeers > 0;
    const peerCount = 1 + activePeers;
    if (entry.slot >= 1) {
      this.broadcastReliable({ type: 'peer_leave', peerId: pid, slot: entry.slot, playerId: entry.playerId, peerCount });
      if (this.onMessage) this.onMessage({ type: 'peer_leave', peerId: pid, slot: entry.slot, playerId: entry.playerId, peerCount });
    }
    if (this.connected) {
      this.emitStatus('online', `${peerCount}/${this.maxPlayers} ONLINE`);
    } else {
      this.emitStatus('waiting', `Room "${this.roomCode}" open (1/${this.maxPlayers}) — waiting...`);
    }
  }

  _startHostHeartbeat() {
    if (this._hostHbTimer) return;
    this._hostHbTimer = setInterval(() => {
      if (this._destroyed || this.mode !== 'host') return;
      const now = Date.now();
      this._pruneExpiredReservations(now);
      for (const [pid, entry] of this.peers.entries()) {
        const iceSt = entry.conn?.peerConnection?.iceConnectionState;
        const hardDead = !entry.conn?.open || iceSt === 'failed' || iceSt === 'closed';
        const idleDur = now - entry.lastRecvAt;
        if ((hardDead && idleDur > 5000) || (iceSt === 'disconnected' && idleDur > 6000) || idleDur > HOST_TIMEOUT_MS) {
          this._removeHostPeer(pid, false);
        }
      }
      const activePeers = this.getActivePeerCount();
      if (activePeers > 0) {
        this.broadcastReliable({
          type: 'HOST_HEARTBEAT',
          hostNowMs: now,
          peerCount: 1 + activePeers,
          maxPlayers: this.maxPlayers,
        });
      }
    }, HOST_HEARTBEAT_INTERVAL_MS);
  }

  _dialHost(hostId) {
    if (!this.peer || this.peer.destroyed || this._hostClosedRoom) return;
    clearTimeout(this._dialTimeout);
    clearTimeout(this._helloTimeout);
    if (this.conn && !this.conn.open) {
      try { this.conn.close(); } catch (_) {}
      this.conn = null;
    }
    // Complete join handshake exclusively on reliable primary channel first; upgrade unreliable stateConn after welcome
    const conn = this.peer.connect(hostId, { reliable: true, metadata: { pin: this.pin, char: this.localChar } });
    if (conn) {
      this._attachGuestReliableChannel(conn);
      this._dialTimeout = setTimeout(() => {
        if (this._destroyed || this._hostClosedRoom || this.conn !== conn || conn.open) return;
        try { conn.close(); } catch (_) {}
        if (this.retryCount < this.maxRetries) {
          this.emitStatus('waiting', `Retrying connection to "${this.roomCode}" (${this.retryCount + 1}/${this.maxRetries})...`);
          this._scheduleReconnect(hostId);
        } else {
          this._hostClosedRoom = true;
          this.emitStatus('error', `Timed out connecting to "${this.roomCode}". Check network/firewall or Host status.`, 'WEBRTC ERROR');
        }
      }, 7500);
    }
  }

  _dialStateChannel(hostId) {
    if (!this.peer || this.peer.destroyed || this._hostClosedRoom || !this.connected) return;
    if (this.stateConn && this.stateConn.open) return;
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
    const handleOpen = () => {
      if (this.conn !== conn || this._destroyed || this._hostClosedRoom) return;
      clearTimeout(this._dialTimeout);
      this._dialTimeout = null;
      this.retryCount = 0;
      this.lastRemoteSeq = -1;
      this.lastRemoteCritSeq = -1;
      this.lastRecvAt = Date.now();
      this._lastSendAt = Date.now();
      conn.send({
        type: this.isRejoin ? 'ROOM_REJOIN' : 'hello',
        roomId: this.roomCode,
        roomMode: this.roomMode,
        maxPlayers: this.maxPlayers,
        pin: this.pin,
        char: this.localChar,
        name: this.playerName || '',
        playerName: this.playerName || '',
        playerId: this.playerId,
        reconnectToken: this.reconnectToken,
        clientId: this._clientId,
      });
      conn.send({ type: 'SYNC_PING', clientSendTs: Date.now() });
      clearTimeout(this._helloTimeout);
      this._helloTimeout = setTimeout(() => {
        if (this._destroyed || this._hostClosedRoom || this.conn !== conn || this.connected) return;
        try { conn.close(); } catch (_) {}
        if (this.retryCount < this.maxRetries) {
          this.emitStatus('waiting', `Handshake timeout for "${this.roomCode}" — retrying...`);
          this._scheduleReconnect(this.hostPeerId);
        } else {
          this._hostClosedRoom = true;
          this.emitStatus('error', `Host did not respond for "${this.roomCode}".`, 'TIMEOUT');
        }
      }, 6000);
      this._startGuestHeartbeat();
      if (conn.peerConnection) {
        conn.peerConnection.oniceconnectionstatechange = () => {
          const st = conn.peerConnection?.iceConnectionState;
          if ((st === 'failed' || st === 'closed') && this.conn === conn && this.connected) {
            try { conn.close(); } catch (_) {}
          }
        };
      }
      this.emitStatus('waiting', `Joining "${this.roomCode}"...`);
    };
    if (conn.open) handleOpen();
    conn.on('open', handleOpen);

    conn.on('data', (data) => {
      if (!data || typeof data !== 'object') return;
      this.lastRecvAt = Date.now();
      if (data.type === 'bye' || data.type === 'HOST_DISCONNECTED_CLOSE') {
        if (this.conn === conn) {
          this._hostClosedRoom = true;
          clearTimeout(this._dialTimeout);
          clearTimeout(this._helloTimeout);
          clearInterval(this._pingTimer);
          this._pingTimer = null;
          this.connected = false;
          this.conn = null;
          this.pingMs = null;
          this.emitStatus('host_closed', 'Host disconnected — room closed', 'HOST CLOSED');
          if (this.onMessage) this.onMessage({ type: 'HOST_DISCONNECTED_CLOSE', reason: data.reason || 'host_left' });
          try { conn.close(); } catch (_) {}
        }
        return;
      }
      if (data.type === 'HOST_HEARTBEAT') {
        if (typeof data.peerCount === 'number') this.guestPeerCount = data.peerCount;
        if (typeof data.maxPlayers === 'number') this.maxPlayers = data.maxPlayers;
        try { if (conn.open) conn.send({ type: 'keepalive', ts: Date.now() }); } catch (_) {}
        return;
      }
      if (data.type === 'ping') {
        this.send({ type: 'pong', ts: data.ts });
        return;
      }
      if ((data.type === 'SYNC_PONG' || data.type === 'clock_pong') && (typeof data.clientSendTs === 'number' || typeof data.t0 === 'number')) {
        this._recordClockSample(data.clientSendTs ?? data.t0, data.hostNowMs ?? data.t1);
        return;
      }
      if (data.type === 'wrong_pin') {
        clearTimeout(this._helloTimeout);
        this._hostClosedRoom = true;
        this.connected = false;
        this.emitStatus('error', `Wrong Secret PIN for room "${this.roomCode}".`, 'WRONG PIN');
        try { conn.close(); } catch (_) {}
        return;
      }
      if (data.type === 'mode_mismatch') {
        clearTimeout(this._helloTimeout);
        this._hostClosedRoom = true;
        this.connected = false;
        const exp = data.expectedMode === 'squad' ? 'Squad Mode (4–5P)' : 'Couple Mode (2P)';
        this.emitStatus('error', `Room "${this.roomCode}" is in ${exp}. Switch mode to match Host.`, 'MODE MISMATCH');
        try { conn.close(); } catch (_) {}
        return;
      }
      if (data.type === 'room_full') {
        clearTimeout(this._helloTimeout);
        this._hostClosedRoom = true;
        this.connected = false;
        this.emitStatus('error', `Room is full (Max ${data.maxPlayers || this.maxPlayers} players).`, 'ROOM FULL');
        try { conn.close(); } catch (_) {}
        return;
      }
      if (data.type === 'welcome' || data.type === 'ROOM_REJOIN_ACK') {
        clearTimeout(this._dialTimeout);
        clearTimeout(this._helloTimeout);
        this._dialTimeout = null;
        this._helloTimeout = null;
        this._hasJoinedOnce = true;
        this.connected = true;
        this.isRejoin = false;
        this.localSlot = data.slot ?? 1;
        this.maxPlayers = data.maxPlayers || this.maxPlayers;
        this.roomMode = data.roomMode || this.roomMode;
        if (typeof data.peerCount === 'number') this.guestPeerCount = data.peerCount;
        const hNow = data.hostNowMs ?? data.serverNow;
        if (typeof hNow === 'number') {
          this.clockOffsetMs = hNow - Date.now();
          this.serverTimeOffset = this.clockOffsetMs;
        }
        this.emitStatus('online', `SLOT P${this.localSlot + 1} ONLINE`);
        // Non-blocking optional fast unreliable channel upgrade after join succeeds
        this._dialStateChannel(this.hostPeerId);
      }
      if ((data.type === 'peer_join' || data.type === 'peer_replace' || data.type === 'peer_leave') && typeof data.peerCount === 'number') {
        this.guestPeerCount = data.peerCount;
        if (typeof data.maxPlayers === 'number') this.maxPlayers = data.maxPlayers;
      }
      if (data.type === 'players_state' && typeof data.seq === 'number') {
        if (data.seq <= this.lastRemoteSeq) return;
        this.lastRemoteSeq = data.seq;
      }
      if (data.type === 'world_snapshot' && typeof data.seq === 'number') {
        if (data.seq <= this.lastSnapshotSeq) return;
        this.lastSnapshotSeq = data.seq;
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
        if (this._hostClosedRoom) return;
        this.emitStatus('offline', 'Disconnected from host — reconnecting...');
        if (!this._destroyed && this.mode === 'join' && this.peer && !this.peer.destroyed) {
          this.isRejoin = true;
          this._scheduleReconnect(this.getHostPeerId(this.roomCode, this.pin));
        }
      }
    });

    conn.on('error', () => {
      if (this._hostClosedRoom) return;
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
    if (this._destroyed || this._hostClosedRoom || this.retryCount >= this.maxRetries) {
      if (!this._destroyed && !this._hostClosedRoom && this.mode === 'join') {
        this._hostClosedRoom = true;
        if (!this._hasJoinedOnce) {
          this.emitStatus('error', `Room "${this.roomCode}" not found — check Code & PIN or start Host first.`, 'NOT FOUND');
        } else {
          this.emitStatus('host_closed', 'Host disconnected — room closed', 'HOST CLOSED');
          if (this.onMessage) this.onMessage({ type: 'HOST_DISCONNECTED_CLOSE', reason: 'host_timeout' });
        }
      }
      return;
    }
    this.retryCount++;
    clearTimeout(this._retryTimer);
    this._retryTimer = setTimeout(() => {
      if (this._destroyed || this._hostClosedRoom || !this.peer || this.peer.destroyed) return;
      try {
        if (this.peer.disconnected) this.peer.reconnect();
        else if (this.mode === 'join' && !this.connected) this._dialHost(hostId);
      } catch (_) {}
    }, 1200 * Math.min(4, this.retryCount));
  }

  _startGuestHeartbeat() {
    clearInterval(this._pingTimer);
    this.lastRecvAt = Date.now();
    this._lastSendAt = Date.now();
    let pingCounter = 0;
    this._pingTimer = setInterval(() => {
      if (this._destroyed || this._hostClosedRoom || !this.connected || !this.conn || !this.conn.open) return;
      const now = Date.now();
      const iceSt = this.conn?.peerConnection?.iceConnectionState;
      if (iceSt === 'failed' || iceSt === 'closed' || (now - this.lastRecvAt > HOST_TIMEOUT_MS && (typeof document === 'undefined' || !document.hidden))) {
        this._hostClosedRoom = true;
        this.connected = false;
        this.emitStatus('host_closed', 'Host disconnected — room closed', 'HOST CLOSED');
        if (this.onMessage) this.onMessage({ type: 'HOST_DISCONNECTED_CLOSE', reason: 'host_timeout' });
        try { this.conn.close(); } catch (_) {}
        return;
      }
      pingCounter = (pingCounter + 1) % 3;
      if (pingCounter === 0) {
        this.send({ type: 'SYNC_PING', clientSendTs: now });
      } else if (now - this._lastSendAt >= GUEST_KEEPALIVE_INTERVAL_MS - 200) {
        this.send({ type: 'keepalive' });
      }
    }, GUEST_KEEPALIVE_INTERVAL_MS);
  }

  broadcastReliable(payload, excludePeerId = null) {
    if (this.mode !== 'host') return;
    for (const [pid, entry] of this.peers.entries()) {
      if (pid === excludePeerId || entry.slot < 1) continue;
      if (entry.conn && entry.conn.open) {
        try { entry.conn.send(payload); } catch (_) {}
      }
    }
  }

  sendToPeer(peerId, payload) {
    if (this.mode !== 'host') {
      this.send(payload);
      return;
    }
    if (peerId === 'host') {
      if (this.onMessage) this.onMessage({ ...payload, fromPeerId: 'host', peerId: 'host' });
      return;
    }
    const entry = this.peers.get(peerId);
    if (entry?.conn?.open) {
      try { entry.conn.send(payload); } catch (_) {}
    }
  }

  send(payload) {
    if (this.mode === 'host') {
      if (payload?.toPeerId && payload.toPeerId !== 'host') {
        this.sendToPeer(payload.toPeerId, { ...payload, fromPeerId: 'host', peerId: 'host', slot: 0 });
      } else {
        this.broadcastReliable(payload);
      }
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
      if (this.getActivePeerCount() === 0) return;
      this.relayTimer += dt;
      const relayInterval = isMoving ? 0.052 : 0.16; // ~19 Hz moving, ~6 Hz idle
      if (this.relayTimer >= relayInterval) {
        this.relayTimer = 0;
        this.sendSeq += 1;
        const states = [this._localState];
        for (const p of this.peers.values()) {
          if (p.slot >= 1 && p.latestState) states.push(p.latestState);
        }
        const batch = { type: 'players_state', seq: this.sendSeq, t: this.getServerNowMs(), states };
        for (const p of this.peers.values()) {
          if (p.slot < 1) continue;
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
    const interval = isMoving ? 0.055 : 0.22; // ~18 Hz moving
    if (this.sendTimer >= interval) {
      this.sendTimer = 0;
      const sx = finiteNum(stateObj.x);
      const sy = finiteNum(stateObj.y);
      const sz = finiteNum(stateObj.z);
      const syaw = finiteNum(stateObj.yaw);
      const sig = `${sx},${sy},${sz},${syaw},${stateObj.anim},${stateObj.vehIdx}`;
      if (!isMoving && sig === this._lastStateSig) {
        this._idleSkip = (this._idleSkip || 0) + 1;
        if (this._idleSkip < 3) return;
      }
      this._idleSkip = 0;
      this._lastStateSig = sig;
      this.sendSeq += 1;
      const compact = {
        type: 'state',
        seq: this.sendSeq,
        t: this.getServerNowMs(),
        x: sx,
        y: sy,
        z: sz,
        yaw: syaw,
        anim: String(stateObj.anim || 'idle'),
        vehIdx: typeof stateObj.vehIdx === 'number' ? stateObj.vehIdx : -1,
        isPass: stateObj.isPass ? 1 : 0,
      };
      if (this._lastSentChar !== this.localChar) {
        compact.char = this.localChar;
        this._lastSentChar = this.localChar;
      }
      if (this._lastSentName !== this.playerName) {
        compact.name = this.playerName;
        this._lastSentName = this.playerName;
      }
      if (compact.vehIdx >= 0) {
        compact.vx = finiteNum(stateObj.vx);
        compact.vy = finiteNum(stateObj.vy);
        compact.vz = finiteNum(stateObj.vz);
        compact.vyaw = finiteNum(stateObj.vyaw);
        if (finiteNum(stateObj.vrx)) compact.vrx = finiteNum(stateObj.vrx);
        if (finiteNum(stateObj.vrz)) compact.vrz = finiteNum(stateObj.vrz);
        compact.vspd = finiteNum(stateObj.vspd);
        if (stateObj.vsiren) compact.vsiren = 1;
        if (stateObj.vboost) compact.vboost = 1;
        if (stateObj.vdrs) compact.vdrs = 1;
        if (finiteNum(stateObj.vsteer) !== 0) compact.vsteer = finiteNum(stateObj.vsteer);
        if (stateObj.vbrk) compact.vbrk = 1;
        if (typeof stateObj.vhp === 'number' && Number.isFinite(stateObj.vhp)) compact.vhp = stateObj.vhp;
      }
      if (this.stateConn && this.stateConn.open) {
        try {
          this.stateConn.send(compact);
          this._lastSendAt = Date.now();
          return;
        } catch (_) {}
      }
      this._lastSendAt = Date.now();
      this.send(compact);
    }
  }

  emitStatus(state, text, shortTag = '') {
    this.lastStatus = state;
    this.lastStatusText = text;
    this.lastStatusShort = shortTag;
    if (this.onStatusChange) this.onStatusChange(state, text, shortTag);
  }

  leaveRoom() {
    if (this.mode === 'host') {
      this.broadcastReliable({ type: 'HOST_DISCONNECTED_CLOSE', reason: 'host_left' });
    } else if (this.mode === 'join' && this.conn?.open) {
      try {
        this.conn.send({ type: 'PLAYER_LEFT', playerId: this.playerId, reconnectToken: this.reconnectToken });
      } catch (_) {}
    }
    this.destroy({ sendLeave: false });
    this.mode = 'solo';
    this.emitStatus('offline', 'SOLO + AI PARTNER');
  }

  destroy({ sendLeave = true } = {}) {
    this._destroyed = true;
    clearInterval(this._pingTimer);
    this._pingTimer = null;
    clearInterval(this._hostHbTimer);
    this._hostHbTimer = null;
    clearTimeout(this._retryTimer);
    this._retryTimer = null;
    clearTimeout(this._dialTimeout);
    this._dialTimeout = null;
    clearTimeout(this._helloTimeout);
    this._helloTimeout = null;
    for (const entry of this.peers.values()) {
      if (sendLeave && this.mode === 'host' && entry.conn?.open) {
        try { entry.conn.send({ type: 'HOST_DISCONNECTED_CLOSE', reason: 'host_closed' }); } catch (_) {}
      }
      try { entry.conn?.close(); } catch (_) {}
      try { entry.stateConn?.close(); } catch (_) {}
    }
    this.peers.clear();
    this.reservedSlots.clear();
    if (this.stateConn) {
      try { this.stateConn.close(); } catch (_) {}
      this.stateConn = null;
    }
    if (this.conn) {
      try { this.conn.close(); } catch (_) {}
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch (_) {}
      this.peer = null;
    }
    this.connected = false;
    this._hasJoinedOnce = false;
    this.lastStatus = 'offline';
    this.lastStatusShort = '';
    this.pingMs = null;
    this.guestPeerCount = 1;
    this.lastRemoteSeq = -1;
    this.lastRemoteCritSeq = -1;
    this.lastSnapshotSeq = -1;
  }
}
