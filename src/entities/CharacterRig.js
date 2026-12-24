import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SHARED_BAKED_SKIN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.64, metalness: 0.04 });
const SHARED_BAKED_CLOTH_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.80, metalness: 0.06 });
const SHARED_MOUTH_MAT = new THREE.MeshStandardMaterial({ color: 0x8c4743, roughness: 0.55 });
const SHARED_CUP_MAT = new THREE.MeshStandardMaterial({ color: 0x111520, emissive: 0x00d8ff, emissiveIntensity: 0.8, roughness: 0.25 });
const HAIR_MAT_CACHE = new Map();
const PANTS_MAT_CACHE = new Map();
function getHairMat(hex) {
  let m = HAIR_MAT_CACHE.get(hex);
  if (!m) { m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.68, metalness: 0.12 }); HAIR_MAT_CACHE.set(hex, m); }
  return m;
}
function getPantsMat(hexStr) {
  let m = PANTS_MAT_CACHE.get(hexStr);
  if (!m) { m = new THREE.MeshStandardMaterial({ map: makeDenimTex(hexStr), roughness: 0.84, metalness: 0.04 }); PANTS_MAT_CACHE.set(hexStr, m); }
  return m;
}
const SHARED_CONTACT_GEO = new THREE.PlaneGeometry(0.85, 0.85);
SHARED_CONTACT_GEO.rotateX(-Math.PI / 2);
const SHARED_SCUBA_TANK_MAT = new THREE.MeshStandardMaterial({ color: 0xe6b82e, roughness: 0.35, metalness: 0.55 });
const SHARED_SCUBA_STRAP_MAT = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.8 });
const SHARED_MASK_FRAME_MAT = new THREE.MeshStandardMaterial({ color: 0x1b232b, roughness: 0.5 });
const SHARED_MASK_LENS_MAT = new THREE.MeshStandardMaterial({ color: 0x4fd1ff, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.72 });
const BAKED_GEO_CACHE = new Map();
const CAPSULE_GEO_CACHE = new Map();
function getCachedBake(key, buildFn) {
  let g = BAKED_GEO_CACHE.get(key);
  if (!g) {
    g = buildFn();
    BAKED_GEO_CACHE.set(key, g);
  }
  return g;
}
function getCachedCapsule(r, l, cap, rad) {
  const k = `${r}:${l}:${cap}:${rad}`;
  let g = CAPSULE_GEO_CACHE.get(k);
  if (!g) {
    g = new THREE.CapsuleGeometry(r, l, cap, rad);
    CAPSULE_GEO_CACHE.set(k, g);
  }
  return g;
}

function bakeRigParts(parts) {
  const geos = [];
  const tmpCol = new THREE.Color();
  for (let i = 0; i < parts.length; i++) {
    const { geo, hex, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, disposeGeo = true } = parts[i];
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (g.getAttribute('uv')) g.deleteAttribute('uv');
    if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    if (x || y || z) g.translate(x, y, z);
    const pos = g.getAttribute('position');
    const colors = new Float32Array(pos.count * 3);
    tmpCol.setHex(hex);
    for (let k = 0; k < pos.count; k++) {
      colors[k * 3] = tmpCol.r;
      colors[k * 3 + 1] = tmpCol.g;
      colors[k * 3 + 2] = tmpCol.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geos.push(g);
    if (disposeGeo) geo.dispose();
  }
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  return merged;
}

function createLabelSprite(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#f4f6f8';
  ctx.fillText(text, 128, 24);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.3, 1);
  sprite.userData.noSSAO = true;
  return sprite;
}

function makeFabricBump() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const v = (x + y) % 4 === 0 ? 156 : 104;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  return tex;
}

const DENIM_TEX_CACHE = new Map();
function makeDenimTex(baseHex) {
  if (DENIM_TEX_CACHE.has(baseHex)) return DENIM_TEX_CACHE.get(baseHex);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  DENIM_TEX_CACHE.set(baseHex, tex);
  return tex;
}

function makeContactShadowTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.52)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const SHARED_FABRIC_BUMP = makeFabricBump();
const SHARED_SHADOW_TEX = makeContactShadowTex();

export const CHARACTER_PRESETS = {
  jeet: {
    skin: 0xc58c64,
    hair: 0x161413,
    shirt: 0x26323e,
    pants: '#222b38',
    shoes: 0x1d1e22,
    gender: 'male',
    scale: 1.0,
  },
  riya: {
    skin: 0xd29c77,
    hair: 0x171210,
    shirt: 0x822836,
    pants: '#202632',
    shoes: 0x29211f,
    gender: 'female',
    scale: 0.95,
  },
  police: {
    skin: 0xb9825c,
    hair: 0x22201f,
    shirt: 0xa68f63,
    pants: '#7d6b47',
    shoes: 0x161618,
    gender: 'male',
    hat: true,
    scale: 1.02,
  },
  fruit_papa: {
    skin: 0xb57f59,
    hair: 0x45413e,
    shirt: 0xc2b699,
    pants: '#35373d',
    shoes: 0x241e1a,
    gender: 'male',
    scale: 0.99,
  },
  maa: {
    skin: 0xc7926c,
    hair: 0x221d1b,
    shirt: 0x8c3b4a,
    pants: '#752e3b',
    shoes: 0x2b221e,
    gender: 'female',
    scale: 0.94,
  },
  chota_bhai: {
    skin: 0xc8936e,
    hair: 0x1a1817,
    shirt: 0x3a6180,
    pants: '#292e38',
    shoes: 0x222222,
    gender: 'male',
    scale: 0.78,
  },
  didi: {
    skin: 0xcf9b76,
    hair: 0x1a1514,
    shirt: 0x355d52,
    pants: '#282d34',
    shoes: 0x28211f,
    gender: 'female',
    scale: 0.96,
  },
  badi_didi: {
    skin: 0xcc9772,
    hair: 0x1c1715,
    shirt: 0x5c4268,
    pants: '#2b2734',
    shoes: 0x26201e,
    gender: 'female',
    scale: 0.97,
  },
  student: {
    skin: 0xc08b65,
    hair: 0x1b1918,
    shirt: 0xc9d1da,
    pants: '#232b38',
    shoes: 0x1a1a1c,
    gender: 'male',
    scale: 0.98,
  },
  principal: {
    skin: 0xb88460,
    hair: 0x5c5b59,
    shirt: 0x1e2c42,
    pants: '#1a202b',
    shoes: 0x121214,
    gender: 'male',
    tie: 0x992424,
    scale: 1.03,
  },
  canteen_staff: {
    skin: 0xb6805b,
    hair: 0x262423,
    shirt: 0xf0eadc,
    pants: '#2e333a',
    shoes: 0x1c1c1e,
    gender: 'male',
    apron: 0x8f2d22,
    chefCap: true,
    scale: 0.99,
  },
  peon: {
    skin: 0xb37c57,
    hair: 0x52504e,
    shirt: 0x948766,
    pants: '#574e3b',
    shoes: 0x1c1a18,
    gender: 'male',
    scale: 0.98,
  },
  pilot: {
    skin: 0xc28a63,
    hair: 0x1e1c1b,
    shirt: 0xf4f6f8,
    pants: '#131d2d',
    shoes: 0x141518,
    gender: 'male',
    hat: true,
    tie: 0x13264a,
    scale: 1.02,
  },
  air_crew: {
    skin: 0xd09974,
    hair: 0x1b1513,
    shirt: 0x173a72,
    pants: '#17294a',
    shoes: 0x19181c,
    gender: 'female',
    scale: 0.96,
  },
  airport_agent: {
    skin: 0xc58c64,
    hair: 0x221f1d,
    shirt: 0x1e4c8a,
    pants: '#1c2432',
    shoes: 0x151518,
    gender: 'female',
    scale: 0.95,
  },
  airport_security: {
    skin: 0xb6805a,
    hair: 0x1a1817,
    shirt: 0x4b535e,
    pants: '#222831',
    shoes: 0x121316,
    gender: 'male',
    hat: true,
    scale: 1.03,
  },
  pujari: {
    skin: 0xc28a62,
    hair: 0x2b2623,
    shirt: 0xd96818,
    pants: '#f2ece0',
    shoes: 0x8a5e32,
    gender: 'male',
    aartiPlate: true,
    scale: 1.0,
  },
  bhakt_m: {
    skin: 0xbe8862,
    hair: 0x1c1a18,
    shirt: 0xe8a838,
    pants: '#f0ece3',
    shoes: 0x3b2a1e,
    gender: 'male',
    scale: 0.99,
  },
  bhakt_f: {
    skin: 0xcf9a74,
    hair: 0x191412,
    shirt: 0xc94228,
    pants: '#d98a2b',
    shoes: 0x3d241d,
    gender: 'female',
    scale: 0.95,
  },
  beggar_1: {
    skin: 0xa97652,
    hair: 0x2c2723,
    shirt: 0x6e6051,
    pants: '#3a342e',
    shoes: 0x302923,
    gender: 'male',
    scale: 0.96,
  },
  beggar_2: {
    skin: 0xb17d57,
    hair: 0x3b3530,
    shirt: 0x5c5749,
    pants: '#32302b',
    shoes: 0x2a241f,
    gender: 'male',
    scale: 0.95,
  },
  dj_pro: {
    skin: 0xc48b63,
    hair: 0x15141a,
    shirt: 0x1b1433,
    pants: '#161822',
    shoes: 0x101218,
    gender: 'male',
    headphones: true,
    sunglasses: true,
    scale: 1.03,
  },
  bartender: {
    skin: 0xb8815c,
    hair: 0x1e1a18,
    shirt: 0x17181f,
    pants: '#14151c',
    shoes: 0x101014,
    gender: 'male',
    tie: 0xb8183b,
    scale: 1.0,
  },
  bouncer: {
    skin: 0xad7854,
    hair: 0x141416,
    shirt: 0x121318,
    pants: '#101116',
    shoes: 0x0e0f12,
    gender: 'male',
    sunglasses: true,
    scale: 1.09,
  },
  club_m1: {
    skin: 0xc28a62,
    hair: 0x1a1716,
    shirt: 0x8f163b,
    pants: '#181a24',
    shoes: 0x121216,
    gender: 'male',
    sunglasses: true,
    scale: 0.99,
  },
  club_m2: {
    skin: 0xb6805a,
    hair: 0x201c1a,
    shirt: 0x164a8a,
    pants: '#191d28',
    shoes: 0x141418,
    gender: 'male',
    scale: 1.0,
  },
  club_m3: {
    skin: 0xcb946e,
    hair: 0x151314,
    shirt: 0x56237a,
    pants: '#15161e',
    shoes: 0x111216,
    gender: 'male',
    scale: 0.98,
  },
  club_f1: {
    skin: 0xd19b75,
    hair: 0x181312,
    shirt: 0xb81d78,
    pants: '#281528',
    shoes: 0x1b111a,
    gender: 'female',
    scale: 0.95,
  },
  club_f2: {
    skin: 0xc9926c,
    hair: 0x1c1614,
    shirt: 0x147a74,
    pants: '#162426',
    shoes: 0x16141a,
    gender: 'female',
    scale: 0.96,
  },
  club_f3: {
    skin: 0xd4a07a,
    hair: 0x171211,
    shirt: 0xc97b1e,
    pants: '#241815',
    shoes: 0x1c1412,
    gender: 'female',
    scale: 0.95,
  },
};

export class CharacterRig {
  constructor(presetKey = 'jeet', labelText = '', isLocalPlayer = false) {
    const p = CHARACTER_PRESETS[presetKey] || CHARACTER_PRESETS.jeet;
    this.preset = p;
    this.group = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.group.add(this.bodyPivot);

    const hairMat = getHairMat(p.hair);
    const pantsMat = getPantsMat(p.pants);
    const isClubCrowd = presetKey.startsWith('club_');
    const isHero = isLocalPlayer || presetKey === 'jeet' || presetKey === 'riya';
    const latheSeg = isHero ? 14 : 9;
    const cylSeg = isHero ? 12 : 8;
    const capSeg = isHero ? 4 : 2;
    const radSeg = isHero ? 8 : 6;

    // Grounded Contact Shadow
    const contactShadow = new THREE.Mesh(
      SHARED_CONTACT_GEO,
      new THREE.MeshBasicMaterial({ map: SHARED_SHADOW_TEX, transparent: true, depthWrite: false })
    );
    contactShadow.position.y = 0.025;
    contactShadow.userData.noSSAO = true;
    this.group.add(contactShadow);

    // 1. Baked Single-Mesh Anatomical Torso + Tailored Shirt Collar, Lapels, Pocket, Belt, Buckle, Tie/Apron
    const isFemale = p.gender === 'female';
    const torsoPts = isFemale
      ? [
          new THREE.Vector2(0.0, -0.32),
          new THREE.Vector2(0.16, -0.30),
          new THREE.Vector2(0.15, -0.14),
          new THREE.Vector2(0.12, 0.02),
          new THREE.Vector2(0.15, 0.18),
          new THREE.Vector2(0.17, 0.27),
          new THREE.Vector2(0.06, 0.31),
          new THREE.Vector2(0.0, 0.32),
        ]
      : [
          new THREE.Vector2(0.0, -0.30),
          new THREE.Vector2(0.16, -0.28),
          new THREE.Vector2(0.155, -0.05),
          new THREE.Vector2(0.175, 0.12),
          new THREE.Vector2(0.20, 0.26),
          new THREE.Vector2(0.07, 0.31),
          new THREE.Vector2(0.0, 0.32),
        ];

    const torsoGeo = getCachedBake(`${presetKey}:${isHero ? 1 : 0}:torso`, () => {
      const torsoParts = [
        { geo: new THREE.LatheGeometry(torsoPts, latheSeg), hex: p.shirt, sx: 1.18, sy: 1.0, sz: 0.72 },
        { geo: new THREE.CylinderGeometry(0.055, 0.062, 0.14, isHero ? 10 : 8), hex: p.skin, y: 0.34 },
        { geo: new THREE.TorusGeometry(0.072, 0.016, isHero ? 6 : 4, cylSeg), hex: 0xe6eaf0, rx: Math.PI / 2, y: 0.285, z: 0.01 },
        { geo: new THREE.BoxGeometry(0.038, 0.09, 0.02), hex: p.shirt, x: -0.055, y: 0.225, z: 0.125, rz: 0.26 },
        { geo: new THREE.BoxGeometry(0.038, 0.09, 0.02), hex: p.shirt, x: 0.055, y: 0.225, z: 0.125, rz: -0.26 },
        { geo: new THREE.BoxGeometry(0.064, 0.072, 0.014), hex: p.shirt, x: 0.095, y: 0.11, z: 0.132 },
        { geo: new THREE.CylinderGeometry(0.162, 0.162, 0.045, cylSeg), hex: 0x1a1614, sx: 1.18, sy: 1.0, sz: 0.74, y: -0.25 },
        { geo: new THREE.BoxGeometry(0.056, 0.048, 0.025), hex: 0xd0d7de, y: -0.25, z: 0.12 },
      ];
      if (isFemale) {
        torsoParts.push({ geo: new THREE.CylinderGeometry(0.155, 0.195, 0.26, cylSeg), hex: p.shirt, sx: 1.12, sy: 1.0, sz: 0.76, y: -0.36 });
      }
      if (p.tie) {
        torsoParts.push({ geo: new THREE.ConeGeometry(0.026, 0.24, 4), hex: p.tie, rz: Math.PI, y: 0.13, z: 0.135 });
      }
      if (p.apron) {
        torsoParts.push({ geo: new THREE.BoxGeometry(0.28, 0.46, 0.04), hex: p.apron, y: 0.01, z: 0.132 });
      }
      return bakeRigParts(torsoParts);
    });
    this.torso = new THREE.Mesh(torsoGeo, SHARED_BAKED_CLOTH_MAT);
    this.torso.position.y = 1.12;
    this.torso.castShadow = isLocalPlayer;
    this.torso.receiveShadow = true;
    this.bodyPivot.add(this.torso);

    // 2. Baked Single-Mesh Sculpted Head + Eyes/Glints + Hair + Hat/Cap/Shades (+ dynamic mouth & brows for mood!)
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.48, 0.01);
    this.torso.add(this.headGroup);

    const headGeo = getCachedBake(`${presetKey}:${isHero ? 1 : 0}:head`, () => {
      const headParts = [
        { geo: new THREE.SphereGeometry(0.118, isHero ? 16 : 10, isHero ? 12 : 8), hex: p.skin, sx: 0.9, sy: 1.08, sz: 0.98 },
        { geo: new THREE.SphereGeometry(0.088, isHero ? 12 : 8, isHero ? 10 : 6), hex: p.skin, sx: 0.9, sy: 0.85, sz: 0.95, y: -0.045, z: 0.02 },
        { geo: new THREE.BoxGeometry(0.015, 0.036, 0.016), hex: p.skin, y: 0.008, z: 0.112 },
        { geo: new THREE.ConeGeometry(0.016, 0.044, isHero ? 8 : 5), hex: p.skin, rx: Math.PI * 0.42, y: -0.01, z: 0.118 },
        { geo: new THREE.SphereGeometry(0.024, isHero ? 8 : 6, isHero ? 6 : 5), hex: p.skin, sx: 0.5, sy: 1.1, sz: 0.8, x: -0.108, y: -0.005, z: -0.005 },
        { geo: new THREE.SphereGeometry(0.024, isHero ? 8 : 6, isHero ? 6 : 5), hex: p.skin, sx: 0.5, sy: 1.1, sz: 0.8, x: 0.108, y: -0.005, z: -0.005 },
        { geo: new THREE.SphereGeometry(0.124, isHero ? 14 : 10, isHero ? 10 : 7, 0, Math.PI * 2, 0, Math.PI * 0.48), hex: p.hair, sx: 0.92, sy: 1.04, sz: 1.0, rx: 0.24, y: 0.024, z: -0.012 },
      ];
      for (const sx of [-1, 1]) {
        headParts.push(
          { geo: new THREE.SphereGeometry(0.016, isHero ? 8 : 6, isHero ? 6 : 5), hex: 0xf0ece8, sx: 1.22, sy: 0.72, sz: 0.5, x: sx * 0.04, y: 0.018, z: 0.103 },
          { geo: new THREE.SphereGeometry(0.009, isHero ? 6 : 5, isHero ? 6 : 4), hex: 0x221812, x: sx * 0.04, y: 0.018, z: 0.11 }
        );
        if (isHero) {
          headParts.push({ geo: new THREE.SphereGeometry(0.003, 5, 5), hex: 0xffffff, x: sx * 0.043, y: 0.021, z: 0.116 });
        }
      }
      if (isFemale) {
        headParts.push(
          { geo: new THREE.CapsuleGeometry(0.068, 0.22, capSeg, isHero ? 10 : 7), hex: p.hair, rx: 0.2, y: -0.12, z: -0.095 },
          { geo: new THREE.CapsuleGeometry(0.032, 0.08, capSeg, isHero ? 6 : 5), hex: p.hair, rx: 0.3, rz: -0.32, x: -0.072, y: 0.045, z: 0.062 },
          { geo: new THREE.CapsuleGeometry(0.032, 0.08, capSeg, isHero ? 6 : 5), hex: p.hair, rx: 0.3, rz: 0.32, x: 0.072, y: 0.045, z: 0.062 }
        );
      } else {
        headParts.push(
          { geo: new THREE.SphereGeometry(0.086, isHero ? 12 : 8, isHero ? 8 : 6), hex: p.hair, sx: 1.12, sy: 0.54, sz: 1.12, y: 0.104, z: 0.014 },
          { geo: new THREE.CapsuleGeometry(0.024, 0.064, capSeg, isHero ? 6 : 5), hex: p.hair, sx: 0.85, sy: 1.0, sz: 0.72, rz: Math.PI / 2, y: 0.104, z: 0.056 },
          { geo: new THREE.BoxGeometry(0.014, 0.048, 0.022), hex: p.hair, x: -0.104, y: 0.022, z: 0.022 },
          { geo: new THREE.BoxGeometry(0.014, 0.048, 0.022), hex: p.hair, x: 0.104, y: 0.022, z: 0.022 }
        );
      }
      if (p.hat) {
        headParts.push(
          { geo: new THREE.CylinderGeometry(0.12, 0.11, 0.08, cylSeg), hex: 0x3b3528, y: 0.12 },
          { geo: new THREE.CylinderGeometry(0.125, 0.125, 0.016, isHero ? 10 : 8, 1, false, -Math.PI * 0.4, Math.PI * 0.8), hex: 0x161618, y: 0.085, z: 0.03 }
        );
      } else if (p.chefCap) {
        headParts.push({ geo: new THREE.CylinderGeometry(0.105, 0.095, 0.12, cylSeg), hex: 0xf4f5f7, y: 0.135 });
      }
      if (p.headphones) {
        headParts.push({ geo: new THREE.TorusGeometry(0.126, 0.015, isHero ? 6 : 4, isHero ? 14 : 10, Math.PI), hex: 0x161820, y: 0.03, z: -0.01 });
      }
      if (p.sunglasses) {
        headParts.push({ geo: new THREE.BoxGeometry(0.145, 0.028, 0.024), hex: 0x0d1018, y: 0.018, z: 0.114 });
      }
      if (isClubCrowd) {
        headParts.push(
          { geo: new THREE.BoxGeometry(0.036, 0.008, 0.012), hex: p.hair, x: -0.04, y: 0.04, z: 0.105 },
          { geo: new THREE.BoxGeometry(0.036, 0.008, 0.012), hex: p.hair, x: 0.04, y: 0.04, z: 0.105 },
          { geo: new THREE.BoxGeometry(0.046, 0.011, 0.014), hex: 0x8c4743, y: -0.049, z: 0.098 }
        );
      }
      return bakeRigParts(headParts);
    });
    if (p.headphones) {
      for (const sx of [-1, 1]) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.03, isHero ? 10 : 8), SHARED_CUP_MAT);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(sx * 0.122, 0.015, -0.01);
        this.headGroup.add(cup);
      }
    }

    const headMesh = new THREE.Mesh(headGeo, SHARED_BAKED_SKIN_MAT);
    this.headGroup.add(headMesh);

    this.brows = [];
    this.mouthMesh = null;
    if (!isClubCrowd) {
      for (const sx of [-1, 1]) {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.012), hairMat);
        brow.position.set(sx * 0.04, 0.04, 0.105);
        this.brows.push({ mesh: brow, sx });
        this.headGroup.add(brow);
      }
      this.mouthMesh = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.009, 0.014), SHARED_MOUTH_MAT);
      this.mouthMesh.position.set(0, -0.052, 0.098);
      this.headGroup.add(this.mouthMesh);
    }
    this.currentMood = 'neutral';

    // 3. Articulated Arms (1 Baked Mesh for Upper Shoulder+Sleeve, 1 Baked Mesh for Forearm+Hand+Thumb+Watch)
    const buildArm = (xOffset) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.24, 0);
      this.torso.add(pivot);

      const sideTag = xOffset < 0 ? 'L' : 'R';
      const upperMesh = new THREE.Mesh(
        getCachedBake(`${p.shirt}:${isHero ? 1 : 0}:au`, () =>
          bakeRigParts([
            { geo: new THREE.SphereGeometry(0.062, isHero ? 10 : 7, isHero ? 8 : 6), hex: p.shirt },
            { geo: new THREE.CapsuleGeometry(0.052, 0.16, capSeg, radSeg), hex: p.shirt, y: -0.11 },
          ])
        ),
        SHARED_BAKED_CLOTH_MAT
      );
      pivot.add(upperMesh);

      const elbowPivot = new THREE.Group();
      elbowPivot.position.y = -0.22;
      pivot.add(elbowPivot);

      const lowerGeo = getCachedBake(`${p.skin}:${p.hat ? 1 : 0}:${isHero ? 1 : 0}:al:${sideTag}`, () => {
        const lowerParts = [
          { geo: new THREE.CapsuleGeometry(0.042, 0.19, capSeg, radSeg), hex: p.skin, y: -0.11 },
          { geo: new THREE.SphereGeometry(0.044, isHero ? 8 : 6, isHero ? 8 : 5), hex: p.skin, sx: 0.85, sy: 1.25, sz: 0.72, y: -0.25 },
          { geo: new THREE.CapsuleGeometry(0.012, 0.022, capSeg, isHero ? 6 : 5), hex: p.skin, x: xOffset < 0 ? 0.032 : -0.032, y: -0.245, z: 0.022, rz: xOffset < 0 ? -0.45 : 0.45 },
        ];
        if (xOffset < 0 && !p.hat) {
          lowerParts.push({ geo: new THREE.CylinderGeometry(0.046, 0.046, 0.024, isHero ? 10 : 7), hex: 0x22262d, y: -0.20 });
        }
        return bakeRigParts(lowerParts);
      });
      const lowerMesh = new THREE.Mesh(lowerGeo, SHARED_BAKED_SKIN_MAT);
      elbowPivot.add(lowerMesh);

      return { pivot, elbowPivot };
    };
    const leftArmBuilt = buildArm(-0.23);
    const rightArmBuilt = buildArm(0.23);
    this.leftArmPivot = leftArmBuilt.pivot;
    this.leftElbowPivot = leftArmBuilt.elbowPivot;
    this.rightArmPivot = rightArmBuilt.pivot;
    this.rightElbowPivot = rightArmBuilt.elbowPivot;

    if (p.aartiPlate) {
      const aartiGroup = new THREE.Group();
      aartiGroup.position.set(0, -0.26, 0.14);
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b647, roughness: 0.25, metalness: 0.85 });
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.024, 14), brassMat);
      const diyaBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.024, 0.026, 10), brassMat);
      diyaBowl.position.set(0, 0.022, 0.02);
      this.aartiFlameMat = new THREE.MeshStandardMaterial({
        color: 0xffd26a,
        emissive: 0xff8c1a,
        emissiveIntensity: 3.0,
        roughness: 0.2,
      });
      this.aartiFlame = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 8), this.aartiFlameMat);
      this.aartiFlame.position.set(0, 0.068, 0.02);
      aartiGroup.add(plate, diyaBowl, this.aartiFlame);
      this.rightElbowPivot.add(aartiGroup);
      this.aartiGroup = aartiGroup;
    }

    // 4. Articulated Legs (Denim Textured Thigh/Calf + 1 Baked Sneaker Mesh per Foot!)
    const shadowMeshes = [this.torso];
    const buildLeg = (xOffset) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.82, 0);
      this.bodyPivot.add(pivot);

      const thigh = new THREE.Mesh(getCachedCapsule(0.072, 0.28, capSeg, radSeg), pantsMat);
      thigh.position.y = -0.19;
      thigh.castShadow = isLocalPlayer;
      pivot.add(thigh);
      shadowMeshes.push(thigh);

      const kneePivot = new THREE.Group();
      kneePivot.position.y = -0.37;
      pivot.add(kneePivot);

      if (isClubCrowd) {
        const pantsHex = parseInt(String(p.pants).replace('#', ''), 16) || 0x202632;
        const legMerged = new THREE.Mesh(
          getCachedBake(`${presetKey}:${isHero ? 1 : 0}:legm`, () =>
            bakeRigParts([
              { geo: new THREE.CapsuleGeometry(0.058, 0.29, capSeg, radSeg), hex: pantsHex, y: -0.15 },
              { geo: new THREE.CapsuleGeometry(0.054, 0.11, capSeg, radSeg), hex: p.shoes, rx: Math.PI / 2, y: -0.37, z: 0.04 },
              { geo: new THREE.BoxGeometry(0.11, 0.032, 0.22), hex: 0xd4d7db, y: -0.415, z: 0.04 },
              { geo: new THREE.CapsuleGeometry(0.048, 0.04, capSeg, isHero ? 6 : 5), hex: 0xd4d7db, rx: Math.PI / 2, y: -0.375, z: 0.11 },
            ])
          ),
          SHARED_BAKED_CLOTH_MAT
        );
        kneePivot.add(legMerged);
      } else {
        const calf = new THREE.Mesh(getCachedCapsule(0.058, 0.29, capSeg, radSeg), pantsMat);
        calf.position.y = -0.15;
        kneePivot.add(calf);

        const shoeMesh = new THREE.Mesh(
          getCachedBake(`${p.shoes}:${isHero ? 1 : 0}:shoe`, () =>
            bakeRigParts([
              { geo: new THREE.CapsuleGeometry(0.054, 0.11, capSeg, radSeg), hex: p.shoes, rx: Math.PI / 2, y: -0.37, z: 0.04 },
              { geo: new THREE.BoxGeometry(0.11, 0.032, 0.22), hex: 0xd4d7db, y: -0.415, z: 0.04 },
              { geo: new THREE.CapsuleGeometry(0.048, 0.04, capSeg, isHero ? 6 : 5), hex: 0xd4d7db, rx: Math.PI / 2, y: -0.375, z: 0.11 },
            ])
          ),
          SHARED_BAKED_CLOTH_MAT
        );
        kneePivot.add(shoeMesh);
      }

      return { pivot, kneePivot };
    };
    const leftLegBuilt = buildLeg(-0.105);
    const rightLegBuilt = buildLeg(0.105);
    this.leftLegPivot = leftLegBuilt.pivot;
    this.leftKneePivot = leftLegBuilt.kneePivot;
    this.rightLegPivot = rightLegBuilt.pivot;
    this.rightKneePivot = rightLegBuilt.kneePivot;
    this._shadowMeshes = shadowMeshes;
    this._lastShadowCast = isLocalPlayer;

    // Toggleable Scuba Diving Gear (only built for hero rigs so background NPCs allocate zero scuba materials/meshes!)
    this.scubaTankGroup = null;
    this.scubaMaskGroup = null;
    if (isHero) {
      this.scubaTankGroup = new THREE.Group();
      for (const sx of [-0.065, 0.065]) {
        const t = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10), SHARED_SCUBA_TANK_MAT);
        t.position.set(sx, 0.02, -0.17);
        this.scubaTankGroup.add(t);
      }
      const harness = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.05), SHARED_SCUBA_STRAP_MAT);
      harness.position.set(0, 0.04, -0.12);
      this.scubaTankGroup.add(harness);
      this.scubaTankGroup.visible = false;
      this.torso.add(this.scubaTankGroup);

      this.scubaMaskGroup = new THREE.Group();
      const maskFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.075, 0.05), SHARED_MASK_FRAME_MAT);
      maskFrame.position.set(0, 0.018, 0.115);
      const maskLens = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.052, 0.056), SHARED_MASK_LENS_MAT);
      maskLens.position.set(0, 0.018, 0.118);
      const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), SHARED_SCUBA_TANK_MAT);
      snorkel.position.set(0.095, 0.08, 0.05);
      this.scubaMaskGroup.add(maskFrame, maskLens, snorkel);
      this.scubaMaskGroup.visible = false;
      this.headGroup.add(this.scubaMaskGroup);
    }

    this.group.scale.setScalar(p.scale);

    // Only show clean subtle text label above partner/NPCs (never ugly rectangle over local player!)
    this.labelSprite = null;
    if (labelText && !isLocalPlayer) {
      const sprite = createLabelSprite(labelText);
      sprite.position.set(0, 2.02, 0);
      this.group.add(sprite);
      this.labelSprite = sprite;
    }

    this.animTime = 0;
    this.gesture = null;
    this.gestureTimer = 0;
    this.isSpeaking = false;
    this.talkTime = 0;
    this.dancePhase = Math.random() * Math.PI * 2;
    this.danceStyle = Math.floor(Math.random() * 6);
  }

  setCastShadow(enabled) {
    const flag = !!enabled;
    if (this._lastShadowCast === flag) return;
    this._lastShadowCast = flag;
    for (let i = 0; i < this._shadowMeshes.length; i++) {
      this._shadowMeshes[i].castShadow = flag;
    }
  }

  setScubaGear(active) {
    if (this.scubaTankGroup) this.scubaTankGroup.visible = !!active;
    if (this.scubaMaskGroup) this.scubaMaskGroup.visible = !!active;
  }

  setSpeaking(active) {
    this.isSpeaking = !!active;
    if (!this.isSpeaking) this.setMood(this.currentMood);
  }

  triggerGesture(gesture = 'explain', duration = 2.8) {
    this.gesture = gesture;
    this.gestureTimer = duration;
  }

  setMood(mood = 'neutral') {
    this.currentMood = mood;
    for (const b of this.brows || []) {
      if (mood === 'angry') {
        b.mesh.rotation.z = -b.sx * 0.35;
        b.mesh.position.y = 0.034;
      } else if (mood === 'sad') {
        b.mesh.rotation.z = b.sx * 0.28;
        b.mesh.position.y = 0.037;
      } else if (mood === 'happy' || mood === 'proud') {
        b.mesh.rotation.z = 0;
        b.mesh.position.y = 0.046;
      } else {
        b.mesh.rotation.z = 0;
        b.mesh.position.y = 0.04;
      }
    }
    if (this.mouthMesh) {
      if (mood === 'happy' || mood === 'proud') {
        this.mouthMesh.scale.set(1.25, 1.35, 1);
        this.mouthMesh.position.y = -0.049;
      } else if (mood === 'angry') {
        this.mouthMesh.scale.set(0.85, 1.2, 1);
        this.mouthMesh.position.y = -0.055;
      } else if (mood === 'sad') {
        this.mouthMesh.scale.set(0.8, 0.9, 1);
        this.mouthMesh.position.y = -0.056;
      } else {
        this.mouthMesh.scale.set(1, 1, 1);
        this.mouthMesh.position.y = -0.052;
      }
    }
  }

  animate(state, dt, speed = 0) {
    const rate = state === 'run' ? 11 : state === 'pedal' || state === 'swim' ? 9 : 7;
    this.animTime += dt * rate;
    this.talkTime += dt;
    const t = this.talkTime;

    this.bodyPivot.position.y = 0;
    this.bodyPivot.rotation.x = 0;
    this.torso.rotation.set(0, 0, 0);
    this.leftLegPivot.rotation.set(0, 0, 0);
    this.rightLegPivot.rotation.set(0, 0, 0);
    this.leftKneePivot.rotation.x = 0;
    this.rightKneePivot.rotation.x = 0;
    this.leftArmPivot.rotation.set(0, 0, 0);
    this.rightArmPivot.rotation.set(0, 0, 0);
    this.leftElbowPivot.rotation.x = 0;
    this.rightElbowPivot.rotation.x = 0;
    this.headGroup.rotation.set(0, 0, 0);
    if (this.gestureTimer > 0) {
      this.gestureTimer = Math.max(0, this.gestureTimer - dt);
      if (this.gestureTimer <= 0) this.gesture = null;
    }

    if (state === 'walk' || state === 'run') {
      const amp = state === 'run' ? 0.85 : Math.min(0.55, 0.25 + speed * 0.06);
      const s = Math.sin(this.animTime);
      this.leftLegPivot.rotation.x = s * amp;
      this.rightLegPivot.rotation.x = -s * amp;
      this.leftKneePivot.rotation.x = Math.max(0, -s * (state === 'run' ? 0.85 : 0.42));
      this.rightKneePivot.rotation.x = Math.max(0, s * (state === 'run' ? 0.85 : 0.42));
      this.leftArmPivot.rotation.x = -s * amp * 0.8;
      this.rightArmPivot.rotation.x = s * amp * 0.8;
      this.leftElbowPivot.rotation.x = state === 'run' ? -0.95 : -0.32;
      this.rightElbowPivot.rotation.x = state === 'run' ? -0.95 : -0.32;
      this.leftArmPivot.rotation.z = 0.08;
      this.rightArmPivot.rotation.z = -0.08;
      this.torso.rotation.x = state === 'run' ? 0.14 : 0.04;
      this.bodyPivot.position.y = Math.abs(Math.cos(this.animTime)) * 0.04;
    } else if (state === 'jump') {
      this.bodyPivot.position.y = 0.06;
      this.torso.rotation.x = 0.12;
      this.leftLegPivot.rotation.x = -0.72;
      this.rightLegPivot.rotation.x = -0.34;
      this.leftKneePivot.rotation.x = 1.12;
      this.rightKneePivot.rotation.x = 0.62;
      this.leftArmPivot.rotation.x = -0.92;
      this.rightArmPivot.rotation.x = -0.52;
      this.leftElbowPivot.rotation.x = -0.68;
      this.rightElbowPivot.rotation.x = -0.45;
      this.leftArmPivot.rotation.z = 0.24;
      this.rightArmPivot.rotation.z = -0.24;
    } else if (state === 'crouch') {
      this.bodyPivot.position.y = -0.32;
      this.torso.rotation.x = 0.35;
      this.leftLegPivot.rotation.x = -0.65;
      this.rightLegPivot.rotation.x = -0.55;
      this.leftKneePivot.rotation.x = 0.95;
      this.rightKneePivot.rotation.x = 0.85;
      this.leftArmPivot.rotation.x = -0.35;
      this.rightArmPivot.rotation.x = -0.35;
    } else if (state === 'sit') {
      // Natural relaxed seated posture: thighs flat across cushion, 86-deg knee bend down, shoes on floor, back on cushion
      this.bodyPivot.position.y = -0.44;
      this.torso.rotation.x = -0.09;
      this.leftLegPivot.rotation.x = -1.50;
      this.rightLegPivot.rotation.x = -1.50;
      this.leftKneePivot.rotation.x = 1.46;
      this.rightKneePivot.rotation.x = 1.46;
      this.leftArmPivot.rotation.x = -0.22;
      this.rightArmPivot.rotation.x = -0.22;
      this.leftElbowPivot.rotation.x = -0.96;
      this.rightElbowPivot.rotation.x = -0.96;
      this.leftArmPivot.rotation.z = -0.06;
      this.rightArmPivot.rotation.z = 0.06;
      this.headGroup.rotation.y = Math.sin(t * 0.42) * 0.07;
    } else if (state === 'pedal') {
      this.bodyPivot.position.y = -0.35;
      this.torso.rotation.x = 0.28;
      const p = Math.sin(this.animTime);
      this.leftLegPivot.rotation.x = -1.0 + p * 0.45;
      this.rightLegPivot.rotation.x = -1.0 - p * 0.45;
      this.leftKneePivot.rotation.x = 0.95;
      this.rightKneePivot.rotation.x = 0.95;
      this.leftArmPivot.rotation.x = -0.85;
      this.rightArmPivot.rotation.x = -0.85;
    } else if (state === 'hug') {
      this.leftArmPivot.rotation.x = -1.25;
      this.rightArmPivot.rotation.x = -1.25;
      this.leftArmPivot.rotation.z = -0.35;
      this.rightArmPivot.rotation.z = 0.35;
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.torso.rotation.x = 0.08;
    } else if (state === 'kiss') {
      this.leftArmPivot.rotation.x = -1.05;
      this.rightArmPivot.rotation.x = -1.05;
      this.leftArmPivot.rotation.z = -0.25;
      this.rightArmPivot.rotation.z = 0.25;
      this.headGroup.rotation.x = -0.18;
      this.torso.rotation.x = 0.12;
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
    } else if (state === 'swim' || state === 'dive') {
      const kick = Math.sin(this.animTime * 1.4);
      const stroke = Math.sin(this.animTime * 0.75);
      this.bodyPivot.position.y = state === 'dive' ? 0.42 : 0.32;
      this.bodyPivot.rotation.x = state === 'dive' ? Math.PI * 0.48 : Math.PI * 0.42;
      this.headGroup.rotation.x = -0.45;
      this.leftLegPivot.rotation.x = kick * 0.55;
      this.rightLegPivot.rotation.x = -kick * 0.55;
      this.leftArmPivot.rotation.x = -2.2 + stroke * 0.9;
      this.rightArmPivot.rotation.x = -2.2 - stroke * 0.9;
      this.leftArmPivot.rotation.z = 0.25;
      this.rightArmPivot.rotation.z = -0.25;
    } else if (state === 'hold_hands') {
      this.rightArmPivot.rotation.x = -0.5;
      this.rightArmPivot.rotation.z = -0.28;
      this.leftArmPivot.rotation.x = 0.05;
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
    } else if (state === 'aarti') {
      // Pandit Ji performing rhythmic sacred circular Aarti before Bhagwan Ram Lalla
      this.bodyPivot.position.y = 0;
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.torso.rotation.x = 0.05;
      this.torso.rotation.y = Math.sin(t * 2.1) * 0.08;
      this.rightArmPivot.rotation.set(-1.02 + Math.sin(t * 2.8) * 0.22, -0.15, -0.22 + Math.cos(t * 2.8) * 0.20);
      this.rightElbowPivot.rotation.x = -0.68;
      this.leftArmPivot.rotation.set(-0.92, 0.24, 0.34);
      this.leftElbowPivot.rotation.x = -0.95;
      this.headGroup.rotation.x = 0.08 + Math.sin(t * 2.0) * 0.04;
      if (this.aartiFlame) {
        this.aartiFlame.scale.setScalar(0.88 + Math.sin(t * 14.0) * 0.14);
      }
    } else if (state === 'namaste') {
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.torso.rotation.x = 0.08;
      this.leftArmPivot.rotation.set(-1.12, 0.25, 0.54);
      this.rightArmPivot.rotation.set(-1.12, -0.25, -0.54);
      this.leftElbowPivot.rotation.x = -1.28;
      this.rightElbowPivot.rotation.x = -1.28;
      this.headGroup.rotation.x = 0.18 + Math.sin(t * 1.4) * 0.04;
    } else if (state === 'beg') {
      // Seated cross-legged Padmasana posture on floor mat asking humbly for bhiksha
      this.bodyPivot.position.y = -0.66;
      this.torso.rotation.x = 0.14 + Math.sin(t * 1.8) * 0.04;
      this.leftLegPivot.rotation.set(-1.42, 0.45, 0.42);
      this.rightLegPivot.rotation.set(-1.42, -0.45, -0.42);
      this.leftKneePivot.rotation.x = 1.95;
      this.rightKneePivot.rotation.x = 1.95;
      this.leftArmPivot.rotation.set(-0.55, 0, 0.16);
      this.leftElbowPivot.rotation.x = -0.85;
      this.rightArmPivot.rotation.set(-1.05 + Math.sin(t * 3.1) * 0.16, 0, -0.14);
      this.rightElbowPivot.rotation.x = -0.42 + Math.sin(t * 3.1) * 0.10;
      this.headGroup.rotation.x = -0.14 + Math.sin(t * 2.2) * 0.07;
      this.headGroup.rotation.y = Math.sin(t * 0.9) * 0.18;
    } else if (state === 'dance') {
      // 6 Distinct Synchronized Realistic Club Dance Styles (Bhangra, Hands-Up EDM, Bollywood Thumka, Hip-Hop Bounce, Shuffle Two-Step, VIP Lounge Vibe)
      const bt = (t + this.dancePhase) * (128 / 60 * Math.PI);
      const halfBt = bt * 0.5;
      const quarterBt = bt * 0.25;
      const bounce = Math.abs(Math.sin(bt));
      const style = ((this.danceStyle || 0) % 6 + 6) % 6;

      if (style === 0) {
        // Style 0: Punjabi Bhangra Shoulder Shrug & Raised Arm Pump
        const hop = Math.pow(bounce, 1.3);
        const legKick = Math.max(0, Math.sin(halfBt));
        const rLegKick = Math.max(0, -Math.sin(halfBt));
        this.bodyPivot.position.y = -0.04 + hop * 0.095;
        this.leftLegPivot.rotation.set(-legKick * 0.42, 0, 0.08);
        this.rightLegPivot.rotation.set(-rLegKick * 0.42, 0, -0.08);
        this.leftKneePivot.rotation.x = 0.22 + legKick * 0.62;
        this.rightKneePivot.rotation.x = 0.22 + rLegKick * 0.62;
        this.torso.rotation.set(0.06, Math.sin(halfBt) * 0.16, Math.sin(bt * 2) * 0.09);
        this.headGroup.rotation.set(Math.sin(bt) * 0.12, Math.sin(halfBt) * 0.18, Math.sin(bt * 2) * 0.08);
        this.leftArmPivot.rotation.set(-2.05 + Math.sin(bt) * 0.34, 0, 0.48 + Math.cos(halfBt) * 0.18);
        this.rightArmPivot.rotation.set(-2.05 + Math.sin(bt) * 0.34, 0, -0.48 - Math.cos(halfBt) * 0.18);
        this.leftElbowPivot.rotation.x = -1.35 + Math.sin(bt) * 0.28;
        this.rightElbowPivot.rotation.x = -1.35 + Math.sin(bt) * 0.28;
      } else if (style === 1) {
        // Style 1: EDM Mainstage Hands-Up Euphoric Jump Wave
        const subPhrase = Math.floor((t + this.dancePhase * 0.5) / 3.8) % 2;
        this.bodyPivot.position.y = -0.05 + bounce * 0.075;
        this.leftLegPivot.rotation.x = Math.sin(halfBt) * 0.22;
        this.rightLegPivot.rotation.x = -Math.sin(halfBt) * 0.22;
        this.leftKneePivot.rotation.x = 0.18 + bounce * 0.32;
        this.rightKneePivot.rotation.x = 0.18 + bounce * 0.32;
        this.torso.rotation.set(0.04 + Math.sin(bt) * 0.06, Math.cos(quarterBt) * 0.18, Math.sin(halfBt) * 0.07);
        this.headGroup.rotation.set(Math.sin(bt) * 0.15, Math.sin(halfBt) * 0.14, 0);
        if (subPhrase === 0) {
          this.leftArmPivot.rotation.set(-2.45 + Math.sin(bt) * 0.26, 0, 0.26 + Math.cos(halfBt) * 0.18);
          this.rightArmPivot.rotation.set(-2.45 - Math.sin(bt) * 0.26, 0, -0.26 - Math.cos(halfBt) * 0.18);
          this.leftElbowPivot.rotation.x = -0.45;
          this.rightElbowPivot.rotation.x = -0.45;
        } else {
          this.rightArmPivot.rotation.set(-2.55 + Math.sin(bt) * 0.3, 0, -0.22);
          this.rightElbowPivot.rotation.x = -0.35;
          this.leftArmPivot.rotation.set(-1.15 + Math.cos(bt) * 0.42, 0, 0.34);
          this.leftElbowPivot.rotation.x = -1.25;
        }
      } else if (style === 2) {
        // Style 2: Bollywood Club Groove & Smooth Hip Thumka Sway
        const hip = Math.sin(halfBt);
        this.bodyPivot.position.y = -0.04 + bounce * 0.045;
        this.leftLegPivot.rotation.set(Math.sin(halfBt) * 0.16, 0, Math.max(0, hip) * 0.12);
        this.rightLegPivot.rotation.set(-Math.sin(halfBt) * 0.16, 0, -Math.max(0, -hip) * 0.12);
        this.leftKneePivot.rotation.x = 0.24 + (1 - bounce) * 0.18;
        this.rightKneePivot.rotation.x = 0.24 + bounce * 0.18;
        this.torso.rotation.set(0.05, hip * 0.24, -hip * 0.14);
        this.headGroup.rotation.set(Math.sin(bt) * 0.07, -hip * 0.18, hip * 0.10);
        this.leftArmPivot.rotation.set(-0.62 + Math.cos(halfBt) * 0.25, 0.25, 0.42);
        this.leftElbowPivot.rotation.x = -1.32;
        this.rightArmPivot.rotation.set(-1.72 + Math.sin(bt) * 0.32, -0.2, -0.34 + Math.cos(halfBt) * 0.24);
        this.rightElbowPivot.rotation.x = -0.78 + Math.sin(halfBt) * 0.25;
      } else if (style === 3) {
        // Style 3: Hip-Hop Milly Rock & Heavy Staggered Bounce
        const lean = Math.sin(halfBt);
        this.bodyPivot.position.y = -0.07 + bounce * 0.065;
        this.leftLegPivot.rotation.set(-0.18 + Math.sin(halfBt) * 0.24, 0, 0.14);
        this.rightLegPivot.rotation.set(-0.18 - Math.sin(halfBt) * 0.24, 0, -0.14);
        this.leftKneePivot.rotation.x = 0.36 + bounce * 0.26;
        this.rightKneePivot.rotation.x = 0.36 + bounce * 0.26;
        this.torso.rotation.set(0.14 + Math.sin(bt) * 0.09, lean * 0.26, lean * 0.10);
        this.headGroup.rotation.set(-0.08 + Math.sin(bt) * 0.18, lean * 0.15, 0);
        this.leftArmPivot.rotation.set(-1.05 + lean * 0.55, 0.35 * lean, 0.32);
        this.rightArmPivot.rotation.set(-1.05 - lean * 0.55, 0.35 * lean, -0.32);
        this.leftElbowPivot.rotation.x = -1.15 - Math.cos(bt) * 0.28;
        this.rightElbowPivot.rotation.x = -1.15 + Math.cos(bt) * 0.28;
      } else if (style === 4) {
        // Style 4: Crisp Club Footwork Shuffle & Two-Step Groove
        const step = Math.sin(bt);
        const side = Math.cos(halfBt);
        this.bodyPivot.position.y = -0.045 + Math.abs(Math.cos(bt)) * 0.06;
        this.leftLegPivot.rotation.set(step * 0.36, 0, Math.max(0, side) * 0.22);
        this.rightLegPivot.rotation.set(-step * 0.36, 0, -Math.max(0, -side) * 0.22);
        this.leftKneePivot.rotation.x = Math.max(0.08, -step * 0.52);
        this.rightKneePivot.rotation.x = Math.max(0.08, step * 0.52);
        this.torso.rotation.set(0.08, side * 0.22, -side * 0.06);
        this.headGroup.rotation.set(Math.sin(bt) * 0.10, -side * 0.14, 0);
        this.leftArmPivot.rotation.set(-0.82 - step * 0.38, 0, 0.22);
        this.rightArmPivot.rotation.set(-0.82 + step * 0.38, 0, -0.22);
        this.leftElbowPivot.rotation.x = -1.42;
        this.rightElbowPivot.rotation.x = -1.42;
      } else {
        // Style 5: Smooth VIP Bottle-Table Chill Groove & Vibe
        this.bodyPivot.position.y = -0.025 + bounce * 0.032;
        this.leftLegPivot.rotation.x = Math.sin(halfBt) * 0.12;
        this.rightLegPivot.rotation.x = -Math.sin(halfBt) * 0.12;
        this.leftKneePivot.rotation.x = 0.14 + bounce * 0.14;
        this.rightKneePivot.rotation.x = 0.14 + bounce * 0.14;
        this.torso.rotation.set(0.03, Math.sin(halfBt) * 0.16, Math.cos(halfBt) * 0.08);
        this.headGroup.rotation.set(Math.sin(bt) * 0.14, Math.sin(halfBt) * 0.16, Math.sin(quarterBt) * 0.06);
        this.leftArmPivot.rotation.set(-0.88, 0, 0.18);
        this.leftElbowPivot.rotation.x = -1.35;
        this.rightArmPivot.rotation.set(-1.35 + Math.sin(bt) * 0.28, 0, -0.28 + Math.cos(halfBt) * 0.18);
        this.rightElbowPivot.rotation.x = -0.85 + Math.sin(halfBt) * 0.22;
      }
    } else if (state === 'dj_mix') {
      // DJ spinning turntables & touching studio headphone cue on beat!
      const bt = t * (128 / 60 * Math.PI);
      this.bodyPivot.position.y = Math.abs(Math.sin(bt)) * 0.03;
      this.torso.rotation.x = 0.1;
      this.headGroup.rotation.x = Math.sin(bt) * 0.15;
      this.headGroup.rotation.y = Math.sin(bt * 0.5) * 0.18;
      this.leftArmPivot.rotation.set(-1.45, 0, 0.22);
      this.leftElbowPivot.rotation.x = -1.55;
      this.rightArmPivot.rotation.set(-0.98 + Math.sin(bt * 0.8) * 0.18, 0, -0.18 + Math.cos(bt * 1.4) * 0.22);
      this.rightElbowPivot.rotation.x = -0.78;
    } else if (state === 'bartender_pour') {
      this.torso.rotation.x = 0.04;
      this.leftArmPivot.rotation.set(-0.72, 0, 0.16);
      this.leftElbowPivot.rotation.x = -0.88;
      this.rightArmPivot.rotation.set(-0.95 + Math.sin(t * 5.2) * 0.24, 0, -0.14);
      this.rightElbowPivot.rotation.x = -1.05 + Math.cos(t * 5.2) * 0.22;
      this.headGroup.rotation.y = Math.sin(t * 0.7) * 0.22;
    } else {
      const b = Math.sin(this.animTime * 0.25);
      this.leftLegPivot.rotation.x = 0;
      this.rightLegPivot.rotation.x = 0;
      this.leftArmPivot.rotation.x = b * 0.04;
      this.rightArmPivot.rotation.x = -b * 0.04;
      this.leftArmPivot.rotation.z = 0.1;
      this.rightArmPivot.rotation.z = -0.1;
      this.headGroup.rotation.x = b * 0.03;
    }

    // Apply Realistic Human Body Language Overlays when standing/chatting/sitting
    const inMotion = state === 'walk' || state === 'run' || state === 'swim' || state === 'dive' || state === 'pedal' || state === 'hug' || state === 'kiss' || state === 'beg' || state === 'aarti' || state === 'namaste' || state === 'dance' || state === 'dj_mix' || state === 'bartender_pour';
    if (!inMotion && (this.gesture || this.isSpeaking)) {
      const g = this.gesture || (this.isSpeaking ? 'explain' : null);
      if (g === 'namaste') {
        this.leftArmPivot.rotation.set(-1.15, 0.28, 0.54);
        this.rightArmPivot.rotation.set(-1.15, -0.28, -0.54);
        this.leftElbowPivot.rotation.x = -1.28;
        this.rightElbowPivot.rotation.x = -1.28;
        this.torso.rotation.x = 0.09;
        this.headGroup.rotation.x = 0.22 + Math.sin(t * 2.4) * 0.04;
      } else if (g === 'wave') {
        this.rightArmPivot.rotation.set(-0.45, 0, -2.25 + Math.sin(t * 7.2) * 0.28);
        this.leftArmPivot.rotation.set(0.06, 0, 0.12);
        this.headGroup.rotation.z = 0.09;
        this.headGroup.rotation.x = -0.05;
      } else if (g === 'nod_listen') {
        this.leftArmPivot.rotation.set(-0.22, 0, 0.14);
        this.rightArmPivot.rotation.set(-0.36, 0, 0.10);
        this.torso.rotation.x = 0.06;
        this.headGroup.rotation.x = Math.max(0, Math.sin(t * 4.5)) * 0.20;
      } else if (g === 'welcome') {
        this.leftArmPivot.rotation.set(-0.92, 0, 0.42 + Math.sin(t * 2.8) * 0.08);
        this.rightArmPivot.rotation.set(-0.92, 0, -0.42 - Math.sin(t * 2.8) * 0.08);
        this.torso.rotation.x = 0.06;
        this.headGroup.rotation.x = 0.08;
      } else if (g === 'salute') {
        this.rightArmPivot.rotation.set(-1.95, 0, 0.42);
        this.leftArmPivot.rotation.set(0.04, 0, 0.08);
        this.headGroup.rotation.x = -0.06;
      } else if (g === 'proud' || g === 'cheer') {
        this.rightArmPivot.rotation.set(-1.68 + Math.sin(t * 5.2) * 0.18, 0, -0.35);
        this.leftArmPivot.rotation.set(-0.42, 0, 0.18);
        this.torso.rotation.x = -0.04;
        this.headGroup.rotation.x = -0.06 + Math.sin(t * 3.5) * 0.05;
      } else if (g === 'angry') {
        this.rightArmPivot.rotation.set(-1.22 + Math.sin(t * 9.5) * 0.24, 0, -0.14);
        this.leftArmPivot.rotation.set(-0.25, 0, 0.34);
        this.torso.rotation.x = 0.12;
        this.headGroup.rotation.y = Math.sin(t * 7.0) * 0.11;
      } else if (g === 'sad' || g === 'empathy') {
        this.torso.rotation.x = 0.09;
        this.headGroup.rotation.x = 0.20;
        this.headGroup.rotation.z = 0.08;
        this.rightArmPivot.rotation.set(-0.62, 0, 0.30);
        this.leftArmPivot.rotation.set(-0.18, 0, 0.12);
      } else {
        // Conversational open-hand explain gesture
        this.leftArmPivot.rotation.set(-0.75 + Math.sin(t * 3.3) * 0.28, 0, 0.24 + Math.cos(t * 2.5) * 0.12);
        this.rightArmPivot.rotation.set(-0.80 - Math.sin(t * 3.3) * 0.28, 0, -0.24 - Math.sin(t * 2.5) * 0.12);
        this.headGroup.rotation.y = Math.sin(t * 2.0) * 0.11;
        this.headGroup.rotation.x = Math.sin(t * 3.6) * 0.07;
      }
    } else if (this.currentMood === 'sad' && state === 'idle') {
      this.headGroup.rotation.x = 0.14;
      this.torso.rotation.x = 0.05;
    } else if (this.currentMood === 'angry' && state === 'idle') {
      this.headGroup.rotation.x = -0.05;
      this.leftArmPivot.rotation.z = 0.22;
      this.rightArmPivot.rotation.z = -0.22;
    }

    // Live Lip-Sync Mouth Movement during SpeechSynthesis
    if (this.mouthMesh && this.isSpeaking) {
      const open = 1.0 + Math.abs(Math.sin(t * 14.5) * Math.cos(t * 6.2)) * 2.1;
      this.mouthMesh.scale.set(0.95 + Math.sin(t * 10) * 0.18, open, 1);
      this.headGroup.rotation.x += Math.sin(t * 5.8) * 0.04;
    }
  }
}
