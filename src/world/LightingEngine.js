import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SkyWeather } from './SkyWeather.js';

const FXAA_GRADE_COMBINED_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
    uSaturation: { value: 1.09 },
    uContrast: { value: 1.04 },
    uWarmth: { value: 1.02 },
    uVignette: { value: 0.10 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uWarmth;
    uniform float uVignette;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    vec3 applyGrade(vec3 c) {
      float lm = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(lm), c, uSaturation);
      c = (c - 0.5) * uContrast + 0.5;
      c.r *= uWarmth;
      c.b *= mix(1.0, 0.96, clamp(uWarmth - 1.0, 0.0, 1.0) * 10.0);
      vec2 d = vUv - 0.5;
      c *= clamp(1.0 - dot(d, d) * uVignette, 0.78, 1.0);
      return clamp(c, 0.0, 1.0);
    }

    void main() {
      vec3 rgbM = texture2D(tDiffuse, vUv).rgb;
      vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * resolution).rgb;
      vec3 rgbNE = texture2D(tDiffuse, vUv + vec2(1.0, -1.0) * resolution).rgb;
      vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-1.0, 1.0) * resolution).rgb;
      vec3 rgbSE = texture2D(tDiffuse, vUv + vec2(1.0, 1.0) * resolution).rgb;

      float lumaNW = luma(rgbNW);
      float lumaNE = luma(rgbNE);
      float lumaSW = luma(rgbSW);
      float lumaSE = luma(rgbSE);
      float lumaM  = luma(rgbM);

      float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
      float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
      float range = lumaMax - lumaMin;

      vec3 finalRgb = rgbM;
      if (range >= max(0.04, lumaMax * 0.125)) {
        vec2 dir = vec2(
          -((lumaNW + lumaNE) - (lumaSW + lumaSE)),
          ((lumaNW + lumaSW) - (lumaNE + lumaSE))
        );
        float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * 0.03125, 1.0 / 128.0);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        dir = clamp(dir * rcpDirMin, vec2(-6.0), vec2(6.0)) * resolution;

        vec3 rgbA = 0.5 * (
          texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
          texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          texture2D(tDiffuse, vUv + dir * -0.5).rgb +
          texture2D(tDiffuse, vUv + dir * 0.5).rgb
        );
        float lumaB = luma(rgbB);
        finalRgb = (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
      }
      if (!(finalRgb.r >= 0.0 && finalRgb.r <= 65000.0)) finalRgb.r = 0.0;
      if (!(finalRgb.g >= 0.0 && finalRgb.g <= 65000.0)) finalRgb.g = 0.0;
      if (!(finalRgb.b >= 0.0 && finalRgb.b <= 65000.0)) finalRgb.b = 0.0;
      gl_FragColor = vec4(applyGrade(finalRgb), 1.0);
    }
  `,
};

/**
 * Generates an equirectangular HDR sky radiance texture for PMREMGenerator
 * image-based lighting (IBL). Produces realistic sun/moon directional lobes,
 * Rayleigh sky scattering, and warm ground bounce.
 */
function buildEquirectangularHDRISkyTexture(isNight = false, useFloat = true) {
  const width = 128;
  const height = 64;
  const data = useFloat ? new Float32Array(width * height * 4) : new Uint8Array(width * height * 4);

  const sunDir = new THREE.Vector3(0.692, isNight ? 0.38 : 0.614, -0.408).normalize();
  const tmpDir = new THREE.Vector3();

  for (let y = 0; y < height; y++) {
    const v = 1.0 - (y + 0.5) / height;
    const phi = (1.0 - v) * Math.PI;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);

    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const theta = u * Math.PI * 2;
      tmpDir.set(-sinPhi * Math.sin(theta), cosPhi, -sinPhi * Math.cos(theta)).normalize();

      const elev = tmpDir.y;
      const sunCos = Math.max(0, tmpDir.dot(sunDir));
      let r;
      let g;
      let b;

      if (!isNight) {
        if (elev >= 0) {
          const t = Math.pow(elev, 0.5);
          // Crisp sunny azure zenith blending smoothly into bright coastal blue horizon haze
          r = 0.58 * (1 - t) + 0.14 * t;
          g = 0.82 * (1 - t) + 0.50 * t;
          b = 1.04 * (1 - t) + 1.12 * t;
          const mie = Math.pow(sunCos, 6) * 0.62 + Math.pow(sunCos, 56) * 3.8;
          r += mie * 1.18;
          g += mie * 1.02;
          b += mie * 0.78;
        } else {
          const gFade = Math.min(1, -elev * 2.2);
          // Natural cool-olive ground bounce for vehicle chrome & undersides
          r = 0.32 * (1 - gFade) + 0.15 * gFade;
          g = 0.39 * (1 - gFade) + 0.20 * gFade;
          b = 0.44 * (1 - gFade) + 0.14 * gFade;
        }
      } else {
        if (elev >= 0) {
          const t = Math.pow(elev, 0.6);
          r = 0.08 * (1 - t) + 0.03 * t;
          g = 0.13 * (1 - t) + 0.06 * t;
          b = 0.25 * (1 - t) + 0.16 * t;
          const moonGlow = Math.pow(sunCos, 16) * 0.95;
          r += moonGlow * 0.72;
          g += moonGlow * 0.84;
          b += moonGlow * 1.12;
        } else {
          const gFade = Math.min(1, -elev * 2.4);
          r = 0.11 * (1 - gFade) + 0.05 * gFade;
          g = 0.10 * (1 - gFade) + 0.05 * gFade;
          b = 0.12 * (1 - gFade) + 0.07 * gFade;
        }
      }

      const o = (y * width + x) * 4;
      if (useFloat) {
        data[o] = r;
        data[o + 1] = g;
        data[o + 2] = b;
        data[o + 3] = 1.0;
      } else {
        data[o] = Math.min(255, Math.max(0, Math.round((r / (1 + r)) * 255)));
        data[o + 1] = Math.min(255, Math.max(0, Math.round((g / (1 + g)) * 255)));
        data[o + 2] = Math.min(255, Math.max(0, Math.round((b / (1 + b)) * 255)));
        data[o + 3] = 255;
      }
    }
  }

  const tex = new THREE.DataTexture(
    data,
    width,
    height,
    THREE.RGBAFormat,
    useFloat ? THREE.FloatType : THREE.UnsignedByteType
  );
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = useFloat ? THREE.LinearSRGBColorSpace : THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Modular Lighting, HDRI Skybox IBL, Soft Shadows, Fog, and Post-Processing Engine.
 * Cleanly separates atmospheric rendering & pipeline concerns from main.js.
 */
export class LightingEngine {
  constructor(scene, renderer = null, options = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.sky = new SkyWeather(scene);
    const validPreset = (options.graphicsPreset === 'low' || options.graphicsPreset === 'high') ? options.graphicsPreset : 'med';
    this.graphicsPreset = validPreset;
    this.graphicsMode = (options.graphicsMode === 'smooth' || validPreset === 'low') ? 'smooth' : 'unified';
    this.hdriDayRT = null;
    this.hdriNightRT = null;
    this.hdriDayTex = null;
    this.hdriNightTex = null;
    this.lastHDRINight = null;

    this.composer = null;
    this.bloomPass = null;
    this.gradePass = null;
    this.fxaaPass = null;
    this._wasInsideClub = false;
    this._lastSceneStats = { calls: 0, triangles: 0 };
    this._camera = null;
    this._lastSunState = -1;
    this._perfFrameAccum = 0;
    this._perfFrameCount = 0;
    this._lowFpsFallback = false;
    this._dprFastClamp = false;
    this._movingCooldown = 0;
    this._activeDpr = 1;
    this._emaFrameMs = 16.7;
    this._lastRenderMs = 0;
    this._verySlowFrames = 0;
    this._autoDegradedBloom = false;
    this._precompiled = false;
    this._shadowFrame = 0;
    this._lastShadowPos = new THREE.Vector3(1e6, 1e6, 1e6);

    if (this.renderer) {
      this.configureRenderer();
      this.initHDRIEnvironment();
    }
    this.configureSoftSunShadows();
  }

  _getTargetPixelRatio() {
    const raw = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
    if (this.graphicsPreset === 'low') return Math.min(raw, 0.85);
    if (this.graphicsPreset === 'high') return Math.min(raw, this._dprFastClamp ? 1.25 : 1.5);
    return Math.min(raw, 1.0);
  }

  _getBloomScale() {
    return this.graphicsPreset === 'high' ? 0.5 : 0.35;
  }

  setGraphicsPreset(preset) {
    const p = (preset === 'low' || preset === 'high') ? preset : 'med';
    this.graphicsPreset = p;
    this._lowFpsFallback = (p === 'low');
    if (this.sky) {
      // Keep NUM_POINT_LIGHTS & USE_SHADOWMAP constant across LOW/MED to avoid +68 shader recompile stall!
      this.sky.disablePointLights = false;
      this.sky.mutePointLights = (p === 'low');
      this.sky.maxPointLights = p === 'high' ? 2 : 1;
      this.sky.waterQuality = p === 'low' ? 0.0 : p === 'high' ? 1.0 : 0.5;
      this.sky.fogQualityMul = p === 'low' ? 1.24 : 1.0;
      if (this.sky.sunLight?.shadow) {
        this.sky.sunLight.shadow.intensity = (p === 'low') ? 0 : 1;
      }
    }
    this.setGraphicsMode('unified');
    this.configureSoftSunShadows();
    this._applyPixelRatioIfChanged();
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = (p !== 'low');
    }
    return this.graphicsPreset;
  }

  _applyPixelRatioIfChanged() {
    if (!this.renderer) return;
    const dpr = this._getTargetPixelRatio();
    if (Math.abs(dpr - this._activeDpr) <= 0.01) return;
    this._activeDpr = dpr;
    this.renderer.setPixelRatio(dpr);
    const w = (typeof window !== 'undefined' && window.innerWidth) || 1280;
    const h = (typeof window !== 'undefined' && window.innerHeight) || 720;
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      const s = this._getBloomScale();
      const bw = Math.max(192, Math.floor(w * s));
      const bh = Math.max(108, Math.floor(h * s));
      this.bloomPass.resolution.set(bw, bh);
      if (typeof this.bloomPass.setSize === 'function') this.bloomPass.setSize(bw, bh);
    }
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
    }
  }

  configureRenderer() {
    if (!this.renderer) return;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = this.graphicsPreset !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = this.graphicsPreset !== 'low';
    this._activeDpr = this._getTargetPixelRatio();
    this.renderer.setPixelRatio(this._activeDpr);
  }

  configureSoftSunShadows() {
    const sun = this.sky.sunLight;
    if (!sun) return;
    const lowMode = this.graphicsPreset === 'low';
    sun.castShadow = !lowMode;
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.enabled = !lowMode;
      this.renderer.shadowMap.autoUpdate = false;
    }
    if (lowMode) return;
    sun.shadow.camera.near = 16;
    sun.shadow.camera.far = this.graphicsPreset === 'high' ? 200 : 175;
    const targetRes = this.graphicsPreset === 'high' ? 1280 : 768;
    if (sun.shadow.mapSize.x !== targetRes || sun.shadow.mapSize.y !== targetRes) {
      sun.shadow.mapSize.set(targetRes, targetRes);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    const d = this.graphicsPreset === 'high' ? 68 : 48;
    if (sun.shadow.camera.right !== d) {
      sun.shadow.camera.left = -d;
      sun.shadow.camera.right = d;
      sun.shadow.camera.top = d;
      sun.shadow.camera.bottom = -d;
      sun.shadow.camera.updateProjectionMatrix();
    }
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.055;
    sun.shadow.radius = this.graphicsPreset === 'high' ? 1.5 : 1.15;
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  initHDRIEnvironment() {
    if (!this.renderer || typeof this.renderer.getContext !== 'function') return;
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();
      const useFloat = Boolean(this.renderer.capabilities?.isWebGL2);
      const rawDay = buildEquirectangularHDRISkyTexture(false, useFloat);
      const rawNight = buildEquirectangularHDRISkyTexture(true, useFloat);
      this.hdriDayRT = pmrem.fromEquirectangular(rawDay);
      this.hdriNightRT = pmrem.fromEquirectangular(rawNight);
      this.hdriDayTex = this.hdriDayRT.texture;
      this.hdriNightTex = this.hdriNightRT.texture;
      rawDay.dispose();
      rawNight.dispose();
      pmrem.dispose();

      // Own scene.environment cleanly with PMREM HDRI skybox for metallic & clearcoat reflections
      this.sky.externalEnvManaged = true;
      this.scene.environment = this.hdriDayTex;
      this.scene.environmentIntensity = 0.88;
      this.lastHDRINight = false;
    } catch {
      // Fallback already populated by SkyWeather constructor
    }
  }

  setupPostProcessing(camera) {
    if (!this.renderer || !camera || typeof this.renderer.getContext !== 'function') return;
    this._camera = camera;
    if (this.graphicsMode === 'smooth') return;
    if (this.composer) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const dpr = this._getTargetPixelRatio();
    this._activeDpr = dpr;

    const rt = new THREE.WebGLRenderTarget(Math.floor(w * dpr), Math.floor(h * dpr), {
      type: THREE.HalfFloatType,
      depthBuffer: true,
    });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(w, h);
    const mainRenderPass = new RenderPass(this.scene, camera);
    const origRender = mainRenderPass.render.bind(mainRenderPass);
    mainRenderPass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
      origRender(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
      this._lastSceneStats.calls = renderer.info.render.calls;
      this._lastSceneStats.triangles = renderer.info.render.triangles;
    };
    this.composer.addPass(mainRenderPass);

    // Unified fast Half-Res Selective HDR Bloom (threshold >= 0.90 isolates emissive lamps/neon/diyas/lasers only)
    const bs = this._getBloomScale();
    const bw = Math.max(192, Math.floor(w * bs));
    const bh = Math.max(108, Math.floor(h * bs));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(bw, bh), 0.18, 0.36, 1.65);
    this.bloomPass.highPassUniforms.smoothWidth.value = 0.24;
    this.bloomPass.materialHighPassFilter.fragmentShader = /* glsl */`
      uniform sampler2D tDiffuse;
      uniform vec3 defaultColor;
      uniform float defaultOpacity;
      uniform float luminosityThreshold;
      uniform float smoothWidth;
      varying vec2 vUv;
      void main() {
        vec4 texel = texture2D(tDiffuse, vUv);
        if (!(texel.r >= 0.0 && texel.r <= 65000.0)) texel.r = 0.0;
        if (!(texel.g >= 0.0 && texel.g <= 65000.0)) texel.g = 0.0;
        if (!(texel.b >= 0.0 && texel.b <= 65000.0)) texel.b = 0.0;
        texel.rgb = clamp(texel.rgb, vec3(0.0), vec3(12.0));
        float lum = dot(texel.rgb, vec3(0.2126, 0.7152, 0.0722));
        float peak = max(texel.r, max(texel.g, texel.b)) * 0.72;
        float v = max(lum, peak);
        float alpha = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, v);
        gl_FragColor = mix(vec4(defaultColor, defaultOpacity), texel, alpha);
      }
    `;
    this.bloomPass.materialHighPassFilter.needsUpdate = true;
    this.bloomPass.enabled = true;
    this.composer.addPass(this.bloomPass);

    this.composer.addPass(new OutputPass());

    this.fxaaPass = new ShaderPass(FXAA_GRADE_COMBINED_SHADER);
    this.fxaaPass.enabled = true;
    this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
    this.gradePass = this.fxaaPass;
    this.composer.addPass(this.fxaaPass);
  }

  precompile(camera = this._camera) {
    if (!this.renderer || !camera || this._precompiled) return;
    if (typeof this.renderer.compile !== 'function') return;
    this._precompiled = true;
    // Temporarily reveal hidden zone/interior Groups (e.g. clubIntRoot, fxRoot, waterPark,
    // mandirRoot, school interior, amusementPark) so WebGL compiles ALL zone shaders once at launch.
    const restoredVis = [];
    this.scene?.traverse((obj) => {
      if (obj !== this.scene && !obj.isMesh && !obj.isLight && obj.visible === false) {
        restoredVis.push(obj);
        obj.visible = true;
      }
    });

    const pool = this.sky?.pooledLights;
    const restoredLights = [];
    if (Array.isArray(pool)) {
      for (let i = 0; i < pool.length; i++) {
        const pl = pool[i];
        if (pl) restoredLights.push({ pl, vis: pl.visible, inten: pl.intensity });
      }
    }

    const useComposerTarget = this.graphicsMode !== 'smooth' && this.composer?.renderTarget1;
    const prevRT = useComposerTarget && this.renderer.getRenderTarget ? this.renderer.getRenderTarget() : null;
    if (useComposerTarget && this.renderer.setRenderTarget) {
      this.renderer.setRenderTarget(this.composer.renderTarget1);
    }

    // Single compile pass matching the active PointLight pool count
    const maxPL = this.sky?.disablePointLights ? 0 : (this.sky?.maxPointLights ?? 1);
    for (let i = 0; i < restoredLights.length; i++) {
      const pl = restoredLights[i].pl;
      pl.visible = i < maxPL;
      if (pl.visible && pl.intensity <= 0) pl.intensity = 0;
    }
    try { this.renderer.compile(this.scene, camera); } catch {}

    if (useComposerTarget && this.renderer.setRenderTarget) {
      this.renderer.setRenderTarget(prevRT);
    }

    for (let i = 0; i < restoredVis.length; i++) {
      restoredVis[i].visible = false;
    }
    for (let i = 0; i < restoredLights.length; i++) {
      const { pl, vis, inten } = restoredLights[i];
      pl.visible = vis;
      pl.intensity = inten;
    }
  }

  setGraphicsMode(mode) {
    this.graphicsMode = mode === 'smooth' ? 'smooth' : 'unified';
    this._emaFrameMs = 16.7;
    this._verySlowFrames = 0;
    this._autoDegradedBloom = false;
    if (!this.renderer) return;
    const postActive = this.graphicsMode !== 'smooth';
    if (postActive && !this.composer && this._camera) {
      this.setupPostProcessing(this._camera);
    }
    this._activeDpr = this._getTargetPixelRatio();
    this.renderer.setPixelRatio(this._activeDpr);
    if (this.bloomPass) this.bloomPass.enabled = postActive;
    if (this.fxaaPass) this.fxaaPass.enabled = postActive;
  }

  resize(width, height) {
    if (!this.renderer) return;
    const pr = this._getTargetPixelRatio();
    this._activeDpr = pr;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      const bs = this._getBloomScale();
      const bw = Math.max(192, Math.floor(width * bs));
      const bh = Math.max(108, Math.floor(height * bs));
      this.bloomPass.resolution.set(bw, bh);
      if (typeof this.bloomPass.setSize === 'function') this.bloomPass.setSize(bw, bh);
    }
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (width * pr), 1 / (height * pr));
    }
  }

  getSceneRenderStats() {
    if (!this.renderer) {
      return { calls: 0, triangles: 0, programs: 0, geometries: 0, textures: 0 };
    }
    const useCaptured = this.graphicsMode !== 'smooth' && this.composer && this._lastSceneStats.calls > 0;
    return {
      calls: useCaptured ? this._lastSceneStats.calls : this.renderer.info.render.calls,
      triangles: useCaptured ? this._lastSceneStats.triangles : this.renderer.info.render.triangles,
      programs: this.renderer.info.programs?.length || 0,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  getPerfStats() {
    const s = this.getSceneRenderStats();
    let lights = 0;
    this.scene?.traverse((o) => {
      if (o.isLight && o.visible && o.intensity > 0) lights++;
    });
    return {
      calls: s.calls,
      triangles: s.triangles,
      geometries: s.geometries,
      textures: s.textures,
      lights,
      shadowAutoUpdate: Boolean(this.renderer?.shadowMap?.autoUpdate),
      pixelRatio: Number((this._activeDpr || 1).toFixed(2)),
      preset: this.graphicsPreset || 'med',
      composerActive: Boolean(this.graphicsMode !== 'smooth' && this.composer),
    };
  }

  getPostFXDebugState() {
    const postActive = this.graphicsMode !== 'smooth' && Boolean(this.composer);
    return {
      graphicsPreset: this.graphicsPreset,
      graphicsMode: this.graphicsMode,
      composerReady: Boolean(this.composer),
      pixelRatioCap: this._getTargetPixelRatio(),
      aaActive: postActive
        ? Boolean(this.fxaaPass?.enabled)
        : Boolean(this.renderer?.getContextAttributes?.()?.antialias ?? true),
      aoEnabled: false,
      aoType: 'BakedContactAO',
      aoBlendIntensity: 0,
      bloomEnabled: Boolean(postActive && this.bloomPass?.enabled),
      bloomHalfRes: Boolean(this.bloomPass),
      bloomThreshold: this.bloomPass ? Number(this.bloomPass.threshold.toFixed(2)) : 0,
      bloomStrength: this.bloomPass ? Number(this.bloomPass.strength.toFixed(2)) : 0,
      fxaaEnabled: Boolean(postActive && this.fxaaPass?.enabled),
      gradeEnabled: Boolean(postActive && this.fxaaPass?.enabled),
      shadowMapSize: this.sky?.sunLight?.shadow?.mapSize?.x ?? 1024,
      shadowAutoUpdate: Boolean(this.renderer?.shadowMap?.autoUpdate),
      autoDegradedBloom: this._autoDegradedBloom,
    };
  }

  _syncPostFXForLighting(isNight, underwater = false, insideClub = false) {
    if (this.bloomPass) {
      const wantBloom = this.graphicsMode !== 'smooth' && this.graphicsPreset !== 'low' && !this._autoDegradedBloom && (this.graphicsPreset === 'high' || isNight);
      this.bloomPass.enabled = wantBloom;
      this.bloomPass.threshold = underwater ? 1.95 : isNight ? 1.18 : 1.65;
      this.bloomPass.strength = underwater ? 0.12 : isNight ? 0.42 : 0.18;
      this.bloomPass.radius = isNight ? 0.42 : 0.34;
      this.bloomPass.highPassUniforms.smoothWidth.value = isNight ? 0.18 : 0.24;
    }
    if (this.fxaaPass) {
      this.fxaaPass.enabled = (this.graphicsPreset !== 'low');
      const u = this.fxaaPass.material.uniforms;
      u.uSaturation.value = underwater ? 1.06 : isNight ? 1.12 : 1.09;
      u.uContrast.value = underwater ? 1.02 : isNight ? 1.02 : 1.04;
      u.uWarmth.value = isNight ? 1.00 : 1.02;
      u.uVignette.value = isNight ? 0.11 : 0.10;
    }
  }

  setTime(hour) {
    this.sky.setTime(hour);
  }

  setDayNight(mode) {
    this.sky.setDayNight(mode);
    const isNight = mode === 'night';
    if (this.hdriDayTex && this.hdriNightTex) {
      this.scene.environment = isNight ? this.hdriNightTex : this.hdriDayTex;
      this.scene.environmentIntensity = isNight ? 0.56 : 0.88;
      this.lastHDRINight = isNight;
    }
    if (this.renderer) {
      this.renderer.toneMappingExposure = isNight ? 1.18 : 1.08;
      if (this.renderer.shadowMap) this.renderer.shadowMap.needsUpdate = true;
    }
    this._syncPostFXForLighting(isNight, false);
  }

  setAutoCycle(enabled) {
    this.sky.setAutoCycle(enabled);
  }

  update(dt, playerPos, underwater = false, shadowOffset = null, movingFast = false) {
    this.sky.update(dt, playerPos, underwater, shadowOffset);

    if (movingFast) {
      this._dprFastClamp = true;
      this._movingCooldown = 2.5;
      this._applyPixelRatioIfChanged();
    } else if (this._movingCooldown > 0) {
      this._movingCooldown -= dt;
      if (this._movingCooldown <= 0) {
        this._dprFastClamp = false;
        this._applyPixelRatioIfChanged();
      }
    }

    const insideClub = Boolean(
      playerPos && playerPos.x >= -274 && playerPos.x <= -210 && playerPos.z >= 162 && playerPos.z <= 230 && playerPos.y < 9.5
    );
    const isNight = this.sky.isNight();
    if (this.hdriDayTex && this.hdriNightTex) {
      if (this.lastHDRINight !== isNight) {
        this.scene.environment = isNight ? this.hdriNightTex : this.hdriDayTex;
        this.lastHDRINight = isNight;
      }
      this.scene.environmentIntensity = underwater ? 0.42 : isNight ? 0.56 : 0.88;
    }
    this._syncPostFXForLighting(isNight, underwater, insideClub);

    if (this.renderer) {
      this.renderer.toneMappingExposure = underwater ? 0.90 : isNight ? 1.18 : 1.08;
      if (this.renderer.shadowMap) {
        const sunActive = (this.sky?.sunLight?.intensity ?? 1) > 0.02;
        if (dt > 0 && dt < 0.25) {
          this._perfFrameAccum += dt;
          this._perfFrameCount++;
          if (this._perfFrameCount >= 45) {
            const avgDt = this._perfFrameAccum / this._perfFrameCount;
            this._perfFrameAccum = 0;
            this._perfFrameCount = 0;
            if (!this._lowFpsFallback && avgDt > 0.036) {
              this._lowFpsFallback = true;
              this._applyPixelRatioIfChanged();
              this.configureSoftSunShadows();
            }
          }
        }
        const lowMode = this.graphicsPreset === 'low';
        const sun = this.sky?.sunLight;
        if (sun) {
          // Keep sun.castShadow & shadowMap.enabled constant so NUM_DIR_LIGHT_SHADOWS / USE_SHADOWMAP
          // never flip on LOW toggle or insideClub (zero shader recompile stalls!).
          sun.castShadow = sunActive;
          if (sun.shadow) sun.shadow.intensity = lowMode ? 0 : 1;
        }
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.autoUpdate = false;
        const nightState = this.sky?.isNight?.() ? 1 : 0;
        const stateChanged = (this._wasInsideClub && !insideClub) || (nightState !== this._lastSunState);
        this._lastSunState = nightState;
        this._wasInsideClub = insideClub;

        if (!lowMode && !insideClub) {
          this._shadowFrame += 1;
          const moveThreshSq = this.graphicsPreset === 'high' ? 1.5 : 2.25;
          const movedSq = playerPos ? this._lastShadowPos.distanceToSquared(playerPos) : 0;
          const animPulse = movingFast && (this._shadowFrame % (this.graphicsPreset === 'high' ? 2 : 3) === 0);
          if (stateChanged || movedSq >= moveThreshSq || animPulse) {
            if (playerPos) this._lastShadowPos.copy(playerPos);
            this.renderer.shadowMap.needsUpdate = true;
          }
        }
      }
    }
  }

  render(camera) {
    if (!this.renderer || !camera) return;
    if (this.sky?.skyDome) {
      const skyScale = Math.max(0.08, Math.min(1.0, ((camera.far || 980) * 0.72) / 1280));
      this.sky.skyDome.position.copy(camera.position);
      this.sky.skyDome.scale.setScalar(skyScale);
      this.sky.skyDome.updateMatrixWorld();
    }
    if (this.sky?.stars) {
      const starScale = Math.max(0.08, Math.min(1.0, ((camera.far || 980) * 0.72) / 1280));
      this.sky.stars.position.copy(camera.position);
      this.sky.stars.scale.setScalar(starScale);
    }
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (now > 0 && this._lastRenderMs > 0) {
      const frameMs = now - this._lastRenderMs;
      if (frameMs > 0 && frameMs < 250) {
        this._emaFrameMs = this._emaFrameMs * 0.9 + frameMs * 0.1;
        if (this.graphicsMode !== 'smooth' && this.composer) {
          if (this._emaFrameMs > 68) {
            this._verySlowFrames++;
            if (this._verySlowFrames >= 48 && this.bloomPass && this.bloomPass.enabled) {
              this.bloomPass.enabled = false;
              this._autoDegradedBloom = true;
            }
          } else if (this._emaFrameMs < 30 && this._autoDegradedBloom && this.bloomPass) {
            this._verySlowFrames = 0;
            this.bloomPass.enabled = true;
            this._autoDegradedBloom = false;
          }
        }
      }
    }
    this._lastRenderMs = now;

    if (this.graphicsMode !== 'smooth' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, camera);
      this._lastSceneStats.calls = this.renderer.info.render.calls;
      this._lastSceneStats.triangles = this.renderer.info.render.triangles;
    }
  }

  dispose() {
    this.hdriDayRT?.dispose();
    this.hdriNightRT?.dispose();
    this.composer?.dispose();
  }
}
