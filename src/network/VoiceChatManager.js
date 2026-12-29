import { getSharedIceServers } from './MultiplayerManager.js';

export class VoiceChatManager {
  constructor(game) {
    this.game = game;
    this.micEnabled = false;
    this.speakerEnabled = true;
    this.localSpeaking = false;

    this.localStream = null;
    this.peers = new Map(); // remotePeerId -> { pc, audioEl, stream, polite, makingOffer, ignoreOffer, remoteMicOn, remoteSpeaking }
    this._pendingAutoplayEls = new Set();
    this._autoplayBound = false;

    this._meterCtx = null;
    this._meterAnalyser = null;
    this._meterSource = null;
    this._meterData = null;
    this._meterTimer = 0;
    this._destroyed = false;

    this.onStateChange = null;
  }

  getMyPeerId() {
    return this.game?.mp?.getLocalPeerId?.() || 'host';
  }

  getRoomId() {
    return this.game?.mp?.roomCode || '';
  }

  isRoomActive() {
    const mp = this.game?.mp;
    return !!(mp && mp.mode !== 'solo' && (mp.connected || mp.getPeerCount() >= 2));
  }

  _emitState() {
    if (!this.onStateChange) return;
    const peerStates = {};
    for (const [pid, entry] of this.peers.entries()) {
      peerStates[pid] = {
        micOn: !!entry.remoteMicOn,
        speaking: !!entry.remoteSpeaking,
      };
    }
    this.onStateChange({
      visible: this.isRoomActive(),
      micEnabled: this.micEnabled,
      speakerEnabled: this.speakerEnabled,
      localSpeaking: this.localSpeaking,
      peerStates,
    });
  }

  async toggleMic() {
    if (!this.isRoomActive()) {
      this.game?.hud?.toast('Join or host a room to use voice chat.');
      return;
    }
    if (!this.micEnabled) {
      const ok = await this._ensureLocalMic();
      if (!ok) return;
      this.micEnabled = true;
      this._setLocalTracksEnabled(true);
      this._attachLocalTracksToAllPeers();
      this.game?.hud?.toast('🎤 Mic On', 1600);
    } else {
      this.micEnabled = false;
      this.localSpeaking = false;
      this._setLocalTracksEnabled(false);
      this.game?.hud?.toast('🎤 Mic Muted', 1600);
    }
    this._broadcastMuteState();
    this._emitState();
  }

  toggleSpeaker() {
    if (!this.isRoomActive()) {
      this.game?.hud?.toast('Join or host a room to use voice chat.');
      return;
    }
    this.speakerEnabled = !this.speakerEnabled;
    for (const entry of this.peers.values()) {
      if (entry.audioEl) entry.audioEl.muted = !this.speakerEnabled;
    }
    this.game?.hud?.toast(this.speakerEnabled ? '🔊 Voice Speaker On' : '🔇 Voice Speaker Muted', 1600);
    this._emitState();
  }

  async _ensureLocalMic() {
    if (this.localStream) return true;
    const host = typeof window !== 'undefined' ? window.location?.hostname : '';
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (typeof window !== 'undefined' && !window.isSecureContext && !isLocal) {
      this.game?.hud?.toast('Voice needs HTTPS (secure origin).', 3200);
      return false;
    }
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    if (!md?.getUserMedia) {
      this.game?.hud?.toast('Microphone not supported in this browser.', 3000);
      return false;
    }
    try {
      const stream = await md.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this._setupLocalMeter(stream);
      return true;
    } catch (err) {
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        this.game?.hud?.toast('Mic permission blocked — allow mic access to talk.', 3400);
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.game?.hud?.toast('No microphone device found.', 3000);
      } else {
        this.game?.hud?.toast(`Could not open mic (${name || 'error'}).`, 3000);
      }
      return false;
    }
  }

  _setupLocalMeter(stream) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this._meterCtx = new AudioCtx();
      this._meterAnalyser = this._meterCtx.createAnalyser();
      this._meterAnalyser.fftSize = 256;
      this._meterSource = this._meterCtx.createMediaStreamSource(stream);
      this._meterSource.connect(this._meterAnalyser);
      this._meterData = new Uint8Array(this._meterAnalyser.frequencyBinCount);
    } catch { /* meter optional */ }
  }

  _setLocalTracksEnabled(enabled) {
    if (!this.localStream) return;
    const tracks = this.localStream.getAudioTracks();
    for (let i = 0; i < tracks.length; i++) {
      tracks[i].enabled = !!enabled;
    }
  }

  _attachLocalTracksToAllPeers() {
    if (!this.localStream) return;
    const tracks = this.localStream.getAudioTracks();
    for (const entry of this.peers.values()) {
      const pc = entry.pc;
      if (!pc) continue;
      const senders = pc.getSenders();
      let added = false;
      for (const track of tracks) {
        if (!senders.some((s) => s.track === track)) {
          try {
            pc.addTrack(track, this.localStream);
            added = true;
          } catch { /* ignore */ }
        }
      }
      if (added) {
        this._triggerOffer(entry).catch(() => {});
      }
    }
  }

  _broadcastMuteState() {
    const mp = this.game?.mp;
    if (!mp || mp.mode === 'solo') return;
    for (const pid of this.peers.keys()) {
      this._sendVoiceSignal(pid, {
        type: 'VOICE_MUTE_STATE',
        micOn: this.micEnabled,
        speaking: this.localSpeaking,
      });
    }
  }

  _sendVoiceSignal(toPeerId, payload) {
    const mp = this.game?.mp;
    if (!mp || mp.mode === 'solo' || !toPeerId) return;
    const full = {
      ...payload,
      roomId: this.getRoomId(),
      fromPeerId: this.getMyPeerId(),
      toPeerId,
    };
    if (mp.mode === 'host') mp.sendToPeer(toPeerId, full);
    else mp.send(full);
  }

  syncPeers(remotePeerIds = []) {
    const mp = this.game?.mp;
    if (!mp || mp.mode === 'solo' || !mp.connected) {
      if (this.peers.size > 0) this.closeAllPeers();
      this._emitState();
      return;
    }
    const desired = new Set(remotePeerIds.filter((pid) => pid && pid !== this.getMyPeerId()));
    for (const existingPid of [...this.peers.keys()]) {
      if (!desired.has(existingPid)) this.removePeer(existingPid);
    }
    for (const pid of desired) {
      if (!this.peers.has(pid)) this.connectPeer(pid);
    }
    this._emitState();
  }

  connectPeer(remotePeerId) {
    if (this._destroyed || !remotePeerId || remotePeerId === this.getMyPeerId()) return null;
    if (this.peers.has(remotePeerId)) return this.peers.get(remotePeerId);
    if (typeof RTCPeerConnection === 'undefined') return null;

    const myId = this.getMyPeerId();
    // Deterministic glare-safe polite/impolite rule based on lexicographic peer ID
    const polite = myId > remotePeerId;
    const pc = new RTCPeerConnection({ iceServers: getSharedIceServers() });

    const audioEl = typeof document !== 'undefined' ? document.createElement('audio') : null;
    if (audioEl) {
      audioEl.autoplay = true;
      audioEl.playsInline = true;
      audioEl.muted = !this.speakerEnabled;
      audioEl.style.display = 'none';
      document.body?.appendChild(audioEl);
    }

    const entry = {
      peerId: remotePeerId,
      pc,
      audioEl,
      stream: null,
      polite,
      makingOffer: false,
      ignoreOffer: false,
      remoteMicOn: false,
      remoteSpeaking: false,
    };
    this.peers.set(remotePeerId, entry);

    // Ensure transceiver exists so two-way audio negotiation works even before mic is enabled
    try {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    } catch { /* fallback if unsupported */ }

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        try { pc.addTrack(track, this.localStream); } catch { /* ignore */ }
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this._sendVoiceSignal(remotePeerId, {
          type: 'VOICE_ICE',
          candidate: ev.candidate,
        });
      }
    };

    pc.onnegotiationneeded = () => {
      // Only impolite peer (smaller ID) initiates proactive offer unless actively attaching mic track
      if (!entry.polite || this.localStream) {
        this._triggerOffer(entry).catch(() => {});
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams?.[0] || new MediaStream([ev.track]);
      entry.stream = stream;
      if (entry.audioEl) {
        entry.audioEl.srcObject = stream;
        entry.audioEl.muted = !this.speakerEnabled;
        const playRes = entry.audioEl.play?.();
        if (playRes && typeof playRes.catch === 'function') {
          playRes.catch(() => {
            this._pendingAutoplayEls.add(entry.audioEl);
            this._bindAutoplayRetry();
          });
        }
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        if (!entry.polite) {
          this._triggerOffer(entry, { iceRestart: true }).catch(() => {});
        }
      }
    };

    if (!polite) {
      this._triggerOffer(entry).catch(() => {});
    }
    if (this.micEnabled) {
      this._sendVoiceSignal(remotePeerId, {
        type: 'VOICE_MUTE_STATE',
        micOn: true,
        speaking: this.localSpeaking,
      });
    }
    return entry;
  }

  async _triggerOffer(entry, opts = {}) {
    if (!entry?.pc || entry.makingOffer) return;
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer(opts);
      if (entry.pc.signalingState !== 'stable') return;
      await entry.pc.setLocalDescription(offer);
      this._sendVoiceSignal(entry.peerId, {
        type: 'VOICE_OFFER',
        sdp: entry.pc.localDescription,
      });
    } catch { /* ignore transient offer failure */ }
    finally {
      entry.makingOffer = false;
    }
  }

  _bindAutoplayRetry() {
    if (this._autoplayBound || typeof window === 'undefined') return;
    this._autoplayBound = true;
    const retry = () => {
      for (const el of [...this._pendingAutoplayEls]) {
        el.muted = !this.speakerEnabled;
        const p = el.play?.();
        if (p && typeof p.then === 'function') {
          p.then(() => this._pendingAutoplayEls.delete(el)).catch(() => {});
        } else {
          this._pendingAutoplayEls.delete(el);
        }
      }
      if (this._pendingAutoplayEls.size === 0) {
        window.removeEventListener('pointerdown', retry);
        window.removeEventListener('keydown', retry);
        this._autoplayBound = false;
      }
    };
    window.addEventListener('pointerdown', retry, { passive: true });
    window.addEventListener('keydown', retry, { passive: true });
  }

  async handleMessage(msg) {
    if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('VOICE_')) return false;
    const roomId = this.getRoomId();
    if (msg.roomId && roomId && msg.roomId !== roomId) return true;

    const fromPid = msg.fromPeerId || msg.peerId;
    if (!fromPid || fromPid === this.getMyPeerId()) return true;

    if (msg.type === 'VOICE_MUTE_STATE') {
      const entry = this.peers.get(fromPid);
      if (entry) {
        entry.remoteMicOn = !!msg.micOn;
        entry.remoteSpeaking = !!msg.speaking && !!msg.micOn;
        this._emitState();
      }
      return true;
    }

    const entry = this.peers.get(fromPid) || this.connectPeer(fromPid);
    if (!entry?.pc) return true;
    const pc = entry.pc;

    try {
      if (msg.type === 'VOICE_OFFER' && msg.sdp) {
        const offerCollision = entry.makingOffer || pc.signalingState !== 'stable';
        entry.ignoreOffer = !entry.polite && offerCollision;
        if (entry.ignoreOffer) return true;
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        if (this.localStream) {
          const senders = pc.getSenders();
          for (const t of this.localStream.getAudioTracks()) {
            if (!senders.some((s) => s.track === t)) pc.addTrack(t, this.localStream);
          }
        }
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this._sendVoiceSignal(fromPid, {
          type: 'VOICE_ANSWER',
          sdp: pc.localDescription,
        });
      } else if (msg.type === 'VOICE_ANSWER' && msg.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        }
      } else if (msg.type === 'VOICE_ICE' && msg.candidate) {
        if (!entry.ignoreOffer) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        }
      }
    } catch { /* ignore signaling race */ }

    return true;
  }

  replacePeer(oldPid, newPid) {
    if (oldPid && oldPid !== newPid) this.removePeer(oldPid);
    if (newPid) this.connectPeer(newPid);
    this._emitState();
  }

  removePeer(remotePeerId) {
    const entry = this.peers.get(remotePeerId);
    if (!entry) return;
    this.peers.delete(remotePeerId);
    try { entry.pc.onicecandidate = null; entry.pc.ontrack = null; entry.pc.close(); } catch { /* ignore */ }
    if (entry.audioEl) {
      this._pendingAutoplayEls.delete(entry.audioEl);
      try { entry.audioEl.pause(); entry.audioEl.srcObject = null; entry.audioEl.remove(); } catch { /* ignore */ }
    }
    this._emitState();
  }

  closeAllPeers() {
    for (const pid of [...this.peers.keys()]) {
      this.removePeer(pid);
    }
  }

  update(dt) {
    if (!this.micEnabled || !this._meterAnalyser || !this._meterData) return;
    this._meterTimer += dt;
    if (this._meterTimer < 0.1) return; // 10 Hz lightweight meter
    this._meterTimer = 0;

    if (this._meterCtx?.state === 'suspended') {
      this._meterCtx.resume().catch(() => {});
    }
    this._meterAnalyser.getByteTimeDomainData(this._meterData);
    let sumSq = 0;
    for (let i = 0; i < this._meterData.length; i++) {
      const v = (this._meterData[i] - 128) / 128;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / this._meterData.length);
    const speakingNow = rms > 0.028;
    if (speakingNow !== this.localSpeaking) {
      this.localSpeaking = speakingNow;
      this._broadcastMuteState();
      this._emitState();
    }
  }

  destroy() {
    this._destroyed = true;
    this.closeAllPeers();
    if (this.localStream) {
      for (const t of this.localStream.getTracks()) {
        try { t.stop(); } catch { /* ignore */ }
      }
      this.localStream = null;
    }
    try { this._meterSource?.disconnect(); } catch { /* ignore */ }
    try { this._meterCtx?.close(); } catch { /* ignore */ }
    this._meterCtx = null;
    this._meterAnalyser = null;
    this._meterSource = null;
    this._meterData = null;
    this.micEnabled = false;
    this.localSpeaking = false;
    this._emitState();
  }
}
