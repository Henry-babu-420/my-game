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
  // 1. Weathered Runway 03/21 (aggregate, heavy rubber skid marks, arresting cables, worn paint)
  const runwayTex = makeTex(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#23272d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6500; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect((i * 73) % w, (i * 137) % h, 2, 2);
    }
    // Heavy black rubber touchdown skid marks
    for (let s = 0; s < 18; s++) {
      const sx = 158 + (s % 9) * 24;
      const g1 = ctx.createLinearGradient(0, 105, 0, 290);
      g1.addColorStop(0, 'rgba(8,10,12,0.72)');
      g1.addColorStop(1, 'rgba(8,10,12,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(sx, 105, 9, 185);
      const g2 = ctx.createLinearGradient(0, h - 105, 0, h - 290);
      g2.addColorStop(0, 'rgba(8,10,12,0.72)');
      g2.addColorStop(1, 'rgba(8,10,12,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(sx, h - 290, 9, 185);
    }
    // Worn edge lines + piano keys + numbers 03/21
    ctx.fillStyle = 'rgba(226,232,240,0.88)';
    ctx.fillRect(18, 0, 10, h);
    ctx.fillRect(w - 28, 0, 10, h);
    for (let k = 0; k < 8; k++) {
      const kx = 48 + k * 54;
      ctx.fillRect(kx, 22, 28, 64);
      ctx.fillRect(kx, h - 86, 28, 64);
    }
    ctx.fillStyle = 'rgba(248,250,252,0.9)';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('03', w / 2, 150);
    ctx.save();
    ctx.translate(w / 2, h - 115);
    ctx.rotate(Math.PI);
    ctx.fillText('21', 0, 0);
    ctx.restore();
    for (let y = 190; y < h - 190; y += 64) {
      ctx.fillRect(w / 2 - 6, y, 12, 34);
    }
    // Arresting-cable lines
    ctx.fillStyle = '#eab308';
    ctx.fillRect(30, 170, w - 60, 7);
    ctx.fillRect(30, 184, w - 60, 4);
    ctx.fillRect(30, h - 177, w - 60, 7);
    ctx.fillRect(30, h - 190, w - 60, 4);
  });

  // 2. Concrete Apron Expansion Joints + Aggregate Grain + Bump Map
  const apronTex = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#4e555e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 4500; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(15,18,22,0.06)';
      ctx.fillRect((i * 61) % w, (i * 113) % h, 2, 2);
    }
    ctx.strokeStyle = 'rgba(22,26,32,0.55)';
    ctx.lineWidth = 3;
    for (let k = 0; k < w; k += 64) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(w, k); ctx.stroke();
    }
  }, { repeatX: 6, repeatY: 9 });

  const apronBump = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 3;
    for (let k = 0; k < w; k += 64) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(w, k); ctx.stroke();
    }
  }, { repeatX: 6, repeatY: 9, srgb: false });

  // 3. HAS Bay Pad (Concrete slabs + hydraulic/oil stains + yellow safety border)
  const bayTex = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#484f58';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(20,24,28,0.45)';
    ctx.lineWidth = 2;
    for (let k = 0; k < w; k += 32) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(w, k); ctx.stroke();
    }
    const og = ctx.createRadialGradient(128, 128, 8, 128, 128, 66);
    og.addColorStop(0, 'rgba(12,14,16,0.55)');
    og.addColorStop(1, 'rgba(12,14,16,0)');
    ctx.fillStyle = og;
    ctx.fillRect(40, 40, 176, 176);
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillRect(122, 12, 12, h - 24);
  });

  // 4. Weathered Corrugated Steel Shelter with Rainwater Grime Streaks
  const shelterTex = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#4d5764';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      ctx.fillStyle = (x / 16) % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x, 0, 8, h);
    }
    for (let i = 0; i < 28; i++) {
      const sx = (i * 37) % w;
      const g = ctx.createLinearGradient(sx, 0, sx, 160 + (i % 5) * 40);
      g.addColorStop(0, 'rgba(42,32,24,0.35)');
      g.addColorStop(1, 'rgba(42,32,24,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, 0, 7, 260);
    }
  }, { repeatX: 2, repeatY: 1 });

  // 5. Radome Geodesic Panel Seams + Military Airspace Stencil + Sign + Fence + Razor Wire + Soft AO/Glow
  const radomeTex = makeTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(71,85,105,0.35)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x < w; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
  });

  const stencilTex = makeTex(512, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(250,204,21,0.72)';
    ctx.font = 'bold 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MILITARY AIRSPACE', w / 2, 76);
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

  const razorTex = makeTex(128, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    for (let cx = 16; cx <= w; cx += 24) {
      ctx.beginPath(); ctx.ellipse(cx, h * 0.5, 18, 22, 0.25, 0, Math.PI * 2); ctx.stroke();
    }
  }, { repeatX: 20, repeatY: 1 });

  const softAoTex = makeTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
    g.addColorStop(0, 'rgba(8,10,14,0.48)');
    g.addColorStop(1, 'rgba(8,10,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const softGlowTex = makeTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,244,214,0.36)');
    g.addColorStop(1, 'rgba(255,244,214,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  return { runwayTex, apronTex, apronBump, bayTex, shelterTex, radomeTex, stencilTex, signTex, fenceTex, razorTex, softAoTex, softGlowTex };
}

export function buildChandilAirbase(map) {
  const scene = map.scene;
  const tex = buildAirbaseTextures();
  const baseX = 390;
  const baseZ = -480;

  const concreteMat = new THREE.MeshStandardMaterial({ map: tex.apronTex, bumpMap: tex.apronBump, bumpScale: 0.03, roughness: 0.88 });
  const gravelMat = new THREE.MeshStandardMaterial({ color: 0x57534a, roughness: 0.95 });
  const shelterSteelMat = new THREE.MeshStandardMaterial({ map: tex.shelterTex, roughness: 0.56, metalness: 0.48 });
  const wallMat = new THREE.MeshStandardMaterial({ map: map.textures.plasterTex, color: 0x9ca3af, roughness: 0.88 });
  const oliveMat = new THREE.MeshStandardMaterial({ color: 0x3f4d36, roughness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f2538, metalness: 0.35, roughness: 0.08, envMapIntensity: 1.6 });
  const radomeMat = new THREE.MeshStandardMaterial({ map: tex.radomeTex, roughness: 0.45 });

  // 1. Dusty Gravel Edge + Concrete Apron Pad + Runway 03/21 + Taxiway + MILITARY AIRSPACE Stencil
  const gravel = new THREE.Mesh(new THREE.PlaneGeometry(186, 286), gravelMat);
  gravel.rotation.x = -Math.PI / 2;
  gravel.position.set(baseX, 0.01, baseZ);
  gravel.receiveShadow = true;
  gravel.matrixAutoUpdate = false;
  gravel.updateMatrix();
  scene.add(gravel);

  const pad = new THREE.Mesh(new THREE.PlaneGeometry(175, 275), concreteMat);
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(baseX, 0.025, baseZ);
  pad.receiveShadow = true;
  pad.matrixAutoUpdate = false;
  pad.updateMatrix();
  scene.add(pad);

  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 240),
    new THREE.MeshStandardMaterial({ map: tex.runwayTex, bumpMap: tex.apronBump, bumpScale: 0.02, roughness: 0.86 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(372, 0.04, -485);
  runway.receiveShadow = true;
  runway.matrixAutoUpdate = false;
  runway.updateMatrix();
  scene.add(runway);

  const taxiStrip = new THREE.Mesh(new THREE.PlaneGeometry(12, 210), new THREE.MeshStandardMaterial({ color: 0x2d333b, roughness: 0.88 }));
  taxiStrip.rotation.x = -Math.PI / 2;
  taxiStrip.position.set(410, 0.035, -480);
  taxiStrip.matrixAutoUpdate = false;
  taxiStrip.updateMatrix();
  scene.add(taxiStrip);

  const stencilMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 5.5),
    new THREE.MeshBasicMaterial({ map: tex.stencilTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  stencilMesh.rotation.x = -Math.PI / 2;
  stencilMesh.rotation.z = -Math.PI / 2;
  stencilMesh.position.set(394, 0.045, -480);
  stencilMesh.matrixAutoUpdate = false;
  stencilMesh.updateMatrix();
  scene.add(stencilMesh);

  // 2. Emissive Runway Edge, Green Threshold, Red End, Amber Taxiway Dots & 4-Light PAPI Glideslope
  const dummy = new THREE.Object3D();
  const makeDotInst = (coords, colHex, rad = 0.14) => {
    const inst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(rad, rad * 1.1, 0.10, 6),
      new THREE.MeshStandardMaterial({ color: colHex, emissive: colHex, emissiveIntensity: 1.7 }),
      coords.length
    );
    for (let i = 0; i < coords.length; i++) {
      dummy.position.set(coords[i][0], coords[i][1], coords[i][2]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    scene.add(inst);
  };

  const whiteEdges = [];
  for (let lz = -596; lz <= -374; lz += 22) whiteEdges.push([360.5, 0.08, lz], [383.5, 0.08, lz]);
  makeDotInst(whiteEdges, 0xfef3c7, 0.14);

  const greenThresh = [];
  for (let tx = 362; tx <= 382; tx += 4) greenThresh.push([tx, 0.08, -365.5], [tx, 0.08, -604.5]);
  makeDotInst(greenThresh, 0x22ff66, 0.15);

  const amberTaxi = [];
  for (let tz = -575; tz <= -385; tz += 18) amberTaxi.push([410, 0.07, tz]);
  makeDotInst(amberTaxi, 0xf59e0b, 0.13);

  // 4-Light PAPI Glideslope Lamps (2 Red + 2 White) at both thresholds
  makeDotInst([[356.5, 0.22, -382], [357.8, 0.22, -382], [356.5, 0.22, -588], [357.8, 0.22, -588]], 0xff2222, 0.22);
  makeDotInst([[354.0, 0.22, -382], [355.3, 0.22, -382], [354.0, 0.22, -588], [355.3, 0.22, -588]], 0xffffff, 0.22);

  // 3. Five Hardened Aircraft Shelters (BAY 01..05) + JBD Walls + Chocks + Fire Cabinets + GPU Carts + Ladders + AO
  const bayZs = [-395, -435, -475, -515, -555];
  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 8.2, 0, Math.PI, false);
  archShape.lineTo(-7.75, 0);
  archShape.absarc(0, 0, 7.75, Math.PI, 0, true);
  archShape.closePath();
  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 18.0, bevelEnabled: false, curveSegments: 14 });
  archGeo.rotateY(Math.PI / 2);
  archGeo.translate(-9.0, 0, 0);
  const bayFloorMat = new THREE.MeshStandardMaterial({ map: tex.bayTex, roughness: 0.85 });
  const aoMat = new THREE.MeshBasicMaterial({ map: tex.softAoTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const conePts = [];
  const chockPts = [];

  for (let bi = 0; bi < bayZs.length; bi++) {
    const bz = bayZs[bi];
    const bFloor = new THREE.Mesh(new THREE.PlaneGeometry(20, 18), bayFloorMat);
    bFloor.rotation.x = -Math.PI / 2;
    bFloor.position.set(434, 0.04, bz);
    bFloor.matrixAutoUpdate = false;
    bFloor.updateMatrix();
    scene.add(bFloor);

    const arch = new THREE.Mesh(archGeo, shelterSteelMat);
    arch.position.set(436, 0.0, bz);
    arch.castShadow = true;
    arch.receiveShadow = true;
    arch.matrixAutoUpdate = false;
    arch.updateMatrix();
    scene.add(arch);

    // Side Concrete Arch Footings + Contact AO Decal
    map.makeBox(18.0, 0.55, 0.65, 0x64748b, 436, 0.28, bz - 8.1, { collide: false });
    map.makeBox(18.0, 0.55, 0.65, 0x64748b, 436, 0.28, bz + 8.1, { collide: false });
    const bayAo = new THREE.Mesh(new THREE.PlaneGeometry(22, 20), aoMat);
    bayAo.rotation.x = -Math.PI / 2;
    bayAo.position.set(436, 0.045, bz);
    bayAo.matrixAutoUpdate = false;
    bayAo.updateMatrix();
    scene.add(bayAo);

    // Angled Louvered Jet Blast Deflector (JBD) Wall + Bay Sign
    const jbd = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.4, 15.5), darkMetalMat);
    jbd.position.set(446.8, 2.0, bz);
    jbd.rotation.z = -0.36;
    jbd.matrixAutoUpdate = false;
    jbd.updateMatrix();
    scene.add(jbd);
    map.addSign(`BAY 0${bi + 1}`, `CAF SQUADRON`, 445.6, 3.3, bz, 4.4, 1.1, -Math.PI / 2, '#1e293b');

    // Tactical Bay Props: GPU Cart, Boarding Ladder, Red Fire Cabinet, Cones & Wheel Chocks
    map.makeBox(1.5, 1.0, 2.2, 0xd97706, 427.5, 0.5, bz + 6.5, { collide: false }); // GPU Cart
    map.makeBox(0.55, 1.6, 0.9, 0xeab308, 432.5, 0.8, bz - 4.2, { collide: false }); // Boarding Ladder
    map.makeBox(0.45, 0.85, 0.45, 0xb91c1c, 444.5, 0.9, bz + 6.8, { collide: false }); // Fire Cabinet
    conePts.push([424, 0.35, bz - 7.5], [424, 0.35, bz + 7.5]);
    chockPts.push([434.0, 0.10, bz - 1.5], [434.0, 0.10, bz + 1.5]);
  }
  const coneInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.24, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }), conePts.length);
  for (let i = 0; i < conePts.length; i++) { dummy.position.set(conePts[i][0], conePts[i][1], conePts[i][2]); dummy.updateMatrix(); coneInst.setMatrixAt(i, dummy.matrix); }
  coneInst.instanceMatrix.needsUpdate = true; coneInst.castShadow = false; scene.add(coneInst);

  const chockInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.18, 0.24), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 }), chockPts.length);
  for (let i = 0; i < chockPts.length; i++) { dummy.position.set(chockPts[i][0], chockPts[i][1], chockPts[i][2]); dummy.updateMatrix(); chockInst.setMatrixAt(i, dummy.matrix); }
  chockInst.instanceMatrix.needsUpdate = true; chockInst.castShadow = false; scene.add(chockInst);

  // 4. ATC Control Tower (Recessed Glass + Console Glow + Surveillance Radar) + Paneled Radome + Windsock
  const atcX = 448;
  const atcZ = -365;
  map.makeBox(5.2, 15.5, 5.2, 0x9ca3af, atcX, 7.75, atcZ, { material: wallMat, collide: true });
  map.makeBox(8.2, 3.4, 8.2, 0x1e293b, atcX, 17.2, atcZ, { material: glassMat, collide: false });
  map.makeBox(4.8, 1.1, 4.8, 0x10b981, atcX, 16.5, atcZ, { emissive: 0x10b981, emissiveIntensity: 0.85, collide: false }); // Console Glow
  map.makeBox(9.2, 0.5, 9.2, 0x475569, atcX, 19.1, atcZ, { material: concreteMat, collide: false });
  const radarDish = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.0, 0.35), concreteMat);
  radarDish.position.set(atcX, 20.4, atcZ);
  scene.add(radarDish);
  const atcBeaconMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2 });
  const atcBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), atcBeaconMat);
  atcBeacon.position.set(atcX, 21.4, atcZ);
  scene.add(atcBeacon);

  // Operations HQ + Paneled Radome Sphere
  map.makeBox(18, 5.6, 12, 0x9ca3af, 452, 2.8, -585, { material: wallMat, collide: true });
  const radome = new THREE.Mesh(new THREE.SphereGeometry(4.2, 18, 14), radomeMat);
  radome.position.set(452, 9.2, -585);
  radome.matrixAutoUpdate = false;
  radome.updateMatrix();
  scene.add(radome);

  // Animated Windsock Pole near Runway
  map.makeBox(0.14, 5.2, 0.14, 0xcbd5e1, 355, 2.6, -420, { collide: false });
  const windsock = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.5, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide, roughness: 0.7 }));
  windsock.rotation.z = -Math.PI / 2;
  windsock.position.set(355.8, 5.0, -420);
  scene.add(windsock);

  // Fuel Farm & Munitions Depot
  for (const tz of [-592, -580]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 8.5, 14), oliveMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(334, 2.4, tz);
    tank.matrixAutoUpdate = false;
    tank.updateMatrix();
    scene.add(tank);
  }
  map.makeBox(14, 1.8, 18, 0x64748b, 334, 0.9, -562, { material: concreteMat, collide: true });

  // 5. Concrete-Post Jali + Razor-Wire Perimeter Fence & Night Apron Lamps (Soft Ground Decals, ZERO PointLights!)
  const fenceMat = new THREE.MeshStandardMaterial({ map: tex.fenceTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.5 });
  const razorMat = new THREE.MeshStandardMaterial({ map: tex.razorTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.4, metalness: 0.7 });
  const addFence = (len, x, z, rotY) => {
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), fenceMat);
    fm.position.set(x, 1.2, z); fm.rotation.y = rotY; fm.castShadow = false; fm.matrixAutoUpdate = false; fm.updateMatrix();
    const rm = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), razorMat);
    rm.position.set(x, 2.65, z); rm.rotation.y = rotY; rm.castShadow = false; rm.matrixAutoUpdate = false; rm.updateMatrix();
    scene.add(fm, rm);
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

  // Apron Night Poles + Soft Additive Ground Light Pools
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.4 });
  const poolMat = new THREE.MeshBasicMaterial({ map: tex.softGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const lampPools = [];
  for (const lz of [-395, -475, -555]) {
    map.makeBox(0.18, 7.2, 0.18, 0x334155, 422, 3.6, lz, { collide: false });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, 0.32), lampHeadMat);
    head.position.set(422, 7.25, lz);
    head.matrixAutoUpdate = false;
    head.updateMatrix();
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(422, 0.055, lz);
    pool.visible = false;
    scene.add(head, pool);
    lampPools.push(pool);
  }

  // 6. Ground Practice Target Range (West outer pad edge X: 324..342, Z: -410..-535)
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
  map._airbaseAnim = { radarDish, atcBeaconMat, windsock, lampHeadMat, lampPools };
  map.zones.push({ id: 'air_force_base', name: 'Chandil Air Force Base', pos: new THREE.Vector3(390, 0, -480), radius: 28 });
}

export function updateChandilAirbase(map, dt, tSec, isNight = false) {
  const a = map._airbaseAnim;
  if (!a) return;
  a.radarDish.rotation.y += dt * 1.35;
  a.atcBeaconMat.emissiveIntensity = Math.sin(tSec * 4.5) > 0 ? 2.6 : 0.3;
  a.windsock.rotation.y = Math.sin(tSec * 2.1) * 0.16;
  a.lampHeadMat.emissiveIntensity = isNight ? 2.2 : 0.45;
  for (let i = 0; i < a.lampPools.length; i++) {
    if (a.lampPools[i].visible !== isNight) a.lampPools[i].visible = isNight;
  }
}
