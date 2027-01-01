import * as THREE from 'three';

function makeTex(w, h, fn, { repeatX = 1, repeatY = 1, srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  t.anisotropy = 4;
  return t;
}

function buildAirbaseTextures() {
  const runwayTex = makeTex(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#25292f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect((i * 73) % w, (i * 137) % h, 2, 2);
    }
    // Rubber skid marks in touchdown zones
    ctx.fillStyle = 'rgba(10,12,15,0.42)';
    for (let s = 0; s < 14; s++) {
      const sx = 175 + (s % 7) * 26;
      ctx.fillRect(sx, 110, 8, 150);
      ctx.fillRect(sx, h - 260, 8, 150);
    }
    // Edge lines
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(20, 0, 10, h);
    ctx.fillRect(w - 30, 0, 10, h);
    // Piano keys at both ends
    for (let k = 0; k < 8; k++) {
      const kx = 48 + k * 54;
      ctx.fillRect(kx, 22, 28, 64);
      ctx.fillRect(kx, h - 86, 28, 64);
    }
    // Runway numbers 03 & 21
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('03', w / 2, 150);
    ctx.save();
    ctx.translate(w / 2, h - 115);
    ctx.rotate(Math.PI);
    ctx.fillText('21', 0, 0);
    ctx.restore();
    // Centerline dashes
    for (let y = 190; y < h - 190; y += 64) {
      ctx.fillRect(w / 2 - 6, y, 12, 34);
    }
    // Arrestor wire stripes
    ctx.fillStyle = '#facc15';
    ctx.fillRect(34, 172, w - 68, 6);
    ctx.fillRect(34, h - 178, w - 68, 6);
  });

  const bayTex = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#4b525c';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect((i * 59) % w, (i * 97) % h, 2, 2);
    }
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillRect(122, 14, 12, h - 28);
  });

  const signTex = makeTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHANDIL AIR FORCE BASE', w / 2, 56);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('RESTRICTED MILITARY AIRSPACE • RWY 03/21', w / 2, 96);
  });

  const fenceTex = makeTex(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    for (let k = -64; k < 128; k += 16) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 64, 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(k + 64, 0); ctx.lineTo(k, 64); ctx.stroke();
    }
  }, { repeatX: 28, repeatY: 1 });

  return { runwayTex, bayTex, signTex, fenceTex };
}

export function buildChandilAirbase(map) {
  const scene = map.scene;
  const tex = buildAirbaseTextures();
  const baseX = 390;
  const baseZ = -480;

  const concreteMat = new THREE.MeshStandardMaterial({ map: map.textures.concreteTex, color: 0x5c646d, roughness: 0.88 });
  const shelterSteelMat = new THREE.MeshStandardMaterial({ map: map.textures.corrugatedTex, color: 0x4b5563, roughness: 0.58, metalness: 0.45 });
  const wallMat = new THREE.MeshStandardMaterial({ map: map.textures.plasterTex, color: 0x9ca3af, roughness: 0.88 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4d36, roughness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f2538, metalness: 0.35, roughness: 0.08, envMapIntensity: 1.6 });
  const radomeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45 });

  // 1. Base Apron Pad + Runway 03/21 (X=372, Z: -365..-605, 240m x 22m) + Taxiway (X=410)
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(175, 275), concreteMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(baseX, 0.02, baseZ);
  pad.receiveShadow = true;
  pad.matrixAutoUpdate = false;
  pad.updateMatrix();
  scene.add(pad);

  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 240),
    new THREE.MeshStandardMaterial({ map: tex.runwayTex, roughness: 0.86 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(372, 0.04, -485);
  runway.receiveShadow = true;
  runway.matrixAutoUpdate = false;
  runway.updateMatrix();
  scene.add(runway);

  // Taxiway + 5 Bay Lead-In Stripes
  const taxiMat = new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.88 });
  const taxiStrip = new THREE.Mesh(new THREE.PlaneGeometry(12, 210), taxiMat);
  taxiStrip.rotation.x = -Math.PI / 2;
  taxiStrip.position.set(410, 0.035, -480);
  taxiStrip.matrixAutoUpdate = false;
  taxiStrip.updateMatrix();
  scene.add(taxiStrip);

  // Runway Edge/Threshold Lights (InstancedMesh, emissive only, zero shadow lights!)
  const edgePts = [];
  for (let lz = -600; lz <= -370; lz += 22) {
    edgePts.push([360.5, 0.08, lz], [383.5, 0.08, lz]);
  }
  const edgeInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.10, 6),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.5 }),
    edgePts.length
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < edgePts.length; i++) {
    dummy.position.set(edgePts[i][0], edgePts[i][1], edgePts[i][2]);
    dummy.updateMatrix();
    edgeInst.setMatrixAt(i, dummy.matrix);
  }
  edgeInst.instanceMatrix.needsUpdate = true;
  edgeInst.castShadow = false;
  scene.add(edgeInst);

  // 2. Five Hardened Aircraft Shelters (HAS) BAY 01..05 at X=434, Z=-395,-435,-475,-515,-555
  const bayZs = [-395, -435, -475, -515, -555];
  const archGeo = new THREE.CylinderGeometry(8.2, 8.2, 18.0, 14, 1, true, 0, Math.PI);
  const bayFloorMat = new THREE.MeshStandardMaterial({ map: tex.bayTex, roughness: 0.85 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 });
  const conePts = [];
  for (let bi = 0; bi < bayZs.length; bi++) {
    const bz = bayZs[bi];
    const bFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 18), bayFloorMat);
    bFloor.rotation.x = -Math.PI / 2;
    bFloor.position.set(434, 0.04, bz);
    bFloor.matrixAutoUpdate = false;
    bFloor.updateMatrix();
    scene.add(bFloor);

    // Arched Steel Blast Shelter
    const arch = new THREE.Mesh(archGeo, shelterSteelMat);
    arch.rotation.z = Math.PI / 2;
    arch.position.set(436, 0.0, bz);
    arch.castShadow = true;
    arch.receiveShadow = true;
    arch.matrixAutoUpdate = false;
    arch.updateMatrix();
    scene.add(arch);

    // Blast Deflector Rear Wall + Bay Number Sign
    map.makeBox(0.8, 4.2, 16.5, 0x64748b, 446.5, 2.1, bz, { material: concreteMat, collide: true });
    map.addSign(`BAY 0${bi + 1}`, `CAF SQUADRON`, 445.9, 3.2, bz, 4.4, 1.1, -Math.PI / 2, '#1e293b');
    conePts.push([424, 0.35, bz - 7.5], [424, 0.35, bz + 7.5]);
  }
  const coneInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.24, 0.7, 6), coneMat, conePts.length);
  for (let i = 0; i < conePts.length; i++) {
    dummy.position.set(conePts[i][0], conePts[i][1], conePts[i][2]);
    dummy.updateMatrix();
    coneInst.setMatrixAt(i, dummy.matrix);
  }
  coneInst.instanceMatrix.needsUpdate = true;
  coneInst.castShadow = false;
  scene.add(coneInst);

  // 3. ATC Control Tower (448, -365) + Operations HQ & Radome (452, -585) + Fuel Farm (334, -585)
  const atcX = 448;
  const atcZ = -365;
  map.makeBox(5.2, 15.5, 5.2, 0x9ca3af, atcX, 7.75, atcZ, { material: wallMat, collide: true });
  map.makeBox(8.2, 3.4, 8.2, 0x1e293b, atcX, 17.2, atcZ, { material: glassMat, collide: false });
  map.makeBox(9.2, 0.5, 9.2, 0x475569, atcX, 19.1, atcZ, { material: concreteMat, collide: false });
  const radarDish = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 0.35), concreteMat);
  radarDish.position.set(atcX, 20.3, atcZ);
  scene.add(radarDish);
  const atcBeaconMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2 });
  const atcBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), atcBeaconMat);
  atcBeacon.position.set(atcX, 21.3, atcZ);
  scene.add(atcBeacon);

  // Operations HQ + White Geodesic Radome Sphere
  map.makeBox(18, 5.6, 12, 0x9ca3af, 452, 2.8, -585, { material: wallMat, collide: true });
  const radome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 16, 12), radomeMat);
  radome.position.set(452, 9.2, -585);
  radome.matrixAutoUpdate = false;
  radome.updateMatrix();
  scene.add(radome);

  // Fuel Farm & Munitions Depot (334, -585)
  for (const tz of [-592, -580]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 8.5, 14), oliveMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(334, 2.4, tz);
    tank.matrixAutoUpdate = false;
    tank.updateMatrix();
    scene.add(tank);
  }
  map.makeBox(14, 1.8, 18, 0x64748b, 334, 0.9, -562, { material: concreteMat, collide: true });

  // 4. Perimeter Chain-Link Fence + Main Gate Checkpoint (350, -342) + Flags
  const fenceMat = new THREE.MeshStandardMaterial({ map: tex.fenceTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.5 });
  const addFence = (len, x, z, rotY) => {
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), fenceMat);
    fm.position.set(x, 1.2, z);
    fm.rotation.y = rotY;
    fm.castShadow = false;
    fm.matrixAutoUpdate = false;
    fm.updateMatrix();
    scene.add(fm);
  };
  addFence(175, baseX, -617, 0);
  addFence(275, 302.5, baseZ, Math.PI / 2);
  addFence(275, 477.5, baseZ, Math.PI / 2);
  addFence(70, 338, -342.5, 0);
  addFence(70, 442, -342.5, 0);

  const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 2.2), new THREE.MeshStandardMaterial({ map: tex.signTex, roughness: 0.42 }));
  gateSign.position.set(390, 5.4, -342.5);
  gateSign.matrixAutoUpdate = false;
  gateSign.updateMatrix();
  scene.add(gateSign);
  map.makeBox(0.6, 5.6, 0.6, 0x334155, 383.5, 2.8, -342.5, { collide: true });
  map.makeBox(0.6, 5.6, 0.6, 0x334155, 396.5, 2.8, -342.5, { collide: true });

  // 5. Safe Ground Practice Target Range (West outer pad edge X: 324..342, Z: -410..-530)
  const airbaseTargets = [];
  const tgtBodyMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 });
  const tgtBandMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const targetCoords = [
    [328, 0, -415, 'TARGET TRUCK 1'],
    [334, 0, -445, 'RADAR BUNKER 2'],
    [326, 0, -475, 'FUEL DEPOT TARGET 3'],
    [335, 0, -505, 'ARMOR TARGET 4'],
    [328, 0, -535, 'AAA EMPLACEMENT 5'],
    [340, 0, -430, 'COMM RELAY TARGET 6'],
  ];
  for (const [tx, ty, tz, label] of targetCoords) {
    const tGrp = new THREE.Group();
    tGrp.position.set(tx, ty, tz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.2, 5.4), tgtBodyMat);
    body.position.y = 1.1;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.65, 5.5), tgtBandMat);
    stripe.position.y = 1.25;
    tGrp.add(body, stripe);
    scene.add(tGrp);
    airbaseTargets.push({
      id: label,
      kind: 'ground',
      mesh: tGrp,
      pos: tGrp.position,
      basePos: new THREE.Vector3(tx, ty, tz),
      hp: 100,
      maxHp: 100,
      radius: 3.4,
      respawnTimer: 0,
      alive: true,
    });
  }

  map._airbaseTargets = airbaseTargets;
  map._airbaseAnim = { radarDish, atcBeaconMat };
  map.zones.push({ id: 'air_force_base', name: 'Chandil Air Force Base', pos: new THREE.Vector3(390, 0, -480), radius: 28 });
}

export function updateChandilAirbase(map, dt, tSec) {
  const a = map._airbaseAnim;
  if (!a) return;
  a.radarDish.rotation.y += dt * 1.35;
  a.atcBeaconMat.emissiveIntensity = Math.sin(tSec * 4.5) > 0 ? 2.6 : 0.3;
}
