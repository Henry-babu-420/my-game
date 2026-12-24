import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function createSoftCloudPuffTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Soft painterly cumulus multi-lobe volume (warm sunlit crown, soft cool silver-blue underside, silky feathered perimeter)
  const lobes = [
    [128, 134, 86, 'rgba(218, 229, 242, 0.55)'],
    [82, 138, 56, 'rgba(212, 224, 238, 0.48)'],
    [174, 138, 56, 'rgba(212, 224, 238, 0.48)'],
    [102, 108, 62, 'rgba(246, 250, 255, 0.72)'],
    [154, 110, 60, 'rgba(246, 250, 255, 0.72)'],
    [128, 92, 64, 'rgba(255, 254, 248, 0.86)'],
    [62, 148, 42, 'rgba(232, 240, 248, 0.36)'],
    [194, 148, 42, 'rgba(232, 240, 248, 0.36)'],
    [128, 152, 74, 'rgba(192, 208, 228, 0.44)'],
  ];
  for (const [cx, cy, r, col] of lobes) {
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, col);
    g.addColorStop(0.55, col.replace(/[\d.]+\)$/, '0.32)'));
    g.addColorStop(1, 'rgba(235, 244, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStaticEnvReflection(isNight = false) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  if (isNight) {
    g.addColorStop(0.0, '#070c16');
    g.addColorStop(0.42, '#132033');
    g.addColorStop(0.50, '#2a394e');
    g.addColorStop(0.56, '#141920');
    g.addColorStop(1.0, '#0a0d11');
  } else {
    g.addColorStop(0.0, '#1e5aa8');
    g.addColorStop(0.32, '#6ca9e0');
    g.addColorStop(0.48, '#dcebf7');
    g.addColorStop(0.52, '#626d4e');
    g.addColorStop(0.75, '#3b492e');
    g.addColorStop(1.0, '#20261b');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);
  if (!isNight) {
    const sunG = ctx.createRadialGradient(92, 18, 1, 92, 18, 16);
    sunG.addColorStop(0, 'rgba(255, 252, 232, 1.0)');
    sunG.addColorStop(0.35, 'rgba(255, 238, 190, 0.72)');
    sunG.addColorStop(1, 'rgba(255, 238, 190, 0)');
    ctx.fillStyle = sunG;
    ctx.fillRect(72, 2, 40, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBakedSkyCloudTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  for (let i = 0; i < 65; i++) {
    const cx = Math.random() * 512;
    const cy = 22 + Math.random() * 110;
    const rx = 24 + Math.random() * 44;
    const ry = 8 + Math.random() * 16;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    g.addColorStop(0.6, 'rgba(235, 242, 250, 0.16)');
    g.addColorStop(1, 'rgba(235, 242, 250, 0)');
    ctx.fillStyle = g;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class SkyWeather {
  constructor(scene) {
    this.scene = scene;
    this.dayMode = 'day';
    this.timeHours = 11.25; // Persistent GTA-style Daylight unless toggled to Night
    this.dayNumber = 5;
    this.dateBase = new Date(2024, 4, 1);
    this.daySpeed = 0; // Clock frozen: controlled by persistent Day / Night buttons
    this.streetLampMarkers = []; // { x, y, z, bulbMat }
    this.pooledLights = [];
    this._zoneLightOverride = null;
    this._cloudTimer = 0;
    this._sunDir = new THREE.Vector3();
    this._nightCol = new THREE.Color(0x0b111c);
    this._dayCol = new THREE.Color(0x6fa3d6);
    this._duskCol = new THREE.Color(0xe09667);
    this._skyCol = new THREE.Color();
    this._underwaterCol = new THREE.Color(0x0b5b8c);
    this._underwaterMode = false;

    // 1. Atmospheric Rayleigh Scattering Sky Dome + Sun Halo Corona
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x2d6cb5) },
      uHorizonColor: { value: new THREE.Color(0x9ec5e6) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, -0.32).normalize() },
      uSunGlow: { value: 1.0 },
    };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(1260, 24, 14),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTopColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uSunDir;
          uniform float uSunGlow;
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 sky = mix(uHorizonColor, uTopColor, pow(h, 0.52));
            float sunAmt = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
            float halo = pow(sunAmt, 14.0) * 0.24 * uSunGlow;
            float disc = smoothstep(0.9985, 0.9996, sunAmt) * 0.85 * uSunGlow;
            sky += vec3(1.0, 0.93, 0.76) * (halo + disc);
            gl_FragColor = vec4(sky, 1.0);
          }
        `,
      })
    );
    this.skyDome.renderOrder = -2;
    this.skyDome.userData.noSSAO = true;
    scene.add(this.skyDome);

    // 2. Fast Pre-Baked Cloud Dome
    this.cloudMat = new THREE.MeshBasicMaterial({
      map: createBakedSkyCloudTexture(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.BackSide,
    });
    this.cloudDome = new THREE.Mesh(new THREE.SphereGeometry(1180, 16, 10), this.cloudMat);
    this.cloudDome.renderOrder = -1;
    this.cloudDome.userData.noSSAO = true;
    scene.add(this.cloudDome);

    // 2b. Lightweight Static PBR Sky/Horizon Reflection Map + 3D Layered Volumetric Sky Clouds
    this.envDayTex = createStaticEnvReflection(false);
    this.envNightTex = createStaticEnvReflection(true);
    scene.environment = this.envDayTex;
    if ('environmentIntensity' in scene) scene.environmentIntensity = 0.88;

    this.cloudPuffMat = new THREE.MeshBasicMaterial({
      map: createSoftCloudPuffTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    // Crossed 3-angle soft volumetric card geometry (looks realistic from cabin window, below, AND above!)
    const cardA = new THREE.PlaneGeometry(1.0, 0.68);
    const cardB = new THREE.PlaneGeometry(1.0, 0.68);
    cardB.rotateY(Math.PI / 2.6);
    const cardC = new THREE.PlaneGeometry(0.92, 0.85);
    cardC.rotateX(-Math.PI / 2);
    const puffGeo = mergeGeometries([cardA, cardB, cardC], false);

    this.volClouds = [];
    const puffEntries = [];
    for (let c = 0; c < 34; c++) {
      const ang = (c / 34) * Math.PI * 2 + (c % 5) * 0.19;
      const rad = 180 + (c % 5) * 155;
      const cx = Math.cos(ang) * rad;
      const cz = Math.sin(ang) * rad * 0.78;
      const cy = 146 + (c % 6) * 16;
      this.volClouds.push({ cx, cy, cz, speed: 1.5 + (c % 4) * 0.45 });
      for (let p = 0; p < 3; p++) {
        puffEntries.push({
          cIdx: c,
          ox: (p - 1) * 28 + (c % 2) * 8,
          oy: p === 1 ? 6.5 : -2.2,
          oz: ((p * 11) % 14) - 6.0,
          sx: p === 1 ? 76 : 54,
          sy: p === 1 ? 42 : 30,
          sz: p === 1 ? 66 : 48,
        });
      }
    }
    this.cloudClusterData = puffEntries;
    this.cloudInst = new THREE.InstancedMesh(puffGeo, this.cloudPuffMat, puffEntries.length);
    this.cloudInst.userData.noSSAO = true;
    this._cloudDummy = new THREE.Object3D();
    scene.add(this.cloudInst);

    // 3. Fast 3-Light PBR Rig (Zero PMREM cubemap overhead on 500+ meshes!)
    this.hemiLight = new THREE.HemisphereLight(0xd9ecff, 0x5c5b4f, 1.05);
    scene.add(this.hemiLight);

    this.fillLight = new THREE.DirectionalLight(0xaac8eb, 0.42);
    this.fillLight.position.set(-90, 55, 110);
    scene.add(this.fillLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3de, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 215;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.03;
    this.sunLight.shadow.radius = 2.4;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Pool just 2 nearby Street PointLights (prevents 20-light shader recompilation!)
    for (let i = 0; i < 2; i++) {
      const pt = new THREE.PointLight(0xffcf87, 1.35, 36, 1.6);
      pt.visible = false;
      scene.add(pt);
      this.pooledLights.push(pt);
    }

    // Visual Sun & Moon Spheres (self-emissive PBR materials for HDR bloom)
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(12, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xffe8ad,
        emissive: 0xffd27d,
        emissiveIntensity: 1.85,
        roughness: 0.9,
      })
    );
    this.sunMesh.userData.noSSAO = true;
    scene.add(this.sunMesh);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(9, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xdce4f0,
        emissive: 0xaec4e8,
        emissiveIntensity: 1.15,
        roughness: 0.9,
      })
    );
    this.moonMesh.userData.noSSAO = true;
    scene.add(this.moonMesh);

    // Starfield
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 300; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 1120;
      starPos.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) + 20,
        r * Math.sin(phi) * Math.sin(theta)
      );
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xe6edf7, size: 3.4, transparent: true, opacity: 0 });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    this.fog = new THREE.FogExp2(0x98bad6, 0.00058);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0x98bad6);
  }

  registerStreetLight(x, y, z, bulbMat) {
    this.streetLampMarkers.push({ x, y, z, bulbMat });
  }

  setZoneLights(specs = null) {
    this._zoneLightOverride = Array.isArray(specs) && specs.length ? specs : null;
  }

  setTime(hours, dayNumber = this.dayNumber) {
    this.timeHours = ((hours % 24) + 24) % 24;
    this.dayNumber = dayNumber;
  }

  getFormattedDate() {
    const dt = new Date(this.dateBase);
    dt.setDate(this.dateBase.getDate() + (this.dayNumber - 1));
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  getFormattedTime() {
    const hh = Math.floor(this.timeHours);
    const mm = Math.floor((this.timeHours - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  setDayNight(mode) {
    this.dayMode = mode === 'night' ? 'night' : 'day';
    this.timeHours = this.dayMode === 'night' ? 22.5 : 11.25;
    return this.dayMode;
  }

  getDayNight() {
    return this.isNight() ? 'night' : 'day';
  }

  isNight() {
    return this.timeHours >= 19.5 || this.timeHours < 5.5;
  }

  update(dt, playerPos, underwater = false) {
    this._underwaterMode = !!underwater;
    if (this.daySpeed > 0) {
      this.timeHours += dt * this.daySpeed;
      if (this.timeHours >= 24) {
        this.timeHours -= 24;
        this.dayNumber += 1;
      }
    }

    const sunAngle = ((this.timeHours - 6) / 24) * Math.PI * 2;
    this._sunDir.set(Math.cos(sunAngle), Math.sin(sunAngle), -0.32).normalize();

    const sunElev = this._sunDir.y;
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.12) / 0.45, 0, 1);
    const goldenFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.08) * 5, 0, 1);

    const ax = playerPos ? playerPos.x : 0;
    const az = playerPos ? playerPos.z : 0;

    this.skyDome.position.set(ax, 0, az);
    this.cloudDome.position.set(ax, 0, az);
    this.cloudDome.rotation.y += dt * 0.004;

    if (this.cloudInst) {
      this.cloudInst.visible = !this._underwaterMode;
      this.cloudPuffMat.opacity = 0.25 + dayFactor * 0.62;
      this.cloudPuffMat.color.setHex(0x283548).lerp(new THREE.Color(0xffffff), dayFactor).lerp(new THREE.Color(0xffbfa0), goldenFactor * 0.45);
      for (const cl of this.volClouds) {
        cl.cx += cl.speed * dt;
        if (cl.cx > 950) cl.cx = -950;
      }
      this._cloudTimer += dt;
      if (this._cloudTimer >= 0.05 || dt === 0) {
        this._cloudTimer = 0;
        for (let i = 0; i < this.cloudClusterData.length; i++) {
          const pd = this.cloudClusterData[i];
          const cl = this.volClouds[pd.cIdx];
          this._cloudDummy.position.set(cl.cx + pd.ox, cl.cy + pd.oy, cl.cz + pd.oz);
          this._cloudDummy.scale.set(pd.sx, pd.sy, pd.sz);
          this._cloudDummy.updateMatrix();
          this.cloudInst.setMatrixAt(i, this._cloudDummy.matrix);
        }
        this.cloudInst.instanceMatrix.needsUpdate = true;
      }
    }

    const nightModeNow = this.isNight();
    if (this.scene.environment !== (nightModeNow ? this.envNightTex : this.envDayTex)) {
      this.scene.environment = nightModeNow ? this.envNightTex : this.envDayTex;
    }
    if ('environmentIntensity' in this.scene) {
      this.scene.environmentIntensity = this._underwaterMode ? 0.25 : nightModeNow ? 0.42 : 0.88;
    }

    const snapX = Math.round(ax * 2) * 0.5;
    const snapZ = Math.round(az * 2) * 0.5;
    this.sunLight.target.position.set(snapX, 0, snapZ);
    if (sunElev > -0.05) {
      this.sunLight.position.set(snapX + this._sunDir.x * 130, this._sunDir.y * 130, snapZ + this._sunDir.z * 130);
      this.sunLight.intensity = 0.52 + dayFactor * 1.9;
    } else {
      this.sunLight.position.set(snapX - this._sunDir.x * 130, -this._sunDir.y * 130, snapZ - this._sunDir.z * 130);
      this.sunLight.intensity = 0.4;
    }

    this.sunMesh.position.set(ax + this._sunDir.x * 1020, this._sunDir.y * 1020, az + this._sunDir.z * 1020);
    this.sunMesh.visible = sunElev > -0.15;
    this.moonMesh.position.set(ax - this._sunDir.x * 980, -this._sunDir.y * 980, az - this._sunDir.z * 980);
    this.moonMesh.visible = sunElev < 0.15;

    this._skyCol.copy(this._nightCol).lerp(this._dayCol, dayFactor);
    this._skyCol.lerp(this._duskCol, goldenFactor * 0.62);

    this.skyUniforms.uHorizonColor.value.copy(this._skyCol).lerp(new THREE.Color(0xcde2f5), dayFactor * 0.4);
    this.skyUniforms.uTopColor.value.setHex(0x070c14).lerp(new THREE.Color(0x2d6cb5), dayFactor);
    this.skyUniforms.uTopColor.value.lerp(new THREE.Color(0x8c5646), goldenFactor * 0.4);
    this.skyUniforms.uSunDir.value.copy(this._sunDir);
    this.skyUniforms.uSunGlow.value = this._underwaterMode ? 0.0 : dayFactor;

    this.cloudMat.opacity = 0.18 + dayFactor * 0.55;
    this.cloudMat.color.setHex(0xffffff).lerp(new THREE.Color(0xffb88c), goldenFactor * 0.6);
    if (dayFactor < 0.15) this.cloudMat.color.setHex(0x2b3648);

    if (this._underwaterMode) {
      this.scene.background.copy(this._underwaterCol);
      this.fog.color.copy(this._underwaterCol);
      this.fog.density = 0.0125;
      this.cloudMat.opacity = 0.0;
    } else {
      this.scene.background.copy(this._skyCol);
      this.fog.color.copy(this.skyUniforms.uHorizonColor.value);
      this.fog.density = 0.00062 + (1 - dayFactor) * 0.00055 + goldenFactor * 0.0002;
    }

    this.sunLight.color.setHex(0xfff6e5).lerp(new THREE.Color(0xffa76b), goldenFactor * 0.62);
    if (sunElev <= -0.05) this.sunLight.color.setHex(0x93b1de);

    this.hemiLight.intensity = 0.44 + dayFactor * 0.72;
    this.hemiLight.color.copy(this._skyCol).lerp(new THREE.Color(0xffffff), 0.35);
    this.fillLight.intensity = 0.18 + dayFactor * 0.36;

    this.starMat.opacity = THREE.MathUtils.clamp((0.22 - dayFactor) * 3.8, 0, 0.92);
    this.stars.position.set(ax, 0, az);

    // Pool ONLY 2 global PointLights cleanly between nearby Zone interiors (DJ Club / Ram Mandir) or Night Streetlights!
    const nightOn = this.isNight();
    if (this._zoneLightOverride) {
      for (let i = 0; i < this.pooledLights.length; i++) {
        const pl = this.pooledLights[i];
        const spec = this._zoneLightOverride[i];
        if (spec) {
          pl.visible = true;
          pl.position.set(spec.x, spec.y, spec.z);
          pl.color.setHex(spec.color);
          pl.intensity = spec.intensity;
          pl.distance = spec.distance || 48;
          pl.decay = spec.decay || 1.4;
        } else {
          pl.visible = false;
        }
      }
      for (const sl of this.streetLampMarkers) sl.bulbMat.emissiveIntensity = nightOn ? 2.2 : 0;
    } else if (!nightOn) {
      for (const pl of this.pooledLights) pl.visible = false;
      for (const sl of this.streetLampMarkers) sl.bulbMat.emissiveIntensity = 0;
    } else {
      let best1 = null;
      let best2 = null;
      let d1 = 60 * 60;
      let d2 = 60 * 60;
      for (const sl of this.streetLampMarkers) {
        sl.bulbMat.emissiveIntensity = 2.2;
        const dSq = (sl.x - ax) ** 2 + (sl.z - az) ** 2;
        if (dSq < d1) {
          d2 = d1; best2 = best1;
          d1 = dSq; best1 = sl;
        } else if (dSq < d2) {
          d2 = dSq; best2 = sl;
        }
      }
      this.pooledLights[0].color.setHex(0xffcf87);
      this.pooledLights[0].intensity = 1.35;
      this.pooledLights[0].distance = 36;
      this.pooledLights[0].visible = !!best1;
      if (best1) this.pooledLights[0].position.set(best1.x, best1.y, best1.z);
      this.pooledLights[1].color.setHex(0xffcf87);
      this.pooledLights[1].intensity = 1.35;
      this.pooledLights[1].distance = 36;
      this.pooledLights[1].visible = !!best2;
      if (best2) this.pooledLights[1].position.set(best2.x, best2.y, best2.z);
    }
  }
}
