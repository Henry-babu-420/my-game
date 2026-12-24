import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { SkyWeather } from './SkyWeather.js';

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

  const sunDir = new THREE.Vector3(0.55, isNight ? 0.35 : 0.62, -0.45).normalize();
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
          const t = Math.pow(elev, 0.52);
          // Deep azure zenith blending smoothly to warm hazy horizon
          r = 0.76 * (1 - t) + 0.24 * t;
          g = 0.88 * (1 - t) + 0.56 * t;
          b = 0.96 * (1 - t) + 1.08 * t;
          const mie = Math.pow(sunCos, 6) * 0.65 + Math.pow(sunCos, 48) * 3.8;
          r += mie * 1.15;
          g += mie * 1.02;
          b += mie * 0.84;
        } else {
          const gFade = Math.min(1, -elev * 2.2);
          // Natural terrain bounce lighting for realistic under-vehicle / overhang IBL
          r = 0.36 * (1 - gFade) + 0.16 * gFade;
          g = 0.42 * (1 - gFade) + 0.22 * gFade;
          b = 0.45 * (1 - gFade) + 0.15 * gFade;
        }
      } else {
        if (elev >= 0) {
          const t = Math.pow(elev, 0.6);
          r = 0.08 * (1 - t) + 0.03 * t;
          g = 0.12 * (1 - t) + 0.05 * t;
          b = 0.22 * (1 - t) + 0.14 * t;
          const moonGlow = Math.pow(sunCos, 16) * 0.95;
          r += moonGlow * 0.7;
          g += moonGlow * 0.82;
          b += moonGlow * 1.1;
        } else {
          const gFade = Math.min(1, -elev * 2.4);
          // Subtle warm sodium city bounce along lower hemisphere
          r = 0.12 * (1 - gFade) + 0.05 * gFade;
          g = 0.10 * (1 - gFade) + 0.05 * gFade;
          b = 0.11 * (1 - gFade) + 0.06 * gFade;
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
    this.ssaoPass = null;
    this.bloomPass = null;
    this.gradePass = null;
    this.fxaaPass = null;
    this._shadowAccum = 0;

    if (this.renderer) {
      this.configureRenderer();
      this.initHDRIEnvironment();
    }
    this.configureSoftSunShadows();
  }

  configureRenderer() {
    if (!this.renderer) return;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = this.graphicsMode === 'high';
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.setPixelRatio(
      this.graphicsMode === 'high' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1
    );
  }

  configureSoftSunShadows() {
    const sun = this.sky.sunLight;
    if (!sun) return;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 215;
    const d = 58;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.032;
    sun.shadow.radius = 2.0;
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.autoUpdate = this.graphicsMode === 'high';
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

      // Bind processed HDRI PMREM skybox to scene.environment for PBR reflections
      this.scene.environment = this.hdriDayTex;
      this.scene.environmentIntensity = 0.95;
      this.lastHDRINight = false;
    } catch {
      // Fallback already populated by SkyWeather constructor
    }
  }

  setupPostProcessing(camera) {
    if (!this.renderer || !camera) return;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, camera));

    this.ssaoPass = new SSAOPass(
      this.scene,
      camera,
      Math.max(256, Math.floor(w * 0.5)),
      Math.max(256, Math.floor(h * 0.5)),
      8
    );
    this.ssaoPass.kernelRadius = 1.1;
    this.ssaoPass.minDistance = 0.00018;
    this.ssaoPass.maxDistance = 0.0032;
    const baseOverride = this.ssaoPass.overrideVisibility.bind(this.ssaoPass);
    this.ssaoPass.overrideVisibility = () => {
      baseOverride();
      this.scene.traverse((obj) => {
        if (obj.userData && obj.userData.noSSAO) obj.visible = false;
      });
    };
    this.ssaoPass.enabled = this.graphicsMode === 'high';
    this.composer.addPass(this.ssaoPass);

    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.18, 0.36, 1.18);
    this.bloomPass.enabled = this.graphicsMode === 'high';
    this.composer.addPass(this.bloomPass);

    this.composer.addPass(new OutputPass());

    this.gradePass = new ShaderPass(GTA_GRADE_SHADER);
    this.gradePass.enabled = this.graphicsMode === 'high';
    this.composer.addPass(this.gradePass);

    this.fxaaPass = new ShaderPass(FXAAShader);
    this.fxaaPass.enabled = this.graphicsMode === 'high';
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
    this.composer.addPass(this.fxaaPass);
  }

  setGraphicsMode(mode) {
    this.graphicsMode = mode === 'high' ? 'high' : 'smooth';
    if (!this.renderer) return;
    const high = this.graphicsMode === 'high';
    this.renderer.setPixelRatio(high ? Math.min(window.devicePixelRatio || 1, 1.5) : 1);
    // Keep soft directional sunlight shadows enabled in both modes for photorealism
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = high;
    this.renderer.shadowMap.needsUpdate = true;
    if (this.ssaoPass) this.ssaoPass.enabled = high;
    if (this.bloomPass) this.bloomPass.enabled = high;
    if (this.gradePass) this.gradePass.enabled = high;
    if (this.fxaaPass) this.fxaaPass.enabled = high;
    this.resize(window.innerWidth || 1280, window.innerHeight || 720);
  }

  resize(width, height) {
    if (!this.renderer) return;
    this.renderer.setSize(width, height);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.ssaoPass) {
      this.ssaoPass.setSize(Math.max(256, Math.floor(width * 0.5)), Math.max(256, Math.floor(height * 0.5)));
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    if (this.fxaaPass) {
      const pr = this.renderer.getPixelRatio();
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (width * pr), 1 / (height * pr));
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
      this.scene.environmentIntensity = isNight ? 0.58 : 0.95;
      this.lastHDRINight = isNight;
    }
    if (this.renderer?.shadowMap) this.renderer.shadowMap.needsUpdate = true;
  }

  setAutoCycle(enabled) {
    this.sky.setAutoCycle(enabled);
  }

  update(dt, playerPos, underwater = false) {
    this.sky.update(dt, playerPos, underwater);

    const isNight = this.sky.timeOfDay < 6.0 || this.sky.timeOfDay > 19.0;
    if (this.hdriDayTex && this.hdriNightTex) {
      if (this.lastHDRINight !== isNight) {
        this.scene.environment = isNight ? this.hdriNightTex : this.hdriDayTex;
        this.lastHDRINight = isNight;
      }
      this.scene.environmentIntensity = underwater ? 0.45 : isNight ? 0.58 : 0.95;
    }

    if (this.renderer) {
      this.renderer.toneMappingExposure = underwater ? 0.88 : isNight ? 1.12 : 1.05;
      if (this.renderer.shadowMap && this.graphicsMode !== 'high') {
        this._shadowAccum += dt;
        if (this._shadowAccum >= 0.042 || dt === 0) {
          this._shadowAccum = 0;
          this.renderer.shadowMap.needsUpdate = true;
        }
      }
    }
  }

  render(camera) {
    if (!this.renderer || !camera) return;
    if (this.graphicsMode === 'high' && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, camera);
    }
  }

  dispose() {
    this.hdriDayRT?.dispose();
    this.hdriNightRT?.dispose();
    this.composer?.dispose();
  }
}
