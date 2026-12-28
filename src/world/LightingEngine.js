import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { SkyWeather } from './SkyWeather.js';

const FXAA_CLEAN_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(1 / 1280, 1 / 720) },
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
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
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

      if (range < max(0.04, lumaMax * 0.125)) {
        gl_FragColor = vec4(rgbM, 1.0);
        return;
      }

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
      vec3 finalRgb = (lumaB < lumaMin || lumaB > lumaMax) ? rgbA : rgbB;
      gl_FragColor = vec4(finalRgb, 1.0);
    }
  `,
};

const GTA_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uSaturation: { value: 1.14 },
    uContrast: { value: 1.07 },
    uWarmth: { value: 1.03 },
    uVignette: { value: 0.14 },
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
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uWarmth;
    uniform float uVignette;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      col.r *= uWarmth;
      col.b *= mix(1.0, 0.96, clamp(uWarmth - 1.0, 0.0, 1.0) * 10.0);
      vec2 d = vUv - 0.5;
      float vig = 1.0 - dot(d, d) * uVignette;
      col *= clamp(vig, 0.72, 1.0);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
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
    this.graphicsMode = options.graphicsMode || 'smooth';
    this.hdriDayRT = null;
    this.hdriNightRT = null;
    this.hdriDayTex = null;
    this.hdriNightTex = null;
    this.lastHDRINight = null;

    this.composer = null;
    this.aoPass = null;
    this.ssaoPass = null;
    this.bloomPass = null;
    this.gradePass = null;
    this.fxaaPass = null;
    this._shadowAccum = 0;
    this._wasInsideClub = false;
    this._lastSceneStats = { calls: 0, triangles: 0 };
    this._camera = null;
    this._shadowInited = false;
    this._lastShadowFocus = new THREE.Vector3(1e9, 1e9, 1e9);
    this._lastSunState = -1;
    this._shadowIdleAccum = 0;
    this._perfFrameAccum = 0;
    this._perfFrameCount = 0;
    this._lowFpsFallback = false;
    this._emaFrameMs = 16.7;
    this._lastRenderMs = 0;
    this._slowFrames = 0;
    this._verySlowFrames = 0;
    this._fastFrames = 0;
    this._autoDegradedAO = false;
    this._autoDegradedBloom = false;

    if (this.renderer) {
      this.configureRenderer();
      this.initHDRIEnvironment();
    }
    this.configureSoftSunShadows();
  }

  configureRenderer() {
    if (!this.renderer) return;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    const dprCap = (this.graphicsMode === 'high' && !this._lowFpsFallback) ? 1.25 : 1.0;
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, dprCap)
    );
  }

  configureSoftSunShadows() {
    const sun = this.sky.sunLight;
    if (!sun) return;
    sun.castShadow = true;
    const targetRes = this.graphicsMode === 'high' ? 1536 : 1024;
    if (sun.shadow.mapSize.x !== targetRes || sun.shadow.mapSize.y !== targetRes) {
      sun.shadow.mapSize.set(targetRes, targetRes);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
    }
    sun.shadow.camera.near = 26;
    sun.shadow.camera.far = 148;
    const d = this.graphicsMode === 'high' ? 28 : 24;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.00018;
    sun.shadow.normalBias = 0.013;
    sun.shadow.radius = 1.45;
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.autoUpdate = false;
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
    if (this.graphicsMode !== 'high') return;
    if (this.composer) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    const high = this.graphicsMode === 'high';
    const dpr = (high && !this._lowFpsFallback) ? Math.min(window.devicePixelRatio || 1, 1.25) : 1;

    const depthTexture = new THREE.DepthTexture(Math.floor(w * dpr), Math.floor(h * dpr), THREE.UnsignedInt248Type);
    depthTexture.format = THREE.DepthStencilFormat;

    const rt = new THREE.WebGLRenderTarget(Math.floor(w * dpr), Math.floor(h * dpr), {
      type: THREE.HalfFloatType,
      depthBuffer: true,
      depthTexture,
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

    // Reuse main RenderPass depthTexture in GTAOPass at balanced 0.42x res + 4 samples for smooth low-end PC FPS!
    const aoW = Math.max(256, Math.floor(w * 0.42));
    const aoH = Math.max(144, Math.floor(h * 0.42));
    this.aoPass = new GTAOPass(this.scene, camera, aoW, aoH);
    this.aoPass.setGBuffer(depthTexture);
    this.aoPass.updateGtaoMaterial({
      radius: 0.72,
      distanceExponent: 1.85,
      thickness: 0.68,
      distanceFallOff: 1.0,
      scale: 1.25,
      samples: 4,
      screenSpaceRadius: false,
    });
    this.aoPass.updatePdMaterial({
      lumaPhi: 10.0,
      depthPhi: 2.2,
      normalPhi: 3.6,
      radius: 4.0,
      radiusExponent: 2.0,
      rings: 1,
      samples: 4,
    });
    this.aoPass.blendIntensity = 0.54;
    this.aoPass.enabled = high;
    this.ssaoPass = this.aoPass;
    this.composer.addPass(this.aoPass);
    this.aoPass.setSize(aoW, aoH);

    // Selective HDR Bloom: targets emissive lamps/neon/beacons without washing out daylight
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.42, 1.66);
    this.bloomPass.highPassUniforms.smoothWidth.value = 0.30;
    this.bloomPass.materialHighPassFilter.fragmentShader = /* glsl */`
      uniform sampler2D tDiffuse;
      uniform vec3 defaultColor;
      uniform float defaultOpacity;
      uniform float luminosityThreshold;
      uniform float smoothWidth;
      varying vec2 vUv;
      void main() {
        vec4 texel = texture2D(tDiffuse, vUv);
        float lum = dot(texel.rgb, vec3(0.2126, 0.7152, 0.0722));
        float peak = max(texel.r, max(texel.g, texel.b)) * 0.72;
        float v = max(lum, peak);
        float alpha = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, v);
        gl_FragColor = mix(vec4(defaultColor, defaultOpacity), texel, alpha);
      }
    `;
    this.bloomPass.materialHighPassFilter.needsUpdate = true;
    this.bloomPass.enabled = high;
    this.composer.addPass(this.bloomPass);

    this.composer.addPass(new OutputPass());

    this.gradePass = new ShaderPass(GTA_GRADE_SHADER);
    this.gradePass.material.uniforms.uSaturation.value = 1.12;
    this.gradePass.material.uniforms.uContrast.value = 1.06;
    this.gradePass.material.uniforms.uWarmth.value = 1.02;
    this.gradePass.material.uniforms.uVignette.value = 0.12;
    this.gradePass.enabled = high;
    this.composer.addPass(this.gradePass);

    this.fxaaPass = new ShaderPass(FXAA_CLEAN_SHADER);
    this.fxaaPass.enabled = high;
    this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
    this.composer.addPass(this.fxaaPass);
  }

  setGraphicsMode(mode) {
    this.graphicsMode = mode === 'high' ? 'high' : 'smooth';
    this._emaFrameMs = 16.7;
    this._slowFrames = 0;
    this._verySlowFrames = 0;
    this._fastFrames = 0;
    this._autoDegradedAO = false;
    this._autoDegradedBloom = false;
    if (!this.renderer) return;
    const high = this.graphicsMode === 'high';
    if (high && !this.composer && this._camera) {
      this.setupPostProcessing(this._camera);
    }
    this.configureSoftSunShadows();
    const dpr = (high && !this._lowFpsFallback) ? Math.min(window.devicePixelRatio || 1, 1.25) : 1;
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.aoPass) this.aoPass.enabled = high;
    if (this.bloomPass) this.bloomPass.enabled = high;
    if (this.gradePass) this.gradePass.enabled = high;
    if (this.fxaaPass) this.fxaaPass.enabled = high;
    this.resize(window.innerWidth || 1280, window.innerHeight || 720);
  }

  resize(width, height) {
    if (!this.renderer) return;
    const pr = this.graphicsMode === 'high' ? Math.min(window.devicePixelRatio || 1, 1.25) : 1;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(width, height);
    }
    if (this.aoPass) {
      this.aoPass.setSize(Math.max(256, Math.floor(width * 0.42)), Math.max(144, Math.floor(height * 0.42)));
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (width * pr), 1 / (height * pr));
    }
  }

  getSceneRenderStats() {
    if (!this.renderer) {
      return { calls: 0, triangles: 0, programs: 0, geometries: 0, textures: 0 };
    }
    const useCaptured = this.graphicsMode === 'high' && this.composer && this._lastSceneStats.calls > 0;
    return {
      calls: useCaptured ? this._lastSceneStats.calls : this.renderer.info.render.calls,
      triangles: useCaptured ? this._lastSceneStats.triangles : this.renderer.info.render.triangles,
      programs: this.renderer.info.programs?.length || 0,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
    };
  }

  getPostFXDebugState() {
    return {
      graphicsMode: this.graphicsMode,
      composerReady: Boolean(this.composer),
      pixelRatioCap: (this.graphicsMode === 'high' && !this._lowFpsFallback) ? Math.min(window.devicePixelRatio || 1, 1.25) : 1,
      aaActive: this.graphicsMode === 'high'
        ? Boolean(this.fxaaPass?.enabled)
        : Boolean(this.renderer?.getContextAttributes?.()?.antialias ?? true),
      aoEnabled: Boolean(this.aoPass?.enabled),
      aoType: 'GTAO',
      aoBlendIntensity: this.aoPass ? Number(this.aoPass.blendIntensity.toFixed(2)) : 0,
      bloomEnabled: Boolean(this.bloomPass?.enabled),
      bloomThreshold: this.bloomPass ? Number(this.bloomPass.threshold.toFixed(2)) : 0,
      bloomStrength: this.bloomPass ? Number(this.bloomPass.strength.toFixed(2)) : 0,
      fxaaEnabled: Boolean(this.fxaaPass?.enabled),
      gradeEnabled: Boolean(this.gradePass?.enabled),
      autoDegradedAO: this._autoDegradedAO,
      autoDegradedBloom: this._autoDegradedBloom,
    };
  }

  _syncPostFXForLighting(isNight, underwater = false) {
    if (this.aoPass) {
      this.aoPass.blendIntensity = underwater ? 0.28 : isNight ? 0.44 : 0.54;
    }
    if (this.bloomPass) {
      this.bloomPass.threshold = underwater ? 1.85 : isNight ? 0.88 : 1.66;
      this.bloomPass.strength = underwater ? 0.14 : isNight ? 0.52 : 0.22;
      this.bloomPass.radius = isNight ? 0.55 : 0.42;
      this.bloomPass.highPassUniforms.smoothWidth.value = isNight ? 0.22 : 0.30;
    }
    if (this.gradePass) {
      const u = this.gradePass.material.uniforms;
      u.uSaturation.value = underwater ? 1.08 : isNight ? 1.15 : 1.12;
      u.uContrast.value = underwater ? 1.04 : isNight ? 1.02 : 1.06;
      u.uWarmth.value = isNight ? 1.00 : 1.02;
      u.uVignette.value = isNight ? 0.13 : 0.12;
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

  update(dt, playerPos, underwater = false, shadowOffset = null) {
    this.sky.update(dt, playerPos, underwater, shadowOffset);

    const isNight = this.sky.isNight();
    if (this.hdriDayTex && this.hdriNightTex) {
      if (this.lastHDRINight !== isNight) {
        this.scene.environment = isNight ? this.hdriNightTex : this.hdriDayTex;
        this.lastHDRINight = isNight;
      }
      this.scene.environmentIntensity = underwater ? 0.42 : isNight ? 0.56 : 0.88;
    }
    this._syncPostFXForLighting(isNight, underwater);

    if (this.renderer) {
      this.renderer.toneMappingExposure = underwater ? 0.90 : isNight ? 1.18 : 1.08;
      if (this.renderer.shadowMap) {
        const insideClub = Boolean(
          playerPos && playerPos.x >= -274 && playerPos.x <= -210 && playerPos.z >= 162 && playerPos.z <= 230 && playerPos.y < 9.5
        );
        const sunActive = (this.sky?.sunLight?.intensity ?? 1) > 0.02;
        if (dt > 0 && dt < 0.25) {
          this._perfFrameAccum += dt;
          this._perfFrameCount++;
          if (this._perfFrameCount >= 45) {
            const avgDt = this._perfFrameAccum / this._perfFrameCount;
            this._perfFrameAccum = 0;
            this._perfFrameCount = 0;
            if (!this._lowFpsFallback && avgDt > 0.036 && this.renderer?.setPixelRatio) {
              this._lowFpsFallback = true;
              this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
            }
          }
        }
        const px = playerPos ? playerPos.x : 0;
        const py = playerPos ? playerPos.y : 0;
        const pz = playerPos ? playerPos.z : 0;
        const dx = px - this._lastShadowFocus.x;
        const dy = py - this._lastShadowFocus.y;
        const dz = pz - this._lastShadowFocus.z;
        const movedEnough = (dx * dx + dz * dz) >= 1.2 * 1.2 || Math.abs(dy) >= 0.7;
        const sunState = this.sky?.isNight?.() ? 1 : 0;
        const sunChanged = sunState !== this._lastSunState;

        if (!this._shadowInited || dt === 0 || (this._wasInsideClub && !insideClub) || sunChanged) {
          this.renderer.shadowMap.needsUpdate = true;
          this._shadowInited = true;
          this._shadowAccum = 0;
          this._shadowIdleAccum = 0;
          this._lastShadowFocus.set(px, py, pz);
          this._lastSunState = sunState;
        } else if (!insideClub && sunActive) {
          const shadowInterval = this.graphicsMode === 'high' ? 0.08 : 0.16;
          this._shadowAccum += dt;
          this._shadowIdleAccum += dt;
          if ((movedEnough && this._shadowAccum >= shadowInterval) || this._shadowIdleAccum >= 2.4) {
            this._shadowAccum = 0;
            this._shadowIdleAccum = 0;
            this._lastShadowFocus.set(px, py, pz);
            this.renderer.shadowMap.needsUpdate = true;
          }
        }
        this._wasInsideClub = insideClub;
      }
    }
  }

  render(camera) {
    if (!this.renderer || !camera) return;
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (now > 0 && this._lastRenderMs > 0) {
      const frameMs = now - this._lastRenderMs;
      if (frameMs > 0 && frameMs < 250) {
        this._emaFrameMs = this._emaFrameMs * 0.9 + frameMs * 0.1;
        if (this.graphicsMode === 'high' && this.composer) {
          if (this._emaFrameMs > 42) {
            this._slowFrames++;
            this._fastFrames = 0;
            if (this._slowFrames >= 36 && this.aoPass && this.aoPass.enabled) {
              this.aoPass.enabled = false;
              this._autoDegradedAO = true;
            }
          } else if (this._emaFrameMs < 24) {
            this._slowFrames = 0;
            this._fastFrames++;
            if (this._fastFrames >= 90 && this._autoDegradedAO && this.aoPass) {
              this.aoPass.enabled = true;
              this._autoDegradedAO = false;
            }
          }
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

    if (this.graphicsMode === 'high' && this.composer) {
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
