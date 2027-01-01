import * as THREE from 'three';
import { SoundEngine } from './audio/SoundEngine.js';
import { LightingEngine } from './world/LightingEngine.js';
import { ChandilMap } from './world/ChandilMap.js';
import { deduplicateStaticMaterials, freezeStaticMatrices } from './world/PBRMaps.js';
import { CANTEEN_MENU } from './world/SchoolCampus.js';
import { NPCDialogueEngine } from './ai/NPCDialogueEngine.js';
import { CharacterRig } from './entities/CharacterRig.js';
import { Vehicle, ParticleFX } from './entities/Vehicles.js';
import { getF1FlameSharedAssets } from './entities/f1HeroAssets.js';
import { FighterJetSystem } from './entities/FighterJetSystem.js';
import { NPCManager } from './entities/NPCManager.js';
import { MultiplayerManager, SLOT_COLORS } from './network/MultiplayerManager.js';
import { VoiceChatManager } from './network/VoiceChatManager.js';
import { HUDManager } from './ui/HUDManager.js';
import { StoryManager } from './story/StoryManager.js';
import { InputController } from './core/InputController.js';
import { PlayerPhysics } from './physics/PlayerPhysics.js';
import { F1RaceManager } from './multiplayer/F1RaceManager.js';

const ROOM_SESSION_KEY = 'chandil_room_session_v1';
const ROOM_SESSION_TTL_MS = 2 * 60 * 60 * 1000;

class ChandilGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.flightLookTimer = 0;
    this.trainLookTimer = 0;
    this.airCockpitCam = false;
    this.f1CamMode = 'close';
    this._lastCamVehicle = null;
    this._f1CamRelOffset = new THREE.Vector3(0, 2.25, -6.5);
    this._f1CamRelReady = false;
    this._f1CamLongKick = 0;
    this._f1CamApexLean = 0;
    this._tmpF1DesiredRel = new THREE.Vector3();
    this._tmpF1Fwd = new THREE.Vector3();
    this._streakMat4 = new THREE.Matrix4();
    this._streakPos = new THREE.Vector3();
    this._streakQuat = new THREE.Quaternion();
    this._streakScale = new THREE.Vector3();
    this._streakColor = new THREE.Color();
    this._streakBaseQuat = new THREE.Quaternion();
    this.minimapTimer = 0;
    this.forwardHoldTime = 0;
    this.freeLookHoldTimer = 0;
    this.trackCamOnFoot = false;
    this._camFocus = new THREE.Vector3();
    this._camTarget = new THREE.Vector3();
    this._tmpFlyVec = new THREE.Vector3();
    this._tmpTrainCam = new THREE.Vector3();
    this._tmpShadowAhead = new THREE.Vector3();
    this._tmpOyoPos = new THREE.Vector3(-118.5, 0, 111);
    this._tmpFruitPos = new THREE.Vector3(-67, 0, -13);
    this._tmpScubaPos = new THREE.Vector3(-130, 14.9, -240);
    this._tmpWorkA = new THREE.Vector3();
    this._tmpWorkB = new THREE.Vector3();
    this._tmpWorkC = new THREE.Vector3();
    this._tmpWorkD = new THREE.Vector3();
    this._tmpWorkE = new THREE.Vector3();
    this._partnerHomeTarget = new THREE.Vector3(76, 4.4, -36);
    this._partnerSeatTmp = new THREE.Vector3();
    this._partnerProbeA = new THREE.Vector3();
    this._partnerProbeB = new THREE.Vector3();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.45, 1650);

    let savedPreset = 'med';
    let pinnedPreset = false;
    try {
      const s = localStorage.getItem('chandil_gfx_preset');
      if (s === 'low' || s === 'med' || s === 'high') {
        savedPreset = s;
        pinnedPreset = true;
      }
    } catch { /* ignore */ }
    this._gfxUserPinned = pinnedPreset;
    this._autoTuneFrames = 0;
    this._autoTuneTime = 0;
    this._autoTuneDone = false;

    this.sound = new SoundEngine();
    this.lighting = new LightingEngine(this.scene, this.renderer, { graphicsPreset: savedPreset });
    this.lighting.setupPostProcessing(this.camera);
    this._camProjScreenMat = new THREE.Matrix4();
    this._camFrustum = new THREE.Frustum();
    this._frustumCenter = new THREE.Vector3();
    this._frustumSphere = new THREE.Sphere();
    this._frustumCulled = [];
    this.sky = this.lighting.sky;
    this.map = new ChandilMap(this.scene, this.sky);
    this.particles = new ParticleFX(this.scene);
    this.npcs = new NPCManager(this.scene, this.map);
    this.fighterSys = new FighterJetSystem(this.scene, this.map, this.sound);
    this.mp = new MultiplayerManager();
    this.hud = new HUDManager();
    this.story = new StoryManager();
    this.npcAI = new NPCDialogueEngine(this.sound);
    this.applyGraphicsPreset(savedPreset, false);

    this.localChar = 'jeet';
    this.playerName = '';
    this.partnerCustomName = '';
    this.playMode = 'host';
    this.roomMode = 'couple';
    this.maxPlayers = 2;
    this.remotePlayers = new Map();
    this._remotePlayerHudList = [];
    this._remoteVehDrivers = new Map();
    this.started = false;
    this._djMenuDismissedNear = false;

    this.player = {
      rig: null,
      pos: new THREE.Vector3(-56.0, 0, -10.8),
      yaw: 1.48,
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
      manualScuba: false,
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
      waterSlideState: null,
      waterTubeState: null,
      amusementRideState: null,
      amusementCamMode: 'chase',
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
      followMode: 'stay', // 'stay' (at home) | 'follow' (smart AI companion)
      aiState: 'HOME_IDLE',
      stuckTimer: 0,
      lastProgressPos: new THREE.Vector3(6, 0, 175),
      steerBias: 1,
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
    this._initWindStreaks();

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
    this.playerHeadlight.visible = false;
    this.playerHeadlight.target = new THREE.Object3D();
    this.scene.add(this.playerHeadlight);
    this.scene.add(this.playerHeadlight.target);

    const dynamicTrees = [
      this.map?.djClub?.root,
      this.map?.djClub?.intRoot,
      ...(this.npcs?.npcs?.map((n) => n.rig?.group) || []),
    ].filter(Boolean);
    for (const dtNode of dynamicTrees) {
      if (dtNode.userData) dtNode.userData.dynamicTree = true;
    }
    const dynamicRoots = new Set([
      this.beaconMesh,
      this._windStreakInst,
      this.playerHeadlight,
      this.playerHeadlight.target,
      this.sky?.sunLight,
      this.sky?.sunLight?.target,
      this.sky?.skyDome,
      this.sky?.stars,
      this.sky?.cloudInst,
      ...(this.sky?.pooledLights || []),
      ...this.vehicles.map((v) => v.group),
      ...(this.npcs?.npcs?.map((n) => n.rig?.group) || []),
      ...(this.npcs?.traffic?.map((t) => t.group) || []),
      ...(this.map?.train?.trains?.flatMap((tr) => [tr.loco?.group || tr.loco, ...((tr.coaches || []).map((c) => c.group || c))]) || []),
      ...(this.map?.crossingGates?.flatMap((g) => g.arms?.map((a) => a.pivot) || []) || []),
      ...(this.map?.airportTraffic?.flights?.map((f) => f.group) || []),
      ...(this.map?.airportTraffic?.patrolHelis?.map((h) => h.group) || []),
      ...(this.map?.airportRadarDishes || []),
      this.map?.fishInst,
      this.map?.djClub?.root,
      this.map?.djClub?.intRoot,
    ].filter(Boolean));
    for (const dr of dynamicRoots) {
      if (dr && dr.userData) dr.userData.dynamicMatrix = true;
    }
    this._dedupeStats = deduplicateStaticMaterials(this.scene);
    this._freezeStats = freezeStaticMatrices(this.scene, dynamicRoots);

    this.camYaw = -1.72;
    this.camPitch = 0.16;
    this.camDist = 5.6;
    this.rideLookYaw = 0;
    this.rideLookPitch = 0;
    this.rideOrbitDist = 11.0;
    this.lastTime = performance.now();
    this.shakeTimer = 0;

    this.physics = new PlayerPhysics(this);
    this.f1Race = new F1RaceManager(this);
    this.voice = new VoiceChatManager(this);
    this.mp.onIncomingMediaCall = (call) => this.voice?.handleIncomingPeerCall?.(call);
    this.voice.onStateChange = (st) => {
      this.hud.updateVoiceHUD(st);
      this._refreshRoomRosterUI();
    };
    this._worldSnapshotSeq = 0;
    this._worldSnapshotTimer = 0;
    this._lastDayNightCritSeq = -1;
    this._seenBlastIds = new Set();
    this._autoRejoinTimer = null;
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
        if (this.hud.isF1ResultsOpen?.()) this.f1Race?.dismissResultsToFreeDrive?.();
        this.hud.toggleRomanceMenu(false);
      },
      onChatEnter: () => this.sendCustomChat(),
      onDialogueEnter: (msg) => this.submitNPCDialogue(msg),
      onActionKey: (code) => this.handleActionKey(code),
      onCameraDrag: (dx, dy) => this.applyCameraDrag(dx, dy),
      onCameraZoom: (deltaY) => {
        if (this.player.amusementRideState) {
          this.rideOrbitDist = THREE.MathUtils.clamp(this.rideOrbitDist + deltaY * 0.006, 4.5, 28);
          return;
        }
        const inAirMode = this.player.flightIdx >= 0 || this.player.vehicle?.type === 'plane' || this.player.vehicle?.type === 'jet' || this.player.vehicle?.type === 'fighter' || this.player.vehicle?.type === 'heli';
        this.camDist = THREE.MathUtils.clamp(this.camDist + deltaY * 0.005, 2.4, inAirMode ? 22 : 14);
      },
    });
    this.keys = this.inputController.keys;
    this.touchJoy = this.inputController.touchJoy;

    this.bindLobbyEvents();
    this.inputController.bind();
    this.bindUIEvents();
    this._onWindowResize = () => this.onResize();
    this._onVisibilityChange = () => this.sound.handleVisibilityChange(document.hidden);
    this._onWindowBlur = () => this.sound.handleVisibilityChange(true);
    this._onBeforeUnload = () => {
      this.voice?.destroy?.();
      this.f1Race?.resetToIdle?.({ silent: true });
      this.player?.rig?.dispose?.();
      this.partner?.rig?.dispose?.();
      this.npcs?.dispose?.();
      // Host closing tab disbands the room; non-host refresh preserves slot for 25s ROOM_REJOIN
      this.mp.destroy({ sendLeave: this.playMode === 'host' });
      this.sound.cleanup();
      this.inputController.unbind();
    };
    window.addEventListener('resize', this._onWindowResize);
    window.addEventListener('blur', this._onWindowBlur);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this._onVisibilityChange);
    window.addEventListener('beforeunload', this._onBeforeUnload);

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
      ['police', new THREE.Vector3(115, 0, 22), Math.PI / 2, 'CHANDIL POLICE SUV 1'],
      ['police', new THREE.Vector3(115, 0, 30), Math.PI / 2, 'CHANDIL POLICE SUV 2'],
      ['police', new THREE.Vector3(115, 0, 38), Math.PI / 2, 'CHANDIL POLICE RIOT VAN', { policeVariant: 'van' }],
      ['heli', new THREE.Vector3(156, 0.08, 30), Math.PI, 'POLICE HQ INTERCEPTOR', { isPoliceHeli: true }],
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
      ['auto', new THREE.Vector3(-46.5, 0, -11.6), Math.PI / 2, 'CHANDIL BAZAAR BAJAJ AUTO'],
      ['auto', new THREE.Vector3(-29.5, 0, -64.0), Math.PI / 2, 'DAM STATION BAJAJ AUTO'],
      ['auto', new THREE.Vector3(-15.5, 0, 148.2), Math.PI / 2, 'COLLEGE GATE BAJAJ AUTO'],
      ['truck', new THREE.Vector3(52.0, 0, 11.0), Math.PI / 2, 'TATA 1613 HIGHWAY TRUCK (NH-32)'],
      ['truck', new THREE.Vector3(-313.8, 0, 127.5), 0.0, 'ASHOK LEYLAND CARGO TRUCK (CHANDIL JN.)', { paintColor: 0x1d4e89 }],
      ['bike', new THREE.Vector3(-124.5, 0, -45.5), 0.0, 'LAKEVIEW HOUSE BIKE', { paintColor: 0x0284c7 }],
      ['car', new THREE.Vector3(7.5, 0, 286.5), Math.PI, 'GREENVIEW HOUSE SEDAN', { paintColor: 0x15803d }],
      ['bike', new THREE.Vector3(154.5, 0, -56.5), 0.0, 'BYPASS HOUSE BIKE', { paintColor: 0x7e22ce }],
      ['f1', new THREE.Vector3(516.8, 6.2, -166.0), 0.0, 'SCUDERIA CHANDIL F1-01', { paintColor: 0xdc2626, accentColor: 0xf8fafc, tyreRingColor: 0xef4444 }],
      ['f1', new THREE.Vector3(523.2, 6.2, -170.5), 0.0, 'DALMA BLUE RACING F1-02', { paintColor: 0x1d4ed8, accentColor: 0xf59e0b, tyreRingColor: 0xeab308 }],
      ['f1', new THREE.Vector3(516.8, 6.2, -176.0), 0.0, 'PAPAYA SPARK F1-03', { paintColor: 0xf97316, accentColor: 0x1e293b, tyreRingColor: 0xef4444 }],
      ['f1', new THREE.Vector3(523.2, 6.2, -180.5), 0.0, 'EMERALD APEX F1-04', { paintColor: 0x047857, accentColor: 0xe2e8f0, tyreRingColor: 0xf8fafc }],
      ['fighter', new THREE.Vector3(434, 0, -395), -Math.PI / 2, 'CAF-01 TEJAS MK2', { fighterIdx: 0 }],
      ['fighter', new THREE.Vector3(434, 0, -435), -Math.PI / 2, 'CAF-02 RAFALE', { fighterIdx: 1 }],
      ['fighter', new THREE.Vector3(434, 0, -475), -Math.PI / 2, 'CAF-03 SUKHOI-30', { fighterIdx: 2 }],
      ['fighter', new THREE.Vector3(434, 0, -515), -Math.PI / 2, 'CAF-04 MIRAGE-2000', { fighterIdx: 3 }],
      ['fighter', new THREE.Vector3(434, 0, -555), -Math.PI / 2, 'CAF-05 GARUDA', { fighterIdx: 4 }],
    ];
    this.vehicles = specs.map(([t, pos, yaw, name, opts]) => {
      const v = new Vehicle(this.scene, t, pos, yaw, name, opts);
      this._bindVehicleDamageSync(v);
      return v;
    });
  }

  _bindVehicleDamageSync(v) {
    if (!v) return;
    v.onDamageTaken = (veh) => {
      if (!this.mp?.connected) return;
      const vehIdx = this.vehicles.indexOf(veh);
      if (vehIdx < 0) return;
      const isDriver = this.player.vehicle === veh && !this.player.isPassenger;
      if (!isDriver) return;
      this.mp.send({
        type: 'vehicle_damage',
        vehIdx,
        vehicleId: vehIdx,
        hp: veh.hp,
        maxHp: veh.maxHp,
        hitsTaken: veh.hitsTaken,
        blastSeq: veh.blastSeq,
      });
    };
  }

  ensureFifthF1Car() {
    const f1Count = this.vehicles.filter((v) => v.type === 'f1').length;
    if (f1Count >= 5) return;
    const pose = this.map?.f1Loop?.getGridPose?.(4) || { x: 516.8, y: 6.2, z: -186.5, yaw: 0 };
    const extra = new Vehicle(
      this.scene,
      'f1',
      new THREE.Vector3(pose.x, pose.y, pose.z),
      pose.yaw,
      'CHANDIL APEX F1-05',
      { f1Livery: 'f1-02', f1Number: '05', paintColor: 0x1d4ed8 }
    );
    this._bindVehicleDamageSync(extra);
    this.vehicles.push(extra);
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
    const rCouple = document.getElementById('room-mode-couple');
    const rSquad = document.getElementById('room-mode-squad');
    const squadSizeBox = document.getElementById('squad-size-box');
    const sq4 = document.getElementById('squad-size-4');
    const sq5 = document.getElementById('squad-size-5');
    const badgeTag = document.getElementById('lobby-badge-tag');
    const subtitleEl = document.getElementById('lobby-subtitle');
    const roomBox = document.getElementById('room-config-box');
    const roomInp = document.getElementById('room-code-input');
    const pinInp = document.getElementById('room-pin-input');
    const statusEl = document.getElementById('lobby-status');
    const updateLobbyValidation = () => {
      if (!statusEl) return;
      if (this.playMode === 'solo') {
        statusEl.style.color = '#34d399';
        statusEl.textContent = 'Solo + AI Partner mode ready — click ENTER CHANDIL anytime.';
        return;
      }
      const res = this.mp.validateCredentials(roomInp?.value, pinInp?.value);
      if (res.ok) {
        statusEl.style.color = '#34d399';
        statusEl.textContent = this.playMode === 'host'
          ? (this.roomMode === 'squad'
            ? `Ready to host Squad (${this.maxPlayers}P) "${res.roomCode}"! Share Code + PIN.`
            : `Ready to host room "${res.roomCode}"! Share Code + PIN with partner.`)
          : `Ready to join "${res.roomCode}"!`;
      } else {
        statusEl.style.color = '#f87171';
        statusEl.textContent = res.error;
      }
    };
    if (roomInp) roomInp.addEventListener('input', updateLobbyValidation);
    if (pinInp) pinInp.addEventListener('input', updateLobbyValidation);

    const setMode = (m) => {
      this.playMode = m;
      mHost.classList.toggle('active', m === 'host');
      mJoin.classList.toggle('active', m === 'join');
      mSolo.classList.toggle('active', m === 'solo');
      roomBox.classList.toggle('hidden', m === 'solo');
      if (squadSizeBox) squadSizeBox.classList.toggle('hidden', !(this.roomMode === 'squad' && m === 'host'));
      updateLobbyValidation();
    };
    mHost.onclick = () => setMode('host');
    mJoin.onclick = () => setMode('join');
    mSolo.onclick = () => setMode('solo');

    const setRoomMode = (rm) => {
      this.roomMode = rm === 'squad' ? 'squad' : 'couple';
      if (this.roomMode === 'couple') this.maxPlayers = 2;
      else if (this.maxPlayers < 4) this.maxPlayers = 5;
      rCouple?.classList.toggle('active', this.roomMode === 'couple');
      rSquad?.classList.toggle('active', this.roomMode === 'squad');
      mSolo?.classList.toggle('hidden', this.roomMode === 'squad');
      if (this.roomMode === 'squad' && this.playMode === 'solo') setMode('host');
      if (squadSizeBox) squadSizeBox.classList.toggle('hidden', !(this.roomMode === 'squad' && this.playMode === 'host'));
      document.getElementById('house-preview-pill')?.classList.toggle('hidden', this.roomMode !== 'squad');
      if (mHost) mHost.textContent = this.roomMode === 'squad' ? 'Host Squad' : 'Host Room (2P)';
      if (mJoin) mJoin.textContent = this.roomMode === 'squad' ? 'Join Squad' : 'Join Room (2P)';
      if (badgeTag) {
        badgeTag.textContent = this.roomMode === 'squad'
          ? `SQUAD OPEN WORLD • ${this.maxPlayers}P HOST-STAR CO-OP`
          : 'COUPLE OPEN WORLD • PRIVATE 2P CO-OP';
      }
      if (subtitleEl) {
        subtitleEl.textContent = this.roomMode === 'squad'
          ? 'Squad Free Roam (4–5P) — 5 Separate Houses, Real-Time Sync, City, Dam, School & Parks!'
          : 'Couple Free Roam — City, Dam, High School, Theme Park, Water Park & Club Chandil!';
      }
      if (roomInp && (roomInp.value === 'COUPLE05' || roomInp.value === 'SQUAD05')) {
        roomInp.value = this.roomMode === 'squad' ? 'SQUAD05' : 'COUPLE05';
        roomInp.placeholder = this.roomMode === 'squad' ? 'e.g. SQUAD05' : 'e.g. COUPLE05';
      }
      updateLobbyValidation();
    };
    if (rCouple) rCouple.onclick = () => setRoomMode('couple');
    if (rSquad) rSquad.onclick = () => setRoomMode('squad');
    if (sq4) sq4.onclick = () => { this.maxPlayers = 4; sq4.classList.add('active'); sq5?.classList.remove('active'); setRoomMode('squad'); };
    if (sq5) sq5.onclick = () => { this.maxPlayers = 5; sq5.classList.add('active'); sq4?.classList.remove('active'); setRoomMode('squad'); };

    const launchBtn = document.getElementById('btn-launch');
    if (launchBtn) {
      launchBtn.onclick = () => {
        try {
          this._launchFailed = false;
          if (this.playMode !== 'solo') {
            const res = this.mp.validateCredentials(roomInp?.value, pinInp?.value);
            if (!res.ok) {
              if (statusEl) {
                statusEl.style.color = '#f87171';
                statusEl.textContent = res.error;
              }
              return;
            }
          }
          if (statusEl) statusEl.style.color = '#34d399';
          this.startGame();
        } catch (err) {
          this._launchFailed = true;
          console.error('[Chandil] Launch failed:', err, err?.stack || '');
          if (statusEl) {
            statusEl.style.color = '#f87171';
            statusEl.textContent = `Failed to start game: ${err?.message || err}`;
          }
        }
      };
    }

    // Restore ?room= URL param or tab-scoped sessionStorage for non-host refresh recovery
    const saved = this._loadRoomSession();
    const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const urlRoom = urlParams?.get('room');
    if (saved && !saved.isHost) {
      setChar(saved.localChar === 'riya' ? 'riya' : 'jeet');
      const nameInp = document.getElementById('player-name-input');
      if (nameInp && saved.playerName) nameInp.value = saved.playerName;
      setRoomMode(saved.roomMode || 'couple');
      if (saved.roomMode === 'squad' && saved.maxPlayers) {
        this.maxPlayers = Math.max(4, Math.min(5, saved.maxPlayers));
      }
      if (roomInp && saved.roomId) roomInp.value = saved.roomId;
      if (pinInp && saved.pin) pinInp.value = saved.pin;
      setMode('join');
      if (statusEl) statusEl.textContent = `Rejoining room "${saved.roomId}" automatically...`;
      clearTimeout(this._autoRejoinTimer);
      this._autoRejoinTimer = setTimeout(() => {
        if (!this.started) this.startGame({ rejoinSession: saved });
      }, 60);
    } else if (urlRoom && roomInp) {
      const cleanUrlRoom = String(urlRoom).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
      if (cleanUrlRoom.length >= 3) {
        roomInp.value = cleanUrlRoom;
        updateLobbyValidation();
      }
    }
  }

  _loadRoomSession() {
    try {
      if (typeof sessionStorage === 'undefined') return null;
      const raw = sessionStorage.getItem(ROOM_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.roomId || !parsed.pin || !parsed.playerId || !parsed.reconnectToken) return null;
      if (!parsed.lastSavedAt || (Date.now() - parsed.lastSavedAt) > ROOM_SESSION_TTL_MS) {
        sessionStorage.removeItem(ROOM_SESSION_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  _saveRoomSession(extra = {}) {
    if (this.playMode === 'solo') return;
    try {
      if (typeof sessionStorage === 'undefined') return;
      const roomCode = this.mp?.roomCode || (document.getElementById('room-code-input')?.value || '').trim().toUpperCase();
      const pin = this.mp?.pin || (document.getElementById('room-pin-input')?.value || '').trim();
      if (!roomCode || !pin) return;
      const slot = this.mp?.localSlot ?? (this.playMode === 'host' ? 0 : 1);
      const payload = {
        roomId: roomCode,
        pin,
        playerId: this.mp?.playerId || extra.playerId || `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        reconnectToken: this.mp?.reconnectToken || extra.reconnectToken || `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`,
        playerName: this.playerName || '',
        localChar: this.localChar || 'jeet',
        mode: this.playMode,
        roomMode: this.roomMode || 'couple',
        maxPlayers: this.maxPlayers || 2,
        isHost: this.playMode === 'host',
        preferredColor: SLOT_COLORS[slot % SLOT_COLORS.length] || '#ec4899',
        slot,
        carId: this.player?.vehicle ? this.vehicles.indexOf(this.player.vehicle) : null,
        lastSavedAt: Date.now(),
        ...extra,
      };
      sessionStorage.setItem(ROOM_SESSION_KEY, JSON.stringify(payload));
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        const url = new URL(window.location.href);
        if (url.searchParams.get('room') !== roomCode) {
          url.searchParams.set('room', roomCode);
          window.history.replaceState(null, '', url.toString());
        }
      }
    } catch { /* ignore storage errors */ }
  }

  _clearRoomSession() {
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(ROOM_SESSION_KEY);
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        const url = new URL(window.location.href);
        if (url.searchParams.has('room')) {
          url.searchParams.delete('room');
          window.history.replaceState(null, '', url.toString());
        }
      }
    } catch { /* ignore */ }
  }

  _syncVoicePeers() {
    if (!this.voice) return;
    if (this.playMode === 'solo') {
      try { this.voice.closeAllPeers(); } catch (_) {}
      this.hud.updateVoiceHUD({ visible: false, micEnabled: false, micBlocked: false, speakerEnabled: this.voice.speakerEnabled, localSpeaking: false });
      this._refreshRoomRosterUI();
      return;
    }
    if (!this.mp?.connected) {
      try { this.voice.closeAllPeers(); } catch (_) {}
      this.hud.updateVoiceHUD({
        visible: true,
        micEnabled: !!this.voice.micEnabled,
        micBlocked: !!this.voice.micBlocked,
        speakerEnabled: !!this.voice.speakerEnabled,
        localSpeaking: !!this.voice.localSpeaking,
      });
      this._refreshRoomRosterUI();
      return;
    }
    const remoteIds = [];
    if (this.playMode === 'join') remoteIds.push('host');
    for (const [pid, rp] of this.remotePlayers.entries()) {
      if (pid && !rp.reconnecting && pid !== this.mp.getLocalPeerId()) {
        if (!remoteIds.includes(pid)) remoteIds.push(pid);
      }
    }
    this._refreshRoomRosterUI();
    // Run WebRTC voice setup asynchronously AFTER room handshake/HUD update so voice never blocks room join
    setTimeout(() => {
      if (this.playMode === 'solo' || !this.mp?.connected) return;
      try {
        this.voice.syncPeers(remoteIds);
      } catch (_) {}
    }, 0);
  }

  _refreshRoomRosterUI() {
    const inRoom = this.playMode !== 'solo';
    if (!inRoom) {
      this.hud.updateRoomRoster(false, [], {}, false);
      return;
    }
    const isHost = this.playMode === 'host';
    const mySlot = this.mp?.localSlot ?? (isHost ? 0 : 1);
    const myId = this.mp?.getLocalPeerId?.() || 'host';
    const roster = [{
      peerId: myId,
      slot: mySlot,
      name: this.getPlayerDisplayName(),
      color: SLOT_COLORS[mySlot % SLOT_COLORS.length],
      isHost,
      isLocal: true,
      reconnecting: false,
      voice: { micOn: !!this.voice?.micEnabled, speaking: !!this.voice?.localSpeaking },
    }];
    for (const [pid, rp] of this.remotePlayers.entries()) {
      roster.push({
        peerId: pid,
        slot: rp.slot ?? 1,
        name: rp.name || `Player ${(rp.slot ?? 1) + 1}`,
        color: rp.color || SLOT_COLORS[(rp.slot ?? 1) % SLOT_COLORS.length],
        isHost: pid === 'host' || rp.slot === 0,
        isLocal: false,
        reconnecting: !!rp.reconnecting,
      });
    }
    roster.sort((a, b) => a.slot - b.slot);
    const peerStates = {};
    if (this.voice?.peers) {
      for (const [pid, entry] of this.voice.peers.entries()) {
        peerStates[pid] = { micOn: !!entry.remoteMicOn, speaking: !!entry.remoteSpeaking };
      }
    }
    this.hud.updateRoomRoster(true, roster, peerStates, isHost);
  }

  _handleHostClosedRoom(toastMsg = 'Host disconnected — room closed') {
    this._clearRoomSession();
    this.voice?.destroy?.();
    this.f1Race?.onConnectionLost?.();
    for (const pid of [...this.remotePlayers.keys()]) {
      this._removeRemotePlayer(pid);
    }
    this._remoteVehDrivers.clear();
    for (const v of this.vehicles) {
      v.remoteControlled = false;
      v.remoteState = null;
      if (v.driver && v.driver !== this.localChar) v.driver = null;
      v.passenger = null;
    }
    this.partner.remoteActive = false;
    this.partner.vehicleIdx = -1;
    this.partner.isPassenger = false;
    this.playMode = 'solo';
    this.roomMode = 'couple';
    this.mp.destroy({ sendLeave: false });
    this.mp.mode = 'solo';
    this.hud.toggleRomanceMenu(false);
    this.hud.updateVoiceHUD({ visible: false, micEnabled: false, speakerEnabled: true, localSpeaking: false });
    this._refreshRoomRosterUI();
    this.hud.toast(toastMsg, 3600);
  }

  leaveMultiplayerRoom() {
    const wasHost = this.playMode === 'host';
    this.hud.toggleRomanceMenu(false);
    this._clearRoomSession();
    this.voice?.destroy?.();
    this.mp.leaveRoom();
    this.f1Race?.resetToIdle?.({ silent: true });
    for (const pid of [...this.remotePlayers.keys()]) {
      this._removeRemotePlayer(pid);
    }
    this._remoteVehDrivers.clear();
    for (const v of this.vehicles) {
      v.remoteControlled = false;
      v.remoteState = null;
      if (v.driver && v.driver !== this.localChar) v.driver = null;
      v.passenger = null;
    }
    this.partner.remoteActive = false;
    this.partner.vehicleIdx = -1;
    this.partner.isPassenger = false;
    this.playMode = 'solo';
    this.roomMode = 'couple';
    this.hud.updateVoiceHUD({ visible: false, micEnabled: false, speakerEnabled: true, localSpeaking: false });
    this._refreshRoomRosterUI();
    this.hud.toast(wasHost ? 'Host left — room closed for all players.' : 'Left room — Solo mode active.', 3200);
  }

  startGame({ rejoinSession = null } = {}) {
    if (this.started) return;
    this.sound.init();
    this.sound.warmUpSpeech();
    try { this.voice?.unlockFromGesture?.(); } catch (_) {}
    this.sound.setDJTrackChangeListener((track, idx) => {
      this.map.djClub?.setDJTrackTitle(track.number, track.title);
      if (this._activeDJVenue === 'club') this.hud.updateDJMenuActive(idx, this.sound.djPlaylist);
    });
    this.sound.setWaterParkTrackChangeListener((track, idx) => {
      this.map.waterPark?.setDJTrackTitle(track.number, track.title);
      if (this._activeDJVenue === 'waterpark') this.hud.updateDJMenuActive(idx, this.sound.wpPlaylist);
    });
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
      toneMappingExposure: Number(this.renderer.toneMappingExposure.toFixed(2)),
      fogDensity: this.scene.fog?.density ?? 0,
      shadowMapSize: this.sky?.sunLight?.shadow?.mapSize?.x ?? 0,
      shadowBias: this.sky?.sunLight?.shadow?.bias ?? 0,
      shadowNormalBias: this.sky?.sunLight?.shadow?.normalBias ?? 0,
      postFX: this.lighting.getPostFXDebugState?.() || null,
      renderStats: this.lighting.getSceneRenderStats?.() || {
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        programs: this.renderer.info.programs?.length || 0,
        geometries: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
      },
      trees: this.map.environmentProps?.treeCount ?? 0,
      rocks: this.map.environmentProps?.rockCount ?? 0,
      mixamo: this.npcs?.getMixamoDebugState?.() || null,
      playAnimation: (name, fade = 0.22) => this.npcs?.playAnimation?.(name, fade),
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
      flightMeshDump: (idx = 0) => this.map.airportTraffic?.getFlightMeshDump?.(idx) || [],
      partnerPos: { x: Number(this.partner.pos.x.toFixed(2)), y: Number(this.partner.pos.y.toFixed(2)), z: Number(this.partner.pos.z.toFixed(2)) },
      partnerRemote: !!this.partner.remoteActive,
      partnerFollow: this.partner.followMode,
      partnerAIState: this.partner.aiState,
      mpConnected: !!this.mp.connected,
      mpPingMs: this.mp.pingMs,
      waypointName: this.hud.waypointName || null,
      hasWaypoint: !!this.hud.waypointPos,
      forwardHoldTime: Number(this.forwardHoldTime.toFixed(2)),
      hp: this.player.hp,
      cash: this.player.cash,
      location: this.map.getLocationName(this.player.pos.x, this.player.pos.z, this.player.pos.y),
      wanted: this.player.wanted,
      inputBoost: !!this.inputController?.getMovementInput?.(false)?.boost,
      vehicle: this.player.vehicle ? {
        name: this.player.vehicle.name,
        type: this.player.vehicle.type,
        speed: Number(this.player.vehicle.speed.toFixed(2)),
        sirenOn: this.player.vehicle.sirenOn,
        isBoosting: !!this.player.vehicle.isBoosting,
        boostIntensity: Number((this.player.vehicle.boostIntensity || 0).toFixed(3)),
        boostMeter: Number((this.player.vehicle.boostMeter ?? 100).toFixed(1)),
      } : null,
      sound: this.sound.getDebugState(),
      djClubFX: this.map.djClub?.getFXDebugState?.() || null,
      waterPark: this.map.waterPark?.getDebugState?.() || null,
      wpMusic: {
        playing: !!this.sound.wpPlaying,
        gain: Number((this.sound.wpMusicGain || 0).toFixed(3)),
        trackNumber: (this.sound.wpTrackIndex || 0) + 1,
        trackCount: this.sound.wpPlaylist?.length || 0,
      },
      amusementPark: this.map.amusementPark?.getDebugState?.() || null,
      ridingWaterSlide: this.player.waterSlideState ? this.player.waterSlideState.slide.id : null,
      ridingWaterTube: this.player.waterTubeState ? this.player.waterTubeState.tubeIdx : null,
      ridingAmusementRide: this.player.amusementRideState ? this.player.amusementRideState.id : null,
      amusementCamMode: this.player.amusementCamMode || 'chase',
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
    window.__chandilPerf = () => this.lighting.getPerfStats();
    window.__chandilProfile = () => {
      const resolveTopName = (obj, topIdx) => {
        if (obj === this.map?.ramMandir?.root) return 'RamMandir';
        if (obj === this.map?.djClub?.root) return 'DJClub';
        if (obj === this.map?.djClub?.intRoot) return 'DJClubInterior';
        if (obj === this.map?.waterPark?.root) return 'WaterPark';
        if (obj === this.map?.amusementPark?.root) return 'AmusementPark';
        if (obj === this.map?.schoolCampus?.root) return 'SchoolCampus';
        if (obj.userData?.vehicleType) return `Vehicle:${obj.userData.vehicleType}`;
        if (obj.isVehicleRoot) return 'Vehicle';
        if (obj.name) return obj.name;
        if (obj.isInstancedMesh) return 'Direct:InstancedMesh';
        if (obj.isSkinnedMesh) return 'Direct:SkinnedMesh';
        if (obj.isMesh) return 'Direct:Mesh';
        return `${obj.type || 'Group'}#${topIdx}`;
      };
      const groupStats = new Map();
      const seenMats = new Map();
      const matByType = {};
      const matFeatures = {
        onBeforeCompile: 0,
        bumpMap: 0,
        normalMap: 0,
        roughnessMap: 0,
        transparent: 0,
        DoubleSide: 0,
      };
      let visibleMeshes = 0;
      let hiddenMeshes = 0;
      let instancedMeshes = 0;
      let visibleInstancedMeshes = 0;
      let matrixAutoFalse = 0;
      let matrixAutoTrue = 0;

      const walk = (obj, effVisible, groupName, namedAncestor) => {
        const curVisible = effVisible && obj.visible !== false;
        const curNamed = obj.name || namedAncestor;
        if (obj.isMesh) {
          if (obj.matrixAutoUpdate) matrixAutoTrue++;
          else matrixAutoFalse++;
          if (curVisible) visibleMeshes++;
          else hiddenMeshes++;
          if (obj.isInstancedMesh) {
            instancedMeshes++;
            if (curVisible) visibleInstancedMeshes++;
          }
          if (curVisible) {
            const g = obj.geometry;
            let tris = g ? (g.index ? g.index.count / 3 : (g.attributes?.position?.count || 0) / 3) : 0;
            if (obj.isInstancedMesh) tris *= obj.count;
            const bucketKey = curNamed || groupName;
            let entry = groupStats.get(bucketKey);
            if (!entry) {
              entry = { name: bucketKey, meshCount: 0, instancedCount: 0, triangleCount: 0, shadowCasters: 0 };
              groupStats.set(bucketKey, entry);
            }
            entry.meshCount++;
            if (obj.isInstancedMesh) entry.instancedCount++;
            entry.triangleCount += Math.round(tris);
            if (obj.castShadow) entry.shadowCasters++;
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let i = 0; i < mats.length; i++) {
            const m = mats[i];
            if (!m || seenMats.has(m.uuid)) continue;
            seenMats.set(m.uuid, m);
            const ctorName = m.constructor?.name || m.type || 'Unknown';
            matByType[ctorName] = (matByType[ctorName] || 0) + 1;
            if (typeof m.onBeforeCompile === 'function' && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) {
              matFeatures.onBeforeCompile++;
            }
            if (m.bumpMap) matFeatures.bumpMap++;
            if (m.normalMap) matFeatures.normalMap++;
            if (m.roughnessMap) matFeatures.roughnessMap++;
            if (m.transparent) matFeatures.transparent++;
            if (m.side === THREE.DoubleSide) matFeatures.DoubleSide++;
          }
        }
        const ch = obj.children;
        for (let i = 0; i < ch.length; i++) walk(ch[i], curVisible, groupName, curNamed);
      };

      const topChildren = this.scene.children;
      for (let i = 0; i < topChildren.length; i++) {
        const child = topChildren[i];
        const gName = resolveTopName(child, i);
        walk(child, this.scene.visible !== false, gName, child.name || null);
      }

      const top15Groups = [...groupStats.values()]
        .sort((a, b) => b.meshCount - a.meshCount)
        .slice(0, 15);

      const rawPrograms = this.renderer?.info?.programs || [];
      const compactProgKey = (str) => {
        const clean = str.replace(/\s+/g, ' ').trim();
        const parts = clean.split(',').filter((tok) => tok && tok !== 'false');
        return (parts.length ? parts.join(',') : clean).slice(0, 180);
      };
      const progSigMap = new Map();
      for (let i = 0; i < rawPrograms.length; i++) {
        const p = rawPrograms[i];
        const keyStr = String(p?.cacheKey || p?.name || 'unknown');
        const cur = progSigMap.get(keyStr) || { signature: compactProgKey(keyStr), count: 0, usedTimes: 0 };
        cur.count++;
        cur.usedTimes += Number(p?.usedTimes || 0);
        progSigMap.set(keyStr, cur);
      }
      const top10ProgramSignatures = [...progSigMap.values()]
        .sort((a, b) => (b.usedTimes - a.usedTimes) || (b.count - a.count))
        .slice(0, 10);

      return {
        top15Groups,
        materials: {
          uniqueCount: seenMats.size,
          byType: matByType,
          features: matFeatures,
        },
        meshes: {
          visible: visibleMeshes,
          hidden: hiddenMeshes,
          total: visibleMeshes + hiddenMeshes,
          instancedTotal: instancedMeshes,
          instancedVisible: visibleInstancedMeshes,
          matrixAutoFalse,
          matrixAutoTrue,
        },
        programs: {
          count: rawPrograms.length,
          top10UniqueSignatures: top10ProgramSignatures,
        },
      };
    };
    window.__chandilTeleport = (x, z, yaw = 0, camYaw = Math.PI, camPitch = 0.16, camDist = 6.5, hintY = null) => {
      if (this.hud.isF1ResultsOpen?.()) this.f1Race?.dismissResultsToFreeDrive?.();
      this.player.sittingSpot = null;
      this.player.waterSlideState = null;
      this.player.waterTubeState = null;
      this.player.amusementRideState = null;
      this.map.amusementPark?.onPlayerExitedRide?.('coaster');
      this.hud.updateAmusementRideHUD?.(null);
      this.camera.up.set(0, 1, 0);
      const f1DeckY = this.map.f1Loop?.getSurfaceHeight?.(x, z, 28.0) ?? -1;
      const useHintY = hintY !== null ? hintY : (f1DeckY >= 0 ? f1DeckY + 1.5 : (z < -180 ? 22.0 : 5.0));
      let tx = x;
      let tz = z;
      let y = this.map.getSurfaceHeight(tx, tz, useHintY);
      const activeVeh = this.player.vehicle;
      const isGroundDrivable = Boolean(
        activeVeh &&
        !this.player.isPassenger &&
        activeVeh.type !== 'boat' &&
        activeVeh.type !== 'plane' &&
        activeVeh.type !== 'jet' &&
        activeVeh.type !== 'heli' &&
        !this.map.isInsideInterior?.(tx, tz) &&
        (!this.map.isOnDrivableSurface || this.map.isOnDrivableSurface(tx, tz, y) || f1DeckY >= 0)
      );
      if (activeVeh) {
        if (isGroundDrivable) {
          activeVeh.group.position.set(tx, y, tz);
          activeVeh.group.rotation.set(0, yaw, 0);
          activeVeh.speed = 0;
          activeVeh.longVel = 0;
          activeVeh.steer = 0;
          activeVeh.vy = 0;
          this.map.resolveHorizontalCollision(activeVeh.group.position, activeVeh.radius || 1.2, y);
          tx = activeVeh.group.position.x;
          tz = activeVeh.group.position.z;
          y = this.map.getSurfaceHeight(tx, tz, useHintY);
          activeVeh.group.position.y = y;
        } else if (this.physics?.toggleVehicle) {
          this.physics.toggleVehicle();
        } else {
          this.player.vehicle = null;
          this.player.isPassenger = false;
          this.player.rig?.setF1Suit?.(null);
          this.hud.updateVehicleHUD(null);
        }
      }
      this.player.pos.set(tx, y, tz);
      this.player.yaw = yaw;
      this.camYaw = camYaw;
      this.camPitch = camPitch;
      this.camDist = camDist;
      this.player.vy = 0;
      this.player.onGround = true;
      this.player.inWater = false;
      this.player.rig.group.position.copy(this.player.pos);
      this.player.rig.group.rotation.set(0, yaw, 0);
      this._camFocus?.set(tx, y + 1.35, tz);
      this.updateCamera?.(1.0);
      return { x: tx, y, z: tz };
    };

    const rawName = (document.getElementById('player-name-input')?.value || '').trim().slice(0, 18);
    this.playerName = rawName;
    this.partnerCustomName = '';

    const partnerChar = this.localChar === 'jeet' ? 'riya' : 'jeet';
    this.player.rig = new CharacterRig(this.localChar, this.getPlayerDisplayName(), true);
    this.partner.rig = new CharacterRig(partnerChar, this.getPartnerDisplayName(), false);
    this.partner.rig.setLabelVisible(true);
    this.partner.rig.setCastShadow(true);

    if (this.roomMode === 'squad' && this.playMode === 'host') {
      const h0 = this.map.playerHouses?.[0];
      if (h0) {
        this.player.pos.copy(h0.spawn);
        this.player.yaw = h0.yaw;
        this.camYaw = -1.72;
      } else {
        this.player.pos.set(-56.0, 0, -10.8);
        this.player.yaw = 1.48;
        this.camYaw = -1.72;
      }
      this.camPitch = 0.16;
      this.camDist = 5.6;
      this.partner.pos.set(76, 4.4, -36);
      this.map.setHouseOwnerName?.(0, this.getPlayerDisplayName());
    } else if (this.localChar === 'jeet') {
      this.player.pos.set(-56.0, 0, -10.8);
      this.player.yaw = 1.48;
      this.camYaw = -1.72;
      this.camPitch = 0.16;
      this.camDist = 5.6;
      this.partner.pos.set(76, 4.4, -36); // Partner stays at Upper Villa until co-op join / Follow [B]
    } else {
      this.player.pos.set(76, 4.4, -36);
      this.player.yaw = Math.PI - 0.35;
      this.camYaw = -0.35;
      this.camPitch = 0.16;
      this.camDist = 5.4;
      this.partner.pos.set(-56.0, 0, -10.8); // Partner stays at West Villa until co-op join / Follow [B]
    }
    this.partner.targetPos.copy(this.partner.pos);

    this.scene.add(this.player.rig.group);
    this.scene.add(this.partner.rig.group);

    const roomCode = (document.getElementById('room-code-input')?.value || (this.roomMode === 'squad' ? 'SQUAD05' : 'COUPLE05')).trim().toUpperCase();
    const pin = (document.getElementById('room-pin-input')?.value || '0505').trim();
    this.hud.setPartnerFollowUI(this.partner.followMode, false);
    this.hud.bindVoiceCallbacks({
      onToggleMic: () => this.voice?.toggleMic?.(),
      onToggleSpeaker: () => this.voice?.toggleSpeaker?.(),
      onLeaveRoom: () => this.leaveMultiplayerRoom(),
    });

    this.mp.start(
      {
        mode: this.playMode,
        roomMode: this.roomMode,
        maxPlayers: this.maxPlayers,
        roomCode,
        pin,
        localChar: this.localChar,
        playerName: this.getPlayerDisplayName(),
        playerId: rejoinSession?.playerId || null,
        reconnectToken: rejoinSession?.reconnectToken || null,
        isRejoin: !!rejoinSession,
      },
      (status, text) => {
        if (!this.started) {
          const lobbySt = document.getElementById('lobby-status');
          if (lobbySt && (!this._launchFailed || status === 'error')) {
            lobbySt.style.color = status === 'error' ? '#f87171' : '#34d399';
            lobbySt.textContent = text;
          }
        }
        if (status === 'host_closed') {
          this._handleHostClosedRoom(text || 'Host disconnected — room closed');
          return;
        }
        if (status === 'offline' || status === 'error') {
          this.f1Race?.onConnectionLost?.();
          this.partner.remoteActive = false;
          this.partner.vehicleIdx = -1;
          this.partner.isPassenger = false;
          for (const v of this.vehicles) v.remoteControlled = false;
          this.hud.setPartnerFollowUI(this.partner.followMode, false);
          this._syncVoicePeers();
        } else if (status === 'online') {
          this.maxPlayers = this.mp.maxPlayers || this.maxPlayers;
          this.roomMode = this.mp.roomMode || this.roomMode;
          this.hud.setPartnerFollowUI(this.partner.followMode, true);
          this._saveRoomSession();
          this._syncVoicePeers();
        } else if (status === 'waiting') {
          this._syncVoicePeers();
        }
        this._lastCoopStatus = status;
        this._lastCoopText = text;
        this.hud.toast(text);
        this._updatePhoneCoopInfo(status, text);
      },
      (msg) => this.handleNetworkMessage(msg)
    );
    if (this.playMode !== 'solo' && this.mp.lastStatus !== 'error') {
      this._saveRoomSession({
        playerId: rejoinSession?.playerId || this.mp.playerId,
        reconnectToken: rejoinSession?.reconnectToken || this.mp.reconnectToken,
      });
    } else if (this.playMode === 'solo') {
      this._clearRoomSession();
    }
    this._refreshRoomRosterUI();

    this.syncObjectiveUI();
    this.refreshPhoneUI();
    // Run frame-0 distance culling & traffic/zone visibility BEFORE warmup so Spawn renders cleanly
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const dSq = this.player.pos.distanceToSquared(v.group.position);
      const maxDSq = (v.type === 'plane' || v.type === 'jet' || v.type === 'heli') ? 150 * 150 : 80 * 80;
      v.setLOD(dSq <= maxDSq, dSq <= 18 * 18);
    }
    this.map.train?.update?.(0, this.player.pos, null, null, null);
    this.map.airportTraffic?.update?.(0.016, this.player.pos, null, null);
    this.map.schoolCampus?.update?.(0.016, this.sky.timeHours, this.player.pos, null, null);
    this.npcs?.update?.(0.016, this.sky.isNight(), false, this.player.pos, this.vehicles);
    this.map.update?.(0, this.player.pos, null, null, null);
    this.player.rig.group.position.copy(this.player.pos);
    this.player.rig.group.rotation.y = this.player.yaw;
    this.updateCamera?.(1.0);
    if (this._camTarget) this.camera.position.copy(this._camTarget);
    if (this._camFocus) this.camera.lookAt(this._camFocus);
    this.onResize();
    try {
      this.lighting.precompile(this.camera);
      this.lighting.render(this.camera);
    } catch (e) {
      console.warn('[Chandil] Shader precompile skipped:', e);
    }
    this.hud.drawMinimap?.(this.player.pos, this.player.yaw, this.partner.pos, this.map.zones, this.npcs.npcs, this.player.wanted, this.map.train);
    this.hud.showHUD();
    this.started = true;
    this.hud.toast(`Welcome to Chandil, ${this.getPlayerDisplayName()}!`);
  }

  getPlayerDisplayName() {
    if (this.playerName && this.playerName.trim()) return this.playerName.trim();
    return this.localChar === 'riya' ? 'Female Partner' : 'Male Partner';
  }

  getPartnerDisplayName() {
    if (this.partnerCustomName && this.partnerCustomName.trim()) return this.partnerCustomName.trim();
    return this.localChar === 'riya' ? 'Male Partner' : 'Female Partner';
  }

  _upsertRemotePlayer(peerId, slot = 1, char = 'riya', name = '') {
    if (!peerId || peerId === 'host' && this.playMode === 'host') return null;
    let rp = this.remotePlayers.get(peerId);
    const color = SLOT_COLORS[slot % SLOT_COLORS.length] || '#ec4899';
    const dispName = name || (this.roomMode === 'couple' ? this.getPartnerDisplayName() : `Player ${slot + 1}`);
    if (!rp) {
      const rig = new CharacterRig(char || 'riya', dispName, false);
      rig.setLabelVisible(true);
      const house = this.map.playerHouses?.[slot];
      const spawnPos = house ? house.spawn.clone() : new THREE.Vector3(74.5, 0, -21.5);
      rig.group.position.copy(spawnPos);
      this.scene.add(rig.group);
      const nowMs = performance.now();
      rp = {
        peerId,
        slot,
        char,
        name: dispName,
        color,
        rig,
        pos: spawnPos.clone(),
        targetPos: spawnPos.clone(),
        yaw: house ? house.yaw : 0,
        targetYaw: house ? house.yaw : 0,
        anim: 'idle',
        vehicleIdx: -1,
        isPassenger: false,
        reconnecting: false,
        pvx: 0,
        pvz: 0,
        pvy: 0,
        pkd: 0,
        _motionCtx: {
          horizSpeed: 0,
          accelFwd: 0,
          vy: 0,
          onGround: true,
          footDeltaL: 0,
          footDeltaR: 0,
          lookYaw: 0,
          lookPitch: 0,
          dropImpact: 0.45,
          stopStepActive: false,
          knockdownProgress: 0,
          kdSide: 0.35,
          onFootPlant: null,
        },
        posBuf: [
          { t: nowMs, x: spawnPos.x, y: spawnPos.y, z: spawnPos.z, yaw: house ? house.yaw : 0 },
          { t: nowMs, x: spawnPos.x, y: spawnPos.y, z: spawnPos.z, yaw: house ? house.yaw : 0 },
          { t: nowMs, x: spawnPos.x, y: spawnPos.y, z: spawnPos.z, yaw: house ? house.yaw : 0 },
          { t: nowMs, x: spawnPos.x, y: spawnPos.y, z: spawnPos.z, yaw: house ? house.yaw : 0 },
        ],
        posHead: 0,
        posCount: 1,
      };
      this.remotePlayers.set(peerId, rp);
    } else {
      rp.slot = slot;
      rp.color = color;
      rp.reconnecting = false;
      if (name && rp.name !== name) {
        rp.name = name;
        rp.rig?.setLabelText?.(name);
      }
    }
    this.map.setHouseOwnerName?.(slot, dispName);
    return rp;
  }

  _removeRemotePlayer(peerId) {
    const rp = this.remotePlayers.get(peerId);
    if (!rp) return;
    rp.rig?.dispose?.();
    if (rp.rig?.group) this.scene.remove(rp.rig.group);
    if (rp.vehicleIdx >= 0 && this.vehicles[rp.vehicleIdx]) {
      const v = this.vehicles[rp.vehicleIdx];
      if (!rp.isPassenger) {
        v.remoteControlled = false;
        v.remoteState = null;
        v.driver = null;
      }
    }
    this.remotePlayers.delete(peerId);
  }

  _applyRemoteStateEntry(st) {
    const pid = st.peerId || 'partner';
    if (this.playMode === 'join' && st.slot === this.mp.localSlot) return;
    const rp = this._upsertRemotePlayer(pid, st.slot ?? 1, st.char || 'riya', st.name || '');
    const nowMs = performance.now();
    if (rp) {
      rp.targetPos.set(st.x, st.y, st.z);
      rp.targetYaw = st.yaw;
      rp.anim = st.anim || 'idle';
      rp.vehicleIdx = st.vehIdx;
      rp.isPassenger = !!st.isPass;
      rp.pvx = st.pvx ?? 0;
      rp.pvz = st.pvz ?? 0;
      rp.pvy = st.pvy ?? 0;
      rp.pkd = st.pkd ?? 0;
      rp.posHead = (rp.posHead + 1) % 4;
      const bSlot = rp.posBuf[rp.posHead];
      bSlot.t = nowMs;
      bSlot.x = st.x;
      bSlot.y = st.y;
      bSlot.z = st.z;
      bSlot.yaw = st.yaw;
      if (rp.posCount < 4) rp.posCount += 1;
    }
    // Keep Couple 2P partner object synced so Together [R] & Phone chat work seamlessly
    if (this.roomMode === 'couple' || this.remotePlayers.size === 1) {
      this.partner.remoteActive = true;
      this.partner.targetPos.set(st.x, st.y, st.z);
      this.partner.targetYaw = st.yaw;
      this.partner.anim = st.anim || 'idle';
      this.partner.vehicleIdx = st.vehIdx;
      this.partner.isPassenger = !!st.isPass;
    }
    if (st.vehIdx >= 0 && !st.isPass && this.vehicles[st.vehIdx]) {
      const v = this.vehicles[st.vehIdx];
      v.remoteControlled = true;
      this._remoteVehDrivers.set(st.vehIdx, pid);
      if (!(this.f1Race?.isGridLocked?.() && this.f1Race.isCarInActiveRace(st.vehIdx))) {
        v.applyRemoteSnapshot(
          st.vx, st.vy, st.vz, st.vyaw,
          st.vrx || 0, st.vrz || 0, st.vspd || 0,
          !!st.vsiren, nowMs, !!st.vboost,
          st.vsteer || 0, !!st.vbrk, st.vhp ?? null, !!st.vdrs
        );
      }
    }
  }

  _updatePhoneCoopInfo(status = this._lastCoopStatus || this.mp?.lastStatus || 'offline', text = this._lastCoopText || this.mp?.lastStatusText || 'OFFLINE') {
    const coopInfo = document.getElementById('phone-coop-info');
    if (!coopInfo) return;
    coopInfo.innerHTML = '';
    const c1 = document.createElement('div');
    c1.className = 'story-card active';
    const dYou = document.createElement('div');
    dYou.style.cssText = 'color:#d6a44e;font-weight:700;margin-bottom:4px;';
    const maxP = this.mp?.maxPlayers || this.maxPlayers || 2;
    dYou.textContent = this.roomMode === 'squad'
      ? `You: ${this.getPlayerDisplayName()} • Squad (${this.mp.getPeerCount()}/${maxP})`
      : `You: ${this.getPlayerDisplayName()} • Partner: ${this.getPartnerDisplayName()}`;
    c1.appendChild(dYou);
    const strong1 = document.createElement('strong');
    strong1.textContent = `Private Room: ${this.mp.roomCode || 'SOLO'}`;
    const dPin = document.createElement('div');
    dPin.style.cssText = 'color:#a4adb6;margin-top:4px;';
    dPin.textContent = `Secret PIN: ${this.mp.pin || '-'}`;
    const dStat = document.createElement('div');
    dStat.style.cssText = `color:${status === 'error' ? '#f87171' : '#d6a44e'};margin-top:4px;`;
    dStat.textContent = `Status: ${text}`;
    c1.append(strong1, dPin, dStat);

    const c2 = document.createElement('div');
    c2.className = 'story-card';
    c2.innerHTML = '<strong>Free Cloudflare Hosting</strong><div style="color:#a4adb6;margin-top:4px;">Share your Cloudflare Pages URL + same Room Code & PIN with your squad to play together anywhere.</div>';
    coopInfo.append(c1, c2);
  }

  _buildWorldSnapshot() {
    this._worldSnapshotSeq += 1;
    const roomPlayers = [{
      peerId: 'host',
      slot: 0,
      name: this.getPlayerDisplayName(),
      char: this.localChar,
      vehIdx: this.player.vehicle ? this.vehicles.indexOf(this.player.vehicle) : -1,
      isPass: !!this.player.isPassenger,
    }];
    for (const [pid, rp] of this.remotePlayers.entries()) {
      roomPlayers.push({
        peerId: pid,
        slot: rp.slot,
        name: rp.name,
        char: rp.char,
        vehIdx: rp.vehicleIdx,
        isPass: rp.isPassenger,
        reconnecting: !!rp.reconnecting,
      });
    }
    return {
      type: 'world_snapshot',
      seq: this._worldSnapshotSeq,
      hostId: this.mp?.playerId || 'host',
      roomMode: this.roomMode,
      maxPlayers: this.maxPlayers,
      dayMode: this.sky.getDayNight(),
      oyoBooked: this.story.oyoBooked,
      principalOpen: !!this.map.schoolCampus?.principalEntryGranted,
      djTrack: this.sound.djTrackIndex,
      wpDjTrack: this.sound.wpTrackIndex,
      syncedTime: this.mp.getServerNowMs(),
      roomPlayers,
      f1Race: this.f1Race?.getSnapshotState?.() || null,
      vehicles: this.vehicles.map((v, idx) => ({
        idx,
        hp: Number.isFinite(v.hp) ? v.hp : 100,
        maxHp: Number.isFinite(v.maxHp) ? v.maxHp : 150,
        hitsTaken: v.hitsTaken || 0,
        destroyed: !!v.destroyed,
        x: Number((Number.isFinite(v.group.position.x) ? v.group.position.x : 0).toFixed(2)),
        y: Number((Number.isFinite(v.group.position.y) ? v.group.position.y : 0).toFixed(2)),
        z: Number((Number.isFinite(v.group.position.z) ? v.group.position.z : 0).toFixed(2)),
        yaw: Number((Number.isFinite(v.group.rotation.y) ? v.group.rotation.y : 0).toFixed(3)),
      })),
    };
  }

  handleNetworkMessage(msg) {
    if (msg?.type === 'HOST_DISCONNECTED_CLOSE') {
      this._handleHostClosedRoom('Host disconnected — room closed');
      return;
    }
    if (typeof msg?.type === 'string' && msg.type.startsWith('VOICE_')) {
      this.voice?.handleMessage?.(msg);
      return;
    }
    if (this.f1Race?.handleMessage?.(msg)) return;
    if (msg.type === 'welcome' || msg.type === 'ROOM_REJOIN_ACK') {
      if (msg.maxPlayers) this.maxPlayers = msg.maxPlayers;
      if (msg.roomMode) this.roomMode = msg.roomMode;
      const h = this.map.playerHouses?.[msg.slot];
      if (!msg.rejoined && h && (this.roomMode === 'squad' || msg.slot >= 2)) {
        this.player.pos.copy(h.spawn);
        this.player.yaw = h.yaw;
        this.player.rig.group.position.copy(this.player.pos);
        this.player.rig.group.rotation.y = this.player.yaw;
        this.updateCamera?.(1.0);
        if (this._camTarget) this.camera.position.copy(this._camTarget);
      }
      this.map.setHouseOwnerName?.(msg.slot, this.getPlayerDisplayName());
      if (Array.isArray(msg.peers)) {
        for (const p of msg.peers) {
          if (p.slot !== msg.slot) this._upsertRemotePlayer(p.peerId, p.slot, p.char, p.name);
        }
      }
      this._saveRoomSession({ slot: msg.slot });
      this._syncVoicePeers();
      this._updatePhoneCoopInfo();
      this.hud.toast(msg.rejoined
        ? `Reconnected seamlessly to Slot P${(msg.slot ?? 1) + 1}!`
        : `Joined Slot P${(msg.slot ?? 1) + 1}${h ? ` — ${h.name}` : ''}!`);
      return;
    }
    if (msg.type === 'peer_join') {
      if (msg.maxPlayers) this.maxPlayers = msg.maxPlayers;
      this._upsertRemotePlayer(msg.peerId, msg.slot, msg.char, msg.name);
      this._syncVoicePeers();
      this._updatePhoneCoopInfo();
      this.hud.toast(`${msg.name || `Player ${msg.slot + 1}`} joined the world!`);
      return;
    }
    if (msg.type === 'peer_replace') {
      if (msg.maxPlayers) this.maxPlayers = msg.maxPlayers;
      if (msg.oldPeerId && msg.oldPeerId !== msg.peerId) {
        this._removeRemotePlayer(msg.oldPeerId);
        for (const [vIdx, owner] of this._remoteVehDrivers.entries()) {
          if (owner === msg.oldPeerId) this._remoteVehDrivers.set(vIdx, msg.peerId);
        }
      }
      this._upsertRemotePlayer(msg.peerId, msg.slot, msg.char, msg.name);
      this.voice?.replacePeer?.(msg.oldPeerId, msg.peerId);
      this._syncVoicePeers();
      this._updatePhoneCoopInfo();
      this.hud.toast(`${msg.name || `Player ${(msg.slot ?? 1) + 1}`} reconnected!`);
      return;
    }
    if (msg.type === 'peer_reconnecting') {
      const rp = this.remotePlayers.get(msg.peerId);
      if (rp) rp.reconnecting = true;
      this.voice?.removePeer?.(msg.peerId);
      this._refreshRoomRosterUI();
      this.hud.toast(`${msg.name || `Player ${(msg.slot ?? 1) + 1}`} refreshing / reconnecting...`, 2200);
      return;
    }
    if (msg.type === 'peer_leave') {
      const rp = this.remotePlayers.get(msg.peerId);
      const leftName = rp?.name || `Player ${(msg.slot ?? 1) + 1}`;
      this.f1Race?.onPeerLeave?.(msg.peerId);
      this._removeRemotePlayer(msg.peerId);
      for (const [vIdx, owner] of this._remoteVehDrivers.entries()) {
        if (owner === msg.peerId) {
          this._remoteVehDrivers.delete(vIdx);
          if (this.vehicles[vIdx]) {
            this.vehicles[vIdx].remoteControlled = false;
            this.vehicles[vIdx].remoteState = null;
          }
        }
      }
      if (this.remotePlayers.size === 0) this.partner.remoteActive = false;
      this._syncVoicePeers();
      this._updatePhoneCoopInfo();
      this.hud.toast(`${leftName} left the room.`);
      return;
    }
    if (msg.type === 'hello' || msg.type === 'ROOM_REJOIN') {
      const isRejoin = msg.type === 'ROOM_REJOIN';
      if (msg.replacedOldPid && msg.replacedOldPid !== msg.peerId) {
        this._removeRemotePlayer(msg.replacedOldPid);
        for (const [vIdx, owner] of this._remoteVehDrivers.entries()) {
          if (owner === msg.replacedOldPid) this._remoteVehDrivers.set(vIdx, msg.peerId);
        }
        this.voice?.replacePeer?.(msg.replacedOldPid, msg.peerId);
      }
      const slot = msg.slot ?? 1;
      const rp = this._upsertRemotePlayer(msg.peerId || 'partner', slot, msg.char, msg.name);
      if (this.roomMode === 'couple') {
        this.partner.remoteActive = true;
        if (msg.name && String(msg.name).trim()) {
          this.partnerCustomName = String(msg.name).trim().slice(0, 18);
          this.partner.rig?.setLabelText?.(this.partnerCustomName);
          this.refreshPhoneUI();
        }
      }
      this._syncVoicePeers();
      this._updatePhoneCoopInfo();
      this.hud.toast(isRejoin
        ? `${rp?.name || 'Teammate'} reconnected!`
        : `${rp?.name || 'Partner'} joined your Chandil world!`);
      if (this.playMode === 'host') {
        const snap = this._buildWorldSnapshot();
        if (msg.peerId) this.mp.sendToPeer(msg.peerId, snap);
        else this.mp.send(snap);
      }
    } else if (msg.type === 'world_snapshot' || msg.type === 'sync_world') {
      if (msg.maxPlayers) {
        this.maxPlayers = msg.maxPlayers;
        this.mp.maxPlayers = msg.maxPlayers;
      }
      if (msg.roomMode) {
        this.roomMode = msg.roomMode;
        this.mp.roomMode = msg.roomMode;
      }
      const dm = msg.dayMode || 'day';
      if (this.sky.getDayNight() !== dm) {
        this.sky.setDayNight(dm);
        this.sky.update(0, this.player.pos, this.player.inWater);
        this.hud.setDayNightActive(dm);
      }
      this.story.oyoBooked = !!msg.oyoBooked;
      if (msg.principalOpen) this.map.schoolCampus?.grantPrincipalEntry?.();
      if (typeof msg.djTrack === 'number' && msg.djTrack >= 0 && msg.djTrack !== this.sound.djTrackIndex) this.sound.playDJTrack(msg.djTrack);
      if (typeof msg.wpDjTrack === 'number' && msg.wpDjTrack >= 0 && msg.wpDjTrack !== this.sound.wpTrackIndex) this.sound.playWaterParkTrack(msg.wpDjTrack);
      if (msg.f1Race) {
        this.f1Race?.applySnapshotState?.(msg.f1Race);
      }
      if (Array.isArray(msg.vehicles)) {
        for (const vs of msg.vehicles) {
          const v = this.vehicles[vs.idx];
          if (!v) continue;
          if (this.player.vehicle !== v || this.player.isPassenger) {
            v.hp = vs.hp;
            v.maxHp = vs.maxHp || v.maxHp;
            v.hitsTaken = vs.hitsTaken ?? v.hitsTaken;
            v.destroyed = !!vs.destroyed;
            if (!v.remoteControlled && v.driver === null) {
              v.group.position.set(vs.x, vs.y, vs.z);
              v.group.rotation.y = vs.yaw;
            }
          }
        }
      }
      if (Array.isArray(msg.roomPlayers)) {
        let activeCount = 0;
        for (const rpInfo of msg.roomPlayers) {
          if (!rpInfo.reconnecting) activeCount += 1;
          if (!rpInfo.peerId || rpInfo.slot === this.mp.localSlot) continue;
          const rp = this._upsertRemotePlayer(rpInfo.peerId, rpInfo.slot, rpInfo.char, rpInfo.name);
          if (rp) rp.reconnecting = !!rpInfo.reconnecting;
        }
        if (this.playMode === 'join' && activeCount > 0) {
          this.mp.guestPeerCount = Math.max(2, activeCount);
        }
        this._syncVoicePeers();
        this._updatePhoneCoopInfo();
      }
      this.syncObjectiveUI();
      this.refreshPhoneUI();
    } else if (msg.type === 'players_state') {
      const activeVehs = new Set();
      if (Array.isArray(msg.states)) {
        for (const st of msg.states) {
          this._applyRemoteStateEntry(st);
          if (st.vehIdx >= 0 && !st.isPass && !(this.playMode === 'join' && st.slot === this.mp.localSlot)) {
            activeVehs.add(st.vehIdx);
          }
        }
      }
      for (const [vIdx] of this._remoteVehDrivers.entries()) {
        if (this.f1Race?.isGridLocked?.() && this.f1Race.isCarInActiveRace(vIdx)) continue;
        if (!activeVehs.has(vIdx) && this.vehicles[vIdx]) {
          this.vehicles[vIdx].remoteControlled = false;
          this.vehicles[vIdx].remoteState = null;
          this._remoteVehDrivers.delete(vIdx);
        }
      }
    } else if (msg.type === 'state') {
      this._applyRemoteStateEntry(msg);
      for (const [vIdx, owner] of this._remoteVehDrivers.entries()) {
        if (this.f1Race?.isGridLocked?.() && this.f1Race.isCarInActiveRace(vIdx)) continue;
        if (owner === (msg.peerId || 'partner') && vIdx !== (msg.isPass ? -1 : msg.vehIdx) && this.vehicles[vIdx]) {
          this.vehicles[vIdx].remoteControlled = false;
          this.vehicles[vIdx].remoteState = null;
          this._remoteVehDrivers.delete(vIdx);
        }
      }
    } else if (msg.type === 'dj_track') {
      this.sound.playDJTrack(msg.idx);
      const tr = this.sound.djPlaylist?.[msg.idx];
      if (tr) this.map.djClub?.setDJTrackTitle(tr.number, tr.title);
    } else if (msg.type === 'wp_dj_track') {
      this.sound.playWaterParkTrack(msg.idx);
      const tr = this.sound.wpPlaylist?.[msg.idx];
      if (tr) this.map.waterPark?.setDJTrackTitle(tr.number, tr.title);
    } else if (msg.type === 'mandir_bell') {
      this.map.ramMandir?.ringBell?.(this.map.ramMandir.bells?.[msg.bellIdx ?? 0], this.sound);
    } else if (msg.type === 'vehicle_enter') {
      const v = this.vehicles[msg.vehIdx];
      if (!msg.isPass && v) {
        const curOwner = this._remoteVehDrivers.get(msg.vehIdx);
        const localDriving = this.player.vehicle === v && !this.player.isPassenger;
        if (this.mp.mode === 'host' && (localDriving || (curOwner && curOwner !== msg.peerId))) {
          this.mp.sendToPeer(msg.peerId, { type: 'vehicle_reject', vehIdx: msg.vehIdx, reason: 'Already driven by another player!' });
          return;
        }
        this._remoteVehDrivers.set(msg.vehIdx, msg.peerId || 'partner');
      }
    } else if (msg.type === 'vehicle_exit') {
      if (!msg.isPass && this._remoteVehDrivers.get(msg.vehIdx) === (msg.peerId || 'partner')) {
        this._remoteVehDrivers.delete(msg.vehIdx);
        const v = this.vehicles[msg.vehIdx];
        if (v) {
          v.remoteControlled = false;
          v.remoteState = null;
        }
      }
    } else if (msg.type === 'vehicle_reject') {
      const v = this.vehicles[msg.vehIdx];
      if (v && this.player.vehicle === v && !this.player.isPassenger) {
        v.driver = null;
        this.player.vehicle = null;
        this.player.isPassenger = false;
        this.player.rig?.setF1Suit?.(null);
        this.hud.updateVehicleHUD(null);
        this.hud.toast(msg.reason || 'Vehicle already has a driver!');
      }
    } else if (msg.type === 'vehicle_damage') {
      const v = this.vehicles[msg.vehIdx ?? msg.vehicleId];
      if (v && !(this.player.vehicle === v && !this.player.isPassenger)) {
        v.hp = THREE.MathUtils.clamp(msg.hp ?? v.hp, 0, v.maxHp || 150);
        v.hitsTaken = msg.hitsTaken ?? v.hitsTaken;
        v.destroyed = v.hp <= 0;
        if (v.destroyed) {
          v.speed = 0;
          v.respawnTimer = 14;
          this.particles.emitExplosion(v.group.position);
          this.sound.playExplosion();
        }
      }
    } else if (msg.type === 'vehicle_blast' || msg.type === 'vehicle_wreck') {
      const bid = msg.blastId;
      if (bid && this._seenBlastIds.has(bid)) return;
      if (bid) this._seenBlastIds.add(bid);
      const v = this.vehicles[msg.vehIdx ?? msg.vehicleId];
      if (v && !v.destroyed) {
        v.hp = 0;
        v.destroyed = true;
        v.speed = 0;
        v.respawnTimer = 14;
        this.particles.emitExplosion(v.group.position);
        this.sound.playExplosion();
      }
    } else if (msg.type === 'f1_lap_finish') {
      const s = (msg.lapMs || 0) / 1000;
      const m = Math.floor(s / 60);
      const rem = (s % 60).toFixed(1).padStart(4, '0');
      this.hud.toast(`🏁 ${msg.name || 'Driver'} finished Lap ${msg.lap || 1} — ${String(m).padStart(2, '0')}:${rem} (${msg.trapKmh || 0} km/h)`, 4200);
    } else if (msg.type === 'sms') {
      this.sound.playSmsPing();
      const sender = msg.senderName || this.getPartnerDisplayName();
      this.story.receivePartnerChat(`${sender}: ${msg.text}`);
      this.hud.toast(`💬 ${sender}: "${msg.text}"`);
      this.syncObjectiveUI();
      this.refreshPhoneUI();
    } else if (msg.type === 'story_event') {
      this.applyStoryEvent(msg.event, msg.data, true);
    } else if (msg.type === 'consent_req') {
      const label = this.actionLabel(msg.action);
      const partnerName = this.getPartnerDisplayName();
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

  setAmusementCamMode(mode) {
    if (!this.player.amusementRideState) return;
    const allowed = ['chase', 'pov', 'free360'];
    const nextMode = allowed.includes(mode) ? mode : 'chase';
    this.player.amusementCamMode = nextMode;
    this.rideLookYaw = 0;
    this.rideLookPitch = 0;
    if (nextMode === 'free360') {
      const xf = this.player.amusementRideState._lastTransform || this.map.amusementPark?.getRideTransform?.(this.player.amusementRideState);
      if (xf?.fwd) {
        this.camYaw = Math.atan2(-xf.fwd.x, -xf.fwd.z) + 0.55;
      }
      this.camPitch = 0.28;
    }
    this.hud.updateAmusementRideHUD?.(this.player.amusementRideState, nextMode);
    const msg = {
      chase: '🎥 Wide Ride Chase Cam (Drag 360° • [V] Switch • [F] Exit)',
      pov: '🎢 360° Seat POV! (Drag Mouse/Touch Look 360° • [C] Center • [V] Switch)',
      free360: '🌐 360° Free Orbit View! (Drag Anywhere 360° • Scroll Zoom • [C] Center)',
    };
    this.hud.toast(msg[nextMode]);
  }

  applyCameraDrag(dx, dy) {
    if (this.player.amusementRideState) {
      if (this.player.amusementCamMode === 'free360') {
        this.camYaw -= dx * 0.007;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0055, -1.05, 1.25);
      } else {
        this.rideLookYaw -= dx * 0.007;
        this.rideLookPitch = THREE.MathUtils.clamp(this.rideLookPitch + dy * 0.0055, -1.05, 1.15);
      }
      this.freeLookHoldTimer = 2.6;
      return;
    }
    this.camYaw -= dx * 0.0065;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0055, -1.15, 1.25);
    this.freeLookHoldTimer = 2.6;
    if (this.player.flightIdx >= 0) this.flightLookTimer = 5.5;
    if (this.player.trainCoachIdx > 0) this.trainLookTimer = 5.5;
  }

  handleActionKey(code) {
    if (code === 'KeyF') this.toggleVehicle();
    else if (code === 'KeyE') {
      if (this.player.vehicle?.type === 'f1') return;
      this.handleInteract();
    }
    else if (code === 'KeyV' && this.player.amusementRideState) {
      const order = ['chase', 'pov', 'free360'];
      const cur = order.includes(this.player.amusementCamMode) ? this.player.amusementCamMode : 'chase';
      this.setAmusementCamMode(order[(order.indexOf(cur) + 1) % order.length]);
    } else if (code === 'KeyC' && this.player.vehicle?.type === 'f1') {
      const order = ['close', 'wide', 'tcam'];
      const cur = order.includes(this.f1CamMode) ? this.f1CamMode : 'close';
      const nxt = order[(order.indexOf(cur) + 1) % order.length];
      this.f1CamMode = nxt;
      this.airCockpitCam = nxt === 'tcam';
      this.freeLookHoldTimer = 0;
      const msgMap = {
        close: '🏎️ F1 Close Chase Cam (Default Heroic View)',
        wide: '🎥 F1 Wide Chase Cam',
        tcam: '📡 F1 T-Cam / Onboard Pod View',
      };
      this.hud.toast(msgMap[nxt], 1800);
    } else if (code === 'KeyC' && this.player.amusementRideState) {
      this.rideLookYaw = 0;
      this.rideLookPitch = 0;
      if (this.player.amusementCamMode === 'free360') this.camPitch = 0.28;
      this.hud.toast('🎯 360° Ride Camera Centered!');
    } else if (code === 'KeyV' && this.player.flightIdx >= 0) {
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
    } else if (code === 'KeyV' && this.player.vehicle) {
      const vt = this.player.vehicle.type;
      if (vt === 'f1') {
        const nxt = (this.f1CamMode === 'tcam' || this.airCockpitCam) ? 'close' : 'tcam';
        this.f1CamMode = nxt;
        this.airCockpitCam = nxt === 'tcam';
        this.hud.toast(nxt === 'tcam' ? '📡 F1 T-Cam / Onboard Pod View' : '🏎️ F1 Close Chase Cam', 1800);
      } else {
        this.airCockpitCam = !this.airCockpitCam;
        const isAir = vt === 'plane' || vt === 'jet' || vt === 'heli';
        this.hud.toast(this.airCockpitCam ? (isAir ? 'Cockpit First-Person HUD Cam!' : 'Hood / Cockpit View!') : (isAir ? 'Pro Aircraft Exterior Chase Cam' : 'Vehicle Exterior Chase Cam'));
      }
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
        else if (this.player.vehicle.type === 'police' || (this.player.vehicle.type === 'heli' && this.player.vehicle.options?.isPoliceHeli)) {
          this.player.vehicle.sirenOn = !this.player.vehicle.sirenOn;
        } else this.sound.playHorn(this.player.vehicle.type);
      }
    } else if ((code === 'KeyX' || code === 'RightClick') && this.player.vehicle?.type === 'fighter') {
      this.fighterSys?.fireMissile?.(this.player.vehicle);
    }
  }

  applyGraphicsPreset(preset, persist = true, showToast = false) {
    const p = this.lighting.setGraphicsPreset(preset);
    const budgets = { low: 35, med: 100, high: 150 };
    this.particles?.setBudget?.(budgets[p] || 100);
    this._baseCamFar = p === 'low' ? 420 : p === 'high' ? 1450 : 980;
    if (this.camera && this.camera.far !== this._baseCamFar) {
      this.camera.far = this._baseCamFar;
      this.camera.updateProjectionMatrix();
    }
    this.hud?.setGfxPresetLabel?.(p);
    if (persist) {
      this._gfxUserPinned = true;
      try { localStorage.setItem('chandil_gfx_preset', p); } catch { /* ignore */ }
    }
    if (showToast) {
      const desc = p === 'low'
        ? 'GFX: LOW (DPR 1.0 • No Bloom • Fast FPS)'
        : p === 'high'
          ? 'GFX: HIGH (Full Bloom • 1536 Shadows)'
          : 'GFX: MED (Balanced Bloom • 1024 Shadows)';
      this.hud?.toast?.(desc, 2200);
    }
  }

  bindUIEvents() {
    const cycleGfx = () => {
      const cur = this.lighting.graphicsPreset || 'med';
      const next = cur === 'low' ? 'med' : cur === 'med' ? 'high' : 'low';
      this.applyGraphicsPreset(next, true, true);
    };
    const gfxBtn = document.getElementById('btn-gfx-preset');
    const lobbyGfxBtn = document.getElementById('btn-lobby-gfx');
    if (gfxBtn) gfxBtn.onclick = cycleGfx;
    if (lobbyGfxBtn) lobbyGfxBtn.onclick = cycleGfx;
    const fhGunBtn = document.getElementById('fh-btn-gun');
    const fhMslBtn = document.getElementById('fh-btn-msl');
    if (fhGunBtn) fhGunBtn.onclick = () => { if (this.player.vehicle?.type === 'fighter') this.fighterSys?.fireCannon?.(this.player.vehicle); };
    if (fhMslBtn) fhMslBtn.onclick = () => { if (this.player.vehicle?.type === 'fighter') this.fighterSys?.fireMissile?.(this.player.vehicle); };
    this.hud?.setGfxPresetLabel?.(this.lighting.graphicsPreset || 'med');
    this.hud.setAmusementRideCallbacks?.({
      onCam: (m) => this.setAmusementCamMode(m),
      onCenter: () => {
        this.rideLookYaw = 0;
        this.rideLookPitch = 0;
        if (this.player.amusementCamMode === 'free360') this.camPitch = 0.28;
        this.hud.toast('🎯 360° Ride Camera Centered!');
      },
      onExit: () => this.toggleVehicle(),
    });
    if (this.hud.interactPrompt) {
      this.hud.interactPrompt.onclick = () => {
        if (!this.started) return;
        const k = this.hud.interactKey?.textContent?.trim();
        if (k === 'F') this.toggleVehicle();
        else this.handleInteract();
      };
    }
    this.hud.setWaypointCallback((zone) => this.setGPSWaypoint(zone));
    this.hud.bindF1RaceCallbacks?.({
      onTrigger: () => this.f1Race?.requestStartRace?.(),
      onAccept: () => this.f1Race?.acceptInvite?.(),
      onDecline: () => this.f1Race?.declineInvite?.(),
      onStartNow: () => this.f1Race?.hostStartNow?.(),
      onCancel: () => this.f1Race?.cancelInvite?.(),
      onFreeDrive: () => this.f1Race?.chooseFreeDrive?.(),
      onRaceAgain: () => this.f1Race?.chooseRaceAgain?.(),
    });
    document.getElementById('btn-phone').onclick = () => {
      this.hud.togglePhone();
      this.refreshPhoneUI();
    };
    document.getElementById('close-phone').onclick = () => this.hud.togglePhone(false);
    document.getElementById('btn-romance').onclick = () => this.hud.toggleRomanceMenu(undefined, this.isInPrivateRoom());
    document.getElementById('close-romance').onclick = () => this.hud.toggleRomanceMenu(false);

    const musicBtn = document.getElementById('btn-music-toggle');
    if (musicBtn) {
      musicBtn.onclick = () => {
        this.sound.init();
        const isMusicMuted = this.sound.toggleMusicMute();
        musicBtn.textContent = isMusicMuted ? 'Music Off' : 'Music On';
        this.hud.toast(isMusicMuted ? 'Background & Club Music Muted' : 'Background & Club Music Enabled');
      };
    }

    document.getElementById('chat-send').onclick = () => this.sendCustomChat();

    const applyDayNight = (mode) => {
      const targetMode = mode === 'night' ? 'night' : 'day';
      this.lighting.setDayNight(targetMode);
      this.lighting.update(0, this.player.pos, this.player.inWater);
      this.hud.setDayNightActive(targetMode);
      this.hud.toast(targetMode === 'night' ? '🌙 Night Mode Locked — Click ☀️ Day anytime' : '☀️ Day Mode Locked — Click 🌙 Night anytime');
      if (this.mp.connected) {
        const seq = this.mp.nextCritSeq();
        this._lastDayNightCritSeq = seq;
        this.mp.send({ type: 'story_event', event: 'set_day_night', data: { mode: targetMode, seq } });
      }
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
    const reply = 'Sure! Let’s meet at Chandil Dam, Water Park, or the Theme Park!';
    this.story.advanceChatDay(txt, reply, this.mp.connected);
    this.sound.playSmsPing();
    if (this.mp.connected) this.mp.send({ type: 'sms', text: txt, senderName: this.getPlayerDisplayName() });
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
      this.hud.toast('OYO Suite #104 ya Upper Villa Lounge mein jao!');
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
      this.hud.toast(`${this.getPlayerDisplayName()} & ${this.getPartnerDisplayName()} shared sweet words together.`);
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
    const dir = this._tmpWorkA.subVectors(this.partner.pos, this.player.pos);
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
          key: 'F',
          label: scRes.label,
          action: () => {
            this.player.sittingSpot = scRes.spot;
            this.player.pos.set(scRes.spot.x, scRes.spot.y, scRes.spot.z);
            this.player.yaw = scRes.spot.yaw;
            this.hud.toast(`Seated! Press [F] or move [WASD] to stand up.`);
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

    // 0.5. Railway Station, Airport Lounge & Club VIP Benches/Stools ([F] to Sit & Stand)
    const stSeat = this.map.getNearestStationSeat?.(p) || this.map.getNearestAirportSeat?.(p) || this.map.djClub?.getNearestSeat?.(p);
    if (stSeat) {
      return {
        key: 'F',
        label: stSeat.label,
        action: () => {
          this.player.sittingSpot = stSeat;
          this.player.pos.set(stSeat.x, stSeat.y, stSeat.z);
          this.player.yaw = stSeat.yaw;
          this.hud.toast('Seated! Press [F] or [WASD] to stand up.');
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
          if (this.mp.connected) this.mp.send({ type: 'mandir_bell', bellIdx: 0 });
          this.hud.toast('🔔 Jai Shri Ram! Mandir Ghanta bajaya!');
        },
      };
    }

    // 0.65. Chandil Aqua World Water Park Rides, Express Lift, Float Tubes, Sun Loungers & Juice Bar
    const wpAct = this.map.waterPark?.getNearestInteractable?.(p);
    if (wpAct) {
      const wpUseF = wpAct.type === 'slide' || wpAct.type === 'tube' || wpAct.type === 'lounger';
      return {
        key: wpUseF ? 'F' : 'E',
        label: wpAct.label,
        action: () => {
          if (wpAct.type === 'slide') {
            this.player.sittingSpot = null;
            this.player.waterTubeState = null;
            this.player.waterSlideState = { slide: wpAct.slide, u: 0.02, speed: 6.2, sprayTimer: 0 };
            this.hud.toast(`🌊 Riding ${wpAct.slide.name}! [F] Exit`);
          } else if (wpAct.type === 'tower_lift') {
            this.player.pos.copy(wpAct.targetPos);
            this.player.vy = 0;
            this.player.onGround = true;
            this.sound.playSmsPing();
            this.hud.toast('🚀 Top Slide Launch Deck (14.5m)! Pick Yellow Spiral, Blue Tsunami or Red Racer & press [F]!');
          } else if (wpAct.type === 'tube') {
            this.player.sittingSpot = null;
            this.player.waterSlideState = null;
            this.player.waterTubeState = { tubeIdx: wpAct.tubeIdx };
            this.sound.playSplash();
            this.hud.toast('🛟 Floating on Lazy River Tube! [WASD] Paddle • [F] Hop Off');
          } else if (wpAct.type === 'wp_dj') {
            this.openWaterParkDJMenu();
          } else if (wpAct.type === 'juice_bar') {
            if (this.player.cash >= 40) this.player.cash -= 40;
            this.player.hp = Math.min(100, this.player.hp + 25);
            this.sound.playSmsPing();
            this.hud.toast('🍹 Fresh Mango Lassi & Nimbu Pani! (-₹40, +25 HP)');
          } else if (wpAct.type === 'lounger') {
            this.player.sittingSpot = wpAct.spot;
            this.player.pos.set(wpAct.spot.x, wpAct.spot.y, wpAct.spot.z);
            this.player.yaw = wpAct.spot.yaw;
            this.hud.toast('🏖️ Chilling on Poolside Sun Lounger! [F] or [WASD] Stand up.');
          }
        },
      };
    }

    // 0.70. Chandil 360° Mega Amusement Park Rides, Coaster, Drivable Bumper Cars & Sky Cafe
    const ampAct = this.map.amusementPark?.getNearestInteractable?.(p);
    if (ampAct) {
      const ampUseF = ampAct.type !== 'snack_kiosk';
      return {
        key: ampUseF ? 'F' : 'E',
        label: ampAct.label,
        action: () => {
          if (ampAct.type === 'snack_kiosk') {
            if (this.player.cash >= 30) this.player.cash -= 30;
            this.player.hp = Math.min(100, this.player.hp + 30);
            this.sound.playSmsPing();
            this.hud.toast('🍿 Sky-Bridge Popcorn & Cold Drink! (-₹30, +30 HP)');
          } else if (ampAct.type === 'bench') {
            this.player.sittingSpot = ampAct.spot;
            this.player.pos.set(ampAct.spot.x, ampAct.spot.y, ampAct.spot.z);
            this.player.yaw = ampAct.spot.yaw;
            this.hud.toast('🎡 Resting on Amusement Park Bench! [F] or [WASD] Stand up.');
          } else if (ampAct.type === 'coaster') {
            const res = this.map.amusementPark?.requestOrBoardCoaster?.();
            if (!res?.boarded) {
              this.sound.playSmsPing();
              this.hud.toast(res?.message || '🐉 Coaster Station aa raha hai — thoda wait karein!', 3600);
              return;
            }
            this.player.sittingSpot = null;
            this.player.waterSlideState = null;
            this.player.waterTubeState = null;
            this.player.amusementRideState = res.act || ampAct;
            this.player.amusementCamMode = 'chase';
            this.rideLookYaw = 0;
            this.rideLookPitch = 0;
            this.hud.updateAmusementRideHUD?.(this.player.amusementRideState, 'chase', {
              mode: 'BOARDING',
              roundsDone: 0,
              roundsTarget: 5,
              stationTimer: res.stationTimer || 15,
              exitLocked: true,
            });
            this.sound.playSmsPing();
            this.hud.toast(`🐉 Seated in Front Dragon Seat! ${res.stationTimer || 15}s mein 5 Continuous Rounds shuru honge!`, 4000);
          } else {
            this.player.sittingSpot = null;
            this.player.waterSlideState = null;
            this.player.waterTubeState = null;
            this.player.amusementRideState = ampAct;
            this.player.amusementCamMode = 'chase';
            this.rideLookYaw = 0;
            this.rideLookPitch = 0;
            this.hud.updateAmusementRideHUD?.(ampAct, 'chase');
            this.sound.playSmsPing();
            const cleanRideName = ampAct.label
              .replace(/\s*\[(E|F)\]/g, '')
              .replace(/^(Strap In:\s*|Board\s+|Ride\s+|Fly on\s+|Drive\s+|Call & Board\s+|Queue Seat:\s*)/i, '')
              .replace(/!+$/, '')
              .trim();
            const hint = ampAct.type === 'bumper_car'
              ? '🚗 Driving Neon Bumper Car! [WASD] Steer • Drag 360° • [V] Chase / POV / 360° View • [F] Exit'
              : `🎢 Riding ${cleanRideName}! Drag 360° • [V] Chase / POV / 360° View • [F] Exit`;
            this.hud.toast(hint);
          }
        },
      };
    }

    // 2. Nearby Partner & Town Characters (Open World)
    const partnerDist = p.distanceTo(this.partner.pos);

    // 3. OYO Reception Booking & Suite #104 Rest
    if (p.distanceTo(this._tmpOyoPos) < 4.8) {
      return {
        label: this.story.oyoBooked ? 'Rest at OYO Suite #104 (Restore 100% HP)' : 'Rent OYO / PG Suite #104 (₹600)',
        action: () => {
          if (this.story.oyoBooked) {
            this.player.hp = 100;
            this.sound.playSmsPing();
            this.hud.toast('🛏️ Rested at OYO Suite #104! HP restored to 100%.');
          } else {
            this.bookOyoRoom();
          }
        },
      };
    }

    // 3.5. Chandil Petrol Station Refuel & Service
    if (Math.hypot(p.x + 152, p.z + 26) < 7.5) {
      return {
        label: 'Chandil Fuel Station: Refuel & Repair Nearby Vehicle (₹50)',
        action: () => {
          if (this.player.cash < 50) {
            this.hud.toast('⛽ Need ₹50 to refuel & service!');
            return;
          }
          this.player.cash -= 50;
          let repaired = 0;
          for (const v of this.vehicles) {
            if (!v.isWrecked && v.group.position.distanceTo(p) < 16) {
              v.health = 100;
              repaired++;
            }
          }
          this.sound.playSmsPing();
          this.hud.toast(repaired > 0 ? '⛽ Full Tank & Service Complete! (-₹50)' : '⛽ Fuel Station ready! Park a vehicle close by to service (-₹50).');
        },
      };
    }

    // 4. Fruit Shop Help (Earn Money)
    if (p.distanceTo(this._tmpFruitPos) < 4.5) {
      return {
        label: 'Help at Chandil Fruit Shop (+₹250)',
        action: () => {
          this.player.cash += 250;
          this.sound.playSmsPing();
          this.hud.toast('Sold fresh Chandil fruits at the stall! +₹250');
        },
      };
    }

    // 4.5. Dam Scuba Gear Station on West Abutment Marina Jetty
    if (p.distanceTo(this._tmpScubaPos) < 4.8) {
      return {
        label: this.player.scubaEnabled ? 'Remove Scuba Diving Suit' : 'Wear Scuba Diving Gear (Dam Dive)',
        action: () => {
          this.player.scubaEnabled = !this.player.scubaEnabled;
          this.player.manualScuba = this.player.scubaEnabled;
          this.player.rig.setScubaGear(this.player.scubaEnabled);
          this.sound.playSmsPing();
          this.hud.toast(this.player.scubaEnabled ? 'Scuba Gear Equipped! Jump off jetty into blue water & hold [Q] to dive!' : 'Scuba Gear removed.');
        },
      };
    }

    const pGender = this.localChar === 'jeet' ? 'female' : 'male';
    // 5. Partner Interaction (Silent visual gesture + romantic follow cue)
    if (partnerDist < 3.6) {
      const pName = this.getPartnerDisplayName();
      return {
        label: `Wave / Interact with ${pName}`,
        action: () => this.openLiveNPCDialogue({
          id: 'partner_hero',
          name: pName,
          role: 'partner',
          gender: pGender,
          rig: this.partner.rig,
          _ref: this.partner,
          talkLine: `Hey ${this.getPlayerDisplayName()}! Press [R] for Couple Menu.`,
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
    const prinNpc = this.map.schoolCampus?.specialNPCs.find((s) => s.id === 'principal') || {
      id: 'principal',
      name: 'Principal R.K. Sharma',
      role: 'principal',
    };
    this.map.schoolCampus?.grantPrincipalEntry();
    if (typeof prinNpc.attentionTimer === 'number') prinNpc.attentionTimer = 4.5;
    prinNpc.rig?.setMood?.('proud');
    prinNpc.rig?.triggerGesture?.('welcome', 2.8);
    this.hud.toast('Principal Office door unlocked — you can walk inside!');
  }

  openCanteenGreetingAndMenu() {
    const partnerNear = this.player.pos.distanceTo(this.partner.pos) < 15.0;
    const ramesh = this.map.schoolCampus?.specialNPCs.find((s) => s.id === 'canteen_ramesh') || {
      id: 'canteen_ramesh',
      name: 'Ramesh Bhaiya (Canteen)',
      role: 'canteen_staff',
    };
    if (typeof ramesh.attentionTimer === 'number') ramesh.attentionTimer = 5.0;
    if (typeof ramesh.greetCooldown === 'number') ramesh.greetCooldown = 28;
    ramesh.rig?.triggerGesture?.('welcome', 2.8);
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
      const extra = partnerNear ? ` & shared with ${this.getPartnerDisplayName()}!` : '!';
      this.hud.toast(`Ordered ${item.name} (-₹${item.price}, +${item.hp} HP)${extra}`);
    });
  }

  openLiveNPCDialogue(npc) {
    // Silent visual gesture & interaction ONLY — zero character TTS voices!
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
      this.hud.toast('Shri Ram Lalla Aarti & Prasad! HP Restored 100%');
      return;
    }
    if (npc.role === 'beggar') {
      if (this.player.cash >= 20) {
        this.player.cash -= 20;
        this.sound.playCoinDonate();
        npc.rig?.setMood?.('happy');
        npc.rig?.triggerGesture?.('namaste', 2.8);
        this.hud.toast(`Donated ₹20 to ${npc.name}`);
      } else {
        npc.rig?.triggerGesture?.('sad', 2.4);
        this.hud.toast(`Need ₹20 to donate to ${npc.name}`);
      }
      return;
    }
    if (npc.role === 'principal') {
      this.map.schoolCampus?.grantPrincipalEntry();
      if (this.mp.connected) this.mp.send({ type: 'story_event', event: 'principal_door', data: {} });
      npc.rig?.setMood?.('proud');
      npc.rig?.triggerGesture?.('proud', 2.8);
      this.hud.toast('Principal Office Unlocked!');
      return;
    }
    if (npc.role === 'partner') {
      npc.rig?.setMood?.('happy');
      npc.rig?.triggerGesture?.('wave', 2.5);
      this.hud.toast(`${this.getPartnerDisplayName()}: Press [R] for Couple Actions!`);
      return;
    }
    if (npc.id === 'wp_dj_aqua' || npc.role === 'dj') {
      npc.rig?.setMood?.('happy');
      npc.rig?.triggerGesture?.('wave', 2.4);
      if (npc.id === 'wp_dj_aqua') this.openWaterParkDJMenu();
      else this.openDJMenu();
      return;
    }
    if (npc.role === 'lifeguard') {
      npc.rig?.setMood?.('happy');
      npc.rig?.triggerGesture?.('wave', 2.5);
      this.hud.toast(`${npc.name}: "Wave Pool safe hai! Deep water mein swim & dive enjoy karo."`, 3600);
      return;
    }
    if (npc.id === 'oyo_manager') {
      if (this.story.oyoBooked) {
        this.player.hp = 100;
        this.hud.toast('OYO / PG Manager: "Welcome back! Suite #104 ready hai — HP 100%."');
      } else {
        this.bookOyoRoom();
      }
      return;
    }
    npc.rig?.setMood?.('happy');
    npc.rig?.triggerGesture?.(npc.role === 'police' || npc.role === 'bouncer' ? 'salute' : 'wave', 2.5);
    if (npc.talkLine) {
      this.hud.toast(`${npc.name}: "${npc.talkLine}"`, 3600);
    }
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
    const pName = this.getPartnerDisplayName();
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
      playerName: this.getPlayerDisplayName(),
      partnerName: this.getPartnerDisplayName(),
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

    if (!this.started || this.player.vehicle) return;
    const p = this.player.pos;
    const sc = this.map.schoolCampus;
    if (sc) {
      if (this._prinDoorCooldown > 0) this._prinDoorCooldown = Math.max(0, this._prinDoorCooldown - 0.25);
    }

    // Auto-knock Principal office glass door silently when walking up (NO character voice audio anywhere!)
    const nearSpot = sc?.getNearestBenchOrSpot(p);
    if (nearSpot && nearSpot.type === 'principal_door' && !this._prinDoorCooldown) {
      this._prinDoorCooldown = 14;
      this.openPrincipalDoorPermission();
    }
  }

  handleInteract() {
    if (this.player.vehicle) return; // Pressing [E] flies UP in Planes & Helicopters!
    if (this.hud.isDialogueOpen()) {
      this.hud.hideDialogue();
      return;
    }
    const inter = this.getNearestInteraction();
    if (inter && inter.key !== 'F') inter.action();
  }

  openDJMenu() {
    this._activeDJVenue = 'club';
    this.sound.playSmsPing();
    this.hud.openDJMenu(
      this.sound.djPlaylist,
      this.sound.djTrackIndex,
      (track, idx) => {
        this.sound.playDJTrack(idx);
        this.map.djClub?.setDJTrackTitle(track.number, track.title);
        if (this.mp.connected) this.mp.send({ type: 'dj_track', idx });
        this.hud.toast(`🎧 DJ Kabir Playing #${track.number}: ${track.title}`, 3600);
      },
      () => {
        this._djMenuDismissedNear = true;
      }
    );
  }

  openWaterParkDJMenu() {
    this._activeDJVenue = 'waterpark';
    this.sound.playSmsPing();
    this.hud.openDJMenu(
      this.sound.wpPlaylist,
      this.sound.wpTrackIndex,
      (track, idx) => {
        this.sound.playWaterParkTrack(idx);
        this.map.waterPark?.setDJTrackTitle(track.number, track.title);
        if (this.mp.connected) this.mp.send({ type: 'wp_dj_track', idx });
        this.hud.toast(`🎧 DJ Aqua Playing #${track.number}: ${track.title}`, 3600);
      },
      null,
      {
        header: '🎧 DJ AQUA • RAIN DANCE POOL PLAYLIST',
        subtitle: 'Sirf Water Park mein sunai deta hai! Paani Wala Dance ya Blue Hai Paani Paani choose karein:',
        doneLabel: 'Back to Rain Dance [ESC]',
      }
    );
  }

  openClubBarMenu() {
    const bartender = this.npcs.npcs.find((n) => n.id === 'club_bartender');
    if (bartender) {
      bartender.attentionTimer = 4.5;
      bartender.rig?.triggerGesture('welcome', 2.6);
    }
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
      this.hud.toast('Need ₹600! Help at the Fruit Shop to earn ₹250.');
      return;
    }
    this.player.cash -= 600;
    this.applyStoryEvent('oyo_booked', {}, false);
    this.mp.send({ type: 'story_event', event: 'oyo_booked', data: {} });
  }

  applyStoryEvent(event, data, fromRemote) {
    if (event === 'set_day_night') {
      if (typeof data?.seq === 'number') {
        if (data.seq <= this._lastDayNightCritSeq) return;
        this._lastDayNightCritSeq = data.seq;
      }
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
    if (event === 'principal_door') {
      this.map.schoolCampus?.grantPrincipalEntry?.();
      this.hud.toast('Principal Office Unlocked!');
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

  setGPSWaypoint(zone) {
    if (!zone) {
      this.hud.setWaypointStatus(null);
      this.beaconMesh.visible = false;
      return;
    }
    const y = this.map.getSurfaceHeight(zone.pos.x, zone.pos.z, zone.pos.y ?? 0);
    const wp = new THREE.Vector3(zone.pos.x, y, zone.pos.z);
    this.hud.waypointPos = wp;
    this.hud.setWaypointStatus(zone, this.player.pos);
    this.beaconMesh.position.set(wp.x, wp.y + 0.15, wp.z);
    this.beaconMesh.visible = true;
    this.sound.playSmsPing();
    this.hud.toast(`📍 GPS set to ${zone.name}`);
  }

  togglePartnerFollow() {}

  refreshPhoneUI() {
    const partnerName = this.getPartnerDisplayName();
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
      this.setGPSWaypoint(z);
      this.hud.togglePhone(false);
    });
  }

  updateStealth() {
    // Story stealth mode removed in Couple Open World mode
    this.story.stealthActive = false;
    this.story.noise = 0;
    this.story.alert = 0;
    this.hud.updateStealth(false, 0, 0, '');
  }

  _unusedLegacyStealth() {
    const isStealthZone = false;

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
    const modalOpen = this.hud.isPhoneOpen() || this.hud.isCanteenOpen() || this.hud.isDJMenuOpen() || this.hud.isWorldMapOpen() || this.hud.isF1ResultsOpen?.() || typingInput;
    this._lastModalOpen = modalOpen;
    const input = this.inputController.getMovementInput(modalOpen);
    this.physics.update(dt, input);

    // Remote Players (Host-Star 2P–5P) or Offline AI Partner
    this._remotePlayerHudList.length = 0;
    if (this.remotePlayers.size > 0) {
      if (this.partner.rig) this.partner.rig.group.visible = false;
      const nowInterpMs = performance.now();
      const renderTime = nowInterpMs - 110;
      for (const rp of this.remotePlayers.values()) {
        if (rp.vehicleIdx >= 0 && this.vehicles[rp.vehicleIdx]) {
          const pv = this.vehicles[rp.vehicleIdx];
          const pSeat = pv.getSeatWorldPos(rp.isPassenger, this._partnerSeatTmp);
          rp.pos.copy(pSeat);
          rp.yaw = pv.group.rotation.y;
          rp.anim = pv.type === 'cycle'
            ? 'pedal'
            : pv.type === 'bike'
              ? 'ride_bike'
              : (pv.type === 'f1' && !rp.isPassenger)
                ? 'drive_f1'
                : (pv.type === 'auto' && !rp.isPassenger)
                  ? 'drive_auto'
                  : (pv.type === 'truck' && !rp.isPassenger)
                    ? 'drive_truck'
                    : 'sit';
          rp.rig?.setF1Suit?.(pv.type === 'f1' ? (pv.f1LiveryKey || 'f1-01') : null);
        } else {
          rp.rig?.setF1Suit?.(null);
          // Bounded snapshot buffer interpolation for smooth on-foot remote movement
          const buf = rp.posBuf;
          let s0 = null;
          let s1 = null;
          const cnt = rp.posCount || 1;
          if (buf && cnt >= 2 && renderTime <= buf[rp.posHead].t) {
            for (let step = 0; step < cnt - 1; step++) {
              const b = buf[(rp.posHead - step + 4) % 4];
              const a = buf[(rp.posHead - step - 1 + 4) % 4];
              if (renderTime >= a.t && renderTime <= b.t) {
                s0 = a;
                s1 = b;
                break;
              }
            }
          }
          const kFoot = 1 - Math.exp(-18 * dt);
          if (s0 && s1) {
            const frac = THREE.MathUtils.clamp((renderTime - s0.t) / Math.max(1, s1.t - s0.t), 0, 1);
            this._tmpWorkA.set(
              THREE.MathUtils.lerp(s0.x, s1.x, frac),
              THREE.MathUtils.lerp(s0.y, s1.y, frac),
              THREE.MathUtils.lerp(s0.z, s1.z, frac)
            );
            const snapYaw = s0.yaw + Math.atan2(Math.sin(s1.yaw - s0.yaw), Math.cos(s1.yaw - s0.yaw)) * frac;
            if (rp.pos.distanceToSquared(this._tmpWorkA) > 18 * 18) rp.pos.copy(this._tmpWorkA);
            else rp.pos.lerp(this._tmpWorkA, kFoot);
            const yDiff = Math.atan2(Math.sin(snapYaw - rp.yaw), Math.cos(snapYaw - rp.yaw));
            rp.yaw += yDiff * kFoot;
          } else {
            if (rp.pos.distanceToSquared(rp.targetPos) > 18 * 18) rp.pos.copy(rp.targetPos);
            else rp.pos.lerp(rp.targetPos, kFoot);
            const yDiff = Math.atan2(Math.sin(rp.targetYaw - rp.yaw), Math.cos(rp.targetYaw - rp.yaw));
            rp.yaw += yDiff * kFoot;
          }
        }
        rp.rig.group.visible = true;
        rp.rig.group.position.copy(rp.pos);
        rp.rig.group.rotation.order = 'YXZ';
        if (rp.vehicleIdx >= 0 && this.vehicles[rp.vehicleIdx] && (this.vehicles[rp.vehicleIdx].type === 'bike' || this.vehicles[rp.vehicleIdx].type === 'cycle')) {
          const pvR = this.vehicles[rp.vehicleIdx];
          rp.rig.group.rotation.set(pvR.group.rotation.x * 0.75, rp.yaw, pvR.group.rotation.z * 0.85);
        } else {
          rp.rig.group.rotation.set(0, rp.yaw, 0);
        }
        const rpSpd = Math.hypot(rp.pvx || 0, rp.pvz || 0);
        if (rp.rig.usesGlbPhysics && rp._motionCtx) {
          rp._motionCtx.horizSpeed = rpSpd > 0.05 ? rpSpd : (rp.anim === 'run' ? 7.8 : rp.anim === 'walk' ? 4.5 : 0);
          rp._motionCtx.vy = rp.pvy || 0;
          rp._motionCtx.onGround = rp.anim !== 'jump' && rp.vehicleIdx < 0;
          rp._motionCtx.knockdownProgress = rp.pkd || 0;
          rp.rig._motionCtx = rp._motionCtx;
        }
        rp.rig.animate(rp.anim, dt, rp.anim === 'jump' ? (rp.pvy || 0) : (rpSpd > 0.05 ? rpSpd : 4.5));
        this._remotePlayerHudList.push({ pos: rp.pos, name: rp.name, color: rp.color, slot: rp.slot });
      }
      if (this.roomMode === 'couple') {
        const firstRp = this.remotePlayers.values().next().value;
        if (firstRp) {
          this.partner.pos.copy(firstRp.pos);
          this.partner.yaw = firstRp.yaw;
          this.partner.anim = firstRp.anim;
        }
      }
    } else if (this.roomMode === 'squad') {
      if (this.partner.rig) this.partner.rig.group.visible = false;
    } else if (this.partner.remoteActive) {
      if (this.partner.vehicleIdx >= 0 && this.vehicles[this.partner.vehicleIdx]) {
        const pv = this.vehicles[this.partner.vehicleIdx];
        const pSeat = pv.getSeatWorldPos(this.partner.isPassenger, this._partnerSeatTmp);
        this.partner.pos.copy(pSeat);
        this.partner.yaw = pv.group.rotation.y;
        this.partner.anim = pv.type === 'cycle'
          ? 'pedal'
          : pv.type === 'bike'
            ? 'ride_bike'
            : (pv.type === 'f1' && !this.partner.isPassenger)
              ? 'drive_f1'
              : (pv.type === 'auto' && !this.partner.isPassenger)
                ? 'drive_auto'
                : (pv.type === 'truck' && !this.partner.isPassenger)
                  ? 'drive_truck'
                  : 'sit';
        this.partner.rig?.setF1Suit?.(pv.type === 'f1' ? (pv.f1LiveryKey || 'f1-01') : null);
      } else {
        this.partner.rig?.setF1Suit?.(null);
        const kFoot = 1 - Math.exp(-16 * dt);
        if (this.partner.pos.distanceToSquared(this.partner.targetPos) > 15 * 15) {
          this.partner.pos.copy(this.partner.targetPos);
        } else {
          this.partner.pos.lerp(this.partner.targetPos, kFoot);
        }
        const yDiff = Math.atan2(Math.sin(this.partner.targetYaw - this.partner.yaw), Math.cos(this.partner.targetYaw - this.partner.yaw));
        this.partner.yaw += yDiff * kFoot;
      }
      if (this.partner.romanceAnimTimer > 0) {
        this.partner.romanceAnimTimer -= dt;
        this.partner.anim = this.partner.romanceAnimName;
      }
      this.partner.rig.group.position.copy(this.partner.pos);
      this.partner.rig.group.rotation.order = 'YXZ';
      if (this.partner.vehicleIdx >= 0 && this.vehicles[this.partner.vehicleIdx] && (this.vehicles[this.partner.vehicleIdx].type === 'bike' || this.vehicles[this.partner.vehicleIdx].type === 'cycle')) {
        const pvR = this.vehicles[this.partner.vehicleIdx];
        this.partner.rig.group.rotation.set(pvR.group.rotation.x * 0.75, this.partner.yaw, pvR.group.rotation.z * 0.85);
      } else {
        this.partner.rig.group.rotation.set(0, this.partner.yaw, 0);
      }
      this.partner.rig.animate(this.partner.anim, dt, 4.5);
      if (this.map.waterUniforms?.uSwimmers?.value?.[1]) {
        const pWater = this.map.getWaterLevel(this.partner.pos.x, this.partner.pos.z, this.partner.pos.y);
        const pInWater = pWater !== null && this.partner.pos.y <= pWater - 0.35 && this.partner.vehicleIdx < 0;
        this.map.waterUniforms.uSwimmers.value[1].set(this.partner.pos.x, this.partner.pos.z, 3.0, pInWater ? 1.0 : 0.0);
      }
    } else {
      this.updateAIPartner(dt);
    }
  }

  updateAIPartner(dt) {
    const pChar = this.localChar === 'jeet' ? 'riya' : 'jeet';
    if (this.partner.romanceAnimTimer > 0) {
      this.partner.romanceAnimTimer -= dt;
      this.partner.rig.group.position.copy(this.partner.pos);
      this.partner.rig.group.rotation.y = this.partner.yaw;
      this.partner.rig.animate(this.partner.romanceAnimName, dt, 0);
      return;
    }

    if (this.partner.greetCooldown > 0) this.partner.greetCooldown = Math.max(0, this.partner.greetCooldown - dt);
    if (this.partner.attentionTimer > 0) this.partner.attentionTimer = Math.max(0, this.partner.attentionTimer - dt);
    if (this.partner.inConversation && this.player.pos.distanceTo(this.partner.pos) > 12.5) {
      this.partner.inConversation = false;
    }

    // 1. Offline partner stays peacefully at Home Villa until 2P online connects (AI Follow mode removed)
    const followActive = false;
    this.partner.followMode = 'stay';
    if (this.partner.vehicleIdx >= 0) {
      const prevV = this.vehicles[this.partner.vehicleIdx];
      if (prevV) {
        if (prevV.passenger === pChar) prevV.passenger = null;
        if (prevV.type === 'boat') {
          this.partner.pos.set(this.player.pos.x + 1.4, this.player.pos.y, this.player.pos.z + 1.0);
        } else {
          const ex = this._partnerProbeA.set(prevV.group.position.x + 1.8, prevV.group.position.y + 0.2, prevV.group.position.z - 0.5);
          this.map.resolveHorizontalCollision(ex, 0.45, prevV.group.position.y);
          ex.y = this.map.getSurfaceHeight(ex.x, ex.z, ex.y);
          this.partner.pos.copy(ex);
        }
      }
      this.partner.vehicleIdx = -1;
      this.partner.isPassenger = false;
      this.partner.aiState = followActive ? 'FOLLOW_ON_FOOT' : 'HOME_IDLE';
    }

    // 2. Select Destination Target by AI State (outside Upper Villa porch so Together [R] is always reachable!)
    let target = this._partnerHomeTarget.set(
      this.localChar === 'jeet' ? 74.5 : -58.5,
      0,
      this.localChar === 'jeet' ? -21.5 : -11.5
    );
    if (followActive) {
      if (this.player.vehicle) {
        target = this.player.vehicle.getSeatWorldPos(true, this._partnerSeatTmp);
      } else {
        const rightX = Math.cos(this.player.yaw);
        const rightZ = -Math.sin(this.player.yaw);
        const fwdX = Math.sin(this.player.yaw);
        const fwdZ = Math.cos(this.player.yaw);
        target = this._partnerHomeTarget.set(
          this.player.pos.x - fwdX * 1.9 + rightX * 1.35,
          this.player.pos.y,
          this.player.pos.z - fwdZ * 1.9 + rightZ * 1.35
        );
      }
    }

    // Stair guidance into/out of Riya's Upper Floor House (y >= 3.5)
    if (target.y >= 3.5 && this.partner.pos.y < 3.5) {
      if (this.partner.pos.z > -20.5 || Math.abs(this.partner.pos.x - 64.5) > 3.5) {
        target.set(64.5, 0, -18.5);
      } else {
        target.set(64.5, 4.4, -34.5);
      }
    } else if (this.partner.pos.y >= 3.5 && target.y < 2.2) {
      if (this.partner.pos.x > 66.5 || this.partner.pos.z < -36) {
        target.set(64.5, 4.4, -34.5);
      } else {
        target.set(64.5, 0, -18.5);
      }
    }

    const dx = target.x - this.partner.pos.x;
    const dz = target.z - this.partner.pos.z;
    const dist = Math.hypot(dx, dz);
    const partnerWaterLv = this.map.getWaterLevel(this.partner.pos.x, this.partner.pos.z, this.partner.pos.y);
    const partnerInWater = partnerWaterLv !== null && this.partner.pos.y <= partnerWaterLv + 0.45;
    this.partner.rig.setScubaGear(partnerInWater);

    const nearVisiting = this.player.pos.distanceTo(this.partner.pos) < 5.0 && Math.abs(this.player.pos.y - this.partner.pos.y) < 2.0;
    const chattingWithPartner = !followActive && (nearVisiting || ((this.partner.inConversation || this.partner.attentionTimer > 0 || this.partner.rig.isSpeaking || this.partner.rig.gestureTimer > 0) && this.player.pos.distanceTo(this.partner.pos) < 12.5));

    if (chattingWithPartner) {
      this.partner.aiState = 'WAIT_NEARBY';
      const aim = Math.atan2(this.player.pos.x - this.partner.pos.x, this.player.pos.z - this.partner.pos.z);
      const diff = Math.atan2(Math.sin(aim - this.partner.yaw), Math.cos(aim - this.partner.yaw));
      this.partner.yaw += diff * Math.min(1, dt * 8.0);
      this.partner.anim = 'idle';
      this.partner.rig.animate('idle', dt, 0);
    } else if (partnerInWater && (this.player.inWater || followActive)) {
      this.partner.aiState = 'SWIMMING';
      this.partner.pos.y = THREE.MathUtils.lerp(this.partner.pos.y, this.player.inWater ? this.player.pos.y : partnerWaterLv - 0.35, dt * 4.5);
      if (dist > 1.3) {
        this.partner.pos.x += (dx / dist) * 5.2 * dt;
        this.partner.pos.z += (dz / dist) * 5.2 * dt;
        const aim = Math.atan2(dx, dz);
        const diff = Math.atan2(Math.sin(aim - this.partner.yaw), Math.cos(aim - this.partner.yaw));
        this.partner.yaw += diff * Math.min(1, dt * 10);
      }
      this.partner.anim = this.player.pos.y < partnerWaterLv - 0.72 ? 'dive' : 'swim';
      this.partner.rig.animate(this.partner.anim, dt, 4.5);
    } else if (dist > (followActive ? 1.85 : 0.65)) {
      const spd = dist > 22 ? 9.8 : dist > 9 ? 7.0 : 4.5;
      this.partner.aiState = (followActive && this.player.vehicle && !this.player.vehicle.destroyed)
        ? 'BOARDING_VEHICLE'
        : (followActive && dist > 12 ? 'FOLLOW_RUN' : 'FOLLOW_WALK');
      const preX = this.partner.pos.x;
      const preZ = this.partner.pos.z;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      this.partner.pos.x += dirX * spd * dt;
      this.partner.pos.z += dirZ * spd * dt;
      this.map.resolveHorizontalCollision(this.partner.pos, 0.42, this.partner.pos.y);

      const moved = Math.hypot(this.partner.pos.x - preX, this.partner.pos.z - preZ);
      if (moved < spd * dt * 0.35) {
        // Lateral obstacle avoidance steering around walls/trees/vehicles
        const bias = this.partner.steerBias || 1;
        this.partner.pos.x = preX + (-dirZ * bias + dirX * 0.35) * spd * dt;
        this.partner.pos.z = preZ + (dirX * bias + dirZ * 0.35) * spd * dt;
        this.map.resolveHorizontalCollision(this.partner.pos, 0.42, this.partner.pos.y);
        if (Math.hypot(this.partner.pos.x - preX, this.partner.pos.z - preZ) < 0.02) {
          this.partner.steerBias = -bias;
          this.partner.stuckTimer += dt;
        }
      } else {
        this.partner.stuckTimer = Math.max(0, this.partner.stuckTimer - dt * 2);
      }

      // Emergency recovery ONLY if partner is stuck OR stranded >75m from actual player across houses/river
      const distToPlayerActual = this.partner.pos.distanceTo(this.player.pos);
      if (followActive && (this.partner.stuckTimer > 3.0 || distToPlayerActual > 75) && !this.player.inWater) {
        const recX = this.player.pos.x - Math.sin(this.player.yaw) * 2.2;
        const recZ = this.player.pos.z - Math.cos(this.player.yaw) * 2.2;
        const rec = this._partnerProbeB.set(recX, this.player.pos.y, recZ);
        this.map.resolveHorizontalCollision(rec, 0.45, rec.y);
        this.partner.pos.set(rec.x, this.map.getSurfaceHeight(rec.x, rec.z, this.player.pos.y), rec.z);
        this.partner.stuckTimer = 0;
      }

      this.partner.pos.y = THREE.MathUtils.lerp(
        this.partner.pos.y,
        this.map.getSurfaceHeight(this.partner.pos.x, this.partner.pos.z, Math.max(this.partner.pos.y, target.y)),
        Math.min(1, dt * 12)
      );
      const actDx = this.partner.pos.x - preX;
      const actDz = this.partner.pos.z - preZ;
      const aimYaw = (actDx * actDx + actDz * actDz > 0.0001) ? Math.atan2(actDx, actDz) : Math.atan2(dx, dz);
      const yDiff = Math.atan2(Math.sin(aimYaw - this.partner.yaw), Math.cos(aimYaw - this.partner.yaw));
      this.partner.yaw += yDiff * Math.min(1, dt * 12);
      this.partner.anim = spd >= 6.8 ? 'run' : 'walk';
      this.partner.rig.animate(this.partner.anim, dt, spd);
    } else {
      this.partner.stuckTimer = 0;
      this.partner.aiState = followActive ? 'WAIT_NEARBY' : 'HOME_IDLE';
      this.partner.pos.y = THREE.MathUtils.lerp(this.partner.pos.y, target.y, Math.min(1, dt * 12));
      if (followActive && this.player.pos.distanceTo(this.partner.pos) < 6.0) {
        const aim = Math.atan2(this.player.pos.x - this.partner.pos.x, this.player.pos.z - this.partner.pos.z);
        const yDiff = Math.atan2(Math.sin(aim - this.partner.yaw), Math.cos(aim - this.partner.yaw));
        this.partner.yaw += yDiff * Math.min(1, dt * 6);
      }
      this.partner.anim = 'idle';
      this.partner.rig.animate('idle', dt, 0);
    }
    this.partner.rig.group.position.copy(this.partner.pos);
    this.partner.rig.group.rotation.set(0, this.partner.yaw, 0);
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
        if (v.type === 'police' && !v.driver && !v.destroyed && !v._hiddenForRace) {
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
    // 360° Roller Coaster & Amusement Park Dynamic Riding Camera (Chase, 360° Seat POV & 360° Free Orbit across EVERY ride!)
    if (this.player.amusementRideState) {
      const xf = this.player.amusementRideState._lastTransform || this.map.amusementPark?.getRideTransform?.(this.player.amusementRideState);
      if (xf) {
        const mode = this.player.amusementCamMode || 'chase';
        const spdRatio = xf.speed ? THREE.MathUtils.clamp((xf.speed - 8.0) / 26.0, 0, 1) : 0;
        const targetFov = mode === 'pov' ? (72 + spdRatio * 15) : mode === 'free360' ? (66 + spdRatio * 8) : (64 + spdRatio * 9);
        if (Math.abs(this.camera.fov - targetFov) > 0.1) {
          this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-8 * dt));
          this.camera.updateProjectionMatrix();
        }
        if (mode === 'free360') {
          const focus = xf.pos.clone().add(this._tmpFlyVec.set(0, 0.55, 0));
          const r = this.rideOrbitDist;
          const tx = focus.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * r;
          const tz = focus.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * r;
          const minY = Math.max(0.75, (this.map.getMountainHeight?.(tx, tz) || 0) + 0.75);
          const ty = Math.max(minY, focus.y + Math.sin(this.camPitch) * r + 0.45);
          this._camTarget.set(tx, ty, tz);
          this.camera.position.lerp(this._camTarget, 1 - Math.exp(-16 * dt));
          this.camera.up.lerp(this._tmpTrainCam.set(0, 1, 0), 1 - Math.exp(-14 * dt)).normalize();
          this.camera.lookAt(focus);
          return;
        }
        if (mode === 'pov') {
          const blend = 1 - Math.exp(-22 * dt);
          const tgtPos = this._tmpWorkA.copy(xf.eyePov);
          if (spdRatio > 0.45) {
            const jitter = Math.sin(performance.now() * 0.065) * 0.014 * spdRatio;
            tgtPos.addScaledVector(xf.up, jitter);
          }
          const baseFwd = this._tmpWorkB.copy(xf.lookPov).sub(xf.eyePov).normalize();
          const baseUp = this._tmpWorkC.copy(xf.up || this._tmpTrainCam.set(0, 1, 0)).normalize();
          const rotFwd = baseFwd.applyAxisAngle(baseUp, this.rideLookYaw);
          const rotRight = this._tmpWorkD.crossVectors(rotFwd, baseUp);
          if (rotRight.lengthSq() < 0.0004) rotRight.set(1, 0, 0);
          rotRight.normalize();
          rotFwd.applyAxisAngle(rotRight, -this.rideLookPitch).normalize();
          const lookTgt = this._tmpWorkE.copy(tgtPos).addScaledVector(rotFwd, 20.0);
          this.camera.position.lerp(tgtPos, blend);
          this.camera.up.lerp(baseUp, 1 - Math.exp(-15 * dt)).normalize();
          this.camera.lookAt(lookTgt);
          return;
        }
        // Chase Mode (+ smooth 360° offset drag!)
        const blend = 1 - Math.exp(-14 * dt);
        const pivot = xf.chaseLook || xf.pos;
        const offset = this._tmpWorkA.copy(xf.chasePos).sub(pivot);
        if (Math.abs(this.rideLookYaw) > 0.001 || Math.abs(this.rideLookPitch) > 0.001) {
          offset.applyAxisAngle(this._tmpFlyVec.set(0, 1, 0), this.rideLookYaw);
          offset.y = Math.max(-pivot.y + 0.85, offset.y + this.rideLookPitch * 5.2);
        }
        const tgtPos = this._tmpWorkB.copy(pivot).add(offset);
        this.camera.position.lerp(tgtPos, blend);
        this.camera.up.lerp(xf.chaseUp || xf.up, 1 - Math.exp(-15 * dt)).normalize();
        this.camera.lookAt(pivot);
        return;
      }
    }
    if (this.player.vehicle !== this._lastCamVehicle) {
      this._lastCamVehicle = this.player.vehicle;
      this._f1CamRelReady = false;
      if (this.player.vehicle?.type === 'f1') {
        this.f1CamMode = 'close';
        this.airCockpitCam = false;
      }
    }
    if (this.camera.up.y < 0.999) this.camera.up.set(0, 1, 0);

    if (this.flightLookTimer > 0) this.flightLookTimer = Math.max(0, this.flightLookTimer - dt);
    if (this.trainLookTimer > 0) this.trainLookTimer = Math.max(0, this.trainLookTimer - dt);
    if (this.freeLookHoldTimer > 0) this.freeLookHoldTimer = Math.max(0, this.freeLookHoldTimer - dt);
    const onTrainSeated = this.player.trainCoachIdx > 0 && !!this.player.trainSeat;
    const onTrainWalking = this.player.trainCoachIdx > 0 && !this.player.trainSeat;
    const onFlightSeated = this.player.flightIdx >= 0 && !!this.player.flightSeat;
    const onFlightWalking = this.player.flightIdx >= 0 && !this.player.flightSeat;
    const onStationBench = !!(this.player.sittingSpot?.isStationBench);
    let onFootBobY = 0;
    let onFootBobX = 0;
    if (!this.player.vehicle && !onTrainSeated && !onTrainWalking && !onFlightSeated && !onFlightWalking && !onStationBench && !this.player.sittingSpot && !this.player.waterSlideState && !this.player.waterTubeState && !this.player.inWater) {
      const fSpd = Math.hypot(this.physics?.velX || 0, this.physics?.velZ || 0);
      const safeDt = Math.min(0.05, Math.max(0, dt || 0));
      if (this.player.onGround && fSpd > 0.35) {
        const strideLen = fSpd >= 5.2 ? 2.45 : 1.55;
        this._camBobPhase = (this._camBobPhase || 0) + (fSpd / strideLen) * Math.PI * 2 * safeDt;
        const bobAmpY = Math.min(0.036, 0.012 + fSpd * 0.0024);
        const bobAmpX = Math.min(0.014, 0.004 + fSpd * 0.0009);
        const tgtBobY = Math.sin(this._camBobPhase * 2) * bobAmpY;
        const tgtBobX = Math.cos(this._camBobPhase) * bobAmpX;
        const bAlpha = 1 - Math.exp(-16 * safeDt);
        this._camBobY = THREE.MathUtils.lerp(this._camBobY || 0, tgtBobY, bAlpha);
        this._camBobX = THREE.MathUtils.lerp(this._camBobX || 0, tgtBobX, bAlpha);
      } else {
        const settle = 1 - Math.exp(-10 * safeDt);
        this._camBobY = THREE.MathUtils.lerp(this._camBobY || 0, 0, settle);
        this._camBobX = THREE.MathUtils.lerp(this._camBobX || 0, 0, settle);
      }
      const landDip = this.player.landTimer > 0 ? Math.sin((this.player.landTimer / 0.24) * Math.PI) * -0.055 : 0;
      onFootBobY = (this._camBobY || 0) + landDip;
      onFootBobX = this._camBobX || 0;
    }
    this._camFocus.set(
      this.player.pos.x + Math.cos(this.camYaw) * onFootBobX,
      this.player.pos.y + (onTrainSeated || onFlightSeated ? 0.98 : onStationBench ? 0.92 : (onTrainWalking || onFlightWalking) ? 1.24 : 1.48) + onFootBobY,
      this.player.pos.z - Math.sin(this.camYaw) * onFootBobX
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

    const dragging = !!this.inputController.isDragging;
    if (!dragging && !activeFlightManualLook && !activeTrainManualLook) {
      if (this.player.vehicle && (Math.abs(this.player.vehicle.speed) > 1.0 || this.freeLookHoldTimer <= 0)) {
        const targetYaw = this.player.vehicle.group.rotation.y + Math.PI;
        const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
        const yawRate = this.player.vehicle.type === 'f1' ? 6.8 : 3.8;
        this.camYaw += diff * (1 - Math.exp(-yawRate * dt));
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
      } else if (this.player.waterSlideState || this.trackCamOnFoot && this.freeLookHoldTimer <= 0) {
        const targetYaw = this.player.yaw + Math.PI;
        const diff = Math.atan2(Math.sin(targetYaw - this.camYaw), Math.cos(targetYaw - this.camYaw));
        this.camYaw += diff * (1 - Math.exp((this.player.waterSlideState ? -4.8 : -2.6) * dt));
      }
    }

    const ceilY = (!onTrainSeated && !onTrainWalking && !onFlightSeated && !onFlightWalking && !this.player.vehicle)
      ? (this.map.getOverheadCeilingY?.(this._camFocus.x, this.player.pos.y, this._camFocus.z) ?? null)
      : null;

    const vehType = this.player.vehicle ? this.player.vehicle.type : null;
    const isF1Veh = vehType === 'f1';
    const f1Mode = isF1Veh
      ? ((this.airCockpitCam || this.f1CamMode === 'tcam') ? 'tcam' : (this.f1CamMode === 'wide' ? 'wide' : 'close'))
      : null;
    const vehSpd = this.player.vehicle ? Math.abs(this.player.vehicle.speed || 0) : 0;
    const vehBoost = (isF1Veh && this.player.vehicle) ? (this.player.vehicle.boostIntensity || 0) : 0;
    const vRef = this.player.vehicle;
    if (isF1Veh && vRef) {
      const kickTarget = vRef.audioFlags?.braking
        ? -0.26
        : ((vRef.fovKickTimer > 0 ? 0.34 : 0) + vehBoost * 0.44);
      this._f1CamLongKick = THREE.MathUtils.lerp(this._f1CamLongKick, kickTarget, 1 - Math.exp(-10 * dt));
      const apexTarget = (vRef.audioFlags?.steer || 0) * THREE.MathUtils.clamp(vehSpd / 85, 0, 1) * 0.95;
      this._f1CamApexLean = THREE.MathUtils.lerp(this._f1CamApexLean, apexTarget, 1 - Math.exp(-7 * dt));
    } else {
      this._f1CamLongKick = 0;
      this._f1CamApexLean = 0;
    }
    const spdPullBack = (vehType && vehType !== 'plane' && vehType !== 'jet' && vehType !== 'heli' && !this.airCockpitCam)
      ? (isF1Veh
          ? (THREE.MathUtils.clamp((vehSpd - 18) / 68, 0, 1) * (f1Mode === 'wide' ? 0.90 : 0.45) + vehBoost * (f1Mode === 'wide' ? 0.42 : 0.25) + this._f1CamLongKick)
          : (THREE.MathUtils.clamp((vehSpd - 14) / 76, 0, 1) * 1.15 + vehBoost * 0.55))
      : 0;
    if (isF1Veh && f1Mode !== 'tcam') {
      const f1Pos = this.player.vehicle.group.position;
      this._camFocus.set(f1Pos.x, f1Pos.y + 0.50, f1Pos.z);
    }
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
                      ? (isF1Veh
                          ? ((f1Mode === 'wide' ? 8.4 : 5.45) + spdPullBack)
                          : ((vehType === 'plane' || vehType === 'jet' || vehType === 'fighter' || vehType === 'heli' || vehType === 'boat' || vehType === 'truck') ? this.camDist + 4.8 : this.camDist + 2.4 + spdPullBack))
                      : this.camDist;
    const pitch = (onFlightSeated || onFlightWalking || windowTrainMode || roofTrainMode || exteriorTrainMode || vehType === 'plane' || vehType === 'jet' || vehType === 'fighter' || vehType === 'heli')
      ? THREE.MathUtils.clamp(this.camPitch, -1.08, 1.05)
      : (onTrainSeated || onTrainWalking)
        ? THREE.MathUtils.clamp(this.camPitch, -0.45, 0.35)
        : (ceilY !== null || onStationBench)
          ? THREE.MathUtils.clamp(this.camPitch, -0.88, 0.65)
          : THREE.MathUtils.clamp(this.camPitch, -1.15, 1.25);

    const isSkyPitch = pitch < -0.04 && !(onFlightSeated || onFlightWalking || windowTrainMode || roofTrainMode || onTrainSeated || onTrainWalking || ((vehType === 'plane' || vehType === 'jet' || vehType === 'fighter' || vehType === 'heli') && this.airCockpitCam));
    const skyBlend = isSkyPitch ? Math.min(1, (-pitch - 0.04) / 0.92) : 0;
    const dist = isSkyPitch ? THREE.MathUtils.lerp(baseDist, Math.min(baseDist, 2.45), skyBlend) : baseDist;

    const cx = this._camFocus.x + Math.sin(this.camYaw) * Math.cos(pitch) * dist;
    const groundCamFloor = this.player.inWater ? 0.55 : Math.max(0.45, this.player.pos.y + 0.42);
    const liftY = (exteriorFlightMode || exteriorTrainMode)
      ? 2.8
      : (onTrainSeated || onTrainWalking || onFlightSeated || onFlightWalking)
        ? 0.08
        : (ceilY !== null || onStationBench)
          ? 0.16
          : isF1Veh
            ? ((f1Mode === 'wide' ? 0.80 : 0.46) * (1 - skyBlend * 0.75))
            : (this.player.inWater ? 0.1 : 0.6 * (1 - skyBlend * 0.75));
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
          const minAirCamY = Math.max(2.0, this.map.getMountainHeight(fl.pos.x, fl.pos.z) + 1.5);
          this._camFocus.copy(fl.pos).add(this._tmpFlyVec.set(0, 2.4, 0));
          this._camTarget.set(
            this._camFocus.x + Math.sin(this.camYaw) * Math.cos(pitch) * Math.max(22, dist),
            Math.max(minAirCamY, this._camFocus.y + Math.sin(pitch) * Math.max(22, dist) + 3.2),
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
    } else if ((this.airCockpitCam || f1Mode === 'tcam') && this.player.vehicle) {
      // First-Person Cockpit / F1 T-Cam Pod / Hood / Rider View
      const v = this.player.vehicle;
      v.group.updateMatrixWorld(true);
      const localEye = vehType === 'heli'
        ? this._tmpWorkA.set(-0.34, 1.64, 1.52)
        : vehType === 'fighter'
          ? this._tmpWorkA.set(0, 1.88, 1.96)
          : vehType === 'jet'
          ? this._tmpWorkA.set(-0.30, 1.92, 3.25)
          : vehType === 'plane'
            ? this._tmpWorkA.set(-0.30, 1.44, 0.35)
            : vehType === 'truck'
              ? this._tmpWorkA.set(-0.52, 2.26, 2.55)
              : vehType === 'auto'
                ? this._tmpWorkA.set(0, 1.38, 0.56)
                : (vehType === 'bike' || vehType === 'cycle')
                  ? this._tmpWorkA.set(0, 1.34, 0.25)
                  : vehType === 'boat'
                    ? this._tmpWorkA.set(-0.36, 1.28, 0.70)
                    : vehType === 'f1'
                      ? this._tmpWorkA.set(0, 1.32, -0.24)
                      : this._tmpWorkA.set(-0.38, vehType === 'suv' || vehType === 'police' ? 1.42 : 1.28, 0.52);
      const eyeW = localEye.applyMatrix4(v.group.matrixWorld);
      this._camTarget.copy(eyeW);
      if (vehType === 'fighter' && !dragging && this.freeLookHoldTimer <= 0) {
        this._tmpWorkB.set(0, 1.84, 42).applyMatrix4(v.group.matrixWorld);
        this._camFocus.copy(this._tmpWorkB);
        this._tmpFlyVec.set(0, 1, 0).transformDirection(v.group.matrixWorld).normalize();
        this.camera.up.lerp(this._tmpFlyVec, 1 - Math.exp(-10 * dt)).normalize();
      } else if (isF1Veh && !dragging && this.freeLookHoldTimer <= 0) {
        const vy = v.group.rotation.y;
        this._camFocus.set(eyeW.x + Math.sin(vy) * 42, eyeW.y - 0.14, eyeW.z + Math.cos(vy) * 42);
      } else {
        const dx = -Math.sin(this.camYaw) * Math.cos(pitch) * 40;
        const dy = -Math.sin(pitch) * 40;
        const dz = -Math.cos(this.camYaw) * Math.cos(pitch) * 40;
        this._camFocus.set(eyeW.x + dx, eyeW.y + dy, eyeW.z + dz);
      }
    } else if (vehType === 'fighter' && this.player.vehicle && !this.airCockpitCam) {
      // Heroic Ace Combat / GTA V 3rd-Person Fighter Chase Camera (Full 9.56m wingspan + exhaust framed at ~40% from bottom)
      const v = this.player.vehicle;
      v.group.updateMatrixWorld(true);
      const spdRatio = Math.min(1, Math.abs(v.speed || 0) / 110);
      const abExtra = (this.keys?.ShiftLeft || this.keys?.ShiftRight) ? 1.8 : 0;
      const chaseBack = 13.8 + spdRatio * 1.2 + abExtra;
      if (!dragging && this.freeLookHoldTimer <= 0) {
        this._tmpWorkA.set(0, 3.8, -chaseBack).applyMatrix4(v.group.matrixWorld);
        this._tmpWorkB.set(0, 2.2, 10.5).applyMatrix4(v.group.matrixWorld);
      } else {
        this._tmpWorkB.set(0, 1.8, 2.0).applyMatrix4(v.group.matrixWorld);
        this._tmpWorkA.set(
          this._tmpWorkB.x + Math.sin(this.camYaw) * Math.cos(pitch) * chaseBack,
          this._tmpWorkB.y + Math.sin(pitch) * chaseBack + 2.8,
          this._tmpWorkB.z + Math.cos(this.camYaw) * Math.cos(pitch) * chaseBack
        );
      }
      const terrainFloor = Math.max(1.2, (this.map?.getSurfaceHeight?.(this._tmpWorkA.x, this._tmpWorkA.z, 0) ?? 0) + 1.5);
      if (this._tmpWorkA.y < terrainFloor) this._tmpWorkA.y = terrainFloor;
      if (!this._fighterChasePos) this._fighterChasePos = this._tmpWorkA.clone();
      else this._fighterChasePos.lerp(this._tmpWorkA, 1 - Math.exp(-14 * dt));
      if (!this._fighterLookAt) this._fighterLookAt = this._tmpWorkB.clone();
      else this._fighterLookAt.lerp(this._tmpWorkB, 1 - Math.exp(-16 * dt));
      this._camTarget.copy(this._fighterChasePos);
      this._camFocus.copy(this._fighterLookAt);
      // Gentle 30% bank sync on camera up
      const bankRoll = (v.group.rotation.z || 0) * 0.30;
      this._tmpFlyVec.set(-Math.sin(bankRoll), Math.cos(bankRoll), 0).applyAxisAngle(this._tmpWorkC.set(0, 1, 0), v.group.rotation.y || 0).normalize();
      this.camera.up.lerp(this._tmpFlyVec, 1 - Math.exp(-8 * dt)).normalize();
    } else if ((onTrainSeated || onTrainWalking) && this.map.train) {
      const tSys = this.map.train;
      const coach = tSys.getTrain(this.player.trainIdx)?.coaches[this.player.trainCoachIdx];
      if (coach) {
        if (exteriorTrainMode) {
          this._camFocus.copy(coach.group.position).add(this._tmpTrainCam.set(0, 2.3, 0));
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
      // Prevent camera clipping through parked or moving vehicles along the sightline
      if (this.vehicles?.length) {
        const probe = this._tmpWorkA;
        const stepsV = 8;
        let blockedAt = -1;
        for (let k = 1; k <= stepsV && blockedAt < 0; k++) {
          probe.lerpVectors(this._camFocus, this._camTarget, k / stepsV);
          for (let vi = 0; vi < this.vehicles.length; vi++) {
            const v = this.vehicles[vi];
            if (v === this.player.vehicle || v.type === 'cycle' || v.type === 'bike') continue;
            const vp = v.group.position;
            const ddx = probe.x - vp.x;
            const ddz = probe.z - vp.z;
            if (ddx * ddx + ddz * ddz > 49) continue;
            const topH = (v.type === 'truck' || v.type === 'heli' || v.type === 'plane' || v.type === 'jet') ? 3.4 : 2.1;
            if (probe.y < vp.y - 0.1 || probe.y > vp.y + topH) continue;
            const vyaw = v.group.rotation.y;
            const cyaw = Math.cos(-vyaw);
            const syaw = Math.sin(-vyaw);
            const lx = ddx * cyaw - ddz * syaw;
            const lz = ddx * syaw + ddz * cyaw;
            if (Math.abs(lx) < v.halfW + 0.34 && Math.abs(lz) < v.halfL + 0.34) {
              blockedAt = k;
              break;
            }
          }
        }
        if (blockedAt > 0) {
          this._camTarget.lerpVectors(this._camFocus, this._camTarget, Math.max(0.28, (blockedAt - 1) / stepsV));
        }
      }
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

    const speedFovGain = (this.player.vehicle && vehType !== 'plane' && vehType !== 'jet' && vehType !== 'heli')
      ? (isF1Veh
          ? (THREE.MathUtils.clamp((vehSpd - 14) / 122, 0, 1) * (f1Mode === 'tcam' ? 12.0 : 15.0) + vehBoost * (f1Mode === 'tcam' ? 3.2 : 4.2) + ((this.player.vehicle.fovKickTimer > 0) ? 1.8 : 0))
          : (THREE.MathUtils.clamp((vehSpd - 14) / 76, 0, 1) * 9.5 + vehBoost * 5.0))
      : 0;
    const baseVehFov = isF1Veh ? (f1Mode === 'tcam' ? 64 : f1Mode === 'wide' ? 60 : 58) : 62;
    const targetFov = (this.player.flightIdx >= 0)
      ? (this.player.flightCamMode === 'sky' ? 72 : (this.player.flightCamMode === 'window' || tailWingFlightMode) ? 68 : 64)
      : (this.player.trainCoachIdx > 0)
        ? (exteriorTrainMode ? 72 : (windowTrainMode || roofTrainMode) ? 68 : 62)
        : (vehType === 'fighter') ? ((this.airCockpitCam ? 68 : 65) + ((this.keys?.ShiftLeft || this.keys?.ShiftRight) ? (this.airCockpitCam ? 6 : 8) : 0))
        : (vehType === 'plane' || vehType === 'jet' || vehType === 'heli') ? (this.airCockpitCam ? 70 : 65) : (baseVehFov + speedFovGain);

    // Heroic F1 Chase LookAt Horizon Lead (aims ahead down track during driving + apex lean, orbits car smoothly when dragging)
    if (isF1Veh && f1Mode !== 'tcam' && !isSkyPitch) {
      const f1Pos = this.player.vehicle.group.position;
      const aimX = -Math.sin(this.camYaw);
      const aimZ = -Math.cos(this.camYaw);
      const rightX = Math.cos(this.camYaw);
      const rightZ = -Math.sin(this.camYaw);
      const freeLookFade = (!dragging && this.freeLookHoldTimer <= 0) ? 1.0 : 0.12;
      const leadDist = (f1Mode === 'wide' ? 14.0 : 9.8) * freeLookFade;
      const apexOff = this._f1CamApexLean * freeLookFade;
      this._camFocus.set(
        f1Pos.x + aimX * leadDist + rightX * apexOff,
        f1Pos.y + THREE.MathUtils.lerp(0.80, 1.24, freeLookFade),
        f1Pos.z + aimZ * leadDist + rightZ * apexOff
      );
    }

    if (this.player.vehicle && vehType !== 'plane' && vehType !== 'jet' && vehType !== 'heli') {
      const offRd = this.map?.isOnDrivableSurface && !this.map.isOnDrivableSurface(this.player.vehicle.group.position.x, this.player.vehicle.group.position.z);
      const onKerbVib = isF1Veh && (this.player.vehicle._kerbVibTimer || 0) > 0;
      if (vehSpd > 44.4 || (offRd && vehSpd > 16) || onKerbVib) {
        const spdVibScale = isF1Veh ? THREE.MathUtils.clamp((vehSpd - 44.4) / 86, 0.25, 1.85) : 1.0;
        const vibAmp = (offRd ? 0.013 : onKerbVib ? 0.016 : (isF1Veh ? 0.011 : 0.009)) * Math.max(0.45, spdVibScale);
        const vt = performance.now() * 0.062;
        this._camTarget.x += Math.sin(vt * 1.13) * vibAmp * 0.65;
        this._camTarget.y += Math.cos(vt) * vibAmp;
      }
    }
    let camProjDirty = false;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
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
      this.sky.sunLight.castShadow = !inClubInterior && this.lighting?.graphicsPreset !== 'low';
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
    if (this.sky) {
      this.sky._cloudHiddenOutdoor = inClubInterior;
      if (this.sky.cloudDome && this.sky.cloudDome.visible !== !inClubInterior) {
        this.sky.cloudDome.visible = !inClubInterior;
      }
    }
    const envProps = this.map?.environmentProps;
    if (envProps) {
      const showOutdoorProps = !inClubInterior;
      if (envProps.trunkInst && envProps.trunkInst.visible !== showOutdoorProps) envProps.trunkInst.visible = showOutdoorProps;
      if (envProps.crownInst && envProps.crownInst.visible !== showOutdoorProps) envProps.crownInst.visible = showOutdoorProps;
      if (envProps.rockInst && envProps.rockInst.visible !== showOutdoorProps) envProps.rockInst.visible = showOutdoorProps;
      if (envProps.grassInst && envProps.grassInst.visible !== showOutdoorProps) envProps.grassInst.visible = showOutdoorProps;
      if (envProps.bushInst && envProps.bushInst.visible !== showOutdoorProps) envProps.bushInst.visible = showOutdoorProps;
    }

    // Rigid Frame Lock inside high-speed planes/helicopters/trains + critically damped F1 car follow (zero 300+ km/h drift)
    const rigidAirOrCabin = onTrainSeated || onTrainWalking || onFlightSeated || onFlightWalking || vehType === 'plane' || vehType === 'jet' || vehType === 'fighter' || vehType === 'heli' || (isF1Veh && f1Mode === 'tcam');
    if (rigidAirOrCabin || rigidAirOrCabin !== !!this._wasInTrainCoach) {
      this._wasInTrainCoach = rigidAirOrCabin;
      this.camera.position.copy(this._camTarget);
    } else if (isF1Veh) {
      const f1Pos = this.player.vehicle.group.position;
      this._tmpF1DesiredRel.copy(this._camTarget).sub(f1Pos);
      if (!this._f1CamRelReady) {
        this._f1CamRelOffset.copy(this._tmpF1DesiredRel);
        this._f1CamRelReady = true;
      } else {
        this._f1CamRelOffset.lerp(this._tmpF1DesiredRel, 1 - Math.exp(-18 * dt));
      }
      this.camera.position.copy(f1Pos).add(this._f1CamRelOffset);
      this.camera.up.set(0, 1, 0);
    } else {
      const smoothRate = (this.player.isPassenger && this.player.vehicle) ? 12 : 22;
      const camSmooth = 1 - Math.exp(-smoothRate * dt);
      this.camera.position.lerp(this._camTarget, camSmooth);
    }
    const inFighterCockpit = vehType === 'fighter' && Boolean(this.airCockpitCam);
    if (this.player?.group) {
      this.player.group.visible = !inFighterCockpit;
    }
    if (this.player?.vehicle?.fighterCanopy) {
      this.player.vehicle.fighterCanopy.visible = !inFighterCockpit;
    }
    if (this.player?.vehicle?.fighterCanopyBow) {
      this.player.vehicle.fighterCanopyBow.visible = !inFighterCockpit;
    }
    if (vehType !== 'fighter') {
      this._fighterChasePos = null;
      this._fighterLookAt = null;
      if (this.camera.up.y < 0.999) this.camera.up.set(0, 1, 0);
    }
    this.camera.lookAt(this._camFocus);
  }

  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000));
    this.lastTime = now;

    const camWaterLoop = this.map.getWaterLevel(this.camera.position.x, this.camera.position.z, this.camera.position.y);
    const camUnderwater = camWaterLoop !== null && this.camera.position.y < camWaterLoop - 0.05;
    const vehSpd = this.player.vehicle ? Math.abs(this.player.vehicle.speed || 0) : 0;
    const shadowLead = this.player.vehicle
      ? (12 + Math.min(20, vehSpd * 0.28))
      : 9;
    this._tmpShadowAhead.set(-Math.sin(this.camYaw) * shadowLead, 0, -Math.cos(this.camYaw) * shadowLead);
    const isMovingKeys = Boolean(this.keys?.KeyW || this.keys?.KeyS || this.keys?.KeyA || this.keys?.KeyD || this.keys?.ArrowUp || this.keys?.ArrowDown);
    const isSprintHeld = Boolean(this.keys?.ShiftLeft || this.keys?.ShiftRight);
    const movingFast = this.started && (vehSpd > 3.5 || (isMovingKeys && isSprintHeld) || this.forwardHoldTime > 0.35);
    this.lighting.update(dt, this.player.pos, camUnderwater, this._tmpShadowAhead, movingFast);
    const syncedTimeSec = this.mp.connected ? this.mp.getSyncedTimeSec() : null;
    this.map.update(dt, this.player.pos, this.sound, this.hud, this.particles, this.vehicles, syncedTimeSec);
    if (this.started) {
      this.f1Race?.update?.(dt);
      this.map.f1Loop?.updateCrowd?.(dt, this.player.pos, this.player.vehicle, this.sound, this.lighting?.graphicsPreset);
      this.sound?.updateF1CrowdSpatialAudio?.(dt, this.player.pos, this.map.f1Loop?.grandstandCenters, this.player.vehicle);
      this.map.f1Loop?.updateLapTimer?.(
        dt,
        this.player.pos,
        this.player.vehicle,
        this.hud,
        this.mp,
        this.getPlayerDisplayName(),
        !!this.f1Race?.isRaceActive?.(),
        this.sound
      );
    }
    if (this.started && !this.player.amusementRideState && !this.player.vehicle) {
      const autoCoaster = this.map.amusementPark?.consumePendingAutoBoard?.();
      if (autoCoaster) {
        this.player.sittingSpot = null;
        this.player.waterSlideState = null;
        this.player.waterTubeState = null;
        this.player.amusementRideState = autoCoaster;
        this.player.amusementCamMode = 'chase';
        this.rideLookYaw = 0;
        this.rideLookPitch = 0;
        this.sound.playSmsPing();
        this.hud.toast('🐉 Dragon Coaster Station par ruk gaya — aap automatic VIP Front Seat par baith gaye! (15s Boarding)', 4200);
      }
    }
    this.particles.update(dt);

    if (!this.started) {
      const angle = now * 0.00012;
      this.camera.position.set(Math.sin(angle) * 140, 52, -110 + Math.cos(angle) * 110);
      this.camera.lookAt(0, 6, -205);
      this.lighting.render(this.camera);
      return;
    }

    // Auto-select lower GFX after 2.2s if unpinned preset averages < 35 FPS on integrated GPUs
    if (!this._autoTuneDone && !this._gfxUserPinned && (this.lighting.graphicsPreset === 'high' || this.lighting.graphicsPreset === 'med')) {
      this._autoTuneTime += dt;
      this._autoTuneFrames += 1;
      if (this._autoTuneTime >= 2.2) {
        const avgFps = this._autoTuneFrames / this._autoTuneTime;
        this._autoTuneTime = 0;
        this._autoTuneFrames = 0;
        if (avgFps < 35) {
          const next = this.lighting.graphicsPreset === 'high' ? 'med' : 'low';
          this.applyGraphicsPreset(next, false, false);
          this._autoTuneDone = (next === 'low');
          this.hud?.toast?.(`⚡ Auto-tuned GFX: ${next.toUpperCase()} (${Math.round(avgFps)} FPS) for smooth play`, 2800);
        } else {
          this._autoTuneDone = true;
        }
      }
    }

    this.updatePlayerAndAI(dt);
    if (this.player.vehicle?.type === 'fighter' && this.inputController?.getMovementInput?.(Boolean(this._lastModalOpen))?.fireCannon) {
      this.fighterSys?.fireCannon?.(this.player.vehicle);
    }
    this.fighterSys?.update?.(dt, this.player.vehicle, this.camera, this.player.pos, this.lighting.graphicsPreset === 'low');
    this.hud?.updateFighterHUD?.(this.player.vehicle, this.fighterSys, Boolean(this.keys?.ShiftLeft || this.keys?.ShiftRight));
    this.map.schoolCampus?.update(dt, this.sky.timeHours, this.player.pos, this.sound, this.hud);
    this.npcs.update(dt, this.sky.isNight(), false, this.player.pos, this.vehicles);
    const inClubCeil = this.player.pos.x >= -276 && this.player.pos.x <= -208 && this.player.pos.z >= 158 && this.player.pos.z <= 232 && !this.player.vehicle;
    if (this.sky.cloudInst && inClubCeil) this.sky.cloudInst.visible = false;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v._hiddenForRace) { v.group.visible = false; continue; }
      if (v === this.player.vehicle) { v.setLOD(true, true); continue; }
      const dSq = this.player.pos.distanceToSquared(v.group.position);
      const maxDSq = inClubCeil ? 0 : (v.type === 'plane' || v.type === 'jet' || v.type === 'fighter' || v.type === 'heli') ? 150 * 150 : 80 * 80;
      v.setLOD(dSq <= maxDSq, !inClubCeil && dSq <= 18 * 18);
    }
    this.updateStealth(dt);
    this.updateStoryTriggers();
    this.checkAutoGreetFamily(dt);
    this.updateWantedPolice(dt);
    this.updateCamera(dt);
    const fVeh = this.player.vehicle?.type === 'fighter' ? this.player.vehicle : null;
    if (fVeh?._touchdownSoundReq) {
      fVeh._touchdownSoundReq = false;
      this.sound?.playLandChirp?.();
    }
    const totalFighterShake = (this.fighterSys?.cannonRecoil || 0) + (this.fighterSys?.missileKick || 0) + (this.fighterSys?.blastShake || 0);
    if (totalFighterShake > 0.002) {
      this.camera.position.x += (Math.random() - 0.5) * totalFighterShake;
      this.camera.position.y += (Math.random() - 0.5) * totalFighterShake;
    }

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

    // Beacon pulse & Automatic GPS Arrival Clearing
    if (this.beaconMesh.visible) {
      const s = 1 + Math.sin(now * 0.006) * 0.14;
      this.beaconMesh.scale.set(s, s, 1);
      if (this.hud.waypointPos) {
        const wpDist = Math.hypot(this.player.pos.x - this.hud.waypointPos.x, this.player.pos.z - this.hud.waypointPos.z);
        if (wpDist <= Math.max(10, this.hud.waypointRadius || 12)) {
          const arrived = this.hud.waypointName || 'Destination';
          this.setGPSWaypoint(null);
          this.sound.playSmsPing();
          this.hud.toast(`📍 Arrived at ${arrived}! GPS cleared.`);
        }
      }
    }

    // Interaction prompt check (prioritize close [F] vehicles/trains/flights over ambient talk zones!)
    const fBoard = (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0)
      ? this.map.airportTraffic?.getBoardCandidate(this.player.pos) : null;
    const tBoard = (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0)
      ? this.map.train?.getBoardCandidate(this.player.pos) : null;
    let nearVeh = null;
    let nearVD = Infinity;
    if (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0) {
      for (const v of this.vehicles) {
        if (v.destroyed || v._hiddenForRace) continue;
        const d = this.player.pos.distanceTo(v.group.position);
        const reach = Vehicle.getBoardReach(v.type);
        if (d < reach && d < nearVD) { nearVD = d; nearVeh = v; }
      }
    }
    if (!nearVeh) nearVD = 5.0;
    const nearTraffic = (!this.player.vehicle && this.player.trainCoachIdx <= 0 && this.player.flightIdx < 0)
      ? this.npcs.getNearestTrafficVehicle?.(this.player.pos, 4.6) : null;
    const td = nearTraffic ? this.player.pos.distanceTo(nearTraffic.group.position) : 999;
    const inter = this.getNearestInteraction();

    if (this.player.amusementRideState) {
      this.hud.setInteractPrompt(false);
    } else if (this.player.waterSlideState) {
      this.hud.setInteractPrompt(true, `Sliding ${this.player.waterSlideState.slide.name} — Exit`, 'F');
    } else if (this.player.waterTubeState) {
      this.hud.setInteractPrompt(true, 'Floating on Lazy River Tube — Hop Off', 'F');
    } else if (this.player.flightIdx >= 0 || this.player.trainCoachIdx > 0) {
      if (inter) this.hud.setInteractPrompt(true, inter.label, inter.key || 'E');
      else this.hud.setInteractPrompt(false);
    } else if (this.player.sittingSpot) {
      this.hud.setInteractPrompt(true, 'Stand Up', 'F');
    } else if (fBoard) {
      this.hud.setInteractPrompt(true, `Board ${fBoard.flight.airline} ${fBoard.flight.code} (${Math.ceil(fBoard.flight.dwellRemaining)}s)`, 'F');
    } else if (tBoard && Math.abs(tBoard.train.speed) < 6.5) {
      this.hud.setInteractPrompt(true, `Board ${tBoard.train.number} ${tBoard.train.name} (or walk inside)`, 'F');
    } else if (nearTraffic && td < 3.8 && (!nearVeh || td < nearVD)) {
      this.hud.setInteractPrompt(true, `Stop & Drive ${nearTraffic.label}`, 'F');
    } else if (nearVeh && (nearVD < 3.8 || !inter)) {
      this.hud.setInteractPrompt(true, `Ride / Drive ${nearVeh.name}`, 'F');
    } else if (inter) {
      this.hud.setInteractPrompt(true, inter.label, inter.key || 'E');
    } else if (nearTraffic) {
      this.hud.setInteractPrompt(true, `Stop & Drive ${nearTraffic.label}`, 'F');
    } else {
      this.hud.setInteractPrompt(false);
    }

    // Send Network State + Periodic 1 Hz Host World Snapshot + Voice Speaking Meter
    this.voice?.update?.(dt);
    if (this.playMode === 'host' && this.mp.peers.size > 0) {
      this._worldSnapshotTimer += dt;
      if (this._worldSnapshotTimer >= 1.0) {
        this._worldSnapshotTimer = 0;
        this.mp.broadcastReliable(this._buildWorldSnapshot());
      }
    }
    const vehIdx = this.player.vehicle ? this.vehicles.indexOf(this.player.vehicle) : -1;
    this.mp.sendStateThrottled(dt, {
      x: Number(this.player.pos.x.toFixed(2)),
      y: Number(this.player.pos.y.toFixed(2)),
      z: Number(this.player.pos.z.toFixed(2)),
      yaw: Number(this.player.yaw.toFixed(3)),
      anim: this.player.anim,
      pvx: Number((this.physics?.velX || 0).toFixed(2)),
      pvz: Number((this.physics?.velZ || 0).toFixed(2)),
      pvy: Number((this.player.vy || 0).toFixed(2)),
      pkd: this.physics?.knockdownTimer > 0 ? Number((1.55 - this.physics.knockdownTimer).toFixed(2)) : 0,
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
      vboost: vehIdx >= 0 ? !!(this.player.vehicle.isBoosting || this.player.vehicle.autoPopActiveTimer > 0) : false,
      vdrs: vehIdx >= 0 ? !!this.player.vehicle.drsOpen : false,
      vsteer: vehIdx >= 0 ? Number((this.player.vehicle.audioFlags?.steer || 0).toFixed(2)) : 0,
      vbrk: vehIdx >= 0 ? !!this.player.vehicle.audioFlags?.braking : false,
      vhp: vehIdx >= 0 ? Math.round(this.player.vehicle.hp) : 0,
    });

    // HUD & Minimap Update (throttle DOM + cached-canvas minimap blit to ~10 Hz for smooth pacing)
    this.minimapTimer += dt;
    if (this.minimapTimer >= 0.10) {
      this.minimapTimer = 0;
      const onlineCount = this.mp.getPeerCount();
      const onlineStr = this.roomMode === 'squad'
        ? `SQUAD ${onlineCount}/${this.maxPlayers}${this.mp.pingMs != null ? ` • ${this.mp.pingMs}ms` : ''}`
        : (this.mp.pingMs != null ? `2P ONLINE • ${this.mp.pingMs}ms` : '2P ONLINE');
      const errOrWaitText = (this.mp.lastStatus === 'error' && this.mp.lastStatusShort)
        ? this.mp.lastStatusShort
        : (this.roomMode === 'squad' ? `SQUAD 1/${this.maxPlayers}` : 'WAITING 2P');
      this.hud.updateTopBar({
        dayMode: this.sky.getDayNight(),
        hp: this.player.hp,
        cash: this.player.cash,
        wanted: this.player.wanted,
        mpOnline: this.mp.connected,
        mpText: this.mp.connected ? onlineStr : this.playMode === 'solo' ? 'SOLO AI' : errOrWaitText,
        locationName: this.map.getLocationName(this.player.pos.x, this.player.pos.z, this.player.pos.y),
        roadLabel: this.map.getRoadConnectionLabel(this.player.pos.x, this.player.pos.z, this.player.pos.y),
      });
      this.hud._airportTrafficRef = this.map.airportTraffic;
      this.hud.drawMinimap(
        this.player.pos,
        this.camYaw,
        this.roomMode === 'squad' ? null : this.partner.pos,
        this.map.zones,
        this.npcs.npcs,
        this.player.wanted,
        this.map.train,
        this._remotePlayerHudList,
        this.roomMode === 'squad' ? this.map.playerHouses : null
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

    const streakVeh = this.player.vehicle;
    const streakKmh = streakVeh ? Math.abs(streakVeh.speed || 0) * 3.6 : 0;
    const streakBoost = !!(streakVeh && streakVeh.type === 'f1' && (streakVeh.isBoosting || streakVeh.autoPopActiveTimer > 0));
    const streakSteer = streakVeh?.audioFlags?.steer || 0;
    const use3DStreaks = Boolean(streakVeh && streakVeh.type === 'f1');
    this._updateWindStreaks(dt, streakKmh, streakBoost, use3DStreaks);
    this.hud.updateSpeedStreaks(dt, streakKmh, streakBoost, !!streakVeh && !use3DStreaks, streakSteer);

    this._applyCameraFrustumCull();
    this.lighting.render(this.camera);
    this._restoreCameraFrustumCull();
  }

  _initWindStreaks() {
    const asset = getF1FlameSharedAssets();
    const maxN = 28;
    const geo = new THREE.PlaneGeometry(0.038, 1.35);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: asset.wispTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(geo, mat, maxN);
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.frustumCulled = false;
    inst.visible = false;
    inst.userData.noSSAO = true;
    this.scene.add(inst);
    this._windStreakInst = inst;
    this._windStreakMat = mat;
    this._windZAxis = new THREE.Vector3(0, 0, 1);
    this._windStreakData = Array.from({ length: maxN }, (_, i) => {
      const ang = (i / maxN) * Math.PI * 2 + (i % 3) * 0.14;
      const rad = 2.55 + (i % 5) * 0.34;
      return {
        ang,
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * (rad * 0.64),
        zPhase: (i * 0.37) % 1,
        speed: 1.55 + (i % 4) * 0.35,
        len: 0.85 + (i % 3) * 0.42,
      };
    });
  }

  _updateWindStreaks(dt, kmh, isBoosting, show) {
    const inst = this._windStreakInst;
    if (!inst) return;
    if (!show || kmh < 170) {
      inst.visible = false;
      return;
    }
    const lowGfx = this.lighting?.graphicsPreset === 'low';
    const activeN = lowGfx ? 14 : 28;
    inst.count = activeN;
    inst.visible = true;
    const frac = THREE.MathUtils.clamp((kmh - 170) / 330, 0, 1);
    const surge = Math.min(1, frac * 0.88 + (isBoosting ? 0.28 : 0));
    this._windStreakMat.opacity = 0.08 + surge * 0.42;
    this._windStreakMat.color.setHex(isBoosting || kmh >= 340 ? 0xa5f3fc : 0xf1f5f9);
    this._streakBaseQuat.copy(this.camera.quaternion);
    const slots = this._windStreakData;
    const rate = dt * (1.7 + surge * 3.8);
    for (let i = 0; i < activeN; i++) {
      const s = slots[i];
      s.zPhase = (s.zPhase + rate * s.speed) % 1;
      const localZ = -14.5 + s.zPhase * 12.0;
      this._streakPos.set(s.x, s.y, localZ).applyQuaternion(this._streakBaseQuat).add(this.camera.position);
      this._streakQuat.setFromAxisAngle(this._windZAxis, s.ang - Math.PI / 2).premultiply(this._streakBaseQuat);
      this._streakScale.set(1, 1, s.len * (0.85 + surge * 1.65));
      this._streakMat4.compose(this._streakPos, this._streakQuat, this._streakScale);
      inst.setMatrixAt(i, this._streakMat4);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  _initZoneCullGroups() {
    this._zoneCullGroups = [];
    const candidates = [this.map?.waterPark?.root, this.map?.amusementPark?.root];
    const tmpBox = new THREE.Box3();
    for (let i = 0; i < candidates.length; i++) {
      const root = candidates[i];
      if (!root) continue;
      root.updateMatrixWorld(true);
      tmpBox.setFromObject(root);
      if (tmpBox.isEmpty()) continue;
      const sphere = new THREE.Sphere();
      tmpBox.getBoundingSphere(sphere);
      sphere.radius += 16;
      this._zoneCullGroups.push({ root, sphere });
    }
  }

  _applyCameraFrustumCull() {
    if (!this.camera || !this._camFrustum) return;
    if (!this._zoneCullGroups && this.map) this._initZoneCullGroups();
    this.camera.updateMatrixWorld();
    this._camProjScreenMat.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this._camFrustum.setFromProjectionMatrix(this._camProjScreenMat);
    const culled = this._frustumCulled;
    culled.length = 0;
    const pPos = this.player?.pos;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (v === this.player.vehicle || v._hiddenForRace || !v.group.visible) continue;
      const dSq = pPos ? pPos.distanceToSquared(v.group.position) : 9999;
      if (dSq <= 32 * 32) continue;
      const rad = (v.type === 'plane' || v.type === 'jet' || v.type === 'fighter' || v.type === 'heli') ? 26 : 7.5;
      this._frustumSphere.set(v.group.position, rad);
      if (!this._camFrustum.intersectsSphere(this._frustumSphere)) {
        v.group.visible = false;
        culled.push(v.group);
      }
    }

    const npcList = this.npcs?.list;
    if (npcList) {
      for (let i = 0; i < npcList.length; i++) {
        const g = npcList[i]?.rig?.group;
        if (!g || !g.visible) continue;
        if (pPos && pPos.distanceToSquared(g.position) <= 28 * 28) continue;
        this._frustumSphere.set(g.position, 2.2);
        if (!this._camFrustum.intersectsSphere(this._frustumSphere)) {
          g.visible = false;
          culled.push(g);
        }
      }
    }

    const traffic = this.npcs?.traffic;
    if (traffic) {
      for (let i = 0; i < traffic.length; i++) {
        const g = traffic[i]?.group;
        if (!g || !g.visible) continue;
        if (pPos && pPos.distanceToSquared(g.position) <= 30 * 30) continue;
        this._frustumSphere.set(g.position, 5.5);
        if (!this._camFrustum.intersectsSphere(this._frustumSphere)) {
          g.visible = false;
          culled.push(g);
        }
      }
    }

    const zones = this._zoneCullGroups;
    if (zones) {
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        if (!z.root.visible) continue;
        const safeR = z.sphere.radius + 30;
        if (pPos && pPos.distanceToSquared(z.sphere.center) <= safeR * safeR) continue;
        if (!this._camFrustum.intersectsSphere(z.sphere)) {
          z.root.visible = false;
          culled.push(z.root);
        }
      }
    }

    const trains = this.map?.train?.trains;
    if (trains) {
      for (let ti = 0; ti < trains.length; ti++) {
        const coaches = trains[ti]?.coaches;
        if (!coaches) continue;
        for (let ci = 0; ci < coaches.length; ci++) {
          const g = coaches[ci]?.group;
          if (!g || !g.visible) continue;
          if (pPos && pPos.distanceToSquared(g.position) <= 34 * 34) continue;
          this._frustumSphere.set(g.position, 14);
          if (!this._camFrustum.intersectsSphere(this._frustumSphere)) {
            g.visible = false;
            culled.push(g);
          }
        }
      }
    }

    const flights = this.map?.airportTraffic?.flights;
    if (flights) {
      for (let fi = 0; fi < flights.length; fi++) {
        const g = flights[fi]?.group;
        if (!g || !g.visible) continue;
        if (pPos && pPos.distanceToSquared(g.position) <= 36 * 36) continue;
        this._frustumSphere.set(g.position, 26);
        if (!this._camFrustum.intersectsSphere(this._frustumSphere)) {
          g.visible = false;
          culled.push(g);
        }
      }
    }

    const helis = this.map?.airportTraffic?.patrolHelis;
    if (helis) {
      for (let hi = 0; hi < helis.length; hi++) {
        const g = helis[hi]?.group;
        if (!g || !g.visible) continue;
        if (pPos && pPos.distanceToSquared(g.position) <= 34 * 34) continue;
        this._frustumSphere.set(g.position, 10);
        if (!this._camFrustum.intersectsSphere(this._frustumSphere)) {
          g.visible = false;
          culled.push(g);
        }
      }
    }
  }

  _restoreCameraFrustumCull() {
    const culled = this._frustumCulled;
    for (let i = 0; i < culled.length; i++) {
      culled[i].visible = true;
    }
    culled.length = 0;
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
