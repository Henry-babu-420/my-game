import * as THREE from 'three';
import { createSignTexture } from './Textures.js';

export const MANDIR_CX = 230;
export const MANDIR_CZ = 72;
export const JAGATI_Y = 2.2;
export const GARBHAGRIHA_FLOOR_Y = 2.36;

export const SURAJ_POS = new THREE.Vector3(223.8, 0.02, 22.0);
export const SURAJ_2_POS = new THREE.Vector3(236.2, 0.02, 22.0);
export const PANDIT_POS = new THREE.Vector3(228.5, GARBHAGRIHA_FLOOR_Y, 89.2);
export const MURTI_POS = new THREE.Vector3(230.0, GARBHAGRIHA_FLOOR_Y, 93.2);

export function buildAyodhyaRamMandir(map) {
  const mandirRoot = new THREE.Group();
  map.scene.add(mandirRoot);
  const scene = mandirRoot;
  const sandTex = map.textures.sandstoneTex;
  const sandBump = map.textures.sandstoneBumpTex || sandTex;
  const marbleTex = map.textures.marbleFloorTex;

  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6a37d,
    map: sandTex,
    normalMap: map.textures.sandstoneNormalTex || null,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: map.textures.sandstoneRoughnessTex || null,
    bumpMap: sandBump,
    bumpScale: 0.045,
    roughness: 0.74,
    metalness: 0.04,
  });
  const sandstoneDarkMat = new THREE.MeshStandardMaterial({
    color: 0xc67854,
    map: sandTex,
    normalMap: map.textures.sandstoneNormalTex || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: map.textures.sandstoneRoughnessTex || null,
    bumpMap: sandBump,
    bumpScale: 0.055,
    roughness: 0.80,
    metalness: 0.05,
  });
  const sandstoneLightMat = new THREE.MeshStandardMaterial({
    color: 0xf4c29e,
    map: sandTex,
    normalMap: map.textures.sandstoneNormalTex || null,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: map.textures.sandstoneRoughnessTex || null,
    bumpMap: sandBump,
    bumpScale: 0.035,
    roughness: 0.70,
    metalness: 0.04,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf8f4ec,
    map: marbleTex,
    normalMap: map.textures.marbleNormalTex || null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: map.textures.marbleRoughnessTex || null,
    roughness: 0.22,
    metalness: 0.1,
  });
  const marbleTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfcf9f2,
    normalMap: map.textures.marbleNormalTex || null,
    roughnessMap: map.textures.marbleRoughnessTex || null,
    roughness: 0.20,
    metalness: 0.08,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c142,
    roughness: 0.2,
    metalness: 0.9,
    emissive: 0x3f2700,
    emissiveIntensity: 0.24,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe4e8ef,
    roughness: 0.18,
    metalness: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a038,
    roughness: 0.26,
    metalness: 0.84,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb85828,
    roughness: 0.34,
    metalness: 0.7,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: 0xf8f1dc,
    roughness: 0.32,
  });
  const bhagwaMat = new THREE.MeshStandardMaterial({
    color: 0xff6200,
    roughness: 0.68,
    metalness: 0.04,
    emissive: 0x6b2200,
    emissiveIntensity: 0.32,
    side: THREE.DoubleSide,
  });
  const krishnaShilaMat = new THREE.MeshStandardMaterial({
    color: 0x181a20,
    roughness: 0.2,
    metalness: 0.22,
  });
  const pitambarMat = new THREE.MeshStandardMaterial({
    color: 0xf6ab27,
    roughness: 0.38,
    metalness: 0.32,
    emissive: 0x4d2a00,
    emissiveIntensity: 0.22,
  });
  const garlandMat = new THREE.MeshStandardMaterial({ color: 0xff7218, roughness: 0.62 });
  const yellowGarlandMat = new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: 0.62 });
  const roseGarlandMat = new THREE.MeshStandardMaterial({ color: 0xd42236, roughness: 0.58 });
  const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2c6e2c, roughness: 0.76 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4f3a2a, roughness: 0.9 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffe47a,
    emissive: 0xff941a,
    emissiveIntensity: 3.6,
    roughness: 0.14,
  });
  const redVelvetMat = new THREE.MeshStandardMaterial({ color: 0x8f1822, roughness: 0.8 });
  const matJuteMat = new THREE.MeshStandardMaterial({ color: 0x9c7c52, roughness: 0.94 });

  const addStaticBox = (w, h, d, x, y, z, mat, collide = false, opts = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow ?? false;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
    scene.add(mesh);
    if (collide) {
      map.addCollider(x, z, w, d, y - h / 2, y + h / 2, opts.tag || 'mandir');
    }
    return mesh;
  };

  // Helper: Draped Marigold + Rose Swag Garland between two x spans
  const addFloralGarlandSwag = (cx, y, z, radius, tube = 0.11, rotY = 0) => {
    const g = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 7, 16, Math.PI), garlandMat);
    g.position.set(cx, y, z);
    g.rotation.z = Math.PI;
    if (rotY) g.rotation.y = rotY;
    scene.add(g);
    const beads = 5;
    for (let b = 0; b < beads; b++) {
      const a = ((b + 0.5) / beads) * Math.PI;
      const bx = cx + Math.cos(a) * radius * Math.cos(rotY);
      const bz = z + Math.cos(a) * radius * Math.sin(rotY);
      const by = y - Math.sin(a) * radius;
      const tassel = new THREE.Mesh(new THREE.SphereGeometry(tube * 1.15, 7, 6), b % 2 === 0 ? roseGarlandMat : yellowGarlandMat);
      tassel.position.set(bx, by - tube, bz);
      scene.add(tassel);
    }
  };

  // 1. Forecourt Approach Apron connecting NH-32 (Z=0) directly to Singhdwar Courtyard
  const forecourtPave = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 23),
    new THREE.MeshStandardMaterial({ color: 0xce8e6e, map: sandTex, bumpMap: sandBump, bumpScale: 0.04, roughness: 0.82 })
  );
  forecourtPave.rotation.x = -Math.PI / 2;
  forecourtPave.position.set(MANDIR_CX, 0.022, 16.5);
  forecourtPave.receiveShadow = true;
  scene.add(forecourtPave);

  // Granite / Sandstone Forecourt Entrance Bollards framing Arrival from NH-32
  for (const sx of [-1, 1]) {
    for (const bz of [9.0, 14.5]) {
      const boll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 10), sandstoneDarkMat);
      boll.position.set(MANDIR_CX + sx * 10.5, 0.45, bz);
      const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), goldMat);
      topOrb.position.set(MANDIR_CX + sx * 10.5, 0.96, bz);
      scene.add(boll, topOrb);
    }
  }

  // Full Courtyard Flagstone Floor inside Parkota (X=193..267, Z=23..115)
  const yardFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(74, 92),
    new THREE.MeshStandardMaterial({ color: 0xd99978, map: sandTex, bumpMap: sandBump, bumpScale: 0.04, roughness: 0.8 })
  );
  yardFloor.rotation.x = -Math.PI / 2;
  yardFloor.position.set(MANDIR_CX, 0.02, 69);
  yardFloor.receiveShadow = true;
  scene.add(yardFloor);

  // Central White Makrana Inlay Path + Crimson Velvet Ceremonial Carpet up to Staircase
  addStaticBox(9.6, 0.03, 18.5, MANDIR_CX, 0.028, 19.8, marbleMat, false);
  addStaticBox(4.2, 0.036, 17.5, MANDIR_CX, 0.038, 20.3, redVelvetMat, false);

  // 2. Courtyard Boundary Parkota Wall (X=192..268, Z=24..115) with Wide Open 16m North Singhdwar Entry
  addStaticBox(30, 3.2, 1.4, 207, 1.6, 24.0, sandstoneMat, true);
  addStaticBox(30, 3.2, 1.4, 253, 1.6, 24.0, sandstoneMat, true);
  addStaticBox(30.4, 0.55, 1.85, 207, 3.35, 24.0, sandstoneDarkMat, false);
  addStaticBox(30.4, 0.55, 1.85, 253, 3.35, 24.0, sandstoneDarkMat, false);
  // Decorative carved balustrade merlons along top of North Parkota wall
  for (let mx = 194; mx <= 266; mx += 4.5) {
    if (mx > 220 && mx < 240) continue;
    addStaticBox(0.9, 0.55, 0.9, mx, 3.85, 24.0, sandstoneLightMat, false);
  }
  // West, East, South Parkota Enclosure Walls
  addStaticBox(1.4, 3.2, 91, 192, 1.6, 69.5, sandstoneMat, true);
  addStaticBox(1.4, 3.2, 91, 268, 1.6, 69.5, sandstoneMat, true);
  addStaticBox(77, 3.2, 1.4, MANDIR_CX, 1.6, 115.0, sandstoneMat, true);
  addStaticBox(1.85, 0.55, 91.5, 192, 3.35, 69.5, sandstoneDarkMat, false);
  addStaticBox(1.85, 0.55, 91.5, 268, 3.35, 69.5, sandstoneDarkMat, false);
  addStaticBox(77.6, 0.55, 1.85, MANDIR_CX, 3.35, 115.0, sandstoneDarkMat, false);

  // Grand Carved Singhdwar Outer Torana Gateway Arch (Pillar sides X=221.4 & 238.6, open center 15.2m!)
  for (const sx of [-1, 1]) {
    const px = MANDIR_CX + sx * 8.6;
    addStaticBox(2.2, 0.75, 2.4, px, 0.37, 24.0, sandstoneDarkMat, false);
    addStaticBox(1.85, 6.4, 2.0, px, 3.2, 24.0, sandstoneMat, true, { castShadow: true });
    addStaticBox(2.3, 0.65, 2.5, px, 6.55, 24.0, sandstoneLightMat, false);
    addStaticBox(1.75, 0.9, 1.75, px, 7.2, 24.0, sandstoneDarkMat, false);
    const kal = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), goldMat);
    kal.position.set(px, 7.9, 24.0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.78, 10), goldMat);
    tip.position.set(px, 8.5, 24.0);
    scene.add(kal, tip);
  }
  addStaticBox(19.8, 1.35, 1.9, MANDIR_CX, 6.45, 24.0, sandstoneDarkMat, false, { castShadow: true });
  addStaticBox(15.5, 1.15, 1.5, MANDIR_CX, 7.65, 24.0, sandstoneMat, false);
  addStaticBox(10.0, 0.85, 1.25, MANDIR_CX, 8.55, 24.0, sandstoneLightMat, false);
  const archTopAmal = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.45, 16), goldMat);
  archTopAmal.position.set(MANDIR_CX, 9.2, 24.0);
  const archTopCrown = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.5, 10), goldMat);
  archTopCrown.position.set(MANDIR_CX, 10.15, 24.0);
  scene.add(archTopAmal, archTopCrown);

  // Scalloped Marigold Garlands beneath Singhdwar Gateway Arch
  addFloralGarlandSwag(225.8, 5.72, 23.25, 3.2, 0.13);
  addFloralGarlandSwag(234.2, 5.72, 23.25, 3.2, 0.13);

  // Authentic Ayodhya Mandir Signboard over Entrance Arch (clean unclipped framing)
  const signTex = createSignTexture(
    'SHREE RAM MANDIR',
    '#7a1e12',
    '#ffe08a',
    'AYODHYA DHAM • JAI SHRI RAM'
  );
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.34, side: THREE.DoubleSide });
  const frontBoard = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 2.2), signMat);
  frontBoard.position.set(MANDIR_CX, 6.45, 22.98);
  frontBoard.rotation.y = Math.PI;
  scene.add(frontBoard);

  // 3. Suraj & Suraj 2 Entrance Seating Mats + Brass Begging Bowls (Clear outside Singhdwar at Z=22.0)
  const buildBeggarStation = (pos) => {
    const towardCenter = pos.x < MANDIR_CX ? 0.45 : -0.45;
    const matMesh = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 1.38), matJuteMat);
    matMesh.position.set(pos.x, 0.03, pos.z);
    matMesh.receiveShadow = true;
    scene.add(matMesh);

    const katora = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.11, 0.13, 12), brassMat);
    katora.position.set(pos.x + towardCenter, 0.1, pos.z - 0.65);
    scene.add(katora);

    const coinPile = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 10), goldMat);
    coinPile.position.set(katora.position.x, 0.165, katora.position.z);
    scene.add(coinPile);

    const clayPot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), sandstoneDarkMat);
    clayPot.position.set(pos.x - towardCenter * 1.15, 0.16, pos.z + 0.32);
    scene.add(clayPot);
  };
  buildBeggarStation(SURAJ_POS);
  buildBeggarStation(SURAJ_2_POS);

  // Four Ornate Nagara Corner Shrines inside Parkota (Surya, Bhagwati, Ganesh, Shiv)
  const addMiniShrine = (sx, sz) => {
    addStaticBox(5.6, 0.85, 5.6, sx, 0.42, sz, sandstoneDarkMat, true);
    addStaticBox(4.0, 2.9, 4.0, sx, 2.3, sz, sandstoneMat, true);
    for (let t = 0; t < 5; t++) {
      const w = 4.4 - t * 0.72;
      addStaticBox(w, 0.72, w, sx, 4.05 + t * 0.7, sz, t % 2 === 0 ? sandstoneDarkMat : sandstoneLightMat, false);
    }
    const amal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.28, 12), goldMat);
    amal.position.set(sx, 7.65, sz);
    const gOrb = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 8), goldMat);
    gOrb.position.set(sx, 8.2, sz);
    scene.add(amal, gOrb);
  };
  addMiniShrine(197.5, 29.5);
  addMiniShrine(262.5, 29.5);
  addMiniShrine(197.5, 109.5);
  addMiniShrine(262.5, 109.5);

  // Twin Towering Carved Stone Deepastambh (Temple Lamp Towers) with Flickering Brass Diyas!
  const diyaFlames = [];
  const addDeepastambh = (dx, dz) => {
    addStaticBox(2.2, 0.9, 2.2, dx, 0.45, dz, sandstoneDarkMat, true);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 6.2, 10), sandstoneMat);
    shaft.position.set(dx, 3.8, dz);
    shaft.castShadow = true;
    scene.add(shaft);
    for (let tier = 0; tier < 3; tier++) {
      const ty = 2.6 + tier * 1.45;
      const rad = 1.05 - tier * 0.14;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.9, 0.18, 8), sandstoneLightMat);
      ring.position.set(dx, ty, dz);
      scene.add(ring);
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + tier * 0.4;
        const lx = dx + Math.cos(ang) * (rad * 0.85);
        const lz = dz + Math.sin(ang) * (rad * 0.85);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.06, 0.1, 8), brassMat);
        cup.position.set(lx, ty + 0.14, lz);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), flameMat);
        fl.position.set(lx, ty + 0.27, lz);
        scene.add(cup, fl);
        diyaFlames.push(fl);
      }
    }
    const topDome = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.1, 8), goldMat);
    topDome.position.set(dx, 7.35, dz);
    scene.add(topDome);
  };
  addDeepastambh(213.5, 29.0);
  addDeepastambh(246.5, 29.0);

  // Sacred Courtyard Trees (Ashok & Peepal) inside Sandstone Octagon Chabutra Planters
  const addSacredCourtyardTree = (tx, tz) => {
    addStaticBox(2.6, 0.75, 2.6, tx, 0.37, tz, sandstoneDarkMat, true);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 4.2, 8), barkMat);
    trunk.position.set(tx, 2.4, tz);
    trunk.castShadow = true;
    scene.add(trunk);
    for (const [ox, oy, oz, rad] of [[0, 4.8, 0, 1.9], [-0.85, 4.3, 0.5, 1.35], [0.85, 4.4, -0.4, 1.4], [0.2, 5.4, 0.2, 1.35]]) {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(rad, 10, 8), leafGreenMat);
      crown.position.set(tx + ox, oy, tz + oz);
      crown.castShadow = true;
      scene.add(crown);
    }
  };
  addSacredCourtyardTree(198.5, 52.0);
  addSacredCourtyardTree(261.5, 52.0);

  // Courtyard Prasad & Footwear Pavilion + Tulsi Vrindavan Planter + Daan Patra
  addStaticBox(6.8, 0.25, 3.8, 206.0, 0.12, 29.5, sandstoneDarkMat, false);
  addStaticBox(6.6, 0.28, 3.6, 206.0, 3.1, 29.5, sandstoneLightMat, false);
  addStaticBox(6.4, 1.0, 1.1, 206.0, 0.72, 28.4, copperMat, true);
  map.addSign('PRASAD & JOOTA GHAR', 'FREE CHAPPAL STAND', 206.0, 2.75, 27.6, 5.2, 1.0, Math.PI, '#5c2414', '#ffe49c');

  // Sacred Tulsi Vrindavan Planter on East side of Courtyard
  addStaticBox(1.8, 1.15, 1.8, 253.5, 0.58, 30.5, sandstoneLightMat, true);
  const tulsiBush = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), leafGreenMat);
  tulsiBush.position.set(253.5, 1.45, 30.5);
  scene.add(tulsiBush);

  // 4. Grand Carved Singhdwar Staircase (X=224.2..235.8, Z=29..38, 0.02 -> 2.2m) + Detailed Elephant & Lion Statues
  const numSteps = 14;
  for (let s = 0; s < numSteps; s++) {
    const frac = (s + 1) / numSteps;
    const stepH = frac * JAGATI_Y;
    const stepZ = 29.0 + (s + 0.5) * (9.0 / numSteps);
    addStaticBox(11.6, stepH, 0.72, MANDIR_CX, stepH * 0.5, stepZ, s % 2 === 0 ? sandstoneLightMat : sandstoneMat, false);
  }
  // Ceremonial Red Carpet Stair Runner up the center of the staircase!
  addStaticBox(3.6, 0.05, 10.6, MANDIR_CX, JAGATI_Y * 0.5 + 0.14, 33.6, redVelvetMat, false, { rx: -Math.atan2(JAGATI_Y, 9.0) });

  // Sculpted Ceremonial Sandstone Elephants (Gaja) & Roaring Lions (Simha) guarding Stairs
  const buildGuardianElephant = (ex, ez) => {
    addStaticBox(1.85, 1.05, 2.2, ex, 0.52, ez, sandstoneDarkMat, true, { castShadow: true });
    const g = new THREE.Group();
    g.position.set(ex, 1.05, ez);
    g.rotation.y = Math.PI; // Facing North (-Z) to welcome visitors
    // 4 Carved Pillar Legs
    for (const lx of [-0.36, 0.36]) {
      for (const lz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.78, 8), sandstoneMat);
        leg.position.set(lx, 0.39, lz);
        g.add(leg);
      }
    }
    // Rounded Barrel Body + Royal Gold-Bordered Velvet Jhul Saddle Blanket
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), sandstoneMat);
    body.scale.set(0.88, 0.92, 1.32);
    body.position.set(0, 0.96, 0);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.55, 0.98), redVelvetMat);
    blanket.position.set(0, 1.08, -0.05);
    const goldHem = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 1.02), goldMat);
    goldHem.position.set(0, 0.84, -0.05);
    // Head, Ears, Curved Saluting Trunk, Twin Ivory Tusks & Crown
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), sandstoneLightMat);
    head.position.set(0, 1.24, 0.72);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.48), sandstoneMat);
      ear.position.set(sx * 0.44, 1.24, 0.56);
      ear.rotation.y = sx * 0.38;
      const tusk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.55, 8), ivoryMat);
      tusk.position.set(sx * 0.18, 1.02, 1.04);
      tusk.rotation.x = Math.PI * 0.42;
      g.add(ear, tusk);
    }
    const trunkUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.55, 8), sandstoneLightMat);
    trunkUpper.position.set(0, 1.02, 1.05);
    trunkUpper.rotation.x = -0.35;
    const trunkTip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.42, 8), sandstoneLightMat);
    trunkTip.position.set(0, 1.28, 1.22);
    trunkTip.rotation.x = 0.55;
    const headCrown = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 8), goldMat);
    headCrown.position.set(0, 1.68, 0.72);
    g.add(body, blanket, goldHem, head, trunkUpper, trunkTip, headCrown);
    scene.add(g);
  };

  const buildGuardianLion = (lx, lz) => {
    addStaticBox(1.65, 1.45, 2.0, lx, 0.72, lz, sandstoneDarkMat, true, { castShadow: true });
    const g = new THREE.Group();
    g.position.set(lx, 1.45, lz);
    g.rotation.y = Math.PI;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 1.25), sandstoneMat);
    torso.position.set(0, 0.52, -0.08);
    torso.rotation.x = -0.22;
    const mane = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), sandstoneDarkMat);
    mane.position.set(0, 0.94, 0.38);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.46), sandstoneLightMat);
    snout.position.set(0, 0.9, 0.72);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 8), goldMat);
    crown.position.set(0, 1.46, 0.4);
    for (const sx of [-1, 1]) {
      const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.75, 8), sandstoneLightMat);
      paw.position.set(sx * 0.28, 0.38, 0.45);
      g.add(paw);
    }
    g.add(torso, mane, snout, crown);
    scene.add(g);
  };

  for (const sx of [-1, 1]) {
    const bx = MANDIR_CX + sx * 6.6;
    addStaticBox(1.5, 1.7, 9.2, bx, 0.85, 33.5, sandstoneDarkMat, true, { castShadow: true });
    buildGuardianElephant(bx, 27.6);
    buildGuardianLion(bx, 31.4);
  }

  // 5. Elevated Sandstone Jagati Plinth (X=203..257, Z=38..105, Y=2.2m) with Open Stair Arrival
  const jagatiDeck = new THREE.Mesh(new THREE.BoxGeometry(54, JAGATI_Y, 67), sandstoneDarkMat);
  jagatiDeck.position.set(MANDIR_CX, JAGATI_Y * 0.5, 71.5);
  jagatiDeck.receiveShadow = true;
  jagatiDeck.castShadow = true;
  scene.add(jagatiDeck);

  // Carved Light-Sandstone Molding Belt around Upper Plinth Edge
  addStaticBox(54.5, 0.3, 67.5, MANDIR_CX, JAGATI_Y - 0.15, 71.5, sandstoneLightMat, false);

  // Solid Plinth Colliders (open stair mouth at X=223.8..236.2, Z=38..39.2)
  map.addCollider(213.4, 71.5, 20.8, 67, -0.2, JAGATI_Y - 0.22, 'mandir_plinth');
  map.addCollider(246.6, 71.5, 20.8, 67, -0.2, JAGATI_Y - 0.22, 'mandir_plinth');
  map.addCollider(MANDIR_CX, 72.1, 12.6, 65.8, -0.2, JAGATI_Y - 0.22, 'mandir_plinth');

  // Parapet Stone Railings with Carved Balustrade Posts around Jagati Perimeter (leaving North stairs open!)
  addStaticBox(21.0, 0.92, 0.65, 213.5, JAGATI_Y + 0.46, 38.2, sandstoneLightMat, true);
  addStaticBox(21.0, 0.92, 0.65, 246.5, JAGATI_Y + 0.46, 38.2, sandstoneLightMat, true);
  addStaticBox(0.65, 0.92, 67.0, 203.3, JAGATI_Y + 0.46, 71.5, sandstoneLightMat, true);
  addStaticBox(0.65, 0.92, 67.0, 256.7, JAGATI_Y + 0.46, 71.5, sandstoneLightMat, true);
  addStaticBox(54.0, 0.92, 0.65, MANDIR_CX, JAGATI_Y + 0.46, 104.7, sandstoneLightMat, true);

  // Polished Makrana White Marble Hall Floor + Red Ceremonial Carpet up to Garbhagriha
  const mandapMarbleFloor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.06, 61), marbleMat);
  mandapMarbleFloor.position.set(MANDIR_CX, JAGATI_Y + 0.03, 69.5);
  mandapMarbleFloor.receiveShadow = true;
  scene.add(mandapMarbleFloor);

  const sideWingFloor = new THREE.Mesh(new THREE.BoxGeometry(47, 0.055, 15.5), marbleMat);
  sideWingFloor.position.set(MANDIR_CX, JAGATI_Y + 0.028, 71.5);
  sideWingFloor.receiveShadow = true;
  scene.add(sideWingFloor);

  // Red Ceremonial Nave Carpet from Top of Stairs (Z=38) right up to Garbhagriha (Z=84)
  addStaticBox(3.4, 0.03, 45.0, MANDIR_CX, JAGATI_Y + 0.075, 60.5, redVelvetMat, false);

  // Brass Temple Daan Patra (Donation Box) at entrance of Nritya Mandap
  addStaticBox(1.1, 1.05, 0.75, MANDIR_CX - 4.0, JAGATI_Y + 0.54, 41.2, brassMat, true);
  addStaticBox(1.16, 0.14, 0.8, MANDIR_CX - 4.0, JAGATI_Y + 1.08, 41.2, goldMat, false);

  // 6. High-Detail Multi-Tier Instanced Nagara Pillars (5 Draw Calls for all 70+ Carved Pillars!)
  const pillarCoords = [];
  const addPillarRow = (xs, zs) => {
    for (const px of xs) {
      for (const pz of zs) {
        pillarCoords.push([px, pz]);
        if (Math.abs(px - MANDIR_CX) >= 4.7) {
          map.addCollider(px, pz, 0.92, 0.92, JAGATI_Y, JAGATI_Y + 7.2, 'mandir_pillar');
        }
      }
    }
  };
  addPillarRow([220.5, 224.8, 235.2, 239.5], [39.5, 44.5, 49.5]);
  addPillarRow([216.5, 220.5, 224.8, 235.2, 239.5, 243.5], [54.0, 58.5, 63.0]);
  addPillarRow([207.5, 212.0, 216.5, 220.5, 224.8, 235.2, 239.5, 243.5, 248.0, 252.5], [67.0, 72.5, 77.5]);

  const count = pillarCoords.length;
  const plinthInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.08, 0.62, 1.08), sandstoneDarkMat, count);
  const kumbhaInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.46, 0.38, 0.68, 8), sandstoneLightMat, count);
  const shaftInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.31, 0.38, 5.2, 8), sandstoneMat, count);
  const collarInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.44, 0.34, 0.48, 8), sandstoneDarkMat, count);
  const capInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.32, 0.56, 1.32), sandstoneLightMat, count);
  shaftInst.castShadow = true;
  shaftInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  pillarCoords.forEach(([px, pz], idx) => {
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(px, JAGATI_Y + 0.31, pz);
    dummy.updateMatrix();
    plinthInst.setMatrixAt(idx, dummy.matrix);

    dummy.rotation.set(0, Math.PI / 8, 0);
    dummy.position.set(px, JAGATI_Y + 0.96, pz);
    dummy.updateMatrix();
    kumbhaInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, JAGATI_Y + 3.88, pz);
    dummy.updateMatrix();
    shaftInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, JAGATI_Y + 6.45, pz);
    dummy.updateMatrix();
    collarInst.setMatrixAt(idx, dummy.matrix);

    dummy.rotation.set(0, 0, 0);
    dummy.position.set(px, JAGATI_Y + 6.95, pz);
    dummy.updateMatrix();
    capInst.setMatrixAt(idx, dummy.matrix);
  });
  [plinthInst, kumbhaInst, shaftInst, collarInst, capInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  });

  // Scalloped Nagara Lintels, Golden Festoons & Torana Arches across Central Nave
  for (const az of [44.5, 54.0, 63.0, 72.5]) {
    addStaticBox(11.8, 0.88, 0.9, MANDIR_CX, JAGATI_Y + 7.25, az, sandstoneDarkMat, false);
    const archDropL = addStaticBox(2.0, 0.95, 0.55, MANDIR_CX - 3.5, JAGATI_Y + 6.38, az, sandstoneLightMat, false);
    archDropL.rotation.z = 0.28;
    const archDropR = addStaticBox(2.0, 0.95, 0.55, MANDIR_CX + 3.5, JAGATI_Y + 6.38, az, sandstoneLightMat, false);
    archDropR.rotation.z = -0.28;
    addFloralGarlandSwag(MANDIR_CX, JAGATI_Y + 6.72, az, 3.6, 0.1);
  }

  // 7. Interactive Hanging Brass Temple Bells (Ghantas inside Rang Mandap & Gudh Mandap)
  const buildTempleBell = (bx, bz) => {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.1, 6), goldMat);
    chain.position.set(bx, JAGATI_Y + 5.7, bz);
    scene.add(chain);

    const bellPivot = new THREE.Group();
    bellPivot.position.set(bx, JAGATI_Y + 4.2, bz);
    const bellDome = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.44, 0.58, 16), brassMat);
    bellDome.position.y = -0.28;
    const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 8, 18), goldMat);
    bellRim.rotation.x = Math.PI / 2;
    bellRim.position.y = -0.57;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldMat);
    clapper.position.y = -0.62;
    bellPivot.add(bellDome, bellRim, clapper);
    scene.add(bellPivot);
    return {
      pivot: bellPivot,
      pos: new THREE.Vector3(bx, JAGATI_Y, bz),
      swingVel: 0,
      swingAng: 0,
    };
  };
  const bells = [
    buildTempleBell(MANDIR_CX, 51.0),
    buildTempleBell(MANDIR_CX, 77.2),
  ];

  // Ornate Double-Tier Overhead Brass Temple Chandeliers (Jhumars) lighting Hall Ceiling
  for (const cz of [44.5, 58.5, 70.0]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.065, 8, 20), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(MANDIR_CX, JAGATI_Y + 6.15, cz);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 16), goldMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.set(MANDIR_CX, JAGATI_Y + 5.9, cz);
    scene.add(ring, innerRing);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), flameMat);
      bulb.position.set(MANDIR_CX + Math.cos(a) * 1.18, JAGATI_Y + 6.26, cz + Math.sin(a) * 1.18);
      scene.add(bulb);
    }
  }

  // 8. Makrana White Marble Garbhagriha (Inner Sanctum, X=220..240, Z=79..99)
  const garbhFloor = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.16, 20.0), marbleMat);
  garbhFloor.position.set(MANDIR_CX, JAGATI_Y + 0.08, 89.0);
  garbhFloor.receiveShadow = true;
  scene.add(garbhFloor);

  // Sacred Lotus Mandala Brass & Pink-Sandstone Medallion Inlay on Garbhagriha Floor
  const floorMandalaOuter = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.025, 24), sandstoneLightMat);
  floorMandalaOuter.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.012, 86.2);
  const floorMandalaRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.05, 6, 24), goldMat);
  floorMandalaRing.rotation.x = Math.PI / 2;
  floorMandalaRing.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.025, 86.2);
  scene.add(floorMandalaOuter, floorMandalaRing);

  // Sanctum Walls (Sandstone Exterior + Makrana Marble Interior + Wide 9m Darshan Arch)
  addStaticBox(5.5, 7.2, 1.4, 222.75, JAGATI_Y + 3.6, 79.3, sandstoneMat, true, { castShadow: true });
  addStaticBox(5.5, 7.2, 1.4, 237.25, JAGATI_Y + 3.6, 79.3, sandstoneMat, true, { castShadow: true });
  addStaticBox(5.0, 6.8, 0.35, 222.8, JAGATI_Y + 3.5, 80.1, marbleTrimMat, false);
  addStaticBox(5.0, 6.8, 0.35, 237.2, JAGATI_Y + 3.5, 80.1, marbleTrimMat, false);
  // Gold-carved Chaukhat Sanctum Doorframe & Makar-Torana Arch
  addStaticBox(0.45, 6.6, 0.45, 225.3, JAGATI_Y + 3.4, 79.3, silverMat, false);
  addStaticBox(0.45, 6.6, 0.45, 234.7, JAGATI_Y + 3.4, 79.3, silverMat, false);
  addStaticBox(10.0, 1.2, 1.5, MANDIR_CX, JAGATI_Y + 6.75, 79.3, goldMat, false);
  addStaticBox(20.6, 1.3, 1.8, MANDIR_CX, JAGATI_Y + 7.75, 79.3, sandstoneDarkMat, false);

  // West, East, and South Garbhagriha Walls
  addStaticBox(1.4, 7.4, 20.2, 220.2, JAGATI_Y + 3.7, 89.2, sandstoneMat, true, { castShadow: true });
  addStaticBox(1.4, 7.4, 20.2, 239.8, JAGATI_Y + 3.7, 89.2, sandstoneMat, true, { castShadow: true });
  addStaticBox(20.8, 7.4, 1.4, MANDIR_CX, JAGATI_Y + 3.7, 98.8, sandstoneMat, true, { castShadow: true });
  addStaticBox(0.35, 6.8, 18.2, 221.05, JAGATI_Y + 3.5, 89.2, marbleTrimMat, false);
  addStaticBox(0.35, 6.8, 18.2, 238.95, JAGATI_Y + 3.5, 89.2, marbleTrimMat, false);
  addStaticBox(18.0, 6.8, 0.35, MANDIR_CX, JAGATI_Y + 3.5, 97.9, marbleTrimMat, false);

  // Warm Illuminated White Marble Garbhagriha Ceiling + Carved Lotus Medallion + Gold Chandelier + Pilasters
  addStaticBox(21.2, 0.75, 20.5, MANDIR_CX, JAGATI_Y + 7.4, 89.0, marbleTrimMat, false);
  const ceilLotus = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 0.25, 16), goldMat);
  ceilLotus.position.set(MANDIR_CX, JAGATI_Y + 6.95, 88.5);
  const garbhChandelierRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 22), goldMat);
  garbhChandelierRing.rotation.x = Math.PI / 2;
  garbhChandelierRing.position.set(MANDIR_CX, JAGATI_Y + 6.35, 88.5);
  scene.add(ceilLotus, garbhChandelierRing);

  for (const sx of [-1, 1]) {
    for (const pz of [82.5, 89.2, 95.8]) {
      const px = MANDIR_CX + sx * 8.4;
      addStaticBox(0.75, 6.4, 0.75, px, JAGATI_Y + 3.4, pz, sandstoneLightMat, false);
      addStaticBox(0.98, 0.45, 0.98, px, JAGATI_Y + 0.35, pz, goldMat, false);
      addStaticBox(0.98, 0.5, 0.98, px, JAGATI_Y + 6.5, pz, goldMat, false);
    }
    const swag = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), garlandMat);
    swag.position.set(MANDIR_CX + sx * 4.1, JAGATI_Y + 5.1, 80.2);
    scene.add(swag);
  }
  addFloralGarlandSwag(MANDIR_CX, JAGATI_Y + 6.2, 80.2, 3.2, 0.14);

  // Carved Samvarna Mandap Vault Roofs (Octagonal Ribbed Chamfers + Side Kutas)
  const buildMandapRoof = (rx, rz, baseW, baseD, tiers, peakH) => {
    addStaticBox(baseW, 0.55, baseD, rx, JAGATI_Y + 7.15, rz, sandstoneLightMat, false);
    for (let t = 0; t < tiers; t++) {
      const frac = t / tiers;
      const w = baseW * (1 - frac * 0.72);
      const d = baseD * (1 - frac * 0.72);
      const ty = JAGATI_Y + 7.5 + t * (peakH / tiers);
      const layerMat = t % 2 === 0 ? sandstoneMat : sandstoneDarkMat;
      addStaticBox(w, peakH / tiers + 0.08, d, rx, ty, rz, layerMat, false, { castShadow: t % 2 === 0 });
      // Diagonal octagon chamfer rib so Mandap roofs look sculptural & curved instead of pure boxes!
      addStaticBox(w * 0.92, peakH / tiers + 0.06, d * 0.92, rx, ty, rz, sandstoneLightMat, false, { ry: Math.PI / 4 });
      if (t % 2 === 1 && w > 4.2) {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const belllet = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.88, 8), sandstoneLightMat);
            belllet.position.set(rx + sx * (w * 0.44), ty + 0.46, rz + sz * (d * 0.44));
            scene.add(belllet);
          }
        }
      }
    }
    const topY = JAGATI_Y + 7.6 + peakH;
    const amalaka = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.55, 16), goldMat);
    amalaka.position.set(rx, topY + 0.2, rz);
    const kalashBody = new THREE.Mesh(new THREE.SphereGeometry(0.48, 12, 10), goldMat);
    kalashBody.position.set(rx, topY + 0.75, rz);
    const kalashTip = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.08, 10), goldMat);
    kalashTip.position.set(rx, topY + 1.5, rz);
    scene.add(amalaka, kalashBody, kalashTip);
  };

  buildMandapRoof(MANDIR_CX, 44.5, 15.6, 12.0, 7, 5.8);
  buildMandapRoof(MANDIR_CX, 57.5, 22.0, 13.5, 8, 7.6);
  buildMandapRoof(MANDIR_CX, 71.5, 18.0, 14.5, 9, 9.2);
  buildMandapRoof(212.0, 71.5, 11.8, 14.5, 7, 6.2);
  buildMandapRoof(248.0, 71.5, 11.8, 14.5, 7, 6.2);

  // 9. Towering Main Curvilinear Rekha-Prasada Shikhara (~40m Tall with Fluted Ribs, Bhumi-Amlakas & Urushringas!)
  const shikharaX = MANDIR_CX;
  const shikharaZ = 89.2;
  const shikBaseY = JAGATI_Y + 7.75;
  const shikHeight = 20.6;
  const layers = 16;
  for (let i = 0; i < layers; i++) {
    const u = i / layers;
    const curveScale = Math.pow(1 - u * 0.74, 0.86);
    const lw = 19.4 * curveScale;
    const ld = 19.4 * curveScale;
    const lh = shikHeight / layers;
    const ly = shikBaseY + i * lh + lh * 0.5;
    const layerMat = i % 3 === 0 ? sandstoneDarkMat : i % 3 === 1 ? sandstoneMat : sandstoneLightMat;
    addStaticBox(lw, lh + 0.04, ld, shikharaX, ly, shikharaZ, layerMat, false, { castShadow: i % 2 === 0 });
    addStaticBox(lw * 0.56, lh + 0.04, ld * 1.13, shikharaX, ly, shikharaZ, sandstoneMat, false);
    addStaticBox(lw * 1.13, lh + 0.04, ld * 0.56, shikharaX, ly, shikharaZ, sandstoneMat, false);
    addStaticBox(lw * 0.94, lh + 0.02, ld * 0.94, shikharaX, ly, shikharaZ, sandstoneLightMat, false, { ry: Math.PI / 4 });

    if (i % 2 === 1 && lw > 4.5) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const bhumi = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.78, 0.44, 12), goldMat);
          bhumi.position.set(shikharaX + sx * lw * 0.5, ly, shikharaZ + sz * ld * 0.5);
          scene.add(bhumi);
        }
      }
    }
  }
  // Double-Tiered Urushringa Cluster Spires clinging gracefully up the Shikhara flanks
  const addUrushringa = (ox, oz, baseH, spireH, scaleW) => {
    const uriCone = new THREE.Mesh(new THREE.CylinderGeometry(0.55 * scaleW, 2.0 * scaleW, spireH, 10), sandstoneMat);
    uriCone.position.set(shikharaX + ox, shikBaseY + baseH + spireH * 0.5, shikharaZ + oz);
    const uriAmal = new THREE.Mesh(new THREE.CylinderGeometry(0.65 * scaleW, 0.72 * scaleW, 0.35, 10), goldMat);
    uriAmal.position.set(shikharaX + ox, shikBaseY + baseH + spireH + 0.2, shikharaZ + oz);
    const uriCap = new THREE.Mesh(new THREE.ConeGeometry(0.42 * scaleW, 1.15 * scaleW, 10), goldMat);
    uriCap.position.set(shikharaX + ox, shikBaseY + baseH + spireH + 0.95 * scaleW, shikharaZ + oz);
    scene.add(uriCone, uriAmal, uriCap);
  };
  for (const [ox, oz] of [[0, -7.3], [0, 7.3], [-7.3, 0], [7.3, 0]]) {
    addUrushringa(ox, oz, 0.2, 7.8, 1.05);
    addUrushringa(ox * 0.68, oz * 0.68, 7.0, 5.8, 0.72);
  }

  // Grand Gold Griva, Ribbed Amalaka, Pot Kalash & Flowing Bhagwa Dhwaja Flag
  const apexY = shikBaseY + shikHeight; // ~30.55m
  const griva = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.65, 1.25, 18), sandstoneLightMat);
  griva.position.set(shikharaX, apexY + 0.6, shikharaZ);
  const mainAmalaka = new THREE.Mesh(new THREE.CylinderGeometry(2.95, 2.95, 1.3, 24), goldMat);
  mainAmalaka.position.set(shikharaX, apexY + 1.65, shikharaZ);
  const mainAmalakaCap = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.35, 0.78, 18), goldMat);
  mainAmalakaCap.position.set(shikharaX, apexY + 2.55, shikharaZ);
  const kalashUrn = new THREE.Mesh(new THREE.SphereGeometry(0.98, 16, 12), goldMat);
  kalashUrn.position.set(shikharaX, apexY + 3.4, shikharaZ);
  const kalashFinial = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.0, 12), goldMat);
  kalashFinial.position.set(shikharaX, apexY + 4.85, shikharaZ);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 4.6, 8), goldMat);
  mast.position.set(shikharaX, apexY + 7.35, shikharaZ);
  scene.add(griva, mainAmalaka, mainAmalakaCap, kalashUrn, kalashFinial, mast);

  const flagGeo = new THREE.PlaneGeometry(4.1, 1.95, 12, 4);
  const flagMesh = new THREE.Mesh(flagGeo, bhagwaMat);
  flagMesh.position.set(shikharaX + 2.1, apexY + 8.55, shikharaZ);
  scene.add(flagMesh);

  // 10. Inside Garbhagriha: Marble Singhasan, Golden Prabhavali, Raj-Chhatra & Sculpted Ram Lalla Ji Idol!
  const throneZ = MURTI_POS.z; // 93.2
  addStaticBox(4.9, 1.15, 3.6, MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.57, throneZ + 0.4, marbleTrimMat, true, { tag: 'ram_lalla_altar' });
  addStaticBox(5.2, 0.2, 3.9, MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 1.2, throneZ + 0.4, goldMat, false);

  // Sacred Brass Darshan Rail Bar + Ornate Corner Gold Pillars
  addStaticBox(6.9, 0.09, 0.09, MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.96, 90.5, goldMat, false);
  for (const px of [MANDIR_CX - 3.3, MANDIR_CX + 3.3]) {
    addStaticBox(0.14, 1.02, 0.14, px, GARBHAGRIHA_FLOOR_Y + 0.51, 90.5, goldMat, false);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldMat);
    knob.position.set(px, GARBHAGRIHA_FLOOR_Y + 1.08, 90.5);
    scene.add(knob);
  }

  // Carved Golden Prabhavali Arch + Royal Golden Chhatra Umbrella
  const prabhaGroup = new THREE.Group();
  prabhaGroup.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 1.3, throneZ + 1.12);
  scene.add(prabhaGroup);

  const prabhaArch = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.15, 12, 28, Math.PI), goldMat);
  prabhaArch.position.y = 1.68;
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.78, 12), goldMat);
    pillar.position.set(sx * 1.62, 0.88, 0);
    const chakra = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 14), goldMat);
    chakra.position.set(sx * 1.62, 1.95, 0.06);
    prabhaGroup.add(pillar, chakra);
  }
  const chhatraStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), goldMat);
  chhatraStem.position.set(0, 3.05, -0.45);
  const chhatraCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.28, 18), goldMat);
  chhatraCanopy.position.set(0, 2.78, -0.78);
  const sunHalo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 0.06, 24),
    new THREE.MeshStandardMaterial({
      color: 0xffd76a,
      emissive: 0xffae24,
      emissiveIntensity: 1.65,
      roughness: 0.22,
      metalness: 0.82,
    })
  );
  sunHalo.rotation.x = Math.PI / 2;
  sunHalo.position.set(0, 2.52, -0.06);
  prabhaGroup.add(prabhaArch, chhatraStem, chhatraCanopy, sunHalo);

  // Sacred Ram Lalla Ji Idol Group (Krishnashila Granite + Gold Ornaments + Pitambara + Kodanda Bow)
  const murtiGroup = new THREE.Group();
  murtiGroup.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 1.32, throneZ + 0.2);
  murtiGroup.rotation.y = Math.PI;
  scene.add(murtiGroup);

  const lotusPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.28, 18), goldMat);
  lotusPedestal.position.y = 0.14;
  murtiGroup.add(lotusPedestal);

  const dhotiLower = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.37, 0.86, 16), pitambarMat);
  dhotiLower.position.y = 0.72;
  const waistSash = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 16), goldMat);
  waistSash.rotation.x = Math.PI / 2;
  waistSash.position.y = 1.15;
  murtiGroup.add(dhotiLower, waistSash);

  const torsoPts = [
    new THREE.Vector2(0.0, 1.12),
    new THREE.Vector2(0.24, 1.15),
    new THREE.Vector2(0.22, 1.35),
    new THREE.Vector2(0.32, 1.65),
    new THREE.Vector2(0.11, 1.80),
    new THREE.Vector2(0.0, 1.82),
  ];
  const murtiTorsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  murtiTorsoGeo.scale(1.1, 1, 0.78);
  const murtiTorso = new THREE.Mesh(murtiTorsoGeo, krishnaShilaMat);
  murtiGroup.add(murtiTorso);

  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.15, 10), krishnaShilaMat);
  neckM.position.y = 1.86;
  const faceHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 18), krishnaShilaMat);
  faceHead.scale.set(0.92, 1.08, 0.96);
  faceHead.position.y = 2.08;
  murtiGroup.add(neckM, faceHead);

  // Expressive Eyes, Urdhva-Pundra Vaishnava Tilak & Kaustubha Chest Ruby Jewel
  const eyeWMat = new THREE.MeshStandardMaterial({ color: 0xf7f4eb, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.1 });
  for (const sx of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeWMat);
    ew.scale.set(1.25, 0.7, 0.5);
    ew.position.set(sx * 0.072, 2.1, 0.19);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), pupilMat);
    ep.position.set(sx * 0.072, 2.1, 0.205);
    murtiGroup.add(ew, ep);
  }
  const tilak = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.088, 0.02), silverMat);
  tilak.position.set(0, 2.16, 0.208);
  const kumkumDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xe6241c, emissive: 0x7a0000 })
  );
  kumkumDot.position.set(0, 2.15, 0.218);
  const gentleSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.044, 0.01, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xd9967d, roughness: 0.4 })
  );
  gentleSmile.rotation.z = Math.PI;
  gentleSmile.position.set(0, 2.02, 0.202);

  const kaustubha = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.048),
    new THREE.MeshStandardMaterial({ color: 0xff1e4d, emissive: 0x8f001f, roughness: 0.12 })
  );
  kaustubha.position.set(0, 1.62, 0.245);
  murtiGroup.add(tilak, kumkumDot, gentleSmile, kaustubha);

  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.15, 16), goldMat);
  crownBase.position.y = 2.26;
  const crownSpire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 14), goldMat);
  crownSpire.position.y = 2.54;
  const crownGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.044),
    new THREE.MeshStandardMaterial({ color: 0xff1e4d, emissive: 0x7a0018, roughness: 0.15 })
  );
  crownGem.position.set(0, 2.27, 0.205);
  murtiGroup.add(crownBase, crownSpire, crownGem);

  const neckMala = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 18), garlandMat);
  neckMala.rotation.x = Math.PI * 0.24;
  neckMala.position.set(0, 1.56, 0.12);
  const lowerMala = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.048, 8, 18), roseGarlandMat);
  lowerMala.rotation.x = Math.PI * 0.18;
  lowerMala.position.set(0, 1.36, 0.15);
  murtiGroup.add(neckMala, lowerMala);

  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.48, 6, 10), krishnaShilaMat);
    arm.position.set(sx * 0.36, 1.48, 0.08);
    arm.rotation.z = sx * 0.18;
    arm.rotation.x = -0.32;
    const armlet = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12), goldMat);
    armlet.rotation.x = Math.PI / 2;
    armlet.position.set(sx * 0.35, 1.56, 0.05);
    murtiGroup.add(arm, armlet);
  }
  const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.032, 6, 20, Math.PI * 1.1), goldMat);
  bowArc.rotation.y = Math.PI / 2;
  bowArc.rotation.z = -Math.PI * 0.05;
  bowArc.position.set(0.45, 1.52, 0.16);
  const goldenArrow = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.88, 6), goldMat);
  goldenArrow.position.set(-0.42, 1.45, 0.22);
  goldenArrow.rotation.z = 0.22;
  murtiGroup.add(bowArc, goldenArrow);

  // Pooja Sacred Kalash, Shankh, Copper Vessel & Standing Brass Akhand Jyoti Deepam Stands
  const mangalKalash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), copperMat);
  mangalKalash.position.set(MANDIR_CX - 1.35, GARBHAGRIHA_FLOOR_Y + 1.42, 92.2);
  const coconut = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), barkMat);
  coconut.position.set(MANDIR_CX - 1.35, GARBHAGRIHA_FLOOR_Y + 1.58, 92.2);
  const shankh = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 10), ivoryMat);
  shankh.rotation.z = Math.PI / 2;
  shankh.position.set(MANDIR_CX + 1.35, GARBHAGRIHA_FLOOR_Y + 1.36, 92.2);
  scene.add(mangalKalash, coconut, shankh);

  for (const dx of [MANDIR_CX - 1.9, MANDIR_CX + 1.9]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.26, 1.15, 10), brassMat);
    stand.position.set(dx, GARBHAGRIHA_FLOOR_Y + 0.58, 91.2);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.14, 12), goldMat);
    bowl.position.set(dx, GARBHAGRIHA_FLOOR_Y + 1.2, 91.2);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), flameMat);
    fl.position.set(dx, GARBHAGRIHA_FLOOR_Y + 1.42, 91.2);
    scene.add(stand, bowl, fl);
    diyaFlames.push(fl);
  }

  // Animated Drifting Sacred Flower Petals & Agarbatti Incense Aura inside Garbhagriha (1 Single InstancedMesh!)
  const petalCount = 26;
  const petalGeo = new THREE.PlaneGeometry(0.14, 0.09);
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xff8a24,
    emissive: 0x993000,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const petalData = [];
  for (let i = 0; i < petalCount; i++) {
    petalData.push({
      x: MANDIR_CX + (Math.random() - 0.5) * 6.5,
      y: GARBHAGRIHA_FLOOR_Y + 0.6 + Math.random() * 4.5,
      z: 84.5 + Math.random() * 7.0,
      spd: 0.35 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    });
  }
  scene.add(petalInst);

  // Virtual Warm Sanctum Lighting routed through SkyWeather's shared PointLight pool (ZERO outdoor shader overhead!)
  const sanctumLight = { intensity: 5.4, x: MANDIR_CX, y: GARBHAGRIHA_FLOOR_Y + 4.4, z: 87.2, color: 0xffcb78, distance: 34 };
  const mandapWarmLight = { intensity: 3.4, x: MANDIR_CX, y: JAGATI_Y + 5.6, z: 54.0, color: 0xffba66, distance: 46 };

  map.canopyZones.push({
    minX: 205,
    maxX: 255,
    minZ: 38.2,
    maxZ: 98.5,
    ceilY: JAGATI_Y + 7.1,
  });

  map.zones.push({
    id: 'ram_mandir',
    name: 'Ayodhya Shri Ram Mandir',
    pos: new THREE.Vector3(MANDIR_CX, 0, 18.0),
    radius: 36,
  });

  let chimeTimer = 14.0;
  let wasNearMandir = false;
  const petalDummy = new THREE.Object3D();

  return {
    center: new THREE.Vector3(MANDIR_CX, 0, MANDIR_CZ),
    bells,
    getZoneLights(playerPos) {
      if (!playerPos || Math.hypot(playerPos.x - MANDIR_CX, playerPos.z - MANDIR_CZ) > 85) return null;
      return [
        { x: sanctumLight.x, y: sanctumLight.y, z: sanctumLight.z, color: sanctumLight.color, intensity: sanctumLight.intensity, distance: 34 },
        { x: mandapWarmLight.x, y: mandapWarmLight.y, z: mandapWarmLight.z, color: mandapWarmLight.color, intensity: mandapWarmLight.intensity, distance: 46 },
      ];
    },
    ringBell(bellObj, sound = null) {
      if (bellObj) bellObj.swingVel = 4.6;
      if (sound && typeof sound.playTempleBell === 'function') {
        sound.playTempleBell(1.0);
      }
    },
    getNearestBell(pos) {
      if (!pos) return null;
      let best = null;
      let bestD = 4.4;
      for (let i = 0; i < bells.length; i++) {
        const b = bells[i];
        const d = Math.hypot(pos.x - b.pos.x, pos.z - b.pos.z) + Math.abs(pos.y - JAGATI_Y) * 0.5;
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      return best;
    },
    getSurfaceHeight(x, z, currentY = 0) {
      if (x < 190 || x > 270 || z < 18 || z > 116) return -1;
      let h = 0.02;
      if (x >= 224.0 && x <= 236.0 && z >= 28.6 && z <= 38.4) {
        const u = THREE.MathUtils.clamp((z - 28.8) / 9.2, 0, 1);
        const sy = 0.02 + u * (JAGATI_Y - 0.02);
        if (currentY >= sy - 1.35) h = Math.max(h, sy);
      }
      if (x >= 203.0 && x <= 257.0 && z >= 38.0 && z <= 105.0 && currentY >= 1.05) {
        h = Math.max(h, JAGATI_Y);
      }
      if (x >= 220.4 && x <= 239.6 && z >= 79.0 && z <= 98.4 && currentY >= 1.25) {
        h = Math.max(h, GARBHAGRIHA_FLOOR_Y);
      }
      return h;
    },
    update(dt, playerPos = null, sound = null, hud = null) {
      const mandirDistSq = playerPos
        ? ((playerPos.x - MANDIR_CX) * (playerPos.x - MANDIR_CX) + (playerPos.z - MANDIR_CZ) * (playerPos.z - MANDIR_CZ))
        : 0;
      const inRange = !playerPos || mandirDistSq < (225 * 225);
      if (mandirRoot.visible !== inRange) mandirRoot.visible = inRange;

      const t = inRange ? performance.now() * 0.001 : 0;
      if (inRange) {
        const posAttr = flagGeo.attributes.position;
        for (let i = 0; i < posAttr.count; i++) {
          const fx = posAttr.getX(i);
          const u = THREE.MathUtils.clamp((fx + 2.05) / 4.1, 0, 1);
          posAttr.setZ(i, Math.sin(t * 4.8 - u * 5.4) * 0.28 * u);
        }
        posAttr.needsUpdate = true;

        for (let i = 0; i < diyaFlames.length; i++) {
          diyaFlames[i].scale.setScalar(0.86 + Math.sin(t * 11.5 + i * 2.1) * 0.16);
        }
        sanctumLight.intensity = 5.1 + Math.sin(t * 8.2) * 0.35;

        for (let i = 0; i < bells.length; i++) {
          const b = bells[i];
          if (Math.abs(b.swingAng) > 0.001 || Math.abs(b.swingVel) > 0.001) {
            b.swingVel += (-18.5 * b.swingAng - 1.35 * b.swingVel) * dt;
            b.swingAng += b.swingVel * dt;
            b.pivot.rotation.x = b.swingAng;
          }
        }
      }

      if (!playerPos || Math.hypot(playerPos.x - MANDIR_CX, playerPos.z - MANDIR_CZ) < 95) {
        for (let i = 0; i < petalCount; i++) {
          const pd = petalData[i];
          pd.y -= pd.spd * dt;
          if (pd.y < GARBHAGRIHA_FLOOR_Y + 0.25) pd.y = GARBHAGRIHA_FLOOR_Y + 5.2;
          petalDummy.position.set(pd.x + Math.sin(t * 1.4 + pd.phase) * 0.22, pd.y, pd.z + Math.cos(t * 1.2 + pd.phase) * 0.18);
          petalDummy.rotation.set(t + pd.phase, t * 1.3, pd.phase);
          petalDummy.updateMatrix();
          petalInst.setMatrixAt(i, petalDummy.matrix);
        }
        petalInst.instanceMatrix.needsUpdate = true;
      }

      // Strictly Scoped Ayodhya Shri Ram Mandir Bhajan & Chime (Silent across rest of map!)
      if (playerPos && sound) {
        const edgeDx = Math.max(0, 192 - playerPos.x, playerPos.x - 268);
        const edgeDz = Math.max(0, 16 - playerPos.z, playerPos.z - 115);
        const edgeDist = Math.hypot(edgeDx, edgeDz);

        if (typeof sound.updateRamBhajanSpatialAudio === 'function') {
          sound.updateRamBhajanSpatialAudio(edgeDist);
        }

        const inMandirZone = edgeDist < 18;
        if (inMandirZone && !wasNearMandir && hud) {
          hud.toast('🕉️ Jai Shri Ram — Ayodhya Shri Ram Mandir Bhajan', 5500);
        }
        wasNearMandir = inMandirZone;

        if (edgeDist < 26 && typeof sound.playTempleBell === 'function') {
          chimeTimer -= dt;
          if (chimeTimer <= 0) {
            chimeTimer = 24.0 + Math.random() * 8.0;
            const vol = Math.max(0.14, 0.38 * (1 - edgeDist / 26));
            sound.playTempleBell(vol);
          }
        }
      }
    },
  };
}
