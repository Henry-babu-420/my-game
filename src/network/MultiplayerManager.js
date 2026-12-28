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

export class MultiplayerManager {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.mode = 'solo'; // 'host' | 'join' | 'solo'
    this.roomCode = 'COUPLE05';
    this.pin = '0505';
    this.connected = false;
    this.onStatusChange = null;
    this.onMessage = null;
    this.sendTimer = 0;
    this.sendSeq = 0;
    this.lastRemoteSeq = -1;
    this.pingMs = null;
    this.lastRecvAt = 0;
    this.retryCount = 0;
    this.maxRetries = 5;
    this._pingTimer = null;
    this._retryTimer = null;
    this._clientId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this._destroyed = false;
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

  start({ mode, roomCode, pin, localChar, playerName }, onStatusChange, onMessage) {
    this.destroy();
    this._destroyed = false;
    this.mode = mode;
    this.localChar = localChar;
    this.playerName = playerName || '';
    this.onStatusChange = onStatusChange;
    this.onMessage = onMessage;
    this.sendSeq = 0;
    this.lastRemoteSeq = -1;
    this.pingMs = null;
    this.retryCount = 0;

    if (mode === 'solo') {
      this.connected = false;
      this.emitStatus('offline', 'SOLO + AI PARTNER');
      return;
    }

    const valid = this.validateCredentials(roomCode || 'COUPLE05', pin || '0505');
    if (!valid.ok) {
      this.emitStatus('error', `${valid.error} (Switched to Solo AI fallback)`);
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
      this.emitStatus('waiting', `Room "${this.roomCode}" ready — waiting for partner...`);
      this.peer = new Peer(hostId, { config: iceConfig });

      this.peer.on('open', () => {
        this.emitStatus('waiting', `Room "${this.roomCode}" open — tell partner to Join with same Code & PIN.`);
      });

      this.peer.on('connection', (conn) => {
        if (this.conn && this.conn.open) {
          const samePeer = this.conn.peer === conn.peer;
          if (!samePeer && Date.now() - this.lastRecvAt < 4500) {
            conn.on('open', () => {
              try { conn.send({ type: 'room_full' }); } catch (_) {}
              setTimeout(() => { try { conn.close(); } catch (_) {} }, 100);
            });
            return;
          }
          try { this.conn.close(); } catch (_) {}
        }
        this.attachConnection(conn);
      });

      this.peer.on('disconnected', () => {
        if (this._destroyed) return;
        this.emitStatus('waiting', 'Signaling reconnecting...');
        this._scheduleReconnect(hostId);
      });

      this.peer.on('error', (err) => {
        const msg = err?.type === 'unavailable-id'
          ? `Room "${this.roomCode}" is already hosted! Switch to Join Room or use another Room Code.`
          : `Host error: ${err.type || err.message} (Continuing in Solo AI mode until connected)`;
        this.emitStatus('error', msg);
      });
    } else if (mode === 'join') {
      this.emitStatus('waiting', `Connecting to room "${this.roomCode}"...`);
      const guestId = `${hostId}_g_${sanitizeId(this._clientId).slice(-6)}`;
      this.peer = new Peer(guestId, { config: iceConfig });

      this.peer.on('open', () => {
        this._dialHost(hostId);
      });

      this.peer.on('disconnected', () => {
        if (this._destroyed) return;
        this.emitStatus('waiting', 'Reconnecting to host...');
        this._scheduleReconnect(hostId);
      });

      this.peer.on('error', (err) => {
        if (!this._destroyed && err?.type === 'peer-unavailable' && this.retryCount < this.maxRetries) {
          this.retryCount++;
          const delayMs = 1400 * this.retryCount;
          this.emitStatus('waiting', `Host not found yet — retrying (${this.retryCount}/${this.maxRetries})...`);
          clearTimeout(this._retryTimer);
          this._retryTimer = setTimeout(() => {
            if (!this._destroyed && this.peer && !this.peer.destroyed && !this.connected) {
              this._dialHost(hostId);
            }
          }, delayMs);
          return;
        }
        this.emitStatus('error', `Could not reach room (${err.type || err.message}). Check Code & PIN or host status.`);
      });
    }
  }

  _dialHost(hostId) {
    if (!this.peer || this.peer.destroyed) return;
    const conn = this.peer.connect(hostId, { reliable: true, metadata: { pin: this.pin, char: this.localChar } });
    if (conn) this.attachConnection(conn);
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

  _startHeartbeat() {
    clearInterval(this._pingTimer);
    this.lastRecvAt = Date.now();
    this._pingTimer = setInterval(() => {
      if (this._destroyed || !this.connected || !this.conn || !this.conn.open) return;
      if (Date.now() - this.lastRecvAt > 9500) {
        this.emitStatus('offline', 'Partner connection timed out (AI backup active)');
        try { this.conn.close(); } catch (_) {}
        return;
      }
      this.send({ type: 'ping', ts: Date.now() });
    }, 2000);
  }

  attachConnection(conn) {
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
      this._startHeartbeat();
      if (conn.peerConnection) {
        conn.peerConnection.oniceconnectionstatechange = () => {
          const st = conn.peerConnection?.iceConnectionState;
          if ((st === 'failed' || st === 'closed') && this.conn === conn && this.connected) {
            try { conn.close(); } catch (_) {}
          }
        };
      }
      this.emitStatus('online', '2P CONNECTED');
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
          this.emitStatus('offline', 'Partner left room (AI backup active)');
          try { conn.close(); } catch (_) {}
        }
        return;
      }
      if (data.type === 'ping') {
        this.send({ type: 'pong', ts: data.ts });
        return;
      }
      if (data.type === 'pong') {
        if (typeof data.ts === 'number') {
          const rtt = Math.max(1, Math.min(2000, Date.now() - data.ts));
          this.pingMs = this.pingMs === null ? rtt : Math.round(this.pingMs * 0.65 + rtt * 0.35);
        }
        return;
      }
      if (data.type === 'room_full') {
        this.connected = false;
        this.emitStatus('error', 'Room already has 2 players.');
        try { conn.close(); } catch (_) {}
        return;
      }
      if (data.type === 'hello') {
        if (data.pin !== this.pin) {
          conn.close();
          this.connected = false;
          this.emitStatus('error', 'Wrong Secret PIN rejected.');
          return;
        }
        this.lastRemoteSeq = -1;
      }
      if (data.type === 'state' && typeof data.seq === 'number') {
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
        this.emitStatus('offline', 'Partner disconnected (AI backup active)');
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

  send(payload) {
    if (this.conn && this.conn.open) {
      try {
        this.conn.send(payload);
      } catch (_) {}
    }
  }

  sendStateThrottled(dt, stateObj) {
    if (!this.connected) return;
    this.sendTimer += dt;
    if (this.sendTimer >= 0.05) {
      this.sendTimer = 0;
      this.sendSeq += 1;
      this.send({ type: 'state', seq: this.sendSeq, ...stateObj });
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
    if (this.conn) {
      if (this.conn.open) {
        try { this.conn.send({ type: 'bye' }); } catch { /* ignore */ }
      }
      try { this.conn.close(); } catch { /* ignore */ }
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch { /* ignore */ }
      this.peer = null;
    }
    this.connected = false;
    this.pingMs = null;
    this.lastRemoteSeq = -1;
  }
}
