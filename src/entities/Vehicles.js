import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStaticSubtree, getCachedMaterial } from '../world/PBRMaps.js';
import { buildF1HeroCar, resolveF1LiveryKey, getF1FlameSharedAssets, attachF1ExhaustFlame } from './f1HeroAssets.js';
import { buildFighterJetVisual } from './FighterJetSystem.js';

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
export const VEHICLE_SHADOW_GEO = new THREE.PlaneGeometry(1, 1);
VEHICLE_SHADOW_GEO.rotateX(-Math.PI / 2);
export const VEHICLE_SHADOW_MAT = new THREE.MeshBasicMaterial({
  map: VEHICLE_SHADOW_TEX,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
});
const PAINT_MAT_CACHE = new Map();

function makeWakeFoamTex() {
  const sz = 96;
  const data = new Uint8Array(sz * sz * 4);
  const hash = (ix, iy) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const vnoise = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    return (hash(ix, iy) * (1 - ux) + hash(ix + 1, iy) * ux) * (1 - uy)
      + (hash(ix, iy + 1) * (1 - ux) + hash(ix + 1, iy + 1) * ux) * uy;
  };
  for (let py = 0; py < sz; py++) {
    const ny = (py / (sz - 1)) * 2 - 1;
    for (let px = 0; px < sz; px++) {
      const nx = (px / (sz - 1)) * 2 - 1;
      const dist = Math.hypot(nx * 1.15, ny * 0.88);
      const radial = Math.max(0, 1 - dist);
      // Stretched streaky cellular foam lace with perforated bubbles
      const n1 = vnoise(px * 0.14, py * 0.08);
      const n2 = vnoise(px * 0.31 + 11.4, py * 0.19 + 3.7);
      const lace = Math.max(0, n1 * 0.62 + n2 * 0.38 - 0.36) * 2.2;
      const bubbleHoles = Math.min(1, vnoise(px * 0.45, py * 0.45) * 1.55);
      const alpha = Math.min(1, Math.pow(radial, 1.45) * lace * bubbleHoles);
      const idx = (py * sz + px) * 4;
      data[idx] = 244;
      data[idx + 1] = 251;
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function makeTeakDeckTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#7b4d29';
  ctx.fillRect(0, 0, 128, 128);
  const plankCount = 8;
  const plankW = 128 / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const shade = (i % 3 === 0) ? '#84542d' : (i % 3 === 1) ? '#734725' : '#8c5a32';
    ctx.fillStyle = shade;
    ctx.fillRect(i * plankW + 1, 0, plankW - 2, 128);
    ctx.fillStyle = '#25180f';
    ctx.fillRect(i * plankW, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFiberglassNormalTex() {
  const sz = 64;
  const data = new Uint8Array(sz * sz * 4);
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const idx = (y * sz + x) * 4;
      const w1 = Math.sin((x + y) * 0.785) * 8;
      const w2 = Math.cos((x - y) * 0.785) * 8;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + w1)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + w2)));
      data[idx + 2] = 254;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 24);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const WAKE_FOAM_TEX = makeWakeFoamTex();
const BOAT_TEAK_TEX = makeTeakDeckTex();
const BOAT_GELCOAT_NORM = makeFiberglassNormalTex();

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

let POLICE_ASSETS_CACHE = null;
function getPoliceVisualAssets() {
  if (POLICE_ASSETS_CACHE) return POLICE_ASSETS_CACHE;
  const makeTex = (w, h, fn, srgb = true) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  const makePlateMat = (num) => {
    const map = makeTex(256, 64, (ctx, w, h) => {
      ctx.fillStyle = '#f1f5f9';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(4, 4, 28, h - 8);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('IND', 7, 42);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(num, 40, 42);
    });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.15 });
  };

  const doorLiveryTex = makeTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#182b49';
    ctx.fillRect(0, 0, w, h);
    // Red-gold diagonal chevron
    ctx.fillStyle = '#b91c1c';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(75, 0); ctx.lineTo(35, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#eab308';
    ctx.beginPath(); ctx.moveTo(75, 0); ctx.lineTo(95, 0); ctx.lineTo(55, h); ctx.lineTo(35, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText('JHARKHAND POLICE', 105, 58);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('DIAL 112 • CHANDIL HQ', 110, 98);
  });

  const vanPanelTex = makeTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#16263f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(10,16,28,0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.beginPath(); ctx.moveTo(w / 2, 8); ctx.lineTo(w / 2, h - 8); ctx.stroke();
    // Rivet dots
    ctx.fillStyle = 'rgba(203,213,225,0.45)';
    for (let rx = 20; rx < w - 16; rx += 36) {
      ctx.fillRect(rx, 16, 4, 4);
      ctx.fillRect(rx, h - 22, 4, 4);
    }
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 178, w, 24);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText('POLICE • RAPID ACTION', 28, 128);
  });

  const heliLiveryTex = makeTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#102038';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 92, w, 16);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 108, w, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 54px sans-serif';
    ctx.fillText('POLICE', 28, 66);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('JH-CP-01', 278, 64);
  });

  const flareTex = makeTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  POLICE_ASSETS_CACHE = {
    plates: [makePlateMat('JH 05 CP 0101'), makePlateMat('JH 05 CP 0102'), makePlateMat('JH 05 CP 0103')],
    doorLiveryMat: new THREE.MeshStandardMaterial({ map: doorLiveryTex, roughness: 0.32, metalness: 0.25 }),
    vanPanelMat: new THREE.MeshStandardMaterial({ map: vanPanelTex, roughness: 0.48, metalness: 0.32 }),
    heliLiveryMat: new THREE.MeshStandardMaterial({ map: heliLiveryTex, roughness: 0.36, metalness: 0.22 }),
    redFlareMat: new THREE.SpriteMaterial({ map: flareTex, color: 0xff3333, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }),
    blueFlareMat: new THREE.SpriteMaterial({ map: flareTex, color: 0x3b82f6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }),
  };
  return POLICE_ASSETS_CACHE;
}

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
      tPos.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    }
  }
  // Cap both ends of tailboom so no hollow hole is ever visible
  for (const [ring, st, flip] of [[tRings[0], tailStations[0], true], [tRings[tRings.length - 1], tailStations[tailStations.length - 1], false]]) {
    for (let k = 0; k < tSegs; k++) {
      const kn = (k + 1) % tSegs;
      const a = ring[k], c = ring[kn];
      if (flip) tPos.push(0, st.cy, st.z, a[0], a[1], a[2], c[0], c[1], c[2]);
      else tPos.push(0, st.cy, st.z, c[0], c[1], c[2], a[0], a[1], a[2]);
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
  // Cap aft hull collar (z = -2.18) so tailboom junction is 100% solid
  const aftRing = rings[0];
  const aftSt = stations[0];
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    const a = aftRing[k], c = aftRing[kn];
    positions.push(0, aftSt.cy, aftSt.z, a[0], a[1], a[2], c[0], c[1], c[2]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export function createSedanGeometry() {
  // Lower sculpted body beltline with true semicircular wheel-arch cutouts (hollow glazed cabin sits cleanly above!)
  const s = new THREE.Shape();
  s.moveTo(-2.14, 0.39);
  s.lineTo(-1.79, 0.39);
  s.absarc(-1.32, 0.39, 0.47, Math.PI, 0, true);
  s.lineTo(0.85, 0.39);
  s.absarc(1.32, 0.39, 0.47, Math.PI, 0, true);
  s.lineTo(2.14, 0.39);
  s.lineTo(2.18, 0.72);
  s.lineTo(1.98, 0.89);
  s.lineTo(0.96, 0.99);
  s.lineTo(-1.42, 0.99);
  s.lineTo(-2.06, 0.94);
  s.lineTo(-2.14, 0.66);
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
  // Lower sculpted SUV beltline with genuine front & rear semicircular wheel-arch cutouts
  const s = new THREE.Shape();
  s.moveTo(-2.16, 0.41);
  s.lineTo(-1.80, 0.41);
  s.absarc(-1.32, 0.39, 0.48, Math.PI, 0, true);
  s.lineTo(0.84, 0.41);
  s.absarc(1.32, 0.39, 0.48, Math.PI, 0, true);
  s.lineTo(2.18, 0.41);
  s.lineTo(2.22, 0.84);
  s.lineTo(2.04, 1.03);
  s.lineTo(0.98, 1.09);
  s.lineTo(-2.04, 1.09);
  s.lineTo(-2.16, 0.68);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.80,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -0.90);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildVehiclePbrMaps() {
  const bSize = 128;
  const bNormData = new Uint8Array(bSize * bSize * 4);
  const bRoughData = new Uint8Array(bSize * bSize * 4);
  const discNormData = new Uint8Array(bSize * bSize * 4);
  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const idx = (y * bSize + x) * 4;
      // Anisotropic hairline brushed metal streak along u
      const streak = Math.sin(v * Math.PI * 2 * 44 + Math.sin(u * Math.PI * 4) * 0.4) * 0.5
        + Math.sin(v * Math.PI * 2 * 92 + u * Math.PI * 2) * 0.35
        + (Math.sin((u * 127.1 + v * 311.7)) * 43758.5453 % 1) * 0.15;
      const ny = Math.max(85, Math.min(170, Math.round(128 + streak * 26)));
      const nx = Math.max(115, Math.min(141, Math.round(128 + Math.cos(u * Math.PI * 16) * 6)));
      bNormData[idx] = nx;
      bNormData[idx + 1] = ny;
      bNormData[idx + 2] = 250;
      bNormData[idx + 3] = 255;

      const rByte = Math.max(28, Math.min(82, Math.round(48 + Math.abs(streak) * 24)));
      bRoughData[idx] = rByte;
      bRoughData[idx + 1] = rByte;
      bRoughData[idx + 2] = rByte;
      bRoughData[idx + 3] = 255;

      // Radial ventilated brake disc lathe rings + cross-drilled dimples
      const du = u - 0.5;
      const dv = v - 0.5;
      const rDist = Math.hypot(du, dv) * 2.0;
      const ang = Math.atan2(dv, du);
      const lathe = Math.sin(rDist * Math.PI * 36) * 0.4;
      const spokeAng = ((ang + Math.PI) * 10) % (Math.PI * 2);
      const hole = rDist > 0.48 && rDist < 0.88 && Math.abs(spokeAng - Math.PI) < 0.25 && Math.abs((rDist * 10) % 1 - 0.5) < 0.14;
      const dSlope = hole ? -0.8 : lathe;
      discNormData[idx] = Math.max(60, Math.min(196, Math.round(128 + dSlope * Math.cos(ang) * 38)));
      discNormData[idx + 1] = Math.max(60, Math.min(196, Math.round(128 + dSlope * Math.sin(ang) * 38)));
      discNormData[idx + 2] = 248;
      discNormData[idx + 3] = 255;
    }
  }
  const makeTex = (data, size, repX = 2, repY = 2) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };

  // Vulcanized tyre tread normal & matte roughness map (chevron + circumferential channels)
  const tNormData = new Uint8Array(bSize * bSize * 4);
  const tRoughData = new Uint8Array(bSize * bSize * 4);
  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const idx = (y * bSize + x) * 4;
      const centerDist = Math.abs(u - 0.5);
      const circumGroove = Math.abs(centerDist - 0.12) < 0.032 || Math.abs(centerDist - 0.27) < 0.03;
      const chevronPhase = (v * 14 + centerDist * 3.2) % 1;
      const lateralGroove = centerDist < 0.40 && chevronPhase < 0.18;
      const inGroove = circumGroove || lateralGroove;
      const treadH = inGroove ? -0.9 : 0.4;
      tNormData[idx] = circumGroove ? 168 : 128;
      tNormData[idx + 1] = lateralGroove ? 174 : Math.round(128 + treadH * 14);
      tNormData[idx + 2] = 246;
      tNormData[idx + 3] = 255;
      const tR = inGroove ? 248 : 220;
      tRoughData[idx] = tR;
      tRoughData[idx + 1] = tR;
      tRoughData[idx + 2] = tR;
      tRoughData[idx + 3] = 255;
    }
  }

  // Woven waterproof canvas/vinyl canopy normal & roughness + truck cargo timber grain
  const cNormData = new Uint8Array(bSize * bSize * 4);
  const cRoughData = new Uint8Array(bSize * bSize * 4);
  const wNormData = new Uint8Array(bSize * bSize * 4);
  const wRoughData = new Uint8Array(bSize * bSize * 4);
  for (let y = 0; y < bSize; y++) {
    const v = y / bSize;
    for (let x = 0; x < bSize; x++) {
      const u = x / bSize;
      const idx = (y * bSize + x) * 4;
      const warp = Math.sin(u * Math.PI * 2 * 48) * 0.5;
      const weft = Math.sin(v * Math.PI * 2 * 48) * 0.5;
      const fold = Math.sin(v * Math.PI * 2 * 3) * 0.35;
      cNormData[idx] = Math.max(80, Math.min(176, Math.round(128 + warp * 24)));
      cNormData[idx + 1] = Math.max(80, Math.min(176, Math.round(128 + (weft + fold) * 24)));
      cNormData[idx + 2] = 248;
      cNormData[idx + 3] = 255;
      const cR = Math.max(205, Math.min(246, Math.round(224 + (warp - weft) * 18)));
      cRoughData[idx] = cR;
      cRoughData[idx + 1] = cR;
      cRoughData[idx + 2] = cR;
      cRoughData[idx + 3] = 255;

      // Horizontal heavy cargo timber planks + recessed plank seams
      const plankPhase = (v * 6) % 1;
      const seam = plankPhase < 0.07 || plankPhase > 0.93;
      const grain = Math.sin(u * Math.PI * 2 * 6 + Math.sin(v * Math.PI * 18) * 1.4) * 0.45
        + Math.sin(v * Math.PI * 2 * 34) * 0.25;
      wNormData[idx] = Math.max(76, Math.min(180, Math.round(128 + grain * 18)));
      wNormData[idx + 1] = seam ? 78 : Math.max(80, Math.min(176, Math.round(128 + grain * 26)));
      wNormData[idx + 2] = 246;
      wNormData[idx + 3] = 255;
      const wR = seam ? 245 : Math.max(168, Math.min(228, Math.round(196 + grain * 24)));
      wRoughData[idx] = wR;
      wRoughData[idx + 1] = wR;
      wRoughData[idx + 2] = wR;
      wRoughData[idx + 3] = 255;
    }
  }

  // Seamless aircraft skin panel-line & micro-rivet bump/roughness maps (shared across Learjet, Cessna, Helicopter & Airliners)
  const aSize = 256;
  const aBumpData = new Uint8Array(aSize * aSize * 4);
  const aRoughData = new Uint8Array(aSize * aSize * 4);
  for (let y = 0; y < aSize; y++) {
    for (let x = 0; x < aSize; x++) {
      const idx = (y * aSize + x) * 4;
      const sx = x % 64;
      const sy = y % 32;
      const seamV = sx <= 1;
      const seamH = sy <= 1;
      const hatch = x >= 88 && x <= 148 && y >= 96 && y <= 144 && (x === 88 || x === 148 || y === 96 || y === 144);
      const rivetBorder = ((sx === 4 || sx === 60) && (y % 8 < 2)) || ((sy === 4 || sy === 28) && (x % 8 < 2));
      let h = 152 + Math.round(Math.sin(y * 0.65) * 4 + Math.cos(x * 0.25) * 3);
      let r = 88;
      if (seamV || seamH || hatch) {
        h = 54;
        r = 196;
      } else if (rivetBorder) {
        h = 198;
        r = 112;
      }
      aBumpData[idx] = h;
      aBumpData[idx + 1] = h;
      aBumpData[idx + 2] = h;
      aBumpData[idx + 3] = 255;
      aRoughData[idx] = r;
      aRoughData[idx + 1] = r;
      aRoughData[idx + 2] = r;
      aRoughData[idx + 3] = 255;
    }
  }

  return {
    brushedNorm: makeTex(bNormData, bSize, 2, 2),
    brushedRough: makeTex(bRoughData, bSize, 2, 2),
    discNorm: makeTex(discNormData, bSize, 1, 1),
    tyreNorm: makeTex(tNormData, bSize, 1, 5),
    tyreRough: makeTex(tRoughData, bSize, 1, 5),
    canopyNorm: makeTex(cNormData, bSize, 3, 3),
    canopyRough: makeTex(cRoughData, bSize, 3, 3),
    timberNorm: makeTex(wNormData, bSize, 2, 2),
    timberRough: makeTex(wRoughData, bSize, 2, 2),
    aircraftPanelBump: makeTex(aBumpData, aSize, 3, 2),
    aircraftPanelRough: makeTex(aRoughData, aSize, 3, 2),
  };
}

function makeTruckRearArtTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  // Rich marigold-saffron painted base + brick red & forest green decorative panels
  ctx.fillStyle = '#e59a1a';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#8b1e16';
  ctx.fillRect(10, 10, 492, 236);
  ctx.fillStyle = '#f2b718';
  ctx.fillRect(20, 20, 472, 216);

  // Ornamental striped top/bottom tricolor highway borders
  const strips = ['#d97706', '#f8fafc', '#15803d'];
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = strips[i];
    ctx.fillRect(20, 20 + i * 9, 472, 8);
    ctx.fillRect(20, 209 + i * 9, 472, 8);
  }

  // Symmetrical lotus corner medallions
  for (const [cx, cy] of [[68, 128], [444, 128]]) {
    ctx.fillStyle = '#14532d';
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(cx, cy, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, 29, 0, Math.PI * 2); ctx.stroke();
  }

  // Center Lotus Diamond Emblem behind "OK"
  ctx.fillStyle = '#14532d';
  ctx.beginPath();
  ctx.moveTo(256, 78); ctx.lineTo(318, 128); ctx.lineTo(256, 178); ctx.lineTo(194, 128); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Hand-painted Typography: "HORN OK PLEASE" + "USE DIPPER AT NIGHT"
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#7f1d1d';
  ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText('HORN', 256, 60);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
  ctx.fillText('OK', 256, 128);
  ctx.fillStyle = '#1e3a8a';
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText('PLEASE', 256, 194);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText('USE DIPPER AT NIGHT', 142, 60);
  ctx.fillText('ALL INDIA PERMIT', 370, 60);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTruckMotifBannerTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(6, 6, 500, 84);
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(14, 14, 484, 68);

  // Scalloped decorative arch trim & corner gold discs
  for (let x = 28; x < 490; x += 36) {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(x, 76, 8, Math.PI, 0);
    ctx.fill();
  }
  for (const cx of [42, 470]) {
    ctx.fillStyle = '#15803d';
    ctx.beginPath(); ctx.arc(cx, 44, 18, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath(); ctx.arc(cx, 44, 9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fffbeb';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
  ctx.fillText('SHUBH LABH • ALL INDIA', 256, 44);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export const VEHICLE_PBR = {
  ...buildVehiclePbrMaps(),
  truckRearTex: makeTruckRearArtTex(),
  truckMotifTex: makeTruckMotifBannerTex(),
};

const WHEEL_GEO_CACHE = new Map();
export const SHARED_TYRE_MAT = new THREE.MeshStandardMaterial({
  color: 0x15171b,
  roughness: 0.90,
  metalness: 0.04,
  normalMap: VEHICLE_PBR.tyreNorm,
  normalScale: new THREE.Vector2(0.55, 0.55),
  roughnessMap: VEHICLE_PBR.tyreRough,
  envMapIntensity: 0.72,
});
export const SHARED_ALLOY_MAT = new THREE.MeshStandardMaterial({
  color: 0xdde4ec,
  metalness: 0.92,
  roughness: 0.14,
  normalMap: VEHICLE_PBR.brushedNorm,
  normalScale: new THREE.Vector2(0.20, 0.20),
  roughnessMap: VEHICLE_PBR.brushedRough,
  envMapIntensity: 1.85,
});
const SHARED_WHEEL_WELL_MAT = new THREE.MeshStandardMaterial({
  color: 0x161a20,
  metalness: 0.45,
  roughness: 0.65,
});
const SHARED_DISC_ROTOR_MAT = new THREE.MeshStandardMaterial({
  color: 0xa4adb7,
  metalness: 0.88,
  roughness: 0.24,
  normalMap: VEHICLE_PBR.discNorm,
  normalScale: new THREE.Vector2(0.45, 0.45),
  roughnessMap: VEHICLE_PBR.brushedRough,
  envMapIntensity: 1.65,
});
const SHARED_CALIPER_MAT = new THREE.MeshStandardMaterial({
  color: 0xdc2626,
  metalness: 0.46,
  roughness: 0.18,
  envMapIntensity: 1.5,
});
const SHARED_RUBBER_MAT = new THREE.MeshStandardMaterial({
  color: 0x14171c,
  roughness: 0.88,
  metalness: 0.05,
  normalMap: VEHICLE_PBR.tyreNorm,
  normalScale: new THREE.Vector2(0.16, 0.16),
  roughnessMap: VEHICLE_PBR.tyreRough,
  envMapIntensity: 0.75,
});
export const SHARED_BRUSHED_CHROME_MAT = new THREE.MeshStandardMaterial({
  color: 0xdce4ed,
  metalness: 0.96,
  roughness: 0.12,
  normalMap: VEHICLE_PBR.brushedNorm,
  normalScale: new THREE.Vector2(0.18, 0.18),
  roughnessMap: VEHICLE_PBR.brushedRough,
  envMapIntensity: 1.92,
});
export const SHARED_EXHAUST_METAL_MAT = new THREE.MeshStandardMaterial({
  color: 0x454c56,
  metalness: 0.88,
  roughness: 0.26,
  normalMap: VEHICLE_PBR.brushedNorm,
  normalScale: new THREE.Vector2(0.28, 0.28),
  roughnessMap: VEHICLE_PBR.brushedRough,
  envMapIntensity: 1.5,
});
export const SHARED_DARK_TITANIUM_MAT = new THREE.MeshStandardMaterial({
  color: 0x1a1f26,
  metalness: 0.76,
  roughness: 0.28,
  normalMap: VEHICLE_PBR.brushedNorm,
  normalScale: new THREE.Vector2(0.22, 0.22),
  roughnessMap: VEHICLE_PBR.brushedRough,
  envMapIntensity: 1.55,
});
const SHARED_MIRROR_GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0xe6eef6,
  metalness: 1.0,
  roughness: 0.03,
  envMapIntensity: 2.25,
});
const SHARED_VEHICLE_GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0x0a1c2e,
  metalness: 0.34,
  roughness: 0.04,
  envMapIntensity: 2.05,
  transparent: true,
  opacity: 0.72,
});
const SHARED_VEHICLE_COCKPIT_GLASS_MAT = new THREE.MeshStandardMaterial({
  color: 0x0f263c,
  metalness: 0.28,
  roughness: 0.04,
  envMapIntensity: 2.15,
  transparent: true,
  opacity: 0.38,
  depthWrite: false,
});

const SHARED_TRAFFIC_WHEEL_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.56,
  metalness: 0.42,
  envMapIntensity: 1.0,
});

export function createWheelMesh(rad, width, isSpokeThin = false, style = null) {
  const isTrafficSingle = style === 'traffic' || style === 'traffic_thin';
  const wheelStyle = style === 'traffic' ? 'alloy' : style === 'traffic_thin' ? 'cycle' : (style || (isSpokeThin ? 'cycle' : 'alloy'));
  const key = `${rad}_${width}_${wheelStyle}_${isTrafficSingle ? 't' : 'h'}`;
  if (!WHEEL_GEO_CACHE.has(key)) {
    const tyreParts = [];
    const alloyParts = [];
    const darkParts = [];
    const discParts = [];

    if (wheelStyle === 'cycle' || wheelStyle === 'wire') {
      const tubeR = wheelStyle === 'cycle' ? 0.034 : Math.max(0.055, width * 0.42);
      const torusMaj = rad - tubeR * 0.82;
      const tyre = new THREE.TorusGeometry(torusMaj, tubeR, 8, 16);
      tyre.rotateY(Math.PI / 2);
      tyreParts.push(tyre);

      if (wheelStyle === 'wire') {
        const treadBand = new THREE.CylinderGeometry(rad, rad, width * 0.62, 14, 1, true);
        treadBand.rotateZ(Math.PI / 2);
        tyreParts.push(treadBand);
      }

      const rim = new THREE.TorusGeometry(rad - tubeR * 1.65, wheelStyle === 'cycle' ? 0.011 : 0.020, 5, 16);
      rim.rotateY(Math.PI / 2);
      alloyParts.push(rim);

      const hub = new THREE.CylinderGeometry(rad * 0.11, rad * 0.11, width + 0.03, 8);
      hub.rotateZ(Math.PI / 2);
      alloyParts.push(hub);

      const spokeCount = wheelStyle === 'cycle' ? 10 : 12;
      const spokeLen = (rad - tubeR * 1.65) * 1.92;
      for (let i = 0; i < spokeCount; i++) {
        const sp = new THREE.CylinderGeometry(0.0042, 0.0042, spokeLen, 4);
        sp.rotateX((i * Math.PI) / spokeCount);
        sp.rotateZ((i % 2 === 0 ? 1 : -1) * 0.07);
        alloyParts.push(sp);
      }

      if (wheelStyle === 'wire') {
        const dGeo = new THREE.CylinderGeometry(rad * 0.42, rad * 0.42, 0.014, 12);
        dGeo.rotateZ(Math.PI / 2);
        dGeo.translate(width * 0.36, 0, 0);
        discParts.push(dGeo);
      }
    } else {
      // Matte vulcanized tyre tread cylinder + rounded shoulder beads
      const treadW = width * 0.72;
      const shR = Math.min(rad * 0.16, Math.max(0.032, width * 0.22));
      const barrel = new THREE.CylinderGeometry(rad, rad, treadW, 14);
      barrel.rotateZ(Math.PI / 2);
      tyreParts.push(barrel);

      for (const sx of [-1, 1]) {
        const shoulder = new THREE.TorusGeometry(rad - shR * 0.95, shR, 6, 14);
        shoulder.rotateY(Math.PI / 2);
        shoulder.translate(sx * (treadW * 0.46), 0, 0);
        tyreParts.push(shoulder);
      }

      // Deep dark wheel barrel recess + outer machined alloy lip
      const darkRecess = new THREE.CylinderGeometry(rad * 0.64, rad * 0.64, width * 0.76, 14);
      darkRecess.rotateZ(Math.PI / 2);
      darkParts.push(darkRecess);

      const outerLipR = rad * 0.65;
      for (const sx of [-1, 1]) {
        const lip = new THREE.TorusGeometry(outerLipR, 0.016, 5, 14);
        lip.rotateY(Math.PI / 2);
        lip.translate(sx * (width * 0.43), 0, 0);
        alloyParts.push(lip);
      }

      const centerCap = new THREE.CylinderGeometry(rad * 0.16, rad * 0.18, width + 0.018, 8);
      centerCap.rotateZ(Math.PI / 2);
      alloyParts.push(centerCap);

      if (wheelStyle === 'steel_rim' || wheelStyle === 'heavy_steel') {
        const isHeavy = wheelStyle === 'heavy_steel';
        const dishRim = new THREE.CylinderGeometry(rad * 0.62, rad * 0.62, width * 0.52, 12);
        dishRim.rotateZ(Math.PI / 2);
        alloyParts.push(dishRim);

        const holes = isHeavy ? 8 : 6;
        for (let i = 0; i < holes; i++) {
          const ang = (i * Math.PI * 2) / holes;
          const holePlug = new THREE.CylinderGeometry(rad * 0.09, rad * 0.09, width * 0.58, 6);
          holePlug.rotateZ(Math.PI / 2);
          holePlug.translate(0, Math.cos(ang) * rad * 0.43, Math.sin(ang) * rad * 0.43);
          darkParts.push(holePlug);

          const lug = new THREE.CylinderGeometry(isHeavy ? 0.022 : 0.013, isHeavy ? 0.022 : 0.013, width * 0.72 + 0.04, 5);
          lug.rotateZ(Math.PI / 2);
          lug.translate(0, Math.cos(ang) * rad * 0.24, Math.sin(ang) * rad * 0.24);
          alloyParts.push(lug);
        }
      } else {
        // 5 split-Y CNC alloy spokes + 5 lug nuts on outboard/inboard faces so both sides mirror cleanly
        const spokeThick = wheelStyle === 'bike_alloy' ? width * 0.56 : width * 0.76;
        for (let i = 0; i < 5; i++) {
          const ang = (i * Math.PI * 2) / 5;
          for (const split of [-0.14, 0.14]) {
            const sp = new THREE.BoxGeometry(spokeThick, rad * 0.56, 0.024);
            sp.translate(0, rad * 0.36, 0);
            sp.rotateX(ang + split);
            alloyParts.push(sp);
          }
          const lug = new THREE.CylinderGeometry(0.014, 0.014, width + 0.032, 5);
          lug.rotateZ(Math.PI / 2);
          lug.translate(0, Math.cos(ang) * rad * 0.11, Math.sin(ang) * rad * 0.11);
          alloyParts.push(lug);
        }

        // True Annular Steel Brake Disc Rotor Ring + Center Hat (so CNC spokes remain visible inside rotor!)
        const discX = wheelStyle === 'bike_alloy' ? width * 0.36 : 0;
        const rOuter = rad * 0.48;
        const rInner = rad * 0.29;
        const discShape = new THREE.Shape();
        discShape.absarc(0, 0, rOuter, 0, Math.PI * 2, false);
        const discHole = new THREE.Path();
        discHole.absarc(0, 0, rInner, 0, Math.PI * 2, true);
        discShape.holes.push(discHole);
        const dGeo = new THREE.ExtrudeGeometry(discShape, {
          depth: wheelStyle === 'bike_alloy' ? 0.016 : width * 0.36,
          bevelEnabled: false,
          curveSegments: 10,
        });
        dGeo.translate(0, 0, wheelStyle === 'bike_alloy' ? -0.008 : -width * 0.18);
        dGeo.rotateY(Math.PI / 2);
        dGeo.translate(discX, 0, 0);
        discParts.push(dGeo);
      }
    }

    if (isTrafficSingle) {
      const vcParts = [];
      const pushVc = (arr, col) => {
        for (const src of arr) {
          const g = src.index ? src.toNonIndexed() : src;
          const cnt = g.getAttribute('position').count;
          const cols = new Float32Array(cnt * 3);
          for (let i = 0; i < cnt; i++) { cols[i * 3] = col[0]; cols[i * 3 + 1] = col[1]; cols[i * 3 + 2] = col[2]; }
          g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
          vcParts.push(g);
        }
      };
      pushVc(tyreParts, [0.09, 0.10, 0.12]);
      pushVc(darkParts, [0.06, 0.07, 0.08]);
      pushVc(alloyParts, style === 'traffic_thin' ? [0.16, 0.19, 0.24] : [0.76, 0.80, 0.84]);
      pushVc(discParts, [0.64, 0.68, 0.72]);
      WHEEL_GEO_CACHE.set(key, {
        singleGeo: mergeGeometries(vcParts, false),
      });
    } else {
      const darkMerged = [...tyreParts, ...darkParts].map((g) => (g.index ? g.toNonIndexed() : g));
      const metalMerged = [...alloyParts, ...discParts].map((g) => (g.index ? g.toNonIndexed() : g));
      WHEEL_GEO_CACHE.set(key, {
        tyreGeo: mergeGeometries(darkMerged, false),
        alloyGeo: metalMerged.length ? mergeGeometries(metalMerged, false) : null,
      });
    }
  }

  const cached = WHEEL_GEO_CACHE.get(key);
  const wg = new THREE.Group();
  if (cached.singleGeo) {
    const wm = new THREE.Mesh(cached.singleGeo, SHARED_TRAFFIC_WHEEL_MAT);
    wm.castShadow = false;
    wm.receiveShadow = true;
    wg.add(wm);
    return wg;
  }
  const tyreM = new THREE.Mesh(cached.tyreGeo, SHARED_TYRE_MAT);
  tyreM.castShadow = false;
  tyreM.receiveShadow = true;
  wg.add(tyreM);
  if (cached.alloyGeo) {
    const alloyMat = wheelStyle === 'cycle' ? SHARED_DARK_TITANIUM_MAT : SHARED_ALLOY_MAT;
    const alloyM = new THREE.Mesh(cached.alloyGeo, alloyMat);
    alloyM.castShadow = false;
    alloyM.receiveShadow = true;
    wg.add(alloyM);
  }
  return wg;
}

const SHARED_SEDAN_GEO = createSedanGeometry();
const SHARED_SUV_GEO = createSuvGeometry();

let AUTO_GEO_CACHE = null;
export function getAutoGeos() {
  if (AUTO_GEO_CACHE) return AUTO_GEO_CACHE;

  // Classic Bajaj RE side silhouette with clean rear wheel-well arch cutouts & floorboard
  const tubShape = new THREE.Shape();
  tubShape.moveTo(-1.28, 0.28);
  tubShape.lineTo(-1.08, 0.28);
  tubShape.absarc(-0.78, 0.26, 0.30, Math.PI, 0, true);
  tubShape.lineTo(0.84, 0.28);
  tubShape.lineTo(0.84, 0.38);
  tubShape.lineTo(0.24, 0.38);
  tubShape.lineTo(0.18, 0.68);
  tubShape.lineTo(-0.34, 0.68);
  tubShape.lineTo(-0.38, 1.04);
  tubShape.lineTo(-1.14, 1.02);
  tubShape.lineTo(-1.28, 0.68);
  tubShape.closePath();
  const tubGeo = new THREE.ExtrudeGeometry(tubShape, {
    depth: 1.08,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  tubGeo.translate(0, 0, -0.54);
  tubGeo.rotateY(-Math.PI / 2);
  tubGeo.computeVertexNormals();

  // Contoured front Bajaj shield/nose cone with front wheel-fork arch clearance (above y=0.50!)
  const cowlShape = new THREE.Shape();
  cowlShape.moveTo(0.76, 0.50);
  cowlShape.lineTo(1.25, 0.52);
  cowlShape.lineTo(1.30, 0.70);
  cowlShape.lineTo(1.12, 1.04);
  cowlShape.lineTo(0.74, 1.06);
  cowlShape.lineTo(0.72, 0.56);
  cowlShape.closePath();
  const cowlGeo = new THREE.ExtrudeGeometry(cowlShape, {
    depth: 0.70,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.04,
    bevelSegments: 3,
  });
  cowlGeo.translate(0, 0, -0.35);
  cowlGeo.rotateY(-Math.PI / 2);
  cowlGeo.computeVertexNormals();

  // Sculpted half-cylinder arched polycarbonate windshield & curved vinyl canopy roof (dome arching upward +Y)
  const windGeo = new THREE.CylinderGeometry(0.45, 0.51, 0.58, 18, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
  const roofGeo = new THREE.CylinderGeometry(0.64, 0.64, 2.00, 20, 1, true, -Math.PI * 0.48, Math.PI * 0.96);
  roofGeo.rotateX(-Math.PI / 2);

  AUTO_GEO_CACHE = { tubGeo, cowlGeo, windGeo, roofGeo };
  return AUTO_GEO_CACHE;
}

let TRUCK_GEO_CACHE = null;
export function getTruckGeos() {
  if (TRUCK_GEO_CACHE) return TRUCK_GEO_CACHE;

  // Classic Tata LPT / Ashok Leyland lower sheet-metal cabin with true front wheel-well arch cutout
  const cabLowerShape = new THREE.Shape();
  cabLowerShape.moveTo(0.95, 0.68);
  cabLowerShape.lineTo(1.50, 0.68);
  cabLowerShape.absarc(2.10, 0.54, 0.60, Math.PI, 0, true);
  cabLowerShape.lineTo(3.48, 0.68);
  cabLowerShape.lineTo(3.56, 1.04);
  cabLowerShape.lineTo(3.46, 1.68);
  cabLowerShape.lineTo(0.95, 1.68);
  cabLowerShape.closePath();
  const cabLowerGeo = new THREE.ExtrudeGeometry(cabLowerShape, {
    depth: 2.16,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.055,
    bevelSegments: 3,
  });
  cabLowerGeo.translate(0, 0, -1.08);
  cabLowerGeo.rotateY(-Math.PI / 2);
  cabLowerGeo.computeVertexNormals();

  // Rolled burlap/tarpaulin cargo heap inside truck bed
  const cargoShape = new THREE.Shape();
  cargoShape.moveTo(-1.02, 0.0);
  cargoShape.quadraticCurveTo(0.0, 0.56, 1.02, 0.0);
  cargoShape.closePath();
  const cargoGeo = new THREE.ExtrudeGeometry(cargoShape, {
    depth: 4.10,
    bevelEnabled: false,
  });
  cargoGeo.translate(0, 0, -2.05);
  cargoGeo.computeVertexNormals();

  TRUCK_GEO_CACHE = { cabLowerGeo, cargoGeo };
  return TRUCK_GEO_CACHE;
}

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

let CAR_CABIN_GEO_CACHE = null;
export function getCarCabinGeos() {
  if (CAR_CABIN_GEO_CACHE) return CAR_CABIN_GEO_CACHE;
  const sedanRoofShape = new THREE.Shape();
  sedanRoofShape.moveTo(-0.82, 1.44);
  sedanRoofShape.lineTo(0.42, 1.44);
  sedanRoofShape.lineTo(0.36, 1.51);
  sedanRoofShape.lineTo(-0.74, 1.51);
  sedanRoofShape.closePath();
  const sedanRoofGeo = new THREE.ExtrudeGeometry(sedanRoofShape, {
    depth: 1.46,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  sedanRoofGeo.translate(0, 0, -0.73);
  sedanRoofGeo.rotateY(-Math.PI / 2);

  const suvRoofShape = new THREE.Shape();
  suvRoofShape.moveTo(-1.62, 1.62);
  suvRoofShape.lineTo(0.56, 1.62);
  suvRoofShape.lineTo(0.50, 1.70);
  suvRoofShape.lineTo(-1.56, 1.70);
  suvRoofShape.closePath();
  const suvRoofGeo = new THREE.ExtrudeGeometry(suvRoofShape, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  suvRoofGeo.translate(0, 0, -0.77);
  suvRoofGeo.rotateY(-Math.PI / 2);

  const mergeAll = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);

  const buildDarkTrimGeo = (isSuv) => {
    const parts = [];
    const pBeltY = isSuv ? 1.07 : 0.97;
    const pRoofY = isSuv ? 1.64 : 1.46;
    const pSideX = isSuv ? 0.80 : 0.76;
    const under = new THREE.BoxGeometry(1.36, 0.20, 3.85);
    under.translate(0, 0.42, 0);
    parts.push(under);

    for (const [wx, wz] of [[-0.78, 1.32], [0.78, 1.32], [-0.78, -1.32], [0.78, -1.32]]) {
      const liner = new THREE.CylinderGeometry(0.45, 0.45, 0.36, 14, 1, false, 0, Math.PI);
      liner.rotateZ(Math.PI / 2);
      liner.translate(wx, 0.39, wz);
      parts.push(liner);

      const back = new THREE.CircleGeometry(0.45, 14);
      back.rotateY(wx > 0 ? Math.PI / 2 : -Math.PI / 2);
      back.translate(wx * 0.78, 0.39, wz);
      parts.push(back);

      const flare = new THREE.TorusGeometry(0.47, 0.062, 8, 16, Math.PI * 0.96);
      flare.rotateY(Math.PI / 2);
      flare.translate(wx > 0 ? 0.92 : -0.92, 0.39, wz);
      parts.push(flare);
    }

    const grille = new THREE.BoxGeometry(1.24, 0.28, 0.08);
    grille.translate(0, isSuv ? 0.74 : 0.60, 2.22);
    const bumperF = new THREE.BoxGeometry(1.90, 0.19, 0.16);
    bumperF.translate(0, 0.42, 2.20);
    const bumperR = new THREE.BoxGeometry(1.90, 0.19, 0.16);
    bumperR.translate(0, 0.44, -2.16);
    parts.push(grille, bumperF, bumperR);

    for (const sx of [-1, 1]) {
      const bPil = new THREE.BoxGeometry(0.065, pRoofY - pBeltY, 0.085);
      bPil.translate(sx * pSideX, (pBeltY + pRoofY) * 0.5, isSuv ? -0.15 : -0.17);
      parts.push(bPil);
      if (isSuv) {
        const cPil = new THREE.BoxGeometry(0.062, pRoofY - pBeltY, 0.08);
        cPil.translate(sx * pSideX, (pBeltY + pRoofY) * 0.5, -1.03);
        parts.push(cPil);
        const step = new THREE.BoxGeometry(0.14, 0.06, 1.62);
        step.translate(sx * 0.95, 0.36, 0);
        parts.push(step);
      }
    }
    return mergeAll(parts);
  };

  const buildInteriorGeo = (isSuv) => {
    const parts = [];
    const dashY = isSuv ? 1.12 : 1.01;
    const seatTopY = isSuv ? 1.26 : 1.15;
    const dash = new THREE.BoxGeometry(1.48, 0.16, 0.38);
    dash.translate(0, dashY, 0.68);
    const hood = new THREE.BoxGeometry(0.42, 0.10, 0.18);
    hood.translate(-0.42, dashY + 0.08, 0.62);
    const steerRim = new THREE.TorusGeometry(0.145, 0.022, 6, 14);
    steerRim.rotateX(-0.38);
    steerRim.translate(-0.42, dashY + 0.09, 0.44);
    parts.push(dash, hood, steerRim);

    for (const hx of [-0.42, 0.42]) {
      const sb = new THREE.BoxGeometry(0.46, 0.44, 0.13);
      sb.rotateX(-0.14);
      sb.translate(hx, seatTopY - 0.10, -0.02);
      const hr = new THREE.BoxGeometry(0.24, 0.18, 0.09);
      hr.translate(hx, seatTopY + 0.18, -0.06);
      const rhr = new THREE.BoxGeometry(0.22, 0.15, 0.08);
      rhr.translate(hx, seatTopY + 0.12, isSuv ? -1.00 : -0.78);
      parts.push(sb, hr, rhr);
    }
    const bench = new THREE.BoxGeometry(1.36, 0.36, 0.16);
    bench.rotateX(-0.16);
    bench.translate(0, seatTopY - 0.12, isSuv ? -0.96 : -0.74);
    parts.push(bench);
    return mergeAll(parts);
  };

  CAR_CABIN_GEO_CACHE = {
    sedanRoofGeo,
    suvRoofGeo,
    sedanTrimGeo: buildDarkTrimGeo(false),
    suvTrimGeo: buildDarkTrimGeo(true),
    sedanIntGeo: buildInteriorGeo(false),
    suvIntGeo: buildInteriorGeo(true),
  };
  return CAR_CABIN_GEO_CACHE;
}

let BIKE_GEO_CACHE = null;
function getBikeGeos() {
  if (BIKE_GEO_CACHE) return BIKE_GEO_CACHE;
  // Sculpted sport radiator tank shroud + contoured aerodynamic belly cowl
  const shShape = new THREE.Shape();
  shShape.moveTo(0.02, 0.0);
  shShape.lineTo(0.28, -0.04);
  shShape.lineTo(0.34, 0.08);
  shShape.lineTo(0.16, 0.16);
  shShape.lineTo(0.0, 0.10);
  shShape.closePath();
  const shroudGeo = new THREE.ExtrudeGeometry(shShape, {
    depth: 0.038,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  shroudGeo.translate(0, 0, -0.019);
  shroudGeo.rotateY(-Math.PI / 2);

  const bellyShape = new THREE.Shape();
  bellyShape.moveTo(-0.22, 0.06);
  bellyShape.lineTo(0.06, -0.06);
  bellyShape.lineTo(0.26, 0.03);
  bellyShape.lineTo(0.20, 0.09);
  bellyShape.lineTo(-0.18, 0.09);
  bellyShape.closePath();
  const bellyGeo = new THREE.ExtrudeGeometry(bellyShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  bellyGeo.translate(0, 0, -0.09);
  bellyGeo.rotateY(-Math.PI / 2);

  BIKE_GEO_CACHE = { shroudGeo, bellyGeo };
  return BIKE_GEO_CACHE;
}

let JET_GEO_CACHE = null;
function getJetGeos() {
  if (JET_GEO_CACHE) return JET_GEO_CACHE;
  // Continuous 16-station seamless lofted Learjet fuselage with deep recessed flight deck opening
  const fusStations = [
    { z: -6.48, cy: 1.44, r: 0.02, flat: 0.0 },
    { z: -5.45, cy: 1.43, r: 0.24, flat: 0.0 },
    { z: -3.95, cy: 1.40, r: 0.56, flat: 0.0 },
    { z: -2.25, cy: 1.38, r: 0.78, flat: 0.0 },
    { z: -1.10, cy: 1.38, r: 0.84, flat: 0.0 },
    { z: 0.85,  cy: 1.38, r: 0.84, flat: 0.0 },
    { z: 2.38,  cy: 1.38, r: 0.84, flat: 0.0 },
    { z: 2.86,  cy: 1.37, r: 0.82, flat: 0.44 },
    { z: 3.45,  cy: 1.34, r: 0.74, flat: 0.54 },
    { z: 3.98,  cy: 1.30, r: 0.62, flat: 0.40 },
    { z: 4.38,  cy: 1.26, r: 0.49, flat: 0.08 },
    { z: 4.76,  cy: 1.23, r: 0.35, flat: 0.0 },
    { z: 5.06,  cy: 1.21, r: 0.22, flat: 0.0 },
    { z: 5.30,  cy: 1.19, r: 0.11, flat: 0.0 },
    { z: 5.48,  cy: 1.17, r: 0.015, flat: 0.0 },
  ];
  const jSegs = 32;
  const fPos = [];
  const fUvs = [];
  const fRings = fusStations.map((st, sIdx) => {
    const ring = [];
    for (let k = 0; k < jSegs; k++) {
      const th = (k / jSegs) * Math.PI * 2;
      const cosT = Math.cos(th);
      const topIndent = (st.flat > 0 && cosT > 0.12) ? st.flat * Math.min(1, (cosT - 0.12) / 0.42) : 0;
      const rx = Math.sin(th) * st.r;
      const ry = st.cy + cosT * st.r - topIndent;
      ring.push({ p: [rx, ry, st.z], u: k / jSegs, v: sIdx / (fusStations.length - 1) });
    }
    return ring;
  });
  for (let s = 0; s < fRings.length - 1; s++) {
    for (let k = 0; k < jSegs; k++) {
      const kn = (k + 1) % jSegs;
      const a = fRings[s][k], b = fRings[s + 1][k], c = fRings[s][kn], d = fRings[s + 1][kn];
      fPos.push(...a.p, ...b.p, ...c.p, ...b.p, ...d.p, ...c.p);
      fUvs.push(a.u, a.v, b.u, b.v, c.u, c.v, b.u, b.v, d.u, d.v, c.u, c.v);
    }
  }
  const fuselageGeo = new THREE.BufferGeometry();
  fuselageGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  fuselageGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fUvs, 2));
  fuselageGeo.computeVertexNormals();

  // Contoured flush wraparound cockpit windshield collar nested cleanly over cockpit recess
  const glassArc = [
    { z: 2.52, cy: 1.41, r: 0.85 },
    { z: 3.12, cy: 1.40, r: 0.815 },
    { z: 3.72, cy: 1.36, r: 0.70 },
    { z: 4.18, cy: 1.30, r: 0.56 },
  ];
  const gPos = [];
  const gSegs = 16;
  const gRings = glassArc.map((st) => {
    const r = [];
    for (let k = 0; k <= gSegs; k++) {
      const th = -Math.PI * 0.40 + (k / gSegs) * Math.PI * 0.80;
      r.push([Math.sin(th) * st.r, st.cy + Math.cos(th) * st.r, st.z]);
    }
    return r;
  });
  for (let s = 0; s < gRings.length - 1; s++) {
    for (let k = 0; k < gSegs; k++) {
      const a = gRings[s][k], b = gRings[s + 1][k], c = gRings[s][k + 1], d = gRings[s + 1][k + 1];
      gPos.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  }
  const cockGlassGeo = new THREE.BufferGeometry();
  cockGlassGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
  cockGlassGeo.computeVertexNormals();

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
  vfShape.moveTo(-2.15, 0);
  vfShape.lineTo(0.85, 0);
  vfShape.lineTo(-0.55, 2.35);
  vfShape.lineTo(-1.85, 2.35);
  vfShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(vfShape, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  finGeo.rotateY(-Math.PI / 2);
  finGeo.translate(0.06, 0, 0);

  // Smooth 28-segment Lathe turbofan nacelle cowl with closed inner core & rear nozzle lip
  const engPts = [
    new THREE.Vector2(0.0, 0.25),
    new THREE.Vector2(0.35, 0.25),
    new THREE.Vector2(0.35, 0.95),
    new THREE.Vector2(0.42, 0.86),
    new THREE.Vector2(0.45, 0.10),
    new THREE.Vector2(0.41, -0.55),
    new THREE.Vector2(0.31, -0.95),
    new THREE.Vector2(0.24, -0.95),
    new THREE.Vector2(0.0, -0.55),
  ];
  const engGeo = new THREE.LatheGeometry(engPts, 28);
  engGeo.rotateX(Math.PI / 2);

  // Swept Airfoil Engine Pylon Strut (replaces boxy pylon rectangle)
  const pyShape = new THREE.Shape();
  pyShape.moveTo(-0.55, 0.08);
  pyShape.lineTo(0.42, 0.08);
  pyShape.lineTo(0.52, -0.07);
  pyShape.lineTo(-0.48, -0.07);
  pyShape.closePath();
  const pylonGeo = new THREE.ExtrudeGeometry(pyShape, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
  pylonGeo.rotateX(Math.PI / 2);
  pylonGeo.rotateZ(Math.PI / 2);

  // Sculpted 3D twisted fan blade airfoil
  const fbShape = new THREE.Shape();
  fbShape.moveTo(0.0, 0.038);
  fbShape.lineTo(0.30, 0.026);
  fbShape.lineTo(0.30, -0.026);
  fbShape.lineTo(0.0, -0.038);
  fbShape.closePath();
  const fanBladeGeo = new THREE.ExtrudeGeometry(fbShape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 1 });
  fanBladeGeo.translate(0.06, 0, -0.008);

  // Swept Tapered T-Tail Airfoil for Executive Business Jet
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

  JET_GEO_CACHE = { fuselageGeo, cockGlassGeo, wingGeoR, wingGeoL, wingletGeo, finGeo, engGeo, pylonGeo, fanBladeGeo, tTailGeo };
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
  const uvs = [];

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
    uvs.push(
      a.p[0] * 0.45 + a.p[1] * 0.35, a.p[2] * 0.25,
      b.p[0] * 0.45 + b.p[1] * 0.35, b.p[2] * 0.25,
      c.p[0] * 0.45 + c.p[1] * 0.35, c.p[2] * 0.25
    );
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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}
const SHARED_BOAT_GEO = createBoatGeometry();

export class ParticleFX {
  constructor(scene, poolSize = 96) {
    this.scene = scene;
    this.maxActiveParticles = 120;
    this.activeCount = 0;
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

    // Pooled floating aerated wake-foam patches behind planing boats
    this.wakePool = [];
    this.wakeCursor = 0;
    this.wakeGeo = new THREE.PlaneGeometry(1.15, 1.15);
    this.wakeGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 44; i++) {
      const mat = new THREE.MeshStandardMaterial({
        map: WAKE_FOAM_TEX,
        color: 0xf4fbff,
        roughness: 0.52,
        metalness: 0.02,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.wakeGeo, mat);
      mesh.visible = false;
      mesh.userData.noSSAO = true;
      scene.add(mesh);
      this.wakePool.push({
        mesh,
        mat,
        vx: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        baseScale: 0.8,
        growScale: 1.9,
        baseOpacity: 0.68,
        active: false,
      });
    }

    // Pooled subtle ground-skimming aerodynamic slipstream wisps (24 quads, zero per-frame allocations)
    const wispAsset = getF1FlameSharedAssets();
    this.wispPool = [];
    this.wispCursor = 0;
    this.wispGeo = new THREE.PlaneGeometry(0.65, 1.45);
    this.wispGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const wMat = new THREE.MeshBasicMaterial({
        map: wispAsset.wispTex,
        color: 0xe2eef8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const wMesh = new THREE.Mesh(this.wispGeo, wMat);
      wMesh.visible = false;
      wMesh.castShadow = false;
      wMesh.userData.noSSAO = true;
      scene.add(wMesh);
      this.wispPool.push({
        mesh: wMesh,
        mat: wMat,
        vx: 0,
        vz: 0,
        life: 0,
        maxLife: 0.24,
        baseOpacity: 0.12,
        active: false,
      });
    }

    // Pooled subtle F1 rear-wingtip vortex vapour trails (> 185 km/h, AdditiveBlending + depthWrite: false)
    this.vortexPool = [];
    this.vortexCursor = 0;
    this.vortexGeo = new THREE.PlaneGeometry(0.11, 1.65);
    this.vortexGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 36; i++) {
      const vMat = new THREE.MeshBasicMaterial({
        map: wispAsset.wispTex,
        color: 0xdff4ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const vMesh = new THREE.Mesh(this.vortexGeo, vMat);
      vMesh.visible = false;
      vMesh.castShadow = false;
      vMesh.userData.noSSAO = true;
      scene.add(vMesh);
      this.vortexPool.push({
        mesh: vMesh,
        mat: vMat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.26,
        baseOpacity: 0.16,
        active: false,
      });
    }

    // Soft feathered radial-gradient blast flash & smoke puffs (zero opaque orange spheres)
    this.blastPool = [];
    this.blastCursor = 0;
    const bTex = ParticleFX._getBlastTex();
    for (let i = 0; i < 16; i++) {
      const isFlash = i < 6;
      const bMat = new THREE.SpriteMaterial({
        map: bTex,
        color: isFlash ? 0xffa833 : 0x2c3038,
        transparent: true,
        opacity: 0,
        blending: isFlash ? THREE.AdditiveBlending : THREE.NormalBlending,
        depthWrite: false,
      });
      const bSp = new THREE.Sprite(bMat);
      bSp.visible = false;
      bSp.userData.noSSAO = true;
      scene.add(bSp);
      this.blastPool.push({
        sprite: bSp,
        mat: bMat,
        isFlash,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        baseScale: 1.6,
        growScale: 2.8,
        baseOpacity: 0.85,
        active: false,
      });
    }
  }

  static _getBlastTex() {
    if (ParticleFX._blastTex) return ParticleFX._blastTex;
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      g.addColorStop(0.35, 'rgba(255, 232, 185, 0.72)');
      g.addColorStop(0.7, 'rgba(210, 170, 130, 0.24)');
      g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    ParticleFX._blastTex = tex;
    return tex;
  }

  setBudget(maxActive = 120) {
    this.maxActiveParticles = Math.max(32, Math.min(200, Number(maxActive) || 120));
  }

  emit(pos, color, count = 8, speed = 5, life = 0.7, scale = 1.0, rise = 2.5) {
    const budget = this.maxActiveParticles;
    for (let i = 0; i < count; i++) {
      const p = this.pool[this.cursor];
      if (!p.active && this.activeCount >= budget) return;
      this.cursor = (this.cursor + 1) % this.pool.length;
      if (!p.active) this.activeCount += 1;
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

  emitF1Sparks(pos, fwdX = 0, fwdZ = 1, speedAbs = 75, count = 4) {
    const budget = this.maxActiveParticles;
    const sparkCount = budget <= 70 ? Math.max(1, Math.floor(count * 0.5)) : count;
    const tailScale = 4.5 + Math.min(8, speedAbs * 0.08);
    for (let i = 0; i < sparkCount; i++) {
      const p = this.pool[this.cursor];
      if (!p.active && this.activeCount >= budget) return;
      this.cursor = (this.cursor + 1) % this.pool.length;
      if (!p.active) this.activeCount += 1;
      p.active = true;
      p.life = 0.22 + Math.random() * 0.14;
      p.maxLife = p.life;
      p.mat.color.setHex(i % 2 === 0 ? 0xffb732 : 0xffe680);
      p.mat.opacity = 0.96;
      p.mesh.visible = true;
      p.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.42,
        pos.y + 0.08 + Math.random() * 0.08,
        pos.z + (Math.random() - 0.5) * 0.42
      );
      p.mesh.scale.setScalar(0.32 + Math.random() * 0.28);
      p.vx = -fwdX * tailScale + (Math.random() - 0.5) * 3.8;
      p.vy = 1.6 + Math.random() * 2.8;
      p.vz = -fwdZ * tailScale + (Math.random() - 0.5) * 3.8;
    }
  }

  emitTyreSmoke(pos, fwdX = 0, fwdZ = 1, count = 2) {
    if (!this.wispPool || !this.wispPool.length) return;
    const budget = this.maxActiveParticles;
    const yaw = Math.atan2(fwdX, fwdZ);
    const n = budget <= 70 ? 1 : count;
    for (let i = 0; i < n; i++) {
      if (this.activeCount >= budget) return;
      const w = this.wispPool[this.wispCursor];
      this.wispCursor = (this.wispCursor + 1) % this.wispPool.length;
      if (!w.active) this.activeCount += 1;
      w.active = true;
      w.life = 0.34;
      w.maxLife = 0.34;
      w.baseOpacity = 0.18;
      w.mat.color.setHex(0xe2e8f0);
      w.mat.opacity = 0.18;
      const side = (i % 2 === 0 ? 1 : -1) * 0.72;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      w.mesh.visible = true;
      w.mesh.position.set(pos.x + cosY * side, pos.y + 0.14, pos.z - sinY * side);
      w.mesh.rotation.y = yaw;
      w.mesh.scale.set(0.85, 1, 0.95);
      w.vx = -sinY * 1.4 + (Math.random() - 0.5) * 1.2;
      w.vz = -cosY * 1.4 + (Math.random() - 0.5) * 1.2;
    }
  }

  emitExplosion(pos) {
    if (!this.blastPool || !this.blastPool.length) return;
    for (let i = 0; i < 12; i++) {
      const b = this.blastPool[this.blastCursor];
      this.blastCursor = (this.blastCursor + 1) % this.blastPool.length;
      const isFlash = i < 5;
      b.isFlash = isFlash;
      b.mat.blending = isFlash ? THREE.AdditiveBlending : THREE.NormalBlending;
      b.mat.color.setHex(isFlash ? (i % 2 === 0 ? 0xff9a2e : 0xffd27a) : 0x2a2e36);
      b.active = true;
      b.maxLife = isFlash ? (0.42 + Math.random() * 0.20) : (0.95 + Math.random() * 0.55);
      b.life = b.maxLife;
      b.baseScale = isFlash ? 2.4 : 1.9;
      b.growScale = isFlash ? 3.8 : 4.2;
      b.baseOpacity = isFlash ? 0.78 : 0.44;
      b.mat.opacity = b.baseOpacity;
      b.sprite.visible = true;
      b.sprite.position.set(
        pos.x + (Math.random() - 0.5) * 0.9,
        pos.y + 0.3 + Math.random() * 0.6,
        pos.z + (Math.random() - 0.5) * 0.9
      );
      b.sprite.scale.setScalar(b.baseScale);
      const spd = isFlash ? 3.8 : 2.2;
      b.vx = (Math.random() - 0.5) * spd;
      b.vy = (isFlash ? 1.8 : 2.8) + Math.random() * 2.2;
      b.vz = (Math.random() - 0.5) * spd;
    }
  }

  emitInjury(pos) {
    this.emit(pos, 0xa81c1c, 6, 4.5, 0.5, 0.65, 1.8);
  }

  emitRoadDust() {}

  emitAirWisp(pos, yaw, onRoad = true, speedNorm = 0.6) {
    if (!this.wispPool || !this.wispPool.length) return;
    if (this.activeCount >= this.maxActiveParticles) return;
    const w = this.wispPool[this.wispCursor];
    this.wispCursor = (this.wispCursor + 1) % this.wispPool.length;
    if (!w.active) this.activeCount += 1;
    w.active = true;
    w.life = 0.21;
    w.maxLife = 0.21;
    w.baseOpacity = onRoad ? (0.055 + speedNorm * 0.065) : (0.08 + speedNorm * 0.06);
    w.mat.color.setHex(onRoad ? 0xddebf7 : 0xbcb6aa);
    w.mat.opacity = w.baseOpacity;
    const sideOff = (Math.random() > 0.5 ? 1 : -1) * (0.42 + Math.random() * 0.22);
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    w.mesh.visible = true;
    w.mesh.position.set(pos.x + cosY * sideOff, pos.y + 0.055, pos.z - sinY * sideOff);
    w.mesh.rotation.y = yaw;
    w.mesh.scale.set(0.48 + speedNorm * 0.28, 1, 0.72 + speedNorm * 0.65);
    w.vx = -sinY * (1.2 + speedNorm * 1.4);
    w.vz = -cosY * (1.2 + speedNorm * 1.4);
  }

  emitWingVortex(pos, yaw, intensity = 0.5, boosting = false) {
    if (!this.vortexPool || !this.vortexPool.length) return;
    if (this.activeCount >= this.maxActiveParticles) return;
    const v = this.vortexPool[this.vortexCursor];
    this.vortexCursor = (this.vortexCursor + 1) % this.vortexPool.length;
    if (!v.active) this.activeCount += 1;
    v.active = true;
    v.life = boosting ? 0.28 : 0.22;
    v.maxLife = v.life;
    v.baseOpacity = Math.min(0.24, 0.09 + intensity * 0.11 + (boosting ? 0.05 : 0));
    v.mat.color.setHex(boosting ? 0x9fe9ff : 0xe4f3ff);
    v.mat.opacity = v.baseOpacity;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    v.mesh.visible = true;
    v.mesh.position.copy(pos);
    v.mesh.rotation.set(0, yaw, 0);
    v.mesh.scale.set(0.85 + (boosting ? 0.35 : 0), 1, 0.78 + intensity * 0.72 + (boosting ? 0.45 : 0));
    v.vx = -sinY * (2.6 + intensity * 1.8);
    v.vy = 0.14;
    v.vz = -cosY * (2.6 + intensity * 1.8);
  }

  emitWaterSpray(pos, speed = 8) {
    const sNorm = Math.min(1.4, Math.max(0.3, Math.abs(speed) / 14));
    this.emit(pos, 0xf0fbff, 3, 2.2 + sNorm * 1.2, 0.24, 0.14 + sNorm * 0.08, 1.15 + sNorm * 0.75);
  }

  emitBoatWake(boatPos, fwd, speed = 10) {
    if (!this.wakePool.length) return;
    const sNorm = Math.min(1.4, Math.max(0.25, Math.abs(speed) / 14));
    const rightX = fwd.z;
    const rightZ = -fwd.x;
    const headingYaw = Math.atan2(fwd.x, fwd.z);
    const sternX = boatPos.x - fwd.x * 3.15;
    const sternZ = boatPos.z - fwd.z * 3.15;

    // 1. Central propeller wash vortex ribbon
    const cWake = this.wakePool[this.wakeCursor];
    this.wakeCursor = (this.wakeCursor + 1) % this.wakePool.length;
    cWake.active = true;
    cWake.life = 1.05 + sNorm * 0.3;
    cWake.maxLife = cWake.life;
    cWake.baseScale = 0.65 + sNorm * 0.25;
    cWake.growScale = 1.55 + sNorm * 0.55;
    cWake.baseOpacity = Math.min(0.46, 0.24 + sNorm * 0.18);
    cWake.vx = -fwd.x * 0.65 + (Math.random() - 0.5) * 0.25;
    cWake.vz = -fwd.z * 0.65 + (Math.random() - 0.5) * 0.25;
    cWake.mesh.visible = true;
    cWake.mesh.position.set(sternX, 14.535, sternZ);
    cWake.mesh.rotation.y = headingYaw + (Math.random() - 0.5) * 0.22;
    cWake.mesh.scale.set(cWake.baseScale * 0.72, 1, cWake.baseScale * 1.55);
    cWake.mat.opacity = cWake.baseOpacity;

    // 2. Diverging Port & Starboard Kelvin V-wake lacy foam ribbons
    for (const side of [-1, 1]) {
      const p = this.wakePool[this.wakeCursor];
      this.wakeCursor = (this.wakeCursor + 1) % this.wakePool.length;
      p.active = true;
      p.life = 1.35 + sNorm * 0.35;
      p.maxLife = p.life;
      p.baseScale = 0.58 + sNorm * 0.22;
      p.growScale = 1.75 + sNorm * 0.85;
      p.baseOpacity = Math.min(0.42, 0.20 + sNorm * 0.18);
      const latSpeed = 0.95 + sNorm * 1.15;
      p.vx = side * rightX * latSpeed - fwd.x * 0.35;
      p.vz = side * rightZ * latSpeed - fwd.z * 0.35;
      p.mesh.visible = true;
      p.mesh.position.set(
        sternX + side * rightX * 0.82 + fwd.x * 0.55,
        14.53,
        sternZ + side * rightZ * 0.82 + fwd.z * 0.55
      );
      p.mesh.rotation.y = headingYaw - side * 0.34;
      p.mesh.scale.set(p.baseScale * 0.65, 1, p.baseScale * 1.65);
      p.mat.opacity = p.baseOpacity;
    }

    // 3. Delicate bow chop mist droplets when cruising swiftly
    if (Math.abs(speed) > 9.5) {
      const bowSprayPos = this.pool[this.cursor]?.mesh?.position;
      const bowX = boatPos.x + fwd.x * 1.95 + (Math.random() > 0.5 ? 1 : -1) * rightX * 0.72;
      const bowZ = boatPos.z + fwd.z * 1.95 + (Math.random() > 0.5 ? 1 : -1) * rightZ * 0.72;
      if (bowSprayPos) {
        const bp = this.pool[this.cursor];
        this.cursor = (this.cursor + 1) % this.pool.length;
        bp.active = true;
        bp.life = 0.22;
        bp.maxLife = 0.22;
        bp.mat.color.setHex(0xf2fbff);
        bp.mat.opacity = 0.58;
        bp.mesh.visible = true;
        bp.mesh.position.set(bowX, 14.58, bowZ);
        bp.mesh.scale.setScalar(0.13 + sNorm * 0.07);
        bp.vx = (bowX - boatPos.x) * 0.9 + (Math.random() - 0.5) * 0.6;
        bp.vy = 1.2 + sNorm * 0.75;
        bp.vz = (bowZ - boatPos.z) * 0.9 + (Math.random() - 0.5) * 0.6;
      }
    }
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
    let live = 0;
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      live++;
      p.vy -= 4.5 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mat.opacity = Math.max(0, p.life / p.maxLife);
    }

    for (let i = 0; i < this.wakePool.length; i++) {
      const w = this.wakePool[i];
      if (!w.active) continue;
      w.life -= dt;
      if (w.life <= 0) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }
      live++;
      const prog = 1 - w.life / w.maxLife;
      w.mesh.position.x += w.vx * dt;
      w.mesh.position.z += w.vz * dt;
      w.vx *= Math.pow(0.84, dt * 10);
      w.vz *= Math.pow(0.84, dt * 10);
      const ws = w.baseScale + prog * w.growScale;
      w.mesh.scale.set(ws * 0.65, 1, ws * 1.65);
      w.mat.opacity = Math.max(0, w.baseOpacity * Math.pow(1 - prog, 1.35));
    }

    if (this.wispPool) {
      for (let i = 0; i < this.wispPool.length; i++) {
        const w = this.wispPool[i];
        if (!w.active) continue;
        w.life -= dt;
        if (w.life <= 0) {
          w.active = false;
          w.mesh.visible = false;
          continue;
        }
        live++;
        const prog = 1 - w.life / w.maxLife;
        w.mesh.position.x += w.vx * dt;
        w.mesh.position.z += w.vz * dt;
        w.mesh.scale.z += dt * 2.4;
        w.mat.opacity = Math.max(0, w.baseOpacity * (1 - prog));
      }
    }

    if (this.vortexPool) {
      for (let i = 0; i < this.vortexPool.length; i++) {
        const v = this.vortexPool[i];
        if (!v.active) continue;
        v.life -= dt;
        if (v.life <= 0) {
          v.active = false;
          v.mesh.visible = false;
          continue;
        }
        live++;
        const prog = 1 - v.life / v.maxLife;
        v.mesh.position.x += v.vx * dt;
        v.mesh.position.y += v.vy * dt;
        v.mesh.position.z += v.vz * dt;
        v.mesh.scale.z += dt * 3.1;
        v.mesh.scale.x += dt * 0.35;
        v.mat.opacity = Math.max(0, v.baseOpacity * Math.pow(1 - prog, 1.25));
      }
    }

    if (this.blastPool) {
      for (let i = 0; i < this.blastPool.length; i++) {
        const b = this.blastPool[i];
        if (!b.active) continue;
        b.life -= dt;
        if (b.life <= 0) {
          b.active = false;
          b.sprite.visible = false;
          continue;
        }
        live++;
        const prog = 1 - b.life / b.maxLife;
        b.sprite.position.x += b.vx * dt;
        b.sprite.position.y += b.vy * dt;
        b.sprite.position.z += b.vz * dt;
        b.vx *= Math.pow(0.86, dt * 10);
        b.vz *= Math.pow(0.86, dt * 10);
        b.sprite.scale.setScalar(b.baseScale + prog * b.growScale);
        b.mat.opacity = Math.max(0, b.baseOpacity * Math.pow(1 - prog, b.isFlash ? 1.5 : 1.15));
      }
    }
    this.activeCount = live;
  }

  emitSkidMark() {}

  emitTireSmoke() {}
}

export class Vehicle {
  static getBoardReach(type) {
    if (type === 'fighter') return 8.4;
    if (type === 'jet') return 8.2;
    if (type === 'plane') return 7.4;
    if (type === 'boat') return 6.5;
    if (type === 'truck') return 6.4;
    if (type === 'heli') return 5.8;
    return 5.0;
  }

  constructor(scene, type, pos, yaw = 0, name = '', options = {}) {
    this.scene = scene;
    this.type = type;
    this.options = options || {};
    this.paintColor = this.options.paintColor ?? null;
    this.name = name || this.defaultName(type);
    const boundTable = {
      cycle: [0.28, 0.92],
      bike: [0.36, 1.06],
      auto: [0.68, 1.35],
      car: [0.90, 2.15],
      f1: [0.98, 2.35],
      suv: [0.96, 2.22],
      police: [0.96, 2.22],
      truck: [1.24, 3.65],
      heli: [1.28, 3.35],
      plane: [4.20, 3.45],
      jet: [4.90, 4.75],
      fighter: [4.80, 6.20],
      boat: [1.18, 3.10],
    };
    const [bW, bL] = boundTable[type] || [0.92, 2.18];
    this.halfW = bW;
    this.halfL = bL;
    this.group = new THREE.Group();
    this.chassisVisual = new THREE.Group();
    this.group.add(this.chassisVisual);

    this.group.position.copy(pos);
    this.group.rotation.order = 'YXZ';
    this.group.rotation.y = yaw;
    this.spawnPos = pos.clone();
    this.spawnYaw = yaw;

    this.speed = 0;
    this.longVel = 0;
    this.latVel = 0;
    this.yawRate = 0;
    this.steerAngle = 0;
    this.throttlePedal = 0;
    this.longAccel = 0;
    this.latAccel = 0;
    this.gear = 1;
    this.rpmNorm = 0.18;
    this.slipRatio = 0;
    this.isHandbraking = false;
    this.shiftCutTimer = 0;
    this.shiftKickTimer = 0;
    this.suspCompression = 0;
    this.suspCompressionVel = 0;
    this.leanAngle = 0;
    this.prevSpeed = 0;
    this.smoothAccel = 0;
    this.vy = 0;
    this.maxHp = type === 'truck' ? 180 : 150;
    this.hp = this.maxHp;
    this.hitsTaken = 0;
    this.blastSeq = 0;
    this._lastDamageAtMs = -10000;
    this._lastHitFlashAtMs = -10000;
    this._lowHpWarned = false;
    this.onDamageTaken = null;
    this.destroyed = false;
    this.respawnTimer = 0;
    this._raceProtectUntilMs = 0;
    this.sirenOn = false;
    this.smokeTimer = 0;
    this.dustTimer = 0;
    this.skidTimer = 0;
    this.wispTimer = 0;
    this.boostMeter = 100;
    this.isBoosting = false;
    this.boostIntensity = 0;
    this.isHarvesting = false;
    this.harvestFlashTimer = 0;
    this.slipstreaming = false;
    this.catchUpRechargeMul = 1.0;
    this.f1LoopRank = 0;
    this.f1LoopCount = 0;
    this._f1WeavePhase = Math.random() * Math.PI * 2;
    this._f1KerbSparkTimer = 0;
    this._f1Pitch = 0;
    this._f1Heave = 0;
    this.frontWheelPivots = null;
    this._hudRef = null;
    this._hiddenForRace = false;
    this._savedRaceHideState = null;
    this.drsFlapPivot = null;
    this.f1BrakeDiscMat = null;
    this.drsOpen = false;
    this._drsOpenAngle = 0;
    this._brakeHeat = 0;
    this._kerbVibTimer = 0;
    this._onKerb = false;
    this._onBreaker = false;
    this._wasOnBreaker = false;
    this._breakerDipTimer = 0;
    this._tyreSmokeTimer = 0;
    this.autoPopActiveTimer = 0;
    this._f1PopTimer = 0;
    this._prevF1Gear = 1;
    this._f1UpshiftCooldown = 0;
    this._f1ThrottleLiftTime = 0;
    this._f1ThrottlePopCooldown = 0;
    this._f1PrevThrottle = 0;
    this._f1WasBoosting = false;
    this._f1VortexTimer = 0;
    this.fovKickTimer = 0;
    this.exhaustFlameGroup = null;
    this.flameOuterMat = null;
    this.flameCoreMat = null;
    this.flameHaloMat = null;
    this.flameOuterMesh = null;
    this.flameCoreMesh = null;
    this.audioFlags = { braking: false, turning: false, airborne: false, climbing: false, waterStalled: false, speedAbs: 0, rpmNorm: 0.18, slipRatio: 0, gear: 1, throttlePedal: 0, airBrake: false, isBoosting: false, popActive: false, steer: 0 };
    this._fwd = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._tmp = new THREE.Vector3();
    this.kickstand = null;

    this.driverSeat = new THREE.Vector3(0, 0.55, 0);
    this.passengerSeat = new THREE.Vector3(0.45, 0.55, 0);
    this.driver = null;
    this.passenger = null;
    this.remoteControlled = false;
    this.remoteState = null;

    this.wheels = [];
    this.mainRotor = null;
    this.heliTurbines = [];
    this.rotorRpm = 0;
    this.heliBeacon = null;
    this.tailRotor = null;
    this.propeller = null;
    this.jetFans = [];
    this.jetStrobes = [];
    this.jetGearGroup = null;
    this.gearDeploy = 1;
    this.headlight = null;
    this.headlightLensMat = null;
    this.taillightLensMat = null;
    this.reverseLensMat = null;
    this.indicatorLensMat = null;
    this.fogLampMat = null;
    this.steeringWheel = null;
    this.heroHelmet = null;
    this.sirenRed = null;
    this.sirenBlue = null;

    this.buildMesh();
    scene.add(this.group);
  }

  defaultName(type) {
    const names = {
      cycle: 'HERO RANGER CYCLE',
      bike: 'COMMUTER MOTORCYCLE',
      auto: 'BAJAJ RE AUTO RICKSHAW',
      car: 'TATA SEDAN',
      suv: 'MAHINDRA SCORPIO SUV',
      police: 'JHARKHAND POLICE JEEP',
      truck: 'TATA 1613 HIGHWAY TRUCK',
      heli: 'CHANDIL HELICOPTER',
      plane: 'CESSNA 172 SKYHAWK',
      jet: 'CHANDIL EXECUTIVE JET',
      boat: 'CHANDIL DAM SPEEDBOAT',
    };
    return names[type] || 'VEHICLE';
  }

  makePaintMat(color, metalness = 0.68, roughness = 0.14, opts = {}) {
    return getCachedMaterial('std', {
      color,
      metalness: Math.max(0.18, metalness),
      roughness: Math.max(0.08, roughness),
      envMapIntensity: opts.envMapIntensity ?? 1.25,
      bumpMap: opts.bumpMap,
      bumpScale: opts.bumpScale ?? 0.02,
      roughnessMap: opts.roughnessMap,
    });
  }

  makeGlassMat() {
    return SHARED_VEHICLE_GLASS_MAT;
  }

  makeCockpitGlassMat() {
    return SHARED_VEHICLE_COCKPIT_GLASS_MAT;
  }

  addBrakeCaliper(x, y, z, rad, discOffset = 0) {
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.06, rad * 0.24, rad * 0.16), SHARED_CALIPER_MAT);
    cal.position.set(x + discOffset, y + rad * 0.34, z + rad * 0.26);
    cal.rotation.x = -0.45;
    this.chassisVisual.add(cal);
    return cal;
  }

  addContactShadow(w, l) {
    const sh = new THREE.Mesh(VEHICLE_SHADOW_GEO, VEHICLE_SHADOW_MAT);
    sh.scale.set(w, 1, l);
    sh.position.y = 0.04;
    sh.userData.noSSAO = true;
    this.group.add(sh);
  }

  addTube(p1, p2, r, mat, parent = this.chassisVisual) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
    mesh.position.copy(p1).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(mesh);
    return mesh;
  }

  buildMesh() {
    const darkRubber = SHARED_RUBBER_MAT;
    const chromeMat = SHARED_BRUSHED_CHROME_MAT;
    const brushedMetalMat = SHARED_EXHAUST_METAL_MAT;
    const mirrorGlassMat = SHARED_MIRROR_GLASS_MAT;

    const addWheel = (rad, width, x, y, z, thin = false, wheelStyle = null) => {
      const wg = createWheelMesh(rad, width, thin, wheelStyle);
      mergeStaticSubtree(wg);
      wg.position.set(x, y, z);
      this.group.add(wg);
      this.wheels.push(wg);
      return wg;
    };

    if (this.type === 'cycle') {
      this.addContactShadow(0.95, 1.8);
      addWheel(0.35, 0.06, 0, 0.35, 0.62, true);
      addWheel(0.35, 0.06, 0, 0.35, -0.62, true);
      const frameMat = this.makePaintMat(this.paintColor ?? 0x234c78, 0.72, 0.16);
      // Real diamond bicycle frame tubes + chrome stem & handlebar grips
      this.addTube(new THREE.Vector3(0, 0.38, -0.62), new THREE.Vector3(0, 0.84, -0.22), 0.022, frameMat);
      this.addTube(new THREE.Vector3(0, 0.36, -0.04), new THREE.Vector3(0, 0.86, -0.22), 0.024, frameMat);
      this.addTube(new THREE.Vector3(0, 0.84, -0.22), new THREE.Vector3(0, 0.86, 0.42), 0.024, frameMat);
      this.addTube(new THREE.Vector3(0, 0.36, -0.04), new THREE.Vector3(0, 0.82, 0.42), 0.024, frameMat);
      this.addTube(new THREE.Vector3(0, 0.35, 0.62), new THREE.Vector3(0, 0.98, 0.42), 0.022, chromeMat);
      // Brushed chrome handlebars & matte black rubber grips (fixed rigidly to chassis)
      this.addTube(new THREE.Vector3(-0.22, 0.98, 0.42), new THREE.Vector3(0.22, 0.98, 0.42), 0.017, chromeMat);
      this.addTube(new THREE.Vector3(-0.29, 0.98, 0.42), new THREE.Vector3(-0.20, 0.98, 0.42), 0.022, darkRubber);
      this.addTube(new THREE.Vector3(0.20, 0.98, 0.42), new THREE.Vector3(0.29, 0.98, 0.42), 0.022, darkRubber);
      // Saddle
      const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 4, 6), darkRubber);
      saddle.rotation.x = Math.PI / 2;
      saddle.position.set(0, 0.89, -0.24);
      this.chassisVisual.add(saddle);
      // Curved Steel Fenders, Open Chainring Ring, Pedals, Rear Luggage Carrier & Front Commuter Basket
      const fenderGeo = new THREE.TorusGeometry(0.38, 0.026, 5, 10, Math.PI * 0.95);
      for (const wz of [0.62, -0.62]) {
        const fg = new THREE.Mesh(fenderGeo, frameMat);
        fg.rotation.y = Math.PI / 2;
        fg.position.set(0, 0.36, wz);
        this.chassisVisual.add(fg);
      }
      const sprocket = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 5, 12), chromeMat);
      sprocket.rotation.y = Math.PI / 2;
      sprocket.position.set(0.05, 0.36, -0.04);
      const chainHub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 8), SHARED_DARK_TITANIUM_MAT);
      chainHub.rotation.z = Math.PI / 2;
      chainHub.position.set(0.05, 0.36, -0.04);
      this.chassisVisual.add(sprocket, chainHub);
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
      // Subtle parked kickstand (folds/hides while riding)
      this.kickstand = this.addTube(new THREE.Vector3(-0.04, 0.34, -0.18), new THREE.Vector3(-0.20, 0.03, -0.26), 0.011, chromeMat);

      this.driverSeat.set(0, 0.58, -0.22);
      this.passengerSeat.set(0, 0.54, -0.58);
      this.radius = 0.8;
    } else if (this.type === 'bike') {
      this.addContactShadow(1.1, 2.2);
      const bName = (this.name || '').toLowerCase();
      const isClassic = bName.includes('classic') || bName.includes('enfield') || bName.includes('bullet');
      const isSport = bName.includes('pulsar') || bName.includes('apache') || bName.includes('rtr');
      const bikeWheelStyle = isClassic ? 'wire' : 'bike_alloy';

      addWheel(0.35, 0.14, 0, 0.35, 0.72, false, bikeWheelStyle);
      addWheel(0.35, 0.16, 0, 0.35, -0.72, false, bikeWheelStyle);
      this.addBrakeCaliper(0, 0.35, 0.72, 0.35, 0.054);
      if (isSport) this.addBrakeCaliper(0, 0.35, -0.72, 0.35, 0.058);

      const frameMat = this.makePaintMat(0x16191f, 0.56, 0.26, { clearcoatRoughness: 0.14 });
      const tankMat = this.makePaintMat(this.paintColor ?? 0x9e1b1b, 0.78, 0.12, { clearcoatRoughness: 0.1 });
      const bg = getBikeGeos();
      const exhaustMat = SHARED_EXHAUST_METAL_MAT;
      const leatherMat = new THREE.MeshStandardMaterial({
        color: isClassic ? 0x3b2214 : 0x15181d,
        roughness: 0.74,
        metalness: 0.06,
        normalMap: VEHICLE_PBR.tyreNorm,
        normalScale: new THREE.Vector2(0.14, 0.14),
        roughnessMap: VEHICLE_PBR.tyreRough,
      });
      const brassBadgeMat = new THREE.MeshStandardMaterial({ color: 0xe3b450, metalness: 0.92, roughness: 0.18, envMapIntensity: 1.65 });

      // Brushed Alloy Engine Crankcase + Finned Cylinder Block + Rear Swingarm & Suspension
      const crankcase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.38, 14), brushedMetalMat);
      crankcase.rotation.z = Math.PI / 2;
      crankcase.position.set(0, 0.45, 0.04);
      const clutchCover = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.41, 14), chromeMat);
      clutchCover.rotation.z = Math.PI / 2;
      clutchCover.position.set(0, 0.45, 0.02);
      this.chassisVisual.add(crankcase, clutchCover);

      for (let fy = 0; fy < 5; fy++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.22), brushedMetalMat);
        fin.position.set(0, 0.56 + fy * 0.042, 0.09);
        this.chassisVisual.add(fin);
      }
      // Perimeter Box-Section Swingarm + Twin Gas-Charged Coilover Shocks (or Monoshock for Sport)
      for (const sx of [-0.12, 0.12]) {
        this.addTube(new THREE.Vector3(sx, 0.35, -0.72), new THREE.Vector3(sx, 0.43, -0.10), 0.022, isSport ? chromeMat : frameMat);
        this.addTube(new THREE.Vector3(sx * 1.15, 0.36, -0.68), new THREE.Vector3(sx * 1.15, 0.72, -0.44), 0.025, chromeMat);
        const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), darkRubber);
        peg.rotation.z = Math.PI / 2;
        peg.position.set(sx * 1.45, 0.36, 0.02);
        this.chassisVisual.add(peg);
      }

      // Twin Front Telescopic Forks (Inverted Gold Fork Legs on Apache/Pulsar!) + Triple Clamp
      const forkMat = isSport ? brassBadgeMat : chromeMat;
      this.addTube(new THREE.Vector3(-0.105, 0.35, 0.72), new THREE.Vector3(-0.105, 1.02, 0.46), 0.027, forkMat);
      this.addTube(new THREE.Vector3(0.105, 0.35, 0.72), new THREE.Vector3(0.105, 1.02, 0.46), 0.027, forkMat);
      const yokes = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.09), brushedMetalMat);
      yokes.position.set(0, 0.99, 0.48);
      this.chassisVisual.add(yokes);

      // Handlebars + Lever Perches + Rubber Grips (rigidly fixed to fork/chassis)
      this.addTube(new THREE.Vector3(-0.36, 1.05, 0.45), new THREE.Vector3(0.36, 1.05, 0.45), 0.018, brushedMetalMat);
      for (const sx of [-0.30, 0.30]) {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.13, 10), darkRubber);
        grip.rotation.z = Math.PI / 2;
        grip.position.set(sx, 1.05, 0.45);
        this.chassisVisual.add(grip);
      }

      // Upswept Swept Exhaust Header + Brushed Metallic Canister Muffler & Heatshield
      this.addTube(new THREE.Vector3(0.14, 0.54, 0.24), new THREE.Vector3(0.17, 0.34, 0.14), 0.024, chromeMat);
      if (isSport) {
        this.addTube(new THREE.Vector3(0.17, 0.34, 0.14), new THREE.Vector3(0.19, 0.48, -0.62), 0.036, exhaustMat);
        const canister = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.42, 14), exhaustMat);
        canister.rotation.x = Math.PI / 2 - 0.22;
        canister.position.set(0.19, 0.50, -0.58);
        const exhTip = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.054, 0.08, 14), chromeMat);
        exhTip.rotation.x = Math.PI / 2 - 0.22;
        exhTip.position.set(0.19, 0.55, -0.78);
        this.chassisVisual.add(canister, exhTip);
      } else {
        this.addTube(new THREE.Vector3(0.17, 0.34, 0.14), new THREE.Vector3(0.19, 0.36, -0.82), 0.048, exhaustMat);
        const exhHeatShield = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, 0.44), brushedMetalMat);
        exhHeatShield.position.set(0.225, 0.36, -0.44);
        this.chassisVisual.add(exhHeatShield);
      }

      // Sculpted Clearcoat Teardrop Fuel Tank + Chrome Fuel Cap + Tapered Fairings
      const tank = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), tankMat);
      tank.scale.set(0.80, 0.65, 1.40);
      tank.position.set(0, 0.88, 0.24);
      tank.castShadow = true;
      const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.025, 12), chromeMat);
      fuelCap.position.set(0, 1.035, 0.28);
      this.chassisVisual.add(tank, fuelCap);

      for (const sx of [-1, 1]) {
        if (isClassic) {
          const pad = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.09, 0.22), darkRubber);
          pad.position.set(sx * 0.175, 0.86, 0.18);
          const badge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.045, 0.16), brassBadgeMat);
          badge.position.set(sx * 0.182, 0.90, 0.32);
          this.chassisVisual.add(pad, badge);
        } else if (isSport) {
          const shroud = new THREE.Mesh(bg.shroudGeo, tankMat);
          shroud.position.set(sx * 0.175, 0.78, 0.22);
          shroud.rotation.y = sx * -0.14;
          const badge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.18), chromeMat);
          badge.position.set(sx * 0.195, 0.90, 0.28);
          this.chassisVisual.add(shroud, badge);
        }
      }
      if (isSport) {
        // Under-engine sculpted beveled belly cowl (no blocky cube!)
        const bellyCowl = new THREE.Mesh(bg.bellyGeo, tankMat);
        bellyCowl.position.set(0, 0.29, 0.12);
        this.chassisVisual.add(bellyCowl);
      }

      // Contoured Leather/Vinyl Saddle + Side Battery Panels + Grab Rail
      const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.56, 8, 14), leatherMat);
      seat.rotation.x = Math.PI / 2;
      seat.scale.set(1.0, 0.68, 1.0);
      seat.position.set(0, 0.78, -0.28);
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.34), frameMat);
      sidePanel.position.set(0, 0.66, -0.18);
      const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 6, 14, Math.PI), chromeMat);
      grabRail.rotation.x = Math.PI / 2;
      grabRail.rotation.z = Math.PI;
      grabRail.position.set(0, 0.79, -0.62);
      this.chassisVisual.add(seat, sidePanel, grabRail);

      // Beveled Front & Rear Mudguards + Clearcoat Headlamp Cowl / Flyscreen
      const fenderMat = isClassic ? chromeMat : tankMat;
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.44), isClassic ? chromeMat : frameMat);
      fender.position.set(0, 0.68, -0.75);
      fender.rotation.x = -0.32;
      const frontFender = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.046, 8, 16, Math.PI * 0.76), fenderMat);
      frontFender.rotation.y = Math.PI / 2;
      frontFender.position.set(0, 0.36, 0.72);
      const dashVisor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.17, isSport ? 0.22 : 0.15, 14, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
        this.makeCockpitGlassMat()
      );
      dashVisor.position.set(0, isSport ? 1.11 : 1.07, 0.48);
      dashVisor.rotation.x = -0.52;
      const speedoDial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12), chromeMat);
      speedoDial.rotation.x = 0.7;
      speedoDial.position.set(0, 1.07, 0.48);
      this.chassisVisual.add(fender, frontFender, dashVisor, speedoDial);

      // Sculpted Aerodynamic Side Mirrors with Reflective Lenses + Amber Turn Indicators
      for (const sx of [-0.28, 0.28]) {
        this.addTube(new THREE.Vector3(sx, 1.05, 0.46), new THREE.Vector3(sx * 1.18, 1.22, 0.47), 0.011, brushedMetalMat);
        const mirrorHead = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), frameMat);
        mirrorHead.scale.set(1.25, 0.65, 0.50);
        mirrorHead.position.set(sx * 1.22, 1.22, 0.47);
        const mLens = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.048), mirrorGlassMat);
        mLens.rotation.y = Math.PI;
        mLens.position.set(sx * 1.22, 1.22, 0.440);
        const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffaa22, emissive: 0xff8800, emissiveIntensity: 0.95 }));
        indicator.position.set(sx * 0.62, 0.94, 0.58);
        this.chassisVisual.add(mirrorHead, mLens, indicator);
      }
      // Chrome-Bezel Projector Headlamp + LED DRL Halo + Twin LED Taillight Cluster
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff5dc, emissive: 0xffe9b5, emissiveIntensity: 0.55 });
      const lampShell = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.09, 0.13, 16), isClassic ? chromeMat : frameMat);
      lampShell.rotation.x = Math.PI / 2;
      lampShell.position.set(0, 0.94, 0.56);
      const lampBezel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.016, 8, 18), chromeMat);
      lampBezel.position.set(0, 0.94, 0.62);
      const lampInnerRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.008, 6, 16), SHARED_DARK_TITANIUM_MAT);
      lampInnerRing.position.set(0, 0.94, 0.623);
      const lampGlass = new THREE.Mesh(new THREE.CircleGeometry(0.10, 16), this.headlightLensMat);
      lampGlass.position.set(0, 0.94, 0.622);
      this.chassisVisual.add(lampShell, lampBezel, lampInnerRing, lampGlass);
      // Subtle parked side stand (folds/hides while riding)
      this.kickstand = this.addTube(new THREE.Vector3(-0.08, 0.32, -0.14), new THREE.Vector3(-0.24, 0.03, -0.24), 0.014, frameMat);

      this.taillightLensMat = new THREE.MeshStandardMaterial({ color: 0x991111, emissive: 0xff1e1e, emissiveIntensity: 0.65 });
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.06), this.taillightLensMat);
      tl.position.set(0, 0.74, -0.94);
      const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.02), new THREE.MeshStandardMaterial({ color: 0xe6e8eb }));
      plateR.position.set(0, 0.62, -0.92);
      this.chassisVisual.add(tl, plateR);

      this.driverSeat.set(0, 0.72, -0.22);
      this.passengerSeat.set(0, 0.76, -0.54);
      this.radius = 1.0;
    } else if (this.type === 'car' || this.type === 'police' || this.type === 'suv') {
      this.addContactShadow(2.7, 5.1);
      const isPolice = this.type === 'police';
      const isSuv = this.type === 'suv' || isPolice;
      const cg = getCarCabinGeos();
      const bodyColor = isPolice ? 0xf2f0ea : (this.paintColor ?? (this.type === 'suv' ? 0x28333f : 0x566472));
      const bodyMat = this.makePaintMat(
        bodyColor,
        isPolice ? 0.22 : 0.44,
        isPolice ? 0.36 : 0.24,
        { envMapIntensity: isPolice ? 0.85 : 1.15 }
      );
      const exhaustMat = SHARED_EXHAUST_METAL_MAT;
      const cabinGlassMat = SHARED_VEHICLE_COCKPIT_GLASS_MAT;

      // 1. Sculpted Lower Body Shell with Cut-Out Wheel Arches + Merged Recessed Wheel Wells/Trim + Hollow Glazed Roof Canopy
      const bodyMesh = new THREE.Mesh(isSuv ? SHARED_SUV_GEO : SHARED_SEDAN_GEO, bodyMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      const roofMesh = new THREE.Mesh(isSuv ? cg.suvRoofGeo : cg.sedanRoofGeo, bodyMat);
      const darkTrimMesh = new THREE.Mesh(isSuv ? cg.suvTrimGeo : cg.sedanTrimGeo, SHARED_WHEEL_WELL_MAT);
      this.chassisVisual.add(bodyMesh, roofMesh, darkTrimMesh);

      // Structural Raked A/C Pillars + Flush Clearcoat Reflective Cabin Glazing
      const pBeltY = isSuv ? 1.07 : 0.97;
      const pRoofY = isSuv ? 1.64 : 1.46;
      const pSideX = isSuv ? 0.80 : 0.76;
      for (const sx of [-1, 1]) {
        this.addTube(new THREE.Vector3(sx * (pSideX + 0.04), pBeltY, isSuv ? 1.00 : 0.96), new THREE.Vector3(sx * (pSideX - 0.05), pRoofY, isSuv ? 0.54 : 0.40), 0.036, bodyMat);
        this.addTube(new THREE.Vector3(sx * (pSideX + 0.04), pBeltY, isSuv ? -1.96 : -1.42), new THREE.Vector3(sx * (pSideX - 0.05), pRoofY, isSuv ? -1.58 : -0.78), 0.044, bodyMat);
        const sidePane = new THREE.Mesh(
          new THREE.PlaneGeometry(isSuv ? 2.18 : 1.56, isSuv ? 0.52 : 0.44),
          cabinGlassMat
        );
        sidePane.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        sidePane.rotation.order = 'YXZ';
        sidePane.rotation.x = sx * -0.11;
        sidePane.position.set(sx * pSideX, (pBeltY + pRoofY) * 0.5, isSuv ? -0.52 : -0.22);
        this.chassisVisual.add(sidePane);
      }
      const fGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.52, isSuv ? 0.72 : 0.74), cabinGlassMat);
      fGlass.position.set(0, (pBeltY + pRoofY) * 0.5, isSuv ? 0.78 : 0.69);
      fGlass.rotation.x = isSuv ? -0.76 : -0.82;
      const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.50, isSuv ? 0.68 : 0.72), cabinGlassMat);
      rGlass.position.set(0, (pBeltY + pRoofY) * 0.5, isSuv ? -1.78 : -1.10);
      rGlass.rotation.y = Math.PI;
      rGlass.rotation.x = isSuv ? -0.62 : -0.78;
      this.chassisVisual.add(fGlass, rGlass);

      // Door Handles & Sculpted Teardrop Aerodynamic Side Mirrors with True Reflective Glass Faces
      for (const sx of [-1, 1]) {
        const mx = sx * 1.02;
        const my = isSuv ? 1.14 : 1.02;
        this.addTube(new THREE.Vector3(sx * 0.88, my - 0.04, 0.76), new THREE.Vector3(mx, my, 0.74), 0.018, darkRubber);
        const mirrorCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), bodyMat);
        mirrorCap.scale.set(1.22, 0.62, 0.75);
        mirrorCap.position.set(mx, my, 0.74);
        const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.074), mirrorGlassMat);
        mirrorGlass.rotation.y = Math.PI;
        mirrorGlass.position.set(mx, my, 0.672);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.036, 0.16), chromeMat);
        handle.position.set(sx * 0.92, 0.92, -0.04);
        this.chassisVisual.add(mirrorCap, mirrorGlass, handle);
      }

      if (isSuv) {
        for (const rx of [-0.66, 0.66]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 1.9), brushedMetalMat);
          rail.position.set(rx, 1.72, -0.55);
          const boardTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 1.60), brushedMetalMat);
          boardTrim.position.set((rx > 0 ? 1 : -1) * 1.05, 0.36, 0);
          this.chassisVisual.add(rail, boardTrim);
        }
      }

      const grilleBezel = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.30, 0.05), chromeMat);
      grilleBezel.position.set(0, isSuv ? 0.74 : 0.6, 2.205);
      this.chassisVisual.add(grilleBezel);
      for (const gx of [-0.42, -0.21, 0, 0.21, 0.42]) {
        const gBar = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.23, 0.095), chromeMat);
        gBar.position.set(gx, isSuv ? 0.74 : 0.6, 2.23);
        this.chassisVisual.add(gBar);
      }
      const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 14), chromeMat);
      badge.rotation.x = Math.PI / 2;
      badge.position.set(0, isSuv ? 0.76 : 0.62, 2.27);

      // Merged Cabin Interior Seats + Dashboard + Glowing Screen & Gauge Dials
      const intMat = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.74 });
      const intMesh = new THREE.Mesh(isSuv ? cg.suvIntGeo : cg.sedanIntGeo, intMat);
      const dashY = isSuv ? 1.12 : 1.01;
      const dashScreen = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.12, 0.03),
        new THREE.MeshStandardMaterial({ color: 0x18a0fb, emissive: 0x1478c8, emissiveIntensity: 1.25 })
      );
      dashScreen.position.set(0, dashY + 0.06, 0.50);
      const dialGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.08, 0.025),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.15 })
      );
      dialGlow.position.set(-0.42, dashY + 0.07, 0.52);
      this.chassisVisual.add(intMesh, dashScreen, dialGlow);

      // Rotating 3-spoke cabin steering wheel
      this.steeringWheel = new THREE.Group();
      this.steeringWheel.position.set(-0.42, dashY + 0.01, 0.46);
      this.steeringWheel.rotation.x = 0.42;
      const carSwRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.020, 6, 16), darkRubber);
      this.steeringWheel.add(carSwRim);
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.015), brushedMetalMat);
        sp.rotation.z = (k * Math.PI * 2) / 3;
        sp.position.set(-Math.sin(sp.rotation.z) * 0.075, Math.cos(sp.rotation.z) * 0.075, 0);
        this.steeringWheel.add(sp);
      }
      this.chassisVisual.add(this.steeringWheel);

      // Shark-fin roof antenna & Dual Brushed Stainless Exhaust Tips + Plates
      const finAnt = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 4), bodyMat);
      finAnt.position.set(0, isSuv ? 1.76 : 1.56, -1.05);
      this.chassisVisual.add(finAnt);
      for (const ex of [-0.52, 0.52]) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.20, 14), exhaustMat);
        tip.rotation.x = Math.PI / 2;
        tip.position.set(ex, 0.32, -2.20);
        this.chassisVisual.add(tip);
      }
      this.chassisVisual.add(badge);
      const pAssets = isPolice ? getPoliceVisualAssets() : null;
      const plateIdx = this.options.policeVariant === 'van' ? 2 : (this.name?.includes('2') ? 1 : 0);
      const plateMat = pAssets ? pAssets.plates[plateIdx] : new THREE.MeshStandardMaterial({ color: 0xe6e8eb });
      const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.04), plateMat);
      plateF.position.set(0, 0.48, 2.24);
      const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.04), plateMat);
      plateR.position.set(0, 0.56, -2.18);
      const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.08, 0.18), brushedMetalMat);
      lowerLip.position.set(0, 0.31, 2.19);
      this.chassisVisual.add(plateF, plateR, lowerLip);

      addWheel(0.39, 0.24, -0.92, 0.39, 1.32, false, 'alloy');
      addWheel(0.39, 0.24, 0.92, 0.39, 1.32, false, 'alloy');
      addWheel(0.39, 0.24, -0.92, 0.39, -1.32, false, 'alloy');
      addWheel(0.39, 0.24, 0.92, 0.39, -1.32, false, 'alloy');
      for (const [cx, cz] of [[-0.92, 1.32], [0.92, 1.32], [-0.92, -1.32], [0.92, -1.32]]) {
        this.addBrakeCaliper(cx, 0.39, cz, 0.39, cx > 0 ? 0.06 : -0.06);
      }

      // LED Projector Headlights + DRL Brow Strips & Sculpted Taillight Clusters
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffecc2, emissiveIntensity: 0.95 });
      const hlBucketMat = new THREE.MeshStandardMaterial({ color: 0x101318, metalness: 0.6, roughness: 0.25 });
      const drlMat = new THREE.MeshStandardMaterial({ color: 0xeaf6ff, emissive: 0xcbe8ff, emissiveIntensity: 1.25 });
      for (const sx of [-0.68, 0.68]) {
        const hlBucket = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.17, 0.07), hlBucketMat);
        hlBucket.position.set(sx, isSuv ? 0.82 : 0.72, 2.165);
        const hlLens = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.085), this.headlightLensMat);
        hlLens.position.set(sx, isSuv ? 0.82 : 0.72, 2.17);
        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.092), drlMat);
        drl.position.set(sx, (isSuv ? 0.82 : 0.72) + 0.075, 2.172);
        this.chassisVisual.add(hlBucket, hlLens, drl);
      }

      this.taillightLensMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xff2222, emissiveIntensity: 1.05 });
      const revMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, emissive: 0xdbeafe, emissiveIntensity: 0.10 });
      this.reverseLensMat = revMat;
      const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 0.14), SHARED_WHEEL_WELL_MAT);
      rearBumper.position.set(0, 0.36, -2.18);
      this.chassisVisual.add(rearBumper);
      for (const sx of [-0.68, 0.68]) {
        const tlBucket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.19, 0.065), hlBucketMat);
        tlBucket.position.set(sx, isSuv ? 0.86 : 0.76, -2.155);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.13, 0.085), this.taillightLensMat);
        tl.position.set(sx, isSuv ? 0.86 : 0.76, -2.165);
        const revBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.092), revMat);
        revBar.position.set(sx * 0.92, isSuv ? 0.82 : 0.72, -2.17);
        this.chassisVisual.add(tlBucket, tl, revBar);
      }

      if (isPolice) {
        const pStripeMat = this.makePaintMat(0x182b49, 0.62, 0.16, { clearcoatRoughness: 0.1 });
        // Crisp Jharkhand Police Door Livery + Chevron Decals (clear of wheel-well arches)
        const doorStripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 1.56), pAssets.doorLiveryMat);
        doorStripe.position.set(0, 0.90, 0);
        const frontStripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 0.34), pStripeMat);
        frontStripe.position.set(0, 0.92, 1.98);
        const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.16, 0.34), pStripeMat);
        rearStripe.position.set(0, 0.92, -1.96);
        this.chassisVisual.add(doorStripe, frontStripe, rearStripe);
        // Windshield Wipers + Lower Fog Lamps + Rear Spoiler
        for (const wx of [-0.36, 0.26]) {
          const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.02), darkRubber);
          wiper.position.set(wx, 1.12, 0.98);
          wiper.rotation.z = 0.22;
          this.chassisVisual.add(wiper);
        }
        const fogMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffe8a3, emissiveIntensity: 0.7 });
        for (const fx of [-0.66, 0.66]) {
          const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 10), fogMat);
          fog.rotation.x = Math.PI / 2;
          fog.position.set(fx, 0.46, 2.21);
          this.chassisVisual.add(fog);
        }
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 0.24), pStripeMat);
        spoiler.position.set(0, 1.66, -1.86);
        this.chassisVisual.add(spoiler);
        // Heavy Steel Police Front Bullbar + Bash Plate
        const bullBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.20), darkRubber);
        bullBase.position.set(0, 0.48, 2.34);
        const bullTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.08), darkRubber);
        bullTop.position.set(0, 0.82, 2.36);
        for (const bx of [-0.46, 0.46]) {
          const upright = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.08), darkRubber);
          upright.position.set(bx, 0.64, 2.35);
          this.chassisVisual.add(upright);
        }
        // Aerodynamic Lightbar Housing Center Bridge + Additive Strobe Flares
        const barRack = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.28), brushedMetalMat);
        barRack.position.set(0, 1.72, -0.3);
        const barCenter = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.25), chromeMat);
        barCenter.position.set(0, 1.78, -0.3);
        this.chassisVisual.add(bullBase, bullTop, barRack, barCenter);

        this.sirenRed = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.15, 0.24),
          new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 0.25, roughness: 0.12 })
        );
        this.sirenRed.position.set(-0.34, 1.79, -0.3);
        this.sirenRedFlare = new THREE.Sprite(pAssets.redFlareMat.clone());
        this.sirenRedFlare.scale.set(1.35, 1.35, 1);
        this.sirenRedFlare.position.copy(this.sirenRed.position);
        this.chassisVisual.add(this.sirenRed, this.sirenRedFlare);

        this.sirenBlue = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.15, 0.24),
          new THREE.MeshStandardMaterial({ color: 0x2266ff, emissive: 0x2266ff, emissiveIntensity: 0.25, roughness: 0.12 })
        );
        this.sirenBlue.position.set(0.34, 1.79, -0.3);
        this.sirenBlueFlare = new THREE.Sprite(pAssets.blueFlareMat.clone());
        this.sirenBlueFlare.scale.set(1.35, 1.35, 1);
        this.sirenBlueFlare.position.copy(this.sirenBlue.position);
        this.chassisVisual.add(this.sirenBlue, this.sirenBlueFlare);

        if (this.options.policeVariant === 'van') {
          const vanCage = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.78, 2.30), pAssets.vanPanelMat);
          vanCage.position.set(0, 1.52, -0.94);
          const vanMeshMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.62, metalness: 0.62 });
          // Protective steel jali bars over side & windshield glass + roof cargo rack + rear footsteps
          for (const sx of [-0.99, 0.99]) {
            for (let jz = -1.65; jz <= -0.25; jz += 0.22) {
              const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), vanMeshMat);
              bar.position.set(sx, 1.56, jz);
              this.chassisVisual.add(bar);
            }
          }
          for (let wx = -0.62; wx <= 0.62; wx += 0.21) {
            const wBar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.66, 6), vanMeshMat);
            wBar.position.set(wx, 1.36, 0.80);
            wBar.rotation.x = -0.76;
            this.chassisVisual.add(wBar);
          }
          const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.12, 1.85), vanMeshMat);
          roofRack.position.set(0, 1.97, -0.94);
          const rearStep = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.28), brushedMetalMat);
          rearStep.position.set(0, 0.30, -2.26);
          this.chassisVisual.add(vanCage, roofRack, rearStep);
        }
      }

      this.driverSeat.set(-0.42, isSuv ? 0.28 : 0.14, 0.12);
      this.passengerSeat.set(0.42, isSuv ? 0.28 : 0.14, 0.12);
      this.radius = 2.05;
    } else if (this.type === 'f1') {
      buildF1HeroCar(this, this.options.f1Livery || resolveF1LiveryKey(this.name, this.paintColor), {
        mirrorGlassMat: SHARED_MIRROR_GLASS_MAT,
        vehiclePbr: VEHICLE_PBR,
      });
      if (this.options.f1Number) this.f1Number = String(this.options.f1Number);
    } else if (this.type === 'heli') {
      this.addContactShadow(4.6, 7.2);
      const hg = getHeliGeos();
      const isPoliceHeli = Boolean(this.options.isPoliceHeli);
      const hullMat = this.makePaintMat(isPoliceHeli ? 0x102038 : 0x183049, 0.74, 0.14, { roughnessMap: VEHICLE_PBR.aircraftPanelRough });
      const upperMat = this.makePaintMat(isPoliceHeli ? 0xf8fafc : 0xf2f5f9, 0.54, 0.16, { roughnessMap: VEHICLE_PBR.aircraftPanelRough });
      const stripeMat = this.makePaintMat(isPoliceHeli ? 0xdc2626 : 0xdfa742, 0.72, 0.18, { clearcoatRoughness: 0.08 });
      const darkMetal = SHARED_DARK_TITANIUM_MAT;
      const glassMat = this.makeCockpitGlassMat();

      // 1. Sculpted Bell-429 / Airbus H145 Teardrop Aerodynamic Fuselage + Sleek Lower Chin Radome
      const hull = new THREE.Mesh(hg.hullGeo, hullMat);
      hull.castShadow = true;
      hull.receiveShadow = true;
      const noseCap = new THREE.Mesh(hg.noseRadomeGeo, hullMat);
      noseCap.scale.set(0.56, 0.42, 0.62);
      noseCap.position.set(0, 0.82, 2.38);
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

      // Upper Turboshaft Transmission Cowl + Recessed Chrome Intake Rings with 3D Spinning Turbine Fans + Exhausts
      const engDeck = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.62, 6, 16), upperMat);
      engDeck.rotation.x = Math.PI / 2;
      engDeck.scale.set(1.24, 0.74, 1.0);
      engDeck.position.set(0, 2.36, -0.26);
      this.chassisVisual.add(engDeck);
      this.heliTurbines = [];
      for (const sx of [-0.34, 0.34]) {
        const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.024, 10, 20), chromeMat);
        intakeRing.position.set(sx, 2.40, 0.70);
        const intakeDuct = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.85, side: THREE.BackSide }));
        intakeDuct.rotation.x = Math.PI / 2;
        intakeDuct.position.set(sx, 2.40, 0.52);
        const turbFan = new THREE.Group();
        turbFan.position.set(sx, 2.40, 0.58);
        const tSp = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.10, 10), chromeMat);
        tSp.rotation.x = Math.PI / 2;
        turbFan.add(tSp);
        for (let b = 0; b < 8; b++) {
          const tb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.032, 0.012), brushedMetalMat);
          const ang = (b * Math.PI * 2) / 8;
          tb.position.set(Math.cos(ang) * 0.075, Math.sin(ang) * 0.075, 0);
          tb.rotation.z = ang;
          tb.rotation.y = 0.36;
          turbFan.add(tb);
        }
        this.heliTurbines.push(turbFan);
        const exhaust = new THREE.Mesh(hg.exhaustGeo, SHARED_EXHAUST_METAL_MAT);
        exhaust.position.set(sx, 2.34, -1.32);
        this.chassisVisual.add(intakeRing, intakeDuct, turbFan, exhaust);
      }

      // Wire-Strike Cutters + Nose Gimbal FLIR Sensor Ball + High-Intensity Searchlight
      const wireTop = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.20), darkMetal);
      wireTop.position.set(0, 2.24, 1.25);
      wireTop.rotation.x = -0.35;
      const flirBall = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), darkMetal);
      flirBall.position.set(0, 0.56, 2.66);
      const flirLens = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: 0x164e63, metalness: 0.78, roughness: 0.06, envMapIntensity: 1.9 }));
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

      // Contoured Open-Ended Curved Clearcoat Canopy Windshield matching backward fuselage rake + Flush Mullions
      const fGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.60, 0.70, 0.88, 22, 1, true, -Math.PI * 0.40, Math.PI * 0.80),
        glassMat
      );
      fGlass.scale.set(0.88, 1.0, 0.76);
      fGlass.position.set(0, 1.56, 1.36);
      fGlass.rotation.x = -0.56;
      for (const px of [-0.46, 0, 0.46]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(px === 0 ? 0.036 : 0.032, 0.58, 0.036), darkMetal);
        pillar.position.set(px, 1.62, px === 0 ? 1.84 : 1.72);
        pillar.rotation.x = -0.62;
        pillar.rotation.z = -px * 0.16;
        this.chassisVisual.add(pillar);
      }
      const tailWarn = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.22, 14), stripeMat);
      tailWarn.rotation.x = Math.PI / 2;
      tailWarn.position.set(0, 1.65, -4.45);
      const sGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 1.38), glassMat);
      sGlassL.position.set(-0.90, 1.56, 0.52);
      const sGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.64, 1.38), glassMat);
      sGlassR.position.set(0.90, 1.56, 0.52);
      this.chassisVisual.add(fGlass, tailWarn, sGlassL, sGlassR);

      // Tapered Oval Tailboom, True Shrouded Fenestron Fin, Swept Horizontal Stabilizers & Endplate Winglets
      const tail = new THREE.Mesh(hg.tailboomGeo, hullMat);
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
      const helmetMat = new THREE.MeshStandardMaterial({ color: 0x15181e, metalness: 0.56, roughness: 0.16, envMapIntensity: 1.5 });
      const visorMat = new THREE.MeshStandardMaterial({ color: 0x0c141d, metalness: 0.78, roughness: 0.06, envMapIntensity: 1.9 });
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
      this.chassisVisual.add(this.mainRotor);
      this.heliBlurDisc = new THREE.Mesh(
        new THREE.CircleGeometry(4.25, 28),
        new THREE.MeshBasicMaterial({ map: HELI_ROTOR_BLUR_TEX, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
      );
      this.heliBlurDisc.rotation.x = -Math.PI / 2;
      this.heliBlurDisc.position.y = 0.04;
      this.heliBlurDisc.castShadow = false;
      this.mainRotor.add(this.heliBlurDisc);

      if (isPoliceHeli) {
        const hpAssets = getPoliceVisualAssets();
        for (const sx of [-1, 1]) {
          const sideDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.44), hpAssets.heliLiveryMat);
          sideDecal.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
          sideDecal.position.set(sx * 0.96, 1.06, -0.35);
          this.chassisVisual.add(sideDecal);
        }
        this.sirenRed = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 0.4 })
        );
        this.sirenRed.position.set(-0.42, 0.56, 2.02);
        this.sirenBlue = new THREE.Mesh(
          new THREE.SphereGeometry(0.08, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0x2266ff, emissive: 0x2266ff, emissiveIntensity: 0.4 })
        );
        this.sirenBlue.position.set(0.42, 0.56, 2.02);
        this.chassisVisual.add(this.sirenRed, this.sirenBlue);
      }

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
      const jg = getJetGeos();
      const planeMat = this.makePaintMat(0xf1f4f8, 0.45, 0.16, { roughnessMap: VEHICLE_PBR.aircraftPanelRough });
      const stripeMat = this.makePaintMat(0x9a1f24, 0.52, 0.18, { clearcoatRoughness: 0.09 });
      const trimMat = this.makePaintMat(0xd6a44e, 0.72, 0.18, { clearcoatRoughness: 0.1 });
      const glassMat = this.makeCockpitGlassMat();

      // Contoured Cessna 172 Skyhawk Engine Cowling (`LatheGeometry`) + Recessed Air Intakes + Streamlined Cabin + Tapered Empennage
      const cowl = new THREE.Mesh(pg.cowlGeo, planeMat);
      cowl.position.set(0, 1.15, 2.13);
      for (const cx of [-0.26, 0.26]) {
        const cowlIntakeRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 16), chromeMat);
        cowlIntakeRim.position.set(cx, 1.12, 2.71);
        const cowlIntakeHole = new THREE.Mesh(new THREE.CircleGeometry(0.10, 12), SHARED_WHEEL_WELL_MAT);
        cowlIntakeHole.position.set(cx, 1.12, 2.70);
        this.chassisVisual.add(cowlIntakeRim, cowlIntakeHole);
      }

      const cabinBody = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.70, 1.90, 20), planeMat);
      cabinBody.rotation.x = Math.PI / 2;
      cabinBody.position.set(0, 1.15, 0.50);
      cabinBody.castShadow = true;

      const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(0.70, 0.16, 2.72, 20), planeMat);
      tailCone.rotation.x = Math.PI / 2;
      tailCone.position.set(0, 1.18, -1.78);

      const liveryBand = new THREE.Mesh(new THREE.CylinderGeometry(0.764, 0.71, 1.88, 20, 1, false, Math.PI * 0.38, Math.PI * 0.24), stripeMat);
      liveryBand.rotation.x = Math.PI / 2;
      liveryBand.position.set(0, 1.15, 0.49);
      const liveryBandL = new THREE.Mesh(new THREE.CylinderGeometry(0.764, 0.71, 1.88, 20, 1, false, -Math.PI * 0.62, Math.PI * 0.24), stripeMat);
      liveryBandL.rotation.x = Math.PI / 2;
      liveryBandL.position.set(0, 1.15, 0.49);

      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.48, 16), chromeMat);
      spinner.rotation.x = Math.PI / 2;
      spinner.position.set(0, 1.15, 2.91);

      // Cockpit Dual Seats, Visible Pilot with Aviation Headset & Open-Ended Flush Curved Canopy Windshield!
      const cDash = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.26, 0.36), new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.65 }));
      cDash.position.set(0, 1.24, 1.18);
      const cScreen = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.04), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 1.3 }));
      cScreen.position.set(0, 1.28, 1.00);
      const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.40, 0.20), new THREE.MeshStandardMaterial({ color: 0x253244, roughness: 0.78 }));
      pTorso.position.set(-0.30, 1.24, 0.46);
      const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: 0.65 }));
      pHead.position.set(-0.30, 1.54, 0.48);
      const cabinGlass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.75, 0.88, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
        glassMat
      );
      cabinGlass.scale.set(0.95, 1.0, 0.82);
      cabinGlass.position.set(0, 1.54, 0.88);
      cabinGlass.rotation.x = -0.48;
      const cMullion = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.50, 0.040), chromeMat);
      cMullion.position.set(0, 1.58, 1.28);
      cMullion.rotation.x = -0.62;

      // Swept Cambered Airfoil High Wing + Wingtip Nav & White Strobes + Aerodynamic Tailfin
      const wing = new THREE.Mesh(pg.wingGeo, planeMat);
      wing.position.set(0, 1.94, 0.45);
      const wingStripe = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.16, 0.24), stripeMat);
      wingStripe.position.set(0, 1.90, 0.06);

      const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2 }));
      navRed.position.set(-5.25, 1.92, 0.3);
      const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 2.2 }));
      navGreen.position.set(5.25, 1.92, 0.3);
      for (const sx of [-5.22, 5.22]) {
        const sMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xeaf4ff, emissiveIntensity: 0.4 });
        const sb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), sMat);
        sb.position.set(sx, 1.94, 0.14);
        this.jetStrobes.push(sMat);
        this.chassisVisual.add(sb);
      }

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

      // Multi-blade 3-Blade Sculpted Airfoil Aluminum Propeller with Clear Spinner Cone (zero flat blur disc!)
      this.propeller = new THREE.Group();
      this.propeller.position.set(0, 1.15, 2.91);
      for (let pb = 0; pb < 3; pb++) {
        const pArm = new THREE.Group();
        pArm.rotation.z = (pb * 2 * Math.PI) / 3;
        const pBlade = new THREE.Mesh(jg.fanBladeGeo, brushedMetalMat);
        pBlade.scale.set(2.5, 1.15, 1.4);
        pBlade.rotation.x = 0.28;
        const pTip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.024), stripeMat);
        pTip.position.x = 0.86;
        pTip.rotation.x = 0.28;
        pArm.add(pBlade, pTip);
        this.propeller.add(pArm);
      }
      for (const ex of [-0.22, 0.22]) {
        const exPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.36, 8), SHARED_EXHAUST_METAL_MAT);
        exPipe.rotation.x = Math.PI / 2 - 0.18;
        exPipe.position.set(ex, 0.72, 2.15);
        this.chassisVisual.add(exPipe);
      }
      this.chassisVisual.add(this.propeller);

      this.driverSeat.set(-0.32, 0.26, 0.35);
      this.passengerSeat.set(0.32, 0.26, 0.35);
      this.radius = 2.6;
    } else if (this.type === 'jet') {
      // Sleek Seamless Lofted Swept-Wing Twin-Turbofan T-Tail Executive Business Jet (Learjet / Gulfstream Class!)
      this.addContactShadow(5.4, 8.6);
      const jg = getJetGeos();
      const jetBodyMat = this.makePaintMat(0xf6f8fb, 0.46, 0.12, { roughnessMap: VEHICLE_PBR.aircraftPanelRough });
      const accentMat = this.makePaintMat(0x16325c, 0.62, 0.14, { roughnessMap: VEHICLE_PBR.aircraftPanelRough });
      const goldTrimMat = this.makePaintMat(0xd6a44e, 0.78, 0.15, { clearcoatRoughness: 0.08 });
      const darkMetal = SHARED_DARK_TITANIUM_MAT;
      const glassMat = this.makeCockpitGlassMat();

      const fuselage = new THREE.Mesh(jg.fuselageGeo, jetBodyMat);
      fuselage.castShadow = true;
      fuselage.receiveShadow = true;

      // Flush Navy & Gold Livery Cheatline Wrapped Tightly Around Cabin Center Section (z = -1.10..2.38)
      const liveryBelt = new THREE.Mesh(new THREE.CylinderGeometry(0.846, 0.846, 3.45, 28, 1, false, Math.PI * 0.36, Math.PI * 0.28), accentMat);
      liveryBelt.rotation.x = Math.PI / 2;
      liveryBelt.position.set(0, 1.38, 0.64);
      const liveryBeltL = new THREE.Mesh(new THREE.CylinderGeometry(0.846, 0.846, 3.45, 28, 1, false, -Math.PI * 0.64, Math.PI * 0.28), accentMat);
      liveryBeltL.rotation.x = Math.PI / 2;
      liveryBeltL.position.set(0, 1.38, 0.64);
      const liveryGold = new THREE.Mesh(new THREE.CylinderGeometry(0.850, 0.850, 3.45, 28, 1, false, Math.PI * 0.39, Math.PI * 0.08), goldTrimMat);
      liveryGold.rotation.x = Math.PI / 2;
      liveryGold.position.set(0, 1.38, 0.64);
      const liveryGoldL = new THREE.Mesh(new THREE.CylinderGeometry(0.850, 0.850, 3.45, 28, 1, false, -Math.PI * 0.47, Math.PI * 0.08), goldTrimMat);
      liveryGoldL.rotation.x = Math.PI / 2;
      liveryGoldL.position.set(0, 1.38, 0.64);

      // Flush Curved Wraparound Cockpit Windshield (`cockGlassGeo`) + Dual EFIS Avionics + Uniformed Crew Visible Inside
      const cockGlassMat = SHARED_VEHICLE_COCKPIT_GLASS_MAT;
      const cockGlass = new THREE.Mesh(jg.cockGlassGeo, cockGlassMat);
      const efisBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0ea5e9, emissiveIntensity: 1.65 }));
      efisBar.position.set(0, 1.66, 3.55);
      const glareShield = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 0.44), darkMetal);
      glareShield.position.set(0, 1.56, 3.52);
      for (const mx of [-0.30, 0, 0.30]) {
        this.addTube(
          new THREE.Vector3(mx, 2.16 - Math.abs(mx) * 0.14, 2.66),
          new THREE.Vector3(mx * 0.72, 1.84 - Math.abs(mx) * 0.08, 4.10),
          0.018,
          darkMetal
        );
      }
      for (const px of [-0.28, 0.28]) {
        const crewT = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.18), new THREE.MeshStandardMaterial({ color: 0xf4f7fa, roughness: 0.72 }));
        crewT.position.set(px, 1.56, 2.94);
        const crewH = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: 0xc58c64, roughness: 0.65 }));
        crewH.position.set(px, 1.84, 2.96);
        this.chassisVisual.add(crewT, crewH);
      }
      this.chassisVisual.add(fuselage, liveryBelt, liveryBeltL, liveryGold, liveryGoldL, cockGlass, efisBar, glareShield);

      for (const sx of [-1, 1]) {
        for (const wz of [1.55, 0.45, -0.65]) {
          const cWin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 12), glassMat);
          cWin.rotation.z = Math.PI / 2;
          cWin.scale.set(1.2, 1.0, 1.3);
          cWin.position.set(sx * 0.84, 1.46, wz);
          this.chassisVisual.add(cWin);
        }
      }

      // Aerodynamic Belly Wing-Box Fairing + Swept Dihedral Jet Wings + Upward Winglets + Nav & White Strobe Lights
      const wingBelly = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 2.2, 6, 12), jetBodyMat);
      wingBelly.rotation.x = Math.PI / 2;
      wingBelly.scale.set(1.65, 0.55, 1.0);
      wingBelly.position.set(0, 0.82, -0.15);
      const wingR = new THREE.Mesh(jg.wingGeoR, jetBodyMat);
      wingR.position.set(0.55, 1.02, 0.25);
      wingR.rotation.z = 0.055;
      const wingL = new THREE.Mesh(jg.wingGeoL, jetBodyMat);
      wingL.position.set(-0.55, 1.02, 0.25);
      wingL.rotation.z = -0.055;
      const wlR = new THREE.Mesh(jg.wingletGeo, accentMat);
      wlR.position.set(6.72, 1.36, -1.95);
      wlR.rotation.z = -0.16;
      const wlL = new THREE.Mesh(jg.wingletGeo, accentMat);
      wlL.position.set(-6.72, 1.36, -1.95);
      wlL.rotation.z = 0.16;

      // Swept T-Tail Fin + Tapered Fairing Bullet + Swept Horizontal Tailplane Airfoil
      const vFin = new THREE.Mesh(jg.finGeo, accentMat);
      vFin.position.set(0, 1.70, -3.55);
      const tBullet = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.85, 6, 10), jetBodyMat);
      tBullet.rotation.x = Math.PI / 2;
      tBullet.position.set(0, 4.08, -4.45);
      const tTail = new THREE.Mesh(jg.tTailGeo, jetBodyMat);
      tTail.position.set(0, 4.08, -4.45);
      this.chassisVisual.add(wingBelly, wingR, wingL, wlR, wlL, vFin, tBullet, tTail);

      // Rear-Mounted Twin Smooth Turbofan Pods + Airfoil Pylons + Recessed Intake Ducts & 12-Blade 3D Pitched Titanium Fans!
      this.jetFans = [];
      for (const sx of [-1.22, 1.22]) {
        const pylon = new THREE.Mesh(jg.pylonGeo, jetBodyMat);
        pylon.position.set(sx * 0.78, 1.56, -2.55);
        pylon.rotation.z = sx > 0 ? 0.18 : -0.18;
        const pod = new THREE.Mesh(jg.engGeo, jetBodyMat);
        pod.position.set(sx, 1.62, -2.65);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.048, 12, 26), chromeMat);
        rim.position.set(sx, 1.62, -1.71);
        const intakeDuct = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 0.78, 24, 1, true),
          new THREE.MeshStandardMaterial({ color: 0x0b0e12, metalness: 0.35, roughness: 0.78, side: THREE.BackSide })
        );
        intakeDuct.rotation.x = Math.PI / 2;
        intakeDuct.position.set(sx, 1.62, -2.10);
        const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 0.45, 16), SHARED_EXHAUST_METAL_MAT);
        exh.rotation.x = Math.PI / 2;
        exh.position.set(sx, 1.62, -3.72);
        const exhCone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 14), chromeMat);
        exhCone.rotation.x = -Math.PI / 2;
        exhCone.position.set(sx, 1.62, -3.96);

        // Deep-set 3D Spinning Compressor Fan inside Intake Cavity
        const fan = new THREE.Group();
        fan.position.set(sx, 1.62, -2.14);
        const fHub = new THREE.Mesh(new THREE.ConeGeometry(0.125, 0.28, 14), chromeMat);
        fHub.rotation.x = Math.PI / 2;
        fan.add(fHub);
        for (let b = 0; b < 12; b++) {
          const fb = new THREE.Mesh(jg.fanBladeGeo, brushedMetalMat);
          const ang = (b * Math.PI * 2) / 12;
          fb.rotation.z = ang;
          fb.rotation.x = 0.44;
          fan.add(fb);
        }
        this.jetFans.push(fan);
        this.chassisVisual.add(pylon, pod, rim, intakeDuct, exh, exhCone, fan);
      }

      const navRed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.6 }));
      navRed.position.set(-6.75, 1.38, -1.92);
      const navGreen = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), new THREE.MeshStandardMaterial({ color: 0x22ff66, emissive: 0x22ff66, emissiveIntensity: 2.6 }));
      navGreen.position.set(6.75, 1.38, -1.92);
      for (const sx of [-6.74, 6.74]) {
        const strobeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe6f2ff, emissiveIntensity: 0.4 });
        const strobeM = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), strobeMat);
        strobeM.position.set(sx, 1.40, -2.28);
        this.jetStrobes.push(strobeMat);
        this.chassisVisual.add(strobeM);
      }
      this.jetBeaconMat = new THREE.MeshStandardMaterial({ color: 0xff3311, emissive: 0xff3311, emissiveIntensity: 2.4 });
      const jetBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), this.jetBeaconMat);
      jetBeacon.position.set(0, 2.24, -0.45);
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xfff0c0, emissiveIntensity: 0.9 });
      const noseLamp = new THREE.Mesh(new THREE.SphereGeometry(0.10, 8, 8), this.headlightLensMat);
      noseLamp.position.set(0, 0.85, 3.85);
      this.chassisVisual.add(navRed, navGreen, jetBeacon, noseLamp);

      // Retractable Articulated Oleo-Strut Tricycle Landing Gear (`this.jetGearGroup`)
      this.jetGearGroup = new THREE.Group();
      for (const [gx, gz, wr, ww] of [[0, 3.2, 0.19, 0.13], [-1.35, -0.45, 0.25, 0.17], [1.35, -0.45, 0.25, 0.17]]) {
        const outerCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.46, 10), brushedMetalMat);
        outerCylinder.position.set(gx, 0.68, gz);
        const oleoPiston = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.44, 10), chromeMat);
        oleoPiston.position.set(gx, 0.36, gz);
        const torqueArm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.20, 0.14), darkMetal);
        torqueArm.position.set(gx, 0.46, gz - 0.06);
        const gearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.42), jetBodyMat);
        gearDoor.position.set(gx + (gx >= 0 ? 0.16 : -0.16), 0.54, gz);
        const wheel = createWheelMesh(wr, ww, false, 'alloy');
        wheel.position.set(gx, wr, gz);
        this.jetGearGroup.add(outerCylinder, oleoPiston, torqueArm, gearDoor, wheel);
      }
      this.chassisVisual.add(this.jetGearGroup);

      this.driverSeat.set(-0.30, 1.12, 2.55);
      this.passengerSeat.set(0.30, 1.12, 2.55);
      this.radius = 2.9;
    } else if (this.type === 'boat') {
      this.addContactShadow(2.8, 6.2);
      // High-gloss marine fiberglass gelcoat hull with subtle woven micro-normal
      const hullMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: 0xffffff,
        metalness: 0.18,
        roughness: 0.11,
        normalMap: BOAT_GELCOAT_NORM,
        normalScale: new THREE.Vector2(0.045, 0.045),
        roughnessMap: VEHICLE_PBR.aircraftPanelRough,
        envMapIntensity: 1.78,
        side: THREE.DoubleSide,
      });
      const teakMat = new THREE.MeshStandardMaterial({
        map: BOAT_TEAK_TEX,
        color: 0xffe8d2,
        roughness: 0.42,
        metalness: 0.08,
        envMapIntensity: 1.25,
      });
      const vinylMat = new THREE.MeshStandardMaterial({
        color: 0xf0ece3,
        roughness: 0.42,
        metalness: 0.06,
        envMapIntensity: 1.2,
      });
      const cushionAccentMat = new THREE.MeshStandardMaterial({
        color: 0x1b4c8a,
        metalness: 0.20,
        roughness: 0.30,
        envMapIntensity: 1.38,
      });
      const marineStainlessMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        metalness: 0.96,
        roughness: 0.08,
        envMapIntensity: 1.85,
      });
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

      // Stainless Steel Bow Pulpit Rails, Mooring Cleats + Swept Wakeboard Tower Arch
      this.addTube(new THREE.Vector3(-0.74, 1.06, 1.4), new THREE.Vector3(-0.22, 1.24, 2.85), 0.02, marineStainlessMat);
      this.addTube(new THREE.Vector3(0.74, 1.06, 1.4), new THREE.Vector3(0.22, 1.24, 2.85), 0.02, marineStainlessMat);
      this.addTube(new THREE.Vector3(-0.22, 1.24, 2.85), new THREE.Vector3(0.22, 1.24, 2.85), 0.02, marineStainlessMat);
      this.addTube(new THREE.Vector3(-0.92, 0.96, -1.55), new THREE.Vector3(-0.68, 2.02, -1.85), 0.032, marineStainlessMat);
      this.addTube(new THREE.Vector3(0.92, 0.96, -1.55), new THREE.Vector3(0.68, 2.02, -1.85), 0.032, marineStainlessMat);
      this.addTube(new THREE.Vector3(-0.68, 2.02, -1.85), new THREE.Vector3(0.68, 2.02, -1.85), 0.032, marineStainlessMat);
      for (const [cx, cy, cz] of [[-0.86, 1.04, 1.1], [0.86, 1.04, 1.1], [-0.94, 0.96, -2.75], [0.94, 0.96, -2.75]]) {
        const cleat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.16), marineStainlessMat);
        cleat.position.set(cx, cy, cz);
        this.chassisVisual.add(cleat);
      }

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

      // Sculpted V6 Twin-Tone Outboard Marine Engine + Cowl + 3-Blade Brass Propeller
      const cowlMat = new THREE.MeshStandardMaterial({
        color: 0x13171e,
        metalness: 0.48,
        roughness: 0.12,
        envMapIntensity: 1.70,
      });
      const cowlStripeMat = new THREE.MeshStandardMaterial({
        color: 0x1e74dd,
        metalness: 0.55,
        roughness: 0.14,
        envMapIntensity: 1.70,
      });
      const cowlBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.34, 6, 12), cowlMat);
      cowlBody.scale.set(0.9, 1.0, 1.18);
      cowlBody.position.set(0, 0.92, -3.32);
      const cowlAccent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.10, 0.48), cowlStripeMat);
      cowlAccent.position.set(0, 0.98, -3.32);
      const lowerLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.32), darkRubber);
      lowerLeg.position.set(0, 0.46, -3.30);
      this.chassisVisual.add(cowlBody, cowlAccent, lowerLeg);

      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xdca84c,
        metalness: 0.92,
        roughness: 0.16,
        envMapIntensity: 1.7,
      });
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
    } else if (this.type === 'auto') {
      // Iconic Green & Yellow Bajaj RE Indian 3-Wheeler Auto Rickshaw
      this.addContactShadow(1.55, 2.75);
      const ag = getAutoGeos();
      const greenMat = this.makePaintMat(this.paintColor ?? 0x0f6d3a, 0.66, 0.14);
      const yellowMat = this.makePaintMat(0xf5c418, 0.50, 0.16);
      const canopyMat = new THREE.MeshStandardMaterial({
        color: 0x1a1e24,
        roughness: 0.90,
        metalness: 0.02,
        normalMap: VEHICLE_PBR.canopyNorm,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: VEHICLE_PBR.canopyRough,
        side: THREE.DoubleSide,
      });
      const seatVinylMat = new THREE.MeshStandardMaterial({
        color: 0x2a1b14,
        roughness: 0.74,
        metalness: 0.05,
        normalMap: VEHICLE_PBR.canopyNorm,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: VEHICLE_PBR.canopyRough,
      });
      const glassMat = this.makeCockpitGlassMat();

      // Detailed 3 small 4.00-8 tyres with tread & steel dish rims (1 front, 2 rear)
      addWheel(0.24, 0.14, 0, 0.24, 1.02, false, 'steel_rim');
      addWheel(0.24, 0.14, -0.62, 0.24, -0.78, false, 'steel_rim');
      addWheel(0.24, 0.14, 0.62, 0.24, -0.78, false, 'steel_rim');

      // Bajaj Green Rear Body Tub & Front Cowling Shield + Floor Pan
      const tubMesh = new THREE.Mesh(ag.tubGeo, greenMat);
      tubMesh.castShadow = true;
      tubMesh.receiveShadow = true;
      const cowlMesh = new THREE.Mesh(ag.cowlGeo, greenMat);
      cowlMesh.receiveShadow = true;
      const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.06, 1.64), darkRubber);
      floorPan.position.set(0, 0.29, -0.02);
      this.chassisVisual.add(tubMesh, cowlMesh, floorPan);

      // Iconic Yellow Waist Trim Stripe, Nose Brow & Rear Engine Louver Accent
      const cowlBrow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.11, 0.42), yellowMat);
      cowlBrow.position.set(0, 1.05, 0.94);
      const waistL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 1.62), yellowMat);
      waistL.position.set(-0.62, 0.72, -0.44);
      const waistR = waistL.clone();
      waistR.position.x = 0.62;
      const rearDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.42, 0.06), yellowMat);
      rearDoorPanel.position.set(0, 0.76, -1.29);
      const rearEngineCover = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.26, 0.12), brushedMetalMat);
      rearEngineCover.position.set(0, 0.42, -1.29);
      const underExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 8), brushedMetalMat);
      underExhaust.rotation.x = Math.PI / 2;
      underExhaust.position.set(0.28, 0.22, -1.22);
      this.chassisVisual.add(cowlBrow, waistL, waistR, rearDoorPanel, rearEngineCover, underExhaust);

      // Black Rubber Mudguards (Front Fork + Rear Arches + Trailing Mudflaps) + Chrome Front Fork Strut
      this.addTube(new THREE.Vector3(0, 0.24, 1.02), new THREE.Vector3(0, 0.92, 0.90), 0.032, chromeMat);
      const frontMudguard = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.048, 8, 16, Math.PI * 0.78), darkRubber);
      frontMudguard.rotation.y = Math.PI / 2;
      frontMudguard.position.set(0, 0.24, 1.02);
      this.chassisVisual.add(frontMudguard);
      for (const sx of [-0.62, 0.62]) {
        const rearMudguard = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.052, 8, 16, Math.PI * 0.85), darkRubber);
        rearMudguard.rotation.y = Math.PI / 2;
        rearMudguard.position.set(sx, 0.25, -0.78);
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.028), darkRubber);
        flap.position.set(sx, 0.15, -0.98);
        flap.rotation.x = 0.14;
        const rBumperCap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.10), darkRubber);
        rBumperCap.position.set(sx * 0.85, 0.30, -1.34);
        this.chassisVisual.add(rearMudguard, flap, rBumperCap);
      }
      const fBumper = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.10), darkRubber);
      fBumper.position.set(0, 0.32, 1.32);
      this.chassisVisual.add(fBumper);

      // Sculpted Curved Front Windshield + Rubber Weatherseal Frame + Brushed Metal Wiper Blade + Side Mirrors
      const windGlass = new THREE.Mesh(ag.windGeo, glassMat);
      windGlass.position.set(0, 1.31, 0.55);
      windGlass.rotation.x = -0.18;
      const windFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.05, 0.08), yellowMat);
      windFrameTop.position.set(0, 1.56, 0.74);
      const rubberSealB = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.045, 0.07), darkRubber);
      rubberSealB.position.set(0, 1.07, 0.92);
      const wiperPivot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 8), darkRubber);
      wiperPivot.rotation.x = Math.PI / 2;
      wiperPivot.position.set(0, 1.11, 1.05);
      const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34, 0.02), chromeMat);
      wiperArm.position.set(0.09, 1.26, 1.01);
      wiperArm.rotation.z = -0.52;
      wiperArm.rotation.x = -0.18;
      this.chassisVisual.add(windGlass, windFrameTop, rubberSealB, wiperPivot, wiperArm);

      for (const sx of [-1, 1]) {
        this.addTube(new THREE.Vector3(sx * 0.44, 1.48, 0.72), new THREE.Vector3(sx * 0.68, 1.44, 0.76), 0.012, brushedMetalMat);
        const mHousing = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.03), darkRubber);
        mHousing.position.set(sx * 0.71, 1.44, 0.76);
        const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.095, 0.06), mirrorGlassMat);
        mGlass.rotation.y = Math.PI;
        mGlass.position.set(sx * 0.71, 1.44, 0.744);
        this.chassisVisual.add(mHousing, mGlass);
      }

      // Fold-Up Canvas / Vinyl Canopy Roof + Tubular Structural Frame & Side Safety Bars
      const canopyRoof = new THREE.Mesh(ag.roofGeo, canopyMat);
      canopyRoof.scale.set(0.98, 0.60, 1.0);
      canopyRoof.position.set(0, 1.42, -0.24);
      canopyRoof.castShadow = true;
      const canopyFrontHeader = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.14), canopyMat);
      canopyFrontHeader.position.set(0, 1.56, 0.74);
      const rearCanopyFlap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.045), canopyMat);
      rearCanopyFlap.position.set(0, 1.32, -1.21);
      rearCanopyFlap.rotation.x = 0.04;
      const rearVinylWindow = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.22), glassMat);
      rearVinylWindow.position.set(0, 1.36, -1.24);
      rearVinylWindow.rotation.y = Math.PI;
      this.chassisVisual.add(canopyRoof, canopyFrontHeader, rearCanopyFlap, rearVinylWindow);

      // Inner Tubular Canopy Bows + Windshield A-Pillars + Passenger Door Safety Side Bars
      for (const rz of [0.68, 0.02, -0.58, -1.16]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.016, 6, 16, Math.PI), brushedMetalMat);
        hoop.scale.set(0.96, 0.56, 1.0);
        hoop.position.set(0, 1.41, rz);
        this.chassisVisual.add(hoop);
      }
      for (const sx of [-1, 1]) {
        // Front A-pillars curving from apron into canopy header
        this.addTube(new THREE.Vector3(sx * 0.44, 1.04, 0.84), new THREE.Vector3(sx * 0.44, 1.56, 0.72), 0.022, yellowMat);
        // Rear roof corner uprights
        this.addTube(new THREE.Vector3(sx * 0.58, 1.02, -1.18), new THREE.Vector3(sx * 0.58, 1.54, -1.18), 0.020, darkRubber);
        // Passenger doorway tubular guard bars
        this.addTube(new THREE.Vector3(sx * 0.58, 0.68, 0.22), new THREE.Vector3(sx * 0.58, 0.68, -0.44), 0.018, chromeMat);
        this.addTube(new THREE.Vector3(sx * 0.58, 0.42, 0.22), new THREE.Vector3(sx * 0.58, 0.86, 0.16), 0.018, chromeMat);
      }

      // Interior: Driver Saddle, Rear Passenger Bench, Animated Handlebar + Bajaj Fare Meter!
      const dSaddle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.36), seatVinylMat);
      dSaddle.position.set(0, 0.66, 0.26);
      const dBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.09), seatVinylMat);
      dBack.position.set(0, 0.80, 0.08);
      const pSeat = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.48), seatVinylMat);
      pSeat.position.set(0, 0.66, -0.58);
      const pBack = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.46, 0.12), seatVinylMat);
      pBack.position.set(0, 0.92, -0.82);
      pBack.rotation.x = -0.14;
      this.chassisVisual.add(dSaddle, dBack, pSeat, pBack);

      // Steering Column + Turning Handlebar (`this.steeringWheel`) + Glowing Fare Meter
      this.steeringWheel = new THREE.Group();
      this.steeringWheel.position.set(0, 0.98, 0.72);
      const hBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 8), chromeMat);
      hBar.rotation.z = Math.PI / 2;
      for (const gx of [-0.24, 0.24]) {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), darkRubber);
        grip.rotation.z = Math.PI / 2;
        grip.position.x = gx;
        this.steeringWheel.add(grip);
      }
      const dashCluster = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), darkRubber);
      dashCluster.position.set(0, 0.03, 0.04);
      this.steeringWheel.add(hBar, dashCluster);
      this.chassisVisual.add(this.steeringWheel);

      const meterBox = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.09), yellowMat);
      meterBox.position.set(-0.28, 1.00, 0.68);
      const meterFace = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.08), new THREE.MeshStandardMaterial({ color: 0x0b1f14, emissive: 0x22ff66, emissiveIntensity: 1.55 }));
      meterFace.rotation.y = Math.PI;
      meterFace.position.set(-0.28, 1.01, 0.632);
      this.chassisVisual.add(meterBox, meterFace);

      // Central Halogen Headlight, Glowing Amber Indicators & Taillight Clusters + JH-01 Plate
      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff6dc, emissive: 0xffe8a6, emissiveIntensity: 0.75 });
      const hBezel = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 8, 18), chromeMat);
      hBezel.position.set(0, 0.78, 1.31);
      const hGlass = new THREE.Mesh(new THREE.CircleGeometry(0.096, 16), this.headlightLensMat);
      hGlass.position.set(0, 0.78, 1.32);
      this.chassisVisual.add(hBezel, hGlass);

      this.indicatorLensMat = new THREE.MeshStandardMaterial({ color: 0xffaa1d, emissive: 0xff8800, emissiveIntensity: 1.45, roughness: 0.18 });
      for (const sx of [-0.46, 0.46]) {
        const fInd = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.06), this.indicatorLensMat);
        fInd.position.set(sx, 0.78, 1.24);
        const rInd = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.06, 0.05), this.indicatorLensMat);
        rInd.position.set(sx * 1.15, 0.56, -1.32);
        this.chassisVisual.add(fInd, rInd);
      }

      this.taillightLensMat = new THREE.MeshStandardMaterial({ color: 0xa11212, emissive: 0xff1e1e, emissiveIntensity: 0.75 });
      for (const sx of [-0.40, 0.40]) {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, 0.05), this.taillightLensMat);
        tl.position.set(sx, 0.56, -1.32);
        this.chassisVisual.add(tl);
      }
      const plateYel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.03), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
      plateYel.position.set(0, 0.46, -1.32);
      this.chassisVisual.add(plateYel);

      this.driverSeat.set(0, 0.24, 0.28);
      this.passengerSeat.set(0.22, 0.24, -0.56);
      this.radius = 1.35;
    } else if (this.type === 'truck') {
      // Iconic Tata LPT 1613 / Ashok Leyland 6-Wheeler Indian Highway Cargo Truck
      this.addContactShadow(3.15, 7.6);
      const tg = getTruckGeos();
      const cabPaintMat = this.makePaintMat(this.paintColor ?? 0xd46016, 0.62, 0.14);
      const cabCreamMat = this.makePaintMat(0xf4ead5, 0.45, 0.18);
      const bedSideMat = this.makePaintMat(0x1f5c4e, 0.40, 0.28);
      const timberPlankMat = new THREE.MeshStandardMaterial({
        color: 0x7a4e2a,
        roughness: 0.80,
        metalness: 0.06,
        normalMap: VEHICLE_PBR.timberNorm,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: VEHICLE_PBR.timberRough,
      });
      const steelFrameMat = SHARED_DARK_TITANIUM_MAT;
      const rearArtMat = new THREE.MeshStandardMaterial({
        map: VEHICLE_PBR.truckRearTex,
        roughness: 0.44,
        metalness: 0.16,
        normalMap: VEHICLE_PBR.timberNorm,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughnessMap: VEHICLE_PBR.timberRough,
      });
      const motifBannerMat = new THREE.MeshStandardMaterial({
        map: VEHICLE_PBR.truckMotifTex,
        roughness: 0.40,
        metalness: 0.22,
      });
      const glassMat = this.makeGlassMat();

      // 6 Heavy Commercial Wheels: 2 Steer Front + 4 Twin Rear Dual-Axle ("6-wheeler")
      addWheel(0.52, 0.30, -1.06, 0.52, 2.10, false, 'heavy_steel');
      addWheel(0.52, 0.30, 1.06, 0.52, 2.10, false, 'heavy_steel');
      addWheel(0.52, 0.28, -1.08, 0.52, -1.65, false, 'heavy_steel');
      addWheel(0.52, 0.28, -0.76, 0.52, -1.65, false, 'heavy_steel');
      addWheel(0.52, 0.28, 0.76, 0.52, -1.65, false, 'heavy_steel');
      addWheel(0.52, 0.28, 1.08, 0.52, -1.65, false, 'heavy_steel');

      // 1. Beveled Sheet-Metal Lower Cab + Hollow Framed Upper Cab Pillars/Roof + Accent Trim & Wheel Arch Fenders
      const cabMesh = new THREE.Mesh(tg.cabLowerGeo, cabPaintMat);
      cabMesh.castShadow = true;
      cabMesh.receiveShadow = true;
      const cabBackWall = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.96, 0.14), cabPaintMat);
      cabBackWall.position.set(0, 2.16, 1.02);
      const cabRoofPanel = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.14, 2.02), cabPaintMat);
      cabRoofPanel.position.set(0, 2.60, 1.90);
      const cabVisor = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.08, 0.24), cabCreamMat);
      cabVisor.position.set(0, 2.54, 2.98);
      cabVisor.rotation.x = 0.24;
      const noseBelt = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.16, 0.24), cabCreamMat);
      noseBelt.position.set(0, 1.66, 3.46);
      const cabStepMat = brushedMetalMat;
      for (const sx of [-1.14, 1.14]) {
        const archF = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 8, 16, Math.PI * 0.92), darkRubber);
        archF.rotation.y = Math.PI / 2;
        archF.position.set(sx, 0.54, 2.10);
        const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 0.62), cabStepMat);
        step.position.set(sx, 0.58, 2.10);
        const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.18), chromeMat);
        handle.position.set(sx * 1.03, 1.48, 1.92);
        const grabBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.64, 8), chromeMat);
        grabBar.position.set(sx * 1.01, 1.56, 2.98);
        // Angled front A-pillar & B-pillar framing real hollow glazed cab
        this.addTube(new THREE.Vector3(sx * 0.96, 1.66, 3.42), new THREE.Vector3(sx * 0.96, 2.56, 2.86), 0.048, cabPaintMat);
        this.addTube(new THREE.Vector3(sx * 0.96, 1.66, 1.78), new THREE.Vector3(sx * 0.96, 2.56, 1.78), 0.048, cabPaintMat);
        this.chassisVisual.add(archF, step, handle, grabBar);
      }
      this.chassisVisual.add(cabMesh, cabBackWall, cabRoofPanel, cabVisor, noseBelt);

      // 2. Twin Split-Pane Tinted Reflective Windshield + Center Mullion + Dual Metal Wipers + Side Windows
      const windL = new THREE.Mesh(new THREE.BoxGeometry(1.00, 1.02, 0.04), glassMat);
      windL.position.set(-0.54, 2.11, 3.14);
      windL.rotation.x = -0.55;
      const windR = windL.clone();
      windR.position.x = 0.54;
      const centerPost = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.04, 0.08), steelFrameMat);
      centerPost.position.set(0, 2.11, 3.15);
      centerPost.rotation.x = -0.55;
      for (const sx of [-1.13, 1.13]) {
        const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.78, 1.65), glassMat);
        doorGlass.position.set(sx, 2.12, 1.98);
        this.chassisVisual.add(doorGlass);
      }
      this.chassisVisual.add(windL, windR, centerPost);

      for (const sx of [-0.54, 0.54]) {
        const wArm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.025), chromeMat);
        wArm.position.set(sx, 1.90, 3.30);
        wArm.rotation.x = -0.55;
        wArm.rotation.z = -0.35;
        this.chassisVisual.add(wArm);

        // Tall Heavy-Duty Braced Side Mirrors (ORVMs)
        this.addTube(new THREE.Vector3(sx * 2.08, 2.40, 2.84), new THREE.Vector3(sx * 2.48, 2.38, 2.84), 0.018, chromeMat);
        this.addTube(new THREE.Vector3(sx * 2.08, 1.82, 2.84), new THREE.Vector3(sx * 2.48, 1.94, 2.84), 0.018, chromeMat);
        const mCap = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.16), steelFrameMat);
        mCap.position.set(sx * 2.48, 2.16, 2.84);
        const mReflect = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.38), mirrorGlassMat);
        mReflect.rotation.y = Math.PI;
        mReflect.position.set(sx * 2.48, 2.16, 2.755);
        this.chassisVisual.add(mCap, mReflect);
      }

      // 3. Slatted Chrome Front Grille + Channel Bumper + Main Headlights & Bright Yellow Fog Lamps
      const grillePocket = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.48, 0.08), darkRubber);
      grillePocket.position.set(0, 1.24, 3.55);
      const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.54, 0.06), chromeMat);
      grilleFrame.position.set(0, 1.24, 3.535);
      this.chassisVisual.add(grilleFrame, grillePocket);
      for (const gy of [1.07, 1.15, 1.24, 1.33, 1.41]) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.036, 0.095), chromeMat);
        slat.position.set(0, gy, 3.56);
        this.chassisVisual.add(slat);
      }
      const grilleBadge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), chromeMat);
      grilleBadge.rotation.x = Math.PI / 2;
      grilleBadge.position.set(0, 1.24, 3.60);
      const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.24, 0.18), steelFrameMat);
      frontBumper.position.set(0, 0.72, 3.58);
      const bumperPlate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.04), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
      bumperPlate.position.set(0, 0.72, 3.68);
      this.chassisVisual.add(grilleBadge, frontBumper, bumperPlate);

      this.headlightLensMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffecc2, emissiveIntensity: 0.85 });
      this.fogLampMat = new THREE.MeshStandardMaterial({ color: 0xffe44d, emissive: 0xffc800, emissiveIntensity: 2.05, roughness: 0.12 });
      this.indicatorLensMat = new THREE.MeshStandardMaterial({ color: 0xffaa1d, emissive: 0xff8800, emissiveIntensity: 1.45 });
      for (const sx of [-0.94, 0.94]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.08), this.headlightLensMat);
        hl.position.set(sx, 0.98, 3.56);
        const cornerInd = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.14, 0.08), this.indicatorLensMat);
        cornerInd.position.set(sx * 1.18, 0.98, 3.54);
        // Bright Yellow Fog Lamps under Steel Bumper
        const fogShell = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.10, 0.08, 12), chromeMat);
        fogShell.rotation.x = Math.PI / 2;
        fogShell.position.set(sx * 0.74, 0.54, 3.62);
        const fogLens = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), this.fogLampMat);
        fogLens.position.set(sx * 0.74, 0.54, 3.665);
        this.chassisVisual.add(hl, cornerInd, fogShell, fogLens);
      }

      // 4. Roof Carrier Rack with Subtle Decorative Motifs ("ALL INDIA PERMIT") & Clearance Marker Lights
      const rackBaseY = 2.86;
      this.addTube(new THREE.Vector3(-1.02, rackBaseY, 2.74), new THREE.Vector3(1.02, rackBaseY, 2.74), 0.025, chromeMat);
      this.addTube(new THREE.Vector3(-1.02, rackBaseY, 1.18), new THREE.Vector3(1.02, rackBaseY, 1.18), 0.025, chromeMat);
      this.addTube(new THREE.Vector3(-1.02, rackBaseY, 2.74), new THREE.Vector3(-1.02, rackBaseY, 1.18), 0.025, chromeMat);
      this.addTube(new THREE.Vector3(1.02, rackBaseY, 2.74), new THREE.Vector3(1.02, rackBaseY, 1.18), 0.025, chromeMat);
      for (const px of [-0.95, 0.95]) {
        for (const pz of [2.62, 1.32]) {
          this.addTube(new THREE.Vector3(px, 2.66, pz), new THREE.Vector3(px, rackBaseY, pz), 0.024, chromeMat);
        }
      }
      const rackFloor = new THREE.Mesh(new THREE.BoxGeometry(2.00, 0.04, 1.56), steelFrameMat);
      rackFloor.position.set(0, rackBaseY - 0.01, 1.96);
      const motifBoard = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34, 0.08), motifBannerMat);
      motifBoard.position.set(0, rackBaseY + 0.06, 2.75);
      const tarpRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.72, 10), new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.84, normalMap: VEHICLE_PBR.canopyNorm, roughnessMap: VEHICLE_PBR.canopyRough }));
      tarpRoll.rotation.z = Math.PI / 2;
      tarpRoll.position.set(0, rackBaseY + 0.21, 1.72);
      for (const sx of [-0.52, 0.52]) {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.016, 6, 14), darkRubber);
        strap.rotation.y = Math.PI / 2;
        strap.position.set(sx, rackBaseY + 0.21, 1.72);
        this.chassisVisual.add(strap);
      }
      this.chassisVisual.add(rackFloor, motifBoard, tarpRoll);
      for (const lx of [-0.72, 0, 0.72]) {
        const marker = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), this.indicatorLensMat);
        marker.position.set(lx, rackBaseY + 0.26, 2.75);
        this.chassisVisual.add(marker);
      }

      // 5. Steel Ladder Chassis, Diesel Tank, Mudflaps & Timber/Metal Ribbed Cargo Bed + "HORN OK PLEASE" Tailgate
      for (const rx of [-0.46, 0.46]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 6.2), steelFrameMat);
        rail.position.set(rx, 0.78, -0.35);
        this.chassisVisual.add(rail);
      }
      const fuelTank = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.05, 14), brushedMetalMat);
      fuelTank.rotation.x = Math.PI / 2;
      fuelTank.position.set(0.92, 0.68, 0.20);
      const tankCap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 8), chromeMat);
      tankCap.position.set(0.92, 0.94, 0.35);
      this.chassisVisual.add(fuelTank, tankCap);

      // Flatbed Deck & Cargo Load + Ribbed Timber & Metal Side Planks
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.14, 4.46), timberPlankMat);
      deck.position.set(0, 1.08, -1.32);
      deck.receiveShadow = true;
      const cargoLoad = new THREE.Mesh(tg.cargoGeo, new THREE.MeshStandardMaterial({ color: 0x3b4d32, roughness: 0.88, normalMap: VEHICLE_PBR.canopyNorm, roughnessMap: VEHICLE_PBR.canopyRough }));
      cargoLoad.position.set(0, 1.15, -1.32);
      this.chassisVisual.add(deck, cargoLoad);

      for (const sx of [-1, 1]) {
        const sidePlankWall = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.24, 4.42), timberPlankMat);
        sidePlankWall.position.set(sx * 1.18, 1.76, -1.32);
        const lowerSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, 4.42), bedSideMat);
        lowerSkirt.position.set(sx * 1.185, 1.36, -1.32);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.10, 4.46), cabPaintMat);
        topRail.position.set(sx * 1.185, 2.40, -1.32);
        this.chassisVisual.add(sidePlankWall, lowerSkirt, topRail);
        for (const rz of [0.75, 0.06, -0.63, -1.32, -2.01, -2.70, -3.39]) {
          const rib = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.34, 0.075), steelFrameMat);
          rib.position.set(sx * 1.20, 1.74, rz);
          this.chassisVisual.add(rib);
        }
        // Heavy Black Rubber Rear Mudflaps + Tail Reflectors behind Twin Dual-Axle Tyres
        const flap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.48, 0.04), darkRubber);
        flap.position.set(sx * 0.92, 0.34, -2.32);
        const rMudArch = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 1.18), darkRubber);
        rMudArch.position.set(sx * 0.92, 1.04, -1.65);
        this.chassisVisual.add(flap, rMudArch);
      }

      // Front Cargo Headboard + Hand-Painted "HORN OK PLEASE" Rear Tailgate Panel & Multi-Chamber Taillights
      const frontBoard = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.34, 0.09), bedSideMat);
      frontBoard.position.set(0, 1.80, 0.88);
      const tailgateBacking = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.24, 0.10), bedSideMat);
      tailgateBacking.position.set(0, 1.74, -3.51);
      const rearArtPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.26, 1.12), rearArtMat);
      rearArtPanel.rotation.y = Math.PI;
      rearArtPanel.position.set(0, 1.74, -3.568);
      const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.18, 0.12), steelFrameMat);
      rearBumper.position.set(0, 0.62, -3.56);
      const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.03), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
      rearPlate.position.set(0, 0.84, -3.56);
      this.chassisVisual.add(frontBoard, tailgateBacking, rearArtPanel, rearBumper, rearPlate);

      this.taillightLensMat = new THREE.MeshStandardMaterial({ color: 0xa11212, emissive: 0xff1e1e, emissiveIntensity: 0.85 });
      this.reverseLensMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, emissive: 0xe0f2fe, emissiveIntensity: 0.08 });
      for (const sx of [-0.94, 0.94]) {
        const cage = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.09), darkRubber);
        cage.position.set(sx, 0.90, -3.55);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.13, 0.10), this.taillightLensMat);
        tl.position.set(sx - Math.sign(sx) * 0.06, 0.90, -3.56);
        const rInd = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.10), this.indicatorLensMat);
        rInd.position.set(sx + Math.sign(sx) * 0.11, 0.90, -3.56);
        const rRev = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.102), this.reverseLensMat);
        rRev.position.set(sx + Math.sign(sx) * 0.04, 0.86, -3.565);
        this.chassisVisual.add(cage, tl, rInd, rRev);
      }

      // 6. Cab Interior: Dashboard, Rotating 3-Spoke Steering Wheel & Padded Driver/Cleaner Seats
      const cabDash = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.34, 0.44), darkRubber);
      cabDash.position.set(0, 1.56, 2.86);
      const tGauge = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.04), new THREE.MeshStandardMaterial({ color: 0x0f293a, emissive: 0x38bdf8, emissiveIntensity: 1.0 }));
      tGauge.position.set(-0.54, 1.68, 2.65);
      this.chassisVisual.add(cabDash, tGauge);

      this.steeringWheel = new THREE.Group();
      this.steeringWheel.position.set(-0.54, 1.72, 2.60);
      this.steeringWheel.rotation.x = 0.72; // Classic flatter-tilted heavy truck wheel
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.028, 8, 20), darkRubber);
      this.steeringWheel.add(rim);
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.21, 0.02), brushedMetalMat);
        sp.rotation.z = (k * Math.PI * 2) / 3;
        sp.position.set(-Math.sin(sp.rotation.z) * 0.10, Math.cos(sp.rotation.z) * 0.10, 0);
        this.steeringWheel.add(sp);
      }
      this.chassisVisual.add(this.steeringWheel);

      const seatMat = new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.78 });
      for (const sx of [-0.54, 0.54]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.54), seatMat);
        base.position.set(sx, 1.38, 2.02);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.14), seatMat);
        back.position.set(sx, 1.76, 1.76);
        back.rotation.x = -0.10;
        this.chassisVisual.add(base, back);
      }

      this.driverSeat.set(-0.54, 1.00, 2.04);
      this.passengerSeat.set(0.54, 1.00, 2.04);
      this.radius = 3.25;
    } else if (this.type === 'fighter') {
      this.addContactShadow(6.8, 12.2);
      buildFighterJetVisual(this, this.options.fighterIdx || 0);
    }

    if (this.headlightLensMat) this.headlightLensMat.userData.dynamic = true;
    if (this.taillightLensMat) this.taillightLensMat.userData.dynamic = true;
    if (this.reverseLensMat) this.reverseLensMat.userData.dynamic = true;
    if (this.indicatorLensMat) this.indicatorLensMat.userData.dynamic = true;
    if (this.fogLampMat) this.fogLampMat.userData.dynamic = true;
    if (this.sirenRed?.material) this.sirenRed.material.userData.dynamic = true;
    if (this.sirenBlue?.material) this.sirenBlue.material.userData.dynamic = true;
    if (this.heliBeacon?.material) this.heliBeacon.material.userData.dynamic = true;
    if (this.jetBeaconMat) this.jetBeaconMat.userData.dynamic = true;
    if (this.f1BrakeDiscMat) this.f1BrakeDiscMat.userData.dynamic = true;
    if (this.flameOuterMat) this.flameOuterMat.userData.dynamic = true;
    if (this.flameCoreMat) this.flameCoreMat.userData.dynamic = true;
    if (this.flameHaloMat) this.flameHaloMat.userData.dynamic = true;
    if (this.jetStrobes) for (const sm of this.jetStrobes) if (sm?.userData) sm.userData.dynamic = true;

    const dynExclude = new Set([
      this.mainRotor,
      this.tailRotor,
      this.propeller,
      this.steeringWheel,
      this.heroHelmet,
      this.kickstand,
      this.jetGearGroup,
      this.fighterGearGrp,
      ...(this.fighterAfterburners || []),
      ...(this.fighterMissiles || []),
      ...(this.fighterDynamicParts || []),
      this.heliSearchCone,
      this.sirenRed,
      this.sirenBlue,
      this.heliBeacon,
      ...(this.heliTurbines || []),
      ...(this.jetFans || []),
      ...(this.rotorArms || []),
    ].filter(Boolean));
    this.group.userData.dynamicMatrix = true;
    this.chassisVisual.userData.dynamicMatrix = true;
    for (const d of dynExclude) if (d?.userData) d.userData.dynamicMatrix = true;
    for (const w of (this.wheels || [])) if (w?.userData) w.userData.dynamicMatrix = true;
    for (const fp of (this.frontWheelPivots || [])) if (fp?.userData) fp.userData.dynamicMatrix = true;
    if (this.f1FlameGrp?.userData) this.f1FlameGrp.userData.dynamicTree = true;
    if (this.tailRotor) mergeStaticSubtree(this.tailRotor);
    if (this.propeller) mergeStaticSubtree(this.propeller);
    if (this.steeringWheel) mergeStaticSubtree(this.steeringWheel);
    if (this.jetGearGroup) mergeStaticSubtree(this.jetGearGroup);
    if (this.heliTurbines) for (const ht of this.heliTurbines) mergeStaticSubtree(ht);
    if (this.rotorArms) for (const arm of this.rotorArms) mergeStaticSubtree(arm);
    mergeStaticSubtree(this.chassisVisual, dynExclude);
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

  getSeatWorldPos(isPassenger = false, out = null) {
    const local = isPassenger ? this.passengerSeat : this.driverSeat;
    const dst = out || new THREE.Vector3();
    return dst.copy(local).applyMatrix4(this.group.matrixWorld);
  }

  applyRemoteSnapshot(x, y, z, yaw, rx, rz, speed, sirenOn, nowMs = performance.now(), isBoosting = false, steer = 0, braking = false, hp = null, drsOpen = false) {
    if (!this.remoteState) {
      const buf = [
        { t: nowMs, x, y, z, yaw, rx: rx || 0, rz: rz || 0, speed: speed || 0, boost: !!isBoosting, steer: steer || 0, brake: !!braking, drs: !!drsOpen },
        { t: nowMs, x, y, z, yaw, rx: rx || 0, rz: rz || 0, speed: speed || 0, boost: !!isBoosting, steer: steer || 0, brake: !!braking, drs: !!drsOpen },
        { t: nowMs, x, y, z, yaw, rx: rx || 0, rz: rz || 0, speed: speed || 0, boost: !!isBoosting, steer: steer || 0, brake: !!braking, drs: !!drsOpen },
        { t: nowMs, x, y, z, yaw, rx: rx || 0, rz: rz || 0, speed: speed || 0, boost: !!isBoosting, steer: steer || 0, brake: !!braking, drs: !!drsOpen },
      ];
      this.remoteState = {
        buf,
        head: 0,
        count: 1,
        targetPos: new THREE.Vector3(x, y, z),
        prevPos: new THREE.Vector3(x, y, z),
        estVel: new THREE.Vector3(),
        goalPos: new THREE.Vector3(x, y, z),
        targetYaw: yaw,
        targetRx: rx || 0,
        targetRz: rz || 0,
        targetSpeed: speed || 0,
        targetBoost: !!isBoosting,
        targetSteer: steer || 0,
        targetBrake: !!braking,
        targetDrs: !!drsOpen,
        recvAtMs: nowMs,
      };
      if (this.group.position.distanceToSquared(this.remoteState.targetPos) > 15 * 15) {
        this.group.position.set(x, y, z);
        this.group.rotation.set(rx || 0, yaw, rz || 0);
      }
    } else {
      const rs = this.remoteState;
      const dtMsg = Math.max(0.016, Math.min(0.28, (nowMs - rs.recvAtMs) * 0.001));
      rs.prevPos.copy(rs.targetPos);
      rs.targetPos.set(x, y, z);
      const vxMeas = (x - rs.prevPos.x) / dtMsg;
      const vyMeas = (y - rs.prevPos.y) / dtMsg;
      const vzMeas = (z - rs.prevPos.z) / dtMsg;
      const fwdX = Math.sin(yaw) * (speed || 0);
      const fwdZ = Math.cos(yaw) * (speed || 0);
      rs.estVel.set(
        THREE.MathUtils.lerp(vxMeas, fwdX, 0.35),
        THREE.MathUtils.clamp(vyMeas, -35, 35),
        THREE.MathUtils.lerp(vzMeas, fwdZ, 0.35)
      );
      rs.head = (rs.head + 1) % 4;
      const slot = rs.buf[rs.head];
      slot.t = nowMs;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.yaw = yaw;
      slot.rx = rx || 0;
      slot.rz = rz || 0;
      slot.speed = speed || 0;
      slot.boost = !!isBoosting;
      slot.steer = steer || 0;
      slot.brake = !!braking;
      slot.drs = !!drsOpen;
      if (rs.count < 4) rs.count += 1;

      rs.targetYaw = yaw;
      rs.targetRx = rx || 0;
      rs.targetRz = rz || 0;
      rs.targetSpeed = speed || 0;
      rs.targetBoost = !!isBoosting;
      rs.targetSteer = steer || 0;
      rs.targetBrake = !!braking;
      rs.targetDrs = !!drsOpen;
      rs.recvAtMs = nowMs;
    }
    if (this.type === 'police') this.sirenOn = !!sirenOn;
    if (this.type === 'f1') {
      this.isBoosting = !!isBoosting;
      this.drsOpen = !!drsOpen;
    }
    if (typeof hp === 'number' && Number.isFinite(hp)) {
      this.hp = THREE.MathUtils.clamp(hp, 0, this.maxHp);
      this.destroyed = this.hp <= 0;
    }
  }

  stepRemoteInterpolation(dt, nowMs = performance.now()) {
    const rs = this.remoteState;
    if (!rs) return;
    // Bounded 110ms snapshot interpolation buffer (smooths network jitter without wild overshoot)
    const renderTime = nowMs - 110;
    let s0 = null;
    let s1 = null;
    const len = rs.count || 1;
    const newest = rs.buf[rs.head];

    if (len >= 2 && renderTime <= newest.t) {
      for (let step = 0; step < len - 1; step++) {
        const idxB = (rs.head - step + 4) % 4;
        const idxA = (rs.head - step - 1 + 4) % 4;
        const b = rs.buf[idxB];
        const a = rs.buf[idxA];
        if (renderTime >= a.t && renderTime <= b.t) {
          s0 = a;
          s1 = b;
          break;
        }
      }
    }

    if (s0 && s1) {
      const span = Math.max(1, s1.t - s0.t);
      const a = THREE.MathUtils.clamp((renderTime - s0.t) / span, 0, 1);
      rs.goalPos.set(
        THREE.MathUtils.lerp(s0.x, s1.x, a),
        THREE.MathUtils.lerp(s0.y, s1.y, a),
        THREE.MathUtils.lerp(s0.z, s1.z, a)
      );
      const yDiffSnap = Math.atan2(Math.sin(s1.yaw - s0.yaw), Math.cos(s1.yaw - s0.yaw));
      const interpYaw = s0.yaw + yDiffSnap * a;
      const interpRx = THREE.MathUtils.lerp(s0.rx, s1.rx, a);
      const interpRz = THREE.MathUtils.lerp(s0.rz, s1.rz, a);
      const interpSpd = THREE.MathUtils.lerp(s0.speed, s1.speed, a);
      const interpSteer = THREE.MathUtils.lerp(s0.steer || 0, s1.steer || 0, a);

      if (this.group.position.distanceToSquared(rs.goalPos) > 18 * 18) {
        this.group.position.copy(rs.goalPos);
        this.group.rotation.set(interpRx, interpYaw, interpRz);
      } else {
        const k = 1 - Math.exp(-20 * dt);
        this.group.position.lerp(rs.goalPos, k);
        const yd = Math.atan2(Math.sin(interpYaw - this.group.rotation.y), Math.cos(interpYaw - this.group.rotation.y));
        this.group.rotation.y += yd * k;
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, interpRx, k);
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, interpRz, k);
      }
      this.speed = THREE.MathUtils.lerp(this.speed, interpSpd, 1 - Math.exp(-16 * dt));
      this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, interpSteer * 0.6, 1 - Math.exp(-12 * dt));
      if (this.type === 'f1') {
        this.isBoosting = !!(a > 0.5 ? s1.boost : s0.boost);
        this.drsOpen = !!(a > 0.5 ? s1.drs : s0.drs);
      }
      if (this.taillightLensMat) this.taillightLensMat.emissiveIntensity = (a > 0.5 ? s1.brake : s0.brake) ? 2.1 : 0.35;
    } else {
      // Capped short-horizon extrapolation when waiting for next packet
      const lead = Math.min(0.125, Math.max(0, (nowMs - rs.recvAtMs) * 0.001));
      rs.goalPos.copy(rs.targetPos).addScaledVector(rs.estVel, lead);
      if (this.group.position.distanceToSquared(rs.goalPos) > 18 * 18) {
        this.group.position.copy(rs.goalPos);
        this.group.rotation.y = rs.targetYaw;
      } else {
        const kPos = 1 - Math.exp(-16 * dt);
        const kAng = 1 - Math.exp(-16 * dt);
        this.group.position.lerp(rs.goalPos, kPos);
        const yDiff = Math.atan2(Math.sin(rs.targetYaw - this.group.rotation.y), Math.cos(rs.targetYaw - this.group.rotation.y));
        this.group.rotation.y += yDiff * kAng;
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, rs.targetRx, 1 - Math.exp(-14 * dt));
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, rs.targetRz, 1 - Math.exp(-14 * dt));
      }
      this.speed = THREE.MathUtils.lerp(this.speed, rs.targetSpeed, 1 - Math.exp(-14 * dt));
      this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, (rs.targetSteer || 0) * 0.6, 1 - Math.exp(-12 * dt));
      if (this.type === 'f1') {
        this.isBoosting = !!rs.targetBoost;
        this.drsOpen = !!rs.targetDrs;
      }
      if (this.taillightLensMat) this.taillightLensMat.emissiveIntensity = rs.targetBrake ? 2.1 : 0.35;
    }
    if (this.frontWheelPivots) {
      const wheelSteer = this.steerAngle * 0.48;
      for (let i = 0; i < this.frontWheelPivots.length; i++) this.frontWheelPivots[i].rotation.y = wheelSteer;
    }
    if (this.type === 'f1' && this.drsFlapPivot) {
      const targetDrsRot = this.drsOpen ? 0.34 : 0.0;
      this._drsOpenAngle = THREE.MathUtils.lerp(this._drsOpenAngle || 0, targetDrsRot, 1 - Math.exp(-18 * dt));
      this.drsFlapPivot.rotation.x = this._drsOpenAngle;
    }
    if (this.steeringWheel) {
      if (this.type === 'auto') this.steeringWheel.rotation.y = this.steerAngle;
      else this.steeringWheel.rotation.z = -this.steerAngle;
    }
  }

  _updateF1ExhaustFlame(dt, targetLevel, overdriveNorm = 0) {
    if (!this.exhaustFlameGroup) return;
    if (targetLevel <= 0.02 && !this.exhaustFlameGroup.visible) return;
    const t = performance.now() * 0.001;
    const flicker = 0.84 + Math.sin(t * 46.0) * 0.12 + Math.cos(t * 73.0) * 0.08;
    const amt = THREE.MathUtils.clamp((targetLevel + overdriveNorm * 0.25) * flicker, 0, 1.35);
    if (targetLevel <= 0.02) {
      this.exhaustFlameGroup.visible = false;
      return;
    }
    this.exhaustFlameGroup.visible = true;
    const lenZ = 0.56 + amt * (1.05 + overdriveNorm * 0.45);
    const radXY = 0.74 + amt * (0.44 + overdriveNorm * 0.16);
    this.flameOuterMesh.scale.set(radXY, radXY, lenZ);
    this.flameCoreMesh.scale.set(radXY * 0.92, radXY * 0.92, lenZ * 1.06);
    this.flameOuterMat.opacity = Math.min(0.95, amt * 0.88);
    this.flameCoreMat.opacity = Math.min(0.98, amt * 0.96);
    this.flameHaloMat.opacity = Math.min(0.75, amt * 0.62);
  }

  resetAtPose(x, y, z, yaw, { boost = 100 } = {}) {
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, yaw, 0);
    this.chassisVisual.rotation.set(0, 0, 0);
    this.chassisVisual.position.set(0, 0, 0);
    this.chassisVisual.visible = true;
    this.speed = 0;
    this.longVel = 0;
    this.latVel = 0;
    this.vy = 0;
    this.hp = this.maxHp;
    this.hitsTaken = 0;
    this._lastDamageAtMs = -10000;
    this._lowHpWarned = false;
    this.destroyed = false;
    this.respawnTimer = 0;
    this.isBoosting = false;
    this.boostIntensity = 0;
    this.isHarvesting = false;
    this.harvestFlashTimer = 0;
    this.slipstreaming = false;
    this.catchUpRechargeMul = 1.0;
    this._f1Pitch = 0;
    this._f1Heave = 0;
    this.boostMeter = boost;
    this.steerAngle = 0;
    this.gear = 'N';
    this.remoteState = null;
    if (this.audioFlags) {
      this.audioFlags.waterStalled = false;
      this.audioFlags.braking = false;
      this.audioFlags.isBoosting = false;
      this.audioFlags.popActive = false;
    }
  }

  registerImpactDamage(normalImpactSpeed, particleFx, soundEngine, opts = {}) {
    if (this.destroyed || this._raceProtectUntilMs > performance.now()) return false;
    const minImpactSpeed = opts.minImpactSpeed ?? 6.2; // ~22.3 km/h closing normal speed
    if (!opts.force && normalImpactSpeed < minImpactSpeed) return false;

    const now = performance.now();
    const cooldownMs = opts.cooldownMs ?? 820; // 0.82s per-vehicle debounce prevents scrape multi-hits
    if (!opts.force && (now - this._lastDamageAtMs) < cooldownMs) return false;

    this._lastDamageAtMs = now;
    const excess = Math.max(0, normalImpactSpeed - minImpactSpeed);
    const dmg = opts.fixedDmg ?? THREE.MathUtils.clamp(7.5 + Math.min(6.5, excess * 0.22), 7.5, 14.0);
    this.hitsTaken += 1;
    this._lastHitFlashAtMs = now;
    this.applyDamage(dmg, particleFx, soundEngine, opts);
    return true;
  }

  applyDamage(amount, particleFx, soundEngine, opts = {}) {
    if (this.destroyed || (!opts.bypassProtect && this._raceProtectUntilMs > performance.now())) return;
    this.hp = Math.max(0, Number((this.hp - amount).toFixed(2)));
    this._lastHitFlashAtMs = performance.now();
    if (amount >= 5.5) {
      this._tmp.copy(this.group.position);
      this._tmp.y += 1.0;
      particleFx?.emitCrash?.(this._tmp);
      soundEngine?.playCrash?.(Math.min(1.6, amount / 18));
    }
    if (typeof this.onDamageTaken === 'function') {
      this.onDamageTaken(this, amount);
    }
    if (this.hp <= 0) {
      this.destroyed = true;
      this.blastSeq += 1;
      this.speed = 0;
      this.longVel = 0;
      this.throttlePedal = 0;
      this.isBoosting = false;
      this.boostIntensity = 0;
      this.respawnTimer = 14;
      this._tmp.copy(this.group.position);
      this._tmp.y += 1.0;
      particleFx?.emitExplosion?.(this._tmp);
      soundEngine?.playExplosion?.();
    }
  }

  update(dt, input, map, isNight, particleFx, soundEngine, isControlled = false) {
    if (this._raceProtectUntilMs > 0) {
      const nowP = performance.now();
      if (nowP < this._raceProtectUntilMs) {
        this.chassisVisual.visible = (Math.floor(nowP / 110) % 2) === 0;
      } else {
        this._raceProtectUntilMs = 0;
        this.chassisVisual.visible = true;
      }
    } else if (!this.chassisVisual.visible) {
      this.chassisVisual.visible = true;
    }

    if (this.destroyed || this.hp <= 0) {
      this.speed = 0;
      this.longVel = 0;
      this.throttlePedal = 0;
      this.isBoosting = false;
      this.respawnTimer -= dt;
      this.smokeTimer += dt;
      if (this.smokeTimer > 0.25) {
        this.smokeTimer = 0;
        this._tmp.copy(this.group.position).setY(this.group.position.y + 0.9);
        particleFx.emit(this._tmp, 0x262626, 2, 1.5, 0.9, 1.4, 2.0);
      }
      if (this.respawnTimer <= 0) {
        this.destroyed = false;
        this.hp = this.maxHp;
        this.hitsTaken = 0;
        this._lastDamageAtMs = -10000;
        this._lowHpWarned = false;
        this.speed = 0;
        this.vy = 0;
        this.group.position.copy(this.spawnPos);
        this.group.rotation.set(0, this.spawnYaw, 0);
        this.chassisVisual.rotation.set(0, 0, 0);
      }
      return;
    }

    const lightsOn = isNight && (this.driver !== null || isControlled);
    if (this.headlightLensMat) this.headlightLensMat.emissiveIntensity = lightsOn ? 2.2 : (this.type === 'truck' || this.type === 'auto' ? 0.55 : 0.25);
    if (this.taillightLensMat) {
      const brakingLightOn = isControlled && (input.brake || (input.backward && this.speed > 0.8));
      if (this.type === 'f1' && (this.isHarvesting || brakingLightOn)) {
        const pulse = 0.45 + 0.55 * (Math.sin(performance.now() * 0.048) > 0 ? 1.0 : 0.15);
        this.taillightLensMat.emissiveIntensity = 1.95 * pulse;
      } else {
        this.taillightLensMat.emissiveIntensity = brakingLightOn ? 2.1 : lightsOn ? 1.1 : 0.35;
      }
    }
    if (this.reverseLensMat) {
      this.reverseLensMat.emissiveIntensity = (isControlled && this.speed < -0.4) ? 1.9 : lightsOn ? 0.28 : 0.08;
    }
    if (this.kickstand) {
      this.kickstand.visible = this.driver === null && !isControlled && Math.abs(this.speed) < 0.25;
    }
    if (this.heroHelmet) {
      // CharacterRig handles its own team FIA helmet + Nomex suit + visor cleanly whenever seated in F1!
      this.heroHelmet.visible = false;
    }
    if (this.fogLampMat) {
      this.fogLampMat.emissiveIntensity = (lightsOn || isControlled) ? 2.85 : 1.75;
    }
    if (this.indicatorLensMat) {
      const turningNow = isControlled && (input.left || input.right);
      const blink = turningNow ? (Math.sin(performance.now() * 0.016) > 0 ? 2.85 : 0.35) : (lightsOn ? 1.85 : 1.35);
      this.indicatorLensMat.emissiveIntensity = blink;
    }

    if ((this.type === 'police' || (this.type === 'heli' && this.options.isPoliceHeli)) && this.sirenRed && this.sirenBlue) {
      if (this.sirenOn) {
        // Crisp alternating double-flash police strobe
        const phase = (performance.now() * 0.008) % 2.0;
        const redOn = (phase < 0.25) || (phase >= 0.40 && phase < 0.65);
        const blueOn = (phase >= 1.0 && phase < 1.25) || (phase >= 1.40 && phase < 1.65);
        this.sirenRed.material.emissiveIntensity = redOn ? 3.8 : 0.12;
        this.sirenBlue.material.emissiveIntensity = blueOn ? 3.8 : 0.12;
        if (this.sirenRedFlare) this.sirenRedFlare.material.opacity = redOn ? 0.78 : 0.0;
        if (this.sirenBlueFlare) this.sirenBlueFlare.material.opacity = blueOn ? 0.78 : 0.0;
      } else {
        this.sirenRed.material.emissiveIntensity = 0.08;
        this.sirenBlue.material.emissiveIntensity = 0.08;
        if (this.sirenRedFlare) this.sirenRedFlare.material.opacity = 0.0;
        if (this.sirenBlueFlare) this.sirenBlueFlare.material.opacity = 0.0;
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
      if (this.heliTurbines && this.heliTurbines.length && (this.rotorRpm > 0.02 || occupied)) {
        for (const ht of this.heliTurbines) ht.rotation.z += dt * spinSpd * 1.9;
      }
      if (this.rotorArms) {
        const coneAng = -0.025 + this.rotorRpm * 0.058;
        const hideBlades = this.rotorRpm > 0.85;
        for (const arm of this.rotorArms) {
          arm.rotation.z = coneAng;
          arm.visible = !hideBlades;
        }
      }
      if (this.heliBlurDisc) {
        const blurOp = THREE.MathUtils.clamp((this.rotorRpm - 0.50) / 0.45, 0, 0.72);
        this.heliBlurDisc.material.opacity = blurOp;
        this.heliBlurDisc.visible = blurOp > 0.02;
      }
      if (this.heliBeacon) {
        const pulse = Math.sin(performance.now() * 0.011) > 0.45;
        this.heliBeacon.material.emissiveIntensity = (occupied || this.rotorRpm > 0.2) && pulse ? 3.8 : 0.25;
      }
      if (this.heliSearchCone) {
        this.heliSearchCone.visible = occupied && (isNight || this.sirenOn);
      }

      if (this.remoteControlled && !isControlled) {
        this.stepRemoteInterpolation(dt);
        this.vy = 0;
        return;
      }

      const groundH = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);

      if (isControlled) {
        const ascend = (input.flyUp ?? input.up) ? 1 : (input.flyDown ?? input.down) ? -1 : 0;
        let targetVy = ascend > 0 ? 16 : ascend < 0 ? -12 : 0;
        // Pressing forward (W) while resting on ground gives automatic hover takeoff lift
        if (ascend === 0 && throttle !== 0 && this.group.position.y < groundH + 2.4) {
          targetVy = 6.5;
        }
        // Soft ground-effect landing flare cushion close to helipad/ground
        const altAg = this.group.position.y - groundH;
        if (targetVy < 0 && altAg < 2.5) {
          targetVy = THREE.MathUtils.lerp(-2.8, targetVy, Math.max(0, altAg / 2.5));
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
        this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -780, 780);
        this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -740, 740);
        const preX = this.group.position.x;
        const preZ = this.group.position.z;
        const mtnPre = map.getMountainHeight(this.group.position.x, this.group.position.z);
        map.resolveHorizontalCollision(this.group.position, this.radius * 0.88, this.group.position.y, mtnPre > 1.5);
        if (mtnPre < 2.0 && Math.hypot(this.group.position.x - preX, this.group.position.z - preZ) > 0.06) {
          collidedSlope = true;
        }
        const mtnHere = map.getMountainHeight(this.group.position.x, this.group.position.z);
        const surfHere = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
        const hardFloor = Math.max(surfHere, mtnHere);
        if (this.group.position.y < hardFloor) {
          if (mtnHere < 2.0 && this.vy < -11) this.registerImpactDamage(Math.abs(this.vy), particleFx, soundEngine);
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
    } else if (this.type === 'plane' || this.type === 'jet' || this.type === 'fighter') {
      const isFighter = this.type === 'fighter';
      const isJet = this.type === 'jet' || isFighter;
      const occupied = this.driver !== null || isControlled || this.remoteControlled;
      if (this.propeller) this.propeller.rotation.z += dt * (occupied ? 30 + Math.abs(this.speed) : 0);
      if (this.jetFans && this.jetFans.length) {
        const fanSpd = occupied ? 44 + Math.abs(this.speed) * 0.8 : 0;
        for (const jf of this.jetFans) jf.rotation.z += dt * fanSpd;
      }
      if (this.fighterAfterburners && this.fighterAfterburners.length) {
        const abOn = occupied && (throttle > 0 || input.shiftBoost || this.speed > 26);
        const abScale = input.shiftBoost ? 1.55 : THREE.MathUtils.clamp(0.45 + this.speed / 95, 0.45, 1.1);
        const tPulse = performance.now() * 0.025;
        for (const ab of this.fighterAfterburners) {
          ab.visible = abOn;
          if (abOn) {
            ab.scale.set(1, 1, abScale * (0.92 + Math.random() * 0.16));
            const dm = ab.userData.diamonds;
            if (dm) {
              for (let di = 0; di < dm.length; di++) {
                const s = 0.78 + 0.32 * Math.sin(tPulse - di * 1.3);
                dm[di].scale.setScalar(s);
              }
            }
          }
        }
      }
      if (this.jetStrobes && this.jetStrobes.length) {
        const phase = (performance.now() * 0.001 + (this.spawnPos?.x || 0)) % 1.25;
        const flashOn = phase < 0.09 || (phase > 0.16 && phase < 0.25);
        for (const sm of this.jetStrobes) sm.emissiveIntensity = flashOn ? 4.2 : 0.15;
      }
      if (this.jetBeaconMat) {
        const strobePulse = ((performance.now() * 0.001 + this.spawnPos.x) % 1.15) < 0.20;
        this.jetBeaconMat.emissiveIntensity = (occupied || strobePulse) && strobePulse ? 3.8 : 0.35;
      }

      if (this.remoteControlled && !isControlled) {
        this.stepRemoteInterpolation(dt);
        this.vy = 0;
        return;
      }

      this.group.rotation.order = 'YXZ';
      const groundH = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
      const maxAirSpd = isFighter ? (input.shiftBoost ? 142 : 108) : (isJet ? 76 : 56);
      const minRotSpd = isFighter ? 12.0 : (isJet ? 9.5 : 6.5);
      const cruiseStallSpd = isFighter ? 42 : (isJet ? 34 : 26);

      if (isControlled) {
        const wasAirborne = Boolean(this._wasAirborne);
        const prevVy = this.vy;
        const airborne = this.group.position.y > groundH + 0.3;
        const flyUp = isFighter ? Boolean(input.boost) : (input.flyUp ?? input.up);
        const flyDown = input.flyDown ?? input.down;
        const accelRate = isFighter ? (input.shiftBoost ? 64 : 46) : (flyUp && !airborne ? (isJet ? 36 : 28) : (isJet ? 28 : 22));
        if (throttle > 0 || (isFighter && input.shiftBoost)) this.speed = Math.min(maxAirSpd, this.speed + accelRate * dt);
        else if (brake && !airborne && !isFighter) this.speed = THREE.MathUtils.lerp(this.speed, 0, 1 - Math.exp(-5.2 * dt));
        else if (flyUp && throttle === 0 && (!brake || isFighter) && this.speed < cruiseStallSpd) {
          this.speed = Math.min(maxAirSpd, this.speed + accelRate * dt);
        } else if (throttle < 0) {
          const minSpd = airborne ? (isFighter ? 58 : minRotSpd * 0.85) : (this.speed > 0.4 ? 0 : -2.5);
          this.speed = Math.max(minSpd, this.speed - (airborne ? (isFighter ? 28 : 18) : 26) * dt);
        } else {
          if (isFighter && airborne) {
            const targetCruise = brake ? 58 : 74;
            this.speed = THREE.MathUtils.lerp(this.speed, Math.max(targetCruise, this.speed * 0.997), 1 - Math.exp(-2.8 * dt));
          } else {
            this.speed *= Math.pow(airborne ? 0.996 : 0.988, dt * 60);
          }
        }

        const turnRate = this.speed > 4 ? (airborne ? (isFighter ? 1.85 : (isJet ? 1.25 : 1.35)) : (isJet ? 0.85 : 0.95)) : 0.42;
        this.group.rotation.y += steer * turnRate * dt;

        if (this.speed > minRotSpd && flyUp) {
          this.vy = THREE.MathUtils.lerp(this.vy, isFighter ? 28 : (isJet ? 20 : 16), 1 - Math.exp(-4.5 * dt));
        } else if (airborne && flyDown) {
          const altAg = this.group.position.y - groundH;
          const sinkTarget = altAg < 3.0 ? -4.5 : (isFighter ? -24 : (isJet ? -18 : -15));
          this.vy = THREE.MathUtils.lerp(this.vy, sinkTarget, 1 - Math.exp(-4.5 * dt));
        } else if (airborne) {
          const lift = isFighter ? 0.0 : (this.speed >= cruiseStallSpd ? 0.15 : (this.speed - cruiseStallSpd) * 0.42);
          this.vy = THREE.MathUtils.lerp(this.vy, lift, 1 - Math.exp((isFighter ? -5.0 : -2.2) * dt));
        } else {
          this.vy = 0;
        }

        // Touchdown compression + tyre-chirp on fighter landing
        if (isFighter && wasAirborne && !airborne && prevVy < -1.8) {
          this._touchdownComp = Math.min(0.22, Math.abs(prevVy) * 0.018);
          this._touchdownSoundReq = true;
        }
        this._wasAirborne = airborne;
        if (this._touchdownComp > 0.001) {
          this._touchdownComp = THREE.MathUtils.lerp(this._touchdownComp, 0, 1 - Math.exp(-9 * dt));
          this.chassisVisual.position.y = -this._touchdownComp;
        } else if (isFighter && this.chassisVisual.position.y !== 0) {
          this.chassisVisual.position.y = 0;
        }

        const bankDamp = 1 - Math.exp((isFighter ? -5.2 : -5.5) * dt);
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, airborne ? -steer * (isFighter ? 0.62 : (isJet ? 0.44 : 0.38)) : 0, bankDamp);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, airborne ? -this.vy * 0.022 : 0, bankDamp);
        this.audioFlags.airborne = airborne;
        this.audioFlags.climbing = flyUp && this.speed > minRotSpd;
        this.audioFlags.afterburner = isFighter && Boolean(input.shiftBoost);
        this.audioFlags.highG = isFighter && airborne && Math.abs(steer) > 0.42 && this.speed > 48;
      } else {
        this.speed *= Math.pow(0.96, dt * 60);
        this.vy -= 9.8 * dt;
        const levelDamp = 1 - Math.exp(-5 * dt);
        this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, 0, levelDamp);
        this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, 0, levelDamp);
      }

      if (isFighter && this.fighterVortexMat && this.fighterVaporMat) {
        const highG = isControlled && this.group.position.y > groundH + 2.5 && this.speed > 42 && Math.abs(steer) > 0.32;
        const vTarget = highG ? THREE.MathUtils.clamp(Math.abs(steer) * (this.speed / 110), 0.15, 0.65) : 0;
        const vLerp = 1 - Math.exp(-6 * dt);
        this.fighterVortexMat.opacity = THREE.MathUtils.lerp(this.fighterVortexMat.opacity, vTarget, vLerp);
        this.fighterVaporMat.opacity = THREE.MathUtils.lerp(this.fighterVaporMat.opacity, vTarget * 0.72, vLerp);
      }
      if (this.fighterGearGrp) {
        const gTarget = this.group.position.y > groundH + 3.0 ? 0 : 1;
        this.fighterGearDeploy = THREE.MathUtils.lerp(this.fighterGearDeploy, gTarget, 1 - Math.exp(-3.5 * dt));
        this.fighterGearGrp.visible = this.fighterGearDeploy > 0.05;
        this.fighterGearGrp.scale.y = Math.max(0.05, this.fighterGearDeploy);
        if (this.fighterGearDoors) {
          for (let di = 0; di < this.fighterGearDoors.length; di++) {
            const d = this.fighterGearDoors[di];
            d.rotation.z = (d.userData.sideSign || 1) * (-1.35 * this.fighterGearDeploy);
          }
        }
      }
      if (isFighter) {
        const ctrlDamp = 1 - Math.exp(-10 * dt);
        const pitchCmd = isControlled ? THREE.MathUtils.clamp(-this.vy * 0.018, -0.36, 0.36) : 0;
        const rollCmd = isControlled ? THREE.MathUtils.clamp(steer * 0.32, -0.38, 0.38) : 0;
        if (this.fighterElevonL) this.fighterElevonL.rotation.x = THREE.MathUtils.lerp(this.fighterElevonL.rotation.x, pitchCmd - rollCmd, ctrlDamp);
        if (this.fighterElevonR) this.fighterElevonR.rotation.x = THREE.MathUtils.lerp(this.fighterElevonR.rotation.x, pitchCmd + rollCmd, ctrlDamp);
        if (this.fighterStabL) this.fighterStabL.rotation.x = THREE.MathUtils.lerp(this.fighterStabL.rotation.x, pitchCmd * 0.85, ctrlDamp);
        if (this.fighterStabR) this.fighterStabR.rotation.x = THREE.MathUtils.lerp(this.fighterStabR.rotation.x, pitchCmd * 0.85, ctrlDamp);
        if (this.fighterCanardL) this.fighterCanardL.rotation.x = THREE.MathUtils.lerp(this.fighterCanardL.rotation.x, -pitchCmd * 0.9, ctrlDamp);
        if (this.fighterCanardR) this.fighterCanardR.rotation.x = THREE.MathUtils.lerp(this.fighterCanardR.rotation.x, -pitchCmd * 0.9, ctrlDamp);
        if (this.fighterRudders) {
          const rudCmd = isControlled ? THREE.MathUtils.clamp(steer * 0.34, -0.38, 0.38) : 0;
          for (let ri = 0; ri < this.fighterRudders.length; ri++) {
            this.fighterRudders[ri].rotation.y = THREE.MathUtils.lerp(this.fighterRudders[ri].rotation.y, rudCmd, ctrlDamp);
          }
        }
        if (this.fighterAirbrake) {
          const brakeCmd = isControlled && (brake || throttle < 0) ? 0.58 : 0;
          this.fighterAirbrake.rotation.x = THREE.MathUtils.lerp(this.fighterAirbrake.rotation.x, brakeCmd, ctrlDamp);
        }
      }
      if (this.jetGearGroup) {
        const gTarget = this.group.position.y > groundH + 2.2 ? 0 : 1;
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
        this.group.position.x = THREE.MathUtils.clamp(this.group.position.x, -780, 780);
        this.group.position.z = THREE.MathUtils.clamp(this.group.position.z, -740, 740);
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
          if (mtnHere < 2.0 && this.vy < -12) this.registerImpactDamage(Math.abs(this.vy), particleFx, soundEngine);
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
      if (hitWall && Math.abs(this.speed) > 9) {
        this.registerImpactDamage(Math.abs(this.speed) * 0.7, particleFx, soundEngine);
        this.speed *= 0.52;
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
        this.stepRemoteInterpolation(dt);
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
      const nextX = THREE.MathUtils.clamp(this.group.position.x + fwd.x * this.speed * dt, -256, 220);
      const nextZ = THREE.MathUtils.clamp(this.group.position.z + fwd.z * this.speed * dt, -610, -227.2);

      // Keep Boat smoothly inside Walled Reservoir water across center, bow (+2.6m) & stern (-2.5m)!
      const canFloatAt = (bx, bz) => {
        const hitJetty = bx >= -151.8 && bx <= -124.2 && bz >= -244.0 && bz <= -222.0;
        return !hitJetty && bx >= -256 && bx <= 220 && bz >= -610 && bz <= -227.2 && map.getMountainHeight(bx, bz) < 13.6;
      };
      const bowX = nextX + fwd.x * 2.5;
      const bowZ = nextZ + fwd.z * 2.5;
      const sternX = nextX - fwd.x * 2.4;
      const sternZ = nextZ - fwd.z * 2.4;
      if (canFloatAt(nextX, nextZ) && canFloatAt(bowX, bowZ) && canFloatAt(sternX, sternZ)) {
        this.group.position.x = nextX;
        this.group.position.z = nextZ;
      } else {
        if (Math.abs(this.speed) > 6) {
          soundEngine.playSplash();
        }
        this.speed *= -0.3;
      }

      const tWave = performance.now() * 0.0028 + this.spawnPos.x;
      this.group.position.y = 14.5 + Math.sin(tWave) * 0.07;
      this.group.rotation.z = Math.cos(tWave * 0.85) * 0.025;
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, -Math.max(0, this.speed / 24) * 0.055, 1 - Math.exp(-5 * dt));
      if (Math.abs(this.speed) > 1.8) {
        this.dustTimer += dt;
        if (this.dustTimer > 0.048) {
          this.dustTimer = 0;
          particleFx.emitBoatWake(this.group.position, fwd, this.speed);
          if (Math.abs(this.speed) > 3.2) {
            this._tmp.copy(this.group.position).addScaledVector(fwd, -3.1);
            this._tmp.y = 14.56;
            particleFx.emitWaterSpray(this._tmp, this.speed);
          }
        }
      }
    } else {
      if (this.remoteControlled && !isControlled) {
        this._groundSettled = false;
        this.stepRemoteInterpolation(dt);
        for (const w of this.wheels) w.rotation.x += (this.speed / 0.38) * dt;
        if (this.type === 'f1') this._updateF1ExhaustFlame(dt, this.isBoosting ? 0.95 : 0.0);
        return;
      }

      if (
        this._groundSettled &&
        !isControlled &&
        !this.driver &&
        !this.isBoosting &&
        Math.abs(this.speed) < 0.005 &&
        Math.abs(this.longVel || 0) < 0.005 &&
        Math.abs(this.steerAngle) < 0.005 &&
        !(this._f1PopTimer > 0)
      ) {
        return;
      }
      if (isControlled || this.driver || Math.abs(this.speed) >= 0.005) {
        this._groundSettled = false;
      }

      const simDt = Math.min(Math.max(dt, 0.001), 0.05);
      const specs = {
        cycle: { maxFwd: 12, maxRev: -4, accel: 11, turn: 2.5, drag: 0.975, gears: [12] },
        bike: { maxFwd: 30, maxRev: -5, accel: 20, turn: 2.25, drag: 0.985, gears: [9, 15, 21, 26, 30] },
        auto: { maxFwd: 18, maxRev: -5, accel: 15, turn: 2.45, drag: 0.982, gears: [6.5, 12, 18] },
        car: { maxFwd: 40, maxRev: -11, accel: 18, turn: 1.95, drag: 0.988, gears: [9, 16, 23, 30, 36, 40] },
        suv: { maxFwd: 38, maxRev: -10.5, accel: 17, turn: 1.85, drag: 0.988, gears: [8.5, 15, 21.5, 28, 33, 38] },
        police: { maxFwd: 42, maxRev: -11.5, accel: 20, turn: 2.0, drag: 0.988, gears: [9.5, 17, 24.5, 31, 37, 42] },
        truck: { maxFwd: 27, maxRev: -7.5, accel: 12, turn: 1.45, drag: 0.986, gears: [5.5, 9, 13, 17, 21, 24, 27] },
        f1: { maxFwd: 84, maxRev: -14, accel: 26, turn: 2.25, drag: 0.992, gears: [17, 30, 44, 58, 72, 85, 112, 140] },
      }[this.type] || { maxFwd: 36, maxRev: -10, accel: 18, turn: 1.95, drag: 0.988, gears: [8, 15, 22, 29, 36] };

      const targetSteerAngle = isControlled ? steer * (this.type === 'auto' ? 0.34 : 0.65) : 0;
      this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteerAngle, 1 - Math.exp(-10 * simDt));
      if (this.steeringWheel) {
        if (this.type === 'auto') {
          this.steeringWheel.rotation.y = this.steerAngle;
        } else {
          this.steeringWheel.rotation.z = -this.steerAngle;
        }
      }
      if (this.frontWheelPivots) {
        const wheelSteer = this.steerAngle * 0.48;
        for (let i = 0; i < this.frontWheelPivots.length; i++) {
          this.frontWheelPivots[i].rotation.y = wheelSteer;
        }
      }

      // F1 Event-Driven Virtual 8-Gear Shift Pops, Throttle Re-Apply Bark & Manual [Shift] ERS Boost
      let f1FlameLevel = 0;
      if (this.type === 'f1') {
        const gears = specs.gears;
        const absSpdPre = Math.abs(this.speed);
        let nextGear = 1;
        if (this.speed < -0.4) {
          nextGear = 'R';
        } else if (absSpdPre < 0.25 && throttle <= 0) {
          nextGear = 'N';
        } else {
          nextGear = typeof this.gear === 'number' ? this.gear : 1;
          while (nextGear < gears.length && this.speed > gears[nextGear - 1] * 0.98) nextGear++;
          while (nextGear > 1 && this.speed < gears[nextGear - 2] * 0.78) nextGear--;
        }
        const prevGear = this._prevF1Gear;

        if (this._f1UpshiftCooldown > 0) this._f1UpshiftCooldown = Math.max(0, this._f1UpshiftCooldown - simDt);
        if (this._f1ThrottlePopCooldown > 0) this._f1ThrottlePopCooldown = Math.max(0, this._f1ThrottlePopCooldown - simDt);
        if (this._f1PopTimer > 0) this._f1PopTimer = Math.max(0, this._f1PopTimer - simDt);
        if (this.fovKickTimer > 0) this.fovKickTimer = Math.max(0, this.fovKickTimer - simDt);

        if (isControlled) {
          // Track throttle lift duration at speed so re-pressing W fires a turbo bark
          if (throttle <= 0) {
            if (this.speed >= 11.0) this._f1ThrottleLiftTime += simDt;
            else this._f1ThrottleLiftTime = 0;
          }

          // Trigger A: Hard-acceleration upshift exhaust pop (cooldown >= 0.7s, speed >= 40 km/h)
          if (
            throttle > 0 &&
            typeof nextGear === 'number' &&
            typeof prevGear === 'number' &&
            nextGear > prevGear &&
            this.speed >= 11.1 &&
            this._f1UpshiftCooldown <= 0
          ) {
            this._f1PopTimer = Math.max(this._f1PopTimer, 0.16 + Math.min(0.06, nextGear * 0.008));
            this._f1UpshiftCooldown = 0.72;
            this.fovKickTimer = 0.18;
            this.speed = Math.min(specs.maxFwd + 8, this.speed + 1.5);
            soundEngine?.f1Audio?.triggerUpshiftPop?.(nextGear);
          }

          // Trigger B: Lifted W >= 0.35s at >= 50 km/h then re-applied W -> immediate punchy pop (cooldown >= 1.8s)
          if (throttle > 0 && this._f1PrevThrottle <= 0) {
            if (this._f1ThrottleLiftTime >= 0.35 && this.speed >= 13.9 && this._f1ThrottlePopCooldown <= 0) {
              this._f1PopTimer = Math.max(this._f1PopTimer, 0.22);
              this._f1ThrottlePopCooldown = 1.85;
              this.fovKickTimer = 0.22;
              this.speed = Math.min(specs.maxFwd + 8, this.speed + 1.7);
              soundEngine?.f1Audio?.triggerThrottlePop?.();
            }
          }
          if (throttle > 0) this._f1ThrottleLiftTime = 0;

          // Downshift rev-match blip audio + brief exhaust backfire orange flame crackle when decelerating
          if (throttle <= 0 && typeof nextGear === 'number' && typeof prevGear === 'number' && nextGear < prevGear && this.speed > 8.0) {
            this._f1PopTimer = Math.max(this._f1PopTimer, 0.13);
            soundEngine?.f1Audio?.triggerDownshiftBlip?.();
          }
        } else {
          this._f1ThrottleLiftTime = 0;
        }

        // Trigger C: Manual [Shift + E] Overdrive + MGU-K Braking Harvesting + Slipstream & Soft Catch-Up ERS Recovery
        if (this.harvestFlashTimer > 0) this.harvestFlashTimer = Math.max(0, this.harvestFlashTimer - simDt);
        const manualWantBoost = isControlled && !!input.boost && throttle > 0 && this.speed > 0.5;
        let manualIgnited = false;
        let harvestingNow = false;

        if (manualWantBoost && (this.isBoosting ? this.boostMeter > 0 : this.boostMeter >= 15)) {
          if (!this._f1WasBoosting) soundEngine?.f1Audio?.triggerBoostWhoomp?.();
          manualIgnited = true;
          const drainRate = this.slipstreaming ? 17 : 24;
          this.boostMeter = Math.max(0, this.boostMeter - drainRate * simDt);
        } else {
          if (this._f1WasBoosting && isControlled && this.speed > 10.0) {
            this._f1PopTimer = Math.max(this._f1PopTimer, 0.14);
            soundEngine?.f1Audio?.triggerBoostCutoffPop?.();
            soundEngine?.f1Audio?.triggerWastegateFlutter?.();
          } else if (this._f1PrevThrottle > 0 && throttle <= 0 && absSpdPre > 38 && isControlled) {
            soundEngine?.f1Audio?.triggerWastegateFlutter?.();
          }
          const hardBraking = isControlled && (brake || (throttle < 0 && this.speed > 8.0)) && absSpdPre > 16.0;
          let baseRecharge = throttle <= 0 ? 11.5 : 4.5;
          if (hardBraking) {
            const harvestRatio = THREE.MathUtils.clamp(absSpdPre / 84, 0.25, 1.35);
            baseRecharge = 16.0 + harvestRatio * 24.0; // MGU-K Braking Harvest
            harvestingNow = true;
            this.harvestFlashTimer = 0.22;
          } else if (!isControlled) {
            baseRecharge = 18.0;
          }
          const slipMul = this.slipstreaming ? 2.0 : 1.0;
          const catchMul = this.catchUpRechargeMul || 1.0;
          this.boostMeter = Math.min(100, this.boostMeter + baseRecharge * slipMul * catchMul * simDt);
        }
        this.isHarvesting = harvestingNow || this.harvestFlashTimer > 0;
        this.isBoosting = manualIgnited;
        this._f1WasBoosting = this.isBoosting;
        this._prevF1Gear = nextGear;
        this._f1PrevThrottle = throttle;
        this.gear = nextGear;
        this.autoPopActiveTimer = this._f1PopTimer;

        const targetBoostInt = this.isBoosting ? 1.0 : (this._f1PopTimer > 0 ? 0.45 : 0.0);
        this.boostIntensity = THREE.MathUtils.lerp(this.boostIntensity, targetBoostInt, 1 - Math.exp(-15 * simDt));
        f1FlameLevel = this.isBoosting ? 1.0 : (this._f1PopTimer > 0 ? 0.82 : 0.0);
        const odNorm = THREE.MathUtils.clamp((absSpdPre - 84) / 55, 0, 1);
        this._updateF1ExhaustFlame(simDt, f1FlameLevel, odNorm);
      }

      const f1SlipBonus = this.type === 'f1' && this.slipstreaming ? 8.0 : 0; // ~29 km/h drafting pull
      const f1GearIdx = typeof this.gear === 'number' ? this.gear : 1;
      const f1TorqueMul = this.type === 'f1'
        ? [1.34, 1.24, 1.18, 1.12, 1.06, 0.98, 1.18, 1.08][Math.max(0, Math.min(7, f1GearIdx - 1))]
        : 1.0;
      const activeMaxFwd = this.type === 'f1'
        ? Math.min(140.2, specs.maxFwd + 54.5 * this.boostIntensity + f1SlipBonus) // caps ~498-505 km/h
        : specs.maxFwd;
      const f1SpdRatio = this.type === 'f1' ? THREE.MathUtils.clamp(Math.abs(this.speed) / Math.max(1, activeMaxFwd), 0, 1.1) : 0;
      const f1AeroPull = this.type === 'f1' ? Math.max(0.28, 1.06 - f1SpdRatio * f1SpdRatio * 0.62) : 1.0;
      const activeAccel = this.type === 'f1'
        ? (specs.accel * f1TorqueMul * f1AeroPull * (1 + 0.56 * this.boostIntensity + (this.slipstreaming ? 0.14 : 0)))
        : specs.accel;

      let f1SlipRatio = 0;
      const preSpdStep = this.speed;
      if (isControlled) {
        if (brake) {
          const brakeRate = this.type === 'f1' ? 9.4 : 8.2;
          this.speed = THREE.MathUtils.lerp(this.speed, 0, 1 - Math.exp(-brakeRate * simDt));
          if (Math.abs(this.speed) < 0.08) this.speed = 0;
        } else if (throttle > 0) {
          const brakeAssist = this.speed < -0.8 ? 1.85 : 1.0;
          if (this.speed <= activeMaxFwd) {
            this.speed = Math.min(activeMaxFwd, this.speed + activeAccel * brakeAssist * simDt);
          } else {
            // Smooth aero bleed down from 500 km/h back toward ~302 km/h after releasing boost
            this.speed = THREE.MathUtils.lerp(this.speed, activeMaxFwd, 1 - Math.exp(-1.55 * simDt));
          }
        } else if (throttle < 0) {
          const brakeAssist = this.speed > 1.2 ? 1.9 : 1.0;
          this.speed = Math.max(specs.maxRev, this.speed - specs.accel * brakeAssist * simDt);
        } else {
          this.speed *= Math.pow(specs.drag, simDt * 60);
          if (Math.abs(this.speed) < 0.06) this.speed = 0;
        }

        const speedSign = this.speed >= 0 ? 1 : -1;
        const speedNorm = Math.min(1, Math.abs(this.speed) / specs.maxFwd);
        // Progressive aero-downforce grip + trail-braking bite + mild low-gear launch wheelspin tail step
        const trailBrakeBite = (this.type === 'f1' && (brake || (throttle < 0 && this.speed > 12)) && Math.abs(this.speed) > 18) ? 1.12 : 1.0;
        const downforceTurn = this.type === 'f1'
          ? Math.min(1, Math.abs(this.speed) / 3.2) * (0.96 - speedNorm * 0.22) * trailBrakeBite
          : Math.min(1, Math.abs(this.speed) / 3.8) * (1 - speedNorm * 0.36);
        const turnFactor = downforceTurn;

        // Low-gear chicane-exit wheelspin tail step if stomping Boost + hard steering under ~95 km/h
        if (this.type === 'f1' && this.isBoosting && throttle > 0 && Math.abs(this.speed) > 5 && Math.abs(this.speed) < 27 && Math.abs(steer) > 0.45) {
          const spinSlip = Math.sin(this._f1WeavePhase += simDt * 18) * 0.08 * Math.sign(steer);
          this.group.rotation.y += (steer * 0.38 + spinSlip) * simDt;
          f1SlipRatio = Math.max(f1SlipRatio, 0.48);
        }

        // Above ~340 km/h (94.4 m/s) in F1: thrilling aero weave & rear-slip cornering (always upright & contained!)
        if (this.type === 'f1' && Math.abs(this.speed) > 94.4) {
          const overFrac = THREE.MathUtils.clamp((Math.abs(this.speed) - 94.4) / 44.6, 0, 1);
          this._f1WeavePhase += simDt * (7.5 + overFrac * 7.5);
          const weave = overFrac * (0.045 * Math.sin(this._f1WeavePhase) + 0.03 * Math.cos(this._f1WeavePhase * 1.73)) * (this.isBoosting ? 1.15 : 0.72);
          this.group.rotation.y += weave * simDt;
          const steerScale = 1 - overFrac * 0.24; // heavier high-speed cornering inertia
          this.group.rotation.y += steer * specs.turn * turnFactor * steerScale * speedSign * simDt;
          if (Math.abs(steer) > 0.35) {
            f1SlipRatio = THREE.MathUtils.clamp(overFrac * Math.abs(steer) * 0.95, 0, 1);
            this.speed = Math.max(30, this.speed - Math.abs(steer) * overFrac * 13.5 * simDt);
          }
        } else {
          this.group.rotation.y += steer * specs.turn * turnFactor * speedSign * simDt;
          if (this.type === 'f1' && Math.abs(steer) > 0.45 && Math.abs(this.speed) > 42) {
            f1SlipRatio = THREE.MathUtils.clamp(((Math.abs(this.speed) - 42) / 52) * Math.abs(steer) * 0.55, 0, 0.75);
          }
        }
        this.audioFlags.braking = !!(brake || (throttle < 0 && this.speed > 4.5)) && Math.abs(this.speed) > 4;
        if (this.type === 'f1' && this.audioFlags.braking && Math.abs(this.speed) > 25) {
          f1SlipRatio = Math.max(f1SlipRatio, 0.52);
        }
        this.audioFlags.turning = Math.abs(steer) > 0.2 && Math.abs(this.speed) > 12;
      } else {
        this.speed *= Math.pow(0.92, simDt * 60);
        if (Math.abs(this.speed) < 0.05) this.speed = 0;
      }
      this.longAccel = THREE.MathUtils.clamp((this.speed - preSpdStep) / simDt, -42, 42);

      if (this.type === 'f1') {
        this.drsOpen = !!(isControlled && (this.isBoosting || (this.slipstreaming && Math.abs(this.speed) > 38)) && !brake);
        const targetDrsRot = this.drsOpen ? 0.34 : 0.0;
        this._drsOpenAngle = THREE.MathUtils.lerp(this._drsOpenAngle, targetDrsRot, 1 - Math.exp(-18 * simDt));
        if (this.drsFlapPivot) this.drsFlapPivot.rotation.x = this._drsOpenAngle;

      const isHardBrake = isControlled && (brake || (throttle < 0 && this.speed > 10)) && Math.abs(this.speed) > 18;
      if (isHardBrake) {
        const heatRate = THREE.MathUtils.clamp(Math.abs(this.speed) / 65, 0.35, 1.45);
        this._brakeHeat = Math.min(1.0, this._brakeHeat + simDt * 2.1 * heatRate);
      } else {
        this._brakeHeat = Math.max(0.0, this._brakeHeat - simDt * (0.45 + Math.abs(this.speed) * 0.015));
      }
      if (this.f1BrakeDiscMat) this.f1BrakeDiscMat.emissiveIntensity = this._brakeHeat * 2.65;

        // Restrained taut F1-only chassis load transfer: squat on launch/boost, crisp nose-dive under hard braking, subtle aero compression
        // Disabled at crawl speed (< 1.5 m/s) so parked/reversing at 2 km/h sits 100% flush with road normal
        const dynActive = Math.abs(this.speed) >= 1.5 ? 1.0 : 0.0;
        const pitchTarget = dynActive * THREE.MathUtils.clamp(-this.longAccel * 0.00042 - (this.fovKickTimer > 0 ? 0.005 : 0), -0.015, 0.015);
        const heaveTarget = THREE.MathUtils.clamp((Math.abs(this.speed) - 55) / 85, 0, 1) * -0.012;
        this._f1Pitch = THREE.MathUtils.lerp(this._f1Pitch, pitchTarget, 1 - Math.exp(-16 * simDt));
        this._f1Heave = THREE.MathUtils.lerp(this._f1Heave, heaveTarget, 1 - Math.exp(-12 * simDt));
        this.chassisVisual.rotation.set(this._f1Pitch, 0, 0);
        this.chassisVisual.position.set(0, this._f1Heave, 0);
      } else {
        // Keep all non-F1 vehicles completely upright & rigid (zero tilt/heave/arch gaps)
        this.chassisVisual.rotation.set(0, 0, 0);
        this.chassisVisual.position.set(0, 0, 0);
      }
      this.group.rotation.z = 0;
      this.leanAngle = 0;
      this.longVel = this.speed;
      this.latVel = 0;

      const absSpd = Math.abs(this.speed);
      const gears = specs.gears;
      if (this.type !== 'f1') {
        if (this.speed < -0.4) {
          this.gear = 'R';
        } else if (absSpd < 0.25 && throttle <= 0) {
          this.gear = 'N';
        } else {
          let gIdx = 1;
          while (gIdx < gears.length && this.speed > gears[gIdx - 1] * 0.92) gIdx++;
          this.gear = gIdx;
        }
      }
      const gNum = typeof this.gear === 'number' ? this.gear : 1;
      const gLow = gNum > 1 ? gears[gNum - 2] * (this.type === 'f1' ? 0.72 : 0.62) : 0;
      const gHigh = gears[gNum - 1] || specs.maxFwd;
      if (this.type === 'f1' && this.gear === 'N') {
        this.rpmNorm = isControlled && throttle > 0 ? 0.34 : 0.04;
      } else {
        this.rpmNorm = THREE.MathUtils.clamp(0.08 + ((absSpd - gLow) / Math.max(1.5, gHigh - gLow)) * 0.90, 0.06, 0.99);
      }
      this.throttlePedal = isControlled && throttle > 0 ? 1.0 : 0.0;
      this.brakePedal = isControlled && (brake || (throttle < 0 && this.speed > 2.5)) ? 1.0 : 0.0;
      this.latAccel = THREE.MathUtils.clamp((isControlled ? steer : 0) * Math.min(1, absSpd / 42), -1, 1);
      this.audioFlags.speedAbs = absSpd;
      this.audioFlags.rpmNorm = this.rpmNorm;
      this.audioFlags.slipRatio = f1SlipRatio;
      this.audioFlags.gear = this.gear;
      this.audioFlags.throttlePedal = this.throttlePedal;
      this.audioFlags.isBoosting = f1FlameLevel > 0.05;
      this.audioFlags.isHarvesting = !!this.isHarvesting;
      this.audioFlags.slipstreaming = !!this.slipstreaming;
      this.audioFlags.popActive = this._f1PopTimer > 0;
      this.audioFlags.steer = isControlled ? steer : 0;
      this.audioFlags.onKerb = !!this._onKerb;
      this.audioFlags.onBreaker = !!this._onBreaker;
      this.audioFlags.inTunnel = Boolean(isControlled && this.type === 'f1' && map.f1Loop?.isInsideTunnel?.(this.group.position.x, this.group.position.z));
      this.audioFlags.offTrack = Boolean(isControlled && this.type === 'f1' && absSpd > 8 && map.isOnDrivableSurface && !map.isOnDrivableSurface(this.group.position.x, this.group.position.z));
      this.audioFlags.airBrake = this.type === 'truck' && this.audioFlags.braking && absSpd < 3.5;

      const fwd = this._fwd.set(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
      const moveDist = Math.abs(this.speed * simDt);
      const steps = Math.max(1, Math.min(10, Math.ceil(moveDist / 0.55)));
      const stepDelta = (this.speed * simDt) / steps;
      let hitWall = false;
      let maxNormalImpactSpd = 0;

      for (let s = 0; s < steps; s++) {
        const preX = this.group.position.x;
        const preZ = this.group.position.z;
        const candX = this.group.position.x + fwd.x * stepDelta;
        const candZ = this.group.position.z + fwd.z * stepDelta;
        const waterAtCand = map.getWaterLevel ? map.getWaterLevel(candX, candZ, this.group.position.y) : null;
        if (waterAtCand !== null && this.group.position.y <= waterAtCand + 0.35) {
          this.speed = 0;
          this.longVel = 0;
          this.audioFlags.waterStalled = true;
          soundEngine.playSplash();
          hitWall = true;
          break;
        }
        this.group.position.x = THREE.MathUtils.clamp(candX, -700, 620);
        this.group.position.z = THREE.MathUtils.clamp(candZ, -730, 520);

        const beforeColX = this.group.position.x;
        const beforeColZ = this.group.position.z;
        map.f1Loop?.consumeChicaneHit?.();
        const wallRad = Math.min(0.86, this.halfW || this.radius);
        map.resolveHorizontalCollision(this.group.position, wallRad, this.group.position.y);
        let stepChicaneHit = map.f1Loop?.consumeChicaneHit?.() || null;
        if (map.train && map.train.resolveSolidTrainCollision(this.group.position, Math.min(1.05, this.halfW + 0.15), this.group.position.y, false)) {
          hitWall = true;
          maxNormalImpactSpd = Math.max(maxNormalImpactSpd, Math.abs(this.speed));
        }
        if ((this.halfL || 0) >= 1.8) {
          const probeOffset = (this.halfL || 2.15) * 0.54;
          const probeRad = Math.min(0.98, (this.halfW || 0.90) * 0.88);
          const offsets = (this.halfL || 0) > 2.8 ? [probeOffset * 1.18, probeOffset * 0.45, -probeOffset * 0.45, -probeOffset * 1.18] : [probeOffset, -probeOffset];
          for (const offset of offsets) {
            const px = this.group.position.x + fwd.x * offset;
            const pz = this.group.position.z + fwd.z * offset;
            const probeY = Math.max(this.group.position.y, map.getSurfaceHeight(px, pz, this.group.position.y));
            const probe = this._tmp.set(px, probeY, pz);
            map.resolveHorizontalCollision(probe, probeRad, probeY);
            const chProbe = map.f1Loop?.consumeChicaneHit?.();
            if (chProbe && !stepChicaneHit) stepChicaneHit = chProbe;
            this.group.position.x += probe.x - px;
            this.group.position.z += probe.z - pz;
          }
        }
        const candY = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
        if (candY > this.group.position.y + 1.15 && !map.isOnDrivableSurface(this.group.position.x, this.group.position.z)) {
          this.group.position.x = preX;
          this.group.position.z = preZ;
          hitWall = true;
          maxNormalImpactSpd = Math.max(maxNormalImpactSpd, Math.abs(this.speed));
          break;
        }
        const pushDx = this.group.position.x - beforeColX;
        const pushDz = this.group.position.z - beforeColZ;
        const pushLen = Math.hypot(pushDx, pushDz);
        if (pushLen > 0.025) {
          if (stepChicaneHit) {
            // Smooth tangential sliding along FIA Tecpro barrier & rounded tyre nose (never trap cars at 0-1 km/h!)
            const nx = stepChicaneHit.nx;
            const nz = stepChicaneHit.nz;
            const vx = fwd.x * this.speed;
            const vz = fwd.z * this.speed;
            const vDotN = vx * nx + vz * nz;
            const tx = -nz;
            const tz = nx;
            let vTan = vx * tx + vz * tz;
            // Ensure even square-on barrier hits gently deflect toward the open 9.5m corridor instead of stalling
            const openDot = stepChicaneHit.openDirX * tx + stepChicaneHit.openDirZ * tz;
            if (Math.abs(vTan) < 3.5) {
              vTan = (openDot >= 0 ? 1 : -1) * Math.max(4.5, absSpd * 0.38);
            }
            const tanKeep = stepChicaneHit.isTyre ? 0.92 : 0.84;
            const reflNorm = vDotN < 0 ? -vDotN * 0.14 : vDotN;
            const nvx = tx * (vTan * tanKeep) + nx * reflNorm;
            const nvz = tz * (vTan * tanKeep) + nz * reflNorm;
            const newSpd = Math.hypot(nvx, nvz);
            this.speed = this.speed >= 0 ? Math.max(4.0, Math.min(absSpd, newSpd)) : -Math.max(4.0, Math.min(absSpd, newSpd));
            if (newSpd > 0.5) {
              const targetSlideYaw = Math.atan2(nvx * (this.speed >= 0 ? 1 : -1), nvz * (this.speed >= 0 ? 1 : -1));
              let dYaw = targetSlideYaw - this.group.rotation.y;
              while (dYaw > Math.PI) dYaw -= Math.PI * 2;
              while (dYaw < -Math.PI) dYaw += Math.PI * 2;
              this.group.rotation.y += dYaw * (stepChicaneHit.isTyre ? 0.36 : 0.22);
            }
            this.group.rotation.z = 0;
            this.longVel = this.speed;
            if (isControlled && this._f1KerbSparkTimer <= 0) {
              this._f1KerbSparkTimer = 0.12;
              this._tmp.copy(this.group.position).setY(this.group.position.y + 0.32);
              particleFx?.emitCrash?.(this._tmp);
            }
            if (isControlled && this.type === 'f1') {
              soundEngine?.f1Audio?.triggerTecproThump?.(Math.min(1, absSpd / 55));
            }
            break;
          }
          // Normal velocity component INTO obstacle: glancing wall/barrier scrapes slide smoothly with ZERO damage!
          const headDot = Math.abs((pushDx * fwd.x + pushDz * fwd.z) / pushLen);
          const normalSpd = Math.abs(this.speed) * headDot;
          if (headDot >= 0.34 && normalSpd >= 6.2) {
            hitWall = true;
            maxNormalImpactSpd = Math.max(maxNormalImpactSpd, normalSpd);
          } else {
            this.speed *= 0.985;
            if (this.type === 'f1' && isControlled && absSpd > 68 && this._f1KerbSparkTimer <= 0) {
              this._f1KerbSparkTimer = 0.16;
              this._tmp.copy(this.group.position).setY(this.group.position.y + 0.35);
              particleFx?.emitCrash?.(this._tmp);
            }
          }
        }
      }

      if (this.type === 'f1' && isControlled) {
        if (this._f1KerbSparkTimer > 0) this._f1KerbSparkTimer = Math.max(0, this._f1KerbSparkTimer - simDt);
        if (this._kerbVibTimer > 0) this._kerbVibTimer = Math.max(0, this._kerbVibTimer - simDt);
        if (this._tyreSmokeTimer > 0) this._tyreSmokeTimer = Math.max(0, this._tyreSmokeTimer - simDt);

        const kb = map.f1Loop?.isOnKerbOrBreaker?.(this.group.position.x, this.group.position.z, this.group.position.y);
        this._onKerb = Boolean(kb?.onKerb && absSpd > 10);
        this._onBreaker = Boolean(kb?.onBreaker && absSpd > 6);
        if (this._onBreaker && !this._wasOnBreaker) {
          this._breakerDipTimer = 0.22;
          soundEngine?.playNoiseBurst?.(0.055, 'lowpass', 180, 0.14);
        }
        this._wasOnBreaker = this._onBreaker;
        if (this._breakerDipTimer > 0) {
          this._breakerDipTimer = Math.max(0, this._breakerDipTimer - simDt);
          const dipU = 1.0 - this._breakerDipTimer / 0.22;
          this.chassisVisual.position.y = -Math.sin(dipU * Math.PI) * 0.032;
        } else if (this.chassisVisual.position.y !== 0) {
          this.chassisVisual.position.y = 0;
        }
        if ((this._onKerb || this._onBreaker) || absSpd > 94.0) {
          if (this._onKerb || this._onBreaker) this._kerbVibTimer = 0.09;
          if (absSpd > 69.4 && this._f1KerbSparkTimer <= 0) {
            this._f1KerbSparkTimer = absSpd > 94.0 && !this._onKerb && !this._onBreaker ? 0.22 : 0.085;
            this._tmp.copy(this.group.position).addScaledVector(fwd, -1.65).setY(this.group.position.y + 0.14);
            particleFx?.emitF1Sparks?.(this._tmp, fwd.x, fwd.z, absSpd, (this._onKerb || this._onBreaker) ? 4 : 2);
          }
        }
        if ((this.audioFlags.braking && absSpd > 24) || (f1SlipRatio > 0.38 && absSpd > 32)) {
          if (this._tyreSmokeTimer <= 0) {
            this._tyreSmokeTimer = 0.07;
            this._tmp.copy(this.group.position).addScaledVector(fwd, -1.42).setY(this.group.position.y);
            particleFx?.emitTyreSmoke?.(this._tmp, fwd.x, fwd.z, 2);
          }
        }
        if (f1SlipRatio > 0.35 && this._f1KerbSparkTimer <= 0 && absSpd > 69.4) {
          this._f1KerbSparkTimer = 0.14;
          this._tmp.copy(this.group.position).addScaledVector(fwd, -1.55).setY(this.group.position.y + 0.14);
          particleFx?.emitF1Sparks?.(this._tmp, fwd.x, fwd.z, absSpd, 3);
        }
      } else {
        this._onKerb = false;
        this._onBreaker = false;
        this._wasOnBreaker = false;
        this._breakerDipTimer = 0;
        if (this.chassisVisual.position.y !== 0) this.chassisVisual.position.y = 0;
      }

      if (hitWall) {
        if (maxNormalImpactSpd >= 6.2) {
          this.registerImpactDamage(maxNormalImpactSpd, particleFx, soundEngine);
          this.speed *= -0.25;
        } else if (Math.abs(this.speed) > 6.5) {
          this.speed *= 0.55;
        } else {
          this.speed = 0;
        }
        this.longVel = this.speed;
      }

      const curWater = map.getWaterLevel ? map.getWaterLevel(this.group.position.x, this.group.position.z, this.group.position.y) : null;
      if (curWater !== null && this.group.position.y <= curWater + 0.35) {
        this.speed = 0;
        this.longVel = 0;
        this.audioFlags.waterStalled = true;
      }

      const targetY = map.getSurfaceHeight(this.group.position.x, this.group.position.z, this.group.position.y);
      const wheelSpan = this.type === 'truck' ? 2.4 : 1.45;
      const sampleHintY = targetY + 0.55;
      let hFront = map.getSurfaceHeight(
        this.group.position.x + fwd.x * wheelSpan,
        this.group.position.z + fwd.z * wheelSpan,
        sampleHintY
      );
      let hBack = map.getSurfaceHeight(
        this.group.position.x - fwd.x * wheelSpan,
        this.group.position.z - fwd.z * wheelSpan,
        sampleHintY
      );
      if (!Number.isFinite(hFront) || Math.abs(hFront - targetY) > 0.85) hFront = targetY;
      if (!Number.isFinite(hBack) || Math.abs(hBack - targetY) > 0.85) hBack = targetY;
      const desiredY = this.type === 'f1' ? Math.max(targetY, (hFront + hBack) * 0.5) : targetY;
      if (desiredY >= this.group.position.y - 0.55 && desiredY <= this.group.position.y + 0.85) {
        this.group.position.y = desiredY;
      } else {
        this.group.position.y = THREE.MathUtils.lerp(this.group.position.y, desiredY, 1 - Math.exp(-16 * simDt));
      }
      // In YXZ order around local +X, negative rotation.x pitches the +Z nose UPWARD when uphill (hFront > hBack)
      const maxPitch = this.type === 'f1' ? 0.24 : 0.36;
      const slope = -Math.atan2(hFront - hBack, wheelSpan * 2);
      const targetPitch = THREE.MathUtils.clamp(slope, -maxPitch, maxPitch);
      this.group.rotation.x = THREE.MathUtils.clamp(
        THREE.MathUtils.lerp(this.group.rotation.x, targetPitch, 1 - Math.exp(-12 * simDt)),
        -maxPitch,
        maxPitch
      );
      if (
        !isControlled &&
        !this.driver &&
        !this.isBoosting &&
        Math.abs(this.speed) < 0.005 &&
        Math.abs(this.steerAngle) < 0.005 &&
        Math.abs(desiredY - this.group.position.y) < 0.005 &&
        Math.abs(targetPitch - this.group.rotation.x) < 0.005
      ) {
        this._groundSettled = true;
      }

      // Off-track gravel/grass rumble dust puffs when cutting corners in F1 (> 28 km/h)
      if (isControlled && this.type === 'f1' && absSpd > 8 && this.audioFlags.offTrack) {
        this.dustTimer += simDt;
        if (this.dustTimer > 0.045) {
          this.dustTimer = 0;
          this._tmp.copy(this.group.position).addScaledVector(fwd, -1.35);
          this._tmp.y = targetY + 0.08;
          particleFx?.emitTyreSmoke?.(this._tmp, fwd.x, fwd.z, 1);
          particleFx?.emitAirWisp?.(this._tmp, this.group.rotation.y, false, Math.min(1, absSpd / 60));
        }
      }

      // Subtle ground-skimming air wisps at high speed (> 90 km/h, never opaque circles)
      if (isControlled && absSpd > 25 && (this.type === 'f1' || this.type === 'car' || this.type === 'suv' || this.type === 'police' || this.type === 'bike')) {
        this.wispTimer += simDt;
        if (this.wispTimer > 0.065) {
          this.wispTimer = 0;
          const onRd = !map.isOnDrivableSurface || map.isOnDrivableSurface(this.group.position.x, this.group.position.z);
          this._tmp.copy(this.group.position).addScaledVector(fwd, -1.75);
          this._tmp.y = targetY;
          particleFx?.emitAirWisp?.(this._tmp, this.group.rotation.y, onRd, Math.min(1, absSpd / specs.maxFwd));
        }
      }

      // F1 High-Speed Rear-Wingtip Vortex Vapour Trails (> ~185 km/h or drafting slipstream > ~140 km/h, amplified on Boost)
      if (isControlled && this.type === 'f1' && (absSpd > 51.4 || (this.slipstreaming && absSpd > 38))) {
        this._f1VortexTimer += simDt;
        const vInterval = this.isBoosting ? 0.024 : (this.slipstreaming ? 0.028 : 0.036);
        if (this._f1VortexTimer >= vInterval) {
          this._f1VortexTimer = 0;
          const right = this._right.set(fwd.z, 0, -fwd.x);
          const vInt = THREE.MathUtils.clamp((absSpd - 38) / 48, 0.18, 1.0);
          for (const sx of [-0.79, 0.79]) {
            this._tmp.copy(this.group.position)
              .addScaledVector(right, sx)
              .addScaledVector(fwd, -2.26);
            this._tmp.y = targetY + 0.94;
            particleFx?.emitWingVortex?.(this._tmp, this.group.rotation.y, vInt, this.isBoosting || this.slipstreaming);
          }
        }
      }

      const wheelRate = this.type === 'auto' ? 3.8 : this.type === 'truck' ? 1.85 : this.type === 'f1' ? 2.8 : 2.1;
      for (const w of this.wheels) {
        w.rotation.x += this.speed * simDt * wheelRate;
      }
    }
  }
}
