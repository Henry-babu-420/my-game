import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAtlasSignMesh, createDynamicSignTexture, updateDynamicSignTexture } from './Textures.js';
import { applyWorldBoxUVs, mergeStaticSubtree, bakePlainColorMaterials, freezeStaticMatrices } from './PBRMaps.js';
import { CharacterRig } from '../entities/CharacterRig.js';
import { attachAquaWorldWaterShader, createSharedWaterUniforms } from './WaterShader.js';

// Parametric World Relocation Offset: moves Water Park cleanly to West Chandil Resort District
// (-242, 70), ~472 meters across town & river away from Ayodhya Ram Mandir (+230, +72)!
const WP_OX = -472;
const WP_OZ = -130;
const wx = (lx) => lx + WP_OX;
const wz = (lz) => lz + WP_OZ;

export const WATER_PARK_BOUNDS = {
  minX: wx(187), // -285
  maxX: wx(273), // -199
  minZ: wz(147), // 17
  maxZ: wz(253), // 123
  cx: wx(230),   // -242
  cz: wz(200),   // 70
};

export const LIFEGUARD_POS = new THREE.Vector3(wx(189.6), 0.04, wz(211.6));
export const RIDE_OPERATOR_POS = new THREE.Vector3(wx(220.6), 0.04, wz(173.4));
export const JUICE_SHACK_POS = new THREE.Vector3(wx(262.0), 0.04, wz(154.6));
export const WATER_PARK_DJ_POS = new THREE.Vector3(wx(233.2), 0.90, wz(180.3));
export const WATER_PARK_DJ_CONSOLE_POS = new THREE.Vector3(wx(233.2), 0.04, wz(182.9));

let POOL_TILE_TEX = null;
let POOL_TILE_NORM_TEX = null;
let DECK_STONE_TEX = null;
let DECK_STONE_NORM_TEX = null;
let DECK_STONE_ROUGH_TEX = null;
let CAUSTICS_TEX = null;
let PALM_LEAF_TEX = null;
const STRIPED_TEX_CACHE = new Map();

function buildNormalTextureFromHeight(size, heightFn, strength = 2.6, repeatX = 1, repeatY = 1) {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = heightFn(x / size, y / size);
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      let nx = -dx, ny = -dy, nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;
      const o = (y * size + x) * 4;
      data[o] = Math.max(0, Math.min(255, Math.round((nx * 0.5 + 0.5) * 255)));
      data[o + 1] = Math.max(0, Math.min(255, Math.round((ny * 0.5 + 0.5) * 255)));
      data[o + 2] = Math.max(0, Math.min(255, Math.round((nz * 0.5 + 0.5) * 255)));
      data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function getPoolTileTexture() {
  if (POOL_TILE_TEX) return POOL_TILE_TEX;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#cbe7f7';
  ctx.fillRect(0, 0, 256, 256);
  const step = 32;
  const shades = ['#0e84c9', '#1497de', '#0c76b5', '#28adef', '#1089cf', '#0a6ba6'];
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const idx = ((x / step) * 7 + (y / step) * 13) % shades.length;
      ctx.fillStyle = shades[idx];
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 3, y + 3, step - 6, 3);
      ctx.fillStyle = 'rgba(0,30,60,0.14)';
      ctx.fillRect(x + 3, y + step - 5, step - 6, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 12);
  POOL_TILE_TEX = tex;
  return tex;
}

function getPoolTileNormalTexture() {
  if (POOL_TILE_NORM_TEX) return POOL_TILE_NORM_TEX;
  POOL_TILE_NORM_TEX = buildNormalTextureFromHeight(128, (u, v) => {
    const gx = (u * 8) % 1;
    const gy = (v * 8) % 1;
    const grout = gx < 0.08 || gx > 0.92 || gy < 0.08 || gy > 0.92;
    return grout ? 0.15 : 0.85;
  }, 3.2, 10, 12);
  return POOL_TILE_NORM_TEX;
}

function getDeckStoneTexture() {
  if (DECK_STONE_TEX) return DECK_STONE_TEX;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#bfb099';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    const off = (y / 64) % 2 === 0 ? 0 : 64;
    for (let x = -64; x < 512; x += 128) {
      const h = ((x * 13 + y * 29) >>> 0) % 18;
      ctx.fillStyle = `rgb(${214 + h}, ${200 + h}, ${178 + h})`;
      ctx.fillRect(x + off + 3, y + 3, 122, 58);
      ctx.fillStyle = 'rgba(135, 118, 96, 0.14)';
      ctx.fillRect(x + off + 14, y + 20, 42, 3);
      ctx.fillRect(x + off + 68, y + 40, 36, 2);
      ctx.fillStyle = 'rgba(255, 252, 245, 0.22)';
      ctx.fillRect(x + off + 4, y + 4, 120, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  DECK_STONE_TEX = tex;
  return tex;
}

function getDeckStoneNormalTexture() {
  if (DECK_STONE_NORM_TEX) return DECK_STONE_NORM_TEX;
  DECK_STONE_NORM_TEX = buildNormalTextureFromHeight(128, (u, v) => {
    const row = Math.floor(v * 8);
    const ux = (u * 4 + (row % 2) * 0.5) % 1;
    const vy = (v * 8) % 1;
    const grout = ux < 0.04 || ux > 0.96 || vy < 0.06 || vy > 0.94;
    const grit = Math.sin(u * 90) * Math.cos(v * 90) * 0.06;
    return (grout ? 0.18 : 0.78) + grit;
  }, 3.0, 1, 1);
  return DECK_STONE_NORM_TEX;
}

function getDeckRoughnessTexture() {
  if (DECK_STONE_ROUGH_TEX) return DECK_STONE_ROUGH_TEX;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const splash = Math.sin(u * Math.PI * 4) * Math.cos(v * Math.PI * 6) + Math.sin((u + v) * 18) * 0.4;
      const wetSpot = splash > 0.65;
      const rByte = wetSpot ? 58 : 168 + ((x * 7 + y * 13) % 36);
      const o = (y * size + x) * 4;
      data[o] = rByte; data[o + 1] = rByte; data[o + 2] = rByte; data[o + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  DECK_STONE_ROUGH_TEX = tex;
  return tex;
}

function getWaterCausticsTexture() {
  if (CAUSTICS_TEX) return CAUSTICS_TEX;
  if (typeof document === 'undefined') return null;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, S, S);
  ctx.lineWidth = 2.4;
  for (let k = 0; k < 28; k++) {
    const cx = ((k * 59) % S);
    const cy = ((k * 97) % S);
    const rx = 24 + (k % 5) * 8;
    const ry = 18 + ((k * 3) % 5) * 7;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        ctx.strokeStyle = 'rgba(135, 240, 255, 0.42)';
        ctx.beginPath();
        ctx.ellipse(cx + ox, cy + oy, rx, ry, (k % 7) * 0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(235, 252, 255, 0.25)';
        ctx.beginPath();
        ctx.ellipse(cx + ox + 4, cy + oy - 3, rx * 0.65, ry * 0.62, (k % 5) * 0.5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 7);
  CAUSTICS_TEX = tex;
  return tex;
}

function getStripedFabricTexture(hexA, hexB) {
  const key = `${hexA}:${hexB}`;
  if (STRIPED_TEX_CACHE.has(key)) return STRIPED_TEX_CACHE.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = hexA;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = hexB;
  for (let x = 0; x < 128; x += 32) {
    ctx.fillRect(x, 0, 16, 128);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 128; y += 4) ctx.fillRect(0, y, 128, 1);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  STRIPED_TEX_CACHE.set(key, tex);
  return tex;
}

function getPalmLeafTexture() {
  if (PALM_LEAF_TEX) return PALM_LEAF_TEX;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#2d6e2d';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? '#3e9239' : '#235922';
    ctx.fillRect(0, y, 128, 3);
  }
  ctx.fillStyle = '#65a30d';
  ctx.fillRect(58, 0, 12, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  PALM_LEAF_TEX = tex;
  return tex;
}

/**
 * Builds an upright twist-free U-shaped fiberglass water-slide chute along a CatmullRomCurve3,
 * plus an inner shimmering flowing water bed strip and optional flared Tornado Funnel section.
 */
function buildWaterSlideGeometry(curve, radius = 0.72, segs = 64, isHalfEnclosed = false, funnelRange = null) {
  const arcSteps = isHalfEnclosed ? 16 : 12;
  const angleSpan = isHalfEnclosed ? Math.PI * 1.48 : Math.PI * 1.08;
  const startAngle = -Math.PI * 0.5 - angleSpan * 0.5;
  const wallThick = 0.095;

  const troughPos = [];
  const troughIdx = [];
  const waterPos = [];
  const waterUv = [];
  const waterIdx = [];

  const upWorld = new THREE.Vector3(0, 1, 0);
  const tangent = new THREE.Vector3();
  const right = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const p = curve.getPointAt(u);
    curve.getTangentAt(u, tangent).normalize();
    right.crossVectors(tangent, upWorld);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    normal.crossVectors(right, tangent).normalize();

    let localRad = radius;
    if (funnelRange && u >= funnelRange[0] && u <= funnelRange[1]) {
      const fu = (u - funnelRange[0]) / (funnelRange[1] - funnelRange[0]);
      localRad = radius + Math.sin(fu * Math.PI) * funnelRange[2];
    }

    for (let j = 0; j <= arcSteps; j++) {
      const a = startAngle + (angleSpan * j) / arcSteps;
      const cx = Math.cos(a);
      const cy = Math.sin(a);
      const yLift = 0.35 * radius;
      const vxIn = p.x + right.x * (cx * localRad) + normal.x * (cy * localRad + yLift);
      const vyIn = p.y + right.y * (cx * localRad) + normal.y * (cy * localRad + yLift);
      const vzIn = p.z + right.z * (cx * localRad) + normal.z * (cy * localRad + yLift);
      troughPos.push(vxIn, vyIn, vzIn);

      const rOut = localRad + wallThick;
      const vxOut = p.x + right.x * (cx * rOut) + normal.x * (cy * rOut + yLift);
      const vyOut = p.y + right.y * (cx * rOut) + normal.y * (cy * rOut + yLift);
      const vzOut = p.z + right.z * (cx * rOut) + normal.z * (cy * rOut + yLift);
      troughPos.push(vxOut, vyOut, vzOut);
    }

    const waterW = localRad * 0.58;
    const wyOff = -localRad * 0.56 + 0.08;
    for (const sx of [-1, 0, 1]) {
      const lift = sx === 0 ? -0.04 : 0.05;
      waterPos.push(
        p.x + right.x * (sx * waterW) + normal.x * (wyOff + lift),
        p.y + right.y * (sx * waterW) + normal.y * (wyOff + lift),
        p.z + right.z * (sx * waterW) + normal.z * (wyOff + lift)
      );
      waterUv.push((sx + 1) * 0.5, u * 14);
    }
  }

  const ringPts = (arcSteps + 1) * 2;
  for (let i = 0; i < segs; i++) {
    const rA = i * ringPts;
    const rB = (i + 1) * ringPts;
    for (let j = 0; j < arcSteps; j++) {
      const i0 = rA + j * 2;
      const i1 = rA + (j + 1) * 2;
      const i2 = rB + j * 2;
      const i3 = rB + (j + 1) * 2;
      troughIdx.push(i0, i1, i2, i1, i3, i2);
      troughIdx.push(i0 + 1, i2 + 1, i1 + 1, i1 + 1, i2 + 1, i3 + 1);
    }
    const rimL0 = rA;
    const rimL1 = rB;
    troughIdx.push(rimL0, rimL1, rimL0 + 1, rimL0 + 1, rimL1, rimL1 + 1);
    const rimR0 = rA + arcSteps * 2;
    const rimR1 = rB + arcSteps * 2;
    troughIdx.push(rimR0, rimR0 + 1, rimR1, rimR0 + 1, rimR1 + 1, rimR1);

    const wA = i * 3;
    const wB = (i + 1) * 3;
    waterIdx.push(wA, wA + 1, wB, wA + 1, wB + 1, wB);
    waterIdx.push(wA + 1, wA + 2, wB + 1, wA + 2, wB + 2, wB + 1);
  }

  const troughGeo = new THREE.BufferGeometry();
  troughGeo.setAttribute('position', new THREE.Float32BufferAttribute(troughPos, 3));
  troughGeo.setIndex(troughIdx);
  troughGeo.computeVertexNormals();

  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUv, 2));
  waterGeo.setIndex(waterIdx);
  waterGeo.computeVertexNormals();

  return { troughGeo, waterGeo };
}

export function buildWaterPark(map) {
  const scene = map.scene;
  const root = new THREE.Group();
  root.name = 'ChandilAquaWorldWaterPark';
  scene.add(root);

  const deckTex = getDeckStoneTexture();
  const deckNormTex = getDeckStoneNormalTexture();
  const deckRoughTex = getDeckRoughnessTexture();
  const tileTex = getPoolTileTexture();
  const tileNormTex = getPoolTileNormalTexture();
  const causticsTex = getWaterCausticsTexture();
  const palmTex = getPalmLeafTexture();
  const waterNorm = map.textures.waterNormalTex || null;
  const waterRough = map.textures.waterRoughnessTex || null;

  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    normalMap: deckNormTex,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: deckRoughTex,
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.05,
    envMapIntensity: 1.05,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    normalMap: tileNormTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: deckRoughTex,
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.08,
    envMapIntensity: 1.25,
  });
  const causticsMat = new THREE.MeshStandardMaterial({
    map: causticsTex,
    color: 0x7ef3ff,
    emissive: 0x38bdf8,
    emissiveMap: causticsTex,
    emissiveIntensity: 0.68,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    roughness: 0.2,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.94, roughness: 0.12, envMapIntensity: 1.55 });
  const steelMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0xd0d8e2,
    map: map.textures.steelTrussTex || null,
    normalMap: map.textures.steelTrussNormalTex || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: map.textures.steelTrussRoughnessTex || null,
    metalness: 0.84,
    roughness: 0.86,
    envMapIntensity: 1.45,
  }), 0.45, 0.45);
  const flangeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    normalMap: map.textures.steelTrussNormalTex || null,
    roughnessMap: map.textures.steelTrussRoughnessTex || null,
    metalness: 0.88,
    roughness: 0.26,
  });
  const supportPylonMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0x8ea0b2,
    map: map.textures.steelTrussTex || null,
    normalMap: map.textures.steelTrussNormalTex || null,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: map.textures.steelTrussRoughnessTex || null,
    metalness: 0.76,
    roughness: 0.76,
    envMapIntensity: 1.5,
  }), 0.42, 0.42);
  const accentCoralMat = new THREE.MeshStandardMaterial({ color: 0xff5a36, roughness: 0.38, metalness: 0.08 });
  const accentTealMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.34, metalness: 0.10 });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x8f5b34,
    map: map.textures.woodTex || null,
    roughness: 0.68,
    metalness: 0.04,
  });
  const teakLoungerMat = new THREE.MeshStandardMaterial({
    color: 0x9c6438,
    map: map.textures.woodTex || null,
    roughness: 0.56,
    metalness: 0.05,
  });
  const plushCushionMat = new THREE.MeshStandardMaterial({ color: 0xfbf8f1, roughness: 0.78, metalness: 0.02 });
  const bolsterPillowMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.72, metalness: 0.02 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.55, metalness: 0.82, roughness: 0.24 });
  const wetRockMat = new THREE.MeshStandardMaterial({
    color: 0x47453f,
    normalMap: map.textures.rockNormalTex || null,
    roughnessMap: map.textures.rockRoughnessTex || null,
    roughness: 0.45,
    metalness: 0.10,
    envMapIntensity: 1.15,
  });
  const mossIslandMat = new THREE.MeshStandardMaterial({
    color: 0x347439,
    map: map.textures.groundTex || null,
    normalMap: map.textures.groundNormalTex || null,
    roughnessMap: map.textures.groundRoughnessTex || null,
    roughness: 0.86,
  });

  const waterShaderUniforms = {
    uWaterTime: { value: 0 },
    uRipples: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -999, 0)) },
  };
  let rippleCursor = 0;

  const sharedWaterUniforms = map.waterUniforms || createSharedWaterUniforms(map.textures, map.skyWeather);
  const attachInteractiveWaterShader = (mat, opts = {}) => {
    attachAquaWorldWaterShader(mat, waterShaderUniforms, sharedWaterUniforms, opts);
  };

  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: 0x15aee8,
    normalMap: waterNorm,
    normalScale: new THREE.Vector2(1.20, 1.20),
    roughnessMap: waterRough,
    roughness: 0.04,
    metalness: 0.22,
    envMapIntensity: 1.95,
    transparent: true,
    opacity: 0.80,
    side: THREE.DoubleSide,
  });
  attachInteractiveWaterShader(poolWaterMat, { chopAmp: 0.015, flowStrength: 0.0, normalScale: 0.38 });

  const lazyRiverWaterMat = new THREE.MeshStandardMaterial({
    color: 0x16b6ec,
    normalMap: waterNorm,
    normalScale: new THREE.Vector2(1.24, 1.24),
    roughnessMap: waterRough,
    roughness: 0.04,
    metalness: 0.22,
    envMapIntensity: 1.95,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
  });
  attachInteractiveWaterShader(lazyRiverWaterMat, { chopAmp: 0.022, flowStrength: 1.0, isLazyRiver: true, normalScale: 0.40 });

  // High-realism Wave Pool shader material with Fresnel sky reflection, interactive ripples & solar sparkles
  const waveWaterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    normalMap: waterNorm,
    normalScale: new THREE.Vector2(1.28, 1.28),
    roughnessMap: waterRough,
    roughness: 0.035,
    metalness: 0.24,
    envMapIntensity: 2.05,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });
  attachInteractiveWaterShader(waveWaterMat, { chopAmp: 0.0, flowStrength: 0.0, isWavePool: true, normalScale: 0.45 });

  const slideWaterTex = map.textures.waterfallTex || null;
  if (slideWaterTex) {
    slideWaterTex.wrapS = THREE.RepeatWrapping;
    slideWaterTex.wrapT = THREE.RepeatWrapping;
  }
  const slideStreamMat = new THREE.MeshStandardMaterial({
    color: 0x99ecff,
    map: slideWaterTex,
    normalMap: waterNorm,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: waterRough,
    emissive: 0x0d5c85,
    emissiveIntensity: 0.36,
    roughness: 0.06,
    metalness: 0.20,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
  });

  const glassWindowMat = new THREE.MeshStandardMaterial({
    color: 0xb8e6fa,
    roughness: 0.06,
    metalness: 0.20,
    envMapIntensity: 1.65,
    transparent: true,
    opacity: 0.44,
  });
  const sheerCurtainMat = new THREE.MeshStandardMaterial({
    color: 0xfdfcf8,
    roughness: 0.85,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });

  const staticBoxes = [];
  // All pushBox / colliders automatically transform local coordinates (lx, lz) into world coordinates (wx, wz)!
  const pushBox = (w, h, d, hex, lx, y, lz, rx = 0, ry = 0, rz = 0, collide = false, tag = 'water_park') => {
    const x = wx(lx);
    const z = wz(lz);
    const g = new THREE.BoxGeometry(w, h, d);
    const ng = g.index ? g.toNonIndexed() : g;
    if (rx) ng.rotateX(rx);
    if (ry) ng.rotateY(ry);
    if (rz) ng.rotateZ(rz);
    ng.translate(x, y, z);
    const cnt = ng.attributes.position.count;
    const c = new THREE.Color(hex);
    const cols = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    staticBoxes.push(ng);
    if (ng !== g) g.dispose();
    if (collide) {
      map.addCollider(x, z, w, d, y - h * 0.5, y + h * 0.5, tag);
    }
  };

  // Structural Welded Tubular Joint Sphere + Bolted Flange Collar ("har ek joint real lage"!)
  const jointSphereGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const jointCollarGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.08, 10);
  const addSteelJoint = (lx, y, lz, scale = 1.0) => {
    const node = new THREE.Mesh(jointSphereGeo, steelMat);
    node.position.set(wx(lx), y, wz(lz));
    node.scale.setScalar(scale);
    const collar = new THREE.Mesh(jointCollarGeo, flangeMat);
    collar.position.set(wx(lx), y - 0.05 * scale, wz(lz));
    collar.scale.setScalar(scale);
    root.add(node, collar);
  };

  // Helper: Chrome Pool Entry Ladder
  const addPoolLadder = (lx, lz, rotY = 0) => {
    const lGrp = new THREE.Group();
    lGrp.position.set(wx(lx), 0, wz(lz));
    lGrp.rotation.y = rotY;
    for (const sz of [-0.28, 0.28]) {
      const railV = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.55, 8), chromeMat);
      railV.position.set(0.28, -0.35, sz);
      const railTop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.48, 8), chromeMat);
      railTop.rotation.z = Math.PI / 2;
      railTop.position.set(0.06, 0.42, sz);
      const postDeck = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 8), chromeMat);
      postDeck.position.set(-0.16, 0.22, sz);
      const escutcheon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 8), chromeMat);
      escutcheon.position.set(-0.16, 0.05, sz);
      lGrp.add(railV, railTop, postDeck, escutcheon);
    }
    for (let r = 0; r < 4; r++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.54), steelMat);
      rung.position.set(0.28, -0.15 - r * 0.26, 0);
      lGrp.add(rung);
    }
    root.add(lGrp);
  };

  // =========================================================================
  // 1. RESORT TRAVERTINE DECK, TRIPLE ROAD PORTALS, TURNSTILES & TIKI SHOPS
  //    Local Design Grid: lx = 187..273, lz = 147..253 -> World X: -285..-199, Z: 17..123
  // =========================================================================
  const toSX = (lx) => lx - 230;
  const toSY = (lz) => -(lz - 200);
  const pushRectHole = (shape, minX, maxX, minZ, maxZ) => {
    const h = new THREE.Path();
    h.moveTo(toSX(minX), toSY(minZ));
    h.lineTo(toSX(maxX), toSY(minZ));
    h.lineTo(toSX(maxX), toSY(maxZ));
    h.lineTo(toSX(minX), toSY(maxZ));
    h.closePath();
    shape.holes.push(h);
  };
  const deckShape = new THREE.Shape();
  deckShape.moveTo(toSX(187), toSY(147));
  deckShape.lineTo(toSX(273), toSY(147));
  deckShape.lineTo(toSX(273), toSY(253));
  deckShape.lineTo(toSX(187), toSY(253));
  deckShape.closePath();

  pushRectHole(deckShape, 192.0, 226.0, 196.0, 247.0); // Wave Pool cutout
  pushRectHole(deckShape, 190.0, 226.0, 174.0, 189.0); // Main Slide Catch Pool cutout
  pushRectHole(deckShape, 190.0, 202.0, 158.0, 173.0); // West Tornado Catch Pool cutout
  pushRectHole(deckShape, 236.0, 268.0, 156.0, 178.0); // Aqua Fortress Splash Lagoon cutout
  const lrHole = new THREE.Path();
  lrHole.absellipse(toSX(251), toSY(214), 14.5 + 2.85, 27.5 + 2.85, 0, Math.PI * 2, false, 0);
  deckShape.holes.push(lrHole);

  const deckGeo = new THREE.ShapeGeometry(deckShape, 36);
  const dUv = deckGeo.attributes.uv;
  const dPos = deckGeo.attributes.position;
  for (let i = 0; i < dPos.count; i++) {
    dUv.setXY(i, (dPos.getX(i) + 43) / 6.0, (dPos.getY(i) + 53) / 6.0);
  }
  deckGeo.rotateX(-Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, deckMat);
  deckMesh.position.set(wx(230), 0.04, wz(200));
  deckMesh.receiveShadow = true;
  root.add(deckMesh);

  // Sandstone Perimeter Walls (Opening ONLY North Gate lx=220..240 & East Lake Rd Gate lz=192..208; South side facing DJ Club is CLOSED!)
  pushBox(33, 2.2, 0.9, 0xd8c3a5, 203.5, 1.1, 147.5, 0, 0, 0, true, 'wp_wall');
  pushBox(33, 2.2, 0.9, 0xd8c3a5, 256.5, 1.1, 147.5, 0, 0, 0, true, 'wp_wall');
  pushBox(33.4, 0.18, 1.15, 0xeae5dc, 203.5, 2.25, 147.5);
  pushBox(33.4, 0.18, 1.15, 0xeae5dc, 256.5, 2.25, 147.5);
  // Solid South Perimeter Wall (zero gate facing Club Chandil VIP!)
  pushBox(86, 2.2, 0.9, 0xd8c3a5, 230, 1.1, 252.5, 0, 0, 0, true, 'wp_wall');
  pushBox(86.4, 0.18, 1.15, 0xeae5dc, 230, 2.25, 252.5);
  // West Wall solid & East Wall open at Lake Road Portal (lz 192..208)
  pushBox(0.9, 2.2, 105, 0xd8c3a5, 187.5, 1.1, 200, 0, 0, 0, true, 'wp_wall');
  pushBox(0.9, 2.2, 44.5, 0xd8c3a5, 272.5, 1.1, 169.8, 0, 0, 0, true, 'wp_wall');
  pushBox(0.9, 2.2, 44.5, 0xd8c3a5, 272.5, 1.1, 230.2, 0, 0, 0, true, 'wp_wall');

  // Grand North Entrance Archway (facing NH-32 Main Blvd!) + Ticket Kiosks + Stainless Turnstiles
  for (const sx of [-1, 1]) {
    pushBox(1.85, 6.4, 1.85, 0x0284c7, 230 + sx * 9.5, 3.2, 148.0, 0, 0, 0, true, 'wp_gate_pillar');
    pushBox(2.25, 0.45, 2.25, 0xfbbf24, 230 + sx * 9.5, 6.6, 148.0);
    pushBox(2.4, 0.65, 2.4, 0xd9c2a3, 230 + sx * 9.5, 0.34, 148.0);
    const kx = 230 + sx * 12.6;
    pushBox(3.5, 1.25, 2.7, 0xf1f5f9, kx, 0.62, 151.6, 0, 0, 0, true, 'wp_kiosk');
    pushBox(3.7, 0.14, 2.9, 0x94a3b8, kx, 1.28, 151.6);
    pushBox(0.35, 1.65, 2.7, 0x0c4a6e, kx - 1.58, 2.1, 151.6);
    pushBox(0.35, 1.65, 2.7, 0x0c4a6e, kx + 1.58, 2.1, 151.6);
    pushBox(4.2, 0.42, 3.5, 0x0ea5e9, kx, 3.12, 151.6);
    const kWin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.35, 0.08), glassWindowMat);
    kWin.position.set(wx(kx), 2.05, wz(152.88));
    const posTerm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.22), new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.45 }));
    posTerm.position.set(wx(kx), 1.52, wz(152.2));
    root.add(kWin, posTerm);
  }
  pushBox(21.6, 1.9, 1.65, 0x083a5c, 230, 6.9, 148.0);
  const northSign = createAtlasSignMesh(18.6, 2.25, 'CHANDIL AQUA WORLD', '#083a5c', '#67e8f9', 'MEGA WATER PARK • 5 SLIDES • WAVE POOL', true, Math.PI);
  northSign.position.set(wx(230), 6.92, wz(147.12));
  const northSignIn = createAtlasSignMesh(18.6, 2.25, 'CHANDIL AQUA WORLD', '#083a5c', '#67e8f9', 'MEGA WATER PARK • 5 SLIDES • WAVE POOL', true, 0);
  northSignIn.position.set(wx(230), 6.92, wz(148.88));
  root.add(northSign, northSignIn);

  // Decorative Entry Turnstile Stanchions
  for (let tx = 225.5; tx <= 234.5; tx += 3.0) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.96, 0.65), chromeMat);
    post.position.set(wx(tx), 0.50, wz(149.2));
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.14), new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.6 }));
    led.position.set(wx(tx), 1.00, wz(149.2));
    root.add(post, led);
  }

  // East Lake Road Entrance Portal (joining Western Lake Road X = -180!)
  for (const sz of [-1, 1]) {
    pushBox(1.6, 5.4, 1.6, 0x0284c7, 272.0, 2.7, 200 + sz * 7.2, 0, 0, 0, true, 'wp_gate_pillar');
  }
  pushBox(1.4, 1.5, 16.4, 0x083a5c, 272.0, 5.8, 200);
  const eastSign = createAtlasSignMesh(14.0, 1.8, '← AQUA WORLD WATER PARK', '#083a5c', '#fde047', 'LAKE ROAD ENTRY GATE', true, Math.PI / 2);
  eastSign.position.set(wx(272.78), 5.85, wz(200));
  root.add(eastSign);

  // Resort Wayfinding Signpost + Outdoor Stainless Rinse Showers
  pushBox(0.16, 2.6, 0.16, 0x334155, 228.5, 1.32, 162.5);
  const waySign = createAtlasSignMesh(3.4, 1.15, '← 5 MEGA SLIDES & WAVE POOL', '#0f172a', '#fde047', 'LAZY RIVER & KIDS LAGOON →', false, Math.PI);
  waySign.position.set(wx(228.5), 2.25, wz(162.4));
  const waySignBack = createAtlasSignMesh(3.4, 1.15, '← 5 MEGA SLIDES & WAVE POOL', '#0f172a', '#fde047', 'LAZY RIVER & KIDS LAGOON →', false, 0);
  waySignBack.position.set(wx(228.5), 2.25, wz(162.6));
  root.add(waySign, waySignBack);

  const showerSprayHeads = [
    { x: wx(225.75), z: wz(193.2) },
    { x: wx(189.95), z: wz(196.2) },
  ];
  for (const [sx, sz] of [[225.6, 193.2], [189.8, 196.2]]) {
    pushBox(1.4, 0.06, 1.4, 0x64748b, sx, 0.06, sz);
    const shPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.35, 8), chromeMat);
    shPipe.position.set(wx(sx), 1.2, wz(sz));
    const shHead = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 10), chromeMat);
    shHead.position.set(wx(sx + 0.15), 2.3, wz(sz));
    const shMist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.30, 2.1, 8, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xbaf2ff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
    );
    shMist.position.set(wx(sx + 0.15), 1.2, wz(sz));
    root.add(shPipe, shHead, shMist);
  }

  // Locker / Changing Pavilion + Open-Front Tropical Juice & Coconut Shack (textured walls + striped awning!)
  const lockerWalls = new THREE.Mesh(new THREE.BoxGeometry(10.0, 3.4, 4.2), deckMat);
  lockerWalls.position.set(wx(203.0), 1.7, wz(152.0));
  lockerWalls.receiveShadow = true;
  root.add(lockerWalls);
  pushBox(10.0, 3.4, 4.2, 0x0284c7, 203.0, 1.7, 152.0, 0, 0, 0, true, 'wp_locker');
  const lockerRoof = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 0.45, 5.0),
    new THREE.MeshStandardMaterial({ map: getStripedFabricTexture('#0284c7', '#f8fafc'), roughness: 0.62 })
  );
  lockerRoof.position.set(wx(203.0), 3.6, wz(152.0));
  root.add(lockerRoof);
  for (let lk = 0; lk < 8; lk++) {
    const lkx = 199.0 + lk * 1.12;
    pushBox(0.95, 2.05, 0.14, lk % 2 === 0 ? 0xf8fafc : 0xbae6fd, lkx, 1.35, 154.12);
    pushBox(0.06, 0.24, 0.08, 0x64748b, lkx + 0.32, 1.35, 154.22);
  }
  pushBox(5.2, 0.35, 0.75, 0x8f5b34, 203.0, 0.42, 155.2);

  pushBox(7.2, 2.9, 1.2, 0x9a3412, 263.0, 1.45, 149.9, 0, 0, 0, true, 'wp_shack');
  for (const sx of [-3.3, 3.3]) {
    pushBox(0.32, 2.9, 0.32, 0x78350f, 263.0 + sx, 1.45, 153.4);
  }
  pushBox(7.0, 1.05, 0.9, 0xf97316, 263.0, 0.56, 153.4, 0, 0, 0, true, 'wp_shack_counter');
  pushBox(7.2, 0.12, 1.1, 0xfef3c7, 263.0, 1.12, 153.4);
  pushBox(8.4, 0.55, 5.4, 0x854d0e, 263.0, 3.12, 151.6);
  const awningMat = new THREE.MeshStandardMaterial({ map: getStripedFabricTexture('#f97316', '#fffbeb'), roughness: 0.65 });
  const shackAwning = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.12, 1.6), awningMat);
  shackAwning.position.set(wx(263.0), 2.85, wz(154.1));
  shackAwning.rotation.x = 0.25;
  root.add(shackAwning);
  const juiceSign = createAtlasSignMesh(6.6, 1.15, 'TROPICAL JUICE BAR', '#7c2d12', '#fef08a', 'MANGO LASSI • FRESH COCONUT [E]', true, 0);
  juiceSign.position.set(wx(263.0), 3.68, wz(154.32));
  root.add(juiceSign);

  const jarGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.44, 10);
  const lidGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.06, 10);
  for (const [jx, jCol] of [[261.2, 0xf59e0b], [262.1, 0x84cc16], [263.0, 0xf43f5e]]) {
    const jar = new THREE.Mesh(
      jarGeo,
      new THREE.MeshStandardMaterial({ color: jCol, emissive: jCol, emissiveIntensity: 0.42, roughness: 0.15, transparent: true, opacity: 0.88 })
    );
    jar.position.set(wx(jx), 1.42, wz(153.3));
    const lid = new THREE.Mesh(lidGeo, chromeMat);
    lid.position.set(wx(jx), 1.67, wz(153.3));
    root.add(jar, lid);
  }
  const cocoGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const cocoGreenMat = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.72 });
  const cocoBrownMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.72 });
  for (let cc = 0; cc < 5; cc++) {
    const coco = new THREE.Mesh(cocoGeo, cc % 2 === 0 ? cocoGreenMat : cocoBrownMat);
    coco.position.set(wx(264.4 + (cc % 3) * 0.22), 1.28 + Math.floor(cc / 3) * 0.18, wz(153.35));
    root.add(coco);
  }
  for (let st = 0; st < 3; st++) {
    const sx = 261.0 + st * 1.8;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.68, 8), chromeMat);
    leg.position.set(wx(sx), 0.36, wz(154.5));
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), accentCoralMat);
    seat.position.set(wx(sx), 0.72, wz(154.5));
    root.add(leg, seat);
  }

  // =========================================================================
  // 2. ZONE A — GLSL OCEAN SHADER TSUNAMI WAVE POOL (lx: 192..226, lz: 196..247)
  // =========================================================================
  const wpMinX = 192;
  const wpMaxX = 226;
  const wpMinZ = 196;
  const wpMaxZ = 247;
  const wpW = wpMaxX - wpMinX;
  const wpCx = (wpMinX + wpMaxX) * 0.5;

  const beachLen = 12;
  const beachSlopeGeo = new THREE.BoxGeometry(wpW, 0.25, Math.hypot(beachLen, 1.62));
  beachSlopeGeo.rotateX(Math.atan2(-1.62, beachLen));
  const beachSlopeMesh = new THREE.Mesh(beachSlopeGeo, tileMat);
  beachSlopeMesh.position.set(wx(wpCx), -0.76, wz(202.0));
  beachSlopeMesh.receiveShadow = true;
  root.add(beachSlopeMesh);

  const deepFloorMesh = new THREE.Mesh(new THREE.BoxGeometry(wpW, 0.25, 39.5), tileMat);
  deepFloorMesh.position.set(wx(wpCx), -1.68, wz(227.5));
  deepFloorMesh.receiveShadow = true;
  root.add(deepFloorMesh);

  const wpCausticSlope = new THREE.Mesh(new THREE.PlaneGeometry(wpW - 0.6, Math.hypot(beachLen, 1.62)), causticsMat);
  wpCausticSlope.rotation.x = -Math.PI / 2 + Math.atan2(-1.62, beachLen);
  wpCausticSlope.position.set(wx(wpCx), -0.60, wz(202.0));
  wpCausticSlope.userData.noSSAO = true;
  const wpCausticDeep = new THREE.Mesh(new THREE.PlaneGeometry(wpW - 0.6, 39.0), causticsMat);
  wpCausticDeep.rotation.x = -Math.PI / 2;
  wpCausticDeep.position.set(wx(wpCx), -1.51, wz(227.5));
  wpCausticDeep.userData.noSSAO = true;
  root.add(wpCausticSlope, wpCausticDeep);

  for (const sx of [-1, 1]) {
    const wallX = wpCx + sx * (wpW * 0.5 + 0.35);
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.75, 51.8), tileMat);
    sideWall.position.set(wx(wallX), -0.78, wz(221.5));
    root.add(sideWall);
    pushBox(1.15, 0.14, 52.4, 0xeae5dc, wallX, 0.11, 221.5);
    addPoolLadder(wpCx + sx * (wpW * 0.5 - 0.05), 216.0, sx > 0 ? Math.PI : 0);
    addPoolLadder(wpCx + sx * (wpW * 0.5 - 0.05), 234.0, sx > 0 ? Math.PI : 0);
  }
  pushBox(wpW + 1.8, 0.14, 0.95, 0xeae5dc, wpCx, 0.10, wpMinZ - 0.35);
  const waveEndWall = new THREE.Mesh(new THREE.BoxGeometry(wpW + 1.2, 1.75, 0.6), tileMat);
  waveEndWall.position.set(wx(wpCx), -0.82, wz(247.0));
  root.add(waveEndWall);
  const depthPlaque = createAtlasSignMesh(2.4, 0.65, '1.5M DEEP', '#fef08a', '#b91c1c', 'NO DIVING', false, 0);
  depthPlaque.rotation.x = -Math.PI / 2;
  depthPlaque.position.set(wx(226.4), 0.19, wz(238.0));
  root.add(depthPlaque);

  // Wave-Maker Caisson Building + Dynamic Sloshing Surges
  pushBox(wpW + 2.4, 3.8, 4.6, 0x1e293b, wpCx, 1.9, 249.3, 0, 0, 0, true, 'wp_wave_house');
  pushBox(wpW + 3.0, 0.45, 5.2, 0x0284c7, wpCx, 4.0, 249.3);
  const waveSign = createAtlasSignMesh(14.5, 1.65, 'TSUNAMI WAVE BAY', '#0f172a', '#38bdf8', 'GIANT OCEAN SWELLS EVERY 5 SEC', true, Math.PI);
  waveSign.position.set(wx(wpCx), 2.85, wz(246.92));
  root.add(waveSign);

  const waveLightMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4, roughness: 0.25 });
  const wavePaddles = [];
  const caissonPlumes = [];
  const plumeMat = new THREE.MeshStandardMaterial({ color: 0xe6fbff, emissive: 0xbae6fd, emissiveIntensity: 0.35, transparent: true, opacity: 0.62, depthWrite: false, roughness: 0.2 });
  plumeMat.userData.dynamic = true;
  for (let b = 0; b < 4; b++) {
    const bx = 196.5 + b * 8.3;
    pushBox(5.8, 2.0, 0.6, 0x0f172a, bx, 0.2, 246.95);
    const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 0.2), waveLightMat);
    grilleBar.position.set(wx(bx), 1.25, wz(246.7));
    root.add(grilleBar);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.25, 0.32), steelMat);
    pad.position.set(wx(bx), -0.35, wz(246.15));
    root.add(pad);
    wavePaddles.push(pad);

    const plume = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.1, 0.45, 10), plumeMat);
    plume.position.set(wx(bx), 0.12, wz(245.5));
    plume.userData.noSSAO = true;
    root.add(plume);
    caissonPlumes.push(plume);
  }

  const safetyRope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, wpW, 6), steelMat);
  safetyRope.rotation.z = Math.PI / 2;
  safetyRope.position.set(wx(wpCx), 0.05, wz(243.2));
  root.add(safetyRope);
  const floatBuoyGeo = new THREE.SphereGeometry(0.13, 8, 6);
  const buoyMatRed = new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.3 });
  const buoyMatWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  for (let fb = 0; fb < 16; fb++) {
    const fMesh = new THREE.Mesh(floatBuoyGeo, fb % 2 === 0 ? buoyMatRed : buoyMatWhite);
    fMesh.position.set(wx(193.5 + fb * 2.1), 0.05, wz(243.2));
    root.add(fMesh);
  }

  // High-Resolution Asymmetric Breaking Wave Mesh (40 x 58 vertices) + Wet Swash Whitewater
  const waveGeo = new THREE.PlaneGeometry(wpW + 0.16, 50.4, 40, 58);
  waveGeo.rotateX(-Math.PI / 2);
  const wavePosCount = waveGeo.attributes.position.count;
  waveGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(wavePosCount * 3), 3));
  const waveMesh = new THREE.Mesh(waveGeo, waveWaterMat);
  waveMesh.position.set(wx(wpCx), 0.04, wz(221.8));
  waveMesh.receiveShadow = true;
  waveMesh.userData.noSSAO = true;
  root.add(waveMesh);
  map.waterMeshes.push(waveMesh);

  const swashGeo = new THREE.PlaneGeometry(wpW - 0.6, 5.4, 36, 10);
  swashGeo.rotateX(-Math.PI / 2);
  const swashMat = new THREE.MeshStandardMaterial({
    color: 0xf4fdff,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.25,
    roughness: 0.26,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  swashMat.userData.dynamic = true;
  const swashMesh = new THREE.Mesh(swashGeo, swashMat);
  swashMesh.position.set(wx(wpCx), 0.07, wz(198.4));
  swashMesh.userData.noSSAO = true;
  root.add(swashMesh);

  // Staggered Curved Surf Whitecap Strips surfing forward along breaking swells!
  const surfCrestMat = new THREE.MeshStandardMaterial({
    color: 0xf6fdff,
    emissive: 0x99f0ff,
    emissiveIntensity: 0.28,
    roughness: 0.22,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const surfCrests = [];
  for (let sc = 0; sc < 2; sc++) {
    const cg = new THREE.PlaneGeometry(wpW - 1.2, 1.35, 24, 2);
    cg.rotateX(-Math.PI / 2);
    const cm = new THREE.Mesh(cg, surfCrestMat);
    cm.position.set(wx(wpCx), 0.20, wz(210 + sc * 18));
    cm.userData.noSSAO = true;
    root.add(cm);
    surfCrests.push({ mesh: cm, offset: sc * 0.5 });
  }

  // Timber Lifeguard Watchtower + Shade Canopy + Torpedo Buoy
  pushBox(1.8, 2.35, 1.8, 0x92623a, 190.2, 1.18, 214.0, 0, 0, 0, true, 'wp_lifeguard');
  pushBox(2.2, 0.18, 2.2, 0xfef3c7, 190.2, 2.42, 214.0);
  const lgPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.3, 8), woodMat);
  lgPole.position.set(wx(190.2), 3.45, wz(214.0));
  const lgCanopy = new THREE.Mesh(
    new THREE.ConeGeometry(1.55, 0.55, 8),
    new THREE.MeshStandardMaterial({ map: getStripedFabricTexture('#ef4444', '#ffffff'), roughness: 0.65 })
  );
  lgCanopy.position.set(wx(190.2), 4.55, wz(214.0));
  const rescueTorpedo = new THREE.Mesh(new THREE.CapsuleGeometry(0.10, 0.48, 4, 8), accentCoralMat);
  rescueTorpedo.position.set(wx(191.2), 1.75, wz(214.0));
  rescueTorpedo.rotation.z = 0.25;
  const buoyRing = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.085, 10, 18), accentCoralMat);
  buoyRing.position.set(wx(191.2), 1.75, wz(214.8));
  buoyRing.rotation.y = Math.PI / 2;
  root.add(lgPole, lgCanopy, rescueTorpedo, buoyRing);

  // =========================================================================
  // 3. ZONE B — WALKABLE SWITCHBACK STAIR TOWER, BOLTED STEEL JOINTS & 5 REAL SLIDES
  // =========================================================================
  const splashChurnRings = [];
  const buildCatchPool = (minX, maxX, minZ, maxZ) => {
    const cw = maxX - minX;
    const cd = maxZ - minZ;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.25, cd), tileMat);
    floor.position.set(wx(cx), -1.24, wz(cz));
    floor.receiveShadow = true;
    root.add(floor);
    const cCaustics = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.6, cd - 0.6), causticsMat);
    cCaustics.rotation.x = -Math.PI / 2;
    cCaustics.position.set(wx(cx), -1.08, wz(cz));
    cCaustics.userData.noSSAO = true;
    root.add(cCaustics);
    for (const sx of [-1, 1]) {
      const wM = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.35, cd + 0.6), tileMat);
      wM.position.set(wx(cx + sx * (cw * 0.5 + 0.3)), -0.60, wz(cz));
      root.add(wM);
      pushBox(0.95, 0.14, cd + 0.8, 0xeae5dc, cx + sx * (cw * 0.5 + 0.3), 0.10, cz);
    }
    for (const sz of [-1, 1]) {
      const wM = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.6, 1.35, 0.6), tileMat);
      wM.position.set(wx(cx), -0.60, wz(cz + sz * (cd * 0.5 + 0.3)));
      root.add(wM);
      pushBox(cw + 0.8, 0.14, 0.95, 0xeae5dc, cx, 0.10, cz + sz * (cd * 0.5 + 0.3));
    }
    const surfSegX = Math.max(14, Math.round(cw));
    const surfSegZ = Math.max(14, Math.round(cd));
    const surfGeo = new THREE.PlaneGeometry(cw + 0.24, cd + 0.24, surfSegX, surfSegZ);
    surfGeo.rotateX(-Math.PI / 2);
    const surf = new THREE.Mesh(surfGeo, poolWaterMat);
    surf.position.set(wx(cx), 0.02, wz(cz));
    surf.userData.noSSAO = true;
    root.add(surf);
    map.waterMeshes.push(surf);
    addPoolLadder(maxX - 0.05, cz, Math.PI);
  };

  buildCatchPool(190, 226, 174, 189);
  buildCatchPool(190, 202, 158, 173);

  // Perimeter Tower Structural Steel Columns with Octagonal Plinths, Bolted Joint Nodes & X-Bracing!
  // Kept strictly along outer margins so stair climbs & landings stay 100% open & walkable!
  for (const [tx, tz] of [[204.2, 162.3], [215.8, 162.3], [204.15, 171.0], [215.85, 171.0]]) {
    pushBox(0.38, 14.5, 0.38, 0x334155, tx, 7.25, tz, 0, 0, 0, true, 'wp_tower_col');
    pushBox(0.95, 0.36, 0.95, 0x94a3b8, tx, 0.18, tz);
    addSteelJoint(tx, 7.0, tz, 1.45);
    addSteelJoint(tx, 14.3, tz, 1.45);
  }
  // North Switchback Landing Outer Columns (lx: 200.5, 210.0, 219.5 at lz: 158.8) + Upper South Turn Column (200.5, 174.1)
  for (const [px, pz, ph] of [[200.5, 158.8, 7.2], [210.0, 158.8, 7.2], [219.5, 158.8, 7.2], [200.5, 174.1, 14.5], [204.0, 174.1, 14.5]]) {
    pushBox(0.30, ph, 0.30, 0x334155, px, ph * 0.5, pz);
    pushBox(0.75, 0.30, 0.75, 0x94a3b8, px, 0.16, pz);
    addSteelJoint(px, ph - 0.15, pz, 1.25);
  }
  for (const by of [3.6, 10.8]) {
    pushBox(12.6, 0.15, 0.15, 0x475569, 210.0, by, 171.2, 0, 0, 0.54);
    pushBox(12.6, 0.15, 0.15, 0x475569, 210.0, by, 171.2, 0, 0, -0.54);
  }

  // Mid Launch Deck (7.2m) + North Switchback Sky-Landing (7.2m, lz 158.7..162.1 bridging Flight 1 -> Mid Deck -> Flight 2!)
  pushBox(12.0, 0.40, 9.2, 0xcbd5e1, 210.0, 7.01, 166.6);
  pushBox(19.6, 0.40, 3.6, 0x94a3b8, 210.1, 7.01, 160.4);
  // Top Launch Deck (14.5m) + West Upper Turn Landing (14.5m, lx 200.3..205.1, lz 171.8..174.4 bridging Flight 2 -> Top Deck!)
  pushBox(12.0, 0.40, 9.2, 0xd8e2ec, 210.0, 14.31, 166.6);
  pushBox(4.8, 0.40, 2.8, 0xcbd5e1, 202.7, 14.31, 173.0);

  // High Tower Shade Canopy (Y = 19.3m)
  for (const sx of [-1, 1]) pushBox(0.24, 4.8, 0.24, 0xe2e8f0, 210 + sx * 5.6, 16.9, 166.5);
  pushBox(12.6, 0.22, 9.6, 0x0284c7, 210.0, 19.3, 166.5);
  const towerSign = createAtlasSignMesh(11.0, 1.5, 'AQUA THRILL TOWER', '#0c4a6e', '#fde047', '5 MEGA SLIDES • STAIRS & LIFT', true, 0);
  towerSign.position.set(wx(210.0), 18.2, wz(171.35));
  root.add(towerSign);

  // Express Lift Boarding Kiosk cleanly positioned East of stairs (lx=221.2, lz=172.4 -> zero stair overlap!)
  pushBox(2.0, 2.2, 2.0, 0x0284c7, 221.2, 1.1, 172.4, 0, 0, 0, false);
  const liftSign = createAtlasSignMesh(2.8, 1.3, 'SLIDE LIFT [E]', '#0f172a', '#4ade80', '14.5M EXPRESS OR CLIMB STAIRS', true, 0);
  liftSign.position.set(wx(221.2), 2.55, wz(172.52));
  const liftSignBack = createAtlasSignMesh(2.8, 1.3, 'SLIDE LIFT [E]', '#0f172a', '#4ade80', '14.5M EXPRESS OR CLIMB STAIRS', true, Math.PI);
  liftSignBack.position.set(wx(221.2), 2.55, wz(172.28));
  root.add(liftSign, liftSignBack);

  // Walkable Architectural Steel Stair Flights with Open Non-Slip Treads, C-Stringers, Balusters & Joint Collars!
  const buildStairFlight = (xCenter, w, zStart, zEnd, yStart, yEnd, steps = 22) => {
    const dz = (zEnd - zStart) / steps;
    const dy = (yEnd - yStart) / steps;
    for (let s = 0; s < steps; s++) {
      const sz = zStart + (s + 0.5) * dz;
      const sy = yStart + (s + 0.5) * dy;
      pushBox(w - 0.14, 0.12, Math.abs(dz) + 0.06, 0x334155, xCenter, sy - 0.06, sz);
      pushBox(w - 0.24, 0.04, Math.abs(dz) * 0.72, 0xcbd5e1, xCenter, sy + 0.01, sz);
      if (s % 2 === 0 || s === steps - 1) {
        for (const sx of [-1, 1]) {
          pushBox(0.06, 0.98, 0.06, 0xd8e2ec, xCenter + sx * (w * 0.48), sy + 0.46, sz);
        }
      }
    }
    const len = Math.hypot(zEnd - zStart, yEnd - yStart);
    const ang = Math.atan2(yEnd - yStart, zEnd - zStart);
    for (const sx of [-1, 1]) {
      const rx = xCenter + sx * (w * 0.48);
      pushBox(0.10, 0.10, len, 0xe2e8f0, rx, (yStart + yEnd) * 0.5 + 0.94, (zStart + zEnd) * 0.5, -ang);
      pushBox(0.06, 0.06, len, 0x94a3b8, rx, (yStart + yEnd) * 0.5 + 0.52, (zStart + zEnd) * 0.5, -ang);
      pushBox(0.12, 0.28, len, 0x475569, xCenter + sx * (w * 0.50), (yStart + yEnd) * 0.5 - 0.16, (zStart + zEnd) * 0.5, -ang);
      addSteelJoint(rx, yStart + 0.94, zStart, 0.72);
      addSteelJoint(rx, yEnd + 0.94, zEnd, 0.72);
    }
  };
  buildStairFlight(218.0, 3.6, 172.0, 162.0, 0.04, 7.21, 22);
  buildStairFlight(202.2, 3.6, 162.0, 172.0, 7.21, 14.51, 22);

  // Guardrails ONLY along Outer Perimeter Edges (leaving Flight 1 -> Switchback -> Mid Deck -> Flight 2 -> Top Deck 100% OPEN!)
  const addRailSpan = (lx1, lz1, lx2, lz2, yBase) => {
    const dx = lx2 - lx1, dz = lz2 - lz1;
    const len = Math.hypot(dx, dz);
    const cx = (lx1 + lx2) * 0.5, cz = (lz1 + lz2) * 0.5;
    const rotY = Math.atan2(dx, dz);
    pushBox(0.08, 0.08, len, 0xe2e8f0, cx, yBase + 0.94, cz, 0, rotY, 0);
    pushBox(0.06, 0.06, len, 0x94a3b8, cx, yBase + 0.52, cz, 0, rotY, 0);
    const nPosts = Math.max(2, Math.round(len / 1.8));
    for (let p = 0; p <= nPosts; p++) {
      const u = p / nPosts;
      const px = lx1 + dx * u, pz = lz1 + dz * u;
      pushBox(0.07, 0.98, 0.07, 0xcbd5e1, px, yBase + 0.48, pz);
      if (p === 0 || p === nPosts) addSteelJoint(px, yBase + 0.94, pz, 0.68);
    }
  };
  // North Switchback Landing Outer Guardrails (Y = 7.21m)
  addRailSpan(200.4, 158.7, 219.8, 158.7, 7.21);
  addRailSpan(219.8, 158.7, 219.8, 162.0, 7.21);
  addRailSpan(200.4, 158.7, 200.4, 162.0, 7.21);
  // Top Launch Deck & Upper Turn Landing Outer Guardrails (Y = 14.51m)
  addRailSpan(204.2, 162.0, 215.8, 162.0, 14.51);
  addRailSpan(215.8, 162.0, 215.8, 171.2, 14.51);
  addRailSpan(200.4, 172.0, 200.4, 174.4, 14.51);
  addRailSpan(200.4, 174.4, 205.1, 174.4, 14.51);

  // 5 Signature Real 3D Water Slides with Bolted Flanges, Joints, Tornado Mega-Funnel & Skim-Out Channels!
  const slideDefs = [
    {
      id: 'cobra_spiral',
      name: 'King Cobra Yellow Spiral (14.5m)',
      launchPos: new THREE.Vector3(wx(213.8), 14.5, wz(170.4)),
      color: 0xfacc15,
      enclosed: false,
      radius: 0.76,
      funnelRange: null,
      points: [
        [213.8, 14.96, 171.3],
        [219.8, 12.6, 175.6],
        [223.8, 10.1, 182.2],
        [219.2, 7.6, 188.6],
        [210.8, 5.2, 187.4],
        [206.5, 2.9, 181.2],
        [211.2, 1.0, 177.2],
        [217.5, 0.35, 180.5],
      ],
      splashEnd: new THREE.Vector3(wx(218.5), 0.0, wz(181.2)),
    },
    {
      id: 'blue_tsunami',
      name: 'Blue Tsunami Freefall (14.5m)',
      launchPos: new THREE.Vector3(wx(209.6), 14.5, wz(170.4)),
      color: 0x0ea5e9,
      enclosed: true,
      radius: 0.74,
      funnelRange: null,
      points: [
        [209.6, 14.95, 171.3],
        [209.5, 11.4, 174.4],
        [209.5, 6.2, 176.8],
        [209.5, 3.0, 179.4],
        [209.5, 1.25, 182.8],
        [209.5, 0.36, 186.2],
      ],
      splashEnd: new THREE.Vector3(wx(209.5), 0.0, wz(186.8)),
    },
    {
      id: 'kamikaze_red',
      name: 'Red Kamikaze Twin Racer (14.5m)',
      launchPos: new THREE.Vector3(wx(205.6), 14.5, wz(170.4)),
      color: 0xef4444,
      enclosed: false,
      radius: 0.72,
      funnelRange: null,
      points: [
        [205.6, 14.94, 171.3],
        [203.2, 11.2, 174.4],
        [201.4, 7.6, 177.4],
        [200.2, 5.2, 180.6],
        [199.6, 2.2, 183.6],
        [199.5, 0.36, 186.6],
      ],
      splashEnd: new THREE.Vector3(wx(199.5), 0.0, wz(187.2)),
    },
    {
      id: 'tornado_bowl',
      name: 'Tornado Mega-Funnel Bowl (7.2m)',
      launchPos: new THREE.Vector3(wx(204.5), 7.2, wz(166.8)),
      color: 0xa855f7,
      enclosed: false,
      radius: 0.86,
      funnelRange: [0.22, 0.74, 1.48],
      points: [
        [203.6, 7.72, 166.8],
        [199.8, 5.9, 165.4],
        [196.2, 4.4, 162.4],
        [193.0, 2.9, 166.4],
        [195.8, 1.6, 170.4],
        [199.0, 0.40, 166.8],
      ],
      splashEnd: new THREE.Vector3(wx(198.6), 0.0, wz(165.8)),
    },
    {
      id: 'boomerang_emerald',
      name: 'Aqua Boomerango Tidal Drop (7.2m)',
      launchPos: new THREE.Vector3(wx(214.0), 7.2, wz(167.2)),
      color: 0x10b981,
      enclosed: false,
      radius: 0.82,
      funnelRange: [0.42, 0.76, 0.65],
      points: [
        [214.8, 7.72, 167.6],
        [221.2, 5.6, 170.8],
        [225.4, 3.0, 175.8],
        [224.2, 0.95, 181.2],
        [222.2, 0.04, 185.0],
      ],
      splashEnd: new THREE.Vector3(wx(221.6), 0.0, wz(185.6)),
    },
  ];

  const goLampMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.8 });
  const goLampGeo = new THREE.SphereGeometry(0.09, 8, 6);
  const foamMatSplash = new THREE.MeshStandardMaterial({
    color: 0xf6feff,
    emissive: 0x94dff5,
    emissiveIntensity: 0.16,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const foamInnerGeo = new THREE.CircleGeometry(0.95, 14);
  const slides = slideDefs.map((sd) => {
    const vecs = sd.points.map(([lx, y, lz]) => new THREE.Vector3(wx(lx), y, wz(lz)));
    const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.45);
    const { troughGeo, waterGeo } = buildWaterSlideGeometry(curve, sd.radius, 64, sd.enclosed, sd.funnelRange);

    // High-gloss wet fiberglass slide shell (standard PBR + animated rushing water film sheen + flange seam darkening)
    const chuteMat = new THREE.MeshStandardMaterial({
      color: sd.color,
      normalMap: waterNorm,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: waterRough,
      roughness: 0.065,
      metalness: 0.14,
      envMapIntensity: 2.05,
      transparent: sd.enclosed,
      opacity: sd.enclosed ? 0.88 : 1.0,
      side: THREE.DoubleSide,
    });
    chuteMat.customProgramCacheKey = () => 'wet-fiberglass';
    chuteMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = waterShaderUniforms.uWaterTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vChuteUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvChuteUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWaterTime;\nvarying vec2 vChuteUv;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float seamSeg = smoothstep(0.022, 0.0, abs(fract(vChuteUv.y * 8.0) - 0.5));
          diffuseColor.rgb *= (1.0 - seamSeg * 0.22);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float wetBand = smoothstep(-0.3, 0.65, abs(vChuteUv.x - 0.5));
          roughnessFactor = mix(0.032, 0.12, wetBand);`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float waterFilm = pow(max(0.0, sin(vChuteUv.y * 28.0 - uWaterTime * 9.5 + sin(vChuteUv.x * 18.0) * 1.6)), 6.0);
          totalEmissiveRadiance += vec3(0.42, 0.82, 0.96) * waterFilm * 0.16;`
        );
    };
    const troughMesh = new THREE.Mesh(troughGeo, chuteMat);
    troughMesh.castShadow = false;
    troughMesh.receiveShadow = true;
    root.add(troughMesh);

    const streamMesh = new THREE.Mesh(waterGeo, slideStreamMat);
    streamMesh.userData.noSSAO = true;
    root.add(streamMesh);

    // Chrome Hydro-Water Supply Pipe, Animated Water Feed Nozzle, Grab-Bar & GO Beacon at launch mouth!
    const pStart = sd.launchPos;
    const feedPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.35, 8), chromeMat);
    feedPipe.position.set(pStart.x + 0.55, pStart.y + 0.55, pStart.z - 0.15);
    const feedJet = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 0.42, 8), slideStreamMat);
    feedJet.position.set(pStart.x + 0.32, pStart.y + 0.22, pStart.z + 0.12);
    feedJet.rotation.z = 0.72;
    const grabBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.25, 8), chromeMat);
    grabBar.rotation.z = Math.PI / 2;
    grabBar.position.set(pStart.x, pStart.y + 1.02, pStart.z + 0.25);
    const goLamp = new THREE.Mesh(goLampGeo, goLampMat);
    goLamp.position.set(pStart.x - 0.55, pStart.y + 1.08, pStart.z + 0.1);
    root.add(feedPipe, feedJet, grabBar, goLamp);

    // Engineered Bolted Twin-Leg Steel Support Trusses + Diagonal X-Bracing + Curved Cradle Saddles!
    for (const su of [0.22, 0.48, 0.74]) {
      const sp = curve.getPointAt(su);
      const tang = curve.getTangentAt(su).normalize();
      const perp = new THREE.Vector3(-tang.z, 0, tang.x).normalize();
      const colH = Math.max(0.5, sp.y - 0.22);
      const spread = 0.52 + Math.min(0.45, colH * 0.04);

      for (const side of [-1, 1]) {
        const bx = sp.x + perp.x * spread * side;
        const bz = sp.z + perp.z * spread * side;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, colH, 6), supportPylonMat);
        leg.position.set(bx, colH * 0.5, bz);
        leg.castShadow = false;
        const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.24, 8), steelMat);
        baseFoot.position.set(bx, 0.12, bz);
        const gusset = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), flangeMat);
        gusset.position.set(bx, Math.max(0.26, colH - 0.15), bz);
        root.add(leg, baseFoot, gusset);
      }
      // Horizontal Truss Cross-Beam + Diagonal Steel X-Brace under slide
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(spread * 2.15, 0.16, 0.18), steelMat);
      crossBeam.position.set(sp.x, sp.y - 0.24, sp.z);
      crossBeam.rotation.y = Math.atan2(tang.x, tang.z);
      root.add(crossBeam);

      if (colH > 3.2) {
        const braceLen = Math.hypot(spread * 2.0, colH * 0.45);
        for (const signB of [-1, 1]) {
          const xb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, braceLen, 6), steelMat);
          xb.position.set(sp.x, colH * 0.48, sp.z);
          xb.rotation.y = Math.atan2(tang.x, tang.z);
          xb.rotateZ(signB * Math.atan2(spread * 2.0, colH * 0.45));
          root.add(xb);
        }
      }
    }
    for (const su of [0.16, 0.32, 0.48, 0.64, 0.80, 0.92]) {
      const sp = curve.getPointAt(su);
      const tang = curve.getTangentAt(su).normalize();
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(sd.radius + 0.05, 0.048, 6, 14, sd.enclosed ? Math.PI * 2 : Math.PI * 1.04),
        flangeMat
      );
      band.position.copy(sp);
      band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tang);
      if (!sd.enclosed) band.rotateZ(Math.PI * 0.98);
      root.add(band);
    }

    const foamInner = new THREE.Mesh(foamInnerGeo, foamMatSplash);
    foamInner.rotation.x = -Math.PI / 2;
    foamInner.position.set(sd.splashEnd.x, 0.05, sd.splashEnd.z);
    foamInner.userData.noSSAO = true;
    root.add(foamInner);
    splashChurnRings.push({ x: sd.splashEnd.x, z: sd.splashEnd.z, mesh: foamInner });

    return { ...sd, curve, length: curve.getLength() };
  });

  // =========================================================================
  // 4. ZONE C — SUBARNAREKHA LAZY RIVER, WATERFALL CLIFF & TROPICAL ISLAND
  // =========================================================================
  const lrCx = 251;
  const lrCz = 214;
  const lrRx = 14.5;
  const lrRz = 27.5;
  const lrHalfW = 2.85;

  const riverSegs = 64;
  const lrLatSteps = 4;
  const bedPos = [];
  const bedUv = [];
  const bedIdx = [];
  const wPos = [];
  const wUv = [];
  const wIdx = [];
  for (let i = 0; i <= riverSegs; i++) {
    const a = (i / riverSegs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx = ca * lrRz;
    const nz = sa * lrRx;
    const nLen = Math.hypot(nx, nz) || 1;
    const ox = nx / nLen;
    const oz = nz / nLen;
    const cx = lrCx + ca * lrRx;
    const cz = lrCz + sa * lrRz;

    const ix = wx(cx - ox * lrHalfW);
    const iz = wz(cz - oz * lrHalfW);
    const ex = wx(cx + ox * lrHalfW);
    const ez = wz(cz + oz * lrHalfW);
    bedPos.push(ix, -1.08, iz, ex, -1.08, ez);
    bedUv.push(0, (i / riverSegs) * 16, 1, (i / riverSegs) * 16);

    for (let kLat = 0; kLat <= lrLatSteps; kLat++) {
      const uLat = kLat / lrLatSteps;
      const latOff = (uLat * 2 - 1) * lrHalfW;
      wPos.push(wx(cx + ox * latOff), 0.02, wz(cz + oz * latOff));
      wUv.push(uLat, (i / riverSegs) * 16);
    }

    if (i < riverSegs) {
      const k = i * 2;
      bedIdx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      const wStride = lrLatSteps + 1;
      for (let kLat = 0; kLat < lrLatSteps; kLat++) {
        const wa = i * wStride + kLat;
        const wb = (i + 1) * wStride + kLat;
        wIdx.push(wa, wb, wa + 1, wa + 1, wb, wb + 1);
      }
      const wallMidInX = cx - ox * (lrHalfW + 0.25);
      const wallMidInZ = cz - oz * (lrHalfW + 0.25);
      const wallMidExX = cx + ox * (lrHalfW + 0.25);
      const wallMidExZ = cz + oz * (lrHalfW + 0.25);
      const rotY = Math.atan2(ox, oz);
      pushBox(3.1, 0.14, 0.55, 0xeae5dc, wallMidInX, 0.09, wallMidInZ, 0, rotY, 0);
      pushBox(3.1, 0.14, 0.55, 0xeae5dc, wallMidExX, 0.09, wallMidExZ, 0, rotY, 0);
    }
  }
  const lrBedGeo = new THREE.BufferGeometry();
  lrBedGeo.setAttribute('position', new THREE.Float32BufferAttribute(bedPos, 3));
  lrBedGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bedUv, 2));
  lrBedGeo.setIndex(bedIdx);
  lrBedGeo.computeVertexNormals();
  const lrBedMesh = new THREE.Mesh(lrBedGeo, tileMat);
  lrBedMesh.receiveShadow = true;
  root.add(lrBedMesh);

  const lrWaterGeo = new THREE.BufferGeometry();
  lrWaterGeo.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
  lrWaterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
  lrWaterGeo.setIndex(wIdx);
  lrWaterGeo.computeVertexNormals();
  const lrWaterMesh = new THREE.Mesh(lrWaterGeo, lazyRiverWaterMat);
  lrWaterMesh.userData.noSSAO = true;
  root.add(lrWaterMesh);
  map.waterMeshes.push(lrWaterMesh);

  const islGeo = new THREE.CylinderGeometry(lrRx - lrHalfW - 0.12, lrRx - lrHalfW - 0.12, 1.24, 34);
  islGeo.scale(1, 1, (lrRz - lrHalfW - 0.12) / (lrRx - lrHalfW - 0.12));
  const islMesh = new THREE.Mesh(islGeo, mossIslandMat);
  islMesh.position.set(wx(lrCx), -0.47, wz(lrCz));
  islMesh.receiveShadow = true;
  root.add(islMesh);

  for (const [rx, ry, rz, rad, sx, sy, sz] of [
    [251, 1.6, 196.2, 2.5, 1.3, 1.0, 0.9],
    [248.4, 1.0, 196.6, 1.9, 1.1, 0.85, 1.0],
    [253.6, 1.05, 196.8, 2.0, 1.1, 0.9, 1.0],
    [251.0, 3.0, 197.2, 1.8, 1.2, 0.95, 0.85],
    [249.2, 2.1, 197.6, 1.5, 1.0, 1.1, 0.9],
    [252.8, 2.2, 197.8, 1.4, 1.0, 1.1, 0.9],
  ]) {
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), wetRockMat);
    rk.scale.set(sx, sy, sz);
    rk.position.set(wx(rx), ry, wz(rz));
    root.add(rk);
  }
  const grottoFallMat = new THREE.MeshStandardMaterial({
    color: 0xbaf4ff,
    map: slideWaterTex,
    emissive: 0x0e7490,
    emissiveIntensity: 0.3,
    transparent: true,
    opacity: 0.84,
    roughness: 0.10,
    side: THREE.DoubleSide,
  });
  for (const [fx, fy, fw, fh, fz] of [[251.0, 1.45, 2.8, 3.1, 193.5], [248.8, 1.05, 1.3, 2.2, 194.2], [253.2, 1.10, 1.4, 2.3, 194.2]]) {
    const gf = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), grottoFallMat);
    gf.position.set(wx(fx), fy, wz(fz));
    gf.rotation.x = 0.24;
    root.add(gf);
  }
  const wfFoam = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 3.2, 24),
    new THREE.MeshStandardMaterial({ color: 0xf4feff, transparent: true, opacity: 0.58, depthWrite: false })
  );
  wfFoam.rotation.x = -Math.PI / 2;
  wfFoam.position.set(wx(251.0), 0.05, wz(192.6));
  wfFoam.userData.noSSAO = true;
  root.add(wfFoam);

  const fernGeo = new THREE.DodecahedronGeometry(0.75, 1);
  const fernMat = new THREE.MeshStandardMaterial({ color: 0x2f7d32, map: palmTex, roughness: 0.82 });
  for (const [fx, fz] of [[246, 204], [256, 208], [247, 221], [255, 227], [250, 232]]) {
    const fern = new THREE.Mesh(fernGeo, fernMat);
    fern.scale.set(1.2, 0.55, 1.2);
    fern.position.set(wx(fx), 0.35, wz(fz));
    root.add(fern);
  }

  for (let s = 0; s < 16; s++) {
    const u = (s + 0.5) / 16;
    const bx = 231.5 + u * 10.0;
    const by = 0.08 + Math.sin(u * Math.PI) * 1.55;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 4.2), woodMat);
    plank.position.set(wx(bx), by, wz(214.0));
    root.add(plank);
    if (s === 4 || s === 11) {
      for (const sz of [-1.75, 1.75]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, by + 1.15, 8), woodMat);
        pier.position.set(wx(bx), (by - 1.15) * 0.5, wz(214.0 + sz));
        root.add(pier);
      }
    }
    if (s % 2 === 0 || s === 0 || s === 15) {
      for (const sz of [-1.95, 1.95]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.96, 0.12), woodMat);
        post.position.set(wx(bx), by + 0.48, wz(214.0 + sz));
        root.add(post);
        if (s === 0 || s === 15) {
          const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), brassMat);
          cap.position.set(wx(bx), by + 1.02, wz(214.0 + sz));
          root.add(cap);
        }
      }
    }
    if (s < 15) {
      const u2 = (s + 1.5) / 16;
      const bx2 = 231.5 + u2 * 10.0;
      const by2 = 0.08 + Math.sin(u2 * Math.PI) * 1.55;
      const rLen = Math.hypot(bx2 - bx, by2 - by) + 0.06;
      const rAng = Math.atan2(by2 - by, bx2 - bx);
      for (const sz of [-1.95, 1.95]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(rLen, 0.10, 0.12), woodMat);
        rail.position.set(wx((bx + bx2) * 0.5), (by + by2) * 0.5 + 0.94, wz(214.0 + sz));
        rail.rotation.z = rAng;
        root.add(rail);
      }
    }
  }

  pushBox(2.4, 0.22, 4.6, 0x92623a, 232.2, 0.12, 202.0);
  pushBox(0.16, 1.85, 0.16, 0x78350f, 231.2, 0.95, 202.0);
  pushBox(0.12, 1.06, 3.28, 0x082f49, 231.2, 1.68, 202.0);
  const tubeDockSign = createAtlasSignMesh(3.2, 1.0, 'LAZY RIVER [F]', '#0c4a6e', '#fde047', 'HOP ON FLOAT TUBE', true, -Math.PI / 2);
  tubeDockSign.position.set(wx(231.12), 1.68, wz(202.0));
  const tubeDockSignEast = createAtlasSignMesh(3.2, 1.0, 'LAZY RIVER [F]', '#0c4a6e', '#fde047', 'HOP ON FLOAT TUBE', true, Math.PI / 2);
  tubeDockSignEast.position.set(wx(231.28), 1.68, wz(202.0));
  root.add(tubeDockSign, tubeDockSignEast);

  for (const sz of [-0.65, 0.65]) pushBox(0.12, 1.8, 0.12, 0x78350f, 230.2, 0.9, 206.0 + sz);
  const spTubeGeo = new THREE.TorusGeometry(0.55, 0.18, 10, 18);
  for (const [ry, rCol] of [[0.45, 0x22d3ee], [1.05, 0xf97316]]) {
    const spTube = new THREE.Mesh(spTubeGeo, new THREE.MeshStandardMaterial({ color: rCol, roughness: 0.18, metalness: 0.14 }));
    spTube.position.set(wx(230.2), ry, wz(206.0));
    spTube.rotation.x = Math.PI / 2;
    root.add(spTube);
  }

  const tubeCols = [0xf43f5e, 0xfacc15, 0x22d3ee, 0x4ade80, 0xf97316, 0xc084fc];
  const floatTubes = [];
  const tubeGeo = new THREE.TorusGeometry(0.68, 0.25, 14, 26);
  tubeGeo.rotateX(Math.PI / 2);
  const innerRimGeo = new THREE.TorusGeometry(0.47, 0.06, 8, 20);
  innerRimGeo.rotateX(Math.PI / 2);
  const handleGeo = new THREE.TorusGeometry(0.11, 0.025, 6, 12, Math.PI);
  for (let i = 0; i < 6; i++) {
    const tGrp = new THREE.Group();
    const tMat = new THREE.MeshStandardMaterial({
      color: tubeCols[i],
      roughness: 0.16,
      metalness: 0.14,
      envMapIntensity: 1.4,
    });
    const tBody = new THREE.Mesh(tubeGeo, tMat);
    const tTrim = new THREE.Mesh(innerRimGeo, plushCushionMat);
    tTrim.position.y = 0.08;
    tGrp.add(tBody, tTrim);
    for (const sx of [-1, 1]) {
      const hdl = new THREE.Mesh(handleGeo, supportPylonMat);
      hdl.position.set(sx * 0.72, 0.22, 0);
      hdl.rotation.z = -sx * 0.35;
      tGrp.add(hdl);
    }
    const angle = (i / 6) * Math.PI * 2;
    tGrp.position.set(wx(lrCx + Math.cos(angle) * lrRx), 0.14, wz(lrCz + Math.sin(angle) * lrRz));
    root.add(tGrp);
    const occupiedByGuest = i === 1 || i === 4;
    floatTubes.push({ mesh: tGrp, angle, phase: i * 1.1, occupiedByGuest });
  }

  // =========================================================================
  // 5. ZONE D — AQUA FORTRESS PLAY STRUCTURE & GIANT TIPPING BUCKET
  // =========================================================================
  const fCx = 252;
  const fCz = 167;
  const fFloor = new THREE.Mesh(new THREE.BoxGeometry(32, 0.22, 22), tileMat);
  fFloor.position.set(wx(fCx), -0.66, wz(fCz));
  fFloor.receiveShadow = true;
  root.add(fFloor);
  const fCaustics = new THREE.Mesh(new THREE.PlaneGeometry(31.2, 21.2), causticsMat);
  fCaustics.rotation.x = -Math.PI / 2;
  fCaustics.position.set(wx(fCx), -0.52, wz(fCz));
  fCaustics.userData.noSSAO = true;
  root.add(fCaustics);
  for (const sx of [-1, 1]) pushBox(0.85, 0.14, 22.8, 0xeae5dc, fCx + sx * 16.3, 0.10, fCz);
  for (const sz of [-1, 1]) pushBox(33.4, 0.14, 0.85, 0xeae5dc, fCx, 0.10, fCz + sz * 11.3);
  const fWaterGeo = new THREE.PlaneGeometry(32.2, 22.2, 34, 24);
  fWaterGeo.rotateX(-Math.PI / 2);
  const fWater = new THREE.Mesh(fWaterGeo, poolWaterMat);
  fWater.position.set(wx(fCx), 0.02, wz(fCz));
  fWater.userData.noSSAO = true;
  root.add(fWater);
  map.waterMeshes.push(fWater);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pushBox(0.42, 7.6, 0.42, 0xf59e0b, fCx + sx * 3.4, 3.6, fCz + sz * 2.8);
      addSteelJoint(fCx + sx * 3.4, 2.55, fCz + sz * 2.8, 1.15);
    }
  }
  pushBox(7.8, 0.34, 6.8, 0x38bdf8, fCx, 2.55, fCz);
  pushBox(4.8, 0.30, 4.4, 0xfacc15, fCx, 5.2, fCz);
  for (const [sx, sCol] of [[-1.6, 0xf43f5e], [1.6, 0x22c55e]]) {
    const kCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(wx(fCx + sx), 2.75, wz(fCz + 3.0)),
      new THREE.Vector3(wx(fCx + sx), 1.55, wz(fCz + 4.8)),
      new THREE.Vector3(wx(fCx + sx), 0.35, wz(fCz + 6.9)),
    ]);
    const { troughGeo, waterGeo } = buildWaterSlideGeometry(kCurve, 0.46, 22, false);
    const kSlide = new THREE.Mesh(troughGeo, new THREE.MeshStandardMaterial({ color: sCol, roughness: 0.14, metalness: 0.14, envMapIntensity: 1.5, side: THREE.DoubleSide }));
    const kWater = new THREE.Mesh(waterGeo, slideStreamMat);
    root.add(kSlide, kWater);
  }
  const paddleWheels = [];
  for (const sx of [-4.2, 4.2]) {
    const wGrp = new THREE.Group();
    wGrp.position.set(wx(fCx + sx), 4.2, wz(fCz));
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.1, 0.45), b % 2 === 0 ? accentCoralMat : accentTealMat);
      blade.rotation.z = (b * Math.PI) / 6;
      wGrp.add(blade);
    }
    root.add(wGrp);
    paddleWheels.push(wGrp);
  }
  const sprayCenters = [
    { x: wx(241), z: wz(162), h: 2.5, r: 1.55 },
    { x: wx(263), z: wz(162), h: 2.5, r: 1.55 },
    { x: wx(241), z: wz(173), h: 2.5, r: 1.55 },
  ];
  const mushroomCapGeo = new THREE.ConeGeometry(1.5, 0.85, 12);
  const mushroomPoleGeo = new THREE.CylinderGeometry(0.14, 0.16, 2.7, 8);
  for (const [mx, mz, col] of [[241, 162, 0xf43f5e], [263, 162, 0xa855f7], [241, 173, 0xf59e0b]]) {
    const pole = new THREE.Mesh(mushroomPoleGeo, steelMat);
    pole.position.set(wx(mx), 1.35, wz(mz));
    const cap = new THREE.Mesh(mushroomCapGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }));
    cap.position.set(wx(mx), 2.75, wz(mz));
    root.add(pole, cap);
  }
  const allSprayOrigins = [
    ...sprayCenters,
    ...splashChurnRings.map((s) => ({ x: s.x, z: s.z, h: 1.25, r: 1.15 })),
  ];
  const sprayCount = allSprayOrigins.length * 14;
  const sprayPos = new Float32Array(sprayCount * 3);
  const sprayGeo = new THREE.BufferGeometry();
  sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayPts = new THREE.Points(
    sprayGeo,
    new THREE.PointsMaterial({ color: 0xe6fbff, size: 0.20, transparent: true, opacity: 0.72, depthWrite: false })
  );
  sprayPts.frustumCulled = false;
  root.add(sprayPts);
  const jetArchMat = new THREE.MeshStandardMaterial({
    color: 0xbaf4ff,
    map: slideWaterTex,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.36,
    roughness: 0.08,
    metalness: 0.16,
    transparent: true,
    opacity: 0.80,
  });
  const fountainArches = [];
  for (const ax of [246, 258]) {
    const jetArch = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.068, 8, 22, Math.PI), jetArchMat);
    jetArch.position.set(wx(ax), 0.05, wz(174.5));
    const nozL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.22, 8), chromeMat);
    nozL.position.set(wx(ax - 2.6), 0.11, wz(174.5));
    const nozR = nozL.clone();
    nozR.position.set(wx(ax + 2.6), 0.11, wz(174.5));
    root.add(jetArch, nozL, nozR);
    fountainArches.push({ cx: wx(ax), z: wz(174.5), r: 2.6 });
  }

  for (const sx of [-1.45, 1.45]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.4, 8), chromeMat);
    arm.position.set(wx(fCx + sx), 6.7, wz(fCz));
    root.add(arm);
  }
  const bucketPivot = new THREE.Group();
  bucketPivot.position.set(wx(fCx), 7.4, wz(fCz));
  const bucketMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.16, metalness: 0.14, envMapIntensity: 1.4 });
  const bucketRimMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28 });
  const bucketBody = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.85, 1.9, 16), bucketMat);
  bucketBody.position.set(0, 0.25, 0);
  const bucketBand = new THREE.Mesh(new THREE.CylinderGeometry(1.28, 1.24, 0.26, 16), bucketRimMat);
  bucketBand.position.set(0, 1.05, 0);
  bucketPivot.add(bucketBody, bucketBand);
  root.add(bucketPivot);

  const dumpDelugeMat = new THREE.MeshStandardMaterial({
    color: 0xcff8ff,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.0,
    roughness: 0.1,
    side: THREE.DoubleSide,
  });
  const dumpDeluge = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 4.0, 7.4, 16, 1, true), dumpDelugeMat);
  dumpDeluge.position.set(wx(fCx), 3.7, wz(fCz + 1.2));
  dumpDeluge.visible = false;
  const dumpRippleMat = new THREE.MeshStandardMaterial({ color: 0xf0fdff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  dumpDelugeMat.userData.dynamic = true;
  dumpRippleMat.userData.dynamic = true;
  const dumpRipple = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.5, 24), dumpRippleMat);
  dumpRipple.rotation.x = -Math.PI / 2;
  dumpRipple.position.set(wx(fCx), 0.06, wz(fCz + 1.2));
  dumpRipple.userData.noSSAO = true;
  root.add(dumpDeluge, dumpRipple);

  // =========================================================================
  // 6. ZONE E — MEGA RAIN DANCE ARENA + POOLSIDE DJ AQUA CONSOLE BOOTH, LOUNGERS & CABANAS
  // =========================================================================
  const rdCx = 233.2;
  const rdCz = 188.8;
  const rdRadius = 6.2;
  const rdCircle = new THREE.Mesh(
    new THREE.CylinderGeometry(rdRadius, rdRadius + 0.14, 0.15, 36),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.42, envMapIntensity: 1.55 })
  );
  rdCircle.position.set(wx(rdCx), 0.085, wz(rdCz));
  rdCircle.receiveShadow = true;
  const rdGrate = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.06, 8, 32), chromeMat);
  rdGrate.rotation.x = Math.PI / 2;
  rdGrate.position.set(wx(rdCx), 0.165, wz(rdCz));
  const rdInnerGrate = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.05, 8, 24), brassMat);
  rdInnerGrate.rotation.x = Math.PI / 2;
  rdInnerGrate.position.set(wx(rdCx), 0.165, wz(rdCz));
  const rdRingMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.8, roughness: 0.18 });
  rdRingMat.userData.dynamic = true;
  const rdRing = new THREE.Mesh(new THREE.TorusGeometry(rdRadius - 0.14, 0.095, 8, 40), rdRingMat);
  rdRing.rotation.x = Math.PI / 2;
  rdRing.position.set(wx(rdCx), 0.17, wz(rdCz));
  root.add(rdCircle, rdGrate, rdInnerGrate, rdRing);

  // Shimmering wet water film puddles on the Rain Dance basalt floor
  const rdPuddleMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0891b2,
    emissiveIntensity: 0.25,
    roughness: 0.04,
    metalness: 0.28,
    envMapIntensity: 1.75,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  for (const [px, pz, pr] of [[-2.1, 1.4, 1.6], [2.2, -1.2, 1.5], [0.4, 2.8, 1.3], [-1.8, -2.5, 1.4]]) {
    const pd = new THREE.Mesh(new THREE.CircleGeometry(pr, 20), rdPuddleMat);
    pd.rotation.x = -Math.PI / 2;
    pd.position.set(wx(rdCx + px), 0.168, wz(rdCz + pz));
    root.add(pd);
  }

  // 4 Concert Box-Truss Towers, Waterproof Line-Array Speakers, Brass Spray Halos & Rotating Mist Spotlight Beams!
  const rdSpotCones = [];
  const rdBeamMats = [
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide }),
    new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide }),
  ];
  for (let p = 0; p < 4; p++) {
    const ang = (p * Math.PI) / 2 + Math.PI / 4;
    const px = rdCx + Math.cos(ang) * (rdRadius - 0.22);
    const pz = rdCz + Math.sin(ang) * (rdRadius - 0.22);
    pushBox(0.28, 4.95, 0.28, 0x334155, px, 2.48, pz);
    addSteelJoint(px, 4.94, pz, 1.05);
    const spkBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.88, 0.44), flangeMat);
    spkBox.position.set(wx(px), 4.25, wz(pz));
    spkBox.lookAt(wx(rdCx), 2.2, wz(rdCz));
    const subWoof = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.54), flangeMat);
    subWoof.position.set(wx(px), 0.42, wz(pz));
    subWoof.lookAt(wx(rdCx), 0.42, wz(rdCz));
    const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.8, 12, 1, true), rdBeamMats[p % 2]);
    beamCone.position.set(wx(px * 0.65 + rdCx * 0.35), 2.65, wz(pz * 0.65 + rdCz * 0.35));
    beamCone.lookAt(wx(rdCx), 0.2, wz(rdCz));
    beamCone.rotateX(Math.PI / 2);
    rdSpotCones.push(beamCone);
    root.add(spkBox, subWoof, beamCone);
  }
  const rdTopHalo = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.13, 8, 36), steelMat);
  rdTopHalo.rotation.x = Math.PI / 2;
  rdTopHalo.position.set(wx(rdCx), 4.92, wz(rdCz));
  const rdInnerHalo = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.09, 8, 28), chromeMat);
  rdInnerHalo.rotation.x = Math.PI / 2;
  rdInnerHalo.position.set(wx(rdCx), 4.88, wz(rdCz));
  root.add(rdTopHalo, rdInnerHalo);
  for (let n = 0; n < 24; n++) {
    const a = (n / 24) * Math.PI * 2;
    const r = n % 2 === 0 ? 5.55 : 2.95;
    const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.18, 6), brassMat);
    noz.position.set(wx(rdCx + Math.cos(a) * r), 4.78, wz(rdCz + Math.sin(a) * r));
    root.add(noz);
  }

  // Waterproof Poolside DJ Aqua Console Stage (at North Edge lx=233.2, lz=180.6 — change Rain Dance songs here!)
  pushBox(4.4, 0.86, 2.4, 0x0f172a, 233.2, 0.43, 180.6, 0, 0, 0, true, 'wp_dj_stage');
  pushBox(4.5, 0.08, 2.5, 0x06b6d4, 233.2, 0.88, 180.6);
  // Front Boarding Step + Stainless DJ Console Table + Dual Turntables & Glowing Equalizer Banner
  pushBox(2.0, 0.24, 0.55, 0x334155, 233.2, 0.12, 182.05);
  pushBox(2.8, 0.88, 0.72, 0x1e293b, 233.2, 1.32, 181.25, 0, 0, 0, true, 'wp_dj_desk');
  const wpDjSignTex = createDynamicSignTexture('DJ AQUA • RAIN DANCE', '#083344', '#67e8f9', '#1 PAANI WALA DANCE • [E] CHANGE SONG');
  const wpDjSignMat = new THREE.MeshStandardMaterial({
    map: wpDjSignTex,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.52,
    roughness: 0.28,
  });
  const wpDjFrontBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 0.74), wpDjSignMat);
  wpDjFrontBoard.position.set(wx(233.2), 1.32, wz(181.64));
  root.add(wpDjFrontBoard);
  for (const dx of [-0.62, 0.62]) {
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), chromeMat);
    deck.position.set(wx(233.2 + dx), 1.80, wz(181.25));
    const mon = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.62, 0.40), flangeMat);
    mon.position.set(wx(233.2 + dx * 2.75), 1.24, wz(181.25));
    root.add(deck, mon);
  }
  const wpDjMixer = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.08, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0x22d3ee, emissiveIntensity: 0.75 })
  );
  wpDjMixer.position.set(wx(233.2), 1.80, wz(181.25));
  // Tropical Corrugated DJ Booth Shelter Awning (y = 3.55m)
  for (const sx of [-1.95, 1.95]) {
    pushBox(0.14, 2.7, 0.14, 0x38bdf8, 233.2 + sx, 2.22, 179.6);
    pushBox(0.14, 2.7, 0.14, 0x38bdf8, 233.2 + sx, 2.22, 181.55);
  }
  pushBox(4.4, 0.14, 2.6, 0x083a5c, 233.2, 3.60, 180.6, 0.08, 0, 0);
  const wpDjTopBanner = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.78), wpDjSignMat);
  wpDjTopBanner.position.set(wx(233.2), 3.12, wz(181.66));
  root.add(wpDjMixer, wpDjTopBanner);

  // Dense Multi-Layer Rain Showers (140 fast glinting streams) + 36 Popping Floor Splash Rings!
  const rainDropCount = 140;
  const rainDropGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.68, 4);
  const rainDropMat = new THREE.MeshStandardMaterial({ color: 0xcffafe, emissive: 0x38bdf8, emissiveIntensity: 0.55, transparent: true, opacity: 0.74 });
  const rainInst = new THREE.InstancedMesh(rainDropGeo, rainDropMat, rainDropCount);
  const rainDrops = [];
  for (let i = 0; i < rainDropCount; i++) {
    const a = (i / rainDropCount) * Math.PI * 2 * 6.7;
    const r = Math.sqrt((i + 0.5) / rainDropCount) * (rdRadius - 0.55);
    rainDrops.push({ x: wx(rdCx + Math.cos(a) * r), z: wz(rdCz + Math.sin(a) * r), y: 0.25 + ((i * 11) % 45) / 10, spd: 8.2 + (i % 6) * 0.95 });
  }
  const rdSplashCount = 36;
  const rdSplashGeo = new THREE.RingGeometry(0.10, 0.18, 12);
  rdSplashGeo.rotateX(-Math.PI / 2);
  const rdSplashInst = new THREE.InstancedMesh(rdSplashGeo, new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.6, transparent: true, opacity: 0.65, depthWrite: false }), rdSplashCount);
  const rdSplashes = [];
  for (let i = 0; i < rdSplashCount; i++) {
    const a = (i * 2.39996);
    const r = Math.sqrt((i + 0.5) / rdSplashCount) * (rdRadius - 0.6);
    rdSplashes.push({ x: wx(rdCx + Math.cos(a) * r), z: wz(rdCz + Math.sin(a) * r), age: (i / rdSplashCount) });
  }
  root.add(rainInst, rdSplashInst);

  // Instanced animated Rinse Shower droplets & Splash Lagoon Fountain Arch droplets
  const splashDropGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.34, 4);
  const splashDropMat = new THREE.MeshStandardMaterial({ color: 0xdffbff, emissive: 0x38bdf8, emissiveIntensity: 0.42, transparent: true, opacity: 0.78 });
  const showerDropCount = 24;
  const showerDropInst = new THREE.InstancedMesh(splashDropGeo, splashDropMat, showerDropCount);
  const showerDrops = [];
  for (let i = 0; i < showerDropCount; i++) {
    const hd = showerSprayHeads[i % showerSprayHeads.length];
    const ang = i * 2.39996;
    const rad = 0.06 + (i % 4) * 0.065;
    showerDrops.push({
      x: hd.x + Math.cos(ang) * rad,
      z: hd.z + Math.sin(ang) * rad,
      y: 0.15 + ((i * 9) % 21) * 0.10,
      spd: 5.8 + (i % 4) * 0.6,
    });
  }
  root.add(showerDropInst);

  const fountainDropCount = 44;
  const fountainDropInst = new THREE.InstancedMesh(splashDropGeo, splashDropMat, fountainDropCount);
  const fountainDrops = [];
  for (let i = 0; i < fountainDropCount; i++) {
    const arch = fountainArches[i % fountainArches.length];
    const dir = (Math.floor(i / fountainArches.length) % 2 === 0) ? 1 : -1;
    fountainDrops.push({
      arch,
      dir,
      phase: (i / fountainDropCount) % 1,
      spd: 0.68 + (i % 3) * 0.08,
    });
  }
  root.add(fountainDropInst);

  // Pre-allocated 3D interactive ripple rings (hidden when inactive -> zero idle draw calls)
  const ripplePoolGeo = new THREE.RingGeometry(0.18, 0.30, 28);
  ripplePoolGeo.rotateX(-Math.PI / 2);
  const ripplePool = [];
  for (let i = 0; i < 8; i++) {
    const rMat = new THREE.MeshStandardMaterial({
      color: 0xf4fdff,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    const rMesh = new THREE.Mesh(ripplePoolGeo, rMat);
    rMesh.visible = false;
    rMesh.userData.noSSAO = true;
    root.add(rMesh);
    ripplePool.push({ mesh: rMesh, mat: rMat, active: false, age: 0, maxAge: 1.4, maxScale: 3.5 });
  }

  // REAL ERGONOMIC SLATTED TEAK SUN LOUNGERS (pool ke pass sit jisme ham so sakte hai!) + Bolster Pillows + Side Drink Tables!
  const loungerSpots = [];
  const loungerCoords = [
    [229.6, 200.0, -Math.PI / 2], [229.6, 204.5, -Math.PI / 2], [229.6, 209.0, -Math.PI / 2],
    [229.6, 221.0, -Math.PI / 2], [229.6, 225.5, -Math.PI / 2], [229.6, 230.0, -Math.PI / 2],
    [189.8, 224.0, Math.PI / 2], [189.8, 229.0, Math.PI / 2],
    [251.0, 210.0, 0], [251.0, 218.0, Math.PI],
  ];
  const towelTex = getStripedFabricTexture('#0ea5e9', '#ffffff');
  const towelMat = new THREE.MeshStandardMaterial({ map: towelTex, roughness: 0.85 });
  const umbMatOrange = new THREE.MeshStandardMaterial({ map: getStripedFabricTexture('#f97316', '#ffffff'), roughness: 0.68 });
  const umbMatBlue = new THREE.MeshStandardMaterial({ map: towelTex, roughness: 0.68 });
  const lgLegGeo = new THREE.BoxGeometry(0.08, 0.28, 0.08);
  const lgRailGeo = new THREE.BoxGeometry(0.07, 0.09, 1.98);
  const lgArmPostGeo = new THREE.BoxGeometry(0.055, 0.22, 0.055);
  const lgArmRestGeo = new THREE.BoxGeometry(0.09, 0.045, 0.56);
  const lgSeatFrameGeo = new THREE.BoxGeometry(0.76, 0.06, 1.20);
  const lgSeatPadGeo = new THREE.BoxGeometry(0.72, 0.10, 1.18);
  const lgBackFrameGeo = new THREE.BoxGeometry(0.76, 0.055, 0.88);
  const lgBackPadGeo = new THREE.BoxGeometry(0.72, 0.10, 0.86);
  const lgPillowGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.56, 12);
  const lgHingeGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.82, 8);
  const lgTowelGeo = new THREE.BoxGeometry(0.56, 0.035, 0.46);
  const lgPoleGeo = new THREE.CylinderGeometry(0.045, 0.045, 2.35, 8);
  const lgUmbGeo = new THREE.ConeGeometry(1.42, 0.56, 8);
  const lgTblGeo = new THREE.CylinderGeometry(0.24, 0.20, 0.44, 10);
  const lgCocoGeo = new THREE.SphereGeometry(0.095, 8, 6);
  const lgGlassGeo = new THREE.CylinderGeometry(0.055, 0.04, 0.16, 8);
  loungerCoords.forEach(([lx, lz, lyaw], i) => {
    const occupied = i === 0 || i === 4 || i === 8;
    const chGrp = new THREE.Group();
    chGrp.position.set(wx(lx), 0.04, wz(lz));
    chGrp.rotation.y = lyaw;

    // 4 Tapered Teak Legs & Side Rail Stretchers (front = +Z local, headrest backrest = -Z local!)
    for (const sx of [-0.36, 0.36]) {
      for (const sz of [-0.82, 0.80]) {
        const leg = new THREE.Mesh(lgLegGeo, teakLoungerMat);
        leg.position.set(sx, 0.14, sz);
        chGrp.add(leg);
      }
      const rail = new THREE.Mesh(lgRailGeo, teakLoungerMat);
      rail.position.set(sx, 0.28, 0);
      chGrp.add(rail);
      // Curved Teak Armrest + Supports
      const armPostF = new THREE.Mesh(lgArmPostGeo, teakLoungerMat);
      armPostF.position.set(sx, 0.40, 0.08);
      const armPostB = armPostF.clone();
      armPostB.position.z = -0.34;
      const armRest = new THREE.Mesh(lgArmRestGeo, teakLoungerMat);
      armRest.position.set(sx, 0.52, -0.13);
      chGrp.add(armPostF, armPostB, armRest);
    }
    // Lower Flat Mattress (local Z: -0.22 .. +0.96 -> len 1.18, top Y = 0.38!)
    const seatFrame = new THREE.Mesh(lgSeatFrameGeo, teakLoungerMat);
    seatFrame.position.set(0, 0.30, 0.37);
    const seatPad = new THREE.Mesh(lgSeatPadGeo, plushCushionMat);
    seatPad.position.set(0, 0.37, 0.37);
    seatPad.receiveShadow = true;
    // Hinged 24-deg Angled Backrest Frame + Cushion + Rolled Head Pillow (local Z: -0.20 .. -1.04!)
    const backTilt = 0.41; // ~23.5 deg recline matching CharacterRig 'lounger_sunbathe' spine pitch!
    const backGroup = new THREE.Group();
    backGroup.position.set(0, 0.34, -0.20);
    backGroup.rotation.x = backTilt;
    const backFrame = new THREE.Mesh(lgBackFrameGeo, teakLoungerMat);
    backFrame.position.set(0, -0.02, -0.44);
    const backPad = new THREE.Mesh(lgBackPadGeo, plushCushionMat);
    backPad.position.set(0, 0.04, -0.44);
    const headPillow = new THREE.Mesh(lgPillowGeo, bolsterPillowMat);
    headPillow.rotation.z = Math.PI / 2;
    headPillow.position.set(0, 0.13, -0.74);
    backGroup.add(backFrame, backPad, headPillow);

    // Brass hinge joint hardware at recline pivot
    const hingePin = new THREE.Mesh(lgHingeGeo, brassMat);
    hingePin.rotation.z = Math.PI / 2;
    hingePin.position.set(0, 0.31, -0.20);
    chGrp.add(seatFrame, seatPad, backGroup, hingePin);

    if (!occupied && i % 2 === 1) {
      const towel = new THREE.Mesh(lgTowelGeo, towelMat);
      towel.position.set(0, 0.435, 0.55);
      chGrp.add(towel);
    }
    root.add(chGrp);

    if (i % 2 === 0) {
      const pole = new THREE.Mesh(lgPoleGeo, woodMat);
      pole.position.set(wx(lx), 1.2, wz(lz + 0.95));
      const umb = new THREE.Mesh(lgUmbGeo, i % 4 === 0 ? umbMatOrange : umbMatBlue);
      umb.position.set(wx(lx), 2.36, wz(lz + 0.95));
      const tbl = new THREE.Mesh(lgTblGeo, teakLoungerMat);
      tbl.position.set(wx(lx), 0.24, wz(lz + 0.95));
      const cocoDrink = new THREE.Mesh(lgCocoGeo, cocoGreenMat);
      cocoDrink.position.set(wx(lx - 0.06), 0.54, wz(lz + 0.95));
      const glass = new THREE.Mesh(lgGlassGeo, glassWindowMat);
      glass.position.set(wx(lx + 0.07), 0.54, wz(lz + 0.93));
      root.add(pole, umb, tbl, cocoDrink, glass);
    }
    loungerSpots.push({
      x: wx(lx),
      y: 0.36,
      z: wz(lz),
      yaw: lyaw,
      occupiedByGuest: occupied,
      isLounger: true,
      label: 'Lie Down & Sleep on Poolside Sun Lounger',
      isStationBench: true,
    });
  });

  // 2 Interactive Luxury VIP Poolside Daybed Cabanas (also sleepable via [E]!)
  for (const cz of [232.0, 245.0]) {
    for (const dx of [-1.8, 1.8]) {
      for (const dz of [-1.8, 1.8]) {
        pushBox(0.16, 2.75, 0.16, 0x78350f, 266.5 + dx, 1.4, cz + dz);
        const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 2.3, 8), sheerCurtainMat);
        drape.position.set(wx(266.5 + dx * 0.92), 1.45, wz(cz + dz * 0.92));
        root.add(drape);
      }
    }
    pushBox(3.7, 0.36, 3.7, 0x8f5b34, 266.5, 0.22, cz, 0, 0, 0, true, 'wp_cabana');
    pushBox(3.5, 0.24, 3.5, 0xfdfaf4, 266.5, 0.52, cz);
    for (const px of [-0.9, 0.9]) pushBox(0.75, 0.24, 0.45, 0x0ea5e9, 266.5 + px, 0.76, cz - 1.3);
    pushBox(4.0, 0.18, 4.0, 0xf8fafc, 266.5, 2.82, cz);
    loungerSpots.push({
      x: wx(266.5),
      y: 0.62,
      z: wz(cz + 0.1),
      yaw: -Math.PI / 2,
      occupiedByGuest: false,
      isLounger: true,
      label: 'Lie Down & Relax in VIP Daybed Cabana',
      isStationBench: true,
    });
  }

  // Instanced Lush Tropical Palm Trees
  const palmPositions = [
    [194, 152], [268, 150], [190, 194], [190, 244], [269, 248], [269, 184],
    [247, 204], [255, 206], [248, 224], [254, 226], [220, 151], [242, 151],
  ];
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.26, 5.2, 8), woodMat, palmPositions.length);
  const frondGeoParts = [];
  for (let f = 0; f < 8; f++) {
    const fr = new THREE.BoxGeometry(0.48, 0.08, 2.55);
    fr.rotateX(0.36);
    fr.translate(0, 0, 1.2);
    fr.rotateY((f * Math.PI) / 4);
    frondGeoParts.push(fr);
  }
  const mergedFrondGeo = mergeGeometries(frondGeoParts, false);
  for (const fg of frondGeoParts) fg.dispose();
  const frondInst = new THREE.InstancedMesh(
    mergedFrondGeo,
    new THREE.MeshStandardMaterial({ color: 0x3b8c3b, map: palmTex, roughness: 0.68 }),
    palmPositions.length
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < showerDrops.length; i++) {
    const sd = showerDrops[i];
    dummy.position.set(sd.x, sd.y, sd.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    showerDropInst.setMatrixAt(i, dummy.matrix);
  }
  showerDropInst.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < fountainDrops.length; i++) {
    const fd = fountainDrops[i];
    const theta = fd.phase * Math.PI;
    const fx = fd.arch.cx + fd.dir * Math.cos(theta) * fd.arch.r;
    const fy = 0.06 + Math.sin(theta) * fd.arch.r;
    dummy.position.set(fx, fy, fd.arch.z);
    dummy.rotation.set(0, 0, fd.dir * (theta - Math.PI * 0.5));
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fountainDropInst.setMatrixAt(i, dummy.matrix);
  }
  fountainDropInst.instanceMatrix.needsUpdate = true;
  palmPositions.forEach(([px, pz], i) => {
    const hScale = 0.88 + (i % 3) * 0.16;
    dummy.position.set(wx(px), 2.5 * hScale, wz(pz));
    dummy.rotation.set(0.05 * ((i % 2) * 2 - 1), i * 1.1, 0.04);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(wx(px), 5.1 * hScale, wz(pz));
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.setScalar(hScale);
    dummy.updateMatrix();
    frondInst.setMatrixAt(i, dummy.matrix);
    map.addCylinderCollider(wx(px), wz(pz), 0.35, 0, 4.0);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  frondInst.instanceMatrix.needsUpdate = true;
  root.add(trunkInst, frondInst);

  // =========================================================================
  // 7. 16 REAL ARTICULATED SCULPTED HUMANS (CharacterRig) IN SWIMWEAR!
  // =========================================================================
  const swimmerSpecs = [
    { kind: 'wave', mode: 'tread', preset: 'swimmer_m1', x: 204, z: 214, phase: 0.4, yaw: Math.PI },
    { kind: 'wave', mode: 'swim', preset: 'swimmer_f1', x: 214, z: 222, phase: 1.8, yaw: Math.PI },
    { kind: 'wave', mode: 'tread', preset: 'swimmer_m2', x: 200, z: 230, phase: 3.1, yaw: Math.PI },
    { kind: 'wave', mode: 'tread', preset: 'swimmer_f2', x: 219, z: 208, phase: 4.4, yaw: Math.PI * 0.9 },
    { kind: 'tube', tubeIdx: 1, preset: 'swimmer_f3', x: lrCx, z: lrCz, phase: 0.5, yaw: 0 },
    { kind: 'tube', tubeIdx: 4, preset: 'swimmer_m3', x: lrCx, z: lrCz, phase: 2.3, yaw: 0 },
    { kind: 'splash', mode: 'tread', preset: 'swimmer_m4', x: 247, z: 164, phase: 0.9, yaw: 0.4 },
    { kind: 'splash', mode: 'dance', preset: 'swimmer_f4', x: 257, z: 169, phase: 2.5, yaw: -0.6 },
    { kind: 'rain', mode: 'dance', preset: 'club_f1', x: 230.2, z: 186.5, phase: 1.2, style: 0, yaw: 0.2 },
    { kind: 'rain', mode: 'dance', preset: 'club_m1', x: 235.4, z: 187.2, phase: 3.1, style: 2, yaw: -0.4 },
    { kind: 'rain', mode: 'dance', preset: 'club_f2', x: 233.0, z: 191.2, phase: 4.6, style: 4, yaw: 3.0 },
    { kind: 'rain', mode: 'dance', preset: 'club_m2', x: 229.6, z: 190.4, phase: 2.0, style: 1, yaw: 0.6 },
    { kind: 'rain', mode: 'dance', preset: 'club_f3', x: 236.2, z: 191.5, phase: 5.2, style: 3, yaw: -2.6 },
    { kind: 'rain', mode: 'dance', preset: 'club_m3', x: 233.4, z: 185.0, phase: 0.7, style: 5, yaw: 0.1 },
    { kind: 'lounger', loungerIdx: 0, preset: 'swimmer_f2', x: 229.6, z: 200.0, phase: 0.3, yaw: -Math.PI / 2 },
    { kind: 'lounger', loungerIdx: 4, preset: 'swimmer_m2', x: 229.6, z: 225.5, phase: 1.7, yaw: -Math.PI / 2 },
    { kind: 'lounger', loungerIdx: 8, preset: 'swimmer_f3', x: 251.0, z: 210.0, phase: 2.9, yaw: 0 },
    { kind: 'stroll', preset: 'student', x: 228.5, zA: 154, zB: 176, phase: 0.2, yaw: 0 },
    { kind: 'stroll', preset: 'didi', x: 232.0, zA: 176, zB: 154, phase: 2.1, yaw: Math.PI },
  ];

  const swimmers = swimmerSpecs.map((sp) => {
    const rig = new CharacterRig(sp.preset, '', false);
    rig.dancePhase = sp.phase;
    rig.danceStyle = sp.style ?? Math.floor(sp.phase * 2) % 6;
    rig.setCastShadow(false);
    const startY = sp.kind === 'rain' || sp.kind === 'stroll' ? 0.04
      : sp.kind === 'lounger' ? 0.36
      : sp.kind === 'wave' ? -0.95
      : -0.78;
    rig.group.position.set(wx(sp.x), startY, wz(sp.z));
    rig.group.rotation.y = sp.yaw;
    const initState = sp.kind === 'tube' ? 'tube_relax'
      : sp.kind === 'lounger' ? 'lounger_sunbathe'
      : sp.kind === 'rain' ? 'dance'
      : sp.kind === 'stroll' ? 'walk'
      : (sp.mode || 'tread');
    rig.animate(initState, 0.016, initState === 'walk' ? 2.2 : 0);
    root.add(rig.group);
    return { ...sp, rig, group: rig.group, initState };
  });

  if (staticBoxes.length) {
    const mergedStatic = mergeGeometries(staticBoxes, false);
    for (const sb of staticBoxes) sb.dispose();
    const staticMesh = new THREE.Mesh(
      mergedStatic,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: map.textures.concreteTex || null,
        normalMap: map.textures.concreteNormalTex || null,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughnessMap: map.textures.concreteRoughnessTex || null,
        roughness: 0.72,
        metalness: 0.08,
      })
    );
    staticMesh.receiveShadow = true;
    root.add(staticMesh);
  }

  // Register Chandil Mega Water Park in Phone GPS Zones (North Plaza right off NH-32!)
  map.zones.push({
    id: 'water_park',
    name: 'Chandil Aqua World (Mega Water Park & Rides)',
    pos: new THREE.Vector3(wx(230), 0, wz(152)),
    radius: 36,
  });

  const parkSpotLight = { x: wx(224), y: 15, z: wz(200), color: 0x38bdf8, intensity: 0, distance: 60 };

  const wpExclude = new Set([
    ...(map.waterMeshes || []),
    waveMesh,
    swashMesh,
    wfFoam,
    bucketPivot,
    dumpDeluge,
    dumpRipple,
    ...surfCrests.map((s) => s.mesh),
    ...wavePaddles,
    ...caissonPlumes,
    ...splashChurnRings.map((s) => s.mesh),
    ...paddleWheels,
    ...rdSpotCones,
    ...floatTubes.map((f) => f.mesh),
    ...swimmers.map((s) => s.group),
    ...ripplePool.map((r) => r.mesh),
  ]);
  bakePlainColorMaterials(root, wpExclude);
  mergeStaticSubtree(root, wpExclude);
  for (const dynObj of wpExclude) {
    if (dynObj?.userData) dynObj.userData.dynamicMatrix = true;
  }
  for (const sw of swimmers) {
    if (sw?.group?.userData) sw.group.userData.dynamicTree = true;
  }
  for (const sc of surfCrests) {
    if (sc?.mesh?.material?.userData) sc.mesh.material.userData.dynamic = true;
  }
  for (const rp of ripplePool) {
    if (rp?.mat?.userData) rp.mat.userData.dynamic = true;
  }
  freezeStaticMatrices(root, wpExclude);

  let bucketPhase = 0;
  let lastDumpCycle = -1;
  let waveSurfAudio = 0;
  let waveRippleTick = 0;
  let cachedWaveTime = 0;
  let wfRippleTimer = 0;
  let waveMeshUpdateAccum = 0;
  let slideRippleTimer = 0;
  let slideRippleIdx = 0;
  let ripplePoolIdx = 0;
  let totalRipplesEmitted = 0;

  const sampleWaveHeight = (lz, t) => {
    const uShore = THREE.MathUtils.clamp((lz - 196.6) / 50.0, 0, 1);
    const cycle = 0.55 + 0.45 * Math.sin(t * 0.45);
    const phase = lz * 0.44 + t * 3.35;
    const h = (Math.sin(phase) + 0.30 * Math.sin(2 * phase + 0.5)) * (0.14 + 0.25 * cycle) * (0.04 + uShore * 0.96);
    return { h, cycle, uShore };
  };

  const getLazyRiverDist = (lx, lz) => {
    const nx = (lx - lrCx) / lrRx;
    const nz = (lz - lrCz) / lrRz;
    const norm = Math.hypot(nx, nz);
    if (norm < 0.01) return 999;
    const rx = lrCx + (nx / norm) * lrRx;
    const rz = lrCz + (nz / norm) * lrRz;
    return Math.hypot(lx - rx, lz - rz);
  };

  const spawnWaterRipple = (worldX, worldZ, strength = 1.0, surfaceY = null) => {
    const lx = worldX - WP_OX;
    const lz = worldZ - WP_OZ;
    if (lx < 185 || lx > 275 || lz < 145 || lz > 255) return false;
    const amp = THREE.MathUtils.clamp(strength, 0.25, 2.8);
    waterShaderUniforms.uRipples.value[rippleCursor].set(worldX, worldZ, cachedWaveTime, amp);
    rippleCursor = (rippleCursor + 1) % waterShaderUniforms.uRipples.value.length;

    const ring = ripplePool[ripplePoolIdx];
    ripplePoolIdx = (ripplePoolIdx + 1) % ripplePool.length;
    let ringY = surfaceY;
    if (ringY === null) {
      if (lx >= wpMinX && lx <= wpMaxX && lz >= wpMinZ && lz <= wpMaxZ) {
        ringY = 0.04 + sampleWaveHeight(lz, cachedWaveTime).h;
      } else {
        ringY = 0.02;
      }
    }
    ring.active = true;
    ring.age = 0;
    ring.maxAge = 1.15 + amp * 0.42;
    ring.maxScale = 2.4 + amp * 2.1;
    ring.mesh.position.set(worldX, ringY + 0.038, worldZ);
    ring.mesh.scale.setScalar(1.0);
    ring.mat.opacity = 0.68;
    ring.mesh.visible = true;
    totalRipplesEmitted++;
    return true;
  };

  return {
    root,
    bounds: WATER_PARK_BOUNDS,
    slides,
    floatTubes,
    loungerSpots,
    getSlideCount: () => slides.length,

    getLocationLabel(x, z, y) {
      const lx = x - WP_OX;
      const lz = z - WP_OZ;
      if (lx < 187 || lx > 273 || lz < 147 || lz > 253) return null;
      if (lx >= 192 && lx <= 226 && lz >= 196 && lz <= 248) return 'Chandil Aqua World • Tsunami Wave Pool';
      if (y >= 6.5 && lx >= 199 && lx <= 221 && lz >= 158 && lz <= 175) return 'Chandil Aqua World • Thrill Slides Tower';
      if (lx >= 235 && lx <= 269 && lz >= 155 && lz <= 179) return 'Chandil Aqua World • Aqua Fortress & Tipping Bucket';
      if (lx >= 232 && lx <= 270 && lz >= 183 && lz <= 246) return 'Chandil Aqua World • Lazy River & Island';
      if (this.isOnRainDanceFloor(x, z, y)) return 'Chandil Aqua World • Rain Dance Arena';
      return 'Chandil Aqua World • Mega Water Park';
    },

    getWaveHeightAt(x, z) {
      const lx = x - WP_OX;
      const lz = z - WP_OZ;
      if (lx < wpMinX || lx > wpMaxX || lz < wpMinZ || lz > wpMaxZ) return null;
      const { h, cycle } = sampleWaveHeight(lz, cachedWaveTime);
      return { y: 0.04 + h, shorePushZ: -(0.35 + cycle * 0.45), shoreMinZ: wz(196.8) };
    },

    getRiverFlow(x, z) {
      const lx = x - WP_OX;
      const lz = z - WP_OZ;
      if (getLazyRiverDist(lx, lz) > lrHalfW) return null;
      const a = Math.atan2((lz - lrCz) / lrRz, (lx - lrCx) / lrRx);
      const tx = -Math.sin(a) * lrRx;
      const tz = Math.cos(a) * lrRz;
      const len = Math.hypot(tx, tz) || 1;
      const spd = 2.6;
      return { vx: (tx / len) * spd, vz: (tz / len) * spd };
    },

    getTubePosition(tubeIdx) {
      const ft = floatTubes[tubeIdx];
      if (!ft) return null;
      return ft.mesh.position;
    },

    isOnRainDanceFloor(x, z, y) {
      const lx = x - WP_OX;
      const lz = z - WP_OZ;
      return y < 1.3 && Math.hypot(lx - rdCx, lz - rdCz) <= rdRadius - 0.1;
    },

    setDJTrackTitle(trackNumber, title) {
      updateDynamicSignTexture(
        wpDjSignMat.map,
        'DJ AQUA • RAIN DANCE',
        '#083344',
        '#67e8f9',
        `▶ #${trackNumber} ${title}`.toUpperCase()
      );
    },

    isNearDJConsole(pos) {
      return pos.distanceTo(WATER_PARK_DJ_CONSOLE_POS) < 3.8 && pos.y < 2.2;
    },

    getWaterLevel(x, z, currentY = 0) {
      const lx = x - WP_OX;
      const lz = z - WP_OZ;
      if (lx < 187 || lx > 273 || lz < 147 || lz > 253) return null;
      if (currentY >= 1.55) return null;

      if (lx >= wpMinX && lx <= wpMaxX && lz >= wpMinZ && lz <= wpMaxZ) {
        if (lz < 197.2 && currentY > -0.15) return null;
        return 0.04;
      }
      if (lx >= 190 && lx <= 226 && lz >= 174 && lz <= 189) return 0.02;
      if (lx >= 190 && lx <= 202 && lz >= 158 && lz <= 173) return 0.02;
      if (lx >= 236 && lx <= 268 && lz >= 156 && lz <= 178) return 0.02;
      if (getLazyRiverDist(lx, lz) <= lrHalfW - 0.1) {
        const onBridge = lx >= 231.2 && lx <= 241.8 && lz >= 211.6 && lz <= 216.4 && currentY >= 0.65;
        if (!onBridge) return 0.02;
      }
      return null;
    },

    getSurfaceHeight(x, z, currentY = 0) {
      const lx = x - WP_OX;
      const lz = z - WP_OZ;
      if (lx < 187 || lx > 273 || lz < 147 || lz > 253) return -999;

      if (lx >= 231.4 && lx <= 241.6 && lz >= 211.8 && lz <= 216.2 && currentY >= -0.3) {
        const u = THREE.MathUtils.clamp((lx - 231.5) / 10.0, 0, 1);
        return 0.08 + Math.sin(u * Math.PI) * 1.55;
      }

      // Top Launch Deck (14.51m) + South Upper Turn Landing connecting Flight 2 seamlessly at lz=171.9..174.5!
      if (currentY >= 12.0) {
        if ((lx >= 204.05 && lx <= 216.2 && lz >= 161.8 && lz <= 172.0) || (lx >= 200.2 && lx <= 205.1 && lz >= 171.9 && lz <= 174.5)) {
          return 14.51;
        }
      }
      // West Stair Flight 2 (lx 200.2..204.05, lz 161.8..172.2: 7.21 -> 14.51)
      if (lx >= 200.2 && lx <= 204.05 && lz >= 161.8 && lz <= 172.2 && currentY >= 5.4) {
        const u = THREE.MathUtils.clamp((lz - 162.0) / 10.0, 0, 1);
        return 7.21 + u * 7.30;
      }
      // North Switchback Sky-Landing (7.21m) + Mid Launch Deck (7.21m)
      if (currentY >= 5.2 && currentY < 12.2) {
        if ((lx >= 200.2 && lx <= 219.9 && lz >= 158.5 && lz <= 162.05) || (lx >= 204.05 && lx <= 216.0 && lz >= 161.8 && lz <= 171.6)) {
          return 7.21;
        }
      }
      // East Stair Flight 1 (lx 216.0..219.9, lz 161.5..172.6: 0.04 -> 7.21)
      if (lx >= 216.0 && lx <= 219.9 && lz >= 161.5 && lz <= 172.6 && currentY >= -0.2 && currentY <= 9.5) {
        const u = THREE.MathUtils.clamp((172.0 - lz) / 10.0, 0, 1);
        return 0.04 + u * 7.17;
      }

      if (lx >= wpMinX && lx <= wpMaxX && lz >= wpMinZ && lz <= wpMaxZ) {
        if (lz <= 208.0) {
          const u = THREE.MathUtils.clamp((lz - 196.0) / 12.0, 0, 1);
          return 0.04 - u * 1.59;
        }
        return -1.55;
      }
      if (lx >= 190 && lx <= 226 && lz >= 174 && lz <= 189) return -1.12;
      if (lx >= 190 && lx <= 202 && lz >= 158 && lz <= 173) return -1.12;
      if (lx >= 236 && lx <= 268 && lz >= 156 && lz <= 178) return -0.58;
      if (getLazyRiverDist(lx, lz) <= lrHalfW - 0.1) return -1.02;

      return 0.04;
    },

    getNearestInteractable(pos) {
      const lx = pos.x - WP_OX;
      const lz = pos.z - WP_OZ;
      if (lx < 185 || lx > 275 || lz < 145 || lz > 255) return null;

      for (let i = 0; i < slides.length; i++) {
        const sl = slides[i];
        if (pos.distanceTo(sl.launchPos) < 3.4) {
          return { type: 'slide', slideIdx: i, slide: sl, label: `Ride ${sl.name}! [F]` };
        }
      }

      if (Math.hypot(lx - 221.2, lz - 172.4) < 3.2 && pos.y < 2.2) {
        return {
          type: 'tower_lift',
          targetPos: new THREE.Vector3(wx(211.0), 14.52, wz(169.5)),
          label: 'Aqua Tower Express Lift → Top Slides (14.5m)',
        };
      }

      if (Math.hypot(lx - 232.0, lz - 202.0) < 3.4 && pos.y < 2.0) {
        let bestIdx = 0;
        let bestD = 999;
        for (let i = 0; i < floatTubes.length; i++) {
          if (floatTubes[i].occupiedByGuest) continue;
          const d = floatTubes[i].mesh.position.distanceTo(pos);
          if (d < bestD) { bestD = d; bestIdx = i; }
        }
        return { type: 'tube', tubeIdx: bestIdx, label: 'Ride Lazy River Float Tube! [F]' };
      }
      for (let i = 0; i < floatTubes.length; i++) {
        if (floatTubes[i].occupiedByGuest) continue;
        if (floatTubes[i].mesh.position.distanceTo(pos) < 2.6 && pos.y < 1.2) {
          return { type: 'tube', tubeIdx: i, label: 'Hop onto Float Tube Ride! [F]' };
        }
      }

      if (Math.hypot(lx - 233.2, lz - 182.9) < 3.8 && pos.y < 2.2) {
        return { type: 'wp_dj', label: '🎧 DJ Aqua — Change Rain Dance Song [E]' };
      }

      if (pos.distanceTo(JUICE_SHACK_POS) < 4.2) {
        return { type: 'juice_bar', label: 'Order Fresh Mango Lassi / Coconut Water (-₹40, +25 HP)' };
      }

      for (const spot of loungerSpots) {
        if (spot.occupiedByGuest) continue;
        if (Math.hypot(pos.x - spot.x, pos.z - spot.z) < 2.3 && pos.y < 1.5) {
          return { type: 'lounger', spot, label: spot.label };
        }
      }
      return null;
    },

    getZoneLights(playerPos) {
      if (!playerPos || playerPos.x < WATER_PARK_BOUNDS.minX - 8 || playerPos.x > WATER_PARK_BOUNDS.maxX + 8 || playerPos.z < WATER_PARK_BOUNDS.minZ - 8 || playerPos.z > WATER_PARK_BOUNDS.maxZ + 8) return null;
      return parkSpotLight.intensity > 0 ? [parkSpotLight] : null;
    },

    getDebugState() {
      return {
        bounds: WATER_PARK_BOUNDS,
        slides: slides.length,
        floatTubes: floatTubes.length,
        swimmers: swimmers.length,
        guestsAreRealHumans: swimmers.every((sw) => sw.rig instanceof CharacterRig),
        wavePoolCaustics: true,
        interactiveWater: true,
        rippleCount: totalRipplesEmitted,
        tornadoFunnel: true,
        walkableSwitchbackStairs: true,
        distanceFromMandirM: Math.round(Math.hypot(WATER_PARK_BOUNDS.cx - 230, WATER_PARK_BOUNDS.cz - 72)),
        loungers: loungerSpots.length,
        tippingPhase: +bucketPhase.toFixed(2),
      };
    },

    emitWaterRipple(worldX, worldZ, strength = 1.0) {
      const ySurf = this.getWaterLevel(worldX, worldZ, 0.5);
      return spawnWaterRipple(worldX, worldZ, strength, ySurf);
    },

    update(dt, playerPos = null, sound = null, hud = null, particles = null) {
      const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
      cachedWaveTime = t;
      waterShaderUniforms.uWaterTime.value = t;
      const distDx = playerPos ? Math.max(0, WATER_PARK_BOUNDS.minX - playerPos.x, playerPos.x - WATER_PARK_BOUNDS.maxX) : 0;
      const distDz = playerPos ? Math.max(0, WATER_PARK_BOUNDS.minZ - playerPos.z, playerPos.z - WATER_PARK_BOUNDS.maxZ) : 0;
      const edgeDist = Math.hypot(distDx, distDz);
      const insideClub = Boolean(
        playerPos && playerPos.x >= -274 && playerPos.x <= -210 && playerPos.z >= 162 && playerPos.z <= 230 && playerPos.y < 9.5
      );
      const showWaterPark = !insideClub && (!playerPos || (root.visible ? edgeDist < 126 : edgeDist < 118));
      if (root.visible !== showWaterPark) root.visible = showWaterPark;

      if (showWaterPark && slideWaterTex) slideWaterTex.offset.y = (slideWaterTex.offset.y - dt * 4.4) % 1;
      if (showWaterPark && waterNorm) {
        waterNorm.offset.x = (waterNorm.offset.x + dt * 0.032) % 1;
        waterNorm.offset.y = (waterNorm.offset.y + dt * 0.024) % 1;
      }
      if (showWaterPark && causticsTex) {
        causticsTex.offset.x = (causticsTex.offset.x + dt * 0.062) % 1;
        causticsTex.offset.y = (causticsTex.offset.y + dt * 0.048) % 1;
      }

      if (showWaterPark) {
        for (let i = 0; i < ripplePool.length; i++) {
          const rp = ripplePool[i];
          if (!rp.active) continue;
          rp.age += dt;
          if (rp.age >= rp.maxAge) {
            rp.active = false;
            rp.mesh.visible = false;
          } else {
            const u = rp.age / rp.maxAge;
            rp.mesh.scale.setScalar(1.0 + u * rp.maxScale);
            rp.mat.opacity = (1 - u) * (1 - u) * 0.68;
          }
        }
        const waveCycle = 0.55 + 0.45 * Math.sin(t * 0.45);
        waveSurfAudio = waveCycle;
        waveMeshUpdateAccum += dt;
        const waveStep = edgeDist > 40 ? 0.085 : 0.048;
        if (waveMeshUpdateAccum >= waveStep) {
          waveMeshUpdateAccum = 0;
          const posAttr = waveMesh.geometry.attributes.position;
          const colAttr = waveMesh.geometry.attributes.color;
          for (let i = 0; i < posAttr.count; i++) {
            const lx = posAttr.getX(i);
            const lzLocal = posAttr.getZ(i);
            const lzWorld = 221.8 + lzLocal;
            const uShore = THREE.MathUtils.clamp((lzLocal + 25) / 50, 0, 1);
            const phase = lzWorld * 0.44 + t * 3.35 + Math.sin(lx * 0.16) * 0.25;
            const rawSin = Math.sin(phase) + 0.30 * Math.sin(2 * phase + 0.5);
            const amp = (0.14 + 0.25 * waveCycle) * (0.04 + uShore * 0.96);
            const h = rawSin * amp;
            posAttr.setY(i, h);

            const shoreFoam = Math.max(0, 1 - uShore * 6.5) * (0.45 + 0.55 * waveCycle);
            const crestFoam = THREE.MathUtils.clamp((h - 0.10) * 4.8, 0, 0.95);
            const caissonChurn = uShore > 0.90 ? 0.58 : 0;
            const foam = Math.min(1, Math.max(shoreFoam, crestFoam, caissonChurn));

            const rBase = THREE.MathUtils.lerp(0.18, 0.02, uShore);
            const gBase = THREE.MathUtils.lerp(0.84, 0.46, uShore);
            const bBase = THREE.MathUtils.lerp(0.95, 0.78, uShore);
            colAttr.setXYZ(
              i,
              THREE.MathUtils.lerp(rBase, 0.95, foam),
              THREE.MathUtils.lerp(gBase, 0.99, foam),
              THREE.MathUtils.lerp(bBase, 1.0, foam)
            );
          }
          posAttr.needsUpdate = true;
          colAttr.needsUpdate = true;
          waveMesh.geometry.computeVertexNormals();

          const swPos = swashMesh.geometry.attributes.position;
          const shoreOffset = Math.sin(t * 3.35) * 1.15;
          for (let i = 0; i < swPos.count; i++) {
            const lx = swPos.getX(i);
            const edgeWave = Math.sin(lx * 0.35 + t * 2.4) * 0.28;
            swPos.setY(i, 0.04 + Math.max(0, edgeWave) * 0.05);
          }
          swPos.needsUpdate = true;
          swashMesh.position.z = wz(198.2 + shoreOffset * 0.55);
          swashMat.opacity = 0.45 + 0.24 * Math.sin(t * 3.35);

          const spAttr = sprayPts.geometry.attributes.position;
          for (let i = 0; i < sprayCount; i++) {
            const o = allSprayOrigins[Math.floor(i / 14)];
            const k = i % 14;
            const phase = ((t * 1.65 + k * 0.14 + (i % 5) * 0.09) % 1.0);
            const ang = k * 2.39996 + t * 0.4;
            const rad = (0.18 + phase * o.r);
            const py = o.h > 2.0 ? (2.5 - phase * 2.45) : (0.06 + Math.sin(phase * Math.PI) * o.h);
            spAttr.setXYZ(i, o.x + Math.cos(ang) * rad, py, o.z + Math.sin(ang) * rad);
          }
          spAttr.needsUpdate = true;
        }

        // Surfing whitecap strips synchronized with crest velocity!
        for (let sc = 0; sc < surfCrests.length; sc++) {
          const crestZ = 242 - (((t * 7.6 + surfCrests[sc].offset * 22.0) % 42));
          const ch = sampleWaveHeight(crestZ, t);
          surfCrests[sc].mesh.position.set(wx(wpCx), 0.16 + Math.max(0, ch.h) * 0.72, wz(crestZ));
          surfCrests[sc].mesh.material.opacity = 0.22 + 0.34 * ch.cycle;
        }

        for (let p = 0; p < wavePaddles.length; p++) {
          const sway = Math.sin(t * 3.35 + p * 0.4);
          wavePaddles[p].rotation.x = sway * 0.32;
          if (caissonPlumes[p]) {
            const surge = Math.max(0, sway);
            caissonPlumes[p].scale.set(0.85 + surge * 0.35, 0.5 + surge * 1.15, 0.85 + surge * 0.45);
            caissonPlumes[p].position.y = 0.05 + surge * 0.22;
          }
        }
        plumeMat.opacity = 0.36 + 0.36 * waveCycle;

        for (let s = 0; s < splashChurnRings.length; s++) {
          const spScale = 0.85 + Math.sin(t * 6.0 + s * 1.7) * 0.20;
          splashChurnRings[s].mesh.scale.setScalar(spScale);
        }
        wfFoam.scale.setScalar(0.92 + Math.sin(t * 5.2) * 0.14);

        wfRippleTimer += dt;
        if (wfRippleTimer > 0.55) {
          wfRippleTimer = 0;
          spawnWaterRipple(wx(251.0), wz(192.6), 1.15, 0.02);
        }
        slideRippleTimer += dt;
        if (slideRippleTimer > 0.65) {
          slideRippleTimer = 0;
          const sl = slides[slideRippleIdx % slides.length];
          slideRippleIdx++;
          spawnWaterRipple(sl.splashEnd.x, sl.splashEnd.z, 1.05, 0.02);
        }

        for (const ft of floatTubes) {
          ft.angle += 0.11 * dt;
          ft.mesh.position.set(
            wx(lrCx + Math.cos(ft.angle) * lrRx),
            0.12 + Math.sin(t * 2.6 + ft.phase) * 0.045,
            wz(lrCz + Math.sin(ft.angle) * lrRz)
          );
          ft.mesh.rotation.y += 0.32 * dt;
        }

        for (let w = 0; w < paddleWheels.length; w++) {
          paddleWheels[w].rotation.z += (w === 0 ? 1.8 : -1.8) * dt;
        }
        const cycleDur = 11.0;
        const cycleIdx = Math.floor(t / cycleDur);
        bucketPhase = (t % cycleDur) / cycleDur;
        if (bucketPhase < 0.72) {
          bucketPivot.rotation.x = -0.35 + (bucketPhase / 0.72) * 0.48;
          dumpDeluge.visible = false;
          dumpRipple.visible = false;
        } else if (bucketPhase < 0.88) {
          const du = (bucketPhase - 0.72) / 0.16;
          bucketPivot.rotation.x = THREE.MathUtils.lerp(0.13, 1.48, Math.min(1, du * 2.4));
          dumpDeluge.visible = true;
          dumpDelugeMat.opacity = Math.sin(du * Math.PI) * 0.78;
          dumpDeluge.scale.set(0.75 + du * 0.7, 1, 0.75 + du * 0.7);
          dumpRipple.visible = true;
          dumpRipple.scale.setScalar(0.6 + du * 2.4);
          dumpRippleMat.opacity = (1 - du) * 0.7;
          if (cycleIdx !== lastDumpCycle) {
            lastDumpCycle = cycleIdx;
            spawnWaterRipple(wx(fCx), wz(fCz + 1.2), 2.5, 0.02);
            if (edgeDist < 42 && sound?.playTippingBucketSplash) sound.playTippingBucketSplash();
            if (particles && edgeDist < 65) {
              for (let k = 0; k < 10; k++) {
                particles.emitWaterSpray(new THREE.Vector3(wx(fCx + ((k % 5) - 2) * 1.05), 0.4 + Math.floor(k / 5) * 0.35, wz(fCz + 1.4)));
              }
            }
          }
        } else {
          const ru = (bucketPhase - 0.88) / 0.12;
          bucketPivot.rotation.x = THREE.MathUtils.lerp(1.48, -0.35, ru);
          dumpDeluge.visible = false;
          dumpRipple.visible = false;
        }

        rdRingMat.color.setHSL((t * 0.18) % 1, 0.92, 0.54);
        rdRingMat.emissive.setHSL((t * 0.18) % 1, 0.95, 0.45);
        rdRingMat.emissiveIntensity = 1.35 + 0.65 * Math.sin(t * 7.2);
        for (let b = 0; b < rdSpotCones.length; b++) {
          rdSpotCones[b].rotation.z = Math.sin(t * 1.4 + b * 1.57) * 0.35;
        }
        waveRippleTick++;
        if (waveRippleTick % 2 === 0) {
          const rdt = dt * 2;
          for (let i = 0; i < rainDrops.length; i++) {
            const rd = rainDrops[i];
            rd.y -= rd.spd * rdt;
            if (rd.y < 0.18) rd.y = 4.75;
            dummy.position.set(rd.x, rd.y, rd.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            rainInst.setMatrixAt(i, dummy.matrix);
          }
          rainInst.instanceMatrix.needsUpdate = true;

          for (let i = 0; i < rdSplashes.length; i++) {
            const sp = rdSplashes[i];
            sp.age = (sp.age + rdt * 1.9) % 1;
            dummy.position.set(sp.x, 0.175, sp.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(0.45 + sp.age * 1.9);
            dummy.updateMatrix();
            rdSplashInst.setMatrixAt(i, dummy.matrix);
          }
          rdSplashInst.instanceMatrix.needsUpdate = true;

          for (let i = 0; i < showerDrops.length; i++) {
            const sd = showerDrops[i];
            sd.y -= sd.spd * rdt;
            if (sd.y < 0.08) sd.y = 2.24;
            dummy.position.set(sd.x, sd.y, sd.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            showerDropInst.setMatrixAt(i, dummy.matrix);
          }
          showerDropInst.instanceMatrix.needsUpdate = true;

          for (let i = 0; i < fountainDrops.length; i++) {
            const fd = fountainDrops[i];
            fd.phase = (fd.phase + fd.spd * rdt) % 1;
            const theta = fd.phase * Math.PI;
            const fx = fd.arch.cx + fd.dir * Math.cos(theta) * fd.arch.r;
            const fy = 0.06 + Math.sin(theta) * fd.arch.r;
            dummy.position.set(fx, fy, fd.arch.z);
            dummy.rotation.set(0, 0, fd.dir * (theta - Math.PI * 0.5));
            dummy.scale.setScalar(1);
            dummy.updateMatrix();
            fountainDropInst.setMatrixAt(i, dummy.matrix);
          }
          fountainDropInst.instanceMatrix.needsUpdate = true;
        }

        const animSwimmers = edgeDist < 42 || (waveRippleTick % 2 === 0);
        for (const sw of swimmers) {
          sw.rig.setCastShadow(false);
          if (!animSwimmers) continue;
          if (sw.kind === 'wave') {
            const wh = sampleWaveHeight(sw.z, t);
            const targetY = wh.h - 0.96;
            sw.group.position.set(wx(sw.x + Math.sin(t * 0.4 + sw.phase) * 0.45), targetY, wz(sw.z + Math.cos(t * 0.5 + sw.phase) * 0.55));
            sw.group.rotation.y = sw.yaw + Math.sin(t * 0.5 + sw.phase) * 0.28;
            sw.rig.animate(sw.mode || 'tread', dt, 2.0);
            if ((waveRippleTick % 32 === 0) && sw.mode === 'swim') {
              spawnWaterRipple(sw.group.position.x, sw.group.position.z, 0.75, wh.h + 0.04);
            }
            if (particles && wh.cycle > 0.78 && (waveRippleTick % 35 === 0) && edgeDist < 65) {
              particles.emitWaterSpray(new THREE.Vector3(sw.group.position.x, 0.25, sw.group.position.z));
            }
          } else if (sw.kind === 'tube') {
            const ft = floatTubes[sw.tubeIdx];
            if (ft) {
              sw.group.position.set(ft.mesh.position.x, ft.mesh.position.y - 0.16, ft.mesh.position.z);
              sw.group.rotation.y = ft.mesh.rotation.y;
              if (waveRippleTick % 45 === 0) {
                spawnWaterRipple(ft.mesh.position.x, ft.mesh.position.z, 0.70, 0.02);
              }
            }
            sw.rig.animate('tube_relax', dt, 0);
          } else if (sw.kind === 'lounger') {
            const spot = loungerSpots[sw.loungerIdx];
            if (spot) {
              sw.group.position.set(spot.x, spot.y, spot.z);
              sw.group.rotation.y = spot.yaw;
            }
            sw.rig.animate('lounger_sunbathe', dt, 0);
          } else if (sw.kind === 'rain') {
            sw.group.position.y = 0.15;
            sw.group.rotation.y = sw.yaw + Math.sin(t * 0.9 + sw.phase) * 0.35;
            sw.rig.animate('dance', dt, 0);
          } else if (sw.kind === 'splash') {
            sw.group.position.y = -0.68 + Math.sin(t * 2.5 + sw.phase) * 0.04;
            sw.group.rotation.y = sw.yaw + Math.sin(t * 0.7 + sw.phase) * 0.4;
            sw.rig.animate(sw.mode || 'tread', dt, 1.5);
          } else if (sw.kind === 'stroll') {
            const span = Math.abs(sw.zB - sw.zA);
            const prog = ((t * 1.45 + sw.phase * 10) % (span * 2)) / span;
            const fwd = prog <= 1.0;
            const lzCur = fwd ? THREE.MathUtils.lerp(sw.zA, sw.zB, prog) : THREE.MathUtils.lerp(sw.zB, sw.zA, prog - 1.0);
            const walkDir = (fwd ? (sw.zB > sw.zA ? 0 : Math.PI) : (sw.zA > sw.zB ? 0 : Math.PI));
            sw.group.position.set(wx(sw.x), 0.04, wz(lzCur));
            sw.group.rotation.y = walkDir;
            sw.rig.animate('walk', dt, 2.2);
          }
        }
      }

      const rainDanceDist = playerPos ? Math.hypot(playerPos.x - wx(rdCx), playerPos.z - wz(rdCz)) : 999;
      if (sound && typeof sound.updateWaterParkAmbience === 'function') {
        sound.updateWaterParkAmbience(dt, edgeDist, waveSurfAudio, rainDanceDist);
      }
      if (parkSpotLight) {
        const isNight = Boolean(map.skyWeather?.isNight?.() || map.skyWeather?.dayMode === 'night');
        parkSpotLight.intensity = isNight && edgeDist < 120 ? 22 : 0;
      }
    },
  };
}
