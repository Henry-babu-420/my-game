import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAtlasSignMesh, createDynamicSignTexture, updateDynamicSignTexture } from './Textures.js';
import { applyClubFloorShader, applyInteriorParallaxGlass, applyWorldBoxUVs } from './PBRMaps.js';

export const CLUB_CX = -242;
export const CLUB_CZ = 198;
export const CLUB_STAGE_Y = 1.85;

export const DJ_KABIR_POS = new THREE.Vector3(CLUB_CX, CLUB_STAGE_Y, 217.2);
export const DJ_CONSOLE_FRONT_POS = new THREE.Vector3(CLUB_CX, CLUB_STAGE_Y, 213.8);
export const BARTENDER_POS = new THREE.Vector3(-268.2, 0.04, 193.0);
export const BOUNCER_1_POS = new THREE.Vector3(-249.2, 0.04, 160.2);
export const BOUNCER_2_POS = new THREE.Vector3(-234.8, 0.04, 160.2);

function makeSoftRadialDataTex(size = 32, warm = false) {
  const data = new Uint8Array(size * size * 4);
  const half = size * 0.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - half) / half;
      const dy = (y + 0.5 - half) / half;
      const d = Math.min(1, Math.hypot(dx, dy));
      const a = Math.pow(Math.max(0, 1 - d), warm ? 1.8 : 2.1);
      const i = (y * size + x) * 4;
      data[i] = 255;
      data[i + 1] = warm ? Math.round(180 + 75 * (1 - d)) : 246;
      data[i + 2] = warm ? Math.round(70 + 170 * (1 - d)) : 255;
      data[i + 3] = Math.round(a * 255);
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

let CACHED_FLAME_TEX = null;
let CACHED_FOG_TEX = null;
let CACHED_EMBER_TEX = null;

function createFlameSpriteTexture() {
  if (CACHED_FLAME_TEX) return CACHED_FLAME_TEX;
  if (typeof document === 'undefined') {
    CACHED_FLAME_TEX = makeSoftRadialDataTex(32, true);
    return CACHED_FLAME_TEX;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  // Tapered multi-tongued roaring fire plume: bright incandescent core + forked crimson tips
  const tongues = [
    [64, 78, 34, 46, 'rgba(255, 252, 224, 0.98)', 'rgba(255, 198, 52, 0.88)', 'rgba(255, 78, 8, 0.48)', 'rgba(180, 16, 0, 0)'],
    [52, 56, 22, 48, 'rgba(255, 232, 140, 0.78)', 'rgba(255, 124, 18, 0.56)', 'rgba(225, 38, 4, 0.24)', 'rgba(150, 0, 0, 0)'],
    [76, 52, 20, 46, 'rgba(255, 228, 130, 0.74)', 'rgba(255, 114, 16, 0.52)', 'rgba(215, 32, 4, 0.22)', 'rgba(150, 0, 0, 0)'],
    [64, 34, 18, 34, 'rgba(255, 200, 72, 0.62)', 'rgba(255, 92, 10, 0.42)', 'rgba(200, 22, 0, 0.16)', 'rgba(130, 0, 0, 0)'],
  ];
  for (const [cx, cy, rx, ry, c0, c1, c2, c3] of tongues) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / 64, ry / 64);
    const g = ctx.createRadialGradient(0, 14, 2, 0, -4, 62);
    g.addColorStop(0, c0);
    g.addColorStop(0.28, c1);
    g.addColorStop(0.62, c2);
    g.addColorStop(1, c3);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  CACHED_FLAME_TEX = tex;
  return tex;
}

function createFogSpriteTexture() {
  if (CACHED_FOG_TEX) return CACHED_FOG_TEX;
  if (typeof document === 'undefined') {
    CACHED_FOG_TEX = makeSoftRadialDataTex(32, false);
    return CACHED_FOG_TEX;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  const puffs = [
    [64, 64, 56, 0.42],
    [45, 58, 38, 0.34],
    [84, 60, 38, 0.32],
    [60, 44, 34, 0.30],
    [52, 80, 40, 0.30],
    [78, 78, 38, 0.28],
  ];
  for (const [px, py, r, a] of puffs) {
    const g = ctx.createRadialGradient(px, py, r * 0.08, px, py, r);
    g.addColorStop(0, `rgba(238, 248, 255, ${a})`);
    g.addColorStop(0.52, `rgba(204, 232, 255, ${a * 0.62})`);
    g.addColorStop(1, 'rgba(175, 212, 245, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  CACHED_FOG_TEX = tex;
  return tex;
}

function createEmberSpriteTexture() {
  if (CACHED_EMBER_TEX) return CACHED_EMBER_TEX;
  if (typeof document === 'undefined') {
    CACHED_EMBER_TEX = makeSoftRadialDataTex(16, true);
    return CACHED_EMBER_TEX;
  }
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255, 252, 220, 1)');
  g.addColorStop(0.4, 'rgba(255, 168, 38, 0.85)');
  g.addColorStop(1, 'rgba(255, 60, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  CACHED_EMBER_TEX = tex;
  return tex;
}

function createBottleGeometry() {
  const pts = [
    new THREE.Vector2(0.001, -0.22),
    new THREE.Vector2(0.115, -0.22),
    new THREE.Vector2(0.122, -0.17),
    new THREE.Vector2(0.122, 0.04),
    new THREE.Vector2(0.088, 0.11),
    new THREE.Vector2(0.044, 0.16),
    new THREE.Vector2(0.040, 0.25),
    new THREE.Vector2(0.046, 0.27),
    new THREE.Vector2(0.001, 0.27),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

export function buildVIPDJClub(map) {
  const clubExtRoot = new THREE.Group();
  const clubIntRoot = new THREE.Group();
  map.scene.add(clubExtRoot, clubIntRoot);
  const scene = clubIntRoot;
  const tex = map?.textures || {};
  const clubUniforms = {
    uClubTime: { value: 0 },
    uPyroBoost: { value: 0 },
  };
  const clubIntBounds = new THREE.Sphere(new THREE.Vector3(CLUB_CX, 5.0, 196.0), 46.0);

  const darkWallMat = new THREE.MeshStandardMaterial({
    color: 0x10131c,
    normalMap: tex.plasterNormalTex || null,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: tex.plasterRoughnessTex || null,
    roughness: 0.85,
    metalness: 0.06,
    envMapIntensity: 0.08,
  });
  const darkFloorMat = applyClubFloorShader(new THREE.MeshStandardMaterial({
    color: 0x161c28,
    normalMap: tex.clubTileNormalTex || tex.marbleNormalTex || null,
    normalScale: new THREE.Vector2(0.92, 0.92),
    roughnessMap: tex.clubTileRoughnessTex || tex.marbleRoughnessTex || null,
    roughness: 0.14,
    metalness: 0.34,
    envMapIntensity: 1.9,
  }), clubUniforms, false);
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0ea,
    roughness: 0.16,
    metalness: 0.92,
    envMapIntensity: 1.65,
  });
  const brushedMetalMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0x6c7686,
    normalMap: tex.steelNormalTex || null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: tex.steelRoughnessTex || null,
    roughness: 0.26,
    metalness: 0.88,
    envMapIntensity: 1.78,
  }), 0.55, 0.55);
  const clubTrussMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    map: tex.steelTrussTex || null,
    normalMap: tex.steelTrussNormalTex || tex.steelNormalTex || null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: tex.steelTrussRoughnessTex || tex.steelRoughnessTex || null,
    roughness: 0.36,
    metalness: 0.88,
    envMapIntensity: 1.75,
  }), 0.52, 0.52);
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b446,
    roughness: 0.20,
    metalness: 0.88,
    envMapIntensity: 1.6,
  });
  const velvetRedMat = new THREE.MeshStandardMaterial({
    color: 0x7c1026,
    roughness: 0.78,
    metalness: 0.06,
  });
  const tuftedLeatherMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0x5c0c20,
    normalMap: tex.tuftedLeatherNormalTex || tex.plasterNormalTex || null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: tex.tuftedLeatherRoughnessTex || tex.plasterRoughnessTex || null,
    roughness: 0.44,
    metalness: 0.08,
    envMapIntensity: 0.85,
  }), 0.85, 0.85);
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x22e8ff,
    emissive: 0x00d8ff,
    emissiveIntensity: 2.35,
    roughness: 0.2,
  });
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xff2bb5,
    emissive: 0xff149e,
    emissiveIntensity: 1.15,
    roughness: 0.24,
  });
  const neonPurpleMat = new THREE.MeshStandardMaterial({
    color: 0x9b4dff,
    emissive: 0x7b22ff,
    emissiveIntensity: 2.15,
    roughness: 0.25,
  });
  const barTopMat = new THREE.MeshStandardMaterial({
    color: 0x171c26,
    normalMap: tex.clubTileNormalTex || null,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap: tex.clubTileRoughnessTex || null,
    roughness: 0.08,
    metalness: 0.40,
    envMapIntensity: 2.0,
  });

  const extBatches = new Map();
  const intBatches = new Map();
  const queueStatic = (geo, mat, queue, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, disposeGeo = true) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (rx) g.rotateX(rx);
    if (ry) g.rotateY(ry);
    if (rz) g.rotateZ(rz);
    if (x || y || z) g.translate(x, y, z);
    let bucket = queue.get(mat);
    if (!bucket) {
      bucket = [];
      queue.set(mat, bucket);
    }
    bucket.push(g);
    if (disposeGeo) geo.dispose();
  };
  const flushClubBatches = (queue, parentGroup, receiveShadow = true) => {
    for (const [mat, arr] of queue.entries()) {
      if (!arr.length) continue;
      const merged = mergeGeometries(arr, false);
      for (const g of arr) g.dispose();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = receiveShadow;
      parentGroup.add(mesh);
    }
    queue.clear();
  };

  const addBox = (w, h, d, x, y, z, mat, collide = false, opts = {}) => {
    queueStatic(
      new THREE.BoxGeometry(w, h, d),
      mat,
      opts.ext ? extBatches : intBatches,
      x,
      y,
      z,
      opts.rx || 0,
      opts.ry || 0,
      opts.rz || 0,
      true
    );
    if (collide) {
      map.addCollider(x, z, w, d, y - h / 2, y + h / 2, opts.tag || 'dj_club');
    }
    return null;
  };

  // 1. Sleek Outdoor Valet Plaza & Red Carpet Entry Apron joining Campus Ave (Z=140)
  const plaza = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 26),
    new THREE.MeshStandardMaterial({ color: 0x1b1f29, map: map.textures.concreteTex, roughness: 0.65, metalness: 0.15 })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(CLUB_CX, 0.024, 152);
  plaza.receiveShadow = true;
  clubExtRoot.add(plaza);
  addBox(7.2, 0.035, 16.0, CLUB_CX, 0.03, 155, velvetRedMat, false, { ext: true });

  // Stanchion Rope Posts leading up to Open Entrance Portal (batched in extBatches)
  for (const sx of [-1, 1]) {
    for (const sz of [150, 155, 160]) {
      queueStatic(new THREE.CylinderGeometry(0.06, 0.12, 0.96, 8), goldMat, extBatches, CLUB_CX + sx * 4.2, 0.48, sz);
    }
    addBox(0.06, 0.06, 10.2, CLUB_CX + sx * 4.2, 0.82, 155, velvetRedMat, false, { ext: true });
  }

  // 2. Massive Interior Arena Shell (X=-274..-210, Z=162..230, H=10.6m)
  const arenaFloor = new THREE.Mesh(new THREE.PlaneGeometry(64, 68), darkFloorMat);
  arenaFloor.rotation.x = -Math.PI / 2;
  arenaFloor.position.set(CLUB_CX, 0.03, 196);
  arenaFloor.receiveShadow = false;
  clubIntRoot.add(arenaFloor);

  // Sunlit Miami / Art-Deco Cream Architectural Materials for Exterior Skyline Facade (keeps inside 100% dark!)
  const creamExtMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
    color: 0xf1ebe0,
    map: tex.plasterTex || null,
    normalMap: tex.plasterNormalTex || null,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: tex.plasterRoughnessTex || null,
    roughness: 0.88,
    metalness: 0.04,
  }), 0.22, 0.22, 1.0);
  const creamBalconyMat = new THREE.MeshStandardMaterial({
    color: 0xf5f2eb,
    map: tex.concreteTex || null,
    normalMap: tex.concreteNormalTex || null,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughness: 0.84,
    metalness: 0.05,
  });
  const extAoMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.96,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const extGlassMat = applyInteriorParallaxGlass(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.corporateGlassTex || null,
    normalMap: tex.corporateGlassNormalTex || null,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: tex.corporateGlassRoughnessTex || null,
    roughness: 0.06,
    metalness: 0.22,
    envMapIntensity: 2.35,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: tex.corporateGlassEmissiveTex || null,
    emissiveIntensity: 0.18,
  }), 0.14, 0.14);

  // Inner Dark Shell Walls (inside intBatches -> dark moody DJ show) + Bright Art-Deco Cream & Glass Exterior Shell (extBatches!)
  addBox(25.0, 10.6, 0.65, -261.5, 5.3, 162.35, darkWallMat, false);
  addBox(25.0, 10.6, 0.65, -222.5, 5.3, 162.35, darkWallMat, false);
  addBox(14.5, 5.0, 0.65, CLUB_CX, 8.1, 162.35, darkWallMat, false);
  addBox(0.65, 10.6, 67.2, -273.65, 5.3, 196.0, darkWallMat, false);
  addBox(0.65, 10.6, 67.2, -210.35, 5.3, 196.0, darkWallMat, false);
  addBox(64.0, 10.6, 0.65, CLUB_CX, 5.3, 229.65, darkWallMat, false);
  addBox(64.0, 0.4, 68.0, CLUB_CX, 10.45, 196.0, darkWallMat, false);

  addBox(25.0, 10.6, 0.85, -261.5, 5.3, 161.65, creamExtMat, true, { ext: true });
  addBox(25.0, 10.6, 0.85, -222.5, 5.3, 161.65, creamExtMat, true, { ext: true });
  addBox(14.5, 5.0, 0.85, CLUB_CX, 8.1, 161.65, creamExtMat, false, { ext: true });
  addBox(0.85, 10.6, 68.8, -274.35, 5.3, 196.0, creamExtMat, true, { ext: true });
  addBox(0.85, 10.6, 68.8, -209.65, 5.3, 196.0, creamExtMat, true, { ext: true });
  addBox(65.6, 10.6, 0.85, CLUB_CX, 5.3, 230.35, creamExtMat, true, { ext: true });
  addBox(66.4, 0.55, 70.0, CLUB_CX, 10.82, 196.0, creamBalconyMat, false, { ext: true });
  // Ground Ambient Darkening Apron around Club Perimeter
  addBox(67.2, 0.05, 71.2, CLUB_CX, 0.03, 196.0, extAoMat, false, { ext: true });
  // Recessed Reflective Blue Sky-Lounge Curtain Glass Bands around South (z=230.9), East (x=-209.1), West (-274.9) & North flanks!
  addBox(63.4, 4.1, 0.32, CLUB_CX, 7.65, 230.9, extGlassMat, false, { ext: true });
  addBox(63.4, 2.8, 0.32, CLUB_CX, 2.4, 230.9, extGlassMat, false, { ext: true });
  addBox(0.32, 4.1, 66.4, -209.1, 7.65, 196.0, extGlassMat, false, { ext: true });
  addBox(0.32, 2.8, 66.4, -209.1, 2.4, 196.0, extGlassMat, false, { ext: true });
  addBox(0.32, 4.1, 66.4, -274.9, 7.65, 196.0, extGlassMat, false, { ext: true });
  addBox(22.6, 4.1, 0.32, -261.5, 7.65, 161.15, extGlassMat, false, { ext: true });
  addBox(22.6, 4.1, 0.32, -222.5, 7.65, 161.15, extGlassMat, false, { ext: true });
  // Projecting Miami Perimeter Terrace Ledges + Rooftop Parapet Coping (strictly OUTSIDE interior hall!)
  addBox(68.2, 0.28, 2.0, CLUB_CX, 5.15, 231.5, creamBalconyMat, false, { ext: true });
  addBox(2.0, 0.28, 71.0, -208.5, 5.15, 196.0, creamBalconyMat, false, { ext: true });
  addBox(2.0, 0.28, 71.0, -275.5, 5.15, 196.0, creamBalconyMat, false, { ext: true });
  addBox(26.4, 0.28, 1.8, -262.0, 5.15, 160.8, creamBalconyMat, false, { ext: true });
  addBox(26.4, 0.28, 1.8, -222.0, 5.15, 160.8, creamBalconyMat, false, { ext: true });
  addBox(67.2, 0.65, 1.4, CLUB_CX, 11.35, 230.6, creamBalconyMat, false, { ext: true });
  addBox(67.2, 0.65, 1.4, CLUB_CX, 11.35, 161.4, creamBalconyMat, false, { ext: true });
  addBox(1.4, 0.65, 69.2, -209.4, 11.35, 196.0, creamBalconyMat, false, { ext: true });
  addBox(1.4, 0.65, 69.2, -274.6, 11.35, 196.0, creamBalconyMat, false, { ext: true });
  addBox(68.2, 0.14, 0.35, CLUB_CX, 5.32, 232.4, neonCyanMat, false, { ext: true });
  addBox(0.35, 0.14, 71.2, -207.6, 5.32, 196.0, neonPinkMat, false, { ext: true });
  for (let px = -270; px <= -214; px += 9.2) {
    addBox(0.85, 11.4, 0.75, px, 5.7, 231.05, creamBalconyMat, false, { ext: true });
    if (Math.abs(px - CLUB_CX) >= 9.5) addBox(0.85, 11.4, 0.75, px, 5.7, 161.05, creamBalconyMat, false, { ext: true });
  }
  for (let pz = 166; pz <= 226; pz += 10.0) {
    addBox(0.75, 11.4, 0.85, -208.95, 5.7, pz, creamBalconyMat, false, { ext: true });
    addBox(0.75, 11.4, 0.85, -275.05, 5.7, pz, creamBalconyMat, false, { ext: true });
  }
  // Iconic Curved Miami Glass & Concrete Rotunda Tower on Outer SE Corner (-206.4, 226.4, strictly outside interior!)
  queueStatic(new THREE.CylinderGeometry(4.1, 4.1, 14.4, 20), extGlassMat, extBatches, -206.4, 7.2, 226.4, 0, 0, 0, true);
  for (const ry of [5.15, 10.8, 14.4]) {
    queueStatic(new THREE.CylinderGeometry(5.1, 5.1, 0.34, 20), creamBalconyMat, extBatches, -206.4, ry, 226.4, 0, 0, 0, true);
  }
  addBox(12.0, 2.2, 8.0, -248, 12.1, 194, creamBalconyMat, false, { ext: true }); // Rooftop HVAC penthouse
  for (const ax of [-258, -236, -224]) addBox(1.8, 1.1, 1.4, ax, 11.6, 212, brushedMetalMat, false, { ext: true });

  for (const [sx, sy, sz, sRot] of [[-242, 9.8, 231.45, 0], [-208.35, 9.8, 196, Math.PI / 2]]) {
    const sMesh = createAtlasSignMesh(16.5, 2.4, 'CLUB CHANDIL • SKY LOUNGE', '#112238', '#52efff', 'ROOFTOP BAR • LIVE DJ • CROSSROADS PLAZA', true, sRot);
    sMesh.position.set(sx, sy, sz);
    clubExtRoot.add(sMesh);
  }

  // Exterior Architectural Neon Frame & Huge Glowing Club Marquee Signboard (never block center portal!)
  addBox(0.55, 5.8, 0.55, -249.2, 2.9, 161.2, neonCyanMat, false, { ext: true });
  addBox(0.55, 5.8, 0.55, -234.8, 2.9, 161.2, neonPinkMat, false, { ext: true });
  addBox(15.2, 0.35, 0.55, CLUB_CX, 5.7, 161.1, neonPinkMat, false, { ext: true });
  for (let nx = -270; nx <= -214; nx += 14) {
    if (Math.abs(nx - CLUB_CX) < 9.5) continue;
    addBox(0.28, 9.6, 0.35, nx, 5.0, 161.1, Math.abs(nx) % 28 === 0 ? neonCyanMat : neonPurpleMat, false, { ext: true });
  }

  const clubSign = createAtlasSignMesh(18.0, 3.2, 'CLUB CHANDIL VIP', '#0d061f', '#49f3ff', 'LIVE DJ • PYRO & FOG SHOW • DARU BAR', true, Math.PI);
  clubSign.position.set(CLUB_CX, 7.65, 160.95);
  clubExtRoot.add(clubSign);

  // 3. Reflective Dark Tiled Dance Floor (Obsidian Tempered Glass Tiles with Variable Roughness & Neon Under-Rim!)
  const gridN = 8;
  const tileSpan = 4.0;
  const tileGeo = new THREE.BoxGeometry(tileSpan - 0.16, 0.045, tileSpan - 0.16);
  const floorTileMat = applyClubFloorShader(new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: tex.clubTileNormalTex || tex.marbleNormalTex || null,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: tex.clubTileRoughnessTex || tex.marbleRoughnessTex || null,
    roughness: 0.24,
    metalness: 0.22,
    envMapIntensity: 0.72,
  }), clubUniforms, true);
  const eqCellMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.16,
    metalness: 0.18,
  });
  eqCellMat.customProgramCacheKey = () => 'dj-eq-cell';
  eqCellMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance += diffuseColor.rgb * 1.48;\n#endif'
    );
  };
  const bottleGlassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.06,
    metalness: 0.20,
    envMapIntensity: 2.25,
  });
  bottleGlassMat.customProgramCacheKey = () => 'dj-bottle-glass';
  bottleGlassMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n  float bFres = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 1.4);\n  totalEmissiveRadiance += diffuseColor.rgb * (0.62 + bFres * 0.85);\n#endif'
    );
  };
  const danceFloorInst = new THREE.InstancedMesh(tileGeo, floorTileMat, gridN * gridN);
  const dummy = new THREE.Object3D();
  const tilePalette = [0x00d8ff, 0xff22a8, 0x8b3dff, 0xffb020];
  const tileColor = new THREE.Color();
  const tileMeta = [];
  let ti = 0;
  for (let gx = 0; gx < gridN; gx++) {
    for (let gz = 0; gz < gridN; gz++) {
      const wx = -256 + gx * tileSpan;
      const wz = 174 + gz * tileSpan;
      dummy.position.set(wx, 0.052, wz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      danceFloorInst.setMatrixAt(ti, dummy.matrix);
      tileColor.setHex(tilePalette[(gx + gz) % tilePalette.length]);
      danceFloorInst.setColorAt(ti, tileColor);
      tileMeta.push({ gx, gz, idx: ti });
      ti++;
    }
  }
  danceFloorInst.instanceMatrix.needsUpdate = true;
  if (danceFloorInst.instanceColor) danceFloorInst.instanceColor.needsUpdate = true;
  danceFloorInst.boundingSphere = new THREE.Sphere(new THREE.Vector3(CLUB_CX, 0.06, 188.0), 25.0);
  danceFloorInst.frustumCulled = true;
  clubIntRoot.add(danceFloorInst);

  // 4. Elevated Central DJ Console Stage (Y=1.85m, Z=211.5..224.5) + Side Stairways + Turntables + Speakers + LED EQ Wall
  addBox(20.0, CLUB_STAGE_Y, 13.0, CLUB_CX, CLUB_STAGE_Y * 0.5, 218.0, darkWallMat, false);
  // Stage Front Neon Trim + Collider under Deck (open on side stairs X=-256..-252 and X=-232..-228!)
  map.addCollider(CLUB_CX, 218.0, 20.0, 13.0, 0, CLUB_STAGE_Y - 0.16, 'dj_stage');
  addBox(20.2, 0.16, 0.25, CLUB_CX, CLUB_STAGE_Y - 0.1, 211.4, neonCyanMat, false);
  addBox(20.2, 0.14, 0.25, CLUB_CX, 0.16, 211.4, neonPinkMat, false);

  // Side Stage Stairs (Walkable 0 -> 1.85m at Z=214..220 on West X=-255..-252 and East X=-232..-229)
  for (const sx of [-1, 1]) {
    const baseStairX = CLUB_CX + sx * 11.75;
    for (let st = 0; st < 7; st++) {
      const h = ((st + 1) / 7) * CLUB_STAGE_Y;
      const sz = 214.0 + (st + 0.5) * (6.0 / 7);
      addBox(3.4, h, 0.9, baseStairX, h * 0.5, sz, st % 2 === 0 ? barTopMat : darkWallMat, false);
    }
  }

  // DJ Booth Console Table (X=-245.5..-238.5, Z=215.2) + Live Front LED Panel
  addBox(6.8, 1.15, 1.5, CLUB_CX, CLUB_STAGE_Y + 0.58, 215.2, barTopMat, true);
  addBox(6.9, 0.16, 1.55, CLUB_CX, CLUB_STAGE_Y + 1.16, 215.2, neonCyanMat, false);
  let currentTrackBanner = "1. Jatt Don't Care";
  const djLedTex = createDynamicSignTexture('DJ KABIR LIVE', '#120829', '#ff4ce2', `PLAYING: ${currentTrackBanner}`);
  const djBoothFrontMat = new THREE.MeshStandardMaterial({
    map: djLedTex,
    emissiveMap: djLedTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.48,
    roughness: 0.28,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });
  const djBoothFront = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 0.9),
    djBoothFrontMat
  );
  djBoothFront.position.set(CLUB_CX, CLUB_STAGE_Y + 0.58, 214.42);
  djBoothFront.rotation.y = Math.PI;
  clubIntRoot.add(djBoothFront);
  // Dual Glowing Jog Platters & Center Mixer Deck
  const vinylJogL = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 18), neonPinkMat);
  vinylJogL.position.set(CLUB_CX - 1.5, CLUB_STAGE_Y + 1.24, 215.2);
  const vinylJogR = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 18), neonCyanMat);
  vinylJogR.position.set(CLUB_CX + 1.5, CLUB_STAGE_Y + 1.24, 215.2);
  const mixerPad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.9), neonPurpleMat);
  mixerPad.position.set(CLUB_CX, CLUB_STAGE_Y + 1.24, 215.2);
  clubIntRoot.add(vinylJogL, vinylJogR, mixerPad);

  // Twin Giant Club Line-Array Subwoofer Towers with Pulsing Bass Cones!
  const wooferCones = [];
  for (const sx of [-1, 1]) {
    const spkX = CLUB_CX + sx * 8.4;
    addBox(2.8, 4.4, 2.4, spkX, CLUB_STAGE_Y + 2.2, 216.0, darkWallMat, true);
    for (const wy of [CLUB_STAGE_Y + 1.1, CLUB_STAGE_Y + 2.3, CLUB_STAGE_Y + 3.5]) {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.45, 0.18, 16), sx < 0 ? neonCyanMat : neonPinkMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(spkX, wy, 214.76);
      clubIntRoot.add(cone);
      wooferCones.push(cone);
    }
  }

  // Giant Animated Segmented LED Equalizer Wall behind DJ Kabir (24x10 Matrix inside Brushed Metal Frame!)
  addBox(19.2, 6.0, 0.45, CLUB_CX, CLUB_STAGE_Y + 3.0, 223.25, brushedMetalMat, false);
  addBox(18.5, 5.5, 0.25, CLUB_CX, CLUB_STAGE_Y + 3.0, 223.0, darkWallMat, false);
  for (const fx of [-9.45, 9.45]) {
    addBox(0.32, 6.1, 0.52, CLUB_CX + fx, CLUB_STAGE_Y + 3.05, 223.05, clubTrussMat, false);
  }
  addBox(19.2, 0.28, 0.52, CLUB_CX, CLUB_STAGE_Y + 5.95, 223.05, neonCyanMat, false);
  const eqCols = 24;
  const eqRows = 10;
  const eqTotal = eqCols * eqRows;
  const eqInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.64, 0.40, 0.16), eqCellMat, eqTotal);
  const eqRowColors = [
    0x00e6ff, 0x00c8ff, 0x2a9dff, 0x6b5bff, 0x9b34ff,
    0xc422ff, 0xeb1ad4, 0xff1e96, 0xff6e38, 0xffd248,
  ];
  for (let c = 0; c < eqCols; c++) {
    const cx = -250.6 + c * 0.748;
    for (let r = 0; r < eqRows; r++) {
      const idx = c * eqRows + r;
      dummy.position.set(cx, CLUB_STAGE_Y + 0.58 + r * 0.50, 222.84);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      eqInst.setMatrixAt(idx, dummy.matrix);
      tileColor.setHex(r < 5 ? eqRowColors[r] : 0x0d111c);
      eqInst.setColorAt(idx, tileColor);
    }
  }
  eqInst.instanceMatrix.needsUpdate = true;
  if (eqInst.instanceColor) eqInst.instanceColor.needsUpdate = true;
  eqInst.boundingSphere = new THREE.Sphere(new THREE.Vector3(CLUB_CX, CLUB_STAGE_Y + 3.0, 222.84), 12.5);
  eqInst.frustumCulled = true;
  clubIntRoot.add(eqInst);

  // 5. Realistic Multi-Layered Pyro Flame Cannons, Rising Embers & Volumetric Cryo Fog System
  const flameTex = createFlameSpriteTexture();
  const fogTex = createFogSpriteTexture();
  const emberTex = createEmberSpriteTexture();

  const pyroNozzles = [-250.2, -246.8, -243.6, -240.4, -237.2, -233.8];
  const nozzleAnchors = [];
  const flameSprites = [];
  const cryoJetSprites = [];
  const emberSprites = [];
  const floorFogClouds = [];

  const fxRoot = new THREE.Group();
  fxRoot.userData.noSSAO = true;
  clubIntRoot.add(fxRoot);

  const nozzleBurnerMat = new THREE.MeshStandardMaterial({
    color: 0xff6a14,
    emissive: 0xff5208,
    emissiveIntensity: 1.4,
    roughness: 0.35,
  });
  nozzleBurnerMat.userData.dynamic = true;

  const fxDummy = new THREE.Object3D();
  const fxCol = new THREE.Color();
  const fxCamQuat = new THREE.Quaternion();
  const fxRollQuat = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const upAxis = new THREE.Vector3(0, 1, 0);

  const fxQuadGeo = new THREE.PlaneGeometry(1, 1);
  const makeFxInst = (tex, count, baseOpacity) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xffffff,
      transparent: true,
      opacity: baseOpacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const inst = new THREE.InstancedMesh(fxQuadGeo, mat, count);
    inst.castShadow = false;
    inst.receiveShadow = false;
    inst.userData.noSSAO = true;
    inst.boundingSphere = clubIntBounds;
    inst.frustumCulled = true;
    fxDummy.position.set(CLUB_CX, -20, CLUB_CZ);
    fxDummy.scale.setScalar(0.01);
    fxDummy.updateMatrix();
    fxCol.setHex(0xffffff);
    for (let i = 0; i < count; i++) {
      inst.setMatrixAt(i, fxDummy.matrix);
      inst.setColorAt(i, fxCol);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    fxRoot.add(inst);
    return inst;
  };
  const flameInst = makeFxInst(flameTex, pyroNozzles.length * 3, 0.90);
  const cryoInst = makeFxInst(fogTex, pyroNozzles.length * 2, 0.58);
  const emberInst = makeFxInst(emberTex, 14, 0.92);
  const fogInst = makeFxInst(fogTex, 12, 0.30);

  for (let i = 0; i < pyroNozzles.length; i++) {
    const nx = pyroNozzles[i];
    queueStatic(new THREE.CylinderGeometry(0.24, 0.30, 0.48, 12), goldMat, intBatches, nx, CLUB_STAGE_Y + 0.24, 211.9);
    queueStatic(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10), nozzleBurnerMat, intBatches, nx, CLUB_STAGE_Y + 0.48, 211.9);
    nozzleAnchors.push({ x: nx, y: CLUB_STAGE_Y + 0.52, z: 211.9, idx: i });

    // 3 soft billowing additive flame tongues per pyro nozzle (18 total, 1 InstancedMesh draw call!)
    for (let f = 0; f < 3; f++) {
      flameSprites.push({
        baseHex: f < 1 ? 0xfff0c2 : f < 2 ? 0xff9220 : 0xff3b08,
        nozzleIdx: i,
        nx,
        baseY: CLUB_STAGE_Y + 0.52,
        nz: 211.9,
        age: (f / 3) * 0.72,
        maxAge: 0.62 + (f % 3) * 0.11,
        swirlSeed: i * 1.9 + f * 2.37,
        baseScale: 0.95 + (f % 3) * 0.22,
      });
    }

    // 2 pressurized vertical/angled CO2 Cryo Jet vapor plumes per cannon (12 total, 1 InstancedMesh draw call!)
    for (let k = 0; k < 2; k++) {
      cryoJetSprites.push({
        baseHex: k % 2 === 0 ? 0xeaf7ff : 0xd0e8ff,
        nozzleIdx: i,
        nx,
        baseY: CLUB_STAGE_Y + 0.52,
        nz: 211.75,
        age: (k / 2) * 0.9,
        maxAge: 0.88 + (k % 2) * 0.18,
        seed: i * 1.7 + k * 3.1,
      });
    }
  }

  // 14 rising glowing Pyro Ember Sparks drifting into stage rafters (1 InstancedMesh draw call!)
  for (let e = 0; e < 14; e++) {
    const nx = pyroNozzles[e % pyroNozzles.length];
    emberSprites.push({
      baseHex: e % 2 === 0 ? 0xffc855 : 0xff6b1c,
      nx,
      age: (e / 14) * 1.4,
      maxAge: 1.15 + (e % 5) * 0.18,
      vx: Math.sin(e * 4.3) * 0.9,
      vy: 3.4 + (e % 4) * 0.8,
      vz: -0.7 - (e % 3) * 0.35,
      seed: e * 1.93,
    });
  }

  // 12 Volumetric Rolling Floor Fog Clouds sweeping across DJ Stage Front & LED Dance Floor (1 InstancedMesh!)
  for (let fc = 0; fc < 12; fc++) {
    const fogTint = fc % 3 === 0 ? 0xd9f2ff : fc % 3 === 1 ? 0xeadbff : 0xffdcf4;
    const spreadX = CLUB_CX + ((fc % 4) - 1.5) * 7.2 + Math.sin(fc * 2.1) * 1.2;
    const spreadZ = 176.0 + Math.floor(fc / 4) * 10.5 + Math.cos(fc * 1.7) * 2.2;
    const baseY = 0.55 + (fc % 3) * 0.25;
    const baseW = 2.4 + (fc % 3) * 0.55;
    const baseH = 1.2 + (fc % 3) * 0.30;
    floorFogClouds.push({
      baseHex: fogTint,
      originX: spreadX,
      originY: baseY,
      originZ: spreadZ,
      baseW,
      baseH,
      phase: fc * 0.77,
    });
  }

  // Overhead Bolted Steel Lighting Trusses, Moving-Head Cans, Neon Halo & Volumetric Additive Spotlights + Laser Fans!
  for (const tz of [184.0, 198.0, 206.5, 211.2]) {
    addBox(36.0, 0.52, 0.68, CLUB_CX, 8.65, tz, clubTrussMat, false);
    addBox(36.0, 0.14, 0.72, CLUB_CX, 8.95, tz, brushedMetalMat, false);
  }
  for (const tx of [-258.5, -242.0, -225.5]) {
    addBox(0.56, 0.46, 27.6, tx, 8.65, 197.6, clubTrussMat, false);
  }
  const discoRig = new THREE.Group();
  discoRig.position.set(CLUB_CX, 7.65, 192.0);
  const mirrorBallGeo = new THREE.IcosahedronGeometry(1.05, 2);
  mirrorBallGeo.computeVertexNormals();
  const mirrorBall = new THREE.Mesh(
    mirrorBallGeo,
    new THREE.MeshStandardMaterial({ color: 0xeaf2f8, metalness: 0.96, roughness: 0.08, envMapIntensity: 1.9 })
  );
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.11, 10, 32), neonCyanMat);
  haloRing.rotation.x = Math.PI / 2;
  discoRig.add(mirrorBall, haloRing);
  const ballMount = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), chromeMat);
  ballMount.position.set(CLUB_CX, 8.8, 192.0);
  clubIntRoot.add(discoRig, ballMount);

  // Acoustic Luxury Diamond Wall Panels + LED Stair Strips Batched into 3 GPU Draw Calls!
  const acousticMat = new THREE.MeshStandardMaterial({ color: 0x160d24, roughness: 0.62, metalness: 0.28 });
  const acousticParts = [];
  const cyanTrimParts = [];
  const pinkTrimParts = [];
  for (const wallX of [-273.1, -210.9]) {
    for (let pz = 166; pz <= 222; pz += 5.5) {
      const panel = new THREE.BoxGeometry(0.18, 4.4, 3.8);
      panel.translate(wallX, 3.8, pz);
      acousticParts.push(panel);
      const strip = new THREE.BoxGeometry(0.22, 4.4, 0.12);
      strip.translate(wallX, 3.8, pz + 2.0);
      if (pz % 11 === 0) cyanTrimParts.push(strip);
      else pinkTrimParts.push(strip);
    }
  }
  for (const stZ of [214.5, 216.0, 217.5, 219.0]) {
    const u = (stZ - 214.0) / 6.0;
    const stepY = 0.06 + u * (CLUB_STAGE_Y - 0.03);
    for (const stX of [-253.8, -230.2]) {
      const led = new THREE.BoxGeometry(3.5, 0.05, 0.08);
      led.translate(stX, stepY, stZ);
      cyanTrimParts.push(led);
    }
  }
  if (acousticParts.length) clubIntRoot.add(new THREE.Mesh(mergeGeometries(acousticParts, false), acousticMat));
  if (cyanTrimParts.length) clubIntRoot.add(new THREE.Mesh(mergeGeometries(cyanTrimParts, false), neonCyanMat));
  if (pinkTrimParts.length) clubIntRoot.add(new THREE.Mesh(mergeGeometries(pinkTrimParts, false), neonPinkMat));

  // Moving-Head Fixture Cans + Luminous Aperture Lenses Mounted on Overhead Trusses (Instanced!)
  const beamOrigins = [
    [-256.0, 8.28, 184.0, 0x00eaff],
    [-249.0, 8.28, 184.0, 0xff22b2],
    [-242.0, 8.28, 184.0, 0x8b44ff],
    [-235.0, 8.28, 184.0, 0xff22b2],
    [-228.0, 8.28, 184.0, 0x00eaff],
    [-255.0, 8.28, 206.5, 0xff22b2],
    [-246.5, 8.28, 206.5, 0x00eaff],
    [-237.5, 8.28, 206.5, 0x8b44ff],
    [-229.0, 8.28, 206.5, 0xffa822],
    [-242.0, 8.28, 211.2, 0x00eaff],
  ];
  const fixtureCanInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.30, 0.56, 10), brushedMetalMat, beamOrigins.length);
  const fixtureLensInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 10), eqCellMat, beamOrigins.length);
  for (let i = 0; i < beamOrigins.length; i++) {
    const [bx, by, bz, hex] = beamOrigins[i];
    dummy.position.set(bx, by + 0.14, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    fixtureCanInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(bx, by - 0.14, bz);
    dummy.updateMatrix();
    fixtureLensInst.setMatrixAt(i, dummy.matrix);
    tileColor.setHex(hex);
    fixtureLensInst.setColorAt(i, tileColor);
  }
  fixtureCanInst.instanceMatrix.needsUpdate = true;
  fixtureLensInst.instanceMatrix.needsUpdate = true;
  if (fixtureLensInst.instanceColor) fixtureLensInst.instanceColor.needsUpdate = true;
  fixtureCanInst.boundingSphere = clubIntBounds;
  fixtureLensInst.boundingSphere = clubIntBounds;
  clubIntRoot.add(fixtureCanInst, fixtureLensInst);

  // Soft Additive Volumetric Spotlight Cones (InstancedMesh + Fresnel/Mist Shader, 1 Draw Call!)
  const sharedBeamGeo = new THREE.ConeGeometry(2.85, 11.8, 16, 1, true);
  sharedBeamGeo.translate(0, -5.9, 0);
  const volumetricBeamMat = new THREE.ShaderMaterial({
    uniforms: { uTime: clubUniforms.uClubTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vViewNorm;
      varying vec3 vBeamCol;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vBeamCol = instanceColor;
        #else
          vBeamCol = vec3(0.15, 0.9, 1.0);
        #endif
        vec4 lp = vec4(position, 1.0);
        vec3 ln = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          ln = mat3(instanceMatrix) * ln;
        #endif
        vec4 mv = modelViewMatrix * lp;
        vViewPos = mv.xyz;
        vViewNorm = normalMatrix * ln;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vViewNorm;
      varying vec3 vBeamCol;
      void main() {
        float viewDot = abs(dot(normalize(vViewNorm), normalize(-vViewPos)));
        float edgeFade = pow(clamp(viewDot, 0.0, 1.0), 1.65);
        float lenFade = smoothstep(0.0, 0.32, vUv.y) * smoothstep(1.0, 0.88, vUv.y) * 0.42 + pow(clamp(vUv.y, 0.0, 1.0), 1.6) * 0.58;
        float mist = 0.82 + 0.18 * sin(vUv.y * 14.0 - uTime * 2.4 + vUv.x * 12.56);
        float alpha = edgeFade * lenFade * mist * 0.24;
        gl_FragColor = vec4(vBeamCol * 1.15, alpha);
      }
    `,
  });
  const spotBeamInst = new THREE.InstancedMesh(sharedBeamGeo, volumetricBeamMat, beamOrigins.length);
  spotBeamInst.userData.noSSAO = true;
  spotBeamInst.boundingSphere = clubIntBounds;
  spotBeamInst.frustumCulled = true;
  for (let i = 0; i < beamOrigins.length; i++) {
    const [bx, by, bz, hex] = beamOrigins[i];
    dummy.position.set(bx, by, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    spotBeamInst.setMatrixAt(i, dummy.matrix);
    tileColor.setHex(hex);
    spotBeamInst.setColorAt(i, tileColor);
  }
  spotBeamInst.instanceMatrix.needsUpdate = true;
  if (spotBeamInst.instanceColor) spotBeamInst.instanceColor.needsUpdate = true;
  clubIntRoot.add(spotBeamInst);

  // Razor-Crisp Volumetric Multi-Ray Laser Fan Array (24 Laser Beams in 1 InstancedMesh!)
  const laserGeo = new THREE.CylinderGeometry(0.022, 0.055, 16.5, 6, 1, true);
  laserGeo.translate(0, -8.25, 0);
  const volumetricLaserMat = new THREE.ShaderMaterial({
    uniforms: { uTime: clubUniforms.uClubTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vViewNorm;
      varying vec3 vLCol;
      void main() {
        vUv = uv;
        #ifdef USE_INSTANCING_COLOR
          vLCol = instanceColor;
        #else
          vLCol = vec3(0.0, 0.95, 1.0);
        #endif
        vec4 lp = vec4(position, 1.0);
        vec3 ln = normal;
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          ln = mat3(instanceMatrix) * ln;
        #endif
        vec4 mv = modelViewMatrix * lp;
        vViewPos = mv.xyz;
        vViewNorm = normalMatrix * ln;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vViewNorm;
      varying vec3 vLCol;
      void main() {
        float edge = pow(abs(dot(normalize(vViewNorm), normalize(-vViewPos))), 1.15);
        float beamDecay = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
        float pulse = 0.85 + 0.15 * sin(uTime * 8.0 + vUv.y * 10.0);
        gl_FragColor = vec4(vLCol * 1.65, edge * beamDecay * pulse * 0.44);
      }
    `,
  });
  const laserCount = 24;
  const laserInst = new THREE.InstancedMesh(laserGeo, volumetricLaserMat, laserCount);
  laserInst.userData.noSSAO = true;
  laserInst.boundingSphere = clubIntBounds;
  laserInst.frustumCulled = true;
  const laserNodes = [];
  const laserPalette = [0x00f6ff, 0xff26be, 0x39ff88, 0xb85cff];
  for (let i = 0; i < laserCount; i++) {
    const cluster = Math.floor(i / 8); // 3 laser banks (Left, Center, Right along Z=211.2 truss)
    const subIdx = i % 8;
    const ox = -250.5 + cluster * 8.5;
    laserNodes.push({ ox, oy: 8.32, oz: 211.2, cluster, subIdx });
    tileColor.setHex(laserPalette[cluster % laserPalette.length]);
    laserInst.setColorAt(i, tileColor);
  }
  if (laserInst.instanceColor) laserInst.instanceColor.needsUpdate = true;
  clubIntRoot.add(laserInst);

  // 6. West Wing: Brushed Stainless Steel Cocktail Bar + Glossy Backlit Liquor Wall & Bottles (X=-273..-260, Z=178..208)
  // Brushed Metal Bar Front Fascia + Fluted Vertical Pilasters + Granite Countertop + Chrome Footrail
  addBox(1.85, 1.06, 26.0, -265.5, 0.53, 193.0, brushedMetalMat, true, { tag: 'club_bar' });
  addBox(2.45, 0.14, 26.4, -265.4, 1.13, 193.0, barTopMat, false);
  for (let bz = 181.0; bz <= 205.0; bz += 3.0) {
    addBox(0.14, 1.04, 0.24, -264.52, 0.52, bz, chromeMat, false);
  }
  addBox(0.08, 0.08, 25.4, -264.38, 0.14, 193.0, neonCyanMat, false);
  addBox(0.06, 0.08, 25.4, -264.38, 1.05, 193.0, neonPinkMat, false);
  queueStatic(new THREE.CylinderGeometry(0.045, 0.045, 25.6, 10), chromeMat, intBatches, -264.12, 0.24, 193.0, Math.PI / 2);
  for (let bz = 181.5; bz <= 204.5; bz += 4.6) {
    queueStatic(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 8), brushedMetalMat, intBatches, -264.35, 0.24, bz, 0, 0, Math.PI / 2);
  }
  // Brushed Steel Draught Beer Taps & Cocktail Shakers atop Granite Bar Counter
  for (const tz of [186.5, 193.0, 199.5]) {
    queueStatic(new THREE.CylinderGeometry(0.08, 0.12, 0.52, 10), chromeMat, intBatches, -265.6, 1.46, tz);
    queueStatic(new THREE.BoxGeometry(0.32, 0.08, 0.14), goldMat, intBatches, -265.6, 1.72, tz);
    queueStatic(new THREE.CylinderGeometry(0.055, 0.045, 0.24, 10), chromeMat, intBatches, -265.0, 1.32, tz + 0.85);
  }
  addBox(1.8, 0.3, 18.0, -265.4, 6.2, 193.0, brushedMetalMat, false);
  const barSign = createAtlasSignMesh(11.0, 1.8, 'VIP BAR & DRINKS', '#180826', '#ff4dd2', 'WHISKY • VODKA • BEER • COCKTAILS [E]', true, Math.PI / 2);
  barSign.position.set(-264.4, 5.2, 193.0);
  clubIntRoot.add(barSign);

  // Backlit Liquor Display Wall (3 Glowing Frosted Acrylic Tiers + Glossy Clearcoat Sculpted Bottles!)
  addBox(1.1, 4.8, 22.0, -271.9, 2.4, 193.0, darkWallMat, true);
  addBox(0.85, 0.12, 20.8, -271.05, 1.55, 193.0, brushedMetalMat, false);
  addBox(0.85, 0.12, 20.8, -271.05, 2.45, 193.0, brushedMetalMat, false);
  addBox(0.85, 0.12, 20.8, -271.05, 3.35, 193.0, brushedMetalMat, false);
  const backlitCyanPanelMat = new THREE.MeshStandardMaterial({ color: 0x8ef7ff, emissive: 0x00d8ff, emissiveIntensity: 1.85, roughness: 0.18 });
  const backlitPinkPanelMat = new THREE.MeshStandardMaterial({ color: 0xff9ee0, emissive: 0xff22aa, emissiveIntensity: 1.85, roughness: 0.18 });
  const backlitAmberPanelMat = new THREE.MeshStandardMaterial({ color: 0xffe29a, emissive: 0xff9d24, emissiveIntensity: 1.75, roughness: 0.18 });
  addBox(0.08, 0.78, 20.4, -271.36, 2.0, 193.0, backlitAmberPanelMat, false);
  addBox(0.08, 0.78, 20.4, -271.36, 2.9, 193.0, backlitCyanPanelMat, false);
  addBox(0.08, 0.78, 20.4, -271.36, 3.8, 193.0, backlitPinkPanelMat, false);
  for (let bz = 183.0; bz <= 203.0; bz += 5.0) {
    addBox(0.26, 4.6, 0.18, -271.15, 2.35, bz, brushedMetalMat, false);
  }
  const bottleCount = 54;
  const bottleGeo = createBottleGeometry();
  const bottleInst = new THREE.InstancedMesh(bottleGeo, bottleGlassMat, bottleCount);
  const neckInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.044, 0.048, 0.11, 8), goldMat, bottleCount);
  const bCols = [0xf59e0b, 0x22d3ee, 0x10b981, 0xf43f5e, 0xfacc15, 0xa855f7];
  for (let i = 0; i < bottleCount; i++) {
    const tier = Math.floor(i / 18); // 3 luminous shelves x 18 glossy bottles!
    const colIdx = i % 18;
    const bz = 184.0 + colIdx * 1.05;
    const baseY = 1.83 + tier * 0.90;
    const sc = 0.92 + (colIdx % 3) * 0.10;
    dummy.position.set(-270.92, baseY, bz);
    dummy.rotation.set(0, colIdx * 0.7, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    bottleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(-270.92, baseY + 0.25 * sc, bz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    neckInst.setMatrixAt(i, dummy.matrix);
    tileColor.setHex(bCols[(i + tier) % bCols.length]);
    bottleInst.setColorAt(i, tileColor);
  }
  bottleInst.instanceMatrix.needsUpdate = true;
  neckInst.instanceMatrix.needsUpdate = true;
  if (bottleInst.instanceColor) bottleInst.instanceColor.needsUpdate = true;
  bottleInst.boundingSphere = new THREE.Sphere(new THREE.Vector3(-271.0, 2.8, 193.0), 14.0);
  neckInst.boundingSphere = bottleInst.boundingSphere;
  clubIntRoot.add(bottleInst, neckInst);

  // Bar Stools along Front of Bar Counter (batched into intBatches!)
  const clubSeats = [];
  for (let s = 0; s < 5; s++) {
    const sz = 183 + s * 5.0;
    queueStatic(new THREE.CylinderGeometry(0.08, 0.22, 0.72, 10), chromeMat, intBatches, -263.25, 0.36, sz);
    queueStatic(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 14), tuftedLeatherMat, intBatches, -263.25, 0.74, sz);
    clubSeats.push({ x: -263.25, y: 0.48, z: sz, yaw: -Math.PI / 2, label: 'Sit at Cocktail Bar Stool' });
  }

  // 7. East Wing: Deep Diamond-Tufted Leather VIP Sofa Booths, Padded Wing Armrests & Chilled Bottle Service (X=-224..-212, Z=178..210)
  for (const bz of [183.0, 195.0, 207.0]) {
    // Dark Bronze Plinth Base & Warm Recessed Pink/Amber Under-Sofa Cove LED Light
    addBox(2.25, 0.18, 7.6, -214.0, 0.09, bz, brushedMetalMat, false);
    addBox(2.08, 0.08, 7.45, -214.12, 0.18, bz, neonPinkMat, false);
    // Deep Contoured Tufted Seat Deck (3 Plush Cushions + Rounded Knee Bolster Roll)
    addBox(2.15, 0.42, 7.45, -214.05, 0.42, bz, tuftedLeatherMat, true);
    for (let sc = -1; sc <= 1; sc++) {
      addBox(1.82, 0.16, 2.28, -214.18, 0.66, bz + sc * 2.38, tuftedLeatherMat, false);
    }
    queueStatic(new THREE.CylinderGeometry(0.14, 0.14, 7.4, 12), tuftedLeatherMat, intBatches, -215.05, 0.62, bz, Math.PI / 2);
    // Reclined Diamond-Tufted High Backrest + Top Brass Studded Bolster Rail
    addBox(0.56, 1.15, 7.45, -213.12, 1.18, bz, tuftedLeatherMat, false, { rz: -0.14 });
    queueStatic(new THREE.CylinderGeometry(0.14, 0.14, 7.45, 12), tuftedLeatherMat, intBatches, -213.02, 1.76, bz, Math.PI / 2);
    // North & South Wrap-Around Tufted Armrest Wings with Gold Piping Trim
    for (const sideZ of [-3.58, 3.58]) {
      addBox(2.38, 0.88, 0.56, -214.05, 0.72, bz + sideZ, tuftedLeatherMat, false);
      queueStatic(new THREE.CylinderGeometry(0.22, 0.22, 2.38, 10), tuftedLeatherMat, intBatches, -214.05, 1.14, bz + sideZ, 0, 0, Math.PI / 2);
      addBox(2.42, 0.07, 0.10, -214.05, 1.14, bz + sideZ - Math.sign(sideZ) * 0.24, goldMat, false);
    }
    // VIP Smoked-Glass & Brushed-Metal Bottle Service Cocktail Table + Champagne Ice Bucket + Lit Drinks
    addBox(1.58, 0.70, 3.55, -218.2, 0.35, bz, brushedMetalMat, true);
    addBox(1.70, 0.10, 3.70, -218.2, 0.74, bz, barTopMat, false);
    addBox(1.74, 0.055, 3.74, -218.2, 0.78, bz, neonPinkMat, false);
    queueStatic(new THREE.CylinderGeometry(0.24, 0.18, 0.38, 12), goldMat, intBatches, -218.2, 0.98, bz);
    for (const gz of [bz - 1.05, bz + 1.05]) {
      queueStatic(
        new THREE.CylinderGeometry(0.085, 0.058, 0.20, 8),
        gz > bz ? neonCyanMat : neonPinkMat,
        intBatches,
        -218.3,
        0.92,
        gz
      );
    }
    clubSeats.push({ x: -215.4, y: 0.45, z: bz, yaw: -Math.PI / 2, label: 'Chill on VIP Lounge Sofa' });
  }

  flushClubBatches(extBatches, clubExtRoot, true);
  flushClubBatches(intBatches, clubIntRoot, false);

  // Virtual Neon Club Lights driven via SkyWeather's shared 2-PointLight Pool (ZERO outdoor shader overhead!)
  const djLight = { intensity: 4.6, x: CLUB_CX, y: 6.2, z: 205.0, color: 0x28dfff, distance: 56 };
  const crowdLight = { intensity: 4.2, x: CLUB_CX, y: 6.4, z: 184.0, color: 0xff2ec4, distance: 54 };
  const pyroLight = { intensity: 0.0, x: CLUB_CX, y: 4.2, z: 211.5, color: 0xff7718, distance: 44 };

  // Register Walk-In Ceiling Canopy so Camera NEVER clips above Club Roof!
  map.canopyZones.push({
    minX: -274.5,
    maxX: -209.5,
    minZ: 161.5,
    maxZ: 230.5,
    ceilY: 10.1,
  });

  // Register GPS Destination in Chandil Phone
  map.zones.push({
    id: 'dj_club',
    name: 'Club Chandil VIP (DJ & Bar)',
    pos: new THREE.Vector3(CLUB_CX, 0, 152.0),
    radius: 36,
  });

  let beatClock = 0;
  let lastPyroTrigger = -1;
  let lastFogTrigger = -1;
  let pyroActiveTimer = 0;
  let fogActiveTimer = 0;
  let wasOnFloor = false;
  let lastFloorTick = -1;
  let eqAccum = 0;
  let fxAccum = 0;
  let beamAccum = 0;
  const eqDummy = new THREE.Object3D();

  return {
    root: clubExtRoot,
    intRoot: clubIntRoot,
    center: new THREE.Vector3(CLUB_CX, 0, CLUB_CZ),
    isOnDanceFloor(x, z, y = 0) {
      return y < 2.6 && x >= -260.0 && x <= -224.0 && z >= 170.0 && z <= 209.0;
    },
    isNearBar(pos) {
      return pos && pos.y < 2.2 && pos.x >= -271.5 && pos.x <= -260.5 && pos.z >= 179.0 && pos.z <= 207.0;
    },
    isNearDJConsole(pos) {
      if (!pos) return false;
      const onStageDeck = pos.y >= 1.0 && pos.y <= 3.6 && Math.abs(pos.x - CLUB_CX) <= 5.2 && pos.z >= 211.0 && pos.z <= 220.2;
      const closeKabir = pos.distanceTo(DJ_KABIR_POS) <= 5.0 || pos.distanceTo(DJ_CONSOLE_FRONT_POS) <= 4.4;
      return onStageDeck || closeKabir;
    },
    setDJTrackTitle(trackNumber, title) {
      const shortTitle = (title || 'VIP LIVE MIX').slice(0, 28);
      currentTrackBanner = `${trackNumber}. ${shortTitle}`;
      updateDynamicSignTexture(djBoothFrontMat.map, 'DJ KABIR LIVE', '#120829', '#ff4ce2', `PLAYING: ${currentTrackBanner}`);
    },
    getFXDebugState() {
      return {
        fireSprites: flameSprites.length,
        cryoJetSprites: cryoJetSprites.length,
        floorFogClouds: floorFogClouds.length,
        emberSprites: emberSprites.length,
        pyroIntensity: Number((pyroActiveTimer > 0 ? 1 : 0.25).toFixed(2)),
        cryoIntensity: Number((fogActiveTimer > 0 ? 1 : 0.3).toFixed(2)),
        currentTrackBanner,
      };
    },
    getZoneLights(playerPos) {
      if (!playerPos || Math.hypot(playerPos.x - CLUB_CX, playerPos.z - CLUB_CZ) > 85) return null;
      const fireDom = pyroLight.intensity > djLight.intensity * 0.65;
      return [
        fireDom
          ? { x: pyroLight.x, y: pyroLight.y, z: pyroLight.z, color: 0xff6e18, intensity: pyroLight.intensity, distance: 56 }
          : { x: djLight.x, y: djLight.y, z: djLight.z, color: djLight.color, intensity: djLight.intensity, distance: 56 },
        { x: crowdLight.x, y: crowdLight.y, z: crowdLight.z, color: crowdLight.color, intensity: crowdLight.intensity, distance: 54 },
      ];
    },
    getNearestSeat(pos) {
      if (!pos || pos.y > 1.8) return null;
      let best = null;
      let bestD = 2.4;
      for (const s of clubSeats) {
        const d = Math.hypot(pos.x - s.x, pos.z - s.z);
        if (d < bestD) {
          bestD = d;
          best = s;
        }
      }
      return best;
    },
    getSurfaceHeight(x, z, currentY = 0) {
      if (x < -276 || x > -208 || z < 150 || z > 232) return -1;
      let h = 0.03;
      // Walkable West & East Stage Stairs (Z=214..220, X=-256..-252 and X=-232..-228)
      if (((x >= -255.8 && x <= -251.8) || (x >= -232.2 && x <= -228.2)) && z >= 213.8 && z <= 220.4) {
        const u = THREE.MathUtils.clamp((z - 214.0) / 6.0, 0, 1);
        const sy = 0.03 + u * (CLUB_STAGE_Y - 0.03);
        if (currentY >= sy - 1.35) h = Math.max(h, sy);
      }
      // Elevated DJ Stage Deck (Y=1.85m)
      if (x >= -252.2 && x <= -231.8 && z >= 211.4 && z <= 224.6 && currentY >= 0.85) {
        h = Math.max(h, CLUB_STAGE_Y);
      }
      return h;
    },
    update(dt, playerPos = null, sound = null, hud = null, particles = null) {
      const t = performance.now() * 0.001;
      beatClock += dt;
      const beatVal = Math.abs(Math.sin(t * (128 / 60) * Math.PI));

      const distPlayer = playerPos ? Math.hypot(playerPos.x - CLUB_CX, playerPos.z - CLUB_CZ) : 999;
      const showExt = !playerPos || (clubExtRoot.visible ? distPlayer < 190 : distPlayer < 175);
      const showInt = !playerPos || distPlayer < 72;
      if (clubExtRoot.visible !== showExt) clubExtRoot.visible = showExt;
      if (clubIntRoot.visible !== showInt) clubIntRoot.visible = showInt;
      fxRoot.visible = showInt;

      if (showExt) {
        extGlassMat.emissiveIntensity = map?.skyWeather?.isNight?.() ? 1.45 : 0.04;
      }
      if (showInt) {
        // Rotate Dual DJ Turntable Vinyl Platters + Spinning Faceted Disco Mirror Ball!
        vinylJogL.rotation.y += dt * 4.5;
        vinylJogR.rotation.y -= dt * 4.5;
        discoRig.rotation.y += dt * 0.75;

        // Pulse Giant Subwoofer Speaker Cones on 128 BPM Beat
        const conePush = 1 + beatVal * 0.14;
        for (let i = 0; i < wooferCones.length; i++) {
          wooferCones[i].scale.set(conePush, 1, conePush);
        }

        // Sweep Overhead Club Volumetric Spotlights & 24-Ray Laser Fans (~24 Hz throttle)
        clubUniforms.uClubTime.value = t;
        beamAccum += dt;
        if (beamAccum >= 0.042) {
          beamAccum = 0;
          for (let i = 0; i < beamOrigins.length; i++) {
            const [bx, by, bz] = beamOrigins[i];
            const phase = i * 1.15;
            eqDummy.position.set(bx, by, bz);
            eqDummy.rotation.set(
              Math.cos(t * 1.65 + phase) * 0.36,
              0,
              Math.sin(t * 2.15 + phase) * 0.54
            );
            eqDummy.scale.setScalar(1);
            eqDummy.updateMatrix();
            spotBeamInst.setMatrixAt(i, eqDummy.matrix);
          }
          spotBeamInst.instanceMatrix.needsUpdate = true;

          for (let i = 0; i < laserCount; i++) {
            const ln = laserNodes[i];
            const sweepYaw = Math.sin(t * 1.9 + ln.cluster * 1.4) * 0.38;
            const fanSpread = (ln.subIdx - 3.5) * 0.145;
            const tiltDown = -0.78 + Math.cos(t * 1.45 + ln.cluster * 0.9) * 0.24;
            eqDummy.position.set(ln.ox, ln.oy, ln.oz);
            eqDummy.rotation.set(tiltDown, sweepYaw, fanSpread);
            eqDummy.scale.setScalar(1);
            eqDummy.updateMatrix();
            laserInst.setMatrixAt(i, eqDummy.matrix);
          }
          laserInst.instanceMatrix.needsUpdate = true;
        }

        // Pulse Color Lights
        djLight.intensity = 3.8 + beatVal * 1.8;
        crowdLight.intensity = 3.4 + (1 - beatVal) * 1.9;

        const waveTick = Math.floor(t * 4.2);
        if (waveTick !== lastFloorTick) {
          lastFloorTick = waveTick;
          for (let i = 0; i < tileMeta.length; i++) {
            const tm = tileMeta[i];
            const cIdx = (tm.gx + tm.gz + waveTick) % tilePalette.length;
            tileColor.setHex(tilePalette[cIdx]);
            danceFloorInst.setColorAt(i, tileColor);
          }
          if (danceFloorInst.instanceColor) danceFloorInst.instanceColor.needsUpdate = true;
        }

        // Animate 24x10 Multi-Band Emissive LED Equalizer Matrix Behind DJ Kabir (~15 Hz throttle)
        eqAccum += dt;
        if (eqAccum >= 0.066) {
          eqAccum = 0;
          for (let c = 0; c < eqCols; c++) {
            const bass = Math.abs(Math.sin(t * 6.4 + c * 0.28));
            const mid = 0.5 + 0.5 * Math.sin(t * 11.2 - c * 0.55);
            const litRows = Math.max(2, Math.min(eqRows, Math.round(2.5 + (bass * 0.62 + mid * 0.38) * 7.5)));
            for (let r = 0; r < eqRows; r++) {
              const idx = c * eqRows + r;
              if (r < litRows) {
                tileColor.setHex(eqRowColors[r]);
              } else {
                tileColor.setHex(0x0c101b);
              }
              eqInst.setColorAt(idx, tileColor);
            }
          }
          if (eqInst.instanceColor) eqInst.instanceColor.needsUpdate = true;
        }

        // Pyro Flame Shooters & CO2 Cryo Fog Blasters timed rhythmically every ~2.2s with sustained volumetric plumes!
        const pyroCycle = Math.floor(beatClock / 2.2);
        if (pyroCycle !== lastPyroTrigger) {
          lastPyroTrigger = pyroCycle;
          pyroActiveTimer = 1.45;
          if (sound && distPlayer < 68 && typeof sound.playClubPyroWhoosh === 'function') {
            sound.playClubPyroWhoosh(Math.max(0.2, 1 - distPlayer / 68));
          }
        }
        const fogCycle = Math.floor((beatClock + 1.1) / 2.2);
        if (fogCycle !== lastFogTrigger) {
          lastFogTrigger = fogCycle;
          fogActiveTimer = 1.55;
          if (sound && distPlayer < 68 && typeof sound.playClubCryoHiss === 'function') {
            sound.playClubCryoHiss(Math.max(0.2, 1 - distPlayer / 68));
          }
        }

        const pyroBoost = pyroActiveTimer > 0 ? Math.min(1, pyroActiveTimer / 0.45) : 0;
        clubUniforms.uPyroBoost.value = pyroBoost;
        if (pyroActiveTimer > 0) pyroActiveTimer = Math.max(0, pyroActiveTimer - dt);
        const fogBoost = fogActiveTimer > 0 ? Math.min(1, fogActiveTimer / 0.5) : 0;
        if (fogActiveTimer > 0) fogActiveTimer = Math.max(0, fogActiveTimer - dt);

        // Flickering stage pyro firelight illuminates dancers & speaker towers authentically
        const fireFlicker = 0.85 + 0.15 * Math.sin(t * 27.0) + 0.1 * Math.cos(t * 41.0);
        pyroLight.intensity = (1.1 + pyroBoost * 4.6) * fireFlicker;
        nozzleBurnerMat.emissiveIntensity = 0.9 + pyroBoost * 1.8;

        if (map._camQuat) {
          fxCamQuat.copy(map._camQuat);
        } else {
          const aimAng = playerPos ? Math.atan2(playerPos.x - CLUB_CX, playerPos.z - CLUB_CZ) : Math.PI;
          fxCamQuat.setFromAxisAngle(upAxis, aimAng);
        }

        fxAccum += dt;
        const fxStep = distPlayer > 28 ? 0.075 : 0.05;
        if (fxAccum >= fxStep) {
          const fdt = fxAccum;
          fxAccum = 0;
          // 1. Update 48 organic rising flame tongues (1 InstancedMesh)
          const flameReach = 1.2 + pyroBoost * 4.1;
          for (let i = 0; i < flameSprites.length; i++) {
            const fs = flameSprites[i];
            fs.age += fdt * (1.2 + pyroBoost * 1.45);
            if (fs.age >= fs.maxAge) fs.age %= fs.maxAge;
            const u = fs.age / fs.maxAge;
            const centerWeight = 1.0 - Math.abs(fs.nozzleIdx - 2.5) * 0.08;
            const rise = u * flameReach * centerWeight;
            const swayX = Math.sin(t * 11.5 + fs.swirlSeed + u * 6.0) * (0.14 + u * 0.42);
            const swayZ = Math.cos(t * 9.2 + fs.swirlSeed) * (0.08 + u * 0.24);
            fxDummy.position.set(fs.nx + swayX, fs.baseY + rise, fs.nz - u * 0.35 + swayZ);
            fxRollQuat.setFromAxisAngle(zAxis, Math.sin(t * 6 + fs.swirlSeed) * 0.24);
            fxDummy.quaternion.copy(fxCamQuat).multiply(fxRollQuat);
            const wScale = fs.baseScale * (0.65 + pyroBoost * 0.92) * (1.0 - u * 0.62);
            const hScale = fs.baseScale * (0.95 + pyroBoost * 1.55) * (1.12 - u * 0.45);
            fxDummy.scale.set(Math.max(0.2, wScale), Math.max(0.25, hScale), 1);
            fxDummy.updateMatrix();
            flameInst.setMatrixAt(i, fxDummy.matrix);
            const alpha = Math.sin(Math.min(1, u) * Math.PI) * (0.34 + pyroBoost * 0.62);
            fxCol.setHex(fs.baseHex).multiplyScalar(alpha);
            flameInst.setColorAt(i, fxCol);
          }
          flameInst.instanceMatrix.needsUpdate = true;
          if (flameInst.instanceColor) flameInst.instanceColor.needsUpdate = true;

          // 2. Update 42 rising glowing fire embers drifting into ceiling spotlights (1 InstancedMesh)
          for (let i = 0; i < emberSprites.length; i++) {
            const eb = emberSprites[i];
            eb.age += fdt * (0.7 + pyroBoost * 0.9);
            if (eb.age >= eb.maxAge) eb.age %= eb.maxAge;
            const u = eb.age / eb.maxAge;
            fxDummy.position.set(
              eb.nx + eb.vx * u * (1.2 + pyroBoost) + Math.sin(t * 7 + eb.seed) * 0.38,
              CLUB_STAGE_Y + 0.6 + eb.vy * u * (0.55 + pyroBoost * 1.25),
              211.9 + eb.vz * u
            );
            fxDummy.quaternion.copy(fxCamQuat);
            fxDummy.scale.setScalar(0.14 + (1 - u) * 0.14);
            fxDummy.updateMatrix();
            emberInst.setMatrixAt(i, fxDummy.matrix);
            const alpha = (1 - u) * (0.28 + pyroBoost * 0.68);
            fxCol.setHex(eb.baseHex).multiplyScalar(alpha);
            emberInst.setColorAt(i, fxCol);
          }
          emberInst.instanceMatrix.needsUpdate = true;
          if (emberInst.instanceColor) emberInst.instanceColor.needsUpdate = true;

          // 3. Update 30 pressurized stage CO2 Cryo Fog Jet plumes shooting from cannons (1 InstancedMesh)
          for (let i = 0; i < cryoJetSprites.length; i++) {
            const cs = cryoJetSprites[i];
            cs.age += fdt * (1.0 + fogBoost * 0.9);
            if (cs.age >= cs.maxAge) cs.age %= cs.maxAge;
            const u = cs.age / cs.maxAge;
            const jetH = 0.6 + fogBoost * 4.5;
            fxDummy.position.set(
              cs.nx + Math.sin(t * 3.5 + cs.seed) * (0.22 + u * 0.95),
              cs.baseY + u * jetH,
              cs.nz - u * (1.1 + fogBoost * 3.4)
            );
            fxRollQuat.setFromAxisAngle(zAxis, cs.seed + t * 0.6);
            fxDummy.quaternion.copy(fxCamQuat).multiply(fxRollQuat);
            const puffScale = (0.75 + u * 2.65) * (0.55 + fogBoost * 0.9);
            fxDummy.scale.set(puffScale * 1.25, puffScale, 1);
            fxDummy.updateMatrix();
            cryoInst.setMatrixAt(i, fxDummy.matrix);
            const alpha = Math.sin(Math.min(1, u) * Math.PI) * fogBoost * 0.72;
            fxCol.setHex(cs.baseHex).multiplyScalar(alpha);
            cryoInst.setColorAt(i, fxCol);
          }
          cryoInst.instanceMatrix.needsUpdate = true;
          if (cryoInst.instanceColor) cryoInst.instanceColor.needsUpdate = true;

          // 4. Update 44 low-lying Volumetric Rolling Floor Fog Clouds (1 InstancedMesh)
          for (let i = 0; i < floorFogClouds.length; i++) {
            const fc = floorFogClouds[i];
            const swirlX = Math.sin(t * 0.55 + fc.phase) * 2.6;
            const swirlZ = Math.cos(t * 0.42 + fc.phase * 1.3) * 2.4;
            const riseY = Math.sin(t * 0.9 + fc.phase) * 0.22 + fogBoost * 0.36;
            fxDummy.position.set(fc.originX + swirlX, fc.originY + riseY, fc.originZ + swirlZ);
            fxDummy.quaternion.copy(fxCamQuat);
            const expand = 1.05 + fogBoost * 0.34 + Math.sin(t * 0.8 + fc.phase) * 0.10;
            fxDummy.scale.set(fc.baseW * expand, fc.baseH * expand, 1);
            fxDummy.updateMatrix();
            fogInst.setMatrixAt(i, fxDummy.matrix);
            const alpha = Math.min(1, 0.52 + fogBoost * 0.42 + Math.sin(t * 1.1 + fc.phase) * 0.10);
            fxCol.setHex(fc.baseHex).multiplyScalar(alpha);
            fogInst.setColorAt(i, fxCol);
          }
          fogInst.instanceMatrix.needsUpdate = true;
          if (fogInst.instanceColor) fogInst.instanceColor.needsUpdate = true;
        }

        // Keep legacy ParticleFX emitters active for extra sparks + test parity
        if (particles && distPlayer < 95) {
          if (pyroBoost > 0.2 && Math.random() < 0.15) {
            particles.emitClubFlame(nozzleAnchors[Math.floor(Math.random() * nozzleAnchors.length)]);
          }
          if (fogBoost > 0.2 && Math.random() < 0.15) {
            particles.emitClubFog(nozzleAnchors[Math.floor(Math.random() * nozzleAnchors.length)]);
          }
        }
      }

      // Strictly Scoped DJ Club Music + Dance Floor Notification
      if (playerPos && sound) {
        const edgeDx = Math.max(0, -274 - playerPos.x, playerPos.x - -210);
        const edgeDz = Math.max(0, 152 - playerPos.z, playerPos.z - 230);
        const edgeDist = Math.hypot(edgeDx, edgeDz);
        if (typeof sound.updateDJClubAudio === 'function') {
          sound.updateDJClubAudio(dt, edgeDist);
        }

        const onFloor = this.isOnDanceFloor(playerPos.x, playerPos.z, playerPos.y);
        if (onFloor && !wasOnFloor && hud) {
          hud.toast('🎧 Club Chandil VIP Dance Floor! Music ke saath dance shuru!', 4200);
        }
        wasOnFloor = onFloor;
      }
    },
  };
}
