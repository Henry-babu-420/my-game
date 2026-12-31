import * as THREE from 'three';

export const F1_RACE_STATES = {
  IDLE: 'IDLE',
  INVITING: 'INVITING',
  GRID_COUNTDOWN: 'GRID_COUNTDOWN',
  RACING: 'RACING',
  FINISH_FREEZE: 'FINISH_FREEZE',
  RESULTS: 'RESULTS',
};

const COUNTDOWN_TOTAL_MS = 3800;
const INVITE_DURATION_MS = 14000;
const FINISH_FREEZE_MS = 3000;
const WRECK_PAUSE_MS = 1650;
const RESPAWN_PROTECT_MS = 2500;

function formatRaceTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00.0';
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${rem}`;
}

export class F1RaceManager {
  constructor(game) {
    this.game = game;
    this.state = F1_RACE_STATES.IDLE;
    this.raceId = null;
    this.raceEpoch = 0;
    this._raceSeq = 0;
    this._dismissedRaceIds = new Set();
    this._activeRaceVehicleIds = [];
    this._pendingRaceTimers = new Set();
    this.laps = 2;

    this.hostName = '';
    this.inviteExpiresAtHostMs = 0;
    this.acceptedMap = new Map(); // key -> { key, peerId, slot, name, carIdx }
    this.declinedSet = new Set();
    this.freeDriveSet = new Set();
    this.rematchReadySet = new Set();

    this.racers = [];
    this.standings = [];
    this.raceStartAtHostMs = 0;
    this.finishAtHostMs = 0;
    this.freezeUntilHostMs = 0;
    this.goHideAtHostMs = 0;

    this._lastCountdownStage = -1;
    this._localWreckUntilHostMs = 0;
    this._localLastExitTapMs = 0;
    this._progressSendTimer = 0;
    this._standingsBroadcastTimer = 0;
    this._uiSyncTimer = 0;
    this._lastHudShown = false;
    this._finishAudioPlayed = false;

    this._onResizeBound = null;
  }

  getLocalKey() {
    const mp = this.game?.mp;
    if (!mp) return 'host';
    return mp.mode === 'host' ? 'host' : (mp.playerId || mp.peer?.id || `slot_${mp.localSlot}`);
  }

  isHost() {
    return this.game?.mp?.mode === 'host';
  }

  syncedNowMs() {
    const mp = this.game?.mp;
    if (mp?.getServerNowMs) return mp.getServerNowMs();
    if (mp?.getSyncedTimeMs) return mp.getSyncedTimeMs();
    return Date.now();
  }

  isRaceActive() {
    return this.state !== F1_RACE_STATES.IDLE;
  }

  isRacingLocal() {
    return this.state === F1_RACE_STATES.RACING && this._getLocalRacer()?.active === true;
  }

  isGridLocked() {
    return this.state === F1_RACE_STATES.GRID_COUNTDOWN;
  }

  isCarInActiveRace(vehIdx) {
    if (!this.isRaceActive() || vehIdx < 0) return false;
    return this.racers.some((r) => r.carIdx === vehIdx && !r.left);
  }

  isInputLocked() {
    if (this.state === F1_RACE_STATES.GRID_COUNTDOWN || this.state === F1_RACE_STATES.FINISH_FREEZE) {
      return true;
    }
    if (this.state === F1_RACE_STATES.RACING && this._localWreckUntilHostMs > this.syncedNowMs()) {
      return true;
    }
    return false;
  }

  canExitVehicle() {
    if (this.state === F1_RACE_STATES.GRID_COUNTDOWN) {
      this.game?.hud?.toast('🏁 Starting Grid par hain — GO! ka wait karein.', 1600);
      return false;
    }
    if (this.state === F1_RACE_STATES.FINISH_FREEZE) {
      this.game?.hud?.toast('🏆 Finish Freeze (3s) chal raha hai!', 1600);
      return false;
    }
    if (this.state === F1_RACE_STATES.RACING && this._localWreckUntilHostMs > this.syncedNowMs()) {
      return false;
    }
    return true;
  }

  handleExitAttempt() {
    if (!this.canExitVehicle()) return false;
    if (this.state === F1_RACE_STATES.RACING) {
      const me = this._getLocalRacer();
      if (me && me.active && !me.finished) {
        const now = performance.now();
        if (now - this._localLastExitTapMs > 2200) {
          this._localLastExitTapMs = now;
          this.game?.hud?.toast('⚠️ Race chal rahi hai! Bahar nikalne (DNF) ke liye [F] dobara dabayein.', 2200);
          return false;
        }
        this._localLastExitTapMs = 0;
      }
    }
    return true;
  }

  notifyLocalExitedVehicle() {
    if (this.state === F1_RACE_STATES.RESULTS || (this.state === F1_RACE_STATES.FINISH_FREEZE && this.syncedNowMs() >= this.freezeUntilHostMs)) {
      this.chooseFreeDrive();
      return;
    }
    if (this.state !== F1_RACE_STATES.RACING) return;
    const me = this._getLocalRacer();
    if (!me || !me.active || me.finished) return;
    me.active = false;
    me.left = true;
    this._sendReliable({ type: 'f1_race_free_drive', raceId: this.raceId, key: this.getLocalKey() });
    this.game?.hud?.toast('🏎️ Aap F1 Race se Free Drive mein aa gaye.', 2400);
    if (this.isHost()) {
      this._broadcastStandings();
    } else {
      this.resetToIdle({ silent: true });
    }
  }

  _sendReliable(payload) {
    const mp = this.game?.mp;
    if (!mp) return;
    if (mp.mode === 'host') mp.broadcastReliable(payload);
    else mp.send(payload);
  }

  _unlockAudio() {
    try {
      this.game?.sound?.init?.();
      if (this.game?.sound?.ctx?.state === 'suspended') {
        this.game.sound.ctx.resume().catch(() => {});
      }
    } catch { /* ignore audio unlock failures */ }
  }

  _playBeep(freq = 440, dur = 0.16, type = 'sine', vol = 0.24) {
    const s = this.game?.sound;
    if (!s || s.muted || !s.ctx) return;
    const ctx = s.ctx;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(s.sfxBus || s.limiter || ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _scheduleTimeout(fn, ms) {
    const id = setTimeout(() => {
      this._pendingRaceTimers.delete(id);
      fn();
    }, ms);
    this._pendingRaceTimers.add(id);
    return id;
  }

  _clearPendingTimers() {
    for (const id of this._pendingRaceTimers) clearTimeout(id);
    this._pendingRaceTimers.clear();
  }

  applyTrackVehicleClearance(activeIds = []) {
    const g = this.game;
    const vehicles = g?.vehicles;
    if (!vehicles) return;
    const f1Loop = g.map?.f1Loop;
    const activeSet = new Set((activeIds || []).filter((x) => typeof x === 'number' && x >= 0));
    this._activeRaceVehicleIds = [...activeSet];

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v) continue;
      if (activeSet.has(i)) {
        v._hiddenForRace = false;
        if (v.group) v.group.visible = true;
        continue;
      }
      if (v === g.player?.vehicle || v.driver || v.remoteControlled) continue;
      const onTrack = v.type === 'f1' || Boolean(f1Loop?.isOnF1Corridor?.(v.group.position.x, v.group.position.z, 8));
      if (!onTrack) continue;

      if (!v._savedRaceHideState) {
        v._savedRaceHideState = {
          x: v.group.position.x,
          y: v.group.position.y,
          z: v.group.position.z,
          yaw: v.group.rotation.y,
          hp: v.hp,
        };
      }
      v._hiddenForRace = true;
      v.group.visible = false;
      v.speed = 0;
      v.longVel = 0;
      v._settledIdle = true;
    }
  }

  _restoreRaceHiddenVehicles() {
    const g = this.game;
    const vehicles = g?.vehicles;
    if (!vehicles) return;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v || !v._hiddenForRace) continue;
      const s = v._savedRaceHideState;
      if (s) {
        let rx = s.x;
        let ry = s.y;
        let rz = s.z;
        const fx = Math.sin(s.yaw || 0);
        const fz = Math.cos(s.yaw || 0);
        for (let attempt = 0; attempt < 5; attempt++) {
          let blocked = g.player?.pos && Math.hypot(g.player.pos.x - rx, g.player.pos.z - rz) < 4.2;
          if (!blocked) {
            for (let j = 0; j < vehicles.length; j++) {
              if (j === i) continue;
              const o = vehicles[j];
              if (!o || o._hiddenForRace) continue;
              if (Math.hypot(o.group.position.x - rx, o.group.position.z - rz) < 4.4) {
                blocked = true;
                break;
              }
            }
          }
          if (!blocked) break;
          rx -= fx * 5.2;
          rz -= fz * 5.2;
        }
        v.group.position.set(rx, ry, rz);
        v.group.rotation.set(0, s.yaw || 0, 0);
      }
      v.speed = 0;
      v.longVel = 0;
      v._settledIdle = false;
      v._hiddenForRace = false;
      v._savedRaceHideState = null;
      if (v.group) v.group.visible = true;
    }
    this._activeRaceVehicleIds = [];
  }

  _playCountdownTone(lightStep) {
    // 5 sequential FIA starting red-light beeps (1..5) + Lights Out / GO chord (0)
    const f1Audio = this.game?.sound?.f1Audio;
    if (f1Audio?.ctx && f1Audio.playStartLightBeep) {
      f1Audio.playStartLightBeep(lightStep, lightStep === 0);
      return;
    }
    if (lightStep >= 1 && lightStep <= 5) {
      const freq = 420 + (lightStep - 1) * 38;
      this._playBeep(freq, 0.15, 'triangle', 0.25);
    } else if (lightStep === 0) {
      this._playBeep(880, 0.24, 'sine', 0.28);
      this._scheduleTimeout(() => this._playBeep(1174.66, 0.30, 'sine', 0.26), 85);
    }
  }

  _playFinishChime() {
    this._playBeep(587.33, 0.14, 'triangle', 0.25);
    this._scheduleTimeout(() => this._playBeep(783.99, 0.16, 'triangle', 0.26), 95);
    this._scheduleTimeout(() => this._playBeep(1046.5, 0.34, 'sine', 0.28), 190);
  }

  _getAllConnectedParticipants() {
    const mp = this.game?.mp;
    const out = [];
    if (!mp) return out;
    if (mp.mode === 'host') {
      out.push({
        key: 'host',
        peerId: 'host',
        slot: mp.localSlot ?? 0,
        name: this.game.getPlayerDisplayName(),
      });
      for (const [pid, rp] of this.game.remotePlayers.entries()) {
        out.push({
          key: pid,
          peerId: pid,
          slot: rp.slot ?? 1,
          name: rp.name || `Player ${(rp.slot ?? 1) + 1}`,
        });
      }
    } else {
      out.push({
        key: this.getLocalKey(),
        peerId: this.getLocalKey(),
        slot: mp.localSlot ?? 1,
        name: this.game.getPlayerDisplayName(),
      });
      for (const [pid, rp] of this.game.remotePlayers.entries()) {
        out.push({
          key: pid,
          peerId: pid,
          slot: rp.slot ?? 0,
          name: rp.name || `Player ${(rp.slot ?? 0) + 1}`,
        });
      }
    }
    return out.sort((a, b) => a.slot - b.slot);
  }

  _getLocalRacer() {
    const myKey = this.getLocalKey();
    return this.racers.find((r) => r.key === myKey || r.slot === this.game?.mp?.localSlot) || null;
  }

  canShowTriggerButton() {
    const g = this.game;
    if (!g || !g.started || !g.mp?.connected) return false;
    if (g.mp.getPeerCount() < 2) return false;
    if (this.state !== F1_RACE_STATES.IDLE) return false;
    return !!(g.player.vehicle && g.player.vehicle.type === 'f1' && !g.player.isPassenger);
  }

  // Triggered from HUD "🏁 F1 Race" button
  requestStartRace() {
    const g = this.game;
    if (!g?.mp?.connected || g.mp.getPeerCount() < 2) {
      g?.hud?.toast('Connect with friends in Couple or Squad mode to start F1 Race!');
      return;
    }
    this._unlockAudio();

    if (this.state !== F1_RACE_STATES.IDLE) return;
    const myCarIdx = g.player.vehicle?.type === 'f1' ? g.vehicles.indexOf(g.player.vehicle) : -1;

    if (this.isHost()) {
      this._beginInvite({
        preAccepted: [{
          key: 'host',
          peerId: 'host',
          slot: g.mp.localSlot ?? 0,
          name: g.getPlayerDisplayName(),
          carIdx: myCarIdx,
        }],
      });
    } else {
      this._sendReliable({
        type: 'f1_race_request',
        name: g.getPlayerDisplayName(),
        slot: g.mp.localSlot ?? 1,
        carIdx: myCarIdx,
      });
      g.hud?.toast('🏁 F1 Race request sent to Room Host!', 2400);
    }
  }

  _beginInvite({ preAccepted = [], extraCarPrefs = null } = {}) {
    if (!this.isHost()) return;
    const g = this.game;
    this._raceSeq += 1;
    this.raceEpoch += 1;
    this.raceId = `f1r_${Date.now().toString(36)}_${this._raceSeq}`;
    this.state = F1_RACE_STATES.INVITING;
    this.laps = 2;
    this.hostName = g.getPlayerDisplayName();
    const nowHost = this.syncedNowMs();
    this.inviteExpiresAtHostMs = nowHost + INVITE_DURATION_MS;
    this.acceptedMap.clear();
    this.declinedSet.clear();
    this.freeDriveSet.clear();
    this.rematchReadySet.clear();
    this.standings = [];
    this._finishAudioPlayed = false;

    const myCarIdx = g.player.vehicle?.type === 'f1' ? g.vehicles.indexOf(g.player.vehicle) : -1;
    if (preAccepted.length === 0) {
      this.acceptedMap.set('host', {
        key: 'host',
        peerId: 'host',
        slot: g.mp.localSlot ?? 0,
        name: this.hostName,
        carIdx: myCarIdx,
      });
    } else {
      for (const a of preAccepted) {
        this.acceptedMap.set(a.key, a);
      }
      if (!this.acceptedMap.has('host')) {
        this.acceptedMap.set('host', {
          key: 'host',
          peerId: 'host',
          slot: g.mp.localSlot ?? 0,
          name: this.hostName,
          carIdx: myCarIdx,
        });
      }
    }
    if (extraCarPrefs) {
      for (const [k, idx] of extraCarPrefs.entries()) {
        if (this.acceptedMap.has(k)) this.acceptedMap.get(k).carIdx = idx;
      }
    }

    this._sendReliable({
      type: 'f1_race_invite',
      raceId: this.raceId,
      raceEpoch: this.raceEpoch,
      hostSlot: g.mp.localSlot ?? 0,
      hostName: this.hostName,
      hostNowMs: nowHost,
      expiresAtHostMs: this.inviteExpiresAtHostMs,
      laps: 2,
      acceptedKeys: [...this.acceptedMap.keys()],
    });

    this._syncInviteUI();
    this._checkInviteAutoAdvance();
  }

  acceptInvite() {
    if (this.state !== F1_RACE_STATES.INVITING || !this.raceId) return;
    this._unlockAudio();
    const g = this.game;
    const myKey = this.getLocalKey();
    const myCarIdx = g.player.vehicle?.type === 'f1' ? g.vehicles.indexOf(g.player.vehicle) : -1;

    if (this.isHost()) {
      this.acceptedMap.set('host', {
        key: 'host',
        peerId: 'host',
        slot: g.mp.localSlot ?? 0,
        name: g.getPlayerDisplayName(),
        carIdx: myCarIdx,
      });
      this._syncInviteUI();
      this._checkInviteAutoAdvance();
    } else {
      this.acceptedMap.set(myKey, {
        key: myKey,
        peerId: myKey,
        slot: g.mp.localSlot ?? 1,
        name: g.getPlayerDisplayName(),
        carIdx: myCarIdx,
      });
      this._sendReliable({
        type: 'f1_race_accept',
        raceId: this.raceId,
        key: myKey,
        name: g.getPlayerDisplayName(),
        slot: g.mp.localSlot ?? 1,
        carIdx: myCarIdx,
      });
      g.hud?.hideF1InviteModal?.();
      g.hud?.toast('🏁 Accepted! Waiting for Host / racers...', 2600);
    }
  }

  declineInvite() {
    if (this.state !== F1_RACE_STATES.INVITING || !this.raceId) return;
    const myKey = this.getLocalKey();
    if (this.isHost()) {
      this.cancelInvite('Host cancelled F1 Race.');
      return;
    }
    this._sendReliable({ type: 'f1_race_decline', raceId: this.raceId, key: myKey });
    this.resetToIdle({ silent: true });
    this.game?.hud?.toast('Declined F1 Race invite.');
  }

  hostStartNow() {
    if (!this.isHost() || this.state !== F1_RACE_STATES.INVITING) return;
    if (this.acceptedMap.size < 2) {
      this.game?.hud?.toast('Kam se kam 2 players Accept karein tab Race start hogi!');
      return;
    }
    this._unlockAudio();
    this._launchGridCountdown();
  }

  cancelInvite(reason = 'Race cancelled — not enough racers') {
    if (!this.isHost()) return;
    const rid = this.raceId;
    this._sendReliable({ type: 'f1_race_cancel', raceId: rid, reason });
    this.resetToIdle({ silent: true });
    this.game?.hud?.toast(reason);
  }

  _checkInviteAutoAdvance() {
    if (!this.isHost() || this.state !== F1_RACE_STATES.INVITING) return;
    const peers = this._getAllConnectedParticipants();
    let allResponded = true;
    for (const p of peers) {
      if (!this.acceptedMap.has(p.key) && !this.declinedSet.has(p.key)) {
        allResponded = false;
        break;
      }
    }
    if (allResponded) {
      if (this.acceptedMap.size >= 2) {
        this._launchGridCountdown();
      } else {
        this.cancelInvite('Race cancelled — not enough racers');
      }
    }
  }

  _launchGridCountdown() {
    if (!this.isHost()) return;
    const g = this.game;
    const f1Loop = g.map?.f1Loop;
    if (!f1Loop?.getGridPose) return;

    const racersList = [...this.acceptedMap.values()].sort((a, b) => a.slot - b.slot);
    if (racersList.length < 2) {
      this.cancelInvite('Race cancelled — not enough racers');
      return;
    }

    if (racersList.length >= 5) {
      g.ensureFifthF1Car?.();
    }

    const allF1Indices = [];
    for (let i = 0; i < g.vehicles.length; i++) {
      if (g.vehicles[i].type === 'f1') allF1Indices.push(i);
    }

    const usedF1 = new Set();
    const assignments = [];

    // First keep any valid preferred F1 car already driven
    for (const r of racersList) {
      if (r.carIdx >= 0 && g.vehicles[r.carIdx]?.type === 'f1' && !usedF1.has(r.carIdx)) {
        usedF1.add(r.carIdx);
      } else {
        r.carIdx = -1;
      }
    }

    // Assign remaining F1 cars cleanly
    for (let i = 0; i < racersList.length; i++) {
      const r = racersList[i];
      if (r.carIdx < 0) {
        const freeIdx = allF1Indices.find((idx) => !usedF1.has(idx));
        if (freeIdx !== undefined) {
          r.carIdx = freeIdx;
          usedF1.add(freeIdx);
        } else {
          r.carIdx = allF1Indices[i % allF1Indices.length];
        }
      }
      const veh = g.vehicles[r.carIdx];
      const pose = f1Loop.getGridPose(i, racersList.length);
      const numLabel = veh?.f1Number || (veh?.f1LiveryKey?.match(/\d+/)?.[0]) || String(i + 1).padStart(2, '0');
      assignments.push({
        key: r.key,
        peerId: r.peerId,
        slot: r.slot,
        name: r.name,
        carIdx: r.carIdx,
        carNumber: numLabel,
        carName: veh?.name || `F1-${numLabel}`,
        gridSlot: i,
        x: Number(pose.x.toFixed(3)),
        y: Number(pose.y.toFixed(3)),
        z: Number(pose.z.toFixed(3)),
        yaw: Number(pose.yaw.toFixed(4)),
      });
    }

    const nowHost = this.syncedNowMs();
    const raceStartAtHostMs = nowHost + COUNTDOWN_TOTAL_MS;
    const activeRaceVehicleIds = [...new Set(assignments.map((a) => a.carIdx))];

    const payload = {
      type: 'f1_race_grid',
      raceId: this.raceId,
      raceEpoch: this.raceEpoch,
      laps: this.laps,
      hostNowMs: nowHost,
      raceStartAtHostMs,
      totalRacers: assignments.length,
      activeRaceVehicleIds,
      assignments,
    };

    this._sendReliable(payload);
    this._enterGridCountdown(payload);
  }

  _clearLocalForGrid() {
    const g = this.game;
    const p = g.player;
    if (!p) return;

    p.sittingSpot = null;
    p.waterSlideState = null;
    p.waterTubeState = null;
    p.amusementRideState = null;
    p.flightIdx = -1;
    p.flightSeat = null;
    p.trainIdx = -1;
    p.trainCoachIdx = -1;
    p.trainSeat = null;
    p.inWater = false;
    p.scubaEnabled = false;
    p.hp = 100;

    if (p.vehicle) {
      const oldV = p.vehicle;
      const oldIdx = g.vehicles.indexOf(oldV);
      if (p.isPassenger) oldV.passenger = null;
      else oldV.driver = null;
      if (g.mp?.connected && oldIdx >= 0) {
        g.mp.send({ type: 'vehicle_exit', vehIdx: oldIdx, isPass: p.isPassenger });
      }
      p.vehicle = null;
      p.isPassenger = false;
    }

    g.hud?.closePhone?.();
    g.hud?.closeCanteenMenu?.();
    g.hud?.closeDJMenu?.(false);
    g.hud?.toggleWorldMap?.(false);
    g.hud?.toggleRomanceMenu?.(false);
    g.hud?.hideDialogue?.();
    g.hud?.hideF1InviteModal?.();
    g.hud?.hideF1ResultsModal?.();
  }

  _enterGridCountdown(data) {
    const g = this.game;
    const assignments = Array.isArray(data.assignments) ? data.assignments : [];
    if (assignments.length >= 5) {
      g.ensureFifthF1Car?.();
    }

    this.raceId = data.raceId;
    if (typeof data.raceEpoch === 'number') {
      this.raceEpoch = Math.max(this.raceEpoch, data.raceEpoch);
    }
    this._dismissedRaceIds.delete(this.raceId);
    this.laps = data.laps || 2;
    this.state = F1_RACE_STATES.GRID_COUNTDOWN;
    this.raceStartAtHostMs = data.raceStartAtHostMs;
    this.goHideAtHostMs = 0;
    this._lastCountdownStage = -1;
    this._localWreckUntilHostMs = 0;
    this._localLastExitTapMs = 0;
    this._progressSendTimer = 0;
    this._standingsBroadcastTimer = 0;
    this._finishAudioPlayed = false;
    this.standings = [];
    this.rematchReadySet.clear();
    this.freeDriveSet.clear();

    const myKey = this.getLocalKey();
    const mySlot = g.mp?.localSlot ?? 0;

    this.racers = assignments.map((a) => ({
      ...a,
      lap: 1,
      nextCpIdx: 0,
      progressPct: 0,
      finished: false,
      finishTimeMs: 0,
      active: true,
      left: false,
    }));

    const amParticipant = this.racers.some((r) => r.key === myKey || r.slot === mySlot);
    const activeVehIds = Array.isArray(data.activeRaceVehicleIds)
      ? data.activeRaceVehicleIds
      : assignments.map((a) => a.carIdx);
    if (!amParticipant) {
      // Spectators stay free roaming cleanly while unused race/track vehicles stay clear
      g.hud?.hideF1InviteModal?.();
      g.hud?.hideF1ResultsModal?.();
      this.applyTrackVehicleClearance(activeVehIds);
      return;
    }

    this._clearLocalForGrid();
    g.map?.f1Loop?.resetSoloLapState?.();
    this._restoreRaceHiddenVehicles();

    // Position every assigned F1 car cleanly onto the grid
    for (const r of this.racers) {
      const v = g.vehicles[r.carIdx];
      if (!v) continue;
      v.resetAtPose(r.x, r.y, r.z, r.yaw, { boost: 100 });
      v._raceProtectUntilMs = 0;
      v.remoteControlled = false;
      v.driver = null;
      v.passenger = null;

      const isMe = r.key === myKey || r.slot === mySlot;
      if (isMe) {
        g.player.vehicle = v;
        g.player.isPassenger = false;
        v.driver = g.localChar;
        g.player.pos.set(r.x, r.y, r.z);
        g.player.yaw = r.yaw;
        g.player.rig.group.position.set(r.x, r.y, r.z);
        g.player.rig.group.rotation.set(0, r.yaw, 0);
        g.f1CamMode = 'close';
        g.airCockpitCam = false;
        g.freeLookHoldTimer = 0;
        g.camYaw = r.yaw + Math.PI;
        g.camPitch = 0.22;
        g._f1CamRelReady = false;
        g._remoteVehDrivers?.delete(r.carIdx);
        g.mp?.send({ type: 'vehicle_enter', vehIdx: r.carIdx, isPass: false });
      } else {
        v.remoteControlled = true;
        g._remoteVehDrivers?.set(r.carIdx, r.peerId || r.key);
      }
    }

    this.applyTrackVehicleClearance(activeVehIds);
    g.updateCamera?.(1.0);
    g.hud?.updateVehicleHUD?.(g.player.vehicle);
    g.hud?.setF1RaceButtonVisible?.(false);
    g.hud?.updateF1RaceHUD?.(this._buildLocalHudSnapshot());
  }

  _scoreRacer(r) {
    if (r.left) return -1e9 - (r.gridSlot || 0);
    if (r.finished) return 1e9 - (r.finishTimeMs || 0);
    let pct = r.progressPct || 0;
    if (r.nextCpIdx === 0 && pct > 0.85) pct = 0.0;
    else if (r.nextCpIdx >= 4 && pct < 0.15) pct = 1.0;
    return r.lap * 100000 + r.nextCpIdx * 10000 + Math.round(pct * 9000);
  }

  _computeSortedStandings() {
    return [...this.racers].sort((a, b) => this._scoreRacer(b) - this._scoreRacer(a));
  }

  _buildLocalHudSnapshot() {
    const sorted = this._computeSortedStandings();
    const myKey = this.getLocalKey();
    const mySlot = this.game?.mp?.localSlot ?? 0;
    const myIdx = sorted.findIndex((r) => r.key === myKey || r.slot === mySlot);
    const me = myIdx >= 0 ? sorted[myIdx] : null;
    const elapsedMs = this.state === F1_RACE_STATES.RACING
      ? Math.max(0, this.syncedNowMs() - this.raceStartAtHostMs)
      : 0;
    let gapSec = 0;
    if (sorted.length >= 2 && me && myIdx > 0) {
      const lead = sorted[0];
      const leadTotal = (lead.lap - 1) + ((lead.nextCpIdx * 0.20) + Math.min(0.19, (lead.progressPct || 0) * 0.20));
      const meTotal = (me.lap - 1) + ((me.nextCpIdx * 0.20) + Math.min(0.19, (me.progressPct || 0) * 0.20));
      const lapLen = this.game?.map?.f1Loop?.loopLength || 2800;
      const distMeters = Math.max(0, (leadTotal - meTotal) * lapLen);
      gapSec = Number((distMeters / 72).toFixed(2));
    }
    return {
      state: this.state,
      pos: myIdx >= 0 ? myIdx + 1 : 1,
      total: sorted.length,
      lap: me ? Math.min(this.laps, me.lap) : 1,
      laps: this.laps,
      sector: me ? `${Math.min(4, me.nextCpIdx + 1)}/4` : '1/4',
      elapsedMs,
      gapSec,
      wrecked: this._localWreckUntilHostMs > this.syncedNowMs(),
      rows: sorted.slice(0, 5).map((r, idx) => ({
        rank: idx + 1,
        name: r.name,
        carNumber: r.carNumber,
        isLocal: r.key === myKey || r.slot === mySlot,
        left: !!r.left,
        lap: r.lap,
        pct: Math.round((r.nextCpIdx * 20) + Math.min(19, (r.progressPct || 0) * 20)),
      })),
    };
  }

  handleLocalWreck(vehicle) {
    if (!vehicle || this.state !== F1_RACE_STATES.RACING) return;
    const nowSync = this.syncedNowMs();
    if (this._localWreckUntilHostMs > nowSync) return;
    if (vehicle._raceProtectUntilMs > performance.now()) return;

    const g = this.game;
    this._localWreckUntilHostMs = nowSync + WRECK_PAUSE_MS;
    vehicle.speed = 0;
    vehicle.longVel = 0;
    vehicle.destroyed = false;
    vehicle.hp = 0;
    vehicle.isBoosting = false;
    vehicle.boostIntensity = 0;

    g.particles?.emitExplosion?.(vehicle.group.position);
    g.sound?.playExplosion?.();
    g.hud?.flashDamage?.(420);
    g.hud?.showF1WreckBanner?.(true);
    g.hud?.toast('💥 Car wrecked! Track par respawn ho rahi hai...', 1600);
  }

  _completeLocalRespawn() {
    const g = this.game;
    const v = g.player?.vehicle;
    const me = this._getLocalRacer();
    const f1Loop = g.map?.f1Loop;
    this._localWreckUntilHostMs = 0;
    g.hud?.showF1WreckBanner?.(false);

    if (!v || !me || !f1Loop?.getCheckpointPose) return;

    const lastPassedCp = me.nextCpIdx > 0 ? me.nextCpIdx - 1 : -1;
    const pose = f1Loop.getCheckpointPose(lastPassedCp);
    v.resetAtPose(pose.x, pose.y, pose.z, pose.yaw, { boost: Math.max(50, v.boostMeter || 0) });
    v._raceProtectUntilMs = performance.now() + RESPAWN_PROTECT_MS;

    g.player.pos.set(pose.x, pose.y, pose.z);
    g.player.yaw = pose.yaw;
    g.player.hp = 100;
    g.freeLookHoldTimer = 0;
    g.camYaw = pose.yaw + Math.PI;
    g._f1CamRelReady = false;
    g.updateCamera?.(1.0);

    const carIdx = g.vehicles.indexOf(v);
    this._sendReliable({
      type: 'f1_race_respawn',
      raceId: this.raceId,
      key: me.key,
      carIdx,
      x: Number(pose.x.toFixed(3)),
      y: Number(pose.y.toFixed(3)),
      z: Number(pose.z.toFixed(3)),
      yaw: Number(pose.yaw.toFixed(4)),
      protectMs: RESPAWN_PROTECT_MS,
    });
    g.hud?.toast(`🔄 Respawned on track (Lap ${me.lap}/${this.laps}) — Keep pushing!`, 2000);
  }

  _triggerRaceFinish(winnerRacer, finishTimeMs) {
    if (!this.isHost() || this.state !== F1_RACE_STATES.RACING) return;
    if (winnerRacer) {
      winnerRacer.finished = true;
      winnerRacer.finishTimeMs = Math.max(100, Math.round(finishTimeMs));
      winnerRacer.lap = this.laps;
      winnerRacer.nextCpIdx = 4;
      winnerRacer.progressPct = 1;
    }

    const sorted = this._computeSortedStandings();
    const standings = sorted.map((r, i) => {
      let progressLabel = 'LEFT';
      if (r.finished) {
        progressLabel = formatRaceTime(r.finishTimeMs);
      } else if (!r.left) {
        let lapPct = Math.round(((r.nextCpIdx + (r.progressPct || 0) * 0.25) / 5) * 100);
        lapPct = Math.max(5, Math.min(99, Math.round(((r.nextCpIdx * 20) + Math.min(19, (r.progressPct || 0) * 20)))));
        progressLabel = `LAP ${r.lap} · ${lapPct}%`;
      }
      return {
        pos: i + 1,
        key: r.key,
        slot: r.slot,
        name: r.name,
        carNumber: r.carNumber,
        carName: r.carName,
        finished: !!r.finished,
        finishTimeMs: r.finishTimeMs || 0,
        left: !!r.left,
        progressLabel,
      };
    });

    const finishNow = this.syncedNowMs();
    const payload = {
      type: 'f1_race_finish',
      raceId: this.raceId,
      raceEpoch: this.raceEpoch,
      finishAtHostMs: finishNow,
      freezeUntilHostMs: finishNow + FINISH_FREEZE_MS,
      standings,
    };
    this._sendReliable(payload);
    this._enterFinishFreeze(payload);
  }

  _enterFinishFreeze(data) {
    if (data?.raceId && this._dismissedRaceIds.has(data.raceId)) return;
    if (typeof data?.raceEpoch === 'number' && data.raceEpoch < this.raceEpoch) return;
    if (this.state === F1_RACE_STATES.FINISH_FREEZE || this.state === F1_RACE_STATES.RESULTS) return;
    this.state = F1_RACE_STATES.FINISH_FREEZE;
    this.finishAtHostMs = data.finishAtHostMs || this.syncedNowMs();
    this.freezeUntilHostMs = data.freezeUntilHostMs || (this.finishAtHostMs + FINISH_FREEZE_MS);
    this.standings = Array.isArray(data.standings) ? data.standings : [];
    this._localWreckUntilHostMs = 0;
    this.rematchReadySet.clear();
    this.freeDriveSet.clear();

    const g = this.game;
    const v = g.player?.vehicle;
    if (v) {
      v.speed = 0;
      v.longVel = 0;
      v.isBoosting = false;
      v.boostIntensity = 0;
    }

    g.hud?.showF1WreckBanner?.(false);
    g.hud?.hideF1Countdown?.();
    if (!this._finishAudioPlayed) {
      this._finishAudioPlayed = true;
      this._playFinishChime();
      this.game?.map?.f1Loop?.triggerCrowdCheer?.(1.0);
      this.game?.sound?.triggerF1CrowdCheer?.(1.0, true);
    }

    g.hud?.showF1ResultsModal?.({
      standings: this.standings,
      localKey: this.getLocalKey(),
      localSlot: g.mp?.localSlot ?? 0,
      lockedSec: 3,
      rematchCount: 0,
      totalPlayers: this.standings.filter((s) => !s.left).length,
      localRematchReady: false,
      isHost: this.isHost(),
    });
  }

  dismissResultsToFreeDrive() {
    if (this.state !== F1_RACE_STATES.RESULTS && this.state !== F1_RACE_STATES.FINISH_FREEZE) return false;
    this.chooseFreeDrive(true);
    return true;
  }

  chooseFreeDrive(forceDismiss = false) {
    const unlocked = this.state === F1_RACE_STATES.RESULTS
      || (this.state === F1_RACE_STATES.FINISH_FREEZE && (forceDismiss || this.syncedNowMs() >= this.freezeUntilHostMs));
    if (!unlocked) {
      this.game?.hud?.hideF1ResultsModal?.();
      return;
    }
    const rid = this.raceId;
    if (rid) this._dismissedRaceIds.add(rid);
    this.raceEpoch += 1;
    this._clearPendingTimers();
    this._sendReliable({
      type: 'f1_race_free_drive',
      raceId: rid,
      raceEpoch: this.raceEpoch,
      hostEnded: this.isHost(),
      key: this.getLocalKey(),
    });
    this.resetToIdle({ silent: true });
    this.game?.hud?.toast('🚗 Free Drive resumed — maze se chandil ghoomein!', 2400);
  }

  chooseRaceAgain() {
    const unlocked = this.state === F1_RACE_STATES.RESULTS
      || (this.state === F1_RACE_STATES.FINISH_FREEZE && this.syncedNowMs() >= this.freezeUntilHostMs);
    if (!unlocked) return;
    this._unlockAudio();
    this._clearPendingTimers();
    const myKey = this.getLocalKey();
    const rid = this.raceId;
    this.rematchReadySet.add(myKey);
    this._sendReliable({
      type: 'f1_race_rematch_ready',
      raceId: rid,
      raceEpoch: this.raceEpoch,
      key: myKey,
      name: this.game?.getPlayerDisplayName?.(),
    });

    if (this.isHost()) {
      const carPrefs = new Map();
      for (const r of this.racers) carPrefs.set(r.key, r.carIdx);

      const connected = this._getAllConnectedParticipants();
      const preAccepted = [];
      for (const p of connected) {
        if (p.key === 'host' || this.rematchReadySet.has(p.key)) {
          preAccepted.push({
            key: p.key,
            peerId: p.peerId,
            slot: p.slot,
            name: p.name,
            carIdx: carPrefs.get(p.key) ?? -1,
          });
        }
      }
      if (rid) this._dismissedRaceIds.add(rid);
      this.game?.hud?.hideF1ResultsModal?.();
      this._restoreRaceHiddenVehicles();

      // If everyone still connected (and not on Free Drive) already clicked Race Karo and >= 2 ready -> launch straight to Grid!
      const waitingOthers = connected.filter((p) => p.key !== 'host' && !this.rematchReadySet.has(p.key) && !this.freeDriveSet.has(p.key));
      if (preAccepted.length >= 2 && waitingOthers.length === 0) {
        this._raceSeq += 1;
        this.raceEpoch += 1;
        this.raceId = `f1r_${Date.now().toString(36)}_${this._raceSeq}`;
        this.acceptedMap.clear();
        for (const a of preAccepted) this.acceptedMap.set(a.key, a);
        this.state = F1_RACE_STATES.INVITING;
        this._launchGridCountdown();
      } else {
        this._beginInvite({ preAccepted, extraCarPrefs: carPrefs });
      }
    } else {
      this._refreshResultsOverlay();
      this.game?.hud?.toast('🏁 Rematch Ready! Waiting for Host...', 2000);
    }
  }

  _refreshResultsOverlay() {
    if (this.state !== F1_RACE_STATES.FINISH_FREEZE && this.state !== F1_RACE_STATES.RESULTS) return;
    if (this.raceId && this._dismissedRaceIds.has(this.raceId)) return;
    const myKey = this.getLocalKey();
    const lockMsLeft = Math.max(0, this.freezeUntilHostMs - this.syncedNowMs());
    if (this.state === F1_RACE_STATES.FINISH_FREEZE && lockMsLeft <= 0) {
      this.state = F1_RACE_STATES.RESULTS;
    }
    this.game?.hud?.showF1ResultsModal?.({
      standings: this.standings,
      localKey: myKey,
      localSlot: this.game?.mp?.localSlot ?? 0,
      lockedSec: this.state === F1_RACE_STATES.FINISH_FREEZE ? Math.ceil(lockMsLeft / 1000) : 0,
      rematchCount: this.rematchReadySet.size,
      totalPlayers: this.standings.filter((s) => !s.left).length,
      localRematchReady: this.rematchReadySet.has(myKey),
      isHost: this.isHost(),
    });
  }

  _syncInviteUI() {
    const g = this.game;
    if (!g?.hud) return;
    if (this.state !== F1_RACE_STATES.INVITING) {
      g.hud.hideF1InviteModal?.();
      g.hud.setF1InvitePill?.(null);
      return;
    }
    const nowHost = this.syncedNowMs();
    const secLeft = Math.max(0, Math.ceil((this.inviteExpiresAtHostMs - nowHost) / 1000));
    const myKey = this.getLocalKey();
    const totalConnected = Math.max(2, g.mp?.getPeerCount?.() || 2);

    if (this.isHost() || this.acceptedMap.has(myKey)) {
      g.hud.hideF1InviteModal?.();
      g.hud.setF1InvitePill?.({
        readyCount: this.acceptedMap.size,
        totalCount: totalConnected,
        secLeft,
        canStart: this.isHost() && this.acceptedMap.size >= 2,
        isHost: this.isHost(),
      });
    } else if (!this.declinedSet.has(myKey)) {
      g.hud.setF1InvitePill?.(null);
      g.hud.showF1InviteModal?.({
        hostName: this.hostName || 'Host',
        laps: this.laps,
        secLeft,
      });
    }
  }

  _broadcastStandings() {
    if (!this.isHost() || this.state !== F1_RACE_STATES.RACING) return;
    const sorted = this._computeSortedStandings();
    this._sendReliable({
      type: 'f1_race_standings',
      raceId: this.raceId,
      standings: sorted.map((r) => ({
        key: r.key,
        slot: r.slot,
        lap: r.lap,
        nextCpIdx: r.nextCpIdx,
        progressPct: Number((r.progressPct || 0).toFixed(3)),
        finished: r.finished,
        finishTimeMs: r.finishTimeMs,
        left: r.left,
      })),
    });
  }

  update(dt) {
    const g = this.game;
    if (!g?.started) return;

    // Update top-right "🏁 F1 Race" button visibility
    g.hud?.setF1RaceButtonVisible?.(this.canShowTriggerButton());

    if (this.state === F1_RACE_STATES.IDLE) return;

    if (this.state === F1_RACE_STATES.INVITING) {
      const nowHost = this.syncedNowMs();
      this._uiSyncTimer += dt;
      if (this._uiSyncTimer >= 0.25) {
        this._uiSyncTimer = 0;
        this._syncInviteUI();
      }
      if (this.isHost() && nowHost >= this.inviteExpiresAtHostMs) {
        if (this.acceptedMap.size >= 2) this._launchGridCountdown();
        else this.cancelInvite('Race cancelled — not enough racers');
      }
      return;
    }

    if (this.state === F1_RACE_STATES.GRID_COUNTDOWN) {
      const nowHost = this.syncedNowMs();
      const effectiveRem = this.raceStartAtHostMs - nowHost;

      let lightStep = 0;
      if (effectiveRem > 3040) lightStep = 1;
      else if (effectiveRem > 2280) lightStep = 2;
      else if (effectiveRem > 1520) lightStep = 3;
      else if (effectiveRem > 760) lightStep = 4;
      else if (effectiveRem > 0) lightStep = 5;
      else lightStep = 0;

      if (lightStep !== this._lastCountdownStage) {
        this._lastCountdownStage = lightStep;
        this._playCountdownTone(lightStep);
      }

      if (effectiveRem <= 0) {
        this.state = F1_RACE_STATES.RACING;
        this.goHideAtHostMs = nowHost + 750;
        g.hud?.showF1Countdown?.('GO!', 0, true);
        g.map?.f1Loop?.setGantryLights?.(0, true);
        g.map?.f1Loop?.triggerCrowdCheer?.(1.0);
        g.sound?.triggerF1CrowdCheer?.(1.0, true);
        g.hud?.toast('🚦 GO! GO! GO! 2-Lap Chandil F1 Race Started!', 2200);
      } else {
        const text = lightStep <= 1 ? '3' : lightStep <= 3 ? '2' : '1';
        g.hud?.showF1Countdown?.(text, lightStep, false);
        g.map?.f1Loop?.setGantryLights?.(lightStep, false);
      }
      return;
    }

    if (this.state === F1_RACE_STATES.RACING) {
      const nowSync = this.syncedNowMs();
      if (this.goHideAtHostMs > 0 && nowSync >= this.goHideAtHostMs) {
        this.goHideAtHostMs = 0;
        g.hud?.hideF1Countdown?.();
        g.map?.f1Loop?.setGantryLights?.(0, false);
      }

      if (this._localWreckUntilHostMs > 0 && nowSync >= this._localWreckUntilHostMs) {
        this._completeLocalRespawn();
      }

      const me = this._getLocalRacer();
      const v = g.player?.vehicle;
      const f1Loop = g.map?.f1Loop;
      if (me && me.active && !me.finished && v && v.type === 'f1' && f1Loop && this._localWreckUntilHostMs <= 0) {
        const p = v.group.position;
        me.progressPct = f1Loop.getProgressAt(p);

        if (me.nextCpIdx < f1Loop.checkpoints.length) {
          const cp = f1Loop.checkpoints[me.nextCpIdx];
          if (Math.hypot(p.x - cp.x, p.z - cp.z) < 25) {
            me.nextCpIdx += 1;
            this._playBeep(660, 0.09, 'sine', 0.14);
            g.hud?.toast(`🏁 Sector ${me.nextCpIdx}/4 — ${cp.name}`, 1800);
          }
        } else {
          // All 4 sectors passed sequentially -> Start/Finish line completes the lap!
          if (Math.hypot(p.x - 520, p.z + 160) < 20) {
            if (me.lap < this.laps) {
              me.lap += 1;
              me.nextCpIdx = 0;
              this._playBeep(784, 0.18, 'triangle', 0.22);
              g.map?.f1Loop?.triggerCrowdCheer?.(0.9);
              g.sound?.triggerF1CrowdCheer?.(0.9, false);
              g.hud?.toast(`🔥 FINAL LAP (${me.lap}/${this.laps})!`, 2400);
              this._sendReliable({
                type: 'f1_race_progress',
                raceId: this.raceId,
                key: me.key,
                lap: me.lap,
                nextCpIdx: me.nextCpIdx,
                progressPct: me.progressPct,
              });
            } else {
              const finishTimeMs = Math.max(100, Math.round(this.syncedNowMs() - this.raceStartAtHostMs));
              me.finished = true;
              me.finishTimeMs = finishTimeMs;
              if (this.isHost()) {
                this._triggerRaceFinish(me, finishTimeMs);
                return;
              } else {
                this._sendReliable({
                  type: 'f1_race_crossed_finish',
                  raceId: this.raceId,
                  key: me.key,
                  finishTimeMs,
                });
              }
            }
          }
        }

        // Throttled live progress packet (~6 Hz)
        this._progressSendTimer += dt;
        if (!this.isHost() && this._progressSendTimer >= 0.16) {
          this._progressSendTimer = 0;
          this._sendReliable({
            type: 'f1_race_progress',
            raceId: this.raceId,
            key: me.key,
            lap: me.lap,
            nextCpIdx: me.nextCpIdx,
            progressPct: Number(me.progressPct.toFixed(3)),
          });
        }
      }

      if (this.isHost()) {
        this._standingsBroadcastTimer += dt;
        if (this._standingsBroadcastTimer >= 0.20) {
          this._standingsBroadcastTimer = 0;
          this._broadcastStandings();
        }
      }

      this._uiSyncTimer += dt;
      if (this._uiSyncTimer >= 0.08) {
        this._uiSyncTimer = 0;
        g.hud?.updateF1RaceHUD?.(this._buildLocalHudSnapshot());
      }
      return;
    }

    if (this.state === F1_RACE_STATES.FINISH_FREEZE) {
      const v = g.player?.vehicle;
      if (v) {
        v.speed = 0;
        v.isBoosting = false;
      }
      this._uiSyncTimer += dt;
      if (this.syncedNowMs() >= this.freezeUntilHostMs) {
        this.state = F1_RACE_STATES.RESULTS;
        this._refreshResultsOverlay();
      } else if (this._uiSyncTimer >= 0.25) {
        this._uiSyncTimer = 0;
        this._refreshResultsOverlay();
      }
      return;
    }
  }

  getSnapshotState() {
    if (this.state === F1_RACE_STATES.IDLE) return null;
    return {
      state: this.state,
      raceId: this.raceId,
      raceEpoch: this.raceEpoch,
      laps: this.laps,
      hostName: this.hostName,
      inviteExpiresAtHostMs: this.inviteExpiresAtHostMs,
      raceStartAtHostMs: this.raceStartAtHostMs,
      finishAtHostMs: this.finishAtHostMs,
      freezeUntilHostMs: this.freezeUntilHostMs,
      activeRaceVehicleIds: [...this._activeRaceVehicleIds],
      racers: this.racers.map((r) => ({ ...r })),
      standings: this.standings.map((s) => ({ ...s })),
    };
  }

  applySnapshotState(snap) {
    if (!snap || !snap.raceId || snap.state === F1_RACE_STATES.IDLE) return;
    if (this._dismissedRaceIds.has(snap.raceId)) return;
    if (typeof snap.raceEpoch === 'number' && snap.raceEpoch < this.raceEpoch) return;
    if (this.raceId === snap.raceId && this.state !== F1_RACE_STATES.IDLE) return;
    const g = this.game;
    this.raceId = snap.raceId;
    if (typeof snap.raceEpoch === 'number') this.raceEpoch = Math.max(this.raceEpoch, snap.raceEpoch);
    this.laps = snap.laps || 2;
    this.hostName = snap.hostName || 'Host';
    this.inviteExpiresAtHostMs = snap.inviteExpiresAtHostMs || 0;
    this.raceStartAtHostMs = snap.raceStartAtHostMs || 0;
    this.finishAtHostMs = snap.finishAtHostMs || 0;
    this.freezeUntilHostMs = snap.freezeUntilHostMs || (this.finishAtHostMs + FINISH_FREEZE_MS);
    this.racers = Array.isArray(snap.racers) ? snap.racers.map((r) => ({ ...r })) : [];
    this.standings = Array.isArray(snap.standings) ? snap.standings.map((s) => ({ ...s })) : [];
    if (this.racers.length >= 5) g?.ensureFifthF1Car?.();
    this.state = snap.state;
    const mySlot = g?.mp?.localSlot ?? 1;
    const me = this.racers.find((r) => r.slot === mySlot);
    if (me && !me.left && (this.state === F1_RACE_STATES.GRID_COUNTDOWN || this.state === F1_RACE_STATES.RACING)) {
      me.key = this.getLocalKey();
      me.peerId = me.key;
      const v = g?.vehicles?.[me.carIdx];
      if (v && g?.player) {
        const cpIdx = me.nextCpIdx > 0 ? me.nextCpIdx - 1 : -1;
        const pose = this.state === F1_RACE_STATES.GRID_COUNTDOWN
          ? g.map?.f1Loop?.getGridPose?.(me.gridSlot || 0, this.racers.length)
          : g.map?.f1Loop?.getCheckpointPose?.(cpIdx);
        if (pose) v.resetAtPose(pose.x, pose.y, pose.z, pose.yaw, { boost: 80 });
        v.remoteControlled = false;
        v.driver = g.localChar;
        g.player.vehicle = v;
        g.player.isPassenger = false;
        g.player.pos.copy(v.group.position);
        g.player.yaw = v.group.rotation.y;
      }
    }
    if (this.state === F1_RACE_STATES.RESULTS || this.state === F1_RACE_STATES.FINISH_FREEZE) {
      this._refreshResultsOverlay();
    } else if (this.state === F1_RACE_STATES.GRID_COUNTDOWN || this.state === F1_RACE_STATES.RACING) {
      const ids = Array.isArray(snap.activeRaceVehicleIds)
        ? snap.activeRaceVehicleIds
        : this.racers.map((r) => r.carIdx);
      this.applyTrackVehicleClearance(ids);
    }
  }

  onPeerLeave(peerId) {
    if (this.state === F1_RACE_STATES.IDLE) return;
    if (this.state === F1_RACE_STATES.INVITING) {
      this.acceptedMap.delete(peerId);
      this.declinedSet.add(peerId);
      this._syncInviteUI();
      if (this.isHost()) this._checkInviteAutoAdvance();
      return;
    }
    const r = this.racers.find((x) => x.peerId === peerId || x.key === peerId);
    if (r) {
      r.left = true;
      r.active = false;
    }
    if (this.state === F1_RACE_STATES.GRID_COUNTDOWN && (this.game?.mp?.getPeerCount?.() || 1) < 2) {
      this.resetToIdle({ silent: true });
      this.game?.hud?.toast('Opponent disconnected — returning to free drive.');
    } else if (this.isHost() && this.state === F1_RACE_STATES.RACING) {
      this._broadcastStandings();
    }
  }

  onConnectionLost() {
    if (this.state === F1_RACE_STATES.IDLE) return;
    const wasLocked = this.isInputLocked() || this.state !== F1_RACE_STATES.IDLE;
    this.resetToIdle({ silent: true });
    if (wasLocked) {
      this.game?.hud?.toast('Host disconnected — F1 Race unlocked, Free Drive active.');
    }
  }

  resetToIdle({ silent = false } = {}) {
    this._clearPendingTimers();
    if (this.raceId) {
      this._dismissedRaceIds.add(this.raceId);
      if (this._dismissedRaceIds.size > 16) {
        const first = this._dismissedRaceIds.values().next().value;
        this._dismissedRaceIds.delete(first);
      }
    }
    this.state = F1_RACE_STATES.IDLE;
    this.raceId = null;
    this.acceptedMap.clear();
    this.declinedSet.clear();
    this.freeDriveSet.clear();
    this.rematchReadySet.clear();
    this.racers = [];
    this.standings = [];
    this._localWreckUntilHostMs = 0;
    this._localLastExitTapMs = 0;
    this._lastCountdownStage = -1;

    this._restoreRaceHiddenVehicles();
    const v = this.game?.player?.vehicle;
    if (v) {
      v._raceProtectUntilMs = 0;
      if (v.chassisVisual) v.chassisVisual.visible = true;
    }
    for (const veh of (this.game?.vehicles || [])) {
      veh._raceProtectUntilMs = 0;
      if (veh.chassisVisual) veh.chassisVisual.visible = true;
    }

    const hud = this.game?.hud;
    this.game?.map?.f1Loop?.setGantryLights?.(0, false);
    hud?.hideF1InviteModal?.();
    hud?.setF1InvitePill?.(null);
    hud?.hideF1Countdown?.();
    hud?.showF1WreckBanner?.(false);
    hud?.hideF1ResultsModal?.();
    hud?.updateF1RaceHUD?.(null);
    hud?.updateF1Hud?.(null);
    if (!silent) hud?.toast('Returned to Free Drive.');
  }

  handleMessage(msg) {
    if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('f1_race_')) return false;

    const myKey = this.getLocalKey();

    if (msg.type === 'f1_race_request') {
      if (!this.isHost()) return true;
      if (this.state !== F1_RACE_STATES.IDLE) {
        if (msg.peerId) {
          this.game.mp.sendToPeer(msg.peerId, { type: 'f1_race_cancel', raceId: this.raceId, reason: 'Another F1 Race is already active!' });
        }
        return true;
      }
      const reqKey = msg.peerId || msg.key;
      const hostV = this.game.player.vehicle;
      const hostCarIdx = hostV?.type === 'f1' ? this.game.vehicles.indexOf(hostV) : -1;
      const pre = [
        { key: 'host', peerId: 'host', slot: this.game.mp.localSlot ?? 0, name: this.game.getPlayerDisplayName(), carIdx: hostCarIdx },
      ];
      if (reqKey) {
        pre.push({ key: reqKey, peerId: reqKey, slot: msg.slot ?? 1, name: msg.name || `Player ${(msg.slot ?? 1) + 1}`, carIdx: msg.carIdx ?? -1 });
      }
      this._beginInvite({ preAccepted: pre });
      return true;
    }

    if (msg.type === 'f1_race_invite') {
      if (this.isHost()) return true;
      if (typeof msg.raceEpoch === 'number' && msg.raceEpoch < this.raceEpoch) return true;
      this.raceId = msg.raceId;
      if (typeof msg.raceEpoch === 'number') this.raceEpoch = Math.max(this.raceEpoch, msg.raceEpoch);
      this._dismissedRaceIds.delete(this.raceId);
      this.state = F1_RACE_STATES.INVITING;
      this.hostName = msg.hostName || 'Host';
      this.laps = msg.laps || 2;
      this.inviteExpiresAtHostMs = msg.expiresAtHostMs || (this.syncedNowMs() + INVITE_DURATION_MS);
      this.acceptedMap.clear();
      this.declinedSet.clear();
      for (const k of (msg.acceptedKeys || [])) {
        this.acceptedMap.set(k, { key: k, slot: k === 'host' ? (msg.hostSlot ?? 0) : 1 });
      }
      this.game?.hud?.hideF1ResultsModal?.();
      this._restoreRaceHiddenVehicles();
      this._syncInviteUI();
      return true;
    }

    // All remaining packets MUST match active raceId and never resurrect a dismissed raceEpoch!
    if (msg.raceId && this._dismissedRaceIds.has(msg.raceId)) return true;
    if (typeof msg.raceEpoch === 'number' && msg.raceEpoch < this.raceEpoch) return true;
    if (!this.raceId || msg.raceId !== this.raceId) return true;

    if (msg.type === 'f1_race_accept') {
      const k = msg.peerId || msg.key;
      if (k) {
        this.acceptedMap.set(k, {
          key: k,
          peerId: k,
          slot: msg.slot ?? 1,
          name: msg.name || `Player ${(msg.slot ?? 1) + 1}`,
          carIdx: msg.carIdx ?? -1,
        });
        this.declinedSet.delete(k);
        this._syncInviteUI();
        if (this.isHost()) this._checkInviteAutoAdvance();
      }
      return true;
    }

    if (msg.type === 'f1_race_decline') {
      const k = msg.peerId || msg.key;
      if (k) {
        this.acceptedMap.delete(k);
        this.declinedSet.add(k);
        this._syncInviteUI();
        if (this.isHost()) this._checkInviteAutoAdvance();
      }
      return true;
    }

    if (msg.type === 'f1_race_cancel') {
      this.resetToIdle({ silent: true });
      this.game?.hud?.toast(msg.reason || 'Race cancelled.');
      return true;
    }

    if (msg.type === 'f1_race_grid') {
      this._enterGridCountdown(msg);
      return true;
    }

    if (msg.type === 'f1_race_progress') {
      const k = msg.peerId || msg.key;
      const r = this.racers.find((x) => x.key === k || x.slot === msg.slot);
      if (r && !r.finished) {
        r.lap = msg.lap || r.lap;
        r.nextCpIdx = msg.nextCpIdx ?? r.nextCpIdx;
        r.progressPct = msg.progressPct ?? r.progressPct;
      }
      return true;
    }

    if (msg.type === 'f1_race_standings') {
      if (!this.isHost() && Array.isArray(msg.standings)) {
        for (const s of msg.standings) {
          const r = this.racers.find((x) => x.key === s.key || x.slot === s.slot);
          if (!r || r.key === myKey) continue;
          r.lap = s.lap;
          r.nextCpIdx = s.nextCpIdx;
          r.progressPct = s.progressPct;
          r.finished = s.finished;
          r.finishTimeMs = s.finishTimeMs;
          r.left = s.left;
        }
      }
      return true;
    }

    if (msg.type === 'f1_race_crossed_finish') {
      if (!this.isHost() || this.state !== F1_RACE_STATES.RACING) return true;
      const k = msg.peerId || msg.key;
      const r = this.racers.find((x) => x.key === k || x.slot === msg.slot);
      if (r) {
        this._triggerRaceFinish(r, msg.finishTimeMs || (this.syncedNowMs() - this.raceStartAtHostMs));
      }
      return true;
    }

    if (msg.type === 'f1_race_respawn') {
      const v = this.game?.vehicles?.[msg.carIdx];
      if (v) {
        v.resetAtPose(msg.x, msg.y, msg.z, msg.yaw, { boost: 60 });
        v._raceProtectUntilMs = performance.now() + (msg.protectMs || RESPAWN_PROTECT_MS);
        v.remoteControlled = true;
      }
      return true;
    }

    if (msg.type === 'f1_race_finish') {
      this._enterFinishFreeze(msg);
      return true;
    }

    if (msg.type === 'f1_race_rematch_ready') {
      const k = msg.peerId || msg.key;
      if (k) {
        this.rematchReadySet.add(k);
        this.freeDriveSet.delete(k);
        this._refreshResultsOverlay();
      }
      return true;
    }

    if (msg.type === 'f1_race_free_drive') {
      const k = msg.peerId || msg.key;
      if (msg.hostEnded) {
        if (msg.raceId) this._dismissedRaceIds.add(msg.raceId);
        this.raceEpoch = Math.max(this.raceEpoch, msg.raceEpoch || (this.raceEpoch + 1));
        this.resetToIdle({ silent: true });
        this.game?.hud?.toast('🚗 Host returned to Free Drive — controls & track restored!', 2200);
        return true;
      }
      if (k) {
        this.freeDriveSet.add(k);
        this.rematchReadySet.delete(k);
        const r = this.racers.find((x) => x.key === k);
        if (r && this.state === F1_RACE_STATES.RACING) {
          r.active = false;
          r.left = true;
        }
        this._refreshResultsOverlay();
      }
      return true;
    }

    return true;
  }
}
