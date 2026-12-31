import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function createSoftCloudPuffTexture() {
  const size = 256;
  const d = new Uint8Array(size * size * 4);

  // Deterministic multi-octave FBM noise for ragged, organic cumulus puffs (zero cartoon ovals!)
  const hash = (ix, iy) => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const vnoise = (x, y) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy);
    const b = hash(ix + 1, iy);
    const c0 = hash(ix, iy + 1);
    const e = hash(ix + 1, iy + 1);
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c0 * (1 - ux) + e * ux) * uy;
  };
  const fbm = (x, y) => {
    let val = 0;
    let amp = 0.5;
    let px = x;
    let py = y;
    for (let o = 0; o < 4; o++) {
      val += amp * vnoise(px, py);
      px = px * 2.07 + 11.3;
      py = py * 2.03 + 5.7;
      amp *= 0.5;
    }
    return val;
  };

  for (let py = 0; py < size; py++) {
    // v=1 is top of card in UV space (flipY=false on DataTexture -> row 0 is bottom)
    const vFromTop = 1 - py / (size - 1);
    const ny = (vFromTop - 0.54) * 2.25;
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const nx = (u - 0.5) * 2.05;
      const radial = Math.hypot(nx * 0.92, ny * (ny > 0 ? 1.32 : 0.95));
      const n = fbm(u * 5.6 + 2.1, vFromTop * 5.6 + 4.3);
      const density = THREE.MathUtils.clamp((1.0 - radial * 0.95 + (n - 0.48) * 0.72), 0, 1);
      const alpha = Math.pow(THREE.MathUtils.smoothstep(density, 0.14, 0.78), 1.35);

      const topLit = THREE.MathUtils.clamp(0.45 + (0.62 - vFromTop) * 0.85 + (n - 0.5) * 0.25, 0, 1);
      const idx = (py * size + px) * 4;
      d[idx] = Math.round(188 + topLit * 67);
      d[idx + 1] = Math.round(202 + topLit * 51);
      d[idx + 2] = Math.round(220 + topLit * 31);
      d[idx + 3] = Math.round(alpha * 255);
    }
  }
  const tex = new THREE.DataTexture(d, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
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

export class SkyWeather {
  constructor(scene) {
    this.scene = scene;
    this.dayMode = 'day';
    this.timeHours = 9.15; // Rich directional GTA-style Morning Daylight (~38 deg solar elevation)
    this.dayNumber = 5;
    this.dateBase = new Date(2024, 4, 1);
    this.daySpeed = 0; // Clock frozen: controlled by persistent Day / Night buttons
    this.streetLampMarkers = []; // { x, y, z, bulbMat }
    this.pooledLights = [];
    this._zoneLightOverride = null;
    this.externalEnvManaged = false;
    this._cloudTimer = 0;
    this._elapsedSky = 0;
    this._sunDir = new THREE.Vector3();
    this._moonDir = new THREE.Vector3();
    this._lightRight = new THREE.Vector3();
    this._lightUp = new THREE.Vector3();
    this._worldUp = new THREE.Vector3(0, 1, 0);
    this._nightCol = new THREE.Color(0x0b1526);
    this._dayCol = new THREE.Color(0x82bfff);
    this._duskCol = new THREE.Color(0xe6a172);
    this._skyCol = new THREE.Color();
    this._horizonCol = new THREE.Color(0x98cef8);
    this._underwaterCol = new THREE.Color(0x0b5b8c);
    this._tmpColA = new THREE.Color();
    this._tmpColB = new THREE.Color();
    this._underwaterMode = false;

    // 1. Unified Single-Pass Atmospheric Sky + Layered Volumetric Procedural Cloud Shader (Zero Overdraw!)
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x1055c0) },
      uMidColor: { value: new THREE.Color(0x3b96ed) },
      uHorizonColor: { value: new THREE.Color(0x98cef8) },
      uCloudLightColor: { value: new THREE.Color(0xfffaf0) },
      uCloudShadowColor: { value: new THREE.Color(0x6e88ab) },
      uSunDir: { value: new THREE.Vector3(0.692, 0.614, -0.408).normalize() },
      uMoonDir: { value: new THREE.Vector3(-0.692, -0.614, 0.408).normalize() },
      uTime: { value: 0.0 },
      uSunGlow: { value: 1.0 },
      uDayFactor: { value: 1.0 },
      uGoldenFactor: { value: 0.0 },
      uCloudVisibility: { value: 1.0 },
      uUnderwater: { value: 0.0 },
    };
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(1280, 48, 24),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        vertexShader: /* glsl */`
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */`
          uniform vec3 uTopColor;
          uniform vec3 uMidColor;
          uniform vec3 uHorizonColor;
          uniform vec3 uCloudLightColor;
          uniform vec3 uCloudShadowColor;
          uniform vec3 uSunDir;
          uniform vec3 uMoonDir;
          uniform float uTime;
          uniform float uSunGlow;
          uniform float uDayFactor;
          uniform float uGoldenFactor;
          uniform float uCloudVisibility;
          uniform float uUnderwater;
          varying vec3 vDir;

          // Zero-sin() multiply-fract 2D hash & FBM for high-FPS procedural clouds on integrated GPUs
          float hash21(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }

          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }

          float fbm3(vec2 p) {
            float v = 0.0;
            float a = 0.52;
            mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
            for (int i = 0; i < 3; i++) {
              v += a * vnoise(p);
              p = rot * p * 2.07 + vec2(11.3, 7.9);
              a *= 0.48;
            }
            return v;
          }

          float fbm2(vec2 p) {
            float v = 0.62 * vnoise(p);
            p = mat2(0.80, 0.60, -0.60, 0.80) * p * 2.15 + vec2(7.1, 13.7);
            return v + 0.38 * vnoise(p);
          }

          void main() {
            vec3 d = normalize(vDir);
            float elev = clamp(d.y, 0.0, 1.0);

            // Rayleigh spectral air-mass gradient blending rich azure zenith -> horizon haze (= FogExp2 color)
            float scatterAir = pow(max(1.0 - elev, 0.0001), 3.85);
            vec3 rayleigh = mix(uTopColor, uMidColor, pow(max(1.0 - elev, 0.0001), 1.25));
            vec3 sky = mix(rayleigh, uHorizonColor, scatterAir);

            float aboveHoriz = smoothstep(-0.045, 0.095, d.y);
            vec3 sDir = normalize(uSunDir);
            float mu = max(dot(d, sDir), 0.0001);

            // Forward Henyey-Greenstein Mie haze around solar azimuth
            float g = 0.58;
            float g2 = g * g;
            float miePhase = (1.0 - g2) / max(pow(max(1.0 + g2 - 2.0 * g * mu, 0.0001), 1.5), 0.001);
            float mieHaze = (miePhase * 0.055 + pow(mu, 6.0) * 0.13) * uSunGlow * (0.30 + 0.70 * (1.0 - elev));
            vec3 warmSolarTint = mix(vec3(1.0, 0.90, 0.72), vec3(1.0, 0.66, 0.38), uGoldenFactor);
            sky += warmSolarTint * mieHaze * aboveHoriz;

            // Bright limb-darkened warm HDR sun disk + aureole corona
            float aureole = pow(mu, 72.0) * 0.45 * uSunGlow;
            float sunLimb = smoothstep(0.99875, 0.99945, mu);
            float sunCore = smoothstep(0.99925, 0.99978, mu);
            sky += vec3(1.0, 0.87, 0.62) * aureole * aboveHoriz;
            sky += (vec3(2.3, 1.82, 1.18) * sunLimb + vec3(1.5, 1.42, 1.22) * sunCore) * uSunGlow * aboveHoriz;

            // Night atmospheric silver moon glow + disc
            float moonMu = max(dot(d, normalize(uMoonDir)), 0.0001);
            float moonGlow = pow(moonMu, 44.0) * 0.22 * (1.0 - uDayFactor);
            float moonDisc = smoothstep(0.99918, 0.99962, moonMu) * (1.0 - uDayFactor);
            sky += (vec3(0.68, 0.80, 1.0) * moonGlow + vec3(1.42, 1.55, 1.80) * moonDisc) * aboveHoriz;

            // Soft Layered Volumetric-Style Procedural Clouds (merged in-pass for 0% overdraw!)
            if (d.y > 0.02 && uCloudVisibility > 0.01 && uUnderwater < 0.5) {
              float projY = max(d.y, 0.045) + 0.055;
              vec2 proj = d.xz / projY;

              // High airy cirrus wisps
              vec2 cirrusUv = proj * vec2(0.46, 0.96) + vec2(uTime * 0.0045, uTime * 0.0018);
              float cirrusA = smoothstep(0.62, 0.88, fbm2(cirrusUv * 1.4)) * 0.22;

              // Warped cumulus deck with conditional Beer-Lambert directional self-shadowing
              float wNoise = fbm2(proj * 0.56 + vec2(uTime * 0.0035, 1.7));
              vec2 cumUv = proj * 0.72 + vec2(wNoise - 0.5, (0.5 - wNoise) * 0.6) * 0.34 + vec2(uTime * 0.008, uTime * 0.003);
              float cumN = fbm3(cumUv);
              float cumDensity = smoothstep(0.50, 0.83, cumN);

              vec3 cloudCol = mix(uCloudShadowColor, uCloudLightColor, 0.84);
              if (cumDensity > 0.01) {
                vec2 sunHoriz = normalize(sDir.xz + vec2(0.0001));
                float shadowSample = fbm2(cumUv + sunHoriz * 0.13);
                float opticalDepth = clamp((shadowSample - 0.44) * 2.8, 0.0, 2.0);
                float sunLit = mix(0.32, 1.0, exp(-opticalDepth));
                float silver = pow(mu, 6.0) * (1.0 - cumDensity * 0.55) * 0.55 * uDayFactor;
                vec3 cumCol = mix(uCloudShadowColor, uCloudLightColor, sunLit) + uCloudLightColor * silver;
                cloudCol = mix(cloudCol, cumCol, smoothstep(0.0, 0.55, cumDensity));
              }

              float cloudAlpha = clamp(cumDensity * 0.86 + cirrusA * (1.0 - cumDensity * 0.72), 0.0, 0.88);
              cloudCol = mix(uHorizonColor, cloudCol, smoothstep(0.04, 0.30, d.y));
              cloudAlpha *= smoothstep(0.025, 0.22, d.y) * uCloudVisibility;
              sky = mix(sky, cloudCol, cloudAlpha);
            }

            sky = mix(sky, uHorizonColor, (1.0 - aboveHoriz) * 0.99);
            if (uUnderwater > 0.5) {
              sky = mix(uHorizonColor * 0.72, uHorizonColor, 1.0 - elev * 0.4);
            }

            gl_FragColor = vec4(sky, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      })
    );
    this.skyDome.renderOrder = -2;
    this.skyDome.frustumCulled = false;
    this.skyDome.userData.noSSAO = true;
    scene.add(this.skyDome);

    // Compatibility handle (clouds merged into unified single-pass skyDome shader above!)
    this.cloudUniforms = this.skyUniforms;
    this.cloudMat = this.skyDome.material;
    this.cloudDome = { visible: true, position: new THREE.Vector3(), userData: {} };

    // 2b. Lightweight Fallback Env Reflection Map + High-Altitude 3D Fly-Through Volumetric Cloud Puffs
    this.envDayTex = createStaticEnvReflection(false);
    this.envNightTex = createStaticEnvReflection(true);
    scene.environment = this.envDayTex;
    if ('environmentIntensity' in scene) scene.environmentIntensity = 0.86;

    this.cloudPuffMat = new THREE.MeshBasicMaterial({
      map: createSoftCloudPuffTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
    });
    const cardA = new THREE.PlaneGeometry(1.0, 0.62);
    const cardB = new THREE.PlaneGeometry(1.0, 0.62);
    cardB.rotateY(Math.PI / 2.4);
    const cardC = new THREE.PlaneGeometry(0.92, 0.82);
    cardC.rotateX(-Math.PI / 2);
    const puffGeo = mergeGeometries([cardA, cardB, cardC], false);

    this.volClouds = [];
    const puffEntries = [];
    for (let c = 0; c < 28; c++) {
      const ang = (c / 28) * Math.PI * 2 + (c % 5) * 0.21;
      const rad = 210 + (c % 5) * 165;
      const cx = Math.cos(ang) * rad;
      const cz = Math.sin(ang) * rad * 0.82;
      const cy = 225 + (c % 6) * 18;
      this.volClouds.push({ cx, cy, cz, speed: 1.4 + (c % 4) * 0.4 });
      for (let p = 0; p < 3; p++) {
        puffEntries.push({
          cIdx: c,
          ox: (p - 1) * 34 + (c % 2) * 9,
          oy: p === 1 ? 7.5 : -2.5,
          oz: ((p * 11) % 14) - 6.0,
          sx: p === 1 ? 86 : 62,
          sy: p === 1 ? 44 : 32,
          sz: p === 1 ? 74 : 52,
        });
      }
    }
    this.cloudClusterData = puffEntries;
    this.cloudInst = new THREE.InstancedMesh(puffGeo, this.cloudPuffMat, puffEntries.length);
    this.cloudInst.userData.noSSAO = true;
    this._cloudDummy = new THREE.Object3D();
    scene.add(this.cloudInst);

    this.disablePointLights = false;
    this.maxPointLights = 1;
    this.waterQuality = 0.5;
    this.fogQualityMul = 1.0;
    // 3. Physically Balanced Key/Sky/Bounce PBR Light Rig
    // Cool Azure Sky Hemisphere (cool blue-tinted shadows) vs Natural Earth Bounce
    this.hemiLight = new THREE.HemisphereLight(0x68aeff, 0x4a4e3d, 0.86);
    scene.add(this.hemiLight);

    // Warm Golden-White Key Sunlight with Tightened Light-Space-Snapped PCFSoftShadowMap
    this.sunLight = new THREE.DirectionalLight(0xffefd2, 2.65);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 26;
    this.sunLight.shadow.camera.far = 148;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00018;
    this.sunLight.shadow.normalBias = 0.013;
    this.sunLight.shadow.radius = 1.85;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Pool just 2 nearby Street PointLights (prevents multi-light shader recompilation!)
    for (let i = 0; i < 2; i++) {
      const pt = new THREE.PointLight(0xffcf87, 1.35, 36, 1.6);
      pt.visible = false;
      scene.add(pt);
      this.pooledLights.push(pt);
    }

    // Smooth Shader handles visual Sun/Moon discs seamlessly (meshes kept hidden to prevent faceted sphere silhouettes)
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(12, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xffe8ad, emissive: 0xffd27d, emissiveIntensity: 1.85, roughness: 0.9 })
    );
    this.sunMesh.visible = false;
    this.sunMesh.userData.noSSAO = true;
    scene.add(this.sunMesh);

    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(9, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xdce4f0, emissive: 0xaec4e8, emissiveIntensity: 1.15, roughness: 0.9 })
    );
    this.moonMesh.visible = false;
    this.moonMesh.userData.noSSAO = true;
    scene.add(this.moonMesh);

    // Crisp Starfield
    const starGeo = new THREE.BufferGeometry();
    const starPos = [];
    for (let i = 0; i < 320; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 1160;
      starPos.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi) + 20,
        r * Math.sin(phi) * Math.sin(theta)
      );
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({ color: 0xe6edf7, size: 3.2, transparent: true, opacity: 0 });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    // Distance-Matched Exponential Horizon Fog blending distant hills into sky
    this.fog = new THREE.FogExp2(0xb8d6f0, 0.00125);
    scene.fog = this.fog;
    scene.background = new THREE.Color(0xb8d6f0);
  }

  registerStreetLight(x, y, z, bulbMat) {
    if (bulbMat?.userData) bulbMat.userData.dynamic = true;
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
    this.timeHours = this.dayMode === 'night' ? 22.5 : 9.15;
    return this.dayMode;
  }

  getDayNight() {
    return this.isNight() ? 'night' : 'day';
  }

  isNight() {
    return this.timeHours >= 19.5 || this.timeHours < 5.5;
  }

  update(dt, playerPos, underwater = false, shadowOffset = null) {
    this._underwaterMode = !!underwater;
    this._elapsedSky += dt;
    if (this.daySpeed > 0) {
      this.timeHours += dt * this.daySpeed;
      if (this.timeHours >= 24) {
        this.timeHours -= 24;
        this.dayNumber += 1;
      }
    }

    const sunAngle = ((this.timeHours - 6) / 24) * Math.PI * 2;
    this._sunDir.set(Math.cos(sunAngle), Math.sin(sunAngle) * 0.82, -0.40).normalize();
    this._moonDir.copy(this._sunDir).negate();

    const sunElev = this._sunDir.y;
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.10) / 0.44, 0, 1);
    const goldenFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.10) * 4.8, 0, 1) * dayFactor;

    const ax = playerPos ? playerPos.x : 0;
    const ay = playerPos ? playerPos.y : 0;
    const az = playerPos ? playerPos.z : 0;

    this.skyDome.position.set(ax, 0, az);

    if (this.cloudInst) {
      const showVolCards = !this._underwaterMode && !this._cloudHiddenOutdoor && this.cloudDome.visible && ay > 85;
      this.cloudInst.visible = showVolCards;
      if (showVolCards) {
        this.cloudPuffMat.opacity = (0.14 + dayFactor * 0.30);
        this.cloudPuffMat.color.setHex(0x283a56)
          .lerp(this._tmpColA.setHex(0xf7fbff), dayFactor)
          .lerp(this._tmpColB.setHex(0xffbfa0), goldenFactor * 0.45);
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
    }

    const nightModeNow = this.isNight();
    if (!this.externalEnvManaged) {
      if (this.scene.environment !== (nightModeNow ? this.envNightTex : this.envDayTex)) {
        this.scene.environment = nightModeNow ? this.envNightTex : this.envDayTex;
      }
      if ('environmentIntensity' in this.scene) {
        this.scene.environmentIntensity = this._underwaterMode ? 0.32 : nightModeNow ? 0.48 : 0.86;
      }
    }

    // Light-Space Texel-Snapped Cascade Anchor (eliminates shadow edge crawling while preserving 4.5cm/texel crispness!)
    const lightDir = sunElev > -0.05 ? this._sunDir : this._moonDir;
    const focusX = ax + (shadowOffset ? shadowOffset.x : 0);
    const focusY = Math.max(0, ay);
    const focusZ = az + (shadowOffset ? shadowOffset.z : 0);

    this._lightRight.crossVectors(this._worldUp, lightDir);
    if (this._lightRight.lengthSq() < 0.001) this._lightRight.set(1, 0, 0);
    this._lightRight.normalize();
    this._lightUp.crossVectors(lightDir, this._lightRight).normalize();

    const frustumHalf = Math.abs(this.sunLight.shadow.camera.right) || 75;
    const mapSize = this.sunLight.shadow.mapSize.x || 2048;
    const texelSize = (2 * frustumHalf) / mapSize;
    const rx = Math.round((focusX * this._lightRight.x + focusY * this._lightRight.y + focusZ * this._lightRight.z) / texelSize) * texelSize;
    const ry = Math.round((focusX * this._lightUp.x + focusY * this._lightUp.y + focusZ * this._lightUp.z) / texelSize) * texelSize;
    const rz = Math.round((focusX * lightDir.x + focusY * lightDir.y + focusZ * lightDir.z) / texelSize) * texelSize;

    const snapX = this._lightRight.x * rx + this._lightUp.x * ry + lightDir.x * rz;
    const snapY = this._lightRight.y * rx + this._lightUp.y * ry + lightDir.y * rz;
    const snapZ = this._lightRight.z * rx + this._lightUp.z * ry + lightDir.z * rz;

    this.sunLight.target.position.set(snapX, snapY, snapZ);
    this.sunLight.target.updateMatrixWorld();
    const sunDist = 118;
    this.sunLight.position.set(snapX + lightDir.x * sunDist, snapY + lightDir.y * sunDist, snapZ + lightDir.z * sunDist);
    this.sunLight.intensity = sunElev > -0.05 ? (0.48 + dayFactor * 2.18) : 0.62;

    this.sunMesh.position.set(ax + this._sunDir.x * 1020, this._sunDir.y * 1020, az + this._sunDir.z * 1020);
    this.moonMesh.position.set(ax + this._moonDir.x * 980, this._moonDir.y * 980, az + this._moonDir.z * 980);

    // Distance-matched Coastal Horizon & Sky Spectral Palette (soft blue aerial perspective haze!)
    this._skyCol.copy(this._nightCol).lerp(this._dayCol, dayFactor);
    this._skyCol.lerp(this._duskCol, goldenFactor * 0.56);
    this._horizonCol.copy(this._skyCol).lerp(this._tmpColA.setHex(0x9fd3ff), dayFactor * 0.52);
    if (goldenFactor > 0.05) this._horizonCol.lerp(this._tmpColA.setHex(0xebb585), goldenFactor * 0.52);

    this.skyUniforms.uHorizonColor.value.copy(this._horizonCol);
    this.skyUniforms.uMidColor.value.setHex(0x162440).lerp(this._tmpColA.setHex(0x3b96ed), dayFactor).lerp(this._tmpColB.setHex(0xb67a6a), goldenFactor * 0.45);
    this.skyUniforms.uTopColor.value.setHex(0x050a16).lerp(this._tmpColA.setHex(0x1055c0), dayFactor).lerp(this._tmpColB.setHex(0x6b4550), goldenFactor * 0.38);
    this.skyUniforms.uSunDir.value.copy(this._sunDir);
    this.skyUniforms.uMoonDir.value.copy(this._moonDir);
    this.skyUniforms.uTime.value = this._elapsedSky;
    this.skyUniforms.uSunGlow.value = this._underwaterMode ? 0.0 : dayFactor;
    this.skyUniforms.uDayFactor.value = dayFactor;
    this.skyUniforms.uGoldenFactor.value = goldenFactor;
    this.skyUniforms.uCloudLightColor.value.setHex(0x526b94).lerp(this._tmpColA.setHex(0xfff9ee), dayFactor).lerp(this._tmpColB.setHex(0xffbe8a), goldenFactor * 0.65);
    this.skyUniforms.uCloudShadowColor.value.setHex(0x172338).lerp(this._tmpColA.setHex(0x6e88ab), dayFactor).lerp(this._tmpColB.setHex(0x8a646e), goldenFactor * 0.45);
    this.skyUniforms.uCloudVisibility.value = (!this._underwaterMode && !this._cloudHiddenOutdoor && this.cloudDome.visible) ? 1.0 : 0.0;
    this.skyUniforms.uUnderwater.value = this._underwaterMode ? 1.0 : 0.0;

    if (this._underwaterMode) {
      this.scene.background.copy(this._underwaterCol);
      this.fog.color.copy(this._underwaterCol);
      this.fog.density = 0.0125;
      this.skyUniforms.uHorizonColor.value.copy(this._underwaterCol);
    } else {
      // Crisp valley depth haze: sunlit aerial blue-mist by day, warm amber dusk, cool deep indigo night
      this._horizonCol.lerp(this._tmpColA.setHex(0xb8cbe0), dayFactor * 0.14);
      this.scene.background.copy(this._horizonCol);
      this.fog.color.copy(this._horizonCol);
      const baseFog = 0.00108 + (1 - dayFactor) * 0.00034 + goldenFactor * 0.00032;
      this.fog.density = baseFog * (this.fogQualityMul || 1.0);
    }

    // Warm Golden-White Key Sunlight vs Cool Blue-Tinted Sky Hemisphere Shadows
    if (sunElev > -0.05) {
      this.sunLight.color.setHex(0xfff1d6).lerp(this._tmpColA.setHex(0xff9f5c), goldenFactor * 0.65);
    } else {
      this.sunLight.color.setHex(0x89b2ed);
    }

    this.hemiLight.intensity = 0.50 + dayFactor * 0.42;
    this.hemiLight.color.setHex(0x233b68).lerp(this._tmpColA.setHex(0x76c2ff), dayFactor).lerp(this._tmpColB.setHex(0xaec8e8), goldenFactor * 0.25);
    this.hemiLight.groundColor.setHex(0x1b1a18).lerp(this._tmpColA.setHex(0x525a46), dayFactor);

    this.starMat.opacity = THREE.MathUtils.clamp((0.24 - dayFactor) * 3.8, 0, 0.92);
    this.stars.position.set(ax, 0, az);

    // Pool ONLY 2 global PointLights cleanly between nearby Zone interiors (DJ Club / Ram Mandir) or Night Streetlights!
    const nightOn = this.isNight();
    const activePoolCount = (this.disablePointLights || this.maxPointLights <= 0) ? 0 : Math.min(this.pooledLights.length, this.maxPointLights);
    if (activePoolCount <= 0) {
      for (const pl of this.pooledLights) { pl.visible = false; pl.intensity = 0; }
      for (const sl of this.streetLampMarkers) sl.bulbMat.emissiveIntensity = nightOn ? 3.2 : 0;
    } else if (this.mutePointLights) {
      for (let i = 0; i < this.pooledLights.length; i++) {
        const pl = this.pooledLights[i];
        pl.visible = i < activePoolCount;
        pl.intensity = 0;
      }
      for (const sl of this.streetLampMarkers) sl.bulbMat.emissiveIntensity = nightOn ? 2.4 : 0;
    } else if (this._zoneLightOverride) {
      for (let i = 0; i < this.pooledLights.length; i++) {
        const pl = this.pooledLights[i];
        const spec = i < activePoolCount ? this._zoneLightOverride[i] : null;
        pl.visible = i < activePoolCount;
        if (spec) {
          pl.position.set(spec.x, spec.y, spec.z);
          pl.color.setHex(spec.color);
          pl.intensity = spec.intensity;
          pl.distance = spec.distance || 48;
          pl.decay = spec.decay || 1.4;
        } else {
          pl.intensity = 0;
        }
      }
      for (const sl of this.streetLampMarkers) sl.bulbMat.emissiveIntensity = nightOn ? 3.2 : 0;
    } else if (!nightOn) {
      // Keep pooledLights[0..activePoolCount-1] visible with intensity=0 so NUM_POINT_LIGHTS stays constant
      // and never triggers a 6.5s mid-game shader recompile stall when entering Club Chandil / Ram Mandir!
      for (let i = 0; i < this.pooledLights.length; i++) {
        const pl = this.pooledLights[i];
        pl.visible = i < activePoolCount;
        pl.intensity = 0;
      }
      for (const sl of this.streetLampMarkers) sl.bulbMat.emissiveIntensity = 0;
    } else {
      let best1 = null;
      let best2 = null;
      let d1 = 60 * 60;
      let d2 = 60 * 60;
      for (const sl of this.streetLampMarkers) {
        sl.bulbMat.emissiveIntensity = 3.2;
        const dSq = (sl.x - ax) ** 2 + (sl.z - az) ** 2;
        if (dSq < d1) {
          d2 = d1; best2 = best1;
          d1 = dSq; best1 = sl;
        } else if (dSq < d2) {
          d2 = dSq; best2 = sl;
        }
      }
      this.pooledLights[0].color.setHex(0xffcf87);
      this.pooledLights[0].distance = 36;
      this.pooledLights[0].visible = true;
      this.pooledLights[0].intensity = best1 ? 1.35 : 0;
      if (best1) this.pooledLights[0].position.set(best1.x, best1.y, best1.z);
      this.pooledLights[1].color.setHex(0xffcf87);
      this.pooledLights[1].distance = 36;
      this.pooledLights[1].visible = activePoolCount > 1;
      this.pooledLights[1].intensity = (activePoolCount > 1 && best2) ? 1.35 : 0;
      if (best2) this.pooledLights[1].position.set(best2.x, best2.y, best2.z);
    }
  }
}
