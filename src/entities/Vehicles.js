import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function makeVehicleShadowTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 60);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const VEHICLE_SHADOW_TEX = makeVehicleShadowTex();

function makeRotorBlurTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2;
    const g = ctx.createRadialGradient(cx, cy, 18, cx, cy, 124);
    g.addColorStop(0, 'rgba(30,36,44,0)');
    g.addColorStop(0.25, 'rgba(180,192,205,0.22)');
    g.addColorStop(0.88, 'rgba(160,174,190,0.28)');
    g.addColorStop(0.95, 'rgba(244,190,26,0.48)');
    g.addColorStop(1, 'rgba(244,190,26,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 124, a0 - 0.34, a0 + 0.34);
    ctx.closePath();
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

export const HELI_ROTOR_BLUR_TEX = makeRotorBlurTex();

export function createHeliTailboomGeometry() {
  const tailStations = [
    { z: -1.95, cy: 1.56, rx: 0.42, ry: 0.40 },
    { z: -2.85, cy: 1.58, rx: 0.31, ry: 0.30 },
    { z: -3.95, cy: 1.62, rx: 0.22, ry: 0.23 },
    { z: -5.15, cy: 1.68, rx: 0.15, ry: 0.18 },
  ];
  const tSegs = 16;
  const tPos = [];
  const tRings = tailStations.map((st) => {
    const r = [];
    for (let k = 0; k < tSegs; k++) {
      const th = (k / tSegs) * Math.PI * 2;
      r.push([Math.sin(th) * st.rx, st.cy + Math.cos(th) * st.ry, st.z]);
    }
    return r;
  });
  for (let s = 0; s < tRings.length - 1; s++) {
    for (let k = 0; k < tSegs; k++) {
      const kn = (k + 1) % tSegs;
      const a = tRings[s][k], b = tRings[s + 1][k], c = tRings[s][kn], d = tRings[s + 1][kn];
      tPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], b[0], b[1], b[2], d[0], d[1], d[2], c[0], c[1], c[2]);
    }
  }
  const tailboomGeo = new THREE.BufferGeometry();
  tailboomGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPos, 3));
  tailboomGeo.computeVertexNormals();
  return tailboomGeo;
}

export function createLoftedHeliHullGeometry() {
  // Smooth compound-curved 8-station elliptical fuselage (aerodynamic nose chin -> broad cabin -> aft tailboom collar, zero flat boxy walls!)
  const stations = [
    { z: -2.18, cy: 1.56, rx: 0.38, ryTop: 0.40, ryBot: 0.38 },
    { z: -1.45, cy: 1.38, rx: 0.72, ryTop: 0.90, ryBot: 0.76 },
    { z: -0.35, cy: 1.24, rx: 0.95, ryTop: 0.98, ryBot: 0.74 },
    { z: 0.85, cy: 1.14, rx: 0.90, ryTop: 0.84, ryBot: 0.66 },
    { z: 1.72, cy: 0.98, rx: 0.74, ryTop: 0.50, ryBot: 0.48 },
    { z: 2.38, cy: 0.86, rx: 0.44, ryTop: 0.32, ryBot: 0.34 },
    { z: 2.86, cy: 0.82, rx: 0.03, ryTop: 0.03, ryBot: 0.03 },
  ];
  const segs = 22;
  const positions = [];
  const rings = stations.map((st) => {
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const th = (k / segs) * Math.PI * 2;
      const cosT = Math.cos(th);
      ring.push([
        Math.sin(th) * st.rx,
        st.cy + (cosT >= 0 ? cosT * st.ryTop : cosT * st.ryBot),
        st.z,
      ]);
    }
    return ring;
  });
  for (let s = 0; s < rings.length - 1; s++) {
    const rA = rings[s];
    const rB = rings[s + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      const a = rA[k];
      const b = rB[k];
      const c = rA[kn];
      const d = rB[kn];
      positions.push(
        a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2],
        b[0], b[1], b[2], d[0], d[1], d[2], c[0], c[1], c[2]
      );
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createSedanGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.12, 0.34);
  s.lineTo(2.14, 0.34);
  s.lineTo(2.16, 0.72);
  s.lineTo(1.98, 0.88);
  s.lineTo(1.02, 0.98);
  s.lineTo(0.42, 1.48);
  s.lineTo(-0.76, 1.48);
  s.lineTo(-1.46, 1.02);
  s.lineTo(-2.06, 0.94);
  s.lineTo(-2.14, 0.65);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.86);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createSuvGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.18, 0.38);
  s.lineTo(2.18, 0.38);
  s.lineTo(2.22, 0.82);
  s.lineTo(2.04, 1.02); // upright SUV hood
  s.lineTo(1.04, 1.08);
  s.lineTo(0.55, 1.66); // tall windshield
  s.lineTo(-1.62, 1.66); // long SUV roof
  s.lineTo(-2.08, 1.08); // SUV rear hatch
  s.lineTo(-2.18, 0.62);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.82,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.91);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const WHEEL_GEO_CACHE = new Map();
const SHARED_WHEEL_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.55,
  metalness: 0.35,
});

function colorizeNonIndexed(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const count = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

export function createWheelMesh(rad, width, isSpokeThin = false) {
  const key = `${rad}_${width}_${isSpokeThin ? 1 : 0}`;
  if (!WHEEL_GEO_CACHE.has(key)) {
    const parts = [];
    if (isSpokeThin) {
      const tire = new THREE.TorusGeometry(rad - 0.03, 0.036, 7, 16);
      tire.rotateY(Math.PI / 2);
      parts.push(colorizeNonIndexed(tire, 0x15171a));

      const rim = new THREE.TorusGeometry(rad - 0.06, 0.014, 6, 16);
      rim.rotateY(Math.PI / 2);
      parts.push(colorizeNonIndexed(rim, 0xc8d0d8));

      const hub = new THREE.CylinderGeometry(0.03, 0.03, width + 0.04, 8);
      hub.rotateZ(Math.PI / 2);
      parts.push(colorizeNonIndexed(hub, 0xc8d0d8));

      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.CylinderGeometry(0.006, 0.006, (rad - 0.06) * 2, 4);
        spoke.rotateX((i * Math.PI) / 6);
        parts.push(colorizeNonIndexed(spoke, 0xc8d0d8));
      }
    } else {
      const tire = new THREE.CylinderGeometry(rad, rad, width, 16);
      tire.rotateZ(Math.PI / 2);
      parts.push(colorizeNonIndexed(tire, 0x15171a));

      const rim = new THREE.CylinderGeometry(rad * 0.62, rad * 0.62, width + 0.015, 12);
      rim.rotateZ(Math.PI / 2);
      parts.push(colorizeNonIndexed(rim, 0xc8d0d8));

      const hubDark = new THREE.CylinderGeometry(rad * 0.48, rad * 0.48, width + 0.025, 10);
      hubDark.rotateZ(Math.PI / 2);
      parts.push(colorizeNonIndexed(hubDark, 0x181a1d));

      for (let i = 0; i < 5; i++) {
        const spoke = new THREE.BoxGeometry(width + 0.035, rad * 1.15, 0.032);
        spoke.rotateX((i * Math.PI) / 5);
        parts.push(colorizeNonIndexed(spoke, 0xc8d0d8));
      }
    }
    WHEEL_GEO_CACHE.set(key, mergeGeometries(parts, false));
  }
  return new THREE.Mesh(WHEEL_GEO_CACHE.get(key), SHARED_WHEEL_MAT);
}

const SHARED_SEDAN_GEO = createSedanGeometry();
const SHARED_SUV_GEO = createSuvGeometry();

let HELI_GEO_CACHE = null;
function getHeliGeos() {
  if (HELI_GEO_CACHE) return HELI_GEO_CACHE;
  const hullGeo = createLoftedHeliHullGeometry();

  // Contoured Ogive Nose Chin Cap
  const nosePts = [
    new THREE.Vector2(0.01, 0.72),
    new THREE.Vector2(0.32, 0.56),
    new THREE.Vector2(0.62, 0.25),
    new THREE.Vector2(0.76, 0.0),
  ];
  const noseRadomeGeo = new THREE.LatheGeometry(nosePts, 18);
  noseRadomeGeo.rotateX(Math.PI / 2);

  // Shrouded Ducted Fenestron Vertical Tail Fin (cut-out circular fan duct!)
  const finShape = new THREE.Shape();
  finShape.moveTo(0.48, -0.50);
  finShape.lineTo(-0.68, -0.62);
  finShape.lineTo(-1.14, 1.38);
  finShape.lineTo(-0.14, 1.48);
  finShape.lineTo(0.72, 0.36);
  finShape.closePath();
  const ductHole = new THREE.Path();
  ductHole.absarc(-0.24, 0.16, 0.48, 0, Math.PI * 2, true);
  finShape.holes.push(ductHole);
  const fenestronGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  fenestronGeo.translate(0, 0, -0.09);
  fenestronGeo.rotateY(-Math.PI / 2);

  // Arched Tubular Landing Skid Curve
  const skidCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.28, 2.42),
    new THREE.Vector3(0, 0.075, 1.75),
    new THREE.Vector3(0, 0.075, -1.48),
    new THREE.Vector3(0, 0.20, -1.92),
  ]);
  const skidGeo = new THREE.TubeGeometry(skidCurve, 16, 0.052, 8, false);

  // Swept Tapered Airfoil Rotor Blade
  const bShape = new THREE.Shape();
  bShape.moveTo(0.32, 0.12);
  bShape.lineTo(3.88, 0.085);
  bShape.lineTo(4.24, -0.04);
  bShape.lineTo(3.88, -0.10);
  bShape.lineTo(0.32, -0.11);
  bShape.closePath();
  const bladeGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
  bladeGeo.rotateX(-Math.PI / 2);

  const exhaustGeo = new THREE.CylinderGeometry(0.11, 0.17, 0.56, 12);
  exhaustGeo.rotateX(Math.PI / 2 + 0.16);

  // Smooth Lofted Oval Helicopter Tailboom tapering naturally into Fenestron Fin Root (zero harsh cylinder seam!)
  const tailboomGeo = createHeliTailboomGeometry();

  // Swept Tapered Horizontal Stabilizer Airfoil for Helicopter Tailboom
  const hsShape = new THREE.Shape();
  hsShape.moveTo(-1.18, 0.18);
  hsShape.lineTo(1.18, 0.18);
  hsShape.lineTo(1.06, -0.26);
  hsShape.lineTo(-1.06, -0.26);
  hsShape.closePath();
  const hStabGeo = new THREE.ExtrudeGeometry(hsShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  hStabGeo.rotateX(Math.PI / 2);

  HELI_GEO_CACHE = { hullGeo, noseRadomeGeo, fenestronGeo, skidGeo, bladeGeo, exhaustGeo, tailboomGeo, hStabGeo };
  return HELI_GEO_CACHE;
}

let JET_GEO_CACHE = null;
function getJetGeos() {
  if (JET_GEO_CACHE) return JET_GEO_CACHE;
  const nosePts = [
    new THREE.Vector2(0.01, 2.55),
    new THREE.Vector2(0.24, 2.22),
    new THREE.Vector2(0.55, 1.55),
    new THREE.Vector2(0.76, 0.72),
    new THREE.Vector2(0.84, 0.0),
  ];
  const noseGeo = new THREE.LatheGeometry(nosePts, 22);
  noseGeo.rotateX(Math.PI / 2);

  const tailPts = [
    new THREE.Vector2(0.84, 1.8),
    new THREE.Vector2(0.68, 0.4),
    new THREE.Vector2(0.42, -1.2),
    new THREE.Vector2(0.16, -2.5),
  ];
  const tailGeo = new THREE.LatheGeometry(tailPts, 20);
  tailGeo.rotateX(Math.PI / 2);

  const wShape = new THREE.Shape();
  wShape.moveTo(0, 1.35);
  wShape.lineTo(6.2, -1.75);
  wShape.lineTo(6.2, -2.42);
  wShape.lineTo(0, -1.15);
  wShape.closePath();
  const wingGeoR = new THREE.ExtrudeGeometry(wShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 });
  wingGeoR.rotateX(Math.PI / 2);
  const wingGeoL = wingGeoR.clone();
  wingGeoL.scale(-1, 1, 1);

  const wlShape = new THREE.Shape();
  wlShape.moveTo(0, 0);
  wlShape.lineTo(0.62, 0);
  wlShape.lineTo(0.84, 0.85);
  wlShape.lineTo(0.52, 0.90);
  wlShape.closePath();
  const wingletGeo = new THREE.ExtrudeGeometry(wlShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  wingletGeo.rotateY(Math.PI / 2);

  const vfShape = new THREE.Shape();
  vfShape.moveTo(-1.85, 0);
  vfShape.lineTo(0.55, 0);
  vfShape.lineTo(-0.55, 2.35);
  vfShape.lineTo(-1.85, 2.35);
  vfShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(vfShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  finGeo.rotateY(-Math.PI / 2);
  finGeo.translate(0.06, 0, 0);

  const engPts = [
    new THREE.Vector2(0.32, 0.95),
    new THREE.Vector2(0.42, 0.86),
    new THREE.Vector2(0.45, 0.10),
    new THREE.Vector2(0.41, -0.55),
    new THREE.Vector2(0.31, -0.95),
  ];
  const engGeo = new THREE.LatheGeometry(engPts, 18);
  engGeo.rotateX(Math.PI / 2);

  // Swept Tapered T-Tail Airfoil for Executive Business Jet (replaces flat box!)
  const htShape = new THREE.Shape();
  htShape.moveTo(-1.95, 0.25);
  htShape.lineTo(0, 0.58);
  htShape.lineTo(1.95, 0.25);
  htShape.lineTo(1.75, -0.28);
  htShape.lineTo(0, -0.20);
  htShape.lineTo(-1.75, -0.28);
  htShape.closePath();
  const tTailGeo = new THREE.ExtrudeGeometry(htShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  tTailGeo.rotateX(Math.PI / 2);

  JET_GEO_CACHE = { noseGeo, tailGeo, wingGeoR, wingGeoL, wingletGeo, finGeo, engGeo, tTailGeo };
  return JET_GEO_CACHE;
}

let PLANE_GEO_CACHE = null;
function getPlaneGeos() {
  if (PLANE_GEO_CACHE) return PLANE_GEO_CACHE;
  const cowlPts = [
    new THREE.Vector2(0.28, 0.65),
    new THREE.Vector2(0.56, 0.48),
    new THREE.Vector2(0.74, 0.05),
    new THREE.Vector2(0.76, -0.60),
  ];
  const cowlGeo = new THREE.LatheGeometry(cowlPts, 20);
  cowlGeo.rotateX(Math.PI / 2);

  const wShape = new THREE.Shape();
  wShape.moveTo(-5.2, 0.25);
  wShape.lineTo(-0.4, 0.85);
  wShape.lineTo(0.4, 0.85);
  wShape.lineTo(5.2, 0.25);
  wShape.lineTo(5.2, -0.65);
  wShape.lineTo(0.6, -0.92);
  wShape.lineTo(-0.6, -0.92);
  wShape.lineTo(-5.2, -0.65);
  wShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);

  const fShape = new THREE.Shape();
  fShape.moveTo(-0.95, 0);
  fShape.lineTo(0.62, 0);
  fShape.lineTo(-0.35, 1.32);
  fShape.lineTo(-0.98, 1.32);
  fShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  finGeo.rotateY(-Math.PI / 2);
  finGeo.translate(0.045, 0, 0);

  const pantGeo = new THREE.CapsuleGeometry(0.14, 0.42, 4, 8);
  pantGeo.rotateX(Math.PI / 2);

  const thShape = new THREE.Shape();
  thShape.moveTo(-1.72, 0.34);
  thShape.lineTo(1.72, 0.34);
  thShape.lineTo(1.52, -0.36);
  thShape.lineTo(-1.52, -0.36);
  thShape.closePath();
  const tailWingGeo = new THREE.ExtrudeGeometry(thShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  tailWingGeo.rotateX(Math.PI / 2);

  PLANE_GEO_CACHE = { cowlGeo, wingGeo, finGeo, pantGeo, tailWingGeo };
  return PLANE_GEO_CACHE;
}

export function createBoatGeometry() {
  // Multi-station lofted Deep-V fiberglass sport hull with flared chines & bow rake (stern -2.95 -> bow +3.22)
  const stations = [
    { z: -2.95, w: 0.98, keelY: 0.14, chineY: 0.42, sheerY: 0.90, colTop: 0xf4f7fa, colBot: 0x164682 },
    { z: -2.05, w: 1.08, keelY: 0.06, chineY: 0.38, sheerY: 0.92, colTop: 0xf4f7fa, colBot: 0x164682 },
    { z: -0.65, w: 1.14, keelY: 0.04, chineY: 0.36, sheerY: 0.95, colTop: 0xf4f7fa, colBot: 0x164682 },
    { z: 0.75, w: 1.06, keelY: 0.05, chineY: 0.38, sheerY: 1.00, colTop: 0xf4f7fa, colBot: 0x164682 },
    { z: 1.85, w: 0.76, keelY: 0.12, chineY: 0.46, sheerY: 1.06, colTop: 0xf4f7fa, colBot: 0x195296 },
    { z: 2.75, w: 0.32, keelY: 0.28, chineY: 0.62, sheerY: 1.12, colTop: 0xf4f7fa, colBot: 0x195296 },
    { z: 3.22, w: 0.015, keelY: 0.68, chineY: 0.92, sheerY: 1.16, colTop: 0xf4f7fa, colBot: 0x195296 },
  ];

  // Ring profile per station (closed loop CCW viewed from +Z):
  // 0: Keel(0, keelY), 1: Starb Chine(-0.88w, chineY), 2: Starb Sheer(-w, sheerY),
  // 3: Starb DeckRim(-0.82w, sheerY+0.02), 4: Center Deck(0, deckMidY),
  // 5: Port DeckRim(+0.82w, sheerY+0.02), 6: Port Sheer(+w, sheerY), 7: Port Chine(+0.88w, chineY)
  const positions = [];
  const colors = [];

  const getRing = (st) => {
    const isCockpit = st.z >= -2.45 && st.z <= 0.85;
    const midY = isCockpit ? 0.56 : st.sheerY + 0.06;
    const rimW = isCockpit ? st.w * 0.78 : st.w * 0.62;
    const rimY = isCockpit ? 0.56 : st.sheerY + 0.03;
    const cHull = new THREE.Color(st.colTop);
    const cStripe = new THREE.Color(st.colBot);
    const cFloor = new THREE.Color(isCockpit ? 0x6b4528 : 0xe9eef2);
    return [
      { p: [0, st.keelY, st.z], c: cStripe },
      { p: [-st.w * 0.88, st.chineY, st.z], c: cStripe },
      { p: [-st.w, st.sheerY, st.z], c: cHull },
      { p: [-rimW, rimY, st.z], c: cFloor },
      { p: [0, midY, st.z], c: cFloor },
      { p: [rimW, rimY, st.z], c: cFloor },
      { p: [st.w, st.sheerY, st.z], c: cHull },
      { p: [st.w * 0.88, st.chineY, st.z], c: cStripe },
    ];
  };

  const pushTri = (a, b, c) => {
    positions.push(...a.p, ...b.p, ...c.p);
    colors.push(a.c.r, a.c.g, a.c.b, b.c.r, b.c.g, b.c.b, c.c.r, c.c.g, c.c.b);
  };

  const rings = stations.map(getRing);
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let j = 0; j < 8; j++) {
      const jn = (j + 1) % 8;
      pushTri(r0[j], r1[j], r1[jn]);
      pushTri(r0[j], r1[jn], r0[jn]);
    }
  }
  // Stern transom solid cap
  const stern = rings[0];
  const centerStern = { p: [0, 0.56, stations[0].z], c: new THREE.Color(0x164682) };
  for (let j = 0; j < 8; j++) {
    const jn = (j + 1) % 8;
    pushTri(centerStern, stern[j], stern[jn]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}
const SHARED_BOAT_GEO = createBoatGeometry();

export class ParticleFX {
  constructor(scene, poolSize = 64) {
    this.scene = scene;
    this.pool = [];
    this.cursor = 0;
    this.geo = new THREE.SphereGeometry(0.16, 5, 5);
    for (let i = 0; i < poolSize; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.userData.noSSAO = true;
      scene.add(mesh);
      this.pool.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        active: false,
      });
    }
  }

  emit(pos, color, count = 8, speed = 5, life = 0.7, scale = 1.0, rise = 2.5) {
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor];
      this.cursor = (this.cursor + 1) % this.pool.length;
      p.active = true;
      p.life = life;
      p.maxLife = life;
      p.mat.color.setHex(color);
      p.mat.opacity = 0.9;
      p.mesh.visible = true;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.7,
        pos.y + Math.random() * 0.4,
        pos.z + (Math.random() - 0.5) * 0.7
      );
      p.mesh.scale.setScalar(scale * (0.6 + Math.random() * 0.8));
      p.vx = (Math.random() - 0.5) * speed;
      p.vy = rise + Math.random() * speed * 0.6;
      p.vz = (Math.random() - 0.5) * speed;
    }
  }

  emitCrash(pos) {
    this.emit(pos, 0xffaa33, 8, 9, 0.5, 0.8, 3);
    this.emit(pos, 0x55585e, 6, 4, 0.85, 1.5, 2.2);
  }

  emitExplosion(pos) {
    this.emit(pos, 0xff5511, 16, 13, 1.0, 2.1, 5.2);
    this.emit(pos, 0xffc133, 10, 10, 0.75, 1.5, 4.2);
    this.emit(pos, 0x222222, 12, 7, 1.4, 2.5, 3.6);
  }

  emitInjury(pos) {
    this.emit(pos, 0xa81c1c, 6, 4.5, 0.5, 0.65, 1.8);
  }

  emitRoadDust(pos) {
    this.emit(pos, 0x7a766d, 1, 1.4, 0.4, 0.85, 0.8);
  }

  emitWaterSpray(pos) {
    this.emit(pos, 0xd8f1ff, 2, 2.2, 0.45, 1.05, 1.4);
  }

  emitScubaBubbles(pos) {
    this.emit(pos, 0xb8eeff, 1, 0.4, 1.2, 0.45, 2.4);
  }

  emitSmoke(pos, count = 2) {
    this.emit(pos, 0x3b4048, count, 1.2, 0.95, 1.55, 3.6);
  }

  emitClubFlame(pos) {
    // Emit fine glowing incandescent sparks alongside smooth billboard pyro flame tongues
    this.emit(pos, 0xff7b1c, 2, 1.4, 0.36, 0.28, 6.4);
    this.emit(pos, 0xffdc5e, 1, 0.9, 0.28, 0.22, 7.2);
  }

  emitClubFog(pos) {
    // Fine ambient mist droplets alongside volumetric rolling cryo fog clouds
    this.emit(pos, 0xdff2ff, 2, 1.8, 0.45, 0.34, 4.2);
  }

  update(dt) {
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 4.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mat.opacity = Math.max(0, p.life / p.maxLife);
    }
  }
}

export class Vehicle {
  constructor(scene, type, pos, yaw = 0, name = '', options = {}) {
    this.scene = scene;
    this.type = type;
    this.options = options || {};
    this.paintColor = this.options.paintColor ?? null;
    this.name = name || this.defaultName(type);
    const boundTable = {
      cycle: [0.28, 0.92],
      bike: [0.36, 1.06],
      car: [0.90, 2.15],
      suv: [0.96, 2.22],
      police: [0.96, 2.22],
      heli: [1.28, 3.35],
      plane: [4.20, 3.45],
      jet: [4.90, 4.75],
      boat: [1.18, 3.10],
    };
    const [bW, bL] = boundTable[type] || [0.92, 2.18];
    this.halfW = bW;
    this.halfL = bL;
    this.group = new THREE.Group();
    this.chassisVisual = new THREE.Group();
    this.group.add(this.chassisVisual);

    this.group.position.copy(pos);
    this.group.rotation.y = yaw;
    this.spawnPos = pos.clone();
    this.spawnYaw = yaw;

    this.speed = 0;
    this.prevSpeed = 0;
    this.smoothAccel = 0;
    this.vy = 0;
    this.hp = 100;
    this.maxHp = 100;
    this.destroyed = false;
    this.respawnTimer = 0;
    this.sirenOn = false;
    this.smokeTimer = 0;
    this.dustTimer = 0;
    this.audioFlags = { braking: false, turning: false, airborne: false, climbing: false, waterStalled: false };
    this._fwd = new THREE.Vector3();
    this._tmp = new THREE.Vector3();

    this.driverSeat = new THREE.Vector3(0, 0.55, 0);
    this.passengerSeat = new THREE.Vector3(0.45, 0.55, 0);
    this.driver = null;
    this.passenger = null;
    this.remoteControlled = false;

    this.wheels = [];
    this.mainRotor = null;
    this.rotorDisc = null;
    this.rotorDiscMat = null;
    this.rotorRpm = 0;
    this.heliBeacon = null;
    this.tailRotor = null;
    this.propeller = null;
    this.jetFans = [];
    this.jetGearGroup = null;
    this.gearDeploy = 1;
    this.headlight = null;
    this.headlightLensMat = null;
    this.taillightLensMat = null;
    this.sirenRed = null;
    this.sirenBlue = null;

    this.buildMesh();
    scene.add(this.group);
  }

  defaultName(type) {
    const names = {
      cycle: 'HERO RANGER CYCLE',
      bike: 'COMMUTER MOTORCYCLE',
      car: 'TATA SEDAN',
      suv: 'MAHINDRA SCORPIO SUV',
      police: 'JHARKHAND POLICE JEEP',
      heli: 'CHANDIL HELICOPTER',
      plane: 'CESSNA 172 SKYHAWK',
      jet: 'CHANDIL EXECUTIVE JET',
      boat: 'CHANDIL DAM SPEEDBOAT',
    };
    return names[type] || 'VEHICLE';
  }

  makePaintMat(color, metalness = 0.65, roughness = 0.2) {
    return new THREE.MeshPhysicalMaterial({
      color,
      metalness,
      roughness,
      clearcoat: 0.90,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.45,
    });
  }

  makeGlassMat() {
    return new THREE.MeshPhysicalMaterial({
      color: 0x091420,
      metalness: 0.42,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 0.86,
    });
  }

  makeCockpitGlassMat() {
    return new THREE.MeshPhysicalMaterial({
      color: 0x0f2438,
      metalness: 0.28,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 0.46,
    });
  }

  addContactShadow(w, l) {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, l),
      new THREE.MeshBasicMaterial({ map: VEHICLE_SHADOW_TEX, transparent: true, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.04;
    sh.userData.noSSAO = true;
    this.group.add(sh);
  }

  addTube(p1, p2, r, mat) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    mesh.position.copy(p1).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    this.chassisVisual.add(mesh);
    return mesh;
  }

  buildMesh() {
    const darkRubber = new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: 0.86 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d7de, roughness: 0.14, metalness: 0.92 });

    const addWheel = (rad, width, x, y, z, thin = false) => {
      const wg = createWheelMesh(rad, width, thin);
      wg.position.set(x, y, z);
      this.group.add(wg);
      this.wheels.push(wg);
      return wg;
    };

    if (this.type === 'cycle') {
      this.addContactShadow(0.95, 1.8);
      addWheel(0.35, 0.06, 0, 0.35, 0.62, true);
      addWheel(0.35, 0.06, 0, 0.35, -0.62, true);
      const frameMat = this.makePaintMat(this.paintColor ?? 0x234c78, 0.6, 0.24);
      // Real diamond bicycle frame tubes
      this.addTube(new THREE.Vector3(0, 0.38, -0.62), new THREE.Vector3(0, 0.84, -0.22), 0.022, frameMat);
      this.addTube(new THREE.Vector3(0, 0.36, -0.04), new THREE.Vector3(0, 0.86, -0.22), 0.024, frameMat);
      this.addTube(new THREE.Vector3(0, 0.84, -0.22), new THREE.Vector3(0, 0.86, 0.42), 0.024, frameMat);
      this.addTube(new THREE.Vector3(0, 0.36, -0.04), new THREE.Vector3(0, 0.82, 0.42), 0.024, frameMat);
      this.addTube(new THREE.Vector3(0, 0.35, 0.62), new THREE.Vector3(0, 0.98, 0.42), 0.022, chromeMat);
      // Handlebars & grips
      this.addTube(new THREE.Vector3(-0.28, 0.98, 0.42), new THREE.Vector3(0.28, 0.98, 0.42), 0.018, chromeMat);
      // Saddle
      const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 4, 8), darkRubber);
      saddle.rotation.x = Math.PI / 2;
      saddle.position.set(0, 0.89, -0.24);
      this.chassisVisual.add(saddle);
      // Curved Steel Fenders, Chainring Sprocket, Pedals, Rear Luggage Carrier & Front Commuter Basket
      const fenderGeo = new THREE.TorusGeometry(0.38, 0.028, 6, 14, Math.PI * 0.95);
      for (const wz of [0.62, -0.62]) {
        const fg = new THREE.Mesh(fenderGeo, frameMat);
        fg.rotation.y = Math.PI / 2;
        fg.position.set(0, 0.36, wz);
        this.chassisVisual.add(fg);
      }
      const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), chromeMat);
      sprocket.rotation.z = Math.PI / 2;
      sprocket.position.set(0.05, 0.36, -0.04);
      this.chassisVisual.add(sprocket);
      for (const sx of [-1, 1]) {
        this.addTube(new THREE.Vector3(sx * 0.07, 0.36, -0.04), new THREE.Vector3(sx * 0.07, sx > 0 ? 0.24 : 0.48, -0.04), 0.012, chromeMat);
        const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.06), darkRubber);
        pedal.position.set(sx * 0.12, sx > 0 ? 0.24 : 0.48, -0.04);
        this.chassisVisual.add(pedal);
      }
      this.addTube(new THREE.Vector3(-0.09, 0.72, -0.34), new THREE.Vector3(-0.09, 0.72, -0.78), 0.014, chromeMat);
      this.addTube(new THREE.Vector3(0.09, 0.72, -0.34), new THREE.Vector3(0.09, 0.72, -0.78), 0.014, chromeMat);
      const rackBar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.02, 0.44), chromeMat);
      rackBar.position.set(0, 0.72, -0.56);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.22), darkRubber);
      basket.position.set(0, 0.84, 0.58);
      const tailRef = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.03), new THREE.MeshStandardMaterial({ color: 0xcc1818, emissive: 0x880808, emissiveIntensity: 0.4 }));
      tailRef.position.set(0, 0.68, -0.80);
      this.chassisVisual.add(rackBar, basket, tailRef);

      this.driverSeat.set(0, 0.55, -0.15);
      this.passengerSeat.set(0, 0.5, -0.58);
      this.radius = 0.8;
    } else if (this.type === 'bike') {
      this.addContactShadow(1.1, 2.2);
      addWheel(0.35, 0.14, 0, 0.35, 0.72, false);
      addWheel(0.35, 0.16, 0, 0.35, -0.72, false);

      const frameMat = this.makePaintMat(0x1b1e23, 0.5, 0.35);
      const tankMat = this.makePaintMat(this.paintColor ?? 0x9e1b1b, 0.75, 0.15);

      // Engine block, Ribbed Cylinder Cooling Fins & Rear Twin Suspension Shocks
      const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.36, 12), chromeMat);
      engine.rotation.z = Math.PI / 2;
      engine.position.set(0, 0.48, 0.06);
      this.chassisVisual.add(engine);
      for (let fy = 0; fy < 4; fy++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.22), new THREE.MeshStandardMaterial({ color: 0x8d959e, metalness: 0.82, roughness: 0.28 }));
        fin.position.set(0, 0.58 + fy * 0.045, 0.09);
        this.chassisVisual.add(fin);
      }
      for (const sx of [-0.14, 0.14]) {
        this.addTube(new THREE.Vector3(sx, 0.36, -0.68), new THREE.Vector3(sx, 0.72, -0.44), 0.026, chromeMat);
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), darkRubber);
        peg.rotation.z = Math.PI / 2;
        peg.position.set(sx * 1.4, 0.36, 0.02);
        this.chassisVisual.add(peg);
      }

      // Twin Front Telescopic Forks
      this.addTube(new THREE.Vector3(-0.1, 0.35, 0.72), new THREE.Vector3(-0.1, 1.02, 0.46), 0.025, chromeMat);
      this.addTube(new THREE.Vector3(0.1, 0.35, 0.72), new THREE.Vector3(0.1, 1.02, 0.46), 0.025, chromeMat);
      // Handlebars
      this.addTube(new THREE.Vector3(-0.34, 1.04, 0.46), new THREE.Vector3(0.34, 1.04, 0.46), 0.02, darkRubber);
      // Chrome Exhaust Muffler
      this.addTube(new THREE.Vector3(0.16, 0.34, 0.15), new THREE.Vector3(0.18, 0.44, -0.78), 0.045, chromeMat);

      // Sculpted Teardrop Fuel Tank
      const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), tankMat);
      tank.scale.set(0.78, 0.65, 1.38);
      tank.position.set(0, 0.88, 0.24);
      tank.castShadow = true;
      this.chassisVisual.add(tank);

      // Contoured Seat & Tail Cowl
      const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.56, 6, 12), darkRubber);
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(1.0, 0.68, 1.0);
      seat.position.set(0, 0.78, -0.28);
      this.chassisVisual.add(seat);

      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.42), frameMat);
      fender.position.set(0, 0.68, -0.75);
      fender.rotation.x = -0.3;
      const frontFender = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.045, 6, 14, Math.PI * 0.78), tankMat);
      frontFender.rotation.y = Math.PI / 2;
      frontFender.position.set(0, 0.36, 0.72);
      const dashVisor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.06), this.makeCockpitGlassMat());
      dashVisor.position.set(0, 1.07, 0.55);
      dashVisor.rotation.x = -0.45;
      this.chassisVisual.add(fender, frontFender, dashVisor);

      for (const sx of [-0.28, 0.28]) {
        this.addTube(new THREE.Vector3(sx, 1.04, 0.46), new THREE.Vector3(sx * 1.15, 1.21, 0.48), 0.012, chromeMat);
        const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.055, 0.03), frameMat);
        mirrorHead.position.set(sx * 1.2, 1.22, 0.48);
        const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffaa22, emissive: 0xff8800, emissiveIntensity: 0.45 }));
        indicator.position.set(sx * 0.62, 0.94, 0.58);
        this.chassisVisual.add(mirrorHead, indicator);
      }

      // Round Headlamp & Taillight
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffe9b5, emissiveIntensity: 0.45 });
      const lampShell = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.12, 14), frameMat);
      lampShell.rotation.x = Math.PI / 2;
      lampShell.position.set(0, 0.94, 0.56);
      const lampGlass = new THREE.Mesh(new THREE.CircleGeometry(0.1, 14), this.headlightLensMat);
      lampGlass.position.set(0, 0.94, 0.625);
      this.chassisVisual.add(lampShell, lampGlass);

      this.taillightLensMat = new THREE.MeshStandardMaterial({ color: 0x991111, emissive: 0xff1e1e, emissiveIntensity: 0.5 });
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.06), this.taillightLensMat);
      tl.position.set(0, 0.74, -0.94);
      this.chassisVisual.add(tl);

      this.driverSeat.set(0, 0.68, -0.05);
      this.passengerSeat.set(0, 0.72, -0.52);
      this.radius = 1.0;
    } else if (this.type === 'car' || this.type === 'police' || this.type === 'suv') {
      this.addContactShadow(2.7, 5.1);
      const isPolice = this.type === 'police';
      const isSuv = this.type === 'suv' || isPolice;
      const bodyColor = isPolice ? 0xf2f0ea : (this.paintColor ?? (this.type === 'suv' ? 0x28333f : 0x566472));
      const bodyMat = this.makePaintMat(bodyColor, 0.68, 0.18);
      const glassMat = this.makeGlassMat();

      // Real Sculpted ExtrudeGeometry Sedan / SUV Body
      const bodyMesh = new THREE.Mesh(isSuv ? SHARED_SUV_GEO : SHARED_SEDAN_GEO, bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      this.chassisVisual.add(bodyMesh);

      // Dark Inner Wheel Well Arches & Undercarriage Skirt
      const under = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 3.9), darkRubber);
      under.position.set(0, 0.42, 0);
      this.chassisVisual.add(under);

      // Sloped Front Windshield, Side Windows, Rear Glass (sitting proudly outside beveled body)
      const fGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, isSuv ? 0.82 : 0.90), glassMat);
      fGlass.position.set(0, isSuv ? 1.39 : 1.26, isSuv ? 0.85 : 0.77);
      fGlass.rotation.x = isSuv ? 0.84 : 0.69;
      this.chassisVisual.add(fGlass);

      const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, isSuv ? 0.80 : 0.90), glassMat);
      rGlass.position.set(0, isSuv ? 1.36 : 1.28, isSuv ? -1.89 : -1.16);
      rGlass.rotation.x = isSuv ? -0.88 : -0.62;
      this.chassisVisual.add(rGlass);

      const sideWin = new THREE.Mesh(
        new THREE.BoxGeometry(isSuv ? 1.98 : 1.88, isSuv ? 0.42 : 0.36, isSuv ? 2.12 : 1.48),
        glassMat
      );
      sideWin.position.set(0, isSuv ? 1.37 : 1.23, isSuv ? -0.52 : -0.2);
      this.chassisVisual.add(sideWin);

      // Door Handles & Side Mirrors (ORVMs)
      for (const sx of [-0.98, 0.98]) {
        const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.12), bodyMat);
        mirror.position.set(sx, isSuv ? 1.14 : 1.02, 0.74);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.16), chromeMat);
        handle.position.set(sx * 0.95, 0.88, -0.05);
        this.chassisVisual.add(mirror, handle);
      }

      // Roof Rails on SUV / Police Jeep
      if (isSuv) {
        for (const rx of [-0.66, 0.66]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.9), darkRubber);
          rail.position.set(rx, 1.72, -0.55);
          this.chassisVisual.add(rail);
        }
      }

      // Front Grille, Badge, License Plates, Interior Cabin Detail, Fender Flares & Dual Exhausts
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.26, 0.08), darkRubber);
      grille.position.set(0, isSuv ? 0.74 : 0.6, 2.22);
      for (const gx of [-0.42, -0.14, 0.14, 0.42]) {
        const gBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.095), chromeMat);
        gBar.position.set(gx, isSuv ? 0.74 : 0.6, 2.23);
        this.chassisVisual.add(gBar);
      }
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 12), chromeMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0, isSuv ? 0.76 : 0.62, 2.26);
      const wheelFlareGeo = new THREE.TorusGeometry(0.45, 0.06, 8, 16, Math.PI * 0.95);
      for (const [fx, fz] of [[-0.92, 1.32], [0.92, 1.32], [-0.92, -1.32], [0.92, -1.32]]) {
        const flare = new THREE.Mesh(wheelFlareGeo, darkRubber);
        flare.rotation.y = Math.PI / 2;
        flare.position.set(fx, 0.39, fz);
        this.chassisVisual.add(flare);
      }
      // Interior Dashboard, Steering Wheel & Headrests Visible Through Glass
      const cabDash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.24, 0.36), darkRubber);
      cabDash.position.set(0, isSuv ? 1.05 : 0.92, 0.56);
      const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.024, 8, 16), darkRubber);
      steerWheel.position.set(-0.42, isSuv ? 1.15 : 1.02, 0.44);
      steerWheel.rotation.x = -0.35;
      this.chassisVisual.add(cabDash, steerWheel);
      for (const hx of [-0.42, 0.42]) {
        const hr = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.10), darkRubber);
        hr.position.set(hx, isSuv ? 1.24 : 1.12, -0.08);
        this.chassisVisual.add(hr);
      }
      // Shark-fin roof antenna & Dual Chrome Rear Exhaust Tips
      const finAnt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), bodyMat);
      finAnt.position.set(0, isSuv ? 1.76 : 1.56, -1.05);
      for (const ex of [-0.52, 0.52]) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.16, 10), chromeMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(ex, 0.31, -2.20);
        this.chassisVisual.add(tip);
      }
      this.chassisVisual.add(badge);
      const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0xe6e8eb }));
      plateF.position.set(0, 0.48, 2.24);
      const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0xe6e8eb }));
      plateR.position.set(0, 0.56, -2.18);
      const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.14), darkRubber);
      bumperF.position.set(0, 0.42, 2.2);
      const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.14), darkRubber);
      bumperR.position.set(0, 0.44, -2.16);
      this.chassisVisual.add(grille, plateF, plateR, bumperF, bumperR);

      addWheel(0.39, 0.24, -0.94, 0.39, 1.32, false);
      addWheel(0.39, 0.24, 0.94, 0.39, 1.32, false);
      addWheel(0.39, 0.24, -0.94, 0.39, -1.32, false);
      addWheel(0.39, 0.24, 0.94, 0.39, -1.32, false);

      // Headlights & Taillights
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff7e2, emissive: 0xffecc2, emissiveIntensity: 0.45 });
      const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), this.headlightLensMat);
      hlL.position.set(-0.68, isSuv ? 0.82 : 0.72, 2.16);
      const hlR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), this.headlightLensMat);
      hlR.position.set(0.68, isSuv ? 0.82 : 0.72, 2.16);
      this.chassisVisual.add(hlL, hlR);

      this.taillightLensMat = new THREE.MeshStandardMaterial({ color: 0x991212, emissive: 0xff1c1c, emissiveIntensity: 0.6 });
      const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.08), this.taillightLensMat);
      tlL.position.set(-0.68, isSuv ? 0.86 : 0.76, -2.16);
      const tlR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.16, 0.08), this.taillightLensMat);
      tlR.position.set(0.68, isSuv ? 0.86 : 0.76, -2.16);
      this.chassisVisual.add(tlL, tlR);

      if (isPolice) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(1.94, 0.22, 4.24),
          this.makePaintMat(0x1b3052, 0.45, 0.3)
        );
        stripe.position.set(0, 0.74, 0);
        this.chassisVisual.add(stripe);

        this.sirenRed = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.16, 0.24),
          new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 0 })
        );
        this.sirenRed.position.set(-0.28, 1.78, -0.3);
        this.chassisVisual.add(this.sirenRed);

        this.sirenBlue = new THREE.Mesh(
          new THREE.BoxGeometry(0.48, 0.16, 0.24),
          new THREE.MeshStandardMaterial({ color: 0x2266ff, emissive: 0x2266ff, emissiveIntensity: 0 })
        );
        this.sirenBlue.position.set(0.28, 1.78, -0.3);
        this.chassisVisual.add(this.sirenBlue);
      }

      this.driverSeat.set(-0.42, isSuv ? 0.28 : 0.14, 0.12);
      this.passengerSeat.set(0.42, isSuv ? 0.28 : 0.14, 0.12);
      this.radius = 2.05;
    } else if (this.type === 'heli') {
      this.addContactShadow(4.6, 7.2);
      const hg = getHeliGeos();
      const hullMat = this.makePaintMat(0x1b324a, 0.72, 0.18);
      const upperMat = this.makePaintMat(0xf0f4f8, 0.50, 0.20);
      const stripeMat = this.makePaintMat(0xd9a446, 0.68, 0.20);
      const darkMetal = this.makePaintMat(0x1b2026, 0.72, 0.34);
      const glassMat = this.makeCockpitGlassMat();

      // 1. Sculpted Bell-429 / Airbus H145 Teardrop Aerodynamic Fuselage + Contoured Nose Radome + Belly Fairing
      const hull = new THREE.Mesh(hg.hullGeo, hullMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      const noseCap = new THREE.Mesh(hg.noseRadomeGeo, hullMat);
      noseCap.position.set(0, 0.86, 2.36);
      const trimSponsonL = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 2.1, 6, 10), stripeMat);
      trimSponsonL.rotation.x = Math.PI / 2;
      trimSponsonL.position.set(-0.92, 0.92, 0.15);
      const trimSponsonR = trimSponsonL.clone();
      trimSponsonR.position.x = 0.92;
      const radomeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.955, 0.955, 1.35, 22, 1, false, Math.PI * 0.68, Math.PI * 0.64), stripeMat);
      radomeBand.rotation.x = Math.PI / 2;
      radomeBand.scale.set(1.0, 0.72, 1.0);
      radomeBand.position.set(0, 1.18, 0.15);
      this.chassisVisual.add(hull, noseCap, trimSponsonL, trimSponsonR, radomeBand);

      // Upper Turboshaft Transmission Cowl + Dual Titanium Air Intakes + Flared Exhaust Nozzles
      const engDeck = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.62, 6, 14), upperMat);
      engDeck.rotation.x = Math.PI / 2;
      engDeck.scale.set(1.24, 0.74, 1.0);
      engDeck.position.set(0, 2.36, -0.45);
      engDeck.castShadow = true;
      this.chassisVisual.add(engDeck);
      for (const sx of [-0.34, 0.34]) {
        const intake = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.38, 12), darkMetal);
        intake.rotation.x = Math.PI / 2;
        intake.position.set(sx, 2.40, 0.56);
        const exhaust = new THREE.Mesh(hg.exhaustGeo, chromeMat);
        exhaust.position.set(sx, 2.34, -1.48);
        this.chassisVisual.add(intake, exhaust);
      }

      // Wire-Strike Cutters + Nose Gimbal FLIR Sensor Ball + High-Intensity Searchlight
      const wireTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.20), darkMetal);
      wireTop.position.set(0, 2.24, 1.25);
      wireTop.rotation.x = -0.35;
      const flirBall = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), darkMetal);
      flirBall.position.set(0, 0.56, 2.66);
      const flirLens = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshPhysicalMaterial({ color: 0x164e63, metalness: 0.75, roughness: 0.05, clearcoat: 1.0 }));
      flirLens.position.set(0, 0.55, 2.79);
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xfff0c0, emissiveIntensity: 0.85 });
      const searchLight = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.13, 0.12, 12), this.headlightLensMat);
      searchLight.rotation.x = Math.PI / 2 + 0.24;
      searchLight.position.set(0, 0.58, 2.80);
      this.heliSearchCone = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 14, 14, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.10, depthWrite: false, side: THREE.DoubleSide })
      );
      this.heliSearchCone.rotation.x = -Math.PI / 2 - 0.38;
      this.heliSearchCone.position.set(0, -1.8, 8.6);
      this.heliSearchCone.visible = false;
      this.chassisVisual.add(wireTop, flirBall, flirLens, searchLight, this.heliSearchCone);

      // Detailed Cockpit Interior: Dual Seats, Avionics Hood, Glowing Garmin MFD Displays & Cyclic Sticks
      const dashMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.62 });
      const mfdMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 1.45 });
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.34, 0.52), dashMat);
      dash.position.set(0, 1.18, 1.46);
      const mfd = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.05), mfdMat);
      mfd.position.set(0, 1.26, 1.18);
      this.chassisVisual.add(dash, mfd);
      for (const sx of [-0.38, 0.38]) {
        const sBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.44), dashMat);
        sBase.position.set(sx, 0.92, 0.78);
        const sBack = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.58, 0.12), dashMat);
        sBack.position.set(sx, 1.22, 0.58);
        sBack.rotation.x = -0.14;
        this.chassisVisual.add(sBase, sBack);
        this.addTube(new THREE.Vector3(sx, 0.96, 1.02), new THREE.Vector3(sx, 1.26, 0.94), 0.018, chromeMat);
      }

      // Wrap-Around Panoramic Smoked Sapphire Windshield + Triple Structural Pillars + Door Glazing + Caution Tailband
      const fGlass = new THREE.Mesh(new THREE.SphereGeometry(1.00, 20, 14), glassMat);
      fGlass.scale.set(0.92, 0.78, 1.38);
      fGlass.position.set(0, 1.48, 1.35);
      for (const px of [-0.42, 0, 0.42]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(px === 0 ? 0.055 : 0.045, 0.90, 0.055), darkMetal);
        pillar.position.set(px, 1.72, px === 0 ? 1.98 : 1.88);
        pillar.rotation.x = -0.68;
        pillar.rotation.z = -px * 0.22;
        this.chassisVisual.add(pillar);
      }
      const tailWarn = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.22, 14), stripeMat);
      tailWarn.rotation.x = Math.PI / 2;
      tailWarn.position.set(0, 1.65, -4.45);
      const sGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 1.45), glassMat);
      sGlassL.position.set(-0.92, 1.56, 0.52);
      const sGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 1.45), glassMat);
      sGlassR.position.set(0.92, 1.56, 0.52);
      this.chassisVisual.add(fGlass, tailWarn, sGlassL, sGlassR);

      // Tapered Oval Tailboom, True Shrouded Fenestron Fin, Swept Horizontal Stabilizers & Endplate Winglets
      const tail = new THREE.Mesh(hg.tailboomGeo, hullMat);
      tail.castShadow = true;
      const fenestronFin = new THREE.Mesh(hg.fenestronGeo, hullMat);
      fenestronFin.position.set(0, 1.88, -5.22);
      const hStab = new THREE.Mesh(hg.hStabGeo, upperMat);
      hStab.position.set(0, 1.66, -4.22);
      for (const sx of [-1.14, 1.14]) {
        const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.40), stripeMat);
        ep.position.set(sx, 1.72, -4.24);
        this.chassisVisual.add(ep);
      }
      this.addTube(new THREE.Vector3(0, 1.46, -5.05), new THREE.Vector3(0, 0.90, -5.55), 0.032, chromeMat);
      this.chassisVisual.add(tail, fenestronFin, hStab);

      // Curved Arched Tubular Skids (`TubeGeometry`), Cross-Tubes & Boarding Steps
      for (const sx of [-0.96, 0.96]) {
        const skid = new THREE.Mesh(hg.skidGeo, chromeMat);
        skid.position.set(sx, 0, 0);
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 1.42), darkMetal);
        step.position.set(sx * 1.04, 0.42, 0.48);
        this.chassisVisual.add(skid, step);
        this.addTube(new THREE.Vector3(sx, 0.08, 1.15), new THREE.Vector3(sx * 0.65, 0.72, 1.02), 0.048, darkMetal);
        this.addTube(new THREE.Vector3(sx, 0.08, -0.82), new THREE.Vector3(sx * 0.65, 0.72, -0.72), 0.048, darkMetal);
      }

      // Navigation Lights & Dorsal Anti-Collision Beacon
      const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 1.8 }));
      navRed.position.set(-1.20, 1.96, -4.24);
      const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 1.8 }));
      navGreen.position.set(1.20, 1.96, -4.24);
      this.heliBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff3311, emissive: 0xff3311, emissiveIntensity: 2.2 }));
      this.heliBeacon.position.set(0, 3.36, -5.85);
      this.chassisVisual.add(navRed, navGreen, this.heliBeacon);

      // Articulated 4-Blade Swashplate Main Rotor Head + Swept Airfoil Blades + Pitch Links + Flight Crew + Hoist!
      const flightSuitMat = new THREE.MeshStandardMaterial({ color: 0x26382b, roughness: 0.78 });
      const helmetMat = new THREE.MeshPhysicalMaterial({ color: 0x15181e, metalness: 0.52, roughness: 0.16, clearcoat: 0.92 });
      const visorMat = new THREE.MeshPhysicalMaterial({ color: 0x0c141d, metalness: 0.75, roughness: 0.06, clearcoat: 1.0 });
      for (const sx of [-0.38, 0.38]) {
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.20), flightSuitMat);
        torso.position.set(sx, 1.18, 0.80);
        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), helmetMat);
        helmet.position.set(sx, 1.54, 0.82);
        const visor = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8, -0.8, 1.6, 0.7, 0.9), visorMat);
        visor.position.set(sx, 1.53, 0.86);
        this.chassisVisual.add(torso, helmet, visor);
      }

      // Starboard Hydraulic Rescue Hoist Boom & Winch Drum
      const hoistBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.78, 8), chromeMat);
      hoistBoom.rotation.z = Math.PI / 2;
      hoistBoom.position.set(-1.12, 2.02, 0.35);
      const hoistDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.28, 10), darkMetal);
      hoistDrum.rotation.z = Math.PI / 2;
      hoistDrum.position.set(-1.38, 2.02, 0.35);
      this.chassisVisual.add(hoistBoom, hoistDrum);

      this.mainRotor = new THREE.Group();
      this.mainRotor.position.set(0, 2.76, 0.05);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.125, 0.44, 12), chromeMat);
      mast.position.y = -0.17;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.18, 14), darkMetal);
      const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.06, 12), chromeMat);
      swash.position.y = -0.18;
      this.mainRotor.add(mast, hub, swash);
      const tipMat = this.makePaintMat(0xf4be1a, 0.4, 0.35);
      this.rotorArms = [];
      for (let b = 0; b < 4; b++) {
        const arm = new THREE.Group();
        arm.rotation.y = (b * Math.PI) / 2;
        arm.rotation.z = -0.025; // Natural static rotor droop when idle; lifts upward dynamically with RPM!
        const blade = new THREE.Mesh(hg.bladeGeo, darkMetal);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.036, 0.16), tipMat);
        tip.position.set(4.06, 0.015, 0);
        const pitchLink = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 6), chromeMat);
        pitchLink.position.set(0.20, -0.09, 0.07);
        arm.add(blade, tip, pitchLink);
        this.rotorArms.push(arm);
        this.mainRotor.add(arm);
      }
      this.rotorDiscMat = new THREE.MeshBasicMaterial({
        map: HELI_ROTOR_BLUR_TEX,
        color: 0xffffff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.rotorDisc = new THREE.Mesh(new THREE.CircleGeometry(4.45, 32), this.rotorDiscMat);
      this.rotorDisc.rotation.x = -Math.PI / 2;
      this.rotorDisc.position.y = 0.02;
      this.rotorDisc.userData.noSSAO = true;
      this.mainRotor.add(this.rotorDisc);
      this.chassisVisual.add(this.mainRotor);

      // 6-Blade Shrouded Fenestron Tail Fan rotating inside the circular duct!
      this.tailRotor = new THREE.Group();
      this.tailRotor.position.set(0, 2.04, -5.46);
      const tHub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 12), chromeMat);
      tHub.rotation.z = Math.PI / 2;
      this.tailRotor.add(tHub);
      for (let tb = 0; tb < 6; tb++) {
        const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.84, 0.088), tipMat);
        tBlade.rotation.x = (tb * Math.PI) / 3;
        this.tailRotor.add(tBlade);
      }
      this.chassisVisual.add(this.tailRotor);

      this.driverSeat.set(-0.38, 0.44, 0.80);
      this.passengerSeat.set(0.38, 0.44, 0.80);
      this.radius = 2.65;
    } else if (this.type === 'plane') {
      this.addContactShadow(4.4, 6.2);
      const pg = getPlaneGeos();
      const planeMat = this.makePaintMat(0xf1f4f8, 0.45, 0.18);
      const stripeMat = this.makePaintMat(0x9a1f24, 0.52, 0.22);
      const trimMat = this.makePaintMat(0xd6a44e, 0.72, 0.22);
      const glassMat = this.makeCockpitGlassMat();

      // Contoured Cessna 172 Skyhawk Engine Cowling (`LatheGeometry`) + Streamlined Cabin + Tapered Empennage
      const cowl = new THREE.Mesh(pg.cowlGeo, planeMat);
      cowl.position.set(0, 1.15, 2.08);
      cowl.castShadow = true;

      const cabinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.70, 1.95, 20), planeMat);
      cabinBody.rotation.x = Math.PI / 2;
      cabinBody.position.set(0, 1.15, 0.52);
      cabinBody.castShadow = true;

      const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.16, 2.72, 20), planeMat);
      tailCone.rotation.x = Math.PI / 2;
      tailCone.position.set(0, 1.18, -1.78);
      tailCone.castShadow = true;

      const liveryBand = new THREE.Mesh(new THREE.CylinderGeometry(0.768, 0.71, 1.95, 20, 1, false, Math.PI * 0.38, Math.PI * 0.24), stripeMat);
      liveryBand.rotation.x = Math.PI / 2;
      liveryBand.position.set(0, 1.15, 0.52);
      const liveryBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.768, 0.71, 1.95, 20, 1, false, -Math.PI * 0.62, Math.PI * 0.24), stripeMat);
      liveryBandL.rotation.x = Math.PI / 2;
      liveryBandL.position.set(0, 1.15, 0.52);

      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.48, 16), chromeMat);
      spinner.rotation.x = Math.PI / 2;
      spinner.position.set(0, 1.15, 2.86);

      // Cockpit Dual Seats, Visible Pilot with Aviation Headset, Mullioned Canopy & Prop Blur Disc!
      const cDash = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.26, 0.36), new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.65 }));
      cDash.position.set(0, 1.24, 1.18);
      const cScreen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 1.3 }));
      cScreen.position.set(0, 1.28, 1.00);
      const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.40, 0.20), new THREE.MeshStandardMaterial({ color: 0x253244, roughness: 0.78 }));
      pTorso.position.set(-0.30, 1.24, 0.46);
      const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: 0.65 }));
      pHead.position.set(-0.30, 1.54, 0.48);
      const cabinGlass = new THREE.Mesh(new THREE.SphereGeometry(0.79, 16, 12), glassMat);
      cabinGlass.scale.set(0.96, 0.64, 1.52);
      cabinGlass.position.set(0, 1.44, 0.72);
      const cMullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.045), chromeMat);
      cMullion.position.set(0, 1.62, 1.38);
      cMullion.rotation.x = -0.78;

      // Swept Cambered Airfoil High Wing + Navigation Lights + Aerodynamic Tailfin
      const wing = new THREE.Mesh(pg.wingGeo, planeMat);
      wing.position.set(0, 1.94, 0.45);
      wing.castShadow = true;
      const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.16, 0.24), stripeMat);
      wingStripe.position.set(0, 1.90, 0.06);

      const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.0 }));
      navRed.position.set(-5.25, 1.92, 0.3);
      const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 2.0 }));
      navGreen.position.set(5.25, 1.92, 0.3);

      this.addTube(new THREE.Vector3(-0.66, 0.86, 0.45), new THREE.Vector3(-2.45, 1.84, 0.45), 0.036, chromeMat);
      this.addTube(new THREE.Vector3(0.66, 0.86, 0.45), new THREE.Vector3(2.45, 1.84, 0.45), 0.036, chromeMat);
      this.addTube(new THREE.Vector3(-0.42, 0.76, 0.7), new THREE.Vector3(-0.78, 0.28, 0.7), 0.042, chromeMat);
      this.addTube(new THREE.Vector3(0.42, 0.76, 0.7), new THREE.Vector3(0.78, 0.28, 0.7), 0.042, chromeMat);
      this.addTube(new THREE.Vector3(0, 0.86, 2.15), new THREE.Vector3(0, 0.22, 2.15), 0.038, chromeMat);

      const tailWing = new THREE.Mesh(pg.tailWingGeo, planeMat);
      tailWing.position.set(0, 1.24, -2.72);
      const fin = new THREE.Mesh(pg.finGeo, stripeMat);
      fin.position.set(0, 1.32, -2.25);

      // Streamlined Wheel Pants / Fairings on Landing Gear
      for (const [px, py, pz] of [[-0.78, 0.28, 0.7], [0.78, 0.28, 0.7], [0, 0.22, 2.15]]) {
        const pant = new THREE.Mesh(pg.pantGeo, planeMat);
        pant.position.set(px, py, pz);
        this.chassisVisual.add(pant);
      }
      const pantTrim = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.4), trimMat);
      pantTrim.position.set(0, 0.36, 2.15);

      this.chassisVisual.add(cowl, cabinBody, tailCone, liveryBand, liveryBandL, spinner, cDash, cScreen, pTorso, pHead, cabinGlass, cMullion, wing, wingStripe, navRed, navGreen, tailWing, fin, pantTrim);

      addWheel(0.28, 0.16, -0.78, 0.28, 0.7, false);
      addWheel(0.28, 0.16, 0.78, 0.28, 0.7, false);
      addWheel(0.22, 0.14, 0, 0.22, 2.15, false);

      this.propeller = new THREE.Group();
      this.propeller.position.set(0, 1.15, 2.86);
      for (let pb = 0; pb < 3; pb++) {
        const pBlade = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, 0.045), new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.4 }));
        pBlade.position.set(Math.cos((pb * 2 * Math.PI) / 3) * 0.52, Math.sin((pb * 2 * Math.PI) / 3) * 0.52, 0);
        pBlade.rotation.z = (pb * 2 * Math.PI) / 3;
        this.propeller.add(pBlade);
      }
      this.propDiscMat = new THREE.MeshBasicMaterial({ map: HELI_ROTOR_BLUR_TEX, color: 0xffffff, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
      const propDisc = new THREE.Mesh(new THREE.CircleGeometry(1.06, 24), this.propDiscMat);
      propDisc.position.z = 0.02;
      propDisc.userData.noSSAO = true;
      this.propeller.add(propDisc);
      this.chassisVisual.add(this.propeller);

      this.driverSeat.set(-0.32, 0.26, 0.35);
      this.passengerSeat.set(0.32, 0.26, 0.35);
      this.radius = 2.6;
    } else if (this.type === 'jet') {
      // Sleek Swept-Wing Twin-Turbofan T-Tail Executive Business Jet (Learjet / Gulfstream Class!)
      this.addContactShadow(5.4, 8.6);
      const jg = getJetGeos();
      const jetBodyMat = this.makePaintMat(0xf6f8fb, 0.42, 0.14);
      const accentMat = this.makePaintMat(0x16325c, 0.58, 0.18);
      const goldTrimMat = this.makePaintMat(0xd6a44e, 0.76, 0.18);
      const darkMetal = this.makePaintMat(0x1b2028, 0.74, 0.30);
      const glassMat = this.makeCockpitGlassMat();

      const cabin = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, 5.2, 24), jetBodyMat);
      cabin.rotation.x = Math.PI / 2;
      cabin.position.set(0, 1.38, 0.35);
      cabin.castShadow = true;

      const nose = new THREE.Mesh(jg.noseGeo, jetBodyMat);
      nose.position.set(0, 1.38, 2.95);
      nose.castShadow = true;
      const tailCone = new THREE.Mesh(jg.tailGeo, jetBodyMat);
      tailCone.position.set(0, 1.38, -4.05);
      tailCone.castShadow = true;

      const liveryBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.848, 0.848, 5.2, 24, 1, false, Math.PI * 0.36, Math.PI * 0.28), accentMat);
      liveryBelt.rotation.x = Math.PI / 2;
      liveryBelt.position.set(0, 1.38, 0.35);
      const liveryBeltL = new THREE.Mesh(new THREE.CylinderGeometry(0.848, 0.848, 5.2, 24, 1, false, -Math.PI * 0.64, Math.PI * 0.28), accentMat);
      liveryBeltL.rotation.x = Math.PI / 2;
      liveryBeltL.position.set(0, 1.38, 0.35);
      const liveryGold = new THREE.Mesh(new THREE.CylinderGeometry(0.851, 0.851, 5.2, 24, 1, false, Math.PI * 0.39, Math.PI * 0.08), goldTrimMat);
      liveryGold.rotation.x = Math.PI / 2;
      liveryGold.position.set(0, 1.38, 0.35);
      const liveryGoldL = new THREE.Mesh(new THREE.CylinderGeometry(0.851, 0.851, 5.2, 24, 1, false, -Math.PI * 0.47, Math.PI * 0.08), goldTrimMat);
      liveryGoldL.rotation.x = Math.PI / 2;
      liveryGoldL.position.set(0, 1.38, 0.35);

      const cockGlass = new THREE.Mesh(new THREE.SphereGeometry(0.84, 18, 12), glassMat);
      cockGlass.scale.set(0.92, 0.62, 1.56);
      cockGlass.position.set(0, 1.68, 3.02);
      const efisBar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.06), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 1.4 }));
      efisBar.position.set(0, 1.48, 3.45);
      // Multi-Pane Windshield Grid + Flight Crew Inside Executive Jet Cockpit
      for (const mx of [-0.34, 0, 0.34]) {
        const jMul = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.54, 0.045), darkMetal);
        jMul.position.set(mx, 1.76, mx === 0 ? 3.85 : 3.68);
        jMul.rotation.x = -0.86;
        this.chassisVisual.add(jMul);
      }
      for (const px of [-0.28, 0.28]) {
        const crewT = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.18), new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.72 }));
        crewT.position.set(px, 1.42, 2.76);
        const crewH = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: 0.65 }));
        crewH.position.set(px, 1.70, 2.78);
        this.chassisVisual.add(crewT, crewH);
      }
      this.chassisVisual.add(cabin, nose, tailCone, liveryBelt, liveryBeltL, liveryGold, liveryGoldL, cockGlass, efisBar);

      for (const sx of [-1, 1]) {
        for (const wz of [1.4, 0.3, -0.8, -1.9]) {
          const cWin = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10), glassMat);
          cWin.rotation.z = Math.PI / 2;
          cWin.scale.set(1.2, 1.0, 1.3);
          cWin.position.set(sx * 0.84, 1.46, wz);
          this.chassisVisual.add(cWin);
        }
      }

      // Swept Dihedral Jet Wings + Upward Winglets + Nav Beacons
      const wingR = new THREE.Mesh(jg.wingGeoR, jetBodyMat);
      wingR.position.set(0.55, 1.02, 0.25);
      wingR.rotation.z = 0.055;
      wingR.castShadow = true;
      const wingL = new THREE.Mesh(jg.wingGeoL, jetBodyMat);
      wingL.position.set(-0.55, 1.02, 0.25);
      wingL.rotation.z = -0.055;
      wingL.castShadow = true;
      const wlR = new THREE.Mesh(jg.wingletGeo, accentMat);
      wlR.position.set(6.72, 1.36, -1.95);
      wlR.rotation.z = -0.16;
      const wlL = new THREE.Mesh(jg.wingletGeo, accentMat);
      wlL.position.set(-6.72, 1.36, -1.95);
      wlL.rotation.z = 0.16;

      // Swept T-Tail Fin + Swept Tapered Horizontal Tailplane Airfoil
      const vFin = new THREE.Mesh(jg.finGeo, accentMat);
      vFin.position.set(0, 1.72, -3.35);
      const tTail = new THREE.Mesh(jg.tTailGeo, jetBodyMat);
      tTail.position.set(0, 4.08, -4.45);
      this.chassisVisual.add(wingR, wingL, wlR, wlL, vFin, tTail);

      // Rear-Mounted Twin High-Bypass Jet Pods + Spinning Fan Cores!
      this.jetFans = [];
      for (const sx of [-1.22, 1.22]) {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.18, 0.95), jetBodyMat);
        pylon.position.set(sx * 0.72, 1.56, -2.55);
        const pod = new THREE.Mesh(jg.engGeo, jetBodyMat);
        pod.position.set(sx, 1.62, -2.65);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 16), chromeMat);
        rim.position.set(sx, 1.62, -1.72);
        const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.45, 12), darkMetal);
        exh.rotation.x = Math.PI / 2;
        exh.position.set(sx, 1.62, -3.72);
        const fan = new THREE.Group();
        fan.position.set(sx, 1.62, -1.82);
        for (let b = 0; b < 8; b++) {
          const fb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.025), chromeMat);
          fb.position.set(Math.cos((b * Math.PI) / 4) * 0.16, Math.sin((b * Math.PI) / 4) * 0.16, 0);
          fb.rotation.z = (b * Math.PI) / 4;
          fan.add(fb);
        }
        this.jetFans.push(fan);
        this.chassisVisual.add(pylon, pod, rim, exh, fan);
      }

      const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2 }));
      navRed.position.set(-6.75, 1.38, -1.92);
      const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 2.2 }));
      navGreen.position.set(6.75, 1.38, -1.92);
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xfff0c0, emissiveIntensity: 0.9 });
      const noseLamp = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), this.headlightLensMat);
      noseLamp.position.set(0, 0.85, 3.85);
      this.chassisVisual.add(navRed, navGreen, noseLamp);

      // Retractable Tricycle Landing Gear (`this.jetGearGroup`)
      this.jetGearGroup = new THREE.Group();
      for (const [gx, gz] of [[0, 3.2], [-1.35, -0.45], [1.35, -0.45]]) {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.65, 8), chromeMat);
        strut.position.set(gx, 0.48, gz);
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), darkMetal);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(gx, 0.24, gz);
        this.jetGearGroup.add(strut, wheel);
      }
      this.chassisVisual.add(this.jetGearGroup);

      this.driverSeat.set(-0.34, 0.56, 2.35);
      this.passengerSeat.set(0.34, 0.56, 2.35);
      this.radius = 2.9;
    } else if (this.type === 'boat') {
      this.addContactShadow(2.8, 6.2);
      const hullMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.32,
        roughness: 0.16,
        side: THREE.DoubleSide,
      });
      const teakMat = this.makePaintMat(0x7c4f2b, 0.18, 0.56);
      const vinylMat = new THREE.MeshStandardMaterial({ color: 0xece7de, roughness: 0.65, metalness: 0.05 });
      const cushionAccentMat = this.makePaintMat(0x1b4c8a, 0.25, 0.55);
      const glassMat = this.makeGlassMat();

      const hull = new THREE.Mesh(SHARED_BOAT_GEO, hullMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      this.chassisVisual.add(hull);

      // Mahogany Foredeck Inlay & Aft Swim Platform Deck
      const foreInlay = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.85, 4), teakMat);
      foreInlay.scale.set(1.1, 1.0, 0.06);
      foreInlay.rotation.x = Math.PI / 2;
      foreInlay.rotation.y = Math.PI / 4;
      foreInlay.position.set(0, 1.06, 2.02);
      const swimDeck = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.52), teakMat);
      swimDeck.position.set(0, 0.56, -3.14);
      this.chassisVisual.add(foreInlay, swimDeck);

      // 3-Piece Wraparound Sport Glass Windshield + Chrome Pillars
      const fGlassC = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.48, 0.05), glassMat);
      fGlassC.position.set(0, 1.18, 0.88);
      fGlassC.rotation.x = -0.72;
      this.chassisVisual.add(fGlassC);
      for (const sx of [-1, 1]) {
        const sGlass = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.44, 0.92), glassMat);
        sGlass.position.set(sx * 0.82, 1.16, 0.45);
        sGlass.rotation.y = sx * 0.26;
        sGlass.rotation.z = sx * 0.24;
        this.chassisVisual.add(sGlass);
      }

      // Helm Dashboard, Gauges, Steering Wheel & Chrome Throttle Lever
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.42), new THREE.MeshStandardMaterial({ color: 0x1c2128, roughness: 0.55 }));
      dash.position.set(-0.42, 0.86, 0.54);
      const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), new THREE.MeshStandardMaterial({ color: 0x18a0fb, emissive: 0x1478c8, emissiveIntensity: 1.2 }));
      gauge.rotation.x = Math.PI / 2;
      gauge.position.set(-0.34, 0.94, 0.34);
      const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.022, 8, 16), chromeMat);
      helmRim.position.set(-0.44, 0.88, 0.25);
      helmRim.rotation.x = -0.35;
      const throttleArm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 6), chromeMat);
      throttleArm.position.set(-0.08, 0.92, 0.34);
      throttleArm.rotation.x = 0.4;
      this.chassisVisual.add(dash, gauge, helmRim, throttleArm);

      // Twin Captain Bucket Seats + Padded Stern Sun-Lounge Cushion
      for (const sx of [-0.44, 0.44]) {
        const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.46), vinylMat);
        seatBase.position.set(sx, 0.66, -0.32);
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.54, 0.14), vinylMat);
        seatBack.position.set(sx, 0.94, -0.52);
        seatBack.rotation.x = -0.15;
        const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.16), cushionAccentMat);
        bolster.position.set(sx, 1.18, -0.54);
        this.chassisVisual.add(seatBase, seatBack, bolster);
      }
      const aftBench = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.26, 0.66), vinylMat);
      aftBench.position.set(0, 0.72, -1.92);
      const sunPad = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.58), cushionAccentMat);
      sunPad.position.set(0, 0.92, -2.52);
      this.chassisVisual.add(aftBench, sunPad);

      // Stainless Steel Bow Pulpit Rails + Swept Wakeboard Tower Arch
      this.addTube(new THREE.Vector3(-0.74, 1.06, 1.4), new THREE.Vector3(-0.22, 1.24, 2.85), 0.02, chromeMat);
      this.addTube(new THREE.Vector3(0.74, 1.06, 1.4), new THREE.Vector3(0.22, 1.24, 2.85), 0.02, chromeMat);
      this.addTube(new THREE.Vector3(-0.22, 1.24, 2.85), new THREE.Vector3(0.22, 1.24, 2.85), 0.02, chromeMat);
      this.addTube(new THREE.Vector3(-0.92, 0.96, -1.55), new THREE.Vector3(-0.68, 2.02, -1.85), 0.032, chromeMat);
      this.addTube(new THREE.Vector3(0.92, 0.96, -1.55), new THREE.Vector3(0.68, 2.02, -1.85), 0.032, chromeMat);
      this.addTube(new THREE.Vector3(-0.68, 2.02, -1.85), new THREE.Vector3(0.68, 2.02, -1.85), 0.032, chromeMat);

      // Navigation Lights (Port Red, Starboard Green, Anchor Mast White + Bow Spot)
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffe9b5, emissiveIntensity: 0.55 });
      const bowLamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.08), this.headlightLensMat);
      bowLamp.position.set(0, 1.15, 3.06);
      const portRed = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 1.5 }));
      portRed.position.set(-0.56, 1.08, 2.02);
      const stbdGreen = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 1.5 }));
      stbdGreen.position.set(0.56, 1.08, 2.02);
      const anchorLight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), this.headlightLensMat);
      anchorLight.position.set(0, 2.08, -1.85);
      this.chassisVisual.add(bowLamp, portRed, stbdGreen, anchorLight);

      // Sculpted V6 Twin-Tone Outboard Marine Engine + Lower Hydrofoil + 3-Blade Brass Propeller
      const cowlBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.34, 6, 12), this.makePaintMat(0x1b2028, 0.65, 0.18));
      cowlBody.scale.set(0.9, 1.0, 1.18);
      cowlBody.position.set(0, 0.92, -3.32);
      const cowlAccent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.48), this.makePaintMat(0x1d68c4, 0.6, 0.2));
      cowlAccent.position.set(0, 0.98, -3.32);
      const lowerLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.32), darkRubber);
      lowerLeg.position.set(0, 0.46, -3.30);
      this.chassisVisual.add(cowlBody, cowlAccent, lowerLeg);

      const brassMat = this.makePaintMat(0xd6a44e, 0.85, 0.22);
      this.propeller = new THREE.Group();
      this.propeller.position.set(0, 0.22, -3.50);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.03), brassMat);
        blade.rotation.z = (b * Math.PI * 2) / 3;
        this.propeller.add(blade);
      }
      this.chassisVisual.add(this.propeller);

      this.driverSeat.set(-0.44, 0.36, -0.32);
      this.passengerSeat.set(0.44, 0.36, -0.32);
      this.radius = 2.5;
    }
  }

  addHeadlight() {
    // Shared single player headlight managed in main.js (prevents 10x SpotLight shader cost)
  }

  setLOD(visible, castShadows = true) {
    const vis = !!visible;
    if (this._lodVis !== vis) {
      this._lodVis = vis;
      this.group.visible = vis;
    }
    const sh = vis && !!castShadows;
    if (this._lodShadow !== sh) {
      this._lodShadow = sh;
      this.chassisVisual.traverse((obj) => {
        if (obj.isMesh) obj.castShadow = sh;
      });
    }
  }

  getSeatWorldPos(isPassenger = false) {
    const local = isPassenger ? this.passengerSeat : this.driverSeat;
    return local.clone().applyMatrix4(this.group.matrixWorld);
  }

  applyDamage(amount, particleFx, soundEngine) {
    if (this.destroyed) return;
    this.hp = Math.max(0, this.hp - amount);
    if (amount > 6) {
      particleFx.emitCrash(this.group.position.clone().add(new THREE.Vector3(0, 1.0, 0)));
      soundEngine.playCrash(Math.min(1.6, amount / 22));
    }
    if (this.hp <= 0) {
      this.destroyed = true;
      this.respawnTimer = 14;
      particleFx.emitExplosion(this.group.position.clone().add(new THREE.Vector3(0, 1.0, 0)));
      soundEngine.playExplosion();
    }
  }

  update(dt, input, map, isNight, particleFx, soundEngine, isControlled = false) {
    if (this.destroyed) {
      this.respawnTimer -= dt;
      this.smokeTimer += dt;
      if (this.smokeTimer > 0.25) {
        this.smokeTimer = 0;
        this._tmp.copy(this.group.position).setY(this.group.position.y + 0.9);
        particleFx.emit(this._tmp, 0x262626, 2, 1.5, 0.9, 1.4, 2.0);
      }
      if (this.respawnTimer <= 0) {
        this.destroyed = false;
        this.hp = 100;
        this.speed = 0;
        this.vy = 0;
        this.group.position.copy(this.spawnPos);
        this.group.rotation.set(0, this.spawnYaw, 0);
        this.chassisVisual.rotation.set(0, 0, 0);
      }
      return;
    }

    if (this.hp < 40) {
      this.smokeTimer += dt;
      if (this.smokeTimer > 0.16) {
        this.smokeTimer = 0;
        this._tmp.copy(this.group.position).setY(this.group.position.y + 1.0);
        particleFx.emit(this._tmp, this.hp < 20 ? 0xff5a1f : 0x55585c, 2, 1.8, 0.65, 1.0, 2.4);
      }
    }

    const lightsOn = isNight && (this.driver !== null || isControlled);
    if (this.headlightLensMat) this.headlightLensMat.emissiveIntensity = lightsOn ? 2.6 : 0.25;
    if (this.taillightLensMat) {
      const brakingOrRev = isControlled && (input.brake || input.backward);
      this.taillightLensMat.emissiveIntensity = brakingOrRev ? 3.2 : lightsOn ? 1.4 : 0.35;
    }

    if (this.type === 'police' && this.sirenRed && this.sirenBlue) {
      if (this.sirenOn) {
        const flash = Math.sin(performance.now() * 0.018) > 0;
        this.sirenRed.material.emissiveIntensity = flash ? 3.4 : 0.0;
        this.sirenBlue.material.emissiveIntensity = flash ? 0.0 : 3.4;
      } else {
        this.sirenRed.material.emissiveIntensity = 0;
        this.sirenBlue.material.emissiveIntensity = 0;
      }
    }

    this.audioFlags.braking = false;
    this.audioFlags.turning = false;
    this.audioFlags.airborne = false;
    this.audioFlags.climbing = false;
    this.audioFlags.waterStalled = false;

    const throttle = isControlled ? (input.forward ? 1 : input.backward ? -1 : 0) : 0;
    const steer = isControlled ? (input.left ? 1 : input.right ? -1 : 0) : 0;
    const brake = isControlled && input.brake;

    if (this.type === 'heli') {
      const occupied = this.driver !== null || isControlled || this.remoteControlled;
      const targetRpm = occupied ? 1.0 : 0.0;
      this.rotorRpm = THREE.MathUtils.lerp(this.rotorRpm, targetRpm, 1 - Math.exp(-(occupied ? 1.4 : 0.45) * dt));
      const spinSpd = 0.6 + this.rotorRpm * 34;
      if (this.mainRotor && (this.rotorRpm > 0.02 || occupied)) this.mainRotor.rotation.y += dt * spinSpd;
      if (this.tailRotor && (this.rotorRpm > 0.02 || occupied)) this.tailRotor.rotation.x += dt * (spinSpd * 1.15);
      if (this.rotorDiscMat) {
        this.rotorDiscMat.opacity = this.rotorRpm > 0.45 ? Math.min(0.24, (this.rotorRpm - 0.45) * 0.42) : 0.0;
      }
      if (this.rotorArms) {
        const coneAng = -0.025 + this.rotorRpm * 0.058;
        for (const arm of this.rotorArms) arm.rotation.z = coneAng;
      }
      if (this.heliBeacon) {
        const pulse = Math.sin(performance.now() * 0.011) > 0.45;
        this.heliBeacon.material.emissiveIntensity = (occupied || this.rotorRpm > 0.2) && pulse ? 3.8 : 0.25;
      }
      if (this.heliSearchCone) {
        this.heliSearchCone.visible = occupied && (isNight || this.group.position.y > 4);
      }

      if (this.remoteControlled && !isControlled) {
        this.vy = 0;
        return;
      }

      const groundH = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);

      if (isControlled) {
        const ascend = input.up ? 1 : input.down ? -1 : 0;
        let targetVy = ascend > 0 ? 16 : ascend < 0 ? -12 : 0;
        // Pressing forward (W) while resting on ground gives automatic hover takeoff lift
        if (ascend === 0 && throttle !== 0 && this.group.position.y < groundH + 2.4) {
          targetVy = 6.5;
        }
        this.vy = THREE.MathUtils.lerp(this.vy, targetVy, 1 - Math.exp(-6.5 * dt));
        this.group.rotation.y += steer * 2.15 * dt;
        this.speed = THREE.MathUtils.lerp(this.speed, throttle * 30, 1 - Math.exp(-3.4 * dt));

        const tiltDamp = 1 - Math.exp(-5.5 * dt);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, (this.speed / 30) * 0.24, tiltDamp);
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, -steer * 0.24, tiltDamp);
        this.audioFlags.climbing = targetVy > 1;
        this.audioFlags.turning = Math.abs(steer) > 0.2;
      } else {
        this.vy -= 9.8 * dt;
        this.speed *= Math.pow(0.94, dt * 60);
        const tiltDamp = 1 - Math.exp(-5 * dt);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, tiltDamp);
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, 0, tiltDamp);
      }

      this.group.rotation.order = 'YXZ';
      const fwd = this._fwd.set(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
      const hAirborne = this.group.position.y > groundH + 1.8;
      // Wide predictive mountain terrain cushion (glides cleanly OVER hills without sticking to steep walls!)
      if (isControlled && Math.abs(this.speed) > 3) {
        const m1 = map.getMountainHeight(this.group.position.x + fwd.x * 8, this.group.position.z + fwd.z * 8);
        const m2 = map.getMountainHeight(this.group.position.x + fwd.x * 20, this.group.position.z + fwd.z * 20);
        const m3 = map.getMountainHeight(this.group.position.x + fwd.x * 34, this.group.position.z + fwd.z * 34);
        const mPeak = Math.max(m1, m2, m3);
        const clearance = this.group.position.y - mPeak;
        if (mPeak > 1.5 && clearance < 12.0) {
          const climbLift = THREE.MathUtils.clamp((12.0 - clearance) * 1.9, 5.0, 26.0);
          this.vy = THREE.MathUtils.lerp(this.vy, Math.max(this.vy, climbLift), 1 - Math.exp(-6.5 * dt));
        }
      }
      const subSteps = Math.max(1, Math.ceil((Math.abs(this.speed) * dt + Math.abs(this.vy) * dt) / 0.85));
      const subDt = dt / subSteps;
      let collidedSlope = false;
      for (let st = 0; st < subSteps; st++) {
        this.group.position.addScaledVector(fwd, this.speed * subDt);
        this.group.position.y += this.vy * subDt;
        this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -760, 760);
        this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -560, 560);
        const preX = this.group.position.x;
        const preZ = this.group.position.z;
        const mtnPre = map.getMountainHeight(this.group.position.x, this.group.position.z);
        map.resolveHorizontalCollision(this.group.position, this.radius * 0.88, this.group.position.y, hAirborne || mtnPre > 1.5);
        if (mtnPre < 2.0 && Math.hypot(this.group.position.x - preX, this.group.position.z - preZ) > 0.06) {
          collidedSlope = true;
        }
        const mtnHere = map.getMountainHeight(this.group.position.x, this.group.position.z);
        const surfHere = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
        const hardFloor = Math.max(surfHere, mtnHere);
        if (this.group.position.y < hardFloor) {
          if (mtnHere < 2.0 && this.vy < -10) this.applyDamage(Math.abs(this.vy) * 2.5, particleFx, soundEngine);
          else if (mtnHere < 2.0 && isControlled && this.vy < -2.4) soundEngine.playLandingThud(Math.min(1.4, Math.abs(this.vy) / 6));
          if (isControlled && this.group.position.z < -216 && hardFloor <= 4.3 && this.vy < -2) {
            soundEngine.playSplash();
          }
          if (mtnHere > 2.0) {
            this.group.position.y = hardFloor + 0.35;
            this.vy = Math.max(this.vy, 10.5);
            this.speed *= 0.985;
          } else {
            this.group.position.y = hardFloor;
            if (this.vy < 0) this.vy = 0;
          }
        }
      }
      if (collidedSlope) this.speed *= 0.65;

      const postGroundH = Math.max(
        map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y),
        map.getMountainHeight(this.group.position.x, this.group.position.z)
      );
      this.audioFlags.airborne = this.group.position.y > postGroundH + 0.4;
      if (isControlled && this.rotorRpm > 0.65 && this.group.position.y < postGroundH + 3.4) {
        this.dustTimer += dt;
        if (this.dustTimer > 0.14) {
          this.dustTimer = 0;
          particleFx.emitRoadDust(this._tmp.set(this.group.position.x + (Math.random() - 0.5) * 2.5, postGroundH + 0.15, this.group.position.z + (Math.random() - 0.5) * 2.5));
        }
      }
      this.group.position.y = Math.min(200, Math.max(postGroundH, this.group.position.y));
    } else if (this.type === 'plane' || this.type === 'jet') {
      const isJet = this.type === 'jet';
      const occupied = this.driver !== null || isControlled || this.remoteControlled;
      if (this.propeller) this.propeller.rotation.z += dt * (occupied ? 30 + Math.abs(this.speed) : 0);
      if (this.propDiscMat) this.propDiscMat.opacity = occupied ? 0.20 : 0.0;
      if (this.jetFans && this.jetFans.length) {
        const fanSpd = occupied ? 44 + Math.abs(this.speed) * 0.8 : 0;
        for (const jf of this.jetFans) jf.rotation.z += dt * fanSpd;
      }

      if (this.remoteControlled && !isControlled) {
        this.vy = 0;
        return;
      }

      this.group.rotation.order = 'YXZ';
      const groundH = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
      const maxAirSpd = isJet ? 76 : 56;
      const minRotSpd = isJet ? 22 : 15;
      const cruiseStallSpd = isJet ? 34 : 26;

      if (isControlled) {
        if (throttle > 0) this.speed = Math.min(maxAirSpd, this.speed + (isJet ? 28 : 22) * dt);
        else if (throttle < 0) this.speed = Math.max(-4, this.speed - 26 * dt);
        else this.speed *= Math.pow(0.995, dt * 60);

        this.group.rotation.y += steer * (this.speed > 4 ? (isJet ? 1.25 : 1.35) : 0.45) * dt;
        const airborne = this.group.position.y > groundH + 0.3;

        if (this.speed > minRotSpd && input.up) {
          this.vy = THREE.MathUtils.lerp(this.vy, isJet ? 20 : 16, 1 - Math.exp(-5 * dt));
        } else if (airborne && input.down) {
          this.vy = THREE.MathUtils.lerp(this.vy, isJet ? -18 : -15, 1 - Math.exp(-5 * dt));
        } else if (airborne) {
          const lift = this.speed >= cruiseStallSpd ? 0.15 : (this.speed - cruiseStallSpd) * 0.35;
          this.vy = THREE.MathUtils.lerp(this.vy, lift, 1 - Math.exp(-2.2 * dt));
        } else {
          this.vy = 0;
        }

        const bankDamp = 1 - Math.exp(-5 * dt);
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, airborne ? -steer * (isJet ? 0.44 : 0.38) : 0, bankDamp);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, airborne ? -this.vy * 0.026 : 0, bankDamp);
        this.audioFlags.airborne = airborne;
        this.audioFlags.climbing = input.up && this.speed > minRotSpd;
      } else {
        this.speed *= Math.pow(0.96, dt * 60);
        this.vy -= 9.8 * dt;
        const levelDamp = 1 - Math.exp(-5 * dt);
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, 0, levelDamp);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, levelDamp);
      }

      if (this.jetGearGroup) {
        const gTarget = this.group.position.y > groundH + 2.8 ? 0 : 1;
        this.gearDeploy = THREE.MathUtils.lerp(this.gearDeploy, gTarget, 1 - Math.exp(-3.5 * dt));
        this.jetGearGroup.visible = this.gearDeploy > 0.05;
        this.jetGearGroup.scale.y = Math.max(0.05, this.gearDeploy);
      }

      const fwd = this._fwd.set(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
      const pAirborne = this.group.position.y > groundH + 1.8;
      // Wide 46m radar terrain-following updraft: planes NEVER slam into cliff walls or get pinned for seconds!
      if (isControlled && this.speed > 10) {
        const m10 = map.getMountainHeight(this.group.position.x + fwd.x * 12, this.group.position.z + fwd.z * 12);
        const m24 = map.getMountainHeight(this.group.position.x + fwd.x * 26, this.group.position.z + fwd.z * 26);
        const m42 = map.getMountainHeight(this.group.position.x + fwd.x * 44, this.group.position.z + fwd.z * 44);
        const mAheadMax = Math.max(m10, m24, m42);
        const clearance = this.group.position.y - mAheadMax;
        if (mAheadMax > 1.5 && clearance < 14.0) {
          const climbLift = THREE.MathUtils.clamp((14.0 - clearance) * 2.2, 6.0, isJet ? 38 : 28);
          this.vy = THREE.MathUtils.lerp(this.vy, Math.max(this.vy, climbLift), 1 - Math.exp(-7.5 * dt));
        }
      }
      const subSteps = Math.max(1, Math.ceil((Math.abs(this.speed) * dt + Math.abs(this.vy) * dt) / 0.85));
      const subDt = dt / subSteps;
      let hitWall = false;
      for (let st = 0; st < subSteps; st++) {
        this.group.position.addScaledVector(fwd, this.speed * subDt);
        this.group.position.y += this.vy * subDt;
        this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -760, 760);
        this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -560, 560);
        const preX = this.group.position.x;
        const preZ = this.group.position.z;
        const mtnPre = map.getMountainHeight(this.group.position.x, this.group.position.z);
        map.resolveHorizontalCollision(this.group.position, this.radius * 0.90, this.group.position.y, pAirborne || mtnPre > 1.5);
        if (mtnPre < 2.0 && Math.hypot(this.group.position.x - preX, this.group.position.z - preZ) > 0.05) {
          hitWall = true;
        }
        const mtnHere = map.getMountainHeight(this.group.position.x, this.group.position.z);
        const surfHere = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
        const hardFloor = Math.max(surfHere, mtnHere);
        if (this.group.position.y < hardFloor) {
          if (mtnHere < 2.0 && this.vy < -11) this.applyDamage(Math.abs(this.vy) * 3, particleFx, soundEngine);
          else if (mtnHere < 2.0 && isControlled && this.vy < -2.2) soundEngine.playLandingThud(Math.min(1.4, Math.abs(this.vy) / 6));
          if (isControlled && this.group.position.z < -216 && hardFloor <= 4.3 && this.vy < -2) {
            soundEngine.playSplash();
          }
          if (mtnHere > 2.0) {
            // Instant smooth surf-lift over terrain ridge (never gets stuck pushing backward on mountain!)
            this.group.position.y = hardFloor + 0.45;
            this.vy = Math.max(this.vy, isJet ? 18 : 14);
            this.speed *= 0.985;
          } else {
            this.group.position.y = hardFloor;
            if (this.vy < 0) this.vy = 0;
          }
        }
      }
      if (hitWall && Math.abs(this.speed) > 10) {
        this.applyDamage(Math.abs(this.speed) * 0.85, particleFx, soundEngine);
        this.speed *= 0.48;
      }
      // Subtle wingtip contrail puffs when banking hard at altitude!
      if (isControlled && this.speed > 42 && this.group.position.y > 26 && Math.abs(this.group.rotation.z) > 0.16 && Math.random() < dt * 12) {
        const wingX = Math.cos(this.group.rotation.y) * (isJet ? 5.8 : 4.8);
        const wingZ = -Math.sin(this.group.rotation.y) * (isJet ? 5.8 : 4.8);
        particleFx.emit(this._tmp.set(this.group.position.x + wingX, this.group.position.y + 1.4, this.group.position.z + wingZ), 0xf4f8fc, 1, 0.25, 0.1, 0.45, 0.6);
        particleFx.emit(this._tmp.set(this.group.position.x - wingX, this.group.position.y + 1.4, this.group.position.z - wingZ), 0xf4f8fc, 1, 0.25, 0.1, 0.45, 0.6);
      }
      this.group.position.y = Math.min(220, Math.max(map.getMountainHeight(this.group.position.x, this.group.position.z), this.group.position.y));
    } else if (this.type === 'boat') {
      const occupied = this.driver !== null || isControlled || this.remoteControlled;
      if (this.propeller) this.propeller.rotation.z += dt * (occupied ? 18 + Math.abs(this.speed) * 2.2 : 0);

      if (this.remoteControlled && !isControlled) {
        this.group.position.y = 14.5 + Math.sin(performance.now() * 0.0028) * 0.07;
        return;
      }

      if (isControlled) {
        if (brake) this.speed = THREE.MathUtils.lerp(this.speed, 0, 1 - Math.exp(-4.5 * dt));
        else if (throttle > 0) this.speed = Math.min(24, this.speed + 14 * dt);
        else if (throttle < 0) this.speed = Math.max(-7, this.speed - 12 * dt);
        else this.speed *= Math.pow(0.978, dt * 60);

        const turnFactor = 0.45 + Math.min(0.65, Math.abs(this.speed) / 8);
        this.group.rotation.y += steer * 1.65 * turnFactor * (this.speed >= 0 ? 1 : -1) * dt;
        const leanDamp = 1 - Math.exp(-6 * dt);
        this.chassisVisual.rotation.z = THREE.MathUtils.lerp(this.chassisVisual.rotation.z, -steer * Math.min(1, Math.abs(this.speed) / 14) * 0.14, leanDamp);
        this.chassisVisual.rotation.x = THREE.MathUtils.lerp(this.chassisVisual.rotation.x, -throttle * 0.06, leanDamp);
      } else {
        this.speed *= Math.pow(0.94, dt * 60);
        this.chassisVisual.rotation.z = THREE.MathUtils.lerp(this.chassisVisual.rotation.z, 0, 1 - Math.exp(-5 * dt));
        this.chassisVisual.rotation.x = THREE.MathUtils.lerp(this.chassisVisual.rotation.x, 0, 1 - Math.exp(-5 * dt));
      }

      const fwd = this._fwd.set(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
      const nextX = THREE.MathUtils.clamp(this.group.position.x + fwd.x * this.speed * dt, -460, 460);
      const nextZ = THREE.MathUtils.clamp(this.group.position.z + fwd.z * this.speed * dt, -720, -224.5);

      // Keep Boat smoothly inside Reservoir water (avoid Dam wall, West Abutment Marina Jetty & Mountain shoreline!)
      const jettyHit = nextX >= -151.8 && nextX <= -124.2 && nextZ >= -244.0 && nextZ <= -222.0;
      const shoreHeight = map.getMountainHeight(nextX, nextZ);
      if (shoreHeight < 13.6 && !jettyHit && nextZ <= -224.5) {
        this.group.position.x = nextX;
        this.group.position.z = nextZ;
      } else {
        if (Math.abs(this.speed) > 6) {
          soundEngine.playSplash();
        }
        this.speed *= -0.3;
      }

      this.group.position.y = 14.5 + Math.sin(performance.now() * 0.0028 + this.spawnPos.x) * 0.07;
      if (isControlled && Math.abs(this.speed) > 3.5) {
        this.dustTimer += dt;
        if (this.dustTimer > 0.065) {
          this.dustTimer = 0;
          const stern = this.group.position.clone().addScaledVector(fwd, -2.6);
          stern.y = 14.55;
          particleFx.emitWaterSpray(stern);
        }
      }
    } else {
      if (this.remoteControlled && !isControlled) {
        for (const w of this.wheels) w.rotation.x += this.speed * dt * 2.1;
        return;
      }
      const specs = {
        cycle: { maxFwd: 12, maxRev: -4, accel: 11, turn: 2.5, drag: 0.975 },
        bike: { maxFwd: 28, maxRev: -5, accel: 20, turn: 2.25, drag: 0.985 },
        car: { maxFwd: 34, maxRev: -10, accel: 18, turn: 1.85, drag: 0.988 },
        suv: { maxFwd: 32, maxRev: -10, accel: 19, turn: 1.8, drag: 0.988 },
        police: { maxFwd: 36, maxRev: -11, accel: 21, turn: 1.95, drag: 0.988 },
      }[this.type];

      if (isControlled) {
        if (brake) {
          this.speed = THREE.MathUtils.lerp(this.speed, 0, 1 - Math.exp(-6.5 * dt));
        } else if (throttle > 0) {
          this.speed = Math.min(specs.maxFwd, this.speed + specs.accel * dt);
        } else if (throttle < 0) {
          this.speed = Math.max(specs.maxRev, this.speed - specs.accel * 1.15 * dt);
        } else {
          this.speed *= Math.pow(specs.drag, dt * 60);
        }

        const speedSign = this.speed >= 0 ? 1 : -1;
        const turnFactor = Math.min(1, Math.abs(this.speed) / 4.5);
        this.group.rotation.y += steer * specs.turn * turnFactor * speedSign * dt;
        this.audioFlags.braking = !!brake && Math.abs(this.speed) > 4;
        this.audioFlags.turning = Math.abs(steer) > 0.2 && Math.abs(this.speed) > 12;

        if (this.type === 'cycle' || this.type === 'bike') {
          const leanDamp = 1 - Math.exp(-8 * dt);
          this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, -steer * turnFactor * 0.22, leanDamp);
        }
      } else {
        this.speed *= Math.pow(0.92, dt * 60);
        if (this.type === 'cycle' || this.type === 'bike') {
          this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, 0, 1 - Math.exp(-7 * dt));
        }
      }

      // Smoothly filtered suspension tilt (zero dt-spike shaking!)
      const rawAccel = THREE.MathUtils.clamp((this.speed - this.prevSpeed) / Math.max(dt, 0.008), -18, 18);
      this.prevSpeed = this.speed;
      this.smoothAccel = THREE.MathUtils.lerp(this.smoothAccel, rawAccel, 1 - Math.exp(-8 * dt));
      if (this.type === 'car' || this.type === 'police' || this.type === 'suv') {
        const suspDamp = 1 - Math.exp(-9 * dt);
        const targetPitch = -this.smoothAccel * 0.0018;
        const targetRoll = -steer * Math.min(1, Math.abs(this.speed) / 14) * 0.038;
        this.chassisVisual.rotation.x = THREE.MathUtils.lerp(this.chassisVisual.rotation.x, targetPitch, suspDamp);
        this.chassisVisual.rotation.z = THREE.MathUtils.lerp(this.chassisVisual.rotation.z, targetRoll, suspDamp);
      }

      const fwd = this._fwd.set(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
      const moveDist = Math.abs(this.speed * dt);
      const steps = Math.max(1, Math.min(6, Math.ceil(moveDist / 0.55)));
      const stepDelta = (this.speed * dt) / steps;
      let hitWall = false;

      for (let s = 0; s < steps; s++) {
        const preX = this.group.position.x;
        const preZ = this.group.position.z;
        const candX = this.group.position.x + fwd.x * stepDelta;
        const candZ = this.group.position.z + fwd.z * stepDelta;
        const waterAtCand = map.getWaterLevel ? map.getWaterLevel(candX, candZ, this.group.position.y) : null;
        if (waterAtCand !== null && this.group.position.y <= waterAtCand + 0.35) {
          this.speed = 0;
          this.audioFlags.waterStalled = true;
          soundEngine.playSplash();
          hitWall = true;
          break;
        }
        this.group.position.x = THREE.MathUtils.clamp(candX, -520, 520);
        this.group.position.z = THREE.MathUtils.clamp(candZ, -213, 430);

        const beforeColX = this.group.position.x;
        const beforeColZ = this.group.position.z;
        const wallRad = Math.min(0.86, this.halfW || this.radius);
        map.resolveHorizontalCollision(this.group.position, wallRad, this.group.position.y);
        if (map.train && map.train.resolveSolidTrainCollision(this.group.position, Math.min(1.05, this.halfW + 0.15), this.group.position.y, false)) {
          hitWall = true;
        }
        if ((this.halfL || 0) >= 1.8) {
          const probeOffset = (this.halfL || 2.15) * 0.54;
          const probeRad = Math.min(0.86, (this.halfW || 0.90) * 0.88);
          for (const offset of [probeOffset, -probeOffset]) {
            const px = this.group.position.x + fwd.x * offset;
            const pz = this.group.position.z + fwd.z * offset;
            const probeY = Math.max(this.group.position.y, map.getSurfaceHeight(px, pz, this.group.position.y));
            const probe = this._tmp.set(px, probeY, pz);
            map.resolveHorizontalCollision(probe, probeRad, probeY);
            this.group.position.x += probe.x - px;
            this.group.position.z += probe.z - pz;
          }
        }
        const candY = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
        if (candY > this.group.position.y + 1.15 && !map.isOnDrivableSurface(this.group.position.x, this.group.position.z)) {
          this.group.position.x = preX;
          this.group.position.z = preZ;
          hitWall = true;
          break;
        }
        if (Math.hypot(this.group.position.x - beforeColX, this.group.position.z - beforeColZ) > 0.02) {
          hitWall = true;
        }
      }

      if (isControlled && Math.abs(this.speed) > 9 && (brake || Math.abs(steer) > 0.5)) {
        this.dustTimer += dt;
        if (this.dustTimer > 0.08) {
          this.dustTimer = 0;
          const rearPos = this.group.position.clone().addScaledVector(fwd, -1.2);
          rearPos.y += 0.15;
          particleFx.emitRoadDust(rearPos);
        }
      }

      if (hitWall) {
        if (Math.abs(this.speed) > 6.5) {
          this.applyDamage(Math.abs(this.speed) * 1.4, particleFx, soundEngine);
          this.speed *= -0.28;
        } else {
          this.speed = 0;
        }
      }

      const curWater = map.getWaterLevel ? map.getWaterLevel(this.group.position.x, this.group.position.z, this.group.position.y) : null;
      if (curWater !== null && this.group.position.y <= curWater + 0.35) {
        this.speed = 0;
        this.audioFlags.waterStalled = true;
      }

      const targetY = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
      if (targetY >= this.group.position.y - 0.55 && targetY <= this.group.position.y + 0.85) {
        this.group.position.y = targetY;
      } else {
        this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, targetY, 1 - Math.exp(-16 * dt));
      }

      const aheadY = map.getSurfaceHeight(
        this.group.position.x + fwd.x * 1.5,
        this.group.position.z + fwd.z * 1.5,
        this.group.position.y
      );
      const slope = Math.atan2(targetY - aheadY, 1.5);
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, slope * 0.9, 1 - Math.exp(-10 * dt));

      for (const w of this.wheels) {
        w.rotation.x += this.speed * dt * 2.1;
      }
    }
  }
}
