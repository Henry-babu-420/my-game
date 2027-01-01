import * as THREE from 'three';

let FIGHTER_SHARED = null;

function getFighterShared() {
  if (FIGHTER_SHARED) return FIGHTER_SHARED;

  const makeTex = (w, h, fn) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    fn(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  // Sculpted fuselage LatheGeometry (tail to sharp nose pitot)
  const fusePts = [
    new THREE.Vector2(0.42, -5.8),
    new THREE.Vector2(0.62, -4.2),
    new THREE.Vector2(0.76, -1.8),
    new THREE.Vector2(0.80, 0.4),
    new THREE.Vector2(0.66, 2.5),
    new THREE.Vector2(0.42, 4.3),
    new THREE.Vector2(0.14, 5.8),
    new THREE.Vector2(0.01, 6.45),
  ];
  const fuseGeo = new THREE.LatheGeometry(fusePts, 20);
  fuseGeo.rotateX(Math.PI / 2);
  fuseGeo.scale(1.18, 0.72, 1.0);
  fuseGeo.computeVertexNormals();

  // Swept Delta Main Wing (extruded airfoil)
  const wShape = new THREE.Shape();
  wShape.moveTo(0.6, 1.3);
  wShape.lineTo(4.75, -2.5);
  wShape.lineTo(4.75, -3.55);
  wShape.lineTo(0.7, -3.45);
  wShape.closePath();
  const wingRGeo = new THREE.ExtrudeGeometry(wShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 1 });
  wingRGeo.rotateX(-Math.PI / 2);
  wingRGeo.computeVertexNormals();
  const wingLGeo = wingRGeo.clone();
  wingLGeo.scale(-1, 1, 1);

  // Front Canards
  const cShape = new THREE.Shape();
  cShape.moveTo(0.55, 2.95);
  cShape.lineTo(1.85, 1.85);
  cShape.lineTo(1.85, 1.45);
  cShape.lineTo(0.55, 1.85);
  cShape.closePath();
  const canardRGeo = new THREE.ExtrudeGeometry(cShape, { depth: 0.06, bevelEnabled: false });
  canardRGeo.rotateX(-Math.PI / 2);
  const canardLGeo = canardRGeo.clone();
  canardLGeo.scale(-1, 1, 1);

  // Twin Canted Vertical Tail Fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(-1.85, 0);
  finShape.lineTo(-2.35, 1.65);
  finShape.lineTo(-1.45, 1.65);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  finGeo.rotateY(Math.PI / 2);
  finGeo.computeVertexNormals();

  // Camo Livery Texture
  const camoTex = makeTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#64707d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4e5966';
    for (let i = 0; i < 16; i++) {
      ctx.beginPath();
      ctx.ellipse((i * 97) % w, (i * 151) % h, 85, 45, i * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 2;
    for (let p = 64; p < w; p += 64) {
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
    }
    // IAF-style roundel
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(128, 128, 28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(128, 128, 19, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#15803d'; ctx.beginPath(); ctx.arc(128, 128, 10, 0, Math.PI * 2); ctx.fill();
  });

  const smokeTex = makeTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(241,245,249,0.85)');
    g.addColorStop(0.5, 'rgba(203,213,225,0.42)');
    g.addColorStop(1, 'rgba(203,213,225,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  const tailAccents = [0xf97316, 0x15803d, 0x1d4ed8, 0xb91c1c, 0xeab308];

  FIGHTER_SHARED = {
    fuseGeo,
    wingRGeo,
    wingLGeo,
    canardRGeo,
    canardLGeo,
    finGeo,
    hullMat: new THREE.MeshStandardMaterial({ map: camoTex, roughness: 0.52, metalness: 0.30 }),
    darkMat: new THREE.MeshStandardMaterial({ color: 0x1e252e, roughness: 0.65, metalness: 0.55 }),
    nozzleMat: new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.38, metalness: 0.82 }),
    canopyMat: new THREE.MeshStandardMaterial({ color: 0x0f2538, metalness: 0.38, roughness: 0.06, envMapIntensity: 2.0, transparent: true, opacity: 0.45, depthWrite: false }),
    hudGlassMat: new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    missileMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.25 }),
    missileTipMat: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
    abConeMat: new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    abCoreMat: new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    smokeTex,
    accentMats: tailAccents.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.48, metalness: 0.25 })),
  };
  return FIGHTER_SHARED;
}

export function buildFighterJetVisual(veh, idx = 0) {
  const s = getFighterShared();
  const root = veh.chassisVisual;
  const accentMat = s.accentMats[idx % s.accentMats.length];

  // Fuselage + Nose Pitot + Dorsal Spine + Twin Intakes + Twin Nozzles
  const fuse = new THREE.Mesh(s.fuseGeo, s.hullMat);
  fuse.position.y = 1.32;
  fuse.castShadow = true;
  fuse.receiveShadow = true;
  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.85, 6), s.nozzleMat);
  pitot.rotation.x = Math.PI / 2;
  pitot.position.set(0, 1.32, 6.80);

  const wingR = new THREE.Mesh(s.wingRGeo, s.hullMat);
  wingR.position.y = 1.24;
  wingR.castShadow = true;
  const wingL = new THREE.Mesh(s.wingLGeo, s.hullMat);
  wingL.position.y = 1.24;
  wingL.castShadow = true;

  const canR = new THREE.Mesh(s.canardRGeo, s.hullMat);
  canR.position.y = 1.36;
  const canL = new THREE.Mesh(s.canardLGeo, s.hullMat);
  canL.position.y = 1.36;

  // Twin Canted Vertical Tail Fins
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(s.finGeo, s.hullMat);
    fin.position.set(sx * 0.56, 1.62, -3.55);
    fin.rotation.z = sx * -0.24;
    const flash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.82), accentMat);
    flash.position.set(sx * 0.82, 2.75, -5.25);
    flash.rotation.z = sx * -0.24;
    // Recessed Side Air Intakes + Splitter Plates
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 2.35), s.darkMat);
    intake.position.set(sx * 0.82, 1.20, 0.85);
    // Exhaust Nozzles + Afterburner Flame Cones
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.72, 14), s.nozzleMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(sx * 0.44, 1.28, -5.95);
    // Cannon Muzzle Ports
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.38, 8), s.nozzleMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(sx * 0.85, 1.32, 2.05);
    root.add(fin, flash, intake, nozzle, muzzle);
  }

  // Afterburner Cones (Blue outer + Amber inner shock-diamond)
  veh.fighterAfterburners = [];
  for (const sx of [-0.44, 0.44]) {
    const abGrp = new THREE.Group();
    abGrp.position.set(sx, 1.28, -6.32);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.6, 10, 1, true), s.abConeMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.z = -1.3;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5, 8, 1, true), s.abCoreMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.z = -0.75;
    abGrp.add(outer, inner);
    abGrp.visible = false;
    root.add(abGrp);
    veh.fighterAfterburners.push(abGrp);
  }

  // Tinted Bubble Canopy + Ejection Seat + Emerald HUD Glass
  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 2.05, 8, 14), s.canopyMat);
  canopy.rotation.x = Math.PI / 2;
  canopy.scale.set(0.95, 0.85, 1.0);
  canopy.position.set(0, 1.82, 1.45);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.88, 0.14), s.darkMat);
  seatBack.position.set(0, 1.58, 1.05);
  seatBack.rotation.x = -0.18;
  const hudGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), s.hudGlassMat);
  hudGlass.position.set(0, 1.78, 2.25);
  hudGlass.rotation.x = -0.45;
  root.add(fuse, pitot, wingR, wingL, canR, canL, canopy, seatBack, hudGlass);

  // 6 Visible Under-Wing / Wingtip Missiles
  veh.fighterMissiles = [];
  const pylonCoords = [
    [-4.72, 1.24, -2.9], [4.72, 1.24, -2.9],
    [-3.15, 1.04, -2.2], [3.15, 1.04, -2.2],
    [-1.85, 1.04, -1.4], [1.85, 1.04, -1.4],
  ];
  const mGeo = new THREE.CylinderGeometry(0.065, 0.065, 1.85, 8);
  mGeo.rotateX(Math.PI / 2);
  const tipGeo = new THREE.ConeGeometry(0.065, 0.26, 8);
  tipGeo.rotateX(Math.PI / 2);
  for (const [mx, my, mz] of pylonCoords) {
    const mGrp = new THREE.Group();
    mGrp.position.set(mx, my, mz);
    const body = new THREE.Mesh(mGeo, s.missileMat);
    const tip = new THREE.Mesh(tipGeo, s.missileTipMat);
    tip.position.z = 1.05;
    mGrp.add(body, tip);
    root.add(mGrp);
    veh.fighterMissiles.push(mGrp);
  }

  // Retractable Landing Gear (Nose + Dual Main Rubber Tyres flush at y=0)
  const gearGrp = new THREE.Group();
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111418, roughness: 0.90 });
  const strutGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8);
  const tyreGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.20, 12);
  tyreGeo.rotateZ(Math.PI / 2);
  for (const [gx, gz] of [[0, 3.2], [-1.35, -1.2], [1.35, -1.2]]) {
    const strut = new THREE.Mesh(strutGeo, s.nozzleMat);
    strut.position.set(gx, 0.65, gz);
    const wheel = new THREE.Mesh(tyreGeo, wheelMat);
    wheel.position.set(gx, 0.28, gz);
    gearGrp.add(strut, wheel);
  }
  root.add(gearGrp);
  veh.fighterGearGrp = gearGrp;
  veh.fighterGearDeploy = 1.0;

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
    this._spawnDrones();
  }

  _initPools() {
    const sh = getFighterShared();

    // 1. Pooled Autocannon Tracer Bolts (60 InstancedMesh)
    const bulletGeo = new THREE.BoxGeometry(0.14, 0.14, 3.2);
    const bulletMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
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

    // 2. Pooled Missiles (12 meshes)
    const mGeo = new THREE.CylinderGeometry(0.08, 0.08, 2.1, 8);
    mGeo.rotateX(Math.PI / 2);
    const mFlameMat = new THREE.MeshBasicMaterial({ color: 0xf97316, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 12; i++) {
      const grp = new THREE.Group();
      const body = new THREE.Mesh(mGeo, sh.missileMat);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9, 6), mFlameMat);
      flame.rotation.x = -Math.PI / 2;
      flame.position.z = -1.35;
      grp.add(body, flame);
      grp.visible = false;
      this.scene.add(grp);
      this.missiles.push({
        active: false,
        mesh: grp,
        pos: grp.position,
        vel: new THREE.Vector3(),
        target: null,
        life: 0,
        smokeTimer: 0,
      });
    }

    // 3. Pooled Billowing White Smoke Sprites (140 sprites)
    const smokeMatBase = new THREE.SpriteMaterial({ map: sh.smokeTex, transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 140; i++) {
      const sp = new THREE.Sprite(smokeMatBase.clone());
      sp.visible = false;
      this.scene.add(sp);
      this.smokeSprites.push({ sp, life: 0, maxLife: 1.4, vel: new THREE.Vector3() });
    }

    // 4. Pooled Explosions (12 rings + fireballs, ZERO shadow lights)
    const expGeo = new THREE.SphereGeometry(1, 12, 10);
    const ringGeo = new THREE.RingGeometry(0.7, 1.0, 18);
    for (let i = 0; i < 12; i++) {
      const fire = new THREE.Mesh(expGeo, new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2;
      fire.visible = false;
      ring.visible = false;
      this.scene.add(fire, ring);
      this.explosions.push({ active: false, fire, ring, t: 0, maxT: 0.85, scale: 1.0 });
    }
  }

  _spawnDrones() {
    const droneBodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 });
    const droneGlowMat = new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff3322, emissiveIntensity: 2.2 });
    const wingGeo = new THREE.BoxGeometry(4.4, 0.10, 1.1);
    const fuseGeo = new THREE.BoxGeometry(0.65, 0.45, 3.2);
    const stripGeo = new THREE.BoxGeometry(4.5, 0.14, 0.25);

    const orbits = [
      { cx: 372, cz: -480, rx: 115, rz: 145, alt: 92, spd: 0.36, phase: 0.0 },
      { cx: 372, cz: -480, rx: 145, rz: 105, alt: 112, spd: -0.32, phase: 1.7 },
      { cx: 350, cz: -460, rx: 95, rz: 130, alt: 128, spd: 0.40, phase: 3.4 },
      { cx: 400, cz: -500, rx: 130, rz: 110, alt: 104, spd: -0.35, phase: 5.0 },
    ];
    for (let i = 0; i < orbits.length; i++) {
      const o = orbits[i];
      const grp = new THREE.Group();
      const fuse = new THREE.Mesh(fuseGeo, droneBodyMat);
      const wing = new THREE.Mesh(wingGeo, droneBodyMat);
      const glow = new THREE.Mesh(stripGeo, droneGlowMat);
      grp.add(fuse, wing, glow);
      this.scene.add(grp);
      this.drones.push({
        ...o,
        id: `TARGET DRONE ${i + 1}`,
        kind: 'air',
        mesh: grp,
        pos: grp.position,
        angle: o.phase,
        hp: 60,
        maxHp: 60,
        radius: 3.8,
        alive: true,
        respawnTimer: 0,
      });
    }
  }

  _emitSmoke(pos, scale = 1.6, maxLife = 1.3) {
    const s = this.smokeSprites[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % this.smokeSprites.length;
    s.sp.position.copy(pos);
    s.sp.scale.set(scale, scale, 1);
    s.sp.material.opacity = 0.58;
    s.sp.visible = true;
    s.life = maxLife;
    s.maxLife = maxLife;
    s.vel.set((Math.random() - 0.5) * 1.2, 0.8 + Math.random() * 0.8, (Math.random() - 0.5) * 1.2);
  }

  _spawnExplosion(pos, scale = 8.5, playerPos = null) {
    for (const e of this.explosions) {
      if (!e.active) {
        e.active = true;
        e.t = 0;
        e.maxT = 0.85;
        e.scale = scale;
        e.fire.position.copy(pos);
        e.ring.position.copy(pos);
        e.fire.visible = true;
        e.ring.visible = true;
        for (let k = 0; k < 5; k++) {
          this._v1.copy(pos).addScaledVector(this._v2.set(Math.random() - 0.5, Math.random() * 0.6, Math.random() - 0.5), scale * 0.35);
          this._emitSmoke(this._v1, scale * 0.75, 1.8);
        }
        if (this.sound && playerPos) {
          this.sound.playExplosion?.(pos.distanceTo(playerPos));
        }
        break;
      }
    }
  }

  fireCannon(veh) {
    if (!veh || veh.type !== 'fighter' || this.cannonCooldown > 0) return false;
    this.cannonCooldown = 0.085;
    veh.group.updateMatrixWorld(true);
    this._fwd.set(0, 0, 1).transformDirection(veh.group.matrixWorld).normalize();
    const side = (Math.random() > 0.5 ? 1 : -1) * 0.85;
    for (const b of this.bullets) {
      if (!b.active) {
        b.active = true;
        b.life = 1.6;
        b.pos.set(side, 1.32, 2.5).applyMatrix4(veh.group.matrixWorld);
        b.vel.copy(this._fwd).multiplyScalar(220 + Math.abs(veh.speed || 0));
        b.vel.x += (Math.random() - 0.5) * 3.5;
        b.vel.y += (Math.random() - 0.5) * 3.5;
        b.vel.z += (Math.random() - 0.5) * 3.5;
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
        m.life = 5.5;
        m.smokeTimer = 0;
        m.target = this.lockState === 'LOCKED' ? this.lockTarget : null;
        if (veh.fighterMissiles?.[slot]) {
          veh.fighterMissiles[slot].getWorldPosition(m.pos);
        } else {
          m.pos.set(0, 1.0, 1.0).applyMatrix4(veh.group.matrixWorld);
        }
        m.vel.copy(this._fwd).multiplyScalar(Math.max(115, Math.abs(veh.speed || 0) + 65));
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

  update(dt, activeVeh, camera, playerPos) {
    dt = Math.min(Math.max(0, dt || 0), 0.05);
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
      let hit = b.life <= 0 || b.pos.y <= Math.max(0, this.map?.getMountainHeight?.(b.pos.x, b.pos.z) ?? 0);
      if (!hit) {
        for (const t of this.drones) {
          if (t.alive && b.pos.distanceToSquared(t.pos) <= (t.radius + 1.4) * (t.radius + 1.4)) {
            this._damageTarget(t, 22, playerPos);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const gt of groundTargets) {
          if (gt.alive && b.pos.distanceToSquared(gt.pos) <= (gt.radius + 1.2) * (gt.radius + 1.2)) {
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

    // 4. Update Missiles
    for (const m of this.missiles) {
      if (!m.active) continue;
      m.life -= dt;
      if (m.target && m.target.alive) {
        this._v1.subVectors(m.target.pos, m.pos).normalize();
        const spd = m.vel.length();
        this._v2.copy(m.vel).normalize().lerp(this._v1, 1 - Math.exp(-5.5 * dt)).normalize();
        m.vel.copy(this._v2).multiplyScalar(Math.min(240, spd + 45 * dt));
      }
      m.pos.addScaledVector(m.vel, dt);
      m.mesh.lookAt(this._v1.copy(m.pos).add(m.vel));
      m.smokeTimer -= dt;
      if (m.smokeTimer <= 0) {
        m.smokeTimer = 0.032;
        this._emitSmoke(m.pos, 2.2, 1.35);
      }
      const floorH = Math.max(0, this.map?.getMountainHeight?.(m.pos.x, m.pos.z) ?? 0);
      let explode = m.life <= 0 || m.pos.y <= floorH;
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
        this._spawnExplosion(m.pos, 8.5, playerPos);
      }
    }

    // 5. Update Smoke & Explosions
    for (const s of this.smokeSprites) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) { s.sp.visible = false; continue; }
      s.sp.position.addScaledVector(s.vel, dt);
      s.sp.scale.multiplyScalar(1 + dt * 1.1);
      s.sp.material.opacity = 0.55 * (s.life / s.maxLife);
    }
    for (const e of this.explosions) {
      if (!e.active) continue;
      e.t += dt;
      const u = e.t / e.maxT;
      if (u >= 1) {
        e.active = false;
        e.fire.visible = false;
        e.ring.visible = false;
        continue;
      }
      const fs = e.scale * (0.4 + Math.sin(u * Math.PI) * 0.9);
      e.fire.scale.setScalar(fs);
      e.fire.material.opacity = (1 - u) * 0.9;
      e.ring.scale.setScalar(e.scale * (0.5 + u * 2.2));
      e.ring.material.opacity = (1 - u) * 0.85;
    }
  }
}
