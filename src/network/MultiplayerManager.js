import Peer from 'peerjs';

function sanitizeId(str) {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24) || 'chandil';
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
    this.roomCode = 'JEETRIYA05';
    this.pin = '0505';
    this.connected = false;
    this.onStatusChange = null;
    this.onMessage = null;
    this.sendTimer = 0;
  }

  getHostPeerId(roomCode, pin) {
    return `chandil_${sanitizeId(roomCode)}_${simpleHash(`${roomCode}:${pin}`)}`;
  }

  start({ mode, roomCode, pin, localChar }, onStatusChange, onMessage) {
    this.destroy();
    this.mode = mode;
    this.roomCode = roomCode.trim() || 'JEETRIYA05';
    this.pin = pin.trim() || '0505';
    this.localChar = localChar;
    this.onStatusChange = onStatusChange;
    this.onMessage = onMessage;

    if (mode === 'solo') {
      this.connected = false;
      this.emitStatus('offline', 'SOLO + AI PARTNER');
      return;
    }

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
          conn.close();
          return;
        }
        this.attachConnection(conn);
      });

      this.peer.on('error', (err) => {
        this.emitStatus('error', `Host error: ${err.type || err.message} (Continuing in Solo AI mode until connected)`);
      });
    } else if (mode === 'join') {
      this.emitStatus('waiting', `Connecting to room "${this.roomCode}"...`);
      const guestId = `${hostId}_g_${Math.random().toString(36).slice(2, 7)}`;
      this.peer = new Peer(guestId, { config: iceConfig });

      this.peer.on('open', () => {
        const conn = this.peer.connect(hostId, { reliable: true });
        this.attachConnection(conn);
      });

      this.peer.on('error', (err) => {
        this.emitStatus('error', `Could not reach room (${err.type || err.message}). Check Code & PIN or host status.`);
      });
    }
  }

  attachConnection(conn) {
    this.conn = conn;
    conn.on('open', () => {
      this.connected = true;
      conn.send({
        type: 'hello',
        pin: this.pin,
        char: this.localChar,
      });
      this.emitStatus('online', '2P CONNECTED');
    });

    conn.on('data', (data) => {
      if (!data || typeof data !== 'object') return;
      if (data.type === 'hello') {
        if (data.pin !== this.pin) {
          conn.close();
          this.connected = false;
          this.emitStatus('error', 'Wrong Secret PIN rejected.');
          return;
        }
      }
      if (this.onMessage) this.onMessage(data);
    });

    conn.on('close', () => {
      this.connected = false;
      this.conn = null;
      this.emitStatus('offline', 'Partner disconnected (AI backup active)');
    });

    conn.on('error', () => {
      this.connected = false;
      this.emitStatus('offline', 'Connection interrupted');
    });
  }

  send(payload) {
    if (this.conn && this.conn.open) {
      this.conn.send(payload);
    }
  }

  sendStateThrottled(dt, stateObj) {
    if (!this.connected) return;
    this.sendTimer += dt;
    if (this.sendTimer >= 0.05) {
      this.sendTimer = 0;
      this.send({ type: 'state', ...stateObj });
    }
  }

  emitStatus(state, text) {
    if (this.onStatusChange) this.onStatusChange(state, text);
  }

  destroy() {
    if (this.conn) {
      try { this.conn.close(); } catch { /* ignore */ }
      this.conn = null;
    }
    if (this.peer) {
      try { this.peer.destroy(); } catch { /* ignore */ }
      this.peer = null;
    }
    this.connected = false;
  }
}
