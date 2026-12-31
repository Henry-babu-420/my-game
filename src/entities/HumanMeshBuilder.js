import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const HEAD_GEO_CACHE = new Map();
const FACE_MAT_CACHE = new Map();
const FACE_ROUGH_CACHE = new Map();
const SKINNED_BODY_CACHE = new Map();
const BODY_MAT_CACHE = new Map();
const BODY_ROUGH_CACHE = new Map();
const HAIR_GEO_CACHE = new Map();
const HAIR_MAT_CACHE = new Map();

function getSharedFaceRoughnessTex(isFemale, isMatte = false) {
  const key = isFemale ? 'f' : (isMatte ? 'mm' : 'm');
  if (FACE_ROUGH_CACHE.has(key)) return FACE_ROUGH_CACHE.get(key);
  const rc = document.createElement('canvas');
  rc.width = 512;
  rc.height = 256;
  const rctx = rc.getContext('2d');
  rctx.scale(0.5, 0.5);
  const cx = 256;
  const ey = 249;
  rctx.fillStyle = isMatte ? '#b8b8b8' : '#9a9a9a';
  rctx.fillRect(0, 0, 1024, 512);
  for (let p = 0; p < 1600; p++) {
    const px = (p * 53) % 1024;
    const py = (p * 79) % 512;
    rctx.fillStyle = isMatte
      ? ((p % 2 === 0) ? '#c2c2c2' : '#aeaeae')
      : ((p % 2 === 0) ? '#a6a6a6' : '#8e8e8e');
    rctx.fillRect(px, py, 2, 2);
  }
  rctx.fillStyle = isMatte ? '#a8a8a8' : '#808080';
  rctx.fillRect(cx - 4.0, 230, 8, 58);
  rctx.fillStyle = '#0a0a0a';
  for (const sx of [-1, 1]) {
    const ex = cx + sx * 54;
    rctx.beginPath();
    rctx.ellipse(ex, ey, 19.5, isFemale ? 9.2 : 8.2, sx * -0.04, 0, Math.PI * 2);
    rctx.fill();
  }
  rctx.fillStyle = isFemale ? '#404040' : isMatte ? '#6e6e6e' : '#545454';
  rctx.beginPath();
  rctx.ellipse(cx, 328, 22, 7.2, 0, 0, Math.PI * 2);
  rctx.fill();
  rctx.fillStyle = isMatte ? '#c6c6c6' : '#b0b0b0';
  rctx.fillRect(0, 0, 1024, 114);
  rctx.fillRect(516, 314, 494, 112);

  const rtex = new THREE.CanvasTexture(rc);
  rtex.colorSpace = THREE.NoColorSpace;
  rtex.needsUpdate = true;
  FACE_ROUGH_CACHE.set(key, rtex);
  return rtex;
}

function getSharedBodyRoughnessTex({ isFemale, isSwim, bareChest, isPolice, isFormalShirt, fullSleeves, rolledSleeve, hasTunic, hat }) {
  const key = isSwim ? (isFemale ? 'swim_f' : (bareChest ? 'swim_mb' : 'swim_m')) : (hasTunic ? 'tunic' : (rolledSleeve ? 'rolled_casual' : 'casual'));
  if (BODY_ROUGH_CACHE.has(key)) return BODY_ROUGH_CACHE.get(key);
  const rc = document.createElement('canvas');
  rc.width = 512;
  rc.height = 512;
  const rctx = rc.getContext('2d');
  rctx.scale(0.5, 0.5);

  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, 1024, 1024);
  rctx.fillStyle = isSwim ? '#747474' : (rolledSleeve ? '#b4b4b4' : '#969696');
  rctx.fillRect(0, 0, 512, 116);

  if (isSwim) {
    rctx.fillStyle = '#5a5a5a';
    rctx.fillRect(0, 108, 512, 336);
    if (!bareChest) {
      const topY = isFemale ? 168 : 136;
      const topH = isFemale ? 184 : 296;
      rctx.fillStyle = '#909090';
      rctx.fillRect(0, topY, 512, topH);
      rctx.fillStyle = '#5a5a5a';
      rctx.fillRect(0, 108, 512, topY - 108);
      if (isFemale) {
        rctx.fillStyle = '#5a5a5a';
        rctx.fillRect(0, 348, 512, 88);
      }
    }
    rctx.fillStyle = '#a4a4a4';
    rctx.fillRect(0, 412, 512, 100);
  } else {
    if (isFormalShirt || rolledSleeve) {
      rctx.fillStyle = rolledSleeve ? '#b2b2b2' : '#747474';
      rctx.beginPath();
      rctx.moveTo(234, 108);
      rctx.lineTo(278, 108);
      rctx.lineTo(256, rolledSleeve ? 160 : 138);
      rctx.fill();
      if (isPolice) {
        rctx.fillStyle = '#2a2a2a';
        rctx.fillRect(286, 178, 38, 12);
      }
    } else {
      rctx.fillStyle = '#747474';
      rctx.beginPath();
      rctx.moveTo(222, 108);
      rctx.lineTo(290, 108);
      rctx.quadraticCurveTo(274, 121, 256, 122);
      rctx.quadraticCurveTo(238, 121, 222, 108);
      rctx.fill();
    }
    rctx.fillStyle = '#e0e0e0';
    rctx.fillRect(0, 430, 512, 82);
    rctx.fillStyle = rolledSleeve ? '#d8d8d8' : '#6c6c6c';
    rctx.fillRect(0, 404, 512, 26);
    if (!rolledSleeve) {
      rctx.fillStyle = '#181818';
      rctx.fillRect(244, 405, 24, 24);
    }
  }

  if (isSwim) {
    rctx.fillStyle = '#787878';
    rctx.fillRect(512, 0, 512, 428);
  } else if (fullSleeves) {
    rctx.fillStyle = '#949494';
    rctx.fillRect(512, 418, 512, 10);
  } else if (rolledSleeve) {
    rctx.fillStyle = '#dadada';
    rctx.fillRect(512, 0, 512, 336);
    rctx.fillStyle = '#b4b4b4';
    rctx.fillRect(512, 336, 512, 92);
  } else {
    rctx.fillStyle = '#949494';
    rctx.fillRect(512, 170, 512, 258);
  }
  if (!hat) {
    rctx.fillStyle = '#1c1c1c';
    rctx.fillRect(512, 404, 256, 30);
  }
  rctx.fillStyle = isSwim ? '#7c7c7c' : (rolledSleeve ? '#b4b4b4' : '#969696');
  rctx.fillRect(512, 428, 512, 84);
  if (rolledSleeve) {
    rctx.fillStyle = '#242424';
    rctx.fillRect(848, 460, 62, 18);
  }

  if (isSwim) {
    const shortsH = isFemale ? 152 : 224;
    rctx.fillStyle = '#a4a4a4';
    rctx.fillRect(0, 512, 512, shortsH);
    rctx.fillStyle = '#5a5a5a';
    rctx.fillRect(0, 512 + shortsH, 512, 512 - shortsH);
    rctx.fillStyle = '#5c5c5c';
    rctx.fillRect(512, 512, 512, 428);
    rctx.fillStyle = '#9a9a9a';
    rctx.fillRect(512, 940, 512, 84);
  } else {
    rctx.fillStyle = '#e6e6e6';
    rctx.fillRect(0, 512, 512, 512);
    if (hasTunic) {
      rctx.fillStyle = '#cecece';
      rctx.fillRect(0, 512, 512, 114);
    }
    rctx.fillStyle = isPolice ? '#484848' : (rolledSleeve ? '#b8b8b8' : '#727272');
    rctx.fillRect(512, 512, 512, 404);
    rctx.fillStyle = '#c2c2c2';
    rctx.fillRect(512, 912, 512, 112);
  }

  const rtex = new THREE.CanvasTexture(rc);
  rtex.colorSpace = THREE.NoColorSpace;
  rtex.needsUpdate = true;
  BODY_ROUGH_CACHE.set(key, rtex);
  return rtex;
}

function extractSRGB(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}

function makeSkinBumpTex() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 96, 96);
  for (let i = 0; i < 1800; i++) {
    const v = 116 + ((i * 41) % 26);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((i * 23) % 96, (i * 37) % 96, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

function makeSkinNormalTex() {
  const sz = 96;
  const data = new Uint8Array(sz * sz * 4);
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const idx = (y * sz + x) * 4;
      const poreA = Math.sin(x * 1.45 + y * 0.82) * Math.cos(x * 0.72 - y * 1.38);
      const poreB = Math.sin(x * 2.6 - y * 2.1);
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + poreA * 10 + poreB * 5)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + poreB * 10 - poreA * 4)));
      data[idx + 2] = 254;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeClothBodyBumpTex() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = (x + y) % 4 === 0 ? 150 : 110;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function makeClothNormalTex() {
  const sz = 128;
  const data = new Uint8Array(sz * sz * 4);
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const idx = (y * sz + x) * 4;
      // Richer cross-weave + diagonal denim twill micro-relief
      const weft = Math.sin((x + y * 0.5) * Math.PI * 0.5) * 22;
      const warp = Math.cos((y - x * 0.5) * Math.PI * 0.5) * 22;
      data[idx] = Math.max(0, Math.min(255, Math.round(128 + weft)));
      data[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + warp)));
      data[idx + 2] = 250;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, sz, sz, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

let HAIR_STRAND_TEX = null;
function getHairStrandTex() {
  if (HAIR_STRAND_TEX) return HAIR_STRAND_TEX;
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  // Crisp multi-layered hair strand filaments with sunlit crown-to-tip sheen variation
  for (let s = 0; s < 300; s++) {
    const x0 = ((s * 41) % (W - 14)) + 7;
    const w = 1.6 + ((s * 7) % 4) * 0.85;
    const tipY = H * (0.68 + ((s * 13) % 31) / 100);
    const wave = (((s * 19) % 27) - 13) * 1.45;
    const lum = 148 + ((s * 29) % 78);

    const g = ctx.createLinearGradient(x0, 0, x0 + wave, tipY);
    g.addColorStop(0, `rgba(${lum - 24},${lum - 24},${lum - 20},0.99)`);
    g.addColorStop(0.28, `rgba(${Math.min(255, lum + 18)},${Math.min(255, lum + 16)},${Math.min(255, lum + 14)},0.98)`);
    g.addColorStop(0.76, `rgba(${Math.min(255, lum + 12)},${Math.min(255, lum + 10)},${Math.min(255, lum + 8)},0.88)`);
    g.addColorStop(1, `rgba(${lum},${lum},${lum},0)`);

    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.quadraticCurveTo(x0 + wave * 0.62, tipY * 0.54, x0 + wave, tipY);
    ctx.stroke();
  }
  const rootG = ctx.createLinearGradient(0, 0, 0, 128);
  rootG.addColorStop(0, 'rgba(182,182,182,1.0)');
  rootG.addColorStop(0.62, 'rgba(184,184,184,0.92)');
  rootG.addColorStop(1, 'rgba(178,178,178,0)');
  ctx.fillStyle = rootG;
  ctx.fillRect(0, 0, W, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  HAIR_STRAND_TEX = tex;
  return tex;
}

export const SHARED_SKIN_BUMP = makeSkinBumpTex();
export const SHARED_CLOTH_BUMP = makeClothBodyBumpTex();
export const SHARED_SKIN_NORM = makeSkinNormalTex();
export const SHARED_CLOTH_NORM = makeClothNormalTex();

function quantizeHairHex(hairHex) {
  const c = new THREE.Color(hairHex);
  const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
  if (lum > 0.35) return 0x8a857e;
  if (lum > 0.18) return 0x585552;
  if (c.r > c.b * 1.18 && lum > 0.045) return 0x2c1f18;
  return 0x181412;
}

function resolveFaceCacheKey(p, presetKey) {
  if (presetKey === 'jeet' || presetKey === 'riya' || presetKey === 'police' || presetKey === 'dj_pro') {
    return presetKey;
  }
  const c = new THREE.Color(p.skin || 0xc08a64);
  const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
  const tone = lum > 0.48 ? 'l' : 'd';
  return `crowd:${p.gender || 'male'}:${tone}`;
}

function resolveBodyCacheKey(p, presetKey) {
  if (
    presetKey === 'jeet' || presetKey === 'riya' || presetKey === 'police' ||
    presetKey === 'fruit_papa' || presetKey === 'maa' || presetKey === 'pujari' ||
    presetKey === 'dj_pro' || presetKey === 'airport_security'
  ) {
    return presetKey === 'airport_security' ? 'police' : presetKey;
  }
  const c = new THREE.Color(p.shirt || 0x3b4d63);
  const r = c.r > 0.52 ? 1 : 0, g = c.g > 0.52 ? 1 : 0, b = c.b > 0.52 ? 1 : 0;
  return `crowd_body:${p.gender === 'female' ? 'f' : 'm'}:${p.swimwear ? 'sw' : 'cl'}:${r}${g}${b}`;
}

export const SHARED_SKIN_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.64,
  metalness: 0.01,
  normalMap: SHARED_SKIN_NORM,
  normalScale: new THREE.Vector2(0.20, 0.20),
  envMapIntensity: 0.62,
});

export function getHairMaterial(hairHex) {
  const qHex = quantizeHairHex(hairHex);
  if (HAIR_MAT_CACHE.has(qHex)) return HAIR_MAT_CACHE.get(qHex);
  const col = new THREE.Color(qHex).lerp(new THREE.Color(0x3a2e28), 0.16);
  const m = new THREE.MeshStandardMaterial({
    color: col,
    map: getHairStrandTex(),
    alphaTest: 0.40,
    side: THREE.DoubleSide,
    roughness: 0.42,
    metalness: 0.12,
    envMapIntensity: 0.72,
  });
  HAIR_MAT_CACHE.set(qHex, m);
  return m;
}

export function getSolidHairCapMaterial(hairHex) {
  const qHex = quantizeHairHex(hairHex);
  const key = `cap:${qHex}`;
  if (HAIR_MAT_CACHE.has(key)) return HAIR_MAT_CACHE.get(key);
  const col = new THREE.Color(qHex).lerp(new THREE.Color(0x352a24), 0.14);
  const m = new THREE.MeshStandardMaterial({
    color: col,
    roughness: 0.46,
    metalness: 0.10,
    envMapIntensity: 0.62,
  });
  HAIR_MAT_CACHE.set(key, m);
  return m;
}

/**
 * Builds high-resolution sculpted anatomical cranium & face geometry (`34 x 26`)
 * with orbital eye sockets, nasal dorsum/tip/nostril wings, zygomatic cheekbones,
 * buccal cheek hollows, defined masculine/feminine jawline, chin, lips, and sculpted helix ears.
 */
export function getSculptedHumanHeadGeo(isFemale = false, isYouthMale = false) {
  const key = isFemale ? 'head6_f' : (isYouthMale ? 'head6_my' : 'head6_m');
  if (HEAD_GEO_CACHE.has(key)) return HEAD_GEO_CACHE.get(key);
  const r = 0.101;
  const g = new THREE.SphereGeometry(r, 22, 18);
  const pos = g.attributes.position;
  const sx = isFemale ? 0.85 : 0.93;
  const sy = isFemale ? 1.01 : 0.99;
  const sz = isFemale ? 1.01 : 1.02;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / r;
    const ny = y / r;
    const nz = z / r;

    x *= sx;
    y *= sy;
    z *= sz;

    // Slight temple flattening so cranium looks cleanly anatomical instead of inflated balloon
    if (ny > 0.10 && Math.abs(nx) > 0.55) {
      x -= Math.sign(nx) * 0.0040 * Math.min(1, (Math.abs(nx) - 0.55) * 2.1);
    }

    if (nz > 0.02) {
      const fWeight = Math.min(1, nz * 1.48);
      // Defined masculine square mandibular jaw / rounded youthful jaw & strong chin vs graceful female V-oval chin
      if (ny < -0.10) {
        const jU = Math.min(1, (-ny - 0.10) / 0.90);
        const taper = isFemale ? 0.34 : (isYouthMale ? 0.21 : 0.135);
        x *= 1 - taper * Math.pow(jU, 1.15);
        if (!isFemale && jU > 0.18 && jU < 0.78 && Math.abs(nx) > 0.25) {
          x += Math.sign(nx) * (isYouthMale ? 0.0048 : 0.0095) * fWeight * Math.sin(((jU - 0.18) / 0.60) * Math.PI);
          z += 0.0036 * fWeight;
        }
        const chinSpot = Math.exp(-Math.pow(nx / (isFemale ? 0.22 : (isYouthMale ? 0.33 : 0.29)), 2) - Math.pow((ny + 0.78) / 0.17, 2));
        z += (isFemale ? 0.0115 : (isYouthMale ? 0.0138 : 0.0155)) * chinSpot * fWeight;
      }

      // Supraorbital brow bone, recessed orbital sockets & eyelid globes
      const browArch = Math.exp(-Math.pow((Math.abs(nx) - 0.32) / 0.22, 2) - Math.pow((ny - 0.23) / 0.095, 2));
      z += (isFemale ? 0.0048 : 0.0068) * browArch * fWeight;
      const eyeDip = Math.exp(-Math.pow((Math.abs(nx) - 0.32) / 0.145, 2) - Math.pow((ny - 0.075) / 0.088, 2));
      z -= 0.0064 * eyeDip * fWeight;
      const eyeGlobe = Math.exp(-Math.pow((Math.abs(nx) - 0.31) / 0.078, 2) - Math.pow((ny - 0.072) / 0.048, 2));
      z += 0.0034 * eyeGlobe * fWeight;

      // Zygomatic cheekbone arch + subtle buccal cheek hollow below
      const cheek = Math.exp(-Math.pow((Math.abs(nx) - 0.44) / 0.19, 2) - Math.pow((ny + 0.04) / 0.14, 2));
      const cheekHollow = Math.exp(-Math.pow((Math.abs(nx) - 0.43) / 0.16, 2) - Math.pow((ny + 0.28) / 0.15, 2));
      z += (0.0072 * cheek - (isYouthMale ? 0.0018 : 0.0034) * cheekHollow) * fWeight;
      x += Math.sign(nx) * (0.0042 * cheek - (isYouthMale ? 0.0014 : 0.0024) * cheekHollow) * fWeight;

      // Sculpted straight nasal bridge (nasion dip at top), crisp tip & flared nostril wings
      const nasionDip = Math.exp(-Math.pow(nx / 0.08, 2) - Math.pow((ny - 0.13) / 0.06, 2));
      const noseBridge = Math.exp(-Math.pow(nx / (isYouthMale ? 0.090 : 0.076), 2) - Math.pow((ny + 0.04) / 0.19, 2));
      const noseTip = Math.exp(-Math.pow(nx / (isYouthMale ? 0.088 : 0.078), 2) - Math.pow((ny + 0.17) / 0.072, 2));
      const nostrilWing = Math.exp(-Math.pow((Math.abs(nx) - (isYouthMale ? 0.082 : 0.072)) / 0.052, 2) - Math.pow((ny + 0.185) / 0.056, 2));
      const philtrumDip = Math.exp(-Math.pow(nx / 0.038, 2) - Math.pow((ny + 0.29) / 0.046, 2));
      z += (-0.0022 * nasionDip + 0.0165 * noseBridge + 0.0132 * noseTip + (isYouthMale ? 0.0066 : 0.0054) * nostrilWing - 0.0026 * philtrumDip) * fWeight;

      // Sculpted upper cupid-bow & lower pillow lip + mentolabial chin crease
      const lipUpper = Math.exp(-Math.pow(nx / 0.17, 2) - Math.pow((ny + 0.37) / 0.055, 2));
      const lipLower = Math.exp(-Math.pow(nx / 0.15, 2) - Math.pow((ny + 0.44) / 0.058, 2));
      const chinCrease = Math.exp(-Math.pow(nx / 0.16, 2) - Math.pow((ny + 0.55) / 0.062, 2));
      z += (0.0076 * lipUpper + 0.0070 * lipLower - 0.0032 * chinCrease) * fWeight;
    } else if (nz < -0.18) {
      // Occipital skull taper toward nape
      z -= 0.0052 * Math.exp(-Math.pow((ny - 0.10) / 0.52, 2));
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();

  // Merge multi-part sculpted anatomical ears (helix outer rim C-curve + concha cup + earlobe)
  const parts = [g.index ? g.toNonIndexed() : g];
  const earX = isFemale ? 0.084 : 0.089;
  for (const sx of [-1, 1]) {
    // Inner concha base shell
    const conchaRaw = new THREE.SphereGeometry(0.0165, 8, 6);
    const concha = conchaRaw.index ? conchaRaw.toNonIndexed() : conchaRaw;
    concha.scale(0.28, 1.08, 0.68);
    concha.rotateY(sx * 0.28);
    concha.translate(sx * earX, -0.006, -0.009);
    const cUv = concha.attributes.uv;
    for (let k = 0; k < cUv.count; k++) cUv.setXY(k, 0.06, 0.48);
    parts.push(concha);
    conchaRaw.dispose();

    // Outer helical cartilage rim C-arch
    const rimRaw = new THREE.TorusGeometry(0.0124, 0.0038, 5, 10, Math.PI * 1.38);
    const rim = rimRaw.index ? rimRaw.toNonIndexed() : rimRaw;
    rim.rotateY(Math.PI * 0.5 - sx * 0.25);
    rim.scale(0.45, 1.15, 0.72);
    rim.translate(sx * (earX + 0.0025), -0.004, -0.011);
    const rUv = rim.attributes.uv;
    for (let k = 0; k < rUv.count; k++) rUv.setXY(k, 0.06, 0.48);
    parts.push(rim);
    rimRaw.dispose();

    // Soft earlobe
    const lobeRaw = new THREE.SphereGeometry(0.0062, 6, 5);
    const lobe = lobeRaw.index ? lobeRaw.toNonIndexed() : lobeRaw;
    lobe.scale(0.65, 1.05, 0.85);
    lobe.translate(sx * (earX + 0.001), -0.020, -0.007);
    const lUv = lobe.attributes.uv;
    for (let k = 0; k < lUv.count; k++) lUv.setXY(k, 0.04, 0.48);
    parts.push(lobe);
    lobeRaw.dispose();
  }
  const merged = mergeGeometries(parts, false);
  for (const pPart of parts) pPart.dispose();
  HEAD_GEO_CACHE.set(key, merged);
  return merged;
}

/**
 * Generates high-detail 1024x512 sRGB photorealistic skin & expressive facial landmark texture
 * paired with matching roughnessMap (glossy eye cornea + natural lip sheen + soft skin)
 * and subsurface-inspired MeshPhysicalMaterial shading.
 */
export function getHumanFaceMat(p, presetKey) {
  const cacheKey = resolveFaceCacheKey(p, presetKey);
  if (FACE_MAT_CACHE.has(cacheKey)) return FACE_MAT_CACHE.get(cacheKey);
  if (typeof document === 'undefined') {
    const m = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.48, metalness: 0.01 });
    FACE_MAT_CACHE.set(cacheKey, m);
    return m;
  }
  const isProtag = presetKey === 'jeet' || presetKey === 'riya';
  const texScale = isProtag ? 1 : 0.5;
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W * texScale;
  c.height = H * texScale;
  const ctx = c.getContext('2d');
  if (texScale !== 1) ctx.scale(texScale, texScale);

  const [sr, sg, sb] = extractSRGB(p.skin);
  const [hr, hg, hb] = extractSRGB(p.hair);
  const isFemale = p.gender === 'female';
  const cx = 256; // u = 0.25 -> exact +Z front pole

  // Base warm human skin (sRGB) + natural matte-satin roughness from shared face map
  ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
  ctx.fillRect(0, 0, W, H);

  // T-zone luminous highlight + subtle forehead/jaw warmth zones
  const faceGlow = ctx.createRadialGradient(cx, 256, 20, cx, 256, 175);
  faceGlow.addColorStop(0, `rgba(${Math.min(255, sr + 16)},${Math.min(255, sg + 12)},${Math.min(255, sb + 9)},0.32)`);
  faceGlow.addColorStop(0.6, `rgba(${Math.min(255, sr + 6)},${Math.min(255, sg + 4)},${Math.min(255, sb + 3)},0.14)`);
  faceGlow.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
  ctx.fillStyle = faceGlow;
  ctx.fillRect(0, 0, W, H);

  // Subsurface cheek warmth / soft blush
  for (const sx of [-1, 1]) {
    const chX = cx + sx * 64;
    const chY = 272;
    const bl = ctx.createRadialGradient(chX, chY, 4, chX, chY, 40);
    bl.addColorStop(0, isFemale ? 'rgba(226, 98, 108, 0.25)' : 'rgba(198, 108, 84, 0.14)');
    bl.addColorStop(1, 'rgba(210, 100, 90, 0)');
    ctx.fillStyle = bl;
    ctx.fillRect(chX - 44, chY - 44, 88, 88);
  }

  // Sculpted nasal bridge sheen, soft lateral nose shading & alar nostrils
  const noseHi = ctx.createLinearGradient(cx, 224, cx, 290);
  noseHi.addColorStop(0, 'rgba(255, 246, 236, 0.20)');
  noseHi.addColorStop(0.84, 'rgba(255, 240, 226, 0.30)');
  noseHi.addColorStop(1, 'rgba(255, 240, 226, 0)');
  ctx.fillStyle = noseHi;
  ctx.fillRect(cx - 4.0, 224, 8, 66);
  for (const sx of [-1, 1]) {
    const nSide = ctx.createLinearGradient(cx + sx * 5, 240, cx + sx * 13, 286);
    nSide.addColorStop(0, `rgba(${Math.max(0, sr - 26)},${Math.max(0, sg - 24)},${Math.max(0, sb - 22)},0.20)`);
    nSide.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = nSide;
    ctx.fillRect(sx < 0 ? cx - 14 : cx + 5, 236, 9, 54);
  }

  const tipWarmth = ctx.createRadialGradient(cx, 286, 2, cx, 286, 16);
  tipWarmth.addColorStop(0, 'rgba(215, 110, 90, 0.16)');
  tipWarmth.addColorStop(1, 'rgba(215, 110, 90, 0)');
  ctx.fillStyle = tipWarmth;
  ctx.fillRect(cx - 18, 268, 36, 36);

  // Expressive Almond Eyes with Layered Iris Fibers, Eyelash Curves & Bright Specular Catchlights
  for (const sx of [-1, 1]) {
    const ex = cx + sx * 54;
    const ey = 249;

    // Soft orbital depth shading
    const orb = ctx.createRadialGradient(ex, ey - 3, 4, ex, ey - 3, 28);
    orb.addColorStop(0, `rgba(${Math.max(0, sr - 30)},${Math.max(0, sg - 27)},${Math.max(0, sb - 22)},0.24)`);
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(ex - 30, ey - 30, 60, 60);

    // Warm ivory sclera + wet corneal roughness (#0a0a0a -> crisp specular eye reflection!)
    ctx.fillStyle = '#f2ece4';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 20.0, isFemale ? 9.6 : 8.6, sx * -0.04, 0, Math.PI * 2);
    ctx.fill();

    // Inner corner pink lacrimal caruncle
    ctx.fillStyle = 'rgba(186, 94, 88, 0.48)';
    ctx.beginPath();
    ctx.arc(ex - 16.5 * sx, ey + 1.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Multi-zone Chestnut/Hazel Iris + Dark Limbal Outer Ring + Warm Inner Amber Collarette
    const irisR = 11.8;
    const irisGrad = ctx.createRadialGradient(ex, ey, 2.0, ex, ey, irisR);
    irisGrad.addColorStop(0, '#8d5630');
    irisGrad.addColorStop(0.54, '#4e2b16');
    irisGrad.addColorStop(0.84, '#211008');
    irisGrad.addColorStop(1, '#0c0502');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Radial iris fibers
    ctx.strokeStyle = 'rgba(164, 110, 62, 0.34)';
    ctx.lineWidth = 0.9;
    for (let f = 0; f < 12; f++) {
      const ang = (f / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ex + Math.cos(ang) * 4.5, ey + Math.sin(ang) * 4.5);
      ctx.lineTo(ex + Math.cos(ang) * 10.2, ey + Math.sin(ang) * 10.2);
      ctx.stroke();
    }

    // Crisp pupil + twin crisp specular cornea catchlights
    ctx.fillStyle = '#050404';
    ctx.beginPath();
    ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle upper-eyelid shadow band across top of sclera/iris
    const lidShade = ctx.createLinearGradient(ex, ey - 9, ex, ey - 1);
    lidShade.addColorStop(0, 'rgba(18, 12, 10, 0.32)');
    lidShade.addColorStop(1, 'rgba(18, 12, 10, 0)');
    ctx.fillStyle = lidShade;
    ctx.fillRect(ex - 18, ey - 9, 36, 9);

    // Primary crisp sky-sun catchlight + secondary lower rim glint
    ctx.fillStyle = 'rgba(255,255,255,0.99)';
    ctx.beginPath();
    ctx.arc(ex - 3.5, ey - 3.0, 3.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(232,246,255,0.88)';
    ctx.beginPath();
    ctx.arc(ex + 3.0, ey + 2.4, 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Upper & lower eyelid crease + lash curves
    ctx.strokeStyle = isFemale ? '#0c0605' : '#150e0b';
    ctx.lineWidth = isFemale ? 4.4 : 3.5;
    ctx.beginPath();
    ctx.moveTo(ex - 20.0 * sx, ey + 0.6);
    ctx.quadraticCurveTo(ex, ey - (isFemale ? 11.4 : 9.8), ex + 21.2 * sx, ey + (isFemale ? -1.8 : 0.4));
    ctx.stroke();

    // Soft upper eyelid crease fold above eye
    ctx.strokeStyle = `rgba(${Math.max(0, sr - 40)},${Math.max(0, sg - 36)},${Math.max(0, sb - 32)},0.34)`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ex - 15.5 * sx, ey - 5.8);
    ctx.quadraticCurveTo(ex, ey - 13.0, ex + 16.0 * sx, ey - 5.2);
    ctx.stroke();

    // Feathered individual eyebrow strokes positioned naturally along brow arch
    ctx.strokeStyle = `rgb(${hr},${hg},${hb})`;
    ctx.lineWidth = isFemale ? 3.2 : 4.5;
    ctx.beginPath();
    ctx.moveTo(ex - 18.5 * sx, 224);
    ctx.quadraticCurveTo(ex + 2.0 * sx, isFemale ? 210 : 214, ex + 20.5 * sx, 221);
    ctx.stroke();
    ctx.lineWidth = 1.3;
    for (let h = -4; h <= 4; h++) {
      const hx = ex + h * 4.0 * sx;
      ctx.beginPath();
      ctx.moveTo(hx, 220);
      ctx.lineTo(hx + 3.0 * sx, 214.5);
      ctx.stroke();
    }
  }

  // Nostril wings + under-nose shadow
  for (const sx of [-1, 1]) {
    ctx.fillStyle = `rgba(${Math.max(0, sr - 62)},${Math.max(0, sg - 55)},${Math.max(0, sb - 50)},0.34)`;
    ctx.beginPath();
    ctx.ellipse(cx + sx * 8.6, 289, 3.8, 2.4, sx * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nasolabial smile planes + dedicated shaded ear skin patch (u=0.04, v=0.48)
  for (const sx of [-1, 1]) {
    ctx.strokeStyle = `rgba(${Math.max(0, sr - 36)},${Math.max(0, sg - 32)},${Math.max(0, sb - 28)},0.16)`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx + sx * 14, 289);
    ctx.quadraticCurveTo(cx + sx * 28, 309, cx + sx * 27, 328);
    ctx.stroke();
  }
  ctx.fillStyle = `rgb(${Math.max(0, sr - 6)},${Math.max(0, sg - 10)},${Math.max(0, sb - 9)})`;
  ctx.fillRect(14, 236, 62, 60);

  // Subtle young male stubble, Jeet light natural mustache + trimmed chin/jawline beard, or mature groomed mustache
  const isJeet = presetKey === 'jeet';
  const hasMustache = presetKey === 'police' || presetKey === 'fruit_papa' || presetKey === 'principal' || presetKey === 'peon';
  const hasLightStubble = !isFemale && !isJeet && !hasMustache && presetKey !== 'chota_bhai' && presetKey !== 'student';
  if (hasLightStubble) {
    const stub = ctx.createRadialGradient(cx, 356, 24, cx, 348, 82);
    stub.addColorStop(0, `rgba(${Math.max(0, sr - 18)},${Math.max(0, sg - 18)},${Math.max(0, sb - 16)},0.095)`);
    stub.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = stub;
    ctx.fillRect(cx - 86, 304, 172, 104);
  }
  if (isJeet) {
    // Soft jawline & chin beard shadow gradient matching South Asian young adult beard density
    const jawShade = ctx.createRadialGradient(cx, 378, 18, cx, 372, 92);
    jawShade.addColorStop(0, `rgba(${hr},${hg},${hb},0.34)`);
    jawShade.addColorStop(0.55, `rgba(${hr},${hg},${hb},0.18)`);
    jawShade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = jawShade;
    ctx.fillRect(cx - 98, 336, 196, 102);

    // Fine trimmed jawline & chin beard strokes (natural density around lower jaw, chin & soul-patch)
    ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.56)`;
    ctx.lineWidth = 1.6;
    for (let i = -28; i <= 28; i++) {
      const bx = cx + i * 2.95;
      const jawY = 396 - (i * i) * 0.058;
      ctx.beginPath();
      ctx.moveTo(bx, jawY - 17);
      ctx.lineTo(bx + i * 0.08, jawY + 7);
      ctx.stroke();
    }
    // Under-lip soul patch tuft
    ctx.fillStyle = `rgba(${hr},${hg},${hb},0.46)`;
    ctx.beginPath();
    ctx.ellipse(cx, 351, 8.5, 5.0, 0, 0, Math.PI * 2);
    ctx.fill();

    // Light natural trimmed moustache above upper lip (soft organic hairs)
    ctx.fillStyle = `rgba(${hr},${hg},${hb},0.42)`;
    ctx.beginPath();
    ctx.moveTo(cx, 305);
    ctx.quadraticCurveTo(cx - 17, 303, cx - 28, 316);
    ctx.quadraticCurveTo(cx - 14, 316, cx, 310);
    ctx.quadraticCurveTo(cx + 14, 316, cx + 28, 316);
    ctx.quadraticCurveTo(cx + 17, 303, cx, 305);
    ctx.fill();
    ctx.strokeStyle = `rgba(${hr},${hg},${hb},0.60)`;
    ctx.lineWidth = 1.25;
    for (let m = -11; m <= 11; m++) {
      const mx = cx + m * 2.3;
      const my = 307 + Math.abs(m) * 0.45;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + (m >= 0 ? 1.8 : -1.8), my + 5.2);
      ctx.stroke();
    }
  }
  if (hasMustache) {
    ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
    ctx.beginPath();
    ctx.moveTo(cx, 303);
    ctx.quadraticCurveTo(cx - 20, 300, cx - 29, 312);
    ctx.quadraticCurveTo(cx - 16, 315, cx, 308);
    ctx.quadraticCurveTo(cx + 16, 315, cx + 29, 312);
    ctx.quadraticCurveTo(cx + 20, 300, cx, 303);
    ctx.fill();
  }

  // Philtrum + expressive natural cupid's bow lips & warm smile expression
  ctx.fillStyle = `rgba(${Math.max(0, sr - 28)},${Math.max(0, sg - 26)},${Math.max(0, sb - 24)},0.16)`;
  ctx.beginPath();
  ctx.ellipse(cx, 309, 5.5, 4.0, 0, 0, Math.PI * 2);
  ctx.fill();

  const lipFill = isFemale ? '#c84d5d' : (isJeet ? '#ad5e53' : '#a85b50');
  const lipUpper = isFemale ? '#a43949' : (isJeet ? '#8b4a40' : '#8a483e');
  const smileLift = isJeet ? -2.8 : 0;
  ctx.fillStyle = lipUpper;
  ctx.beginPath();
  ctx.moveTo(cx - 24.5, 325 + smileLift);
  ctx.quadraticCurveTo(cx - 8.0, 317, cx, 321);
  ctx.quadraticCurveTo(cx + 8.0, 317, cx + 24.5, 325 + smileLift);
  ctx.quadraticCurveTo(cx, 328.5, cx - 24.5, 325 + smileLift);
  ctx.fill();

  ctx.fillStyle = lipFill;
  ctx.beginPath();
  ctx.moveTo(cx - 23.0, 325.4 + smileLift);
  ctx.quadraticCurveTo(cx, 340.5, cx + 23.0, 325.4 + smileLift);
  ctx.quadraticCurveTo(cx, 328.0, cx - 23.0, 325.4 + smileLift);
  ctx.fill();

  ctx.strokeStyle = 'rgba(66, 24, 22, 0.56)';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(cx - 24.5, 325.3 + smileLift);
  ctx.quadraticCurveTo(cx, 328.2, cx + 24.5, 325.3 + smileLift);
  ctx.stroke();

  if (isFemale) {
    ctx.fillStyle = 'rgba(255, 228, 234, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, 331.5, 9.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cultural bindi / tilak
  if (presetKey === 'maa' || presetKey === 'bhakt_f') {
    ctx.fillStyle = '#a81c28';
    ctx.beginPath();
    ctx.arc(cx, 209, 3.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (presetKey === 'pujari' || presetKey === 'bhakt_m') {
    ctx.fillStyle = '#e87a1c';
    ctx.fillRect(cx - 3.0, 196, 6.0, 17);
  }

  // Natural hairline paint + COMPLETE occipital & nape coverage down behind neck (leaves ear UV 14..76 clean!)
  ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
  ctx.fillRect(0, 0, W, isJeet ? 124 : 114);
  ctx.fillRect(436, 110, W - 436, 224);
  ctx.fillRect(516, 314, 494, 112); // Full back skull/nape coverage so ZERO bald patch ever shows at back!
  ctx.beginPath();
  ctx.moveTo(74, 114);
  ctx.quadraticCurveTo(cx, isJeet ? 142 : 126, 438, 114);
  ctx.lineTo(438, 102);
  ctx.lineTo(74, 102);
  ctx.fill();
  if (isJeet) {
    // Subtle soft forehead fringe hair tips below crown line so hairline blends naturally
    ctx.fillStyle = `rgba(${hr},${hg},${hb},0.85)`;
    for (let f = -6; f <= 6; f++) {
      const fx = cx + f * 19;
      ctx.beginPath();
      ctx.moveTo(fx - 12, 118);
      ctx.quadraticCurveTo(fx + ((f % 2 === 0) ? 5 : -4), 136 + (Math.abs(f) % 3) * 4, fx + 11, 118);
      ctx.fill();
    }
  }
  for (const sx of [-1, 1]) {
    const txPos = cx + sx * 124;
    ctx.beginPath();
    ctx.moveTo(txPos - sx * 8, 114);
    ctx.lineTo(txPos + sx * 42, 114);
    ctx.lineTo(txPos + sx * 30, 256);
    ctx.lineTo(txPos + sx * 5, 238);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const rtex = getSharedFaceRoughnessTex(isFemale, isJeet);

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: rtex,
    normalMap: SHARED_SKIN_NORM,
    normalScale: new THREE.Vector2(isJeet ? 0.14 : 0.18, isJeet ? 0.14 : 0.18),
    roughness: isJeet ? 0.98 : 0.96,
    metalness: isJeet ? 0.0 : 0.01,
    envMapIntensity: isJeet ? 0.36 : 0.64,
  });
  FACE_MAT_CACHE.set(resolveFaceCacheKey(p, presetKey), mat);
  return mat;
}

/**
 * Generates paired 1024x1024 Diffuse + Roughness UV Atlas for a single unified SkinnedMesh body:
 * - Top-Left (0..512, 0..512): Neck -> Ribbed/Button Collar -> Shirt Chest Pocket & Seams -> Back Yoke -> Belt
 * - Top-Right (512..1024, 0..512): Sleeves + Double-Needle Hem -> Forearms -> Watch -> Palm/Fingers
 * - Bottom-Left (0..512, 512..1024): Tailored Denim Twill / Trousers / Pockets / Rivets / Fly / Back Pockets
 * - Bottom-Right (512..1024, 512..1024): Detailed Sneakers / Boots with Stitched Panels, Laces & Rubber Outsoles
 */
export function getHumanBodyMaterial(p, presetKey) {
  const cacheKey = resolveBodyCacheKey(p, presetKey);
  if (BODY_MAT_CACHE.has(cacheKey)) return BODY_MAT_CACHE.get(cacheKey);
  if (typeof document === 'undefined') {
    const m = new THREE.MeshStandardMaterial({ color: p.shirt, roughness: 0.72, metalness: 0.04 });
    BODY_MAT_CACHE.set(cacheKey, m);
    return m;
  }
  const isProtag = presetKey === 'jeet' || presetKey === 'riya';
  const texScale = isProtag ? 1 : 0.5;
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S * texScale;
  c.height = S * texScale;
  const ctx = c.getContext('2d');
  if (texScale !== 1) ctx.scale(texScale, texScale);

  const [sr, sg, sb] = extractSRGB(p.skin);
  const [tr, tg, tb] = extractSRGB(p.shirt);
  const pantsHexNum = parseInt(String(p.pants).replace('#', ''), 16) || 0x202632;
  const [pr, pg, pb] = extractSRGB(pantsHexNum);
  const [fr, fg, fb] = extractSRGB(p.shoes);
  const skinCss = `rgb(${sr},${sg},${sb})`;
  const shirtCss = `rgb(${tr},${tg},${tb})`;
  const pantsCss = `rgb(${pr},${pg},${pb})`;
  const shoeCss = `rgb(${fr},${fg},${fb})`;
  const isFemale = p.gender === 'female';
  const isSwim = !!p.swimwear;
  const isJeet = presetKey === 'jeet' && !isSwim;
  const isPolice = presetKey === 'police' || presetKey === 'airport_security';
  const isFormalShirt = !!(p.tie || isPolice || presetKey === 'student');
  const fullSleeves = !isSwim && !!(p.tie || p.aartiPlate || presetKey === 'bouncer' || presetKey === 'dj_pro' || presetKey === 'maa' || presetKey === 'badi_didi' || presetKey === 'bhakt_f');
  const hasTunic = isFemale && !isSwim;

  ctx.fillStyle = shirtCss;
  ctx.fillRect(0, 0, S, S);

  // ===============================================================
  // 1. TOP-LEFT QUADRANT (0..512, 0..512): NECK + SHIRT + COLLAR + POCKETS + BELT
  // ===============================================================
  // Match neck skin luminance seamlessly to lower jaw face tone (zero dark band or grey sheen!)
  const neckGrad = ctx.createLinearGradient(0, 0, 0, 116);
  neckGrad.addColorStop(0, `rgb(${Math.min(255, sr + 4)},${Math.min(255, sg + 2)},${Math.min(255, sb + 1)})`);
  neckGrad.addColorStop(0.65, skinCss);
  neckGrad.addColorStop(1, `rgb(${Math.max(0, sr - 4)},${Math.max(0, sg - 4)},${Math.max(0, sb - 4)})`);
  ctx.fillStyle = neckGrad;
  ctx.fillRect(0, 0, 512, 116);

  if (isSwim) {
    ctx.fillStyle = skinCss;
    ctx.fillRect(0, 108, 512, 336);

    if (!p.bareChest) {
      const topY = isFemale ? 168 : 136;
      const topH = isFemale ? 184 : 296;
      ctx.fillStyle = shirtCss;
      ctx.fillRect(0, topY, 512, topH);
      ctx.fillStyle = skinCss;
      ctx.fillRect(0, 108, 512, topY - 108);
      for (const sx of [-1, 1]) {
        ctx.fillStyle = shirtCss;
        ctx.fillRect(256 + sx * 72 - 20, 108, 40, topY - 108);
      }
      if (isFemale) {
        ctx.fillStyle = skinCss;
        ctx.fillRect(0, 348, 512, 88);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(0, 342, 512, 7);
      } else if (p.lifeguardVest) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(242, 192, 28, 76);
        ctx.fillRect(218, 216, 76, 28);
        ctx.fillRect(32, 196, 44, 20);
        ctx.fillRect(436, 196, 44, 20);
      }
    } else {
      ctx.strokeStyle = `rgba(${Math.max(0, sr - 42)},${Math.max(0, sg - 38)},${Math.max(0, sb - 34)},0.30)`;
      ctx.lineWidth = 4.0;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(256 + sx * 12, 228);
        ctx.quadraticCurveTo(256 + sx * 56, 242, 256 + sx * 84, 208);
        ctx.stroke();
      }
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(256, 224);
      ctx.lineTo(256, 396);
      ctx.stroke();
    }

    ctx.fillStyle = pantsCss;
    ctx.fillRect(0, 412, 512, 100);
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillRect(0, 412, 512, 8);
    ctx.fillRect(246, 424, 6, 36);
    ctx.fillRect(260, 424, 6, 36);
  } else {
    // Rich knitted/woven garment base with subtle weft weave grain across chest & back
    ctx.fillStyle = shirtCss;
    ctx.fillRect(0, 108, 512, 348);
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.032)' : 'rgba(0,0,0,0.042)';
      ctx.fillRect((i * 37) % 512, 108 + ((i * 53) % 300), 3, 2);
    }

    // Scattered tiny dark-grey/slate micro-leaf/fleck print matching Jeet's crisp white patterned button-up shirt
    if (isJeet) {
      const drawMicroMotifs = (ox, oy, w, h, count) => {
        for (let k = 0; k < count; k++) {
          const px = ox + ((k * 73 + (k * k) * 11) % w);
          const py = oy + ((k * 47 + (k % 7) * 19) % h);
          const ang = ((k * 137) % 314) * 0.02;
          const sc = 0.82 + (k % 4) * 0.16;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(ang);
          ctx.fillStyle = (k % 3 === 0) ? 'rgba(30, 36, 46, 0.78)' : 'rgba(66, 74, 88, 0.68)';
          ctx.beginPath();
          if (k % 4 === 0) {
            ctx.ellipse(0, 0, 3.8 * sc, 1.5 * sc, 0, 0, Math.PI * 2);
          } else {
            ctx.moveTo(-4.0 * sc, 0);
            ctx.quadraticCurveTo(0, -2.5 * sc, 4.2 * sc, -0.4 * sc);
            ctx.quadraticCurveTo(0, 2.2 * sc, -4.0 * sc, 0);
          }
          ctx.fill();
          ctx.restore();
        }
      };
      drawMicroMotifs(8, 122, 496, 304, 340);
      drawMicroMotifs(520, 8, 496, 316, 230);
    }

    // Stitched Rib-Knit Collar / Crisp Folded Shirt Collar + Neckline V/Crew Opening
    const collarCss = (p.tie || isJeet) ? '#f4f6f9' : `rgb(${Math.max(0, tr - 18)},${Math.max(0, tg - 18)},${Math.max(0, tb - 16)})`;
    const stitchCol = `rgba(${Math.min(255, tr + 36)},${Math.min(255, tg + 36)},${Math.min(255, tb + 36)},0.48)`;

    ctx.fillStyle = collarCss;
    ctx.fillRect(0, 108, 512, 14);
    ctx.strokeStyle = stitchCol;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, 124);
    ctx.lineTo(512, 124);
    ctx.stroke();
    ctx.setLineDash([]);

    if (isFormalShirt || isJeet) {
      // Crisp Spread Shirt Collar Tips + Unbuttoned Top V-Collar on Jeet + Button Placket + Chest Pocket
      ctx.fillStyle = skinCss;
      ctx.beginPath();
      if (isJeet) {
        ctx.moveTo(226, 108);
        ctx.lineTo(286, 108);
        ctx.lineTo(256, 162);
      } else {
        ctx.moveTo(234, 108);
        ctx.lineTo(278, 108);
        ctx.lineTo(256, 138);
      }
      ctx.fill();

      // Collar lapels
      const lapelCol = (p.tie || isJeet) ? '#f7f9fc' : shirtCss;
      ctx.fillStyle = lapelCol;
      ctx.strokeStyle = isJeet ? 'rgba(38,44,54,0.34)' : 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2.0;
      const vDrop = isJeet ? 158 : 136;
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(256, vDrop);
        ctx.lineTo(256 + sx * 32, 114);
        ctx.lineTo(256 + sx * 48, isJeet ? 156 : 152);
        ctx.lineTo(256 + sx * 16, isJeet ? 164 : 154);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Button placket down center
      ctx.fillStyle = isJeet ? 'rgba(0,0,0,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(248, isJeet ? 160 : 146, 16, 250);
      for (let by = (isJeet ? 176 : 168); by <= 394; by += 42) {
        ctx.fillStyle = isPolice ? '#c79f42' : isJeet ? '#e6ebf2' : '#d8dde3';
        ctx.beginPath();
        ctx.arc(256, by, 3.6, 0, Math.PI * 2);
        ctx.fill();
        if (isJeet) {
          ctx.strokeStyle = 'rgba(40,48,60,0.38)';
          ctx.lineWidth = 1.0;
          ctx.stroke();
        }
      }
      // Police shoulder epaulettes + brass chest nameplate & twin buttoned flap pockets
      if (isPolice) {
        for (const sx of [-1, 1]) {
          // Flap chest pockets
          const px = sx < 0 ? 184 : 284;
          ctx.fillStyle = `rgb(${Math.max(0, tr - 14)},${Math.max(0, tg - 14)},${Math.max(0, tb - 14)})`;
          ctx.fillRect(px, 198, 44, 52);
          ctx.strokeStyle = 'rgba(0,0,0,0.34)';
          ctx.strokeRect(px, 198, 44, 52);
          ctx.beginPath();
          ctx.moveTo(px, 214);
          ctx.lineTo(px + 22, 222);
          ctx.lineTo(px + 44, 214);
          ctx.stroke();
          // Brass button
          ctx.fillStyle = '#e2b64c';
          ctx.beginPath();
          ctx.arc(px + 22, 212, 3.2, 0, Math.PI * 2);
          ctx.fill();
          // Shoulder epaulette
          ctx.fillStyle = '#5a4e36';
          ctx.fillRect(sx < 0 ? 114 : 362, 118, 36, 14);
        }
        // Brass/Black Inspector Nameplate above right chest pocket
        ctx.fillStyle = '#181a1f';
        ctx.fillRect(286, 178, 38, 12);
        ctx.fillStyle = '#eab848';
        ctx.fillRect(288, 180, 34, 8);
      } else {
        // Left chest pocket
        ctx.strokeStyle = isJeet ? 'rgba(42,48,58,0.28)' : 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 2.0;
        ctx.strokeRect(290, 194, 42, 46);
      }
      if (p.tie) {
        const [tieR, tieG, tieB] = extractSRGB(p.tie);
        ctx.fillStyle = `rgb(${tieR},${tieG},${tieB})`;
        ctx.beginPath();
        ctx.moveTo(242, 146);
        ctx.lineTo(270, 146);
        ctx.lineTo(262, 174);
        ctx.lineTo(268, 356);
        ctx.lineTo(256, 376);
        ctx.lineTo(244, 356);
        ctx.lineTo(250, 174);
        ctx.fill();
      }
    } else {
      // Smooth flat-lying Crew-Neck Collar (no clavicle pinch!) + Rib Knit Trim + Stitch Details
      ctx.fillStyle = skinCss;
      ctx.beginPath();
      ctx.moveTo(222, 108);
      ctx.lineTo(290, 108);
      ctx.quadraticCurveTo(274, 121, 256, 122);
      ctx.quadraticCurveTo(238, 121, 222, 108);
      ctx.fill();

      // Rib-knit collar arc hugging front & sides smoothly
      ctx.strokeStyle = collarCss;
      ctx.lineWidth = 7.0;
      ctx.beginPath();
      ctx.moveTo(220, 110);
      ctx.quadraticCurveTo(256, 126, 292, 110);
      ctx.stroke();

      // Crisp stitched collar outline + shoulder seam lines + back yoke seam!
      ctx.strokeStyle = stitchCol;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(216, 114);
      ctx.quadraticCurveTo(256, 132, 296, 114);
      ctx.moveTo(0, 158);
      ctx.lineTo(132, 158);
      ctx.moveTo(380, 158);
      ctx.lineTo(512, 158);
      ctx.moveTo(0, 398);
      ctx.lineTo(512, 398);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left Chest Stitched Utility Pocket (only on male tee / casual shirt so female kurti stays graceful)
      if (!isFemale) {
        const px = 294;
        const py = 186;
        ctx.fillStyle = `rgb(${Math.max(0, tr - 9)},${Math.max(0, tg - 9)},${Math.max(0, tb - 9)})`;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + 42, py);
        ctx.lineTo(px + 42, py + 38);
        ctx.lineTo(px + 21, py + 47);
        ctx.lineTo(px, py + 38);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.26)';
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.strokeStyle = stitchCol;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(px + 3, py + 8);
        ctx.lineTo(px + 39, py + 8);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        // Subtle kurti center embroidered neck placket trim
        ctx.fillStyle = 'rgba(248, 224, 182, 0.38)';
        ctx.fillRect(249, 144, 14, 72);
        ctx.strokeStyle = 'rgba(255, 232, 196, 0.52)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(249, 144, 14, 72);
      }
    }

    // Soft chest/waist fabric drape folds + vertical seam shading
    const torsoFold = ctx.createLinearGradient(0, 124, 0, 448);
    torsoFold.addColorStop(0, 'rgba(255,255,255,0.09)');
    torsoFold.addColorStop(0.32, 'rgba(255,255,255,0.03)');
    torsoFold.addColorStop(0.75, 'rgba(0,0,0,0.06)');
    torsoFold.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = torsoFold;
    ctx.fillRect(0, 124, 512, 324);

    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2.6;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(256 + sx * 84, 126);
      ctx.quadraticCurveTo(256 + sx * 72, 236, 256 + sx * 64, 415);
      ctx.stroke();
    }
    if (p.apron) {
      const [ar, ag, ab] = extractSRGB(p.apron);
      ctx.fillStyle = `rgb(${ar},${ag},${ab})`;
      ctx.fillRect(136, 216, 240, 236);
    }

    // Sleek Stitched Leather Belt (y=404..430) + Denim Pelvis (y=430..512) + Belt Loops!
    ctx.fillStyle = hasTunic ? shirtCss : pantsCss;
    ctx.fillRect(0, 430, 512, 82);

    // Subtle dark tonal denim fly seam (never bright/shiny at crotch!)
    if (!hasTunic) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(256, 430);
      ctx.lineTo(256, 482);
      ctx.quadraticCurveTo(256, 496, 245, 500);
      ctx.stroke();
    }

    if (!isJeet) {
      ctx.fillStyle = isPolice ? '#3a2618' : '#1b1512';
      ctx.fillRect(0, 404, 512, 26);
      ctx.fillStyle = pantsCss;
      for (const lx of [34, 150, 216, 296, 362, 474]) {
        ctx.fillRect(lx, 402, 12, 30);
      }
      ctx.fillStyle = isPolice ? '#e2b64c' : '#c0c8d2';
      ctx.fillRect(244, 405, 24, 24);
      ctx.fillStyle = isPolice ? '#3a2618' : '#2a221d';
      ctx.fillRect(249, 410, 14, 14);
    } else {
      // Neat untucked lower shirt hem over black trousers
      ctx.fillStyle = shirtCss;
      ctx.fillRect(0, 404, 512, 36);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, 434, 512, 5);
    }
  }

  // ===============================================================
  // 2. TOP-RIGHT QUADRANT (512..1024, 0..512): SLEEVES, WATCH & HANDS
  // ===============================================================
  if (isSwim) {
    ctx.fillStyle = skinCss;
    ctx.fillRect(512, 0, 512, 428);
  } else if (fullSleeves) {
    ctx.fillStyle = shirtCss;
    ctx.fillRect(512, 0, 512, 418);
    // Shirt button cuff near wrist
    ctx.fillStyle = `rgb(${Math.max(0, tr - 14)},${Math.max(0, tg - 14)},${Math.max(0, tb - 14)})`;
    ctx.fillRect(512, 396, 512, 22);
    ctx.fillStyle = skinCss;
    ctx.fillRect(512, 418, 512, 10);
  } else if (isJeet) {
    // Neatly rolled-up sleeves to mid-forearm (shirt print already spans y=0..324 above!)
    ctx.fillStyle = skinCss;
    ctx.fillRect(512, 336, 512, 92);
    // Two-fold rolled cuff crease shading
    ctx.fillStyle = '#e5e9ef';
    ctx.fillRect(512, 312, 512, 24);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(512, 311, 512, 3);
    ctx.fillRect(512, 323, 512, 2.5);
    ctx.fillRect(512, 334, 512, 4);
  } else {
    ctx.fillStyle = shirtCss;
    ctx.fillRect(512, 0, 512, 170);
    ctx.fillStyle = skinCss;
    ctx.fillRect(512, 170, 512, 258);
    // Crisp folded short-sleeve double-needle cuff hem!
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(512, 163, 512, 7);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(512, 155);
    ctx.lineTo(1024, 155);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (!p.hat) {
    if (isJeet) {
      // Steel/silver analog wristwatch on Left wrist (x: 532..748)
      ctx.fillStyle = '#9aa5b4';
      ctx.fillRect(524, 408, 224, 22);
      ctx.fillStyle = '#d8e0ea';
      ctx.fillRect(620, 403, 38, 32);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(625, 408, 28, 22);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(638, 412, 2, 8);
      ctx.fillRect(638, 418, 7, 2);
      // Thin orange-red sacred wrist thread (kalava) on Right wrist (x: 788..1004)
      ctx.fillStyle = '#e84a1b';
      ctx.fillRect(780, 414, 232, 8);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(780, 417, 232, 2.5);
    } else {
      ctx.fillStyle = isSwim ? '#0ea5e9' : '#1b1f27';
      ctx.fillRect(512, 408, 256, 22);
      ctx.fillStyle = '#c4ced9';
      ctx.fillRect(622, 404, 36, 30);
      ctx.fillStyle = '#11161d';
      ctx.fillRect(627, 409, 26, 20);
    }
  }
  ctx.fillStyle = skinCss;
  ctx.fillRect(512, 428, 512, 84);
  if (isJeet) {
    // Small silver ring band detail on Right hand
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(862, 464, 36, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(868, 466, 24, 3);
  }

  // ===============================================================
  // 3. BOTTOM-LEFT QUADRANT (0..512, 512..1024): TAILORED DENIM TWILL / POCKETS
  // ===============================================================
  if (isSwim) {
    const shortsH = isFemale ? 152 : 224;
    ctx.fillStyle = pantsCss;
    ctx.fillRect(0, 512, 512, shortsH);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(0, 512 + shortsH - 10, 512, 8);

    ctx.fillStyle = skinCss;
    ctx.fillRect(0, 512 + shortsH, 512, 512 - shortsH);
    ctx.fillStyle = `rgba(${Math.max(0, sr - 20)},${Math.max(0, sg - 20)},${Math.max(0, sb - 18)},0.22)`;
    ctx.fillRect(0, 736, 512, 32);
  } else {
    ctx.fillStyle = pantsCss;
    ctx.fillRect(0, 512, 512, 512);

    // Rich diagonal 2x1 denim twill grain & vertical slub texture
    for (let i = 0; i < 6500; i++) {
      const gx = (i * 37) % 512;
      const gy = 512 + ((i * 59) % 480);
      ctx.fillStyle = (i % 3 === 0) ? 'rgba(255,255,255,0.048)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(gx, gy, 3, 1.5);
    }

    // Subtle washed thigh highlight + knee crease shadow (real worn jeans look!)
    const kneeFade = ctx.createRadialGradient(256, 745, 22, 256, 745, 92);
    kneeFade.addColorStop(0, isJeet ? 'rgba(255, 255, 255, 0.035)' : 'rgba(255, 255, 255, 0.08)');
    kneeFade.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = kneeFade;
    ctx.fillRect(140, 640, 232, 210);

    // Front scoop pockets & rivets + side-seam stitch + twin back pockets
    const stitchAmber = isJeet ? 'rgba(42, 46, 56, 0.55)' : (isPolice ? 'rgba(92, 76, 48, 0.65)' : 'rgba(218, 166, 82, 0.56)');
    ctx.strokeStyle = stitchAmber;
    ctx.lineWidth = 2.0;
    ctx.setLineDash([4, 3]);
    // Outseam & inseam lines (sides at x=128 & x=384)
    for (const sx of [128, 384]) {
      ctx.beginPath();
      ctx.moveTo(sx, 514);
      ctx.lineTo(sx, 976);
      ctx.stroke();
    }
    // Front curved pocket openings
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(256 + sx * 124, 534);
      ctx.quadraticCurveTo(256 + sx * 76, 560, 256 + sx * 52, 514);
      ctx.stroke();
    }
    // Twin Back Denim Patch Pockets (map across back frac 0..0.14 & 0.86..1.0 -> x: 14..78 & 434..498)
    for (const bx of [18, 430]) {
      ctx.fillStyle = `rgba(0,0,0,0.08)`;
      ctx.beginPath();
      ctx.moveTo(bx, 526);
      ctx.lineTo(bx + 64, 526);
      ctx.lineTo(bx + 64, 578);
      ctx.lineTo(bx + 32, 594);
      ctx.lineTo(bx, 578);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.setLineDash([]);

    if (!isPolice && !isJeet) {
      ctx.fillStyle = '#d69754';
      for (const rx of [136, 202, 310, 376]) {
        ctx.beginPath();
        ctx.arc(rx, 526, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (hasTunic) {
      ctx.fillStyle = shirtCss;
      ctx.fillRect(0, 512, 512, 114);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, 620, 512, 6);
    }

    // Bottom trouser cuff turn-up fold + sock ankle rim
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, 962, 512, 6);
    ctx.fillStyle = '#2a2d34';
    ctx.fillRect(0, 976, 512, 48);
  }

  // ===============================================================
  // 4. BOTTOM-RIGHT QUADRANT (512..1024, 512..1024): DETAILED SHOES & SOLES
  // ===============================================================
  if (isSwim) {
    ctx.fillStyle = skinCss;
    ctx.fillRect(512, 512, 512, 428);
    ctx.strokeStyle = shoeCss;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(620, 824);
    ctx.lineTo(768, 684);
    ctx.lineTo(916, 824);
    ctx.stroke();
    ctx.fillStyle = shoeCss;
    ctx.fillRect(512, 940, 512, 84);
  } else {
    ctx.fillStyle = shoeCss;
    ctx.fillRect(512, 512, 512, 404);

    // Subtle leather/mesh quarter overlays + heel collar accent stripe
    const isLightShoe = (fr + fg + fb) > 480;
    ctx.fillStyle = isLightShoe ? 'rgba(30, 42, 62, 0.90)' : 'rgba(255,255,255,0.06)';
    ctx.fillRect(524, 520, 488, isLightShoe ? 86 : 120);
    ctx.strokeStyle = isLightShoe ? 'rgba(36, 46, 64, 0.28)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.0;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(720, 560, 96, 280);
    ctx.setLineDash([]);

    // Crisscrossed shoelaces + subtle metallic eyelets
    ctx.strokeStyle = isPolice ? 'rgba(64,64,68,0.85)' : isLightShoe ? 'rgba(32, 42, 58, 0.85)' : 'rgba(232,236,240,0.88)';
    ctx.lineWidth = 4.2;
    for (let ly = 606; ly <= 740; ly += 32) {
      ctx.beginPath();
      ctx.moveTo(736, ly);
      ctx.lineTo(800, ly + 15);
      ctx.moveTo(800, ly);
      ctx.lineTo(736, ly + 15);
      ctx.stroke();
      ctx.fillStyle = '#b4bcc6';
      ctx.beginPath();
      ctx.arc(734, ly, 2.5, 0, Math.PI * 2);
      ctx.arc(802, ly, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Contrasting rubber midsole foxing + textured dark tread outsole!
    ctx.fillStyle = isPolice ? '#222428' : '#e4e7ec';
    ctx.fillRect(512, 912, 512, 68);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(512, 944);
    ctx.lineTo(1024, 944);
    ctx.stroke();
    ctx.fillStyle = '#14161a';
    ctx.fillRect(512, 980, 512, 44);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const rtex = getSharedBodyRoughnessTex({
    isFemale,
    isSwim,
    bareChest: !!p.bareChest,
    isPolice,
    isFormalShirt,
    fullSleeves,
    rolledSleeve: isJeet,
    hasTunic,
    hat: !!p.hat,
  });

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: rtex,
    normalMap: SHARED_CLOTH_NORM,
    normalScale: new THREE.Vector2(isJeet ? 0.16 : 0.22, isJeet ? 0.16 : 0.22),
    roughness: 1.0,
    metalness: isJeet ? 0.02 : 0.03,
    envMapIntensity: isJeet ? 0.44 : 0.66,
  });
  BODY_MAT_CACHE.set(resolveBodyCacheKey(p, presetKey), mat);
  return mat;
}

const F1_SUIT_MAT_CACHE = new Map();
export function getF1SuitBodyMaterial(suitCfg) {
  const key = suitCfg?.key || 'f1-01';
  if (F1_SUIT_MAT_CACHE.has(key)) return F1_SUIT_MAT_CACHE.get(key);
  if (typeof document === 'undefined') {
    const m = new THREE.MeshStandardMaterial({ color: suitCfg?.suitHex || '#9e1118', roughness: 0.62, metalness: 0.08 });
    F1_SUIT_MAT_CACHE.set(key, m);
    return m;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.scale(0.5, 0.5);

  const suitHex = suitCfg?.suitHex || '#9e1118';
  const accentHex = suitCfg?.accentHex || '#e2e8f0';
  const trimHex = suitCfg?.trimHex || '#d4af37';
  const gloveHex = suitCfg?.gloveHex || '#171b24';
  const gloveGrip = suitCfg?.gloveGripHex || '#dc2626';

  // 1. Torso (0..512, 0..512): FIA Nomex Suit + Collar + Shoulder Epaulettes + Piping + Race Belt
  ctx.fillStyle = suitHex;
  ctx.fillRect(0, 0, 512, 512);
  // Subtle quilted Nomex rib lines
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let y = 132; y < 395; y += 22) ctx.fillRect(0, y, 512, 3);
  // Dual vertical racing stripes + center zipper
  ctx.fillStyle = accentHex;
  ctx.fillRect(190, 118, 18, 290);
  ctx.fillRect(304, 118, 18, 290);
  ctx.fillStyle = trimHex;
  ctx.fillRect(210, 118, 6, 290);
  ctx.fillRect(296, 118, 6, 290);
  ctx.fillStyle = '#0f141d';
  ctx.fillRect(252, 118, 8, 292);
  // High Nomex neck + Velcro strap
  ctx.fillStyle = '#11161f';
  ctx.fillRect(0, 0, 512, 116);
  ctx.fillStyle = accentHex;
  ctx.fillRect(220, 88, 72, 22);
  // FIA Team chest sponsor emblem
  ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
  ctx.fillRect(218, 178, 76, 30);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(suitCfg?.teamBadge || 'CHANDIL GP', 256, 193);
  //FIA Velcro Waist Belt
  ctx.fillStyle = '#0e131b';
  ctx.fillRect(0, 398, 512, 34);
  ctx.fillStyle = trimHex;
  ctx.fillRect(232, 404, 48, 22);

  // 2. Sleeves & Full FIA Racing Gloves (512..1024, 0..512)
  ctx.fillStyle = suitHex;
  ctx.fillRect(512, 0, 512, 395);
  ctx.fillStyle = accentHex;
  ctx.fillRect(512, 40, 512, 22);
  ctx.fillStyle = trimHex;
  ctx.fillRect(512, 66, 512, 8);
  // Wrist cuff + Full Nomex/Suede Racing Gloves (covers fingers/palm completely)
  ctx.fillStyle = gloveGrip;
  ctx.fillRect(512, 392, 512, 22);
  ctx.fillStyle = gloveHex;
  ctx.fillRect(512, 414, 512, 98);
  ctx.fillStyle = accentHex;
  ctx.fillRect(512, 444, 512, 10);

  // 3. Racing Suit Trousers (0..512, 512..1024)
  ctx.fillStyle = suitHex;
  ctx.fillRect(0, 512, 512, 512);
  ctx.fillStyle = accentHex;
  ctx.fillRect(118, 512, 18, 512);
  ctx.fillRect(376, 512, 18, 512);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 725, 512, 38);

  // 4. Fireproof FIA Racing Boots (512..1024, 512..1024)
  ctx.fillStyle = '#12161e';
  ctx.fillRect(512, 512, 512, 512);
  ctx.fillStyle = gloveGrip;
  ctx.fillRect(512, 535, 512, 44);
  ctx.fillStyle = trimHex;
  ctx.fillRect(512, 740, 512, 24);
  ctx.fillStyle = '#090b10';
  ctx.fillRect(512, 930, 512, 94);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  const rtex = getSharedBodyRoughnessTex({
    isFemale: false,
    isSwim: false,
    bareChest: false,
    isPolice: false,
    isFormalShirt: true,
    fullSleeves: true,
    hasTunic: false,
    hat: false,
  });

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: rtex,
    normalMap: SHARED_CLOTH_NORM,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.92,
    metalness: 0.06,
    envMapIntensity: 0.72,
  });
  F1_SUIT_MAT_CACHE.set(key, mat);
  return mat;
}

/**
 * Helper to append an open or closed anatomically contoured multi-ring loft tube
 * with linear blend skinning attributes (`skinIndex`, `skinWeight`) and guaranteed
 * outward FrontSide triangle winding.
 */
function appendSkinnedTube(out, rings, segs, uRange, vRange, isClosedBottom = false, isClosedTop = false) {
  const { pos, uv, sIdx, sWgt, idx } = out;
  const ringCount = rings.length;
  const stride = segs + 1;
  const baseVert = pos.length / 3;
  const ascending = rings[ringCount - 1].y >= rings[0].y;

  for (let r = 0; r < ringCount; r++) {
    const rg = rings[r];
    const tR = r / Math.max(1, ringCount - 1);
    const vCoord = vRange[0] + (vRange[1] - vRange[0]) * (rg.uvT !== undefined ? rg.uvT : tR);

    for (let j = 0; j <= segs; j++) {
      const frac = j / segs;
      const phi = (frac - 0.5) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      let radX = rg.rx;
      let radZ = rg.rz;
      if (rg.modFn) {
        const mod = rg.modFn(sinP, cosP, phi);
        if (mod) {
          radX *= mod.mx ?? 1;
          radZ *= mod.mz ?? 1;
        }
      }

      const x = (rg.cx || 0) + sinP * radX;
      const y = rg.y + (rg.tiltY ? cosP * rg.tiltY : 0);
      const z = (rg.cz || 0) + cosP * radZ;

      pos.push(x, y, z);
      const uCoord = uRange[0] + (uRange[1] - uRange[0]) * frac;
      uv.push(uCoord, vCoord);

      const b = rg.bones || [0, 0, 0, 0];
      const w = rg.weights || [1, 0, 0, 0];
      sIdx.push(b[0] || 0, b[1] || 0, b[2] || 0, b[3] || 0);
      sWgt.push(w[0] || 0, w[1] || 0, w[2] || 0, w[3] || 0);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    const r0 = baseVert + r * stride;
    const r1 = baseVert + (r + 1) * stride;
    for (let j = 0; j < segs; j++) {
      const a = r0 + j;
      const b = r0 + j + 1;
      const c = r1 + j;
      const d = r1 + j + 1;
      if (ascending) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }

  if (isClosedBottom) {
    const rg = rings[0];
    const centerIdx = pos.length / 3;
    const capV = vRange[0] + (vRange[1] - vRange[0]) * (rg.uvT !== undefined ? rg.uvT : 0);
    pos.push(rg.cx || 0, rg.y - (ascending ? 0.002 : -0.001), rg.cz || 0);
    uv.push((uRange[0] + uRange[1]) * 0.5, capV);
    const b = rg.bones || [0, 0, 0, 0];
    const w = rg.weights || [1, 0, 0, 0];
    sIdx.push(b[0] || 0, b[1] || 0, b[2] || 0, b[3] || 0);
    sWgt.push(w[0] || 0, w[1] || 0, w[2] || 0, w[3] || 0);
    for (let j = 0; j < segs; j++) {
      if (ascending) idx.push(centerIdx, baseVert + j + 1, baseVert + j);
      else idx.push(centerIdx, baseVert + j, baseVert + j + 1);
    }
  }
  if (isClosedTop) {
    const rg = rings[ringCount - 1];
    const centerIdx = pos.length / 3;
    const topStart = baseVert + (ringCount - 1) * stride;
    const capV = vRange[0] + (vRange[1] - vRange[0]) * (rg.uvT !== undefined ? rg.uvT : 1);
    pos.push(rg.cx || 0, rg.y + (ascending ? 0.002 : -0.001), rg.cz || 0);
    uv.push((uRange[0] + uRange[1]) * 0.5, capV);
    const b = rg.bones || [0, 0, 0, 0];
    const w = rg.weights || [1, 0, 0, 0];
    sIdx.push(b[0] || 0, b[1] || 0, b[2] || 0, b[3] || 0);
    sWgt.push(w[0] || 0, w[1] || 0, w[2] || 0, w[3] || 0);
    for (let j = 0; j < segs; j++) {
      if (ascending) idx.push(centerIdx, topStart + j, topStart + j + 1);
      else idx.push(centerIdx, topStart + j + 1, topStart + j);
    }
  }
}

/**
 * Builds and caches the unified, continuous, anatomical human SkinnedMesh BufferGeometry.
 * Bone Index Legend:
 *  0 = bodyPivot (hips), 1 = torso, 2 = headGroup,
 *  3 = leftArmPivot, 4 = leftElbowPivot, 5 = rightArmPivot, 6 = rightElbowPivot,
 *  7 = leftLegPivot, 8 = leftKneePivot, 9 = rightLegPivot, 10 = rightKneePivot
 */
export function getSkinnedHumanBodyGeo(isFemale = false, fullSleeves = false, withKurti = isFemale, rolledSleeve = false) {
  const key = `skinned_v5:${isFemale ? 'F' : 'M'}:${fullSleeves ? 'L' : (rolledSleeve ? 'R' : 'S')}:${withKurti ? 'K' : 'N'}`;
  if (SKINNED_BODY_CACHE.has(key)) return SKINNED_BODY_CACHE.get(key);

  const out = { pos: [], uv: [], sIdx: [], sWgt: [], idx: [] };
  const shoulderX = isFemale ? 0.152 : 0.184;
  const hipX = isFemale ? 0.094 : 0.098;

  // ===============================================================
  // 1. CONTINUOUS PELVIS -> BELT -> WAIST -> CHEST -> COLLAR -> NECK (u: 0..0.5, v: 0.5..1.0)
  // ===============================================================
  const torsoMod = (y) => (sinP, cosP) => {
    // Organic anterior chest / ribcage + subtle spinal/scapular definition
    if (y > 1.12 && y < 1.32 && cosP > 0.15) {
      const f = Math.sin(((y - 1.12) / 0.20) * Math.PI);
      const bustBoost = isFemale ? 0.18 : 0.12;
      return { mx: 1.0, mz: 1.0 + f * bustBoost * Math.pow(cosP, 1.35) };
    }
    if (y > 1.16 && y < 1.34 && cosP < -0.25) {
      // Twin latissimus & scapular contour along back
      return { mx: 1.0, mz: 1.0 + 0.05 * Math.pow(Math.abs(sinP), 1.6) };
    }
    return null;
  };

  const torsoRings = [
    // Narrow pelvic saddle tucked cleanly inside top of upper thighs
    { y: 0.778, rx: isFemale ? 0.068 : 0.066, rz: isFemale ? 0.066 : 0.064, cz: -0.002, uvT: 0.01, bones: [0, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 0.818, rx: isFemale ? 0.138 : 0.140, rz: isFemale ? 0.104 : 0.102, cz: -0.003, uvT: 0.08, bones: [0, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 0.858, rx: isFemale ? 0.146 : 0.148, rz: isFemale ? 0.110 : 0.108, cz: -0.002, uvT: 0.145, bones: [0, 1, 0, 0], weights: [0.80, 0.20, 0, 0] },
    // Subtle 3D raised belt / hem contour (uvT 0.168..0.205)
    { y: 0.870, rx: isFemale ? 0.140 : 0.147, rz: isFemale ? 0.108 : 0.109, cz: 0.001, uvT: 0.168, bones: [0, 1, 0, 0], weights: [0.70, 0.30, 0, 0] },
    { y: 0.892, rx: isFemale ? 0.136 : 0.145, rz: isFemale ? 0.106 : 0.108, cz: 0.001, uvT: 0.200, bones: [0, 1, 0, 0], weights: [0.60, 0.40, 0, 0] },
    { y: 0.960, rx: isFemale ? 0.114 : 0.142, rz: isFemale ? 0.092 : 0.106, cz: 0.005, uvT: 0.29, bones: [1, 0, 0, 0], weights: [0.62, 0.38, 0, 0] },
    { y: 1.050, rx: isFemale ? 0.110 : 0.146, rz: isFemale ? 0.091 : 0.109, cz: 0.007, uvT: 0.40, bones: [1, 0, 0, 0], weights: [0.90, 0.10, 0, 0] },
    { y: 1.160, rx: isFemale ? 0.138 : 0.170, rz: isFemale ? 0.106 : 0.121, cz: 0.008, uvT: 0.52, modFn: torsoMod(1.16), bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.265, rx: isFemale ? 0.148 : 0.184, rz: isFemale ? 0.108 : 0.123, cz: 0.006, uvT: 0.62, modFn: torsoMod(1.265), bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.335, rx: isFemale ? 0.142 : 0.176, rz: isFemale ? 0.098 : 0.112, cz: 0.004, uvT: 0.70, bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    // Natural trapezius slope -> subtle 3D shirt collar rim -> fuller anatomical neck
    { y: 1.368, rx: isFemale ? 0.108 : 0.132, rz: isFemale ? 0.078 : 0.092, cz: 0.005, uvT: 0.745, bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.390, rx: isFemale ? 0.068 : 0.082, rz: isFemale ? 0.060 : 0.071, cz: 0.006, uvT: 0.770, bones: [1, 2, 0, 0], weights: [0.92, 0.08, 0, 0] },
    { y: 1.402, rx: isFemale ? 0.056 : 0.068, rz: isFemale ? 0.052 : 0.063, cz: 0.007, uvT: 0.788, bones: [1, 2, 0, 0], weights: [0.85, 0.15, 0, 0] },
    { y: 1.420, rx: isFemale ? 0.048 : 0.058, rz: isFemale ? 0.047 : 0.056, cz: 0.008, uvT: 0.825, bones: [1, 2, 0, 0], weights: [0.68, 0.32, 0, 0] },
    { y: 1.442, rx: isFemale ? 0.045 : 0.055, rz: isFemale ? 0.045 : 0.054, cz: 0.009, uvT: 0.88, bones: [1, 2, 0, 0], weights: [0.38, 0.62, 0, 0] },
    { y: 1.464, rx: isFemale ? 0.043 : 0.052, rz: isFemale ? 0.043 : 0.051, cz: 0.010, uvT: 0.94, bones: [2, 1, 0, 0], weights: [0.88, 0.12, 0, 0] },
    { y: 1.488, rx: isFemale ? 0.040 : 0.049, rz: isFemale ? 0.041 : 0.050, cz: 0.010, uvT: 0.99, bones: [2, 0, 0, 0], weights: [1, 0, 0, 0] },
  ];
  appendSkinnedTube(out, torsoRings, 14, [0.02, 0.48], [0.505, 0.995], true, true);

  if (withKurti) {
    const kurtiRings = [
      { y: 0.648, rx: 0.160, rz: 0.120, cz: -0.002, uvT: 0.01, bones: [0, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.748, rx: 0.150, rz: 0.114, cz: -0.003, uvT: 0.30, bones: [0, 1, 0, 0], weights: [0.88, 0.12, 0, 0] },
      { y: 0.865, rx: 0.142, rz: 0.108, cz: -0.002, uvT: 0.95, bones: [0, 1, 0, 0], weights: [0.72, 0.28, 0, 0] },
    ];
    appendSkinnedTube(out, kurtiRings, 12, [0.02, 0.48], [0.39, 0.495], false, false);
  }

  // ===============================================================
  // 2. SEAMLESS ARMS + SLEEVE CUFF STEP + MUSCLE CONTOUR + HANDS
  // ===============================================================
  const buildArmRings = (sideSign, armBone, elbowBone) => {
    const sx = sideSign * shoulderX;
    const armScale = isFemale ? 0.90 : 1.12;
    const slvPad = (fullSleeves || rolledSleeve) ? 1.07 : 1.045;
    const upPad = rolledSleeve ? 1.07 : (fullSleeves ? 1.04 : 1.0);
    const rList = [
      { y: 1.368, cx: sx - sideSign * 0.048, rx: 0.044 * armScale, rz: 0.046 * armScale, uvT: 0.99, bones: [1, armBone, 0, 0], weights: [0.85, 0.15, 0, 0] },
      { y: 1.338, cx: sx - sideSign * 0.020, rx: 0.048 * armScale, rz: 0.048 * armScale, uvT: 0.92, bones: [armBone, 1, 0, 0], weights: [0.50, 0.50, 0, 0] },
      { y: 1.306, cx: sx - sideSign * 0.006, rx: 0.050 * armScale * slvPad, rz: 0.049 * armScale * slvPad, uvT: 0.84, bones: [armBone, 1, 0, 0], weights: [0.82, 0.18, 0, 0] },
      { y: 1.276, cx: sx, rx: 0.049 * armScale * slvPad, rz: 0.048 * armScale * slvPad, uvT: 0.76, bones: [armBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      // Upper-arm sleeve ridge (short sleeve hem vs continuous shirt sleeve down to elbow)
      { y: 1.240, cx: sx, rx: 0.047 * armScale * slvPad, rz: 0.046 * armScale * slvPad, uvT: 0.69, bones: [armBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 1.224, cx: sx, rx: (fullSleeves || rolledSleeve ? 0.045 : 0.039) * armScale * upPad, rz: (fullSleeves || rolledSleeve ? 0.044 : 0.039) * armScale * upPad, uvT: 0.64, bones: [armBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 1.172, cx: sx, rx: 0.039 * armScale * upPad, rz: 0.0395 * armScale * upPad, uvT: 0.56, bones: [armBone, elbowBone, 0, 0], weights: [0.96, 0.04, 0, 0] },
      { y: 1.142, cx: sx, rx: 0.0365 * armScale * upPad, rz: 0.037 * armScale * upPad, uvT: 0.49, bones: [armBone, elbowBone, 0, 0], weights: [0.76, 0.24, 0, 0] },
      { y: 1.118, cx: sx, rx: 0.0355 * armScale * upPad, rz: 0.036 * armScale * upPad, uvT: 0.44, bones: [armBone, elbowBone, 0, 0], weights: [0.50, 0.50, 0, 0] },
      { y: 1.094, cx: sx, rx: 0.037 * armScale * upPad, rz: 0.0375 * armScale * upPad, uvT: 0.39, bones: [elbowBone, armBone, 0, 0], weights: [0.78, 0.22, 0, 0] },
      // Mid-forearm rolled sleeve cuff fold when rolledSleeve=true (steps smoothly to bare forearm below)
      { y: 1.056, cx: sx, rx: (rolledSleeve ? 0.043 : 0.0385) * armScale, rz: (rolledSleeve ? 0.0435 : 0.039) * armScale, uvT: 0.34, bones: [elbowBone, armBone, 0, 0], weights: [0.95, 0.05, 0, 0] },
      { y: 1.040, cx: sx, rx: 0.0375 * armScale, rz: 0.038 * armScale, uvT: 0.31, bones: [elbowBone, armBone, 0, 0], weights: [0.98, 0.02, 0, 0] },
      { y: 0.965, cx: sx, rx: 0.0295 * armScale, rz: 0.0305 * armScale, uvT: 0.23, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.908, cx: sx, rx: 0.0245 * armScale, rz: 0.0265 * armScale, uvT: 0.17, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.875, cx: sx, rx: 0.0165 * armScale, rz: 0.0315 * armScale, cz: 0.004, uvT: 0.12, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.835, cx: sx - sideSign * 0.003, rx: 0.0130 * armScale, rz: 0.0280 * armScale, cz: 0.006, uvT: 0.06, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.802, cx: sx - sideSign * 0.005, rx: 0.0090 * armScale, rz: 0.0175 * armScale, cz: 0.007, uvT: 0.01, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    const uSpan = sideSign < 0 ? [0.52, 0.73] : [0.77, 0.98];
    appendSkinnedTube(out, rList, 10, uSpan, [0.505, 0.995], true, true);

    const thX = sx - sideSign * 0.008;
    const thumbRings = [
      { y: 0.892, cx: thX, cz: 0.016, rx: 0.0084, rz: 0.0094, uvT: 0.10, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.866, cx: thX - sideSign * 0.002, cz: 0.028, rx: 0.0074, rz: 0.0078, uvT: 0.05, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.844, cx: thX - sideSign * 0.002, cz: 0.036, rx: 0.0050, rz: 0.0053, uvT: 0.01, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    appendSkinnedTube(out, thumbRings, 5, uSpan, [0.505, 0.565], true, true);
  };
  buildArmRings(-1, 3, 4);
  buildArmRings(1, 5, 6);

  // ===============================================================
  // 3. TAILORED LEGS (QUADS + KNEE + CALF TAPER) + SCULPTED SNEAKERS WITH SOLES
  // ===============================================================
  const buildLegRings = (sideSign, legBone, kneeBone) => {
    const lx = sideSign * hipX;
    const lScale = isFemale ? 0.95 : 1.08;
    const legRings = [
      { y: 0.875, cx: lx - sideSign * 0.024, rx: 0.068 * lScale, rz: 0.074 * lScale, uvT: 0.99, bones: [0, legBone, 0, 0], weights: [0.85, 0.15, 0, 0] },
      { y: 0.820, cx: lx - sideSign * 0.010, rx: 0.070 * lScale, rz: 0.076 * lScale, uvT: 0.92, bones: [0, legBone, 0, 0], weights: [0.55, 0.45, 0, 0] },
      { y: 0.760, cx: lx, rx: 0.069 * lScale, rz: 0.074 * lScale, uvT: 0.84, bones: [legBone, 0, 0, 0], weights: [0.82, 0.18, 0, 0] },
      { y: 0.650, cx: lx, rx: 0.064 * lScale, rz: 0.067 * lScale, uvT: 0.72, bones: [legBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.505, cx: lx, rx: 0.054 * lScale, rz: 0.056 * lScale, uvT: 0.54, bones: [legBone, kneeBone, 0, 0], weights: [0.95, 0.05, 0, 0] },
      { y: 0.470, cx: lx, rx: 0.0510 * lScale, rz: 0.0535 * lScale, cz: 0.004, uvT: 0.49, bones: [legBone, kneeBone, 0, 0], weights: [0.74, 0.26, 0, 0] },
      { y: 0.445, cx: lx, rx: 0.0505 * lScale, rz: 0.0530 * lScale, cz: 0.005, uvT: 0.45, bones: [legBone, kneeBone, 0, 0], weights: [0.46, 0.54, 0, 0] },
      { y: 0.420, cx: lx, rx: 0.0520 * lScale, rz: 0.0540 * lScale, uvT: 0.41, bones: [kneeBone, legBone, 0, 0], weights: [0.78, 0.22, 0, 0] },
      { y: 0.345, cx: lx, rx: 0.056 * lScale, rz: 0.058 * lScale, cz: -0.004, uvT: 0.32, bones: [kneeBone, legBone, 0, 0], weights: [0.96, 0.04, 0, 0] },
      { y: 0.220, cx: lx, rx: 0.044 * lScale, rz: 0.046 * lScale, uvT: 0.18, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.112, cx: lx, rx: 0.039 * lScale, rz: 0.042 * lScale, uvT: 0.06, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.098, cx: lx, rx: 0.040 * lScale, rz: 0.043 * lScale, uvT: 0.04, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.075, cx: lx, rx: 0.035 * lScale, rz: 0.038 * lScale, uvT: 0.01, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    appendSkinnedTube(out, legRings, 10, [0.02, 0.48], [0.005, 0.495], true, true);

    // Proportioned Athletic Sneaker / Shoe Last flush to y=0 ground with Flared Midsole & Rounded Toe Box
    const shoeRings = [
      { y: 0.000, cx: lx, cz: 0.046, rx: 0.050, rz: 0.114, uvT: 0.02, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.024, cx: lx, cz: 0.044, rx: 0.051, rz: 0.112, uvT: 0.20, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.045, cx: lx, cz: 0.035, rx: 0.046, rz: 0.098, uvT: 0.44, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.070, cx: lx, cz: 0.017, rx: 0.043, rz: 0.076, uvT: 0.72, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.092, cx: lx, cz: 0.004, rx: 0.041, rz: 0.051, uvT: 0.96, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    appendSkinnedTube(out, shoeRings, 10, [0.52, 0.98], [0.005, 0.485], true, true);
  };
  buildLegRings(-1, 7, 8);
  buildLegRings(1, 9, 10);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.sIdx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.sWgt, 4));
  geo.setIndex(out.idx);
  geo.computeVertexNormals();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.92, 0), 1.75);
  SKINNED_BODY_CACHE.set(key, geo);
  return geo;
}

/**
 * Helper to create a curved hair-strand ribbon strip (`PlaneGeometry` deformed along arc)
 * with v=1 at scalp root and v=0 at feathery tapered tip.
 */
function makeHairRibbon(width, length, curveFwd, bendX, bendZ, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.PlaneGeometry(width, length, 2, 6);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i);
    const vy = pos.getY(i);
    const tTip = 0.5 - vy / length;
    vx *= 1 - 0.18 * tTip;
    const pz = curveFwd * Math.sin(tTip * Math.PI * 0.85) + bendZ * tTip * tTip;
    const px = vx + bendX * tTip * tTip;
    pos.setXYZ(i, px, vy, pz);
  }
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  g.computeVertexNormals();
  return g;
}

/**
 * Builds fitted hair root cap + multi-layered alpha-cutout hair strand volume + uniform accessories.
 */
export function getHeadHairAndEars(presetKey, p) {
  const isFemale = p.gender === 'female';
  const isJeet = presetKey === 'jeet';
  const earGeo = null;

  const accTag = p.hat ? 'hat' : p.chefCap ? 'chef' : p.headphones ? 'hp' : p.sunglasses ? 'sg' : p.goggles ? `gg_${p.goggles}` : 'plain';
  const hairKey = `hair_v7:${isJeet ? 'J' : (isFemale ? 'F' : 'M')}:${accTag}`;
  let hairData = HAIR_GEO_CACHE.get(hairKey);
  if (!hairData) {
    const capParts = [];
    const strandParts = [];
    const pushCap = (geo, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0) => {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      if (x || y || z) g.translate(x, y, z);
      if (!g.getAttribute('uv')) {
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
      }
      capParts.push(g);
      geo.dispose();
    };
    const pushStrand = (g) => {
      const ni = g.index ? g.toNonIndexed() : g.clone();
      strandParts.push(ni);
      g.dispose();
    };

    // Contoured hairline crown snugly hugging fuller r=0.101 sculpted head (full top coverage, zero exposed scalp band!)
    const crownRaw = new THREE.SphereGeometry(0.1045, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.60);
    const cPos = crownRaw.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      let cx = cPos.getX(i), cy = cPos.getY(i), cz = cPos.getZ(i);
      if (cz > 0.015 && cy < 0.036) {
        // Keep front edge softly arched above brow without pulling back to expose forehead scalp!
        const centerLift = Math.max(0.25, 1.0 - Math.abs(cx) / 0.095);
        cy += (isFemale ? 0.016 : 0.008) * centerLift * Math.min(1, cz / 0.080);
      }
      if (cz < -0.015) cy -= 0.026 * Math.min(1, -cz / 0.075);
      cPos.setXYZ(i, cx, cy, cz);
    }
    crownRaw.computeVertexNormals();
    pushCap(crownRaw, isFemale ? 0.905 : 0.968, isFemale ? 1.03 : 1.06, 1.07, -0.06, 0, 0, 0, 0.012, -0.007);
    pushCap(new THREE.SphereGeometry(0.096, 14, 10), isFemale ? 0.895 : 0.945, 0.98, 0.94, 0, 0, 0, 0, 0.002, -0.024);

    if (isFemale) {
      // Sleek parted crown + smoothly tucked collarbone locks + multi-tier waterfall back strands
      pushCap(new THREE.SphereGeometry(0.083, 14, 10), 1.00, 0.52, 1.12, -0.08, 0, 0, 0, 0.068, -0.010);
      for (const sx of [-1, 1]) {
        pushStrand(makeHairRibbon(0.046, 0.23, -0.008, -sx * 0.008, -0.012, sx * 0.070, -0.074, -0.018, 0.05, sx * 0.44, -sx * 0.07));
        pushStrand(makeHairRibbon(0.052, 0.25, -0.010, sx * 0.004, -0.014, sx * 0.062, -0.086, -0.038, 0.08, sx * 0.30, 0));
      }
      for (let i = -2; i <= 2; i++) {
        const ax = i * 0.024;
        const az = -0.089 + Math.abs(i) * 0.005;
        pushStrand(makeHairRibbon(0.064, 0.27, -0.014, i * 0.005, -0.018, ax, -0.106, az, 0.12, i * 0.18, 0));
        pushStrand(makeHairRibbon(0.058, 0.22, -0.010, -i * 0.004, -0.014, ax * 0.85, -0.066, az - 0.009, 0.08, i * 0.14, 0));
      }
    } else if (isJeet) {
      // Full layered voluminous crown + textured fluffy messy fringe falling softly over upper forehead (photo match!)
      pushCap(new THREE.SphereGeometry(0.092, 16, 12), 1.06, 0.58, 1.12, -0.04, 0, 0, 0, 0.058, -0.002);
      pushCap(new THREE.SphereGeometry(0.076, 14, 10), 1.04, 0.42, 0.94, 0.16, 0, 0, 0, 0.078, 0.026);
      // Center + swept fluffy textured forehead fringe tufts (above brows, zero eye overlap)
      pushStrand(makeHairRibbon(0.066, 0.076, 0.012, 0.006, 0.008, 0.000, 0.062, 0.074, -0.46, 0.04, 0.06));
      pushStrand(makeHairRibbon(0.062, 0.074, 0.011, 0.010, 0.007, 0.028, 0.060, 0.068, -0.48, 0.28, -0.12));
      pushStrand(makeHairRibbon(0.062, 0.074, 0.011, -0.010, 0.007, -0.028, 0.060, 0.068, -0.48, -0.28, 0.12));
      pushStrand(makeHairRibbon(0.054, 0.068, 0.009, 0.008, 0.006, 0.052, 0.055, 0.052, -0.42, 0.54, -0.22));
      pushStrand(makeHairRibbon(0.054, 0.068, 0.009, -0.008, 0.006, -0.052, 0.055, 0.052, -0.42, -0.54, 0.22));
      // Top textured crown fluff waves
      pushStrand(makeHairRibbon(0.088, 0.098, 0.012, 0.008, -0.004, 0.010, 0.092, 0.026, -1.12, 0.10, -0.12));
      pushStrand(makeHairRibbon(0.084, 0.094, 0.010, -0.008, -0.004, -0.012, 0.090, 0.018, -1.24, -0.12, 0.10));
      // Neat tapered sides above sculpted ears & back nape coverage
      for (const sx of [-1, 1]) {
        pushStrand(makeHairRibbon(0.044, 0.082, 0.004, 0, -0.004, sx * 0.080, 0.028, -0.012, 0.04, sx * 1.48, 0));
      }
      for (let i = -2; i <= 2; i++) {
        pushStrand(makeHairRibbon(0.062, 0.132, -0.008, 0, -0.008, i * 0.025, -0.012, -0.090, 0.10, i * 0.22, 0));
      }
    } else {
      // Natural fuller layered crown + feathered wispy front locks + tapered sideburns + nape strands
      pushCap(new THREE.SphereGeometry(0.084, 14, 10), 1.12, 0.50, 1.16, -0.08, 0, 0, 0, 0.062, 0.002);
      pushStrand(makeHairRibbon(0.068, 0.086, 0.008, 0.010, 0.006, 0.018, 0.076, 0.050, -0.72, 0.14, -0.22));
      pushStrand(makeHairRibbon(0.062, 0.082, 0.006, 0.008, 0.005, -0.024, 0.074, 0.047, -0.68, -0.24, 0.20));
      pushStrand(makeHairRibbon(0.078, 0.094, 0.010, 0.008, -0.005, 0.0, 0.088, 0.018, -1.24, 0.0, -0.10));
      pushStrand(makeHairRibbon(0.052, 0.074, 0.006, 0.006, 0.004, 0.044, 0.062, 0.036, -0.58, 0.48, -0.28));
      pushStrand(makeHairRibbon(0.052, 0.074, 0.006, 0.006, 0.004, -0.044, 0.062, 0.036, -0.58, -0.48, 0.28));
      for (const sx of [-1, 1]) {
        pushStrand(makeHairRibbon(0.044, 0.094, 0.004, 0, -0.004, sx * 0.075, 0.022, -0.018, 0.04, sx * 1.48, 0));
      }
      for (let i = -2; i <= 2; i++) {
        pushStrand(makeHairRibbon(0.060, 0.138, -0.008, 0, -0.008, i * 0.024, -0.014, -0.089, 0.10, i * 0.22, 0));
      }
    }

    const capGeo = mergeGeometries(capParts, false);
    const strandGeo = mergeGeometries(strandParts, false);
    for (const g of capParts) g.dispose();
    for (const g of strandParts) g.dispose();

    // Accessories geometry (peaked police/pilot cap + brass badge, headphones, sunglasses, goggles)
    let accGeo = null;
    if (p.hat || p.chefCap || p.headphones || p.sunglasses || p.goggles) {
      const accMeshes = [];
      const addAcc = (geo, hex, y = 0, z = 0, x = 0) => {
        const g = geo.index ? geo.toNonIndexed() : geo.clone();
        if (x || y || z) g.translate(x, y, z);
        const col = new THREE.Color().setHex(hex);
        const cnt = g.getAttribute('position').count;
        const cols = new Float32Array(cnt * 3);
        for (let k = 0; k < cnt; k++) {
          cols[k * 3] = col.r;
          cols[k * 3 + 1] = col.g;
          cols[k * 3 + 2] = col.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
        accMeshes.push(g);
        geo.dispose();
      };
      if (p.hat) {
        addAcc(new THREE.CylinderGeometry(0.105, 0.095, 0.070, 14), 0x3b3528, 0.108, 0);
        addAcc(new THREE.CylinderGeometry(0.098, 0.098, 0.018, 14), 0x1e2228, 0.080, 0);
        addAcc(new THREE.CylinderGeometry(0.111, 0.111, 0.013, 14, 1, false, -Math.PI * 0.4, Math.PI * 0.8), 0x141518, 0.076, 0.027);
        addAcc(new THREE.CylinderGeometry(0.014, 0.012, 0.008, 8), 0xe2b64c, 0.105, 0.099, 0);
      } else if (p.chefCap) {
        addAcc(new THREE.CylinderGeometry(0.090, 0.082, 0.102, 12), 0xf4f5f7, 0.118, 0);
      }
      if (p.headphones) {
        addAcc(new THREE.TorusGeometry(0.104, 0.012, 6, 14, Math.PI), 0x161820, 0.024, -0.01);
      }
      if (p.sunglasses) {
        addAcc(new THREE.BoxGeometry(0.040, 0.022, 0.010), 0x0b0e16, 0.014, 0.098, -0.029);
        addAcc(new THREE.BoxGeometry(0.040, 0.022, 0.010), 0x0b0e16, 0.014, 0.098, 0.029);
        addAcc(new THREE.BoxGeometry(0.022, 0.005, 0.008), 0x222630, 0.019, 0.099, 0);
      }
      if (p.goggles) {
        const gHex = typeof p.goggles === 'number' ? p.goggles : 0x0ea5e9;
        addAcc(new THREE.BoxGeometry(0.038, 0.020, 0.013), gHex, 0.042, 0.092, -0.028);
        addAcc(new THREE.BoxGeometry(0.038, 0.020, 0.013), gHex, 0.042, 0.092, 0.028);
        addAcc(new THREE.BoxGeometry(0.020, 0.005, 0.010), 0xe2e8f0, 0.042, 0.094, 0);
      }
      accGeo = mergeGeometries(accMeshes, false);
      for (const a of accMeshes) a.dispose();
    }

    hairData = { capGeo, strandGeo, accGeo };
    HAIR_GEO_CACHE.set(hairKey, hairData);
  }

  return { earGeo, ...hairData };
}
