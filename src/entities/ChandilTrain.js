import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStaticSubtree, getCachedMaterial } from '../world/PBRMaps.js';
import { createAtlasSignMesh } from '../world/Textures.js';

export const STATION_DWELL_SECONDS = 60; // Full 1-minute stop at all 3 stations!
export const TRACK_OFFSETS = [0, 3.10, 6.20, 9.30]; // 4 Parallel Broad-Gauge Railway Tracks!

// Base Loop Centerline (Track 0):
// North straight runs at Z = -92.0 so 4 tracks (-92.0..-101.3) leave clean space for BOTH Dam Halt PF1 (-87.2) & PF2 (-104.3) south of Foothill Blvd (-106.0)!
function buildClosedRailWaypoints() {
  const pts = [];
  const addArc = (cx, cz, r, a0, a1, steps = 10) => {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + ((a1 - a0) * i) / steps;
      pts.push(new THREE.Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
    }
  };
  const r = 28;
  // Clockwise loop viewed from top (X right, Z down):
  addArc(-320, -64.0, r, Math.PI, Math.PI * 1.5, 10);
  for (let x = -290; x <= 400; x += 28) pts.push(new THREE.Vector2(x, -92.0));
  addArc(424, -64.0, r, Math.PI * 1.5, Math.PI * 2, 10);
  for (let z = -34; z <= 320; z += 28) pts.push(new THREE.Vector2(452, z));
  addArc(424, 344, r, 0, Math.PI * 0.5, 10);
  for (let x = 395; x >= -295; x -= 28) pts.push(new THREE.Vector2(x, 372));
  addArc(-320, 344, r, Math.PI * 0.5, Math.PI, 10);
  for (let z = 315; z >= -40; z -= 28) pts.push(new THREE.Vector2(-348, z));
  return pts;
}

export const CROSSING_ZONES = [
  { x: 0, z: -96.65, rad: 9.8, ewRoad: false },
  { x: 180, z: -96.65, rad: 9.2, ewRoad: false },
  { x: 280, z: -96.65, rad: 9.5, ewRoad: false },
  { x: 0, z: 376.65, rad: 9.8, ewRoad: false },
  { x: 180, z: 376.65, rad: 9.5, ewRoad: false },
  { x: -352.65, z: 0, rad: 9.8, ewRoad: true },
  { x: -352.65, z: 340, rad: 9.8, ewRoad: true },
];

export const COACH_SEAT_SPOTS = (() => {
  const spots = [];
  for (const lz of [-2.8, -0.8, 1.2, 3.0]) {
    spots.push({ lx: -0.88, lz: lz - 0.11, localYaw: -0.08, partnerLx: -0.45, side: 'Left Window' });
    spots.push({ lx: 0.88, lz: lz - 0.11, localYaw: 0.08, partnerLx: 0.45, side: 'Right Window' });
  }
  return spots;
})();

const TRAIN_SPECS = [
  { id: 0, number: '12802', name: 'Chandil SF Express', trackIdx: 0, dir: 1, maxSpeed: 21.5, spawnS: null, hornVar: 0, locoCol: 0xb5241f, stripeCol: 0xf4e8cf, coachCol: 0x1b4b8a, coachTrim: 0xe6b63e },
  { id: 1, number: '18625', name: 'Hatia Intercity', trackIdx: 1, dir: -1, maxSpeed: 21.0, spawnS: 785, hornVar: 1, locoCol: 0x1b3a6b, stripeCol: 0xf2b718, coachCol: 0x7d262b, coachTrim: 0xf0e0c0 },
  { id: 2, number: '13512', name: 'Subarnarekha Exp', trackIdx: 2, dir: 1, maxSpeed: 21.5, spawnS: 1910, hornVar: 0, locoCol: 0xc94228, stripeCol: 0xf0f4f8, coachCol: 0x992824, coachTrim: 0xd8dce0 },
  { id: 3, number: '58014', name: 'Chandil MEMU Local', trackIdx: 3, dir: -1, maxSpeed: 21.0, spawnS: 2235, hornVar: 2, locoCol: 0x6b2832, stripeCol: 0xe8d9b8, coachCol: 0x265947, coachTrim: 0xf0c94d },
  { id: 4, number: '12020', name: 'Shatabdi Special', trackIdx: 0, dir: 1, maxSpeed: 21.5, spawnS: 1080, hornVar: 2, locoCol: 0x145ea8, stripeCol: 0xffffff, coachCol: 0x2268ad, coachTrim: 0xe2e8f0 },
  { id: 5, number: '18182', name: 'Tatanagar Mail', trackIdx: 1, dir: -1, maxSpeed: 21.0, spawnS: 1410, hornVar: 1, locoCol: 0xd96b1f, stripeCol: 0xf4f6f8, coachCol: 0x5c3d2e, coachTrim: 0xf2dfb6 },
];

let SHARED_CORRUGATED_TEX = null;
function makeCorrugatedMetalTex() {
  if (SHARED_CORRUGATED_TEX) return SHARED_CORRUGATED_TEX;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#eaedf0';
  ctx.fillRect(0, 0, 256, 128);
  // LHB horizontal stainless corrugation ribs & vertical riveted panel seams
  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(0, y, 256, 3);
  }
  for (let x = 0; x < 256; x += 42) {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  SHARED_CORRUGATED_TEX = tex;
  return tex;
}

const PLATE_TEX_CACHE = new Map();
let BALLAST_TEX_CACHE = null;
function makeBallastTex() {
  if (BALLAST_TEX_CACHE) return BALLAST_TEX_CACHE;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#47433d';
  ctx.fillRect(0, 0, 256, 256);
  const tones = ['#38342f', '#57524b', '#666057', '#2f2c28', '#726b61'];
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = tones[i % tones.length];
    const rx = (i * 73) % 256;
    const ry = (i * 137) % 256;
    ctx.fillRect(rx, ry, 2 + (i % 3), 2 + ((i >> 1) % 3));
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  BALLAST_TEX_CACHE = tex;
  return tex;
}

function makeTrainPlateTexture(title, sub, bg = '#13243b', fg = '#ffd85c') {
  const key = `${title}|${sub}|${bg}|${fg}`;
  if (PLATE_TEX_CACHE.has(key)) return PLATE_TEX_CACHE.get(key);
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = fg;
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 60);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(sub, 256, 102);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  PLATE_TEX_CACHE.set(key, tex);
  return tex;
}

const SHARED_AXLE_TREAD_GEO = (() => {
  const parts = [];
  for (const sx of [-0.78, 0.78]) {
    const w = new THREE.CylinderGeometry(0.42, 0.42, 0.13, 12);
    w.rotateZ(Math.PI / 2);
    w.translate(sx, 0, 0);
    parts.push(w);
  }
  const bar = new THREE.CylinderGeometry(0.06, 0.06, 1.62, 6);
  bar.rotateZ(Math.PI / 2);
  parts.push(bar);
  return mergeGeometries(parts, false);
})();

const SHARED_AXLE_RIM_GEO = (() => {
  const parts = [];
  for (const sx of [-0.78, 0.78]) {
    const r = new THREE.CylinderGeometry(0.29, 0.29, 0.145, 10);
    r.rotateZ(Math.PI / 2);
    r.translate(sx, 0, 0);
    parts.push(r);
  }
  return mergeGeometries(parts, false);
})();

function createAerodynamicCabNoseGeo(width = 2.74) {
  // Beveled Indian WAP-7 / WDP-4 sloped aerodynamic cab profile in YZ extruded across X width
  const s = new THREE.Shape();
  s.moveTo(-0.55, 0.96);
  s.lineTo(0.85, 0.96);
  s.lineTo(1.12, 1.56);
  s.lineTo(1.06, 2.02);
  s.lineTo(0.72, 2.42);
  s.lineTo(0.28, 3.24);
  s.lineTo(-0.55, 3.32);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2); // Depth along X, sloped nose faces +Z!
  geo.computeVertexNormals();
  return geo;
}
const SHARED_LOCO_NOSE_GEO = createAerodynamicCabNoseGeo(2.68);

const COMMUTER_SKIN_MAT = getCachedMaterial('std', { color: 0xbf8a64, roughness: 0.65 });
const COMMUTER_PANT_MAT = getCachedMaterial('std', { color: 0x262d38, roughness: 0.85 });
const COMMUTER_HAIR_MAT = getCachedMaterial('std', { color: 0x1a1816, roughness: 0.72 });
const COMMUTER_SHIRT_MATS = new Map();
const SHARED_TRAIN_TAIL_MAT = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff1e1e, emissiveIntensity: 3.0 });
SHARED_TRAIN_TAIL_MAT.userData.dynamic = true;
const TRAIN_LIVERY_MAT_CACHE = new Map();

const SHARED_FAN_ROD_GEO = new THREE.CylinderGeometry(0.02, 0.02, 0.18, 6);
const SHARED_FAN_BLADE_A = new THREE.BoxGeometry(0.58, 0.02, 0.07);
const SHARED_FAN_BLADE_B = new THREE.BoxGeometry(0.07, 0.02, 0.58);
const SHARED_DOOR_LEAF_GEO = new THREE.BoxGeometry(0.08, 2.15, 1.42);
const SHARED_DOOR_GLASS_GEO = new THREE.BoxGeometry(0.10, 0.58, 0.46);
const SHARED_TAIL_LAMP_GEO = new THREE.SphereGeometry(0.14, 8, 8);
const SHARED_COMMUTER_TORSO_GEO = new THREE.BoxGeometry(0.30, 0.44, 0.18);
const SHARED_COMMUTER_HEAD_GEO = new THREE.SphereGeometry(0.105, 8, 8);
const SHARED_COMMUTER_HAIR_GEO = new THREE.SphereGeometry(0.11, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
const SHARED_COMMUTER_THIGH_GEO = new THREE.BoxGeometry(0.26, 0.12, 0.34);
const SHARED_COMMUTER_SHIN_GEO = new THREE.BoxGeometry(0.24, 0.34, 0.12);
const COACH_BATCH_GEO_CACHE = new Map();

function addSeatedCommuter(parent, lx, lz, shirtHex) {
  const g = new THREE.Group();
  let shirtMat = COMMUTER_SHIRT_MATS.get(shirtHex);
  if (!shirtMat) {
    shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.82 });
    COMMUTER_SHIRT_MATS.set(shirtHex, shirtMat);
  }

  const torso = new THREE.Mesh(SHARED_COMMUTER_TORSO_GEO, shirtMat);
  torso.position.y = 1.54;
  const head = new THREE.Mesh(SHARED_COMMUTER_HEAD_GEO, COMMUTER_SKIN_MAT);
  head.position.set(0, 1.87, 0.02);
  const hair = new THREE.Mesh(SHARED_COMMUTER_HAIR_GEO, COMMUTER_HAIR_MAT);
  hair.position.set(0, 1.89, 0.0);
  const thighs = new THREE.Mesh(SHARED_COMMUTER_THIGH_GEO, COMMUTER_PANT_MAT);
  thighs.position.set(0, 1.31, 0.16);
  const shins = new THREE.Mesh(SHARED_COMMUTER_SHIN_GEO, COMMUTER_PANT_MAT);
  shins.position.set(0, 1.12, 0.28);

  g.add(torso, head, hair, thighs, shins);
  g.position.set(lx, 0, lz - 0.08);
  parent.add(g);
}

export class ChandilTrainSystem {
  constructor(scene) {
    this.scene = scene;
    this.tracks = [];
    this.samples = [];
    this.totalLength = 0;
    this.stations = [];
    this.trains = [];
    this.ceilingFans = [];
    this.doorLeaves = [];
    this.tailLampMats = [];
    this.signals = [];
    this.trackPoints2D = [];
    this.seatSpots = COACH_SEAT_SPOTS;
    this.lastAnnouncementEvent = '';
    this.crossingBellCooldown = 0;
    this.smokeTimer = 0;
    this._trainSharedMats = null;

    this.buildAllTracksAndOHE();
    this.locateStations();
    this.buildStationSignals();
    this.crossingStates = CROSSING_ZONES.map((c, idx) => ({
      id: idx,
      x: c.x,
      z: c.z,
      rad: c.rad,
      ewRoad: !!c.ewRoad,
      trackS: this.tracks.map((tr) => this.findClosestTrackS(c.x, c.z, tr.samples)),
      closed: false,
    }));

    for (const spec of TRAIN_SPECS) {
      this.spawnTrain(spec);
    }

    // Align Train 0 cleanly at s ≈ 260 (54m before Dam Halt center -> ALL crossings OPEN cleanly at start!)
    const t0 = this.trains[0];
    const damCenter = this.stations.find((st) => st.id === 'dam_halt');
    if (damCenter) {
      t0.sDist = (damCenter.s - 54 + t0.trackLen) % t0.trackLen;
    }

    this.update(0.016, new THREE.Vector3(0, 0, 0), null, null, null);
  }

  get state() { return this.trains[0]?.state || 'cruising'; }
  get speed() { return this.trains[0]?.speed || 0; }
  get dwellRemaining() { return this.trains[0]?.dwellRemaining || 0; }
  get activeStation() { return this.trains[0]?.activeStation || null; }
  get warn30Sent() { return !!this.trains[0]?.warn30Sent; }
  get coaches() { return this.trains[0]?.coaches || []; }
  get doorOpenRatio() { return this.trains[0]?.doorOpenRatio || 0; }

  getBridgeHeightAt(x, z) {
    // 6.0m Elevated Chandil Dam Rail Viaduct over Western Lake Road (X = -180) + seamless descent onto River Truss Bridge (X = -94)
    if (Math.abs(z + 96.65) < 8.5) {
      if (x >= -302 && x <= -206) {
        const u = (x + 302) / 96;
        return u * u * (3 - 2 * u) * 6.0;
      }
      if (x > -206 && x < -154) {
        return 6.0;
      }
      if (x >= -154 && x <= -108) {
        const u = (x + 154) / 46;
        return 6.0 - u * u * (3 - 2 * u) * 5.05;
      }
      if (x > -108 && x < -80) {
        return 0.95;
      }
      if (x >= -80 && x <= -54) {
        const u = (x + 80) / 26;
        return 0.95 * (1 - u * u * (3 - 2 * u));
      }
      return 0;
    }
    if (Math.abs(z - 376.65) < 8 && Math.abs(x + 94) < 34) {
      const u = 1 - Math.abs(x + 94) / 34;
      return u * u * (3 - 2 * u) * 0.95;
    }
    return 0;
  }

  _buildBaseLoopSamples() {
    const rawPts = buildClosedRailWaypoints();
    const n = rawPts.length;
    const base = [];
    let accum = 0;
    for (let i = 0; i < n; i++) {
      const p0 = rawPts[i];
      const p1 = rawPts[(i + 1) % n];
      const segLen = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      const sub = Math.max(1, Math.ceil(segLen / 4.5));
      for (let k = 0; k < sub; k++) {
        const t = k / sub;
        const x = p0.x + (p1.x - p0.x) * t;
        const z = p0.y + (p1.y - p0.y) * t;
        const y = this.getBridgeHeightAt(x, z);
        if (base.length > 0) {
          const prev = base[base.length - 1];
          accum += Math.hypot(x - prev.x, z - prev.z);
        }
        base.push({ x, y, z, s: accum, yaw: 0 });
        this.trackPoints2D.push([Math.round(x), Math.round(z)]);
      }
    }
    const last = base[base.length - 1];
    const first = base[0];
    const baseLen = accum + Math.hypot(first.x - last.x, first.z - last.z);
    for (let i = 0; i < base.length; i++) {
      const pPrev = base[(i - 1 + base.length) % base.length];
      const pNext = base[(i + 1) % base.length];
      base[i].yaw = Math.atan2(pNext.x - pPrev.x, pNext.z - pPrev.z);
    }
    return { base, baseLen };
  }

  buildAllTracksAndOHE() {
    const { base, baseLen } = this._buildBaseLoopSamples();
    this.samples = base;
    this.totalLength = baseLen;

    for (let tIdx = 0; tIdx < TRACK_OFFSETS.length; tIdx++) {
      const off = TRACK_OFFSETS[tIdx];
      const pts = [];
      let accum = 0;
      for (let i = 0; i < base.length; i++) {
        const b = base[i];
        const ox = Math.cos(b.yaw) * off;
        const oz = -Math.sin(b.yaw) * off;
        const x = b.x + ox;
        const z = b.z + oz;
        const y = this.getBridgeHeightAt(x, z);
        if (i > 0) accum += Math.hypot(x - pts[i - 1].x, z - pts[i - 1].z);
        pts.push({ x, y, z, s: accum, yaw: b.yaw });
      }
      const len = accum + Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].z - pts[pts.length - 1].z);
      this.tracks.push({ offset: off, samples: pts, totalLength: len, stations: [] });
    }

    const inCrossing = (x, z) => CROSSING_ZONES.some((c) => Math.hypot(x - c.x, z - c.z) < c.rad + 1.5);

    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c5750, roughness: 0.9 });
    // 160m Spatial XZ Grid InstancedMeshes so camera frustum culls ~90% of distant sleepers!
    const sleeperGeo = new THREE.BoxGeometry(2.38, 0.08, 0.25);
    const trackGrid = new Map();
    const cellSize = 240;
    const getCell = (x, z) => {
      const gx = Math.floor(x / cellSize);
      const gz = Math.floor(z / cellSize);
      const key = `${gx},${gz}`;
      let c = trackGrid.get(key);
      if (!c) {
        c = {
          cx: (gx + 0.5) * cellSize,
          cz: (gz + 0.5) * cellSize,
          sleepers: [],
          clips: [],
          ballasts: [],
          aprons: [],
          rails: [],
          ohes: [],
          wires: [],
        };
        trackGrid.set(key, c);
      }
      return c;
    };
    const dummy = new THREE.Object3D();

    const inStationVicinity = (x, z) =>
      (Math.abs(z + 96.65) < 16 && Math.abs(x + 46) < 38) ||
      (Math.abs(x + 352.65) < 18 && Math.abs(z - 110) < 52) ||
      (Math.abs(x - 456.65) < 18 && Math.abs(z - 205) < 50);

    for (let tIdx = 0; tIdx < this.tracks.length; tIdx++) {
      const tr = this.tracks[tIdx];
      for (let s = 0; s < tr.totalLength; s += 2.45) {
        const p = this.sampleTrackPose(s, tIdx);
        if (!inCrossing(p.x, p.z)) {
          dummy.position.set(p.x, p.y + 0.04, p.z);
          dummy.rotation.set(0, p.yaw, 0);
          dummy.updateMatrix();
          const cell = getCell(p.x, p.z);
          cell.sleepers.push(dummy.matrix.clone());
          if (inStationVicinity(p.x, p.z)) {
            const rx = Math.cos(p.yaw) * 0.78;
            const rz = -Math.sin(p.yaw) * 0.78;
            for (const side of [-1, 1]) {
              const cg = new THREE.BoxGeometry(0.24, 0.04, 0.27);
              cg.rotateY(p.yaw);
              cg.translate(p.x + rx * side, p.y + 0.095, p.z + rz * side);
              cell.clips.push(cg);
            }
          }
        }
      }

      const step = 5.4;
      for (let s = 0; s < tr.totalLength; s += step) {
        const pA = this.sampleTrackPose(s, tIdx);
        const pB = this.sampleTrackPose((s + step) % tr.totalLength, tIdx);
        const mx = (pA.x + pB.x) / 2;
        const mz = (pA.z + pB.z) / 2;
        const my = (pA.y + pB.y) / 2;
        const yaw = Math.atan2(pB.x - pA.x, pB.z - pA.z);
        const len = Math.hypot(pB.x - pA.x, pB.z - pA.z) + 0.08;
        const rx = Math.cos(yaw) * 0.78;
        const rz = -Math.sin(yaw) * 0.78;
        const cell = getCell(mx, mz);
        if (inCrossing(mx, mz)) {
          // Recessed steel check-rails + rubberized crossing flange plates flush across Fatak roads!
          const ag = new THREE.BoxGeometry(2.15, 0.025, len);
          ag.rotateY(yaw);
          ag.translate(mx, my + 0.032, mz);
          cell.aprons.push(ag);
          for (const side of [-1, 1]) {
            const crg = new THREE.BoxGeometry(0.11, 0.03, len);
            crg.rotateY(yaw);
            crg.translate(mx + rx * side, my + 0.042, mz + rz * side);
            cell.rails.push(crg);
          }
          continue;
        }

        for (const side of [-1, 1]) {
          const rg = new THREE.BoxGeometry(0.105, 0.12, len);
          rg.rotateY(yaw);
          rg.translate(mx + rx * side, my + 0.115, mz + rz * side);
          cell.rails.push(rg);
        }
      }
    }

    const bStep = 6.0;
    for (let s = 0; s < baseLen; s += bStep) {
      const pA = this.sampleTrackPose(s, 0);
      const pB = this.sampleTrackPose((s + bStep) % baseLen, 0);
      const mx = (pA.x + pB.x) / 2;
      const mz = (pA.z + pB.z) / 2;
      const my = (pA.y + pB.y) / 2;
      if (inCrossing(mx, mz)) continue;
      const yaw = Math.atan2(pB.x - pA.x, pB.z - pA.z);
      const len = Math.hypot(pB.x - pA.x, pB.z - pA.z) + 0.1;
      const centerOff = 4.65;
      const cx = mx + Math.cos(yaw) * centerOff;
      const cz = mz - Math.sin(yaw) * centerOff;
      const bg = new THREE.BoxGeometry(12.2, 0.055, len);
      bg.rotateY(yaw);
      bg.translate(cx, my + 0.048, cz);
      getCell(cx, cz).ballasts.push(bg);
    }

    const inStation = (x, z) =>
      (Math.abs(z + 92.0) < 16 && Math.abs(x + 46) < 36) ||
      (Math.abs(x + 348) < 18 && Math.abs(z - 110) < 50) ||
      (Math.abs(x - 452) < 18 && Math.abs(z - 205) < 48);

    for (let s = 0; s < baseLen; s += 54) {
      const p = this.sampleTrackPose(s, 0);
      if (inCrossing(p.x, p.z) || inStation(p.x, p.z)) continue;
      const cell = getCell(p.x, p.z);
      for (const latOff of [-1.80, 11.10]) {
        const mx = p.x + Math.cos(p.yaw) * latOff;
        const mz = p.z - Math.sin(p.yaw) * latOff;
        const mast = new THREE.BoxGeometry(0.22, 6.2, 0.22);
        mast.rotateY(p.yaw);
        mast.translate(mx, p.y + 3.1, mz);
        cell.ohes.push(mast);
        const foot = new THREE.BoxGeometry(0.55, 0.35, 0.55);
        foot.rotateY(p.yaw);
        foot.translate(mx, p.y + 0.17, mz);
        cell.ohes.push(foot);
      }
      const gx = p.x + Math.cos(p.yaw) * 4.65;
      const gz = p.z - Math.sin(p.yaw) * 4.65;
      const gantry = new THREE.BoxGeometry(13.2, 0.18, 0.18);
      gantry.rotateY(p.yaw);
      gantry.translate(gx, p.y + 5.42, gz);
      cell.ohes.push(gantry);
      // Dropper register arms descending from portal beam onto each of the 4 tracks
      for (const tOff of TRACK_OFFSETS) {
        const rx = p.x + Math.cos(p.yaw) * tOff;
        const rz = p.z - Math.sin(p.yaw) * tOff;
        const rArm = new THREE.BoxGeometry(0.08, 0.68, 0.08);
        rArm.rotateY(p.yaw);
        rArm.translate(rx, p.y + 5.08, rz);
        cell.ohes.push(rArm);
      }
    }

    const wStep = 24;
    for (let tIdx = 0; tIdx < this.tracks.length; tIdx++) {
      const tr = this.tracks[tIdx];
      for (let s = 0; s < tr.totalLength; s += wStep) {
        const pA = this.sampleTrackPose(s, tIdx);
        const pB = this.sampleTrackPose((s + wStep) % tr.totalLength, tIdx);
        const mx = (pA.x + pB.x) / 2;
        const mz = (pA.z + pB.z) / 2;
        const my = (pA.y + pB.y) / 2;
        const yaw = Math.atan2(pB.x - pA.x, pB.z - pA.z);
        const len = Math.hypot(pB.x - pA.x, pB.z - pA.z) + 0.1;
        const cell = getCell(mx, mz);

        // 25kV Lower Contact Wire (4.76m) + Upper Catenary Carrier Wire (5.28m) + Vertical Dropper!
        const contactWire = new THREE.BoxGeometry(0.032, 0.032, len);
        contactWire.rotateY(yaw);
        contactWire.translate(mx, my + 4.76, mz);
        cell.wires.push(contactWire);

        const catWire = new THREE.BoxGeometry(0.026, 0.026, len);
        catWire.rotateY(yaw);
        catWire.translate(mx, my + 5.28, mz);
        cell.wires.push(catWire);

        const dropper = new THREE.BoxGeometry(0.02, 0.52, 0.02);
        dropper.rotateY(yaw);
        dropper.translate(mx, my + 5.02, mz);
        cell.wires.push(dropper);
      }
    }

    const bTex = makeBallastTex();
    const clipMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, metalness: 0.72, roughness: 0.38 });
    const ballastMat = new THREE.MeshStandardMaterial({ color: 0x625d56, map: bTex, roughness: 0.96, metalness: 0.04 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.85, metalness: 0.25 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xcad2da, metalness: 0.94, roughness: 0.15 });
    const oheMat = new THREE.MeshStandardMaterial({ color: 0x6f7780, metalness: 0.72, roughness: 0.42 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x455853, metalness: 0.8, roughness: 0.35 });

    this._trackCells = [];
    for (const c of trackGrid.values()) {
      const group = new THREE.Group();
      const addMergedCellPart = (parts, mat) => {
        if (!parts.length) return null;
        const merged = mergeGeometries(parts, false);
        for (const g of parts) g.dispose();
        if (!merged) return null;
        merged.computeBoundingSphere();
        const m = new THREE.Mesh(merged, mat);
        m.receiveShadow = true;
        m.frustumCulled = true;
        group.add(m);
        return m;
      };
      if (c.sleepers.length) {
        const qInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, c.sleepers.length);
        for (let i = 0; i < c.sleepers.length; i++) qInst.setMatrixAt(i, c.sleepers[i]);
        qInst.instanceMatrix.needsUpdate = true;
        qInst.computeBoundingBox();
        qInst.computeBoundingSphere();
        qInst.receiveShadow = true;
        qInst.frustumCulled = true;
        group.add(qInst);
        if (!this.sleeperInst) this.sleeperInst = qInst;
      }
      addMergedCellPart(c.clips, clipMat);
      addMergedCellPart(c.ballasts, ballastMat);
      addMergedCellPart(c.aprons, apronMat);
      addMergedCellPart(c.rails, railMat);
      addMergedCellPart(c.ohes, oheMat);
      const wireMesh = addMergedCellPart(c.wires, wireMat);
      this.scene.add(group);
      this._trackCells.push({ group, wireMesh, cx: c.cx, cz: c.cz });
    }
  }

  sampleTrackPose(dist, trackIdx = 0) {
    const tr = this.tracks[trackIdx] || this.tracks[0];
    const samples = tr ? tr.samples : this.samples;
    const total = tr ? tr.totalLength : this.totalLength;
    const d = ((dist % total) + total) % total;
    let lo = 0;
    let hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (samples[mid].s <= d) lo = mid;
      else hi = mid - 1;
    }
    const a = samples[lo];
    const b = samples[(lo + 1) % samples.length];
    const span = (b.s >= a.s ? b.s - a.s : total - a.s) || 1;
    const u = THREE.MathUtils.clamp((d - a.s) / span, 0, 1);
    const diff = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    return {
      x: a.x + (b.x - a.x) * u,
      y: a.y + (b.y - a.y) * u,
      z: a.z + (b.z - a.z) * u,
      yaw: a.yaw + diff * u,
    };
  }

  findClosestTrackS(tx, tz, samples = this.samples) {
    let bestS = 0;
    let bestD = Infinity;
    for (const sp of samples) {
      const d = Math.hypot(sp.x - tx, sp.z - tz);
      if (d < bestD) { bestD = d; bestS = sp.s; }
    }
    return bestS;
  }

  locateStations() {
    // 3 Distinct Indian Railway Stations along the 4-track Chandil City loop!
    this.stations = [
      {
        id: 'dam_halt',
        name: 'Chandil Dam Halt',
        s: this.findClosestTrackS(-46, -92.0, this.tracks[0].samples),
        pos: new THREE.Vector3(-46, 0, -92.0),
        platformPos: new THREE.Vector3(-46, 0.78, -85.0),
        pf2Pos: new THREE.Vector3(-46, 0.78, -104.35),
      },
      {
        id: 'manikui_airport',
        name: 'Manikui Airport Terminal',
        s: this.findClosestTrackS(452, 205, this.tracks[0].samples),
        pos: new THREE.Vector3(452, 0, 205),
        platformPos: new THREE.Vector3(445.4, 0.78, 205),
        pf2Pos: new THREE.Vector3(468.8, 0.78, 205),
      },
      {
        id: 'chandil_jn',
        name: 'Chandil Jn.',
        s: this.findClosestTrackS(-348, 110, this.tracks[0].samples),
        pos: new THREE.Vector3(-348, 0, 110),
        platformPos: new THREE.Vector3(-338.75, 0.78, 110),
        pf2Pos: new THREE.Vector3(-364.45, 0.78, 110),
      },
    ];
    for (const tr of this.tracks) {
      tr.stations = this.stations.map((st) => ({
        ...st,
        s: this.findClosestTrackS(st.pos.x, st.pos.z, tr.samples),
      }));
    }
  }

  buildStationSignals() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4148, metalness: 0.65, roughness: 0.4 });
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xe6ebef, roughness: 0.5 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.5 });
    const sigSpots = [
      { x: -12, z: -90.6, stId: 'dam_halt', dir: 1 },
      { x: -80, z: -102.8, stId: 'dam_halt', dir: -1 },
      { x: -346.2, z: 58, stId: 'chandil_jn', dir: 1 },
      { x: -359.2, z: 162, stId: 'chandil_jn', dir: -1 },
      { x: 449.8, z: 254, stId: 'manikui_airport', dir: 1 },
      { x: 463.4, z: 156, stId: 'manikui_airport', dir: -1 },
    ];
    const lampGeo = new THREE.SphereGeometry(0.11, 6, 4);
    this._signalGroups = [];
    const stGroups = new Map();
    const getStGroup = (stId, x, z) => {
      let entry = stGroups.get(stId);
      if (!entry) {
        const g = new THREE.Group();
        this.scene.add(g);
        entry = { group: g, x, z, poles: [], bands: [], boxes: [] };
        stGroups.set(stId, entry);
        this._signalGroups.push(entry);
      }
      return entry;
    };
    for (const sp of sigSpots) {
      const sg = getStGroup(sp.stId, sp.x, sp.z);
      const pole = new THREE.CylinderGeometry(0.09, 0.11, 4.6, 8);
      pole.translate(sp.x, 0.78 + 2.3, sp.z);
      sg.poles.push(pole);
      const band = new THREE.CylinderGeometry(0.115, 0.115, 0.35, 8);
      band.translate(sp.x, 0.78 + 1.6, sp.z);
      sg.bands.push(band);
      const boxG = new THREE.BoxGeometry(0.46, 1.35, 0.38);
      boxG.translate(sp.x, 0.78 + 4.25, sp.z);
      sg.boxes.push(boxG);
      const greenMat = new THREE.MeshStandardMaterial({ color: 0x133818, emissive: 0x22ff55, emissiveIntensity: 2.2 });
      const redMat = new THREE.MeshStandardMaterial({ color: 0x3b1010, emissive: 0xff2b2b, emissiveIntensity: 0.0 });
      greenMat.userData.dynamic = true;
      redMat.userData.dynamic = true;
      const gLamp = new THREE.Mesh(lampGeo, greenMat);
      gLamp.receiveShadow = true;
      gLamp.position.set(sp.x, 0.78 + 4.62, sp.z + (sp.dir > 0 ? 0.19 : -0.19));
      const rLamp = new THREE.Mesh(lampGeo, redMat);
      rLamp.receiveShadow = true;
      rLamp.position.set(sp.x, 0.78 + 3.92, sp.z + (sp.dir > 0 ? 0.19 : -0.19));
      sg.group.add(gLamp, rLamp);
      this.signals.push({ stId: sp.stId, dir: sp.dir, greenMat, redMat });
    }
    for (const sg of stGroups.values()) {
      const mPole = new THREE.Mesh(mergeGeometries(sg.poles, false), poleMat);
      const mBand = new THREE.Mesh(mergeGeometries(sg.bands, false), bandMat);
      const mBox = new THREE.Mesh(mergeGeometries(sg.boxes, false), housingMat);
      mPole.receiveShadow = true;
      mBand.receiveShadow = true;
      mBox.receiveShadow = true;
      sg.group.add(mPole, mBand, mBox);
      for (const g of sg.poles) g.dispose();
      for (const g of sg.bands) g.dispose();
      for (const g of sg.boxes) g.dispose();
      delete sg.poles;
      delete sg.bands;
      delete sg.boxes;
    }
  }

  spawnTrain(spec) {
    const tr = this.tracks[spec.trackIdx] || this.tracks[0];
    const { units: coaches, wheels, locoFans } = this._buildTrainConsistMesh(spec);
    const trainStations = tr.stations.map((st) => ({
      ...st,
      s: (st.s + spec.dir * 25 + tr.totalLength) % tr.totalLength,
    }));
    const tObj = {
      id: spec.id,
      number: spec.number,
      name: spec.name,
      trackIdx: spec.trackIdx,
      trackLen: tr.totalLength,
      stations: trainStations,
      dir: spec.dir,
      hornVar: spec.hornVar,
      sDist: spec.spawnS ?? 260,
      speed: spec.maxSpeed * 0.8,
      maxSpeed: spec.maxSpeed,
      state: 'cruising',
      dwellRemaining: 0,
      activeStation: null,
      lastStationIdx: -1,
      arrivingAnnouncedFor: -1,
      warn30Sent: false,
      brakeSoundPlayed: false,
      hornCooldown: Math.random() * 5,
      doorOpenRatio: 0,
      coaches,
      wheels,
      locoFans,
    };
    this.trains.push(tObj);
    return tObj;
  }

  _buildTrainConsistMesh(spec) {
    if (!this._trainSharedMats) {
      this._trainSharedMats = {
        wheelMat: getCachedMaterial('std', { color: 0x1a1d21, metalness: 0.8, roughness: 0.28 }),
        steelMat: getCachedMaterial('std', { color: 0xc8d0d8, metalness: 0.86, roughness: 0.22 }),
        darkMat: getCachedMaterial('std', { color: 0x1b2026, roughness: 0.62 }),
        yellowMat: getCachedMaterial('std', { color: 0xe8ab28, roughness: 0.42 }),
        glassMat: getCachedMaterial('std', { color: 0x172b3b, roughness: 0.06, metalness: 0.45, transparent: true, opacity: 0.34 }),
        cabGlassMat: getCachedMaterial('std', { color: 0x0c1a28, roughness: 0.06, metalness: 0.55, transparent: true, opacity: 0.78 }),
        rubberMat: getCachedMaterial('std', { color: 0x15171a, roughness: 0.92 }),
        interiorWallMat: getCachedMaterial('std', { color: 0xe6e1d6, roughness: 0.66 }),
        runnerMat: getCachedMaterial('std', { color: 0x872222, roughness: 0.82 }),
        floorMat: getCachedMaterial('std', { color: 0x4b4844, roughness: 0.85 }),
        roofSilver: getCachedMaterial('std', { color: 0x9aa2aa, roughness: 0.42, metalness: 0.45 }),
        seatCushionMat: getCachedMaterial('std', { color: 0x205d8f, roughness: 0.72 }),
        headRestMat: getCachedMaterial('std', { color: 0xedeff2, roughness: 0.78 }),
        warmCeilingMat: getCachedMaterial('std', { color: 0xfff3d9, emissive: 0xffdf99, emissiveIntensity: 0.95 }),
        woodMat: getCachedMaterial('std', { color: 0x7a4e2b, roughness: 0.65 }),
        curtainMat: getCachedMaterial('std', { color: 0x7a212b, roughness: 0.85 }),
        brassMat: getCachedMaterial('std', { color: 0xd9a83e, metalness: 0.88, roughness: 0.24 }),
        gaugeMat: getCachedMaterial('std', { color: 0x0f2d38, emissive: 0x2fd8c8, emissiveIntensity: 1.4 }),
        pantoInsMat: getCachedMaterial('std', { color: 0x7c2d20, roughness: 0.4 }),
        lampMat: getCachedMaterial('std', { color: 0xfff5d6, emissive: 0xffe69a, emissiveIntensity: 3.0 }),
      };
    }
    const sm = this._trainSharedMats;
    const {
      wheelMat, steelMat, darkMat, yellowMat, glassMat, cabGlassMat,
      rubberMat, interiorWallMat, runnerMat, floorMat, roofSilver,
      seatCushionMat, headRestMat, warmCeilingMat, woodMat, curtainMat,
      brassMat, gaugeMat, pantoInsMat, lampMat,
    } = sm;
    const locoTex = makeCorrugatedMetalTex();
    const coachTex = locoTex;
    const livKey = `${spec.locoCol}|${spec.stripeCol}|${spec.coachCol}|${spec.coachTrim}`;
    let trainMats = TRAIN_LIVERY_MAT_CACHE.get(livKey);
    if (!trainMats) {
      trainMats = {
        locoMat: new THREE.MeshStandardMaterial({ color: spec.locoCol, map: locoTex, roughness: 0.30, metalness: 0.42 }),
        stripeMat: new THREE.MeshStandardMaterial({ color: spec.stripeCol, roughness: 0.38, metalness: 0.12 }),
        coachMat: new THREE.MeshStandardMaterial({ color: spec.coachCol, map: coachTex, roughness: 0.32, metalness: 0.44 }),
        trimMat: new THREE.MeshStandardMaterial({ color: spec.coachTrim, roughness: 0.38, metalness: 0.22 }),
      };
      TRAIN_LIVERY_MAT_CACHE.set(livKey, trainMats);
    }
    const { locoMat, stripeMat, coachMat, trimMat } = trainMats;
    const matSlotTag = new Map([
      [darkMat, 'dark'], [steelMat, 'steel'], [yellowMat, 'yellow'], [glassMat, 'glass'],
      [cabGlassMat, 'cabGlass'], [rubberMat, 'rubber'], [interiorWallMat, 'intWall'],
      [runnerMat, 'runner'], [floorMat, 'floor'], [roofSilver, 'roof'],
      [seatCushionMat, 'seat'], [headRestMat, 'headRest'], [warmCeilingMat, 'ceilLamp'],
      [woodMat, 'wood'], [curtainMat, 'curtain'], [brassMat, 'brass'],
      [coachMat, 'coach'], [trimMat, 'trim'], [stripeMat, 'stripe'], [locoMat, 'loco'],
    ]);
    const resolveSlotMat = (tag) => ({
      dark: darkMat, steel: steelMat, yellow: yellowMat, glass: glassMat,
      cabGlass: cabGlassMat, rubber: rubberMat, intWall: interiorWallMat,
      runner: runnerMat, floor: floorMat, roof: roofSilver,
      seat: seatCushionMat, headRest: headRestMat, ceilLamp: warmCeilingMat,
      wood: woodMat, curtain: curtainMat, brass: brassMat,
      coach: coachMat, trim: trimMat, stripe: stripeMat, loco: locoMat,
    }[tag]);

    const units = [];
    const trainWheels = [];
    const trainFans = [];
    const unitBatch = new Map();
    const pushStatic = (mat, geo) => {
      let arr = unitBatch.get(mat);
      if (!arr) { arr = []; unitBatch.set(mat, arr); }
      arr.push(geo);
    };
    const bGeo = (w, h, d, x, y, z, rx = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rx) g.rotateX(rx);
      g.translate(x, y, z);
      return g;
    };
    const cGeo = (rt, rb, h, seg, x, y, z, rx = 0) => {
      const g = new THREE.CylinderGeometry(rt, rb, h, seg);
      if (rx) g.rotateX(rx);
      g.translate(x, y, z);
      return g;
    };
    const flushUnitBatch = (parent, coachCacheKey = null) => {
      if (coachCacheKey && !COACH_BATCH_GEO_CACHE.has(coachCacheKey)) {
        const list = [];
        for (const [mat, arr] of unitBatch.entries()) {
          if (!arr.length) continue;
          const merged = mergeGeometries(arr, false);
          for (const g of arr) g.dispose();
          if (merged) list.push({ tag: matSlotTag.get(mat), geo: merged });
        }
        COACH_BATCH_GEO_CACHE.set(coachCacheKey, list);
      }
      if (coachCacheKey && COACH_BATCH_GEO_CACHE.has(coachCacheKey)) {
        for (const item of COACH_BATCH_GEO_CACHE.get(coachCacheKey)) {
          parent.add(new THREE.Mesh(item.geo, resolveSlotMat(item.tag)));
        }
        unitBatch.clear();
        return;
      }
      for (const [mat, arr] of unitBatch.entries()) {
        if (arr.length) {
          parent.add(new THREE.Mesh(mergeGeometries(arr, false), mat));
          for (const g of arr) g.dispose();
        }
      }
      unitBatch.clear();
    };

    const addBogieWheels = (parent, zOffsets, batchMode = false, skipStatic = false) => {
      for (const wz of zOffsets) {
        const axle = new THREE.Group();
        axle.position.set(0, 0.44, wz);
        axle.add(
          new THREE.Mesh(SHARED_AXLE_TREAD_GEO, wheelMat),
          new THREE.Mesh(SHARED_AXLE_RIM_GEO, steelMat)
        );
        parent.add(axle);
        trainWheels.push(axle);
      }
      if (skipStatic) return;
      for (const bSign of [-1, 1]) {
        const centerZ = bSign * Math.abs(zOffsets[0] + zOffsets[1]) * 0.5;
        for (const sx of [-0.96, 0.96]) {
          if (batchMode) {
            pushStatic(darkMat, bGeo(0.16, 0.28, 2.35, sx, 0.52, centerZ));
            pushStatic(yellowMat, cGeo(0.11, 0.11, 0.34, 8, sx * 1.02, 0.66, centerZ));
            pushStatic(steelMat, cGeo(0.045, 0.045, 0.42, 6, sx * 1.04, 0.58, centerZ + 0.35, 0.25));
          } else {
            const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 2.35), darkMat);
            beam.position.set(sx, 0.52, centerZ);
            const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 8), yellowMat);
            spring.position.set(sx * 1.02, 0.66, centerZ);
            const damper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 6), steelMat);
            damper.position.set(sx * 1.04, 0.58, centerZ + 0.35);
            damper.rotation.x = 0.25;
            parent.add(beam, spring, damper);
          }
        }
      }
    };

    const addBuffersAndCoupler = (parent, zFront, zRear, batchMode = false) => {
      for (const ez of [zFront, zRear]) {
        if (batchMode) {
          pushStatic(locoMat, bGeo(2.76, 0.28, 0.24, 0, 0.68, ez));
          pushStatic(darkMat, bGeo(0.30, 0.22, 0.72, 0, 0.68, ez + (ez > 0 ? 0.34 : -0.34)));
          for (const sx of [-0.88, 0.88]) {
            pushStatic(steelMat, cGeo(0.14, 0.12, 0.40, 8, sx, 0.72, ez + (ez > 0 ? 0.22 : -0.22), Math.PI / 2));
            pushStatic(rubberMat, cGeo(0.032, 0.032, 0.46, 6, sx * 0.42, 0.52, ez + (ez > 0 ? 0.20 : -0.20), 0.32));
          }
        } else {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.28, 0.24), locoMat);
          beam.position.set(0, 0.68, ez);
          const hook = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.22, 0.72), darkMat);
          hook.position.set(0, 0.68, ez + (ez > 0 ? 0.34 : -0.34));
          parent.add(beam, hook);
          for (const sx of [-0.88, 0.88]) {
            const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.40, 8), steelMat);
            buf.rotation.x = Math.PI / 2;
            buf.position.set(sx, 0.72, ez + (ez > 0 ? 0.22 : -0.22));
            const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.46, 6), rubberMat);
            hose.position.set(sx * 0.42, 0.52, ez + (ez > 0 ? 0.20 : -0.20));
            hose.rotation.x = 0.32;
            parent.add(buf, hose);
          }
        }
      }
    };

    // --- UNIT 0: Photorealistic WAP-7 / WDP-4 Locomotive with Beveled Aerodynamic Cab Noses ---
    const locoWheelStart = trainWheels.length;
    const locoFanStart = trainFans.length;
    const loco = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.42, 13.8), darkMat);
    chassis.position.y = 0.78;
    const fuelTank = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.52, 4.4), darkMat);
    fuelTank.position.set(0, 0.42, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.78, 2.34, 10.6), locoMat);
    body.position.y = 2.15;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.83, 0.48, 10.65), stripeMat);
    stripe.position.y = 1.94;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.26, 11.4), roofSilver);
    roof.position.y = 3.44;

    // Underbody Silver Air-Brake Cylinders
    for (const ax of [-1.05, 1.05]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.25, 10), steelMat);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(ax, 0.50, 1.5);
      loco.add(tank);
    }

    for (const fz of [-1.2, 1.2]) {
      const fanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.14, 12), darkMat);
      fanRing.position.set(0, 3.60, fz);
      const fanHub = new THREE.Group();
      fanHub.position.set(0, 3.66, fz);
      fanHub.add(
        new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.03, 0.12), steelMat),
        new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 1.06), steelMat)
      );
      loco.add(fanRing, fanHub);
      trainFans.push(fanHub);
    }

    // Authentic Rooftop Triple-Chime Brass Air Horns + Cab Pilot Console Interiors!
    for (const dir of [1, -1]) {
      for (const hx of [-0.22, 0, 0.22]) {
        const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.028, 0.46 - Math.abs(hx) * 0.4, 8), brassMat);
        horn.rotation.x = Math.PI / 2;
        horn.position.set(hx, 3.64, dir * 4.55);
        loco.add(horn);
      }
      // Illuminated Cab Desk & Pilot Seats visible behind windshield
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.34, 0.46), darkMat);
      desk.position.set(0, 2.34, dir * 5.75);
      const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.10, 0.20), gaugeMat);
      gauge.position.set(0, 2.52, dir * 5.78);
      for (const sx of [-0.62, 0.62]) {
        const pSeat = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.36), darkMat);
        pSeat.position.set(sx, 2.40, dir * 5.18);
        loco.add(pSeat);
      }
      loco.add(desk, gauge);
    }

    // Beveled Aerodynamic Front & Rear Sloped Cab Noses!
    for (const dir of [1, -1]) {
      const nose = new THREE.Mesh(SHARED_LOCO_NOSE_GEO, locoMat);
      nose.position.set(0, 0, dir * 5.65);
      if (dir < 0) nose.rotation.y = Math.PI;
      const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.66, 0.12), cabGlassMat);
      cabGlass.position.set(0, 2.80, dir * 6.22);
      cabGlass.rotation.x = dir * -0.45;
      const gasket = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.74, 0.08), darkMat);
      gasket.position.set(0, 2.80, dir * 6.20);
      gasket.rotation.x = dir * -0.45;
      loco.add(nose, gasket, cabGlass);

      for (const sx of [-1.42, 1.42]) {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 1.42, 6), steelMat);
        rail.position.set(sx, 1.95, dir * 5.05);
        const mHead = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.15), darkMat);
        mHead.position.set(sx * 1.08, 2.72, dir * 5.95);
        loco.add(rail, mHead);
      }
      for (const wx of [-0.54, 0.54]) {
        const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.04), darkMat);
        wiper.position.set(wx, 2.74, dir * 6.32);
        wiper.rotation.z = 0.28;
        wiper.rotation.x = dir * -0.45;
        loco.add(wiper);
      }
    }

    for (const sx of [-1.41, 1.41]) {
      for (let lz = -3.4; lz <= 3.4; lz += 0.85) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.86, 0.52), darkMat);
        louver.position.set(sx, 2.65, lz);
        loco.add(louver);
      }
    }

    for (const sx of [-1.43, 1.43]) {
      const p = createAtlasSignMesh(2.8, 0.62, spec.number, '#0f1d32', '#ffd85c', spec.name.toUpperCase(), false, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
      p.position.set(sx, 1.94, 0);
      loco.add(p);
    }
    const fb = createAtlasSignMesh(1.15, 0.34, spec.number, '#0f1d32', '#ffd85c', spec.name.toUpperCase(), false, 0);
    fb.position.set(0, 2.12, 6.76);
    loco.add(fb);

    for (const pz of [-3.4, 3.4]) {
      for (const sx of [-0.58, 0.58]) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.24, 6), pantoInsMat);
        ins.position.set(sx, 3.66, pz);
        loco.add(ins);
      }
      const armA = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.32), steelMat);
      armA.position.set(0, 4.02, pz);
      armA.rotation.x = 0.48;
      const armB = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.32), steelMat);
      armB.position.set(0, 4.46, pz);
      armB.rotation.x = -0.48;
      const pan = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.32), steelMat);
      pan.position.set(0, 4.76, pz);
      loco.add(armA, armB, pan);
    }

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 0.40, 8), darkMat);
    exhaust.position.set(0, 3.64, -0.5);

    const headlampMain = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 10), lampMat);
    headlampMain.rotation.x = Math.PI / 2;
    headlampMain.position.set(0, 3.16, 6.26);

    // Single shared SpotLight lives on ChandilGame (playerHeadlight); keep glowing emissive train headlamp lenses!
    // Dual Bright Twin Ditch Headlamps + Amber Cab Marker Lights
    for (const mx of [-0.95, 0.95]) {
      const mLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), lampMat);
      mLamp.position.set(mx, 1.25, 6.76);
      loco.add(mLamp);
    }

    const cowCatcher = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.42, 0.68), yellowMat);
    cowCatcher.position.set(0, 0.42, 6.88);
    for (let cx = -1.05; cx <= 1.05; cx += 0.35) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.44, 0.70), darkMat);
      bar.position.set(cx, 0.42, 6.90);
      loco.add(bar);
    }
    const rearBellow = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.15, 0.44), rubberMat);
    rearBellow.position.set(0, 2.12, -6.92);

    loco.add(chassis, fuelTank, body, stripe, roof, exhaust, headlampMain, cowCatcher, rearBellow);
    addBuffersAndCoupler(loco, 6.85, -6.85);
    addBogieWheels(loco, [-4.4, -3.0, 3.0, 4.4]);
    mergeStaticSubtree(loco, new Set([
      ...trainWheels.slice(locoWheelStart),
      ...trainFans.slice(locoFanStart),
    ]));
    this.scene.add(loco);
    units.push({ group: loco, offset: 0, isLoco: true, length: 13.6 });

    // --- UNITS 1..3: Batched Corrugated LHB Coaches + Air Tanks + HVAC Pods + Walk-Through Interiors ---
    for (let c = 1; c <= 3; c++) {
      const cg = new THREE.Group();
      const cgFanStart = this.ceilingFans.length;
      const cgDoorStart = this.doorLeaves.length;
      pushStatic(darkMat, bGeo(2.90, 0.36, 13.2, 0, 0.72, 0));
      pushStatic(darkMat, bGeo(2.05, 0.44, 3.5, 0, 0.42, 0));
      for (const sx of [-1.02, 1.02]) {
        pushStatic(steelMat, cGeo(0.16, 0.16, 1.4, 8, sx, 0.44, -1.8, Math.PI / 2));
      }
      pushStatic(floorMat, bGeo(2.74, 0.08, 12.8, 0, 0.92, 0));
      pushStatic(runnerMat, bGeo(0.58, 0.015, 11.8, 0, 0.965, 0));
      pushStatic(roofSilver, bGeo(2.88, 0.28, 13.2, 0, 3.55, 0));
      pushStatic(interiorWallMat, bGeo(2.68, 0.06, 12.6, 0, 3.39, 0));

      for (const az of [-3.4, 3.4]) {
        pushStatic(steelMat, bGeo(1.95, 0.26, 2.3, 0, 3.80, az));
        pushStatic(darkMat, bGeo(1.65, 0.04, 1.8, 0, 3.94, az));
        pushStatic(warmCeilingMat, bGeo(0.30, 0.05, 3.2, 0, 3.35, az * 0.65));
      }

      for (const fz of [-1.8, 0.2, 2.2]) {
        const cfPivot = new THREE.Group();
        cfPivot.position.set(0, 3.26, fz);
        const rod = new THREE.Mesh(SHARED_FAN_ROD_GEO, steelMat);
        rod.position.y = 0.08;
        cfPivot.add(
          rod,
          new THREE.Mesh(SHARED_FAN_BLADE_A, steelMat),
          new THREE.Mesh(SHARED_FAN_BLADE_B, steelMat)
        );
        cg.add(cfPivot);
        this.ceilingFans.push(cfPivot);
      }

      const cLabel = c === 1 ? 'B1 • 3AC' : c === 2 ? 'B2 • 3AC' : 'S1 • CHAIR CAR';
      const coachCached = COACH_BATCH_GEO_CACHE.has(`coach_${c}`);

      for (const sx of [-1.39, 1.39]) {
        if (!coachCached) {
          pushStatic(coachMat, bGeo(0.12, 0.96, 8.2, sx, 1.38, 0));
          pushStatic(coachMat, bGeo(0.12, 0.62, 8.2, sx, 3.10, 0));
          pushStatic(trimMat, bGeo(0.14, 0.20, 8.24, sx, 1.46, 0));
          pushStatic(stripeMat, bGeo(0.14, 0.14, 8.24, sx, 2.82, 0));
          for (const ry of [1.05, 1.25, 1.66]) {
            pushStatic(steelMat, bGeo(0.15, 0.04, 8.22, sx, ry, 0));
          }
          for (const wz of [-3.0, -1.0, 1.0, 3.0]) {
            pushStatic(glassMat, bGeo(0.05, 0.88, 1.56, sx, 2.32, wz));
            pushStatic(woodMat, bGeo(0.20, 0.07, 1.66, sx * 0.96, 1.88, wz));
            pushStatic(steelMat, bGeo(0.15, 0.05, 1.66, sx, 2.77, wz));
            pushStatic(steelMat, bGeo(0.13, 0.035, 1.62, sx, 2.48, wz));
            pushStatic(curtainMat, bGeo(0.06, 0.82, 0.20, sx * 0.94, 2.33, wz - 0.68));
          }
          for (const pz of [-3.98, -2.0, 0, 2.0, 3.98]) {
            pushStatic(coachMat, bGeo(0.13, 0.96, 0.34, sx, 2.32, pz));
          }
        }
        const cp = createAtlasSignMesh(2.35, 0.38, `${spec.number} • ${cLabel}`, '#102136', '#ffd85c', spec.name.toUpperCase(), false, sx > 0 ? Math.PI / 2 : -Math.PI / 2);
        cp.position.set(sx > 0 ? sx + 0.08 : sx - 0.08, 1.46, 0);
        cg.add(cp);
      }

      if (!coachCached) {
        for (const ez of [-6.45, 6.45]) {
          for (const ex of [-0.97, 0.97]) {
            pushStatic(coachMat, bGeo(0.90, 2.55, 0.16, ex, 2.18, ez));
          }
          pushStatic(coachMat, bGeo(1.06, 0.56, 0.18, 0, 3.16, ez));
          pushStatic(steelMat, bGeo(1.24, 0.04, 1.48, 0, 0.95, ez + (ez > 0 ? 0.36 : -0.36)));
          for (const bx of [-0.68, 0.68]) {
            pushStatic(rubberMat, bGeo(0.24, 2.15, 0.62, bx, 2.12, ez + (ez > 0 ? 0.32 : -0.32)));
          }
          pushStatic(rubberMat, bGeo(1.62, 0.28, 0.62, 0, 3.12, ez + (ez > 0 ? 0.32 : -0.32)));
        }
      }

      for (const dz of [-5.0, 5.0]) {
        for (const sx of [-1.44, 1.44]) {
          if (!coachCached) {
            pushStatic(darkMat, bGeo(0.28, 0.08, 1.55, sx, 0.46, dz));
            pushStatic(yellowMat, bGeo(0.30, 0.03, 1.55, sx, 0.505, dz));
            pushStatic(brassMat, cGeo(0.022, 0.022, 1.55, 6, sx * 0.96, 2.12, dz + (dz > 0 ? -0.78 : 0.78)));
          }

          const doorGroup = new THREE.Group();
          const doorLeaf = new THREE.Mesh(SHARED_DOOR_LEAF_GEO, coachMat);
          const porthole = new THREE.Mesh(SHARED_DOOR_GLASS_GEO, cabGlassMat);
          porthole.position.y = 0.42;
          doorGroup.add(doorLeaf, porthole);
          const openZ = dz > 0 ? 3.55 : -3.55;
          doorGroup.position.set(sx * 0.95, 2.02, dz);
          cg.add(doorGroup);
          this.doorLeaves.push({ trainId: spec.id, mesh: doorGroup, closedZ: dz, openZ });
        }
      }

      if (!coachCached) {
        for (const sz of [-2.8, -0.8, 1.2, 3.0]) {
          for (const side of [-1, 1]) {
            const seatCx = side * 0.80;
            pushStatic(seatCushionMat, bGeo(1.00, 0.16, 0.62, seatCx, 1.20, sz));
            pushStatic(darkMat, bGeo(0.80, 0.24, 0.42, seatCx, 1.04, sz));
            pushStatic(seatCushionMat, bGeo(0.98, 0.72, 0.16, seatCx, 1.60, sz - 0.34, -0.08));
            pushStatic(headRestMat, bGeo(0.88, 0.16, 0.12, seatCx, 1.90, sz - 0.36));
            pushStatic(darkMat, bGeo(0.08, 0.08, 0.50, seatCx - side * 0.47, 1.44, sz - 0.02));
          }
        }
        for (const sx of [-1.06, 1.06]) {
          pushStatic(steelMat, bGeo(0.50, 0.04, 7.6, sx, 2.68, 0));
        }
      }

      if (c === 1) {
        addSeatedCommuter(cg, 0.88, 3.0, 0x3b7296);
        addSeatedCommuter(cg, -0.88, -0.8, 0x994a38);
      } else if (c === 3) {
        addSeatedCommuter(cg, 0.88, 3.0, 0x4b7043);
      }

      if (c === 3) {
        if (!coachCached) pushStatic(yellowMat, bGeo(0.72, 0.72, 0.08, 0, 2.1, -6.56));
        const tailLamp = new THREE.Mesh(SHARED_TAIL_LAMP_GEO, SHARED_TRAIN_TAIL_MAT);
        tailLamp.position.set(0.82, 2.68, -6.56);
        cg.add(tailLamp);
        if (!this.tailLampMats.includes(SHARED_TRAIN_TAIL_MAT)) this.tailLampMats.push(SHARED_TRAIN_TAIL_MAT);
      }

      if (!coachCached) addBuffersAndCoupler(cg, 6.65, -6.65, true);
      addBogieWheels(cg, [-4.3, -2.9, 2.9, 4.3], true, coachCached);
      flushUnitBatch(cg, `coach_${c}`);
      mergeStaticSubtree(cg, new Set([
        ...this.ceilingFans.slice(cgFanStart),
        ...this.doorLeaves.slice(cgDoorStart).map((d) => d.mesh),
      ]));
      this.scene.add(cg);
      units.push({ group: cg, offset: -c * 14.0, isLoco: false, length: 13.2 });
    }
    return { units, wheels: trainWheels, locoFans: trainFans };
  }

  _dirDeltaS(trackLen, fromS, toS, dir = 1) {
    if (dir >= 0) return ((toS - fromS) % trackLen + trackLen) % trackLen;
    return ((fromS - toS) % trackLen + trackLen) % trackLen;
  }

  updateCrossingStates(dt, playerPos, sound) {
    const warnBefore = 88.0;
    const tailOffset = 49.4;
    const clearAfter = 18.0;
    let nearestClosedDist = Infinity;

    for (const cr of this.crossingStates) {
      let shouldClose = false;
      for (const trObj of this.trains) {
        const cs = cr.trackS[trObj.trackIdx];
        const len = trObj.trackLen;
        const fwd = this._dirDeltaS(len, trObj.sDist, cs, trObj.dir);
        const bwd = this._dirDeltaS(len, cs, trObj.sDist, trObj.dir);
        const tailOccupied = bwd <= tailOffset + clearAfter || fwd <= 10.0;
        const approaching =
          fwd <= warnBefore &&
          (trObj.state !== 'stopped' || fwd <= 12.0 || trObj.dwellRemaining <= 10.0);
        if (tailOccupied || approaching) {
          shouldClose = true;
          break;
        }
      }
      cr.closed = shouldClose;
      if (cr.closed && playerPos) {
        const d = Math.hypot(playerPos.x - cr.x, playerPos.z - cr.z);
        if (d < nearestClosedDist) nearestClosedDist = d;
      }
    }

    if (this.crossingBellCooldown > 0) {
      this.crossingBellCooldown = Math.max(0, this.crossingBellCooldown - dt);
    }
    if (nearestClosedDist < 48 && this.crossingBellCooldown <= 0 && sound) {
      this.crossingBellCooldown = 0.88;
      sound.playCrossingBell(Math.max(0, 1 - nearestClosedDist / 48));
    }
  }

  isCrossingClosed(x, z, radius = 15) {
    for (const cr of this.crossingStates) {
      if (cr.closed && Math.hypot(x - cr.x, z - cr.z) < radius) return true;
    }
    return false;
  }

  resolveSolidTrainCollision(worldPos, radius = 0.45, currentY = worldPos.y, allowOpenDoor = false) {
    let pushed = false;
    for (let tIdx = 0; tIdx < this.trains.length; tIdx++) {
      const tObj = this.trains[tIdx];
      for (let i = 0; i < tObj.coaches.length; i++) {
        const unit = tObj.coaches[i];
        if (currentY > unit.group.position.y + 3.9 || currentY + 1.8 < unit.group.position.y) continue;
        if (Math.hypot(worldPos.x - unit.group.position.x, worldPos.z - unit.group.position.z) > 9.5) continue;

        const loc = this.getLocalInCoach(i, worldPos, tIdx);
        if (!loc) continue;
        const halfW = (unit.isLoco ? 1.50 : 1.46) + radius;
        const halfL = unit.length * 0.5 + 0.15 + radius;

        if (Math.abs(loc.lx) < halfW && Math.abs(loc.lz) < halfL) {
          if (allowOpenDoor && !unit.isLoco && Math.abs(tObj.speed) < 6.0 && Math.abs(Math.abs(loc.lz) - 5.0) < 1.32) {
            continue;
          }
          const penX = halfW - Math.abs(loc.lx);
          const penZ = halfL - Math.abs(loc.lz);
          let nlx = loc.lx;
          let nlz = loc.lz;
          if (penX < penZ) nlx = (loc.lx >= 0 ? 1 : -1) * halfW;
          else nlz = (loc.lz >= 0 ? 1 : -1) * halfL;
          const outW = this.coachLocalToWorld(i, nlx, nlz, tIdx);
          if (outW) {
            worldPos.x = outW.x;
            worldPos.z = outW.z;
            pushed = true;
          }
        }
      }
    }
    return pushed;
  }

  _announce(text, { urgent = false, volumeScale = 1.0 } = {}, sound, hud, audible) {
    this.lastAnnouncementEvent = text;
    if (!audible) return;
    if (sound) sound.playRailwayAnnouncement(text, { urgent, volumeScale });
    if (hud) hud.toast(`PA: ${text}`, urgent ? 4200 : 3400);
  }

  update(dt, playerPos, sound, hud, particles = null) {
    dt = Math.max(0, Number.isFinite(dt) ? dt : 0);
    if (this._trackCells && playerPos) {
      for (let i = 0; i < this._trackCells.length; i++) {
        const c = this._trackCells[i];
        const dx = playerPos.x - c.cx;
        const dz = playerPos.z - c.cz;
        const dSq = dx * dx + dz * dz;
        const showCell = dSq < 310 * 310;
        c.group.visible = showCell;
        if (showCell && c.wireMesh) c.wireMesh.visible = dSq < 225 * 225;
      }
    }
    if (this._signalGroups && playerPos) {
      for (let i = 0; i < this._signalGroups.length; i++) {
        const sg = this._signalGroups[i];
        const dx = playerPos.x - sg.x;
        const dz = playerPos.z - sg.z;
        sg.group.visible = (dx * dx + dz * dz) < 230 * 230;
      }
    }
    let nearStationDist = 999;
    let nearestStation = null;
    if (playerPos) {
      for (const st of this.stations) {
        const d1 = Math.hypot(playerPos.x - st.platformPos.x, playerPos.z - st.platformPos.z);
        const d2 = st.pf2Pos ? Math.hypot(playerPos.x - st.pf2Pos.x, playerPos.z - st.pf2Pos.z) : 999;
        const d = Math.min(d1, d2);
        if (d < nearStationDist) {
          nearStationDist = d;
          nearestStation = st;
        }
      }
    }
    const paVolScale = Math.max(0.45, 1 - nearStationDist / 44);

    let closestTrain = this.trains[0];
    let closestTrainDist = 999;
    let playerOnAnyTrain = false;

    for (const tObj of this.trains) {
      if (tObj.hornCooldown > 0) tObj.hornCooldown = Math.max(0, tObj.hornCooldown - dt);

      const locoPose = this.sampleTrackPose(tObj.sDist, tObj.trackIdx);
      const midPose = this.sampleTrackPose((tObj.sDist - tObj.dir * 21 + tObj.trackLen) % tObj.trackLen, tObj.trackIdx);
      const tailPose = this.sampleTrackPose((tObj.sDist - tObj.dir * 42 + tObj.trackLen) % tObj.trackLen, tObj.trackIdx);
      const dTrain = playerPos ? Math.min(
        Math.hypot(playerPos.x - locoPose.x, playerPos.z - locoPose.z),
        Math.hypot(playerPos.x - midPose.x, playerPos.z - midPose.z),
        Math.hypot(playerPos.x - tailPose.x, playerPos.z - tailPose.z)
      ) : 999;
      if (dTrain < closestTrainDist) {
        closestTrainDist = dTrain;
        closestTrain = tObj;
      }
      const onThisTrain = !!(playerPos && dTrain < 26 && playerPos.y >= 0.72 && playerPos.y <= 4.2);
      if (onThisTrain) playerOnAnyTrain = true;
      const audiblePA = nearStationDist <= 42 || onThisTrain;
      const hornAtt = Math.pow(Math.max(0, 1 - dTrain / 120), 1.2);

      let nextIdx = 0;
      let minFwd = Infinity;
      for (let i = 0; i < tObj.stations.length; i++) {
        const d = this._dirDeltaS(tObj.trackLen, tObj.sDist, tObj.stations[i].s, tObj.dir);
        if (d < minFwd) { minFwd = d; nextIdx = i; }
      }

      let signalCapSpeed = tObj.maxSpeed;
      for (const other of this.trains) {
        if (other === tObj || other.dir !== tObj.dir) continue;
        const gap = this._dirDeltaS(tObj.trackLen, tObj.sDist, other.sDist, tObj.dir);
        if (other.trackIdx === tObj.trackIdx) {
          // Strict 320m same-track automatic block signal (full stop at 170m)
          if (gap < 320) {
            signalCapSpeed = Math.min(signalCapSpeed, Math.max(0, ((gap - 170) / 150) * tObj.maxSpeed));
          }
        } else {
          // Same-direction parallel track headway: prevent convoys & double-stacking in stations
          if (gap < 240 && (other.speed < 13 || gap < 195)) {
            signalCapSpeed = Math.min(signalCapSpeed, Math.max(0, ((gap - 125) / 115) * tObj.maxSpeed));
          }
          // Outer home-signal slot reservation: never allow 2 same-direction trains inside same station at once
          if (nextIdx !== tObj.lastStationIdx && minFwd > 70 && minFwd < 170) {
            const otherAtThisStation =
              (other.activeStation && other.activeStation.id === tObj.stations[nextIdx].id) ||
              (other.state === 'braking' &&
                this._dirDeltaS(other.trackLen, other.sDist, other.stations[nextIdx].s, other.dir) < 98);
            if (otherAtThisStation) {
              signalCapSpeed = Math.min(signalCapSpeed, Math.max(0, ((minFwd - 96) / 68) * tObj.maxSpeed));
            }
          }
        }
      }

      if (tObj.state === 'stopped') {
        tObj.speed = 0;
        const prevDwell = tObj.dwellRemaining;
        tObj.dwellRemaining -= dt;

        if (prevDwell > 30 && tObj.dwellRemaining <= 30 && !tObj.warn30Sent) {
          tObj.warn30Sent = true;
          const stName = tObj.activeStation?.name || 'station';
          this._announce(
            `Kripya dhyan dein! ${tObj.number} ${tObj.name} tees second mein ${stName} se chhootne wali hai. Sabhi yatri apni seat par baith jayein.`,
            { urgent: true, volumeScale: onThisTrain ? 0.96 : paVolScale },
            sound,
            hud,
            audiblePA
          );
        }

        if (tObj.dwellRemaining <= 0) {
          const nextSt = tObj.stations[(tObj.lastStationIdx + 1) % tObj.stations.length];
          tObj.state = 'cruising';
          tObj.activeStation = null;
          tObj.brakeSoundPlayed = false;
          tObj.arrivingAnnouncedFor = -1;
          tObj.warn30Sent = false;
          if (sound) sound.playTrainHorn(hornAtt, tObj.hornVar);
          this._announce(
            `${tObj.number} ${tObj.name} ab ${nextSt ? nextSt.name : 'agla station'} ke liye ravana ho rahi hai. Subh yatra!`,
            { urgent: false, volumeScale: onThisTrain ? 0.96 : paVolScale },
            sound,
            hud,
            audiblePA
          );
        }
      } else {

        if (minFwd < 92 && nextIdx !== tObj.arrivingAnnouncedFor && nextIdx !== tObj.lastStationIdx) {
          tObj.arrivingAnnouncedFor = nextIdx;
          const pfNum = tObj.trackIdx >= 2 ? 2 : 1;
          this._announce(
            `Yatri kripya dhyan dein! Gaadi sankhya ${tObj.number}, ${tObj.name}, thodi der mein ${tObj.stations[nextIdx].name} platform number ${pfNum} par aane wali hai.`,
            { urgent: false, volumeScale: onThisTrain ? 0.96 : paVolScale },
            sound,
            hud,
            audiblePA
          );
        }

        if (minFwd < 105 && nextIdx !== tObj.lastStationIdx) {
          tObj.state = 'braking';
          if (!tObj.brakeSoundPlayed && minFwd < 40) {
            tObj.brakeSoundPlayed = true;
            if (sound) sound.playTrainBrakes(hornAtt);
          }
          const targetSpd = Math.min(signalCapSpeed, Math.max(2.6, (minFwd / 105) * tObj.maxSpeed));
          tObj.speed = THREE.MathUtils.lerp(tObj.speed, targetSpd, 1 - Math.exp(-3.8 * dt));
          if (minFwd <= 1.9) {
            tObj.sDist = tObj.stations[nextIdx].s;
            tObj.speed = 0;
            tObj.state = 'stopped';
            tObj.dwellRemaining = STATION_DWELL_SECONDS;
            tObj.activeStation = tObj.stations[nextIdx];
            tObj.lastStationIdx = nextIdx;
            tObj.warn30Sent = false;
            if (sound) {
              sound.playAirBrakeRelease(hornAtt);
              sound.playTrainHorn(hornAtt * 0.78, tObj.hornVar);
            }
            this._announce(
              `Yatri kripya dhyan dein! ${tObj.number} ${tObj.name} ${tObj.activeStation.name} par aa chuki hai. Train ek minute rukegi.`,
              { urgent: false, volumeScale: onThisTrain ? 0.96 : paVolScale },
              sound,
              hud,
              audiblePA
            );
          }
        } else {
          if (minFwd > 140) tObj.lastStationIdx = -1;
          tObj.state = signalCapSpeed < tObj.maxSpeed * 0.7 ? 'braking' : 'cruising';
          tObj.speed = THREE.MathUtils.lerp(tObj.speed, signalCapSpeed, 1 - Math.exp(-0.85 * dt));
        }
        tObj.speed = THREE.MathUtils.clamp(Number.isFinite(tObj.speed) ? tObj.speed : 0, 0, tObj.maxSpeed);

        tObj.sDist = (tObj.sDist + tObj.dir * tObj.speed * dt + tObj.trackLen) % tObj.trackLen;
      }

      let anyUnitVisible = false;
      for (const unit of tObj.coaches) {
        const unitS = (tObj.sDist + tObj.dir * unit.offset + tObj.trackLen) % tObj.trackLen;
        const midP = this.sampleTrackPose(unitS, tObj.trackIdx);
        unit.group.position.set(midP.x, midP.y, midP.z);
        const unitVisible = onThisTrain || !playerPos || Math.hypot(midP.x - playerPos.x, midP.z - playerPos.z) < 140;
        if (unit.group.visible !== unitVisible) unit.group.visible = unitVisible;
        if (unitVisible) {
          anyUnitVisible = true;
          const frontP = this.sampleTrackPose(unitS + tObj.dir * 3.5, tObj.trackIdx);
          const rearP = this.sampleTrackPose(unitS - tObj.dir * 3.5, tObj.trackIdx);
          unit.group.rotation.y = Math.atan2(frontP.x - rearP.x, frontP.z - rearP.z);
          unit.group.rotation.x = Math.atan2(rearP.y - frontP.y, 7.0);
        }
      }

      const targetDoor = Math.abs(tObj.speed) < 3.6 ? 1.0 : 0.0;
      tObj.doorOpenRatio = THREE.MathUtils.lerp(tObj.doorOpenRatio, targetDoor, 1 - Math.exp(-4.5 * dt));
      if (anyUnitVisible) {
        for (const dl of this.doorLeaves) {
          if (dl.trainId === tObj.id) {
            dl.mesh.position.z = THREE.MathUtils.lerp(dl.closedZ, dl.openZ, tObj.doorOpenRatio);
          }
        }

        // Per-train accurate wheel spin (locked DEAD STILL when train is stopped at station!)
        const dWheelRot = (tObj.speed * tObj.dir * dt) / 0.42;
        if (dWheelRot !== 0) {
          for (const w of tObj.wheels) w.rotation.x += dWheelRot;
        }
        const fanSpd = tObj.speed > 0.5 ? 10 : 1.8;
        for (const lf of tObj.locoFans) lf.rotation.y += fanSpd * dt;
      }

      if (tObj.speed > 8 && tObj.hornCooldown <= 0) {
        for (const cr of this.crossingStates) {
          if (Math.hypot(locoPose.x - cr.x, locoPose.z - cr.z) < 42) {
            tObj.hornCooldown = 12;
            if (sound && hornAtt > 0.08) sound.playTrainHorn(hornAtt, tObj.hornVar);
            break;
          }
        }
      }
    }

    this.updateCrossingStates(dt, playerPos, sound);

    if (!playerPos || nearStationDist < 75 || playerOnAnyTrain) {
      for (const cf of this.ceilingFans) cf.rotation.y += 7.5 * dt;
    }

    // Update Trackside Color-Light Signals dynamically based on occupied/stopped trains!
    for (const sig of this.signals) {
      const busy = this.trains.some((tr) => tr.dir === sig.dir && (tr.activeStation?.id === sig.stId || (tr.state === 'braking' && tr.stations[tr.arrivingAnnouncedFor]?.id === sig.stId)));
      sig.redMat.emissiveIntensity = busy ? 2.6 : 0.0;
      sig.greenMat.emissiveIntensity = busy ? 0.0 : 2.2;
    }

    const flashOn = (Math.floor(Date.now() * 0.0022) % 2 === 0);
    for (const tm of this.tailLampMats) tm.emissiveIntensity = flashOn ? 3.4 : 0.4;

    if (particles && closestTrain.speed > 2.2) {
      this.smokeTimer += dt;
      if (this.smokeTimer >= 0.14) {
        this.smokeTimer = 0;
        const loco = closestTrain.coaches[0];
        if (loco) {
          if (closestTrain.state === 'braking' && closestTrain.speed > 5.5 && typeof particles.emit === 'function') {
            if (!this._tmpEmitVec) this._tmpEmitVec = new THREE.Vector3();
            this._tmpEmitVec.set(0.8, 0.25, 3.0).applyEuler(loco.group.rotation).add(loco.group.position);
            particles.emit(this._tmpEmitVec, 0xffb84d, 3, 2.8, 0.12, 0.22, 0.6);
          } else {
            if (!this._tmpEmitVec) this._tmpEmitVec = new THREE.Vector3();
            this._tmpEmitVec.set(0, 3.85, -0.5).applyEuler(loco.group.rotation).add(loco.group.position);
            if (typeof particles.emitSmoke === 'function') particles.emitSmoke(this._tmpEmitVec, 2);
            else if (typeof particles.emit === 'function') particles.emit(this._tmpEmitVec, 0x3b4048, 2, 1.2, 0.95, 1.55, 3.6);
          }
        }
      }
    }

    if (sound) {
      sound.updateTrainAudio(dt, Math.abs(closestTrain.speed), closestTrainDist, {
        braking: closestTrain.state === 'braking',
        onTrain: playerOnAnyTrain,
      });
      sound.updatePlatformAudio(dt, nearStationDist, closestTrain.state, nearestStation?.name || '');
    }
  }

  getTrain(trainIdx = 0) {
    return this.trains[trainIdx] || this.trains[0];
  }

  getBoardCandidate(playerPos) {
    for (let tIdx = 0; tIdx < this.trains.length; tIdx++) {
      const tObj = this.trains[tIdx];
      for (let i = 1; i < tObj.coaches.length; i++) {
        const c = tObj.coaches[i];
        if (Math.abs(playerPos.y - (c.group.position.y + 0.9)) > 2.2) continue;
        if (playerPos.distanceTo(c.group.position) < 8.5) {
          return { trainIdx: tIdx, coachIdx: i, train: tObj, coach: c };
        }
      }
    }
    return null;
  }

  isSeatOccupiedByNPC(coachIdx, seat) {
    if (coachIdx === 1 && ((seat.lx > 0 && seat.lz > 2.4) || (seat.lx < 0 && Math.abs(seat.lz + 0.84) < 0.3))) return true;
    if (coachIdx === 3 && seat.lx > 0 && seat.lz > 2.4) return true;
    return false;
  }

  getNearestSeat(coachIdx, lx, lz) {
    if (coachIdx < 1 || coachIdx > 3) return null;
    let best = null;
    let bestDist = 2.65;
    for (let i = 0; i < this.seatSpots.length; i++) {
      const s = this.seatSpots[i];
      if (this.isSeatOccupiedByNPC(coachIdx, s)) continue;
      const d = Math.hypot(lx - s.lx, lz - s.lz);
      if (d < bestDist) {
        bestDist = d;
        best = { idx: i, ...s, dist: d };
      }
    }
    return best;
  }

  getLocalInCoach(coachIdx, worldPos, trainIdx = 0) {
    const tObj = this.trains[trainIdx] || this.trains[0];
    const c = tObj?.coaches[coachIdx];
    if (!c) return null;
    const dx = worldPos.x - c.group.position.x;
    const dz = worldPos.z - c.group.position.z;
    const cy = Math.cos(-c.group.rotation.y);
    const sy = Math.sin(-c.group.rotation.y);
    return {
      lx: dx * cy + dz * sy,
      lz: -dx * sy + dz * cy,
    };
  }

  coachLocalToWorld(coachIdx, lx, lz, trainIdx = 0) {
    const tObj = this.trains[trainIdx] || this.trains[0];
    const c = tObj?.coaches[coachIdx];
    if (!c) return null;
    const cy = Math.cos(c.group.rotation.y);
    const sy = Math.sin(c.group.rotation.y);
    return new THREE.Vector3(
      c.group.position.x + lx * cy + lz * sy,
      c.group.position.y + 0.98,
      c.group.position.z - lx * sy + lz * cy
    );
  }

  getDebugState() {
    const t0 = this.trains[0];
    const loco = t0?.coaches[0]?.group.position;
    return {
      trainCount: this.trains.length,
      trackCount: this.tracks.length,
      state: t0?.state || 'cruising',
      speed: Number((t0?.speed || 0).toFixed(2)),
      dwellRemaining: Math.round(t0?.dwellRemaining || 0),
      activeStation: t0?.activeStation?.name || null,
      locoPos: loco ? { x: Number(loco.x.toFixed(1)), z: Number(loco.z.toFixed(1)) } : null,
      stations: this.stations.map((s) => s.name),
      totalTrackLength: Math.round(this.totalLength),
      closedCrossings: this.crossingStates.filter((c) => c.closed).length,
      lastAnnouncementEvent: this.lastAnnouncementEvent,
    };
  }
}
