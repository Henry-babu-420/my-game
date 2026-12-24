import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSignTexture } from './Textures.js';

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

function createFlameSpriteTexture() {
  if (typeof document === 'undefined') return makeSoftRadialDataTex(32, true);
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
  return tex;
}

function createFogSpriteTexture() {
  if (typeof document === 'undefined') return makeSoftRadialDataTex(32, false);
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
  return tex;
}

function createEmberSpriteTexture() {
  if (typeof document === 'undefined') return makeSoftRadialDataTex(16, true);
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
  return tex;
}

export function buildVIPDJClub(map) {
  const clubExtRoot = new THREE.Group();
  const clubIntRoot = new THREE.Group();
  map.scene.add(clubExtRoot, clubIntRoot);
  const scene = clubIntRoot;

  const darkWallMat = new THREE.MeshStandardMaterial({
    color: 0x14161f,
    roughness: 0.72,
    metalness: 0.22,
  });
  const darkFloorMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.16,
    metalness: 0.38,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d7e2,
    roughness: 0.2,
    metalness: 0.88,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b446,
    roughness: 0.22,
    metalness: 0.86,
  });
  const velvetRedMat = new THREE.MeshStandardMaterial({
    color: 0x7c1026,
    roughness: 0.8,
    metalness: 0.06,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x22e8ff,
    emissive: 0x00d8ff,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xff2bb5,
    emissive: 0xff149e,
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });
  const neonPurpleMat = new THREE.MeshStandardMaterial({
    color: 0x9b4dff,
    emissive: 0x7b22ff,
    emissiveIntensity: 2.0,
    roughness: 0.25,
  });
  const barTopMat = new THREE.MeshStandardMaterial({
    color: 0x232836,
    roughness: 0.12,
    metalness: 0.45,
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
  scene.add(arenaFloor);

  // Outer Shell Walls & Roof live in clubExtRoot so exterior skyline reads cleanly from Town/Campus Ave
  addBox(25.0, 10.6, 1.4, -261.5, 5.3, 162.0, darkWallMat, true, { ext: true });
  addBox(25.0, 10.6, 1.4, -222.5, 5.3, 162.0, darkWallMat, true, { ext: true });
  addBox(14.5, 5.0, 1.4, CLUB_CX, 8.1, 162.0, darkWallMat, false, { ext: true }); // Portal header well above 5.6m clearance!
  addBox(1.4, 10.6, 68.0, -274.0, 5.3, 196.0, darkWallMat, true, { ext: true });
  addBox(1.4, 10.6, 68.0, -210.0, 5.3, 196.0, darkWallMat, true, { ext: true });
  addBox(65.4, 10.6, 1.4, CLUB_CX, 5.3, 230.0, darkWallMat, true, { ext: true });
  addBox(65.4, 0.7, 69.4, CLUB_CX, 10.8, 196.0, darkWallMat, false, { ext: true });

  // Exterior Architectural Neon Frame & Huge Glowing Club Marquee Signboard (never block center portal!)
  addBox(0.55, 5.8, 0.55, -249.2, 2.9, 161.2, neonCyanMat, false, { ext: true });
  addBox(0.55, 5.8, 0.55, -234.8, 2.9, 161.2, neonPinkMat, false, { ext: true });
  addBox(15.2, 0.35, 0.55, CLUB_CX, 5.7, 161.1, neonPinkMat, false, { ext: true });
  for (let nx = -270; nx <= -214; nx += 14) {
    if (Math.abs(nx - CLUB_CX) < 9.5) continue;
    addBox(0.28, 9.6, 0.35, nx, 5.0, 161.1, Math.abs(nx) % 28 === 0 ? neonCyanMat : neonPurpleMat, false, { ext: true });
  }

  const clubSignTex = createSignTexture(
    'CLUB CHANDIL VIP',
    '#0d061f',
    '#49f3ff',
    'LIVE DJ • PYRO & FOG SHOW • DARU BAR'
  );
  const clubSign = new THREE.Mesh(
    new THREE.PlaneGeometry(18.0, 3.2),
    new THREE.MeshStandardMaterial({ map: clubSignTex, emissive: 0x1a0836, emissiveIntensity: 0.72, side: THREE.DoubleSide })
  );
  clubSign.position.set(CLUB_CX, 7.65, 160.95);
  clubSign.rotation.y = Math.PI;
  clubExtRoot.add(clubSign);

  // 3. Beat-Reactive 8x8 RGB LED Dance Floor (64 Glossy Dark Glass Neon Tiles for vivid club reflection!)
  const gridN = 8;
  const tileSpan = 4.0;
  const tileGeo = new THREE.BoxGeometry(tileSpan - 0.16, 0.045, tileSpan - 0.16);
  const floorTileMat = new THREE.MeshStandardMaterial({
    color: 0x3b4456,
    roughness: 0.12,
    metalness: 0.32,
  });
  floorTileMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance += diffuseColor.rgb * 0.52;\n#endif'
    );
  };
  const tileMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.18,
    metalness: 0.14,
  });
  tileMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance += diffuseColor.rgb * 0.78;\n#endif'
    );
  };
  const danceFloorInst = new THREE.InstancedMesh(tileGeo, floorTileMat, gridN * gridN);
  const dummy = new THREE.Object3D();
  const tilePalette = [0x00a8c8, 0xc8127d, 0x5c1fd6, 0xb87314];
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
  scene.add(danceFloorInst);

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
  const djLedTex = createSignTexture('DJ KABIR LIVE', '#120829', '#ff4ce2', `PLAYING: ${currentTrackBanner}`);
  const djBoothFrontMat = new THREE.MeshStandardMaterial({
    map: djLedTex,
    emissiveMap: djLedTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.92,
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
  scene.add(djBoothFront);
  // Dual Glowing Jog Platters & Center Mixer Deck
  const vinylJogL = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 18), neonPinkMat);
  vinylJogL.position.set(CLUB_CX - 1.5, CLUB_STAGE_Y + 1.24, 215.2);
  const vinylJogR = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.08, 18), neonCyanMat);
  vinylJogR.position.set(CLUB_CX + 1.5, CLUB_STAGE_Y + 1.24, 215.2);
  const mixerPad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.9), neonPurpleMat);
  mixerPad.position.set(CLUB_CX, CLUB_STAGE_Y + 1.24, 215.2);
  scene.add(vinylJogL, vinylJogR, mixerPad);

  // Twin Giant Club Line-Array Subwoofer Towers with Pulsing Bass Cones!
  const wooferCones = [];
  for (const sx of [-1, 1]) {
    const spkX = CLUB_CX + sx * 8.4;
    addBox(2.8, 4.4, 2.4, spkX, CLUB_STAGE_Y + 2.2, 216.0, darkWallMat, true);
    for (const wy of [CLUB_STAGE_Y + 1.1, CLUB_STAGE_Y + 2.3, CLUB_STAGE_Y + 3.5]) {
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.45, 0.18, 16), sx < 0 ? neonCyanMat : neonPinkMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(spkX, wy, 214.76);
      scene.add(cone);
      wooferCones.push(cone);
    }
  }

  // Giant Animated Equalizer LED Wall behind DJ Kabir (18m wide x 5.8m tall!)
  addBox(18.6, 5.8, 0.5, CLUB_CX, CLUB_STAGE_Y + 2.9, 223.2, darkWallMat, false);
  const eqCount = 18;
  const eqInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 1.0, 0.25), tileMat, eqCount);
  for (let i = 0; i < eqCount; i++) {
    tileColor.setHex(tilePalette[i % tilePalette.length]);
    eqInst.setColorAt(i, tileColor);
    const h0 = 1.6 + (i % 4) * 0.9;
    dummy.position.set(-250.5 + i * 1.0, CLUB_STAGE_Y + 0.4 + h0 * 0.5, 222.85);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, h0, 1);
    dummy.updateMatrix();
    eqInst.setMatrixAt(i, dummy.matrix);
  }
  eqInst.instanceMatrix.needsUpdate = true;
  if (eqInst.instanceColor) eqInst.instanceColor.needsUpdate = true;
  scene.add(eqInst);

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
  scene.add(fxRoot);

  const nozzleBurnerMat = new THREE.MeshStandardMaterial({
    color: 0xff6a14,
    emissive: 0xff5208,
    emissiveIntensity: 1.4,
    roughness: 0.35,
  });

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
    inst.userData.noSSAO = true;
    inst.frustumCulled = false;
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
  const flameInst = makeFxInst(flameTex, pyroNozzles.length * 8, 0.92);
  const cryoInst = makeFxInst(fogTex, pyroNozzles.length * 5, 0.62);
  const emberInst = makeFxInst(emberTex, 42, 0.95);
  const fogInst = makeFxInst(fogTex, 44, 0.34);

  for (let i = 0; i < pyroNozzles.length; i++) {
    const nx = pyroNozzles[i];
    queueStatic(new THREE.CylinderGeometry(0.24, 0.30, 0.48, 12), goldMat, intBatches, nx, CLUB_STAGE_Y + 0.24, 211.9);
    queueStatic(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 10), nozzleBurnerMat, intBatches, nx, CLUB_STAGE_Y + 0.48, 211.9);
    nozzleAnchors.push({ x: nx, y: CLUB_STAGE_Y + 0.52, z: 211.9, idx: i });

    // 8 soft billowing additive flame tongues per pyro nozzle (48 total, 1 InstancedMesh draw call!)
    for (let f = 0; f < 8; f++) {
      flameSprites.push({
        baseHex: f < 2 ? 0xfff0c2 : f < 5 ? 0xff9220 : 0xff3b08,
        nozzleIdx: i,
        nx,
        baseY: CLUB_STAGE_Y + 0.52,
        nz: 211.9,
        age: (f / 8) * 0.72,
        maxAge: 0.62 + (f % 3) * 0.11,
        swirlSeed: i * 1.9 + f * 2.37,
        baseScale: 0.95 + (f % 3) * 0.22,
      });
    }

    // 5 pressurized vertical/angled CO2 Cryo Jet vapor plumes per cannon (30 total, 1 InstancedMesh draw call!)
    for (let k = 0; k < 5; k++) {
      cryoJetSprites.push({
        baseHex: k % 2 === 0 ? 0xeaf7ff : 0xd0e8ff,
        nozzleIdx: i,
        nx,
        baseY: CLUB_STAGE_Y + 0.52,
        nz: 211.75,
        age: (k / 5) * 0.9,
        maxAge: 0.88 + (k % 2) * 0.18,
        seed: i * 1.7 + k * 3.1,
      });
    }
  }

  // 42 rising glowing Pyro Ember Sparks drifting into stage rafters (1 InstancedMesh draw call!)
  for (let e = 0; e < 42; e++) {
    const nx = pyroNozzles[e % pyroNozzles.length];
    emberSprites.push({
      baseHex: e % 2 === 0 ? 0xffc855 : 0xff6b1c,
      nx,
      age: (e / 42) * 1.4,
      maxAge: 1.15 + (e % 5) * 0.18,
      vx: Math.sin(e * 4.3) * 0.9,
      vy: 3.4 + (e % 4) * 0.8,
      vz: -0.7 - (e % 3) * 0.35,
      seed: e * 1.93,
    });
  }

  // 44 Volumetric Rolling Floor Fog Clouds sweeping across DJ Stage Front & LED Dance Floor (1 InstancedMesh!)
  for (let fc = 0; fc < 44; fc++) {
    const fogTint = fc % 3 === 0 ? 0xd9f2ff : fc % 3 === 1 ? 0xeadbff : 0xffdcf4;
    const spreadX = CLUB_CX + ((fc % 11) - 5) * 3.1 + Math.sin(fc * 2.1) * 1.2;
    const spreadZ = 176.0 + Math.floor(fc / 11) * 9.5 + Math.cos(fc * 1.7) * 2.5;
    const baseY = 0.55 + (fc % 3) * 0.28;
    const baseW = 2.8 + (fc % 4) * 0.65;
    const baseH = 1.4 + (fc % 3) * 0.38;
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

  // Overhead Aluminum Lighting Truss, Neon Halo Ring, Rotating Disco Mirror Ball & Sweeping Volumetric Beams!
  addBox(36.0, 0.45, 0.65, CLUB_CX, 8.6, 184.0, chromeMat, false);
  addBox(36.0, 0.45, 0.65, CLUB_CX, 8.6, 206.0, chromeMat, false);
  const discoRig = new THREE.Group();
  discoRig.position.set(CLUB_CX, 7.65, 192.0);
  const mirrorBall = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.05, 2),
    new THREE.MeshPhysicalMaterial({ color: 0xeaf2f8, metalness: 0.96, roughness: 0.08, clearcoat: 1.0, flatShading: true })
  );
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.11, 10, 32), neonCyanMat);
  haloRing.rotation.x = Math.PI / 2;
  discoRig.add(mirrorBall, haloRing);
  const ballMount = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), chromeMat);
  ballMount.position.set(CLUB_CX, 8.8, 192.0);
  scene.add(discoRig, ballMount);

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
  if (acousticParts.length) scene.add(new THREE.Mesh(mergeGeometries(acousticParts, false), acousticMat));
  if (cyanTrimParts.length) scene.add(new THREE.Mesh(mergeGeometries(cyanTrimParts, false), neonCyanMat));
  if (pinkTrimParts.length) scene.add(new THREE.Mesh(mergeGeometries(pinkTrimParts, false), neonPinkMat));

  const beams = [];
  const sharedBeamGeo = new THREE.ConeGeometry(2.6, 11.5, 12, 1, true);
  sharedBeamGeo.translate(0, -5.75, 0);
  const sharedBeamMats = [0x22e8ff, 0xff22b2, 0xa34bff].map((hex) => new THREE.MeshBasicMaterial({
    color: hex,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  for (let i = 0; i < 6; i++) {
    const bx = -255 + i * 5.2;
    const bz = i % 2 === 0 ? 184.0 : 206.0;
    const beamMesh = new THREE.Mesh(sharedBeamGeo, sharedBeamMats[i % 3]);
    beamMesh.position.set(bx, 8.4, bz);
    scene.add(beamMesh);
    beams.push({ mesh: beamMesh, phase: i * 1.1 });
  }

  // 6. West Wing: Neon Cocktail & Daru Bar + Glowing Bottle Rack + Bar Stools (X=-273..-260, Z=178..208)
  addBox(2.2, 1.12, 26.0, -265.4, 0.56, 193.0, barTopMat, true, { tag: 'club_bar' });
  addBox(2.4, 0.12, 26.2, -265.4, 1.16, 193.0, neonCyanMat, false);
  addBox(1.8, 0.3, 18.0, -265.4, 6.2, 193.0, barTopMat, false);
  const barSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.0, 1.8),
    new THREE.MeshStandardMaterial({
      map: createSignTexture('VIP BAR & DRINKS', '#180826', '#ff4dd2', 'WHISKY • VODKA • BEER • COCKTAILS [E]'),
      emissive: 0x220836,
      emissiveIntensity: 0.7,
      side: THREE.DoubleSide,
    })
  );
  barSign.position.set(-264.4, 5.2, 193.0);
  barSign.rotation.y = Math.PI / 2;
  scene.add(barSign);

  // Backlit Liquor Display Wall & Realistic Capped Bottles along X=-272
  addBox(1.2, 4.6, 22.0, -271.8, 2.3, 193.0, darkWallMat, true);
  addBox(0.9, 0.14, 20.5, -271.0, 1.65, 193.0, neonPinkMat, false);
  addBox(0.9, 0.14, 20.5, -271.0, 2.65, 193.0, neonCyanMat, false);
  const bottleCount = 36;
  const bottleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.13, 0.42, 8), tileMat, bottleCount);
  const neckInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.075, 0.2, 8), goldMat, bottleCount);
  const bCols = [0xd98a22, 0x3bd6ff, 0x32d665, 0xff3b8b, 0xf2e496];
  for (let i = 0; i < bottleCount; i++) {
    const tier = i < 18 ? 0 : 1;
    const bz = 184.0 + (i % 18) * 1.05;
    const baseY = tier === 0 ? 1.93 : 2.93;
    dummy.position.set(-271.0, baseY, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bottleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(-271.0, baseY + 0.3, bz);
    dummy.updateMatrix();
    neckInst.setMatrixAt(i, dummy.matrix);
    tileColor.setHex(bCols[i % bCols.length]);
    bottleInst.setColorAt(i, tileColor);
  }
  bottleInst.instanceMatrix.needsUpdate = true;
  neckInst.instanceMatrix.needsUpdate = true;
  if (bottleInst.instanceColor) bottleInst.instanceColor.needsUpdate = true;
  scene.add(bottleInst, neckInst);

  // Bar Stools along Front of Bar Counter (batched into intBatches!)
  const clubSeats = [];
  for (let s = 0; s < 5; s++) {
    const sz = 183 + s * 5.0;
    queueStatic(new THREE.CylinderGeometry(0.08, 0.2, 0.72, 8), chromeMat, intBatches, -263.4, 0.36, sz);
    queueStatic(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 12), velvetRedMat, intBatches, -263.4, 0.74, sz);
    clubSeats.push({ x: -263.4, y: 0.48, z: sz, yaw: -Math.PI / 2, label: 'Sit at Cocktail Bar Stool' });
  }

  // 7. East Wing: Plush Velvet VIP Lounge Sofa Booths, Cushions, Bottle Buckets & Backlit Glasses (X=-224..-212, Z=178..210)
  for (const bz of [183.0, 195.0, 207.0]) {
    // Crimson Velvet Sofa Booth + Cushioned Backrest + Neon Acrylic Cocktail Table + Lit Drinks
    addBox(2.2, 1.15, 7.4, -214.0, 0.58, bz, velvetRedMat, true);
    addBox(0.55, 0.72, 7.2, -213.1, 1.35, bz, velvetRedMat, false);
    addBox(1.6, 0.78, 3.6, -218.2, 0.39, bz, barTopMat, true);
    addBox(1.65, 0.08, 3.65, -218.2, 0.8, bz, neonPinkMat, false);
    queueStatic(new THREE.CylinderGeometry(0.22, 0.18, 0.34, 10), goldMat, intBatches, -218.2, 1.0, bz);
    for (const gz of [bz - 1.0, bz + 1.0]) {
      queueStatic(
        new THREE.CylinderGeometry(0.08, 0.055, 0.18, 8),
        gz > bz ? neonCyanMat : neonPinkMat,
        intBatches,
        -218.3,
        0.94,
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
  const eqDummy = new THREE.Object3D();

  return {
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
      const newTex = createSignTexture('DJ KABIR LIVE', '#120829', '#ff4ce2', `PLAYING: ${currentTrackBanner}`);
      if (djBoothFrontMat.map && djBoothFrontMat.map !== newTex) {
        try { djBoothFrontMat.map.dispose(); } catch (_) {}
      }
      djBoothFrontMat.map = newTex;
      djBoothFrontMat.emissiveMap = newTex;
      djBoothFrontMat.needsUpdate = true;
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
      const showExt = !playerPos || distPlayer < 290;
      const showInt = !playerPos || distPlayer < 76;
      if (clubExtRoot.visible !== showExt) clubExtRoot.visible = showExt;
      if (clubIntRoot.visible !== showInt) clubIntRoot.visible = showInt;
      fxRoot.visible = showInt;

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

        // Sweep Overhead Club Spotlights / Laser Beams
        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          b.mesh.rotation.z = Math.sin(t * 2.2 + b.phase) * 0.52;
          b.mesh.rotation.x = Math.cos(t * 1.7 + b.phase) * 0.34;
        }

        // Pulse Color Lights
        djLight.intensity = 3.8 + beatVal * 1.8;
        crowdLight.intensity = 3.4 + (1 - beatVal) * 1.9;

        const waveTick = Math.floor(t * 4.2);
        for (let i = 0; i < tileMeta.length; i++) {
          const tm = tileMeta[i];
          const cIdx = (tm.gx + tm.gz + waveTick) % tilePalette.length;
          tileColor.setHex(tilePalette[cIdx]);
          danceFloorInst.setColorAt(i, tileColor);
        }
        if (danceFloorInst.instanceColor) danceFloorInst.instanceColor.needsUpdate = true;

        for (let i = 0; i < eqCount; i++) {
          const h = 0.8 + (0.5 + 0.5 * Math.sin(t * 11.5 + i * 0.65)) * 4.4;
          eqDummy.position.set(-250.5 + i * 1.0, CLUB_STAGE_Y + 0.4 + h * 0.5, 222.85);
          eqDummy.scale.set(1, h, 1);
          eqDummy.updateMatrix();
          eqInst.setMatrixAt(i, eqDummy.matrix);
        }
        eqInst.instanceMatrix.needsUpdate = true;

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

        // 1. Update 48 organic rising flame tongues (1 InstancedMesh)
        const flameReach = 1.2 + pyroBoost * 4.1;
        for (let i = 0; i < flameSprites.length; i++) {
          const fs = flameSprites[i];
          fs.age += dt * (1.2 + pyroBoost * 1.45);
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
          eb.age += dt * (0.7 + pyroBoost * 0.9);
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
          cs.age += dt * (1.0 + fogBoost * 0.9);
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

        // Keep legacy ParticleFX emitters active for extra sparks + test parity
        if (particles && distPlayer < 95) {
          if (pyroBoost > 0.2 && Math.random() < 0.42) {
            particles.emitClubFlame(nozzleAnchors[Math.floor(Math.random() * nozzleAnchors.length)]);
          }
          if (fogBoost > 0.2 && Math.random() < 0.45) {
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
