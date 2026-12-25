import * as THREE from 'three';
import { SoundEngine } from './audio/SoundEngine.js';
import { LightingEngine } from './world/LightingEngine.js';
import { ChandilMap } from './world/ChandilMap.js';
import { CANTEEN_MENU } from './world/SchoolCampus.js';
import { NPCDialogueEngine } from './ai/NPCDialogueEngine.js';
import { CharacterRig } from './entities/CharacterRig.js';
import { Vehicle, ParticleFX } from './entities/Vehicles.js';
import { NPCManager } from './entities/NPCManager.js';
import { MultiplayerManager } from './network/MultiplayerManager.js';
import { HUDManager } from './ui/HUDManager.js';
import { StoryManager } from './story/StoryManager.js';
import { InputController } from './core/InputController.js';
import { PlayerPhysics } from './physics/PlayerPhysics.js';

class ChandilGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.highFxMode = false;
    this.flightLookTimer = 0;
    this.trainLookTimer = 0;
    this.airCockpitCam = false;
    this.minimapTimer = 0;
    this.forwardHoldTime = 0;
    this.freeLookHoldTimer = 0;
    this.trackCamOnFoot = false;
    this._camFocus = new THREE.Vector3();
    this._camTarget = new THREE.Vector3();
    this._tmpFlyVec = new THREE.Vector3();
    this._partnerHomeTarget = new THREE.Vector3(76, 4.4, -36);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.45, 1450);

    this.sound = new SoundEngine();
    this.lighting = new LightingEngine(this.scene, this.renderer, { graphicsMode: 'smooth' });
    this.sky = this.lighting.sky;
    this.map = new ChandilMap(this.scene, this.sky);
    this.particles = new ParticleFX(this.scene);
    this.npcs = new NPCManager(this.scene, this.map);
    this.mp = new MultiplayerManager();
    this.hud = new HUDManager();
    this.story = new StoryManager();
    this.npcAI = new NPCDialogueEngine(this.sound);

    this.localChar = 'jeet';
    this.playMode = 'host';
    this.started = false;
    this._djMenuDismissedNear = false;

    this.player = {
      rig: null,
      pos: new THREE.Vector3(-62, 0, -14),
      yaw: 0,
      vy: 0,
      hp: 100,
      cash: 1500,
      wanted: 0,
      wantedTimer: 0,
      vehicle: null,
      isPassenger: false,
      anim: 'idle',
      inWater: false,
      scubaEnabled: false,
      bubbleTimer: 0,
      onGround: true,
      jumpCooldown: 0,
      trainBoardGrace: 0,
      trainLy: 0,
      sittingSpot: null,
      romanceAnimTimer: 0,
      romanceAnimName: null,
      trainIdx: 0,
      trainCoachIdx: -1,
      trainLx: 0,
      trainLz: 0,
      trainSeat: null,
      trainCamMode: 'interior',
      flightIdx: -1,
      flightLx: 0,
      flightLz: 0,
      flightLy: 0,
      flightSeat: null,
      flightBoardGrace: 0,
      flightCamMode: 'window',
    };
    this.waterToastTime = 0;

    this.partner = {
      rig: null,
      pos: new THREE.Vector3(6, 0, 175),
      yaw: 0,
      vehicleIdx: -1,
      isPassenger: false,
      anim: 'idle',
      targetPos: new THREE.Vector3(6, 0, 175),
      targetYaw: 0,
      remoteActive: false,
      romanceAnimTimer: 0,
      romanceAnimName: null,
      attentionTimer: 0,
      inConversation: false,
      greetCooldown: 0,
    };
    this.activeVoiceTarget = null;
    this.familyGreetTimer = 0;

    this.vehicles = [];
    this.spawnVehicles();

    // Objective 3D Beacon Ring + Tall Vertical Sky Marker
    this.beaconMesh = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.1, 28),
      new THREE.MeshBasicMaterial({ color: 0xe6b43c, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    const beamRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.75, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xe6b43c, side: THREE.DoubleSide, transparent: true, opacity: 0.22, depthWrite: false })
    );
    beamRing.rotation.x = Math.PI / 2;
    beamRing.position.z = 9;
    this.beaconMesh.add(beamRing);
    this.beaconMesh.rotation.x = -Math.PI / 2;
    this.beaconMesh.visible = false;
    this.beaconMesh.userData.noSSAO = true;
    this.scene.add(this.beaconMesh);

    // Single Pooled Headlight SpotLight for Active Player Vehicle (eliminates 10x SpotLight shader overhead!)
    this.playerHeadlight = new THREE.SpotLight(0xfff1cf, 0, 56, Math.PI / 5, 0.5, 1.2);
    this.playerHeadlight.target = new THREE.Object3D();
    this.scene.add(this.playerHeadlight);
    this.scene.add(this.playerHeadlight.target);

    this.camYaw = 0;
    this.camPitch = 0.28;
    this.camDist = 6.2;
    this.lastTime = performance.now();
    this.shakeTimer = 0;

    this.physics = new PlayerPhysics(this);
    this.inputController = new InputController({
      canvas: this.canvas,
      isStarted: () => this.started,
      onPointerEngage: () => this.sound.resumeIfNeeded(),
      onEscape: () => {
        if (this.hud.isPhoneOpen()) this.hud.togglePhone(false);
        if (this.hud.isWorldMapOpen()) this.hud.toggleWorldMap(false);
        if (this.hud.isDialogueOpen()) {
          this.releaseActiveConversation();
          this.hud.hideDialogue();
        }
        if (this.hud.isCanteenOpen()) this.hud.closeCanteenMenu();
        if (this.hud.isDJMenuOpen()) this.hud.closeDJMenu(true);
        this.hud.toggleRomanceMenu(false);
      },
      onChatEnter: () => this.sendCustomChat(),
      onDialogueEnter: (msg) => this.submitNPCDialogue(msg),
      onActionKey: (code) => this.handleActionKey(code),
      onTouchAction: (code) => {
        if (code === 'KeyE') this.handleInteract();
        if (code === 'KeyF') this.toggleVehicle();
        if (code === 'KeyR') this.hud.toggleRomanceMenu(undefined, this.isInPrivateRoom());
      },
      onCameraDrag: (dx, dy) => this.applyCameraDrag(dx, dy),
      onCameraZoom: (deltaY) => {
        const inAirMode = this.player.flightIdx >= 0 || this.player.vehicle?.type === 'plane' || this.player.vehicle?.type === 'jet' || this.player.vehicle?.type === 'heli';
        this.camDist = THREE.MathUtils.clamp(this.camDist + deltaY * 0.005, 2.4, inAirMode ? 22 : 14);
      },
    });
    this.keys = this.inputController.keys;
    this.touchJoy = this.inputController.touchJoy;

    this.bindLobbyEvents();
    this.inputController.bind();
    this.bindUIEvents();
    window.addEventListener('resize', () => this.onResize());

    requestAnimationFrame((t) => this.loop(t));
  }

  spawnVehicles() {
    const specs = [
      ['cycle', new THREE.Vector3(-57.5, 0, -12.5), 0.15, 'HERO RANGER CYCLE'],
      ['cycle', new THREE.Vector3(-11, 0, 156), 1.5, 'COLLEGE CYCLE'],
      ['bike', new THREE.Vector3(-51.5, 0, -14.2), 0.0, 'SPLENDOR MOTORCYCLE'],
      ['bike', new THREE.Vector3(59, 0, -20), -0.4, 'PULSAR 150 BIKE'],
      ['car', new THREE.Vector3(-28, 0, 8.6), Math.PI / 2, 'TATA INDIGO SEDAN'],
      ['car', new THREE.Vector3(-114, 0, 116), 0, 'MARUTI DZIRE'],
      ['suv', new THREE.Vector3(-142, 0, -16), Math.PI / 2, 'MAHINDRA SCORPIO SUV'],
      ['police', new THREE.Vector3(90, 0, -22), Math.PI / 2, "PAPA'S POLICE JEEP"],
      ['police', new THREE.Vector3(124, 0, 26), Math.PI, 'CHANDIL THANA PATROL'],
      ['heli', new THREE.Vector3(352, 0.08, -32), -Math.PI / 2, 'EAST AIRPORT CHOPPER'],
      ['heli', new THREE.Vector3(-458, 0.08, -32), Math.PI / 2, 'WEST AIRPORT CHOPPER'],
      ['heli', new THREE.Vector3(-245, 0.08, -60), 0.35, 'DAM VIEW HELICOPTER'],
      ['heli', new THREE.Vector3(165, 0.08, -80), Math.PI, 'CHANDIL TOWN CHOPPER'],
      ['plane', new THREE.Vector3(366, 0, 172), 0, 'CESSNA 172 SKYHAWK'],
      ['plane', new THREE.Vector3(366, 0, 212), 0, 'CHANDIL CHARTER PLANE'],
      ['jet', new THREE.Vector3(368, 0, 134), 0, 'CHANDIL PRIVATE LEARJET'],
      ['jet', new THREE.Vector3(-474, 0, 172), 0, 'WEST NATIONAL EXECUTIVE JET'],
      ['plane', new THREE.Vector3(-474, 0, 218), 0, 'SUBARNAREKHA CESSNA 172'],
      ['jet', new THREE.Vector3(-474, 0, 265), 0, 'GULFSTREAM G650 EXECUTIVE'],
      ['boat', new THREE.Vector3(-120.5, 14.5, -237), Math.PI, 'CHANDIL DAM SPEEDBOAT'],
      ['boat', new THREE.Vector3(-155.5, 14.5, -236), Math.PI, 'SUBARNAREKHA LAKE CRUISER'],
      ['suv', new THREE.Vector3(-42, 0, -64), Math.PI / 2, 'DAM STATION TATA SAFARI', { paintColor: 0x243b55 }],
      ['bike', new THREE.Vector3(-60, 0, -64), 0.25, 'DAM HALT APACHE RTR 160', { paintColor: 0xb91c1c }],
      ['car', new THREE.Vector3(14, 0, 148), Math.PI / 2, 'CAMPUS GATE MARUTI CIAZ', { paintColor: 0x475569 }],
      ['bike', new THREE.Vector3(-22, 0, 148), -0.3, 'ROYAL ENFIELD CLASSIC 350', { paintColor: 0x1e293b }],
      ['car', new THREE.Vector3(-218, 0, 154), Math.PI / 2, 'CLUB VIP SPORTS COUPE', { paintColor: 0x161b24 }],
      ['suv', new THREE.Vector3(-262, 0, 154), Math.PI / 2, 'VIP BLACK THAR SUV', { paintColor: 0x11151a }],
      ['bike', new THREE.Vector3(212, 0, 14), 0.0, 'MANDIR CHOWK SPLENDOR', { paintColor: 0x7c2d12 }],
      ['car', new THREE.Vector3(-313, 0, 82), 0.0, 'CHANDIL JN. TAXI SEDAN', { paintColor: 0xd9a424 }],
      ['cycle', new THREE.Vector3(-172, 0, -118), Math.PI / 2, 'DAM LAKE TOUR CYCLE'],
      ['car', new THREE.Vector3(-124, 0, 128), 0.0, 'OYO ROMANTIC SWIFT', { paintColor: 0x992233 }],
    ];
    this.vehicles = specs.map(([t, pos, yaw, name, opts]) => new Vehicle(this.scene, t, pos, yaw, name, opts));
  }

  bindLobbyEvents() {
    const pickJeet = document.getElementById('pick-jeet');
    const pickRiya = document.getElementById('pick-riya');
    const setChar = (c) => {
      this.localChar = c;
      pickJeet.classList.toggle('active', c === 'jeet');
      pickRiya.classList.toggle('active', c === 'riya');
    };
    pickJeet.onclick = () => setChar('jeet');
    pickRiya.onclick = () => setChar('riya');

    const mHost = document.getElementById('mode-host');
    const mJoin = document.getElementById('mode-join');
    const mSolo = document.getElementById('mode-solo');
    const roomBox = document.getElementById('room-config-box');
    const setMode = (m) => {
      this.playMode = m;
      mHost.classList.toggle('active', m === 'host');
      mJoin.classList.toggle('active', m === 'join');
      mSolo.classList.toggle('active', m === 'solo');
      roomBox.classList.toggle('hidden', m === 'solo');
    };
    mHost.onclick = () => setMode('host');
    mJoin.onclick = () => setMode('join');
    mSolo.onclick = () => setMode('solo');

    document.getElementById('btn-launch').onclick = () => this.startGame();
  }

  startGame() {
    this.sound.init();
    this.sound.warmUpSpeech();
    this.sound.warmUpVandeAudio();
    this.sound.warmUpRamBhajanAudio();
    this.sound.warmUpDJTracks();
    this.sound.setDJTrackChangeListener((track, idx) => {
      this.map.djClub?.setDJTrackTitle(track.number, track.title);
      this.hud.updateDJMenuActive(idx, this.sound.djPlaylist);
    });
    this.hud.showHUD();
    this.started = true;
    this.sound.playSmsPing();
    this.lighting.setDayNight('day');
    this.lighting.update(0, this.player.pos, false);
    this.hud.setDayNightActive('day');
    window.__chandilDebug = () => ({
      started: this.started,
      localChar: this.localChar,
      dayMode: this.sky.getDayNight(),
      anim: this.player.anim,
      pbr: true,
      hasEnvMap: Boolean(this.scene.environment),
      shadowsEnabled: this.renderer.shadowMap.enabled,
      shadowType: this.renderer.shadowMap.type,
      toneMapping: this.renderer.toneMapping,
      renderStats: {
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        programs: this.renderer.info.programs?.length || 0,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
      },
      trees: this.map.environmentProps?.treeCount ?? 0,
      rocks: this.map.environmentProps?.rockCount ?? 0,
      pos: { x: Number(this.player.pos.x.toFixed(2)), y: Number(this.player.pos.y.toFixed(2)), z: Number(this.player.pos.z.toFixed(2)) },
      cam: { x: Number(this.camera.position.x.toFixed(2)), y: Number(this.camera.position.y.toFixed(2)), z: Number(this.camera.position.z.toFixed(2)) },
      ceilY: this.map.getOverheadCeilingY?.(this.player.pos.x, this.player.pos.y, this.player.pos.z) ?? null,
      trainSeats: this.map.train?.seatSpots?.length || 0,
      stationSeats: (this.map.stationBenchSpots?.length || 0),
      airportSeats: (this.map.airportSeatSpots?.length || 0),
      trainCoachIdx: this.player.trainCoachIdx,
      trainCamMode: this.player.trainCamMode,
      flightIdx: this.player.flightIdx,
      flightSeat: this.player.flightSeat?.seatCode || null,
      flights: this.map.airportTraffic ? this.map.airportTraffic.getDebugState() : null,
      partnerPos: { x: Number(this.partner.pos.x.toFixed(2)), y: Number(this.partner.pos.y.toFixed(2)), z: Number(this.partner.pos.z.toFixed(2)) },
      partnerRemote: !!this.partner.remoteActive,
      forwardHoldTime: Number(this.forwardHoldTime.toFixed(2)),
      hp: this.player.hp,
      cash: this.player.cash,
      location: this.map.getLocationName(this.player.pos.x, this.player.pos.z, this.player.pos.y),
      wanted: this.player.wanted,
      vehicle: this.player.vehicle ? { name: this.player.vehicle.name, type: this.player.vehicle.type, speed: Number(this.player.vehicle.speed.toFixed(2)), sirenOn: this.player.vehicle.sirenOn } : null,
      sound: this.sound.getDebugState(),
      djClubFX: this.map.djClub?.getFXDebugState?.() || null,
      djMenuOpen: this.hud.isDJMenuOpen(),
      worldMapOpen: this.hud.isWorldMapOpen(),
      train: this.map.train ? this.map.train.getDebugState() : null,
      school: this.map.schoolCampus ? {
        phase: this.map.schoolCampus.schedulePhase,
        assemblyActive: this.map.schoolCampus.assemblyActive,
        assemblyCompleted: this.map.schoolCampus.assemblyCompletedToday,
        period: this.map.schoolCampus.currentPeriod,
      } : null,
      waterLevel: this.map.getWaterLevel(this.player.pos.x, this.player.pos.z, this.player.pos.y),
    });
    window.__chandilTeleport = (x, z, yaw = 0, camYaw = Math.PI, camPitch = 0.16, camDist = 6.5) => {
      this.player.sittingSpot = null;
      const y = this.map.getSurfaceHeight(x, z, 3.0);
      this.player.pos.set(x, y, z);
      this.player.yaw = yaw;
      this.camYaw = camYaw;
      this.camPitch = camPitch;
      this.camDist = camDist;
      this.player.vy = 0;
      this.player.onGround = true;
      this.player.rig.group.position.copy(this.player.pos);
      this.player.rig.group.rotation.y = yaw;
      return { x, y, z };
    };

    const partnerChar = this.localChar === 'jeet' ? 'riya' : 'jeet';
    this.player.rig = new CharacterRig(this.localChar, this.localChar === 'jeet' ? 'Jeet' : 'Riya', true);
    this.partner.rig = new CharacterRig(partnerChar, partnerChar === 'jeet' ? 'Jeet' : 'Riya', false);

    if (this.localChar === 'jeet') {
      this.player.pos.set(-62, 0, -14);
      this.partner.pos.set(76, 4.4, -36); // Riya stays at her own house until GF joins online!
    } else {
      this.player.pos.set(76, 4.4, -36);
      this.partner.pos.set(-62, 0, -14); // Jeet stays at his own house/shop until partner joins!
    }
    this.partner.targetPos.copy(this.partner.pos);

    this.scene.add(this.player.rig.group);
    this.scene.add(this.partner.rig.group);

    const roomCode = document.getElementById('room-code-input').value || 'JEETRIYA05';
    const pin = document.getElementById('room-pin-input').value || '0505';

    this.mp.start(
      { mode: this.playMode, roomCode, pin, localChar: this.localChar },
      (status, text) => {
        this.hud.toast(text);
        const coopInfo = document.getElementById('phone-coop-info');
        coopInfo.innerHTML = '';
        const c1 = document.createElement('div');
        c1.className = 'story-card active';
        const strong1 = document.createElement('strong');
        strong1.textContent = `Private Room: ${roomCode}`;
        const dPin = document.createElement('div');
        dPin.style.cssText = 'color:#a4adb6;margin-top:4px;';
        dPin.textContent = `Secret PIN: ${pin}`;
        const dStat = document.createElement('div');
        dStat.style.cssText = 'color:#d6a44e;margin-top:4px;';
        dStat.textContent = `Status: ${text}`;
        c1.append(strong1, dPin, dStat);

        const c2 = document.createElement('div');
        c2.className = 'story-card';
        c2.innerHTML = '<strong>Free Cloudflare Hosting</strong><div style="color:#a4adb6;margin-top:4px;">Share your Cloudflare Pages URL + same Room Code & PIN with your partner to play together anywhere.</div>';
        coopInfo.append(c1, c2);
      },
      (msg) => this.handleNetworkMessage(msg)
    );

    this.syncObjectiveUI();
    this.refreshPhoneUI();
    this.hud.toast(`Welcome to Chandil, ${this.localChar === 'jeet' ? 'Jeet (18)' : 'Riya (19)'}!`);
  }

  handleNetworkMessage(msg) {
    if (msg.type === 'hello') {
      this.partner.remoteActive = true;
      if (msg.char === this.localChar) {
        this.hud.toast(`Heads up: Both picked ${msg.char.toUpperCase()}! Rejoin as the other character for Jeet & Riya pair.`);
      } else {
        this.hud.toast('Partner joined the same Chandil world!');
      }
      // Send our current open-world Day/Night & OYO state if host
      if (this.playMode === 'host') {
        this.mp.send({
          type: 'sync_world',
          dayMode: this.sky.getDayNight(),
          oyoBooked: this.story.oyoBooked,
        });
      }
    } else if (msg.type === 'sync_world') {
      const dm = msg.dayMode || 'day';
      this.sky.setDayNight(dm);
      this.sky.update(0, this.player.pos, this.player.inWater);
      this.hud.setDayNightActive(dm);
      this.story.oyoBooked = !!msg.oyoBooked;
      this.syncObjectiveUI();
      this.refreshPhoneUI();
    } else if (msg.type === 'state') {
      this.partner.remoteActive = true;
      this.partner.targetPos.set(msg.x, msg.y, msg.z);
      this.partner.targetYaw = msg.yaw;
      this.partner.anim = msg.anim || 'idle';
      this.partner.vehicleIdx = msg.vehIdx;
      this.partner.isPassenger = msg.isPass;
      for (const v of this.vehicles) v.remoteControlled = false;
      if (msg.vehIdx >= 0 && !msg.isPass && this.vehicles[msg.vehIdx]) {
        const v = this.vehicles[msg.vehIdx];
        v.remoteControlled = true;
        v.group.position.set(msg.vx, msg.vy, msg.vz);
        v.group.rotation.y = msg.vyaw;
        v.group.rotation.x = msg.vrx || 0;
        v.group.rotation.z = msg.vrz || 0;
        v.speed = msg.vspd || 0;
        if (v.type === 'police') v.sirenOn = !!msg.vsiren;
      }
    } else if (msg.type === 'sms') {
      this.sound.playSmsPing();
      this.story.receivePartnerChat(msg.text);
      this.hud.toast(`New SMS: "${msg.text}"`);
      this.syncObjectiveUI();
      this.refreshPhoneUI();
    } else if (msg.type === 'story_event') {
      this.applyStoryEvent(msg.event, msg.data, true);
    } else if (msg.type === 'consent_req') {
      const label = this.actionLabel(msg.action);
      const partnerName = this.localChar === 'jeet' ? 'Riya' : 'Jeet';
      this.hud.showConsentPrompt(
        `${partnerName} wants to ${label}`,
        `Do you both want to share "${label}" right now?`,
        () => {
          this.mp.send({ type: 'consent_res', action: msg.action, accepted: true });
          this.performRomanceAction(msg.action);
        },
        () => {
          this.mp.send({ type: 'consent_res', action: msg.action, accepted: false });
          this.hud.toast('Declined politely.');
        }
      );
    } else if (msg.type === 'consent_res') {
      if (msg.accepted) {
        this.performRomanceAction(msg.action);
      } else {
        this.hud.toast('Partner declined right now ("Abhi mood nahi hai").');
      }
    }
  }

  applyCameraDrag(dx, dy) {
    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0055, -1.15, 1.25);
    this.freeLookHoldTimer = 2.6;
    if (this.player.flightIdx >= 0) this.flightLookTimer = 5.5;
    if (this.player.trainCoachIdx > 0) this.trainLookTimer = 5.5;
  }

  handleActionKey(code) {
    if (code === 'KeyF') this.toggleVehicle();
    else if (code === 'KeyE') this.handleInteract();
    else if (code === 'KeyV' && this.player.flightIdx >= 0) {
      const order = ['window', 'sky', 'wingcam', 'exterior'];
      const nxt = order[(order.indexOf(this.player.flightCamMode) + 1) % order.length];
      this.player.flightCamMode = nxt;
      this.flightLookTimer = 0;
      const msgMap = {
        window: 'Over-Wing Window Seat Cam (Drag mouse to look 360°)',
        sky: 'Panorama Out-Window Down-View! (Drag mouse to look around)',
        wingcam: 'Tail-Fin Stabilizer Live Cam! (Full Airliner & Horizon View)',
        exterior: 'Exterior Aviation Cine View! (Drag mouse to orbit plane)',
      };
      this.hud.toast(msgMap[nxt]);
    } else if (code === 'KeyV' && this.player.trainCoachIdx > 0 && this.map.train) {
      const order = ['interior', 'window', 'roof', 'exterior'];
      const cur = order.includes(this.player.trainCamMode) ? this.player.trainCamMode : 'interior';
      const nxt = order[(order.indexOf(cur) + 1) % order.length];
      this.player.trainCamMode = nxt;
      this.trainLookTimer = 0;
      if (nxt === 'exterior') {
        const c = this.map.train.getTrain(this.player.trainIdx)?.coaches[this.player.trainCoachIdx];
        if (c) {
          this.camYaw = c.group.rotation.y + Math.PI * 0.74;
          this.camPitch = 0.36;
        }
      } else if (nxt === 'interior') {
        this.camPitch = 0.14;
      }
      const msgMap = {
        interior: 'Interior Coach View (Drag Mouse Look Around)',
        window: 'Out-Window Scenic Cam! (Drag Mouse 360° Bahar Dekhein)',
        roof: 'Train Roof Panorama Cam! (Upar Se Poori Train & Track)',
        exterior: 'Exterior Cine Orbit Cam! (Drag Mouse / Scroll 360°)',
      };
      this.hud.toast(msgMap[nxt]);
    } else if (code === 'KeyV' && this.player.vehicle && (this.player.vehicle.type === 'plane' || this.player.vehicle.type === 'jet' || this.player.vehicle.type === 'heli')) {
      this.airCockpitCam = !this.airCockpitCam;
      this.hud.toast(this.airCockpitCam ? 'Cockpit First-Person HUD Cam!' : 'Pro Aircraft Exterior Chase Cam');
    } else if (code === 'Tab' || code === 'KeyG') {
      this.hud.toggleWorldMap();
    } else if (code === 'KeyM') {
      this.hud.togglePhone();
      this.refreshPhoneUI();
    } else if (code === 'KeyR') {
      const inRoom = this.isInPrivateRoom();
      this.hud.toggleRomanceMenu(undefined, inRoom);
    } else if (code === 'KeyH') {
      if (this.player.trainCoachIdx > 0) {
        const activeTrain = this.map.train?.getTrain(this.player.trainIdx);
        this.sound.playTrainHorn(1.0, activeTrain?.hornVar || 0);
      } else if (this.player.vehicle) {
        if (this.player.vehicle.type === 'cycle') this.sound.playBell();
        else if (this.player.vehicle.type === 'police') {
          this.player.vehicle.sirenOn = !this.player.vehicle.sirenOn;
        } else this.sound.playHorn(this.player.vehicle.type);
      }
    }
  }

  bindUIEvents() {
    if (this.hud.interactPrompt) {
      this.hud.interactPrompt.onclick = () => {
        if (!this.started) return;
        const k = this.hud.interactKey?.textContent?.trim();
        if (k === 'F') this.toggleVehicle();
        else this.handleInteract();
      };
    }
    this.hud.setWaypointCallback((zone) => {
      if (!zone) {
        this.hud.waypointPos = null;
        this.beaconMesh.visible = false;
      } else {
        const y = this.map.getSurfaceHeight(zone.pos.x, zone.pos.z, 0);
        const wp = new THREE.Vector3(zone.pos.x, y, zone.pos.z);
        this.hud.waypointPos = wp;
        this.beaconMesh.position.set(wp.x, wp.y + 0.15, wp.z);
        this.beaconMesh.visible = true;
        this.sound.playSmsPing();
        this.hud.toast(`GPS set to ${zone.name}`);
      }
    });
    document.getElementById('btn-phone').onclick = () => {
      this.hud.togglePhone();
      this.refreshPhoneUI();
    };
    document.getElementById('close-phone').onclick = () => this.hud.togglePhone(false);
    document.getElementById('btn-romance').onclick = () => this.hud.toggleRomanceMenu(undefined, this.isInPrivateRoom());
    document.getElementById('close-romance').onclick = () => this.hud.toggleRomanceMenu(false);
    document.getElementById('btn-touch-toggle').onclick = () => {
      document.getElementById('touch-controls').classList.toggle('hidden');
    };
    const sfxBtn = document.getElementById('btn-sfx-toggle');
    if (sfxBtn) {
      sfxBtn.onclick = () => {
        this.sound.init();
        const isMuted = this.sound.toggleMute();
        sfxBtn.textContent = isMuted ? 'Muted' : 'SFX On';
        this.hud.toast(isMuted ? 'Audio Muted' : 'Realistic Sound Engine Enabled (Loud)');
      };
    }
    const gfxBtn = document.getElementById('btn-gfx-toggle');
    gfxBtn.onclick = () => {
      this.highFxMode = !this.highFxMode;
      if (this.highFxMode && !this.lighting.composer) {
        this.lighting.setupPostProcessing(this.camera);
      }
      this.lighting.setGraphicsMode(this.highFxMode ? 'high' : 'smooth');
      gfxBtn.textContent = this.highFxMode ? 'High FX' : 'Smooth';
      this.hud.toast(this.highFxMode ? 'High FX mode (SSAO + Bloom + FXAA + Soft Shadows) enabled' : 'Zero-Lag Smooth 60 FPS mode (Soft Shadows + HDRI PBR) enabled');
    };

    document.getElementById('chat-send').onclick = () => this.sendCustomChat();

    const applyDayNight = (mode) => {
      const targetMode = mode === 'night' ? 'night' : 'day';
      this.lighting.setDayNight(targetMode);
      this.lighting.update(0, this.player.pos, this.player.inWater);
      this.hud.setDayNightActive(targetMode);
      this.hud.toast(targetMode === 'night' ? '🌙 Night Mode Locked — Click ☀️ Day anytime' : '☀️ Day Mode Locked — Click 🌙 Night anytime');
      if (this.mp.connected) this.mp.send({ type: 'story_event', event: 'set_day_night', data: { mode: targetMode } });
    };
    const btnDay = document.getElementById('btn-mode-day');
    const btnNight = document.getElementById('btn-mode-night');
    if (btnDay) btnDay.onclick = () => applyDayNight('day');
    if (btnNight) btnNight.onclick = () => applyDayNight('night');

    // Dialogue Text Input Fallback Controls (alongside Quick Buttons & Character Voice Audio)
    const dlgSend = document.getElementById('dlg-send-btn');
    const dlgInp = document.getElementById('dlg-input');
    if (dlgSend && dlgInp) {
      dlgSend.onclick = () => {
        const msg = dlgInp.value.trim();
        if (!msg) return;
        dlgInp.value = '';
        this.submitNPCDialogue(msg);
      };
    }

    document.querySelectorAll('.rom-btn').forEach((btn) => {
      btn.onclick = () => {
        const action = btn.dataset.action;
        this.hud.toggleRomanceMenu(false);
        this.initiateRomance(action);
      };
    });
  }

  sendCustomChat() {
    const inp = document.getElementById('chat-input');
    const txt = inp.value.trim();
    if (!txt) return;
    inp.value = '';
    const reply = this.localChar === 'jeet'
      ? 'Achha suno, college ya Chandil Dam pe milte hain!'
      : 'Haan bilkul! Main aa rahi hoon.';
    this.story.advanceChatDay(txt, reply, this.mp.connected);
    this.sound.playSmsPing();
    if (this.mp.connected) this.mp.send({ type: 'sms', text: txt });
    this.refreshPhoneUI();
  }

  actionLabel(action) {
    return {
      hold_hands: 'Hold Hands',
      hug: 'Warm Hug',
      kiss: 'Sweet Kiss',
      compliment: 'Sweet Talk',
      room_rest: 'OYO / PG Cozy Rest',
    }[action] || 'Share Moment';
  }

  isInPrivateRoom() {
    const p = this.player.pos;
    const inOyo = this.story.oyoBooked && p.x > -136 && p.x < -114 && p.z > 98 && p.z < 112;
    const inRiyaRoom = p.y >= 3.5 && p.x > 66 && p.x < 84 && p.z > -44 && p.z < -28;
    return inOyo || inRiyaRoom;
  }

  initiateRomance(action) {
    const dist = this.player.pos.distanceTo(this.partner.pos);
    if (dist > 5.0) {
      this.hud.toast('Partner ke paas (5m ke andar) aao pehle!');
      return;
    }
    if (action === 'room_rest' && !this.isInPrivateRoom()) {
      this.hud.toast('OYO Suite #104 ya Riya ke Upper Room mein jao!');
      return;
    }
    if (this.mp.connected) {
      this.hud.toast(`Sent "${this.actionLabel(action)}" request to partner...`);
      this.mp.send({ type: 'consent_req', action });
    } else {
      this.performRomanceAction(action);
    }
  }

  performRomanceAction(action) {
    this.sound.playRomanceChime();
    if (action === 'compliment') {
      this.hud.toast('Jeet & Riya shared sweet words together.');
      return;
    }
    if (action === 'room_rest') {
      this.hud.showFade(
        'Cozy Private Time Together',
        'Warm lamp light, quiet music & peaceful rest inside the room. (+HP Restored)',
        3200
      );
      this.player.hp = 100;
      return;
    }

    // Position face-to-face closely & trigger animation
    const dir = new THREE.Vector3().subVectors(this.partner.pos, this.player.pos);
    dir.y = 0;
    if (dir.lengthSq() > 0.01) {
      this.player.yaw = Math.atan2(dir.x, dir.z);
      this.partner.yaw = Math.atan2(-dir.x, -dir.z);
      this.partner.targetYaw = this.partner.yaw;
    }
    this.player.romanceAnimName = action;
    this.player.romanceAnimTimer = 2.8;
    this.partner.romanceAnimName = action;
    this.partner.romanceAnimTimer = 2.8;
    this.player.hp = Math.min(100, this.player.hp + 15);
    this.hud.toast(`${this.actionLabel(action)} shared with mutual consent!`);
  }

  toggleVehicle() {
    this.physics.toggleVehicle();
  }

  getNearestInteraction() {
    const p = this.player.pos;
    if (this.player.vehicle) return null;
    if (this.player.flightIdx >= 0 && this.map.airportTraffic) {
      if (this.player.flightSeat) {
        return {
          label: `Stand Up (${this.player.flightSeat.seatCode} • [V] Window View)`,
          action: () => { this.player.flightSeat = null; },
        };
      }
      const fSeat = this.map.airportTraffic.getNearestSeat(this.player.flightIdx, this.player.flightLx, this.player.flightLz);
      if (fSeat) {
        return {
          label: `Sit at ${fSeat.side} Seat (${fSeat.seatCode})`,
          action: () => {
            this.player.flightSeat = fSeat;
            this.player.flightLx = fSeat.lx;
            this.player.flightLz = fSeat.lz;
            this.hud.toast(`Seated at ${fSeat.seatCode} (${fSeat.side})! Press [V] Window View • [E] / [WASD] Stand`);
          },
        };
      }
      return null;
    }
    if (this.player.trainCoachIdx > 0 && this.map.train) {
      if (this.player.trainSeat) {
        return {
          label: 'Stand Up from Train Seat • [V] Window / Roof / Exterior View',
          action: () => {
            this.player.trainSeat = null;
          },
        };
      }
      const seat = this.map.train.getNearestSeat(this.player.trainCoachIdx, this.player.trainLx, this.player.trainLz);
      if (seat) {
        return {
          label: `Sit on ${seat.side} Seat`,
          action: () => {
            this.player.trainSeat = seat;
            this.player.trainLx = seat.lx;
            this.player.trainLz = seat.lz;
            this.hud.toast(`Seated on ${seat.side} Seat! Press [E] or [WASD] to stand`);
          },
        };
      }
      return null;
    }
    if (this.player.sittingSpot) {
      return {
        label: 'Stand Up from Bench',
        action: () => {
          this.player.sittingSpot = null;
          this.player.pos.y = this.map.getSurfaceHeight(this.player.pos.x, this.player.pos.z, this.player.pos.y);
        },
      };
    }

    // 0. School Campus Class Desks, Principal Door Permission, Canteen Staff & Counter, Teachers
    const scRes = this.map.schoolCampus?.getNearestBenchOrSpot(p);
    if (scRes) {
      if (scRes.type === 'principal_door') {
        return {
          label: scRes.label,
          action: () => this.openPrincipalDoorPermission(),
        };
      }
      if (scRes.type === 'canteen_order') {
        return {
          label: scRes.label,
          action: () => this.openCanteenGreetingAndMenu(),
        };
      }
      if (scRes.type === 'talk_npc') {
        return {
          label: scRes.label,
          action: () => this.openLiveNPCDialogue(scRes.npc),
        };
      }
      if (scRes.type === 'sit') {
        return {
          label: scRes.label,
          action: () => {
            this.player.sittingSpot = scRes.spot;
            this.player.pos.set(scRes.spot.x, scRes.spot.y, scRes.spot.z);
            this.player.yaw = scRes.spot.yaw;
            this.hud.toast(`Seated! Press [E] or move [WASD] to stand up.`);
          },
        };
      }
    }

    // 0.7a. DJ Kabir Live Console Stage ([E] or walk close -> Opens 5-Track Playlist Request Menu!)
    if (this.map.djClub?.isNearDJConsole(p)) {
      return {
        label: 'DJ Kabir Playlist Menu (Select Song)',
        action: () => this.openDJMenu(),
      };
    }

    // 0.7b. Club Chandil VIP Bar Counter near Bar ([E] Order Whisky, Vodka, Beer & Cocktails!)
    if (this.map.djClub?.isNearBar(p)) {
      return {
        label: 'Order Drinks / Daru at VIP Bar',
        action: () => this.openClubBarMenu(),
      };
    }

    // 0.5. Railway Station, Airport Lounge & Club VIP Benches/Stools ([E] to Sit & Watch)
    const stSeat = this.map.getNearestStationSeat?.(p) || this.map.getNearestAirportSeat?.(p) || this.map.djClub?.getNearestSeat?.(p);
    if (stSeat) {
      return {
        label: stSeat.label,
        action: () => {
          this.player.sittingSpot = stSeat;
          this.player.pos.set(stSeat.x, stSeat.y, stSeat.z);
          this.player.yaw = stSeat.yaw;
          this.hud.toast('Seated! Press [E] or [WASD] to stand up.');
        },
      };
    }

    // 0.6. Ayodhya Shri Ram Mandir Hanging Brass Bells (Ring Ghanta with [E])
    const mandirBell = this.map.ramMandir?.getNearestBell?.(p);
    if (mandirBell) {
      return {
        label: 'Ring Mandir Brass Bell (Ghanta Bajayein)',
        action: () => {
          this.map.ramMandir.ringBell(mandirBell, this.sound);
          this.hud.toast('🔔 Jai Shri Ram! Mandir Ghanta bajaya!');
        },
      };
    }

    // 2. Nearby Partner & Town Characters (Open World)
    const partnerDist = p.distanceTo(this.partner.pos);

    // 3. OYO Reception Booking
    if (p.distanceTo(new THREE.Vector3(-118.5, 0, 111)) < 4.8) {
      return {
        label: this.story.oyoBooked ? 'OYO Suite #104 Booked (Enter Door)' : 'Rent OYO / PG Suite #104 (₹600)',
        action: () => this.bookOyoRoom(),
      };
    }

    // 4. Papa's Fruit Shop Help (Earn Money)
    if (p.distanceTo(new THREE.Vector3(-67, 0, -13)) < 4.5) {
      return {
        label: "Help Jeet's Papa at Fruit Shop (+₹250)",
        action: () => {
          this.player.cash += 250;
          this.sound.playSmsPing();
          this.hud.toast('Helped Papa sell fresh Chandil fruits! +₹250');
        },
      };
    }

    // 4.5. Dam Scuba Gear Station on West Abutment Marina Jetty
    if (p.distanceTo(new THREE.Vector3(-130, 14.9, -240)) < 4.8) {
      return {
        label: this.player.scubaEnabled ? 'Remove Scuba Diving Suit' : 'Wear Scuba Diving Gear (Dam Dive)',
        action: () => {
          this.player.scubaEnabled = !this.player.scubaEnabled;
          this.player.rig.setScubaGear(this.player.scubaEnabled);
          this.sound.playSmsPing();
          this.hud.toast(this.player.scubaEnabled ? 'Scuba Gear Equipped! Jump off jetty into blue water & hold [Q] to dive!' : 'Scuba Gear removed.');
        },
      };
    }

    const pGender = this.localChar === 'jeet' ? 'female' : 'male';
    // 5. Talk to Nearest Town / Partner Character (Auto Voice Reply!)
    if (partnerDist < 3.6) {
      const pName = this.localChar === 'jeet' ? 'Riya' : 'Jeet';
      return {
        label: `Talk with ${pName}`,
        action: () => this.openLiveNPCDialogue({
          id: 'partner_hero',
          name: pName,
          role: 'partner',
          gender: pGender,
          rig: this.partner.rig,
          _ref: this.partner,
          talkLine: `Haan ${this.localChar === 'jeet' ? 'Jeet' : 'Riya'}! Bolo kahan ghumne chalein?`,
        }),
      };
    }

    for (const npc of this.npcs.npcs) {
      if (p.distanceTo(npc.pos) < 3.2) {
        const promptLabel = npc.role === 'beggar'
          ? `Donate / Talk to ${npc.name}`
          : npc.role === 'pujari'
            ? `Darshan & Aarti with ${npc.name}`
            : `Talk to ${npc.name}`;
        return {
          label: promptLabel,
          action: () => this.openLiveNPCDialogue(npc),
        };
      }
    }

    return null;
  }

  openPrincipalDoorPermission() {
    this.sound.playDoorKnock();
    const pName = this.localChar === 'riya' ? 'Riya' : 'Jeet';
    const prinNpc = this.map.schoolCampus?.specialNPCs.find((s) => s.id === 'principal') || {
      id: 'principal',
      name: 'Principal R.K. Sharma',
      role: 'principal',
    };
    const line = `Yes ${pName}, please come in! Bahut achhe sanskar hain beta, office mein aao.`;
    this.map.schoolCampus?.grantPrincipalEntry();
    if (typeof prinNpc.attentionTimer === 'number') prinNpc.attentionTimer = 4.5;
    prinNpc.rig?.setMood?.('proud');
    prinNpc.rig?.triggerGesture?.('welcome', 2.8);
    this.sound.speakPhrase(line, { gender: 'male', mood: 'proud', rate: 0.97, rig: prinNpc.rig || null });
    this.hud.toast('Principal Sir ne permission de di — andar aa sakte ho!');
  }

  openCanteenGreetingAndMenu() {
    const pName = this.localChar === 'riya' ? 'Riya' : 'Jeet';
    const partnerName = this.localChar === 'riya' ? 'Jeet' : 'Riya';
    const partnerNear = this.player.pos.distanceTo(this.partner.pos) < 15.0;
    const greeting = partnerNear
      ? `Haan ${pName} beta! Arre ${partnerName} beti bhi saath aayi hai, dono batao aaj kya khaoge?`
      : `Haan beta ${pName}, garama garam Samosa, Maggi aur Chai taiyaar hai, batao kya lagau?`;

    const ramesh = this.map.schoolCampus?.specialNPCs.find((s) => s.id === 'canteen_ramesh') || {
      id: 'canteen_ramesh',
      name: 'Ramesh Bhaiya (Canteen)',
      role: 'canteen_staff',
    };
    if (typeof ramesh.attentionTimer === 'number') ramesh.attentionTimer = 5.0;
    if (typeof ramesh.greetCooldown === 'number') ramesh.greetCooldown = 28;
    ramesh.rig?.triggerGesture?.('welcome', 2.8);
    this.sound.speakPhrase(greeting, { gender: 'male', mood: 'happy', rate: 0.97, rig: ramesh.rig || null });
    this.openCanteenMenuPanel(partnerNear);
  }

  openCanteenMenuPanel(partnerNear = false) {
    this.hud.openCanteenMenu(CANTEEN_MENU, (item) => {
      if (this.player.cash < item.price) {
        this.hud.toast(`Not enough cash for ${item.name} (Need ₹${item.price})!`);
        return;
      }
      this.player.cash -= item.price;
      this.player.hp = Math.min(100, this.player.hp + item.hp);
      this.sound.playCanteenEat();
      this.hud.closeCanteenMenu();
      const extra = partnerNear ? ` & shared with ${this.localChar === 'riya' ? 'Jeet' : 'Riya'}!` : '!';
      this.sound.speakPhrase(`Yeh lo beta, garama garam ${item.name} enjoy karo!`, { gender: 'male', rate: 0.96 });
      this.hud.toast(`Ordered ${item.name} (-₹${item.price}, +${item.hp} HP)${extra}`);
    });
  }

  openLiveNPCDialogue(npc) {
    // Voice-only natural character response (NO dialogue/Hello/Bye/Close popup menu on screen!)
    const mood = this.npcAI.getMood(npc.id) || 'happy';
    const ctx = {
      ...npc,
      _ref: npc._ref || npc,
      moodLabel: this.npcAI.getMoodLabel(mood),
    };
    const refNpc = ctx._ref || npc;
    refNpc.attentionTimer = 4.8;
    refNpc.greetCooldown = 14;

    if (npc.role === 'canteen_staff') {
      this.openCanteenGreetingAndMenu();
      return;
    }
    if (npc.role === 'bartender') {
      this.openClubBarMenu();
      return;
    }
    if (npc.role === 'pujari') {
      this.player.hp = 100;
      this.sound.playTempleBell(0.95);
      npc.rig?.setMood?.('happy');
      npc.rig?.triggerGesture?.('namaste', 2.8);
      this.npcAI.speakReply('Jai Shri Ram beta! Ram Lalla ki kripa aur prasad sada tumhare saath rahe.', 'pujari', 'happy', ctx);
      this.hud.toast('Shri Ram Lalla Aarti & Prasad! HP Restored 100%');
      return;
    }
    if (npc.role === 'beggar') {
      if (this.player.cash >= 20) {
        this.player.cash -= 20;
        this.sound.playCoinDonate();
        npc.rig?.setMood?.('happy');
        npc.rig?.triggerGesture?.('namaste', 2.8);
        this.npcAI.speakReply('Bhagwan Shri Ram aapka bhala karein babu, bahut dhanyawad.', 'beggar', 'happy', ctx);
        this.hud.toast(`Donated ₹20 to ${npc.name}`);
      } else {
        npc.rig?.triggerGesture?.('sad', 2.4);
        this.npcAI.speakReply('Babu ji Shri Ram ke naam par thodi madad kar dijiye.', 'beggar', 'sad', ctx);
      }
      return;
    }
    if (npc.role === 'principal') {
      this.map.schoolCampus?.grantPrincipalEntry();
      npc.rig?.setMood?.('proud');
      npc.rig?.triggerGesture?.('proud', 2.8);
      this.npcAI.speakReply('Shabash beta! Roz samay par school aao aur man laga kar padho.', 'principal', 'proud', ctx);
      return;
    }

    let line = npc.talkLine || `${npc.name}: Sab badhiya chal raha hai!`;
    if (npc.role === 'teacher' && npc.concept) {
      line = `${npc.concept.subject} class mein aaj hum ${npc.concept.explain}`;
    } else if (npc.role === 'partner') {
      const pName = this.localChar === 'jeet' ? 'Jeet' : 'Riya';
      line = `Hey ${pName}! Tumhe dekh kar bahut acha laga, sab badhiya hai na!`;
    }
    npc.rig?.setMood?.('happy');
    npc.rig?.triggerGesture?.(npc.role === 'police' || npc.role === 'bouncer' ? 'salute' : 'wave', 2.5);
    this.npcAI.speakReply(line, npc.role, mood, ctx);
  }

  releaseActiveConversation() {
    if (this.activeVoiceTarget) {
      if (typeof this.activeVoiceTarget.inConversation === 'boolean') this.activeVoiceTarget.inConversation = false;
      if (this.activeVoiceTarget._ref && typeof this.activeVoiceTarget._ref.inConversation === 'boolean') {
        this.activeVoiceTarget._ref.inConversation = false;
      }
      this.activeVoiceTarget = null;
    }
    if (this.partner) this.partner.inConversation = false;
    for (const n of this.npcs.npcs) n.inConversation = false;
    const sc = this.map.schoolCampus;
    if (sc) {
      for (const s of sc.specialNPCs) s.inConversation = false;
      for (const tr of sc.teachers) tr.inConversation = false;
    }
  }

  getVoiceCandidatePool() {
    const sc = this.map.schoolCampus;
    const pName = this.localChar === 'jeet' ? 'Riya' : 'Jeet';
    const pGender = this.localChar === 'jeet' ? 'female' : 'male';
    return [
      {
        id: 'partner_hero',
        name: pName,
        role: 'partner',
        gender: pGender,
        pos: this.partner.pos,
        rig: this.partner.rig,
        _ref: this.partner,
      },
      ...this.npcs.npcs,
      ...(sc ? sc.specialNPCs : []),
      ...(sc ? sc.teachers.filter((t) => t.rig.group.visible) : []),
      ...(sc ? sc.stageAnchors.filter((a) => a.rig.group.visible) : []),
    ];
  }

  findTargetByVoice(spokenText, maxDist = 14.0) {
    const lower = (spokenText || '').toLowerCase();
    const p = this.player.pos;
    const pool = this.getVoiceCandidatePool().filter((c) => c && c.pos && p.distanceTo(c.pos) <= maxDist && Math.abs(p.y - c.pos.y) <= 3.0);
    if (!pool.length) return null;

    const matchers = [
      [['badi didi'], (c) => c.id === 'riya_badi_didi'],
      [['sunita', 'canteen didi'], (c) => c.id === 'canteen_sunita'],
      [['didi'], (c) => c.id === 'riya_didi' || c.id === 'canteen_sunita' || c.id === 'riya_badi_didi'],
      [['chota', 'bhai'], (c) => c.id === 'riya_bhai'],
      [['jeet papa', 'fruit', 'dukan'], (c) => c.id === 'jeet_papa'],
      [['riya papa', 'inspector', 'daroga'], (c) => c.id === 'riya_papa'],
      [['papa', 'dad', 'father'], (c) => c.id === 'jeet_papa' || c.id === 'riya_papa'],
      [['maa', 'mummy', 'mom', 'mother'], (c) => c.id === 'jeet_maa' || c.id === 'riya_maa'],
      [['riya'], (c) => (c.id === 'partner_hero' && this.localChar === 'jeet') || c.id === 'riya_didi'],
      [['jeet'], (c) => c.id === 'partner_hero' && this.localChar === 'riya'],
      [['rohan'], (c) => c.id === 'friend_rohan'],
      [['aman'], (c) => c.id === 'student_1'],
      [['priya'], (c) => c.id === 'student_2'],
      [['principal', 'sharma'], (c) => c.id === 'principal'],
      [['ramu', 'peon', 'kaka'], (c) => c.id === 'peon_ramu'],
      [['ramesh', 'counter'], (c) => c.id === 'canteen_ramesh'],
      [['suresh', 'halwai', 'chef'], (c) => c.id === 'canteen_halwai'],
      [['mohan', 'chai'], (c) => c.id === 'canteen_chai'],
      [['police', 'constable'], (c) => c.role === 'police' || c.id === 'riya_papa'],
      [['oyo', 'manager'], (c) => c.id === 'oyo_manager'],
      [['pandit', 'pujari', 'priest', 'ram', 'aarti'], (c) => c.id === 'mandir_pujari'],
      [['suraj 2', 'suraj two'], (c) => c.id === 'beggar_suraj_2'],
      [['suraj', 'bhikhari', 'beggar'], (c) => c.id === 'beggar_suraj'],
      [['kabir', 'dj'], (c) => c.id === 'dj_kabir'],
      [['vicky', 'bartender', 'bar', 'daru'], (c) => c.id === 'club_bartender'],
      [['teacher', 'sir', 'maam', 'madam'], (c) => c.role === 'teacher' || c.id === 'principal'],
    ];

    for (const [keys, pred] of matchers) {
      if (keys.some((k) => lower.includes(k))) {
        const matches = pool.filter(pred);
        if (matches.length) {
          matches.sort((a, b) => p.distanceTo(a.pos) - p.distanceTo(b.pos));
          return matches[0];
        }
      }
    }
    return null;
  }

  findFrontTargetCharacter(maxDist = 6.8) {
    const p = this.player.pos;
    const fx = Math.sin(this.player.yaw);
    const fz = Math.cos(this.player.yaw);
    const sc = this.map.schoolCampus;

    // Special doorway context: knocking/speaking outside locked Principal Office facing East -> Principal Sharma
    if (sc && !sc.principalEntryGranted && p.y < 2.0 && p.x >= 39.5 && p.x <= 45.2 && p.z >= 166 && p.z <= 176 && fx > 0.15) {
      const prin = sc.specialNPCs.find((s) => s.id === 'principal');
      if (prin) return prin;
    }

    const pool = this.getVoiceCandidatePool();
    let best = null;
    let bestScore = Infinity;
    for (const c of pool) {
      if (!c || !c.pos || Math.abs(p.y - c.pos.y) > 2.4) continue;
      const dx = c.pos.x - p.x;
      const dz = c.pos.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > maxDist) continue;
      const dot = d > 0.05 ? (dx * fx + dz * fz) / d : 1.0;
      if (dot < -0.15 && d > 2.2) continue;
      const score = d - dot * 2.6;
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  submitNPCDialogue(userText, overrideCtx = null) {
    const ctx = overrideCtx || this.activeVoiceTarget || this.hud.activeDialogueNpc;
    if (!ctx) return;

    const liveRef = ctx._ref || ctx;
    liveRef.attentionTimer = 4.8;
    const res = this.npcAI.generateReply(ctx, userText, {
      localChar: this.localChar,
      partnerNearby: this.player.pos.distanceTo(this.partner.pos) < 15.0,
      timeStr: this.sky.getFormattedTime(),
    });
    if (res.cashDelta > 0) {
      this.player.cash += res.cashDelta;
      this.sound.playSmsPing();
      this.hud.toast(`+₹${res.cashDelta} Reward Received!`);
    }
    if (res.action === 'grant_principal_entry') {
      this.map.schoolCampus?.grantPrincipalEntry();
      this.hud.toast('Principal Sir unlocked the door — you can enter the Office now!');
    } else if (res.action === 'open_canteen_menu') {
      this.openCanteenMenuPanel(this.player.pos.distanceTo(this.partner.pos) < 15.0);
    }
  }

  checkAutoGreetFamily(dt) {
    this.familyGreetTimer += dt;
    if (this.familyGreetTimer < 0.25) return;
    this.familyGreetTimer = 0;

    if (!this.started || this.player.vehicle || this.sound.isSpeaking) return;
    const p = this.player.pos;
    const sc = this.map.schoolCampus;
    if (sc) {
      if (this._prinDoorCooldown > 0) this._prinDoorCooldown = Math.max(0, this._prinDoorCooldown - 0.25);
      if (this._canteenCooldown > 0) this._canteenCooldown = Math.max(0, this._canteenCooldown - 0.25);
    }

    // 1. Voice-only auto permission at Principal door + Canteen warm voice greeting (zero menu popup!)
    const nearSpot = sc?.getNearestBenchOrSpot(p);
    if (nearSpot && nearSpot.type === 'principal_door' && !this._prinDoorCooldown) {
      this._prinDoorCooldown = 14;
      this.openPrincipalDoorPermission();
      return;
    }
    if (nearSpot && nearSpot.type === 'canteen_order' && !this._canteenCooldown && p.distanceTo(sc.canteenCounterPos) < 2.8) {
      this._canteenCooldown = 26;
      const ramesh = sc.specialNPCs.find((s) => s.id === 'canteen_ramesh');
      const pName = this.localChar === 'riya' ? 'Riya' : 'Jeet';
      const voiceLine = `Haan beta ${pName}, garama garam samosa, maggi aur masala chai taiyaar hai.`;
      if (ramesh) {
        ramesh.attentionTimer = 4.5;
        ramesh.rig?.triggerGesture?.('welcome', 2.6);
      }
      this.sound.speakPhrase(voiceLine, { gender: 'male', mood: 'happy', rate: 0.97, rig: ramesh?.rig || null });
      return;
    }

    // 2. Natural Spoken Voice Only when approaching ANY character (ZERO dialogue/Hello/Bye/Close menus!)
    const playerName = this.localChar === 'riya' ? 'Riya' : 'Jeet';
    const pPartner = {
      id: 'partner_hero',
      name: this.localChar === 'jeet' ? 'Riya' : 'Jeet',
      role: 'partner',
      gender: this.localChar === 'jeet' ? 'female' : 'male',
      pos: this.partner.pos,
      rig: this.partner.rig,
      _ref: this.partner,
      talkLine: `Hey ${playerName}! Aaj ka din kitna pyara hai na saath ghumne ke liye!`,
    };
    const candidates = [pPartner, ...this.npcs.npcs];
    if (sc) {
      candidates.push(...sc.specialNPCs);
      candidates.push(...sc.teachers.filter((t) => t.rig.group.visible));
    }

    const greetMap = {
      jeet_papa: 'Arre beta Jeet! Dukan par fresh aam aur seb aaye hain, man laga kar padhai karna.',
      jeet_maa: 'Aao mera beta Jeet, ghar aa gaye! Time se khana kha lena beta.',
      riya_papa: `Namaste beta ${playerName}! Ghar aur college mein sab badhiya chal raha hai na.`,
      riya_maa: `Aao beta ${playerName}, aaram se baitho, main abhi garam chai banati hoon.`,
      riya_bhai: 'Arre wah! Aaj mere liye chocolate aur ice cream laye ho kya.',
      riya_didi: `Hey ${playerName}! College mein aaj sab kuch mast chal raha hai na.`,
      riya_badi_didi: `Aao beta ${playerName}, ghar par sab theek hai, apna dhyan rakhna.`,
      partner_hero: `Hey ${playerName}! Tumhare saath ghumne mein bahut maza aa raha hai.`,
    };

    for (const c of candidates) {
      const ref = c._ref || c;
      if (ref.greetCooldown > 0 || ref.knockTimer > 0) continue;
      if (!c.pos || Math.abs(p.y - c.pos.y) > 1.7) continue;
      const isFamily = c.role === 'family_jeet' || c.role === 'family_riya';
      const triggerDist = isFamily ? 3.4 : c.role === 'partner' ? 2.8 : 2.5;
      if (p.distanceTo(c.pos) <= triggerDist) {
        ref.greetCooldown = 26;
        ref.attentionTimer = 4.8;
        const msg = greetMap[c.id] || c.talkLine || `Namaste ${playerName}! Sab badhiya hai.`;
        const ctx = { ...c, _ref: ref };
        const gesture = isFamily || c.role === 'pujari' || c.role === 'devotee'
          ? 'namaste'
          : c.role === 'police' || c.role === 'bouncer'
            ? 'salute'
            : c.role === 'dj' || c.role === 'club_dancer'
              ? 'cheer'
              : 'wave';
        c.rig?.setMood?.('happy');
        c.rig?.triggerGesture?.(gesture, 2.6);
        this.npcAI.speakReply(msg, c.role, 'happy', ctx);
        return;
      }
    }
  }

  handleInteract() {
    if (this.hud.isDialogueOpen()) {
      this.hud.hideDialogue();
      return;
    }
    const inter = this.getNearestInteraction();
    if (inter) inter.action();
  }

  openDJMenu() {
    this.sound.playSmsPing();
    this.hud.openDJMenu(
      this.sound.djPlaylist,
      this.sound.djTrackIndex,
      (track, idx) => {
        this.sound.playDJTrack(idx);
        this.map.djClub?.setDJTrackTitle(track.number, track.title);
        this.hud.toast(`🎧 DJ Kabir Playing #${track.number}: ${track.title}`, 3600);
      },
      () => {
        this._djMenuDismissedNear = true;
      }
    );
  }

  openClubBarMenu() {
    const bartender = this.npcs.npcs.find((n) => n.id === 'club_bartender');
    if (bartender) {
      bartender.attentionTimer = 4.5;
      bartender.rig?.triggerGesture('welcome', 2.6);
    }
    this.sound.speakPhrase('Cheers! Welcome to Club Chandil VIP Bar, batao aaj kya lenge?', {
      gender: 'male',
      mood: 'happy',
      rate: 0.97,
      rig: bartender?.rig || null,
    });
    const barItems = [
      { name: 'Royal Whisky On The Rocks', price: 250, hp: 15 },
      { name: 'Vodka Lemon Shot', price: 180, hp: 12 },
      { name: 'Chilled Craft Beer', price: 120, hp: 10 },
      { name: 'VIP Champagne Bottle', price: 500, hp: 25 },
      { name: 'Mint Virgin Mojito', price: 90, hp: 10 },
    ];
    this.sound.playSmsPing();
    this.hud.openCanteenMenu(
      barItems,
      (item) => {
        if (this.player.cash < item.price) {
          this.hud.toast(`Need ₹${item.price} for ${item.name}! Help Papa at Fruit Shop to earn ₹250.`);
          return;
        }
        this.player.cash -= item.price;
        this.player.hp = Math.min(100, this.player.hp + item.hp);
        this.sound.playDrinkPour();
        this.hud.closeCanteenMenu();
        this.hud.toast(`Ordered ${item.name} (-₹${item.price})! Cheers to Club Chandil VIP!`);
        if (bartender) bartender.rig?.triggerGesture('welcome', 2.4);
      },
      'Club Chandil VIP Bar Menu',
      'Order Whisky, Vodka, Beer, Champagne & Mojitos (+HP)!'
    );
  }

  bookOyoRoom() {
    if (this.story.oyoBooked) {
      this.hud.toast('Suite #104 already unlocked! Walk right inside & press [R] for Cozy Rest.');
      return;
    }
    if (this.player.cash < 600) {
      this.hud.toast('Need ₹600! Help Jeet\'s Papa at the Fruit Shop to earn ₹250.');
      return;
    }
    this.player.cash -= 600;
    this.applyStoryEvent('oyo_booked', {}, false);
    this.mp.send({ type: 'story_event', event: 'oyo_booked', data: {} });
  }

  applyStoryEvent(event, data, fromRemote) {
    if (event === 'set_day_night') {
      const dm = data?.mode === 'night' ? 'night' : 'day';
      this.lighting.setDayNight(dm);
      this.lighting.update(0, this.player.pos, this.player.inWater);
      this.hud.setDayNightActive(dm);
      return;
    }
    if (event === 'set_time') {
      this.lighting.setTime(data.h);
      this.sky.setTime(data.h, data.d);
      this.hud.setDayNightActive(this.sky.getDayNight());
      return;
    }
    if (event === 'oyo_booked') {
      this.story.oyoBooked = true;
      this.sound.playSmsPing();
      this.hud.toast('OYO Suite #104 / PG Room Unlocked! Walk inside through the open front door.');
    }
    void fromRemote;
    this.syncObjectiveUI();
    this.refreshPhoneUI();
  }

  syncObjectiveUI() {
    this.hud.waypointPos = null;
    this.beaconMesh.visible = false;
  }

  refreshPhoneUI() {
    const partnerName = this.localChar === 'jeet' ? 'Riya (19)' : 'Jeet (18)';
    this.hud.renderChat(
      this.story.messages,
      this.story.getQuickReplies(this.localChar),
      'OPEN WORLD',
      partnerName,
      (q) => {
        this.story.advanceChatDay(q.label, q.reply, this.mp.connected);
        this.sound.playSmsPing();
        if (this.mp.connected) this.mp.send({ type: 'sms', text: q.label });
        this.refreshPhoneUI();
      }
    );
    this.hud.renderGPSPlaces(this.map.zones, this.player.pos, (z) => {
      this.hud.waypointPos = z.pos;
      this.beaconMesh.position.set(z.pos.x, z.pos.y + 0.15, z.pos.z);
      this.beaconMesh.visible = true;
      this.hud.toast(`GPS set to ${z.name}`);
      this.hud.togglePhone(false);
    });
  }

  updateStealth(dt) {
    const isStealthZone =
      this.story.chapter === 3 &&
      this.sky.isNight() &&
      Math.hypot(this.player.pos.x - 75, this.player.pos.z + 35) < 24;

    if (!isStealthZone || this.player.vehicle) {
      this.story.noise = Math.max(0, this.story.noise - 30 * dt);
      this.story.alert = Math.max(0, this.story.alert - 25 * dt);
      this.hud.updateStealth(false, 0, 0, '');
      return;
    }

    const moving = Math.abs(this.touchJoy.x) > 0.1 || Math.abs(this.touchJoy.y) > 0.1 ||
      this.keys.KeyW || this.keys.KeyS || this.keys.KeyA || this.keys.KeyD ||
      this.keys.ArrowUp || this.keys.ArrowDown;
    const sprinting = this.keys.ShiftLeft || this.keys.ShiftRight;
    const crouching = this.keys.KeyC || this.keys.ControlLeft;

    if (this.story.hiding) {
      this.story.noise = Math.max(0, this.story.noise - 40 * dt);
      this.story.alert = Math.max(0, this.story.alert - 26 * dt);
    } else if (moving) {
      this.story.noise = Math.min(100, this.story.noise + (sprinting ? 48 : crouching ? 8 : 22) * dt);
    } else {
      this.story.noise = Math.max(0, this.story.noise - 24 * dt);
    }

    // Check proximity to patrolling Riya family members
    let closestFam = 999;
    let famName = '';
    for (const npc of this.npcs.npcs) {
      if (!npc.isFamilyAlert) continue;
      const d = this.player.pos.distanceTo(npc.pos);
      if (d < closestFam) {
        closestFam = d;
        famName = npc.name;
      }
    }

    let statusMsg = this.localChar === 'riya'
      ? "Sneak quietly around Papa & Maa to meet Jeet upstairs!"
      : "Sneak quietly up the side stairs to Riya's floor";
    if (!this.story.hiding && closestFam < 7.5 && (this.story.noise > 25 || closestFam < 4.2)) {
      this.story.alert = Math.min(100, this.story.alert + 32 * dt);
      statusMsg = `Footsteps heard! ${famName} is coming — Hide [E]!`;
      if (Math.random() < dt * 1.8) this.sound.playFootstep(true);
    } else {
      this.story.alert = Math.max(0, this.story.alert - 14 * dt);
    }

    if (this.story.alert >= 100) {
      this.story.alert = 0;
      this.story.noise = 0;
      this.story.hiding = false;
      this.player.pos.set(55, 0, -10);
      this.player.wanted = Math.min(3, this.player.wanted + 1);
      this.player.wantedTimer = 18;
      this.sound.playPoliceDispatch();
      this.hud.toast("Caught by Riya's family! Run or try sneaking back quietly!");
    }

    this.hud.updateStealth(true, this.story.noise, this.story.alert, statusMsg);
  }

  updatePlayerAndAI(dt) {
    const typingInput = typeof document !== 'undefined' && document.activeElement?.id === 'dlg-input';
    const modalOpen = this.hud.isPhoneOpen() || this.hud.isCanteenOpen() || this.hud.isDJMenuOpen() || this.hud.isWorldMapOpen() || typingInput;
    const input = this.inputController.getMovementInput(modalOpen);
    this.physics.update(dt, input);

    // Partner Sync or AI Companion Behavior
    if (this.partner.remoteActive) {
      if (this.partner.vehicleIdx >= 0 && this.vehicles[this.partner.vehicleIdx]) {
        const pv = this.vehicles[this.partner.vehicleIdx];
        const pSeat = pv.getSeatWorldPos(this.partner.isPassenger);
        this.partner.pos.copy(pSeat);
        this.partner.yaw = pv.group.rotation.y;
      } else {
        this.partner.pos.lerp(this.partner.targetPos, Math.min(1, dt * 12));
        this.partner.yaw = this.partner.targetYaw;
      }
      if (this.partner.romanceAnimTimer > 0) {
        this.partner.romanceAnimTimer -= dt;
        this.partner.anim = this.partner.romanceAnimName;
      }
      this.partner.rig.group.position.copy(this.partner.pos);
      this.partner.rig.group.rotation.y = this.partner.yaw;
      this.partner.rig.animate(this.partner.anim, dt, 4.5);
    } else {
      this.updateAIPartner(dt);
    }
  }

  updateAIPartner(dt) {
    // Until real GF joins online (remoteActive=true), Riya stays peacefully at her own house (never follows around)!
    const target = this._partnerHomeTarget.set(
      this.localChar === 'jeet' ? 76 : -62,
      this.localChar === 'jeet' ? 4.4 : 0,
      this.localChar === 'jeet' ? -36 : -14
    );

    if (this.partner.romanceAnimTimer > 0) {
      this.partner.romanceAnimTimer -= dt;
      this.partner.rig.group.position.copy(this.partner.pos);
      this.partner.rig.group.rotation.y = this.partner.yaw;
      this.partner.rig.animate(this.partner.romanceAnimName, dt, 0);
      return;
    }

    // Guide AI partner via Riya's exterior stairs if ever outside upper floor
    if (target.y >= 3.5 && this.partner.pos.y < 3.5) {
      if (this.partner.pos.z > -20.5 || Math.abs(this.partner.pos.x - 64.5) > 3.5) {
        target.set(64.5, 0, -18.5);
      } else {
        target.set(64.5, 4.4, -34.5);
      }
    }

    const dx = target.x - this.partner.pos.x;
    const dz = target.z - this.partner.pos.z;
    const dist = Math.hypot(dx, dz);
    const partnerWaterLv = this.map.getWaterLevel(this.partner.pos.x, this.partner.pos.z, this.partner.pos.y);
    const partnerInWater = partnerWaterLv !== null && this.partner.pos.y <= partnerWaterLv + 0.45;
    this.partner.rig.setScubaGear(partnerInWater);

    if (this.partner.greetCooldown > 0) this.partner.greetCooldown = Math.max(0, this.partner.greetCooldown - dt);
    if (this.partner.attentionTimer > 0) this.partner.attentionTimer = Math.max(0, this.partner.attentionTimer - dt);
    if (this.partner.inConversation && this.player.pos.distanceTo(this.partner.pos) > 12.5) {
      this.partner.inConversation = false;
    }
    const nearVisiting = this.player.pos.distanceTo(this.partner.pos) < 5.0 && Math.abs(this.player.pos.y - this.partner.pos.y) < 2.0;
    const chattingWithPartner = nearVisiting || ((this.partner.inConversation || this.partner.attentionTimer > 0 || this.partner.rig.isSpeaking || this.partner.rig.gestureTimer > 0) && this.player.pos.distanceTo(this.partner.pos) < 12.5);

    if (chattingWithPartner) {
      const aim = Math.atan2(this.player.pos.x - this.partner.pos.x, this.player.pos.z - this.partner.pos.z);
      const diff = Math.atan2(Math.sin(aim - this.partner.yaw), Math.cos(aim - this.partner.yaw));
      this.partner.yaw += diff * Math.min(1, dt * 8.0);
      this.partner.rig.animate('idle', dt, 0);
    } else if (partnerInWater && this.player.inWater) {
      this.partner.pos.y = THREE.MathUtils.lerp(this.partner.pos.y, this.player.pos.y, dt * 4.5);
      if (dist > 1.2) {
        this.partner.pos.x += (dx / dist) * 4.8 * dt;
        this.partner.pos.z += (dz / dist) * 4.8 * dt;
        this.partner.yaw = Math.atan2(dx, dz);
      }
      this.partner.rig.animate(this.player.pos.y < partnerWaterLv - 0.72 ? 'dive' : 'swim', dt, 4.5);
    } else if (dist > 0.65) {
      const spd = dist > 16 ? 12 : 4.3;
      this.partner.pos.x += (dx / dist) * spd * dt;
      this.partner.pos.z += (dz / dist) * spd * dt;
      this.partner.pos.y = THREE.MathUtils.lerp(
        this.partner.pos.y,
        this.map.getSurfaceHeight(this.partner.pos.x, this.partner.pos.z, Math.max(this.partner.pos.y, target.y)),
        dt * 12
      );
      this.partner.yaw = Math.atan2(dx, dz);
      this.partner.rig.animate('walk', dt, spd);
    } else {
      this.partner.pos.y = THREE.MathUtils.lerp(this.partner.pos.y, target.y, dt * 12);
      this.partner.rig.animate('idle', dt, 0);
    }
    this.partner.rig.group.position.copy(this.partner.pos);
    this.partner.rig.group.rotation.y = this.partner.yaw;
  }

  updateStoryTriggers() {
    // Open World mode: zero forced story interruptions
  }

  updateWantedPolice(dt) {
    if (this.player.wanted > 0) {
      this.player.wantedTimer -= dt;
      // Chase with nearest available Chandil Police Patrol Jeep using wheel spin & solid collision
      let policeCar = null;
      let bestDist = Infinity;
      for (const v of this.vehicles) {
        if (v.type === 'police' && !v.driver && !v.destroyed) {
          const d = v.group.position.distanceTo(this.player.pos);
          if (d < bestDist) { bestDist = d; policeCar = v; }
        }
      }
      if (policeCar) {
        policeCar.sirenOn = true;
        const dx = this.player.pos.x - policeCar.group.position.x;
        const dz = this.player.pos.z - policeCar.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 8 && d < 220 && this.player.pos.y < 8) {
          const targetYaw = Math.atan2(dx, dz);
          const diff = Math.atan2(Math.sin(targetYaw - policeCar.group.rotation.y), Math.cos(targetYaw - policeCar.group.rotation.y));
          policeCar.group.rotation.y += diff * Math.min(1, dt * 4.5);
          policeCar.speed = 14.5 + this.player.wanted * 1.5;
          const prevPx = policeCar.group.position.x;
          const prevPz = policeCar.group.position.z;
          policeCar.group.position.x += Math.sin(policeCar.group.rotation.y) * policeCar.speed * dt;
          policeCar.group.position.z += Math.cos(policeCar.group.rotation.y) * policeCar.speed * dt;
          this.map.resolveHorizontalCollision(policeCar.group.position, policeCar.radius, 0);
          // Steer smoothly around building walls if blocked along pursuit vector
          const moved = Math.hypot(policeCar.group.position.x - prevPx, policeCar.group.position.z - prevPz);
          if (moved < policeCar.speed * dt * 0.35) {
            policeCar.group.rotation.y += 1.8 * dt;
          }
          policeCar.group.position.y = this.map.getSurfaceHeight(policeCar.group.position.x, policeCar.group.position.z, 0);
          for (const w of policeCar.wheels) w.rotation.x += policeCar.speed * dt * 2.1;
        } else {
          policeCar.speed = 0;
        }
      }
      if (this.player.wantedTimer <= 0) {
        this.player.wanted = 0;
        this.vehicles.forEach((v) => { if (v.type === 'police') { v.sirenOn = false; v.speed = 0; } });
        this.hud.toast('Police lost track — Wanted level cleared.');
      }
    }
  }

  updateCamera(dt) {
    if (this.flightLookTimer > 0) this.flightLookTimer = Math.max(0, this.flightLookTimer - dt);
    if (this.trainLookTimer > 0) this.trainLookTimer = Math.max(0, this.trainLookTimer - dt);
    if (this.freeLookHoldTimer > 0) this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - dt);
    const onTrainSeated = this.player.trainCoachIdx > 0 && !!this.player.trainSeat;
    const onTrainWalking = this.player.trainCoachIdx > 0 && !this.player.trainSeat;
    const onFlightSeated = this.player.flightIdx >= 0 && !!this.player.flightSeat;
    const onFlightWalking = this.player.flightIdx >= 0 && !this.player.flightSeat;
    const onStationBench = !!(this.player.sittingSpot?.isStationBench);
    this._camFocus.set(
      this.player.pos.x,
      this.player.pos.y + (onTrainSeated || onFlightSeated ? 0.98 : onStationBench ? 0.92 : (onTrainWalking || onFlightWalking) ? 1.24 : 1.48),
      this.player.pos.z
    );

    const activeFlightManualLook = (onFlightSeated || onFlightWalking) && (this.isDragging || this.flightLookTimer > 0);
    const tailWingFlightMode = this.player.flightIdx >= 0 && this.player.flightCamMode === 'wingcam';
    const exteriorFlightMode = (this.player.flightIdx >= 0 && this.player.flightCamMode === 'exterior')
      || (onFlightWalking && this.camDist > 6.6);

    const activeTrainManualLook = (onTrainSeated || onTrainWalking) && (this.isDragging || this.trainLookTimer > 0);
    const trainCamMode = this.player.trainCamMode || 'interior';
    const windowTrainMode = this.player.trainCoachIdx > 0 && trainCamMode === 'window';
    const roofTrainMode = this.player.trainCoachIdx > 0 && trainCamMode === 'roof';
    const exteriorTrainMode = (this.player.trainCoachIdx > 0 && trainCamMode === 'exterior')
      || (onTrainWalking && this.camDist > 6.6);

    if (!this.isDragging && !activeFlightManualLook && !activeTrainManualLook) {
      if (this.player.vehicle && (Math.abs(this.player.vehicle.speed) > 1.0 || this.freeLookHoldTimer <= 0)) {
        const targetYaw = this.player.vehicle.group.rotation.y + Math.PI;
        const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
        this.camYaw += diff * (1 - Math.exp(-3.6 * dt));
      } else if (tailWingFlightMode && this.map.airportTraffic) {
        const fl = this.map.airportTraffic.getFlight(this.player.flightIdx);
        if (fl) {
          const targetYaw = fl.yaw + Math.PI;
          const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
          this.camYaw += diff * (1 - Math.exp(-4.0 * dt));
        }
      } else if (onFlightSeated && this.map.airportTraffic && !exteriorFlightMode) {
        const fl = this.map.airportTraffic.getFlight(this.player.flightIdx);
        if (fl) {
          const sideSign = this.player.flightSeat.lx >= 0 ? Math.PI * 0.44 : -Math.PI * 0.44;
          const targetYaw = fl.yaw + Math.PI + sideSign;
          const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
          this.camYaw += diff * (1 - Math.exp(-3.2 * dt));
        }
      } else if (onFlightWalking && !exteriorFlightMode) {
        const targetYaw = this.player.yaw + Math.PI;
        const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
        this.camYaw += diff * (1 - Math.exp(-3.0 * dt));
      } else if (exteriorTrainMode && this.map.train) {
        const c = this.map.train.getTrain(this.player.trainIdx)?.coaches[this.player.trainCoachIdx];
        if (c) {
          const targetYaw = c.group.rotation.y + Math.PI * 0.74;
          const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
          this.camYaw += diff * (1 - Math.exp(-2.8 * dt));
        }
      } else if (roofTrainMode && this.map.train) {
        const c = this.map.train.getTrain(this.player.trainIdx)?.coaches[this.player.trainCoachIdx];
        if (c) {
          const targetYaw = c.group.rotation.y + Math.PI;
          const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
          this.camYaw += diff * (1 - Math.exp(-3.8 * dt));
        }
      } else if (windowTrainMode && this.map.train) {
        const c = this.map.train.getTrain(this.player.trainIdx)?.coaches[this.player.trainCoachIdx];
        if (c) {
          const lxRef = this.player.trainSeat ? this.player.trainSeat.lx : this.player.trainLx;
          const sideSign = lxRef >= 0 ? Math.PI * 0.44 : -Math.PI * 0.44;
          const targetYaw = c.group.rotation.y + Math.PI + sideSign;
          const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
          this.camYaw += diff * (1 - Math.exp(-3.2 * dt));
        }
      } else if (onTrainSeated && this.map.train && !exteriorTrainMode) {
        const c = this.map.train.getTrain(this.player.trainIdx)?.coaches[this.player.trainCoachIdx];
        if (c) {
          const sideSign = this.player.trainSeat.lx >= 0 ? -0.64 : 0.64;
          const targetYaw = c.group.rotation.y + Math.PI + sideSign;
          const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
          this.camYaw += diff * (1 - Math.exp(-2.8 * dt));
        }
      } else if (onTrainWalking && !exteriorTrainMode) {
        const targetYaw = this.player.yaw + Math.PI;
        const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
        this.camYaw += diff * (1 - Math.exp(-3.0 * dt));
      } else if (onStationBench) {
        const targetYaw = this.player.sittingSpot.yaw + Math.PI + 0.44;
        const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
        this.camYaw += diff * (1 - Math.exp(-2.6 * dt));
      } else if (this.trackCamOnFoot && this.freeLookHoldTimer <= 0) {
        const targetYaw = this.player.yaw + Math.PI;
        const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
        this.camYaw += diff * (1 - Math.exp(-2.6 * dt));
      }
    }

    const ceilY = (!onTrainSeated && !onTrainWalking && !onFlightSeated && !onFlightWalking && !this.player.vehicle)
      ? (this.map.getOverheadCeilingY?.(this._camFocus.x, this.player.pos.y, this._camFocus.z) ?? null)
      : null;

    const vehType = this.player.vehicle ? this.player.vehicle.type : null;
    const baseDist = (exteriorFlightMode || exteriorTrainMode)
      ? Math.max(16.5, this.camDist * 1.95)
      : onFlightSeated
        ? (this.player.flightCamMode === 'sky' ? 0.65 : 1.55)
        : onFlightWalking
          ? Math.min(this.camDist, 1.95)
          : windowTrainMode
            ? 0.5
            : onTrainSeated
              ? Math.min(this.camDist, 1.72)
              : onTrainWalking
                ? Math.min(this.camDist, 2.15)
                : onStationBench
                  ? Math.min(this.camDist, 3.25)
                  : ceilY !== null
                    ? Math.min(this.camDist, 4.10)
                    : vehType
                      ? (vehType === 'plane' || vehType === 'jet' || vehType === 'heli' || vehType === 'boat' ? this.camDist + 4.8 : this.camDist + 2.4)
                      : this.camDist;
    const pitch = (onFlightSeated || onFlightWalking || windowTrainMode || roofTrainMode || exteriorTrainMode || vehType === 'plane' || vehType === 'jet' || vehType === 'heli')
      ? THREE.MathUtils.clamp(this.camPitch, -1.08, 1.05)
      : (onTrainSeated || onTrainWalking)
        ? THREE.MathUtils.clamp(this.camPitch, -0.45, 0.35)
        : (ceilY !== null || onStationBench)
          ? THREE.MathUtils.clamp(this.camPitch, -0.88, 0.65)
          : THREE.MathUtils.clamp(this.camPitch, -1.15, 1.25);

    const isSkyPitch = pitch < -0.04 && !(onFlightSeated || onFlightWalking || windowTrainMode || roofTrainMode || onTrainSeated || onTrainWalking || ((vehType === 'plane' || vehType === 'jet' || vehType === 'heli') && this.airCockpitCam));
    const skyBlend = isSkyPitch ? Math.min(1, (-pitch - 0.04) / 0.92) : 0;
    const dist = isSkyPitch ? THREE.MathUtils.lerp(baseDist, Math.min(baseDist, 2.45), skyBlend) : baseDist;

    const cx = this._camFocus.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist;
    const groundCamFloor = this.player.inWater ? 0.55 : Math.max(0.45, this.player.pos.y + 0.42);
    const liftY = (exteriorFlightMode || exteriorTrainMode) ? 2.8 : (onTrainSeated || onTrainWalking || onFlightSeated || onFlightWalking) ? 0.08 : (ceilY !== null || onStationBench) ? 0.16 : (this.player.inWater ? 0.1 : 0.6 * (1 - skyBlend * 0.75));
    let cy = Math.max(groundCamFloor, this._camFocus.y + Math.sin(pitch) * dist + liftY);
    if (ceilY !== null) cy = Math.min(cy, ceilY - 0.32);
    const cz = this._camFocus.z + Math.cos(this.camYaw) * Math.cos(pitch) * dist;

    this._camTarget.set(cx, cy, cz);

    // Commercial Airliner Interior Free 360-Deg Out-Window, Tail-Fin Stabilizer & Exterior Orbit Camera!
    if ((onFlightSeated || onFlightWalking) && this.map.airportTraffic) {
      const airSys = this.map.airportTraffic;
      const fl = airSys.getFlight(this.player.flightIdx);
      if (fl) {
        if (exteriorFlightMode) {
          this._camFocus.copy(fl.pos).add(this._tmpFlyVec.set(0, 2.4, 0));
          this._camTarget.set(
            this._camFocus.x + Math.sin(this.camYaw) * Math.cos(pitch) * Math.max(22, dist),
            Math.max(minCamY, this._camFocus.y + Math.sin(pitch) * Math.max(22, dist) + 3.2),
            this._camFocus.z + Math.cos(this.camYaw) * Math.cos(pitch) * Math.max(22, dist)
          );
        } else if (tailWingFlightMode) {
          // Pro A350 Tail-Fin Camera: mounted atop vertical fin looking forward along gleaming fuselage & wings!
          const finW = airSys.flightLocalToWorld(this.player.flightIdx, 0, 6.45, -10.8);
          if (finW) this._camTarget.copy(finW);
          if (activeFlightManualLook) {
            const dx = -Math.sin(this.camYaw) * Math.cos(pitch) * 52;
            const dy = -Math.sin(pitch) * 52;
            const dz = -Math.cos(this.camYaw) * Math.cos(pitch) * 52;
            this._camFocus.set(this._camTarget.x + dx, this._camTarget.y + dy, this._camTarget.z + dz);
          } else {
            const fwdW = airSys.flightLocalToWorld(this.player.flightIdx, 0, 1.85, 28.0);
            if (fwdW) this._camFocus.copy(fwdW);
          }
        } else if (onFlightSeated) {
          const seat = this.player.flightSeat;
          const winMode = this.player.flightCamMode === 'sky';
          const eyeLocal = (winMode || activeFlightManualLook)
            ? { lx: winMode ? seat.lx * 1.14 : seat.lx * 0.72, ly: 2.38, lz: seat.lz + 0.12 }
            : { lx: -seat.lx * 0.42, ly: 2.54, lz: seat.lz - 0.65 };
          const camW = airSys.flightLocalToWorld(this.player.flightIdx, eyeLocal.lx, eyeLocal.ly, eyeLocal.lz);
          if (camW) this._camTarget.copy(camW);

          if (activeFlightManualLook || winMode) {
            const lookPitch = activeFlightManualLook ? pitch : (fl.pos.y > 10 ? 0.34 : 0.08);
            const dx = -Math.sin(this.camYaw) * Math.cos(lookPitch) * 48;
            const dy = -Math.sin(lookPitch) * 48;
            const dz = -Math.cos(this.camYaw) * Math.cos(lookPitch) * 48;
            this._camFocus.set(this._camTarget.x + dx, this._camTarget.y + dy, this._camTarget.z + dz);
          } else {
            const altLookDrop = fl.pos.y > 10 ? Math.min(2.4, fl.pos.y * 0.025) : 0.25;
            const lookOutLocal = { lx: seat.lx + (seat.lx >= 0 ? 5.2 : -5.2), ly: 2.15 - altLookDrop, lz: seat.lz + 1.8 };
            const lookW = airSys.flightLocalToWorld(this.player.flightIdx, lookOutLocal.lx, lookOutLocal.ly, lookOutLocal.lz);
            if (lookW) this._camFocus.copy(lookW);
          }
        } else {
          const locCam = airSys.getLocalInFlight(this.player.flightIdx, this._camTarget);
          if (locCam) {
            locCam.lx = THREE.MathUtils.clamp(locCam.lx, -0.96, 0.96);
            locCam.ly = THREE.MathUtils.clamp(locCam.ly, 2.22, 3.02);
            locCam.lz = THREE.MathUtils.clamp(locCam.lz, -6.75, 6.75);
            const cW = airSys.flightLocalToWorld(this.player.flightIdx, locCam.lx, locCam.ly, locCam.lz);
            if (cW) this._camTarget.copy(cW);
          }
          if (activeFlightManualLook) {
            const dx = -Math.sin(this.camYaw) * Math.cos(pitch) * 36;
            const dy = -Math.sin(pitch) * 36;
            const dz = -Math.cos(this.camYaw) * Math.cos(pitch) * 36;
            this._camFocus.set(this._camTarget.x + dx, this._camTarget.y + dy, this._camTarget.z + dz);
          }
        }
      }
    } else if ((vehType === 'plane' || vehType === 'jet' || vehType === 'heli') && this.airCockpitCam && this.player.vehicle) {
      // Pro First-Person Cockpit HUD View inside Cessna 172, Executive Jet or Bell-429 Helicopter!
      const v = this.player.vehicle;
      v.group.updateMatrixWorld(true);
      const localEye = vehType === 'heli'
        ? new THREE.Vector3(-0.36, 1.54, 0.85)
        : vehType === 'jet'
          ? new THREE.Vector3(-0.32, 1.66, 2.52)
          : new THREE.Vector3(-0.30, 1.44, 0.35);
      const eyeW = localEye.applyMatrix4(v.group.matrixWorld);
      this._camTarget.copy(eyeW);
      const dx = -Math.sin(this.camYaw) * Math.cos(pitch) * 40;
      const dy = -Math.sin(pitch) * 40;
      const dz = -Math.cos(this.camYaw) * Math.cos(pitch) * 40;
      this._camFocus.set(eyeW.x + dx, eyeW.y + dy, eyeW.z + dz);
    } else if ((onTrainSeated || onTrainWalking) && this.map.train) {
      const tSys = this.map.train;
      const coach = tSys.getTrain(this.player.trainIdx)?.coaches[this.player.trainCoachIdx];
      if (coach) {
        if (exteriorTrainMode) {
          this._camFocus.copy(coach.group.position).add(new THREE.Vector3(0, 2.3, 0));
          const edist = Math.max(20.0, dist);
          const extPitch = Math.max(0.24, pitch);
          this._camTarget.set(
            this._camFocus.x + Math.sin(this.camYaw) * Math.cos(extPitch) * edist,
            Math.max(coach.group.position.y + 5.6, this._camFocus.y + Math.sin(extPitch) * edist + 3.2),
            this._camFocus.z + Math.cos(this.camYaw) * Math.cos(extPitch) * edist
          );
        } else if (roofTrainMode) {
          const roofW = tSys.coachLocalToWorld(this.player.trainCoachIdx, 0, -4.4, this.player.trainIdx);
          if (roofW) {
            roofW.y = coach.group.position.y + 4.85;
            this._camTarget.copy(roofW);
          }
          const dx = -Math.sin(this.camYaw) * Math.cos(pitch) * 52;
          const dy = -Math.sin(pitch) * 52;
          const dz = -Math.cos(this.camYaw) * Math.cos(pitch) * 52;
          this._camFocus.set(this._camTarget.x + dx, this._camTarget.y + dy, this._camTarget.z + dz);
        } else if (windowTrainMode) {
          const lxRef = this.player.trainSeat ? this.player.trainSeat.lx : this.player.trainLx;
          const sideSign = lxRef >= 0 ? 1 : -1;
          const winZ = this.player.trainSeat ? this.player.trainSeat.lz : this.player.trainLz;
          const winW = tSys.coachLocalToWorld(this.player.trainCoachIdx, sideSign * 2.15, winZ, this.player.trainIdx);
          if (winW) {
            winW.y = coach.group.position.y + 2.45;
            this._camTarget.copy(winW);
          }
          const dx = -Math.sin(this.camYaw) * Math.cos(pitch) * 46;
          const dy = -Math.sin(pitch) * 46;
          const dz = -Math.cos(this.camYaw) * Math.cos(pitch) * 46;
          this._camFocus.set(this._camTarget.x + dx, this._camTarget.y + dy, this._camTarget.z + dz);
        } else {
          const locCam = tSys.getLocalInCoach(this.player.trainCoachIdx, this._camTarget, this.player.trainIdx);
          if (locCam) {
            locCam.lx = THREE.MathUtils.clamp(locCam.lx, -1.06, 1.06);
            locCam.lz = THREE.MathUtils.clamp(locCam.lz, -5.85, 5.85);
            const clampedW = tSys.coachLocalToWorld(this.player.trainCoachIdx, locCam.lx, locCam.lz, this.player.trainIdx);
            if (clampedW) {
              const minCoachY = coach.group.position.y + 1.80;
              const maxCoachY = coach.group.position.y + 3.04;
              this._camTarget.set(clampedW.x, THREE.MathUtils.clamp(this._camTarget.y, minCoachY, maxCoachY), clampedW.z);
            }
          }
          if (activeTrainManualLook) {
            const dx = -Math.sin(this.camYaw) * Math.cos(pitch) * 34;
            const dy = -Math.sin(pitch) * 34;
            const dz = -Math.cos(this.camYaw) * Math.cos(pitch) * 34;
            this._camFocus.set(this._camTarget.x + dx, this._camTarget.y + dy, this._camTarget.z + dz);
          }
        }
      }
    } else if (!this.player.vehicle || (vehType !== 'plane' && vehType !== 'jet' && vehType !== 'heli')) {
      this.map.resolveCameraRayCollision?.(this._camFocus, this._camTarget, ceilY);
    }

    if (isSkyPitch) {
      const lookFwd = 16.0;
      const aimX = this._camTarget.x - Math.sin(this.camYaw) * Math.cos(pitch) * lookFwd;
      const aimY = this._camTarget.y - Math.sin(pitch) * lookFwd;
      const aimZ = this._camTarget.z - Math.cos(this.camYaw) * Math.cos(pitch) * lookFwd;
      this._camFocus.set(
        THREE.MathUtils.lerp(this._camFocus.x, aimX, skyBlend * 0.94),
        THREE.MathUtils.lerp(this._camFocus.y, aimY, skyBlend * 0.96),
        THREE.MathUtils.lerp(this._camFocus.z, aimZ, skyBlend * 0.94)
      );
    }

    // Dynamic Wide Aviation & Train FOV + enclosed DJ Club frustum clipping (culls exterior skyline through Club walls)
    if (this._baseCamFar === undefined) this._baseCamFar = this.camera.far;
    const inClubInterior = !this.player.vehicle && this.player.flightIdx < 0 && this.player.trainCoachIdx < 0
      && this.player.pos.x >= -273.5 && this.player.pos.x <= -210.5
      && this.player.pos.z >= 164 && this.player.pos.z <= 229
      && this.player.pos.y < 12.5;
    const targetFar = inClubInterior ? 145 : this._baseCamFar;

    const targetFov = (this.player.flightIdx >= 0)
      ? (this.player.flightCamMode === 'sky' ? 72 : (this.player.flightCamMode === 'window' || tailWingFlightMode) ? 68 : 64)
      : (this.player.trainCoachIdx > 0)
        ? (exteriorTrainMode ? 72 : (windowTrainMode || roofTrainMode) ? 68 : 62)
        : (vehType === 'plane' || vehType === 'jet' || vehType === 'heli') ? (this.airCockpitCam ? 70 : 65) : 62;
    let camProjDirty = false;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * dt));
      camProjDirty = true;
    }
    if (Math.abs(this.camera.far - targetFar) > 0.5) {
      this.camera.far = targetFar;
      camProjDirty = true;
    }
    if (camProjDirty) {
      this.camera.updateProjectionMatrix();
    }
    if (this.sky?.sunLight) {
      this.sky.sunLight.castShadow = !inClubInterior;
    }
    if (this.map) {
      if (!this.map._camQuat) this.map._camQuat = new THREE.Quaternion();
      this.map._camQuat.copy(this.camera.quaternion);
      const showOutdoorInst = !inClubInterior;
      if (this.map.waveFoamInst && this.map.waveFoamInst.visible !== showOutdoorInst) this.map.waveFoamInst.visible = showOutdoorInst;
      if (this.map.fishInst && this.map.fishInst.visible !== showOutdoorInst) this.map.fishInst.visible = showOutdoorInst;
      if (this.map.train?.sleeperInst && this.map.train.sleeperInst.visible !== showOutdoorInst) this.map.train.sleeperInst.visible = showOutdoorInst;
    }
    if (this.sky?.cloudInst && this.sky.cloudInst.visible !== !inClubInterior) {
      this.sky.cloudInst.visible = !inClubInterior;
    }
    const envProps = this.map?.environmentProps;
    if (envProps) {
      const showOutdoorProps = !inClubInterior;
      if (envProps.trunkInst && envProps.trunkInst.visible !== showOutdoorProps) envProps.trunkInst.visible = showOutdoorProps;
      if (envProps.crownInst && envProps.crownInst.visible !== showOutdoorProps) envProps.crownInst.visible = showOutdoorProps;
      if (envProps.rockInst && envProps.rockInst.visible !== showOutdoorProps) envProps.rockInst.visible = showOutdoorProps;
    }

    // Rigid Frame Lock inside high-speed planes/helicopters/trains eliminates frame lag & jitter ("kape nahi")!
    const rigidAirOrCabin = onTrainSeated || onTrainWalking || onFlightSeated || onFlightWalking || vehType === 'plane' || vehType === 'jet' || vehType === 'heli';
    if (rigidAirOrCabin || rigidAirOrCabin !== !!this._wasInTrainCoach) {
      this._wasInTrainCoach = rigidAirOrCabin;
      this.camera.position.copy(this._camTarget);
    } else {
      const camSmooth = 1 - Math.exp(-22 * dt);
      this.camera.position.lerp(this._camTarget, camSmooth);
    }
    this.camera.lookAt(this._camFocus);
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const camWaterLoop = this.map.getWaterLevel(this.camera.position.x, this.camera.position.z, this.camera.position.y);
    const camUnderwater = camWaterLoop !== null && this.camera.position.y < camWaterLoop - 0.05;
    this.lighting.update(dt, this.player.pos, camUnderwater);
    this.map.update(dt, this.player.pos, this.sound, this.hud, this.particles);
    this.particles.update(dt);

    if (!this.started) {
      const angle = now * 0.00012;
      this.camera.position.set(Math.sin(angle) * 140, 52, -110 + Math.cos(angle) * 110);
      this.camera.lookAt(0, 6, -205);
      this.lighting.render(this.camera);
      return;
    }

    this.updatePlayerAndAI(dt);
    this.map.schoolCampus?.update(dt, this.sky.timeHours, this.player.pos, this.sound, this.hud);
    this.npcs.update(dt, this.sky.isNight(), this.story.chapter === 3, this.player.pos, this.vehicles);
    const inClubCeil = this.player.pos.x >= -276 && this.player.pos.x <= -208 && this.player.pos.z >= 158 && this.player.pos.z <= 232 && !this.player.vehicle;
    if (this.sky.cloudInst && inClubCeil) this.sky.cloudInst.visible = false;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === this.player.vehicle) { v.setLOD(true, true); continue; }
      const dSq = this.player.pos.distanceToSquared(v.group.position);
      const maxDSq = inClubCeil ? 90 * 90 : (v.type === 'plane' || v.type === 'jet' || v.type === 'heli') ? 640 * 640 : 210 * 210;
      v.setLOD(dSq <= maxDSq, !inClubCeil && dSq <= 48 * 48);
    }
    this.updateStealth(dt);
    this.updateStoryTriggers();
    this.checkAutoGreetFamily(dt);
    this.updateWantedPolice(dt);
    this.updateCamera(dt);

    // Auto-Open DJ Kabir Playlist Menu when player walks right up to the DJ Console on stage
    const nearDJ = !this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0
      && !!this.map.djClub?.isNearDJConsole(this.player.pos);
    if (!nearDJ) {
      this._djMenuDismissedNear = false;
    } else if (
      !this._djMenuDismissedNear &&
      !this.hud.isDJMenuOpen() &&
      !this.hud.isPhoneOpen() &&
      !this.hud.isCanteenOpen() &&
      !this.hud.isDialogueOpen()
    ) {
      this.openDJMenu();
    }

    // Beacon pulse
    if (this.beaconMesh.visible) {
      const s = 1 + Math.sin(now * 0.006) * 0.14;
      this.beaconMesh.scale.set(s, s, 1);
    }

    // Interaction prompt check (prioritize close [F] vehicles/trains/flights over ambient talk zones!)
    const fBoard = (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0)
      ? this.map.airportTraffic?.getBoardCandidate(this.player.pos) : null;
    const tBoard = (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0)
      ? this.map.train?.getBoardCandidate(this.player.pos) : null;
    let nearVeh = null;
    let nearVD = 5.0;
    if (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0) {
      for (const v of this.vehicles) {
        if (v.destroyed) continue;
        const d = this.player.pos.distanceTo(v.group.position);
        if (d < nearVD) { nearVD = d; nearVeh = v; }
      }
    }
    const nearTraffic = (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0)
      ? this.npcs.getNearestTrafficVehicle?.(this.player.pos, 4.6) : null;
    const td = nearTraffic ? this.player.pos.distanceTo(nearTraffic.group.position) : 999;
    const inter = this.getNearestInteraction();

    if (this.player.flightIdx >= 0 || this.player.trainCoachIdx > 0 || this.player.sittingSpot) {
      if (inter) this.hud.setInteractPrompt(true, inter.label, 'E');
      else this.hud.setInteractPrompt(false);
    } else if (fBoard) {
      this.hud.setInteractPrompt(true, `Board ${fBoard.flight.airline} ${fBoard.flight.code} (${Math.ceil(fBoard.flight.dwellRemaining)}s)`, 'F');
    } else if (tBoard && Math.abs(tBoard.train.speed) < 6.5) {
      this.hud.setInteractPrompt(true, `Board ${tBoard.train.number} ${tBoard.train.name} (or walk inside)`, 'F');
    } else if (nearTraffic && td < 3.8 && (!nearVeh || td < nearVD)) {
      this.hud.setInteractPrompt(true, `Stop & Drive ${nearTraffic.label}`, 'F');
    } else if (nearVeh && (nearVD < 3.8 || !inter)) {
      this.hud.setInteractPrompt(true, `Ride / Drive ${nearVeh.name}`, 'F');
    } else if (inter) {
      this.hud.setInteractPrompt(true, inter.label, 'E');
    } else if (nearTraffic) {
      this.hud.setInteractPrompt(true, `Stop & Drive ${nearTraffic.label}`, 'F');
    } else {
      this.hud.setInteractPrompt(false);
    }

    // Send Network State
    const vehIdx = this.player.vehicle ? this.vehicles.indexOf(this.player.vehicle) : -1;
    this.mp.sendStateThrottled(dt, {
      x: Number(this.player.pos.x.toFixed(2)),
      y: Number(this.player.pos.y.toFixed(2)),
      z: Number(this.player.pos.z.toFixed(2)),
      yaw: Number(this.player.yaw.toFixed(3)),
      anim: this.player.anim,
      vehIdx,
      isPass: this.player.isPassenger,
      vx: vehIdx >= 0 ? Number(this.player.vehicle.group.position.x.toFixed(2)) : 0,
      vy: vehIdx >= 0 ? Number(this.player.vehicle.group.position.y.toFixed(2)) : 0,
      vz: vehIdx >= 0 ? Number(this.player.vehicle.group.position.z.toFixed(2)) : 0,
      vyaw: vehIdx >= 0 ? Number(this.player.vehicle.group.rotation.y.toFixed(3)) : 0,
      vrx: vehIdx >= 0 ? Number(this.player.vehicle.group.rotation.x.toFixed(3)) : 0,
      vrz: vehIdx >= 0 ? Number(this.player.vehicle.group.rotation.z.toFixed(3)) : 0,
      vspd: vehIdx >= 0 ? Number(this.player.vehicle.speed.toFixed(1)) : 0,
      vsiren: vehIdx >= 0 ? !!this.player.vehicle.sirenOn : false,
    });

    // HUD & Minimap Update (throttle DOM + 2D minimap redraw to ~12 Hz for zero DOM/GC lag)
    this.minimapTimer += dt;
    if (this.minimapTimer >= 0.08) {
      this.minimapTimer = 0;
      this.hud.updateTopBar({
        dayMode: this.sky.getDayNight(),
        hp: this.player.hp,
        cash: this.player.cash,
        wanted: this.player.wanted,
        mpOnline: this.mp.connected,
        mpText: this.mp.connected ? '2P ONLINE' : this.playMode === 'solo' ? 'SOLO AI' : 'WAITING 2P',
        locationName: this.map.getLocationName(this.player.pos.x, this.player.pos.z, this.player.pos.y),
        roadLabel: this.map.getRoadConnectionLabel(this.player.pos.x, this.player.pos.z, this.player.pos.y),
      });
      this.hud._airportTrafficRef = this.map.airportTraffic;
      this.hud.drawMinimap(
        this.player.pos,
        this.camYaw,
        this.partner.pos,
        this.map.zones,
        this.npcs.npcs,
        this.player.wanted,
        this.map.train
      );

      // Proximity Look-At when approaching any NPC on foot (no mic needed)
      if (!this.player.vehicle) {
        const nearChar = this.findFrontTargetCharacter(3.4);
        if (nearChar) {
          if (nearChar._ref) nearChar._ref.attentionTimer = Math.max(nearChar._ref.attentionTimer || 0, 0.4);
          else if (typeof nearChar.attentionTimer === 'number') nearChar.attentionTimer = Math.max(nearChar.attentionTimer, 0.4);
        }
      }
    }

    this.lighting.render(this.camera);
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.lighting.resize(w, h);
  }
}

new ChandilGame();
