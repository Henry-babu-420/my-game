import * as THREE from 'three';

function makeCanvasTex(w, h, drawFn, { repeatX = 1, repeatY = 1, srgb = true, anisotropy = 4 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = Math.min(4, anisotropy);
  return tex;
}

function buildPoliceTextures() {
  // 1. Weathered Indian Govt Sandstone/Khaki Plaster (albedo + bump + roughness)
  const wallAlbedo = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d3c5ad';
    ctx.fillRect(0, 0, w, h);
    // Stucco grain
    for (let i = 0; i < 4200; i++) {
      const x = (i * 73) % w;
      const y = (i * 137) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(110,92,70,0.06)' : 'rgba(255,250,240,0.05)';
      ctx.fillRect(x, y, 2 + (i % 3), 2);
    }
    // Vertical rain-streak weathering from top parapet
    for (let i = 0; i < 34; i++) {
      const sx = (i * 29 + 11) % w;
      const len = 70 + (i % 7) * 32;
      const g = ctx.createLinearGradient(sx, 0, sx, len);
      g.addColorStop(0, 'rgba(72,62,48,0.22)');
      g.addColorStop(1, 'rgba(72,62,48,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, 0, 5 + (i % 4), len);
    }
    // Damp grime plinth band near bottom
    const pg = ctx.createLinearGradient(0, h - 85, 0, h);
    pg.addColorStop(0, 'rgba(56,48,38,0)');
    pg.addColorStop(1, 'rgba(48,42,34,0.42)');
    ctx.fillStyle = pg;
    ctx.fillRect(0, h - 85, w, 85);
  }, { repeatX: 2, repeatY: 1, srgb: true });

  const wallBump = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i++) {
      const x = (i * 97) % w;
      const y = (i * 151) % h;
      ctx.fillStyle = i % 2 === 0 ? '#969696' : '#6c6c6c';
      ctx.fillRect(x, y, 2, 2);
    }
  }, { repeatX: 2, repeatY: 1, srgb: false });

  // 2. Courtyard Asphalt + Parking Bays (P1..P4) + Oil Smudges
  const bayTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2b3138';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect((i * 53) % w, (i * 113) % h, 2, 2);
    }
    for (let i = 0; i < 4; i++) {
      const y = 28 + i * 118;
      // Subtle tyre/oil smudge in center of each bay
      const og = ctx.createRadialGradient(256, y + 52, 6, 256, y + 52, 72);
      og.addColorStop(0, 'rgba(12,14,18,0.45)');
      og.addColorStop(1, 'rgba(12,14,18,0)');
      ctx.fillStyle = og;
      ctx.fillRect(140, y + 10, 232, 84);
      ctx.strokeStyle = 'rgba(234,179,8,0.88)';
      ctx.lineWidth = 7;
      ctx.strokeRect(24, y, 464, 102);
      ctx.fillStyle = 'rgba(248,250,252,0.85)';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(`POLICE BAY P${i + 1}`, 126, y + 60);
    }
  });

  // 3. Weathered Helipad Texture (Dark Slate + Rotor Wash + Yellow Ring + Bold H + CPHQ-H1)
  const heliPadTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#2f353d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect((i * 67) % w, (i * 131) % h, 2, 2);
    }
    // Rotor wash dust ring
    const rg = ctx.createRadialGradient(256, 256, 70, 256, 256, 225);
    rg.addColorStop(0, 'rgba(22,25,30,0.35)');
    rg.addColorStop(0.72, 'rgba(92,86,74,0.16)');
    rg.addColorStop(1, 'rgba(47,53,61,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
    // Outer yellow circle + dashed ring
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(256, 256, 206, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([20, 14]);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(256, 256, 176, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Bold white H
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(178, 146, 34, 220);
    ctx.fillRect(300, 146, 34, 220);
    ctx.fillRect(212, 239, 88, 34);
    // Stencil CPHQ-H1
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CPHQ-H1 • POLICE', 256, 425);
  });

  // 4. HQ Crest Signboard (High-DPI)
  const hqSignTex = makeCanvasTex(1024, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0f1e36');
    g.addColorStop(1, '#182c4d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c89b3c';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    // Shield crest on left
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.moveTo(76, 56);
    ctx.lineTo(146, 56);
    ctx.lineTo(146, 134);
    ctx.lineTo(111, 186);
    ctx.lineTo(76, 134);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JP', 111, 128);
    // Main titles
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CHANDIL POLICE HEADQUARTERS', 176, 114);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText('JHARKHAND POLICE • 24x7 CONTROL ROOM & LOCK-UP', 178, 172);
  });

  // 5. Diamond-mesh Jali + Coiled Razor Wire
  const jaliTex = makeCanvasTex(64, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#3b4754';
    ctx.lineWidth = 4;
    for (let k = -64; k < 128; k += 16) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 64, 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(k + 64, 0); ctx.lineTo(k, 64); ctx.stroke();
    }
  }, { repeatX: 14, repeatY: 1 });

  const razorTex = makeCanvasTex(128, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 3;
    for (let cx = 16; cx <= w; cx += 24) {
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.5, 18, 22, 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, { repeatX: 12, repeatY: 1 });

  // 6. Jail Dado Tile + Kota-Stone Floor
  const jailWallTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c8bfa9';
    ctx.fillRect(0, 0, w, h);
    // Upper plaster stains
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(65,58,45,0.05)' : 'rgba(255,255,255,0.03)';
      ctx.fillRect((i * 83) % w, (i * 127) % (h * 0.55), 3, 3);
    }
    // Lower aged olive/grey ceramic dado tile strip
    ctx.fillStyle = '#5f6b64';
    ctx.fillRect(0, h * 0.52, w, h * 0.48);
    ctx.strokeStyle = 'rgba(30,36,34,0.45)';
    ctx.lineWidth = 2;
    for (let y = Math.floor(h * 0.52); y < h; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, h * 0.52); ctx.lineTo(x, h); ctx.stroke();
    }
  }, { repeatX: 3, repeatY: 1 });

  const kotaFloorTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#586069';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(220,226,232,0.07)' : 'rgba(24,28,32,0.08)';
      ctx.fillRect((i * 41) % w, (i * 97) % h, 2, 2);
    }
    ctx.strokeStyle = 'rgba(24,28,32,0.45)';
    ctx.lineWidth = 2;
    for (let k = 0; k < w; k += 64) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(w, k); ctx.stroke();
    }
  }, { repeatX: 3, repeatY: 4 });

  // 7. Notice Board + AC Grille
  const noticeTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e5dcc5';
    ctx.fillRect(10, 10, w - 20, h - 20);
    for (const [px, py, col] of [[24, 22, '#fef3c7'], [94, 24, '#dbeafe'], [168, 20, '#fee2e2'], [40, 72, '#dcfce7'], [138, 68, '#fef9c3']]) {
      ctx.fillStyle = col;
      ctx.fillRect(px, py, 54, 38);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(px + 24, py + 3, 6, 4);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px + 6, py + 12, 42, 3);
      ctx.fillRect(px + 6, py + 20, 34, 3);
    }
  });

  // 8. Soft Feathered Radial Ground Light Pool / Contact Shadow
  const softGlowTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,244,214,0.34)');
    g.addColorStop(0.5, 'rgba(255,244,214,0.12)');
    g.addColorStop(1, 'rgba(255,244,214,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const softShadowTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 62);
    g.addColorStop(0, 'rgba(10,12,16,0.42)');
    g.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  return { wallAlbedo, wallBump, bayTex, heliPadTex, hqSignTex, jaliTex, razorTex, jailWallTex, kotaFloorTex, noticeTex, softGlowTex, softShadowTex };
}

export function buildChandilPoliceHQ(map) {
  const scene = map.scene;
  const tex = buildPoliceTextures();
  const cx = 137;
  const cz = 44;

  // Shared materials
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex.wallAlbedo,
    bumpMap: tex.wallBump,
    bumpScale: 0.035,
    roughness: 0.90,
    metalness: 0.02,
  });
  const trimNavyMat = new THREE.MeshStandardMaterial({ color: 0x192b46, roughness: 0.65, metalness: 0.1 });
  const trimRedMat = new THREE.MeshStandardMaterial({ color: 0x8f2424, roughness: 0.68, metalness: 0.08 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x26313d, metalness: 0.68, roughness: 0.44 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
  const concreteMat = new THREE.MeshStandardMaterial({ map: map.textures.concreteTex, color: 0x8a929a, roughness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f2538, metalness: 0.35, roughness: 0.08, envMapIntensity: 1.6 });

  // Helper: add recessed architectural window with mullion, concrete chajja sunshade, sill & interior office backing
  const addPoliceWindow = (wx, wy, wz, w, h, rotY) => {
    const grp = new THREE.Group();
    grp.position.set(wx, wy, wz);
    grp.rotation.y = rotY;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, h + 0.16, 0.12), steelMat);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    glass.position.z = 0.07;
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.04), steelMat);
    mullionV.position.z = 0.08;
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.04), steelMat);
    mullionH.position.z = 0.08;
    const chajja = new THREE.Mesh(new THREE.BoxGeometry(w + 0.44, 0.10, 0.56), concreteMat);
    chajja.position.set(0, h * 0.5 + 0.12, 0.28);
    chajja.rotation.x = 0.14;
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.26, 0.08, 0.24), concreteMat);
    sill.position.set(0, -h * 0.5 - 0.08, 0.12);
    grp.add(frame, glass, mullionV, mullionH, chajja, sill);
    grp.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); } });
    grp.matrixAutoUpdate = false;
    grp.updateMatrix();
    scene.add(grp);
  };

  // 1. Weathered Courtyard Asphalt + Concrete Paver Apron + Parking Bays
  const yard = new THREE.Mesh(
    new THREE.PlaneGeometry(62, 64),
    new THREE.MeshStandardMaterial({ map: map.textures.concreteTex, color: 0x353b42, roughness: 0.90 })
  );
  yard.rotation.x = -Math.PI / 2;
  yard.position.set(cx, 0.025, cz);
  yard.receiveShadow = true;
  yard.matrixAutoUpdate = false;
  yard.updateMatrix();
  scene.add(yard);

  const bayPad = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 24),
    new THREE.MeshStandardMaterial({ map: tex.bayTex, roughness: 0.85 })
  );
  bayPad.rotation.x = -Math.PI / 2;
  bayPad.position.set(116, 0.04, 30);
  bayPad.receiveShadow = true;
  bayPad.matrixAutoUpdate = false;
  bayPad.updateMatrix();
  scene.add(bayPad);
  map.addSign('POLICE PARKING', 'OFFICIAL FLEET ONLY', 108.5, 2.2, 30, 5.2, 1.1, Math.PI / 2, '#16263d');

  // 2. Perimeter Compound Wall + Pilaster Columns + Jali + Coiled Razor Wire + Open 12m Main Gate
  const wallH = 2.15;
  const wallSegments = [
    [25, wallH, 0.55, 118.5, wallH * 0.5, 12],
    [25, wallH, 0.55, 155.5, wallH * 0.5, 12],
    [62, wallH, 0.55, 137, wallH * 0.5, 76],
    [0.55, wallH, 64, 106, wallH * 0.5, 44],
    [0.55, wallH, 64, 168, wallH * 0.5, 44],
  ];
  for (const [w, h, d, wx, wy, wz] of wallSegments) {
    map.makeBox(w, h, d, 0xd3c5ad, wx, wy, wz, { material: wallMat, collide: true });
    map.makeBox(w + 0.08, 0.22, d + 0.08, 0x192b46, wx, wallH - 0.11, wz, { collide: false });
  }
  // Capped pilasters along front/side walls (InstancedMesh, 1 draw call)
  const pilCoords = [];
  for (let px = 106; px <= 130; px += 8) pilCoords.push([px, 1.15, 12]);
  for (let px = 144; px <= 168; px += 8) pilCoords.push([px, 1.15, 12]);
  for (let pz = 20; pz <= 72; pz += 10) {
    pilCoords.push([106, 1.15, pz], [168, 1.15, pz]);
  }
  const pilInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 2.45, 0.85), concreteMat, pilCoords.length);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pilCoords.length; i++) {
    dummy.position.set(pilCoords[i][0], pilCoords[i][1], pilCoords[i][2]);
    dummy.updateMatrix();
    pilInst.setMatrixAt(i, dummy.matrix);
  }
  pilInst.instanceMatrix.needsUpdate = true;
  pilInst.castShadow = false;
  scene.add(pilInst);

  // Jali + Coiled Razor Wire atop perimeter walls
  const jaliMat = new THREE.MeshStandardMaterial({ map: tex.jaliTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.44, metalness: 0.68 });
  const razorMat = new THREE.MeshStandardMaterial({ map: tex.razorTex, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.38, metalness: 0.72 });
  const addWallTop = (len, x, z, rotY) => {
    const jMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.95), jaliMat);
    jMesh.position.set(x, wallH + 0.48, z);
    jMesh.rotation.y = rotY;
    jMesh.castShadow = false;
    jMesh.matrixAutoUpdate = false;
    jMesh.updateMatrix();
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.44), razorMat);
    rMesh.position.set(x, wallH + 1.12, z);
    rMesh.rotation.y = rotY;
    rMesh.castShadow = false;
    rMesh.matrixAutoUpdate = false;
    rMesh.updateMatrix();
    scene.add(jMesh, rMesh);
  };
  addWallTop(25, 118.5, 12, 0);
  addWallTop(25, 155.5, 12, 0);
  addWallTop(62, 137, 76, 0);
  addWallTop(64, 106, 44, Math.PI / 2);
  addWallTop(64, 168, 44, Math.PI / 2);

  // Main Entry Checkpoint Arch + Raised Boom Barrier + Gatehouse Booth + Sliding Rail + Bollards
  map.makeBox(0.75, 5.6, 0.75, 0x192b46, 131.0, 2.8, 12, { collide: true });
  map.makeBox(0.75, 5.6, 0.75, 0x192b46, 143.0, 2.8, 12, { collide: true });
  map.makeBox(13.2, 1.1, 0.85, 0x192b46, 137.0, 5.3, 12, { collide: false });
  const gateSign = new THREE.Mesh(
    new THREE.PlaneGeometry(11.6, 1.85),
    new THREE.MeshStandardMaterial({ map: tex.hqSignTex, roughness: 0.42 })
  );
  gateSign.position.set(137.0, 5.35, 11.52);
  gateSign.rotation.y = Math.PI;
  gateSign.matrixAutoUpdate = false;
  gateSign.updateMatrix();
  scene.add(gateSign);
  // Sliding gate rail on tarmac + open raised boom barrier housing
  map.makeBox(11.8, 0.05, 0.16, 0x475569, 137.0, 0.04, 12.0, { collide: false });
  map.makeBox(0.42, 1.05, 0.42, 0xd97706, 131.6, 0.525, 13.0, { collide: false });
  const boomArm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 4.4, 0.10), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 }));
  boomArm.position.set(131.6, 2.85, 13.0);
  boomArm.rotation.z = -0.18; // Raised cleanly open for drive-through!
  boomArm.matrixAutoUpdate = false;
  boomArm.updateMatrix();
  scene.add(boomArm);
  map.addSign('POLICE CHECKPOINT', 'DRIVE SLOW • 24x7', 128.4, 3.6, 12.7, 3.2, 0.75, Math.PI, '#450a0a');
  // Gatehouse Booth
  map.makeBox(3.4, 2.85, 3.0, 0xd3c5ad, 128.4, 1.425, 14.5, { material: wallMat, collide: true });
  map.makeBox(4.0, 0.25, 3.6, 0x192b46, 128.4, 2.95, 14.5, { collide: false });
  addPoliceWindow(128.4, 1.65, 12.96, 1.8, 1.0, Math.PI);
  for (const bx of [131.4, 142.6]) {
    for (const bz of [10.4, 13.8]) {
      map.makeBox(0.24, 0.95, 0.24, 0xfacc15, bx, 0.475, bz, { collide: false });
      map.makeBox(0.26, 0.22, 0.26, 0x18181b, bx, 0.72, bz, { collide: false });
    }
  }

  // 3. Two Corner Watchtowers (NW @ 108.5, 14.5 & NE @ 165.5, 14.5) with Glazed Cabin & Dummy Spotlight
  for (const [tx, tz] of [[108.5, 14.5], [165.5, 14.5]]) {
    map.makeBox(3.4, 4.4, 3.4, 0x8a929a, tx, 2.2, tz, { material: concreteMat, collide: true });
    map.makeBox(4.5, 0.35, 4.5, 0x46515c, tx, 4.55, tz, { collide: true });
    map.makeBox(4.3, 0.9, 0.14, 0x1e293b, tx, 5.15, tz - 2.1, { collide: false });
    map.makeBox(4.3, 0.9, 0.14, 0x1e293b, tx, 5.15, tz + 2.1, { collide: false });
    map.makeBox(0.14, 0.9, 4.3, 0x1e293b, tx - 2.1, 5.15, tz, { collide: false });
    map.makeBox(0.14, 0.9, 4.3, 0x1e293b, tx + 2.1, 5.15, tz, { collide: false });
    for (const [pxOff, pzOff] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]]) {
      map.makeBox(0.22, 2.4, 0.22, 0x334155, tx + pxOff, 5.9, tz + pzOff, { collide: false });
    }
    map.makeBox(5.2, 0.26, 5.2, 0x192b46, tx, 7.15, tz, { collide: false });
    // Dummy searchlight housing
    map.makeBox(0.42, 0.36, 0.52, 0x1e293b, tx, 5.65, tz - 2.18, { collide: false });
  }

  // 4. Grand Two-Storey Main Police HQ Building (138, 57) + Portico + Flags + Lattice Antenna + Props
  const hqX = 138;
  const hqZ = 57;
  map.makeBox(28, 9.6, 16, 0xd3c5ad, hqX, 4.8, hqZ, { material: wallMat, collide: true });
  map.makeBox(28.3, 0.46, 16.3, 0x192b46, hqX, 4.75, hqZ, { material: trimNavyMat, collide: false });
  map.makeBox(28.3, 0.22, 16.3, 0x8f2424, hqX, 5.08, hqZ, { material: trimRedMat, collide: false });
  map.makeBox(29.2, 0.62, 17.2, 0x46515c, hqX, 9.9, hqZ, { material: concreteMat, collide: false });
  // Portico + Steps + Steel Handrails
  map.makeBox(10.8, 0.44, 4.4, 0x8a929a, hqX, 0.22, hqZ - 9.9, { material: concreteMat, collide: false });
  map.makeBox(11.0, 0.48, 4.4, 0x192b46, hqX, 4.45, hqZ - 9.9, { material: trimNavyMat, collide: false });
  for (const colX of [hqX - 4.7, hqX + 4.7]) {
    map.makeBox(0.58, 4.2, 0.58, 0xe2d9c8, colX, 2.2, hqZ - 11.5, { collide: true });
  }
  for (const rx of [hqX - 2.4, hqX + 2.4]) {
    map.makeBox(0.08, 0.95, 2.2, 0xcbd5e1, rx, 0.88, hqZ - 11.0, { material: chromeMat, collide: false });
  }
  // Recessed Windows (with chajjas & mullions)
  for (const wx of [hqX - 10.5, hqX - 6.8, hqX + 6.8, hqX + 10.5]) {
    addPoliceWindow(wx, 2.4, hqZ - 8.04, 2.3, 1.4, Math.PI);
    addPoliceWindow(wx, 7.1, hqZ - 8.04, 2.3, 1.4, Math.PI);
  }
  for (const wx of [hqX - 8.0, hqX, hqX + 8.0]) {
    addPoliceWindow(wx, 7.1, hqZ + 8.04, 2.3, 1.4, 0);
  }
  // High-DPI HQ Crest Signboard on Facade
  const facadeSign = new THREE.Mesh(
    new THREE.PlaneGeometry(16.2, 2.5),
    new THREE.MeshStandardMaterial({ map: tex.hqSignTex, roughness: 0.4 })
  );
  facadeSign.position.set(hqX, 8.75, hqZ - 8.08);
  facadeSign.rotation.y = Math.PI;
  facadeSign.matrixAutoUpdate = false;
  facadeSign.updateMatrix();
  scene.add(facadeSign);

  // Notice Board + Fire Cabinet + CCTV Domes + Benches + Planters + AC Units + Conduit Pipes + Water Tanks + Lattice Mast
  const noticeMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.3),
    new THREE.MeshStandardMaterial({ map: tex.noticeTex, roughness: 0.5 })
  );
  noticeMesh.position.set(hqX - 3.6, 2.1, hqZ - 8.06);
  noticeMesh.rotation.y = Math.PI;
  noticeMesh.matrixAutoUpdate = false;
  noticeMesh.updateMatrix();
  scene.add(noticeMesh);
  map.makeBox(0.55, 0.72, 0.24, 0xb91c1c, hqX + 3.6, 1.85, hqZ - 8.12, { collide: false }); // Fire extinguisher cabinet
  for (const cxCctv of [hqX - 13.0, hqX + 13.0]) {
    map.makeBox(0.24, 0.16, 0.24, 0x1e293b, cxCctv, 4.35, hqZ - 8.15, { collide: false }); // CCTV dome mount
  }
  for (const bxBench of [hqX - 9.0, hqX + 9.0]) {
    map.makeBox(2.4, 0.12, 0.65, 0x94a3b8, bxBench, 0.48, hqZ - 9.4, { collide: false });
    map.makeBox(0.24, 0.44, 0.55, 0x64748b, bxBench - 0.9, 0.22, hqZ - 9.4, { collide: false });
    map.makeBox(0.24, 0.44, 0.55, 0x64748b, bxBench + 0.9, 0.22, hqZ - 9.4, { collide: false });
  }
  map.addACOutdoorUnit(hqX - 10.5, 4.1, hqZ - 8.16, Math.PI);
  map.addACOutdoorUnit(hqX + 10.5, 4.1, hqZ - 8.16, Math.PI);
  map.makeBox(0.08, 3.8, 0.08, 0xe2e8f0, hqX - 10.9, 2.2, hqZ - 8.08, { collide: false }); // PVC conduit pipe
  map.makeBox(0.08, 3.8, 0.08, 0xe2e8f0, hqX + 10.9, 2.2, hqZ - 8.08, { collide: false });
  map.addRooftopWaterTank(hqX - 9.0, 10.22, hqZ + 4.2, 0x181b20);
  map.addRooftopWaterTank(hqX - 6.8, 10.22, hqZ + 4.2, 0xe2e8f0);

  // Lattice Radio / Wireless Mast + Pulsing Red Aviation Warning Dot (Emissive Only)
  for (const [lx, lz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) {
    map.makeBox(0.10, 7.6, 0.10, 0x64748b, hqX + 11.2 + lx, 14.0, hqZ + 5.2 + lz, { collide: false });
  }
  for (const ly of [11.8, 13.8, 15.8, 17.5]) {
    map.makeBox(1.05, 0.08, 1.05, 0x94a3b8, hqX + 11.2, ly, hqZ + 5.2, { collide: false });
  }
  const mastBeaconMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2 });
  const mastBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), mastBeaconMat);
  mastBeacon.position.set(hqX + 11.2, 18.0, hqZ + 5.2);
  mastBeacon.matrixAutoUpdate = false;
  mastBeacon.updateMatrix();
  scene.add(mastBeacon);

  // Animated Waving Flags (Indian Tricolor + Jharkhand Police Flag)
  const flagMeshes = [];
  const makeFlagTex = (isTricolor) => makeCanvasTex(128, 64, (ctx, w, h) => {
    if (isTricolor) {
      ctx.fillStyle = '#f97316'; ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#15803d'; ctx.fillRect(0, (h * 2) / 3, w, h / 3);
      ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(w / 2, h / 2, 8, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = '#192b46'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8f2424'; ctx.fillRect(0, h * 0.7, w, h * 0.3);
      ctx.fillStyle = '#facc15'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('POLICE', w / 2, h * 0.48);
    }
  });
  for (const [fx, isTri] of [[hqX - 6.5, true], [hqX + 6.5, false]]) {
    map.makeBox(0.45, 0.45, 0.45, 0x64748b, fx, 0.225, hqZ - 11.8, { collide: false });
    map.makeBox(0.12, 7.6, 0.12, 0xd1d5db, fx, 3.8, hqZ - 11.8, { collide: false });
    const fGeo = new THREE.PlaneGeometry(1.9, 1.05, 8, 2);
    const fMat = new THREE.MeshStandardMaterial({ map: makeFlagTex(isTri), side: THREE.DoubleSide, roughness: 0.7 });
    const fMesh = new THREE.Mesh(fGeo, fMat);
    fMesh.position.set(fx + 0.98, 6.98, hqZ - 11.8);
    fMesh.castShadow = false;
    scene.add(fMesh);
    flagMeshes.push({ mesh: fMesh, basePos: Float32Array.from(fGeo.attributes.position.array) });
  }

  // 5. Walkable & Distance-Culled Jail / Lock-Up Wing (X: 109..124, Z: 44..66)
  const jX = 116.5;
  const jZ = 55;
  map.makeBox(15, 0.48, 22, 0x46515c, jX, 4.98, jZ, { material: concreteMat, collide: false });
  map.makeBox(5.0, 4.8, 0.5, 0xd3c5ad, 111.5, 2.4, 44, { material: wallMat, collide: true });
  map.makeBox(5.0, 4.8, 0.5, 0xd3c5ad, 121.5, 2.4, 44, { material: wallMat, collide: true });
  map.makeBox(5.2, 1.4, 0.5, 0x192b46, 116.5, 4.1, 44, { material: trimNavyMat, collide: false });
  map.makeBox(15, 4.8, 0.5, 0xd3c5ad, jX, 2.4, 66, { material: wallMat, collide: true });
  map.makeBox(0.5, 4.8, 22, 0xd3c5ad, 109, 2.4, jZ, { material: wallMat, collide: true });
  map.makeBox(0.5, 4.8, 22, 0xd3c5ad, 124, 2.4, jZ, { material: wallMat, collide: true });
  map.addSign('LOCK-UP / JAIL', 'AUTHORIZED PERSONNEL ONLY', jX, 4.15, 43.65, 5.2, 1.1, Math.PI, '#450a0a');

  const jailGrp = new THREE.Group();
  const jailFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(14.4, 21.4),
    new THREE.MeshStandardMaterial({ map: tex.kotaFloorTex, roughness: 0.86 })
  );
  jailFloor.rotation.x = -Math.PI / 2;
  jailFloor.position.set(jX, 0.05, jZ);
  jailGrp.add(jailFloor);

  // Inner dado-tiled wall lining (West, South, East)
  const jWallMat = new THREE.MeshStandardMaterial({ map: tex.jailWallTex, roughness: 0.88 });
  const jWest = new THREE.Mesh(new THREE.PlaneGeometry(21.4, 4.6), jWallMat);
  jWest.position.set(109.28, 2.35, jZ);
  jWest.rotation.y = Math.PI / 2;
  const jSouth = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 4.6), jWallMat);
  jSouth.position.set(jX, 2.35, 65.72);
  jSouth.rotation.y = Math.PI;
  const jEast = new THREE.Mesh(new THREE.PlaneGeometry(21.4, 4.6), jWallMat);
  jEast.position.set(123.72, 2.35, jZ);
  jEast.rotation.y = -Math.PI / 2;
  jailGrp.add(jWest, jSouth, jEast);

  // Iron-Barred Cells + Horizontal Cross-Braces + Concrete Bunks + Folded Blankets
  const barMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.34 });
  const barCoords = [];
  for (let bz = 48.6; bz <= 65.0; bz += 0.34) barCoords.push([114.2, 1.8, bz]);
  const barInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.032, 0.032, 3.6, 6), barMat, barCoords.length);
  for (let bi = 0; bi < barCoords.length; bi++) {
    dummy.position.set(barCoords[bi][0], barCoords[bi][1], barCoords[bi][2]);
    dummy.updateMatrix();
    barInst.setMatrixAt(bi, dummy.matrix);
  }
  barInst.instanceMatrix.needsUpdate = true;
  barInst.castShadow = false;
  jailGrp.add(barInst);

  for (const hy of [0.85, 1.9, 3.1]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 16.6), barMat);
    brace.position.set(114.2, hy, 56.8);
    jailGrp.add(brace);
  }
  for (const divZ of [54.0, 59.5]) {
    const div = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.6, 0.22), concreteMat);
    div.position.set(111.7, 1.8, divZ);
    jailGrp.add(div);
  }
  const blanketMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 });
  for (const cellZ of [51.2, 56.7, 62.2]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 3.2), concreteMat);
    bench.position.set(110.2, 0.26, cellZ);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 0.95), blanketMat);
    blanket.position.set(110.2, 0.58, cellZ - 0.8);
    jailGrp.add(bench, blanket);
  }

  // FIR Desk, Monitor, Evidence Trunk, Filing Almirah & Notice Board
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1a, roughness: 0.78 });
  const firDesk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.88, 3.2), woodMat);
  firDesk.position.set(121.6, 0.44, 51.0);
  const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.62), barMat);
  monitor.position.set(121.8, 1.12, 50.6);
  const almirah = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.2, 1.6), steelMat);
  almirah.position.set(123.1, 1.1, 56.0);
  const evTrunk = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.65, 1.4), trimNavyMat);
  evTrunk.position.set(122.7, 0.325, 60.0);
  const jNotice = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.95), new THREE.MeshStandardMaterial({ map: tex.noticeTex, roughness: 0.5 }));
  jNotice.position.set(123.68, 2.1, 51.0);
  jNotice.rotation.y = -Math.PI / 2;
  jailGrp.add(firDesk, monitor, almirah, evTrunk, jNotice);

  // Ceiling Tube-Light Strips + Soft Additive Floor Light Pools (ZERO shadow lights!)
  const stripMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.5 });
  const poolMat = new THREE.MeshBasicMaterial({ map: tex.softGlowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const sz of [49, 56, 63]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.22), stripMat);
    strip.position.set(jX, 4.65, sz);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.5, 6.5), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(jX, 0.065, sz);
    jailGrp.add(strip, pool);
  }

  // 2 Lightweight Prisoner Silhouettes
  const prisClothMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
  const prisSkinMat = new THREE.MeshStandardMaterial({ color: 0xb9835b, roughness: 0.7 });
  for (const [pxP, pzP] of [[111.0, 51.2], [111.0, 62.2]]) {
    const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.22), prisClothMat);
    pTorso.position.set(pxP, 0.82, pzP);
    const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), prisSkinMat);
    pHead.position.set(pxP, 1.24, pzP);
    jailGrp.add(pTorso, pHead);
  }
  scene.add(jailGrp);
  map._policeJailInteriorGrp = jailGrp;

  // 6. Realistic Courtyard Helipad (156, 30) + Beacons + Windsock + Fire Trolley
  const hx = 156;
  const hz = 30;
  const hpad = new THREE.Mesh(
    new THREE.CylinderGeometry(10, 10.2, 0.08, 28),
    new THREE.MeshStandardMaterial({ map: tex.heliPadTex, roughness: 0.86 })
  );
  hpad.position.set(hx, 0.04, hz);
  hpad.receiveShadow = true;
  hpad.matrixAutoUpdate = false;
  hpad.updateMatrix();
  scene.add(hpad);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const bulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.10, 8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x22ff88 : 0xfacc15, emissive: i % 2 === 0 ? 0x22ff88 : 0xfacc15, emissiveIntensity: 1.6 })
    );
    bulb.position.set(hx + Math.cos(a) * 9.3, 0.11, hz + Math.sin(a) * 9.3);
    bulb.matrixAutoUpdate = false;
    bulb.updateMatrix();
    scene.add(bulb);
  }
  map.addSign('POLICE HQ HELIPAD', 'CPHQ-H1 • CLEAR ZONE', hx, 1.6, hz - 11.2, 6, 1.3, 0, '#16263d');
  // Windsock Pole + Red Fire Trolley
  map.makeBox(0.12, 4.2, 0.12, 0xcbd5e1, 165.0, 2.1, 39.5, { collide: false });
  const windsock = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.25, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide, roughness: 0.7 }));
  windsock.rotation.z = -Math.PI / 2;
  windsock.position.set(165.65, 4.0, 39.5);
  scene.add(windsock);
  map.makeBox(0.75, 0.75, 0.52, 0xb91c1c, 146.5, 0.375, 39.0, { collide: false }); // Fire trolley

  // 7. Compound Street Lamps (Emissive Heads + Soft Additive Ground Light Pools, ZERO PointLights!)
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.4 });
  const lampPools = [];
  for (const [lx, lz] of [[126, 14], [148, 14], [126, 40], [148, 40]]) {
    map.makeBox(0.16, 5.4, 0.16, 0x334155, lx, 2.7, lz, { collide: false });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.28), lampHeadMat);
    head.position.set(lx, 5.45, lz);
    head.matrixAutoUpdate = false;
    head.updateMatrix();
    const lPool = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 8.5), poolMat);
    lPool.rotation.x = -Math.PI / 2;
    lPool.position.set(lx, 0.045, lz);
    lPool.visible = false;
    scene.add(head, lPool);
    lampPools.push(lPool);
  }

  // Baked AO Contact-Shadow Skirts under HQ & Gatehouse
  const aoMat = new THREE.MeshBasicMaterial({ map: tex.softShadowTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const hqAo = new THREE.Mesh(new THREE.PlaneGeometry(32, 20), aoMat);
  hqAo.rotation.x = -Math.PI / 2;
  hqAo.position.set(hqX, 0.035, hqZ);
  hqAo.matrixAutoUpdate = false;
  hqAo.updateMatrix();
  scene.add(hqAo);

  map._policeHQAnim = { flagMeshes, windsock, mastBeaconMat, lampHeadMat, lampPools, timer: 0 };
  map.zones.push({ id: 'police_station', name: 'Chandil Police HQ', pos: new THREE.Vector3(137, 0, 28), radius: 16 });
}

export function updateChandilPoliceHQ(map, dt, playerPos, isNight, tSec) {
  const anim = map._policeHQAnim;
  if (!anim) return;

  // Toggle night ground light-pools & mast aviation pulse without touching any PointLights
  for (let i = 0; i < anim.lampPools.length; i++) {
    if (anim.lampPools[i].visible !== isNight) anim.lampPools[i].visible = isNight;
  }
  anim.lampHeadMat.emissiveIntensity = isNight ? 2.2 : 0.45;
  anim.mastBeaconMat.emissiveIntensity = Math.sin(tSec * 4.2) > 0 ? 2.6 : 0.35;

  // Distance-culled (~110m) & throttled (~15 Hz) flag & windsock animation
  const nearHQ = !playerPos || (((playerPos.x - 137) * (playerPos.x - 137) + (playerPos.z - 44) * (playerPos.z - 44)) <= 12100);
  if (!nearHQ) return;
  anim.timer += dt;
  if (anim.timer < 0.066) return;
  anim.timer = 0;

  anim.windsock.rotation.y = Math.sin(tSec * 2.1) * 0.16;
  for (let f = 0; f < anim.flagMeshes.length; f++) {
    const { mesh, basePos } = anim.flagMeshes[f];
    const posAttr = mesh.geometry.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = basePos[i];
      const u = Math.max(0, (bx + 0.95) / 1.9);
      arr[i + 2] = basePos[i + 2] + Math.sin(tSec * 5.5 + bx * 3.2 + f) * 0.12 * u;
    }
    posAttr.needsUpdate = true;
  }
}
