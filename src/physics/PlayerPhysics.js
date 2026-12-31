import * as THREE from 'three';
import { Vehicle } from '../entities/Vehicles.js';

/**
 * Modular Player, Vehicle, Flight/Train Cabin, Swimming, and Solid Collision Physics Engine.
 * Cleanly separates simulation & collision resolution from rendering and UI.
 */
export class PlayerPhysics {
  constructor(game) {
    this.game = game;
    this.forwardHoldTime = 0;
    this.trackCamOnFoot = false;
    this.footstepTimer = 0;
    this.waterToastTime = 0;
    this.bailPromptTime = 0;
    this._lastVehToggle = 0;
    this.velX = 0;
    this.velZ = 0;
    this.smoothedSpeed = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this._prevJumpHeld = false;
    this.groundSlopePitch = 0;
    this._prevVelX = 0;
    this._prevVelZ = 0;
    this.pivotTimer = 0;
    this.knockdownTimer = 0;
    this.knockdownSide = 1;
    this.bumpCooldown = 0;
    this.fallPeakVy = 0;
    this._exitCand = new THREE.Vector3();
    this._exitBefore = new THREE.Vector3();
    this._fxTmp = new THREE.Vector3();
    this._onGlbFootPlant = (footIdx, isRun, spd) => {
      const gg = this.game;
      if (!gg?.player || gg.player.inWater || !gg.player.onGround) return;
      const yaw = gg.player.yaw || 0;
      const lat = (footIdx === 0 ? 1 : -1) * 0.105;
      const fx = gg.player.pos.x + Math.cos(yaw) * lat;
      const fz = gg.player.pos.z - Math.sin(yaw) * lat;
      const fy = gg.map.getSurfaceHeight(fx, fz, gg.player.pos.y + 0.15);
      const surfaceType = (Math.abs(fx + 94) < 16 && fy > 0.4) ? 'bridge'
        : gg.map.isOnDrivableSurface?.(fx, fz) ? 'asphalt'
        : 'grass';
      gg.sound.playFootstep(false, isRun, surfaceType);
      if (gg.particles?.emit) {
        this._fxTmp.set(fx, fy + 0.04, fz);
        gg.particles.emit(this._fxTmp, surfaceType === 'grass' ? 0x8f8a6e : 0xc8c0b4, isRun ? 3 : 2, isRun ? 1.4 : 0.9, 0.20, 0.065, 0.55);
      }
    };
    this._glbMotionCtx = {
      horizSpeed: 0,
      accelFwd: 0,
      vy: 0,
      onGround: true,
      footDeltaL: 0,
      footDeltaR: 0,
      lookYaw: 0,
      lookPitch: 0,
      slopePitch: 0,
      dropImpact: 0.45,
      stopStepActive: false,
      knockdownProgress: 0,
      kdSide: 0.35,
      onFootPlant: this._onGlbFootPlant,
    };
  }

  toggleVehicle() {
    const g = this.game;
    const nowToggle = performance.now();
    if (this._lastVehToggle && nowToggle - this._lastVehToggle < 240) return;
    this._lastVehToggle = nowToggle;

    if (g.player.amusementRideState) {
      const ar = g.player.amusementRideState;
      const lock = g.map.amusementPark?.isRideExitLocked?.(ar);
      if (lock?.locked) {
        g.hud.toast(lock.reason, 3200);
        return;
      }
      g.player.amusementRideState = null;
      g.map.amusementPark?.onPlayerExitedRide?.(ar.type);
      if (g.player.rig) {
        g.player.rig.group.rotation.order = 'YXZ';
        g.player.rig.group.rotation.set(0, g.player.yaw, 0);
      }
      g.camera.up.set(0, 1, 0);
      if (ar.exitPos) {
        g.player.pos.copy(ar.exitPos);
        g.player.pos.y = g.map.getSurfaceHeight(ar.exitPos.x, ar.exitPos.z, ar.exitPos.y + 0.5);
        g.map.resolveHorizontalCollision(g.player.pos, 0.42, g.player.pos.y);
      }
      g.player.vy = 0;
      this.velX = 0;
      this.velZ = 0;
      g.player.onGround = true;
      g.hud.updateAmusementRideHUD?.(null);
      g.hud.updateVehicleHUD(null);
      g.hud.toast('Safely exited Amusement Park Ride!');
      return;
    }

    if (g.player.waterSlideState) {
      const ws = g.player.waterSlideState;
      g.player.waterSlideState = null;
      if (g.player.rig) g.player.rig.group.rotation.set(0, g.player.yaw, 0);
      if (ws.slide?.splashEnd) g.player.pos.set(ws.slide.splashEnd.x, 0.08, ws.slide.splashEnd.z);
      this.velX = 0;
      this.velZ = 0;
      g.player.vy = 0;
      g.player.inWater = true;
      g.hud.toast('Exited Water Slide!');
      return;
    }

    if (g.player.waterTubeState) {
      g.player.waterTubeState = null;
      this.velX = 0;
      this.velZ = 0;
      g.player.vy = 2.0;
      g.player.pos.y += 0.2;
      g.sound.playSplash();
      g.hud.toast('Hopped off Lazy River Float Tube!');
      return;
    }

    if (g.player.sittingSpot && g.player.trainCoachIdx <= 0 && g.player.flightIdx < 0) {
      g.player.sittingSpot = null;
      this.velX = 0;
      this.velZ = 0;
      g.player.vy = 0;
      g.player.onGround = true;
      g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y + 0.35);
      g.hud.updateVehicleHUD(null);
      g.hud.toast('Stood up!');
      return;
    }

    if (g.player.trainCoachIdx > 0 && g.map.train) {
      const activeTrain = g.map.train.getTrain(g.player.trainIdx);
      const fastJump = Math.abs(activeTrain.speed) > 8.5;
      const toPF2 = activeTrain.trackIdx >= 2;
      const pfDir = (toPF2 ? 1 : -1) * (activeTrain.dir || 1);
      const pfOffset = activeTrain.trackIdx === 1 || activeTrain.trackIdx === 2 ? 5.65 : 2.6;
      const exitX = activeTrain.activeStation
        ? pfDir * pfOffset
        : g.player.trainLx < 0
          ? -2.65
          : 2.65;
      const exitZ = g.player.trainLz >= 0 ? 5.0 : -5.0;
      const wp = g.map.train.coachLocalToWorld(g.player.trainCoachIdx, exitX, exitZ, g.player.trainIdx);
      if (wp) {
        g.player.pos.copy(wp);
        g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y + 0.6);
      }
      g.player.trainSeat = null;
      g.player.trainCoachIdx = -1;
      g.player.trainCamMode = 'interior';
      g.player.trainLy = 0;
      g.player.trainBoardGrace = 1.1;
      g.player.onGround = true;
      g.player.vy = fastJump ? 3.2 : 0;
      g.sound.playDoorClunk();
      g.hud.updateVehicleHUD(null);
      g.hud.toast(fastJump ? 'Chalti train se bahar nikal gaye!' : `Stepped off ${activeTrain.name}!`);
      return;
    }

    if (g.player.flightIdx >= 0 && g.map.airportTraffic) {
      const airSys = g.map.airportTraffic;
      const fl = airSys.getFlight(g.player.flightIdx);
      const exitW = airSys.flightLocalToWorld(g.player.flightIdx, -2.8, 0.2, 6.0);
      if (exitW) {
        g.player.pos.copy(exitW);
        if (!fl || fl.pos.y <= 3.2) {
          g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y + 0.5);
        }
      }
      g.player.flightSeat = null;
      g.player.flightIdx = -1;
      g.player.flightLy = 0;
      g.player.flightBoardGrace = 1.2;
      g.player.onGround = !fl || fl.pos.y <= 3.2;
      g.player.vy = fl && fl.pos.y > 3.2 ? -2.2 : 0;
      g.sound.playDoorClunk();
      g.hud.updateVehicleHUD(null);
      g.hud.toast(
        !fl || fl.pos.y <= 3.2
          ? `Deboarded ${fl?.airline || ''} ${fl?.code || ''} cleanly!`
          : 'Sky jump! Soft glide down!'
      );
      return;
    }

    if (g.player.vehicle) {
      if (g.f1Race?.handleExitAttempt && !g.f1Race.handleExitAttempt()) {
        return;
      }
      const v = g.player.vehicle;
      const vehIdx = g.vehicles.indexOf(v);
      const wasPass = g.player.isPassenger;
      const groundH = g.map.getSurfaceHeight(v.group.position.x, v.group.position.z, v.group.position.y);
      const altAboveGround = v.group.position.y - groundH;
      if (g.player.isPassenger) v.passenger = null;
      else v.driver = null;
      if (g.mp?.connected && vehIdx >= 0) {
        g.mp.send({ type: 'vehicle_exit', vehIdx, isPass: wasPass });
      }

      if (v.type === 'boat') {
        const nearJetty = Math.hypot(v.group.position.x + 138, v.group.position.z + 233) < 24;
        if (nearJetty) {
          g.player.pos.set(-138, 14.95, -233);
          g.player.inWater = false;
        } else {
          g.player.pos.set(v.group.position.x + 2.4, 14.0, v.group.position.z);
          g.player.inWater = true;
          g.player.scubaEnabled = true;
          g.sound.playSplash();
        }
        g.sound.playDoorClunk();
        g.player.vehicle = null;
        g.player.isPassenger = false;
        g.hud.updateVehicleHUD(null, { inWater: g.player.inWater, y: g.player.pos.y });
        return;
      }

      const isFixedWing = v.type === 'plane' || v.type === 'jet';
      const isJet = v.type === 'jet';
      const isHeli = v.type === 'heli';
      const isTruck = v.type === 'truck';
      const offsets = isJet
        ? [
            [-5.55, 1.5], [5.55, 1.5], [0, 5.45], [0, -5.45],
            [-4.8, 3.8], [4.8, 3.8], [-5.2, -2.5], [5.2, -2.5],
          ]
        : isFixedWing
          ? [
              [-4.85, 0.8], [4.85, 0.8], [0, 4.2], [0, -4.2],
              [-3.8, 2.8], [3.8, 2.8],
            ]
          : isHeli
            ? [
                [2.6, 0], [-2.6, 0], [0, 2.8], [0, -2.8],
                [2.2, 2.2], [-2.2, 2.2], [2.2, -2.2], [-2.2, -2.2],
              ]
            : isTruck
              ? [
                  [-2.35, 2.0], [2.35, 2.0], [-2.35, -0.5], [2.35, -0.5],
                  [0, 4.45], [0, -4.45], [-2.2, -2.6], [2.2, -2.6],
                ]
              : [
                  [2.1, 0], [-2.1, 0], [0, 2.3], [0, -2.3],
                  [1.9, 1.9], [-1.9, 1.9], [1.9, -1.9], [-1.9, -1.9],
                ];
      let bestPos = null;
      for (const [ox, oz] of offsets) {
        this._exitCand.set(v.group.position.x + ox, v.group.position.y + 0.25, v.group.position.z + oz);
        const wLv = g.map.getWaterLevel(this._exitCand.x, this._exitCand.z, this._exitCand.y);
        if (wLv !== null) continue;
        const sH = g.map.getSurfaceHeight(this._exitCand.x, this._exitCand.z, groundH);
        if (Math.abs(sH - groundH) > 1.2 && !isHeli && !isFixedWing) continue;
        this._exitBefore.copy(this._exitCand);
        g.map.resolveHorizontalCollision(this._exitCand, 0.48, groundH);
        if (this._exitCand.distanceTo(this._exitBefore) < 0.08) {
          bestPos = this._exitCand.clone();
          break;
        }
      }
      if (bestPos) {
        g.player.pos.copy(bestPos);
      } else {
        this._fxTmp.set(isJet ? -5.55 : isFixedWing ? -4.85 : isTruck ? -2.35 : 2.2, 0.25, isTruck ? 2.0 : 0);
        g.player.pos.copy(v.group.position).add(this._fxTmp);
      }
      g.player.pos.x = THREE.MathUtils.clamp(g.player.pos.x, -700, 620);
      g.player.pos.z = THREE.MathUtils.clamp(g.player.pos.z, -730, 520);
      const exitWaterLv = g.map.getWaterLevel(g.player.pos.x, g.player.pos.z, g.player.pos.y);
      if ((isHeli || isFixedWing) && altAboveGround > 4.2) {
        g.player.vy = -2.2;
        g.player.onGround = false;
      } else if (exitWaterLv !== null) {
        g.player.pos.y = exitWaterLv - 0.3;
        g.player.inWater = true;
        g.player.vy = 0;
        g.player.onGround = false;
        g.sound.playSplash();
      } else {
        g.map.resolveHorizontalCollision(g.player.pos, 0.45, g.player.pos.y);
        g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y);
        g.player.vy = 0;
        g.player.onGround = true;
      }
      this.velX = 0;
      this.velZ = 0;

      g.player.rig.group.rotation.set(0, g.player.yaw, 0);
      g.player.rig?.setF1Suit?.(null);
      if (v.type === 'f1') {
        v.isBoosting = false;
        v._f1WasBoosting = false;
        v.boostIntensity = 0;
      }
      g.sound.playDoorClunk();
      g.player.vehicle = null;
      g.player.isPassenger = false;
      g.hud.updateVehicleHUD(null);
      g.f1Race?.notifyLocalExitedVehicle?.();
      return;
    }

    // Check boarding nearest Commercial Airliner at Gate!
    const fCand = g.map.airportTraffic?.getBoardCandidate(g.player.pos);
    if (fCand) {
      g.player.flightIdx = fCand.flightIdx;
      g.player.flightLx = 0;
      g.player.flightLz = 5.4;
      g.player.flightLy = 0;
      g.player.flightSeat = null;
      g.player.flightBoardGrace = 0.65;
      g.player.onGround = true;
      g.player.vy = 0;
      g.sound.playDoorClunk();
      g.hud.toast(`Boarded ${fCand.flight.airline} ${fCand.flight.code}! Walk [WASD] • Sit Window [E] • Exit [F]`);
      return;
    }

    // Check boarding nearest Coach across all trains!
    const tCand = g.map.train?.getBoardCandidate(g.player.pos);
    if (tCand && Math.abs(tCand.train.speed) < 6.5) {
      const loc = g.map.train.getLocalInCoach(tCand.coachIdx, g.player.pos, tCand.trainIdx);
      g.player.trainIdx = tCand.trainIdx;
      g.player.trainCoachIdx = tCand.coachIdx;
      g.player.trainLx = 0;
      g.player.trainLz = loc && loc.lz < 0 ? -4.8 : 4.8;
      g.player.trainLy = 0;
      g.player.trainCamMode = 'interior';
      g.player.trainBoardGrace = 0.55;
      g.player.onGround = true;
      g.player.vy = 0;
      g.sound.playDoorClunk();
      g.hud.toast(`Boarded ${tCand.train.number} ${tCand.train.name}! Walk [WASD] • Sit [E] • Jump [SPACE] • Exit [F]`);
      return;
    }

    // Find nearest parked vehicle OR moving road traffic vehicle (reach scales cleanly for Jets/Planes/Boats/Helis!)
    let best = null;
    let bestScore = Infinity;
    for (const v of g.vehicles) {
      if (v.destroyed || v._hiddenForRace) continue;
      const d = g.player.pos.distanceTo(v.group.position);
      const maxReach = Vehicle.getBoardReach(v.type);
      if (d < maxReach && d < bestScore) {
        bestScore = d;
        best = v;
      }
    }
    const bestDist = best ? bestScore : 5.0;
    const nearTraffic = g.npcs.getNearestTrafficVehicle?.(g.player.pos, 4.5);
    const trafficDist = nearTraffic ? g.player.pos.distanceTo(nearTraffic.group.position) : 999;

    if (nearTraffic && (!best || trafficDist < bestDist)) {
      if (g.hud.isDialogueOpen()) {
        g.releaseActiveConversation();
        g.hud.hideDialogue();
      }
      g.player.sittingSpot = null;
      const hijacked = g.npcs.hijackTrafficVehicle(nearTraffic);
      if (!hijacked) return;
      const newVeh = new Vehicle(g.scene, hijacked.type, hijacked.pos, hijacked.yaw, hijacked.name, {
        paintColor: hijacked.color,
      });
      newVeh.isHijackedTraffic = true;
      g._bindVehicleDamageSync?.(newVeh);
      g.vehicles.push(newVeh);

      const extras = g.vehicles.filter((v) => v.isHijackedTraffic && v !== newVeh && !v.driver && !v.passenger);
      if (extras.length > 10) {
        const oldest = extras[0];
        g.scene.remove(oldest.group);
        const oi = g.vehicles.indexOf(oldest);
        if (oi >= 0) g.vehicles.splice(oi, 1);
      }

      g.sound.playDoorClunk();
      g.sound.playIgnition(newVeh.type);
      g.player.vehicle = newVeh;
      g.player.isPassenger = false;
      newVeh.driver = g.localChar;
      g.hud.toast(`Driver ko nikaal kar ${newVeh.name} chala rahe ho!`);

      const nearPolice = g.npcs.npcs.some(
        (n) => (n.role === 'police' || n.id === 'riya_papa') && n.pos.distanceTo(hijacked.pos) < 26
      );
      if (nearPolice && g.player.wanted < 3) {
        g.player.wanted += 1;
        g.sound.playPoliceSirenOnce?.();
      }
      return;
    }

    if (!best) {
      const inter = g.getNearestInteraction?.();
      if (inter && inter.key === 'F') {
        inter.action();
      }
      return;
    }
    if (g.hud.isDialogueOpen()) {
      g.releaseActiveConversation();
      g.hud.hideDialogue();
    }
    g.player.sittingSpot = null;

    g.sound.playIgnition(best.type);

    const vehIdx = g.vehicles.indexOf(best);
    const partnerDriving = g.partner.vehicleIdx === vehIdx && !g.partner.isPassenger;
    const remoteDriving = Boolean(
      (best.driver && best.driver !== g.localChar) ||
      (g._remoteVehDrivers && g._remoteVehDrivers.has(vehIdx))
    );
    if (partnerDriving || remoteDriving) {
      g.player.vehicle = best;
      g.player.isPassenger = true;
      best.passenger = g.localChar;
      g.hud.toast(`Riding as passenger in ${best.name}`);
    } else {
      g.player.vehicle = best;
      g.player.isPassenger = false;
      best.driver = g.localChar;
    }
    if (g.mp?.connected && vehIdx >= 0) {
      g.mp.send({ type: 'vehicle_enter', vehIdx, isPass: g.player.isPassenger });
    }
  }

  update(dt, input) {
    const g = this.game;

    // 0. Compute F1 Slipstream Drafting (6-55m) & Soft Catch-Up Recharge (leader keeps 100% normal speed!)
    for (let i = 0; i < g.vehicles.length; i++) {
      const fv = g.vehicles[i];
      if (fv.type === 'f1') {
        fv.slipstreaming = false;
        fv.catchUpRechargeMul = 1.0;
        fv.f1LoopRank = 0;
        fv.f1LoopCount = 0;
      }
    }
    const playerVeh = g.player.vehicle;
    if (playerVeh && playerVeh.type === 'f1' && !g.player.isPassenger) {
      playerVeh._hudRef = g.hud;
      const myPos = playerVeh.group.position;
      const myYaw = playerVeh.group.rotation.y;
      const fx = Math.sin(myYaw);
      const fz = Math.cos(myYaw);
      const rx = fz;
      const rz = -fx;

      for (let i = 0; i < g.vehicles.length; i++) {
        const other = g.vehicles[i];
        if (other === playerVeh || other.type !== 'f1' || other.destroyed || other._hiddenForRace) continue;
        if (Math.abs(other.group.position.y - myPos.y) > 3.5) continue;
        const dx = other.group.position.x - myPos.x;
        const dz = other.group.position.z - myPos.z;
        const projFwd = dx * fx + dz * fz;
        if (projFwd < 6.0 || projFwd > 55.0) continue;
        const lat = Math.abs(dx * rx + dz * rz);
        if (lat > 4.5) continue;
        const oYaw = other.group.rotation.y;
        const headDot = fx * Math.sin(oYaw) + fz * Math.cos(oYaw);
        if (headDot >= 0.72) {
          playerVeh.slipstreaming = true;
          break;
        }
      }

      const f1Loop = g.map?.f1Loop;
      if (g.f1Race?.isRacingLocal?.()) {
        const snap = g.f1Race._buildLocalHudSnapshot();
        if (snap) {
          playerVeh.f1LoopRank = snap.pos;
          playerVeh.f1LoopCount = snap.total;
          const rankGap = Math.max(0, snap.pos - 1);
          const leadRow = snap.rows?.[0];
          const myRow = snap.rows?.find((r) => r.isLocal);
          let gapFrac = Math.min(1, rankGap * 0.25);
          if (leadRow && myRow && snap.pos > 1) {
            const pctDiff = Math.max(0, ((leadRow.lap - myRow.lap) * 100) + (leadRow.pct - myRow.pct));
            gapFrac = Math.max(gapFrac, Math.min(1, pctDiff / 35));
          }
          playerVeh.catchUpRechargeMul = 1.0 + gapFrac * 1.15;
        }
      } else if (f1Loop?.getProgressAt && f1Loop.isOnF1Corridor?.(myPos.x, myPos.z, 4)) {
        let count = 0;
        let ahead = 0;
        const myU = f1Loop.getProgressAt(myPos);
        let maxLeadU = myU;
        for (let i = 0; i < g.vehicles.length; i++) {
          const ov = g.vehicles[i];
          if (ov.type !== 'f1' || ov.destroyed) continue;
          const isOccupied = ov === playerVeh || ov.driver !== null || ov.remoteControlled;
          if (!isOccupied) continue;
          if (!f1Loop.isOnF1Corridor(ov.group.position.x, ov.group.position.z, 6)) continue;
          count++;
          if (ov !== playerVeh) {
            const ou = f1Loop.getProgressAt(ov.group.position);
            // Circular forward delta behind ov: >0 and <0.5 means ov is ahead of us
            const fwdDelta = (((ou - myU) % 1) + 1) % 1;
            if (fwdDelta > 0.001 && fwdDelta < 0.5) {
              ahead++;
              if (fwdDelta > ((((maxLeadU - myU) % 1) + 1) % 1)) maxLeadU = ou;
            }
          }
        }
        if (count >= 2) {
          playerVeh.f1LoopRank = ahead + 1;
          playerVeh.f1LoopCount = count;
          const gapMeters = ((((maxLeadU - myU) % 1) + 1) % 1) * (f1Loop.loopLength || 2800);
          const gapFrac = ahead > 0 ? Math.min(1, gapMeters / 260) : 0;
          playerVeh.catchUpRechargeMul = 1.0 + gapFrac * 1.15;
        }
      }
    }

    // 1. Update Vehicles FIRST so player & camera read current-frame transforms
    const raceLocked = !!g.f1Race?.isInputLocked?.();
    const lockedInput = raceLocked
      ? { forward: false, backward: false, left: false, right: false, brake: true, boost: false, sprint: false }
      : input;
    for (const v of g.vehicles) {
      if (v._hiddenForRace) continue;
      const isDriver = g.player.vehicle === v && !g.player.isPassenger;
      if (isDriver || v.remoteControlled || v.driver !== null) {
        v._settledIdle = false;
      } else if (v._settledIdle && Math.abs(v.speed) < 0.02 && Math.abs(v.vy || 0) < 0.02 && v.type !== 'boat' && v.type !== 'heli' && v.type !== 'plane' && v.type !== 'jet') {
        if (!(v.type === 'f1' && (v.boostIntensity > 0.02 || v._f1PopTimer > 0))) {
          continue;
        }
      }
      v.update(dt, isDriver ? lockedInput : input, g.map, g.sky.isNight(), g.particles, g.sound, isDriver);
      if (!isDriver && !v.remoteControlled && v.driver === null && Math.abs(v.speed) < 0.02 && Math.abs(v.vy || 0) < 0.02 && v.type !== 'boat' && v.type !== 'heli' && v.type !== 'plane' && v.type !== 'jet') {
        v._settledIdle = true;
      }
    }

    // 2. Resolve solid collisions between all vehicles, traffic cars & NPCs
    this.resolveVehicleCollisions();

    for (const v of g.vehicles) {
      v.group.updateMatrixWorld(true);
    }

    if (g.player.vehicle) {
      const v = g.player.vehicle;
      const raceWreckTrig = v.type === 'f1' && !g.player.isPassenger && g.f1Race?.isRacingLocal?.()
        && (v.destroyed || v.hp <= 0 || v.audioFlags?.waterStalled || v.group.position.y < -4);
      if (raceWreckTrig) {
        g.f1Race.handleLocalWreck(v);
      } else if (v.destroyed) {
        const vehIdx = g.vehicles.indexOf(v);
        if (g.mp?.connected && vehIdx >= 0) {
          g.mp.send({
            type: 'vehicle_blast',
            vehIdx,
            vehicleId: vehIdx,
            hp: 0,
            maxHp: v.maxHp || 150,
            hitsTaken: v.hitsTaken || 15,
            blastId: `${vehIdx}_${v.blastSeq || 1}`,
          });
        }
        g.particles.emitInjury(g.player.pos);
        g.hud.flashDamage(500);
        g.player.hp = Math.max(10, g.player.hp - 35);
        this.toggleVehicle();
        g.hud.toast('💥 Vehicle blasted! Respawning soon.');
      } else {
        const seatWorld = v.getSeatWorldPos(g.player.isPassenger, this._exitCand);
        g.player.pos.copy(seatWorld);
        g.player.yaw = v.group.rotation.y;
        g.player.rig.group.position.copy(seatWorld);
        g.player.rig.group.rotation.order = 'YXZ';
        if (v.type === 'bike' || v.type === 'cycle') {
          g.player.rig.group.rotation.set(v.group.rotation.x * 0.75, v.group.rotation.y, 0);
        } else {
          g.player.rig.group.rotation.set(0, v.group.rotation.y, 0);
        }
        g.player.anim = v.type === 'cycle'
          ? 'pedal'
          : v.type === 'bike'
            ? 'ride_bike'
            : (v.type === 'f1' && !g.player.isPassenger)
              ? 'drive_f1'
              : (v.type === 'auto' && !g.player.isPassenger)
                ? 'drive_auto'
                : (v.type === 'truck' && !g.player.isPassenger)
                  ? 'drive_truck'
                  : 'sit';
        g.player.rig?.setF1Suit?.(v.type === 'f1' ? (v.f1LiveryKey || 'f1-01') : null);
        if (v.type === 'f1' && !g.player.isPassenger) {
          if (!!v.drsOpen !== !!v._wasDrsChime) {
            g.sound?.f1Audio?.triggerDrsSnap?.(!!v.drsOpen);
            if (v.drsOpen) g.sound?.f1Audio?.playTeamRadioChime?.('sector');
          }
          v._wasDrsChime = !!v.drsOpen;
        } else {
          v._wasDrsChime = false;
        }
        g.player.rig.animate(g.player.anim, dt, Math.abs(v.speed));
        const raceHudSnap = g.f1Race?.isRacingLocal?.() ? g.f1Race._buildLocalHudSnapshot() : null;
        g.hud.updateVehicleHUD(v, null, raceHudSnap);
      }
    } else {
      g.player.rig?.setF1Suit?.(null);
      this.updateOnFootMovement(dt, input);
    }

    // Pooled Headlight Update + Spatial Police Siren + Engine Audio
    let sirenGain = 0;
    for (const v of g.vehicles) {
      if (v.type === 'police' && v.sirenOn && !v.destroyed) {
        const d = v === g.player.vehicle ? 0 : g.player.pos.distanceTo(v.group.position);
        const gain = d === 0 ? 1.0 : Math.max(0, 1 - d / 85) * 0.85;
        if (gain > sirenGain) sirenGain = gain;
      }
    }
    if (g.player.wanted > 0 && sirenGain < 0.25) sirenGain = 0.25;

    if (g.player.vehicle) {
      const v = g.player.vehicle;
      if (v.audioFlags?.waterStalled) {
        const tNow = performance.now();
        if (tNow - this.waterToastTime > 3200) {
          this.waterToastTime = tNow;
          g.hud.toast('Pani mein gadi nahi chal sakti! Boat use karein ya swim karein.');
        }
      }
      const maxSpd = v.type === 'f1' ? 85 : v.type === 'jet' ? 76 : v.type === 'plane' ? 54 : v.type === 'truck' ? 26.5 : v.type === 'auto' ? 17.5 : v.type === 'bike' ? 32 : 36;
      g.sound.updateVehicleAudio(v.type, Math.min(1.2, Math.abs(v.speed) / maxSpd), sirenGain, dt, v.audioFlags);
      if (g.sky.isNight() && v.type !== 'cycle' && !g.lighting?._lowFpsFallback && g.lighting?.graphicsPreset !== 'low') {
        const fwdX = Math.sin(v.group.rotation.y);
        const fwdZ = Math.cos(v.group.rotation.y);
        g.playerHeadlight.visible = true;
        g.playerHeadlight.intensity = 3.2;
        g.playerHeadlight.position.set(v.group.position.x + fwdX * 1.9, v.group.position.y + 0.9, v.group.position.z + fwdZ * 1.9);
        g.playerHeadlight.target.position.set(v.group.position.x + fwdX * 18, v.group.position.y + 0.2, v.group.position.z + fwdZ * 18);
      } else {
        g.playerHeadlight.intensity = 0;
        g.playerHeadlight.visible = false;
      }
    } else {
      g.sound.updateVehicleAudio(null, 0, sirenGain, dt);
      g.playerHeadlight.intensity = 0;
      g.playerHeadlight.visible = false;
    }

    const camWaterLv = g.map.getWaterLevel(g.camera.position.x, g.camera.position.z, g.camera.position.y);
    const camUnder = camWaterLv !== null && g.camera.position.y < camWaterLv - 0.05;
    g.sound.updateAmbience(dt, {
      isNight: g.sky.isNight(),
      damDistance: Math.hypot(g.player.pos.x, g.player.pos.z + 205),
      underwater: camUnder || (g.player.inWater && g.player.vy < -0.5),
      swimming: g.player.inWater,
    });

    if (g.player.hp <= 0) {
      if (g.player.vehicle) this.toggleVehicle();
      g.player.hp = 100;
      g.player.cash = Math.max(0, g.player.cash - 200);
      g.player.wanted = 0;
      g.player.pos.set(-58, 0, -14);
      g.hud.toast('Injured! Chandil Clinic treated you back at Bazaar (-₹200).');
    }

    // Sync properties mirrored by camera & debug hooks
    g.forwardHoldTime = this.forwardHoldTime;
    g.trackCamOnFoot = this.trackCamOnFoot;
  }

  updateOnFootMovement(dt, input) {
    const g = this.game;
    let moveX = 0;
    let moveZ = 0;
    if (input.forward) moveZ -= 1;
    if (input.backward) moveZ += 1;
    if (input.left) moveX -= 1;
    if (input.right) moveX += 1;
    if (Math.abs(input.joyX) > 0.1 || Math.abs(input.joyY) > 0.1) {
      moveX = input.joyX;
      moveZ = -input.joyY;
    }

    if (g.player.amusementRideState) {
      const ar = g.player.amusementRideState;
      if (input.jump && ar.type !== 'coaster') {
        this.toggleVehicle();
        return;
      }
      const moveIn = ar.type === 'bumper_car' ? input : null;
      const xf = g.map.amusementPark?.getRideTransform?.(ar, dt, moveIn, g.sound, g.particles);
      if (!xf) {
        this.toggleVehicle();
        return;
      }
      g.player.pos.copy(xf.pos);
      g.player.anim = xf.anim || 'coaster_ride';
      g.player.inWater = false;
      this.velX = 0;
      this.velZ = 0;
      g.player.vy = 0;
      if (g.player.rig) {
        g.player.rig.group.position.copy(xf.pos);
        g.player.rig.group.quaternion.copy(xf.quat);
        g.player.rig.animate(g.player.anim, dt, ar.type === 'bumper_car' ? 2.5 : 0);
      }
      ar._lastTransform = xf;
      g.hud.updateVehicleHUD(null, { inWater: false, y: g.player.pos.y });
      g.hud.updateAmusementRideHUD?.(ar, g.player.amusementCamMode, xf.rideInfo || null);
      return;
    }

    if (g.player.waterSlideState) {
      const ws = g.player.waterSlideState;
      const curve = ws.slide.curve;
      const u = THREE.MathUtils.clamp(ws.u, 0, 1);
      const pt = curve.getPointAt(u);
      const tang = curve.getTangentAt(u).normalize();
      const dropSlope = Math.max(-0.2, -tang.y);
      ws.speed = THREE.MathUtils.clamp(ws.speed + (dropSlope * 22.0 + 1.4) * dt, 6.0, 19.5);
      ws.u += (ws.speed / Math.max(1, ws.slide.length)) * dt;

      g.player.pos.set(pt.x, pt.y - 0.16, pt.z);
      g.player.yaw = Math.atan2(tang.x, tang.z);
      g.player.anim = 'slide_ride';
      g.player.inWater = false;
      this.velX = tang.x * ws.speed;
      this.velZ = tang.z * ws.speed;
      this.trackCamOnFoot = true;

      if (g.player.rig) {
        g.player.rig.group.position.copy(g.player.pos);
        g.player.rig.group.rotation.order = 'YXZ';
        g.player.rig.group.rotation.set(tang.y * 0.42, g.player.yaw, 0);
        g.player.rig.animate('slide_ride', dt, 0);
      }
      g.sound.playWaterSlideWhoosh?.(ws.speed);
      ws.sprayTimer = (ws.sprayTimer || 0) + dt;
      if (ws.sprayTimer > 0.06) {
        ws.sprayTimer = 0;
        g.particles.emitWaterSpray(pt);
      }

      if (ws.u >= 1.0) {
        const sp = ws.slide.splashEnd;
        g.player.pos.set(sp.x, 0.08, sp.z);
        g.player.vy = -1.8;
        this.velX *= 0.35;
        this.velZ *= 0.35;
        g.player.onGround = false;
        g.player.inWater = true;
        g.player.waterSlideState = null;
        if (g.player.rig) g.player.rig.group.rotation.set(0, g.player.yaw, 0);
        g.sound.playSplash();
        g.map.waterPark?.emitWaterRipple?.(sp.x, sp.z, 2.2);
        for (let k = 0; k < 6; k++) g.particles.emitWaterSpray(sp);
        g.hud.toast(`🌊 Splashdown from ${ws.slide.name}!`);
      }
      g.hud.updateVehicleHUD(null, { inWater: g.player.inWater, y: g.player.pos.y, waterLevel: 0.02 });
      return;
    }

    if (g.player.waterTubeState) {
      const tubePos = g.map.waterPark?.getTubePosition?.(g.player.waterTubeState.tubeIdx);
      if (!tubePos || input.jump) {
        g.player.waterTubeState = null;
        g.player.vy = input.jump ? 4.4 : 0;
        g.player.pos.y += 0.25;
        g.sound.playSplash();
        g.map.waterPark?.emitWaterRipple?.(g.player.pos.x, g.player.pos.z, 1.4);
        g.particles.emitWaterSpray(g.player.pos);
        g.hud.toast('Hopped off Lazy River Tube!');
      } else {
        const ft = g.map.waterPark.floatTubes[g.player.waterTubeState.tubeIdx];
        if (ft) {
          ft.angle += (-moveZ * 0.16 + moveX * 0.08) * dt;
        }
        this._wakeTimer = (this._wakeTimer || 0) + dt;
        if (this._wakeTimer > (Math.hypot(moveX, moveZ) > 0.1 ? 0.34 : 0.72)) {
          this._wakeTimer = 0;
          g.map.waterPark?.emitWaterRipple?.(tubePos.x, tubePos.z, Math.hypot(moveX, moveZ) > 0.1 ? 0.85 : 0.42);
        }
        g.player.pos.set(tubePos.x, tubePos.y - 0.18, tubePos.z);
        if (moveX !== 0 || moveZ !== 0) {
          const padAngle = Math.atan2(moveX, moveZ) + g.camYaw;
          const yDiff = Math.atan2(Math.sin(padAngle - g.player.yaw), Math.cos(padAngle - g.player.yaw));
          g.player.yaw += yDiff * (1 - Math.exp(-8 * dt));
        } else if (ft) {
          g.player.yaw = ft.mesh.rotation.y;
        }
        g.player.anim = 'tube_relax';
        g.player.inWater = true;
        this.velX = 0;
        this.velZ = 0;
        g.player.rig.group.position.copy(g.player.pos);
        g.player.rig.group.rotation.order = 'YXZ';
        g.player.rig.group.rotation.set(0, g.player.yaw, 0);
        g.player.rig.animate('tube_relax', dt, 0);
        g.hud.updateVehicleHUD(null, { inWater: true, y: g.player.pos.y, waterLevel: 0.02 });
        return;
      }
    }

    const usesGlbPhys = !!g.player.rig?.usesGlbPhysics;
    if (this.pivotTimer > 0) this.pivotTimer = Math.max(0, this.pivotTimer - dt);
    if (this.bumpCooldown > 0) this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    const jumpPressedEdge = !!input.jump && !this._prevJumpHeld;
    this._prevJumpHeld = !!input.jump;
    if (jumpPressedEdge) this.jumpBufferTimer = 0.14;

    if (usesGlbPhys && this.knockdownTimer > 0) {
      this.knockdownTimer = Math.max(0, this.knockdownTimer - dt);
      const kdProg = 1.55 - this.knockdownTimer;
      g.player.anim = kdProg < 0.72 ? 'knockdown' : 'getup';
      this.forwardHoldTime = 0;
      const slideDecel = Math.exp(-5.5 * dt);
      this.velX *= slideDecel;
      this.velZ *= slideDecel;
      this.smoothedSpeed = Math.hypot(this.velX, this.velZ);
      this._glbMotionCtx.knockdownProgress = kdProg;
      this._glbMotionCtx.kdSide = this.knockdownSide * 0.45;
    } else if (g.player.romanceAnimTimer > 0) {
      g.player.romanceAnimTimer -= dt;
      g.player.anim = g.player.romanceAnimName || 'hug';
      this.forwardHoldTime = 0;
      this.trackCamOnFoot = false;
      this.velX = 0;
      this.velZ = 0;
      this.smoothedSpeed = 0;
      this._glbMotionCtx.knockdownProgress = 0;
    } else if (g.player.sittingSpot) {
      this._glbMotionCtx.knockdownProgress = 0;
      if (moveX !== 0 || moveZ !== 0 || input.jump) {
        g.player.sittingSpot = null;
        g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y);
      } else {
        g.player.pos.set(g.player.sittingSpot.x, g.player.sittingSpot.y, g.player.sittingSpot.z);
        g.player.yaw = g.player.sittingSpot.yaw;
        g.player.anim = g.player.sittingSpot.isLounger ? 'lounger_sunbathe' : 'sit';
        this.velX = 0;
        this.velZ = 0;
        this.smoothedSpeed = 0;
      }
    } else if (moveX !== 0 || moveZ !== 0) {
      this._glbMotionCtx.knockdownProgress = 0;
      if (input.forward && !input.crouch) this.forwardHoldTime += dt;
      else this.forwardHoldTime = Math.max(0, this.forwardHoldTime - dt * 2.5);

      const isSprint = (input.sprint && this.forwardHoldTime >= 1.6) || this.forwardHoldTime >= 4.2;
      const isJog = input.sprint || this.forwardHoldTime >= 1.4;
      const angle = Math.atan2(moveX, moveZ) + g.camYaw;
      // Ground slope sampling ahead (+0.65m) to scale uphill/downhill speed and lean posture naturally
      let slopeMult = 1.0;
      if (g.player.onGround && !g.player.inWater) {
        const curY = g.player.pos.y;
        const aheadY = g.map.getSurfaceHeight(g.player.pos.x + Math.sin(angle) * 0.65, g.player.pos.z + Math.cos(angle) * 0.65, curY + 0.35);
        const slope = THREE.MathUtils.clamp((aheadY - curY) / 0.65, -0.55, 0.55);
        this.groundSlopePitch = THREE.MathUtils.lerp(this.groundSlopePitch, slope * 0.32, 1 - Math.exp(-10 * dt));
        slopeMult = slope > 0 ? Math.max(0.68, 1.0 - slope * 0.36) : Math.min(1.12, 1.0 + (-slope) * 0.14);
      } else {
        this.groundSlopePitch = THREE.MathUtils.lerp(this.groundSlopePitch, 0, 1 - Math.exp(-6 * dt));
      }

      const rawTargetSpd = (input.crouch ? 2.2 : isSprint ? 10.8 : isJog ? 6.8 : 3.6) * slopeMult;
      this.smoothedSpeed = THREE.MathUtils.lerp(this.smoothedSpeed, rawTargetSpd, 1 - Math.exp(-8.5 * dt));

      const targetVx = Math.sin(angle) * this.smoothedSpeed;
      const targetVz = Math.cos(angle) * this.smoothedSpeed;
      if (g.player.onGround || g.player.inWater) {
        const curSpd = Math.hypot(this.velX, this.velZ);
        if (curSpd > 2.2) {
          const align = (this.velX * Math.sin(angle) + this.velZ * Math.cos(angle)) / curSpd;
          if (align < -0.28 && this.pivotTimer <= 0) this.pivotTimer = 0.16;
        }
        const accelBlend = this.pivotTimer > 0
          ? 1 - Math.exp(-15 * dt)
          : 1 - Math.exp(-9.0 * dt);
        const effTargetVx = this.pivotTimer > 0 ? targetVx * 0.18 : targetVx;
        const effTargetVz = this.pivotTimer > 0 ? targetVz * 0.18 : targetVz;
        this.velX += (effTargetVx - this.velX) * accelBlend;
        this.velZ += (effTargetVz - this.velZ) * accelBlend;
        const yawRate = this.pivotTimer > 0 ? 11.0 : 14.5;
        const yawDiff = Math.atan2(Math.sin(angle - g.player.yaw), Math.cos(angle - g.player.yaw));
        g.player.yaw += yawDiff * (1 - Math.exp(-yawRate * dt));
      } else {
        // Airborne momentum preserved: minimal air drag + gentle ~28% mid-air trajectory steering & slow yaw turn
        const airDrag = Math.exp(-0.35 * dt);
        this.velX *= airDrag;
        this.velZ *= airDrag;
        const airControl = 1 - Math.exp(-2.4 * dt);
        this.velX += (targetVx - this.velX) * airControl;
        this.velZ += (targetVz - this.velZ) * airControl;
        const yawDiff = Math.atan2(Math.sin(angle - g.player.yaw), Math.cos(angle - g.player.yaw));
        g.player.yaw += yawDiff * (1 - Math.exp(-4.5 * dt));
      }

      const realSpd = Math.hypot(this.velX, this.velZ);
      g.player.anim = input.crouch ? 'crouch' : (isJog || realSpd >= 5.2) ? 'run' : 'walk';
      this.trackCamOnFoot = moveX !== 0 || moveZ < 0;

      if (!usesGlbPhys || g.player.inWater) {
        this.footstepTimer += dt;
        const stepInterval = realSpd > 0.4 ? Math.max(0.18, Math.min(0.55, 1.55 / (2 * realSpd))) : 0.45;
        if (this.footstepTimer > stepInterval && !input.crouch && g.player.onGround) {
          this.footstepTimer = 0;
          const surfaceType = g.player.inWater ? 'water'
            : (Math.abs(g.player.pos.x + 94) < 16 && g.player.pos.y > 0.4) ? 'bridge'
            : g.map.isOnDrivableSurface?.(g.player.pos.x, g.player.pos.z) ? 'asphalt'
            : 'grass';
          g.sound.playFootstep(false, realSpd >= 5.2, surfaceType);
        }
      }
    } else {
      this._glbMotionCtx.knockdownProgress = 0;
      this.forwardHoldTime = 0;
      this.trackCamOnFoot = false;
      this.groundSlopePitch = THREE.MathUtils.lerp(this.groundSlopePitch, 0, 1 - Math.exp(-8 * dt));
      const decel = g.player.onGround ? Math.exp(-10.5 * dt) : Math.exp(-0.4 * dt);
      this.velX *= decel;
      this.velZ *= decel;
      const remSpd = Math.hypot(this.velX, this.velZ);
      this.smoothedSpeed = remSpd;
      if (remSpd < 0.08 && g.player.onGround) {
        this.velX = 0;
        this.velZ = 0;
        this.smoothedSpeed = 0;
      }
      const onClubFloor = !input.crouch && g.map.djClub?.isOnDanceFloor(g.player.pos.x, g.player.pos.z, g.player.pos.y);
      const onRainDance = !input.crouch && g.map.waterPark?.isOnRainDanceFloor?.(g.player.pos.x, g.player.pos.z, g.player.pos.y);
      const dancingHere = onClubFloor || onRainDance;
      g.player.anim = input.crouch
        ? 'crouch'
        : dancingHere
          ? 'dance'
          : (remSpd > 0.45 && g.player.onGround)
            ? (remSpd >= 5.2 ? 'run' : 'walk')
            : 'idle';
      if (dancingHere && g.player.rig) {
        g.player.rig.danceStyle = Math.floor((g.player.rig.talkTime || 0) / 4.2) % 5;
      }
    }

    if (g.player.sittingSpot) {
      g.player.rig.group.position.copy(g.player.pos);
      g.player.rig.group.rotation.y = g.player.yaw;
      g.player.rig.animate(g.player.anim || 'sit', dt, 0);
      g.hud.updateVehicleHUD(null, { inWater: false, y: g.player.pos.y });
      return;
    }

    if (g.player.jumpCooldown > 0) g.player.jumpCooldown = Math.max(0, g.player.jumpCooldown - dt);
    if (g.player.trainBoardGrace > 0) g.player.trainBoardGrace = Math.max(0, g.player.trainBoardGrace - dt);
    if (g.player.flightBoardGrace > 0) g.player.flightBoardGrace = Math.max(0, g.player.flightBoardGrace - dt);

    if (g.player.flightIdx >= 0 && g.map.airportTraffic) {
      this.updateInsideFlight(dt, input, moveX, moveZ);
    } else if (g.player.trainCoachIdx > 0 && g.map.train) {
      this.updateInsideTrain(dt, input, moveX, moveZ);
    } else {
      this.updateOpenWorldOnFoot(dt, input);
    }
  }

  updateInsideFlight(dt, input, moveX, moveZ) {
    const g = this.game;
    const airSys = g.map.airportTraffic;
    const activeFlight = airSys.getFlight(g.player.flightIdx);
    if (activeFlight && g.player.flightSeat) {
      if (moveX !== 0 || moveZ !== 0 || input.jump) {
        g.player.flightSeat = null;
        g.player.flightLy = 0;
      } else {
        g.player.flightLx = g.player.flightSeat.lx;
        g.player.flightLz = g.player.flightSeat.lz;
        g.player.flightLy = 0.24;
        g.player.yaw = activeFlight.yaw + g.player.flightSeat.localYaw;
        g.player.anim = 'sit';
      }
    } else if (activeFlight) {
      if (moveX !== 0 || moveZ !== 0) {
        const ang = Math.atan2(moveX, moveZ) + g.camYaw;
        const wSpd = 3.4;
        const wdx = Math.sin(ang) * wSpd * dt;
        const wdz = Math.cos(ang) * wSpd * dt;
        const cy = Math.cos(-activeFlight.yaw);
        const sy = Math.sin(-activeFlight.yaw);
        g.player.flightLx += wdx * cy + wdz * sy;
        g.player.flightLz += -wdx * sy + wdz * cy;
      }
      if (input.jump && g.player.flightLy <= 0.01 && g.player.jumpCooldown <= 0) {
        g.player.vy = 4.6;
        g.player.jumpCooldown = 0.25;
        g.sound.playFootstep(false, true);
      }
      if (g.player.flightLy > 0 || g.player.vy > 0) {
        g.player.vy -= 18 * dt;
        g.player.flightLy += g.player.vy * dt;
        if (g.player.flightLy >= 0.72) {
          g.player.flightLy = 0.72;
          if (g.player.vy > 0) g.player.vy = 0;
        }
        if (g.player.flightLy <= 0) {
          g.player.flightLy = 0;
          g.player.vy = 0;
        }
      }
      const canDeboardDoor = activeFlight.phase === 'parked' && Math.abs(g.player.flightLz - 6.0) < 1.1;
      if (canDeboardDoor && g.player.flightLx < -1.42 && g.player.flightBoardGrace <= 0) {
        const exW = airSys.flightLocalToWorld(g.player.flightIdx, -2.7, 0.2, 6.0);
        g.player.flightIdx = -1;
        g.player.flightLy = 0;
        g.player.flightBoardGrace = 1.1;
        g.player.onGround = true;
        if (exW) {
          g.player.pos.copy(exW);
          g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y + 0.5);
        }
        g.sound.playDoorClunk();
        g.hud.updateVehicleHUD(null);
        g.hud.toast('Stepped down boarding stairs!');
      } else {
        g.player.flightLx = THREE.MathUtils.clamp(g.player.flightLx, canDeboardDoor ? -1.55 : -1.08, 1.08);
        g.player.flightLz = THREE.MathUtils.clamp(g.player.flightLz, -6.6, 6.6);
      }
    }
    if (g.player.flightIdx >= 0 && activeFlight) {
      const worldF = airSys.flightLocalToWorld(g.player.flightIdx, g.player.flightLx, 1.38 + g.player.flightLy, g.player.flightLz);
      if (worldF) g.player.pos.copy(worldF);
      g.player.rig.group.position.copy(g.player.pos);
      g.player.rig.group.rotation.y = g.player.yaw;
      const cabSpd = g.player.flightSeat ? 0 : moveX !== 0 || moveZ !== 0 ? 3.4 : 0;
      g.player.rig.animate(g.player.flightSeat ? 'sit' : g.player.flightLy > 0.04 ? 'jump' : g.player.anim, dt, cabSpd);
      g.hud.updateVehicleHUD({
        name: `${activeFlight.airline.toUpperCase()} ${activeFlight.code}`,
        type: 'flight',
        speed: activeFlight.speed,
        alt: activeFlight.pos.y,
        phase: activeFlight.phase,
        dwellRemaining: activeFlight.dwellRemaining,
        hp: 100,
        seated: !!g.player.flightSeat,
        seatCode: g.player.flightSeat?.seatCode,
      });
    }
  }

  updateInsideTrain(dt, input, moveX, moveZ) {
    const g = this.game;
    const tSys = g.map.train;
    const activeTrain = tSys.getTrain(g.player.trainIdx);
    const coach = activeTrain?.coaches[g.player.trainCoachIdx];
    if (coach && g.player.trainSeat) {
      if (moveX !== 0 || moveZ !== 0 || input.jump) {
        g.player.trainSeat = null;
        g.player.trainLy = 0;
      } else {
        g.player.trainLx = g.player.trainSeat.lx;
        g.player.trainLz = g.player.trainSeat.lz;
        g.player.trainLy = 0;
        g.player.yaw = coach.group.rotation.y + g.player.trainSeat.localYaw;
        g.player.anim = 'sit';
      }
    } else if (coach) {
      if (moveX !== 0 || moveZ !== 0) {
        const ang = Math.atan2(moveX, moveZ) + g.camYaw;
        const walkSpd = 3.6;
        const wdx = Math.sin(ang) * walkSpd * dt;
        const wdz = Math.cos(ang) * walkSpd * dt;
        const cy = Math.cos(-coach.group.rotation.y);
        const sy = Math.sin(-coach.group.rotation.y);
        g.player.trainLx += wdx * cy + wdz * sy;
        g.player.trainLz += -wdx * sy + wdz * cy;
      }
      if (input.jump && g.player.trainLy <= 0.01 && g.player.jumpCooldown <= 0) {
        g.player.vy = 5.6;
        g.player.jumpCooldown = 0.25;
        g.sound.playFootstep(false, true);
      }
      if (g.player.trainLy > 0 || g.player.vy > 0) {
        g.player.vy -= 19.5 * dt;
        g.player.trainLy += g.player.vy * dt;
        if (g.player.trainLy >= 0.95) {
          g.player.trainLy = 0.95;
          if (g.player.vy > 0) g.player.vy = 0;
        }
        if (g.player.trainLy <= 0) {
          g.player.trainLy = 0;
          g.player.vy = 0;
        } else {
          g.player.anim = 'jump';
        }
      }
      const nearDoor = Math.abs(Math.abs(g.player.trainLz) - 5.0) < 1.38;
      const canWalkExit = g.player.trainBoardGrace <= 0 && Math.abs(activeTrain.speed) < 6.5 && nearDoor;
      if (canWalkExit && Math.abs(g.player.trainLx) > 1.24) {
        const stepDir = g.player.trainLx >= 0 ? 1 : -1;
        const pfOff = activeTrain.activeStation && (activeTrain.trackIdx === 1 || activeTrain.trackIdx === 2) ? 5.65 : 2.55;
        const exitX = stepDir * pfOff;
        const exitWorld = tSys.coachLocalToWorld(g.player.trainCoachIdx, exitX, g.player.trainLz, g.player.trainIdx);
        g.player.trainCoachIdx = -1;
        g.player.trainSeat = null;
        g.player.trainCamMode = 'interior';
        g.player.trainLy = 0;
        g.player.trainBoardGrace = 1.1;
        g.player.onGround = true;
        g.player.vy = 0;
        if (exitWorld) {
          g.player.pos.copy(exitWorld);
          g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y + 0.5);
        }
        g.sound.playDoorClunk();
        g.hud.updateVehicleHUD(null);
        g.hud.toast('Stepped out of train!');
      } else if (g.player.trainLz > 6.35 && g.player.trainCoachIdx > 1 && Math.abs(g.player.trainLx) < 0.65) {
        g.player.trainCoachIdx -= 1;
        g.player.trainLz = -5.75;
      } else if (g.player.trainLz < -6.35 && g.player.trainCoachIdx < activeTrain.coaches.length - 1 && Math.abs(g.player.trainLx) < 0.65) {
        g.player.trainCoachIdx += 1;
        g.player.trainLz = 5.75;
      } else {
        const canGangway = Math.abs(g.player.trainLx) < 0.62;
        g.player.trainLx = THREE.MathUtils.clamp(g.player.trainLx, canWalkExit ? -1.55 : -1.16, canWalkExit ? 1.55 : 1.16);
        g.player.trainLz = THREE.MathUtils.clamp(
          g.player.trainLz,
          canGangway && g.player.trainCoachIdx < activeTrain.coaches.length - 1 ? -6.6 : -5.8,
          canGangway && g.player.trainCoachIdx > 1 ? 6.6 : 5.8
        );
      }
    }
    if (g.player.trainCoachIdx > 0 && activeTrain) {
      const worldP = tSys.coachLocalToWorld(g.player.trainCoachIdx, g.player.trainLx, g.player.trainLz, g.player.trainIdx);
      if (worldP) {
        g.player.pos.copy(worldP);
        g.player.pos.y += g.player.trainLy;
      }
      g.player.rig.group.position.copy(g.player.pos);
      g.player.rig.group.rotation.y = g.player.yaw;
      const coachSpeed = g.player.trainSeat ? 0 : moveX !== 0 || moveZ !== 0 ? 3.6 : 0;
      g.player.rig.animate(g.player.trainSeat ? 'sit' : g.player.trainLy > 0.04 ? 'jump' : g.player.anim, dt, coachSpeed);
      g.hud.updateVehicleHUD({
        name: `${activeTrain.number} ${activeTrain.name.toUpperCase()}`,
        type: 'train',
        speed: activeTrain.speed,
        hp: 100,
        dwellRemaining: activeTrain.dwellRemaining,
        station: activeTrain.activeStation?.name || null,
        seated: !!g.player.trainSeat,
        camMode: g.player.trainCamMode,
      });
    }
  }

  updateOpenWorldOnFoot(dt, input) {
    const g = this.game;
    const stepDx = this.velX * dt;
    const stepDz = this.velZ * dt;
    const stepDist = Math.hypot(stepDx, stepDz);
    const subSteps = Math.max(1, Math.min(4, Math.ceil(stepDist / 0.26)));
    const sDx = stepDx / subSteps;
    const sDz = stepDz / subSteps;

    for (let st = 0; st < subSteps; st++) {
      const preX = g.player.pos.x;
      const preZ = g.player.pos.z;
      const preY = g.player.pos.y;
      g.player.pos.x = THREE.MathUtils.clamp(g.player.pos.x + sDx, -700, 620);
      g.player.pos.z = THREE.MathUtils.clamp(g.player.pos.z + sDz, -730, 520);
      g.map.resolveHorizontalCollision(g.player.pos, 0.42, g.player.pos.y);
      this.resolveOnFootSolidCollisions();

      // Prevent instant vertical step-ups onto unwalkable steep roofs/walls while allowing gentle stairs & slopes
      const nextSurfY = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, preY);
      if (nextSurfY > preY + 1.25 && !g.map.isOnDrivableSurface?.(g.player.pos.x, g.player.pos.z)) {
        g.player.pos.x = preX;
        g.player.pos.z = preZ;
        this.velX = 0;
        this.velZ = 0;
        break;
      }
    }

    const tSys = g.map.train;
    if (g.player.trainBoardGrace <= 0 && tSys) {
      const cand = tSys.getBoardCandidate(g.player.pos);
      if (cand && Math.abs(cand.train.speed) < 4.5) {
        const loc = tSys.getLocalInCoach(cand.coachIdx, g.player.pos, cand.trainIdx);
        if (loc && Math.abs(loc.lx) < 1.65 && Math.abs(Math.abs(loc.lz) - 5.0) < 1.25 && g.player.pos.y >= 0.35 && g.player.pos.y <= 2.4) {
          g.player.trainIdx = cand.trainIdx;
          g.player.trainCoachIdx = cand.coachIdx;
          g.player.trainLx = Math.sign(loc.lx || -1) * 0.98;
          g.player.trainLz = THREE.MathUtils.clamp(loc.lz, -5.6, 5.6);
          g.player.trainLy = 0;
          g.player.trainBoardGrace = 0.55;
          g.player.onGround = true;
          g.player.vy = 0;
          g.hud.toast(`Boarded ${cand.train.number} ${cand.train.name}! Sit [E] • Jump [SPACE] • Exit [F]`);
        }
      }
    }

    const airSys = g.map.airportTraffic;
    if (g.player.flightBoardGrace <= 0 && airSys && g.player.trainCoachIdx <= 0) {
      const fCand = airSys.getBoardCandidate(g.player.pos);
      if (fCand && fCand.autoWalkIn) {
        g.player.flightIdx = fCand.flightIdx;
        g.player.flightLx = fCand.lx;
        g.player.flightLz = fCand.lz;
        g.player.flightLy = 0;
        g.player.flightBoardGrace = 0.65;
        g.player.onGround = true;
        g.player.vy = 0;
        g.hud.toast(`Boarded ${fCand.flight.airline} ${fCand.flight.code}! Walk [WASD] • Window Seat [E]`);
      }
    }

    const surfY = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y);
    const waterLevel = g.map.getWaterLevel(g.player.pos.x, g.player.pos.z, g.player.pos.y);
    const isReservoir = waterLevel !== null && waterLevel > 5.0;
    const bedFloorY = isReservoir
      ? Math.max(0.45, g.map.getMountainHeight(g.player.pos.x, g.player.pos.z) + 0.45)
      : Math.max(0, surfY);
    const waterDepth = waterLevel !== null ? (waterLevel - bedFloorY) : 0;
    const onJettyOrDam =
      g.player.pos.x >= -152.0 &&
      g.player.pos.x <= -124.0 &&
      g.player.pos.z >= -247.5 &&
      g.player.pos.z <= -210.0 &&
      g.player.pos.y >= 13.0;

    if (waterLevel !== null && !onJettyOrDam && waterDepth > 0.68 && g.player.pos.y <= waterLevel + 0.35) {
      if (!g.player.inWater) {
        g.player.inWater = true;
        const impactSpd = Math.abs(g.player.vy);
        this.velX *= 0.45;
        this.velZ *= 0.45;
        g.sound.playSplash();
        g.map.waterPark?.emitWaterRipple?.(g.player.pos.x, g.player.pos.z, 1.65);
        const burst = Math.min(10, 4 + Math.round(impactSpd * 0.45));
        for (let k = 0; k < burst; k++) {
          this._fxTmp.set(g.player.pos.x + (Math.random() - 0.5) * 0.6, waterLevel + 0.05, g.player.pos.z + (Math.random() - 0.5) * 0.6);
          g.particles.emitWaterSpray(this._fxTmp, Math.max(4, impactSpd * 0.6));
        }
      }
      const bedY = waterLevel > 5.0
        ? Math.max(0.45, g.map.getMountainHeight(g.player.pos.x, g.player.pos.z) + 0.45)
        : Math.max(-1.18, surfY);
      if (input.jump && g.player.pos.y >= waterLevel - 1.55) {
        // Vault cleanly over 0.4m pool curbs or surface/exit at shore
        g.player.inWater = false;
        g.player.vy = 7.4;
        g.player.pos.y = waterLevel + 0.42;
        g.player.onGround = false;
        g.player.jumpCooldown = 0.28;
        if (!g.player.manualScuba) g.player.scubaEnabled = false;
        g.player.rig.setScubaGear(g.player.scubaEnabled);
        g.sound.playFootstep(false, true);
      } else {
        if (input.down) g.player.vy = -5.4;
        else if (input.up) g.player.vy = 5.4;
        else g.player.vy *= 0.85;

        const swimMoving = Math.hypot(this.velX, this.velZ) > 0.75;
        const wpWave = g.map.waterPark?.getWaveHeightAt?.(g.player.pos.x, g.player.pos.z);
        const effWaterLv = wpWave ? wpWave.y : waterLevel;
        const surfaceDraft = swimMoving ? 1.18 : 1.24;
        const waveBob = wpWave ? 0 : Math.sin(performance.now() * 0.0024 + g.player.pos.x * 0.12) * 0.045;
        const swimCap = effWaterLv - surfaceDraft + waveBob;
        g.player.pos.y = THREE.MathUtils.clamp(g.player.pos.y + g.player.vy * dt, bedY, swimCap);
        const underSurf = g.player.pos.y < waterLevel - 1.48;
        if (wpWave && !underSurf) {
          g.player.pos.z = Math.max(wpWave.shoreMinZ ?? 66.8, g.player.pos.z + wpWave.shorePushZ * dt);
        }
        const lrFlow = g.map.waterPark?.getRiverFlow?.(g.player.pos.x, g.player.pos.z);
        if (lrFlow) {
          g.player.pos.x += lrFlow.vx * dt * 0.48;
          g.player.pos.z += lrFlow.vz * dt * 0.48;
        }
        g.player.rig.setScubaGear(g.player.scubaEnabled || underSurf);
        g.player.anim = underSurf ? 'dive' : swimMoving ? 'swim' : 'tread';
        g.player.onGround = false;

        if (!underSurf) {
          this._wakeTimer = (this._wakeTimer || 0) + dt;
          const wakeInt = swimMoving ? 0.22 : 0.56;
          if (this._wakeTimer > wakeInt) {
            this._wakeTimer = 0;
            g.map.waterPark?.emitWaterRipple?.(g.player.pos.x, g.player.pos.z, swimMoving ? 0.92 : 0.46);
            if (swimMoving) {
              this._fxTmp.set(g.player.pos.x, waterLevel + 0.04, g.player.pos.z);
              g.particles.emitWaterSpray(this._fxTmp, 5);
              this._swimSplashCd = (this._swimSplashCd || 0) - wakeInt;
              if (this._swimSplashCd <= 0) {
                this._swimSplashCd = 0.9;
                g.sound.playSplash();
              }
            }
          }
        }

        if (underSurf) {
          g.player.bubbleTimer += dt;
          if (g.player.bubbleTimer > 0.16) {
            g.player.bubbleTimer = 0;
            this._fxTmp.set(g.player.pos.x, g.player.pos.y + 1.1, g.player.pos.z);
            g.particles.emitScubaBubbles(this._fxTmp);
          }
        }
      }
    } else {
      if (g.player.inWater) {
        this._fxTmp.set(g.player.pos.x, (waterLevel ?? g.player.pos.y) + 0.04, g.player.pos.z);
        g.particles.emitWaterSpray(this._fxTmp, 3);
      }
      if (g.player.inWater && onJettyOrDam && input.up) {
        g.player.pos.y = Math.max(g.player.pos.y, 14.95);
        g.player.vy = 4.2;
        g.player.onGround = false;
      }
      g.player.inWater = false;
      if (!g.player.manualScuba) g.player.scubaEnabled = false;
      g.player.rig.setScubaGear(g.player.scubaEnabled);

      // Coyote Time (0.12s after leaving ledge) + Jump Buffer (0.14s before landing), anti-double-jump
      if (g.player.onGround) this.coyoteTimer = 0.12;
      else if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

      const canJumpNow = (g.player.onGround || this.coyoteTimer > 0)
        && g.player.jumpCooldown <= 0
        && g.player.romanceAnimTimer <= 0
        && !g.player.sittingSpot
        && this.knockdownTimer <= 0;

      if (this.jumpBufferTimer > 0 && canJumpNow) {
        g.player.vy = 7.05;
        g.player.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        g.player.jumpCooldown = 0.25;
        g.sound.playFootstep(false, true);
      }

      if (!g.player.onGround || g.player.vy > 0) {
        g.player.vy = Math.max(-28, g.player.vy - 19.5 * dt);
        if (g.player.vy < this.fallPeakVy) this.fallPeakVy = g.player.vy;
        g.player.pos.y += g.player.vy * dt;
        if (g.player.pos.y <= surfY + 0.04 && g.player.vy <= 0) {
          const dropImpact = Math.min(1.0, Math.max(0.2, Math.abs(Math.min(this.fallPeakVy, g.player.vy)) / 14.0));
          this._glbMotionCtx.dropImpact = dropImpact;
          this.fallPeakVy = 0;
          if (g.player.vy < -15.5) {
            const fallDmg = Math.min(85, Math.round((Math.abs(g.player.vy) - 14.5) * 4.2));
            g.player.hp = Math.max(5, g.player.hp - fallDmg);
            g.hud.flashDamage(420);
            g.particles.emitInjury(g.player.pos);
            g.hud.toast(`💥 Hard Landing! -${fallDmg} HP`);
          }
          if (g.player.vy < -4.2) {
            g.sound.playFootstep(false, true);
            if (g.particles?.emit) {
              this._fxTmp.set(g.player.pos.x, surfY + 0.05, g.player.pos.z);
              g.particles.emit(this._fxTmp, 0xc8c0b4, Math.round(3 + dropImpact * 4), 1.6 + dropImpact, 0.28, 0.09, 0.7);
            }
          }
          if (g.player.vy < -3.2) {
            g.player.landTimer = 0.16 + dropImpact * 0.12;
            if (dropImpact > 0.55) {
              this.velX *= 0.78;
              this.velZ *= 0.78;
            }
          }
          g.player.pos.y = surfY;
          g.player.vy = 0;
          g.player.onGround = true;
        } else if (this.knockdownTimer <= 0) {
          g.player.anim = 'jump';
        }
      } else {
        this.fallPeakVy = 0;
        if (g.player.landTimer > 0) g.player.landTimer = Math.max(0, g.player.landTimer - dt);
        if (g.player.pos.y > surfY + 0.65) {
          g.player.onGround = false;
          g.player.vy = -0.5;
          if (this.knockdownTimer <= 0 && this.coyoteTimer <= 0) g.player.anim = 'jump';
        } else {
          g.player.pos.y = THREE.MathUtils.lerp(g.player.pos.y, surfY, 1 - Math.exp(-22 * dt));
          g.player.vy = 0;
          g.player.onGround = true;
          if (this.knockdownTimer <= 0 && g.player.landTimer > 0 && g.player.anim === 'idle') g.player.anim = 'land';
        }
      }
      if (!Number.isFinite(g.player.pos.y) || g.player.pos.y < surfY - 0.5) {
        g.player.pos.y = Math.max(-2.0, surfY);
        g.player.vy = 0;
        g.player.onGround = true;
      }
    }

    const hSpd = Math.hypot(this.velX, this.velZ);
    if (g.player.rig) g.player.rig.slopePitch = this.groundSlopePitch;
    if (g.player.rig?.usesGlbPhysics) {
      const mCtx = this._glbMotionCtx;
      const safeDt = Math.max(0.001, Math.min(0.05, dt));
      const ax = (this.velX - this._prevVelX) / safeDt;
      const az = (this.velZ - this._prevVelZ) / safeDt;
      const yaw = g.player.yaw || 0;
      mCtx.horizSpeed = hSpd;
      mCtx.accelFwd = ax * Math.sin(yaw) + az * Math.cos(yaw);
      mCtx.vy = g.player.vy || 0;
      mCtx.onGround = !!g.player.onGround && !g.player.inWater;
      mCtx.slopePitch = this.groundSlopePitch;
      mCtx.stopStepActive = !input.forward && !input.backward && !input.left && !input.right && hSpd > 0.3;
      const camYawDiff = Math.atan2(Math.sin(g.camYaw - yaw), Math.cos(g.camYaw - yaw));
      mCtx.lookYaw = THREE.MathUtils.clamp(camYawDiff, -0.61, 0.61);
      mCtx.lookPitch = THREE.MathUtils.clamp((g.camPitch || 0) * 0.65, -0.35, 0.35);
      if (mCtx.onGround && this.knockdownTimer <= 0) {
        const latX = Math.cos(yaw) * 0.11;
        const latZ = -Math.sin(yaw) * 0.11;
        const fL = g.map.getSurfaceHeight(g.player.pos.x + latX, g.player.pos.z + latZ, g.player.pos.y + 0.18);
        const fR = g.map.getSurfaceHeight(g.player.pos.x - latX, g.player.pos.z - latZ, g.player.pos.y + 0.18);
        mCtx.footDeltaL = THREE.MathUtils.clamp(fL - g.player.pos.y, -0.28, 0.28);
        mCtx.footDeltaR = THREE.MathUtils.clamp(fR - g.player.pos.y, -0.28, 0.28);
      } else {
        mCtx.footDeltaL = 0;
        mCtx.footDeltaR = 0;
      }
      g.player.rig._motionCtx = mCtx;
    }
    this._prevVelX = this.velX;
    this._prevVelZ = this.velZ;

    g.player.rig.group.position.copy(g.player.pos);
    g.player.rig.group.rotation.y = g.player.yaw;
    g.player.rig.animate(g.player.anim, dt, g.player.anim === 'jump' ? g.player.vy : hSpd);
    if (g.map.waterUniforms?.uSwimmers?.value?.[0]) {
      g.map.waterUniforms.uSwimmers.value[0].set(
        g.player.pos.x,
        g.player.pos.z,
        Math.hypot(this.velX, this.velZ),
        g.player.inWater ? 1.0 : 0.0
      );
    }
    g.hud.updateVehicleHUD(null, { inWater: g.player.inWater, y: g.player.pos.y, waterLevel: waterLevel ?? 14.5 });
  }

  // Tight 2D Oriented Bounding Box (SAT on 4 separating axes) -> ZERO invisible sideways air collisions!
  resolveOBBPair(ax, az, aYaw, aHW, aHL, bx, bz, bYaw, bHW, bHL) {
  const dx = bx - ax;
  const dz = bz - az;
  const cosA = Math.cos(aYaw);
  const sinA = Math.sin(aYaw);
  const cosB = Math.cos(bYaw);
  const sinB = Math.sin(bYaw);
  const axes = [
    [cosA, -sinA],
    [sinA, cosA],
    [cosB, -sinB],
    [sinB, cosB],
  ];
  let minOverlap = Infinity;
  let mtvX = 1;
  let mtvZ = 0;
  for (let i = 0; i < 4; i++) {
    const ux = axes[i][0];
    const uz = axes[i][1];
    const centerProj = dx * ux + dz * uz;
    const dist = Math.abs(centerProj);
    const projA = aHW * Math.abs(cosA * ux - sinA * uz) + aHL * Math.abs(sinA * ux + cosA * uz);
    const projB = bHW * Math.abs(cosB * ux - sinB * uz) + bHL * Math.abs(sinB * ux + cosB * uz);
    const overlap = projA + projB - dist;
    if (overlap <= 0) return null;
    if (overlap < minOverlap) {
      minOverlap = overlap;
      const sign = centerProj >= 0 ? 1 : -1;
      mtvX = ux * sign;
      mtvZ = uz * sign;
    }
  }
  return { nx: mtvX, nz: mtvZ, overlap: minOverlap };
  }

  resolveVehicleCollisions() {
    const g = this.game;
    const nowMs = performance.now();

    // A. Vehicle vs Vehicle (True Tight 2D OBB per car/bike/cycle/aircraft!)
    for (let i = 0; i < g.vehicles.length; i++) {
      const a = g.vehicles[i];
      if (a.destroyed || a._hiddenForRace || a._raceProtectUntilMs > nowMs) continue;
      const aHW = a.halfW || 0.90;
      const aHL = a.halfL || 2.15;
      for (let j = i + 1; j < g.vehicles.length; j++) {
        const b = g.vehicles[j];
        if (b.destroyed || b._hiddenForRace || b._raceProtectUntilMs > nowMs) continue;
        if (a._settledIdle && b._settledIdle) continue;
        if (Math.abs(a.group.position.y - b.group.position.y) > 2.2) continue;
        const bHW = b.halfW || 0.90;
        const bHL = b.halfL || 2.15;
        const maxReach = aHL + bHL + 1.0;
        if (Math.abs(b.group.position.x - a.group.position.x) > maxReach || Math.abs(b.group.position.z - a.group.position.z) > maxReach) continue;

        const hit = this.resolveOBBPair(
          a.group.position.x, a.group.position.z, a.group.rotation.y, aHW, aHL,
          b.group.position.x, b.group.position.z, b.group.rotation.y, bHW, bHL
        );
        if (hit) {
          a.group.position.x -= hit.nx * hit.overlap * 0.5;
          a.group.position.z -= hit.nz * hit.overlap * 0.5;
          b.group.position.x += hit.nx * hit.overlap * 0.5;
          b.group.position.z += hit.nz * hit.overlap * 0.5;
          g.map.resolveHorizontalCollision(a.group.position, Math.min(0.85, aHW), a.group.position.y);
          g.map.resolveHorizontalCollision(b.group.position, Math.min(0.85, bHW), b.group.position.y);
          a._settledIdle = false;
          b._settledIdle = false;

          const massOf = (type) => (type === 'truck' ? 5.5 : (type === 'suv' || type === 'police') ? 2.4 : type === 'car' ? 1.6 : type === 'auto' ? 0.75 : type === 'bike' ? 0.55 : 0.25);
          const mA = massOf(a.type);
          const mB = massOf(b.type);
          const fAx = Math.sin(a.group.rotation.y);
          const fAz = Math.cos(a.group.rotation.y);
          const fBx = Math.sin(b.group.rotation.y);
          const fBz = Math.cos(b.group.rotation.y);
          const projA = fAx * hit.nx + fAz * hit.nz;
          const projB = fBx * hit.nx + fBz * hit.nz;
          const vAn = a.speed * projA;
          const vBn = b.speed * projB;
          const relNormal = vAn - vBn;
          const normalImpact = Math.abs(relNormal);
          if (normalImpact >= 6.2) {
            const hitA = a.registerImpactDamage(normalImpact, g.particles, g.sound);
            const hitB = b.registerImpactDamage(normalImpact, g.particles, g.sound);
            if ((g.player.vehicle === a && hitA) || (g.player.vehicle === b && hitB)) {
              g.particles.emitInjury(g.player.pos);
              g.hud.flashDamage(280);
              const myV = g.player.vehicle;
              if (myV && !myV._lowHpWarned && (myV.hp / (myV.maxHp || 150)) <= 0.22 && myV.hp > 0) {
                myV._lowHpWarned = true;
                g.hud.toast('⚠️ Vehicle durability critical (~3 hits left)!', 2600);
              }
              const other = g.player.vehicle === a ? b : a;
              if (other.type === 'police') {
                if (g.player.wanted === 0) g.sound.playPoliceDispatch();
                g.player.wanted = Math.min(3, g.player.wanted + 1);
                g.player.wantedTimer = 18;
                g.hud.toast('Hit Police Vehicle! Chandil Police alerted!');
              }
            }
          }
          if (relNormal > 0) {
            const jImp = (1.28 * relNormal) / (1 / mA + 1 / mB);
            a.speed = THREE.MathUtils.clamp(a.speed - (jImp / mA) * projA, -12, 38);
            b.speed = THREE.MathUtils.clamp(b.speed + (jImp / mB) * projB, -12, 38);
          } else {
            a.speed *= 0.68;
            b.speed *= 0.68;
          }
        }
      }
    }

    // B. Active Vehicles vs Ambient Road Traffic (True 2D OBB — ZERO sideways lane air crashes!)
    for (const v of g.vehicles) {
      if (v.destroyed || v.group.position.y > 2.2) continue;
      const vHW = v.halfW || 0.90;
      const vHL = v.halfL || 2.15;
      for (const t of g.npcs.traffic) {
        const tHW = t.halfW || (t.type === 'cycle' ? 0.28 : t.type === 'bike' ? 0.36 : 0.90);
        const tHL = t.halfL || (t.type === 'cycle' ? 0.92 : t.type === 'bike' ? 1.06 : 2.15);
        const maxReach = vHL + tHL + 1.0;
        if (Math.abs(t.group.position.x - v.group.position.x) > maxReach || Math.abs(t.group.position.z - v.group.position.z) > maxReach) continue;

        const hit = this.resolveOBBPair(
          v.group.position.x, v.group.position.z, v.group.rotation.y, vHW, vHL,
          t.group.position.x, t.group.position.z, t.group.rotation.y, tHW, tHL
        );
        if (hit) {
          v.group.position.x -= hit.nx * hit.overlap * 0.55;
          v.group.position.z -= hit.nz * hit.overlap * 0.55;
          t.group.position.x += hit.nx * hit.overlap * 0.45;
          t.group.position.z += hit.nz * hit.overlap * 0.45;
          g.map.resolveHorizontalCollision(v.group.position, Math.min(0.85, vHW), v.group.position.y);

          const vNorm = Math.sin(v.group.rotation.y) * hit.nx + Math.cos(v.group.rotation.y) * hit.nz;
          const tNorm = Math.sin(t.group.rotation.y) * hit.nx + Math.cos(t.group.rotation.y) * hit.nz;
          const closingNormal = Math.abs(v.speed * vNorm - (t.crashTimer > 0 ? 0 : t.speed) * tNorm);
          const impactSpeed = Math.abs(v.speed) + (t.crashTimer > 0 ? 0 : t.speed * 0.6);
          g.npcs.hitTraffic(t, hit.nx, hit.nz, Math.max(4, impactSpeed));
          if (closingNormal >= 6.2) {
            const hitV = v.registerImpactDamage(closingNormal, g.particles, g.sound);
            if (hitV && g.player.vehicle === v) {
              g.particles.emitInjury(g.player.pos);
              g.player.hp = Math.max(0, g.player.hp - 6);
              g.hud.flashDamage(320);
              if (!v._lowHpWarned && (v.hp / (v.maxHp || 150)) <= 0.22 && v.hp > 0) {
                v._lowHpWarned = true;
                g.hud.toast('⚠️ Vehicle durability critical (~3 hits left)!', 2600);
              }
              if (g.player.wanted === 0) g.sound.playPoliceDispatch();
              g.player.wanted = Math.min(3, g.player.wanted + 1);
              g.player.wantedTimer = 18;
              g.hud.toast('Collision! Chandil Police alerted!');
            }
          }
          v.speed *= -0.25;
        }
      }

      // C. Vehicles vs NPCs
      for (const npc of g.npcs.npcs) {
        if (Math.abs(npc.pos.y - v.group.position.y) > 1.8) continue;
        const dx = npc.pos.x - v.group.position.x;
        const dz = npc.pos.z - v.group.position.z;
        const dist = Math.hypot(dx, dz);
        const minDist = v.radius + 0.45;
        if (dist < minDist) {
          const nx = dist > 0.001 ? dx / dist : 1;
          const nz = dist > 0.001 ? dz / dist : 0;
          const overlap = minDist - dist;
          npc.pos.x += nx * overlap;
          npc.pos.z += nz * overlap;
          if (Math.abs(v.speed) > 4.5 && npc.knockTimer <= 0) {
            g.npcs.hitNPC(npc, nx, nz, Math.abs(v.speed));
            this._fxTmp.set(npc.pos.x, npc.pos.y + 0.9, npc.pos.z);
      g.particles.emitInjury(this._fxTmp);
            g.sound.playCrash(0.6);
            v.speed *= 0.65;
            if (g.player.vehicle === v) {
              if (g.player.wanted === 0) g.sound.playPoliceDispatch();
              g.player.wanted = Math.min(3, g.player.wanted + 1);
              g.player.wantedTimer = 18;
              g.hud.toast(`Hit ${npc.name}! Chandil Police alerted!`);
            }
          }
        }
      }
    }

    // D. Player Aircraft / Helicopter vs Commercial Airliners & Patrol Choppers
    if (g.map.airportTraffic) {
      const airSys = g.map.airportTraffic;
      for (const v of g.vehicles) {
        if (v.destroyed || (v.type !== 'plane' && v.type !== 'jet' && v.type !== 'heli')) continue;
        for (const f of airSys.flights) {
          const dx = v.group.position.x - f.pos.x;
          const dy = v.group.position.y - f.pos.y;
          const dz = v.group.position.z - f.pos.z;
          const d3 = Math.hypot(dx, dy, dz);
          const minSep = 16.5;
          if (d3 < minSep && d3 > 0.001) {
            const overlap = minSep - d3;
            v.group.position.x += (dx / d3) * overlap;
            v.group.position.y += (dy / d3) * overlap;
            v.group.position.z += (dz / d3) * overlap;
            v.speed *= 0.45;
            if (g.player.vehicle === v) {
              g.hud.toast('ATC Alert: Safe airliner separation enforced!');
            }
          }
        }
        for (const h of airSys.patrolHelis) {
          const dx = v.group.position.x - h.group.position.x;
          const dy = v.group.position.y - h.group.position.y;
          const dz = v.group.position.z - h.group.position.z;
          const d3 = Math.hypot(dx, dy, dz);
          if (d3 < 9.5 && d3 > 0.001) {
            const overlap = 9.5 - d3;
            v.group.position.x += (dx / d3) * overlap;
            v.group.position.y += (dy / d3) * overlap;
            v.group.position.z += (dz / d3) * overlap;
          }
        }
      }
    }
  }

  resolveOnFootSolidCollisions() {
    const g = this.game;
    const p = g.player.pos;
    const pRad = 0.38;

    for (const v of g.vehicles) {
      if (Math.abs(p.y - v.group.position.y) > 2.0) continue;
      const vHW = v.halfW || 0.90;
      const vHL = v.halfL || 2.15;
      const vSpan = Math.max(vHW, vHL) + 1.2;
      if (Math.abs(p.x - v.group.position.x) > vSpan || Math.abs(p.z - v.group.position.z) > vSpan) continue;
      const hit = this.resolveOBBPair(
        v.group.position.x, v.group.position.z, v.group.rotation.y, vHW, vHL,
        p.x, p.z, 0, pRad, pRad
      );
      if (hit) {
        p.x += hit.nx * hit.overlap;
        p.z += hit.nz * hit.overlap;
        if (g.player.rig?.usesGlbPhysics && this.bumpCooldown <= 0 && Math.hypot(this.velX, this.velZ) > 2.2) {
          this.bumpCooldown = 0.42;
          const yaw = g.player.yaw || 0;
          const lx = hit.nx * Math.cos(yaw) - hit.nz * Math.sin(yaw);
          const lz = hit.nx * Math.sin(yaw) + hit.nz * Math.cos(yaw);
          g.player.rig.triggerBump(lx, lz, 0.55);
          this.velX *= 0.5;
          this.velZ *= 0.5;
        }
      }
    }

    for (const t of g.npcs.traffic) {
      if (p.y > 2.0) continue;
      const tHW = t.halfW || (t.type === 'cycle' ? 0.28 : t.type === 'bike' ? 0.36 : 0.90);
      const tHL = t.halfL || (t.type === 'cycle' ? 0.92 : t.type === 'bike' ? 1.06 : 2.15);
      if (Math.abs(p.x - t.group.position.x) > tHL + 1.2 || Math.abs(p.z - t.group.position.z) > tHL + 1.2) continue;
      const hit = this.resolveOBBPair(
        t.group.position.x, t.group.position.z, t.group.rotation.y, tHW, tHL,
        p.x, p.z, 0, pRad, pRad
      );
      if (hit) {
        p.x += hit.nx * hit.overlap;
        p.z += hit.nz * hit.overlap;
        if (g.player.rig?.usesGlbPhysics && Math.abs(t.speed || 0) > 4.2 && this.knockdownTimer <= 0) {
          this.knockdownTimer = 1.55;
          const knockSpd = Math.min(11.0, Math.max(5.5, Math.abs(t.speed) * 0.72));
          this.velX = hit.nx * knockSpd;
          this.velZ = hit.nz * knockSpd;
          g.player.vy = 3.8;
          g.player.onGround = false;
          const yaw = g.player.yaw || 0;
          this.knockdownSide = (hit.nx * Math.cos(yaw) - hit.nz * Math.sin(yaw)) >= 0 ? 1 : -1;
        } else if (g.player.rig?.usesGlbPhysics && this.bumpCooldown <= 0) {
          this.bumpCooldown = 0.42;
          g.player.rig.triggerBump(hit.nx, hit.nz, 0.75);
        }
        if (t.crashTimer <= 0) {
          g.particles.emitInjury(p);
          g.hud.flashDamage(350);
          g.sound.playCrash(0.6);
          g.npcs.hitTraffic(t, -hit.nx, -hit.nz, 3);
        }
      }
    }

    for (const npc of g.npcs.npcs) {
      if (Math.abs(p.y - npc.pos.y) > 1.6) continue;
      const dx = p.x - npc.pos.x;
      const dz = p.z - npc.pos.z;
      const dist = Math.hypot(dx, dz);
      const minDist = pRad + 0.42;
      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const nz = dist > 0.001 ? dz / dist : 0;
        p.x = npc.pos.x + nx * minDist;
        p.z = npc.pos.z + nz * minDist;
        if (g.player.rig?.usesGlbPhysics && this.bumpCooldown <= 0 && Math.hypot(this.velX, this.velZ) > 3.2) {
          this.bumpCooldown = 0.45;
          const yaw = g.player.yaw || 0;
          g.player.rig.triggerBump(nx * Math.cos(yaw) - nz * Math.sin(yaw), nx * Math.sin(yaw) + nz * Math.cos(yaw), 0.45);
        }
      }
    }

    if (g.map.train) {
      g.map.train.resolveSolidTrainCollision(p, pRad, p.y, true);
    }
  }
}
