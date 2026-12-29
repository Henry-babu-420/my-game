import { getSharedIceServers } from './MultiplayerManager.js';

export class VoiceChatManager {
  constructor(game) {
    this.game = game;
    this.micEnabled = false;
    this.micBlocked = false;
    this.speakerEnabled = true;
    this.localSpeaking = false;
    this.anyRemoteSpeaking = false;

    this.localStream = null;
    this.peers = new Map(); // remotePeerId -> { peerId, pc, audioTransceiver, mediaCall, audioEl, stream, polite, makingOffer, needsOffer, ignoreOffer, remoteMicOn, remoteSpeaking, rAnalyser, rSource, rData }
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

  // Visible whenever user is hosting or joining a multiplayer room (even while waiting for teammates)
  isRoomActive() {
    const mp = this.game?.mp;
    return !!(mp && mp.mode !== 'solo');
  }

  _emitState() {
    if (!this.onStateChange) return;
    const peerStates = {};
    let remoteTalking = false;
    for (const [pid, entry] of this.peers.entries()) {
      const spk = !!entry.remoteSpeaking;
      if (spk) remoteTalking = true;
      peerStates[pid] = {
        micOn: !!entry.remoteMicOn,
        speaking: spk,
      };
    }
    this.anyRemoteSpeaking = remoteTalking;
    this.game?.sound?.setVoiceDucking?.(this.localSpeaking || remoteTalking);

    this.onStateChange({
      visible: this.isRoomActive(),
      micEnabled: this.micEnabled,
      micBlocked: this.micBlocked,
      speakerEnabled: this.speakerEnabled,
      localSpeaking: this.localSpeaking,
      anyRemoteSpeaking: remoteTalking,
      peerStates,
    });
  }

  // Must be called inside direct user click gestures (ENTER CHANDIL, Mic, Speaker) to satisfy browser autoplay policies
  unlockFromGesture() {
    try {
      this.game?.sound?.init?.();
      this.game?.sound?.resumeIfNeeded?.();
    } catch { /* ignore */ }
    if (this._meterCtx && this._meterCtx.state === 'suspended') {
      this._meterCtx.resume().catch(() => {});
    }
    for (const entry of this.peers.values()) {
      if (entry.audioEl) {
        entry.audioEl.muted = !this.speakerEnabled;
        entry.audioEl.volume = 1.0;
        const p = entry.audioEl.play?.();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            this._pendingAutoplayEls.add(entry.audioEl);
            this._bindAutoplayRetry();
          });
        }
      }
    }
  }

  async toggleMic() {
    this.unlockFromGesture();
    if (!this.isRoomActive()) {
      this.game?.hud?.toast('Join or host a room to use voice chat.');
      return;
    }
    if (!this.micEnabled) {
      const ok = await this._ensureLocalMic();
      if (!ok) {
        this._emitState();
        return;
      }
      this.micBlocked = false;
      this.micEnabled = true;
      this._setLocalTracksEnabled(true);
      this._attachLocalTracksToAllPeers();
      this.game?.hud?.toast('🎤 Mic ON', 1600);
    } else {
      this.micEnabled = false;
      this.localSpeaking = false;
      this._setLocalTracksEnabled(false);
      this.game?.hud?.toast('🎤 Mic OFF', 1600);
    }
    this._broadcastMuteState();
    this._emitState();
  }

  toggleSpeaker() {
    this.unlockFromGesture();
    if (!this.isRoomActive()) {
      this.game?.hud?.toast('Join or host a room to use voice chat.');
      return;
    }
    this.speakerEnabled = !this.speakerEnabled;
    for (const entry of this.peers.values()) {
      if (entry.audioEl) {
        entry.audioEl.muted = !this.speakerEnabled;
        entry.audioEl.volume = 1.0;
        if (this.speakerEnabled) {
          const p = entry.audioEl.play?.();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      }
    }
    this.game?.hud?.toast(this.speakerEnabled ? '🔊 Speaker ON' : '🔇 Speaker Muted', 1600);
    this._emitState();
  }

  async _ensureLocalMic() {
    if (this.localStream) return true;
    const host = typeof window !== 'undefined' ? window.location?.hostname : '';
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (typeof window !== 'undefined' && !window.isSecureContext && !isLocal) {
      this.micBlocked = true;
      this.game?.hud?.toast('Mic blocked — allow Microphone or use HTTPS/localhost.', 3600);
      return false;
    }
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    if (!md?.getUserMedia) {
      this.micBlocked = true;
      this.game?.hud?.toast('Mic blocked — Microphone API unavailable in this browser.', 3400);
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
      this.micBlocked = false;
      this._setupLocalMeter(stream);
      return true;
    } catch (err) {
      this.micBlocked = true;
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        this.game?.hud?.toast('Mic blocked — allow Microphone or use HTTPS/localhost.', 3600);
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.game?.hud?.toast('Mic blocked — no microphone device found.', 3200);
      } else {
        this.game?.hud?.toast(`Mic blocked (${name || 'permission error'}).`, 3200);
      }
      return false;
    }
  }

  _ensureMeterCtx() {
    if (this._meterCtx) {
      if (this._meterCtx.state === 'suspended') {
        this._meterCtx.resume().catch(() => {});
      }
      return this._meterCtx;
    }
    try {
      const AudioCtx = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
      if (!AudioCtx) return null;
      this._meterCtx = new AudioCtx();
      return this._meterCtx;
    } catch {
      return null;
    }
  }

  _setupLocalMeter(stream) {
    try {
      const ctx = this._ensureMeterCtx();
      if (!ctx) return;
      this._meterAnalyser = ctx.createAnalyser();
      this._meterAnalyser.fftSize = 256;
      this._meterSource = ctx.createMediaStreamSource(stream);
      this._meterSource.connect(this._meterAnalyser);
      this._meterData = new Uint8Array(this._meterAnalyser.frequencyBinCount);
    } catch { /* meter optional */ }
  }

  _setupRemoteMeter(entry, stream) {
    try {
      if (!stream || entry.rAnalyser) return;
      const ctx = this._ensureMeterCtx();
      if (!ctx) return;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      src.connect(analyser);
      entry.rSource = src;
      entry.rAnalyser = analyser;
      entry.rData = new Uint8Array(analyser.frequencyBinCount);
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
    const track = this.localStream.getAudioTracks()[0];
    if (!track) return;
    for (const entry of this.peers.values()) {
      const pc = entry.pc;
      if (!pc) continue;
      if (entry.audioTransceiver?.sender?.replaceTrack) {
        entry.audioTransceiver.sender.replaceTrack(track).then(() => {
          if (entry.audioTransceiver.direction !== 'sendrecv') {
            entry.audioTransceiver.direction = 'sendrecv';
          }
          if (pc.signalingState === 'stable') this._triggerOffer(entry).catch(() => {});
          else entry.needsOffer = true;
        }).catch(() => {});
      } else {
        const senders = pc.getSenders();
        if (!senders.some((s) => s.track === track)) {
          try {
            pc.addTrack(track, this.localStream);
            if (pc.signalingState === 'stable') this._triggerOffer(entry).catch(() => {});
            else entry.needsOffer = true;
          } catch { /* ignore */ }
        }
      }
      // Also push stream via PeerJS MediaConnection if peer has a direct PeerJS ID (non-'host' or hostPeerId)
      this._tryStartPeerJSMediaCall(entry);
    }
  }

  _resolvePeerJSId(remotePeerId) {
    if (remotePeerId === 'host') return this.game?.mp?.hostPeerId || null;
    return remotePeerId;
  }

  _tryStartPeerJSMediaCall(entry) {
    const mp = this.game?.mp;
    if (!mp?.peer || mp.peer.destroyed || !this.localStream || !entry || entry.mediaCall) return;
    const targetPeerJSId = this._resolvePeerJSId(entry.peerId);
    if (!targetPeerJSId || targetPeerJSId === mp.peer.id) return;
    // Impolite side initiates PeerJS media call when mic is live so no duplicate calls happen
    if (entry.polite) return;
    try {
      const call = mp.peer.call(targetPeerJSId, this.localStream, {
        metadata: { fromPeerId: this.getMyPeerId(), roomId: this.getRoomId() },
      });
      if (call) this._bindMediaCall(entry, call);
    } catch { /* WebRTC DataChannel signaling path remains active */ }
  }

  // Always answer incoming PeerJS media calls — even when local mic is OFF/blocked — so player hears everyone!
  handleIncomingPeerCall(call) {
    if (!call || this._destroyed) return;
    try {
      if (this.localStream) call.answer(this.localStream);
      else call.answer();
    } catch { /* ignore */ }
    const fromPid = call.metadata?.fromPeerId || (call.peer === this.game?.mp?.hostPeerId ? 'host' : call.peer);
    if (!fromPid) return;
    const entry = this.peers.get(fromPid) || this.connectPeer(fromPid);
    if (entry) this._bindMediaCall(entry, call);
  }

  _bindMediaCall(entry, call) {
    if (entry.mediaCall && entry.mediaCall !== call) {
      try { entry.mediaCall.close(); } catch { /* ignore */ }
    }
    entry.mediaCall = call;
    call.on('stream', (remoteStream) => {
      this._attachRemoteStream(entry, remoteStream);
    });
    call.on('close', () => {
      if (entry.mediaCall === call) entry.mediaCall = null;
    });
    call.on('error', () => {
      if (entry.mediaCall === call) entry.mediaCall = null;
    });
  }

  _attachRemoteStream(entry, stream) {
    if (!entry || !stream) return;
    entry.stream = stream;
    this._setupRemoteMeter(entry, stream);
    if (entry.audioEl) {
      entry.audioEl.srcObject = stream;
      entry.audioEl.muted = !this.speakerEnabled;
      entry.audioEl.volume = 1.0;
      const playRes = entry.audioEl.play?.();
      if (playRes && typeof playRes.catch === 'function') {
        playRes.catch(() => {
          this._pendingAutoplayEls.add(entry.audioEl);
          this._bindAutoplayRetry();
        });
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
    if (!mp || mp.mode === 'solo') {
      if (this.peers.size > 0) this.closeAllPeers();
      this._emitState();
      return;
    }
    if (!mp.connected) {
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

    let pc = null;
    let audioEl = null;
    let audioTransceiver = null;
    try {
      const myId = this.getMyPeerId();
      const polite = myId > remotePeerId;
      pc = new RTCPeerConnection({ iceServers: getSharedIceServers() });

      audioEl = typeof document !== 'undefined' ? document.createElement('audio') : null;
      if (audioEl) {
        audioEl.autoplay = true;
        audioEl.playsInline = true;
        audioEl.muted = !this.speakerEnabled;
        audioEl.volume = 1.0;
        audioEl.style.display = 'none';
        document.body?.appendChild(audioEl);
      }

      const localTrack = this.localStream?.getAudioTracks?.()?.[0] || null;
      try {
        audioTransceiver = pc.addTransceiver(localTrack || 'audio', {
          direction: 'sendrecv',
          streams: this.localStream ? [this.localStream] : undefined,
        });
      } catch {
        if (localTrack && this.localStream) {
          try { pc.addTrack(localTrack, this.localStream); } catch { /* ignore */ }
        }
      }

      const entry = {
        peerId: remotePeerId,
        pc,
        audioTransceiver,
        mediaCall: null,
        audioEl,
        stream: null,
        polite,
        makingOffer: false,
        needsOffer: false,
        ignoreOffer: false,
        remoteMicOn: false,
        remoteSpeaking: false,
        rAnalyser: null,
        rSource: null,
        rData: null,
      };
      this.peers.set(remotePeerId, entry);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          this._sendVoiceSignal(remotePeerId, {
            type: 'VOICE_ICE',
            candidate: ev.candidate,
          });
        }
      };

      pc.onsignalingstatechange = () => {
        if (pc.signalingState === 'stable' && entry.needsOffer) {
          entry.needsOffer = false;
          this._triggerOffer(entry).catch(() => {});
        }
      };

      pc.onnegotiationneeded = () => {
        if (!entry.polite || this.localStream) {
          this._triggerOffer(entry).catch(() => {});
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams?.[0] || new MediaStream([ev.track]);
        this._attachRemoteStream(entry, stream);
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed' && !entry.polite) {
          this._triggerOffer(entry, { iceRestart: true }).catch(() => {});
        }
      };

      if (!polite) {
        setTimeout(() => {
          if (!this._destroyed && this.peers.get(remotePeerId) === entry) {
            this._triggerOffer(entry).catch(() => {});
          }
        }, 0);
      }
      if (this.micEnabled && this.localStream) {
        this._tryStartPeerJSMediaCall(entry);
        this._sendVoiceSignal(remotePeerId, {
          type: 'VOICE_MUTE_STATE',
          micOn: true,
          speaking: this.localSpeaking,
        });
      }
      return entry;
    } catch {
      try { pc?.close?.(); } catch { /* ignore */ }
      try { audioEl?.remove?.(); } catch { /* ignore */ }
      return null;
    }
  }

  async _triggerOffer(entry, opts = {}) {
    if (!entry?.pc) return;
    if (entry.makingOffer || entry.pc.signalingState !== 'stable') {
      entry.needsOffer = true;
      return;
    }
    try {
      entry.makingOffer = true;
      entry.needsOffer = false;
      const offer = await entry.pc.createOffer(opts);
      if (entry.pc.signalingState !== 'stable') {
        entry.needsOffer = true;
        return;
      }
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
        el.volume = 1.0;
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
          const track = this.localStream.getAudioTracks()[0];
          if (track) {
            if (entry.audioTransceiver?.sender?.replaceTrack) {
              await entry.audioTransceiver.sender.replaceTrack(track);
            } else {
              const senders = pc.getSenders();
              if (!senders.some((s) => s.track === track)) pc.addTrack(track, this.localStream);
            }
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
    try { entry.mediaCall?.close(); } catch { /* ignore */ }
    try { entry.rSource?.disconnect(); } catch { /* ignore */ }
    try {
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onsignalingstatechange = null;
      entry.pc.close();
    } catch { /* ignore */ }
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

  _calcRms(analyser, buf) {
    if (!analyser || !buf) return 0;
    analyser.getByteTimeDomainData(buf);
    let sumSq = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sumSq += v * v;
    }
    return Math.sqrt(sumSq / buf.length);
  }

  update(dt) {
    if (!this.isRoomActive()) return;
    if (!this.micEnabled && (!this.speakerEnabled || this.peers.size === 0)) return;
    this._meterTimer += dt;
    if (this._meterTimer < 0.1) return; // 10 Hz lightweight check
    this._meterTimer = 0;

    let changed = false;
    if (this.micEnabled && this._meterAnalyser && this._meterData) {
      if (this._meterCtx?.state === 'suspended') {
        this._meterCtx.resume().catch(() => {});
      }
      const rms = this._calcRms(this._meterAnalyser, this._meterData);
      const speakingNow = rms > 0.024;
      if (speakingNow !== this.localSpeaking) {
        this.localSpeaking = speakingNow;
        this._broadcastMuteState();
        changed = true;
      }
    } else if (this.localSpeaking) {
      this.localSpeaking = false;
      changed = true;
    }

    if (this.speakerEnabled) {
      for (const entry of this.peers.values()) {
        if (entry.rAnalyser && entry.rData) {
          const rRms = this._calcRms(entry.rAnalyser, entry.rData);
          const rSpk = rRms > 0.022;
          if (rSpk !== entry.remoteSpeaking) {
            entry.remoteSpeaking = rSpk;
            if (rSpk) entry.remoteMicOn = true;
            changed = true;
          }
        }
      }
    } else {
      for (const entry of this.peers.values()) {
        if (entry.remoteSpeaking) {
          entry.remoteSpeaking = false;
          changed = true;
        }
      }
    }

    if (changed) this._emitState();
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
    this.micBlocked = false;
    this.localSpeaking = false;
    this.anyRemoteSpeaking = false;
    this.game?.sound?.setVoiceDucking?.(false);
    this._emitState();
  }
}
