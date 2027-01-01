import * as THREE from 'three';

let FIGHTER_SHARED = null;

function getFighterShared() {
  if (FIGHTER_SHARED) return FIGHTER_SHARED;

  const makeTex = (w, h, fn, srgb = true) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  // 1. Sculpted Chine-Blended Fuselage (tail to sharp nose tip, smooth welded normals)
  const fusePts = [
    new THREE.Vector2(0.46, -5.85),
    new THREE.Vector2(0.68, -4.25),
    new THREE.Vector2(0.80, -1.85),
    new THREE.Vector2(0.84, 0.35),
    new THREE.Vector2(0.70, 2.45),
    new THREE.Vector2(0.48, 4.15),
    new THREE.Vector2(0.22, 5.55),
    new THREE.Vector2(0.015, 6.45),
  ];
  const fuseGeo = new THREE.LatheGeometry(fusePts, 24);
  fuseGeo.rotateX(Math.PI / 2);
  // Subtle chine flattening + wider blended fuselage cross-section
  const posAttr = fuseGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const chineBoost = z > 1.0 ? 1.24 : 1.18;
    const ny = y > 0 ? y * 0.72 : y * 0.54;
    posAttr.setXYZ(i, x * chineBoost, ny, z);
  }
  fuseGeo.computeVertexNormals();

  // 2. Swept LERX (Leading-Edge Root Extension) blending wing roots into forward intakes
  const lerxShape = new THREE.Shape();
  lerxShape.moveTo(0.52, 3.35);
  lerxShape.quadraticCurveTo(1.18, 2.15, 1.38, 0.85);
  lerxShape.lineTo(0.62, 0.85);
  lerxShape.closePath();
  const lerxRGeo = new THREE.ExtrudeGeometry(lerxShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 1 });
  lerxRGeo.rotateX(Math.PI / 2);
  lerxRGeo.computeVertexNormals();
  const lerxLGeo = lerxRGeo.clone();
  lerxLGeo.scale(-1, 1, 1);

  // 3. Swept Delta Main Wing (extruded airfoil with bevel)
  const wShape = new THREE.Shape();
  wShape.moveTo(0.62, 1.25);
  wShape.lineTo(4.78, -2.55);
  wShape.lineTo(4.78, -3.48);
  wShape.lineTo(0.70, -3.38);
  wShape.closePath();
  const wingRGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 1 });
  wingRGeo.rotateX(Math.PI / 2);
  wingRGeo.computeVertexNormals();
  const wingLGeo = wingRGeo.clone();
  wingLGeo.scale(-1, 1, 1);

  // 4. Pivotable Canards (origin at root hinge for live pitch deflection)
  const cShape = new THREE.Shape();
  cShape.moveTo(0, 0.35);
  cShape.lineTo(1.32, -0.58);
  cShape.lineTo(1.32, -0.96);
  cShape.lineTo(0, -0.56);
  cShape.closePath();
  const canardRGeo = new THREE.ExtrudeGeometry(cShape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  canardRGeo.rotateX(Math.PI / 2);
  canardRGeo.computeVertexNormals();
  const canardLGeo = canardRGeo.clone();
  canardLGeo.scale(-1, 1, 1);

  // 5. Twin Canted Vertical Tail Fins + Root Fillets + Rudder Control Surfaces
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(-1.82, 0);
  finShape.lineTo(-2.36, 1.72);
  finShape.lineTo(-1.46, 1.72);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  finGeo.rotateY(Math.PI / 2);
  finGeo.computeVertexNormals();

  const filletGeo = new THREE.BoxGeometry(0.18, 0.24, 2.25);
  const rudderGeo = new THREE.BoxGeometry(0.05, 1.25, 0.42);
  rudderGeo.translate(0, 0.62, -0.21);

  // Elevon (trailing-edge flap, origin at hinge line)
  const elevonGeo = new THREE.BoxGeometry(2.35, 0.055, 0.44);
  elevonGeo.translate(0, 0, -0.22);

  // Horizontal Stabilators (all-moving tailplanes, Su-30MKI / F-22 style)
  const stabShape = new THREE.Shape();
  stabShape.moveTo(0, 0.45);
  stabShape.lineTo(1.55, -0.45);
  stabShape.lineTo(1.55, -0.95);
  stabShape.lineTo(0, -0.68);
  stabShape.closePath();
  const stabRGeo = new THREE.ExtrudeGeometry(stabShape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  stabRGeo.rotateX(Math.PI / 2);
  stabRGeo.computeVertexNormals();
  const stabLGeo = stabRGeo.clone();
  stabLGeo.scale(-1, 1, 1);

  // Flush Sculpted Radome Nose Cone (replaces floating torus)
  const radomePts = [
    new THREE.Vector2(0.42, 0.0),
    new THREE.Vector2(0.32, 0.72),
    new THREE.Vector2(0.18, 1.45),
    new THREE.Vector2(0.02, 2.05),
  ];
  const radomeGeo = new THREE.LatheGeometry(radomePts, 20);
  radomeGeo.rotateX(Math.PI / 2);
  radomeGeo.scale(1.24, 0.65, 1.0);
  radomeGeo.computeVertexNormals();

  // Sleek Teardrop Bubble Canopy
  const canPts = [
    new THREE.Vector2(0.02, -1.35),
    new THREE.Vector2(0.36, -0.85),
    new THREE.Vector2(0.46, 0.0),
    new THREE.Vector2(0.42, 0.75),
    new THREE.Vector2(0.18, 1.25),
    new THREE.Vector2(0.01, 1.42),
  ];
  const canopyGeo = new THREE.LatheGeometry(canPts, 20);
  canopyGeo.rotateX(Math.PI / 2);
  canopyGeo.scale(0.92, 0.88, 1.0);
  canopyGeo.computeVertexNormals();

  // Dorsal Spine + Speedbrake
  const spineGeo = new THREE.CylinderGeometry(0.24, 0.34, 4.6, 10);
  spineGeo.rotateX(Math.PI / 2);
  spineGeo.scale(1.15, 0.78, 1.0);
  spineGeo.computeVertexNormals();

  // 6. Low-Observable Two-Tone Matte Haze-Grey Camo PBR + Bump Map (panel lines, rivets, grime, NO STEP)
  const camoTex = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#6f7b87';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#56626f';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 107) % w, (i * 149) % h, 92, 48, (i * 0.55) % Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle hydraulic grime streaks
    for (let g = 0; g < 18; g++) {
      const gx = (g * 83) % w;
      const gy = (g * 127) % h;
      const grd = ctx.createLinearGradient(gx, gy, gx, gy + 56);
      grd.addColorStop(0, 'rgba(15,20,26,0.22)');
      grd.addColorStop(1, 'rgba(15,20,26,0)');
      ctx.fillStyle = grd;
      ctx.fillRect(gx, gy, 5, 56);
    }
    // Scribed panel lines + flush rivets
    ctx.strokeStyle = 'rgba(18,24,32,0.42)';
    ctx.lineWidth = 1.5;
    for (let p = 64; p < w; p += 64) {
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.fillStyle = 'rgba(30,41,59,0.45)';
      for (let r = 12; r < w; r += 24) {
        ctx.fillRect(r, p + 4, 2, 2);
        ctx.fillRect(p + 4, r, 2, 2);
      }
    }
    // IAF-style roundel + NO STEP stencil
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(128, 128, 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(128, 128, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(128, 128, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(226,232,240,0.68)';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('NO STEP', 278, 180);
    ctx.fillText('NO STEP', 82, 372);
  }, true);

  const camoBump = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 1.5;
    for (let p = 64; p < w; p += 64) {
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
    }
  }, false);

  // Heat-Blued Titanium Thermal Shroud Texture
  const titaniumTex = makeTex(256, 128, (ctx, w, h) => {
    const grd = ctx.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#475569');
    grd.addColorStop(0.35, '#7c5c3e'); // bronze temper
    grd.addColorStop(0.7, '#2d4b7a');  // heat-blued titanium
    grd.addColorStop(1, '#1e242c');    // exhaust soot
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(15,23,42,0.5)';
    for (let x = 16; x < w; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
  }, true);

  // DANGER JET INTAKE Decal
  const intakeDecalTex = makeTex(256, 64, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(8, h / 2); ctx.lineTo(36, 10); ctx.lineTo(36, h - 10); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('DANGER', 44, 27);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('JET INTAKE', 44, 48);
  }, true);

  // Twin Glowing Emerald MFD Texture
  const mfdTex = makeTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#031c12';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.beginPath(); ctx.arc(w / 2, h / 2, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, h / 2); ctx.lineTo(w - 14, h / 2); ctx.stroke();
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('RWR OK', 14, 22);
    ctx.fillText('A/A', 84, 114);
  }, true);

  // Per-Jet CAF-01..05 Tail Code Decals + Tricolor Fin Flash
  const codeTextures = ['01', '02', '03', '04', '05'].map((num) =>
    makeTex(256, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // Tricolor IAF Fin Flash
      ctx.fillStyle = '#f97316'; ctx.fillRect(16, 16, 36, 32);
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(52, 16, 36, 32);
      ctx.fillStyle = '#15803d'; ctx.fillRect(88, 16, 36, 32);
      ctx.fillStyle = 'rgba(226,232,240,0.92)';
      ctx.font = 'bold 34px monospace';
      ctx.fillText(`CAF-${num}`, 16, 98);
    }, true)
  );

  const smokeTex = makeTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(241,245,249,0.85)');
    g.addColorStop(0.5, 'rgba(203,213,225,0.42)');
    g.addColorStop(1, 'rgba(203,213,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, true);

  const vaporTex = makeTex(128, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.48);
    g.addColorStop(0, 'rgba(248,250,252,0.52)');
    g.addColorStop(0.55, 'rgba(226,232,240,0.22)');
    g.addColorStop(1, 'rgba(226,232,240,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, true);

  const scorchTex = makeTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0, 'rgba(10,10,12,0.88)');
    g.addColorStop(0.5, 'rgba(24,22,20,0.52)');
    g.addColorStop(1, 'rgba(24,22,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }, true);

  const tailAccents = [0xf97316, 0x15803d, 0x1d4ed8, 0xb91c1c, 0xeab308];

  FIGHTER_SHARED = {
    fuseGeo,
    lerxRGeo,
    lerxLGeo,
    wingRGeo,
    wingLGeo,
    canardRGeo,
    canardLGeo,
    finGeo,
    filletGeo,
    rudderGeo,
    elevonGeo,
    stabRGeo,
    stabLGeo,
    radomeGeo,
    canopyGeo,
    spineGeo,
    hullMat: new THREE.MeshStandardMaterial({ map: camoTex, bumpMap: camoBump, bumpScale: 0.015, roughness: 0.52, metalness: 0.28 }),
    controlMat: new THREE.MeshStandardMaterial({ color: 0x5d6976, roughness: 0.52, metalness: 0.28 }),
    radomeMat: new THREE.MeshStandardMaterial({ color: 0x3b444f, roughness: 0.42, metalness: 0.18 }),
    darkMat: new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.68, metalness: 0.52 }),
    intakeInteriorMat: new THREE.MeshStandardMaterial({ color: 0x06080b, roughness: 0.92, metalness: 0.1 }),
    nozzleMat: new THREE.MeshStandardMaterial({ map: titaniumTex, roughness: 0.28, metalness: 0.85 }),
    petalMat: new THREE.MeshStandardMaterial({ color: 0x2a313b, roughness: 0.34, metalness: 0.84 }),
    chromeMat: new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.16, metalness: 0.92 }),
    canopyMat: new THREE.MeshStandardMaterial({ color: 0xc89d42, metalness: 0.46, roughness: 0.06, envMapIntensity: 2.0, transparent: true, opacity: 0.42, depthWrite: false }),
    hudGlassMat: new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false }),
    mfdMat: new THREE.MeshStandardMaterial({ map: mfdTex, emissive: 0x10b981, emissiveMap: mfdTex, emissiveIntensity: 1.35, roughness: 0.2 }),
    intakeDecalMat: new THREE.MeshBasicMaterial({ map: intakeDecalTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }),
    codeMats: codeTextures.map((t) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 })),
    missileMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.25 }),
    missileSeekerMat: new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.75 }),
    missileBandYellowMat: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45 }),
    missileBandBlueMat: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 }),
    abSheathMat: new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.44, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    abCoreMat: new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    abDiamondMat: new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    abHaloMat: new THREE.SpriteMaterial({ map: smokeTex, color: 0xfb923c, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false }),
    muzzleFlashMat: new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    vortexMat: new THREE.MeshBasicMaterial({ map: vaporTex, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide }),
    vaporMat: new THREE.MeshBasicMaterial({ map: vaporTex, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide }),
    smokeTex,
    scorchTex,
    accentMats: tailAccents.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.48, metalness: 0.25 })),
  };
  return FIGHTER_SHARED;
}

export function buildFighterJetVisual(veh, idx = 0) {
  const s = getFighterShared();
  const root = veh.chassisVisual;
  const accentMat = s.accentMats[idx % s.accentMats.length];
  const codeMat = s.codeMats[idx % s.codeMats.length];
  veh.fighterDynamicParts = [];

  // 1. Chine-Blended Fuselage + Radome Collar + Pitot Probe + Dorsal Spine & Airbrake
  const fuse = new THREE.Mesh(s.fuseGeo, s.hullMat);
  fuse.position.y = 1.32;
  fuse.castShadow = true;
  fuse.receiveShadow = true;

  const radomeCone = new THREE.Mesh(s.radomeGeo, s.radomeMat);
  radomeCone.position.set(0, 1.32, 4.45);
  radomeCone.castShadow = false;

  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.026, 0.92, 6), s.chromeMat);
  pitot.rotation.x = Math.PI / 2;
  pitot.position.set(0, 1.32, 6.84);
  pitot.castShadow = false;

  const spine = new THREE.Mesh(s.spineGeo, s.hullMat);
  spine.position.set(0, 1.72, -1.75);
  spine.castShadow = true;

  const airbrake = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 1.25), s.controlMat);
  airbrake.geometry.translate(0, 0, -0.62);
  airbrake.position.set(0, 1.92, -0.65);
  airbrake.castShadow = false;
  veh.fighterAirbrake = airbrake;
  veh.fighterDynamicParts.push(airbrake);

  // 2. LERX Wing Roots + Delta Main Wings + Live Elevons + Horizontal Stabilators
  const lerxR = new THREE.Mesh(s.lerxRGeo, s.hullMat);
  lerxR.position.y = 1.28;
  const lerxL = new THREE.Mesh(s.lerxLGeo, s.hullMat);
  lerxL.position.y = 1.28;

  const wingR = new THREE.Mesh(s.wingRGeo, s.hullMat);
  wingR.position.y = 1.24;
  wingR.castShadow = true;
  const wingL = new THREE.Mesh(s.wingLGeo, s.hullMat);
  wingL.position.y = 1.24;
  wingL.castShadow = true;

  const elevonR = new THREE.Mesh(s.elevonGeo, s.controlMat);
  elevonR.position.set(2.55, 1.27, -3.45);
  elevonR.castShadow = false;
  const elevonL = new THREE.Mesh(s.elevonGeo, s.controlMat);
  elevonL.position.set(-2.55, 1.27, -3.45);
  elevonL.castShadow = false;
  veh.fighterElevonR = elevonR;
  veh.fighterElevonL = elevonL;
  veh.fighterDynamicParts.push(elevonR, elevonL);

  const stabR = new THREE.Mesh(s.stabRGeo, s.controlMat);
  stabR.position.set(0.84, 1.26, -5.05);
  stabR.castShadow = false;
  const stabL = new THREE.Mesh(s.stabLGeo, s.controlMat);
  stabL.position.set(-0.84, 1.26, -5.05);
  stabL.castShadow = false;
  veh.fighterStabR = stabR;
  veh.fighterStabL = stabL;
  veh.fighterDynamicParts.push(stabR, stabL);

  // 3. Pivotable Front Canards
  const canR = new THREE.Mesh(s.canardRGeo, s.hullMat);
  canR.position.set(0.54, 1.36, 2.55);
  const canL = new THREE.Mesh(s.canardLGeo, s.hullMat);
  canL.position.set(-0.54, 1.36, 2.55);
  veh.fighterCanardR = canR;
  veh.fighterCanardL = canL;
  veh.fighterDynamicParts.push(canR, canL);

  // 4. Twin Canted Tails with Fillets, Live Rudders, Side Intakes + Splitter Plates + Sawtooth Nozzles
  veh.fighterRudders = [];
  const petalGeo = new THREE.BoxGeometry(0.11, 0.04, 0.48);
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(s.finGeo, s.hullMat);
    fin.position.set(sx * 0.56, 1.62, -3.55);
    fin.rotation.z = sx * -0.24;
    fin.castShadow = true;

    const fillet = new THREE.Mesh(s.filletGeo, s.hullMat);
    fillet.position.set(sx * 0.58, 1.64, -4.45);
    fillet.castShadow = false;

    const rudder = new THREE.Mesh(s.rudderGeo, s.controlMat);
    rudder.position.set(sx * 0.85, 1.72, -5.45);
    rudder.rotation.z = sx * -0.24;
    rudder.castShadow = false;
    veh.fighterRudders.push(rudder);
    veh.fighterDynamicParts.push(rudder);

    const flash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.82), accentMat);
    flash.position.set(sx * 0.84, 2.82, -5.28);
    flash.rotation.z = sx * -0.24;
    flash.castShadow = false;

    const codePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.48), codeMat);
    codePlane.position.set(sx * 0.72, 2.25, -4.55);
    codePlane.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    codePlane.rotation.x = sx * -0.24;
    codePlane.castShadow = false;

    // Recessed Side Air Intake Housing + Boundary-Layer Splitter Plate + Dark Cavity + DANGER Decal
    const intakeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.56, 2.45), s.hullMat);
    intakeHousing.position.set(sx * 0.84, 1.20, 0.82);
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.65), s.darkMat);
    splitter.position.set(sx * 0.62, 1.20, 2.02);
    splitter.castShadow = false;
    const intakeHole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.45), s.intakeInteriorMat);
    intakeHole.position.set(sx * 0.86, 1.20, 1.88);
    intakeHole.castShadow = false;
    const intakeDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.17), s.intakeDecalMat);
    intakeDecal.position.set(sx * 1.10, 1.26, 1.62);
    intakeDecal.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    intakeDecal.castShadow = false;

    // Heat-Blued Titanium Shroud + Variable-Geometry Sawtooth Metallic Petals
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.56, 16), s.nozzleMat);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(sx * 0.44, 1.28, -5.85);
    const flameHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.12, 12), s.intakeInteriorMat);
    flameHolder.rotation.x = Math.PI / 2;
    flameHolder.position.set(sx * 0.44, 1.28, -6.12);

    const nozzleGrp = new THREE.Group();
    nozzleGrp.position.set(sx * 0.44, 1.28, -6.16);
    for (let p = 0; p < 12; p++) {
      const ang = (p / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, s.petalMat);
      petal.position.set(Math.cos(ang) * 0.32, Math.sin(ang) * 0.32, -0.14);
      petal.rotation.z = ang + Math.PI / 2;
      petal.rotation.x = 0.22;
      petal.castShadow = false;
      nozzleGrp.add(petal);
    }

    // Wingtip Launch Rail + Cannon Muzzle
    const tipRail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 1.25), s.darkMat);
    tipRail.position.set(sx * 4.78, 1.26, -3.0);
    tipRail.castShadow = false;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.38, 8), s.darkMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(sx * 0.85, 1.32, 2.08);
    muzzle.castShadow = false;

    root.add(fin, fillet, rudder, flash, codePlane, intakeHousing, splitter, intakeHole, intakeDecal, shroud, flameHolder, nozzleGrp, tipRail, muzzle);
  }

  // 5. Mach Shock-Diamond Afterburner (Blue-white inner core + 4 shock-diamond rings + Amber-violet sheath + Rear halo)
  veh.fighterAfterburners = [];
  const sheathGeo = new THREE.ConeGeometry(0.32, 3.0, 10, 1, true);
  sheathGeo.rotateX(-Math.PI / 2);
  const coreGeo = new THREE.ConeGeometry(0.18, 2.0, 10, 1, true);
  coreGeo.rotateX(-Math.PI / 2);
  const diamondGeo = new THREE.RingGeometry(0.05, 0.14, 10);
  for (const sx of [-0.44, 0.44]) {
    const abGrp = new THREE.Group();
    abGrp.position.set(sx, 1.28, -6.38);
    const sheath = new THREE.Mesh(sheathGeo, s.abSheathMat);
    sheath.position.z = -1.5;
    const core = new THREE.Mesh(coreGeo, s.abCoreMat);
    core.position.z = -1.0;
    abGrp.add(sheath, core);
    const diamonds = [];
    for (let d = 0; d < 4; d++) {
      const dm = new THREE.Mesh(diamondGeo, s.abDiamondMat);
      dm.position.z = -0.38 - d * 0.52;
      abGrp.add(dm);
      diamonds.push(dm);
    }
    const halo = new THREE.Sprite(s.abHaloMat);
    halo.scale.set(1.35, 1.35, 1);
    halo.position.z = -0.3;
    abGrp.add(halo);
    abGrp.userData.diamonds = diamonds;
    abGrp.visible = false;
    root.add(abGrp);
    veh.fighterAfterburners.push(abGrp);
  }

  // 5b. High-G Wingtip Vortex Ribbons + Over-Wing Condensation Vapor Sheet
  veh.fighterVortexMat = s.vortexMat.clone();
  veh.fighterVaporMat = s.vaporMat.clone();
  const vortexGeo = new THREE.PlaneGeometry(0.24, 5.2);
  vortexGeo.rotateX(-Math.PI / 2);
  for (const sx of [-4.78, 4.78]) {
    const rib = new THREE.Mesh(vortexGeo, veh.fighterVortexMat);
    rib.position.set(sx, 1.25, -5.9);
    rib.castShadow = false;
    root.add(rib);
  }
  const vaporSheet = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 2.4), veh.fighterVaporMat);
  vaporSheet.rotation.x = -Math.PI / 2;
  vaporSheet.position.set(0, 1.40, -1.85);
  vaporSheet.castShadow = false;
  root.add(vaporSheet);

  // 5c. Wing-Root Muzzle Flash Flares
  veh.fighterMuzzleFlashes = [];
  const mfGeo = new THREE.ConeGeometry(0.14, 0.72, 6, 1, true);
  mfGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.85, 0.85]) {
    const mf = new THREE.Mesh(mfGeo, s.muzzleFlashMat);
    mf.position.set(sx, 1.32, 2.52);
    mf.visible = false;
    mf.castShadow = false;
    root.add(mf);
    veh.fighterMuzzleFlashes.push(mf);
  }
  veh.fighterMuzzleTimer = 0;

  // 6. Gold/Iridium Smoked Teardrop Bubble Canopy + Detailed Cockpit (Headrest + Ejection Handle, HOTAS, Glare Shield, Twin MFDs, HUD Combiner)
  const canopy = new THREE.Mesh(s.canopyGeo, s.canopyMat);
  canopy.position.set(0, 1.72, 1.48);
  canopy.castShadow = false;

  const canopyBow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.028, 6, 16, Math.PI), s.darkMat);
  canopyBow.position.set(0, 1.66, 2.25);
  canopyBow.rotation.x = -0.22;
  canopyBow.castShadow = false;
  veh.fighterCanopy = canopy;
  veh.fighterCanopyBow = canopyBow;

  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.88, 0.14), s.darkMat);
  seatBack.position.set(0, 1.56, 1.02);
  seatBack.rotation.x = -0.18;
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.18), s.darkMat);
  headrest.position.set(0, 2.02, 0.94);
  headrest.rotation.x = -0.18;
  const ejectHandle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 5, 10, Math.PI), s.missileBandYellowMat);
  ejectHandle.position.set(0, 2.15, 0.96);
  ejectHandle.castShadow = false;

  const glareShield = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.16, 0.42), s.darkMat);
  glareShield.position.set(0, 1.60, 2.18);
  const mfdL = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), s.mfdMat);
  mfdL.position.set(-0.14, 1.52, 1.96);
  mfdL.rotation.y = Math.PI;
  mfdL.rotation.x = 0.25;
  const mfdR = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), s.mfdMat);
  mfdR.position.set(0.14, 1.52, 1.96);
  mfdR.rotation.y = Math.PI;
  mfdR.rotation.x = 0.25;

  const hotasStick = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.34, 6), s.darkMat);
  hotasStick.position.set(0, 1.32, 1.68);
  hotasStick.rotation.x = -0.18;

  const hudGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), s.hudGlassMat);
  hudGlass.position.set(0, 1.80, 2.26);
  hudGlass.rotation.x = -0.45;
  hudGlass.castShadow = false;

  root.add(fuse, radomeCone, pitot, spine, airbrake, lerxR, lerxL, wingR, wingL, elevonR, elevonL, stabR, stabL, canR, canL, canopy, canopyBow, seatBack, headrest, ejectHandle, glareShield, mfdL, mfdR, hotasStick, hudGlass);

  // 7. Detailed Wingtip / Under-Wing Missiles (IR Seeker Domes, Tactical Bands, Fins — hide when fired)
  veh.fighterMissiles = [];
  const pylonCoords = [
    [-4.78, 1.22, -2.9], [4.78, 1.22, -2.9],
    [-3.15, 1.04, -2.2], [3.15, 1.04, -2.2],
    [-1.85, 1.04, -1.4], [1.85, 1.04, -1.4],
  ];
  const mGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.85, 8);
  mGeo.rotateX(Math.PI / 2);
  const tipGeo = new THREE.SphereGeometry(0.064, 8, 6);
  const bandGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.12, 8);
  bandGeo.rotateX(Math.PI / 2);
  const mFinGeo = new THREE.BoxGeometry(0.28, 0.02, 0.26);
  for (const [mx, my, mz] of pylonCoords) {
    const mGrp = new THREE.Group();
    mGrp.position.set(mx, my, mz);
    const body = new THREE.Mesh(mGeo, s.missileMat);
    const seeker = new THREE.Mesh(tipGeo, s.missileSeekerMat);
    seeker.position.z = 0.94;
    const bandY = new THREE.Mesh(bandGeo, s.missileBandYellowMat);
    bandY.position.z = 0.55;
    const bandB = new THREE.Mesh(bandGeo, s.missileBandBlueMat);
    bandB.position.z = -0.25;
    const finH = new THREE.Mesh(mFinGeo, s.darkMat);
    finH.position.z = -0.78;
    const finV = new THREE.Mesh(mFinGeo, s.darkMat);
    finV.rotation.z = Math.PI / 2;
    finV.position.z = -0.78;
    body.castShadow = false; seeker.castShadow = false; bandY.castShadow = false; bandB.castShadow = false; finH.castShadow = false; finV.castShadow = false;
    mGrp.add(body, seeker, bandY, bandB, finH, finV);
    root.add(mGrp);
    veh.fighterMissiles.push(mGrp);
  }

  // 8. Retractable Oleo-Pneumatic Landing Gear (Flush Tyres + Chrome Pistons + Hinged Bay Doors)
  const gearGrp = new THREE.Group();
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.90 });
  const outerStrutGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.65, 8);
  const innerPistonGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.45, 8);
  const tyreGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.20, 14);
  tyreGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.21, 10);
  hubGeo.rotateZ(Math.PI / 2);
  for (const [gx, gz] of [[0, 3.2], [-1.35, -1.2], [1.35, -1.2]]) {
    const outer = new THREE.Mesh(outerStrutGeo, s.darkMat);
    outer.position.set(gx, 0.78, gz);
    const piston = new THREE.Mesh(innerPistonGeo, s.chromeMat);
    piston.position.set(gx, 0.48, gz);
    const wheel = new THREE.Mesh(tyreGeo, wheelMat);
    wheel.position.set(gx, 0.28, gz);
    const hub = new THREE.Mesh(hubGeo, s.chromeMat);
    hub.position.set(gx, 0.28, gz);
    gearGrp.add(outer, piston, wheel, hub);
  }
  root.add(gearGrp);
  veh.fighterGearGrp = gearGrp;
  veh.fighterGearDeploy = 1.0;

  // Hinged Landing Gear Bay Doors
  veh.fighterGearDoors = [];
  const doorGeo = new THREE.BoxGeometry(0.46, 0.04, 0.92);
  doorGeo.translate(0.23, 0, 0);
  for (const [dx, dz, sideSign] of [[0.24, 3.2, 1], [-1.58, -1.2, -1], [1.58, -1.2, 1]]) {
    const door = new THREE.Mesh(doorGeo, s.hullMat);
    door.position.set(dx, 0.86, dz);
    door.userData.sideSign = sideSign;
    door.castShadow = false;
    root.add(door);
    veh.fighterGearDoors.push(door);
    veh.fighterDynamicParts.push(door);
  }

  veh.driverSeat.set(0, 0.88, 1.38);
  veh.radius = 3.2;
}

export class FighterJetSystem {
  constructor(scene, map, sound = null) {
    this.scene = scene;
    this.map = map;
    this.sound = sound;
    this.drones = [];
    this.bullets = [];
    this.missiles = [];
    this.explosions = [];
    this.smokeSprites = [];
    this.smokeCursor = 0;
    this.sparks = [];
    this.sparkCursor = 0;
    this.scorchDecals = [];
    this.scorchCursor = 0;
    this.cannonRecoil = 0;
    this.missileKick = 0;
    this.blastShake = 0;
    this.isLowGfx = false;

    // Fighter weapons & lock-on state
    this.ammoLoaded = [true, true, true, true, true, true];
    this.ammoCooldown = [0, 0, 0, 0, 0, 0];
    this.nextPylon = 0;
    this.cannonCooldown = 0;
    this.lockTarget = null;
    this.lockState = 'NONE'; // 'NONE' | 'ACQUIRING' | 'LOCKED'
    this.lockProgress = 0;
    this.lockBeepTimer = 0;
    this.screenLockPos = { x: 0.5, y: 0.5, visible: false };
    this.hudText = '';

    // Pre-allocated scratch math (ZERO per-frame GC allocations)
    this._v1 = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._v3 = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this._mtx = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._one = new THREE.Vector3(1, 1, 1);

    this._initPools();
  }

  _initPools() {
    const sh = getFighterShared();

    // 1. Pooled Autocannon Tracer Streaks (60 InstancedMesh — bold golden-white streaks visible from 3rd-person chase cam)
    const bulletGeo = new THREE.BoxGeometry(0.24, 0.24, 7.2);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.bulletInst = new THREE.InstancedMesh(bulletGeo, bulletMat, 60);
    this.bulletInst.frustumCulled = false;
    this.bulletInst.castShadow = false;
    this.scene.add(this.bulletInst);
    for (let i = 0; i < 60; i++) {
      this.bullets.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0 });
      this._mtx.makeScale(0, 0, 0);
      this.bulletInst.setMatrixAt(i, this._mtx);
    }
    this.bulletInst.instanceMatrix.needsUpdate = true;

    // 2. Pooled Missiles (12 meshes with bold drop-launch ignition flare + exhaust glow dot)
    const mGeo = new THREE.CylinderGeometry(0.11, 0.11, 2.4, 8);
    mGeo.rotateX(Math.PI / 2);
    const mFlameMat = new THREE.MeshBasicMaterial({ color: 0xffedd5, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false });
    const mGlowMat = new THREE.SpriteMaterial({ map: sh.smokeTex, color: 0xf97316, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 12; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(mGeo, sh.missileMat);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.4, 8), mFlameMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.z = -2.0;
      const glow = new THREE.Sprite(mGlowMat);
      glow.scale.set(2.2, 2.2, 1);
      glow.position.z = -1.3;
      grp.add(body, flame, glow);
      grp.visible = false;
      this.scene.add(grp);
      this.missiles.push({
        active: false,
        mesh: grp,
        flame,
        glow,
        pos: grp.position,
        vel: new THREE.Vector3(),
        target: null,
        lastTgtPos: new THREE.Vector3(),
        life: 0,
        distTraveled: 0,
        igniteTimer: 0,
        smokeTimer: 0,
      });
    }

    // 3. Pooled Billowing Smoke Sprites (140 sprites — white missile trail & dark charcoal explosion smoke)
    const smokeMatBase = new THREE.SpriteMaterial({ map: sh.smokeTex, transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 140; i++) {
      const sp = new THREE.Sprite(smokeMatBase.clone());
      sp.visible = false;
      this.scene.add(sp);
      this.smokeSprites.push({ sp, life: 0, maxLife: 1.4, vel: new THREE.Vector3(), baseOp: 0.55 });
    }

    // 4. Pooled Multi-Stage Explosions (12 flash cores + fireballs + shockwave rings, ZERO shadow lights)
    const expGeo = new THREE.SphereGeometry(1, 12, 10);
    const ringGeo = new THREE.RingGeometry(0.7, 1.0, 20);
    for (let i = 0; i < 12; i++) {
      const flash = new THREE.Mesh(expGeo, new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false }));
      const fire = new THREE.Mesh(expGeo, new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      flash.visible = false;
      fire.visible = false;
      ring.visible = false;
      this.scene.add(flash, fire, ring);
      this.explosions.push({ active: false, flash, fire, ring, t: 0, maxT: 0.9, scale: 1.0 });
    }

    // 5. Pooled Metallic Hit & Debris Sparks (48 InstancedMesh)
    const sparkGeo = new THREE.BoxGeometry(0.10, 0.10, 0.85);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    this.sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, 48);
    this.sparkInst.frustumCulled = false;
    this.sparkInst.castShadow = false;
    this.scene.add(this.sparkInst);
    for (let i = 0; i < 48; i++) {
      this.sparks.push({ active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0 });
      this._mtx.makeScale(0, 0, 0);
      this.sparkInst.setMatrixAt(i, this._mtx);
    }
    this.sparkInst.instanceMatrix.needsUpdate = true;

    // 6. Pooled Expiring Ground Scorch Decals (10 planes with polygonOffset)
    const scorchGeo = new THREE.PlaneGeometry(1, 1);
    const scorchMatBase = new THREE.MeshBasicMaterial({ map: sh.scorchTex, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (let i = 0; i < 10; i++) {
      const m = new THREE.Mesh(scorchGeo, scorchMatBase.clone());
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.scene.add(m);
      this.scorchDecals.push({ mesh: m, life: 0, maxLife: 12.0 });
    }
  }

    // Test drones removed — keep Air Force Base clean & real; weapons remain free-firing anytime.

  _emitSmoke(pos, scale = 1.6, maxLife = 1.3, colorHex = 0xf1f5f9, baseOp = 0.56) {
    const s = this.smokeSprites[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokeSprites.length;
    s.sp.position.copy(pos);
    s.sp.scale.set(scale, scale, 1);
    s.sp.material.color.setHex(colorHex);
    s.sp.material.opacity = baseOp;
    s.baseOp = baseOp;
    s.sp.visible = true;
    s.life = maxLife;
    s.maxLife = maxLife;
    s.vel.set((Math.random() - 0.5) * 1.4, 1.0 + Math.random() * 1.1, (Math.random() - 0.5) * 1.4);
  }

  _emitSparks(pos, count = 6, speed = 28) {
    const n = this.isLowGfx ? Math.max(2, Math.floor(count * 0.5)) : count;
    for (let k = 0; k < n; k++) {
      const spk = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparks.length;
      spk.active = true;
      spk.life = 0.35 + Math.random() * 0.35;
      spk.pos.copy(pos);
      spk.vel.set((Math.random() - 0.5) * speed, Math.random() * speed * 0.75 + 4, (Math.random() - 0.5) * speed);
    }
  }

  _spawnScorch(pos, size = 7.5) {
    const sc = this.scorchDecals[this.scorchCursor];
    this.scorchCursor = (this.scorchCursor + 1) % this.scorchDecals.length;
    const groundY = Math.max(0, this.map?.getSurfaceHeight?.(pos.x, pos.z, pos.y) ?? 0);
    if (pos.y - groundY > 4.5) return;
    sc.mesh.position.set(pos.x, groundY + 0.055, pos.z);
    sc.mesh.scale.set(size, size, 1);
    sc.mesh.material.opacity = 0.85;
    sc.mesh.visible = true;
    sc.life = 12.0;
    sc.maxLife = 12.0;
  }

  _spawnExplosion(pos, scale = 8.5, playerPos = null) {
    for (const e of this.explosions) {
      if (!e.active) {
        e.active = true;
        e.t = 0;
        e.maxT = 0.9;
        e.scale = scale;
        e.flash.position.copy(pos);
        e.fire.position.copy(pos);
        e.ring.position.copy(pos);
        e.flash.visible = true;
        e.fire.visible = true;
        e.ring.visible = true;
        const smokeCnt = this.isLowGfx ? 3 : 7;
        for (let k = 0; k < smokeCnt; k++) {
          this._v1.copy(pos).addScaledVector(this._v2.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5), scale * 0.35);
          this._emitSmoke(this._v1, scale * 0.85, 2.2, 0x27272a, 0.72); // Dark charcoal smoke
        }
        this._emitSparks(pos, 10, 42);
        this._spawnScorch(pos, scale * 1.15);
        if (playerPos) {
          const d = pos.distanceTo(playerPos);
          this.blastShake = Math.max(this.blastShake, Math.max(0, 1 - d / 240) * 0.45);
          if (this.sound) this.sound.playExplosion?.(d);
        }
        break;
      }
    }
  }

  fireCannon(veh) {
    if (!veh || veh.type !== 'fighter' || this.cannonCooldown > 0) return false;
    this.cannonCooldown = 0.085;
    this.cannonRecoil = Math.min(0.22, this.cannonRecoil + 0.08);
    veh.fighterMuzzleTimer = 0.045;
    veh.group.updateMatrixWorld(true);
    this._fwd.set(0, 0, 1).transformDirection(veh.group.matrixWorld).normalize();
    const side = (Math.random() > 0.5 ? 1 : -1) * 0.85;
    for (const b of this.bullets) {
      if (!b.active) {
        b.active = true;
        b.life = 1.6;
        b.pos.set(side, 1.32, 2.5).applyMatrix4(veh.group.matrixWorld);
        b.vel.copy(this._fwd).multiplyScalar(235 + Math.abs(veh.speed || 0));
        b.vel.x += (Math.random() - 0.5) * 2.8;
        b.vel.y += (Math.random() - 0.5) * 2.8;
        b.vel.z += (Math.random() - 0.5) * 2.8;
        this.sound?.playFighterCannon?.();
        return true;
      }
    }
    return false;
  }

  fireMissile(veh) {
    if (!veh || veh.type !== 'fighter') return false;
    let slot = -1;
    for (let k = 0; k < 6; k++) {
      const idx = (this.nextPylon + k) % 6;
      if (this.ammoLoaded[idx]) { slot = idx; break; }
    }
    if (slot < 0) return false;
    this.ammoLoaded[slot] = false;
    this.ammoCooldown[slot] = 9.0;
    this.nextPylon = (slot + 1) % 6;
    if (veh.fighterMissiles?.[slot]) veh.fighterMissiles[slot].visible = false;

    veh.group.updateMatrixWorld(true);
    this._fwd.set(0, 0, 1).transformDirection(veh.group.matrixWorld).normalize();
    for (const m of this.missiles) {
      if (!m.active) {
        m.active = true;
        m.life = 2.6;
        m.distTraveled = 0;
        m.igniteTimer = 0.12; // Stage 1: 0.12s drop-launch separation off wing pylon
        m.smokeTimer = 0;
        m.target = this.lockState === 'LOCKED' ? this.lockTarget : null;
        if (m.target) m.lastTgtPos.copy(m.target.pos);
        if (veh.fighterMissiles?.[slot]) {
          veh.fighterMissiles[slot].getWorldPosition(m.pos);
        } else {
          m.pos.set(0, 1.0, 1.0).applyMatrix4(veh.group.matrixWorld);
        }
        m.vel.copy(this._fwd).multiplyScalar(Math.max(45, Math.abs(veh.speed || 0)));
        m.vel.y -= 5.8; // Stage 1: Clean straight-down drop separation off wing pylon
        m.flame.visible = false;
        m.glow.visible = false;
        m.mesh.visible = true;
        m.mesh.lookAt(this._v1.copy(m.pos).add(m.vel));
        this.sound?.playMissileLaunch?.();
        return true;
      }
    }
    return false;
  }

  _damageTarget(t, dmg, playerPos) {
    if (!t || !t.alive) return;
    t.hp -= dmg;
    if (t.hp <= 0) {
      t.alive = false;
      t.respawnTimer = 16.0;
      t.mesh.visible = false;
      this._spawnExplosion(t.pos, t.kind === 'air' ? 9.5 : 8.0, playerPos);
    }
  }

  update(dt, activeVeh, camera, playerPos, isLowGfx = false) {
    dt = Math.min(Math.max(0, dt || 0), 0.05);
    this.isLowGfx = Boolean(isLowGfx);
    if (this.cannonRecoil > 0) this.cannonRecoil = Math.max(0, this.cannonRecoil - dt * 1.4);
    if (this.missileKick > 0) this.missileKick = Math.max(0, this.missileKick - dt * 1.6);
    if (this.blastShake > 0) this.blastShake = Math.max(0, this.blastShake - dt * 1.8);
    if (activeVeh?.fighterMuzzleFlashes) {
      if (activeVeh.fighterMuzzleTimer > 0) activeVeh.fighterMuzzleTimer = Math.max(0, activeVeh.fighterMuzzleTimer - dt);
      const mfVis = activeVeh.fighterMuzzleTimer > 0;
      for (let i = 0; i < activeVeh.fighterMuzzleFlashes.length; i++) {
        activeVeh.fighterMuzzleFlashes[i].visible = mfVis;
      }
    }
    const groundTargets = this.map?._airbaseTargets || [];

    // 1. Update Drones & Respawns
    for (const d of this.drones) {
      if (!d.alive) {
        d.respawnTimer -= dt;
        if (d.respawnTimer <= 0) {
          d.alive = true;
          d.hp = d.maxHp;
          d.mesh.visible = true;
        }
        continue;
      }
      d.angle += d.spd * dt;
      const nx = d.cx + Math.cos(d.angle) * d.rx;
      const nz = d.cz + Math.sin(d.angle) * d.rz;
      const vx = -Math.sin(d.angle) * d.rx * d.spd;
      const vz = Math.cos(d.angle) * d.rz * d.spd;
      d.pos.set(nx, d.alt + Math.sin(d.angle * 2) * 6, nz);
      d.mesh.rotation.y = Math.atan2(vx, vz);
      d.mesh.rotation.z = d.spd > 0 ? -0.22 : 0.22;
    }
    for (const gt of groundTargets) {
      if (!gt.alive) {
        gt.respawnTimer -= dt;
        if (gt.respawnTimer <= 0) {
          gt.alive = true;
          gt.hp = gt.maxHp;
          gt.mesh.visible = true;
        }
      }
    }

    // 2. Fighter Rearm & Lock-On Scanner
    if (this.cannonCooldown > 0) this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    const isFighter = Boolean(activeVeh && activeVeh.type === 'fighter');
    const onRunway = isFighter && activeVeh.group.position.x > 350 && activeVeh.group.position.x < 450 && activeVeh.group.position.z < -350 && activeVeh.group.position.z > -620 && activeVeh.group.position.y < 2.2;
    for (let k = 0; k < 6; k++) {
      if (!this.ammoLoaded[k]) {
        this.ammoCooldown[k] -= onRunway ? dt * 6.0 : dt;
        if (this.ammoCooldown[k] <= 0) {
          this.ammoLoaded[k] = true;
          this.ammoCooldown[k] = 0;
          if (isFighter && activeVeh.fighterMissiles?.[k]) activeVeh.fighterMissiles[k].visible = true;
        }
      } else if (isFighter && activeVeh.fighterMissiles?.[k] && !activeVeh.fighterMissiles[k].visible) {
        activeVeh.fighterMissiles[k].visible = true;
      }
    }

    if (isFighter && camera) {
      activeVeh.group.updateMatrixWorld(true);
      this._fwd.set(0, 0, 1).transformDirection(activeVeh.group.matrixWorld).normalize();
      let bestT = null;
      let bestScore = 999;
      const scanList = [...this.drones, ...groundTargets];
      for (const t of scanList) {
        if (!t.alive) continue;
        this._v1.subVectors(t.pos, activeVeh.group.position);
        const dist = this._v1.length();
        if (dist > 520 || dist < 12) continue;
        const dot = this._v1.divideScalar(dist).dot(this._fwd);
        if (dot > 0.82) { // ~35 deg cone
          const sc = (1 - dot) * 400 + dist * 0.25;
          if (sc < bestScore) { bestScore = sc; bestT = t; }
        }
      }
      if (bestT && bestT === this.lockTarget) {
        this.lockProgress = Math.min(1, this.lockProgress + dt * 1.15);
        this.lockState = this.lockProgress >= 1 ? 'LOCKED' : 'ACQUIRING';
      } else {
        this.lockTarget = bestT;
        this.lockProgress = bestT ? 0.15 : 0;
        this.lockState = bestT ? 'ACQUIRING' : 'NONE';
      }
      if (this.lockTarget && this.lockState !== 'NONE') {
        this.lockBeepTimer -= dt;
        if (this.lockBeepTimer <= 0) {
          this.lockBeepTimer = this.lockState === 'LOCKED' ? 0.18 : 0.45;
          this.sound?.playLockBeep?.(this.lockState === 'LOCKED');
        }
        this._v1.copy(this.lockTarget.pos).project(camera);
        this.screenLockPos.x = (this._v1.x * 0.5 + 0.5);
        this.screenLockPos.y = (-this._v1.y * 0.5 + 0.5);
        this.screenLockPos.visible = this._v1.z < 1;
      } else {
        this.screenLockPos.visible = false;
      }
    } else {
      this.lockTarget = null;
      this.lockState = 'NONE';
      this.screenLockPos.visible = false;
    }

    // 3. Update Bullets
    let bulletDirty = false;
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;
      bulletDirty = true;
      b.life -= dt;
      b.pos.addScaledVector(b.vel, dt);
      const terrainH = Math.max(0, this.map?.getMountainHeight?.(b.pos.x, b.pos.z) ?? 0);
      const groundHit = b.pos.y <= terrainH;
      if (groundHit) this._emitSparks(b.pos, 6, 26);
      let hit = b.life <= 0 || groundHit;
      if (!hit) {
        for (const t of this.drones) {
          if (t.alive && b.pos.distanceToSquared(t.pos) <= (t.radius + 1.4) * (t.radius + 1.4)) {
            this._emitSparks(b.pos, 4, 24);
            this._damageTarget(t, 22, playerPos);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const gt of groundTargets) {
          if (gt.alive && b.pos.distanceToSquared(gt.pos) <= (gt.radius + 1.2) * (gt.radius + 1.2)) {
            this._emitSparks(b.pos, 4, 24);
            this._damageTarget(gt, 25, playerPos);
            hit = true;
            break;
          }
        }
      }
      if (hit) {
        b.active = false;
        this._mtx.makeScale(0, 0, 0);
      } else {
        this._v1.copy(b.pos).add(b.vel);
        this._mtx.lookAt(b.pos, this._v1, this._v2.set(0, 1, 0));
        this._mtx.setPosition(b.pos);
      }
      this.bulletInst.setMatrixAt(i, this._mtx);
    }
    if (bulletDirty) this.bulletInst.instanceMatrix.needsUpdate = true;

    // 4. Update Missiles (0.15s drop-launch ignition delay + Damped PN homing + billowing white trail)
    for (const m of this.missiles) {
      if (!m.active) continue;
      m.life -= dt;
      if (m.igniteTimer > 0) {
        m.igniteTimer -= dt;
        m.vel.y -= 9.8 * dt;
        if (m.igniteTimer <= 0) {
          // Stage 2: Motor ignition burst + wing/camera kick
          m.flame.visible = true;
          m.glow.visible = true;
          m.flame.scale.setScalar(1.65);
          this.missileKick = Math.max(this.missileKick, 0.24);
          this._emitSmoke(m.pos, 3.2, 2.0, 0xf8fafc, 0.75);
        }
      } else {
        m.flame.visible = true;
        m.glow.visible = true;
        m.flame.scale.setScalar(0.95 + Math.random() * 0.25);
        const spd = m.vel.length();
        const nextSpd = Math.min(255, spd + 145 * dt);
        if (m.target && m.target.alive) {
          // Damped Proportional Navigation (PN) lead prediction
          this._v3.subVectors(m.target.pos, m.lastTgtPos).divideScalar(Math.max(0.005, dt));
          m.lastTgtPos.copy(m.target.pos);
          const tti = Math.min(1.6, m.pos.distanceTo(m.target.pos) / Math.max(40, nextSpd));
          this._v1.copy(m.target.pos).addScaledVector(this._v3, tti * 0.65).sub(m.pos).normalize();
          this._v2.copy(m.vel).normalize().lerp(this._v1, 1 - Math.exp(-6.2 * dt)).normalize();
          m.vel.copy(this._v2).multiplyScalar(nextSpd);
        } else {
          m.vel.normalize().multiplyScalar(nextSpd);
        }
        m.smokeTimer -= dt;
        if (m.smokeTimer <= 0) {
          m.smokeTimer = this.isLowGfx ? 0.045 : 0.020;
          this._emitSmoke(m.pos, 4.2, 2.6, 0xffffff, 0.85);
        }
      }
      const stepDist = m.vel.length() * dt;
      m.distTraveled += stepDist;
      m.pos.addScaledVector(m.vel, dt);
      m.mesh.lookAt(this._v1.copy(m.pos).add(m.vel));
      const floorH = Math.max(0, this.map?.getMountainHeight?.(m.pos.x, m.pos.z) ?? 0);
      let explode = m.life <= 0 || m.distTraveled >= 480 || m.pos.y <= floorH;
      for (const t of [...this.drones, ...groundTargets]) {
        if (t.alive && m.pos.distanceToSquared(t.pos) <= (t.radius + 3.2) * (t.radius + 3.2)) {
          this._damageTarget(t, 120, playerPos);
          explode = true;
          break;
        }
      }
      if (explode) {
        m.active = false;
        m.mesh.visible = false;
        this._spawnExplosion(m.pos, 11.5, playerPos);
      }
    }

    // 5. Update Smoke, Multi-Stage Explosions, Sparks & Scorch Decals
    for (const s of this.smokeSprites) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.sp.visible = false; continue; }
      s.sp.position.addScaledVector(s.vel, dt);
      s.sp.scale.multiplyScalar(1 + dt * 1.1);
      s.sp.material.opacity = s.baseOp * (s.life / s.maxLife);
    }
    for (const e of this.explosions) {
      if (!e.active) continue;
      e.t += dt;
      const u = e.t / e.maxT;
      if (u >= 1) {
        e.active = false;
        e.flash.visible = false;
        e.fire.visible = false;
        e.ring.visible = false;
        continue;
      }
      if (u < 0.14) {
        e.flash.visible = true;
        e.flash.scale.setScalar(e.scale * (0.6 + (u / 0.14) * 0.7));
        e.flash.material.opacity = 1 - u / 0.14;
      } else {
        e.flash.visible = false;
      }
      const fs = e.scale * (0.4 + Math.sin(u * Math.PI) * 0.92);
      e.fire.scale.setScalar(fs);
      e.fire.material.opacity = (1 - u) * 0.88;
      e.ring.scale.setScalar(e.scale * (0.5 + u * 2.4));
      e.ring.material.opacity = (1 - u) * 0.82;
    }
    let sparkDirty = false;
    for (let i = 0; i < this.sparks.length; i++) {
      const spk = this.sparks[i];
      if (!spk.active) continue;
      sparkDirty = true;
      spk.life -= dt;
      if (spk.life <= 0) {
        spk.active = false;
        this._mtx.makeScale(0, 0, 0);
      } else {
        spk.vel.y -= 28 * dt;
        spk.pos.addScaledVector(spk.vel, dt);
        this._v1.copy(spk.pos).add(spk.vel);
        this._mtx.lookAt(spk.pos, this._v1, this._v2.set(0, 1, 0));
        this._mtx.setPosition(spk.pos);
      }
      this.sparkInst.setMatrixAt(i, this._mtx);
    }
    if (sparkDirty) this.sparkInst.instanceMatrix.needsUpdate = true;

    for (const sc of this.scorchDecals) {
      if (sc.life <= 0) continue;
      sc.life -= dt;
      if (sc.life <= 0) { sc.mesh.visible = false; continue; }
      if (sc.life < 3.0) sc.mesh.material.opacity = 0.85 * (sc.life / 3.0);
    }
  }
}
