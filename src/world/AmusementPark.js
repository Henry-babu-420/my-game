import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAtlasSignMesh, createDynamicSignTexture, updateDynamicSignTexture } from './Textures.js';
import { applyWorldBoxUVs, mergeStaticSubtree, bakePlainColorMaterials, freezeStaticMatrices } from './PBRMaps.js';
import { CharacterRig } from '../entities/CharacterRig.js';
import { createBotanicalClusterGeometry } from './EnvironmentProps.js';

// Grand Mega Amusement Park spanning BOTH Empty East Plots beside Ayodhya Ram Mandir
// North Plot (187..273, 147..253) + Glass-Steel Road Tunnel & Sky Promenade over Z=260 + South Plot (187..273, 267..333)
export const AMUSEMENT_PARK_BOUNDS = {
  minX: 187,
  maxX: 273,
  minZ: 147,
  maxZ: 333,
  cx: 230,
  cz: 240,
};

export const TUNNEL_Z_CENTER = 260;
export const SKY_DECK_Y = 6.50;

let PAVEMENT_TEX = null;
let PAVEMENT_NORM = null;
const STRIPED_CANOPY_CACHE = new Map();

function buildHeightNormalTex(size, fn, strength = 2.4, repX = 1, repY = 1) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) h[y * size + x] = fn(x / size, y / size);
  }
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (h[y * size + xp] - h[y * size + xm]) * strength;
      const dy = (h[yp * size + x] - h[ym * size + x]) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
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
  tex.repeat.set(repX, repY);
  tex.needsUpdate = true;
  return tex;
}

function getParkPavementTex() {
  if (PAVEMENT_TEX) return PAVEMENT_TEX;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  // Heritage theme-park sandstone & slate interlocking paver promenade (warm, natural, anti-glare)
  ctx.fillStyle = '#473f36';
  ctx.fillRect(0, 0, 512, 512);
  const tones = ['#968773', '#8a7c69', '#a2927d', '#7c7060', '#917f6b', '#867867'];
  for (let y = 0; y < 512; y += 32) {
    const row = (y / 32) | 0;
    const off = (row % 2) * 32;
    for (let x = -64; x < 512; x += 64) {
      const idx = ((x * 13 + y * 29 + row * 7) >>> 0) % tones.length;
      ctx.fillStyle = tones[idx];
      ctx.fillRect(x + off + 2, y + 2, 60, 28);
      ctx.fillStyle = 'rgba(255,244,226,0.12)';
      ctx.fillRect(x + off + 2, y + 2, 60, 3);
      ctx.fillStyle = 'rgba(30,24,18,0.16)';
      ctx.fillRect(x + off + 2, y + 27, 60, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 30);
  PAVEMENT_TEX = tex;
  return tex;
}

function getParkPavementNorm() {
  if (PAVEMENT_NORM) return PAVEMENT_NORM;
  PAVEMENT_NORM = buildHeightNormalTex(128, (u, v) => {
    const row = Math.floor(v * 16);
    const ux = ((u * 8 + (row % 2) * 0.5) % 1);
    const vy = (v * 16) % 1;
    const seam = ux < 0.05 || ux > 0.95 || vy < 0.08 || vy > 0.92;
    const grain = Math.sin(u * 90 + v * 45) * 0.05;
    return seam ? 0.16 : 0.78 + grain;
  }, 2.6, 16, 30);
  return PAVEMENT_NORM;
}

function getStripedCanopyTex(hexA, hexB, stripes = 12) {
  const key = `${hexA}:${hexB}:${stripes}`;
  if (STRIPED_CANOPY_CACHE.has(key)) return STRIPED_CANOPY_CACHE.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const sw = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? hexA : hexB;
    ctx.fillRect(i * sw, 0, sw + 1, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  STRIPED_CANOPY_CACHE.set(key, tex);
  return tex;
}

const DRAGON_SCALE_TEX_CACHE = new Map();
let DRAGON_SCALE_NORM = null;

function getDragonScaleTex(baseHex, midHex, rimHex) {
  const key = `${baseHex}:${midHex}:${rimHex}`;
  if (DRAGON_SCALE_TEX_CACHE.has(key)) return DRAGON_SCALE_TEX_CACHE.get(key);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 8;
  const cw = 256 / cols;
  const ch = 256 / rows;
  for (let r = -1; r <= rows; r++) {
    const xOff = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const cx = col * cw + cw * 0.5 + xOff;
      const cy = r * ch + ch * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, cw * 0.54, 0, Math.PI * 2);
      ctx.fillStyle = midHex;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = 'rgba(8, 10, 14, 0.55)';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - cw * 0.10, cy - ch * 0.12, cw * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = rimHex;
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  DRAGON_SCALE_TEX_CACHE.set(key, tex);
  return tex;
}

function getDragonScaleNorm() {
  if (DRAGON_SCALE_NORM) return DRAGON_SCALE_NORM;
  DRAGON_SCALE_NORM = buildHeightNormalTex(128, (u, v) => {
    const gu = (u * 6) % 1;
    const gv = (v * 6) % 1;
    const d = Math.hypot(gu - 0.5, gv - 0.5);
    return d < 0.48 ? 0.85 - d * 0.65 : 0.25;
  }, 2.8, 2, 2);
  return DRAGON_SCALE_NORM;
}

function pushColoredBox(list, w, h, d, hex, x, y, z, rotY = 0, rotX = 0, rotZ = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotZ) g.rotateZ(rotZ);
  if (rotX) g.rotateX(rotX);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  const cnt = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const cols = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  list.push(g);
}

// Build swept steel cylinder/ribbon tube along closed coaster frame array with continuous non-flipping normals
function buildCoasterRailTubeGeo(frames, radius = 0.085, radialSegs = 6, localOffsetFn) {
  const n = frames.length;
  const positions = [];
  const indices = [];
  for (let i = 0; i < n; i++) {
    const f = frames[i];
    const center = localOffsetFn(f);
    for (let j = 0; j <= radialSegs; j++) {
      const a = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(a) * radius;
      const sa = Math.sin(a) * radius;
      positions.push(
        center.x + f.right.x * ca + f.up.x * sa,
        center.y + f.right.y * ca + f.up.y * sa,
        center.z + f.right.z * ca + f.up.z * sa
      );
    }
  }
  const stride = radialSegs + 1;
  for (let i = 0; i < n; i++) {
    const nextI = (i + 1) % n;
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = nextI * stride + j;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, c, c, b, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

let WOOD_HULL_TEX = null;
let WOOD_HULL_NORM = null;
function getWoodHullTextures() {
  if (!WOOD_HULL_TEX && typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c2c16';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = ((y / 32) % 2 === 0) ? 'rgba(42,18,8,0.34)' : 'rgba(130,68,32,0.22)';
      ctx.fillRect(0, y, 256, 30);
      ctx.fillStyle = 'rgba(20,8,3,0.75)';
      ctx.fillRect(0, y + 30, 256, 2);
      for (let k = 0; k < 28; k++) {
        ctx.fillStyle = 'rgba(30,12,4,0.16)';
        ctx.fillRect((k * 37) % 240, y + 4 + ((k * 7) % 22), 26, 2);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    tex.colorSpace = THREE.SRGBColorSpace;
    WOOD_HULL_TEX = tex;
  }
  if (!WOOD_HULL_NORM) {
    WOOD_HULL_NORM = buildHeightNormalTex(128, (u, v) => {
      const seam = Math.abs(((v * 8) % 1) - 0.5) > 0.44 ? -0.35 : 0;
      const grain = Math.sin(u * 42 + Math.sin(v * 18) * 2.2) * 0.14;
      return seam + grain;
    }, 2.0, 4, 2);
  }
  return { map: WOOD_HULL_TEX, normalMap: WOOD_HULL_NORM };
}

// Smooth 25-station lofted Galleon / Viking ship hull with tumblehome belly, raised rubbing strake & stepped bow/stern decks
function buildPirateShipHullGeometry() {
  const stations = 25;
  const halfLen = 5.75;
  const ringCount = 13;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const tmpCol = new THREE.Color();

  const pushVert = (x, y, z, uTex, vTex, hex) => {
    positions.push(x, y, z);
    uvs.push(uTex, vTex);
    tmpCol.setHex(hex);
    colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
  };

  for (let i = 0; i < stations; i++) {
    const u = -1.0 + (2.0 * i) / (stations - 1);
    const au = Math.abs(u);
    const z = u * halfLen;
    // Broad realistic Galleon beam sweeping cleanly to carved stem & stern posts
    const beam = Math.max(0.065, 1.62 * Math.pow(Math.max(0, 1 - u * u), 0.50));
    const keelY = -11.18 + 2.42 * Math.pow(au, 2.25);
    // Authentic Galleon sheerline: low waist amidships, rising sharply into Forecastle (+Z) & Poop Castle (-Z)
    const castleBoost = au > 0.52 ? Math.pow((au - 0.52) / 0.48, 1.25) * 1.15 : 0;
    const sheerY = -9.08 + 1.45 * Math.pow(au, 1.55) + castleBoost;
    const hullH = Math.max(0.35, sheerY - keelY);
    const deckY = Math.min(sheerY - 0.16, -10.22 + (au > 0.58 ? Math.pow((au - 0.58) / 0.42, 1.15) * 1.65 : 0.08 * au));
    const wallT = Math.min(beam * 0.42, 0.17);
    const inW = Math.max(0.025, beam - wallT);
    const uTex = (u + 1) * 0.5;

    pushVert(0, keelY, z, uTex, 0.0, 0x351406);
    pushVert(beam * 0.58, keelY + hullH * 0.22, z, uTex, 0.14, 0x4b1d09);
    pushVert(beam * 1.04, keelY + hullH * 0.58, z, uTex, 0.30, 0x6b270e);
    pushVert(beam * 1.11, keelY + hullH * 0.72, z, uTex, 0.38, 0xb45309); // Raised carved rubbing strake rib
    pushVert(beam * 0.96, sheerY, z, uTex, 0.46, 0x7c2d12);             // Authentic tumblehome upper sheer
    pushVert(inW, sheerY, z, uTex, 0.50, 0xd97706);                     // Golden teak cap rail
    pushVert(inW * 0.80, deckY, z, uTex, 0.62, 0x63361c);
    pushVert(-inW * 0.80, deckY, z, uTex, 0.72, 0x63361c);
    pushVert(-inW, sheerY, z, uTex, 0.80, 0xd97706);
    pushVert(-beam * 0.96, sheerY, z, uTex, 0.84, 0x7c2d12);
    pushVert(-beam * 1.11, keelY + hullH * 0.72, z, uTex, 0.90, 0xb45309);
    pushVert(-beam * 1.04, keelY + hullH * 0.58, z, uTex, 0.95, 0x6b270e);
    pushVert(-beam * 0.58, keelY + hullH * 0.22, z, uTex, 1.0, 0x4b1d09);
  }

  for (let i = 0; i < stations - 1; i++) {
    for (let j = 0; j < ringCount; j++) {
      const nj = (j + 1) % ringCount;
      const a = i * ringCount + j;
      const b = (i + 1) * ringCount + j;
      const c = i * ringCount + nj;
      const d = (i + 1) * ringCount + nj;
      indices.push(a, c, b, c, d, b);
    }
  }
  const addCap = (base, flip) => {
    const tris = [
      [0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5], [0, 5, 6],
      [0, 6, 7], [0, 7, 8], [0, 8, 9], [0, 9, 10], [0, 10, 11], [0, 11, 12],
    ];
    for (const [t0, t1, t2] of tris) {
      if (flip) indices.push(base + t0, base + t2, base + t1);
      else indices.push(base + t0, base + t1, base + t2);
    }
  };
  addCap(0, true);
  addCap((stations - 1) * ringCount, false);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted ExtrudeGeometry S-Curved Viking Sea-Serpent Bow Figurehead Crest
function buildSerpentFigureheadGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.0, 0.0);
  s.quadraticCurveTo(0.38, 0.35, 0.25, 0.92);
  s.quadraticCurveTo(0.14, 1.32, 0.56, 1.56);
  s.lineTo(0.76, 1.46);
  s.lineTo(0.58, 1.32);
  s.lineTo(0.72, 1.24);
  s.quadraticCurveTo(0.35, 1.15, 0.04, 0.85);
  s.quadraticCurveTo(-0.18, 0.48, -0.22, 0.05);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.11, 0, 0);
  return geo;
}

// Push oriented cylinder transform matrix (Y-axis aligned to segment a->b) into matrix array for InstancedMesh
function pushStrutMatrix(matrices, a, b, radScale = 1.0) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  if (len < 0.001) return;
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.divideScalar(len));
  const m = new THREE.Matrix4().compose(mid, quat, new THREE.Vector3(radScale, len, radScale));
  matrices.push(m);
}

export function buildAmusementPark(map) {
  const scene = map.scene;
  const root = new THREE.Group();
  root.name = 'Chandil360AmusementPark';
  scene.add(root);

  const staticBoxes = [];
  const pushBox = (w, h, d, hex, x, y, z, rotY = 0, rotX = 0, rotZ = 0, collide = false, tag = 'amp_wall') => {
    pushColoredBox(staticBoxes, w, h, d, hex, x, y, z, rotY, rotX, rotZ);
    if (collide) {
      map.addCollider(x, z, w, d, y - h / 2, y + h / 2, tag);
    }
  };

  // Materials (100% PBR Standard/Physical — zero opaque MeshBasicMaterial!)
  const paveTex = getParkPavementTex();
  const paveNorm = getParkPavementNorm();
  const plazaMat = new THREE.MeshStandardMaterial({
    map: paveTex,
    normalMap: paveNorm,
    normalScale: new THREE.Vector2(0.8, 0.8),
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.04,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x868c94,
    map: map.textures.concreteTex || null,
    normalMap: map.textures.concreteNormalTex || null,
    roughness: 0.82,
    metalness: 0.08,
  });
  const steelMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    map: map.textures.steelTrussTex || null,
    normalMap: map.textures.steelTrussNormalTex || null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: map.textures.steelTrussRoughnessTex || null,
    metalness: 0.78,
    roughness: 0.74,
    envMapIntensity: 1.55,
  }), 0.48, 0.48);
  const boltedTrussMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    map: map.textures.steelTrussTex || null,
    normalMap: map.textures.steelTrussNormalTex || null,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: map.textures.steelTrussRoughnessTex || null,
    metalness: 0.86,
    roughness: 0.70,
    envMapIntensity: 1.65,
  }), 0.85, 0.85);
  const festivalBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c2,
    emissive: 0xffa726,
    emissiveIntensity: 1.1,
    roughness: 0.16,
  });
  festivalBulbMat.userData.dynamic = true;
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.94, roughness: 0.12, envMapIntensity: 1.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35, metalness: 0.82, roughness: 0.22 });
  const redPaintMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.18, metalness: 0.24, envMapIntensity: 1.45 });
  const bluePaintMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.18, metalness: 0.24, envMapIntensity: 1.45 });
  const yellowPaintMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.20, metalness: 0.20, envMapIntensity: 1.4 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.22,
    envMapIntensity: 1.8,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
  });

  // =========================================================================
  // 1. TWO JOINED PAVED PLOTS + PERIMETER WALLS + z=260 ROAD TUNNEL & SKY DECK!
  // =========================================================================
  // North Plaza Floor (x: 187..273, z: 147..252.2) — clean gap over z=252.2..267.8 so asphalt road z=260 stays crisp!
  const northPlaza = new THREE.Mesh(new THREE.PlaneGeometry(86, 105.2), plazaMat);
  northPlaza.rotation.x = -Math.PI / 2;
  northPlaza.position.set(230, 0.04, 199.6);
  northPlaza.receiveShadow = true;
  root.add(northPlaza);

  // South Plaza Floor (x: 187..273, z: 267.8..333)
  const southPlaza = new THREE.Mesh(new THREE.PlaneGeometry(86, 65.2), plazaMat);
  southPlaza.rotation.x = -Math.PI / 2;
  southPlaza.position.set(230, 0.04, 300.4);
  southPlaza.receiveShadow = true;
  root.add(southPlaza);

  // Festive Cream/Navy Perimeter Walls with Open Walkable Portals on All 4 Directions (Leaving z=252..268 Tunnel Portals 100% OPEN!)
  // North Boundary (z=147.5, open gate x=220..240 directly opposite Ayodhya Ram Mandir!)
  pushBox(32.5, 2.3, 0.9, 0xd8c3a5, 203.75, 1.15, 147.5, 0, 0, 0, true, 'amp_wall');
  pushBox(32.5, 2.3, 0.9, 0xd8c3a5, 256.25, 1.15, 147.5, 0, 0, 0, true, 'amp_wall');
  // South Boundary (z=332.5, open gate x=222..238 facing Outer Bypass z=340)
  pushBox(34.5, 2.3, 0.9, 0xd8c3a5, 204.75, 1.15, 332.5, 0, 0, 0, true, 'amp_wall');
  pushBox(34.5, 2.3, 0.9, 0xd8c3a5, 255.25, 1.15, 332.5, 0, 0, 0, true, 'amp_wall');
  // West Boundary (x=187.5, open Pedestrian Gate z=192..208 AND wide open Highway Tunnel z=252..268!)
  pushBox(0.9, 2.3, 44.5, 0xd8c3a5, 187.5, 1.15, 169.8, 0, 0, 0, true, 'amp_wall');
  pushBox(0.9, 2.3, 44.0, 0xd8c3a5, 187.5, 1.15, 230.0, 0, 0, 0, true, 'amp_wall');
  pushBox(0.9, 2.3, 64.5, 0xd8c3a5, 187.5, 1.15, 300.25, 0, 0, 0, true, 'amp_wall');
  // East Boundary (x=272.5, open Pedestrian Gate z=192..208 AND wide open Highway Tunnel z=252..268!)
  pushBox(0.9, 2.3, 44.5, 0xd8c3a5, 272.5, 1.15, 169.8, 0, 0, 0, true, 'amp_wall');
  pushBox(0.9, 2.3, 44.0, 0xd8c3a5, 272.5, 1.15, 230.0, 0, 0, 0, true, 'amp_wall');
  pushBox(0.9, 2.3, 64.5, 0xd8c3a5, 272.5, 1.15, 300.25, 0, 0, 0, true, 'amp_wall');

  // Grand North Entrance Archway (x=230, z=148 — directly across Campus Ave from Ayodhya Ram Mandir!)
  for (const sx of [-1, 1]) {
    pushBox(2.2, 8.2, 2.2, 0x991b1b, 230 + sx * 10.2, 4.1, 148.0, 0, 0, 0, true, 'amp_gate');
    pushBox(2.8, 0.55, 2.8, 0xfbbf24, 230 + sx * 10.2, 8.4, 148.0);
    const turretRoof = new THREE.Mesh(new THREE.ConeGeometry(2.05, 3.2, 6), redPaintMat);
    turretRoof.position.set(230 + sx * 10.2, 10.2, 148.0);
    root.add(turretRoof);
    // Ticket Kiosks flanking plaza walk
    const kx = 230 + sx * 14.2;
    const kBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.9, 2.8), concreteMat);
    kBody.position.set(kx, 1.45, 151.8);
    kBody.receiveShadow = true;
    root.add(kBody);
    pushBox(3.4, 2.9, 2.8, 0xf1f5f9, kx, 1.45, 151.8, 0, 0, 0, true, 'amp_kiosk');
    pushBox(4.0, 0.45, 3.4, 0xdc2626, kx, 3.1, 151.8);
    const kAwning = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 0.14, 1.15),
      new THREE.MeshStandardMaterial({ map: getStripedCanopyTex('#dc2626', '#fef3c7', 8), roughness: 0.55 })
    );
    kAwning.position.set(kx, 2.45, 153.55);
    kAwning.rotation.x = 0.25;
    root.add(kAwning);
  }
  pushBox(22.4, 2.2, 1.8, 0x1e1b4b, 230, 8.0, 148.0);
  const gateBannerOut = createAtlasSignMesh(17.6, 2.4, 'CHANDIL 360° AMUSEMENT PARK', '#1e1b4b', '#fde047', '360° ROLLER COASTER • FERRIS • BUMPER CARS • MANDIR ROAD', true, Math.PI);
  gateBannerOut.position.set(230, 8.05, 147.06);
  const gateBannerIn = createAtlasSignMesh(17.6, 2.4, 'CHANDIL 360° AMUSEMENT PARK', '#1e1b4b', '#fde047', '360° ROLLER COASTER • FERRIS • BUMPER CARS • MANDIR ROAD', true, 0);
  gateBannerIn.position.set(230, 8.05, 148.94);
  root.add(gateBannerOut, gateBannerIn);

  // Festive Garden Planter Islands & Carnival Game/Arcade Stalls flanking North Avenue!
  const planterLeafMat = new THREE.MeshStandardMaterial({
    map: map?.textures?.leafCanopyTex || map?.textures?.foliageTex || null,
    normalMap: map?.textures?.leafCanopyNormalTex || map?.textures?.foliageNormalTex || null,
    roughnessMap: map?.textures?.leafCanopyRoughnessTex || map?.textures?.foliageRoughnessTex || null,
    color: 0xa6dc88,
    roughness: 0.74,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  const sharedParkBushGeo = createBotanicalClusterGeometry(10, 0.92, 0.68, 507);
  const sharedFlowerGeo = createBotanicalClusterGeometry(6, 0.34, 0.62, 513);
  const blossomRoseMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.48 });
  const blossomGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48 });
  for (const [fx, fz] of [[224.0, 162.0], [236.0, 162.0], [225.5, 224.0], [234.5, 224.0]]) {
    pushBox(3.4, 0.42, 3.4, 0xd8c3a5, fx, 0.23, fz, 0, 0, 0, true, 'amp_planter');
    pushBox(2.9, 0.14, 2.9, 0x2f7d32, fx, 0.46, fz);
    const bush = new THREE.Mesh(sharedParkBushGeo, planterLeafMat);
    bush.position.set(fx, 0.95, fz);
    const flower = new THREE.Mesh(sharedFlowerGeo, fz < 180 ? blossomRoseMat : blossomGoldMat);
    flower.position.set(fx + 0.52, 0.84, fz - 0.42);
    root.add(bush, flower);
  }
  // Carnival Prize & Balloon Dart Arcade Booth (East Avenue Plaza x=241, z=160)
  pushBox(4.4, 1.15, 2.8, 0x0284c7, 241.0, 0.58, 160.0, 0, 0, 0, true, 'amp_booth');
  pushBox(4.8, 0.42, 3.4, 0xfacc15, 241.0, 3.25, 160.0);
  for (const sx of [-2.0, 2.0]) {
    for (const sz of [-1.2, 1.2]) pushBox(0.16, 2.1, 0.16, 0xe2e8f0, 241.0 + sx, 2.15, 160.0 + sz);
  }
  const boothSign = createAtlasSignMesh(4.2, 0.85, 'RING TOSS & PRIZES', '#0c4a6e', '#fde047', 'WIN TEDDY • BALLOON DARTS', false, 0);
  boothSign.position.set(241.0, 2.85, 161.48);
  root.add(boothSign);

  // West / East / South Park Gates
  for (const [gx, gz, ry, txt] of [
    [187.8, 200, -Math.PI / 2, '← CHANDIL 360° AMUSEMENT PARK'],
    [272.2, 200, Math.PI / 2, 'CHANDIL 360° AMUSEMENT PARK →'],
    [230, 332.2, 0, 'CHANDIL AMUSEMENT PARK • SOUTH GATE'],
  ]) {
    const isNS = ry === 0;
    for (const s of [-1, 1]) {
      pushBox(1.5, 5.2, 1.5, 0x991b1b, gx + (isNS ? s * 7.8 : 0), 2.6, gz + (isNS ? 0 : s * 7.8), 0, 0, 0, true, 'amp_gate');
    }
    pushBox(isNS ? 17.0 : 1.4, 1.4, isNS ? 1.4 : 17.0, 0x1e1b4b, gx, 5.5, gz);
    const sM = createAtlasSignMesh(14.2, 1.7, txt, '#1e1b4b', '#fde047', '4 BOARDABLE RIDES • FREE ENTRY', true, ry);
    sM.position.set(gx + (ry === Math.PI / 2 ? 0.76 : ry === -Math.PI / 2 ? -0.76 : 0), 5.55, gz + (isNS ? 0.76 : 0));
    root.add(sM);
  }

  // --- ENCLOSED Z=260 ROAD TUNNEL + SKY-PARK BRIDGE PROMENADE OVER TOP ---
  // Leaves Z = 252.35 .. 267.65 (15.3m width, 5.45m height) 100% OPEN for cars, bikes, NPC traffic & buses!
  const tunMinX = 192;
  const tunMaxX = 268;
  const tunLen = tunMaxX - tunMinX; // 76m
  const tunCx = 230;
  // North & South Concrete Acoustic Tunnel Walls (sunlit limestone exterior with crisp pilasters, clear of Z=260 road!)
  pushBox(tunLen, 6.45, 1.15, 0xd8d1c5, tunCx, 3.225, 251.75, 0, 0, 0, true, 'amp_tunnel_wall');
  pushBox(tunLen, 6.45, 1.15, 0xd8d1c5, tunCx, 3.225, 268.25, 0, 0, 0, true, 'amp_tunnel_wall');
  for (let px = 196; px <= 264; px += 8.5) {
    pushBox(0.85, 6.55, 0.35, 0xeee8dc, px, 3.25, 251.05);
    pushBox(0.85, 6.55, 0.35, 0xeee8dc, px, 3.25, 268.95);
  }
  // Reflective safety tile dado stripes inside tunnel walls
  pushBox(tunLen - 0.6, 0.28, 0.08, 0xfbbf24, tunCx, 1.25, 252.36);
  pushBox(tunLen - 0.6, 0.28, 0.08, 0xfbbf24, tunCx, 1.25, 267.64);
  // Concrete Tunnel Ceiling & Overpass Bridge Slab (Clearance Y = 5.45m bottom -> Y = 6.50m top walking deck!)
  pushBox(tunLen, 1.05, 18.2, 0xcad0d8, tunCx, 5.975, 260.0);
  // Top Granite & Brick Sky-Park Promenade Surface (x: 200..260, z: 249.5..270.5 at y = 6.51m)
  const skyDeckSurf = new THREE.Mesh(new THREE.PlaneGeometry(60, 21.0), plazaMat);
  skyDeckSurf.rotation.x = -Math.PI / 2;
  skyDeckSurf.position.set(tunCx, SKY_DECK_Y + 0.01, 260.0);
  skyDeckSurf.receiveShadow = true;
  root.add(skyDeckSurf);

  // Structural Arch Ribs inside the Road Tunnel + Portal Height Clearance Signs at x=192 & x=268
  const tunnelLampMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, emissive: 0xf59e0b, emissiveIntensity: 2.0, roughness: 0.2 });
  for (let rx = 194; rx <= 266; rx += 8) {
    pushBox(0.7, 5.45, 0.45, 0x334155, rx, 2.72, 252.52);
    pushBox(0.7, 5.45, 0.45, 0x334155, rx, 2.72, 267.48);
    pushBox(0.7, 0.42, 15.2, 0x475569, rx, 5.24, 260.0);
    const tLamp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 0.48), tunnelLampMat);
    tLamp.position.set(rx + 4 <= 264 ? rx + 4 : rx, 5.38, 260.0);
    root.add(tLamp);
  }
  for (const [px, rotY] of [[tunMinX - 0.25, -Math.PI / 2], [tunMaxX + 0.25, Math.PI / 2]]) {
    const portalSign = createAtlasSignMesh(12.6, 1.38, 'AMUSEMENT PARK ROAD TUNNEL', '#0f172a', '#fde047', 'MAX HEIGHT 5.4M • PARK JOINT OVERHEAD', true, rotY);
    portalSign.position.set(px, 6.08, 260.0);
    root.add(portalSign);
  }

  // Wide Smooth Walkable Ramps Joining North Plot & South Plot Seamlessly Up Onto Sky-Park Bridge (x: 222..238 = 16m Wide!)
  const buildBridgeRamp = (zStart, zEnd, yStart, yEnd) => {
    const steps = 16;
    const stepLen = Math.abs(zEnd - zStart) / steps;
    const slopeAng = Math.atan2(yEnd - yStart, zEnd - zStart);
    const totalHyp = Math.hypot(zEnd - zStart, yEnd - yStart);
    for (let i = 0; i < steps; i++) {
      const u = (i + 0.5) / steps;
      const sz = THREE.MathUtils.lerp(zStart, zEnd, u);
      const sy = THREE.MathUtils.lerp(yStart, yEnd, u);
      pushBox(16.0, 0.36, stepLen + 0.12, 0xd8c9b4, 230, sy - 0.18, sz, 0, -slopeAng, 0);
      if (sy > 1.2) {
        pushBox(15.6, sy - 0.36, stepLen * 0.92, 0x7c838d, 230, (sy - 0.36) * 0.5, sz);
        for (const sxSide of [-7.7, 7.7]) {
          map.addCollider(230 + sxSide, sz, 0.5, stepLen * 0.92, 0, sy - 0.25, 'amp_ramp_wall');
        }
      }
    }
    for (const sx of [-7.85, 7.85]) {
      pushBox(0.22, 1.05, totalHyp, 0xfbbf24, 230 + sx, (yStart + yEnd) * 0.5 + 0.55, (zStart + zEnd) * 0.5, 0, -slopeAng, 0);
    }
  };
  buildBridgeRamp(232.0, 249.5, 0.04, SKY_DECK_Y);
  buildBridgeRamp(288.0, 270.5, 0.04, SKY_DECK_Y);

  // Sky-Deck Viewing Balustrades, Glass Railings, Festive Archways & Tunnel-Top Chaat Gazebo
  for (const [bx, bz, bw, bd] of [
    [206.0, 250.2, 31.5, 0.25], [254.0, 250.2, 31.5, 0.25],
    [206.0, 269.8, 31.5, 0.25], [254.0, 269.8, 31.5, 0.25],
    [192.2, 260.0, 0.25, 19.8], [267.8, 260.0, 0.25, 19.8],
  ]) {
    pushBox(bw, 1.15, bd, 0x334155, bx, SKY_DECK_Y + 0.58, bz, 0, 0, 0, true, 'amp_bridge_rail');
    pushBox(bw, 0.14, bd + 0.08, 0xfacc15, bx, SKY_DECK_Y + 1.18, bz);
  }
  // Sky-Bridge Park Gazebo (Chaat & Popcorn Pavilion sitting right over the z=260 Road Tunnel!)
  const SNACK_KIOSK_POS = new THREE.Vector3(213.5, SKY_DECK_Y, 260.0);
  const snBase = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.1, 3.6), concreteMat);
  snBase.position.set(213.5, SKY_DECK_Y + 0.55, 260.0);
  snBase.receiveShadow = true;
  root.add(snBase);
  pushBox(4.8, 1.1, 3.6, 0x991b1b, 213.5, SKY_DECK_Y + 0.55, 260.0, 0, 0, 0, true, 'amp_snack');
  pushBox(5.2, 0.14, 4.0, 0xfef3c7, 213.5, SKY_DECK_Y + 1.14, 260.0);
  for (const dx of [-2.1, 2.1]) {
    for (const dz of [-1.5, 1.5]) {
      pushBox(0.16, 2.6, 0.16, 0xe6edf5, 213.5 + dx, SKY_DECK_Y + 2.4, 260.0 + dz);
    }
  }
  const skyGazeboRoof = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 1.8, 8),
    new THREE.MeshStandardMaterial({ map: getStripedCanopyTex('#dc2626', '#fef3c7', 12), roughness: 0.55 })
  );
  skyGazeboRoof.position.set(213.5, SKY_DECK_Y + 4.5, 260.0);
  root.add(skyGazeboRoof);
  const snackSign = createAtlasSignMesh(4.2, 0.85, 'SKY-BRIDGE CAFE [E]', '#991b1b', '#fde047', 'POPCORN • ICE CREAM • CHAAT', false, Math.PI / 2);
  snackSign.position.set(216.05, SKY_DECK_Y + 2.95, 260.0);
  root.add(snackSign);

  // Festive Benches along Sky-Deck & Both Zones
  const parkBenches = [
    [245.5, SKY_DECK_Y, 255.0, 0], [245.5, SKY_DECK_Y, 265.0, Math.PI],
    [237.0, 0.04, 178.0, -Math.PI / 2], [237.0, 0.04, 218.0, -Math.PI / 2],
    [224.0, 0.04, 304.0, Math.PI / 2],
  ];
  const benchSpots = parkBenches.map(([bx, by, bz, yaw]) => {
    pushBox(2.4, 0.44, 0.65, 0x92400e, bx, by + 0.22, bz, yaw, 0, 0, true, 'amp_bench');
    return { x: bx, y: by + 0.46, z: bz, yaw, label: 'Rest on Amusement Park Bench [F]' };
  });

  // =========================================================================
  // 2. RIDE #1 — CHANDIL SURYA-CHAKRA 360° MEGA ROLLER COASTER (REAL STEEL TRUSS & 2X 360° LOOPS!)
  // =========================================================================
  // Traces West 28.5m Chain Lift -> HIGH 14.5m Flyover CLEAR ABOVE z=260 Road Tunnel -> 23.2m Vertical 360° Teardrop Loop ->
  // South Rim Airtime -> 360° Barrel Corkscrew Roll HIGH OVER z=260 Tunnel -> East Helix & Brakes -> Station!
  const clothoidLoopPts = [];
  for (let k = 0; k <= 10; k++) {
    const frac = k / 10;
    const th = frac * Math.PI * 2;
    const rZ = 9.0 * (1 - 0.16 * Math.sin(th * 0.5));
    clothoidLoopPts.push({
      p: [+(195.5 + frac * 3.8).toFixed(2), +(14.0 - Math.cos(th) * 9.6).toFixed(2), +(291.5 + Math.sin(th) * rZ).toFixed(2)],
      mode: 'loop1',
      up: [0, +Math.cos(th).toFixed(4), +(-Math.sin(th)).toFixed(4)],
    });
  }
  const barrelRollPts = [];
  for (let r = 0; r <= 8; r++) {
    const frac = r / 8;
    barrelRollPts.push({
      p: [+(267.0 - Math.sin(frac * Math.PI) * 2.8).toFixed(2), +(14.0 + Math.sin(frac * Math.PI) * 7.4).toFixed(2), +(286.0 - r * 6.75).toFixed(2)],
      mode: 'roll',
      roll: frac * Math.PI * 2,
    });
  }

  const coasterSpecPts = [
    // Station & Dispatch Straight Level Track over Recessed Pit (x = 193.8, y = 2.75m, z = 162.5..175.0)
    { p: [193.8, 2.75, 162.5], mode: 'flat', bank: 0 },
    { p: [193.8, 2.75, 175.0], mode: 'flat', bank: 0 },
    // Steep 28.5m Chain-Lift Hill with Catwalk
    { p: [193.5, 8.6, 190.0], mode: 'flat', bank: 0 },
    { p: [193.5, 19.6, 206.0], mode: 'flat', bank: 0 },
    { p: [193.8, 28.5, 222.0], mode: 'flat', bank: 0 },
    // Mega Drop + High Flyover Spanning CLEANLY >=12m ABOVE z=260 Road Tunnel & Bridge (Zero tunnel contact!)
    { p: [194.2, 21.8, 240.0], mode: 'flat', bank: 0 },
    { p: [194.8, 15.2, 258.0], mode: 'flat', bank: 0 },
    { p: [195.2, 12.8, 273.0], mode: 'flat', bank: 0 },
    // Plunge Pullout into True 11-Point Clothoid Teardrop 360° Vertical Loop #1!
    { p: [195.4, 5.2, 283.0], mode: 'loop1', up: [0, 1, 0] },
    ...clothoidLoopPts,
    { p: [199.4, 5.6, 303.0], mode: 'loop1', up: [0, 1, 0] },
    // Airtime Camelback & Banked South Rim Sweep around Carousel & Swinger
    { p: [199.0, 14.5, 317.0], mode: 'flat', bank: -0.25 },
    { p: [206.5, 17.8, 329.5], mode: 'flat', bank: -0.64 },
    { p: [232.0, 11.8, 329.5], mode: 'flat', bank: -0.35 },
    { p: [263.0, 17.8, 327.0], mode: 'flat', bank: -0.66 },
    { p: [267.5, 14.6, 308.0], mode: 'flat', bank: -0.30 },
    // True 9-Point Smooth Heartline 360° Barrel Corkscrew Roll HIGH Above z=260 Tunnel Skyway (21.4m peak!)
    ...barrelRollPts,
    // Fast East Bunny Hop & High Banked Turnaround East of Ferris Wheel -> Aligned Straight Brake Run -> Station!
    { p: [269.2, 6.2, 212.0], mode: 'flat', bank: 0.25 },
    { p: [269.0, 15.8, 188.0], mode: 'flat', bank: 0.35 },
    { p: [266.5, 12.4, 162.0], mode: 'flat', bank: 0.68 },
    { p: [242.0, 8.2, 154.5], mode: 'flat', bank: 0.45 },
    { p: [215.0, 5.2, 154.5], mode: 'flat', bank: 0.35 },
    { p: [198.2, 3.2, 155.5], mode: 'flat', bank: 0.16 },
    { p: [193.8, 2.78, 158.0], mode: 'flat', bank: 0 },
  ];

  const coasterCurve = new THREE.CatmullRomCurve3(
    coasterSpecPts.map((pt) => new THREE.Vector3(pt.p[0], pt.p[1], pt.p[2])),
    true,
    'centripetal',
    0.45
  );
  const coasterLength = coasterCurve.getLength();
  const TRACK_SAMPLES = 880;
  const coasterFrames = [];

  // Exact monotonic arc-length projection u for every control point (fixes uneven control spacing!)
  const numSpec = coasterSpecPts.length;
  const specUs = [];
  {
    const DENSE_SCAN = 2400;
    const densePts = Array.from({ length: DENSE_SCAN }, (_, k) => coasterCurve.getPointAt(k / DENSE_SCAN));
    let searchStart = 0;
    for (let s = 0; s < numSpec; s++) {
      const target = new THREE.Vector3(...coasterSpecPts[s].p);
      let bestIdx = searchStart;
      let bestDistSq = Infinity;
      const maxSearch = Math.floor(DENSE_SCAN * 0.35);
      for (let step = 0; step < maxSearch; step++) {
        const k = (searchStart + step) % DENSE_SCAN;
        const dSq = densePts[k].distanceToSquared(target);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = k;
        }
      }
      specUs.push(bestIdx / DENSE_SCAN);
      searchStart = bestIdx;
    }
  }

  // First pass: collect raw tangents & smoothed horizontal turn curvature for natural rollercoaster banking
  const rawPos = [];
  const rawTang = [];
  const smoothBank = new Float32Array(TRACK_SAMPLES);
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const u = i / TRACK_SAMPLES;
    rawPos.push(coasterCurve.getPointAt(u));
    rawTang.push(coasterCurve.getTangentAt(u).normalize());
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    let curTurn = 0;
    for (let k = -6; k <= 6; k++) {
      const tA = rawTang[(i + k - 1 + TRACK_SAMPLES) % TRACK_SAMPLES];
      const tB = rawTang[(i + k + 1 + TRACK_SAMPLES) % TRACK_SAMPLES];
      curTurn += tA.z * tB.x - tA.x * tB.z;
    }
    smoothBank[i] = THREE.MathUtils.clamp((curTurn / 13) * 10.5, -0.78, 0.78);
  }

  const getInterpSpecUp = (i, u, tangent) => {
    let segIdx = numSpec - 1;
    for (let s = 0; s < numSpec - 1; s++) {
      if (u >= specUs[s] && u < specUs[s + 1]) {
        segIdx = s;
        break;
      }
    }
    const i0 = segIdx;
    const i1 = (segIdx + 1) % numSpec;
    const u0 = specUs[i0];
    const u1 = i1 === 0 ? 1.0 + specUs[0] : specUs[i1];
    const uCheck = (i1 === 0 && u < u0) ? u + 1.0 : u;
    const rawFrac = THREE.MathUtils.clamp((uCheck - u0) / Math.max(0.0001, u1 - u0), 0, 1);
    const frac = rawFrac * rawFrac * (3 - 2 * rawFrac); // Smoothstep ease (zero angular jerk!)
    const s0 = coasterSpecPts[i0];
    const s1 = coasterSpecPts[i1];

    if (s0.mode === 'loop1' || s1.mode === 'loop1') {
      const up0 = s0.up ? new THREE.Vector3(...s0.up) : new THREE.Vector3(0, 1, 0);
      const up1 = s1.up ? new THREE.Vector3(...s1.up) : new THREE.Vector3(0, 1, 0);
      const blended = up0.lerp(up1, frac);
      if (blended.lengthSq() < 0.01) blended.set(0, 0, -1);
      return blended.normalize();
    }
    if (s0.mode === 'roll' || s1.mode === 'roll') {
      const r0 = s0.roll ?? (s1.roll < Math.PI ? 0 : Math.PI * 2);
      const r1 = s1.roll ?? (s0.roll > Math.PI ? Math.PI * 2 : 0);
      const rollAng = r0 + (r1 - r0) * frac;
      return new THREE.Vector3(0, 1, 0).applyAxisAngle(tangent, rollAng).normalize();
    }
    const b0 = s0.bank || 0;
    const b1 = s1.bank || 0;
    const explicitBank = b0 + (b1 - b0) * frac;
    const autoBank = smoothBank[i] * 0.65;
    const bankAng = THREE.MathUtils.clamp(explicitBank * 0.6 + autoBank, -0.85, 0.85);
    return new THREE.Vector3(0, 1, 0).applyAxisAngle(tangent, bankAng).normalize();
  };

  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const u = i / TRACK_SAMPLES;
    const pos = rawPos[i];
    const tang = rawTang[i];
    let refUp = getInterpSpecUp(i, u, tang);
    let right = new THREE.Vector3().crossVectors(tang, refUp);
    if (right.lengthSq() < 0.0005) right.set(1, 0, 0);
    right.normalize();
    const up = new THREE.Vector3().crossVectors(right, tang).normalize();
    const rotMat = new THREE.Matrix4().makeBasis(right, up, tang.clone().negate());
    const quat = new THREE.Quaternion().setFromRotationMatrix(rotMat);
    coasterFrames.push({ u, pos, tang, right, up, quat });
  }

  // Sweep Realistic Tubular Running Rails + Heavy Yellow Spine + Triangular Steel Truss Lattice!
  const railLeftGeo = buildCoasterRailTubeGeo(coasterFrames, 0.095, 8, (f) => f.pos.clone().addScaledVector(f.right, -0.50).addScaledVector(f.up, -0.14));
  const railRightGeo = buildCoasterRailTubeGeo(coasterFrames, 0.095, 8, (f) => f.pos.clone().addScaledVector(f.right, 0.50).addScaledVector(f.up, -0.14));
  const spineGeo = buildCoasterRailTubeGeo(coasterFrames, 0.21, 8, (f) => f.pos.clone().addScaledVector(f.up, -0.60));
  const coasterTrackMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.14, metalness: 0.62, envMapIntensity: 1.55 });
  const spineTrackMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.20, metalness: 0.72 });
  const railL = new THREE.Mesh(railLeftGeo, coasterTrackMat);
  const railR = new THREE.Mesh(railRightGeo, coasterTrackMat);
  const spineM = new THREE.Mesh(spineGeo, spineTrackMat);
  railL.castShadow = false;
  railR.castShadow = false;
  spineM.castShadow = false;
  root.add(railL, railR, spineM);

  // Diagonal V-Strut Bolted Steel Truss Webbing (440 struts per side & 330 ties = glass-smooth 360° loops!)
  const strutCount = 440;
  const strutGeo = new THREE.BoxGeometry(0.092, 0.66, 0.092);
  const strutInst = new THREE.InstancedMesh(strutGeo, boltedTrussMat, strutCount * 2);
  const tieCount = 330;
  const tieGeo = new THREE.BoxGeometry(1.16, 0.095, 0.18);
  const tieInst = new THREE.InstancedMesh(tieGeo, boltedTrussMat, tieCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tieCount; i++) {
    const f = coasterFrames[Math.floor((i / tieCount) * TRACK_SAMPLES) % TRACK_SAMPLES];
    dummy.position.copy(f.pos).addScaledVector(f.up, -0.18);
    dummy.quaternion.copy(f.quat);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    tieInst.setMatrixAt(i, dummy.matrix);
  }
  tieInst.instanceMatrix.needsUpdate = true;

  for (let i = 0; i < strutCount; i++) {
    const f = coasterFrames[Math.floor((i / strutCount) * TRACK_SAMPLES) % TRACK_SAMPLES];
    for (const side of [-1, 1]) {
      const idx = i * 2 + (side > 0 ? 1 : 0);
      const midPt = f.pos.clone().addScaledVector(f.right, side * 0.25).addScaledVector(f.up, -0.37);
      dummy.position.copy(midPt);
      dummy.quaternion.copy(f.quat);
      dummy.rotateZ(side * 0.68);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      strutInst.setMatrixAt(idx, dummy.matrix);
    }
  }
  strutInst.instanceMatrix.needsUpdate = true;
  root.add(tieInst, strutInst);

  // Chain-Lift Hill Maintenance Catwalk & Safety Handrail (exact f.quat aligned along u = 0.04..0.16!)
  const catIndices = [];
  for (let i = Math.floor(TRACK_SAMPLES * 0.04); i <= Math.floor(TRACK_SAMPLES * 0.16); i += 1) {
    const f = coasterFrames[i];
    if (f.pos.z >= 248.5 && f.pos.z <= 271.5) continue;
    catIndices.push(i);
  }
  if (catIndices.length) {
    const catStepInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.68, 0.06, 0.90), steelMat, catIndices.length);
    const catRailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.055, 0.94), yellowPaintMat, catIndices.length);
    const postCount = Math.ceil(catIndices.length / 3);
    const catPostInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.86, 0.055), yellowPaintMat, postCount);
    catStepInst.castShadow = false;
    let pk = 0;
    catIndices.forEach((idx, k) => {
      const f = coasterFrames[idx];
      dummy.quaternion.copy(f.quat);
      dummy.scale.setScalar(1);
      dummy.position.copy(f.pos).addScaledVector(f.right, 0.96).addScaledVector(f.up, -0.18);
      dummy.updateMatrix();
      catStepInst.setMatrixAt(k, dummy.matrix);

      dummy.position.copy(f.pos).addScaledVector(f.right, 1.28).addScaledVector(f.up, 0.68);
      dummy.updateMatrix();
      catRailInst.setMatrixAt(k, dummy.matrix);

      if (k % 3 === 0 && pk < postCount) {
        dummy.position.copy(f.pos).addScaledVector(f.right, 1.28).addScaledVector(f.up, 0.25);
        dummy.updateMatrix();
        catPostInst.setMatrixAt(pk++, dummy.matrix);
      }
    });
    catPostInst.count = pk;
    catStepInst.instanceMatrix.needsUpdate = true;
    catPostInst.instanceMatrix.needsUpdate = true;
    catRailInst.instanceMatrix.needsUpdate = true;
    root.add(catStepInst, catPostInst, catRailInst);

    // Warm Emissive Festival Bulb Strip climbing Lift-Hill Handrail & Clothoid Loop #1 Arch
    const coasterBulbMatrices = [];
    for (let k = 0; k < catIndices.length; k += 2) {
      const f = coasterFrames[catIndices[k]];
      dummy.position.copy(f.pos).addScaledVector(f.right, 1.28).addScaledVector(f.up, 0.78);
      dummy.quaternion.identity();
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      coasterBulbMatrices.push(dummy.matrix.clone());
    }
    for (let i = 0; i < TRACK_SAMPLES; i += 6) {
      const f = coasterFrames[i];
      if (f.pos.z >= 278 && f.pos.z <= 306) {
        dummy.position.copy(f.pos).addScaledVector(f.up, -0.82);
        dummy.quaternion.identity();
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        coasterBulbMatrices.push(dummy.matrix.clone());
      }
    }
    if (coasterBulbMatrices.length) {
      const coasterBulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 7, 5), festivalBulbMat, coasterBulbMatrices.length);
      coasterBulbMatrices.forEach((m, idx) => coasterBulbInst.setMatrixAt(idx, m));
      coasterBulbInst.instanceMatrix.needsUpdate = true;
      root.add(coasterBulbInst);
    }
  }
  pushBox(1.8, 1.2, 2.2, 0x1e293b, 195.2, 27.9, 222.0);

  let minTunnelFlyoverClearanceY = 999;
  for (const f of coasterFrames) {
    if (f.pos.z >= 249.0 && f.pos.z <= 271.0 && f.pos.y < minTunnelFlyoverClearanceY) {
      minTunnelFlyoverClearanceY = f.pos.y;
    }
  }

  // Real Cylindrical Tapered Steel Coaster Support Columns + Flanged Saddles (merged into 1 draw call!)
  const pylonGeos = [];
  for (let i = 0; i < TRACK_SAMPLES; i += 18) {
    const f = coasterFrames[i];
    if (f.pos.y < 1.8) continue;
    if (f.up.y < -0.15) continue;
    if (f.pos.z >= 248.5 && f.pos.z <= 271.5) continue;
    const topPos = f.pos.clone().addScaledVector(f.up, -0.68);
    const colH = topPos.y - 0.04;
    if (colH < 0.8) continue;
    const tube = new THREE.CylinderGeometry(0.24, 0.34, colH, 10);
    tube.translate(topPos.x, 0.04 + colH * 0.5, topPos.z);
    pylonGeos.push(tube);
    pushBox(1.20, 0.34, 1.20, 0x94a3b8, topPos.x, 0.21, topPos.z);
    pushBox(0.82, 0.26, 0.82, 0xfacc15, topPos.x, topPos.y - 0.10, topPos.z);
  }
  if (pylonGeos.length) {
    const mergedPylons = mergeGeometries(pylonGeos, false);
    for (const pg of pylonGeos) pg.dispose();
    const pylonMesh = new THREE.Mesh(mergedPylons, steelMat);
    pylonMesh.castShadow = false;
    pylonMesh.receiveShadow = true;
    root.add(pylonMesh);
  }

  // Real Lift-Hill Chain Channel + Anti-Rollback Strip + Magnetic Eddy-Current Station Brake Fins!
  const liftChainIndices = [];
  const brakeFinIndices = [];
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const f = coasterFrames[i];
    if (f.u >= 0.032 && f.u <= 0.16 && !(f.pos.z >= 248.5 && f.pos.z <= 271.5)) {
      liftChainIndices.push(i);
    }
    if (f.u >= 0.90 || f.u <= 0.03) {
      brakeFinIndices.push(i);
    }
  }
  if (liftChainIndices.length) {
    const chainChannelInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.10, 0.94), steelMat, liftChainIndices.length);
    const chainDogInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.06, 0.72), goldMat, liftChainIndices.length);
    liftChainIndices.forEach((idx, k) => {
      const f = coasterFrames[idx];
      dummy.quaternion.copy(f.quat);
      dummy.scale.setScalar(1);
      dummy.position.copy(f.pos).addScaledVector(f.up, -0.11);
      dummy.updateMatrix();
      chainChannelInst.setMatrixAt(k, dummy.matrix);
      dummy.position.copy(f.pos).addScaledVector(f.up, -0.04);
      dummy.updateMatrix();
      chainDogInst.setMatrixAt(k, dummy.matrix);
    });
    chainChannelInst.instanceMatrix.needsUpdate = true;
    chainDogInst.instanceMatrix.needsUpdate = true;
    root.add(chainChannelInst, chainDogInst);
  }
  if (brakeFinIndices.length) {
    const brakeFinInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.16, 0.80), chromeMat, brakeFinIndices.length * 2);
    let bk = 0;
    for (const idx of brakeFinIndices) {
      const f = coasterFrames[idx];
      dummy.quaternion.copy(f.quat);
      dummy.scale.setScalar(1);
      for (const side of [-1, 1]) {
        dummy.position.copy(f.pos).addScaledVector(f.right, side * 0.21).addScaledVector(f.up, -0.10);
        dummy.updateMatrix();
        brakeFinInst.setMatrixAt(bk++, dummy.matrix);
      }
    }
    brakeFinInst.instanceMatrix.needsUpdate = true;
    root.add(brakeFinInst);
  }

  // Coaster Split-Deck Load Station (Open Track Maintenance Pit at x=192.2..195.1 + Load Platform x=195.2..202.2 + 7.5m Sky-Glass Canopy!)
  const COASTER_BOARD_POS = new THREE.Vector3(198.2, 2.0, 169.0);
  // Solid Grounded Concrete Pit & Platform Plinths (no hollow/open underside for player or camera to clip inside!)
  pushBox(3.1, 1.25, 15.0, 0x1e293b, 193.7, 0.625, 169.0, 0, 0, 0, true, 'amp_coaster_pit');
  pushBox(0.24, 0.85, 14.8, 0x475569, 192.2, 1.58, 169.0);
  pushBox(0.24, 0.85, 14.8, 0x475569, 195.15, 1.58, 169.0);
  pushBox(0.10, 0.06, 14.2, 0xf59e0b, 193.2, 1.27, 169.0);
  pushBox(0.10, 0.06, 14.2, 0xf59e0b, 194.4, 1.27, 169.0);
  // Main East Boarding Platform (solid masonry base to y=0 + non-slip deck top at y=2.0m)
  pushBox(7.0, 1.98, 14.2, 0x334155, 198.7, 0.99, 169.0, 0, 0, 0, true, 'amp_coaster_plat');
  pushBox(6.8, 0.12, 14.0, 0xd8dee9, 198.7, 1.98, 169.0);
  pushBox(0.26, 0.14, 14.0, 0xfacc15, 195.30, 2.01, 169.0);
  // West Emergency Unload Catwalk Deck (solid base to y=0 + non-slip deck top) + Yellow Guardrails
  pushBox(1.3, 1.98, 14.2, 0x334155, 191.6, 0.99, 169.0, 0, 0, 0, true, 'amp_coaster_cat');
  pushBox(1.2, 0.10, 14.0, 0x94a3b8, 191.6, 2.00, 169.0);
  pushBox(0.08, 1.0, 14.0, 0xfacc15, 191.06, 2.50, 169.0);
  pushBox(0.08, 1.0, 14.0, 0xfacc15, 192.18, 2.50, 169.0);
  // 5 Animated Stainless Steel Pneumatic Boarding Air-Gates + Dispatch Operator Control Console & Live Status Signboard!
  const airGateDoors = [];
  for (let g = 0; g < 5; g++) {
    const gz = 163.5 + g * 2.55;
    pushBox(0.14, 1.02, 0.14, 0xfacc15, 195.95, 2.50, gz - 0.65);
    pushBox(0.14, 1.02, 0.14, 0xfacc15, 195.95, 2.50, gz + 0.65);
    const gateDoor = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 1.12), redPaintMat);
    gateDoor.position.set(195.95, 2.52, gz);
    root.add(gateDoor);
    airGateDoors.push({ mesh: gateDoor, baseZ: gz });
  }
  pushBox(1.5, 1.15, 1.6, 0x1e293b, 196.7, 2.58, 174.6);
  const dispatchBtnMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 2.0 })
  );
  dispatchBtnMesh.position.set(196.7, 3.22, 174.2);
  const stationBoardMat = new THREE.MeshStandardMaterial({
    map: createDynamicSignTexture('SURYA-CHAKRA 360° DRAGON', '#0f172a', '#fde047', 'WALK HERE TO CALL TRAIN • 5 ROUNDS'),
    emissive: 0x1e293b,
    emissiveIntensity: 0.55,
    roughness: 0.28,
  });
  const stationBoardMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.05), stationBoardMat);
  stationBoardMesh.position.set(196.05, 5.15, 169.0);
  stationBoardMesh.rotation.y = Math.PI / 2;
  let lastStationBoardKey = '';
  const updateStationBoard = (line1, line2) => {
    const key = `${line1}|${line2}`;
    if (key === lastStationBoardKey) return;
    lastStationBoardKey = key;
    updateDynamicSignTexture(stationBoardMat.map, line1, '#0f172a', '#fde047', line2);
  };
  root.add(dispatchBtnMesh, stationBoardMesh);

  // High Bright Steel-Truss & Translucent Sky-Glass Pavilion Roof (y = 7.55m CLEAR headroom — zero dark low ceiling!)
  for (const sx of [191.2, 202.0]) {
    for (const sz of [162.4, 169.0, 175.6]) {
      pushBox(0.24, 5.65, 0.24, 0xe6edf5, sx, 4.78, sz);
    }
    pushBox(0.24, 0.28, 14.0, 0x991b1b, sx, 7.55, 169.0);
  }
  for (const sz of [162.4, 166.8, 171.2, 175.6]) {
    pushBox(11.4, 0.22, 0.22, 0x991b1b, 196.6, 7.52, sz);
  }
  const stationCanopyMat = new THREE.MeshStandardMaterial({
    map: getStripedCanopyTex('#991b1b', '#fef3c7', 14),
    roughness: 0.42,
    metalness: 0.18,
  });
  const stationCanopyGlass = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 14.6), stationCanopyMat);
  stationCanopyGlass.position.set(196.6, 7.72, 169.0);
  root.add(stationCanopyGlass);

  const coasterSign = createAtlasSignMesh(8.6, 1.4, 'SURYA-CHAKRA 360° DRAGON', '#7f1d1d', '#fde047', 'BOARD STATION [F] • 2X 360° LOOPS', true, Math.PI / 2);
  coasterSign.position.set(202.15, 5.9, 169.0);
  root.add(coasterSign);
  // East Boarding Staircase (x: 202.0..205.8, z: 166.5..171.5 rising 0.04m -> 2.0m!)
  for (let s = 0; s < 8; s++) {
    const u = (s + 0.5) / 8;
    const sx = THREE.MathUtils.lerp(205.8, 202.0, u);
    const sy = THREE.MathUtils.lerp(0.04, 2.0, u);
    pushBox(0.54, sy, 4.8, 0x94a3b8, sx, sy * 0.5, 169.0);
  }

  // =========================================================================
  // Articulated 5-Car IMPERIAL DRAGON COASTER TRAIN (Real Fiberglass Hull, Track-Hugging Bogies, Padded OTSR, Organic Sculpted Dragon Head, Horns, Wings & Flowing Tail!)
  // =========================================================================
  const coasterCars = [];
  const coasterWheels = [];
  const carRiderRigs = [];
  const riderPresets = ['student', 'didi', 'badi_didi', 'bhakt_m'];
  const emeraldScaleTex = getDragonScaleTex('#045c40', '#059669', '#34d399');
  const crimsonScaleTex = getDragonScaleTex('#7f1215', '#b91c1c', '#f87171');
  const scaleNormMap = getDragonScaleNorm();
  const dragonScaleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: emeraldScaleTex,
    normalMap: scaleNormMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: map?.textures?.steelRoughnessTex || null,
    roughness: 0.18,
    metalness: 0.36,
    envMapIntensity: 1.5,
  });
  const dragonBellyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crimsonScaleTex,
    normalMap: scaleNormMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: map?.textures?.steelRoughnessTex || null,
    roughness: 0.18,
    metalness: 0.34,
    envMapIntensity: 1.45,
  });
  const carbonSeatMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.24, metalness: 0.48 });
  const cushionLeatherMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.52, metalness: 0.08 });
  const cushionDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.12 });
  const dragonEyeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.3, roughness: 0.14 });
  const dragonFangMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.24, metalness: 0.1 });
  const dragonWingMembraneMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.32,
    roughness: 0.26,
    metalness: 0.22,
    side: THREE.DoubleSide,
  });
  let dragonJawMesh = null;

  // Shared contoured fiberglass coach hull & sculpted ergonomic seat profile (replaces boxy slabs!)
  const coachHullShape = new THREE.Shape();
  coachHullShape.moveTo(-0.98, 0.06);
  coachHullShape.lineTo(1.02, 0.06);
  coachHullShape.quadraticCurveTo(1.12, 0.24, 1.06, 0.54);
  coachHullShape.lineTo(0.46, 0.56);
  coachHullShape.lineTo(0.30, 0.36);
  coachHullShape.lineTo(-0.48, 0.36);
  coachHullShape.lineTo(-0.62, 0.58);
  coachHullShape.quadraticCurveTo(-1.08, 0.54, -1.04, 0.18);
  coachHullShape.closePath();
  const sharedCoachSideGeo = new THREE.ExtrudeGeometry(coachHullShape, {
    depth: 0.13,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
  });
  sharedCoachSideGeo.rotateY(Math.PI / 2);

  const seatShellShape = new THREE.Shape();
  seatShellShape.moveTo(-0.28, 0.0);
  seatShellShape.quadraticCurveTo(-0.34, 0.25, -0.30, 0.52);
  seatShellShape.quadraticCurveTo(-0.24, 0.78, -0.17, 0.90);
  seatShellShape.lineTo(0.17, 0.90);
  seatShellShape.quadraticCurveTo(0.24, 0.78, 0.30, 0.52);
  seatShellShape.quadraticCurveTo(0.34, 0.25, 0.28, 0.0);
  seatShellShape.closePath();
  const sharedSeatBackGeo = new THREE.ExtrudeGeometry(seatShellShape, {
    depth: 0.10,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });

  const sharedOtsrBarGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.98, 0.34),
      new THREE.Vector3(0, 1.16, 0.22),
      new THREE.Vector3(0, 1.18, -0.02),
      new THREE.Vector3(0, 0.92, -0.16),
      new THREE.Vector3(0, 0.62, -0.12),
    ]),
    14,
    0.044,
    8,
    false
  );
  const sharedWheelRoadGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.095, 12);
  sharedWheelRoadGeo.rotateZ(Math.PI / 2);
  const sharedWheelUpStopGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.08, 10);
  sharedWheelUpStopGeo.rotateZ(Math.PI / 2);
  const sharedWheelGuideGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.065, 10);

  const sharedUnderframeGeo = new THREE.BoxGeometry(1.06, 0.12, 2.08);
  const sharedFloorPanGeo = new THREE.BoxGeometry(0.92, 0.08, 1.72);
  const sharedScalePlateGeo = new THREE.ConeGeometry(0.14, 0.34, 4);
  const sharedBellowsGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.62, 12);
  const sharedCouplerBarGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.74, 8);
  const sharedAxleBeamGeo = new THREE.BoxGeometry(1.12, 0.08, 0.14);
  const sharedBogiePlateGeo = new THREE.BoxGeometry(0.06, 0.26, 0.30);

  for (let c = 0; c < 5; c++) {
    const cGrp = new THREE.Group();
    const hullMat = c % 2 === 0 ? dragonBellyMat : dragonScaleMat;

    // Sculpted Steel Chassis Underframe & Floorpan (cleanly sits at y = 0.06..0.18 above rails)
    const underframe = new THREE.Mesh(sharedUnderframeGeo, steelMat);
    underframe.position.y = 0.08;
    underframe.castShadow = false;
    cGrp.add(underframe);
    const floorPan = new THREE.Mesh(sharedFloorPanGeo, carbonSeatMat);
    floorPan.position.set(0, 0.16, 0);
    cGrp.add(floorPan);

    // Contoured Beveled Side Body Fairings + Overlapping Armored Dragon Scales along Flanks
    for (const sx of [-0.56, 0.43]) {
      const sideFairing = new THREE.Mesh(sharedCoachSideGeo, hullMat);
      sideFairing.position.set(sx, 0.04, 0);
      sideFairing.castShadow = false;
      cGrp.add(sideFairing);
    }
    for (const sx of [-0.59, 0.59]) {
      for (const sz of [-0.62, 0.0, 0.62]) {
        const scalePlate = new THREE.Mesh(sharedScalePlateGeo, goldMat);
        scalePlate.rotation.z = sx > 0 ? -Math.PI * 0.42 : Math.PI * 0.42;
        scalePlate.rotation.x = -0.22;
        scalePlate.position.set(sx, 0.42, sz);
        cGrp.add(scalePlate);
      }
    }

    // Articulated Inter-Car Steel Drawbar + Ribbed Accordion Bellows Coupling
    if (c < 4) {
      const bellows = new THREE.Mesh(sharedBellowsGeo, cushionDarkMat);
      bellows.rotation.x = Math.PI / 2;
      bellows.scale.set(1.05, 1.0, 0.72);
      bellows.position.set(0, 0.28, 1.28);
      const couplerBar = new THREE.Mesh(sharedCouplerBarGeo, chromeMat);
      couplerBar.rotation.x = Math.PI / 2;
      couplerBar.position.set(0, 0.06, 1.28);
      cGrp.add(bellows, couplerBar);
    }

    // Real 3-Way Rail-Hugging Steel Bogie Assemblies (Main Road Wheel + Inner Side Guide Wheel + Under-Rail Up-Stop Safety Wheel!)
    for (const wz of [-0.74, 0.74]) {
      const axleBeam = new THREE.Mesh(sharedAxleBeamGeo, steelMat);
      axleBeam.position.set(0, -0.02, wz);
      cGrp.add(axleBeam);
      for (const wx of [-0.50, 0.50]) {
        const bogieSidePlate = new THREE.Mesh(sharedBogiePlateGeo, steelMat);
        bogieSidePlate.position.set(wx + (wx > 0 ? 0.09 : -0.09), -0.10, wz);
        const roadWh = new THREE.Mesh(sharedWheelRoadGeo, chromeMat);
        roadWh.position.set(wx, -0.01, wz);
        const upStopWh = new THREE.Mesh(sharedWheelUpStopGeo, goldMat);
        upStopWh.position.set(wx, -0.25, wz);
        const guideWh = new THREE.Mesh(sharedWheelGuideGeo, chromeMat);
        guideWh.position.set(wx * 0.73, -0.14, wz);
        cGrp.add(bogieSidePlate, roadWh, upStopWh, guideWh);
        coasterWheels.push(roadWh, upStopWh);
      }
    }

    // Lead Car 0: Sculpted 3D Imperial Dragon Head Locomotive (Beveled Armored Snout, Curved Swept-Back Horns, Whiskers, Wings & Animated Roaring Jaw!)
    if (c === 0) {
      const headGrp = new THREE.Group();
      const snoutProfile = new THREE.Shape();
      snoutProfile.moveTo(0.85, 0.12);
      snoutProfile.lineTo(1.25, 0.48);
      snoutProfile.quadraticCurveTo(1.68, 0.72, 2.38, 0.58);
      snoutProfile.quadraticCurveTo(2.58, 0.44, 2.42, 0.28);
      snoutProfile.lineTo(1.42, 0.28);
      snoutProfile.lineTo(1.05, 0.12);
      snoutProfile.closePath();
      const snoutGeo = new THREE.ExtrudeGeometry(snoutProfile, {
        depth: 0.76,
        bevelEnabled: true,
        bevelSegments: 2,
        steps: 1,
        bevelSize: 0.08,
        bevelThickness: 0.08,
      });
      snoutGeo.rotateY(Math.PI / 2);
      snoutGeo.translate(-0.38, 0, 0);
      const upperHead = new THREE.Mesh(snoutGeo, dragonBellyMat);
      upperHead.castShadow = false;

      const crownDome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), dragonScaleMat);
      crownDome.scale.set(1.0, 0.65, 1.35);
      crownDome.position.set(0, 0.62, -1.52);

      const bridgePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.95, 8), goldMat);
      bridgePlate.rotation.x = Math.PI * 0.46;
      bridgePlate.scale.set(1.15, 1.0, 0.55);
      bridgePlate.position.set(0, 0.64, -1.94);

      const noseFlank = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), dragonBellyMat);
      noseFlank.scale.set(1.25, 0.72, 1.3);
      noseFlank.position.set(0, 0.50, -2.36);

      // Articulated Roaring Lower Mandible + Curved Enamel Fangs + Breath Glow
      dragonJawMesh = new THREE.Group();
      dragonJawMesh.position.set(0, 0.32, -1.36);
      const lowerJaw = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 0.98, 8), dragonScaleMat);
      lowerJaw.rotation.x = Math.PI / 2;
      lowerJaw.scale.set(1.18, 1.0, 0.46);
      lowerJaw.position.set(0, -0.04, -0.48);
      const chinBeard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), goldMat);
      chinBeard.rotation.x = -Math.PI * 0.58;
      chinBeard.position.set(0, -0.14, -0.88);
      const fireCore = new THREE.Mesh(
        new THREE.SphereGeometry(0.20, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 2.3 })
      );
      fireCore.position.set(0, 0.06, -0.42);
      dragonJawMesh.add(lowerJaw, chinBeard, fireCore);
      for (const fx of [-0.24, 0.24]) {
        const fangUp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.20, 6), dragonFangMat);
        fangUp.rotation.x = Math.PI;
        fangUp.position.set(fx, 0.26, -2.18);
        const fangDn = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 6), dragonFangMat);
        fangDn.position.set(fx, 0.06, -0.84);
        headGrp.add(fangUp);
        dragonJawMesh.add(fangDn);
      }

      // Luminous Dragon Eyes + Armored Brows + Swept-Back Curved Horns + Flowing S-Whiskers + Sculpted Dragon Wings!
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.quadraticCurveTo(0.45, 0.28, 1.05, 0.18);
      wingShape.lineTo(0.76, -0.08);
      wingShape.quadraticCurveTo(0.55, -0.20, 0.48, -0.52);
      wingShape.lineTo(0.24, -0.26);
      wingShape.quadraticCurveTo(0.10, -0.34, 0.0, -0.58);
      wingShape.closePath();
      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.035,
        bevelEnabled: false,
      });

      for (const sx of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), dragonEyeMat);
        eye.scale.set(0.85, 0.9, 1.35);
        eye.position.set(sx * 0.36, 0.62, -1.78);
        const slitPupil = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.045), carbonSeatMat);
        slitPupil.position.set(sx * 0.435, 0.62, -1.80);
        const nostrilGlow = new THREE.Mesh(
          new THREE.SphereGeometry(0.055, 8, 6),
          new THREE.MeshStandardMaterial({ color: 0xfb923c, emissive: 0xea580c, emissiveIntensity: 2.2 })
        );
        nostrilGlow.position.set(sx * 0.16, 0.56, -2.42);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.38), dragonScaleMat);
        brow.position.set(sx * 0.35, 0.72, -1.76);
        brow.rotation.set(0.15, sx * 0.12, -sx * 0.28);

        // Graceful backward-swept curved Dragon Horn with seamlessly fused tangent tip!
        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.22, 0.80, -1.44),
          new THREE.Vector3(sx * 0.40, 1.08, -1.16),
          new THREE.Vector3(sx * 0.50, 1.24, -0.78),
          new THREE.Vector3(sx * 0.44, 1.18, -0.45),
        ]);
        const hornMesh = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.068, 8, false), goldMat);
        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.30, 8), goldMat);
        const hTipTang = hornCurve.getTangent(1).normalize();
        hornTip.position.copy(hornCurve.getPoint(1)).addScaledVector(hTipTang, 0.14);
        hornTip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), hTipTang);

        // Flowing S-curve Dragon Whisker barbel
        const whCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(sx * 0.28, 0.48, -2.28),
          new THREE.Vector3(sx * 0.54, 0.44, -2.02),
          new THREE.Vector3(sx * 0.66, 0.52, -1.66),
          new THREE.Vector3(sx * 0.58, 0.40, -1.32),
        ]);
        const whisker = new THREE.Mesh(new THREE.TubeGeometry(whCurve, 10, 0.024, 6, false), goldMat);

        // Swept Webbed Dragon Wing with Golden Wing-Bone Struts along lower side flank
        const wing = new THREE.Mesh(wingGeo, dragonWingMembraneMat);
        wing.rotation.set(Math.PI * 0.42, 0, sx > 0 ? 0 : Math.PI);
        wing.rotation.y = sx > 0 ? 0.14 : -0.14;
        wing.position.set(sx * 0.56, 0.56, -0.62);
        const wingBone = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 1.12, 6), goldMat);
        wingBone.rotation.set(0.18, sx > 0 ? -0.32 : 0.32, Math.PI * 0.44 * (sx > 0 ? -1 : 1));
        wingBone.position.set(sx * 0.96, 0.66, -0.58);
        headGrp.add(eye, slitPupil, nostrilGlow, brow, hornMesh, hornTip, whisker, wing, wingBone);
      }
      for (let d = 0; d < 4; d++) {
        const crest = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.28, 5), goldMat);
        crest.position.set(0, 0.78 - d * 0.05, -1.72 + d * 0.28);
        crest.rotation.x = 0.48;
        headGrp.add(crest);
      }
      headGrp.add(upperHead, crownDome, bridgePlate, noseFlank, dragonJawMesh);
      cGrp.add(headGrp);
    }

    // Articulated Dorsal Dragon Spine Fin Plates + Car 4 Sweeping Curved Barbed Dragon Tail!
    if (c >= 1) {
      for (const sz of [-0.52, 0.48]) {
        const spineFin = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.32, 5), goldMat);
        spineFin.position.set(0, 0.92, sz + 0.36);
        spineFin.rotation.x = 0.42;
        cGrp.add(spineFin);
      }
    }
    if (c === 4) {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.38, 1.02),
        new THREE.Vector3(0, 0.62, 1.62),
        new THREE.Vector3(0.08, 0.96, 2.24),
        new THREE.Vector3(-0.04, 1.18, 2.76),
      ]);
      const tailTube = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.16, 8, false), dragonBellyMat);
      const tailSpinePts = [0.28, 0.56, 0.82];
      for (const uTail of tailSpinePts) {
        const pt = tailCurve.getPoint(uTail);
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.30, 5), goldMat);
        fin.position.set(pt.x, pt.y + 0.18, pt.z);
        fin.rotation.x = 0.48;
        cGrp.add(fin);
      }
      const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 4), goldMat);
      tailTip.scale.set(1.3, 1.0, 0.32);
      tailTip.rotation.x = Math.PI * 0.46;
      tailTip.position.set(-0.04, 1.24, 3.04);
      const brakeGlow = new THREE.Mesh(
        new THREE.BoxGeometry(0.84, 0.12, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xff3b3b, emissive: 0xdc2626, emissiveIntensity: 1.9 })
      );
      brakeGlow.position.set(0, 0.42, 1.06);
      cGrp.add(tailTube, tailTip, brakeGlow);
    }

    // Ergonomic Contoured Bucket Seat + Cushion + Hinged Padded OTSR Safety Harnesses!
    const seatShell = new THREE.Mesh(sharedSeatBackGeo, carbonSeatMat);
    seatShell.position.set(0, 0.28, 0.36);
    seatShell.rotation.x = -0.16;
    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), cushionLeatherMat);
    seatCushion.position.set(0, 0.26, 0.08);
    const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.66, 0.08), cushionLeatherMat);
    backPad.position.set(0, 0.68, 0.34);
    backPad.rotation.x = -0.16;
    const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), cushionDarkMat);
    headRest.position.set(0, 1.10, 0.29);
    for (const hx of [-0.18, 0.18]) {
      const otsrBar = new THREE.Mesh(sharedOtsrBarGeo, goldMat);
      otsrBar.position.set(hx, 0, 0);
      const chestPad = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.32, 8), cushionDarkMat);
      chestPad.position.set(hx, 0.96, -0.11);
      chestPad.rotation.x = 0.42;
      cGrp.add(otsrBar, chestPad);
    }
    const lapHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.56, 8), chromeMat);
    lapHandle.rotation.z = Math.PI / 2;
    lapHandle.position.set(0, 0.64, -0.14);
    const lapPad = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.38, 10), cushionLeatherMat);
    lapPad.rotation.z = Math.PI / 2;
    lapPad.position.set(0, 0.64, -0.14);
    cGrp.add(seatShell, seatCushion, backPad, headRest, lapHandle, lapPad);

    if (c >= 1) {
      const rig = new CharacterRig(riderPresets[c - 1], '', false);
      rig.setCastShadow(false);
      rig.group.position.set(0, 0.46, 0.08);
      rig.group.rotation.y = Math.PI;
      rig.animate('coaster_ride', 0.016, 0);
      cGrp.add(rig.group);
      carRiderRigs.push({ rig, phase: c * 0.9 });
    }
    root.add(cGrp);
    coasterCars.push(cGrp);
  }

  const sampleCoasterFrame = (uRaw) => {
    const u = ((uRaw % 1) + 1) % 1;
    const f = u * TRACK_SAMPLES;
    const i0 = Math.floor(f) % TRACK_SAMPLES;
    const i1 = (i0 + 1) % TRACK_SAMPLES;
    const alpha = f - Math.floor(f);
    const a = coasterFrames[i0];
    const b = coasterFrames[i1];
    const pos = a.pos.clone().lerp(b.pos, alpha);
    const quat = a.quat.clone().slerp(b.quat, alpha);
    const up = a.up.clone().lerp(b.up, alpha).normalize();
    const tang = a.tang.clone().lerp(b.tang, alpha).normalize();
    return { pos, quat, up, tang };
  };

  // Station Unboarding & Reboarding Passenger Actors (for real 15s station exchange!)
  const exitingRigs = riderPresets.map((preset, idx) => {
    const rig = new CharacterRig(preset, '', false);
    rig.setCastShadow(false);
    rig.group.visible = false;
    rig.group.position.set(197.0, 2.0, 171.0 - idx * 2.68);
    root.add(rig.group);
    return { rig, baseZ: 171.5 - idx * 2.65 };
  });
  const waitingRigs = ['club_f1', 'club_m2', 'club_f3', 'student'].map((preset, idx) => {
    const rig = new CharacterRig(preset, '', false);
    rig.setCastShadow(false);
    rig.group.position.set(197.6, 2.0, 171.2 - idx * 2.55);
    rig.group.rotation.y = -Math.PI / 2;
    rig.animate('idle', 0.016, 0);
    root.add(rig.group);
    return { rig, baseZ: 171.2 - idx * 2.55 };
  });

  // CRITICAL: Immediately initialize ALL 5 Dragon Coaster cars on the Straight Level Station Track at build time (ZERO (0,0,0) ghost spawns!)
  const STATION_STOP_U = Math.max(0.018, (specUs[1] ?? 0.022) - 0.001);
  for (let c = 0; c < coasterCars.length; c++) {
    const cf = sampleCoasterFrame(STATION_STOP_U - c * (2.68 / coasterLength));
    coasterCars[c].position.copy(cf.pos);
    coasterCars[c].quaternion.copy(cf.quat);
  }

  // =========================================================================
  // 3. RIDE #2 — CHANDIL EYE GIANT SKYWHEEL (41M TOWERING LANDMARK, 16 AERO-PODS & DRIVE TIRES)
  // =========================================================================
  const FW_CX = 246.5;
  const FW_CY = 22.4;
  const FW_CZ = 188.0;
  const FW_RAD = 18.0;
  const FERRIS_BOARD_POS = new THREE.Vector3(249.0, 1.4, FW_CZ);

  // Grand Concourse Boarding Platform (solid grounded plinth to y=0 + anti-slip slate deck + safety edge)
  pushBox(13.8, 1.40, 10.8, 0x334155, FW_CX - 0.4, 0.70, FW_CZ, 0, 0, 0, true, 'amp_fw_deck');
  pushBox(13.4, 0.12, 10.4, 0x64748b, FW_CX - 0.4, 1.42, FW_CZ);
  pushBox(6.8, 0.14, 0.24, 0xeab308, FW_CX - 0.4, 1.44, FW_CZ - 5.08);
  pushBox(6.8, 0.14, 0.24, 0xeab308, FW_CX - 0.4, 1.44, FW_CZ + 5.08);
  for (let s = 0; s < 6; s++) {
    const u = (s + 0.5) / 6;
    const sx = THREE.MathUtils.lerp(FW_CX - 10.6, FW_CX - 7.3, u);
    const sy = THREE.MathUtils.lerp(0.04, 1.4, u);
    pushBox(0.58, sy, 4.4, 0x64748b, sx, sy * 0.5, FW_CZ);
    pushBox(0.62, 0.06, 4.44, 0x94a3b8, sx, sy + 0.02, FW_CZ);
  }
  // Brushed Steel Safety Handrails, Perforated Gate Panels & Queue Stanchions flanking West Stair Approach
  for (const szSide of [-5.05, 5.05]) {
    pushBox(13.0, 0.08, 0.08, 0xe2e8f0, FW_CX - 0.4, 2.38, FW_CZ + szSide);
    for (let px = -6.8; px <= 6.0; px += 2.56) {
      pushBox(0.08, 0.96, 0.08, 0x475569, FW_CX + px, 1.92, FW_CZ + szSide);
    }
  }
  pushBox(0.08, 0.08, 10.2, 0xe2e8f0, FW_CX + 6.32, 2.38, FW_CZ);
  const foliageMat = planterLeafMat;
  const stanchionMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.85, roughness: 0.22 });
  const velvetRopeMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65 });
  const fwShrubGeo = createBotanicalClusterGeometry(8, 0.58, 0.66, 701);
  for (const qz of [-3.3, 3.3]) {
    pushBox(2.6, 0.54, 1.25, 0x64748b, FW_CX - 9.0, 0.27, FW_CZ + qz * 1.18, 0, 0, 0, true, 'amp_fw_planter');
    pushBox(2.3, 0.10, 0.98, 0x3f2e21, FW_CX - 9.0, 0.52, FW_CZ + qz * 1.18);
    for (const dx of [-0.75, 0.0, 0.75]) {
      const bush = new THREE.Mesh(fwShrubGeo, foliageMat);
      bush.position.set(FW_CX - 9.0 + dx, 0.74, FW_CZ + qz * 1.18);
      root.add(bush);
    }
    for (const qx of [FW_CX - 10.8, FW_CX - 9.1, FW_CX - 7.5]) {
      const stPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 0.92, 8), stanchionMat);
      stPost.position.set(qx, 0.48, FW_CZ + qz * 0.78);
      root.add(stPost);
    }
    const ropeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.3, 6), velvetRopeMat);
    ropeBar.rotation.z = Math.PI / 2;
    ropeBar.position.set(FW_CX - 9.15, 0.86, FW_CZ + qz * 0.78);
    root.add(ropeBar);
  }

  // Ride Operator Ticket & Control Cabin (NW Deck Corner + Ticket Window Monitor)
  pushBox(2.05, 2.15, 2.25, 0x1e293b, FW_CX - 5.95, 2.52, FW_CZ - 3.65, 0, 0, 0, true, 'amp_fw_booth');
  pushBox(2.25, 0.16, 2.45, 0x0f172a, FW_CX - 5.95, 3.65, FW_CZ - 3.65);
  const fwBoothWin = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.96, 1.88), glassMat);
  fwBoothWin.position.set(FW_CX - 5.92, 2.82, FW_CZ - 3.65);
  const fwTicketScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.36, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.1, roughness: 0.2 })
  );
  fwTicketScreen.position.set(FW_CX - 5.30, 2.50, FW_CZ - 3.65);
  root.add(fwBoothWin, fwTicketScreen);

  // Monumental Chandil Eye Boarding Portal Archway Sign above West Staircase
  for (const pz of [FW_CZ - 2.55, FW_CZ + 2.55]) {
    pushBox(0.26, 3.55, 0.26, 0x1e293b, FW_CX - 7.2, 3.05, pz);
  }
  pushBox(0.34, 1.32, 5.65, 0x0f172a, FW_CX - 7.2, 4.30, FW_CZ);
  const fwSign = createAtlasSignMesh(5.35, 1.12, 'CHANDIL EYE SKYWHEEL • 41M', '#0f172a', '#fde047', 'BOARD OBSERVATION POD [F] • 16 GLASS CAPSULES', true, -Math.PI / 2);
  fwSign.position.set(FW_CX - 7.39, 4.30, FW_CZ);
  root.add(fwSign);

  // Bottom Rim Mechanical Friction-Drive Bogie Pedestals (pressed beneath z = ±1.68 steel rims, clear of pods!)
  const tireRubberMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.08 });
  const fwDriveWheels = [];
  for (const dz of [-1.68, 1.68]) {
    pushBox(1.85, 2.65, 0.62, 0x334155, FW_CX, 2.75, FW_CZ + dz);
    for (const ddx of [-0.48, 0.48]) {
      const dWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 16), tireRubberMat);
      dWheel.rotation.x = Math.PI / 2;
      dWheel.position.set(FW_CX + ddx, 4.02, FW_CZ + dz);
      const dHub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.38, 10), chromeMat);
      dHub.rotation.x = Math.PI / 2;
      dWheel.add(dHub);
      root.add(dWheel);
      fwDriveWheels.push(dWheel);
    }
  }

  // Massive Concrete Anchor Piers & 3-Tier Cross-Braced Structural Steel A-Frame Towers (y=22.4m Pivot!)
  const aFrameStruts = [];
  for (const sz of [-3.4, 3.4]) {
    for (const dx of [-10.4, 10.4]) {
      pushBox(2.10, 0.82, 2.10, 0x64748b, FW_CX + dx, 0.41, FW_CZ + sz, 0, 0, 0, true, 'amp_fw_plinth');
      pushBox(1.38, 0.22, 1.38, 0x1e293b, FW_CX + dx, 0.90, FW_CZ + sz);
      const len = Math.hypot(dx, FW_CY);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, len, 12), steelMat);
      leg.position.set(FW_CX + dx * 0.5, FW_CY * 0.5, FW_CZ + sz);
      leg.rotation.z = Math.atan2(dx, FW_CY);
      root.add(leg);
    }
    const lv = [
      [new THREE.Vector3(FW_CX - 7.3, 6.6, FW_CZ + sz), new THREE.Vector3(FW_CX + 7.3, 6.6, FW_CZ + sz)],
      [new THREE.Vector3(FW_CX - 4.7, 12.2, FW_CZ + sz), new THREE.Vector3(FW_CX + 4.7, 12.2, FW_CZ + sz)],
      [new THREE.Vector3(FW_CX - 2.3, 17.5, FW_CZ + sz), new THREE.Vector3(FW_CX + 2.3, 17.5, FW_CZ + sz)],
    ];
    for (let li = 0; li < lv.length; li++) {
      pushStrutMatrix(aFrameStruts, lv[li][0], lv[li][1], 0.14 - li * 0.015);
      if (li + 1 < lv.length) {
        pushStrutMatrix(aFrameStruts, lv[li][0], lv[li + 1][1], 0.09);
        pushStrutMatrix(aFrameStruts, lv[li][1], lv[li + 1][0], 0.09);
      }
    }
    // Bearing Pedestal Pillow-Block Crown + Red Aircraft Warning Beacon
    pushBox(1.72, 1.12, 1.18, 0x1e293b, FW_CX, FW_CY, FW_CZ + sz);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.66, 16), chromeMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(FW_CX, FW_CY, FW_CZ + sz);
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.6, roughness: 0.2 })
    );
    beacon.position.set(FW_CX, FW_CY + 0.70, FW_CZ + sz);
    root.add(cap, beacon);
  }
  const fwTowerStrutInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), steelMat, aFrameStruts.length);
  for (let i = 0; i < aFrameStruts.length; i++) fwTowerStrutInst.setMatrixAt(i, aFrameStruts[i]);
  fwTowerStrutInst.castShadow = false;
  root.add(fwTowerStrutInst);

  const fwAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 8.2, 18), chromeMat);
  fwAxle.rotation.x = Math.PI / 2;
  fwAxle.position.set(FW_CX, FW_CY, FW_CZ);
  root.add(fwAxle);

  // Ferris Rotor: 4-Tier Bolted Steel Space-Frame Rim + 64 Tension Cables + Multi-Ring Festival Bulb Strips!
  const ferrisRotor = new THREE.Group();
  ferrisRotor.position.set(FW_CX, FW_CY, FW_CZ);
  const fwWhiteSteelMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.64, roughness: 0.20, envMapIntensity: 1.45 });
  const fwSlateTrussMat = boltedTrussMat;
  const fwTensionMat = new THREE.MeshStandardMaterial({ color: 0xd4dde8, metalness: 0.92, roughness: 0.16, envMapIntensity: 1.4 });
  const midR = FW_RAD * 0.885; // 15.93m inner lattice truss ring
  for (const sz of [-1.68, 1.68]) {
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(FW_RAD, 0.19, 8, 40), fwWhiteSteelMat);
    outerRim.position.z = sz;
    const midRim = new THREE.Mesh(new THREE.TorusGeometry(midR, 0.12, 6, 36), fwSlateTrussMat);
    midRim.position.z = sz;
    const tensionRing1 = new THREE.Mesh(new THREE.TorusGeometry(FW_RAD * 0.60, 0.095, 6, 32), fwSlateTrussMat);
    tensionRing1.position.z = sz;
    const tensionRing2 = new THREE.Mesh(new THREE.TorusGeometry(FW_RAD * 0.30, 0.085, 6, 24), fwSlateTrussMat);
    tensionRing2.position.z = sz;
    const hubRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.15, 8, 18), steelMat);
    hubRing.position.z = sz;
    const hubSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.44, 18), chromeMat);
    hubSleeve.rotation.x = Math.PI / 2;
    hubSleeve.position.z = sz;
    ferrisRotor.add(outerRim, midRim, tensionRing1, tensionRing2, hubRing, hubSleeve);
  }

  const rotorStruts = [];
  const spokeCables = [];
  const bulbMats = [];
  const fwFestBulbMats = [];
  const spokeCount = 32;
  for (let s = 0; s < spokeCount; s++) {
    const a0 = (s / spokeCount) * Math.PI * 2;
    const a1 = ((s + 1) / spokeCount) * Math.PI * 2;
    const aMid = (a0 + a1) * 0.5;
    for (const sz of [-1.68, 1.68]) {
      pushStrutMatrix(
        spokeCables,
        new THREE.Vector3(Math.cos(a0) * 0.76, Math.sin(a0) * 0.76, sz),
        new THREE.Vector3(Math.cos(a0) * midR, Math.sin(a0) * midR, sz),
        0.036
      );
      if (s % 2 === 0) {
        pushStrutMatrix(
          rotorStruts,
          new THREE.Vector3(Math.cos(a0) * 0.72, Math.sin(a0) * 0.72, sz),
          new THREE.Vector3(Math.cos(a0) * 1.60, Math.sin(a0) * 1.60, sz),
          0.095
        );
      }
      pushStrutMatrix(
        rotorStruts,
        new THREE.Vector3(Math.cos(a0) * midR, Math.sin(a0) * midR, sz),
        new THREE.Vector3(Math.cos(aMid) * FW_RAD, Math.sin(aMid) * FW_RAD, sz),
        0.056
      );
      pushStrutMatrix(
        rotorStruts,
        new THREE.Vector3(Math.cos(aMid) * FW_RAD, Math.sin(aMid) * FW_RAD, sz),
        new THREE.Vector3(Math.cos(a1) * midR, Math.sin(a1) * midR, sz),
        0.056
      );
      bulbMats.push(new THREE.Matrix4().makeTranslation(Math.cos(a0) * (FW_RAD + 0.19), Math.sin(a0) * (FW_RAD + 0.19), sz));
      fwFestBulbMats.push(new THREE.Matrix4().makeTranslation(Math.cos(a0) * (midR + 0.12), Math.sin(a0) * (midR + 0.12), sz));
      if (s % 2 === 0) {
        fwFestBulbMats.push(new THREE.Matrix4().makeTranslation(Math.cos(a0) * (FW_RAD * 0.60 + 0.08), Math.sin(a0) * (FW_RAD * 0.60 + 0.08), sz));
      }
    }
    if (s % 2 === 0) {
      pushStrutMatrix(
        rotorStruts,
        new THREE.Vector3(Math.cos(a0) * midR, Math.sin(a0) * midR, -1.68),
        new THREE.Vector3(Math.cos(a0) * midR, Math.sin(a0) * midR, 1.68),
        0.062
      );
    }
  }
  const fwTrussInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), fwSlateTrussMat, rotorStruts.length);
  for (let i = 0; i < rotorStruts.length; i++) fwTrussInst.setMatrixAt(i, rotorStruts[i]);
  const fwCableInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), fwTensionMat, spokeCables.length);
  for (let i = 0; i < spokeCables.length; i++) fwCableInst.setMatrixAt(i, spokeCables[i]);
  ferrisRotor.add(fwTrussInst, fwCableInst);

  const fwBulbMat = festivalBulbMat;
  const fwBulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.145, 8, 6), fwBulbMat, bulbMats.length);
  for (let i = 0; i < bulbMats.length; i++) fwBulbInst.setMatrixAt(i, bulbMats[i]);
  const fwFestivalBulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 7, 5), fwBulbMat, fwFestBulbMats.length);
  for (let i = 0; i < fwFestBulbMats.length; i++) fwFestivalBulbInst.setMatrixAt(i, fwFestBulbMats[i]);
  ferrisRotor.add(fwBulbInst, fwFestivalBulbInst);

  // 16 Larger Luxury Sculpted 12-Sided Observation Gondola Capsules (with HVAC Roof Vents, Backrests & Center Pole)
  const fwCabins = [];
  const cabinCols = [0xf8fafc, 0x1e3a8a, 0x881337, 0x064e3b, 0x78350f, 0x334155];
  const cabRoofShellMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.16, metalness: 0.22, envMapIntensity: 1.4 });
  const cabDarkTrimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.50, metalness: 0.50 });
  const cabSeatMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.52 });
  const cabCeilingLampMat = new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfde047, emissiveIntensity: 1.2, roughness: 0.18 });
  const cabPanGlassMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    roughness: 0.06,
    metalness: 0.24,
    envMapIntensity: 1.8,
    transparent: true,
    opacity: 0.40,
    side: THREE.DoubleSide,
  });
  const cabPaintMats = cabinCols.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.16, metalness: 0.32, envMapIntensity: 1.5 }));

  const podCount = 16;
  const fwBarGeo = new THREE.CylinderGeometry(0.09, 0.09, 3.44, 10);
  const fwCollarGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.18, 10);
  const fwArmGeo = new THREE.CylinderGeometry(0.06, 0.07, 0.48, 8);
  const fwYokeGeo = new THREE.BoxGeometry(0.24, 0.11, 1.88);
  const fwTrimGeo = new THREE.CylinderGeometry(0.92, 0.96, 0.12, 12);
  const fwCapGeo = new THREE.CylinderGeometry(0.60, 0.92, 0.22, 12);
  const fwHvacGeo = new THREE.BoxGeometry(0.46, 0.10, 0.38);
  const fwLampGeo = new THREE.CylinderGeometry(0.20, 0.20, 0.04, 12);
  const fwRibGeo = new THREE.BoxGeometry(0.052, 1.06, 0.052);
  const fwGlassGeo = new THREE.CylinderGeometry(0.88, 0.90, 1.02, 12, 1, true);
  const fwTubGeo = new THREE.CylinderGeometry(0.92, 0.74, 0.64, 12);
  const fwBeltGeo = new THREE.CylinderGeometry(0.93, 0.93, 0.09, 12);
  const fwSkirtGeo = new THREE.CylinderGeometry(0.76, 0.72, 0.11, 12);
  const fwDeckGeo = new THREE.CylinderGeometry(0.82, 0.82, 0.06, 12);
  const fwGrabGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.12, 8);
  const fwBenchGeo = new THREE.BoxGeometry(1.14, 0.14, 0.36);
  const fwCushGeo = new THREE.BoxGeometry(1.10, 0.08, 0.32);
  const fwBackGeo = new THREE.BoxGeometry(1.14, 0.36, 0.09);
  const fwLapGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.06, 8);

  // Build 6 color-keyed merged cabin mesh templates reused identically across all 16 gondolas
  const cabTemplates = cabPaintMats.map((cabPaintMat) => {
    const tmpl = new THREE.Group();
    for (const yz of [-0.98, 0.98]) {
      const collar = new THREE.Mesh(fwCollarGeo, chromeMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0, yz);
      const dropArm = new THREE.Mesh(fwArmGeo, steelMat);
      dropArm.position.set(0, -0.24, yz * 0.90);
      tmpl.add(collar, dropArm);
    }
    const yokeHeader = new THREE.Mesh(fwYokeGeo, steelMat);
    yokeHeader.position.set(0, -0.41, 0);
    const roofTrim = new THREE.Mesh(fwTrimGeo, cabPaintMat);
    roofTrim.position.y = -0.49;
    const roofCap = new THREE.Mesh(fwCapGeo, cabRoofShellMat);
    roofCap.position.y = -0.36;
    const hvacPod = new THREE.Mesh(fwHvacGeo, cabDarkTrimMat);
    hvacPod.position.y = -0.23;
    const ceilLamp = new THREE.Mesh(fwLampGeo, cabCeilingLampMat);
    ceilLamp.position.y = -0.55;
    tmpl.add(yokeHeader, roofTrim, roofCap, hvacPod, ceilLamp);
    for (let m = 0; m < 6; m++) {
      const ma = (m / 6) * Math.PI * 2 + 0.26;
      const rib = new THREE.Mesh(fwRibGeo, cabDarkTrimMat);
      rib.position.set(Math.cos(ma) * 0.88, -1.02, Math.sin(ma) * 0.78);
      tmpl.add(rib);
    }
    const glassShell = new THREE.Mesh(fwGlassGeo, cabPanGlassMat);
    glassShell.scale.set(1.06, 1.0, 0.92);
    glassShell.position.y = -1.02;
    const tub = new THREE.Mesh(fwTubGeo, cabPaintMat);
    tub.scale.set(1.06, 1.0, 0.92);
    tub.position.y = -1.84;
    const beltLine = new THREE.Mesh(fwBeltGeo, chromeMat);
    beltLine.scale.set(1.07, 1.0, 0.93);
    beltLine.position.y = -1.52;
    const bumperSkirt = new THREE.Mesh(fwSkirtGeo, cabDarkTrimMat);
    bumperSkirt.scale.set(1.05, 1.0, 0.91);
    bumperSkirt.position.y = -2.16;
    const cabinDeck = new THREE.Mesh(fwDeckGeo, steelMat);
    cabinDeck.position.y = -1.68;
    const centerGrab = new THREE.Mesh(fwGrabGeo, chromeMat);
    centerGrab.position.set(0.32, -1.12, 0);
    const benchN = new THREE.Mesh(fwBenchGeo, cabSeatMat);
    benchN.position.set(0, -1.58, -0.40);
    const cushN = new THREE.Mesh(fwCushGeo, cushionLeatherMat);
    cushN.position.set(0, -1.50, -0.39);
    const backN = new THREE.Mesh(fwBackGeo, cabSeatMat);
    backN.position.set(0, -1.36, -0.56);
    const lapN = new THREE.Mesh(fwLapGeo, chromeMat);
    lapN.rotation.z = Math.PI / 2;
    lapN.position.set(0, -1.30, -0.24);
    const benchS = new THREE.Mesh(fwBenchGeo, cabSeatMat);
    benchS.position.set(0, -1.58, 0.40);
    const cushS = new THREE.Mesh(fwCushGeo, cushionLeatherMat);
    cushS.position.set(0, -1.50, 0.39);
    const backS = new THREE.Mesh(fwBackGeo, cabSeatMat);
    backS.position.set(0, -1.36, 0.56);
    const lapS = new THREE.Mesh(fwLapGeo, chromeMat);
    lapS.rotation.z = Math.PI / 2;
    lapS.position.set(0, -1.30, 0.24);
    tmpl.add(glassShell, tub, beltLine, bumperSkirt, cabinDeck, centerGrab, benchN, cushN, backN, lapN, benchS, cushS, backS, lapS);
    mergeStaticSubtree(tmpl, new Set([glassShell]));
    return tmpl.children.filter((ch) => ch.isMesh).map((m) => ({ geo: m.geometry, mat: m.material, pos: m.position.clone(), scale: m.scale.clone() }));
  });

  for (let c = 0; c < podCount; c++) {
    // Shift index 0 directly to bottom station (-Math.PI / 2) so Cabin 0 ALWAYS starts at the bottom boarding platform!
    const a = -Math.PI / 2 + (c / podCount) * Math.PI * 2;
    const bar = new THREE.Mesh(fwBarGeo, chromeMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(Math.cos(a) * FW_RAD, Math.sin(a) * FW_RAD, 0);
    ferrisRotor.add(bar);

    const cab = new THREE.Group();
    cab.position.set(Math.cos(a) * FW_RAD, Math.sin(a) * FW_RAD, 0);
    for (const part of cabTemplates[c % cabTemplates.length]) {
      const m = new THREE.Mesh(part.geo, part.mat);
      m.position.copy(part.pos);
      m.scale.copy(part.scale);
      cab.add(m);
    }

    // Seated SkyWheel Passengers across 8 pods (leaving Pod 0 completely open for Jeet!)
    if (c > 0 && c % 2 === 0) {
      const r = new CharacterRig(c % 4 === 2 ? 'swimmer_f1' : 'student', '', false);
      r.setCastShadow(false);
      r.group.position.set(0.14, -1.52, 0.38);
      r.group.rotation.y = Math.PI;
      r.animate('sit', 0.016, 0);
      cab.add(r.group);
    }
    ferrisRotor.add(cab);
    fwCabins.push(cab);
  }
  root.add(ferrisRotor);

  // =========================================================================
  // 4. RIDE #3 — PIRATE SHIP VIKING GALLEON ("SAMUDRA TUFAN", RIGGED MAST & HULL)
  // =========================================================================
  const PS_CX = 214.0;
  const PS_CZ = 203.0;
  const PS_PIVOT_Y = 12.8;
  const PIRATE_BOARD_POS = new THREE.Vector3(PS_CX + 4.4, 1.2, PS_CZ);

  // Heritage Brick/Stone Wharf Boarding Decks + Sunken Central Rubber-Tire Drive Pit
  pushBox(3.4, 1.15, 7.6, 0x573b26, PS_CX + 3.6, 0.58, PS_CZ, 0, 0, 0, true, 'amp_pirate_deck');
  pushBox(3.52, 0.12, 7.72, 0x94a3b8, PS_CX + 3.6, 1.16, PS_CZ);
  pushBox(3.4, 1.15, 7.6, 0x573b26, PS_CX - 3.6, 0.58, PS_CZ, 0, 0, 0, true, 'amp_pirate_deck_w');
  pushBox(3.52, 0.12, 7.72, 0x94a3b8, PS_CX - 3.6, 1.16, PS_CZ);
  pushBox(4.0, 0.22, 8.2, 0x1e293b, PS_CX, 0.11, PS_CZ);
  pushBox(0.22, 0.16, 7.6, 0xeab308, PS_CX + 2.0, 1.22, PS_CZ);
  pushBox(0.22, 0.16, 7.6, 0xeab308, PS_CX - 2.0, 1.22, PS_CZ);

  // East Timber/Stone Stairs + Nautical Bollard Railings + Lifebuoys + Dock Planters
  for (let s = 0; s < 5; s++) {
    const u = (s + 0.5) / 5;
    const sx = THREE.MathUtils.lerp(PS_CX + 7.2, PS_CX + 5.2, u);
    const sy = THREE.MathUtils.lerp(0.04, 1.18, u);
    pushBox(0.46, sy, 3.4, 0x78553a, sx, sy * 0.5, PS_CZ);
    pushBox(0.49, 0.06, 3.44, 0xa88463, sx, sy + 0.02, PS_CZ);
  }
  const lifebuoyWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const lifebuoyRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  for (const rz of [-3.5, 3.5]) {
    pushBox(0.12, 0.96, 0.12, 0x1e293b, PS_CX + 2.2, 1.66, PS_CZ + rz);
    pushBox(3.1, 0.08, 0.08, 0x94a3b8, PS_CX + 3.6, 2.08, PS_CZ + rz);
    // Lifebuoy Ring Mounted on Dock Safety Rail
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.065, 8, 16), rz < 0 ? lifebuoyRedMat : lifebuoyWhiteMat);
    buoy.position.set(PS_CX + 3.6, 1.72, PS_CZ + rz + (rz < 0 ? -0.06 : 0.06));
    root.add(buoy);
  }
  for (const qz of [-2.85, 2.85]) {
    pushBox(1.8, 0.48, 1.05, 0x573b26, PS_CX + 6.4, 0.26, PS_CZ + qz, 0, 0, 0, true, 'amp_pirate_planter');
    const shrub = new THREE.Mesh(fwShrubGeo, foliageMat);
    shrub.position.set(PS_CX + 6.4, 0.74, PS_CZ + qz);
    root.add(shrub);
  }

  // Pneumatic Rubber Friction-Drive Bogie inside Sunken Pit (spins under keel, sharing tireRubberMat!)
  const psDriveWheels = [];
  for (const wz of [-0.56, 0.56]) {
    const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.42, 18), tireRubberMat);
    wMesh.rotation.z = Math.PI / 2;
    wMesh.position.set(PS_CX, 0.66, PS_CZ + wz);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.46, 10), goldMat);
    hub.rotation.z = Math.PI / 2;
    wMesh.add(hub);
    root.add(wMesh);
    psDriveWheels.push(wMesh);
  }
  pushBox(1.15, 0.46, 1.75, 0x334155, PS_CX, 0.45, PS_CZ);

  // Heavy Concrete Footings & X-Braced Steel A-Frame Portal Towers + Dock Lanterns
  const psStruts = [];
  for (const sx of [-3.5, 3.5]) {
    for (const sz of [-3.6, 3.6]) {
      pushBox(1.35, 0.62, 1.35, 0x64748b, PS_CX + sx, 0.31, PS_CZ + sz, 0, 0, 0, true, 'amp_pirate_plinth');
      pushBox(0.78, 0.22, 0.78, 0xeab308, PS_CX + sx, 0.72, PS_CZ + sz);
      const len = Math.hypot(sz, PS_PIVOT_Y);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.30, len, 12), steelMat);
      leg.position.set(PS_CX + sx, PS_PIVOT_Y * 0.5, PS_CZ + sz * 0.5);
      leg.rotation.x = -Math.atan2(sz, PS_PIVOT_Y);
      root.add(leg);
    }
    const f1 = new THREE.Vector3(PS_CX + sx, 4.6, PS_CZ - 2.30);
    const b1 = new THREE.Vector3(PS_CX + sx, 4.6, PS_CZ + 2.30);
    const f2 = new THREE.Vector3(PS_CX + sx, 8.6, PS_CZ - 1.18);
    const b2 = new THREE.Vector3(PS_CX + sx, 8.6, PS_CZ + 1.18);
    pushStrutMatrix(psStruts, f1, b1, 0.11);
    pushStrutMatrix(psStruts, f2, b2, 0.10);
    pushStrutMatrix(psStruts, f1, b2, 0.075);
    pushStrutMatrix(psStruts, b1, f2, 0.075);
    pushBox(0.88, 0.78, 1.25, 0x1e293b, PS_CX + sx, PS_PIVOT_Y, PS_CZ);
  }
  const psStrutInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), steelMat, psStruts.length);
  for (let i = 0; i < psStruts.length; i++) psStrutInst.setMatrixAt(i, psStruts[i]);
  root.add(psStrutInst);

  const psAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 7.6, 16), chromeMat);
  psAxle.rotation.z = Math.PI / 2;
  psAxle.position.set(PS_CX, PS_PIVOT_Y, PS_CZ);
  root.add(psAxle);

  // Clean Overhead Arch Entrance Portal + Glowing Brass Wharf Lanterns
  const shipLanternMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 2.15, roughness: 0.18 });
  shipLanternMat.userData.dynamic = true;
  for (const rz of [-2.1, 2.1]) {
    pushBox(0.20, 3.2, 0.20, 0x3b1a06, PS_CX + 5.25, 2.75, PS_CZ + rz);
    const dockLamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), shipLanternMat);
    dockLamp.position.set(PS_CX + 5.25, 4.45, PS_CZ + rz);
    root.add(dockLamp);
  }
  pushBox(0.26, 1.05, 4.6, 0x3b1a06, PS_CX + 5.25, 3.95, PS_CZ);
  const psSign = createAtlasSignMesh(4.4, 0.92, 'SAMUDRA TUFAN GALLEON', '#3b1a06', '#fde047', 'BOARD GALLEON [F] • 72° SWING', true, Math.PI / 2);
  psSign.position.set(PS_CX + 5.40, 3.95, PS_CZ);
  root.add(psSign);

  // Swinging Galleon Pendulum Boom + Sculpted Wooden Hull + Tall Mainmast + Crow's Nest + Furled Sails + Shroud Rigging!
  const piratePivot = new THREE.Group();
  piratePivot.position.set(PS_CX, PS_PIVOT_Y, PS_CZ);
  const boomMat = boltedTrussMat;
  for (const sx of [-1.52, 1.52]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.36, 14), chromeMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.set(sx, 0, 0);
    const armF = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 9.6, 8), boomMat);
    armF.position.set(sx, -4.65, 0.65);
    armF.rotation.x = 0.095;
    const armB = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 9.6, 8), boomMat);
    armB.position.set(sx, -4.65, -0.65);
    armB.rotation.x = -0.095;
    const gunwaleBracket = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 3.6), steelMat);
    gunwaleBracket.position.set(sx, -9.20, 0);
    piratePivot.add(collar, armF, armB, gunwaleBracket);
  }

  const woodTex = getWoodHullTextures();
    const hullMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    normalMap: woodTex.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: map?.textures?.woodRoughnessTex || null,
    vertexColors: true,
    roughness: 0.54,
    metalness: 0.08,
  });
  const shipHull = new THREE.Mesh(buildPirateShipHullGeometry(), hullMat);
  shipHull.castShadow = true;
  shipHull.receiveShadow = true;
  piratePivot.add(shipHull);

  // Carved Bowsprit Spar + Sculpted Extruded S-Curved Viking Serpent Figurehead Crest + Hanging Lantern
  const bowCrestMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.28, metalness: 0.24 });
  const ropeRigMat = new THREE.MeshStandardMaterial({ color: 0xc2b299, roughness: 0.78 });
  const sailCanvasMat = new THREE.MeshStandardMaterial({ color: 0xf5efe6, roughness: 0.85 });
  const mastTimberMat = new THREE.MeshStandardMaterial({ color: 0x5c2c16, map: woodTex.map, roughness: 0.60 });

  const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 2.65, 10), mastTimberMat);
  bowsprit.rotation.x = Math.PI * 0.34;
  bowsprit.position.set(0, -6.72, 6.28);
  const spritYard = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.55, 8), mastTimberMat);
  spritYard.rotation.z = Math.PI / 2;
  spritYard.position.set(0, -6.34, 6.76);
  // True Sculpted Extruded Gold Sea-Serpent Bow Figurehead (zero cylinders/cones!)
  const serpentProw = new THREE.Mesh(buildSerpentFigureheadGeometry(), goldMat);
  serpentProw.position.set(0, -7.25, 5.45);
  const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), shipLanternMat);
  bowLantern.position.set(0, -6.08, 7.26);
  piratePivot.add(bowsprit, spritYard, serpentProw, bowLantern);

  // Tall Tapered Center Galleon Mainmast + Crow's Nest + 2 Yardarms with Furled Canvas Sails + Pennant!
  const mainMast = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.175, 7.95, 12), mastTimberMat);
  mainMast.position.set(0, -6.22, 0.0);
  const crowsNest = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.42, 0.48, 12), bowCrestMat);
  crowsNest.position.set(0, -3.42, 0.0);
  const crowsRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 6, 16), goldMat);
  crowsRim.rotation.x = Math.PI / 2;
  crowsRim.position.set(0, -3.18, 0.0);
  const yardLower = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 2.65, 8), mastTimberMat);
  yardLower.rotation.z = Math.PI / 2;
  yardLower.position.set(0, -4.85, 0.22);
  const furledSailL = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 2.30, 10), sailCanvasMat);
  furledSailL.rotation.z = Math.PI / 2;
  furledSailL.position.set(0, -4.98, 0.30);
  const yardUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.95, 8), mastTimberMat);
  yardUpper.rotation.z = Math.PI / 2;
  yardUpper.position.set(0, -2.75, 0.18);
  const furledSailU = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.65, 10), sailCanvasMat);
  furledSailU.rotation.z = Math.PI / 2;
  furledSailU.position.set(0, -2.86, 0.24);
  const mastFlag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.88), lifebuoyRedMat);
  mastFlag.position.set(0, -2.18, -0.44);
  piratePivot.add(mainMast, crowsNest, crowsRim, yardLower, furledSailL, yardUpper, furledSailU, mastFlag);

  // Tensioned Rope Rigging Shrouds, Forestays & Backstays (InstancedMesh safely inside piratePivot)
  const rigLines = [];
  const mastTopPt = new THREE.Vector3(0, -2.35, 0);
  const mastMidPt = new THREE.Vector3(0, -3.45, 0);
  pushStrutMatrix(rigLines, mastTopPt, new THREE.Vector3(0, -6.12, 7.24), 0.022); // Outer Forestay
  pushStrutMatrix(rigLines, mastMidPt, new THREE.Vector3(0, -6.92, 5.45), 0.022); // Inner Forestay
  pushStrutMatrix(rigLines, mastTopPt, new THREE.Vector3(0, -7.02, -4.95), 0.022); // Aft Backstay
  for (const side of [-1, 1]) {
    for (const zAttach of [-1.45, 0.0, 1.45]) {
      pushStrutMatrix(rigLines, new THREE.Vector3(side * 0.42, -3.42, 0), new THREE.Vector3(side * 1.50, -9.08, zAttach), 0.018);
    }
  }
  const psRiggingInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), ropeRigMat, rigLines.length);
  for (let i = 0; i < rigLines.length; i++) psRiggingInst.setMatrixAt(i, rigLines[i]);
  piratePivot.add(psRiggingInst);

  // Trapezoidal Sloped Timber Stern Quarterdeck Castle, Arched Leaded Windows & Turned Balustrade
  const sternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.94, 1.18, 1.08, 4), hullMat);
  sternBase.rotation.y = Math.PI / 4;
  sternBase.position.set(0, -8.12, -4.45);
  const sternCapRail = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.10, 1.58), mastTimberMat);
  sternCapRail.position.set(0, -7.54, -4.45);
  for (const wx of [-0.42, 0.0, 0.42]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.52, 0.14), cabDarkTrimMat);
    frame.position.set(wx, -8.08, -5.24);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.42, 0.16), shipLanternMat);
    pane.position.set(wx, -8.08, -5.25);
    piratePivot.add(frame, pane);
  }
  for (let b = -3; b <= 3; b++) {
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.52, 6), goldMat);
    bal.position.set(b * 0.24, -7.28, -5.14);
    piratePivot.add(bal);
  }
  const sternTopBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.07, 0.09), mastTimberMat);
  sternTopBar.position.set(0, -7.02, -5.14);
  const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 12), goldMat);
  helmWheel.position.set(0, -7.00, -3.76);
  const rudderBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.65), bowCrestMat);
  rudderBlade.position.set(0, -9.05, -5.66);
  piratePivot.add(sternBase, sternCapRail, sternTopBar, helmWheel, rudderBlade);

  // Brass Portholes / Viking Shields along Port & Starboard Curved Tumblehome Strakes
  for (let s = -2; s <= 2; s++) {
    const u = s * 0.22;
    const zS = u * 5.75;
    const bX = 1.62 * Math.pow(Math.max(0, 1 - u * u), 0.50) * 1.10 + 0.02;
    const yS = -9.62 + 1.45 * Math.pow(Math.abs(u), 1.55);
    for (const side of [-1, 1]) {
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 12), s % 2 === 0 ? goldMat : bowCrestMat);
      shield.rotation.z = Math.PI / 2;
      shield.position.set(side * bX, yS, zS);
      piratePivot.add(shield);
    }
  }

  // Sculpted Bucket-Bench Seating Modules + Mechanical Hinged Steel & Padded Safety Lap Harnesses Inside Hull
  const psBenchMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.34, metalness: 0.12 });
  const psPadMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  for (const rz of [-2.25, -0.75, 0.75, 2.25]) {
    const seatPan = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.20, 0.48), psBenchMat);
    seatPan.position.set(0, -10.04, rz);
    const backRest = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.52, 0.12), psBenchMat);
    backRest.position.set(0, -9.76, rz + (rz < 0 ? -0.22 : 0.22));
    const centerDivider = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.44), cabDarkTrimMat);
    centerDivider.position.set(0, -9.78, rz);
    // Heavy Hinged Steel Safety Harness Stanchion + Padded Oval Lap Restraint Cushion
    for (const hx of [-0.90, 0.90]) {
      const pivotArm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.56, 8), chromeMat);
      pivotArm.position.set(hx, -9.78, rz + (rz < 0 ? 0.20 : -0.20));
      piratePivot.add(pivotArm);
    }
    const foamLapBar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 1.90, 10), psPadMat);
    foamLapBar.rotation.z = Math.PI / 2;
    foamLapBar.position.set(0, -9.52, rz + (rz < 0 ? 0.20 : -0.20));
    const lockBand = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.20, 8), goldMat);
    lockBand.rotation.z = Math.PI / 2;
    lockBand.position.set(0, -9.52, rz + (rz < 0 ? 0.20 : -0.20));
    piratePivot.add(seatPan, backRest, centerDivider, foamLapBar, lockBand);
  }
  const shipBulbs = [];
  for (let b = 0; b < 7; b++) {
    const bz = -3.6 + b * 1.2;
    for (const side of [-1, 1]) {
      const m = new THREE.Matrix4().makeTranslation(side * 1.56, -8.86, bz);
      shipBulbs.push(m);
    }
  }
  const shipBulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.105, 6, 5), festivalBulbMat, shipBulbs.length);
  shipBulbs.forEach((m, i) => shipBulbInst.setMatrixAt(i, m));
  piratePivot.add(shipBulbInst);

  // Warm Festival Bulb String along Galleon A-Frame Towers
  const psTowerBulbs = [];
  for (const sx of [-3.5, 3.5]) {
    for (const sz of [-3.6, 3.6]) {
      for (let tStep = 1; tStep <= 6; tStep++) {
        const u = tStep / 7;
        psTowerBulbs.push(new THREE.Matrix4().makeTranslation(PS_CX + sx, u * PS_PIVOT_Y, PS_CZ + sz * (1 - u)));
      }
    }
  }
  const psTowerBulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.115, 6, 5), festivalBulbMat, psTowerBulbs.length);
  psTowerBulbs.forEach((m, i) => psTowerBulbInst.setMatrixAt(i, m));
  root.add(psTowerBulbInst);
  root.add(piratePivot);

  // Seated Galleon Passengers Inside the Cockpit (Front-right bench z=0.75, x=0.45 open for Jeet!)
  const psRiders = [];
  const psSeats = [
    ['student', -0.45, -2.25, 0],
    ['didi', 0.45, -2.25, 0],
    ['office_worker', -0.45, -0.75, 0],
    ['swimmer_f1', -0.45, 0.75, Math.PI],
  ];
  for (const [role, rx, rz, ry] of psSeats) {
    const rig = new CharacterRig(role, '', false);
    rig.setCastShadow(false);
    rig.group.position.set(rx, -9.85, rz);
    rig.group.rotation.y = ry;
    rig.animate('coaster_ride', 0.016, 0);
    piratePivot.add(rig.group);
    psRiders.push(rig);
  }

  // =========================================================================
  // 5. RIDE #4 — AKASH PATAL 63M GIANT GYRO-DROP TOWER (REAL INTAMIN FREEFALL!)
  // =========================================================================
  const DT_CX = 214.0;
  const DT_CZ = 175.0;
  const DT_TOWER_H = 58.5;
  const DT_DROP_TOP = 54.5;
  const DT_DROP_BOT = 1.65;
  const DROP_BOARD_POS = new THREE.Vector3(DT_CX + 3.4, 0.04, DT_CZ);

  // Heavy Octagonal Stepped Concrete Foundation Pedestal + Hazard Perimeter Ring + Queue Approach
  const dtPed1 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.42, 16), concreteMat);
  dtPed1.position.set(DT_CX, 0.21, DT_CZ);
  const dtPed2 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.0, 0.26, 16), steelMat);
  dtPed2.position.set(DT_CX, 0.55, DT_CZ);
  const dtHazardRing = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.14, 8, 24), yellowPaintMat);
  dtHazardRing.rotation.x = Math.PI / 2;
  dtHazardRing.position.set(DT_CX, 0.44, DT_CZ);
  root.add(dtPed1, dtPed2, dtHazardRing);

  // Towering Structural Steel Cylindrical Spine (White & Red Aerospace Stripes) + Guide Rails + Collider
  const dtCoreLower = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.18, 43.0, 18), fwWhiteSteelMat);
  dtCoreLower.position.set(DT_CX, 21.8, DT_CZ);
  const dtCoreUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.00, 1.06, 16.0, 18), redPaintMat);
  dtCoreUpper.position.set(DT_CX, 50.8, DT_CZ);
  dtCoreUpper.castShadow = true;
  root.add(dtCoreLower, dtCoreUpper);
  map.addCollider(DT_CX, DT_CZ, 2.7, 2.7, 0, DT_TOWER_H, 'amp_drop_tower');

  // 4 Vertical Corner Chord Columns, Twin Brushed-Chrome T-Guide Rails, Ladder Cage & 18-Tier Open Steel Lattice!
  const dtTrussMatrices = [];
  for (const [cxOff, czOff] of [[-1.18, -1.18], [1.18, -1.18], [1.18, 1.18], [-1.18, 1.18]]) {
    const chord = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, DT_TOWER_H, 8), steelMat);
    chord.position.set(DT_CX + cxOff, DT_TOWER_H * 0.5 + 0.3, DT_CZ + czOff);
    root.add(chord);
  }
  for (const gz of [-1.26, 1.26]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, DT_TOWER_H, 0.12), chromeMat);
    rail.position.set(DT_CX, DT_TOWER_H * 0.5 + 0.3, DT_CZ + gz);
    root.add(rail);
  }
  const tierCount = 19;
  const tierH = (DT_TOWER_H - 1.5) / tierCount;
  const corners = [[-1.18, -1.18], [1.18, -1.18], [1.18, 1.18], [-1.18, 1.18]];
  for (let ti = 0; ti < tierCount; ti++) {
    const y0 = 1.2 + ti * tierH;
    const y1 = y0 + tierH;
    for (let s = 0; s < 4; s++) {
      const [ax, az] = corners[s];
      const [bx, bz] = corners[(s + 1) % 4];
      const pA0 = new THREE.Vector3(DT_CX + ax, y0, DT_CZ + az);
      const pB0 = new THREE.Vector3(DT_CX + bx, y0, DT_CZ + bz);
      const pA1 = new THREE.Vector3(DT_CX + ax, y1, DT_CZ + az);
      const pB1 = new THREE.Vector3(DT_CX + bx, y1, DT_CZ + bz);
      pushStrutMatrix(dtTrussMatrices, pA0, pB0, 0.055);
      pushStrutMatrix(dtTrussMatrices, pA0, pB1, 0.042);
      pushStrutMatrix(dtTrussMatrices, pB0, pA1, 0.042);
    }
  }
  const dtTrussInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5), boltedTrussMat, dtTrussMatrices.length);
  for (let i = 0; i < dtTrussMatrices.length; i++) dtTrussInst.setMatrixAt(i, dtTrussMatrices[i]);
  root.add(dtTrussInst);

  // Vertical Festival Bulb Strips climbing all 4 Corner Tower Chords + Crown Halo Ring
  const dtBulbMatrices = [];
  for (let ti = 1; ti < tierCount; ti++) {
    const by = 1.2 + ti * tierH;
    for (const [cxOff, czOff] of corners) {
      dtBulbMatrices.push(new THREE.Matrix4().makeTranslation(DT_CX + cxOff * 1.07, by, DT_CZ + czOff * 1.07));
    }
  }
  for (let r = 0; r < 16; r++) {
    const ra = (r / 16) * Math.PI * 2;
    dtBulbMatrices.push(new THREE.Matrix4().makeTranslation(DT_CX + Math.cos(ra) * 3.16, DT_TOWER_H + 1.92, DT_CZ + Math.sin(ra) * 3.16));
  }
  const dtBulbInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.125, 6, 5), festivalBulbMat, dtBulbMatrices.length);
  dtBulbMatrices.forEach((m, idx) => dtBulbInst.setMatrixAt(idx, m));
  root.add(dtBulbInst);

  // Authentic Copper/Bronze Magnetic Eddy-Current Brake Fins at Lower 14m Arrest Zone (y = 1.8m .. 15.6m)
  const copperBrakeMat = new THREE.MeshStandardMaterial({ color: 0xb45309, metalness: 0.88, roughness: 0.22, envMapIntensity: 1.4 });
  for (const ang of [0.35, 1.40, 2.45, 3.49, 4.54, 5.58]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.10, 13.8, 0.42), copperBrakeMat);
    fin.position.set(DT_CX + Math.cos(ang) * 1.42, 8.7, DT_CZ + Math.sin(ang) * 1.42);
    fin.rotation.y = -ang;
    root.add(fin);
  }
  // Base Hydraulic Impact Cushion Cylinders cleanly below 1.65m rest ring
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2;
    const damp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.72, 8), yellowPaintMat);
    damp.position.set(DT_CX + Math.cos(a) * 2.55, 0.96, DT_CZ + Math.sin(a) * 2.55);
    root.add(damp);
  }

  // Towering 59m-63.5m Machinery Crown Headframe, Spinning Cable Sheaves, Catwalk Railing & Aviation Spire!
  const dtCrownDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.6, 1.5, 8), steelMat);
  dtCrownDeck.position.set(DT_CX, DT_TOWER_H + 0.65, DT_CZ);
  const dtCrownCap = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.3, 1.2, 8), redPaintMat);
  dtCrownCap.position.set(DT_CX, DT_TOWER_H + 1.95, DT_CZ);
  const dtCrownRail = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.06, 6, 16), yellowPaintMat);
  dtCrownRail.rotation.x = Math.PI / 2;
  dtCrownRail.position.set(DT_CX, DT_TOWER_H + 1.85, DT_CZ);
  const dtSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.22, 3.6, 8), chromeMat);
  dtSpire.position.set(DT_CX, DT_TOWER_H + 4.0, DT_CZ);
  const dtBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.8, roughness: 0.15 })
  );
  dtBeacon.position.set(DT_CX, DT_TOWER_H + 5.85, DT_CZ);
  root.add(dtCrownDeck, dtCrownCap, dtCrownRail, dtSpire, dtBeacon);

  const dtSheaves = [];
  for (const sx of [-1.75, 1.75]) {
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.24, 16), goldMat);
    sh.rotation.x = Math.PI / 2;
    sh.position.set(DT_CX + sx, DT_TOWER_H + 0.85, DT_CZ);
    root.add(sh);
    dtSheaves.push(sh);
  }

  // Portal Entrance Sign & Boarding Arch facing East (open cleanly at DROP_BOARD_POS!)
  for (const rz of [-1.85, 1.85]) {
    pushBox(0.18, 3.1, 0.18, 0x1e293b, DT_CX + 4.25, 1.55, DT_CZ + rz);
  }
  pushBox(0.26, 1.05, 4.0, 0x7f1d1d, DT_CX + 4.25, 2.85, DT_CZ);
  const dtSign = createAtlasSignMesh(3.85, 0.92, 'AKASH PATAL 63M DROP', '#7f1d1d', '#fde047', 'BOARD [F] • 112 KM/H GYRO FREEFALL', true, Math.PI / 2);
  dtSign.position.set(DT_CX + 4.40, 2.85, DT_CZ);
  root.add(dtSign);

  // Hoist Cable Lines & Separate Sliding Mechanical Catch-Car Collar above Passenger Ring!
  const dtCableMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
  const dtCables = [];
  for (const cx of [-1.75, 1.75]) {
    const cabMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.0, 6), dtCableMat);
    cabMesh.position.set(DT_CX + cx, 30.0, DT_CZ);
    root.add(cabMesh);
    dtCables.push({ mesh: cabMesh, x: DT_CX + cx });
  }
  const dtCatchCar = new THREE.Group();
  dtCatchCar.position.set(DT_CX, DT_DROP_BOT + 2.35, DT_CZ);
  const catchFrame = new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.92, 0.85, 8), yellowPaintMat);
  const catchCollar = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.28, 12), steelMat);
  catchCollar.position.y = -0.35;
  const catchLatchLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(1.88, 1.88, 0.14, 12),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.5, roughness: 0.2 })
  );
  catchLatchLamp.position.y = 0.22;
  dtCatchCar.add(catchFrame, catchCollar, catchLatchLamp);
  root.add(dtCatchCar);

  // Realistic 12-Seat Outward-Facing Circular Gyro-Drop Carriage + Guide Bogies + OTSR Shoulder Harnesses!
  const dropGondola = new THREE.Group();
  dropGondola.position.set(DT_CX, DT_DROP_BOT, DT_CZ);
  const dtCenterSleeve = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 1.95, 1.85, 12), steelMat);
  dtCenterSleeve.position.y = 0.55;
  const dtRing = new THREE.Mesh(new THREE.TorusGeometry(2.95, 0.26, 10, 32), bluePaintMat);
  dtRing.rotation.x = Math.PI / 2;
  dtRing.position.y = 0.12;
  const dtBumperTrim = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.08, 8, 32), yellowPaintMat);
  dtBumperTrim.rotation.x = Math.PI / 2;
  dtBumperTrim.position.y = 0.02;
  dropGondola.add(dtCenterSleeve, dtRing, dtBumperTrim);

  // Tower Guide-Wheel Bogies gripping Vertical Chrome Rails
  for (const gz of [-1.42, 1.42]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.65, 0.34), goldMat);
    bogie.position.set(0, 0.55, gz);
    dropGondola.add(bogie);
  }

  const dtRiders = [];
  let dtRider = null;
  const dtSeatMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.30, metalness: 0.14 });
  const dtHarnessMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const dtPadDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const dtArmGeo = new THREE.BoxGeometry(0.32, 0.20, 1.25);
  const dtPanGeo = new THREE.BoxGeometry(0.64, 0.16, 0.54);
  const dtCushGeo = new THREE.BoxGeometry(0.58, 0.10, 0.48);
  const dtBackGeo = new THREE.BoxGeometry(0.66, 0.92, 0.16);
  const dtHeadGeo = new THREE.BoxGeometry(0.42, 0.26, 0.18);
  const dtShoulderBarGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.62, 8);
  const dtLapLockGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.46, 8);
  const dtLapPadGeo = new THREE.CylinderGeometry(0.058, 0.058, 0.34, 8);
  const dtSeatCount = 12;
  for (let s = 0; s < dtSeatCount; s++) {
    // Index 0 faces directly +X (East at a = 0 -> worldP = (DT_CX + 3.05, ...), open for Jeet!)
    const a = (s / dtSeatCount) * Math.PI * 2;
    const seatGrp = new THREE.Group();
    seatGrp.position.set(Math.cos(a) * 3.02, 0.24, Math.sin(a) * 3.02);
    // Outward radial yaw: local +Z faces outward away from tower!
    seatGrp.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));

    const arm = new THREE.Mesh(dtArmGeo, steelMat);
    arm.position.set(0, -0.18, -0.55);
    const pan = new THREE.Mesh(dtPanGeo, dtPadDarkMat);
    const cushion = new THREE.Mesh(dtCushGeo, dtSeatMat);
    cushion.position.set(0, 0.09, 0.02);
    const back = new THREE.Mesh(dtBackGeo, dtSeatMat);
    back.position.set(0, 0.42, -0.22);
    const headRest = new THREE.Mesh(dtHeadGeo, dtPadDarkMat);
    headRest.position.set(0, 0.96, -0.20);
    // Hydraulic Over-the-Shoulder U-Restraint Harness (OTSR) + Padded Safety Lap Lock Bar
    for (const hx of [-0.18, 0.18]) {
      const shoulderBar = new THREE.Mesh(dtShoulderBarGeo, dtHarnessMat);
      shoulderBar.rotation.x = 0.58;
      shoulderBar.position.set(hx, 0.54, 0.04);
      seatGrp.add(shoulderBar);
    }
    const lapLock = new THREE.Mesh(dtLapLockGeo, chromeMat);
    lapLock.rotation.z = Math.PI / 2;
    lapLock.position.set(0, 0.26, 0.18);
    const lapPad = new THREE.Mesh(dtLapPadGeo, dtSeatMat);
    lapPad.rotation.z = Math.PI / 2;
    lapPad.position.set(0, 0.26, 0.18);
    seatGrp.add(arm, pan, cushion, back, headRest, lapLock, lapPad);
    dropGondola.add(seatGrp);

    // Seat 7 realistic diverse riders across slots 1..11 (keep Slot 0 clear for Jeet!)
    if (s > 0 && s !== 5 && s !== 9 && s !== 11) {
      const role = s % 3 === 1 ? 'student' : s % 3 === 2 ? 'swimmer_f1' : 'didi';
      const rig = new CharacterRig(role, '', false);
      rig.setCastShadow(false);
      rig.group.position.set(0, 0.08, 0.02);
      rig.animate('coaster_ride', 0.016, 0);
      seatGrp.add(rig.group);
      if (!dtRider) dtRider = rig;
      dtRiders.push(rig);
    }
  }
  root.add(dropGondola);

  // =========================================================================
  // 6. RIDE #5 (SOUTH PLOT) — RAJWADA ROYAL CAROUSEL (10 GALLOPING HORSES)
  // =========================================================================
  const CR_CX = 207.0;
  const CR_CZ = 299.0;
  const CAROUSEL_BOARD_POS = new THREE.Vector3(CR_CX + 5.8, 0.04, CR_CZ);

  const crBase = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6.6, 0.36, 28), concreteMat);
  crBase.position.set(CR_CX, 0.18, CR_CZ);
  crBase.receiveShadow = true;
  root.add(crBase);
  const carouselGroup = new THREE.Group();
  carouselGroup.position.set(CR_CX, 0.38, CR_CZ);
  const crFloor = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 0.16, 28), goldMat);
  const crCore = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 4.4, 16), redPaintMat);
  crCore.position.y = 2.2;
  const crRoof = new THREE.Mesh(
    new THREE.ConeGeometry(6.4, 2.3, 28),
    new THREE.MeshStandardMaterial({ map: getStripedCanopyTex('#dc2626', '#fef3c7', 16), roughness: 0.45 })
  );
  crRoof.position.y = 5.45;
  const crSign = createAtlasSignMesh(4.8, 0.95, 'RAJWADA ROYAL CAROUSEL', '#7f1d1d', '#fde047', 'RIDE GALLOPING HORSE [E]', false, Math.PI / 2);
  crSign.position.set(CR_CX + 6.4, 2.4, CR_CZ);
  root.add(crSign);
  carouselGroup.add(crFloor, crCore, crRoof);

  const crHorses = [];
  const horseCols = [0xf8fafc, 0xfbbf24, 0xd97706, 0x38bdf8, 0xf43f5e];
  const horseMats = horseCols.map((hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.18, metalness: 0.16 }));
  const crPoleGeo = new THREE.CylinderGeometry(0.055, 0.055, 4.4, 8);
  const crBodyGeo = new THREE.CapsuleGeometry(0.24, 0.72, 6, 8);
  const crNeckGeo = new THREE.CylinderGeometry(0.11, 0.16, 0.56, 8);
  const crHeadGeo = new THREE.BoxGeometry(0.18, 0.22, 0.34);
  const crSaddleGeo = new THREE.BoxGeometry(0.32, 0.08, 0.36);
  for (let h = 0; h < 10; h++) {
    const a = (h / 10) * Math.PI * 2;
    const rad = h % 2 === 0 ? 4.4 : 3.2;
    const pole = new THREE.Mesh(crPoleGeo, goldMat);
    pole.position.set(Math.cos(a) * rad, 2.2, Math.sin(a) * rad);
    carouselGroup.add(pole);

    const hGrp = new THREE.Group();
    hGrp.position.set(Math.cos(a) * rad, 1.2, Math.sin(a) * rad);
    hGrp.rotation.y = -a;
    const hBody = new THREE.Mesh(crBodyGeo, horseMats[h % horseCols.length]);
    hBody.rotation.x = Math.PI / 2;
    const hNeck = new THREE.Mesh(crNeckGeo, hBody.material);
    hNeck.position.set(0, 0.34, 0.38);
    hNeck.rotation.x = -0.45;
    const hHead = new THREE.Mesh(crHeadGeo, hBody.material);
    hHead.position.set(0, 0.56, 0.52);
    const saddle = new THREE.Mesh(crSaddleGeo, redPaintMat);
    saddle.position.set(0, 0.22, 0);
    hGrp.add(hBody, hNeck, hHead, saddle);
    if (h === 2 || h === 7) {
      const hr = new CharacterRig(h === 2 ? 'chota_bhai' : 'swimmer_f2', '', false);
      hr.setCastShadow(false);
      hr.group.position.set(0, 0.28, 0);
      hr.animate('ride_bike', 0.016, 0);
      hGrp.add(hr.group);
    }
    carouselGroup.add(hGrp);
    crHorses.push({ grp: hGrp, phase: h * 0.9, baseR: rad, angle: a });
  }
  root.add(carouselGroup);

  // =========================================================================
  // 7. RIDE #6 (SOUTH PLOT) — HAWA JHOOLA FLYING WAVE SWINGER
  // =========================================================================
  const SW_CX = 207.0;
  const SW_CZ = 320.0;
  const SWINGER_BOARD_POS = new THREE.Vector3(SW_CX + 5.8, 0.04, SW_CZ);

  const swCol = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.55, 8.0, 14), bluePaintMat);
  swCol.position.set(SW_CX, 4.0, SW_CZ);
  root.add(swCol);
  const swRotor = new THREE.Group();
  swRotor.position.set(SW_CX, 7.9, SW_CZ);
  const swCrown = new THREE.Mesh(
    new THREE.ConeGeometry(4.8, 1.65, 20),
    new THREE.MeshStandardMaterial({ map: getStripedCanopyTex('#0284c7', '#fde047', 16), roughness: 0.4 })
  );
  swCrown.position.y = 0.7;
  swRotor.add(swCrown);
  const swChairs = [];
  const swSeatMats = [
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.20, metalness: 0.14 }),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.20, metalness: 0.14 }),
  ];
  const swRopeGeo = new THREE.CylinderGeometry(0.025, 0.025, 4.8, 6);
  const swShellGeo = new THREE.BoxGeometry(0.70, 0.12, 0.62);
  const swCushGeo = new THREE.BoxGeometry(0.58, 0.10, 0.50);
  const swBackGeo = new THREE.BoxGeometry(0.64, 0.54, 0.12);
  const swLapGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.60, 8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const piv = new THREE.Group();
    piv.position.set(Math.cos(a) * 3.8, -0.05, Math.sin(a) * 3.8);
    piv.rotation.y = -a;
    const rope = new THREE.Mesh(swRopeGeo, chromeMat);
    rope.position.y = -2.4;
    const seatShell = new THREE.Mesh(swShellGeo, swSeatMats[i % 2]);
    seatShell.position.y = -4.92;
    const seatCush = new THREE.Mesh(swCushGeo, cushionDarkMat);
    seatCush.position.y = -4.83;
    const seatBack = new THREE.Mesh(swBackGeo, seatShell.material);
    seatBack.position.set(0, -4.58, -0.24);
    const lapSafetyBar = new THREE.Mesh(swLapGeo, chromeMat);
    lapSafetyBar.rotation.z = Math.PI / 2;
    lapSafetyBar.position.set(0, -4.54, 0.24);
    piv.add(rope, seatShell, seatCush, seatBack, lapSafetyBar);
    if (i === 3 || i === 8) {
      const sr = new CharacterRig(i === 3 ? 'student' : 'swimmer_f3', '', false);
      sr.setCastShadow(false);
      sr.group.position.set(0, -4.55, 0);
      sr.animate('sit', 0.016, 0);
      piv.add(sr.group);
    }
    swRotor.add(piv);
    swChairs.push(piv);
  }
  const swSign = createAtlasSignMesh(4.8, 0.95, 'HAWA JHOOLA SWINGER', '#0c4a6e', '#fde047', 'BOARD FLYING CHAIR [F]', false, Math.PI / 2);
  swSign.position.set(SW_CX + 5.8, 2.2, SW_CZ);
  root.add(swRotor, swSign);

  // =========================================================================
  // 8. RIDE #7 (SOUTH-EAST) — TAKRAO NEON BUMPER CARS ARENA (DRIVABLE WITH WASD!)
  // =========================================================================
  const BC_CX = 252.0;
  const BC_CZ = 296.0;
  const BC_HALF_W = 9.5;
  const BC_HALF_D = 7.8;
  const BUMPER_BOARD_POS = new THREE.Vector3(BC_CX - 10.6, 0.04, BC_CZ);

  const bcFloor = new THREE.Mesh(
    new THREE.BoxGeometry(BC_HALF_W * 2, 0.16, BC_HALF_D * 2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.18, metalness: 0.72, envMapIntensity: 1.4 })
  );
  bcFloor.position.set(BC_CX, 0.08, BC_CZ);
  bcFloor.receiveShadow = true;
  root.add(bcFloor);
  // Illuminated Neon Arena Borders + Electric Grid Roof
  const bcNeonMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 2.15, roughness: 0.2 });
  for (const sz of [-BC_HALF_D - 0.3, BC_HALF_D + 0.3]) {
    pushBox(BC_HALF_W * 2 + 0.8, 0.72, 0.55, 0x0f172a, BC_CX, 0.36, BC_CZ + sz, 0, 0, 0, true, 'amp_bumper_wall');
    const strip = new THREE.Mesh(new THREE.BoxGeometry(BC_HALF_W * 2, 0.12, 0.16), bcNeonMat);
    strip.position.set(BC_CX, 0.75, BC_CZ + sz);
    root.add(strip);
  }
  for (const sx of [-BC_HALF_W - 0.3, BC_HALF_W + 0.3]) {
    pushBox(0.55, 0.72, BC_HALF_D * 2 + 0.6, 0x0f172a, BC_CX + sx, 0.36, BC_CZ, 0, 0, 0, true, 'amp_bumper_wall');
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, BC_HALF_D * 2), bcNeonMat);
    strip.position.set(BC_CX + sx, 0.75, BC_CZ);
    root.add(strip);
  }
  for (const sx of [-BC_HALF_W, BC_HALF_W]) {
    for (const sz of [-BC_HALF_D, BC_HALF_D]) pushBox(0.28, 4.4, 0.28, 0xe2e8f0, BC_CX + sx, 2.2, BC_CZ + sz);
  }
  pushBox(BC_HALF_W * 2 + 1.4, 0.28, BC_HALF_D * 2 + 1.4, 0x1e293b, BC_CX, 4.45, BC_CZ);
  const bcSign = createAtlasSignMesh(6.8, 1.15, 'TAKRAO BUMPER CARS', '#0f172a', '#22d3ee', 'DRIVE [F] • WASD COLLIDE ARENA!', true, -Math.PI / 2);
  bcSign.position.set(BC_CX - BC_HALF_W - 0.1, 3.3, BC_CZ);
  root.add(bcSign);

  const bumperCars = [];
  const bcCols = [0xfacc15, 0xef4444, 0x22d3ee, 0x22c55e, 0xa855f7, 0xf97316];
  const bcRubberMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const bcShellGeo = new THREE.CylinderGeometry(0.78, 0.92, 0.54, 14);
  const bcBumperGeo = new THREE.TorusGeometry(0.92, 0.16, 8, 18);
  const bcPoleGeo = new THREE.CylinderGeometry(0.025, 0.025, 3.85, 6);
  const bcSteerGeo = new THREE.TorusGeometry(0.16, 0.025, 6, 12);
  for (let b = 0; b < 6; b++) {
    const grp = new THREE.Group();
    const isPlayerCar = b === 0;
    const shell = new THREE.Mesh(
      bcShellGeo,
      new THREE.MeshStandardMaterial({ color: bcCols[b], roughness: 0.16, metalness: 0.24, envMapIntensity: 1.45 })
    );
    shell.scale.set(1.0, 1.0, 1.25);
    shell.position.y = 0.42;
    const bumper = new THREE.Mesh(bcBumperGeo, bcRubberMat);
    bumper.rotation.x = Math.PI / 2;
    bumper.scale.set(1.0, 1.22, 1.0);
    bumper.position.y = 0.24;
    const sparkPole = new THREE.Mesh(bcPoleGeo, chromeMat);
    sparkPole.position.set(0, 2.35, -0.78);
    const steering = new THREE.Mesh(bcSteerGeo, chromeMat);
    steering.position.set(0, 0.78, 0.36);
    steering.rotation.x = 0.65;
    grp.add(shell, bumper, sparkPole, steering);
    if (!isPlayerCar) {
      const driver = new CharacterRig(b % 2 === 0 ? 'student' : 'swimmer_f1', '', false);
      driver.setCastShadow(false);
      driver.group.position.set(0, 0.32, 0.05);
      driver.animate('sit', 0.016, 0);
      grp.add(driver.group);
    }
    const bx = BC_CX - 6.0 + (b % 3) * 5.8;
    const bz = BC_CZ + (b < 3 ? -3.4 : 3.4);
    grp.position.set(bx, 0.16, bz);
    grp.rotation.y = b * 1.1;
    root.add(grp);
    bumperCars.push({
      mesh: grp,
      isPlayerCar,
      x: bx,
      z: bz,
      vx: isPlayerCar ? 0 : Math.cos(b) * 3.8,
      vz: isPlayerCar ? 0 : Math.sin(b) * 3.8,
      yaw: b * 1.1,
      steerSpeed: 4.0 + (b % 3) * 0.6,
    });
  }

  // =========================================================================
  // 9. RIDE #8 (SOUTH-EAST) — SURYA 360° SKY SCREAMER INVERTER PENDULUM
  // =========================================================================
  const RG_CX = 250.0;
  const RG_CZ = 320.0;
  const RANGER_BOARD_POS = new THREE.Vector3(RG_CX - 5.2, 0.04, RG_CZ);
  const RG_PIVOT_Y = 9.4;

  for (const sx of [-2.8, 2.8]) {
    for (const sz of [-2.4, 2.4]) {
      const len = Math.hypot(sz, RG_PIVOT_Y);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, len, 8), steelMat);
      leg.position.set(RG_CX + sx, RG_PIVOT_Y * 0.5, RG_CZ + sz * 0.5);
      leg.rotation.x = -Math.atan2(sz, RG_PIVOT_Y);
      root.add(leg);
    }
  }
  const rangerPivot = new THREE.Group();
  rangerPivot.position.set(RG_CX, RG_PIVOT_Y, RG_CZ);
  // Cross-braced truss reinforcement on Inverter A-frame support legs
  for (const sx of [-2.8, 2.8]) {
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 2.95, 8), boltedTrussMat);
    crossbar.rotation.x = Math.PI / 2;
    crossbar.position.set(RG_CX + sx, RG_PIVOT_Y * 0.48, RG_CZ);
    root.add(crossbar);
  }
  const rArm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 13.6, 10), boltedTrussMat);
  rArm.position.y = -0.8;
  const rWeight = new THREE.Mesh(new THREE.SphereGeometry(0.95, 10, 8), redPaintMat);
  rWeight.position.y = 6.2;
  const rCar = new THREE.Group();
  rCar.position.y = -7.4;
  const rChassis = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.26, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.20, metalness: 0.22, envMapIntensity: 1.4 })
  );
  rChassis.position.y = -0.52;
  rCar.add(rChassis);
  const pendSPanGeo = new THREE.BoxGeometry(0.56, 0.14, 0.56);
  const pendSCushGeo = new THREE.BoxGeometry(0.52, 0.09, 0.50);
  const pendSBackGeo = new THREE.BoxGeometry(0.56, 0.78, 0.14);
  const pendSBarGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.48, 8);
  const pendSPadGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.34, 8);
  for (const rxPos of [-1.05, -0.35, 0.35, 1.05]) {
    const sPan = new THREE.Mesh(pendSPanGeo, cushionDarkMat);
    sPan.position.set(rxPos, -0.32, 0.0);
    const sCush = new THREE.Mesh(pendSCushGeo, dtSeatMat);
    sCush.position.set(rxPos, -0.22, 0.02);
    const sBack = new THREE.Mesh(pendSBackGeo, dtSeatMat);
    sBack.position.set(rxPos, 0.14, -0.24);
    const sBar = new THREE.Mesh(pendSBarGeo, chromeMat);
    sBar.rotation.z = Math.PI / 2;
    sBar.position.set(rxPos, 0.16, 0.22);
    const sPad = new THREE.Mesh(pendSPadGeo, yellowPaintMat);
    sPad.rotation.z = Math.PI / 2;
    sPad.position.set(rxPos, 0.16, 0.22);
    rCar.add(sPan, sCush, sBack, sBar, sPad);
  }
  const rRider = new CharacterRig('didi', '', false);
  rRider.setCastShadow(false);
  rRider.group.position.set(1.05, -7.25, 0);
  rRider.animate('coaster_ride', 0.016, 0);
  rangerPivot.add(rArm, rWeight, rCar, rRider.group);
  const rgSign = createAtlasSignMesh(5.0, 0.95, 'SURYA 360° SKY SCREAMER', '#581c87', '#fde047', 'BOARD INVERTER [F] • FULL 360°!', false, -Math.PI / 2);
  rgSign.position.set(RG_CX - 4.4, 2.4, RG_CZ);
  root.add(rangerPivot, rgSign);

  // =========================================================================
  // 10. FESTIVE DECORATIVE LAMP POLES & GUEST CROWD (CharacterRig HUMANS!)
  // =========================================================================
  const bulbCoords = [
    [221, 156], [239, 156], [221, 192], [239, 192],
    [221, 224], [239, 224], [222, 249.8], [238, 249.8],
    [222, 270.2], [238, 270.2], [224, 294], [236, 294],
    [224, 318], [236, 318],
  ];
  const lampPostGeo = new THREE.CylinderGeometry(0.08, 0.11, 4.2, 6);
  const lampPostInst = new THREE.InstancedMesh(lampPostGeo, steelMat, bulbCoords.length);
  const bulbMat = festivalBulbMat;
  const bulbGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCoords.length);
  for (let i = 0; i < bulbCoords.length; i++) {
    const [lx, lz] = bulbCoords[i];
    const baseY = (lz >= 249 && lz <= 271) ? SKY_DECK_Y : 0.04;
    dummy.position.set(lx, baseY + 2.1, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    lampPostInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, baseY + 4.35, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
  }
  lampPostInst.instanceMatrix.needsUpdate = true;
  bulbInst.instanceMatrix.needsUpdate = true;
  root.add(lampPostInst, bulbInst);

  // Overhead Promenade Catenary Festival Bulb Garlands across Main Walk & Sky-Bridge!
  const festoonCoords = [];
  for (let i = 0; i + 1 < bulbCoords.length; i += 2) {
    const [x1, z1] = bulbCoords[i];
    const [x2, z2] = bulbCoords[i + 1];
    const baseY = (z1 >= 249 && z1 <= 271) ? SKY_DECK_Y : 0.04;
    for (let k = 1; k <= 8; k++) {
      const u = k / 9;
      const fx = THREE.MathUtils.lerp(x1, x2, u);
      const fz = THREE.MathUtils.lerp(z1, z2, u);
      const sag = Math.sin(u * Math.PI) * 0.95;
      festoonCoords.push([fx, baseY + 4.35 - sag, fz]);
    }
  }
  if (festoonCoords.length) {
    const festoonInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.14, 7, 5), festivalBulbMat, festoonCoords.length);
    festoonCoords.forEach(([fx, fy, fz], idx) => {
      dummy.position.set(fx, fy, fz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      festoonInst.setMatrixAt(idx, dummy.matrix);
    });
    festoonInst.instanceMatrix.needsUpdate = true;
    root.add(festoonInst);
  }

  // Park Strolling & Viewing Guests (Real Human CharacterRig skeletons!)
  const walkerSpecs = [
    { preset: 'student', x: 226.5, zA: 158, zB: 226, speed: 1.45, phase: 0.2 },
    { preset: 'didi', x: 233.5, zA: 226, zB: 158, speed: 1.38, phase: 1.6 },
    { preset: 'bhakt_m', x: 228.5, zA: 234, zB: 286, speed: 1.35, phase: 0.8 }, // Walks right over z=260 Sky-Bridge!
    { preset: 'bhakt_f', x: 231.5, zA: 286, zB: 234, speed: 1.32, phase: 2.1 },
    { preset: 'chota_bhai', x: 226.0, zA: 290, zB: 326, speed: 1.55, phase: 1.1 },
  ];
  const walkers = walkerSpecs.map((ws) => {
    const rig = new CharacterRig(ws.preset, '', false);
    rig.setCastShadow(false);
    const y0 = (ws.zA >= 232 && ws.zA <= 288) ? 0.2 : 0.04;
    rig.group.position.set(ws.x, y0, ws.zA);
    rig.animate('walk', 0.016, 2.0);
    root.add(rig.group);
    return { ...ws, rig };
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
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: map.textures.concreteRoughnessTex || null,
        roughness: 0.74,
        metalness: 0.08,
      })
    );
    staticMesh.receiveShadow = true;
    root.add(staticMesh);
  }

  // Collapse static park attraction frames, piers, towers, stalls & signs into shared material draw calls
  const apExclude = new Set([
    dispatchBtnMesh,
    stationBoardMesh,
    ...airGateDoors.map((g) => g.mesh),
    ...coasterCars,
    dragonJawMesh,
    ...coasterWheels,
    ferrisRotor,
    ...fwCabins,
    ...fwDriveWheels,
    piratePivot,
    ...psDriveWheels,
    dropGondola,
    dtCatchCar,
    ...dtSheaves,
    ...dtCables.map((c) => c.mesh),
    catchLatchLamp,
    carouselGroup,
    ...crHorses.map((h) => h.grp),
    swRotor,
    ...swChairs,
    rangerPivot,
    ...bumperCars.map((b) => b.mesh),
    ...walkers.map((w) => w.rig.group),
    ...carRiderRigs.map((r) => r.rig.group),
    ...exitingRigs.map((r) => r.rig.group),
    ...waitingRigs.map((r) => r.rig.group),
  ].filter(Boolean));
  bakePlainColorMaterials(root, apExclude);
  mergeStaticSubtree(root, apExclude);
  mergeStaticSubtree(ferrisRotor, new Set(fwCabins));
  for (const cab of fwCabins) {
    mergeStaticSubtree(cab, new Set(cab.children.filter((ch) => ch.type === 'Group')));
  }
  mergeStaticSubtree(piratePivot, new Set(psRiders.map((r) => r.group)));
  mergeStaticSubtree(dropGondola, new Set(dtRiders.map((r) => r.group)));
  mergeStaticSubtree(carouselGroup, new Set(crHorses.map((h) => h.grp)));
  for (const h of crHorses) {
    mergeStaticSubtree(h.grp, new Set(h.grp.children.filter((ch) => ch.type === 'Group')));
  }
  for (const chair of swChairs) {
    mergeStaticSubtree(chair, new Set(chair.children.filter((ch) => ch.type === 'Group')));
  }
  mergeStaticSubtree(rangerPivot, new Set([rRider.group]));
  for (const car of coasterCars) {
    mergeStaticSubtree(car, new Set([dragonJawMesh, ...coasterWheels, ...car.children.filter((ch) => ch.type === 'Group')].filter(Boolean)));
  }
  for (const bc of bumperCars) {
    mergeStaticSubtree(bc.mesh, new Set(bc.mesh.children.filter((ch) => ch.type === 'Group')));
  }
  for (const dynObj of apExclude) {
    if (dynObj?.userData) dynObj.userData.dynamicMatrix = true;
  }
  for (const rigWrap of [...walkers, ...carRiderRigs, ...exitingRigs, ...waitingRigs, ...psRiders, ...dtRiders, rRider].filter(Boolean)) {
    const grp = rigWrap.rig?.group || rigWrap.group || rigWrap;
    if (grp?.userData) grp.userData.dynamicTree = true;
  }
  freezeStaticMatrices(root, apExclude);

  // Lightweight far-distance skyline silhouette (visible 185m..520m when detailed park culls)
  const silhouetteGroup = new THREE.Group();
  silhouetteGroup.name = 'AmusementParkSilhouette';
  const silGeoBoxes = [];
  pushColoredBox(silGeoBoxes, 2.0, 58.0, 2.0, 0xb91c1c, DT_CX, 29.0, DT_CZ);
  pushColoredBox(silGeoBoxes, 4.4, 2.2, 4.4, 0xf59e0b, DT_CX, 28.0, DT_CZ);
  pushColoredBox(silGeoBoxes, 1.4, 26.0, 1.4, 0x64748b, FW_CX - 3.5, 13.0, FW_CZ);
  pushColoredBox(silGeoBoxes, 1.4, 26.0, 1.4, 0x64748b, FW_CX + 3.5, 13.0, FW_CZ);
  pushColoredBox(silGeoBoxes, 3.6, 15.0, 3.6, 0x94a3b8, PS_CX, 7.5, PS_CZ);
  pushColoredBox(silGeoBoxes, 2.2, 26.5, 2.2, 0xdc2626, 214.0, 13.2, 218.0);
  const silFerrisGeo = new THREE.TorusGeometry(13.2, 0.55, 4, 14);
  silFerrisGeo.rotateY(Math.PI / 2);
  silFerrisGeo.translate(FW_CX, FW_CY, FW_CZ);
  const silFerrisMesh = new THREE.Mesh(silFerrisGeo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65, metalness: 0.35 }));
  const silLoopGeo = new THREE.TorusGeometry(6.8, 0.45, 4, 12);
  silLoopGeo.translate(250.0, 16.5, 255.0);
  const silLoopMesh = new THREE.Mesh(silLoopGeo, new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.6, metalness: 0.3 }));
  const silTowerGeo = mergeGeometries(silGeoBoxes, false);
  for (const g of silGeoBoxes) g.dispose();
  if (silTowerGeo) {
    silhouetteGroup.add(new THREE.Mesh(silTowerGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.25 })));
  }
  silhouetteGroup.add(silFerrisMesh, silLoopMesh);
  bakePlainColorMaterials(silhouetteGroup);
  mergeStaticSubtree(silhouetteGroup);
  silhouetteGroup.visible = false;
  freezeStaticMatrices(silhouetteGroup);
  scene.add(silhouetteGroup);

  // Register Amusement Park Zone in GPS & Night Floodlight spec (routed via SkyWeather's shared PointLight pool)
  map.zones.push({
    id: 'amusement_park',
    name: 'Chandil 360° Mega Amusement Park (Near Mandir)',
    pos: new THREE.Vector3(230, 0, 152),
    radius: 36,
  });

  const parkSpotLight = { x: 230, y: 18, z: 220, color: 0xfbbf24, intensity: 0, distance: 80 };

  // Runtime state for dynamic animated rides & real Coaster Station Recall / 15s Stop / 5 Continuous Rounds
  let coasterU = STATION_STOP_U;
  let coasterSpeed = 6.5;
  let coasterMode = 'AMBIENT'; // 'AMBIENT' | 'RECALLING' | 'BOARDING' | 'RIDING' | 'FINISHED'
  let stationStopTimer = 0;
  let coasterRoundsDone = 0;
  const coasterRoundsTarget = 5;
  let rideAccumU = 0;
  let playerSeatedCoaster = false;
  let playerQueuedCoaster = false;
  let pendingAutoBoard = false;
  let wasNearCoasterStation = false;
  let coasterLastRiderAt = -999;
  let lastWallT = -1;

  const isAtCoasterStation = (pos) => !!pos && pos.x >= 194.2 && pos.x <= 207.8 && pos.z >= 161.0 && pos.z <= 177.2 && pos.y >= 0.0 && pos.y < 5.0;
  let lastDropStage = 'idle';
  let ferrisAngle = 0;
  let piratePhase = 0;
  let dropCycle = 0;
  let dropHeight = 1.2;
  let carouselAngle = 0;
  let swingerAngle = 0;
  let rangerAngle = 0;
  let rangerTime = 0;

  return {
    root,
    bounds: AMUSEMENT_PARK_BOUNDS,
    ridesCount: 7,
    coasterLength,
    bumperCars,

    getLocationLabel(x, z, y) {
      if (x < 187 || x > 273 || z < 147 || z > 333) return null;
      if (z >= 251.5 && z <= 268.5) {
        return y >= 4.0 ? 'Chandil 360° Park • Sky-Bridge Promenade' : 'Amusement Park Tunnel (z=260 Rd)';
      }
      if (z > 268.5) return 'Chandil 360° Park • South Carnival Zone';
      return 'Chandil 360° Amusement Park (Mandir Rd)';
    },

    getOverheadCeilingY(x, y, z) {
      if (x >= 191 && x <= 269 && z >= 252.0 && z <= 268.0 && y < 4.5) {
        return 5.25;
      }
      if (x >= 190.5 && x <= 203.0 && z >= 161.5 && z <= 176.5 && y >= 1.0 && y < 7.0) {
        return 7.15;
      }
      return null;
    },

    getSurfaceHeight(x, z, currentY = 0) {
      if (x < 187 || x > 273 || z < 147 || z > 333) return -999;

      // North Sky-Ramp (z: 232.0 -> 249.5, x: 222..238)
      if (x >= 222 && x <= 238 && z >= 232.0 && z < 249.5) {
        const u = THREE.MathUtils.clamp((z - 232.0) / 17.5, 0, 1);
        const rampY = 0.04 + u * (SKY_DECK_Y - 0.04);
        if (currentY >= rampY - 1.5) return rampY;
      }
      // South Sky-Ramp (z: 270.5 -> 288.0, x: 222..238)
      if (x >= 222 && x <= 238 && z > 270.5 && z <= 288.0) {
        const u = THREE.MathUtils.clamp((288.0 - z) / 17.5, 0, 1);
        const rampY = 0.04 + u * (SKY_DECK_Y - 0.04);
        if (currentY >= rampY - 1.5) return rampY;
      }
      // Tunnel / Sky-Park Overpass Bridge (z: 249.5..270.5)
      if (z >= 249.5 && z <= 270.5) {
        if (x >= 192 && x <= 268 && currentY >= 4.0) return SKY_DECK_Y;
        return 0.0;
      }

      // Roller Coaster Split-Deck Load Station Platform & East Stairs (Track pit cleanly open at x=192.2..195.1!)
      if (x >= 195.0 && x <= 202.2 && z >= 162.0 && z <= 176.0 && currentY >= 1.2) return 2.0;
      if (x >= 191.0 && x < 192.3 && z >= 162.0 && z <= 176.0 && currentY >= 1.2) return 2.0;
      if (x > 202.2 && x <= 206.0 && z >= 166.5 && z <= 171.5) {
        const u = THREE.MathUtils.clamp((206.0 - x) / 3.8, 0, 1);
        const sy = 0.04 + u * 1.96;
        if (currentY >= sy - 1.1) return sy;
      }
      // Ferris Wheel Boarding Deck & West Stairs
      if (x >= FW_CX - 7.3 && x <= FW_CX + 6.5 && z >= FW_CZ - 5.4 && z <= FW_CZ + 5.4 && currentY >= 0.8) return 1.42;
      if (x >= FW_CX - 10.8 && x < FW_CX - 7.3 && z >= FW_CZ - 2.3 && z <= FW_CZ + 2.3) {
        const u = THREE.MathUtils.clamp((x - (FW_CX - 10.8)) / 3.5, 0, 1);
        const sy = 0.04 + u * 1.38;
        if (currentY >= sy - 1.0) return sy;
      }
      // Pirate Ship Split Boarding Decks (East/West), Stairs & Sunken Drive Pit
      if (((x >= PS_CX + 1.9 && x <= PS_CX + 5.3) || (x >= PS_CX - 5.3 && x <= PS_CX - 1.9)) && z >= PS_CZ - 3.8 && z <= PS_CZ + 3.8 && currentY >= 0.7) return 1.18;
      if (x > PS_CX - 1.9 && x < PS_CX + 1.9 && z >= PS_CZ - 4.1 && z <= PS_CZ + 4.1) return 0.22;
      if (x > PS_CX + 5.3 && x <= PS_CX + 7.4 && z >= PS_CZ - 1.8 && z <= PS_CZ + 1.8) {
        const u = THREE.MathUtils.clamp((PS_CX + 7.4 - x) / 2.1, 0, 1);
        const sy = 0.04 + u * 1.14;
        if (currentY >= sy - 1.0) return sy;
      }
      // Bumper Arena slightly raised pad
      if (Math.abs(x - BC_CX) <= BC_HALF_W && Math.abs(z - BC_CZ) <= BC_HALF_D) return 0.16;

      return 0.04;
    },

    getNearestInteractable(pos) {
      if (pos.x < 185 || pos.x > 275 || pos.z < 145 || pos.z > 335) return null;

      if (pos.distanceTo(COASTER_BOARD_POS) < 3.6 || (pos.x >= 191 && pos.x <= 202.5 && pos.z >= 162 && pos.z <= 176 && pos.y >= 1.4)) {
        let label = 'Call & Board Surya-Chakra 360° Dragon Coaster! [F]';
        if (coasterMode === 'BOARDING') {
          label = `Board Surya-Chakra 360° Dragon! (${Math.ceil(stationStopTimer)}s • 5 Rounds) [F]`;
        } else if (coasterMode === 'RECALLING') {
          label = playerQueuedCoaster
            ? '⏳ Coaster Arriving... Seat Auto-Locks Soon!'
            : 'Queue Seat: Surya-Chakra 360° Dragon Coaster! [F]';
        } else if (coasterMode === 'FINISHED') {
          label = 'Ride Surya-Chakra 360° Dragon Again (5 Rounds)! [F]';
        }
        return { type: 'coaster', id: 'coaster_360', exitPos: COASTER_BOARD_POS.clone(), label };
      }
      if (pos.distanceTo(FERRIS_BOARD_POS) < 4.0) {
        return { type: 'ferris', id: 'ferris_wheel', exitPos: FERRIS_BOARD_POS.clone(), label: 'Board Chandil Eye SkyWheel (41m)! [F]' };
      }
      if (pos.distanceTo(PIRATE_BOARD_POS) < 3.4) {
        return { type: 'pirate', id: 'pirate_ship', exitPos: PIRATE_BOARD_POS.clone(), label: 'Ride Samudra Tufan Pirate Ship! [F]' };
      }
      if (pos.distanceTo(DROP_BOARD_POS) < 3.8) {
        return { type: 'drop_tower', id: 'drop_tower', exitPos: DROP_BOARD_POS.clone(), label: 'Strap In: 63m Akash Patal Gyro-Drop Tower! [F]' };
      }
      if (pos.distanceTo(CAROUSEL_BOARD_POS) < 3.6) {
        return { type: 'carousel', id: 'carousel', exitPos: CAROUSEL_BOARD_POS.clone(), label: 'Ride Royal Carousel Horse! [F]' };
      }
      if (pos.distanceTo(SWINGER_BOARD_POS) < 3.6) {
        return { type: 'swinger', id: 'wave_swinger', exitPos: SWINGER_BOARD_POS.clone(), label: 'Fly on Hawa Jhoola Wave Swinger! [F]' };
      }
      const pCar = bumperCars[0].mesh.position;
      if (pos.distanceTo(BUMPER_BOARD_POS) < 3.8 || (pos.distanceTo(pCar) < 3.2 && pos.y < 1.2)) {
        return { type: 'bumper_car', id: 'bumper_cars', exitPos: BUMPER_BOARD_POS.clone(), label: 'Drive Takrao Neon Bumper Car! [F]' };
      }
      if (pos.distanceTo(RANGER_BOARD_POS) < 3.8) {
        return { type: 'ranger_360', id: 'sky_ranger_360', exitPos: RANGER_BOARD_POS.clone(), label: 'Strap In: Surya 360° Sky Screamer! [F]' };
      }
      if (pos.distanceTo(SNACK_KIOSK_POS) < 4.2 && pos.y >= 5.2) {
        return { type: 'snack_kiosk', label: 'Buy Popcorn & Cold Drink on Sky-Bridge (-₹30, +30 HP)' };
      }
      for (const b of benchSpots) {
        if (Math.abs(pos.y - b.y) < 1.3 && Math.hypot(pos.x - b.x, pos.z - b.z) < 2.2) {
          return { type: 'bench', spot: b, label: b.label };
        }
      }
      return null;
    },

    getRideTransform(rideState, dt = 0.016, moveInput = null, sound = null, particles = null) {
      if (!rideState) return null;

      if (rideState.type === 'coaster') {
        coasterLastRiderAt = (typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001;
        const sf = sampleCoasterFrame(coasterU);
        const seatWorld = sf.pos.clone().addScaledVector(sf.up, 0.42);
        const seatQuat = sf.quat.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
        const eyePov = sf.pos.clone().addScaledVector(sf.up, 1.50).addScaledVector(sf.tang, 0.22);
        const lookPov = eyePov.clone().addScaledVector(sf.tang, 18.0).addScaledVector(sf.up, -0.25);
        const sideRight = sf.tang.clone().cross(sf.up).normalize();
        const chasePos = sf.pos.clone().addScaledVector(sf.up, 3.15).addScaledVector(sf.tang, -9.0).addScaledVector(sideRight, 4.5);
        return {
          pos: seatWorld,
          quat: seatQuat,
          up: sf.up,
          fwd: sf.tang,
          eyePov,
          lookPov,
          chasePos,
          chaseLook: seatWorld.clone().addScaledVector(sf.tang, -1.8),
          speed: coasterSpeed,
          anim: 'coaster_ride',
          rideInfo: {
            mode: coasterMode,
            roundsDone: coasterRoundsDone,
            roundsTarget: coasterRoundsTarget,
            stationTimer: Math.ceil(stationStopTimer),
            exitLocked: coasterMode === 'BOARDING' || coasterMode === 'RIDING',
          },
        };
      }

      if (rideState.type === 'ferris') {
        const cab0 = fwCabins[0];
        cab0.updateMatrixWorld(true);
        const worldCenter = new THREE.Vector3(-0.15, -1.52, -0.38).applyMatrix4(cab0.matrixWorld);
        const eyePov = worldCenter.clone().add(new THREE.Vector3(0, 0.68, 0));
        // Look panoramically out West toward Chandil Dam, Ram Mandir & Hills at cabin altitude!
        const heightNorm = THREE.MathUtils.clamp((worldCenter.y - 4.0) / 36.0, 0, 1);
        sound?.updateFerrisAudio?.(dt, heightNorm, true);
        const lookPov = eyePov.clone().add(new THREE.Vector3(-28.0, -3.5 - heightNorm * 4.0, -14.0));
        const fwd = lookPov.clone().sub(eyePov).normalize();
        return {
          pos: worldCenter,
          quat: new THREE.Quaternion(),
          up: new THREE.Vector3(0, 1, 0),
          fwd,
          eyePov,
          lookPov,
          chasePos: worldCenter.clone().add(new THREE.Vector3(-14.5, 3.2, 13.5)),
          chaseLook: worldCenter,
          anim: 'sit',
        };
      }

      if (rideState.type === 'pirate') {
        piratePivot.updateMatrixWorld(true);
        const worldP = new THREE.Vector3(0.45, -9.85, 0.75).applyMatrix4(piratePivot.matrixWorld);
        const qW = new THREE.Quaternion();
        piratePivot.getWorldQuaternion(qW);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(qW).normalize();
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qW).normalize();
        return {
          pos: worldP,
          quat: qW,
          up,
          chaseUp: new THREE.Vector3(0, 1, 0),
          fwd,
          eyePov: worldP.clone().addScaledVector(up, 0.72),
          lookPov: worldP.clone().addScaledVector(fwd, 12.0).addScaledVector(up, 0.6),
          chasePos: new THREE.Vector3(PS_CX + 13.5, Math.max(4.5, worldP.y + 3.2), PS_CZ + 9.2),
          chaseLook: worldP,
          anim: 'coaster_ride',
        };
      }

      if (rideState.type === 'drop_tower') {
        dropGondola.updateMatrixWorld(true);
        const worldP = new THREE.Vector3(3.04, 0.32, 0).applyMatrix4(dropGondola.matrixWorld);
        const qW = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dropGondola.rotation.y + Math.PI * 0.5);
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qW).normalize();
        const dropSpd = lastDropStage === 'drop' ? 31.0 : 0;
        const eyeShake = lastDropStage === 'drop' ? (Math.random() - 0.5) * 0.035 : 0;
        return {
          pos: worldP,
          quat: qW,
          up: new THREE.Vector3(0, 1, 0),
          fwd,
          speed: dropSpd,
          eyePov: worldP.clone().add(new THREE.Vector3(eyeShake, 0.72, eyeShake)).addScaledVector(fwd, 0.14),
          lookPov: worldP.clone().addScaledVector(fwd, 18.0).add(new THREE.Vector3(0, -6.5, 0)),
          chasePos: new THREE.Vector3(DT_CX + 18.5, Math.max(5.5, dropHeight + 4.8), DT_CZ + 13.5),
          chaseLook: worldP,
          anim: 'coaster_ride',
        };
      }

      if (rideState.type === 'carousel') {
        const h0 = crHorses[0].grp;
        h0.updateMatrixWorld(true);
        const worldP = new THREE.Vector3(0, 0.28, 0).applyMatrix4(h0.matrixWorld);
        const qW = new THREE.Quaternion();
        h0.getWorldQuaternion(qW);
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qW).normalize();
        return {
          pos: worldP,
          quat: qW,
          up: new THREE.Vector3(0, 1, 0),
          fwd,
          eyePov: worldP.clone().add(new THREE.Vector3(0, 0.68, 0)),
          lookPov: worldP.clone().addScaledVector(fwd, 10.0),
          chasePos: new THREE.Vector3(CR_CX + 11.5, 4.5, CR_CZ + 9.5),
          chaseLook: new THREE.Vector3(CR_CX, 2.2, CR_CZ),
          anim: 'ride_bike',
        };
      }

      if (rideState.type === 'swinger') {
        const ch0 = swChairs[0];
        ch0.updateMatrixWorld(true);
        const worldP = new THREE.Vector3(0, -4.55, 0).applyMatrix4(ch0.matrixWorld);
        const qW = new THREE.Quaternion();
        ch0.getWorldQuaternion(qW);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(qW).normalize();
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qW).normalize();
        return {
          pos: worldP,
          quat: qW,
          up,
          fwd,
          eyePov: worldP.clone().addScaledVector(up, 0.68),
          lookPov: worldP.clone().addScaledVector(fwd, 12.0),
          chasePos: new THREE.Vector3(SW_CX + 12.5, 6.2, SW_CZ + 10.5),
          chaseLook: new THREE.Vector3(SW_CX, 4.2, SW_CZ),
          anim: 'sit',
        };
      }

      if (rideState.type === 'ranger_360') {
        rangerPivot.updateMatrixWorld(true);
        const worldP = new THREE.Vector3(-0.85, -7.25, 0).applyMatrix4(rangerPivot.matrixWorld);
        const qW = new THREE.Quaternion();
        rangerPivot.getWorldQuaternion(qW);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(qW).normalize();
        const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qW).normalize();
        return {
          pos: worldP,
          quat: qW,
          up,
          fwd,
          eyePov: worldP.clone().addScaledVector(up, 0.7),
          lookPov: worldP.clone().addScaledVector(fwd, 14.0),
          chasePos: new THREE.Vector3(RG_CX - 13.5, Math.max(4.5, worldP.y + 2.5), RG_CZ + 11.0),
          chaseLook: new THREE.Vector3(RG_CX, RG_PIVOT_Y, RG_CZ),
          anim: 'coaster_ride',
        };
      }

      if (rideState.type === 'bumper_car') {
        const pc = bumperCars[0];
        if (moveInput) {
          const thr = (moveInput.forward ? 1 : 0) - (moveInput.backward ? 1 : 0);
          const str = (moveInput.left ? 1 : 0) - (moveInput.right ? 1 : 0);
          pc.yaw += str * 2.8 * dt;
          const ax = Math.sin(pc.yaw) * thr * 14.0;
          const az = Math.cos(pc.yaw) * thr * 14.0;
          pc.vx = (pc.vx + ax * dt) * Math.exp(-3.2 * dt);
          pc.vz = (pc.vz + az * dt) * Math.exp(-3.2 * dt);
          pc.x += pc.vx * dt;
          pc.z += pc.vz * dt;
          // Bounce inside electric arena walls
          const limX = BC_HALF_W - 1.15;
          const limZ = BC_HALF_D - 1.15;
          if (pc.x < BC_CX - limX) { pc.x = BC_CX - limX; pc.vx = Math.abs(pc.vx) * 0.75; }
          if (pc.x > BC_CX + limX) { pc.x = BC_CX + limX; pc.vx = -Math.abs(pc.vx) * 0.75; }
          if (pc.z < BC_CZ - limZ) { pc.z = BC_CZ - limZ; pc.vz = Math.abs(pc.vz) * 0.75; }
          if (pc.z > BC_CZ + limZ) { pc.z = BC_CZ + limZ; pc.vz = -Math.abs(pc.vz) * 0.75; }
          // Car-to-Car Dodgem Bump Physics!
          for (let j = 1; j < bumperCars.length; j++) {
            const oc = bumperCars[j];
            const dx = pc.x - oc.x;
            const dz = pc.z - oc.z;
            const d = Math.hypot(dx, dz);
            if (d < 1.95 && d > 0.01) {
              const nx = dx / d;
              const nz = dz / d;
              const overlap = 1.95 - d;
              pc.x += nx * overlap * 0.55;
              pc.z += nz * overlap * 0.55;
              oc.x -= nx * overlap * 0.55;
              oc.z -= nz * overlap * 0.55;
              const relSpd = Math.hypot(pc.vx - oc.vx, pc.vz - oc.vz);
              pc.vx = nx * (3.2 + relSpd * 0.5);
              pc.vz = nz * (3.2 + relSpd * 0.5);
              oc.vx = -nx * (3.8 + relSpd * 0.5);
              oc.vz = -nz * (3.8 + relSpd * 0.5);
              sound?.playBumperBoing?.();
              particles?.emitCrashSparks?.(new THREE.Vector3((pc.x + oc.x) * 0.5, 0.45, (pc.z + oc.z) * 0.5));
            }
          }
          pc.mesh.position.set(pc.x, 0.16, pc.z);
          pc.mesh.rotation.y = pc.yaw;
        }
        const worldP = new THREE.Vector3(pc.x, 0.46, pc.z);
        const qW = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pc.yaw);
        const fwd = new THREE.Vector3(Math.sin(pc.yaw), 0, Math.cos(pc.yaw));
        return {
          pos: worldP,
          quat: qW,
          up: new THREE.Vector3(0, 1, 0),
          fwd,
          eyePov: worldP.clone().add(new THREE.Vector3(0, 0.66, 0)),
          lookPov: worldP.clone().addScaledVector(fwd, 12.0),
          chasePos: worldP.clone().addScaledVector(fwd, -5.8).add(new THREE.Vector3(0, 2.8, 0)),
          chaseLook: worldP.clone().addScaledVector(fwd, 3.0),
          anim: 'sit',
        };
      }
      return null;
    },

    getZoneLights(playerPos) {
      if (!playerPos || playerPos.x < 180 || playerPos.x > 280 || playerPos.z < 140 || playerPos.z > 340) return null;
      return parkSpotLight.intensity > 0 ? [parkSpotLight] : null;
    },

    requestOrBoardCoaster() {
      if (coasterMode === 'AMBIENT') {
        coasterMode = 'RECALLING';
        playerQueuedCoaster = true;
        return {
          boarded: false,
          queued: true,
          message: '🐉 Dragon Coaster jahan bhi hai wahan se Station aa raha hai — rukte hi aap baithenge!',
        };
      }
      if (coasterMode === 'RECALLING') {
        playerQueuedCoaster = true;
        return {
          boarded: false,
          queued: true,
          message: '⏳ Dragon Coaster Station pahunchne wala hai — seat reserved!',
        };
      }
      if (coasterMode === 'FINISHED') {
        coasterMode = 'BOARDING';
        stationStopTimer = 15.0;
        coasterRoundsDone = 0;
        rideAccumU = 0;
      }
      if (coasterMode === 'BOARDING') {
        playerSeatedCoaster = true;
        playerQueuedCoaster = false;
        pendingAutoBoard = false;
        if (stationStopTimer < 3.0) stationStopTimer = 3.0;
        return {
          boarded: true,
          queued: false,
          stationTimer: Math.ceil(stationStopTimer),
          act: { type: 'coaster', id: 'coaster_360', exitPos: COASTER_BOARD_POS.clone(), label: 'Surya-Chakra 360° Dragon Coaster' },
        };
      }
      return { boarded: true, queued: false, act: { type: 'coaster', id: 'coaster_360', exitPos: COASTER_BOARD_POS.clone(), label: 'Surya-Chakra 360° Dragon Coaster' } };
    },

    consumePendingAutoBoard() {
      if (!pendingAutoBoard) return null;
      pendingAutoBoard = false;
      playerSeatedCoaster = true;
      return { type: 'coaster', id: 'coaster_360', exitPos: COASTER_BOARD_POS.clone(), label: 'Surya-Chakra 360° Dragon Coaster' };
    },

    isRideExitLocked(rideState) {
      void rideState;
      return { locked: false, btnText: 'Exit [F]' };
    },

    onPlayerExitedRide(type) {
      if (type === 'coaster') {
        playerSeatedCoaster = false;
        playerQueuedCoaster = false;
        pendingAutoBoard = false;
        if (coasterMode === 'FINISHED') {
          coasterMode = 'AMBIENT';
          coasterSpeed = 7.2;
          for (const cr of carRiderRigs) cr.rig.group.visible = true;
          for (const er of exitingRigs) er.rig.group.visible = false;
          for (const wr of waitingRigs) {
            wr.rig.group.visible = true;
            wr.rig.group.position.set(197.6, 2.0, wr.baseZ);
            wr.rig.group.rotation.y = -Math.PI / 2;
            wr.rig.animate('idle', 0.016, 0);
          }
          for (const gd of airGateDoors) gd.mesh.position.z = gd.baseZ;
        }
      }
    },

    getDebugState() {
      return {
        bounds: AMUSEMENT_PARK_BOUNDS,
        nearMandirM: Math.round(Math.hypot(230 - 230, 147 - 118)),
        tunnelZ: TUNNEL_Z_CENTER,
        skyBridgeDeckY: SKY_DECK_Y,
        rides: 7,
        coasterTrackMeters: Math.round(coasterLength),
        coasterVerticalLoopPeakM: 23.6,
        coasterLiftPeakM: 28.5,
        coasterMinTunnelFlyoverY: +minTunnelFlyoverClearanceY.toFixed(2),
        coasterInvertedFrames: coasterFrames.filter((f) => f.up.y < -0.5).length,
        coasterSpeedMS: +coasterSpeed.toFixed(1),
        coasterState: coasterMode,
        coasterStationTimer: +stationStopTimer.toFixed(1),
        coasterRoundsDone,
        coasterRoundsTarget,
        coasterExitLocked: this.isRideExitLocked({ type: 'coaster' }).locked,
        ferrisAngle: +ferrisAngle.toFixed(2),
        rangerAngle: +rangerAngle.toFixed(2),
        walkers: walkers.length,
        bumperCars: bumperCars.length,
      };
    },

    update(dt, playerPos = null, sound = null, hud = null, particles = null, syncedTimeSec = null) {
      const t = Number.isFinite(syncedTimeSec) ? syncedTimeSec : ((typeof performance !== 'undefined' ? performance.now() : Date.now()) * 0.001);
      const realStep = lastWallT >= 0 ? Math.max(0, t - lastWallT) : dt;
      lastWallT = t;
      // Preserve real-time 15s station boarding countdown & express recall on low-FPS/SwiftShader devices,
      // while keeping deterministic tight Node simulation loops (where realStep < dt) untouched via Math.max(dt, ...).
      const wallDt = Math.max(dt, Math.min(0.65, realStep));
      const distDx = playerPos ? Math.max(0, 187 - playerPos.x, playerPos.x - 273) : 0;
      const distDz = playerPos ? Math.max(0, 147 - playerPos.z, playerPos.z - 333) : 0;
      const edgeDist = Math.hypot(distDx, distDz);
      const showPark = !playerPos || (root.visible ? edgeDist < 205 : edgeDist < 190);
      if (root.visible !== showPark) root.visible = showPark;
      const showSil = !showPark && Boolean(playerPos) && edgeDist < 520;
      if (silhouetteGroup.visible !== showSil) silhouetteGroup.visible = showSil;

      if (showPark && edgeDist < 205) {
        // 1. Real Coaster State Machine: AMBIENT -> RECALLING -> BOARDING (15s Unboard/Reboard) -> 5 Continuous Rounds -> FINISHED!
        const nearCoasterSt = isAtCoasterStation(playerPos);
        const enteredCoasterSt = nearCoasterSt && !wasNearCoasterStation;
        wasNearCoasterStation = nearCoasterSt;

        if (enteredCoasterSt && coasterMode === 'AMBIENT' && !playerSeatedCoaster) {
          coasterMode = 'RECALLING';
          hud?.toast('🐉 Surya-Chakra 360° Dragon Coaster wapas Station aa raha hai — 15s ke liye rukega!');
        }

        const sfLead = sampleCoasterFrame(coasterU);
        const onLift = coasterU >= 0.025 && coasterU <= 0.165;
        const inBrakes = coasterU >= 0.895 || coasterU < 0.025;
        let audioPhase = onLift ? 'lift' : inBrakes ? 'brake' : 'fast';

        if (coasterMode === 'RECALLING') {
          const recallDt = Math.min(0.55, wallDt);
          const remU = (STATION_STOP_U - coasterU + 1) % 1;
          const remDist = remU * coasterLength;
          const targetSpd = remDist > 26
            ? THREE.MathUtils.clamp(remDist * 1.15, 42.0, 96.0)
            : THREE.MathUtils.lerp(4.5, 42.0, remDist / 26.0);
          coasterSpeed = THREE.MathUtils.lerp(coasterSpeed, targetSpd, Math.min(1, recallDt * 8.0));
          const stepU = (coasterSpeed / coasterLength) * recallDt;
          if (stepU >= remU || remDist <= 0.45) {
            coasterU = STATION_STOP_U;
            coasterSpeed = 0;
            coasterMode = 'BOARDING';
            stationStopTimer = 15.0;
            coasterRoundsDone = 0;
            rideAccumU = 0;
            audioPhase = 'idle';
            sound?.playCoasterBrakeRelease?.(0.95);
            if (playerQueuedCoaster && nearCoasterSt) {
              playerQueuedCoaster = false;
              pendingAutoBoard = true;
            }
            hud?.toast('🐉 Dragon Coaster Station par ruk gaya! 15s Boarding Open — Purane log utar rahe hain, [F] dabakar baithein!', 4600);
          } else {
            coasterU = (coasterU + stepU) % 1;
          }
        } else if (coasterMode === 'BOARDING' || coasterMode === 'FINISHED') {
          coasterSpeed = 0;
          coasterU = STATION_STOP_U;
          audioPhase = 'idle';
          if (coasterMode === 'BOARDING') {
            stationStopTimer = Math.max(0, stationStopTimer - wallDt);
          }
          const elapsed = coasterMode === 'BOARDING' ? (15.0 - stationStopTimer) : Math.min(6.0, (t % 10));
          // Open air-gates during boarding/finished!
          const gateOpen = coasterMode === 'FINISHED' || (elapsed >= 0.4 && elapsed <= 13.4);
          for (const gd of airGateDoors) {
            const tgtZ = gateOpen ? gd.baseZ + 0.65 : gd.baseZ;
            gd.mesh.position.z = THREE.MathUtils.lerp(gd.mesh.position.z, tgtZ, Math.min(1, dt * 8));
          }
          // Phase 1 (0..5s): Exiting riders step off Cars 1..4 onto East deck; Phase 2 (5..13.5s): New riders board Cars 1..4!
          if (coasterMode === 'BOARDING') {
            const exitProg = THREE.MathUtils.clamp(elapsed / 5.0, 0, 1);
            const boardProg = THREE.MathUtils.clamp((elapsed - 5.0) / 8.2, 0, 1);
            for (let k = 0; k < 4; k++) {
              const ex = exitingRigs[k];
              const wr = waitingRigs[k];
              const seatedRig = carRiderRigs[k]?.rig;
              if (elapsed < 5.0) {
                if (seatedRig) seatedRig.group.visible = false;
                ex.rig.group.visible = true;
                ex.rig.group.position.set(
                  THREE.MathUtils.lerp(194.8, 203.2, exitProg),
                  2.0,
                  ex.baseZ + exitProg * 1.4
                );
                ex.rig.group.rotation.y = Math.PI * 0.42;
                ex.rig.animate('walk', dt, 2.2);
                wr.rig.group.visible = true;
                wr.rig.group.position.set(197.6, 2.0, wr.baseZ);
                wr.rig.group.rotation.y = -Math.PI / 2;
                wr.rig.animate('idle', dt, 0);
              } else {
                ex.rig.group.visible = false;
                if (boardProg < 0.92) {
                  if (seatedRig) seatedRig.group.visible = false;
                  wr.rig.group.visible = true;
                  wr.rig.group.position.set(
                    THREE.MathUtils.lerp(197.6, 194.4, boardProg),
                    THREE.MathUtils.lerp(2.0, 2.85, Math.max(0, (boardProg - 0.55) / 0.37)),
                    wr.baseZ
                  );
                  wr.rig.group.rotation.y = -Math.PI / 2;
                  wr.rig.animate('walk', dt, 2.2);
                } else {
                  wr.rig.group.visible = false;
                  if (seatedRig) seatedRig.group.visible = true;
                }
              }
            }
            updateStationBoard('SURYA-CHAKRA 360° DRAGON', `BOARDING ${Math.ceil(stationStopTimer)}s • 5 ROUNDS`);
            if (stationStopTimer <= 0) {
              for (const ex of exitingRigs) ex.rig.group.visible = false;
              for (const wr of waitingRigs) {
                wr.rig.group.visible = true;
                wr.rig.group.position.set(197.6, 2.0, wr.baseZ);
                wr.rig.group.rotation.y = -Math.PI / 2;
                wr.rig.animate('idle', dt, 0);
              }
              for (const cr of carRiderRigs) cr.rig.group.visible = true;
              for (const gd of airGateDoors) gd.mesh.position.z = gd.baseZ;
              if (playerSeatedCoaster) {
                coasterMode = 'RIDING';
                coasterRoundsDone = 0;
                rideAccumU = 0;
                coasterSpeed = 9.8;
                sound?.playCoasterBrakeRelease?.(0.85);
                hud?.toast('🚀 LAUNCH! Round 1 / 5 Started — Harnesses Locked till 5 Rounds Finish!', 3800);
              } else {
                coasterMode = 'AMBIENT';
                coasterSpeed = 8.0;
                updateStationBoard('SURYA-CHAKRA 360° DRAGON', 'WALK HERE TO CALL TRAIN • 5 ROUNDS');
              }
            }
          } else {
            updateStationBoard('5 ROUNDS COMPLETE!', 'STATION STOP • PRESS [F] TO EXIT');
            for (const cr of carRiderRigs) cr.rig.group.visible = true;
          }
        } else if (coasterMode === 'RIDING') {
          const rideDt = Math.min(0.28, wallDt);
          for (const gd of airGateDoors) gd.mesh.position.z = THREE.MathUtils.lerp(gd.mesh.position.z, gd.baseZ, Math.min(1, dt * 8));
          const finalBrakePhase = rideAccumU >= 4.88;
          if (finalBrakePhase) {
            const remToFive = Math.max(0, 5.0 - rideAccumU);
            const remDistFinal = remToFive * coasterLength;
            const targetSpd = remDistFinal > 2.5
              ? THREE.MathUtils.lerp(4.0, 20.0, Math.min(1, remDistFinal / 45.0))
              : 3.8;
            coasterSpeed = THREE.MathUtils.lerp(coasterSpeed, targetSpd, Math.min(1, rideDt * 5.0));
            audioPhase = 'brake';
          } else if (onLift) {
            coasterSpeed = THREE.MathUtils.lerp(coasterSpeed, 7.8, Math.min(1, rideDt * 5.0));
          } else if (inBrakes) {
            // Keep fly-through momentum nonstop across station for Rounds 1..4 ("lagatar 5 round")!
            coasterSpeed = THREE.MathUtils.lerp(coasterSpeed, 18.0, Math.min(1, rideDt * 3.5));
            audioPhase = 'fast';
          } else {
            const aGrav = -9.81 * 1.45 * sfLead.tang.y - 0.0016 * coasterSpeed * coasterSpeed - 0.02;
            coasterSpeed = THREE.MathUtils.clamp(coasterSpeed + aGrav * rideDt, 12.2, 36.0);
          }

          const du = (coasterSpeed / coasterLength) * rideDt;
          coasterU = (coasterU + du) % 1;
          rideAccumU += du;
          const lapFloor = Math.min(coasterRoundsTarget, Math.floor(rideAccumU + 0.002));
          if (lapFloor > coasterRoundsDone && lapFloor < coasterRoundsTarget) {
            coasterRoundsDone = lapFloor;
            hud?.toast(`🐉 Round ${coasterRoundsDone + 1} / ${coasterRoundsTarget}! Hold Tight for 360° Loops!`, 2600);
          }
          updateStationBoard(`ROUND ${Math.min(coasterRoundsTarget, coasterRoundsDone + 1)} / 5 ACTIVE`, 'HARNESS LOCKED • 360° THRILL');
          if (rideAccumU >= coasterRoundsTarget) {
            coasterRoundsDone = coasterRoundsTarget;
            coasterU = STATION_STOP_U;
            coasterSpeed = 0;
            coasterMode = 'FINISHED';
            stationStopTimer = 15.0;
            audioPhase = 'idle';
            sound?.playCoasterBrakeRelease?.(0.95);
            hud?.toast('🎉 5 Rounds Complete! Dragon Coaster Station par ruk gaya hai — ab [F] dabakar utar sakte hain!', 5000);
          }
        } else {
          // AMBIENT continuous open-world cruise when player is NOT at the Dragon Coaster station!
          for (const gd of airGateDoors) gd.mesh.position.z = THREE.MathUtils.lerp(gd.mesh.position.z, gd.baseZ, Math.min(1, dt * 8));
          updateStationBoard('SURYA-CHAKRA 360° DRAGON', 'WALK HERE TO CALL TRAIN • 5 ROUNDS');
          if (onLift) {
            coasterSpeed = THREE.MathUtils.lerp(coasterSpeed, 7.2, Math.min(1, dt * 5.0));
          } else if (inBrakes) {
            coasterSpeed = THREE.MathUtils.lerp(coasterSpeed, 7.6, Math.min(1, dt * 4.5));
          } else {
            const aGrav = -9.81 * 1.45 * sfLead.tang.y - 0.0016 * coasterSpeed * coasterSpeed - 0.02;
            coasterSpeed = THREE.MathUtils.clamp(coasterSpeed + aGrav * dt, 11.8, 35.5);
          }
          coasterU = (coasterU + (coasterSpeed / coasterLength) * dt) % 1;
        }

        for (let c = 0; c < coasterCars.length; c++) {
          const carU = coasterU - c * (2.68 / coasterLength);
          const cf = sampleCoasterFrame(carU);
          coasterCars[c].position.copy(cf.pos);
          coasterCars[c].quaternion.copy(cf.quat);
        }
        if (dragonJawMesh) {
          dragonJawMesh.rotation.x = 0.08 + Math.sin(t * 4.5) * 0.08 + Math.min(0.18, Math.max(0, coasterSpeed - 7) * 0.006);
        }
        for (const wh of coasterWheels) {
          wh.rotation.x -= coasterSpeed * dt * 6.5;
        }
        for (const cr of carRiderRigs) {
          cr.rig.animate('coaster_ride', dt, 0);
        }
        const ridingNow = (t - coasterLastRiderAt) < 0.45;
        if (sound?.updateCoasterAudio) {
          sound.updateCoasterAudio(dt, {
            edgeDist,
            isRiding: ridingNow,
            phase: audioPhase,
            speed: coasterSpeed,
            speedNorm: THREE.MathUtils.clamp((coasterSpeed - 6.0) / 28.0, 0, 1),
          });
        }

        // 2. Ferris Wheel Smooth Rotation + Gravity-Leveled Cabins with Subtle Pendulum Sway & Bottom Drive Wheels
        ferrisAngle += 0.21 * dt;
        ferrisRotor.rotation.z = ferrisAngle;
        for (let c = 0; c < fwCabins.length; c++) {
          fwCabins[c].rotation.z = -ferrisAngle + Math.sin(t * 1.35 + c * 0.65) * 0.025;
        }
        for (const fdw of fwDriveWheels) fdw.rotation.z -= dt * 8.8;

        // 3. Pirate Ship Real Gravity Pendulum (±71° Peak Hang-Time + Thrilling Bottom Acceleration & Drive Tire Kick)
        piratePhase += dt * 1.38;
        const pSin = Math.sin(piratePhase);
        const swingTheta = 1.24 * Math.sign(pSin) * (1 - Math.pow(1 - Math.abs(pSin), 1.38));
        piratePivot.rotation.x = swingTheta;
        const swingVel = Math.abs(Math.cos(piratePhase));
        const tireDir = Math.cos(piratePhase);
        const inTireZone = Math.abs(swingTheta) < 0.34;
        for (const dw of psDriveWheels) dw.rotation.x += tireDir * dt * (inTireZone ? 14.0 : 2.5);
        for (const pr of psRiders) pr.animate('coaster_ride', dt, 0);
        for (const dr of dtRiders) dr.animate('coaster_ride', dt, 0);
        rRider.animate('coaster_ride', dt, 0);

        // 4. 63m Giant Intamin Gyro-Drop Tower (Winch Climb + Gyro Rotate -> Catch-Car Release -> 112 km/h Freefall & Magnetic Eddy Brakes!)
        dropCycle = (t % 16.0) / 16.0;
        let curDropStage = 'idle';
        let catchY = DT_DROP_BOT + 2.35;
        if (dropCycle < 0.48) {
          const uClimb = dropCycle / 0.48;
          dropHeight = THREE.MathUtils.lerp(DT_DROP_BOT, DT_DROP_TOP, uClimb);
          catchY = dropHeight + 2.35;
          dropGondola.rotation.y += 0.36 * dt;
          for (const sh of dtSheaves) sh.rotation.z -= dt * 4.2;
          catchLatchLamp.material.emissive.setHex(0x16a34a);
          curDropStage = 'climb';
        } else if (dropCycle < 0.64) {
          dropHeight = DT_DROP_TOP;
          catchY = DT_DROP_TOP + 2.35;
          const flashRed = Math.sin(t * 16) > 0;
          catchLatchLamp.material.emissive.setHex(flashRed ? 0xef4444 : 0xf59e0b);
          curDropStage = 'lock';
        } else if (dropCycle < 0.72) {
          // Real accelerating gravity plunge (54.5m -> 15.0m into Copper Eddy-Current Magnetic Brakes!)
          const du = (dropCycle - 0.64) / 0.08;
          dropHeight = THREE.MathUtils.lerp(DT_DROP_TOP, 14.8, du * du);
          catchY = DT_DROP_TOP + 2.35;
          catchLatchLamp.material.emissive.setHex(0xdc2626);
          curDropStage = 'drop';
        } else if (dropCycle < 0.78) {
          // Smooth Copper Eddy-Current Magnetic Brake Arrest (14.8m -> 1.65m!)
          const db = (dropCycle - 0.72) / 0.06;
          dropHeight = THREE.MathUtils.lerp(14.8, DT_DROP_BOT, 1 - Math.pow(1 - db, 2.2));
          catchY = THREE.MathUtils.lerp(DT_DROP_TOP + 2.35, 36.0, db);
          curDropStage = 'drop';
        } else {
          // Boarding rest while separate Catch-Car descends cleanly & clicks latched!
          dropHeight = DT_DROP_BOT;
          const dc = (dropCycle - 0.78) / 0.22;
          catchY = THREE.MathUtils.lerp(36.0, DT_DROP_BOT + 2.35, Math.min(1, dc / 0.72));
          for (const sh of dtSheaves) sh.rotation.z += dt * 3.8;
          catchLatchLamp.material.emissive.setHex(dc >= 0.72 ? 0x16a34a : 0xf59e0b);
          if (dc >= 0.72) curDropStage = 'latch';
        }
        dropGondola.position.y = dropHeight;
        dtCatchCar.position.y = catchY;
        const cableTopY = DT_TOWER_H + 0.85;
        const cableSpan = Math.max(0.5, cableTopY - (catchY + 0.35));
        for (const cb of dtCables) {
          cb.mesh.scale.y = cableSpan;
          cb.mesh.position.y = (cableTopY + catchY + 0.35) * 0.5;
        }
        if (curDropStage !== lastDropStage) {
          lastDropStage = curDropStage;
          if (edgeDist < 68 && sound?.playDropTowerCue) {
            sound.playDropTowerCue(curDropStage, Math.max(0.25, 1 - edgeDist / 68));
          }
        }

        // 5. Royal Carousel + Galloping Horses + Calliope Waltz
        carouselAngle += 0.55 * dt;
        carouselGroup.rotation.y = carouselAngle;
        for (const h of crHorses) {
          h.grp.position.y = 1.15 + Math.sin(t * 3.8 + h.phase) * 0.42;
        }
        if (sound?.updateCarouselAudio && playerPos) {
          sound.updateCarouselAudio(dt, Math.hypot(playerPos.x - CR_CX, playerPos.z - CR_CZ));
        }

        // 6. Flying Wave Swinger Tilted Crown & Centrifugal Swing-Outs
        swingerAngle += 1.35 * dt;
        swRotor.rotation.y = swingerAngle;
        swRotor.rotation.x = Math.sin(t * 0.45) * 0.14;
        for (const piv of swChairs) {
          piv.rotation.z = 0.58;
        }

        // 7. 360° Sky Screamer Inverter Arm (Swings -> Full 360° Continuous Revolutions!)
        rangerTime += dt;
        const rMod = rangerTime % 14.0;
        if (rMod < 5.0) {
          rangerAngle = Math.sin(rMod * 1.9) * 1.45;
        } else {
          rangerAngle += 1.95 * dt;
        }
        rangerPivot.rotation.x = rangerAngle;
        if (sound?.updatePirateShipAndRangerAudio) {
          sound.updatePirateShipAndRangerAudio(dt, Math.max(swingVel, rMod >= 5.0 ? 0.85 : 0.3), edgeDist);
        }

        // 8. AI Bumper Cars Bouncing Inside Electric Arena
        for (let b = 1; b < bumperCars.length; b++) {
          const c = bumperCars[b];
          c.x += c.vx * dt;
          c.z += c.vz * dt;
          const limX = BC_HALF_W - 1.15;
          const limZ = BC_HALF_D - 1.15;
          if (c.x < BC_CX - limX) { c.x = BC_CX - limX; c.vx = Math.abs(c.vx); }
          if (c.x > BC_CX + limX) { c.x = BC_CX + limX; c.vx = -Math.abs(c.vx); }
          if (c.z < BC_CZ - limZ) { c.z = BC_CZ - limZ; c.vz = Math.abs(c.vz); }
          if (c.z > BC_CZ + limZ) { c.z = BC_CZ + limZ; c.vz = -Math.abs(c.vz); }
          for (let j = b + 1; j < bumperCars.length; j++) {
            const o = bumperCars[j];
            const dx = c.x - o.x;
            const dz = c.z - o.z;
            const d = Math.hypot(dx, dz);
            if (d < 1.9 && d > 0.01) {
              const nx = dx / d;
              const nz = dz / d;
              c.vx = nx * 3.8;
              c.vz = nz * 3.8;
              o.vx = -nx * 3.8;
              o.vz = -nz * 3.8;
            }
          }
          c.yaw = Math.atan2(c.vx, c.vz);
          c.mesh.position.set(c.x, 0.16, c.z);
          c.mesh.rotation.y = c.yaw;
        }

        // 9. Walking Park Crowd (including crossing the z=260 Sky-Park Overpass Bridge!)
        for (const w of walkers) {
          const span = Math.abs(w.zB - w.zA);
          const prog = ((t * w.speed + w.phase * 12) % (span * 2)) / span;
          const fwd = prog <= 1.0;
          const lz = fwd ? THREE.MathUtils.lerp(w.zA, w.zB, prog) : THREE.MathUtils.lerp(w.zB, w.zA, prog - 1.0);
          let wy = 0.04;
          if (lz >= 232.0 && lz <= 249.5) wy = 0.04 + ((lz - 232.0) / 17.5) * (SKY_DECK_Y - 0.04);
          else if (lz > 249.5 && lz < 270.5) wy = SKY_DECK_Y;
          else if (lz >= 270.5 && lz <= 288.0) wy = 0.04 + ((288.0 - lz) / 17.5) * (SKY_DECK_Y - 0.04);
          w.rig.group.position.set(w.x, wy, lz);
          w.rig.group.rotation.y = (fwd ? (w.zB > w.zA ? 0 : Math.PI) : (w.zA > w.zB ? 0 : Math.PI));
          w.rig.animate('walk', dt, 2.0);
        }
      } else if (sound?.updateCoasterAudio) {
        sound.updateCoasterAudio(dt, { edgeDist, isRiding: false, phase: 'idle', speed: 0, speedNorm: 0 });
      }

      if (sound?.updateAmusementParkAmbience) {
        sound.updateAmusementParkAmbience(dt, edgeDist);
      }
      const isNight = Boolean(map.skyWeather?.isNight?.() || map.skyWeather?.dayMode === 'night');
      festivalBulbMat.emissiveIntensity = isNight ? 3.4 : 0.72;
      shipLanternMat.emissiveIntensity = isNight ? 2.95 : 0.95;
      if (parkSpotLight) {
        parkSpotLight.intensity = (isNight && edgeDist < 140) ? 28 : 0;
      }
    },
  };
}
