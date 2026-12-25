import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const HEAD_GEO_CACHE = new Map();
const FACE_MAT_CACHE = new Map();
const SKINNED_BODY_CACHE = new Map();
const BODY_MAT_CACHE = new Map();
const HAIR_GEO_CACHE = new Map();
const HAIR_MAT_CACHE = new Map();
const EAR_GEO_CACHE = new Map();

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
      const v = (x + y) % 4 === 0 ? 148 : 112;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

let HAIR_STRAND_TEX = null;
function getHairStrandTex() {
  if (HAIR_STRAND_TEX) return HAIR_STRAND_TEX;
  if (typeof document === 'undefined') return null;
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  // Build crisp tapered multi-strand hair alpha card (white RGB modulated by vertexColors so any hair tint shines!)
  for (let s = 0; s < 140; s++) {
    const x0 = ((s * 29) % 246) + 5;
    const w = 1.6 + ((s * 7) % 3) * 0.85;
    const tipY = H * (0.72 + ((s * 13) % 28) / 100);
    const wave = (((s * 17) % 19) - 9) * 1.1;
    const lum = 148 + ((s * 23) % 48);

    const g = ctx.createLinearGradient(x0, 0, x0 + wave, tipY);
    g.addColorStop(0, `rgba(${lum - 20},${lum - 20},${lum - 18},0.98)`);
    g.addColorStop(0.35, `rgba(${lum},${lum},${lum},0.96)`);
    g.addColorStop(0.82, `rgba(${lum + 6},${lum + 4},${lum + 2},0.85)`);
    g.addColorStop(1, `rgba(${lum},${lum},${lum},0)`);

    ctx.strokeStyle = g;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.quadraticCurveTo(x0 + wave * 0.65, tipY * 0.52, x0 + wave, tipY);
    ctx.stroke();
  }
  // Solid root band near scalp edge (v=1 -> canvas y=0..46) so crown never leaks scalp skin
  const rootG = ctx.createLinearGradient(0, 0, 0, 74);
  rootG.addColorStop(0, 'rgba(175,175,175,1.0)');
  rootG.addColorStop(0.65, 'rgba(180,180,180,0.92)');
  rootG.addColorStop(1, 'rgba(180,180,180,0)');
  ctx.fillStyle = rootG;
  ctx.fillRect(0, 0, W, 74);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  HAIR_STRAND_TEX = tex;
  return tex;
}

export const SHARED_SKIN_BUMP = makeSkinBumpTex();
export const SHARED_CLOTH_BUMP = makeClothBodyBumpTex();

export const SHARED_SKIN_MAT = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.45,
  metalness: 0.01,
  bumpMap: SHARED_SKIN_BUMP,
  bumpScale: 0.0014,
  envMapIntensity: 0.85,
});

export function getHairMaterial(hairHex) {
  if (HAIR_MAT_CACHE.has(hairHex)) return HAIR_MAT_CACHE.get(hairHex);
  const m = new THREE.MeshStandardMaterial({
    color: hairHex,
    map: getHairStrandTex(),
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  HAIR_MAT_CACHE.set(hairHex, m);
  return m;
}

export function getSolidHairCapMaterial(hairHex) {
  const key = `cap:${hairHex}`;
  if (HAIR_MAT_CACHE.has(key)) return HAIR_MAT_CACHE.get(key);
  const m = new THREE.MeshStandardMaterial({
    color: hairHex,
    roughness: 0.66,
    metalness: 0.03,
    bumpMap: SHARED_SKIN_BUMP,
    bumpScale: 0.0014,
    envMapIntensity: 0.38,
  });
  HAIR_MAT_CACHE.set(key, m);
  return m;
}

/**
 * Builds high-resolution sculpted anatomical cranium & face geometry (`34 x 26`)
 * with orbital eye sockets, subtle eyelid crease ridges, sculpted nose bridge & nostrils,
 * philtrum + cupid's bow lip volume, zygomatic cheekbones, and defined jawline.
 */
export function getSculptedHumanHeadGeo(isFemale = false) {
  const key = isFemale ? 'head3_f' : 'head3_m';
  if (HEAD_GEO_CACHE.has(key)) return HEAD_GEO_CACHE.get(key);
  const r = 0.106;
  const g = new THREE.SphereGeometry(r, 34, 26);
  const pos = g.attributes.position;
  const sx = isFemale ? 0.81 : 0.85;
  const sy = isFemale ? 1.05 : 1.08;
  const sz = isFemale ? 1.00 : 1.02;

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

    if (nz > 0.04) {
      const fWeight = Math.min(1, nz * 1.45);
      // Taper jaw & sculpt handsome male mandibular angle vs graceful female heart-oval chin
      if (ny < -0.14) {
        const jU = Math.min(1, (-ny - 0.14) / 0.86);
        const taper = isFemale ? 0.37 : 0.25;
        x *= 1 - taper * Math.pow(jU, 1.16);
        if (!isFemale && jU > 0.26 && jU < 0.72 && Math.abs(nx) > 0.28) {
          x += Math.sign(nx) * 0.0050 * fWeight;
        }
        const chinSpot = Math.exp(-Math.pow(nx / 0.24, 2) - Math.pow((ny + 0.78) / 0.19, 2));
        z += 0.012 * chinSpot * fWeight;
      }
      // Subtle supraorbital brow ridge + orbital eye socket recess + upper eyelid fold
      const browArch = Math.exp(-Math.pow((Math.abs(nx) - 0.32) / 0.22, 2) - Math.pow((ny - 0.24) / 0.11, 2));
      z += 0.0044 * browArch * fWeight;
      const eyeDip = Math.exp(-Math.pow((Math.abs(nx) - 0.32) / 0.14, 2) - Math.pow((ny - 0.08) / 0.09, 2));
      z -= 0.0048 * eyeDip * fWeight;
      const eyeGlobe = Math.exp(-Math.pow((Math.abs(nx) - 0.31) / 0.085, 2) - Math.pow((ny - 0.07) / 0.055, 2));
      z += 0.0026 * eyeGlobe * fWeight;

      // Zygomatic cheekbone highlight
      const cheek = Math.exp(-Math.pow((Math.abs(nx) - 0.46) / 0.21, 2) - Math.pow((ny + 0.07) / 0.17, 2));
      z += 0.0058 * cheek * fWeight;
      x += Math.sign(nx) * 0.0032 * cheek * fWeight;

      // Crisp sculpted nasal bone bridge, rounded supratip, alar wings & under-nose recess
      const noseBridge = Math.exp(-Math.pow(nx / 0.095, 2) - Math.pow((ny + 0.02) / 0.21, 2));
      const noseTip = Math.exp(-Math.pow(nx / 0.092, 2) - Math.pow((ny + 0.16) / 0.082, 2));
      const nostrilWing = Math.exp(-Math.pow((Math.abs(nx) - 0.078) / 0.055, 2) - Math.pow((ny + 0.18) / 0.065, 2));
      const philtrumDip = Math.exp(-Math.pow(nx / 0.045, 2) - Math.pow((ny + 0.29) / 0.05, 2));
      z += (0.0130 * noseBridge + 0.0102 * noseTip + 0.0042 * nostrilWing - 0.0020 * philtrumDip) * fWeight;

      // Sculpted upper & lower lip mounds + soft labiomental crease
      const lipUpper = Math.exp(-Math.pow(nx / 0.19, 2) - Math.pow((ny + 0.37) / 0.065, 2));
      const lipLower = Math.exp(-Math.pow(nx / 0.17, 2) - Math.pow((ny + 0.44) / 0.065, 2));
      const chinCrease = Math.exp(-Math.pow(nx / 0.18, 2) - Math.pow((ny + 0.56) / 0.07, 2));
      z += (0.0066 * lipUpper + 0.0060 * lipLower - 0.0022 * chinCrease) * fWeight;
    } else if (nz < -0.2) {
      z -= 0.0045 * Math.exp(-Math.pow((ny - 0.10) / 0.52, 2));
    }
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  HEAD_GEO_CACHE.set(key, g);
  return g;
}

/**
 * Generates high-detail 768x384 sRGB photorealistic skin & facial landmark texture
 * paired with a matching roughnessMap (glossy eye cornea + natural lip sheen + velvety skin).
 */
export function getHumanFaceMat(p, presetKey) {
  if (FACE_MAT_CACHE.has(presetKey)) return FACE_MAT_CACHE.get(presetKey);
  if (typeof document === 'undefined') {
    const m = new THREE.MeshStandardMaterial({ color: p.skin, roughness: 0.44, metalness: 0.01 });
    FACE_MAT_CACHE.set(presetKey, m);
    return m;
  }
  const W = 768;
  const H = 384;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const rc = document.createElement('canvas');
  rc.width = W;
  rc.height = H;
  const rctx = rc.getContext('2d');

  const [sr, sg, sb] = extractSRGB(p.skin);
  const [hr, hg, hb] = extractSRGB(p.hair);
  const isFemale = p.gender === 'female';
  const cx = 192; // u = 0.25 -> exact +Z front pole

  // Base uniform warm human skin (sRGB intact!)
  ctx.fillStyle = `rgb(${sr},${sg},${sb})`;
  ctx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#787878'; // ~0.47 natural skin roughness
  rctx.fillRect(0, 0, W, H);

  // Luminous T-zone & cheekbone highlight
  const faceGlow = ctx.createRadialGradient(cx, 192, 16, cx, 192, 130);
  faceGlow.addColorStop(0, `rgba(${Math.min(255, sr + 15)},${Math.min(255, sg + 11)},${Math.min(255, sb + 9)},0.30)`);
  faceGlow.addColorStop(0.65, `rgba(${Math.min(255, sr + 6)},${Math.min(255, sg + 4)},${Math.min(255, sb + 3)},0.12)`);
  faceGlow.addColorStop(1, `rgba(${sr},${sg},${sb},0)`);
  ctx.fillStyle = faceGlow;
  ctx.fillRect(0, 0, W, H);

  // Subsurface cheek warmth / natural blush
  for (const sx of [-1, 1]) {
    const chX = cx + sx * 48;
    const chY = 204;
    const bl = ctx.createRadialGradient(chX, chY, 3, chX, chY, 30);
    bl.addColorStop(0, isFemale ? 'rgba(224, 98, 108, 0.23)' : 'rgba(198, 108, 84, 0.13)');
    bl.addColorStop(1, 'rgba(210, 100, 90, 0)');
    ctx.fillStyle = bl;
    ctx.fillRect(chX - 32, chY - 32, 64, 64);
  }

  // Sculpted nasal bridge sheen & alar nostrils
  const noseHi = ctx.createLinearGradient(cx, 170, cx, 218);
  noseHi.addColorStop(0, 'rgba(255, 245, 234, 0.18)');
  noseHi.addColorStop(0.85, 'rgba(255, 240, 226, 0.26)');
  noseHi.addColorStop(1, 'rgba(255, 240, 226, 0)');
  ctx.fillStyle = noseHi;
  ctx.fillRect(cx - 3.5, 170, 7, 48);
  rctx.fillStyle = '#5c5c5c';
  rctx.fillRect(cx - 3.5, 174, 7, 44);
  for (const sx of [-1, 1]) {
    ctx.fillStyle = `rgba(${Math.max(0, sr - 46)},${Math.max(0, sg - 42)},${Math.max(0, sb - 36)},0.28)`;
    ctx.beginPath();
    ctx.ellipse(cx + sx * 7.2, 217, 3.8, 2.0, sx * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Photorealistic Almond Eyes + Wet Cornea Specular Roughness + Layered Irises + Fine Feathered Brow Hairs
  for (const sx of [-1, 1]) {
    const ex = cx + sx * 37.5;
    const ey = 184.5;

    // Gentle orbital socket shading
    const orb = ctx.createRadialGradient(ex, ey - 2, 3, ex, ey - 2, 19);
    orb.addColorStop(0, `rgba(${Math.max(0, sr - 30)},${Math.max(0, sg - 28)},${Math.max(0, sb - 24)},0.24)`);
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = orb;
    ctx.fillRect(ex - 20, ey - 20, 40, 40);

    // Warm realistic off-white sclera
    ctx.fillStyle = '#ebe4dc';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 12.2, isFemale ? 5.6 : 4.9, sx * -0.04, 0, Math.PI * 2);
    ctx.fill();

    // Glossy cornea/sclera zone on roughnessMap (0.06 wetness!)
    rctx.fillStyle = '#101010';
    rctx.beginPath();
    rctx.ellipse(ex, ey, 11.8, isFemale ? 5.3 : 4.6, sx * -0.04, 0, Math.PI * 2);
    rctx.fill();

    // Rich brown/hazel iris with subtle limbal ring
    const irisGrad = ctx.createRadialGradient(ex, ey, 1.4, ex, ey, 7.2);
    irisGrad.addColorStop(0, '#6a4024');
    irisGrad.addColorStop(0.65, '#2e180b');
    irisGrad.addColorStop(1, '#120804');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey, 6.8, 0, Math.PI * 2);
    ctx.fill();

    // Pupil + lively bright cornea catchlights
    ctx.fillStyle = '#070505';
    ctx.beginPath();
    ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(ex - 2.0, ey - 1.7, 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.beginPath();
    ctx.arc(ex + 1.6, ey + 1.3, 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Delicate upper & subtle lower eyelid crease / lash curves
    ctx.strokeStyle = isFemale ? '#120b09' : '#201612';
    ctx.lineWidth = isFemale ? 3.0 : 2.2;
    ctx.beginPath();
    ctx.moveTo(ex - 12.6 * sx, ey + 0.5);
    ctx.quadraticCurveTo(ex, ey - (isFemale ? 7.4 : 6.2), ex + 13.6 * sx, ey + (isFemale ? -1.4 : 0.3));
    ctx.stroke();
    ctx.strokeStyle = `rgba(${Math.max(0, sr - 45)},${Math.max(0, sg - 40)},${Math.max(0, sb - 35)},0.35)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(ex - 10 * sx, ey + 2.6);
    ctx.quadraticCurveTo(ex, ey + 5.6, ex + 10 * sx, ey + 2.2);
    ctx.stroke();

    // Individual feathered eyebrow hair strokes
    ctx.strokeStyle = `rgb(${hr},${hg},${hb})`;
    ctx.lineWidth = isFemale ? 2.2 : 3.2;
    ctx.beginPath();
    ctx.moveTo(ex - 12.5 * sx, 164.5);
    ctx.quadraticCurveTo(ex + 1.5 * sx, isFemale ? 155.5 : 158.0, ex + 14.0 * sx, 162.8);
    ctx.stroke();
    ctx.lineWidth = 1.0;
    for (let h = -3; h <= 3; h++) {
      const hx = ex + h * 3.6 * sx;
      ctx.beginPath();
      ctx.moveTo(hx, 162.5);
      ctx.lineTo(hx + 2.4 * sx, 158.5);
      ctx.stroke();
    }
  }

  // Subtle young male jaw stubble shadow / mature groomed mustache
  const hasMustache = presetKey === 'police' || presetKey === 'fruit_papa' || presetKey === 'principal' || presetKey === 'peon';
  const hasLightStubble = !isFemale && !hasMustache && presetKey !== 'chota_bhai' && presetKey !== 'student';
  if (hasLightStubble) {
    const stub = ctx.createRadialGradient(cx, 267, 18, cx, 260, 62);
    stub.addColorStop(0, `rgba(${Math.max(0, sr - 17)},${Math.max(0, sg - 17)},${Math.max(0, sb - 15)},0.085)`);
    stub.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = stub;
    ctx.fillRect(cx - 64, 228, 128, 78);
  }
  if (hasMustache) {
    ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
    ctx.beginPath();
    ctx.moveTo(cx, 227);
    ctx.quadraticCurveTo(cx - 15, 225, cx - 22, 234);
    ctx.quadraticCurveTo(cx - 12, 236, cx, 231);
    ctx.quadraticCurveTo(cx + 12, 236, cx + 22, 234);
    ctx.quadraticCurveTo(cx + 15, 225, cx, 227);
    ctx.fill();
  }

  // Philtrum shadow + crisp natural cupid's bow lips + lip moisture sheen on roughnessMap
  ctx.fillStyle = `rgba(${Math.max(0, sr - 26)},${Math.max(0, sg - 24)},${Math.max(0, sb - 22)},0.16)`;
  ctx.beginPath();
  ctx.ellipse(cx, 232, 4.2, 3.0, 0, 0, Math.PI * 2);
  ctx.fill();

  const lipFill = isFemale ? '#c85060' : '#a85d52';
  const lipUpper = isFemale ? '#a83c4c' : '#8c4a40';
  ctx.fillStyle = lipUpper;
  ctx.beginPath();
  ctx.moveTo(cx - 18.0, 244);
  ctx.quadraticCurveTo(cx - 6.0, 237.5, cx, 240.5);
  ctx.quadraticCurveTo(cx + 6.0, 237.5, cx + 18.0, 244);
  ctx.quadraticCurveTo(cx, 246.5, cx - 18.0, 244);
  ctx.fill();

  ctx.fillStyle = lipFill;
  ctx.beginPath();
  ctx.moveTo(cx - 17.0, 244.3);
  ctx.quadraticCurveTo(cx, 255.5, cx + 17.0, 244.3);
  ctx.quadraticCurveTo(cx, 246.2, cx - 17.0, 244.3);
  ctx.fill();

  ctx.strokeStyle = 'rgba(66, 24, 22, 0.50)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 17.6, 244.2);
  ctx.quadraticCurveTo(cx, 245.8, cx + 17.6, 244.2);
  ctx.stroke();

  rctx.fillStyle = isFemale ? '#444444' : '#585858';
  rctx.beginPath();
  rctx.ellipse(cx, 246, 17, 5.5, 0, 0, Math.PI * 2);
  rctx.fill();

  if (isFemale) {
    ctx.fillStyle = 'rgba(255, 228, 234, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, 248.5, 7.2, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cultural bindi / tilak
  if (presetKey === 'maa' || presetKey === 'bhakt_f') {
    ctx.fillStyle = '#a81c28';
    ctx.beginPath();
    ctx.arc(cx, 157, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (presetKey === 'pujari' || presetKey === 'bhakt_m') {
    ctx.fillStyle = '#e87a1c';
    ctx.fillRect(cx - 2.2, 147, 4.4, 13);
  }

  // Soft hairline scalp paint + temple fade (leaves forehead wide & clean)
  ctx.fillStyle = `rgb(${hr},${hg},${hb})`;
  ctx.fillRect(0, 0, W, 96);
  ctx.fillRect(326, 92, W - 326, 146);
  ctx.fillRect(0, 92, 58, 146);
  ctx.beginPath();
  ctx.moveTo(56, 96);
  ctx.quadraticCurveTo(cx, 108, 328, 96);
  ctx.lineTo(328, 86);
  ctx.lineTo(56, 86);
  ctx.fill();
  for (const sx of [-1, 1]) {
    const txPos = cx + sx * 92;
    ctx.beginPath();
    ctx.moveTo(txPos - sx * 6, 96);
    ctx.lineTo(txPos + sx * 32, 96);
    ctx.lineTo(txPos + sx * 22, 194);
    ctx.lineTo(txPos + sx * 4, 182);
    ctx.fill();
  }
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, W, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const rtex = new THREE.CanvasTexture(rc);
  rtex.colorSpace = THREE.NoColorSpace;
  rtex.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: rtex,
    bumpMap: SHARED_SKIN_BUMP,
    bumpScale: 0.0014,
    roughness: 0.85, // Multiplied by rtex (#78 ~= 0.47 * 0.85 ~= 0.40..0.46; eyes #10 -> 0.05!)
    metalness: 0.01,
    envMapIntensity: 0.90,
  });
  FACE_MAT_CACHE.set(presetKey, mat);
  return mat;
}

/**
 * Generates paired 512x512 Diffuse + Roughness UV Atlas for a single unified SkinnedMesh body:
 * - Top-Left (u 0..0.5, v 0.5..1.0): Neck skin -> V-neck collarbone skin -> Shirt folds/collar/tie/apron -> Belt
 * - Top-Right (u 0.5..1.0, v 0.5..1.0): Sleeves -> Bare forearms -> Watch (Left wrist) -> Palm/fingers
 * - Bottom-Left (u 0..0.5, v 0..0.5): Kurti hem / Trousers / Denim folds & pockets -> Socks/Ankle
 * - Bottom-Right (u 0.5..1.0, v 0..0.5): Sneakers / Footwear with laces & midsole
 */
export function getHumanBodyMaterial(p, presetKey) {
  if (BODY_MAT_CACHE.has(presetKey)) return BODY_MAT_CACHE.get(presetKey);
  if (typeof document === 'undefined') {
    const m = new THREE.MeshStandardMaterial({ color: p.shirt, roughness: 0.72, metalness: 0.04 });
    BODY_MAT_CACHE.set(presetKey, m);
    return m;
  }
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  const rc = document.createElement('canvas');
  rc.width = S;
  rc.height = S;
  const rctx = rc.getContext('2d');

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
  const fullSleeves = !!(p.tie || p.aartiPlate || presetKey === 'bouncer' || presetKey === 'dj_pro' || presetKey === 'maa' || presetKey === 'badi_didi' || presetKey === 'bhakt_f');
  const hasTunic = isFemale;

  // Base fill
  ctx.fillStyle = shirtCss;
  ctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#cfcfcf'; // cloth roughness ~0.81
  rctx.fillRect(0, 0, S, S);

  // ===============================================================
  // 1. TOP-LEFT QUADRANT (x: 0..256, y: 0..256): NECK + TORSO + BELT
  //    Center front +Z is u = 0.25 -> x = 128
  // ===============================================================
  // Anatomical Neck ONLY strictly above collar (y = 0..54, uvT >= 0.80)
  ctx.fillStyle = skinCss;
  ctx.fillRect(0, 0, 256, 56);
  rctx.fillStyle = '#757575';
  rctx.fillRect(0, 0, 256, 56);

  // Shirt shoulders & chest (y = 54..226) -> covers 100% of trapezius shoulders cleanly!
  ctx.fillStyle = shirtCss;
  ctx.fillRect(0, 54, 256, 174);
  const collarCss = p.tie ? '#f2f4f7' : `rgb(${Math.max(0, tr - 14)},${Math.max(0, tg - 14)},${Math.max(0, tb - 14)})`;
  ctx.fillStyle = collarCss;
  ctx.fillRect(0, 54, 256, 7);

  if (!p.tie) {
    // Narrow natural crew-neck skin V directly under chin (never spills out onto trapezius shoulders!)
    ctx.fillStyle = skinCss;
    ctx.beginPath();
    ctx.moveTo(116, 54);
    ctx.lineTo(140, 54);
    ctx.quadraticCurveTo(133, 66, 128, 71);
    ctx.quadraticCurveTo(123, 66, 116, 54);
    ctx.fill();
    rctx.fillStyle = '#757575';
    rctx.beginPath();
    rctx.moveTo(116, 54);
    rctx.lineTo(140, 54);
    rctx.lineTo(128, 71);
    rctx.fill();
    // Stitched crew-neck rim
    ctx.strokeStyle = collarCss;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(115, 55);
    ctx.quadraticCurveTo(128, 73, 141, 55);
    ctx.stroke();
  } else {
    const [tieR, tieG, tieB] = extractSRGB(p.tie);
    ctx.fillStyle = `rgb(${tieR},${tieG},${tieB})`;
    ctx.beginPath();
    ctx.moveTo(121, 74);
    ctx.lineTo(135, 74);
    ctx.lineTo(131, 88);
    ctx.lineTo(134, 178);
    ctx.lineTo(128, 188);
    ctx.lineTo(122, 178);
    ctx.lineTo(125, 88);
    ctx.fill();
  }

  // Subtle torso fabric folds + chest/rib shadowing + front placket seam
  const torsoFold = ctx.createLinearGradient(0, 90, 0, 226);
  torsoFold.addColorStop(0, 'rgba(255,255,255,0.06)');
  torsoFold.addColorStop(0.5, 'rgba(0,0,0,0)');
  torsoFold.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = torsoFold;
  ctx.fillRect(0, 90, 256, 136);
  if (!p.tie) {
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(128, 94);
    ctx.lineTo(128, 222);
    ctx.stroke();
  }
  if (p.apron) {
    const [ar, ag, ab] = extractSRGB(p.apron);
    ctx.fillStyle = `rgb(${ar},${ag},${ab})`;
    ctx.fillRect(68, 108, 120, 118);
  }

  // Sleek slim leather belt at waist (y = 226..238) + compact subtle buckle, with trousers matching below (y = 238..256)!
  ctx.fillStyle = hasTunic ? shirtCss : pantsCss;
  ctx.fillRect(0, 238, 256, 18);
  rctx.fillStyle = '#dadada';
  rctx.fillRect(0, 238, 256, 18);
  ctx.fillStyle = '#1b1512';
  ctx.fillRect(0, 225, 256, 13);
  rctx.fillStyle = '#606060';
  rctx.fillRect(0, 225, 256, 13);
  ctx.fillStyle = '#b9c2cc';
  ctx.fillRect(123, 226, 10, 11);
  ctx.fillStyle = '#2d2621';
  ctx.fillRect(125, 228, 6, 7);
  rctx.fillStyle = '#2a2a2a';
  rctx.fillRect(123, 226, 10, 11);

  // ===============================================================
  // 2. TOP-RIGHT QUADRANT (x: 256..512, y: 0..256): ARMS, WATCH & HANDS
  //    u 0.5..0.75 (256..384) = Left Arm, u 0.75..1.0 (384..512) = Right Arm
  // ===============================================================
  if (fullSleeves) {
    ctx.fillStyle = shirtCss;
    ctx.fillRect(256, 0, 256, 214);
  } else {
    ctx.fillStyle = shirtCss;
    ctx.fillRect(256, 0, 256, 84);
    ctx.fillStyle = skinCss;
    ctx.fillRect(256, 84, 256, 130);
    rctx.fillStyle = '#757575';
    rctx.fillRect(256, 84, 256, 130);
    // Crisp sleeve hem stitch line
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(256, 81, 256, 3.5);
  }
  // Left wrist sleek dark metallic wristwatch (only on left arm 256..384!)
  if (!p.hat) {
    ctx.fillStyle = '#1b1f27';
    ctx.fillRect(256, 204, 128, 11);
    ctx.fillStyle = '#b4beca';
    ctx.fillRect(310, 202, 20, 15);
    rctx.fillStyle = '#242424';
    rctx.fillRect(256, 202, 128, 15);
  }
  // Palms & fingers (y = 214..256)
  ctx.fillStyle = skinCss;
  ctx.fillRect(256, 214, 256, 42);
  rctx.fillStyle = '#7a7a7a';
  rctx.fillRect(256, 214, 256, 42);

  // ===============================================================
  // 3. BOTTOM-LEFT QUADRANT (x: 0..256, y: 256..512): LEGS / DENIM / KURTI HEM
  // ===============================================================
  ctx.fillStyle = pantsCss;
  ctx.fillRect(0, 256, 256, 256);
  rctx.fillStyle = '#dedede'; // matte denim/cotton ~0.87
  rctx.fillRect(0, 256, 256, 256);

  // Subtle vertical denim fiber grain & knee crease shading
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect((i * 19) % 256, 256 + ((i * 31) % 236), 2, 1);
  }
  if (hasTunic) {
    // Graceful Kurti/Tunic lower flare over upper thighs (y = 256..312)
    ctx.fillStyle = shirtCss;
    ctx.fillRect(0, 256, 256, 56);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 309, 256, 3);
    rctx.fillStyle = '#cecece';
    rctx.fillRect(0, 256, 256, 56);
  }
  // Ankle cuff / sock band near bottom (y = 482..512)
  ctx.fillStyle = '#2a2d34';
  ctx.fillRect(0, 488, 256, 24);

  // ===============================================================
  // 4. BOTTOM-RIGHT QUADRANT (x: 256..512, y: 256..512): SNEAKER / SHOE DETAIL
  // ===============================================================
  ctx.fillStyle = shoeCss;
  ctx.fillRect(256, 256, 256, 212);
  rctx.fillStyle = '#6c6c6c'; // semi-matte leather/canvas shoe ~0.42
  rctx.fillRect(256, 256, 256, 212);
  // Crisp athletic shoelace vamp + stitches
  ctx.strokeStyle = 'rgba(235,238,242,0.82)';
  ctx.lineWidth = 2.4;
  for (let ly = 304; ly <= 368; ly += 16) {
    ctx.beginPath();
    ctx.moveTo(366, ly);
    ctx.lineTo(402, ly + 8);
    ctx.moveTo(402, ly);
    ctx.lineTo(366, ly + 8);
    ctx.stroke();
  }
  // White/light neutral midsole + dark rubber outsole at bottom (y = 456..512)
  ctx.fillStyle = '#d9dce0';
  ctx.fillRect(256, 456, 256, 36);
  ctx.fillStyle = '#1d1f24';
  ctx.fillRect(256, 492, 256, 20);
  rctx.fillStyle = '#b0b0b0';
  rctx.fillRect(256, 456, 256, 56);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const rtex = new THREE.CanvasTexture(rc);
  rtex.colorSpace = THREE.NoColorSpace;
  rtex.needsUpdate = true;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughnessMap: rtex,
    bumpMap: SHARED_CLOTH_BUMP,
    bumpScale: 0.0055,
    roughness: 1.0,
    metalness: 0.06,
    envMapIntensity: 0.80,
  });
  BODY_MAT_CACHE.set(presetKey, mat);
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

  // Determine vertical direction once from overall bottom-vs-top endpoints to guarantee outward normals
  const yDelta = rings[ringCount - 1].y - rings[0].y;
  const ascending = yDelta >= 0;

  for (let r = 0; r < ringCount; r++) {
    const rg = rings[r];
    const tR = r / Math.max(1, ringCount - 1);
    const vCoord = vRange[0] + (vRange[1] - vRange[0]) * (rg.uvT !== undefined ? rg.uvT : tR);

    for (let j = 0; j <= segs; j++) {
      const frac = j / segs;
      // Parameterize phi in [-PI, +PI] so frac = 0.5 is exact +Z front center and frac = 0/1 meets seamlessly at -Z back!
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
      if (ascending) {
        idx.push(a, b, c, b, d, c);
      } else {
        idx.push(a, c, b, b, c, d);
      }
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
export function getSkinnedHumanBodyGeo(isFemale = false, fullSleeves = false) {
  const key = `skinned_v1:${isFemale ? 'F' : 'M'}:${fullSleeves ? 'L' : 'S'}`;
  if (SKINNED_BODY_CACHE.has(key)) return SKINNED_BODY_CACHE.get(key);

  const out = { pos: [], uv: [], sIdx: [], sWgt: [], idx: [] };
  const shoulderX = isFemale ? 0.140 : 0.156;
  const hipX = isFemale ? 0.088 : 0.096;

  // ===============================================================
  // 1. CONTINUOUS PELVIS -> WAIST -> CHEST -> COLLARBONE -> NECK (u: 0..0.5, v: 0.5..1.0)
  // ===============================================================
  // Helper for chest pectoral / bust / scapular organic profile
  const torsoMod = (y) => (sinP, cosP) => {
    // Slightly fuller anterior ribcage/chest, contoured lower back arch
    if (y > 1.10 && y < 1.32 && cosP > 0.15) {
      const f = Math.sin(((y - 1.10) / 0.22) * Math.PI);
      const bustBoost = isFemale ? 0.15 : 0.07;
      return { mx: 1.0, mz: 1.0 + f * bustBoost * Math.pow(cosP, 1.3) };
    }
    return null;
  };

  // UV v coords map top-left quad cleanly: hips(0..0.07 pants), belt(0.075..0.12), shirt(0.125..0.77), collar(0.79), neck skin(0.82..0.99)
  const torsoRings = [
    { y: 0.785, rx: isFemale ? 0.142 : 0.140, rz: isFemale ? 0.106 : 0.104, cz: -0.004, uvT: 0.01, bones: [0, 1, 0, 0], weights: [0.65, 0.35, 0, 0] },
    { y: 0.845, rx: isFemale ? 0.146 : 0.144, rz: isFemale ? 0.109 : 0.107, cz: -0.004, uvT: 0.055, bones: [1, 0, 0, 0], weights: [0.75, 0.25, 0, 0] },
    { y: 0.880, rx: isFemale ? 0.140 : 0.143, rz: isFemale ? 0.106 : 0.106, cz: 0.000, uvT: 0.115, bones: [1, 0, 0, 0], weights: [0.92, 0.08, 0, 0] },
    { y: 0.960, rx: isFemale ? 0.122 : 0.132, rz: isFemale ? 0.094 : 0.100, cz: 0.005, uvT: 0.24, bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.050, rx: isFemale ? 0.112 : 0.130, rz: isFemale ? 0.092 : 0.102, cz: 0.007, uvT: 0.37, bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.160, rx: isFemale ? 0.136 : 0.150, rz: isFemale ? 0.104 : 0.112, cz: 0.008, uvT: 0.50, modFn: torsoMod(1.16), bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.260, rx: isFemale ? 0.142 : 0.160, rz: isFemale ? 0.105 : 0.114, cz: 0.006, uvT: 0.61, modFn: torsoMod(1.26), bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.335, rx: isFemale ? 0.134 : 0.152, rz: isFemale ? 0.096 : 0.106, cz: 0.004, uvT: 0.69, bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.385, rx: isFemale ? 0.092 : 0.102, rz: isFemale ? 0.074 : 0.080, cz: 0.006, uvT: 0.75, bones: [1, 0, 0, 0], weights: [1, 0, 0, 0] },
    { y: 1.412, rx: isFemale ? 0.062 : 0.068, rz: isFemale ? 0.059 : 0.064, cz: 0.010, uvT: 0.79, bones: [1, 2, 0, 0], weights: [0.92, 0.08, 0, 0] },
    { y: 1.430, rx: isFemale ? 0.054 : 0.058, rz: isFemale ? 0.053 : 0.057, cz: 0.011, uvT: 0.825, bones: [1, 2, 0, 0], weights: [0.80, 0.20, 0, 0] },
    { y: 1.470, rx: isFemale ? 0.049 : 0.054, rz: isFemale ? 0.050 : 0.054, cz: 0.012, uvT: 0.90, bones: [1, 2, 0, 0], weights: [0.55, 0.45, 0, 0] },
    { y: 1.535, rx: isFemale ? 0.047 : 0.051, rz: isFemale ? 0.048 : 0.052, cz: 0.013, uvT: 0.99, bones: [2, 1, 0, 0], weights: [0.78, 0.22, 0, 0] },
  ];
  appendSkinnedTube(out, torsoRings, 20, [0.02, 0.48], [0.505, 0.995], true, true);

  // If female, add subtle tapered kurti/tunic skirt flare hugging hips nicely down to mid-thigh
  if (isFemale) {
    const kurtiRings = [
      { y: 0.650, rx: 0.156, rz: 0.118, cz: -0.002, uvT: 0.01, bones: [0, 7, 9, 0], weights: [0.70, 0.15, 0.15, 0] },
      { y: 0.750, rx: 0.148, rz: 0.112, cz: -0.003, uvT: 0.30, bones: [0, 1, 0, 0], weights: [0.75, 0.25, 0, 0] },
      { y: 0.860, rx: 0.140, rz: 0.106, cz: -0.002, uvT: 0.95, bones: [1, 0, 0, 0], weights: [0.85, 0.15, 0, 0] },
    ];
    appendSkinnedTube(out, kurtiRings, 18, [0.02, 0.48], [0.39, 0.495], false, false);
  }

  // ===============================================================
  // 2. SEAMLESS LEFT & RIGHT ARMS + ELBOW SKIN WEIGHTING + PALM & FINGERS
  //    Left Arm uv u: 0.52..0.73 (has watch), Right Arm uv u: 0.77..0.98
  // ===============================================================
  const buildArmRings = (sideSign, armBone, elbowBone) => {
    const sx = sideSign * shoulderX;
    const armScale = isFemale ? 0.90 : 1.0;
    const slvPad = fullSleeves ? 1.02 : 1.0;
    const rList = [
      // Deltoid shoulder socket tucked inside torso trapezius/chest with torso-arm weight blend
      { y: 1.356, cx: sx - sideSign * 0.030, rx: 0.030 * armScale, rz: 0.032 * armScale, uvT: 0.99, bones: [1, armBone, 0, 0], weights: [0.65, 0.35, 0, 0] },
      { y: 1.335, cx: sx - sideSign * 0.008, rx: 0.041 * armScale, rz: 0.041 * armScale, uvT: 0.92, bones: [armBone, 1, 0, 0], weights: [0.70, 0.30, 0, 0] },
      { y: 1.300, cx: sx, rx: 0.044 * armScale * slvPad, rz: 0.043 * armScale * slvPad, uvT: 0.80, bones: [armBone, 1, 0, 0], weights: [0.92, 0.08, 0, 0] },
      // Sleeve cuff silhouette fold at y = 1.235..1.215 (when short sleeves)
      { y: 1.242, cx: sx, rx: 0.042 * armScale * slvPad, rz: 0.041 * armScale * slvPad, uvT: 0.69, bones: [armBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 1.226, cx: sx, rx: (fullSleeves ? 0.040 : 0.035) * armScale, rz: (fullSleeves ? 0.039 : 0.035) * armScale, uvT: 0.65, bones: [armBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      // Mid bicep -> seamless continuous elbow joint blend zone (NO crease, NO sphere!)
      { y: 1.175, cx: sx, rx: 0.0345 * armScale, rz: 0.0345 * armScale, uvT: 0.56, bones: [armBone, elbowBone, 0, 0], weights: [0.96, 0.04, 0, 0] },
      { y: 1.142, cx: sx, rx: 0.0320 * armScale, rz: 0.0325 * armScale, uvT: 0.49, bones: [armBone, elbowBone, 0, 0], weights: [0.76, 0.24, 0, 0] },
      { y: 1.118, cx: sx, rx: 0.0315 * armScale, rz: 0.0320 * armScale, uvT: 0.44, bones: [armBone, elbowBone, 0, 0], weights: [0.50, 0.50, 0, 0] },
      { y: 1.094, cx: sx, rx: 0.0330 * armScale, rz: 0.0335 * armScale, uvT: 0.39, bones: [elbowBone, armBone, 0, 0], weights: [0.78, 0.22, 0, 0] },
      // Forearm brachioradialis swell -> slender wrist -> wristwatch -> sculpted palm & fingers!
      { y: 1.045, cx: sx, rx: 0.0345 * armScale, rz: 0.0350 * armScale, uvT: 0.32, bones: [elbowBone, armBone, 0, 0], weights: [0.96, 0.04, 0, 0] },
      { y: 0.965, cx: sx, rx: 0.0260 * armScale, rz: 0.0265 * armScale, uvT: 0.23, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.908, cx: sx, rx: 0.0215 * armScale, rz: 0.0235 * armScale, uvT: 0.17, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      // Sculpted flattened human palm + tapered fingers tip
      { y: 0.875, cx: sx, rx: 0.0145 * armScale, rz: 0.0280 * armScale, cz: 0.004, uvT: 0.12, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.835, cx: sx - sideSign * 0.003, rx: 0.0110 * armScale, rz: 0.0250 * armScale, cz: 0.006, uvT: 0.06, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.802, cx: sx - sideSign * 0.005, rx: 0.0075 * armScale, rz: 0.0150 * armScale, cz: 0.007, uvT: 0.01, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    const uSpan = sideSign < 0 ? [0.52, 0.73] : [0.77, 0.98];
    appendSkinnedTube(out, rList, 14, uSpan, [0.505, 0.995], true, true);

    // Sculpted anatomical opposable thumb grafted gently on anterior palm
    const thX = sx - sideSign * 0.007;
    const thumbRings = [
      { y: 0.892, cx: thX, cz: 0.014, rx: 0.0075, rz: 0.0085, uvT: 0.10, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.866, cx: thX - sideSign * 0.002, cz: 0.026, rx: 0.0065, rz: 0.0070, uvT: 0.05, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.844, cx: thX - sideSign * 0.002, cz: 0.032, rx: 0.0045, rz: 0.0048, uvT: 0.01, bones: [elbowBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    appendSkinnedTube(out, thumbRings, 8, uSpan, [0.505, 0.565], true, true);
  };
  buildArmRings(-1, 3, 4);
  buildArmRings(1, 5, 6);

  // ===============================================================
  // 3. SEAMLESS LEFT & RIGHT LEGS + KNEE BLEND + DETAILED ANATOMIC SNEAKER
  //    Trousers uv u: 0.02..0.48, v: 0.02..0.48; Shoes uv u: 0.52..0.98, v: 0.02..0.48
  // ===============================================================
  const buildLegRings = (sideSign, legBone, kneeBone) => {
    const lx = sideSign * hipX;
    const lScale = isFemale ? 0.94 : 1.0;
    // Continuous leg from hip socket (0.86) down to ankle (0.095)
    const legRings = [
      { y: 0.855, cx: lx - sideSign * 0.012, rx: 0.068 * lScale, rz: 0.074 * lScale, uvT: 0.98, bones: [0, legBone, 0, 0], weights: [0.55, 0.45, 0, 0] },
      { y: 0.770, cx: lx, rx: 0.069 * lScale, rz: 0.072 * lScale, uvT: 0.88, bones: [legBone, 0, 0, 0], weights: [0.85, 0.15, 0, 0] },
      { y: 0.650, cx: lx, rx: 0.062 * lScale, rz: 0.064 * lScale, uvT: 0.72, bones: [legBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      // Seamless patella / knee joint blend zone (no pinch, no exposed gap!)
      { y: 0.505, cx: lx, rx: 0.050 * lScale, rz: 0.052 * lScale, uvT: 0.54, bones: [legBone, kneeBone, 0, 0], weights: [0.95, 0.05, 0, 0] },
      { y: 0.470, cx: lx, rx: 0.0475 * lScale, rz: 0.0500 * lScale, cz: 0.004, uvT: 0.49, bones: [legBone, kneeBone, 0, 0], weights: [0.74, 0.26, 0, 0] },
      { y: 0.445, cx: lx, rx: 0.0470 * lScale, rz: 0.0495 * lScale, cz: 0.005, uvT: 0.45, bones: [legBone, kneeBone, 0, 0], weights: [0.46, 0.54, 0, 0] },
      { y: 0.420, cx: lx, rx: 0.0485 * lScale, rz: 0.0505 * lScale, uvT: 0.41, bones: [kneeBone, legBone, 0, 0], weights: [0.78, 0.22, 0, 0] },
      // Contoured calf muscle belly -> slim ankle
      { y: 0.345, cx: lx, rx: 0.052 * lScale, rz: 0.054 * lScale, cz: -0.004, uvT: 0.32, bones: [kneeBone, legBone, 0, 0], weights: [0.96, 0.04, 0, 0] },
      { y: 0.220, cx: lx, rx: 0.040 * lScale, rz: 0.042 * lScale, uvT: 0.18, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.112, cx: lx, rx: 0.034 * lScale, rz: 0.037 * lScale, uvT: 0.06, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.075, cx: lx, rx: 0.033 * lScale, rz: 0.036 * lScale, uvT: 0.01, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    appendSkinnedTube(out, legRings, 14, [0.02, 0.48], [0.005, 0.495], true, true);

    // Anatomically Contoured Sneaker / Shoe Last (flush rubber outsole at y=0.000, sloped vamp, rounded toe box)
    const shoeRings = [
      { y: 0.000, cx: lx, cz: 0.046, rx: 0.045, rz: 0.106, uvT: 0.02, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.022, cx: lx, cz: 0.045, rx: 0.046, rz: 0.105, uvT: 0.18, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.042, cx: lx, cz: 0.036, rx: 0.043, rz: 0.094, uvT: 0.42, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.066, cx: lx, cz: 0.018, rx: 0.040, rz: 0.070, uvT: 0.72, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
      { y: 0.088, cx: lx, cz: 0.004, rx: 0.038, rz: 0.046, uvT: 0.96, bones: [kneeBone, 0, 0, 0], weights: [1, 0, 0, 0] },
    ];
    appendSkinnedTube(out, shoeRings, 14, [0.52, 0.98], [0.005, 0.485], true, true);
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
  geo.computeBoundingSphere();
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
    const vy = pos.getY(i); // +length/2 root -> -length/2 tip
    const tTip = 0.5 - vy / length; // 0 at root -> 1 at tip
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
 * Builds sculpted skin ears + fitted hair root cap + layered alpha-cutout hair strand cards!
 */
export function getHeadHairAndEars(presetKey, p) {
  const isFemale = p.gender === 'female';
  const earKey = `${p.skin}:${isFemale ? 'F' : 'M'}`;
  let earGeo = EAR_GEO_CACHE.get(earKey);
  if (!earGeo) {
    const tmpCol = new THREE.Color().setHex(p.skin);
    const ears = [];
    for (const sx of [-1, 1]) {
      const eg = new THREE.SphereGeometry(0.0195, 10, 8);
      const nonIdx = eg.index ? eg.toNonIndexed() : eg.clone();
      nonIdx.scale(0.32, 1.16, 0.72);
      nonIdx.rotateY(sx * 0.22);
      nonIdx.translate(sx * (isFemale ? 0.084 : 0.088), -0.008, -0.006);
      const cnt = nonIdx.getAttribute('position').count;
      const cols = new Float32Array(cnt * 3);
      for (let k = 0; k < cnt; k++) {
        cols[k * 3] = tmpCol.r;
        cols[k * 3 + 1] = tmpCol.g;
        cols[k * 3 + 2] = tmpCol.b;
      }
      nonIdx.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      if (!nonIdx.getAttribute('uv')) nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(cnt * 2), 2));
      ears.push(nonIdx);
      eg.dispose();
    }
    earGeo = mergeGeometries(ears, false);
    for (const e of ears) e.dispose();
    EAR_GEO_CACHE.set(earKey, earGeo);
  }

  const hairKey = `hair_v2:${presetKey}:${isFemale ? 'F' : 'M'}`;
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

    // Fitted skull hair crown base (never blocks forehead eyes/brows)
    pushCap(new THREE.SphereGeometry(0.1095, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.50), isFemale ? 0.85 : 0.88, 1.02, 1.05, -0.04, 0, 0, 0, 0.030, -0.014);
    pushCap(new THREE.SphereGeometry(0.100, 12, 8), isFemale ? 0.84 : 0.87, 0.90, 0.84, 0, 0, 0, 0, 0.006, -0.034);

    if (isFemale) {
      // Sleek parted crown + face-framing wispy cheek strands + lush cascading layered back locks!
      pushCap(new THREE.SphereGeometry(0.068, 10, 7), 1.06, 0.36, 1.04, 0, 0, 0, 0, 0.096, 0.002);
      for (const sx of [-1, 1]) {
        // Cheek-framing hair strand ribbons hugging temples & jawline smoothly
        pushStrand(makeHairRibbon(0.052, 0.22, 0.014, sx * 0.008, -0.010, sx * 0.072, -0.005, 0.022, 0.06, sx * 1.15, 0));
        pushStrand(makeHairRibbon(0.048, 0.26, 0.010, sx * 0.010, -0.014, sx * 0.066, -0.035, -0.024, 0.12, sx * 0.65, 0));
      }
      // Lush back flowing multi-layered wavy strand curtains
      for (let i = -2; i <= 2; i++) {
        const ax = i * 0.024;
        const az = -0.092 + Math.abs(i) * 0.005;
        pushStrand(makeHairRibbon(0.062, 0.30, -0.014, i * 0.005, -0.018, ax, -0.078, az, 0.14, i * 0.18, 0));
        pushStrand(makeHairRibbon(0.056, 0.24, -0.010, -i * 0.004, -0.014, ax * 0.9, -0.030, az - 0.010, 0.10, i * 0.14, 0));
      }
    } else {
      // Handsome contoured crown + feathered side-swept fringe strand cards + tight sideburns & nape taper
      pushCap(new THREE.SphereGeometry(0.072, 12, 8), 1.04, 0.38, 1.10, -0.03, 0, 0, 0, 0.098, 0.004);
      pushStrand(makeHairRibbon(0.070, 0.088, 0.010, 0.012, 0.006, 0.016, 0.096, 0.052, -0.62, 0.12, -0.22));
      pushStrand(makeHairRibbon(0.062, 0.082, 0.008, 0.010, 0.006, -0.022, 0.092, 0.050, -0.58, -0.22, 0.20));
      pushStrand(makeHairRibbon(0.076, 0.095, 0.012, 0.008, -0.006, 0.0, 0.112, 0.012, -1.24, 0.0, -0.10));
      for (const sx of [-1, 1]) {
        pushStrand(makeHairRibbon(0.048, 0.098, 0.004, 0, -0.004, sx * 0.076, 0.030, -0.016, 0.04, sx * 1.48, 0));
      }
      for (let i = -1; i <= 1; i++) {
        pushStrand(makeHairRibbon(0.060, 0.110, -0.008, 0, -0.008, i * 0.028, 0.008, -0.088, 0.12, i * 0.28, 0));
      }
    }

    const capGeo = mergeGeometries(capParts, false);
    const strandGeo = mergeGeometries(strandParts, false);
    for (const g of capParts) g.dispose();
    for (const g of strandParts) g.dispose();

    // Accessories geometry (hats / glasses / chef cap) built cleanly using vertexColors mesh
    let accGeo = null;
    if (p.hat || p.chefCap || p.headphones || p.sunglasses) {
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
        addAcc(new THREE.CylinderGeometry(0.106, 0.098, 0.072, 12), 0x3b3528, 0.116, 0);
        addAcc(new THREE.CylinderGeometry(0.114, 0.114, 0.014, 12, 1, false, -Math.PI * 0.4, Math.PI * 0.8), 0x161618, 0.082, 0.028);
      } else if (p.chefCap) {
        addAcc(new THREE.CylinderGeometry(0.096, 0.088, 0.11, 12), 0xf4f5f7, 0.128, 0);
      }
      if (p.headphones) {
        addAcc(new THREE.TorusGeometry(0.112, 0.013, 6, 14, Math.PI), 0x161820, 0.026, -0.01);
      }
      if (p.sunglasses) {
        addAcc(new THREE.BoxGeometry(0.044, 0.024, 0.010), 0x0b0e16, 0.016, 0.106, -0.032);
        addAcc(new THREE.BoxGeometry(0.044, 0.024, 0.010), 0x0b0e16, 0.016, 0.106, 0.032);
        addAcc(new THREE.BoxGeometry(0.024, 0.005, 0.008), 0x222630, 0.022, 0.107, 0);
      }
      accGeo = mergeGeometries(accMeshes, false);
      for (const a of accMeshes) a.dispose();
    }

    hairData = { capGeo, strandGeo, accGeo };
    HAIR_GEO_CACHE.set(hairKey, hairData);
  }

  return { earGeo, ...hairData };
}
