import * as THREE from 'three';
import {
  createLoftedHeliHullGeometry,
  createHeliTailboomGeometry,
  createWheelMesh,
  SHARED_BRUSHED_CHROME_MAT,
  SHARED_DARK_TITANIUM_MAT,
  SHARED_EXHAUST_METAL_MAT,
  VEHICLE_PBR,
} from './Vehicles.js';
import { mergeStaticSubtree } from '../world/PBRMaps.js';

function makeSpinnerSpiralTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 10;
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 3.2; a += 0.15) {
    const r = (a / (Math.PI * 3.2)) * 56;
    const x = 64 + Math.cos(a) * r;
    const y = 64 + Math.sin(a) * r;
    if (a === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

const SPINNER_SPIRAL_TEX = makeSpinnerSpiralTex();

function makeCabinWindowTex(bodyHex = 0xf5f7fa, accentHex = 0x163c8c, trimHex = 0x3ea4f0) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d');
  const hexCss = (h) => '#' + Number(h).toString(16).padStart(6, '0');
  ctx.fillStyle = hexCss(bodyHex);
  ctx.fillRect(0, 0, 1024, 128);

  // Subtle fuselage panel seams & rivet lines
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }

  // Sleek airline cheatline & trim stripe below window belt
  ctx.fillStyle = hexCss(accentHex);
  ctx.fillRect(0, 92, 1024, 18);
  ctx.fillStyle = hexCss(trimHex);
  ctx.fillRect(0, 86, 1024, 6);

  // Framed oval airliner passenger windows (clear alpha pane for [V] Window View)
  for (let i = 0; i < 20; i++) {
    const cx = 34 + i * 49;
    const cy = 50;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(cx - 12, cy - 18, 24, 36, 9);
    ctx.fill();
    ctx.clearRect(cx - 9, cy - 14, 18, 28);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const CABIN_WINDOW_TEX_CACHE = new Map();
function getCabinWindowTex(bodyHex, accentHex, trimHex) {
  const k = `${bodyHex}|${accentHex}|${trimHex}`;
  let tex = CABIN_WINDOW_TEX_CACHE.get(k);
  if (!tex) {
    tex = makeCabinWindowTex(bodyHex, accentHex, trimHex);
    CABIN_WINDOW_TEX_CACHE.set(k, tex);
  }
  return tex;
}

const SHARED_AIR_GEOS = {
  fanBlade: new THREE.BoxGeometry(0.56, 0.085, 0.028),
  navSphere: new THREE.SphereGeometry(0.16, 6, 6),
  strobeSphere: new THREE.SphereGeometry(0.13, 6, 6),
  beaconSphere: new THREE.SphereGeometry(0.18, 6, 6),
  lightCone: new THREE.ConeGeometry(2.4, 14, 10, 1, true),
  spoiler: (() => {
    const g = new THREE.BoxGeometry(4.4, 0.05, 0.52);
    g.translate(0, 0, -0.26);
    return g;
  })(),
  flap: new THREE.BoxGeometry(4.8, 0.09, 0.72),
  door: new THREE.BoxGeometry(0.09, 1.72, 1.12),
  doorWin: new THREE.BoxGeometry(0.11, 0.44, 0.34),
};
let SHARED_CABIN_MESHES = null;
let SHARED_STAIR_MESHES = null;
const AIR_GROUP_STATIC_CACHE = new Map();

function buildSharedCabinTemplate(sm, seatFabricMat, wingMat, darkMetal) {
  const grp = new THREE.Group();
  const cabL = 14.8;
  const floorSlab = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.08, cabL), sm.carpetMat);
  floorSlab.position.set(0, CABIN_FLOOR_Y - 0.04, 0);
  const aisleStrip = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, cabL - 0.4), sm.aisleMat);
  aisleStrip.position.set(0, CABIN_FLOOR_Y + 0.01, 0);
  const aisleGlowL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.018, cabL - 1.2), sm.ledStripMat);
  aisleGlowL.position.set(-0.34, CABIN_FLOOR_Y + 0.015, 0);
  const aisleGlowR = aisleGlowL.clone();
  aisleGlowR.position.x = 0.34;
  const roofLiner = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, cabL - 0.4), sm.roofLinerMat);
  roofLiner.position.set(0, 3.24, 0);
  const ledCeiling = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, cabL - 1.2), sm.ledStripMat);
  ledCeiling.position.set(0, 3.19, 0);
  grp.add(floorSlab, aisleStrip, aisleGlowL, aisleGlowR, roofLiner, ledCeiling);

  const seatGeoB = new THREE.BoxGeometry(0.58, 0.16, 0.56);
  const seatGeoH = new THREE.BoxGeometry(0.54, 0.80, 0.14);
  const headGeo = new THREE.BoxGeometry(0.42, 0.22, 0.16);
  const ptvGeo = new THREE.BoxGeometry(0.28, 0.18, 0.02);
  const armGeo = new THREE.BoxGeometry(0.06, 0.07, 0.44);
  const npcOccupiedKeys = new Set(['5F', '3A', '2F']);
  for (let sIdx = 0; sIdx < FLIGHT_SEAT_SPOTS.length; sIdx++) {
    const sp = FLIGHT_SEAT_SPOTS[sIdx];
    const base = new THREE.Mesh(seatGeoB, seatFabricMat);
    base.position.set(sp.lx, CABIN_FLOOR_Y + 0.34, sp.lz);
    const back = new THREE.Mesh(seatGeoH, seatFabricMat);
    back.position.set(sp.lx, CABIN_FLOOR_Y + 0.76, sp.lz - 0.22);
    back.rotation.x = -0.14;
    const headRest = new THREE.Mesh(headGeo, wingMat);
    headRest.position.set(sp.lx, CABIN_FLOOR_Y + 1.12, sp.lz - 0.26);
    const ptv = new THREE.Mesh(ptvGeo, sm.ptvMat);
    ptv.position.set(sp.lx, CABIN_FLOOR_Y + 0.88, sp.lz - 0.30);
    const armL = new THREE.Mesh(armGeo, darkMetal);
    armL.position.set(sp.lx - 0.28, CABIN_FLOOR_Y + 0.54, sp.lz + 0.02);
    const armR = armL.clone();
    armR.position.x = sp.lx + 0.28;
    grp.add(base, back, headRest, ptv, armL, armR);
    if (npcOccupiedKeys.has(sp.seatCode)) {
      const paxG = new THREE.Group();
      paxG.position.set(sp.lx, CABIN_FLOOR_Y + 0.42, sp.lz + 0.04);
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.22), sm.npcShirtMats[sIdx % sm.npcShirtMats.length]);
      torso.position.y = 0.24;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), sm.npcSkinMat);
      head.position.y = 0.56;
      const hair = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), sm.npcHairMat);
      hair.position.y = 0.58;
      paxG.add(torso, head, hair);
      grp.add(paxG);
    }
  }
  mergeStaticSubtree(grp);
  return grp.children.filter((c) => c.isMesh).map((m) => {
    m.updateMatrix();
    const g = m.geometry.clone();
    g.applyMatrix4(m.matrix);
    return { geo: g, mat: m.material };
  });
}

function buildSharedStairTemplate(wingMat, chromeMat) {
  const sg = new THREE.Group();
  for (let st = 0; st < 6; st++) {
    const u = (st + 0.5) / 6;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.075, 1.02), wingMat);
    step.position.set(-1.55 + u * 1.55, u * CABIN_FLOOR_Y, 0);
    sg.add(step);
  }
  const railF = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.05), chromeMat);
  railF.rotation.z = Math.atan2(CABIN_FLOOR_Y, 1.55);
  railF.position.set(-0.78, CABIN_FLOOR_Y * 0.5 + 0.68, 0.50);
  const railB = railF.clone();
  railB.position.z = -0.50;
  sg.add(railF, railB);
  mergeStaticSubtree(sg);
  return sg.children.filter((c) => c.isMesh).map((m) => {
    m.updateMatrix();
    const g = m.geometry.clone();
    g.applyMatrix4(m.matrix);
    return { geo: g, mat: m.material };
  });
}

export const FLIGHT_DWELL_SECONDS = 25; // Strict 25s boarding / turnaround halt at BOTH National Airports!
export const CABIN_FLOOR_Y = 1.38;

export const AIRPORTS_META = [
  {
    id: 'east',
    name: 'Chandil National Airport (T1)',
    shortName: 'Chandil T1',
    code: 'IXC',
    runwayX: 408,
    taxiX: 385,
    gateX: 354,
    terminalX: 336,
    gateYaw: -Math.PI / 2, // Nose pointing West (-X) into Terminal 1 Jetways
    gatesZ: [10, 54, 98],
    rwySouthZ: 230,
    rwyNorthZ: -50,
    terminalPos: new THREE.Vector3(316, 0, 54),
  },
  {
    id: 'west',
    name: 'Subarnarekha National Airport (T2)',
    shortName: 'Subarnarekha T2',
    code: 'IXS',
    runwayX: -514,
    taxiX: -489,
    gateX: -458,
    terminalX: -440,
    gateYaw: Math.PI / 2, // Nose pointing East (+X) into Terminal 2 Jetways
    gatesZ: [10, 54, 98],
    rwySouthZ: 396,
    rwyNorthZ: -146,
    terminalPos: new THREE.Vector3(-420, 0, 54),
  },
];

// 10 Interactive Panoramic Window Seats inside EVERY Commercial Airliner (Walkable Center Aisle!)
export const FLIGHT_SEAT_SPOTS = (() => {
  const spots = [];
  const zRows = [
    { lz: 5.0, row: 1 },
    { lz: 2.7, row: 2 },
    { lz: 0.4, row: 3 },
    { lz: -1.9, row: 4 },
    { lz: -4.2, row: 5 },
  ];
  for (const r of zRows) {
    spots.push({ lx: -0.90, lz: r.lz, localYaw: 0.14, side: 'Left Window', seatCode: `${r.row}A` });
    spots.push({ lx: 0.90, lz: r.lz, localYaw: -0.14, side: 'Right Window', seatCode: `${r.row}F` });
  }
  return spots;
})();

// Evenly staggered enroute slots + RVSM altitude bands + balanced opposing corridors so ALL 7 jets flow smoothly with zero bunching!
const FLIGHT_SPECS = [
  { id: 0, code: 'AI-402', airline: 'Air India', bodyHex: 0xf6f8fa, accentHex: 0xc82824, tailHex: 0xb81d18, trimHex: 0xd9a84a, cruiseAlt: 96, startAp: 0, gateIdx: 0, startPhase: 'parked', startT: 2.0 },
  { id: 1, code: '6E-215', airline: 'IndiGo', bodyHex: 0xf5f7fa, accentHex: 0x163c8c, tailHex: 0x12327a, trimHex: 0x3ea4f0, cruiseAlt: 112, startAp: 1, gateIdx: 0, startPhase: 'parked', startT: 16.0 },
  { id: 2, code: 'QP-118', airline: 'Akasa Air', bodyHex: 0xf7f7f8, accentHex: 0xd95f18, tailHex: 0x5c2478, trimHex: 0xf08c2b, cruiseAlt: 118, startAp: 0, gateIdx: 1, startPhase: 'cruise', startT: 0.16 },
  { id: 3, code: 'UK-709', airline: 'Vistara', bodyHex: 0xf4f2f6, accentHex: 0x4b225e, tailHex: 0x4b225e, trimHex: 0xd4ad5a, cruiseAlt: 124, startAp: 1, gateIdx: 1, startPhase: 'cruise', startT: 0.54 },
  { id: 4, code: 'SG-441', airline: 'SpiceJet', bodyHex: 0xf6f6f6, accentHex: 0xd4221e, tailHex: 0xc41c18, trimHex: 0xf0b840, cruiseAlt: 138, startAp: 1, gateIdx: 2, startPhase: 'parked', startT: 4.0 },
  { id: 5, code: 'IX-512', airline: 'AI Express', bodyHex: 0xf5f7fa, accentHex: 0xc24822, tailHex: 0x1b4075, trimHex: 0x3898d4, cruiseAlt: 136, startAp: 0, gateIdx: 2, startPhase: 'cruise', startT: 0.42 },
  { id: 6, code: 'EK-504', airline: 'Emirates', bodyHex: 0xf7f4eb, accentHex: 0xb98d3c, tailHex: 0xbe1e2d, trimHex: 0x12783c, cruiseAlt: 152, startAp: 1, gateIdx: 1, startPhase: 'cruise', startT: 0.28 },
];

export class AirportTrafficSystem {
  constructor(scene, map = null) {
    this.scene = scene;
    this.map = map;
    this.flights = [];
    this.patrolHelis = [];
    this.lastAnnouncementEvent = '';
    this.minAirSeparation = 999;
    this._liveryCache = new Map();
    this._airSharedMats = null;
    this._heliSharedMats = null;
    this._heliBodyCache = new Map();
    this._invMat = new THREE.Matrix4();
    this._tmpVec = new THREE.Vector3();
    this._curvePt = new THREE.Vector3();
    this._curveTan = new THREE.Vector3();
    this._curveTanNext = new THREE.Vector3();
    this._buildSharedAirlinerGeos();
    this._buildSharedPatrolHeliGeos();
    this._spawnAllFlights();
    this._spawnPatrolHelis();
  }

  _buildCruiseCurve(srcIdx, cruiseAlt, flightId = 0, startPos = null) {
    const src = AIRPORTS_META[srcIdx];
    const dstIdx = (srcIdx + 1) % AIRPORTS_META.length;
    const dst = AIRPORTS_META[dstIdx];
    // High-altitude RVSM Flight Levels (142 + id*22 -> sits cleanly ABOVE all 122m Dam abutment peaks!)
    const altBand = 142 + flightId * 22;
    const laneOff = ((flightId % 3) - 1) * 32;
    const liftPt = (x, y, z) => {
      const th = this.map ? Math.max(0, this.map.getMountainHeight(x, z)) : 0;
      return new THREE.Vector3(x, Math.max(y, th + 48), z);
    };

    let pts;
    if (src.id === 'east') {
      const p0 = startPos ? startPos.clone() : new THREE.Vector3(src.runwayX, 14, src.rwyNorthZ - 35);
      const p1Z = startPos ? startPos.z - 135 : (src.rwyNorthZ - 175);
      pts = [
        p0,
        liftPt(p0.x + 4, Math.max(58, Math.max(p0.y + 22, altBand * 0.54)), p1Z),
        liftPt(425 + laneOff * 0.3, altBand, -265),
        liftPt(520 + laneOff * 0.4, altBand, 95),
        liftPt(385, altBand, 465 + laneOff),
        liftPt(20, altBand, 425 + laneOff),
        liftPt(-315, altBand, 485 + laneOff * 0.4),
        // Straight-in West Airport final approach alignment well south of the ridge (zero circling!)
        liftPt(dst.runwayX, 82, dst.rwySouthZ + 430),
        new THREE.Vector3(dst.runwayX, 54, dst.rwySouthZ + 305),
        new THREE.Vector3(dst.runwayX, 32, dst.rwySouthZ + 195),
      ];
    } else {
      const p0 = startPos ? startPos.clone() : new THREE.Vector3(src.runwayX, 14, -95);
      const p1Z = startPos ? startPos.z - 140 : -245;
      pts = [
        p0,
        liftPt(p0.x - 4, Math.max(60, Math.max(p0.y + 22, altBand * 0.54)), p1Z),
        liftPt(-495 + laneOff * 0.2, altBand, -310),
        liftPt(-220, altBand, -285 - laneOff * 0.3),
        liftPt(115, altBand, -280 - laneOff * 0.3),
        liftPt(428 + laneOff * 0.25, altBand, -225),
        liftPt(428 + laneOff * 0.25, altBand, 165),
        liftPt(418, altBand, 445),
        new THREE.Vector3(dst.runwayX, 74, dst.rwySouthZ + 395),
        new THREE.Vector3(dst.runwayX, 48, dst.rwySouthZ + 280),
        new THREE.Vector3(dst.runwayX, 30, dst.rwySouthZ + 190),
      ];
    }
    if (this.map) {
      for (let pass = 0; pass < 2; pass++) {
        const testCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
        for (let s = 1; s < 38; s++) {
          const u = s / 40;
          const pt = testCurve.getPointAt(u);
          const th = Math.max(0, this.map.getMountainHeight(pt.x, pt.z));
          if (pt.y < th + 32) {
            const ci = Math.min(pts.length - 2, Math.max(1, Math.round(u * (pts.length - 1))));
            pts[ci].y += (th + 36) - pt.y;
          }
        }
      }
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.45);
    return { curve, length: curve.getLength() };
  }

  _buildSharedAirlinerGeos() {
    // Single continuous watertight full-360° LatheGeometry fuselage (nose radome -> cabin -> tapered tail cone)
    // Ordered tail-to-nose so outward normals point cleanly outward with FrontSide!
    const cabL = 14.8;
    const fusePts = [
      new THREE.Vector2(0.16, -13.48),
      new THREE.Vector2(0.24, -13.28),
      new THREE.Vector2(0.56, -11.78),
      new THREE.Vector2(0.95, -10.18),
      new THREE.Vector2(1.26, -8.68),
      new THREE.Vector2(1.44, -7.40),
      new THREE.Vector2(1.44, 0.0),
      new THREE.Vector2(1.44, 7.40),
      new THREE.Vector2(1.36, 8.25),
      new THREE.Vector2(1.16, 9.15),
      new THREE.Vector2(0.88, 10.05),
      new THREE.Vector2(0.54, 10.80),
      new THREE.Vector2(0.24, 11.27),
      new THREE.Vector2(0.01, 11.45),
    ];
    this._fuselageGeo = new THREE.LatheGeometry(fusePts, 36);
    this._fuselageGeo.rotateX(Math.PI / 2);
    this._fuselageGeo.computeVertexNormals();

    const swapCylinderUV = (geo, flipU = false) => {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        uv.setXY(i, flipU ? (1 - v) : v, u);
      }
      uv.needsUpdate = true;
      return geo;
    };
    this._winBeltGeoR = swapCylinderUV(new THREE.CylinderGeometry(1.445, 1.445, cabL, 6, 1, true, Math.PI * 0.41, Math.PI * 0.18), false);
    this._winBeltGeoR.rotateX(Math.PI / 2);
    this._winBeltGeoL = swapCylinderUV(new THREE.CylinderGeometry(1.445, 1.445, cabL, 6, 1, true, -Math.PI * 0.59, Math.PI * 0.18), true);
    this._winBeltGeoL.rotateX(Math.PI / 2);

    const wShape = new THREE.Shape();
    wShape.moveTo(0, 2.35);
    wShape.lineTo(10.8, -2.55);
    wShape.lineTo(10.8, -3.65);
    wShape.lineTo(0, -1.75);
    wShape.closePath();
    this._sweptWingGeoR = new THREE.ExtrudeGeometry(wShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    this._sweptWingGeoR.rotateX(Math.PI / 2);
    this._sweptWingGeoL = this._sweptWingGeoR.clone();
    this._sweptWingGeoL.scale(-1, 1, 1);

    const wlShape = new THREE.Shape();
    wlShape.moveTo(0, 0);
    wlShape.lineTo(0.95, 0);
    wlShape.lineTo(1.22, 1.38);
    wlShape.lineTo(0.75, 1.46);
    wlShape.closePath();
    this._wingletGeo = new THREE.ExtrudeGeometry(wlShape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    this._wingletGeo.rotateY(Math.PI / 2);

    const hsShape = new THREE.Shape();
    hsShape.moveTo(0, 0.95);
    hsShape.lineTo(4.05, -0.75);
    hsShape.lineTo(4.05, -1.45);
    hsShape.lineTo(0, -0.80);
    hsShape.closePath();
    this._hStabGeoR = new THREE.ExtrudeGeometry(hsShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 1 });
    this._hStabGeoR.rotateX(Math.PI / 2);
    this._hStabGeoL = this._hStabGeoR.clone();
    this._hStabGeoL.scale(-1, 1, 1);

    const vfShape = new THREE.Shape();
    vfShape.moveTo(-2.6, 0);
    vfShape.lineTo(1.85, 0);
    vfShape.lineTo(0.45, 0.55);
    vfShape.lineTo(-0.55, 3.85);
    vfShape.lineTo(-2.35, 3.85);
    vfShape.closePath();
    this._vFinGeo = new THREE.ExtrudeGeometry(vfShape, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
    this._vFinGeo.rotateY(-Math.PI / 2);
    this._vFinGeo.translate(0.09, 0, 0);

    const engPts = [
      new THREE.Vector2(0.56, 1.48),
      new THREE.Vector2(0.74, 1.38),
      new THREE.Vector2(0.78, 0.50),
      new THREE.Vector2(0.74, -0.55),
      new THREE.Vector2(0.58, -1.45),
      new THREE.Vector2(0.50, -1.45),
    ];
    this._engPodGeo = new THREE.LatheGeometry(engPts, 20);
    this._engPodGeo.rotateX(Math.PI / 2);
    this._engCoreGeo = new THREE.CylinderGeometry(0.28, 0.42, 0.95, 14);
    this._engCoreGeo.rotateX(Math.PI / 2);
    this._engConeGeo = new THREE.ConeGeometry(0.22, 0.48, 14);
    this._engConeGeo.rotateX(Math.PI / 2);
    this._flapCanoeGeo = new THREE.CapsuleGeometry(0.13, 1.05, 4, 8);
    this._flapCanoeGeo.rotateX(Math.PI / 2);

    this._wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
    this._wheelGeo.rotateZ(Math.PI / 2);
    this._strutGeo = new THREE.CylinderGeometry(0.07, 0.07, 1.35, 10);
    this._wingBoxGeo = new THREE.CapsuleGeometry(0.95, 3.6, 6, 12);
    this._wingBoxGeo.rotateX(Math.PI / 2);
  }

  _buildSharedPatrolHeliGeos() {
    this._pHeliHullGeo = createLoftedHeliHullGeometry();
    this._pHeliTailboomGeo = createHeliTailboomGeometry();

    const pHs = new THREE.Shape();
    pHs.moveTo(-1.12, 0.16);
    pHs.lineTo(1.12, 0.16);
    pHs.lineTo(0.98, -0.24);
    pHs.lineTo(-0.98, -0.24);
    pHs.closePath();
    this._pHeliHStabGeo = new THREE.ExtrudeGeometry(pHs, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
    this._pHeliHStabGeo.rotateX(Math.PI / 2);

    // Swept Tapered Airfoil Rotor Blade
    const bShape = new THREE.Shape();
    bShape.moveTo(0.35, 0.11);
    bShape.lineTo(3.75, 0.08);
    bShape.lineTo(4.08, -0.05);
    bShape.lineTo(3.75, -0.09);
    bShape.lineTo(0.35, -0.10);
    bShape.closePath();
    this._pHeliBladeGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
    this._pHeliBladeGeo.rotateX(-Math.PI / 2);

    const finShape = new THREE.Shape();
    finShape.moveTo(0.45, -0.45);
    finShape.lineTo(-0.62, -0.58);
    finShape.lineTo(-1.05, 1.25);
    finShape.lineTo(-0.12, 1.35);
    finShape.lineTo(0.65, 0.35);
    finShape.closePath();
    const ductHole = new THREE.Path();
    ductHole.absarc(-0.24, 0.14, 0.44, 0, Math.PI * 2, true);
    finShape.holes.push(ductHole);
    this._pHeliFenestronGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    this._pHeliFenestronGeo.translate(0, 0, -0.08);
    this._pHeliFenestronGeo.rotateY(-Math.PI / 2);

    const skidCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.24, 2.25),
      new THREE.Vector3(0, 0.07, 1.65),
      new THREE.Vector3(0, 0.07, -1.35),
      new THREE.Vector3(0, 0.18, -1.75),
    ]);
    this._pHeliSkidGeo = new THREE.TubeGeometry(skidCurve, 14, 0.048, 8, false);
  }

  _createAirlinerMesh(spec) {
    const group = new THREE.Group();
    const skinTex = this.map?.textures?.aircraftPanelTex || null;
    const livKey = `${spec.bodyHex}|${spec.accentHex}|${spec.tailHex}|${spec.trimHex || 0xd6a44e}`;
    let livery = this._liveryCache.get(livKey);
    if (!livery) {
      livery = {
        whiteMat: new THREE.MeshStandardMaterial({
          color: spec.bodyHex,
          map: skinTex,
          roughnessMap: VEHICLE_PBR.aircraftPanelRough,
          metalness: 0.16,
          roughness: 0.28,
          envMapIntensity: 1.35,
          side: THREE.FrontSide,
        }),
        winBeltMat: new THREE.MeshStandardMaterial({
          map: getCabinWindowTex(spec.bodyHex, spec.accentHex, spec.trimHex || 0xd6a44e),
          roughness: 0.28,
          metalness: 0.14,
          alphaTest: 0.5,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
          side: THREE.FrontSide,
        }),
        accentMat: new THREE.MeshStandardMaterial({
          color: spec.accentHex,
          metalness: 0.28,
          roughness: 0.24,
          envMapIntensity: 1.35,
        }),
        tailMat: new THREE.MeshStandardMaterial({
          color: spec.tailHex,
          metalness: 0.22,
          roughness: 0.28,
          envMapIntensity: 1.30,
        }),
        trimMat: new THREE.MeshStandardMaterial({
          color: spec.trimHex || 0xd6a44e,
          metalness: 0.65,
          roughness: 0.24,
          envMapIntensity: 1.40,
        }),
      };
      this._liveryCache.set(livKey, livery);
    }
    const { whiteMat, winBeltMat, accentMat, tailMat, trimMat } = livery;

    if (!this._airSharedMats) {
      this._airSharedMats = {
        wingMat: new THREE.MeshStandardMaterial({
          color: 0xdbe2ea,
          map: skinTex,
          normalMap: VEHICLE_PBR.brushedNorm,
          normalScale: new THREE.Vector2(0.16, 0.16),
          roughnessMap: VEHICLE_PBR.brushedRough,
          metalness: 0.28,
          roughness: 0.46,
          envMapIntensity: 1.25,
        }),
        seatBlue: new THREE.MeshStandardMaterial({ color: 0x1b468c, roughness: 0.72 }),
        seatNavy: new THREE.MeshStandardMaterial({ color: 0x263952, roughness: 0.72 }),
        carpetMat: new THREE.MeshStandardMaterial({ color: 0x1e2836, roughness: 0.88 }),
        aisleMat: new THREE.MeshStandardMaterial({ color: 0x3b495e, roughness: 0.82 }),
        ledStripMat: new THREE.MeshStandardMaterial({ color: 0xdff2ff, emissive: 0x9ed6ff, emissiveIntensity: 0.95 }),
        roofLinerMat: new THREE.MeshStandardMaterial({ color: 0xedf2f7, roughness: 0.55 }),
        cockpitGlassMat: new THREE.MeshStandardMaterial({
          color: 0x10283d,
          metalness: 0.28,
          roughness: 0.04,
          transparent: true,
          opacity: 0.44,
          envMapIntensity: 2.0,
        }),
        cabinGlassMat: new THREE.MeshStandardMaterial({
          color: 0xcbe8ff,
          metalness: 0.12,
          roughness: 0.06,
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
        ptvMat: new THREE.MeshStandardMaterial({ color: 0x0f2744, emissive: 0x1e64a8, emissiveIntensity: 0.7 }),
        npcSkinMat: new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: 0.62 }),
        npcHairMat: new THREE.MeshStandardMaterial({ color: 0x18161a, roughness: 0.72 }),
        npcShirtMats: [
          new THREE.MeshStandardMaterial({ color: 0x263b52, roughness: 0.78 }),
          new THREE.MeshStandardMaterial({ color: 0x822836, roughness: 0.78 }),
          new THREE.MeshStandardMaterial({ color: 0x2b5a4e, roughness: 0.78 }),
        ],
        cockEfisMat: new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 1.5 }),
        pilotShirtMat: new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.72 }),
        intakeBarrelMat: new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.82, side: THREE.BackSide }),
        spinConeMat: new THREE.MeshStandardMaterial({ map: SPINNER_SPIRAL_TEX, color: 0xffffff, metalness: 0.45, roughness: 0.28 }),
        navLMat: new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.3 }),
        navRMat: new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 2.3 }),
        wingStrobeMat: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe6f2ff, emissiveIntensity: 2.8 }),
      };
    }
    const sm = this._airSharedMats;
    const wingMat = sm.wingMat;
    const chromeMat = SHARED_BRUSHED_CHROME_MAT;
    const darkMetal = SHARED_DARK_TITANIUM_MAT;
    const lightBeamMat = this._airSharedMats.lightBeamMat || (this._airSharedMats.lightBeamMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    const seatFabricMat = sm.seatBlue;
    const cabinGlassMat = sm.cabinGlassMat;
    const cockpitGlassMat = sm.cockpitGlassMat;
    const npcOccupiedKeys = new Set(['5F', '3A', '2F']);

    if (!SHARED_CABIN_MESHES) SHARED_CABIN_MESHES = buildSharedCabinTemplate(sm, seatFabricMat, wingMat, darkMetal);
    const cabinInteriorGrp = new THREE.Group();
    for (const part of SHARED_CABIN_MESHES) cabinInteriorGrp.add(new THREE.Mesh(part.geo, part.mat));
    group.add(cabinInteriorGrp);

    const doorMesh = new THREE.Mesh(SHARED_AIR_GEOS.door, whiteMat);
    doorMesh.position.set(-1.34, 2.26, 6.0);
    const doorWin = new THREE.Mesh(SHARED_AIR_GEOS.doorWin, cabinGlassMat);
    doorWin.position.set(-1.34, 2.52, 6.0);
    group.add(doorMesh, doorWin);

    if (!SHARED_STAIR_MESHES) SHARED_STAIR_MESHES = buildSharedStairTemplate(wingMat, chromeMat);
    const stairGroup = new THREE.Group();
    stairGroup.position.set(-1.36, 0, 6.0);
    for (const part of SHARED_STAIR_MESHES) stairGroup.add(new THREE.Mesh(part.geo, part.mat));
    group.add(stairGroup);

    const cachedAir = AIR_GROUP_STATIC_CACHE.get(livKey);
    const cabL = 14.8;

    let wingR, wingL;
    if (!cachedAir) {
      const staticBuild = new THREE.Group();
      const fuselageMesh = new THREE.Mesh(this._fuselageGeo, whiteMat);
      fuselageMesh.position.set(0, 2.25, 0);
      fuselageMesh.castShadow = true;
      const winBeltR = new THREE.Mesh(this._winBeltGeoR, winBeltMat);
      winBeltR.position.set(0, 2.25, 0);
      const winBeltL = new THREE.Mesh(this._winBeltGeoL, winBeltMat);
      winBeltL.position.set(0, 2.25, 0);
      staticBuild.add(fuselageMesh, winBeltR, winBeltL);

      for (const sx of [-1, 1]) {
        const bin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.30, cabL - 1.6), whiteMat);
        bin.position.set(sx * 1.00, 3.04, -0.3);
        staticBuild.add(bin);
      }

      const cockBulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.9, 0.14), wingMat);
      cockBulkhead.position.set(0, 2.34, 7.36);
      const efisPanel = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.08), sm.cockEfisMat);
      efisPanel.position.set(0, 2.15, 8.65);
      const cockpitGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.24, 1.12, 12, 1, false, -Math.PI * 0.42, Math.PI * 0.84), cockpitGlassMat);
      cockpitGlass.position.set(0, 2.66, 8.55);
      cockpitGlass.rotation.x = 0.34;
      const glareBrow = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.10, 0.85), darkMetal);
      glareBrow.position.set(0, 2.95, 8.35);
      glareBrow.rotation.x = 0.26;
      staticBuild.add(cockBulkhead, efisPanel, cockpitGlass, glareBrow);

      for (const mx of [-0.54, 0, 0.54]) {
        const mul = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.95, 0.055), darkMetal);
        mul.position.set(mx, 2.74, mx === 0 ? 9.18 : 8.92);
        mul.rotation.x = -0.82;
        mul.rotation.z = -mx * 0.22;
        staticBuild.add(mul);
      }
      for (const px of [-0.62, 0.62]) {
        const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.24, 6), chromeMat);
        pitot.rotation.x = Math.PI / 2;
        pitot.position.set(px, 2.18, 9.95);
        staticBuild.add(pitot);
      }
      for (const px of [-0.36, 0.36]) {
        const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.42, 0.20), sm.pilotShirtMat);
        shirt.position.set(px, 2.22, 8.05);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6), sm.npcSkinMat);
        head.position.set(px, 2.52, 8.08);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.125, 0.08, 8), darkMetal);
        cap.position.set(px, 2.61, 8.08);
        staticBuild.add(shirt, head, cap);
      }
      for (const az of [4.2, -5.8]) {
        const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.22), whiteMat);
        antenna.position.set(0, 3.84, az);
        antenna.rotation.x = -0.35;
        staticBuild.add(antenna);
      }
      const apuNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.55, 10), chromeMat);
      apuNozzle.rotation.x = Math.PI / 2;
      apuNozzle.position.set(0, 2.24, -13.55);
      const hStabR = new THREE.Mesh(this._hStabGeoR, wingMat);
      hStabR.position.set(0.32, 2.52, -10.85);
      const hStabL = new THREE.Mesh(this._hStabGeoL, wingMat);
      hStabL.position.set(-0.32, 2.52, -10.85);
      const vFin = new THREE.Mesh(this._vFinGeo, tailMat);
      vFin.position.set(0, 2.95, -10.55);
      const rudderTrim = new THREE.Mesh(new THREE.BoxGeometry(0.20, 2.8, 0.28), trimMat);
      rudderTrim.position.set(0, 4.95, -12.35);
      rudderTrim.rotation.x = -0.38;
      const wingBox = new THREE.Mesh(this._wingBoxGeo, whiteMat);
      wingBox.scale.set(1.12, 0.44, 1.0);
      wingBox.position.set(0, 1.24, 0.35);
      wingR = new THREE.Mesh(this._sweptWingGeoR, wingMat);
      wingR.position.set(0.92, 1.48, 0.72);
      wingR.rotation.z = 0.062;
      wingL = new THREE.Mesh(this._sweptWingGeoL, wingMat);
      wingL.position.set(-0.92, 1.48, 0.72);
      wingL.rotation.z = -0.062;
      const wlR = new THREE.Mesh(this._wingletGeo, tailMat);
      wlR.position.set(11.65, 2.12, -2.95);
      wlR.rotation.z = -0.18;
      const wlL = new THREE.Mesh(this._wingletGeo, tailMat);
      wlL.position.set(-11.65, 2.12, -2.95);
      wlL.rotation.z = 0.18;
      staticBuild.add(apuNozzle, hStabR, hStabL, vFin, rudderTrim, wingBox, wingR, wingL, wlR, wlL);
      for (const sx of [-1, 1]) {
        for (const fx of [3.2, 6.1, 8.8]) {
          const canoe = new THREE.Mesh(this._flapCanoeGeo, wingMat);
          canoe.position.set(sx * fx, 1.32 + fx * 0.055, -0.55 - fx * 0.28);
          staticBuild.add(canoe);
        }
      }
      for (const sx of [-4.4, 4.4]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 1.85), wingMat);
        pylon.position.set(sx, 1.42, 0.92);
        const pod = new THREE.Mesh(this._engPodGeo, accentMat);
        pod.position.set(sx, 1.02, 1.15);
        const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.07, 10, 20), chromeMat);
        intakeRing.position.set(sx, 1.02, 2.58);
        const intakeBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.85, 18, 1, true), sm.intakeBarrelMat);
        intakeBarrel.rotation.x = Math.PI / 2;
        intakeBarrel.position.set(sx, 1.02, 2.18);
        const coreTail = new THREE.Mesh(this._engCoreGeo, darkMetal);
        coreTail.position.set(sx, 1.02, -0.35);
        staticBuild.add(pylon, pod, intakeRing, intakeBarrel, coreTail);
      }
      const navL = new THREE.Mesh(SHARED_AIR_GEOS.navSphere, sm.navLMat);
      navL.position.set(-11.72, 2.15, -2.85);
      const navR = new THREE.Mesh(SHARED_AIR_GEOS.navSphere, sm.navRMat);
      navR.position.set(11.72, 2.15, -2.85);
      staticBuild.add(navL, navR);
      for (const sx of [-11.70, 11.70]) {
        const ws = new THREE.Mesh(SHARED_AIR_GEOS.strobeSphere, sm.wingStrobeMat);
        ws.position.set(sx, 2.15, -3.22);
        staticBuild.add(ws);
      }
      mergeStaticSubtree(staticBuild);
      const staticParts = staticBuild.children.filter((c) => c.isMesh).map((m) => {
        m.updateMatrix();
        const g = m.geometry.clone();
        g.applyMatrix4(m.matrix);
        return { geo: g, mat: m.material, castShadow: m.castShadow, receiveShadow: m.receiveShadow };
      });
      AIR_GROUP_STATIC_CACHE.set(livKey, staticParts);
    }
    for (const sp of AIR_GROUP_STATIC_CACHE.get(livKey)) {
      const m = new THREE.Mesh(sp.geo, sp.mat);
      m.castShadow = sp.castShadow;
      m.receiveShadow = sp.receiveShadow;
      group.add(m);
    }

    const flapR = new THREE.Mesh(SHARED_AIR_GEOS.flap, wingMat);
    flapR.position.set(4.1, 1.67, -1.16);
    flapR.rotation.y = 0.26;
    flapR.rotation.z = 0.062;
    const flapL = new THREE.Mesh(SHARED_AIR_GEOS.flap, wingMat);
    flapL.position.set(-4.1, 1.67, -1.16);
    flapL.rotation.y = -0.26;
    flapL.rotation.z = -0.062;
    const spoilerR = new THREE.Mesh(SHARED_AIR_GEOS.spoiler, accentMat);
    spoilerR.position.set(4.1, 1.88, -0.22);
    spoilerR.rotation.y = 0.26;
    spoilerR.rotation.z = 0.062;
    const spoilerL = new THREE.Mesh(SHARED_AIR_GEOS.spoiler, accentMat);
    spoilerL.position.set(-4.1, 1.88, -0.22);
    spoilerL.rotation.y = -0.26;
    spoilerL.rotation.z = -0.062;

    const fans = [];
    for (const sx of [-4.4, 4.4]) {
      const fanGrp = new THREE.Group();
      fanGrp.position.set(sx, 1.02, 2.16);
      const spinCone = new THREE.Mesh(this._engConeGeo, sm.spinConeMat);
      fanGrp.add(spinCone);
      for (let b = 0; b < 12; b++) {
        const blade = new THREE.Mesh(SHARED_AIR_GEOS.fanBlade, chromeMat);
        const ang = (b * Math.PI * 2) / 12;
        blade.position.set(Math.cos(ang) * 0.30, Math.sin(ang) * 0.30, -0.05);
        blade.rotation.z = ang;
        blade.rotation.y = 0.34;
        fanGrp.add(blade);
      }
      mergeStaticSubtree(fanGrp);
      fans.push(fanGrp);
      group.add(fanGrp);
    }

    const beaconMat = new THREE.MeshStandardMaterial({ color: 0xff3b1f, emissive: 0xff3b1f, emissiveIntensity: 2.6 });
    beaconMat.userData.dynamic = true;
    const beacon = new THREE.Mesh(SHARED_AIR_GEOS.beaconSphere, beaconMat);
    beacon.position.set(0, 3.74, 0.8);
    const tailStrobeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe6f2ff, emissiveIntensity: 2.4 });
    tailStrobeMat.userData.dynamic = true;
    const tailStrobe = new THREE.Mesh(SHARED_AIR_GEOS.navSphere, tailStrobeMat);
    tailStrobe.position.set(0, 6.82, -12.6);
    const noseSpotMat = new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xfff0c0, emissiveIntensity: 1.8 });
    noseSpotMat.userData.dynamic = true;
    const noseSpot = new THREE.Mesh(SHARED_AIR_GEOS.beaconSphere, noseSpotMat);
    noseSpot.position.set(0, 1.12, 8.45);
    const lightCone = new THREE.Mesh(SHARED_AIR_GEOS.lightCone, lightBeamMat);
    lightCone.rotation.x = -Math.PI / 2;
    lightCone.position.set(0, 0.85, 15.8);
    lightCone.visible = false;

    const gearGrp = new THREE.Group();
    const wheelMeshes = [];
    const noseGearPivot = new THREE.Group();
    noseGearPivot.position.set(0, 1.12, 8.4);
    const noseStrut = new THREE.Mesh(this._strutGeo, chromeMat);
    noseStrut.position.set(0, -0.40, 0);
    noseGearPivot.add(noseStrut);
    for (const nx of [-0.17, 0.17]) {
      const nw = createWheelMesh(0.27, 0.16, false, 'alloy');
      nw.position.set(nx, -0.84, 0);
      wheelMeshes.push(nw);
      noseGearPivot.add(nw);
    }
    gearGrp.add(noseGearPivot);

    const buildMainGearLeg = (mx) => {
      const pivot = new THREE.Group();
      pivot.position.set(mx, 1.16, -0.45);
      const mStrut = new THREE.Mesh(this._strutGeo, chromeMat);
      mStrut.position.set(0, -0.40, 0);
      pivot.add(mStrut);
      for (const oz of [-0.26, 0.26]) {
        for (const ox of [-0.22, 0.22]) {
          const mw = createWheelMesh(0.35, 0.22, false, 'alloy');
          mw.position.set(ox, -0.84, oz);
          wheelMeshes.push(mw);
          pivot.add(mw);
        }
      }
      gearGrp.add(pivot);
      return pivot;
    };
    const mainGearLPivot = buildMainGearLeg(-2.45);
    const mainGearRPivot = buildMainGearLeg(2.45);
    mergeStaticSubtree(noseGearPivot);
    mergeStaticSubtree(mainGearLPivot);
    mergeStaticSubtree(mainGearRPivot);
    wheelMeshes.length = 0;

    group.add(flapR, flapL, spoilerR, spoilerL, beacon, tailStrobe, noseSpot, lightCone, gearGrp);
    group.userData.dynamicMatrix = true;
    for (const d of [flapR, flapL, spoilerR, spoilerL, gearGrp, noseGearPivot, mainGearLPivot, mainGearRPivot, ...fans]) {
      if (d?.userData) d.userData.dynamicMatrix = true;
    }
    this.scene.add(group);
    return {
      group, cabinInteriorGrp, gearGrp, noseGearPivot, mainGearLPivot, mainGearRPivot, wheelMeshes,
      gearDeploy: 1, spoilerDeploy: 0, flapR, flapL, spoilerR, spoilerL,
      fans, beaconMat, tailStrobeMat, noseSpotMat, lightBeamMat, lightCone,
      doorMesh, stairGroup, npcOccupiedKeys,
    };
  }

  _createPatrolHeliMesh(spec) {
    const g = new THREE.Group();
    const skinTex = this.map?.textures?.aircraftPanelTex || null;
    let bodyMat = this._heliBodyCache.get(spec.col);
    if (!bodyMat) {
      bodyMat = new THREE.MeshStandardMaterial({
        color: spec.col,
        map: skinTex,
        roughnessMap: VEHICLE_PBR.aircraftPanelRough,
        metalness: 0.72,
        roughness: 0.15,
        envMapIntensity: 1.78,
      });
      this._heliBodyCache.set(spec.col, bodyMat);
    }
    if (!this._heliSharedMats) {
      this._heliSharedMats = {
        whiteMat: new THREE.MeshStandardMaterial({
          color: 0xf4f7fa,
          normalMap: VEHICLE_PBR.brushedNorm,
          roughnessMap: VEHICLE_PBR.aircraftPanelRough,
          metalness: 0.52,
          roughness: 0.16,
          envMapIntensity: 1.68,
        }),
        trimMat: new THREE.MeshStandardMaterial({
          color: 0xf4be1a,
          metalness: 0.65,
          roughness: 0.20,
          envMapIntensity: 1.55,
        }),
        glassMat: new THREE.MeshStandardMaterial({
          color: 0x0d2236,
          metalness: 0.34,
          roughness: 0.04,
          transparent: true,
          opacity: 0.40,
          envMapIntensity: 2.0,
        }),
        mfdMat: new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 1.4 }),
        flightSuitMat: new THREE.MeshStandardMaterial({ color: 0x2a3b2e, roughness: 0.8 }),
        helmetMat: new THREE.MeshStandardMaterial({ color: 0x161920, metalness: 0.5, roughness: 0.18, envMapIntensity: 1.4 }),
        searchGlowMat: new THREE.MeshStandardMaterial({ color: 0xfff8e2, emissive: 0xfff2c2, emissiveIntensity: 2.2 }),
        searchConeMat: new THREE.MeshBasicMaterial({ color: 0xfff4d4, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide }),
        navRMat: new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.4 }),
        navGMat: new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 2.4 }),
      };
    }
    const hm = this._heliSharedMats;
    const whiteMat = hm.whiteMat;
    const trimMat = hm.trimMat;
    const darkMetal = SHARED_DARK_TITANIUM_MAT;
    const chromeMat = SHARED_BRUSHED_CHROME_MAT;
    const brushedExh = SHARED_EXHAUST_METAL_MAT;
    const bladeMat = SHARED_DARK_TITANIUM_MAT;
    const glassMat = hm.glassMat;

    const hull = new THREE.Mesh(this._pHeliHullGeo, bodyMat);
    hull.castShadow = true;
    const cowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 1.35, 6, 14), whiteMat);
    cowl.rotation.x = Math.PI / 2;
    cowl.scale.set(1.22, 0.74, 1.0);
    cowl.position.set(0, 2.34, -0.32);
    for (const ex of [-0.30, 0.30]) {
      const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 18), chromeMat);
      intakeRing.position.set(ex, 2.38, 0.68);
      const pExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.44, 10), brushedExh);
      pExhaust.rotation.x = Math.PI / 2 - 0.18;
      pExhaust.position.set(ex, 2.32, -1.25);
      g.add(intakeRing, pExhaust);
    }
    const wireCutter = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.18), darkMetal);
    wireCutter.position.set(0, 2.20, 1.24);
    wireCutter.rotation.x = -0.35;
    g.add(wireCutter);

    // Visible Aviation-Helmeted Pilots + Glowing MFD Glass Displays Inside Clear Canopy!
    const mfdBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.05), hm.mfdMat);
    mfdBar.position.set(0, 1.24, 1.52);
    g.add(mfdBar);
    const flightSuitMat = hm.flightSuitMat;
    const helmetMat = hm.helmetMat;
    for (const px of [-0.36, 0.36]) {
      const crewBody = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.22), flightSuitMat);
      crewBody.position.set(px, 1.18, 0.82);
      const crewHelmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), helmetMat);
      crewHelmet.position.set(px, 1.52, 0.84);
      g.add(crewBody, crewHelmet);
    }

    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.60, 0.70, 0.88, 20, 1, true, -Math.PI * 0.40, Math.PI * 0.80),
      glassMat
    );
    canopy.scale.set(0.88, 1.0, 0.76);
    canopy.position.set(0, 1.56, 1.36);
    canopy.rotation.x = -0.56;
    const noseCam = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), darkMetal);
    noseCam.position.set(0, 0.62, 2.42);
    const searchGlow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), hm.searchGlowMat);
    searchGlow.position.set(0, 0.62, 2.52);
    const tailBand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.22, 14), trimMat);
    tailBand.rotation.x = Math.PI / 2;
    tailBand.position.set(0, 1.65, -4.45);
    for (const px of [-0.34, 0, 0.34]) {
      const pMul = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.58, 0.042), darkMetal);
      pMul.position.set(px, 1.62, px === 0 ? 1.84 : 1.74);
      pMul.rotation.x = -0.62;
      pMul.rotation.z = -px * 0.16;
      g.add(pMul);
    }
    const pSearchCone = new THREE.Mesh(
      new THREE.ConeGeometry(2.5, 13, 12, 1, true),
      hm.searchConeMat
    );
    pSearchCone.rotation.x = -Math.PI / 2 - 0.40;
    pSearchCone.position.set(0, -1.6, 8.2);
    pSearchCone.visible = false;
    g.add(tailBand, pSearchCone);

    // Rescue Hoist Boom on Starboard Cabin
    const hoistArm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 8), chromeMat);
    hoistArm.rotation.z = Math.PI / 2;
    hoistArm.position.set(-1.05, 1.98, 0.4);
    const hoistDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 8), darkMetal);
    hoistDrum.rotation.z = Math.PI / 2;
    hoistDrum.position.set(-1.28, 1.98, 0.4);
    g.add(hoistArm, hoistDrum);

    const tailBoom = new THREE.Mesh(this._pHeliTailboomGeo, bodyMat);
    const fenFin = new THREE.Mesh(this._pHeliFenestronGeo, bodyMat);
    fenFin.position.set(0, 1.88, -5.05);
    const hStab = new THREE.Mesh(this._pHeliHStabGeo, trimMat);
    hStab.position.set(0, 1.66, -4.15);

    for (const sx of [-0.90, 0.90]) {
      const skid = new THREE.Mesh(this._pHeliSkidGeo, chromeMat);
      skid.position.set(sx, 0, 0);
      const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.88, 8), darkMetal);
      strutF.position.set(sx * 0.78, 0.44, 1.05);
      strutF.rotation.z = sx > 0 ? 0.32 : -0.32;
      const strutR = strutF.clone();
      strutR.position.z = -0.82;
      g.add(skid, strutF, strutR);
    }

    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 2.66, 0.05);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.36, 10), chromeMat);
    mast.position.y = -0.15;
    mainRotor.add(mast);
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.y = (b * Math.PI) / 2;
      arm.rotation.z = 0.032; // Dynamic in-flight upward lift coning
      const bl = new THREE.Mesh(this._pHeliBladeGeo, bladeMat);
      const tp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.036, 0.16), trimMat);
      tp.position.set(3.90, 0.015, 0);
      arm.add(bl, tp);
      mainRotor.add(arm);
    }
    mergeStaticSubtree(mainRotor);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0, 2.02, -5.29);
    for (let tb = 0; tb < 6; tb++) {
      const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.76, 0.08), trimMat);
      tBlade.rotation.x = (tb * Math.PI) / 3;
      tailRotor.add(tBlade);
    }
    mergeStaticSubtree(tailRotor);

    const navR = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), hm.navRMat);
    navR.position.set(-1.10, 1.64, -4.15);
    const navG = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), hm.navGMat);
    navG.position.set(1.10, 1.64, -4.15);
    const patrolBeaconMat = new THREE.MeshStandardMaterial({ color: 0xff3b1f, emissive: 0xff3b1f, emissiveIntensity: 2.8 });
    patrolBeaconMat.userData.dynamic = true;
    const patrolBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), patrolBeaconMat);
    patrolBeacon.position.set(0, 3.30, -5.65);

    g.add(hull, cowl, canopy, noseCam, searchGlow, tailBoom, fenFin, hStab, mainRotor, tailRotor, navR, navG, patrolBeacon);
    mergeStaticSubtree(g, new Set([mainRotor, tailRotor, pSearchCone, patrolBeacon]));
    g.userData.dynamicMatrix = true;
    mainRotor.userData.dynamicMatrix = true;
    tailRotor.userData.dynamicMatrix = true;
    this.scene.add(g);
    return { group: g, mainRotor, tailRotor, patrolBeaconMat, searchCone: pSearchCone };
  }

  _spawnAllFlights() {
    for (const spec of FLIGHT_SPECS) {
      const rig = this._createAirlinerMesh(spec);
      const apIdx = spec.startAp % AIRPORTS_META.length;
      const destIdx = (apIdx + 1) % AIRPORTS_META.length;
      const gateIdx = spec.gateIdx % 3;
      const ap = AIRPORTS_META[apIdx];
      const curveObj = this._buildCruiseCurve(apIdx, spec.cruiseAlt, spec.id);

      const f = {
        ...spec,
        ...rig,
        apIdx,
        destIdx,
        gateIdx,
        phase: spec.startPhase,
        phaseT: spec.startPhase === 'parked' ? 0 : spec.startT,
        routeCurve: curveObj.curve,
        routeLen: curveObj.length,
        routeDist: spec.startPhase === 'cruise' ? spec.startT * curveObj.length : 0,
        dwellRemaining: spec.startPhase === 'parked' ? (FLIGHT_DWELL_SECONDS - spec.startT) : 0,
        speed: spec.startPhase === 'parked' ? 0 : spec.startPhase === 'cruise' ? 56 : 34,
        pos: new THREE.Vector3(ap.gateX, 0, ap.gatesZ[gateIdx]),
        yaw: ap.gateYaw,
        pitch: 0,
        roll: 0,
        flapAngle: 0,
        spoolTimer: 0,
        derotateTimer: 0,
        holdSince: 0,
        holding: false,
        touchdownEmitted: false,
        announcedBoard: false,
        vy: 0,
        holdOrbitAngle: 0,
        maxTurnBankDeg: 0,
        peakSpeed: 0,
        lastTouchdownSinkRate: 0,
      };
      this._placeFlightAtInitialPose(f);
      this.flights.push(f);
    }
  }

  _hasEarlierHoldFor(apIdx, selfId, selfHoldSince) {
    for (const other of this.flights) {
      if (other.id === selfId) continue;
      if (other.phase === 'holding_orbit' && other.destIdx === apIdx) {
        if (other.holdSince < selfHoldSince || (other.holdSince === selfHoldSince && other.id < selfId)) return true;
      }
    }
    return false;
  }

  _placeFlightAtInitialPose(f) {
    const src = AIRPORTS_META[f.apIdx];
    const dst = AIRPORTS_META[f.destIdx];
    const gz = src.gatesZ[f.gateIdx];
    if (f.phase === 'parked') {
      f.pos.set(src.gateX, 0, gz);
      f.yaw = src.gateYaw;
    } else if (f.phase === 'cruise') {
      const u = THREE.MathUtils.clamp(f.phaseT, 0.01, 0.96);
      f.routeDist = u * f.routeLen;
      f.routeCurve.getPointAt(u, f.pos);
      f.routeCurve.getTangentAt(u, this._curveTan);
      f.yaw = Math.atan2(this._curveTan.x, this._curveTan.z);
      f.pitch = Math.atan2(this._curveTan.y, Math.max(0.1, Math.hypot(this._curveTan.x, this._curveTan.z)));
    } else if (f.phase === 'approach_land') {
      const p0 = new THREE.Vector3(dst.runwayX, 44, dst.rwySouthZ + 220);
      const p1 = new THREE.Vector3(dst.runwayX, 0, dst.rwySouthZ - 42);
      f.pos.lerpVectors(p0, p1, f.phaseT);
      f.yaw = Math.PI;
      f.pitch = 0.04;
    }
    f.group.position.copy(f.pos);
    f.group.rotation.order = 'YXZ';
    f.group.rotation.set(-f.pitch, f.yaw, f.roll);
    f.group.updateMatrixWorld(true);
  }

  _spawnPatrolHelis() {
    const specs = [
      { id: 0, name: 'Chandil Dam Sky Chopper', cx: -40, cz: -145, rx: 145, rz: 78, alt: 46, spd: 0.24, col: 0x1b3a6b, phase: 0.2 },
      { id: 1, name: 'Airport Rescue Chopper', cx: 20, cz: 105, rx: 280, rz: 105, alt: 54, spd: -0.20, col: 0xb5241f, phase: 3.1 },
    ];
    for (const s of specs) {
      const meshRig = this._createPatrolHeliMesh(s);
      this.patrolHelis.push({ ...s, ...meshRig, angle: s.phase });
    }
  }

  _isRunwayOrApronBusy(apIdx, selfId, includeTaxi = false) {
    for (const other of this.flights) {
      if (other.id === selfId) continue;
      if (other.phase === 'takeoff_roll' && other.apIdx === apIdx) return true;
      if (other.phase === 'approach_land' && other.destIdx === apIdx) return true;
      if (other.phase === 'pushback_taxi' && other.apIdx === apIdx && (includeTaxi || other.phaseT >= 0.65)) return true;
      if (other.phase === 'taxi_in' && other.destIdx === apIdx && (includeTaxi || other.phaseT < 0.66)) return true;
    }
    return false;
  }

  _isPushbackBusy(apIdx, selfId) {
    for (const other of this.flights) {
      if (other.id === selfId) continue;
      if (other.phase === 'pushback_taxi' && other.apIdx === apIdx) return true;
      if (other.phase === 'taxi_in' && other.destIdx === apIdx) return true;
      if (other.phase === 'approach_land' && other.destIdx === apIdx && other.pos.z < AIRPORTS_META[apIdx].rwySouthZ + 60) return true;
    }
    return false;
  }

  _countGatesOccupied(apIdx, selfId) {
    let cnt = 0;
    for (const other of this.flights) {
      if (other.id === selfId) continue;
      const occ = (other.phase === 'parked' && other.apIdx === apIdx)
        || (other.phase === 'pushback_taxi' && other.apIdx === apIdx && other.phaseT < 0.35)
        || ((other.phase === 'taxi_in' || other.phase === 'approach_land') && other.destIdx === apIdx);
      if (occ) cnt++;
    }
    return cnt;
  }

  _allocateFreeGate(apIdx, preferredIdx, selfId) {
    const used = new Set();
    for (const other of this.flights) {
      if (other.id === selfId) continue;
      const occupiesDst = (other.phase === 'parked' && other.apIdx === apIdx)
        || (other.phase === 'pushback_taxi' && other.apIdx === apIdx && other.phaseT < 0.35)
        || ((other.phase === 'taxi_in' || other.phase === 'approach_land') && other.destIdx === apIdx);
      if (occupiesDst) used.add(other.gateIdx);
    }
    if (!used.has(preferredIdx)) return preferredIdx;
    for (let g = 0; g < 3; g++) {
      if (!used.has(g)) return g;
    }
    return preferredIdx;
  }

  getFlight(flightIdx = 0) {
    return this.flights[flightIdx] || this.flights[0];
  }

  getFlightMeshDump(flightIdx = 0) {
    const f = this.flights[flightIdx];
    if (!f) return [];
    f.group.updateMatrixWorld(true);
    const inv = f.group.matrixWorld.clone().invert();
    const rows = [];
    f.group.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox.clone();
      const mLocal = inv.clone().multiply(o.matrixWorld);
      bb.applyMatrix4(mLocal);
      rows.push({
        name: o.name || o.geometry.type,
        vis: o.visible,
        side: o.material?.side,
        minY: +bb.min.y.toFixed(3),
        maxY: +bb.max.y.toFixed(3),
        minZ: +bb.min.z.toFixed(3),
        maxZ: +bb.max.z.toFixed(3),
      });
    });
    return rows;
  }

  getLocalInFlight(flightIdx, worldPos) {
    const f = this.flights[flightIdx];
    if (!f) return null;
    f.group.updateMatrixWorld(true);
    this._invMat.copy(f.group.matrixWorld).invert();
    this._tmpVec.copy(worldPos).applyMatrix4(this._invMat);
    return { lx: this._tmpVec.x, ly: this._tmpVec.y, lz: this._tmpVec.z };
  }

  flightLocalToWorld(flightIdx, lx, ly, lz) {
    const f = this.flights[flightIdx];
    if (!f) return null;
    f.group.updateMatrixWorld(true);
    return new THREE.Vector3(lx, ly, lz).applyMatrix4(f.group.matrixWorld);
  }

  isSeatOccupiedByNPC(flightIdx, spot) {
    const f = this.flights[flightIdx];
    return !!(f && f.npcOccupiedKeys && f.npcOccupiedKeys.has(spot.seatCode));
  }

  getNearestSeat(flightIdx, lx, lz) {
    let best = null;
    let bestDist = 1.65;
    for (let i = 0; i < FLIGHT_SEAT_SPOTS.length; i++) {
      const s = FLIGHT_SEAT_SPOTS[i];
      if (this.isSeatOccupiedByNPC(flightIdx, s)) continue;
      const d = Math.hypot(lx - s.lx, lz - s.lz);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  getBoardCandidate(playerPos) {
    for (let fIdx = 0; fIdx < this.flights.length; fIdx++) {
      const f = this.flights[fIdx];
      if (f.phase !== 'parked' || f.speed > 4.0) continue;
      const loc = this.getLocalInFlight(fIdx, playerPos);
      if (!loc) continue;
      const nearStairs = Math.hypot(loc.lx + 1.85, loc.lz - 6.0) < 3.6 && Math.abs(playerPos.y - f.pos.y) < 2.2;
      const insideCabin = Math.abs(loc.lx) < 1.25 && Math.abs(loc.lz) < 7.2 && loc.ly >= 0.9 && loc.ly < 3.2;
      if (nearStairs || insideCabin) {
        const autoWalkIn = insideCabin || (Math.abs(loc.lx + 1.32) < 0.72 && Math.abs(loc.lz - 6.0) < 0.95 && loc.ly >= 0.85);
        return {
          flight: f,
          flightIdx: fIdx,
          autoWalkIn,
          lx: THREE.MathUtils.clamp(loc.lx, -1.0, 1.0),
          lz: THREE.MathUtils.clamp(loc.lz, -6.5, 6.5),
          srcAirport: AIRPORTS_META[f.apIdx],
          dstAirport: AIRPORTS_META[f.destIdx],
        };
      }
    }
    return null;
  }

  _announceAirport(ap, text, { urgent = false } = {}, playerPos, sound, hud) {
    this.lastAnnouncementEvent = text;
    if (!playerPos) return;
    const d = playerPos.distanceTo(ap.terminalPos);
    if (d > 48 || playerPos.y > 14) return;
    const volumeScale = Math.max(0.42, 1 - d / 48);
    if (sound) sound.playAirportAnnouncement(text, { urgent, volumeScale });
    if (hud) hud.toast(`PA (${ap.shortName}): ${text}`, urgent ? 4200 : 3400);
  }

  _moveTowardPoint(f, tx, ty, tz, speed, dt, turnRate = 1.8) {
    const dx = tx - f.pos.x;
    const dy = ty - f.pos.y;
    const dz = tz - f.pos.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist <= Math.max(0.85, speed * dt)) {
      f.pos.set(tx, ty, tz);
      return true;
    }
    const step = (speed * dt) / dist;
    f.pos.x += dx * step;
    f.pos.y += dy * step;
    f.pos.z += dz * step;
    const hDist = Math.hypot(dx, dz);
    if (hDist > 0.35) {
      const targetYaw = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(targetYaw - f.yaw), Math.cos(targetYaw - f.yaw));
      const yawLerp = 1 - Math.exp(-turnRate * dt);
      f.yaw += diff * yawLerp;
      const bankTarget = f.pos.y > 4.0 ? THREE.MathUtils.clamp(-diff * 0.45, -0.26, 0.26) : 0;
      f.roll = THREE.MathUtils.lerp(f.roll, bankTarget, 1 - Math.exp(-3.5 * dt));
    }
    const tgtPitch = f.pos.y > 1.2 ? Math.atan2(dy, Math.max(2, hDist)) * 0.85 : 0;
    f.pitch = THREE.MathUtils.lerp(f.pitch, tgtPitch, 1 - Math.exp(-3.2 * dt));
    return false;
  }

  _hasEarlierArrival(apIdx, selfId, selfU) {
    for (const other of this.flights) {
      if (other.id === selfId) continue;
      if (other.destIdx !== apIdx) continue;
      if (other.phase === 'approach_land') return true;
      if (other.phase === 'cruise' && other.phaseT > selfU + 0.02) return true;
    }
    return false;
  }

  _computeAirwaySpacing(fIdx) {
    const f = this.flights[fIdx];
    const fFwdX = Math.sin(f.yaw);
    const fFwdZ = Math.cos(f.yaw);
    let minAheadDist = 999;
    for (let j = 0; j < this.flights.length; j++) {
      if (j === fIdx) continue;
      const o = this.flights[j];
      // Parked jets inside dedicated gate bays sit off the active taxiway/runway centerline; do not freeze taxiing jets for them!
      if (f.pos.y <= 4 && o.phase === 'parked') continue;
      if (Math.abs(o.pos.y - f.pos.y) > 16 && (f.pos.y > 5 || o.pos.y > 5)) continue;
      const dx = o.pos.x - f.pos.x;
      const dz = o.pos.z - f.pos.z;
      const d = Math.hypot(dx, o.pos.y - f.pos.y, dz);
      if (d > 185) continue;
      const ahead = dx * fFwdX + dz * fFwdZ;
      const lateral = Math.abs(-dx * fFwdZ + dz * fFwdX);
      if (f.pos.y <= 4 && lateral > 14) continue; // Separate ground lanes (gate vs taxiway vs runway) don't block laterally!
      if (ahead > 2 && d < minAheadDist) minAheadDist = d;
    }
    return minAheadDist;
  }

  _updateMinSeparationMetric() {
    let minAir = 999;
    let minAll = 999;
    for (let i = 0; i < this.flights.length; i++) {
      for (let j = i + 1; j < this.flights.length; j++) {
        const d3 = this.flights[i].pos.distanceTo(this.flights[j].pos);
        if (d3 < minAll) minAll = d3;
        if (this.flights[i].pos.y > 4 && this.flights[j].pos.y > 4 && d3 < minAir) minAir = d3;
      }
    }
    this.minAirSeparation = Math.round(minAir * 10) / 10;
    this.minGroundSeparation = Math.round(minAll * 10) / 10;
  }

  update(dt, playerPos = null, sound = null, hud = null, particles = null, syncedTimeSec = null) {
    dt = Math.min(Math.max(0, Number.isFinite(dt) ? dt : 0), 0.05);
    const tSec = Number.isFinite(syncedTimeSec) ? syncedTimeSec : ((typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001);
    const strobeOn = Math.sin(tSec * 9.0) > 0.5;
    const doubleStrobe = Math.sin(tSec * 12.0) > 0.72;

    let closestJetDist = 999;
    let closestJetSpd = 0;
    let closestJetPhase = 'parked';

    for (let i = 0; i < this.flights.length; i++) {
      const f = this.flights[i];
      const src = AIRPORTS_META[f.apIdx];
      const dst = AIRPORTS_META[f.destIdx];
      const gateZ = src.gatesZ[f.gateIdx];
      f.holding = false;
      let targetFlap = 0;

      if (f.phase === 'parked') {
        f.speed = THREE.MathUtils.lerp(f.speed, 0, 1 - Math.exp(-6.0 * dt));
        if (f.speed < 0.05) f.speed = 0;
        f.pitch = THREE.MathUtils.lerp(f.pitch, 0, 1 - Math.exp(-6.0 * dt));
        f.roll = THREE.MathUtils.lerp(f.roll, 0, 1 - Math.exp(-6.0 * dt));
        const yawGateErr = Math.atan2(Math.sin(src.gateYaw - f.yaw), Math.cos(src.gateYaw - f.yaw));
        f.yaw += yawGateErr * (1 - Math.exp(-4.5 * dt));
        f.touchdownEmitted = false;
        const prev = f.dwellRemaining;
        f.dwellRemaining -= dt;
        if (prev > 12 && f.dwellRemaining <= 12 && !f.announcedBoard) {
          f.announcedBoard = true;
          this._announceAirport(
            src,
            `Attention passengers! ${f.airline} flight ${f.code} to ${dst.shortName} is boarding now at Gate ${f.gateIdx + 1}.`,
            { urgent: true },
            playerPos,
            sound,
            hud
          );
        }
        if (f.dwellRemaining <= 0) {
          if (!this._isPushbackBusy(f.apIdx, f.id) && !this._isRunwayOrApronBusy(f.apIdx, f.id, true)) {
            f.phase = 'pushback_taxi';
            f.phaseT = 0;
            f.announcedBoard = false;
            this._announceAirport(
              src,
              `${f.airline} ${f.code} doors closed — pushing back for takeoff to ${dst.shortName}.`,
              { urgent: false },
              playerPos,
              sound,
              hud
            );
          } else {
            f.dwellRemaining = 0;
            f.holding = true;
          }
        }
      } else if (f.phase === 'pushback_taxi') {
        targetFlap = 0.28; // Flaps set for takeoff during taxi
        const gGap = this._computeAirwaySpacing(i);
        const rwyEntryZ = src.id === 'west' ? 285 : (src.rwySouthZ - 4);
        const holdBlocked = gGap < 38 || (f.phaseT >= 0.65 && this._isRunwayOrApronBusy(f.apIdx, f.id, false));
        const wantTaxiSpd = holdBlocked ? 0 : (f.phaseT < 0.65 ? 18.0 : 12.0);
        f.speed = THREE.MathUtils.lerp(f.speed, wantTaxiSpd, 1 - Math.exp(-3.0 * dt));
        if (holdBlocked) f.holding = true;

        if (f.phaseT < 0.32) {
          if (this._moveTowardPoint(f, src.taxiX, 0, gateZ + 14, f.speed, dt, 1.65)) f.phaseT = 0.33;
        } else if (f.phaseT < 0.65) {
          if (this._moveTowardPoint(f, src.taxiX, 0, rwyEntryZ - 22, f.speed, dt, 1.65)) f.phaseT = 0.66;
        } else if (f.phaseT < 0.84) {
          if (!holdBlocked && this._moveTowardPoint(f, (src.taxiX + src.runwayX) * 0.5, 0, rwyEntryZ - 8, Math.max(3.5, f.speed), dt, 1.8)) {
            f.phaseT = 0.85;
          }
        } else {
          // Smoothly align nose onto runway heading (Math.PI) during lineup
          const rwyYawErr = Math.atan2(Math.sin(Math.PI - f.yaw), Math.cos(Math.PI - f.yaw));
          f.yaw += rwyYawErr * (1 - Math.exp(-2.8 * dt));
          if (!holdBlocked && this._moveTowardPoint(f, src.runwayX, 0, rwyEntryZ, Math.max(3.5, f.speed), dt, 1.85)) {
            f.phase = 'takeoff_roll';
            f.phaseT = 0;
            f.spoolTimer = 1.1; // Brief lineup & progressive turbofan spool
            f.roll = 0;
          }
        }
      } else if (f.phase === 'takeoff_roll') {
        targetFlap = 0.34;
        const rwyYawErr = Math.atan2(Math.sin(Math.PI - f.yaw), Math.cos(Math.PI - f.yaw));
        f.yaw += rwyYawErr * (1 - Math.exp(-4.5 * dt));
        f.roll = THREE.MathUtils.lerp(f.roll, 0, 1 - Math.exp(-5 * dt));
        f.pos.x = THREE.MathUtils.lerp(f.pos.x, src.runwayX, 1 - Math.exp(-5 * dt));

        if (f.spoolTimer > 0) {
          f.spoolTimer = Math.max(0, f.spoolTimer - dt);
          f.speed = THREE.MathUtils.lerp(f.speed, 3.2, 1 - Math.exp(-3.0 * dt));
          f.pitch = THREE.MathUtils.lerp(f.pitch, 0, 1 - Math.exp(-5 * dt));
          f.pos.z -= f.speed * dt;
        } else {
          // Progressive turbofan acceleration: gentle initial roll -> brisk acceleration to Vr (56 m/s)
          const accel = THREE.MathUtils.lerp(6.5, 13.5, THREE.MathUtils.clamp(f.speed / 48, 0, 1));
          f.speed = Math.min(56, f.speed + accel * dt);
          const liftoffZ = src.id === 'west' ? 25 : (src.rwyNorthZ + 72);
          const cruiseAttachZ = src.id === 'west' ? -95 : (src.rwyNorthZ - 35);
          const rotU = THREE.MathUtils.clamp((liftoffZ + 80 - f.pos.z) / 92, 0, 1);
          const targetPitch = rotU * 0.165; // Smooth +7° to +9.5° rotation at Vr
          f.pitch = THREE.MathUtils.lerp(f.pitch, targetPitch, 1 - Math.exp(-3.2 * dt));
          f.pos.z -= Math.cos(f.pitch) * f.speed * dt;
          if (f.pos.z <= liftoffZ) {
            f.pos.y += Math.sin(Math.max(0.06, f.pitch)) * f.speed * dt;
          }
          if (f.pos.z <= cruiseAttachZ && f.pos.y >= 10) {
            const curveObj = this._buildCruiseCurve(f.apIdx, f.cruiseAlt, f.id, f.pos);
            f.routeCurve = curveObj.curve;
            f.routeLen = curveObj.length;
            f.routeDist = 0;
            f.phase = 'cruise';
            f.phaseT = 0;
            if (particles) {
              this._tmpVec.set(src.runwayX, 0.2, liftoffZ);
              particles.emitRoadDust(this._tmpVec);
            }
          }
        }
      } else if (f.phase === 'cruise') {
        // Frame-rate-independent C1/spline flight with coordinated banking & ATC arrival sequencing
        const aheadGap = this._computeAirwaySpacing(i);
        const uCur = THREE.MathUtils.clamp(f.routeDist / Math.max(1, f.routeLen), 0, 1);
        const destBusy = this._isRunwayOrApronBusy(f.destIdx, f.id, false)
          || this._countGatesOccupied(f.destIdx, f.id) >= 3
          || this._hasEarlierArrival(f.destIdx, f.id, uCur);
        const holdApproach = uCur >= 0.88 && destBusy;
        const baseCruiseSpd = holdApproach ? 22 : (aheadGap < 115 || (uCur >= 0.68 && destBusy)) ? 26 : 44;
        f.speed = THREE.MathUtils.lerp(f.speed, baseCruiseSpd, 1 - Math.exp(-2.2 * dt));
        if (!holdApproach) {
          f.routeDist += Math.max(0, f.speed) * dt;
        } else {
          // Gently extend cruise outside approach corridor until destination runway & gate clear
          f.holding = true;
          f.routeDist = Math.min(f.routeDist + f.speed * 0.12 * dt, f.routeLen * 0.91);
        }
        targetFlap = f.pos.y < 34 ? 0.22 : 0.0;

        const u = THREE.MathUtils.clamp(f.routeDist / Math.max(1, f.routeLen), 0, 1);
        f.phaseT = u;

        f.routeCurve.getPointAt(u, this._curvePt);
        f.routeCurve.getTangentAt(u, this._curveTan);
        const uNext = Math.min(1, u + 0.032);
        f.routeCurve.getTangentAt(uNext, this._curveTanNext);

        const posAlpha = 1 - Math.exp(-6.5 * dt);
        f.pos.x = THREE.MathUtils.lerp(f.pos.x, this._curvePt.x, posAlpha);
        f.pos.z = THREE.MathUtils.lerp(f.pos.z, this._curvePt.z, posAlpha);
        let targetCruiseY = this._curvePt.y;
        if (this.map && f.pos.y > 4) {
          const terrH = Math.max(0, this.map.getMountainHeight(f.pos.x, f.pos.z));
          const terrAhead = Math.max(0, this.map.getMountainHeight(f.pos.x + Math.sin(f.yaw) * 42, f.pos.z + Math.cos(f.yaw) * 42));
          targetCruiseY = Math.max(targetCruiseY, Math.max(terrH, terrAhead) + 28);
          f.pos.y = THREE.MathUtils.lerp(f.pos.y, targetCruiseY, 1 - Math.exp(-3.4 * dt));
          if (f.pos.y < terrH + 24) f.pos.y = terrH + 24;
        } else {
          f.pos.y = THREE.MathUtils.lerp(f.pos.y, targetCruiseY, posAlpha);
        }
        const desiredYaw = Math.atan2(this._curveTan.x, this._curveTan.z);
        const nextYaw = Math.atan2(this._curveTanNext.x, this._curveTanNext.z);
        const yawDiff = Math.atan2(Math.sin(desiredYaw - f.yaw), Math.cos(desiredYaw - f.yaw));
        f.yaw += yawDiff * (1 - Math.exp(-4.5 * dt));

        const turnDelta = Math.atan2(Math.sin(nextYaw - desiredYaw), Math.cos(nextYaw - desiredYaw));
        const tgtRoll = holdApproach ? 0 : THREE.MathUtils.clamp(-turnDelta * 2.4, -0.30, 0.30);
        const rawPitch = Math.atan2(this._curveTan.y, Math.max(0.2, Math.hypot(this._curveTan.x, this._curveTan.z)));
        const tgtPitch = THREE.MathUtils.clamp(rawPitch, -0.22, 0.24);
        f.roll = THREE.MathUtils.lerp(f.roll, tgtRoll, 1 - Math.exp(-2.8 * dt));
        f.pitch = THREE.MathUtils.lerp(f.pitch, tgtPitch, 1 - Math.exp(-2.8 * dt));

        // Subtle High-Altitude Wingtip Contrails during banking climbs
        if (particles && f.pos.y > 55 && Math.abs(f.roll) > 0.14 && Math.random() < dt * 8) {
          const wx = Math.cos(f.yaw) * 11.4;
          const wz = -Math.sin(f.yaw) * 11.4;
          particles.emit(this._tmpVec.set(f.pos.x + wx, f.pos.y + 2.1, f.pos.z + wz), 0xf4f8fc, 1, 0.3, 0.1, 0.45, 0.7);
          particles.emit(this._tmpVec.set(f.pos.x - wx, f.pos.y + 2.1, f.pos.z - wz), 0xf4f8fc, 1, 0.3, 0.1, 0.45, 0.7);
        }

        if (u >= 0.992 && !destBusy) {
          f.gateIdx = this._allocateFreeGate(f.destIdx, f.gateIdx, f.id);
          f.phase = 'approach_land';
          f.phaseT = 0;
          f.derotateTimer = 0;
          f.vy = 0;
        }
      } else if (f.phase === 'approach_land') {
        targetFlap = 0.52; // Full landing flaps deployed
        let targetSpoiler = 0;
        const touchdownZ = dst.rwySouthZ - 42;
        if (f.pos.z > touchdownZ + 2 && f.pos.y > 0.02) {
          const distRem = Math.max(1, f.pos.z - touchdownZ);
          const targetSpd = THREE.MathUtils.lerp(30, 44, THREE.MathUtils.clamp(distRem / 260, 0, 1));
          f.speed = THREE.MathUtils.lerp(f.speed, targetSpd, 1 - Math.exp(-2.2 * dt));
          f.pos.x = THREE.MathUtils.lerp(f.pos.x, dst.runwayX, 1 - Math.exp(-4.0 * dt));
          const yawErr = Math.atan2(Math.sin(Math.PI - f.yaw), Math.cos(Math.PI - f.yaw));
          f.yaw += yawErr * (1 - Math.exp(-4.5 * dt));
          f.roll = THREE.MathUtils.lerp(f.roll, 0, 1 - Math.exp(-5.0 * dt));

          const glideY = THREE.MathUtils.clamp((distRem / 235) * 32, 0, 68);
          f.pos.z -= f.speed * dt;
          const flareBlend = THREE.MathUtils.clamp(1 - f.pos.y / 7.5, 0, 1);
          const prevY = f.pos.y;
          const nextY = THREE.MathUtils.lerp(f.pos.y, glideY, 1 - Math.exp(-(2.8 - flareBlend * 1.1) * dt));
          f.vy = (nextY - prevY) / Math.max(0.001, dt);
          f.pos.y = nextY;
          const approachPitch = flareBlend > 0.14 ? flareBlend * 0.075 : -0.042; // +3° to +4.3° flare
          f.pitch = THREE.MathUtils.lerp(f.pitch, approachPitch, 1 - Math.exp(-3.6 * dt));

          if (f.pos.y <= 0.12) {
            f.lastTouchdownSinkRate = Math.max(0.35, Math.min(2.4, Number(Math.abs(f.vy).toFixed(2))));
            f.pos.y = 0;
            f.vy = 0;
            f.derotateTimer = 1.45; // Smooth main-gear aerobraking before nosewheel sets softly onto asphalt
            if (!f.touchdownEmitted) {
              f.touchdownEmitted = true;
              if (sound && playerPos && f.pos.distanceTo(playerPos) < 160) {
                sound.playNoiseBurst?.(0.11, 'lowpass', 240, 0.22);
              }
              if (particles) {
                this._tmpVec.set(dst.runwayX - 2.3, 0.2, f.pos.z);
                particles.emitRoadDust(this._tmpVec);
                this._tmpVec.set(dst.runwayX + 2.3, 0.2, f.pos.z);
                particles.emitRoadDust(this._tmpVec);
              }
            }
          }
        } else {
          // Runway Touchdown Rollout: Ground Spoilers Pop Up + Smooth Nose Gear Derotation + Ease-Out Braking
          if (!f.touchdownEmitted) {
            f.touchdownEmitted = true;
            f.lastTouchdownSinkRate = Math.max(0.35, Math.min(2.4, Number(Math.abs(f.vy || 0.75).toFixed(2))));
          }
          f.pos.y = 0;
          f.roll = THREE.MathUtils.lerp(f.roll, 0, 1 - Math.exp(-6.0 * dt));
          if (f.derotateTimer > 0) {
            f.derotateTimer = Math.max(0, f.derotateTimer - dt);
            f.pitch = THREE.MathUtils.lerp(f.pitch, 0.045, 1 - Math.exp(-5.0 * dt));
          } else {
            f.pitch = THREE.MathUtils.lerp(f.pitch, 0, 1 - Math.exp(-5.0 * dt));
          }
          f.speed = THREE.MathUtils.lerp(f.speed, dst.id === 'west' ? 24 : 20, 1 - Math.exp(-1.9 * dt));
          targetSpoiler = f.speed > 20 ? 0.72 : 0.0;
          targetFlap = 0.20;
          const exitZ = dst.id === 'west' ? -8 : (dst.rwyNorthZ + 22);
          if (this._moveTowardPoint(f, dst.runwayX, 0, exitZ, Math.max(dst.id === 'west' ? 22 : 18, f.speed), dt, 2.2)) {
            f.gateIdx = this._allocateFreeGate(f.destIdx, f.gateIdx, f.id);
            f.phase = 'taxi_in';
            f.phaseT = 0;
          }
        }
        f.spoilerDeploy = THREE.MathUtils.lerp(f.spoilerDeploy, targetSpoiler, 1 - Math.exp(-8 * dt));
      } else if (f.phase === 'taxi_in') {
        targetFlap = 0.0;
        f.spoilerDeploy = THREE.MathUtils.lerp(f.spoilerDeploy, 0, 1 - Math.exp(-6 * dt));
        const gGap = this._computeAirwaySpacing(i);
        const dstGateZ = dst.gatesZ[f.gateIdx];
        const distToStand = Math.hypot(dst.gateX - f.pos.x, dstGateZ - f.pos.z);
        const wantInSpd = gGap < 38 ? 0 : (f.phaseT >= 0.65 ? THREE.MathUtils.clamp(distToStand * 0.65, 4.5, 13.0) : 17.0);
        f.speed = THREE.MathUtils.lerp(f.speed, wantInSpd, 1 - Math.exp(-2.8 * dt));
        if (gGap < 38) f.holding = true;

        const joinTaxiZ = dst.id === 'west' ? -18 : (dst.rwyNorthZ + 8);
        if (f.phaseT < 0.30) {
          if (this._moveTowardPoint(f, (dst.runwayX + dst.taxiX) * 0.5, 0, joinTaxiZ, Math.max(4, f.speed), dt, 1.75)) f.phaseT = 0.31;
        } else if (f.phaseT < 0.65) {
          if (this._moveTowardPoint(f, dst.taxiX, 0, dstGateZ - 14, Math.max(4, f.speed), dt, 1.75)) f.phaseT = 0.66;
        } else {
          if (distToStand < 10) {
            const gateYawErr = Math.atan2(Math.sin(dst.gateYaw - f.yaw), Math.cos(dst.gateYaw - f.yaw));
            f.yaw += gateYawErr * (1 - Math.exp(-2.5 * dt));
          }
          if (this._moveTowardPoint(f, dst.gateX, 0, dstGateZ, Math.max(3.5, f.speed), dt, 1.85)) {
            f.apIdx = f.destIdx;
            f.destIdx = (f.apIdx + 1) % AIRPORTS_META.length;
            f.phase = 'parked';
            f.pitch = 0;
            f.roll = 0;
            f.dwellRemaining = FLIGHT_DWELL_SECONDS;
            f.announcedBoard = false;
            const curveObj = this._buildCruiseCurve(f.apIdx, f.cruiseAlt, f.id);
            f.routeCurve = curveObj.curve;
            f.routeLen = curveObj.length;
            f.routeDist = 0;
            this._announceAirport(
              dst,
              `Namaste! ${f.airline} flight ${f.code} has arrived at ${dst.shortName} Gate ${f.gateIdx + 1}. Halt time 25 seconds.`,
              { urgent: false },
              playerPos,
              sound,
              hud
            );
          }
        }
      }

      f.peakSpeed = Math.max(f.peakSpeed, f.speed);
      f.maxTurnBankDeg = Math.max(f.maxTurnBankDeg, Math.abs(THREE.MathUtils.radToDeg(f.roll)));

      if (f.phase !== 'approach_land') {
        f.spoilerDeploy = THREE.MathUtils.lerp(f.spoilerDeploy, 0, 1 - Math.exp(-6 * dt));
      }
      if (f.spoilerR) f.spoilerR.rotation.x = f.spoilerDeploy;
      if (f.spoilerL) f.spoilerL.rotation.x = f.spoilerDeploy;

      // Smooth Flap Deflection + Articulated Folding Gear Retraction + Spinning Wheels + Engine Fan & Strobe Updates
      f.flapAngle = THREE.MathUtils.lerp(f.flapAngle, targetFlap, 1 - Math.exp(-3.5 * dt));
      if (f.flapR) f.flapR.rotation.x = f.flapAngle;
      if (f.flapL) f.flapL.rotation.x = f.flapAngle;

      const dSq = playerPos ? playerPos.distanceToSquared(f.pos) : 0;
      const showPlane = dSq <= (f.phase === 'parked' ? 165 * 165 : 290 * 290);
      if (f.group.visible !== showPlane) f.group.visible = showPlane;
      if (showPlane) {
        f.group.position.copy(f.pos);
        f.group.rotation.order = 'YXZ';
        f.group.rotation.set(-f.pitch, f.yaw, f.roll);
        if (f.cabinInteriorGrp) {
          const showInt = dSq <= 72 * 72;
          if (f.cabinInteriorGrp.visible !== showInt) f.cabinInteriorGrp.visible = showInt;
        }
        if (f.stairGroup) {
          const showStair = f.phase === 'parked' && dSq <= 95 * 95;
          if (f.stairGroup.visible !== showStair) f.stairGroup.visible = showStair;
        }
        if (dSq <= 92 * 92 || f.phase === 'parked') f.group.updateMatrixWorld(true);
        const allowSh = dSq <= 110 * 110;
        if (f._allowSh !== allowSh) {
          f._allowSh = allowSh;
          f.group.traverse((o) => { if (o.isMesh && (o.geometry === this._fuselageGeo || o.geometry === this._sweptWingGeoR || o.geometry === this._sweptWingGeoL || o.geometry === this._engPodGeo)) o.castShadow = allowSh; });
        }
      }

      const isParked = f.phase === 'parked';
      if (f.doorMesh) f.doorMesh.visible = !isParked;

      const gearTarget = (
        f.phase === 'parked'
        || f.phase === 'pushback_taxi'
        || f.phase === 'taxi_in'
        || (f.phase === 'takeoff_roll' && f.pos.y < 12)
        || (f.phase === 'approach_land' && f.pos.y < 52)
      ) ? 1 : 0;
      f.gearDeploy = THREE.MathUtils.lerp(f.gearDeploy, gearTarget, 1 - Math.exp(-2.8 * dt));
      if (f.gearGrp) {
        f.gearGrp.visible = f.gearDeploy > 0.04;
        const fold = 1 - f.gearDeploy;
        if (f.noseGearPivot) f.noseGearPivot.rotation.x = fold * 1.45;
        if (f.mainGearLPivot) f.mainGearLPivot.rotation.z = -fold * 1.45;
        if (f.mainGearRPivot) f.mainGearRPivot.rotation.z = fold * 1.45;
      }
      if (f.wheelMeshes && f.pos.y <= 0.4 && f.speed > 0.5) {
        const wSpin = (f.speed / 0.32) * dt;
        for (const wm of f.wheelMeshes) wm.rotation.x += wSpin;
      }

      const isNightNow = Boolean(this.map?.skyWeather?.isNight?.());
      const showBeam = isNightNow && !isParked && (f.phase === 'takeoff_roll' || f.phase === 'approach_land' || (f.phase === 'cruise' && f.pos.y < 42));
      if (f.lightCone) f.lightCone.visible = showBeam;
      const fanRate = isParked ? 7 : (f.phase === 'takeoff_roll' ? THREE.MathUtils.lerp(18, 52, THREE.MathUtils.clamp(f.speed / 56, 0, 1)) : 38);
      const fanSpin = fanRate * dt;
      for (const fn of f.fans) fn.rotation.z += fanSpin;
      if (f.beaconMat) f.beaconMat.emissiveIntensity = strobeOn ? 3.2 : 0.25;
      if (f.tailStrobeMat) f.tailStrobeMat.emissiveIntensity = doubleStrobe ? 3.8 : 0.2;
      if (f.noseSpotMat) f.noseSpotMat.emissiveIntensity = isParked ? 0.35 : 2.8;

      if (playerPos) {
        const d = playerPos.distanceTo(f.pos);
        if (d < closestJetDist) {
          closestJetDist = d;
          closestJetSpd = f.speed;
          closestJetPhase = f.phase;
        }
      }
    }

    this._updateMinSeparationMetric();

    let closestHeliDist = 999;
    for (const h of this.patrolHelis) {
      h.angle += h.spd * dt;
      const nx = h.cx + Math.cos(h.angle) * h.rx;
      const nz = h.cz + Math.sin(h.angle) * h.rz;
      const vx = -Math.sin(h.angle) * h.rx * h.spd;
      const vz = Math.cos(h.angle) * h.rz * h.spd;
      let ny = h.alt + Math.sin(tSec * 0.7 + h.id * 2) * 3.0;
      if (this.map) {
        const pTerr = Math.max(0, this.map.getMountainHeight(nx, nz));
        ny = Math.max(ny, pTerr + 18);
      }

      for (const f of this.flights) {
        const dJet = Math.hypot(nx - f.pos.x, ny - f.pos.y, nz - f.pos.z);
        if (dJet < 65 && f.pos.y > 12) {
          ny = Math.min(ny, Math.max(28, f.pos.y - 28));
        }
      }
      h.group.position.set(nx, ny, nz);
      h.group.rotation.set(0.14, Math.atan2(vx, vz), h.spd > 0 ? -0.14 : 0.14);
      const heliDistSq = playerPos ? playerPos.distanceToSquared(h.group.position) : 0;
      const showHeli = !playerPos || heliDistSq <= 240 * 240;
      if (h.group.visible !== showHeli) h.group.visible = showHeli;
      if (showHeli) {
        h.mainRotor.rotation.y += 32 * dt;
        h.tailRotor.rotation.x += 40 * dt;
        if (h.patrolBeaconMat) h.patrolBeaconMat.emissiveIntensity = strobeOn ? 3.8 : 0.35;
      }
      if (h.searchCone) {
        const isNight = !!(this.map?.skyWeather?.isNight?.());
        h.searchCone.visible = showHeli && isNight;
      }
      if (playerPos) {
        const d = Math.sqrt(heliDistSq);
        if (d < closestHeliDist) closestHeliDist = d;
      }
    }

    if (sound && typeof sound.updateAirTrafficAudio === 'function') {
      sound.updateAirTrafficAudio(closestJetDist, closestJetSpd, closestJetPhase, closestHeliDist);
    }
  }

  getDebugState() {
    const f0 = this.flights[0];
    return {
      airports: AIRPORTS_META.length,
      flightCount: this.flights.length,
      patrolHeliCount: this.patrolHelis.length,
      dwellSeconds: FLIGHT_DWELL_SECONDS,
      seatCountPerFlight: FLIGHT_SEAT_SPOTS.length,
      minAirSeparation: this.minAirSeparation,
      parkedCount: this.flights.filter((f) => f.phase === 'parked').length,
      airborneCount: this.flights.filter((f) => f.pos.y > 4).length,
      sampleFlight: f0 ? {
        code: f0.code,
        airline: f0.airline,
        phase: f0.phase,
        dwellRemaining: Number(f0.dwellRemaining.toFixed(1)),
        speed: Number(f0.speed.toFixed(1)),
        y: Number(f0.pos.y.toFixed(1)),
        pitchDeg: Number(THREE.MathUtils.radToDeg(f0.pitch).toFixed(1)),
        rollDeg: Number(THREE.MathUtils.radToDeg(f0.roll).toFixed(1)),
        yawDeg: Number(THREE.MathUtils.radToDeg(f0.yaw).toFixed(1)),
        gearDeploy: Number(f0.gearDeploy.toFixed(2)),
        maxTurnBankDeg: Number(f0.maxTurnBankDeg.toFixed(1)),
        peakSpeed: Number(f0.peakSpeed.toFixed(1)),
        lastTouchdownSinkRate: f0.lastTouchdownSinkRate,
      } : null,
      lastAnnouncementEvent: this.lastAnnouncementEvent,
    };
  }

  dispose() {
    for (const f of this.flights) {
      if (f.group && f.group.parent) f.group.parent.remove(f.group);
    }
    this.flights.length = 0;
  }
}
