import * as THREE from 'three';

const RIVER_X = -94;

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isZoneClearForNature(map, x, z, minWaterDist = 17) {
  if (map.isRoadCorridor(x, z)) return false;
  if (Math.abs(x - RIVER_X) < minWaterDist && z > -205 && z < 520) return false;
  // Dam stilling basin & reservoir lake
  if (z < -138 && x > -165 && x < 145) return false;
  if (z < -220) return false;
  // Jeet Home & Fruit Shop
  if (x > -86 && x < -44 && z > -46 && z < -2) return false;
  // Petrol Pump
  if (x > -176 && x < -130 && z > -50 && z < -2) return false;
  // Riya House
  if (x > 54 && x < 98 && z > -56 && z < -2) return false;
  // Police Station
  if (x > 114 && x < 164 && z > 2 && z < 60) return false;
  // OYO & PG
  if (x > -152 && x < -98 && z > 74 && z < 144) return false;
  // S.S. +2 High School Campus & Stage/Ground
  if (Math.abs(x) < 92 && z > 134 && z < 262) return false;
  // Ayodhya Shri Ram Mandir Complex
  if (x > 184 && x < 276 && z > 6 && z < 124) return false;
  // Club Chandil VIP & Parking
  if (x > -290 && x < -196 && z > 142 && z < 240) return false;
  // Chandil Junction West Railway Station & Tracks
  if (x > -378 && x < -312 && z > 48 && z < 172) return false;
  if (Math.abs(x + 352.65) < 16) return false;
  if (Math.abs(z + 96.65) < 16 || Math.abs(z - 376.65) < 16) return false;
  // Central South Station
  if (x > -86 && x < -6 && z > -118 && z < -68) return false;
  // Manikui East Station & Airport / Runways
  if (x > 272 && z > -120 && z < 285) return false;
  // Avoid steep ridges, peaks, or sloped cliffs where bases would overhang
  const h = map.getMountainHeight ? map.getMountainHeight(x, z) : 0;
  if (h > 8.0) return false;
  if (map.getMountainHeight) {
    const samples = [
      map.getMountainHeight(x + 2.5, z),
      map.getMountainHeight(x - 2.5, z),
      map.getMountainHeight(x, z + 2.5),
      map.getMountainHeight(x, z - 2.5),
    ];
    const minH = Math.min(h, ...samples);
    const maxH = Math.max(h, ...samples);
    if (maxH - minH > 1.45) return false;
  }
  return true;
}

function createSculptedRockGeometry() {
  const geo = new THREE.DodecahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n =
      0.86 +
      0.16 * Math.sin(vx * 3.1 + vy * 2.4) +
      0.11 * Math.cos(vz * 4.2 - vx * 1.9);
    // Flatten underside slightly so boulders seat firmly into terrain
    const yScale = vy < 0 ? 0.68 : 0.92;
    pos.setXYZ(i, vx * n, vy * n * yScale, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds instanced environmental trees, boulders/rocks, and meadow grass tufts
 * using PBR diffuse + normal + roughness textures and THREE.InstancedMesh for high FPS.
 */
export function buildEnvironmentProps(map) {
  const scene = map.scene;
  const tex = map.textures;
  const rand = seededRand(20240505);

  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex.barkTex || null,
    normalMap: tex.barkNormalTex || null,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: tex.barkRoughnessTex || null,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
  });

  const leafMat = new THREE.MeshStandardMaterial({
    map: tex.foliageTex || null,
    normalMap: tex.foliageNormalTex || null,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: tex.foliageRoughnessTex || null,
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
  });

  // Curated scenic town avenue & park trees + procedural foothill/countryside grove
  const baseTreeCoords = [
    [-80, -52], [-34, -52], [36, -90], [98, -90],
    [-145, -75], [142, -75], [-145, 55], [145, 102],
    [-78, 180], [78, 180], [-78, 224], [78, 224], [0, 250],
    [-72, -138], [150, -135], [88, -138], [-128, -132],
    [-245, -62], [-252, 62], [-248, 295], [-140, 296], [118, 295],
    [225, -68], [218, 198], [135, 192], [-45, -138], [-220, -162],
  ];

  const treeCoords = [];
  for (const [tx, tz] of baseTreeCoords) {
    treeCoords.push([tx, tz]);
  }
  for (let i = 0; i < 240 && treeCoords.length < 48; i++) {
    const tx = (rand() - 0.5) * 660;
    const tz = -160 + rand() * 540;
    if (!isZoneClearForNature(map, tx, tz, 19)) continue;
    if (treeCoords.some(([ex, ez]) => Math.hypot(ex - tx, ez - tz) < 22)) continue;
    treeCoords.push([tx, tz]);
  }

  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.52, 4.4, 8), trunkMat, treeCoords.length);
  const branchInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.21, 2.3, 6), trunkMat, treeCoords.length * 2);
  const crownInst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.0, 2), leafMat, treeCoords.length * 4);
  trunkInst.castShadow = true;
  trunkInst.receiveShadow = true;
  branchInst.castShadow = true;
  crownInst.castShadow = true;
  crownInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const foliagePalette = [
    new THREE.Color(0x98bf82),
    new THREE.Color(0x88b375),
    new THREE.Color(0xa6cb8a),
    new THREE.Color(0x7ca66c),
  ];
  let bi = 0;
  let ci = 0;
  treeCoords.forEach(([tx, tz], idx) => {
    const baseY = Math.max(0, map.getMountainHeight ? map.getMountainHeight(tx, tz) : 0) - 0.08;
    const rotY = rand() * Math.PI * 2;
    const sc = 0.88 + rand() * 0.36;

    dummy.position.set(tx, baseY + 2.2 * sc, tz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    for (const [bx, bz, tilt] of [[0.75, 0.35, -0.55], [-0.7, -0.3, 0.52]]) {
      dummy.position.set(tx + bx * 0.6 * sc, baseY + 4.0 * sc, tz + bz * 0.6 * sc);
      dummy.rotation.set(0, rotY, tilt);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      branchInst.setMatrixAt(bi++, dummy.matrix);
    }

    const clusters = [
      [0, 5.4, 0, 2.15, foliagePalette[idx % 4]],
      [1.25, 4.7, 0.65, 1.6, foliagePalette[(idx + 1) % 4]],
      [-1.15, 4.8, -0.55, 1.68, foliagePalette[(idx + 2) % 4]],
      [0.15, 6.45, -0.25, 1.45, foliagePalette[(idx + 3) % 4]],
    ];
    for (const [ox, oy, oz, r, col] of clusters) {
      dummy.position.set(tx + ox * sc, baseY + oy * sc, tz + oz * sc);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(r * 1.12 * sc, r * 0.84 * sc, r * 1.12 * sc);
      dummy.updateMatrix();
      crownInst.setMatrixAt(ci, dummy.matrix);
      crownInst.setColorAt(ci, col);
      ci++;
    }
    map.addCollider(tx, tz, 1.05 * sc, 1.05 * sc, baseY, baseY + 5.2 * sc, 'tree');
  });
  scene.add(trunkInst, branchInst, crownInst);

  // 2. Repeating PBR Boulders & Foothill / Riverbank Rocks via THREE.InstancedMesh (High FPS!)
  const rockGeo = createSculptedRockGeometry();
  const rockMat = new THREE.MeshStandardMaterial({
    map: tex.rockTex || null,
    normalMap: tex.rockNormalTex || null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: tex.rockRoughnessTex || null,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.06,
  });

  const rockCountMax = 96;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCountMax);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;

  const rockColors = [
    new THREE.Color(0xd2cfc7),
    new THREE.Color(0xbfb9ae),
    new THREE.Color(0xc9c2b4),
    new THREE.Color(0xa9aba3),
  ];
  let rockCount = 0;

  // Scenic Riverbank & Dam Flank boulders first, then countryside & foothill outcrops
  for (let i = 0; i < 650 && rockCount < rockCountMax; i++) {
    let rx;
    let rz;
    if (i < 90) {
      const side = i % 2 === 0 ? -1 : 1;
      rx = RIVER_X + side * (12.2 + rand() * 3.8);
      rz = -145 + rand() * 480;
    } else {
      rx = (rand() - 0.5) * 760;
      rz = -215 + rand() * 610;
    }
    if (!isZoneClearForNature(map, rx, rz, 11.4)) continue;
    if (treeCoords.some(([tx, tz]) => Math.hypot(tx - rx, tz - rz) < 4.5)) continue;

    const ry = Math.max(0, map.getMountainHeight ? map.getMountainHeight(rx, rz) : 0);
    const sx = 0.65 + rand() * 1.45;
    const sy = 0.48 + rand() * 0.95;
    const sz = 0.65 + rand() * 1.35;
    dummy.position.set(rx, ry + sy * 0.14, rz);
    dummy.rotation.set((rand() - 0.5) * 0.28, rand() * Math.PI * 2, (rand() - 0.5) * 0.28);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(rockCount, dummy.matrix);
    rockInst.setColorAt(rockCount, rockColors[rockCount % rockColors.length]);

    if (Math.max(sx, sz) >= 1.15 && ry < 14) {
      map.addCollider(rx, rz, sx * 1.45, sz * 1.45, ry, ry + sy * 1.3, 'rock');
    }
    rockCount++;
  }
  rockInst.count = rockCount;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  scene.add(rockInst);

  // 3. Instanced Meadow Grass Tufts with Normal & Roughness maps
  const grassGeo = new THREE.ConeGeometry(0.12, 0.48, 4);
  grassGeo.translate(0, 0.24, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    map: tex.foliageTex || null,
    normalMap: tex.foliageNormalTex || null,
    roughnessMap: tex.foliageRoughnessTex || null,
    color: 0x7ea85a,
    roughness: 0.88,
  });
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, 240);
  grassInst.receiveShadow = true;
  let placedGrass = 0;
  for (let i = 0; i < 900 && placedGrass < 240; i++) {
    const gx = (rand() - 0.5) * 440;
    const gz = -140 + rand() * 440;
    if (!isZoneClearForNature(map, gx, gz, 16)) continue;
    const gy = Math.max(0, map.getMountainHeight ? map.getMountainHeight(gx, gz) : 0) - 0.06;
    dummy.position.set(gx, gy, gz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const sc = 0.75 + rand() * 0.95;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  scene.add(grassInst);

  return { trunkInst, branchInst, crownInst, rockInst, grassInst, treeCount: treeCoords.length, rockCount };
}
