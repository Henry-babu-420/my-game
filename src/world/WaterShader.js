import * as THREE from 'three';

/**
 * Generates shared animated atmospheric/lighting + boat state uniforms synchronized
 * from SkyWeather and active Dam watercraft every frame.
 */
export function createSharedWaterUniforms(textures, sky = null) {
  const skyU = sky?.skyUniforms || null;
  const normalMap = textures?.waterNormalTex || null;
  if (normalMap) {
    normalMap.wrapS = THREE.RepeatWrapping;
    normalMap.wrapT = THREE.RepeatWrapping;
  }

  return {
    uTime: { value: 0 },
    uNormalMap: { value: normalMap },
    uSkyTop: { value: skyU ? skyU.uTopColor.value.clone() : new THREE.Color(0x0f4296) },
    uSkyMid: { value: skyU ? skyU.uMidColor.value.clone() : new THREE.Color(0x3279cf) },
    uHorizonColor: { value: skyU ? skyU.uHorizonColor.value.clone() : new THREE.Color(0xc5def4) },
    uSunDir: { value: skyU ? skyU.uSunDir.value.clone() : new THREE.Vector3(0.692, 0.614, -0.408).normalize() },
    uMoonDir: { value: skyU ? skyU.uMoonDir.value.clone() : new THREE.Vector3(-0.5, 0.4, 0.6).normalize() },
    uDayFactor: { value: skyU ? skyU.uDayFactor.value : 1.0 },
    uGoldenFactor: { value: skyU ? skyU.uGoldenFactor.value : 0.0 },
    uWaterQuality: { value: sky?.waterQuality ?? 0.5 },
    // Up to 4 dam boats packed as vec4(worldX, worldZ, speed, yaw)
    uBoatStates: {
      value: [
        new THREE.Vector4(-120.5, -237.0, 0.0, Math.PI),
        new THREE.Vector4(-155.5, -236.0, 0.0, Math.PI),
        new THREE.Vector4(9999.0, 9999.0, 0.0, 0.0),
        new THREE.Vector4(9999.0, 9999.0, 0.0, 0.0),
      ],
    },
    uSwimmers: {
      value: [
        new THREE.Vector4(9999.0, 9999.0, 0.0, 0.0),
        new THREE.Vector4(9999.0, 9999.0, 0.0, 0.0),
      ],
    },
  };
}

/**
 * Synchronizes sky radiance colors, sun/moon vectors, time, and live boat hull/wake states.
 */
export function syncSharedWaterUniforms(uniforms, sky, timeSec, vehicles = null) {
  if (!uniforms) return;
  uniforms.uTime.value = timeSec;
  if (uniforms.uWaterQuality && sky && typeof sky.waterQuality === 'number') {
    uniforms.uWaterQuality.value = sky.waterQuality;
  }
  const skyU = sky?.skyUniforms;
  if (skyU) {
    uniforms.uSkyTop.value.copy(skyU.uTopColor.value);
    uniforms.uSkyMid.value.copy(skyU.uMidColor.value);
    uniforms.uHorizonColor.value.copy(skyU.uHorizonColor.value);
    uniforms.uSunDir.value.copy(skyU.uSunDir.value);
    uniforms.uMoonDir.value.copy(skyU.uMoonDir.value);
    uniforms.uDayFactor.value = skyU.uDayFactor.value;
    uniforms.uGoldenFactor.value = skyU.uGoldenFactor.value;
  }

  if (vehicles && vehicles.length) {
    let slot = 0;
    for (let i = 0; i < vehicles.length && slot < 4; i++) {
      const v = vehicles[i];
      if (!v || v.type !== 'boat') continue;
      uniforms.uBoatStates.value[slot].set(
        v.group.position.x,
        v.group.position.z,
        v.speed || 0,
        v.group.rotation.y || 0
      );
      slot++;
    }
  }
}

const GLSL_NOISE_AND_WATER_UTILS = /* glsl */`
float hash21w(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vNoise2w(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21w(i);
  float b = hash21w(i + vec2(1.0, 0.0));
  float c = hash21w(i + vec2(0.0, 1.0));
  float d = hash21w(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float waterFoamFbm(vec2 p, float t) {
  vec2 p1 = p * 0.95 + vec2(t * 0.22, -t * 0.17);
  vec2 p2 = mat2(0.8, -0.6, 0.6, 0.8) * (p * 2.15) + vec2(-t * 0.29, t * 0.24);
  float n = vNoise2w(p1) * 0.60 + vNoise2w(p2) * 0.40;
  return smoothstep(0.42, 0.82, n);
}

// Samples waterNormalTex across 3 non-axis-aligned rotated octaves with non-harmonic scales
vec2 sampleMultiDirNormalXZ(sampler2D nMap, vec2 xz, float t, float flowZ, float strength, float camDist) {
  if (camDist > 210.0) return vec2(0.0);
  float distFade = exp(-camDist * 0.0085);

  // Rotations: 23 deg, 67 deg, 112 deg
  vec2 uv1 = (mat2(0.9205, -0.3907, 0.3907, 0.9205) * xz) * 0.043 + vec2(0.019, 0.013 + flowZ * 0.21) * t;
  vec2 uv2 = (mat2(0.3907, -0.9205, 0.9205, 0.3907) * xz) * 0.107 + vec2(-0.023, 0.017 + flowZ * 0.16) * t;

  vec2 n1 = texture2D(nMap, uv1).xy * 2.0 - 1.0;
  vec2 n2 = texture2D(nMap, uv2).xy * 2.0 - 1.0;

  vec2 r1 = mat2(0.9205, 0.3907, -0.3907, 0.9205) * n1;
  vec2 r2 = mat2(0.3907, 0.9205, -0.9205, 0.3907) * n2;
  vec2 sumR = (r1 * 0.48 + r2 * 0.34) * distFade;
  if (camDist <= 85.0) {
    float fineFade = exp(-camDist * 0.018);
    vec2 uv3 = (mat2(-0.3746, -0.9272, 0.9272, -0.3746) * xz) * 0.213 + vec2(0.014, -0.029 + flowZ * 0.12) * t;
    vec2 n3 = texture2D(nMap, uv3).xy * 2.0 - 1.0;
    vec2 r3 = mat2(-0.3746, 0.9272, -0.9272, -0.3746) * n3;
    sumR += r3 * 0.24 * fineFade;
  }
  return sumR * strength * 0.68;
}

// Analytic Rayleigh/Mie Sky + Surrounding Chandil Hills reflection
vec3 sampleSkyAndHillReflection(
  vec3 R,
  vec3 skyTop,
  vec3 skyMid,
  vec3 horizonCol,
  vec3 sunDir,
  float dayFactor,
  float goldenFactor,
  float t,
  float includeHills
) {
  vec3 dir = normalize(vec3(R.x, max(abs(R.y), 0.002), R.z));
  float elev = clamp(dir.y, 0.0, 1.0);
  float tMid = smoothstep(0.0, 0.32, elev);
  float tTop = smoothstep(0.22, 0.86, elev);
  vec3 skyCol = mix(horizonCol, skyMid, tMid);
  skyCol = mix(skyCol, skyTop, tTop);

  // Fast trigonometric cumulus wisps for sky reflection
  vec2 cUv = dir.xz / max(elev + 0.22, 0.22) + vec2(t * 0.012, 0.0);
  float cloudMask = smoothstep(0.18, 0.82, sin(cUv.x * 2.1 + sin(cUv.y * 1.7)) * cos(cUv.y * 2.3 + cos(cUv.x * 1.5)) * 0.5 + 0.5)
    * smoothstep(0.08, 0.35, elev) * (1.0 - smoothstep(0.55, 0.92, elev));
  vec3 cloudTint = mix(vec3(0.26, 0.34, 0.48), vec3(0.96, 0.95, 0.92), dayFactor);
  cloudTint = mix(cloudTint, vec3(0.98, 0.76, 0.56), goldenFactor * 0.45);
  skyCol = mix(skyCol, cloudTint, cloudMask * 0.44);

  // Solar aureole glow
  float sunCos = max(dot(dir, normalize(sunDir)), 0.0001);
  vec3 sunHalo = mix(vec3(1.0, 0.88, 0.65), vec3(1.0, 0.55, 0.25), goldenFactor);
  skyCol += sunHalo * (pow(sunCos, 10.0) * 0.22 + pow(sunCos, 120.0) * 0.85) * dayFactor;

  if (includeHills > 0.5) {
    float az = atan(dir.z, dir.x);
    float ridgeBase = 0.065 + 0.055 * smoothstep(0.3, -0.8, dir.z);
    float ridge = ridgeBase
      + sin(az * 5.0 + 0.7) * 0.028
      + cos(az * 11.0 - 1.3) * 0.016
      + sin(az * 19.0) * 0.008;
    float inHill = 1.0 - smoothstep(ridge - 0.018, ridge + 0.014, elev);
    vec3 hillDay = mix(vec3(0.11, 0.21, 0.14), vec3(0.20, 0.30, 0.21), smoothstep(0.0, ridge, elev));
    vec3 hillNight = vec3(0.03, 0.05, 0.07);
    vec3 hillCol = mix(hillNight, hillDay, dayFactor);
    skyCol = mix(skyCol, hillCol, inHill * 0.88);
  }
  return skyCol;
}
`;

/**
 * Custom GLSL Water ShaderMaterial for Chandil Dam Reservoir (mode 0),
 * Stilling Basin (mode 1), and Subarnarekha City River (mode 2).
 */
export function createOpenWaterMaterial(mode, sharedUniforms, opts = {}) {
  const flowSpeed = opts.flowSpeed ?? (mode === 2 ? 0.52 : mode === 1 ? 0.34 : 0.0);
  const waveAmp = opts.waveAmp ?? (mode === 2 ? 0.022 : mode === 1 ? 0.055 : 0.068);
  const normalStrength = opts.normalStrength ?? (mode === 2 ? 0.34 : 0.38);

  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: sharedUniforms.uTime,
        uNormalMap: sharedUniforms.uNormalMap,
        uSkyTop: sharedUniforms.uSkyTop,
        uSkyMid: sharedUniforms.uSkyMid,
        uHorizonColor: sharedUniforms.uHorizonColor,
        uSunDir: sharedUniforms.uSunDir,
        uMoonDir: sharedUniforms.uMoonDir,
        uDayFactor: sharedUniforms.uDayFactor,
        uGoldenFactor: sharedUniforms.uGoldenFactor,
        uWaterQuality: sharedUniforms.uWaterQuality,
        uBoatStates: sharedUniforms.uBoatStates,
        uSwimmers: sharedUniforms.uSwimmers,
        uMode: { value: mode },
        uFlowSpeed: { value: flowSpeed },
        uWaveAmp: { value: waveAmp },
        uNormalStrength: { value: normalStrength },
      },
    ]),
    fog: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform int uMode;
      uniform float uFlowSpeed;
      uniform float uWaveAmp;
      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      #include <fog_pars_vertex>

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float wx = wp.x;
        float wz = wp.z;
        float t = uTime;

        float fx1 = (uMode == 2) ? 0.24 : 0.085;
        float fz1 = (uMode == 2) ? 0.22 : 0.078;
        float s1 = (uMode == 2) ? 2.8 : 1.75;
        float phShift = uFlowSpeed * t * 3.4;

        // Reduce swell amplitude gently right at concrete dam wall / basin-river junction
        float shoreDamp = 1.0;
        if (uMode == 0) {
          shoreDamp = mix(0.28, 1.0, smoothstep(-222.0, -234.0, wz));
        } else {
          shoreDamp = mix(0.20, 1.0, min(abs(wz + 153.0) * 0.12, 1.0));
        }
        float amp = uWaveAmp * shoreDamp;

        float pA = wx * fx1 + wz * 0.032 + t * s1;
        float pB = wz * fz1 - wx * 0.028 - t * s1 * 0.82 - phShift;
        float pC = (wx + wz) * 0.145 + t * (s1 * 1.35);

        float dy = sin(pA) * amp + cos(pB) * amp * 0.72 + sin(pC) * amp * 0.28;
        float dhdx = cos(pA) * fx1 * amp + sin(pB) * 0.028 * amp * 0.72 + cos(pC) * 0.145 * amp * 0.28;
        float dhdz = cos(pA) * 0.032 * amp - sin(pB) * fz1 * amp * 0.72 + cos(pC) * 0.145 * amp * 0.28;

        wp.y += dy;
        vWorldPos = wp.xyz;
        vWaveNormal = normalize(vec3(-dhdx * 1.8, 1.0, -dhdz * 1.8));

        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform sampler2D uNormalMap;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform float uDayFactor;
      uniform float uGoldenFactor;
      uniform float uWaterQuality;
      uniform vec4 uBoatStates[4];
      uniform vec4 uSwimmers[2];
      uniform int uMode;
      uniform float uFlowSpeed;
      uniform float uNormalStrength;

      varying vec3 vWorldPos;
      varying vec3 vWaveNormal;
      #include <fog_pars_fragment>

      ${GLSL_NOISE_AND_WATER_UTILS}

      // Signed distance to axis-aligned 2D rectangle (negative inside, positive outside)
      float sdBox2D(vec2 p, vec2 c, vec2 halfExt) {
        vec2 d = abs(p - c) - halfExt;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float t = uTime;
        float fNoise = 0.0;
        float fineNoise = 0.5;

        // 1. Multi-directional animated ripple normals with quality & distance LOD
        float camDist = length(cameraPosition - vWorldPos);
        vec2 pertXZ = vec2(0.0);
        if (uWaterQuality >= 0.25) {
          pertXZ = sampleMultiDirNormalXZ(uNormalMap, xz, t, uFlowSpeed, uNormalStrength, camDist);
        } else if (camDist <= 115.0) {
          vec2 uvFast = xz * 0.045 + vec2(0.018, 0.014 + uFlowSpeed * 0.18) * t;
          pertXZ = (texture2D(uNormalMap, uvFast).xy * 2.0 - 1.0) * (uNormalStrength * 0.42 * exp(-camDist * 0.012));
        }

        // Extra turbulent wake & shore disturbance evaluated lazily near shorelines & boats
        float extraFoam = 0.0;
        float shoreDepth = 6.0;
        float shoreFoam = 0.0;
        float pierFoam = 0.0;

        // Interactive concentric swimmer ripples + waterline foam collar (skip on LOW preset)
        if (uWaterQuality >= 0.25) {
          for (int si = 0; si < 2; si++) {
            vec4 sw = uSwimmers[si];
            if (sw.w > 0.5) {
              vec2 sRel = xz - sw.xy;
              float sDist = length(sRel);
              if (sDist < 6.0) {
                vec2 sDir = sDist > 0.02 ? (sRel / sDist) : vec2(0.0, 1.0);
                float actScale = 0.38 + 0.62 * clamp(sw.z / 4.5, 0.0, 1.0);
                float ringWave = sin(sDist * 7.5 - t * 6.2) * exp(-sDist * 0.62) * actScale;
                pertXZ += sDir * ringWave * 0.24;
                float collar = smoothstep(0.72, 0.16, sDist) * (0.45 + 0.55 * sin(sDist * 11.0 - t * 4.5));
                float crest = max(0.0, ringWave) * 0.32 * smoothstep(5.5, 0.4, sDist);
                extraFoam = max(extraFoam, max(collar * 0.55, crest));
              }
            }
          }
        }

        if (uMode == 0) {
          // --- CHANDIL DAM RESERVOIR BATHYMETRY & SHORE CONTACT ---
          // Center dam masonry face sits at Z = -221 (-165..+165), outer wings sit at Z = -227
          float isWing = step(165.0, abs(xz.x));
          float southWallZ = mix(-221.0, -227.0, isWing);
          float dSouth = max(0.0, southWallZ - xz.y);

          // Concrete spillway piers protruding slightly north into water (x = +-15, +-45, +-75, +-105)
          float pierSpace = mod(xz.x + 15.0, 30.0) - 15.0;
          float dPiers = (abs(xz.x) < 112.0)
            ? max(0.0, length(vec2(max(0.0, abs(pierSpace) - 1.6), max(0.0, -222.8 - xz.y))))
            : 99.0;
          dSouth = min(dSouth, dPiers);

          // West stone flank (-260), East stone flank (+222), North natural headland shore (-636)
          float dWest = max(0.0, xz.x - (-260.0));
          float dEast = max(0.0, 222.0 - xz.x);
          float northCurve = -632.0 + sin(xz.x * 0.024) * 10.0 + cos(xz.x * 0.055) * 5.0;
          float dNorth = max(0.0, xz.y - northCurve);

          // Marina Timber Jetty (-151..-125, -243..-223) + submerged steps (-143..-133, -247.5..-242.5)
          float dJettyDeck = max(0.0, sdBox2D(xz, vec2(-138.0, -233.0), vec2(13.0, 10.0)));
          float dJettySteps = max(0.0, sdBox2D(xz, vec2(-138.0, -245.0), vec2(5.0, 2.5)));
          float dJetty = min(dJettyDeck, dJettySteps);

          float dBoundary = min(min(dSouth, min(dWest, dEast)), min(dNorth, dJetty));
          if (dBoundary < 2.2 && uWaterQuality >= 0.25) {
            fNoise = (uWaterQuality >= 0.75 || camDist < 90.0) ? waterFoamFbm(xz * 0.65, t) : 0.6;
            fineNoise = vNoise2w(xz * 1.9 + vec2(t * 0.35, -t * 0.28));
            float wavePulse = 0.65 + 0.35 * sin(t * 2.1 + xz.x * 0.42 + xz.y * 0.32);
            float abutmentBand = (1.0 - smoothstep(0.08, 1.35, dBoundary)) * wavePulse;
            shoreFoam = abutmentBand * fNoise * 0.86;
            float contactRim = (1.0 - smoothstep(0.0, 0.36, dBoundary)) * (0.45 + 0.55 * fineNoise);
            shoreFoam = max(shoreFoam, contactRim * 0.78);
          }
          shoreDepth = clamp(0.32 + dBoundary * 0.44 + (fineNoise - 0.5) * 0.35, 0.22, 13.5);

          // Mooring posts subtle rings only when right beside Jetty
          if (dJetty < 2.0 && uWaterQuality >= 0.25) {
            vec2 posts[4];
            posts[0] = vec2(-150.5, -242.5);
            posts[1] = vec2(-125.5, -242.5);
            posts[2] = vec2(-150.5, -223.5);
            posts[3] = vec2(-125.5, -223.5);
            for (int pi = 0; pi < 4; pi++) {
              float dp = length(xz - posts[pi]);
              if (dp < 1.0) {
                if (fNoise == 0.0) fNoise = waterFoamFbm(xz * 0.65, t);
                float ring = smoothstep(0.95, 0.18, dp) * (0.45 + 0.55 * sin(dp * 9.0 - t * 3.0));
                shoreFoam = max(shoreFoam, max(0.0, ring) * 0.42 * fNoise);
              }
            }
          }

          // Live Boat Hull Collar Shore Foam + Kelvin V-Wake & Prop Churn (skipped on LOW preset)
          if (uWaterQuality >= 0.25) {
            for (int bi = 0; bi < 4; bi++) {
            vec4 bs = uBoatStates[bi];
            if (bs.x > 4000.0) continue;
            vec2 rel = xz - bs.xy;
            if (dot(rel, rel) > 784.0) continue;

            float sy = sin(bs.w);
            float cy = cos(bs.w);
            // fwd = (sin, cos), right = (cos, -sin)
            float localFwd = rel.x * sy + rel.y * cy;
            float localSide = abs(rel.x * cy - rel.y * sy);
            float speedMag = abs(bs.z);

            float bowTaper = 1.0 - smoothstep(0.4, 3.05, localFwd) * 0.86;
            float hullHalfW = 1.08 * bowTaper;
            float dHullX = max(0.0, localSide - hullHalfW);
            float dHullZ = max(0.0, abs(localFwd + 0.05) - 2.95);
            float dHull = length(vec2(dHullX, dHullZ));

            if (dHull < 1.2) {
              if (fNoise == 0.0) fNoise = waterFoamFbm(xz * 0.65, t);
              float boatCollar = (1.0 - smoothstep(0.0, 0.85, dHull)) * (0.35 + 0.65 * fNoise);
              shoreFoam = max(shoreFoam, boatCollar * 0.72);
            }
            shoreDepth = mix(shoreDepth, min(shoreDepth, 1.35), 1.0 - smoothstep(0.0, 2.8, dHull));

            if (speedMag > 0.35 && localFwd < 2.8 && localFwd > -28.0 && localSide < 12.5) {
              if (fNoise == 0.0) fNoise = waterFoamFbm(xz * 0.65, t);
              float spdNorm = clamp(speedMag / 13.0, 0.0, 1.0);
              float wakeDist = max(0.0, -localFwd + 1.8);
              float vArm = 0.58 + wakeDist * 0.28;
              float dArm = abs(localSide - vArm);
              float armW = 0.44 + wakeDist * 0.075;
              float armFade = (1.0 - smoothstep(0.0, 25.0, wakeDist)) * smoothstep(-0.2, 1.1, -localFwd + 2.6);
              float vWake = (1.0 - smoothstep(0.0, armW, dArm)) * armFade * spdNorm * (0.38 + 0.62 * fNoise);
              float dInnerArm = abs(localSide - (0.38 + wakeDist * 0.16));
              float innerWake = (1.0 - smoothstep(0.0, 0.32 + wakeDist * 0.04, dInnerArm)) * armFade * spdNorm * 0.62;

              float propWashX = 1.0 - smoothstep(0.0, 0.95 + wakeDist * 0.078, localSide);
              float propWashZ = smoothstep(-2.4, -3.6, localFwd) * (1.0 - smoothstep(-4.2, -16.5, localFwd));
              float waveChurn = 0.62 + 0.38 * sin(localFwd * 3.8 + t * 7.5 + sin(localSide * 5.0));
              float propFoam = propWashX * propWashZ * spdNorm * (0.45 + 0.55 * fNoise * waveChurn);

              extraFoam = max(extraFoam, max(max(vWake * 0.94, innerWake), propFoam * 0.95));

              float inWakeMask = (1.0 - smoothstep(0.0, vArm + 1.2, localSide)) * armFade * spdNorm;
              vec2 wakeRipple = vec2(sin(localSide * 9.0 - t * 8.0), cos(localFwd * 8.0 + t * 9.5)) * 0.12 * inWakeMask;
              pertXZ += wakeRipple;
            }
          }
          }
        } else if (uMode == 1) {
          // --- CHANDIL DAM STILLING BASIN ---
          float dNorth = max(0.0, xz.y - (-199.0));
          float inRiverMouth = 1.0 - smoothstep(7.5, 11.2, abs(xz.x - (-94.0)));
          float dSouth = mix(max(0.0, -153.0 - xz.y), 6.0, inRiverMouth);
          float dSides = min(max(0.0, xz.x - (-122.0)), max(0.0, 74.0 - xz.x));
          float dWall = min(min(dNorth, dSouth), dSides);
          shoreDepth = clamp(0.45 + dWall * 0.62, 0.38, 4.6);

          float spillZone = (1.0 - smoothstep(-194.5, -181.0, xz.y)) * smoothstep(106.0, 82.0, abs(xz.x + 12.0));
          if (dWall < 1.3 || spillZone > 0.02) {
            fNoise = waterFoamFbm(xz * 0.65, t);
            float rim = 1.0 - smoothstep(0.0, 1.15, dWall);
            shoreFoam = max(rim * fNoise * 0.72, spillZone * (0.28 + 0.72 * fNoise) * 0.84);
            pertXZ += vec2(sin(xz.x * 3.5 + t * 7.0), cos(xz.y * 3.5 - t * 6.5)) * 0.12 * spillZone;
          }
        } else {
          // --- SUBARNAREKHA CITY RIVER (RIVER_X = -94.0) ---
          float bankDist = max(0.0, 9.0 - abs(xz.x - (-94.0)));
          shoreDepth = clamp(0.45 + bankDist * 0.56, 0.38, 4.8);

          if (bankDist < 2.4) {
            fNoise = waterFoamFbm(vec2(xz.x * 1.4, xz.y - t * 2.4) * 0.65, t);
            float bankFoam = (1.0 - smoothstep(0.08, 1.35, bankDist)) * fNoise;
            shoreFoam = bankFoam * 0.64;
            float bz[5];
            bz[0] = -111.0; bz[1] = 0.0; bz[2] = 140.0; bz[3] = 260.0; bz[4] = 340.0;
            for (int bi = 0; bi < 5; bi++) {
              float dPier = max(0.0, abs(xz.y - bz[bi]) - 4.2);
              if (dPier < 5.0 && bankDist < 2.2) {
                pierFoam = max(pierFoam, (1.0 - smoothstep(0.0, 4.2, dPier)) * (1.0 - smoothstep(0.0, 2.2, bankDist)) * 0.42 * fNoise);
              }
            }
            shoreFoam = max(shoreFoam, pierFoam);
          }
        }

        vec3 waveN = normalize(mix(vec3(0.0, 1.0, 0.0), vWaveNormal, exp(-camDist * 0.0055)));
        vec3 N = normalize(waveN + vec3(pertXZ.x, 0.0, pertXZ.y));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float NdotV = clamp(dot(N, V), 0.02, 1.0);

        // 2. Beer-Lambert Depth Color Absorption (deep sapphire-jade lake on Dam Reservoir; coastal turquoise in river/basin)
        float absorb = 1.0 - exp(-shoreDepth * 0.48);
        float isDam = (uMode == 0) ? 1.0 : 0.0;
        vec3 shallowCol = mix(
          mix(vec3(0.015, 0.08, 0.10), vec3(0.09, 0.56, 0.54), uDayFactor),
          mix(vec3(0.008, 0.032, 0.046), vec3(0.045, 0.24, 0.27), uDayFactor),
          isDam
        );
        vec3 deepCol = mix(
          mix(vec3(0.005, 0.024, 0.042), vec3(0.018, 0.22, 0.28), uDayFactor),
          mix(vec3(0.003, 0.012, 0.022), vec3(0.012, 0.105, 0.155), uDayFactor),
          isDam
        );
        float macroDepth = 0.88 + 0.12 * sin(xz.x * 0.031 + cos(xz.y * 0.027) * 1.4);
        vec3 waterBody = mix(shallowCol, deepCol, clamp(absorb * macroDepth, 0.0, 1.0));

        // Subtle warm golden subsurface scatter during dawn/dusk + aerated wake foam tint
        waterBody += vec3(0.028, 0.018, 0.008) * uGoldenFactor * (1.0 - absorb);
        waterBody = mix(waterBody, mix(vec3(0.02, 0.08, 0.12), vec3(0.10, 0.52, 0.52), uDayFactor), extraFoam * 0.36);

        // 3. Schlick Fresnel Sky & Chandil Hill Reflections (properly darkened at Night)
        float fresnel = clamp(0.02 + 0.96 * pow(max(1.0 - NdotV, 0.0001), 5.0), 0.025, 0.78);
        vec3 R = reflect(-V, N);
        float includeHills = (uMode == 0) ? 1.0 : 0.45;
        vec3 reflCol = sampleSkyAndHillReflection(
          R, uSkyTop, uSkyMid, uHorizonColor, uSunDir, uDayFactor, uGoldenFactor, t, includeHills
        );
        float reflScale = mix(0.32, 0.68, uDayFactor);
        vec3 col = mix(waterBody, reflCol, fresnel * reflScale);

        // 4. Sun & Moon Crisp Specular Glints (softened & distance-attenuated so no rectangular glare bars!)
        vec3 Hsun = normalize(normalize(uSunDir) + V);
        float sDot = max(dot(N, Hsun), 0.0001);
        float sunSpecFade = mix(0.22, 1.0, exp(-camDist * 0.0055));
        float glintTight = pow(sDot, 220.0) * 1.35 * sunSpecFade;
        float glintBroad = pow(sDot, 42.0) * 0.16 * sunSpecFade;
        vec3 sunSpecCol = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.72, 0.42), uGoldenFactor);
        col += sunSpecCol * (glintTight + glintBroad) * smoothstep(0.05, 0.45, uDayFactor);

        if (uDayFactor < 0.45) {
          vec3 Hmoon = normalize(normalize(uMoonDir) + V);
          float mDot = max(dot(N, Hmoon), 0.0001);
          float moonGlint = (pow(mDot, 320.0) * 1.15 + pow(mDot, 38.0) * 0.14) * (1.0 - smoothstep(0.08, 0.45, uDayFactor));
          col += vec3(0.68, 0.82, 1.0) * moonGlint;
        }

        // 5. Composite Shore & Wake Foam (properly dimmed at Night)
        float totalFoam = clamp(max(shoreFoam, extraFoam), 0.0, 0.95);
        vec3 foamLit = mix(vec3(0.07, 0.10, 0.14), vec3(0.88, 0.94, 0.98), uDayFactor);
        foamLit = mix(foamLit, vec3(0.98, 0.84, 0.72), uGoldenFactor * 0.30);
        col = mix(col, foamLit, totalFoam);

        float finalAlpha = clamp(0.73 + absorb * 0.23 + fresnel * 0.14 + totalFoam * 0.22, 0.76, 0.98);
        gl_FragColor = vec4(col, finalAlpha);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Upgrades Aqua World MeshPhysicalMaterial pools (`Wave Bay`, `Lazy River`,
 * `Plunge Pools`, `Kids Lagoon`) with 3-octave animated world-XZ normal ripples,
 * depth-based turquoise->sapphire color absorption, Fresnel sky/sun reflections,
 * subtle wall/beach/ripple shore foam, and synced clearcoat ripples — while
 * preserving dynamic 8-ripple vertex/fragment splash waves and Three.js shadows/caustics.
 */
export function attachAquaWorldWaterShader(mat, waterShaderUniforms, sharedUniforms, options = {}) {
  const chopAmp = options.chopAmp || 0.0;
  const flowStrength = options.flowStrength || 0.0;
  const isLazyRiver = Boolean(options.isLazyRiver);
  const isWavePool = Boolean(options.isWavePool);
  const normalScale = options.normalScale ?? (isWavePool ? 0.44 : 0.36);

  mat.customProgramCacheKey = () =>
    `aqua-water-v2-${isWavePool ? 'wave' : isLazyRiver ? 'river' : 'pool'}-${chopAmp.toFixed(3)}-${flowStrength.toFixed(2)}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterShaderUniforms.uWaterTime;
    shader.uniforms.uRipples = waterShaderUniforms.uRipples;
    shader.uniforms.uSkyTop = sharedUniforms.uSkyTop;
    shader.uniforms.uSkyMid = sharedUniforms.uSkyMid;
    shader.uniforms.uHorizonColor = sharedUniforms.uHorizonColor;
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uDayFactor = sharedUniforms.uDayFactor;
    shader.uniforms.uGoldenFactor = sharedUniforms.uGoldenFactor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWaterTime;
        uniform vec4 uRipples[8];
        varying vec2 vWpUv;
        varying vec3 vWpWorldPos;
        varying vec3 vWpWorldNormal;
        varying float vWpRippleCrest;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWpUv = uv;
        vWpWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        vec4 wpWorldTmp = modelMatrix * vec4(transformed, 1.0);
        float rippleDh = 0.0;
        float rippleFoam = 0.0;
        for (int ri = 0; ri < 8; ri++) {
          float age = uWaterTime - uRipples[ri].z;
          float amp = uRipples[ri].w;
          if (age >= 0.0 && age < 4.2 && amp > 0.01) {
            float d = length(wpWorldTmp.xz - uRipples[ri].xy);
            float front = age * 4.8;
            float ringEnv = exp(-abs(d - front) * 0.72) * exp(-age * 0.85) * exp(-d * 0.14);
            float wave = sin(d * 5.2 - age * 11.5);
            rippleDh += wave * ringEnv * 0.11 * amp;
            rippleFoam += clamp(wave, 0.0, 1.0) * ringEnv * 0.85 * amp;
          }
        }
        float microChop = (
          sin(wpWorldTmp.x * 2.1 + uWaterTime * 2.4) * cos(wpWorldTmp.z * 2.3 - uWaterTime * 2.0) +
          0.5 * sin((wpWorldTmp.x + wpWorldTmp.z) * 3.4 - uWaterTime * 3.1)
        ) * ${chopAmp.toFixed(4)};
        transformed.y += rippleDh + microChop;
        vWpWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWpRippleCrest = clamp(rippleFoam, 0.0, 1.0);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWaterTime;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyMid;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform float uDayFactor;
        uniform float uGoldenFactor;
        varying vec2 vWpUv;
        varying vec3 vWpWorldPos;
        varying vec3 vWpWorldNormal;
        varying float vWpRippleCrest;
        vec3 gWpWorldN = vec3(0.0, 1.0, 0.0);
        ${GLSL_NOISE_AND_WATER_UTILS}
        float wpBoxEdge(vec2 p, vec2 minP, vec2 maxP) {
          vec2 d = min(p - minP, maxP - p);
          return max(0.0, min(d.x, d.y));
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Local Aqua World coordinates (WP_OX = -472, WP_OZ = -130)
        vec2 wpL = vWpWorldPos.xz + vec2(472.0, 130.0);
        float wpWallDist = 1.6;
        float wpDepthM = 1.4;
        ${
          isLazyRiver
            ? `
        wpWallDist = min(vWpUv.x, 1.0 - vWpUv.x) * 5.70;
        wpDepthM = clamp(0.45 + wpWallDist * 0.52, 0.40, 1.65);
        `
            : isWavePool
              ? `
        float wpEdge = wpBoxEdge(wpL, vec2(192.0, 196.0), vec2(226.0, 247.0));
        float beachDepth = smoothstep(196.0, 212.0, wpL.y) * 1.45 + 0.15;
        wpWallDist = min(wpEdge, smoothstep(196.0, 200.5, wpL.y) * 3.0);
        wpDepthM = beachDepth;
        `
              : `
        // Catch pools (190..226,174..189), (190..202,158..173) & Kids pool (236..268,156..178)
        float dP1 = wpBoxEdge(wpL, vec2(190.0, 174.0), vec2(226.0, 189.0));
        float dP2 = wpBoxEdge(wpL, vec2(190.0, 158.0), vec2(202.0, 173.0));
        float dPK = wpBoxEdge(wpL, vec2(236.0, 156.0), vec2(268.0, 178.0));
        wpWallDist = (wpL.x > 230.0) ? dPK : (wpL.y > 173.5 ? dP1 : dP2);
        wpDepthM = clamp(0.40 + wpWallDist * 0.45, 0.38, 1.85);
        `
        }

        // Depth-based crystal shallow turquoise -> rich deep sapphire-blue absorption
        float wpAbsorb = 1.0 - exp(-wpDepthM * 0.88);
        vec3 wpShallow = mix(vec3(0.05, 0.34, 0.42), vec3(0.20, 0.94, 0.96), uDayFactor);
        vec3 wpDeep = mix(vec3(0.01, 0.12, 0.28), vec3(0.02, 0.34, 0.68), uDayFactor);
        vec3 depthTint = mix(wpShallow, wpDeep, wpAbsorb);
        ${
          isWavePool
            ? `diffuseColor.rgb = mix(depthTint, diffuseColor.rgb, 0.34);`
            : `diffuseColor.rgb = mix(depthTint, diffuseColor.rgb * 0.94, 0.22);`
        }

        // Crisp aerated white splash foam along coping edges, shallow swash beach, & ripple crests
        float wallFoam = 0.0;
        if (wpWallDist < 0.78) {
          float wpFoamN = waterFoamFbm(vWpWorldPos.xz * 1.65, uWaterTime);
          wallFoam = (1.0 - smoothstep(0.04, 0.68, wpWallDist)) * (0.35 + 0.65 * wpFoamN) * 0.68;
        }
        float splashFoamMask = clamp(max(wallFoam, vWpRippleCrest * 0.86), 0.0, 0.94);
        vec3 aeratedWhite = mix(vec3(0.45, 0.58, 0.68), vec3(0.96, 0.995, 1.0), uDayFactor);
        diffuseColor.rgb = mix(diffuseColor.rgb, aeratedWhite, splashFoamMask);
        diffuseColor.a = clamp(0.70 + wpAbsorb * 0.22 + splashFoamMask * 0.22, 0.72, 0.96);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#ifdef USE_NORMALMAP
        {
          vec2 wpPert = sampleMultiDirNormalXZ(normalMap, vWpWorldPos.xz, uWaterTime, ${flowStrength.toFixed(2)} * 0.55, ${normalScale.toFixed(3)}, length(cameraPosition - vWpWorldPos));
          gWpWorldN = normalize(vWpWorldNormal + vec3(wpPert.x, 0.0, wpPert.y));
          normal = normalize((viewMatrix * vec4(gWpWorldN, 0.0)).xyz);
          if (!gl_FrontFacing) normal = -normal;
        }
        #else
          gWpWorldN = normalize(vWpWorldNormal);
          #include <normal_fragment_maps>
        #endif`
      )
      .replace(
        '#include <clearcoat_normal_fragment_maps>',
        `#include <clearcoat_normal_fragment_maps>
        #ifdef USE_CLEARCOAT
          clearcoatNormal = normal;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec3 wpViewDir = normalize(cameraPosition - vWpWorldPos);
        vec3 wpWorldNrm = gWpWorldN;
        float wpNdotV = max(dot(wpWorldNrm, wpViewDir), 0.04);
        float wpF = clamp(0.03 + 0.97 * pow(max(1.0 - wpNdotV, 0.0001), 4.6), 0.03, 0.84);
        vec3 wpReflDir = reflect(-wpViewDir, wpWorldNrm);
        vec3 wpSkyRefl = sampleSkyAndHillReflection(
          wpReflDir, uSkyTop, uSkyMid, uHorizonColor, uSunDir, uDayFactor, uGoldenFactor, uWaterTime, 0.45
        );
        vec3 wpHalf = normalize(normalize(uSunDir) + wpViewDir);
        float wpSpec = pow(max(dot(wpWorldNrm, wpHalf), 0.0001), 420.0) * 1.95 * smoothstep(0.08, 0.48, uDayFactor);

        float flowBand = pow(max(0.0001, sin(vWpUv.x * 16.0 + sin(vWpUv.y * 3.0 - uWaterTime * 2.6)) * sin(vWpUv.y * 2.4 - uWaterTime * 4.2)), 4.0);
        totalEmissiveRadiance += wpSkyRefl * wpF * (0.28 + 0.14 * uDayFactor);
        totalEmissiveRadiance += vec3(1.0, 0.96, 0.88) * wpSpec;
        totalEmissiveRadiance += vec3(0.88, 0.98, 1.0) * vWpRippleCrest * (0.24 + 0.24 * uDayFactor);
        totalEmissiveRadiance += vec3(0.58, 0.92, 1.0) * flowBand * 0.24 * ${flowStrength.toFixed(2)};`
      );
  };
}
