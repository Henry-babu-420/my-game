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
  }

  toggleVehicle() {
    const g = this.game;
    const nowToggle = performance.now();
    if (this._lastVehToggle && nowToggle - this._lastVehToggle < 240) return;
    this._lastVehToggle = nowToggle;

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
      if (fl && fl.pos.y > 3.2) {
        const now = performance.now();
        if (now - this.bailPromptTime > 1800) {
          this.bailPromptTime = now;
          g.hud.toast('Plane sky mein ud raha hai! Landing ka wait karein ya dobara [F] dabakar sky-jump karein.');
          return;
        }
      }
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
      const v = g.player.vehicle;
      const groundH = g.map.getSurfaceHeight(v.group.position.x, v.group.position.z, v.group.position.y);
      const altAboveGround = v.group.position.y - groundH;
      if ((v.type === 'heli' || v.type === 'plane' || v.type === 'jet') && altAboveGround > 4.2 && !v.destroyed) {
        const now = performance.now();
        if (now - this.bailPromptTime > 1600) {
          this.bailPromptTime = now;
          g.hud.toast('Flying high! Hold [Q] to land or press [F] again quickly to bail out.');
          return;
        }
      }
      if (g.player.isPassenger) v.passenger = null;
      else v.driver = null;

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

      const offsets = [[2.0, 0], [-2.0, 0], [0, 2.2], [0, -2.2]];
      let bestPos = null;
      for (const [ox, oz] of offsets) {
        const cand = new THREE.Vector3(v.group.position.x + ox, v.group.position.y + 0.2, v.group.position.z + oz);
        const before = cand.clone();
        g.map.resolveHorizontalCollision(cand, 0.45, groundH);
        if (cand.distanceTo(before) < 0.08) {
          bestPos = cand;
          break;
        }
      }
      g.player.pos.copy(bestPos || v.group.position.clone().add(new THREE.Vector3(2.0, 0.2, 0)));
      g.player.pos.z = THREE.MathUtils.clamp(g.player.pos.z, -214, 460);
      g.map.resolveHorizontalCollision(g.player.pos, 0.45, g.player.pos.y);
      g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y);

      g.sound.playDoorClunk();
      g.player.vehicle = null;
      g.player.isPassenger = false;
      g.hud.updateVehicleHUD(null);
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

    // Find nearest parked vehicle OR moving road traffic vehicle within 5.0m!
    let best = null;
    let bestDist = 5.0;
    for (const v of g.vehicles) {
      if (v.destroyed) continue;
      const d = g.player.pos.distanceTo(v.group.position);
      if (d < bestDist) {
        bestDist = d;
        best = v;
      }
    }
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

    if (!best) return;
    if (g.hud.isDialogueOpen()) {
      g.releaseActiveConversation();
      g.hud.hideDialogue();
    }
    g.player.sittingSpot = null;

    g.sound.playIgnition(best.type);

    const partnerDriving = g.partner.vehicleIdx === g.vehicles.indexOf(best) && !g.partner.isPassenger;
    if (partnerDriving) {
      g.player.vehicle = best;
      g.player.isPassenger = true;
      best.passenger = g.localChar;
      g.hud.toast(`Sitting with partner on ${best.name}`);
    } else {
      g.player.vehicle = best;
      g.player.isPassenger = false;
      best.driver = g.localChar;
    }
  }

  update(dt, input) {
    const g = this.game;

    // 1. Update Vehicles FIRST so player & camera read current-frame transforms
    for (const v of g.vehicles) {
      const isDriver = g.player.vehicle === v && !g.player.isPassenger;
      v.update(dt, input, g.map, g.sky.isNight(), g.particles, g.sound, isDriver);
    }

    // 2. Resolve solid collisions between all vehicles, traffic cars & NPCs
    this.resolveVehicleCollisions();

    for (const v of g.vehicles) {
      v.group.updateMatrixWorld(true);
    }

    if (g.player.vehicle) {
      const v = g.player.vehicle;
      if (v.destroyed) {
        g.particles.emitInjury(g.player.pos);
        g.hud.flashDamage(500);
        g.player.hp = Math.max(10, g.player.hp - 35);
        this.toggleVehicle();
        g.hud.toast('Vehicle wrecked! Watch out for fires.');
      } else {
        const seatWorld = v.getSeatWorldPos(g.player.isPassenger);
        g.player.pos.copy(seatWorld);
        g.player.yaw = v.group.rotation.y;
        g.player.rig.group.position.copy(seatWorld);
        g.player.rig.group.rotation.y = v.group.rotation.y;
        g.player.anim = v.type === 'cycle' ? 'pedal' : 'sit';
        g.player.rig.animate(g.player.anim, dt, Math.abs(v.speed));
        g.hud.updateVehicleHUD(v);
      }
    } else {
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
      const maxSpd = v.type === 'jet' ? 76 : v.type === 'plane' ? 54 : 32;
      g.sound.updateVehicleAudio(v.type, Math.min(1.2, Math.abs(v.speed) / maxSpd), sirenGain, dt, v.audioFlags);
      if (g.sky.isNight() && v.type !== 'cycle') {
        const fwdX = Math.sin(v.group.rotation.y);
        const fwdZ = Math.cos(v.group.rotation.y);
        g.playerHeadlight.intensity = 3.2;
        g.playerHeadlight.position.set(v.group.position.x + fwdX * 1.9, v.group.position.y + 0.9, v.group.position.z + fwdZ * 1.9);
        g.playerHeadlight.target.position.set(v.group.position.x + fwdX * 18, v.group.position.y + 0.2, v.group.position.z + fwdZ * 18);
      } else {
        g.playerHeadlight.intensity = 0;
      }
    } else {
      g.sound.updateVehicleAudio(null, 0, sirenGain, dt);
      g.playerHeadlight.intensity = 0;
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

    if (g.player.romanceAnimTimer > 0) {
      g.player.romanceAnimTimer -= dt;
      g.player.anim = g.player.romanceAnimName || 'hug';
      this.forwardHoldTime = 0;
      this.trackCamOnFoot = false;
    } else if (g.player.sittingSpot) {
      if (moveX !== 0 || moveZ !== 0 || input.jump) {
        g.player.sittingSpot = null;
        g.player.pos.y = g.map.getSurfaceHeight(g.player.pos.x, g.player.pos.z, g.player.pos.y);
      } else {
        g.player.pos.set(g.player.sittingSpot.x, g.player.sittingSpot.y, g.player.sittingSpot.z);
        g.player.yaw = g.player.sittingSpot.yaw;
        g.player.anim = 'sit';
      }
    } else if (moveX !== 0 || moveZ !== 0) {
      if (input.forward && !input.crouch) this.forwardHoldTime += dt;
      else this.forwardHoldTime = 0;

      const isTurbo = this.forwardHoldTime >= 4.5 || (input.sprint && this.forwardHoldTime >= 2.2);
      const isRunning = input.sprint || this.forwardHoldTime >= 1.8;
      const angle = Math.atan2(moveX, moveZ) + g.camYaw;
      const speed = input.crouch ? 2.4 : isTurbo ? 11.8 : isRunning ? 7.8 : 4.8;
      g.player.pos.x += Math.sin(angle) * speed * dt;
      g.player.pos.z += Math.cos(angle) * speed * dt;
      g.player.yaw = angle;
      g.player.anim = input.crouch ? 'crouch' : isRunning ? 'run' : 'walk';
      this.trackCamOnFoot = moveX !== 0 || moveZ < 0;

      this.footstepTimer += dt;
      if (this.footstepTimer > (isTurbo ? 0.2 : isRunning ? 0.27 : 0.43)) {
        this.footstepTimer = 0;
        if (!input.crouch) g.sound.playFootstep(false, isRunning);
      }
    } else {
      this.forwardHoldTime = 0;
      this.trackCamOnFoot = false;
      const onClubFloor = !input.crouch && g.map.djClub?.isOnDanceFloor(g.player.pos.x, g.player.pos.z, g.player.pos.y);
      g.player.anim = input.crouch
        ? 'crouch'
        : onClubFloor
          ? 'dance'
          : 'idle';
      if (onClubFloor && g.player.rig) {
        g.player.rig.danceStyle = Math.floor((g.player.rig.talkTime || 0) / 4.2) % 5;
      }
    }

    if (g.player.sittingSpot) {
      g.player.rig.group.position.copy(g.player.pos);
      g.player.rig.group.rotation.y = g.player.yaw;
      g.player.rig.animate('sit', dt, 0);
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
    g.player.pos.x = THREE.MathUtils.clamp(g.player.pos.x, -560, 560);
    g.player.pos.z = THREE.MathUtils.clamp(g.player.pos.z, -715, 460);
    g.map.resolveHorizontalCollision(g.player.pos, 0.42, g.player.pos.y);
    this.resolveOnFootSolidCollisions();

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
    const onJettyOrDam =
      g.player.pos.x >= -152.0 &&
      g.player.pos.x <= -124.0 &&
      g.player.pos.z >= -247.5 &&
      g.player.pos.z <= -210.0 &&
      g.player.pos.y >= 13.0;

    if (waterLevel !== null && !onJettyOrDam && g.player.pos.y <= waterLevel + 0.45) {
      if (!g.player.inWater) {
        g.player.inWater = true;
        g.sound.playSplash();
      }
      const bedY = waterLevel > 5.0
        ? Math.max(0.45, g.map.getMountainHeight(g.player.pos.x, g.player.pos.z) + 0.45)
        : -1.18;
      if (input.down) g.player.vy = -5.4;
      else if (input.up) g.player.vy = 5.4;
      else g.player.vy *= 0.85;

      const swimCap = waterLevel - 0.36 + Math.sin(performance.now() * 0.0028 + g.player.pos.x * 0.1) * 0.06;
      g.player.pos.y = THREE.MathUtils.clamp(g.player.pos.y + g.player.vy * dt, bedY, swimCap);
      const underSurf = g.player.pos.y < waterLevel - 0.72;
      g.player.rig.setScubaGear(g.player.scubaEnabled || underSurf);
      g.player.anim = underSurf ? 'dive' : 'swim';
      g.player.onGround = false;

      if (underSurf) {
        g.player.bubbleTimer += dt;
        if (g.player.bubbleTimer > 0.16) {
          g.player.bubbleTimer = 0;
          g.particles.emitScubaBubbles(g.player.pos.clone().add(new THREE.Vector3(0, 1.1, 0)));
        }
      }
    } else {
      if (g.player.inWater && onJettyOrDam && input.up) {
        g.player.pos.y = Math.max(g.player.pos.y, 14.95);
        g.player.vy = 4.2;
        g.player.onGround = false;
      }
      g.player.inWater = false;
      g.player.rig.setScubaGear(g.player.scubaEnabled);

      if (input.jump && g.player.onGround && g.player.jumpCooldown <= 0 && g.player.romanceAnimTimer <= 0 && !g.player.sittingSpot) {
        g.player.vy = 6.95;
        g.player.onGround = false;
        g.player.jumpCooldown = 0.25;
        g.sound.playFootstep(false, true);
      }

      if (!g.player.onGround || g.player.vy > 0) {
        g.player.vy -= 19.5 * dt;
        g.player.pos.y += g.player.vy * dt;
        if (g.player.pos.y <= surfY + 0.04 && g.player.vy <= 0) {
          if (g.player.vy < -5.8) g.sound.playFootstep(false, true);
          if (g.player.vy < -3.6) g.player.landTimer = 0.16;
          g.player.pos.y = surfY;
          g.player.vy = 0;
          g.player.onGround = true;
        } else {
          g.player.anim = 'jump';
        }
      } else {
        if (g.player.landTimer > 0) g.player.landTimer = Math.max(0, g.player.landTimer - dt);
        if (g.player.pos.y > surfY + 0.55) {
          g.player.onGround = false;
          g.player.vy = -0.5;
          g.player.anim = 'jump';
        } else {
          g.player.pos.y = THREE.MathUtils.lerp(g.player.pos.y, surfY, 1 - Math.exp(-20 * dt));
          g.player.vy = 0;
          g.player.onGround = true;
          if (g.player.landTimer > 0 && g.player.anim === 'idle') g.player.anim = 'land';
        }
      }
    }

    g.player.rig.group.position.copy(g.player.pos);
    g.player.rig.group.rotation.y = g.player.yaw;
    const runAnimSpd = (this.forwardHoldTime >= 4.5 || (input.sprint && this.forwardHoldTime >= 2.2)) ? 11.8 : (this.forwardHoldTime >= 1.8 || input.sprint) ? 7.8 : 4.8;
    g.player.rig.animate(g.player.anim, dt, g.player.anim === 'jump' ? g.player.vy : runAnimSpd);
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

    // A. Vehicle vs Vehicle (True Tight 2D OBB per car/bike/cycle/aircraft!)
    for (let i = 0; i < g.vehicles.length; i++) {
      const a = g.vehicles[i];
      if (a.destroyed) continue;
      const aHW = a.halfW || 0.90;
      const aHL = a.halfL || 2.15;
      for (let j = i + 1; j < g.vehicles.length; j++) {
        const b = g.vehicles[j];
        if (b.destroyed) continue;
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

          const relSpeed = Math.abs(a.speed) + Math.abs(b.speed);
          if (relSpeed > 6) {
            const dmg = relSpeed * 0.85;
            a.applyDamage(dmg, g.particles, g.sound);
            b.applyDamage(dmg, g.particles, g.sound);
            if (g.player.vehicle === a || g.player.vehicle === b) {
              g.particles.emitInjury(g.player.pos);
              g.hud.flashDamage(320);
              const other = g.player.vehicle === a ? b : a;
              if (other.type === 'police') {
                if (g.player.wanted === 0) g.sound.playPoliceDispatch();
                g.player.wanted = Math.min(3, g.player.wanted + 1);
                g.player.wantedTimer = 18;
                g.hud.toast('Hit Police Vehicle! Chandil Police alerted!');
              }
            }
          }
          a.speed *= -0.22;
          b.speed *= -0.22;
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

          const impactSpeed = Math.abs(v.speed) + (t.crashTimer > 0 ? 0 : t.speed * 0.6);
          g.npcs.hitTraffic(t, hit.nx, hit.nz, Math.max(4, impactSpeed));
          if (impactSpeed > 7) {
            v.applyDamage(impactSpeed * 1.1, g.particles, g.sound);
            if (g.player.vehicle === v) {
              g.particles.emitInjury(g.player.pos);
              g.player.hp = Math.max(0, g.player.hp - 10);
              g.hud.flashDamage(420);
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
            g.particles.emitInjury(npc.pos.clone().add(new THREE.Vector3(0, 0.9, 0)));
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
      if (Math.abs(p.x - v.group.position.x) > vHL + 1.2 || Math.abs(p.z - v.group.position.z) > vHL + 1.2) continue;
      const hit = this.resolveOBBPair(
        v.group.position.x, v.group.position.z, v.group.rotation.y, vHW, vHL,
        p.x, p.z, 0, pRad, pRad
      );
      if (hit) {
        p.x += hit.nx * hit.overlap;
        p.z += hit.nz * hit.overlap;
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
      }
    }

    if (g.map.train) {
      g.map.train.resolveSolidTrainCollision(p, pRad, p.y, true);
    }
  }
}
