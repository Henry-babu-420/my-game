import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function fract(x) {
  return x - Math.floor(x);
}

function hash2(ix, iy, seed = 1) {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return fract(n);
}

// Periodic value noise wrapping cleanly on [0, period) so textures tile seamlessly
function periodicNoise(u, v, period, seed = 1) {
  const x = u * period;
  const y = v * period;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const x0 = ((ix % period) + period) % period;
  const y0 = ((iy % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;

  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbmPeriodic(u, v, basePeriod, octaves = 4, seed = 1) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = basePeriod;
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicNoise(u, v, p, seed + o * 19.3);
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / Math.max(norm, 1e-6);
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function makeDataTexture(data, size, { colorSpace = THREE.NoColorSpace, repeatX = 1, repeatY = 1 } = {}) {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalAndRoughnessFromField(size, sampleFn, {
  normalStrength = 2.4,
  repeatX = 1,
  repeatY = 1,
  includeDiffuse = false,
} = {}) {
  const heights = new Float32Array(size * size);
  const roughnessData = new Uint8Array(size * size * 4);
  const diffuseData = includeDiffuse ? new Uint8Array(size * size * 4) : null;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const res = sampleFn(u, v);
      heights[idx] = res.h;

      const rByte = clampByte(res.r * 255);
      const o = idx * 4;
      roughnessData[o] = rByte;
      roughnessData[o + 1] = rByte;
      roughnessData[o + 2] = rByte;
      roughnessData[o + 3] = 255;

      if (diffuseData && res.c) {
        diffuseData[o] = clampByte(res.c[0]);
        diffuseData[o + 1] = clampByte(res.c[1]);
        diffuseData[o + 2] = clampByte(res.c[2]);
        diffuseData[o + 3] = 255;
      }
    }
  }

  const normalData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const tl = heights[ym * size + xm];
      const t = heights[ym * size + x];
      const tr = heights[ym * size + xp];
      const l = heights[y * size + xm];
      const r = heights[y * size + xp];
      const bl = heights[yp * size + xm];
      const b = heights[yp * size + x];
      const br = heights[yp * size + xp];

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dx * normalStrength;
      let ny = -dy * normalStrength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const o = (y * size + x) * 4;
      normalData[o] = clampByte((nx * 0.5 + 0.5) * 255);
      normalData[o + 1] = clampByte((ny * 0.5 + 0.5) * 255);
      normalData[o + 2] = clampByte((nz * 0.5 + 0.5) * 255);
      normalData[o + 3] = 255;
    }
  }

  const normalMap = makeDataTexture(normalData, size, { colorSpace: THREE.NoColorSpace, repeatX, repeatY });
  const roughnessMap = makeDataTexture(roughnessData, size, { colorSpace: THREE.NoColorSpace, repeatX, repeatY });
  const map = diffuseData
    ? makeDataTexture(diffuseData, size, { colorSpace: THREE.SRGBColorSpace, repeatX, repeatY })
    : null;

  return { map, normalMap, roughnessMap };
}

function copyRepeat(tex, sourceTex) {
  if (!tex || !sourceTex) return tex;
  tex.repeat.copy(sourceTex.repeat);
  tex.wrapS = sourceTex.wrapS;
  tex.wrapT = sourceTex.wrapT;
  return tex;
}

/**
 * Generates matching tangent-space normalMap and roughnessMap pairs (plus new
 * organic rock, bark, foliage PBR tri-sets) aligned cleanly with existing
 * world texture repeat factors. Works identically in Chromium and Node mocks.
 */
export function buildPBRMapsForWorld(base) {
  const groundPBR = buildNormalAndRoughnessFromField(192, (u, v) => {
    const macro = fbmPeriodic(u, v, 6, 4, 11);
    const blade = fbmPeriodic(u, v, 28, 3, 29);
    const clump = fbmPeriodic(u, v, 14, 3, 43);
    const h = macro * 0.45 + blade * 0.35 + clump * 0.20;
    const r = 0.74 + macro * 0.16 + (1 - blade) * 0.08;
    return { h, r: Math.min(0.98, r) };
  }, { normalStrength: 3.4 });
  copyRepeat(groundPBR.normalMap, base.groundTex);
  copyRepeat(groundPBR.roughnessMap, base.groundTex);

  // Dry Matte Asphalt: fine stone aggregate micro-relief + subtle tire wear (zero puddles / zero crumpled waves!)
  const roadPBR = buildNormalAndRoughnessFromField(256, (u, v) => {
    const aggregate = fbmPeriodic(u, v, 44, 2, 37);
    const fineGrit = fbmPeriodic(u, v, 64, 2, 41);
    const wheelTrack =
      Math.exp(-((u - 0.23) ** 2) / 0.0085) +
      Math.exp(-((u - 0.37) ** 2) / 0.0085) +
      Math.exp(-((u - 0.63) ** 2) / 0.0085) +
      Math.exp(-((u - 0.77) ** 2) / 0.0085);
    const h = 0.5 + (aggregate * 0.55 + fineGrit * 0.45 - 0.5) * 0.22;
    const r = Math.max(0.85, Math.min(0.95, 0.91 - wheelTrack * 0.04 + aggregate * 0.04));
    return { h, r };
  }, { normalStrength: 0.48 });
  copyRepeat(roadPBR.normalMap, base.roadTex);
  copyRepeat(roadPBR.roughnessMap, base.roadTex);

  // Clean Brushed Sunlit Concrete Sidewalk Slabs + Thin Crisp Expansion Joints
  const sidewalkPBR = buildNormalAndRoughnessFromField(192, (u, v) => {
    const sx = fract(u * 4);
    const sy = fract(v * 4);
    const seam = (sx < 0.025 || sx > 0.975 || sy < 0.025 || sy > 0.975) ? 1 : 0;
    const grit = fbmPeriodic(u, v, 16, 2, 61);
    const r = seam ? 0.95 : (0.85 + grit * 0.08);
    return { h: seam ? 0.28 : 0.62 + grit * 0.14, r: Math.min(0.95, r) };
  }, { normalStrength: 0.65 });
  copyRepeat(sidewalkPBR.normalMap, base.sidewalkTex);
  copyRepeat(sidewalkPBR.roughnessMap, base.sidewalkTex);

  // Station Platform Concrete Slabs: expansion joints, worn footpaths, damp cleaning/puddle sheen
  const platformPBR = buildNormalAndRoughnessFromField(192, (u, v) => {
    const sx = fract(u * 4);
    const sy = fract(v * 4);
    const joint = (sx < 0.028 || sy < 0.028) ? 1 : 0;
    const grit = fbmPeriodic(u, v, 20, 4, 83);
    const wear = fbmPeriodic(u, v, 4, 3, 91);
    const h = joint ? 0.08 : 0.65 + grit * 0.32;
    const r = joint ? 0.95 : Math.max(0.24, Math.min(0.88, 0.72 - (wear > 0.56 ? (wear - 0.56) * 1.15 : 0) + grit * 0.10));
    return { h, r };
  }, { normalStrength: 2.9 });
  if (base.platformTex) {
    copyRepeat(platformPBR.normalMap, base.platformTex);
    copyRepeat(platformPBR.roughnessMap, base.platformTex);
  }

  const concretePBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const seamY = Math.abs(fract(v * 3) - 0.5) > 0.47 ? 1 : 0;
    const seamX = Math.abs(fract(u * 2) - 0.5) > 0.475 ? 1 : 0;
    const grain = fbmPeriodic(u, v, 14, 4, 73);
    return { h: grain * 0.55 - (seamY || seamX ? 0.35 : 0), r: 0.72 + grain * 0.18 };
  }, { normalStrength: 2.3 });
  copyRepeat(concretePBR.normalMap, base.concreteTex);
  copyRepeat(concretePBR.roughnessMap, base.concreteTex);

  // Weathered Plastered Concrete: trowel swirls, fine sand aggregate, hairline crazing & rain-streak micro-roughness
  const plasterPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const trowel = fbmPeriodic(u, v, 8, 4, 89);
    const stipple = fbmPeriodic(u, v, 32, 3, 97);
    const streak = fbmPeriodic(u * 2.5, v * 0.35, 14, 3, 103);
    const dampPatch = Math.max(0, (fbmPeriodic(u, v, 3, 3, 107) - 0.56) / 0.18);
    const h = trowel * 0.44 + stipple * 0.34 + streak * 0.12;
    const r = Math.max(0.58, Math.min(0.95, 0.80 + trowel * 0.10 - Math.min(1, dampPatch) * 0.16 + stipple * 0.06));
    return { h, r };
  }, { normalStrength: 2.25 });
  copyRepeat(plasterPBR.normalMap, base.plasterTex);
  copyRepeat(plasterPBR.roughnessMap, base.plasterTex);

  // Building facade: smooth sky-reflecting glass panes inside deeply recessed concrete frames + plastered wall piers
  const facadePBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const fu = fract(u * 4);
    const fv = fract(v * 4);
    const isWindow = fu > 0.18 && fu < 0.82 && fv > 0.18 && fv < 0.82;
    const wallGrain = fbmPeriodic(u, v, 20, 3, 109);
    if (isWindow) {
      return { h: 0.14, r: 0.10 };
    }
    return { h: 0.74 + wallGrain * 0.26, r: 0.80 + wallGrain * 0.14 };
  }, { normalStrength: 3.6 });
  copyRepeat(facadePBR.normalMap, base.buildingFacadeTex);
  copyRepeat(facadePBR.roughnessMap, base.buildingFacadeTex);

  // Carved Bansi Paharpur Nagara Sandstone: hand-chiselled ashlar reliefs, ornamental rosettes & natural stone strata
  const sandstonePBR = buildNormalAndRoughnessFromField(192, (u, v) => {
    const row = Math.floor(v * 8);
    const uShift = fract(u * 4 + (row % 2) * 0.5);
    const vBlock = fract(v * 8);
    const mortar = uShift < 0.036 || uShift > 0.964 || vBlock < 0.055 || vBlock > 0.945;
    const chiselRib = (row % 3 === 1) ? Math.abs(Math.sin(u * Math.PI * 2 * 24)) * 0.18 : 0.0;
    const lotusBand = (row % 4 === 2) ? Math.max(0, Math.cos((uShift - 0.5) * Math.PI * 6) * Math.sin(vBlock * Math.PI)) * 0.22 : 0.0;
    const grain = fbmPeriodic(u, v, 18, 4, 131);
    const bedStrata = Math.sin(v * Math.PI * 2 * 6 + grain * 2.1) * 0.08;
    const h = mortar ? 0.08 : 0.64 + grain * 0.24 + chiselRib + lotusBand + bedStrata;
    const r = mortar ? 0.95 : Math.max(0.46, Math.min(0.90, 0.70 + (1 - grain) * 0.18 - lotusBand * 0.18));
    return { h, r };
  }, { normalStrength: 3.6 });
  copyRepeat(sandstonePBR.normalMap, base.sandstoneTex);
  copyRepeat(sandstonePBR.roughnessMap, base.sandstoneTex);

  const marblePBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const gx = fract(u * 3);
    const gy = fract(v * 3);
    const grout = gx < 0.035 || gy < 0.035;
    const vein = fbmPeriodic(u + Math.sin(v * Math.PI * 2) * 0.12, v, 6, 4, 151);
    return { h: grout ? 0.2 : 0.82 + vein * 0.08, r: grout ? 0.84 : 0.14 + vein * 0.12 };
  }, { normalStrength: 1.8 });
  copyRepeat(marblePBR.normalMap, base.marbleFloorTex);
  copyRepeat(marblePBR.roughnessMap, base.marbleFloorTex);

  const runwayPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const grit = fbmPeriodic(u, v, 24, 3, 173);
    const fineGrain = fbmPeriodic(u, v, 42, 2, 181);
    const trackL = Math.exp(-(((u - 0.41) / 0.055) ** 2));
    const trackR = Math.exp(-(((u - 0.59) / 0.055) ** 2));
    const trackC = Math.exp(-(((u - 0.50) / 0.025) ** 2)) * 0.55;
    const rubber = Math.min(1, trackL + trackR + trackC);
    const rubberPolished = rubber * (0.28 + 0.10 * fbmPeriodic(u, v, 10, 2, 179));
    return {
      h: 0.52 + grit * (0.28 - rubber * 0.14) + fineGrain * 0.16,
      r: Math.max(0.42, 0.85 - rubberPolished + grit * 0.10),
    };
  }, { normalStrength: 2.1 });
  copyRepeat(runwayPBR.normalMap, base.runwayTex);
  copyRepeat(runwayPBR.roughnessMap, base.runwayTex);

  // Large-scale Airport Apron Concrete Slabs: smooth pour transitions, subtle hairline seams & low-roughness oil/rubber wear patches
  const airportApronPBR = buildNormalAndRoughnessFromField(192, (u, v) => {
    const grit = fbmPeriodic(u, v, 20, 4, 211);
    const pour = fbmPeriodic(u, v, 2, 3, 223);
    const seamU = Math.min(fract(u * 2), 1 - fract(u * 2)) < 0.008;
    const seamV = Math.min(fract(v * 2), 1 - fract(v * 2)) < 0.008;
    const oilSpot = Math.max(0, (fbmPeriodic(u, v, 3, 3, 229) - 0.56) / 0.16);
    const h = (seamU || seamV) ? 0.48 : 0.62 + grit * 0.22 + pour * 0.10;
    const r = (seamU || seamV) ? 0.86 : Math.max(0.32, Math.min(0.88, 0.78 - Math.min(1, oilSpot) * 0.34 + grit * 0.10));
    return { h, r };
  }, { normalStrength: 1.05 });
  if (base.airportApronTex) {
    copyRepeat(airportApronPBR.normalMap, base.airportApronTex);
    copyRepeat(airportApronPBR.roughnessMap, base.airportApronTex);
  }

  // Seamless wave ripples for reservoir and river sunlight glints
  const waterPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const w1 = Math.sin((u * 6 + v * 3) * Math.PI * 2) * 0.35;
    const w2 = Math.cos((u * 4 - v * 7) * Math.PI * 2) * 0.25;
    const micro = fbmPeriodic(u, v, 16, 3, 193) * 0.4;
    return { h: 0.5 + (w1 + w2) * 0.4 + micro * 0.35, r: 0.07 + micro * 0.08 };
  }, { normalStrength: 2.6 });
  copyRepeat(waterPBR.normalMap, base.waterTex);
  copyRepeat(waterPBR.roughnessMap, base.waterTex);

  // Jharkhand Quartzite / Gneiss Craggy Rock diffuse + normal + roughness (mountains & outcrops)
  const rockPBR = buildNormalAndRoughnessFromField(256, (u, v) => {
    const bedWarp = fbmPeriodic(u, v, 4, 3, 203) * 0.42;
    const strataWave = Math.sin((v * 3.0 + bedWarp) * Math.PI * 2) * 0.5 + 0.5;
    const strataDetail = fbmPeriodic(u, v, 7, 4, 211);
    const crackRaw = Math.abs(fbmPeriodic(u, v, 9, 4, 227) - 0.5) * 2.0;
    const fracture = Math.pow(Math.min(1, crackRaw * 1.95), 0.72);
    const grit = fbmPeriodic(u, v, 28, 3, 241);
    const h = strataWave * 0.14 + strataDetail * 0.42 + fracture * 0.30 + grit * 0.14;
    const r = Math.min(0.96, 0.64 + (1 - fracture) * 0.24 + grit * 0.08);
    const baseTone = 84 + strataDetail * 58 + strataWave * 12 + fracture * 26 - (1 - grit) * 16;
    const ochreMix = Math.max(0, 0.52 - strataDetail) * 0.32;
    const mossMix = Math.max(0, 0.38 - strataDetail) * 0.65;
    const cr = baseTone * (1 - mossMix) + 58 * mossMix + 24 * ochreMix;
    const cg = (baseTone - 2) * (1 - mossMix) + 80 * mossMix + 10 * ochreMix;
    const cb = (baseTone - 10) * (1 - mossMix) + 46 * mossMix - 8 * ochreMix;
    return { h, r, c: [cr, cg, cb] };
  }, { normalStrength: 4.2, repeatX: 2, repeatY: 2, includeDiffuse: true });

  // Botanical Leaf-Bough Cutout Texture (RGBA alpha-masked ragged foliage sprigs + normals/roughness)
  const leafSize = 128;
  const leafDiffuse = new Uint8Array(leafSize * leafSize * 4);
  const leafRough = new Uint8Array(leafSize * leafSize * 4);
  const leafHeights = new Float32Array(leafSize * leafSize);
  const leafNormal = new Uint8Array(leafSize * leafSize * 4);

  const sprigs = [
    [0.50, 0.50, 0.46],
    [0.28, 0.46, 0.30],
    [0.72, 0.48, 0.30],
    [0.42, 0.24, 0.29],
    [0.60, 0.26, 0.28],
    [0.30, 0.70, 0.28],
    [0.68, 0.68, 0.28],
    [0.50, 0.78, 0.26],
    [0.22, 0.32, 0.22],
    [0.78, 0.32, 0.22],
  ];
  for (let y = 0; y < leafSize; y++) {
    const v = y / (leafSize - 1);
    for (let x = 0; x < leafSize; x++) {
      const u = x / (leafSize - 1);
      const jitter = fbmPeriodic(u, v, 10, 3, 331);
      const microLeaf = fbmPeriodic(u, v, 24, 2, 349);
      let cov = 0;
      for (const [cx, cy, rad] of sprigs) {
        const d = Math.hypot((u - cx) * 1.05, (v - cy) * 1.12);
        const edge = rad * (0.76 + jitter * 0.52 + (microLeaf - 0.5) * 0.22);
        if (d < edge) cov = Math.max(cov, (edge - d) / Math.max(edge, 0.01));
      }
      const alpha = cov > 0.07 ? 255 : 0;
      const lit = 0.64 + (1.0 - v) * 0.36 + microLeaf * 0.22;
      const idx = (y * leafSize + x) * 4;
      leafDiffuse[idx] = clampByte(90 * lit);
      leafDiffuse[idx + 1] = clampByte(162 * lit);
      leafDiffuse[idx + 2] = clampByte(66 * lit);
      leafDiffuse[idx + 3] = alpha;

      const rb = clampByte((0.46 + (1 - microLeaf) * 0.32) * 255);
      leafRough[idx] = rb;
      leafRough[idx + 1] = rb;
      leafRough[idx + 2] = rb;
      leafRough[idx + 3] = 255;
      leafHeights[y * leafSize + x] = cov * 0.65 + microLeaf * 0.35;
    }
  }
  for (let y = 0; y < leafSize; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(leafSize - 1, y + 1);
    for (let x = 0; x < leafSize; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(leafSize - 1, x + 1);
      const dx = leafHeights[y * leafSize + xp] - leafHeights[y * leafSize + xm];
      const dy = leafHeights[yp * leafSize + x] - leafHeights[ym * leafSize + x];
      let nx = -dx * 3.6;
      let ny = -dy * 3.6;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const o = (y * leafSize + x) * 4;
      leafNormal[o] = clampByte((nx * inv * 0.5 + 0.5) * 255);
      leafNormal[o + 1] = clampByte((ny * inv * 0.5 + 0.5) * 255);
      leafNormal[o + 2] = clampByte((nz * inv * 0.5 + 0.5) * 255);
      leafNormal[o + 3] = 255;
    }
  }
  const leafCanopyTex = makeDataTexture(leafDiffuse, leafSize, { colorSpace: THREE.SRGBColorSpace });
  leafCanopyTex.wrapS = THREE.ClampToEdgeWrapping;
  leafCanopyTex.wrapT = THREE.ClampToEdgeWrapping;
  const leafCanopyNormalTex = makeDataTexture(leafNormal, leafSize, { colorSpace: THREE.NoColorSpace });
  const leafCanopyRoughnessTex = makeDataTexture(leafRough, leafSize, { colorSpace: THREE.NoColorSpace });

  // Vertical bark furrows diffuse + normal + roughness
  const barkPBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const furrow = fbmPeriodic(u * 1.0, v * 0.25, 10, 4, 263);
    const ridge = Math.sin(u * Math.PI * 2 * 14 + furrow * 3.2) * 0.5 + 0.5;
    const detail = fbmPeriodic(u, v, 20, 3, 277);
    const h = ridge * 0.65 + detail * 0.35;
    const r = 0.84 + (1 - ridge) * 0.12;
    const shade = 62 + ridge * 46 + detail * 16;
    return { h, r: Math.min(0.98, r), c: [shade * 1.05, shade * 0.82, shade * 0.62] };
  }, { normalStrength: 3.8, repeatX: 2, repeatY: 3, includeDiffuse: true });

  // Lush foliage canopy cluster diffuse + normal + roughness
  const foliagePBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const clump = fbmPeriodic(u, v, 10, 4, 307);
    const leaf = fbmPeriodic(u, v, 28, 2, 313);
    const h = clump * 0.6 + leaf * 0.4;
    const r = 0.58 + (1 - leaf) * 0.28;
    const shade = 0.62 + clump * 0.58 + (leaf - 0.5) * 0.25;
    return {
      h,
      r: Math.min(0.94, r),
      c: [72 * shade, 128 * shade, 60 * shade],
    };
  }, { normalStrength: 3.2, repeatX: 2, repeatY: 2, includeDiffuse: true });

  // Weathered Indian Red-Terracotta Brickwork (running bond + recessed coarse lime mortar + soot/damp weathering)
  const brickPBR = buildNormalAndRoughnessFromField(192, (u, v) => {
    const rows = 10;
    const cols = 5;
    const rIdx = Math.floor(v * rows);
    const bu = fract(u * cols + (rIdx % 2) * 0.5);
    const bv = fract(v * rows);
    const mortar = bu < 0.065 || bu > 0.935 || bv < 0.12 || bv > 0.88;
    const clay = fbmPeriodic(u, v, 16, 4, 383);
    const chip = fbmPeriodic(u, v, 28, 2, 397);
    const weather = fbmPeriodic(u, v, 3, 3, 409);
    const brickSeed = fract(Math.sin(rIdx * 19.7 + Math.floor(u * cols + (rIdx % 2) * 0.5) * 43.1) * 43758.5);
    const h = mortar ? 0.10 + chip * 0.14 : 0.68 + clay * 0.22 - (chip < 0.22 ? 0.24 : 0);
    const r = mortar ? 0.96 : Math.min(0.95, 0.78 + (1 - clay) * 0.14);
    const toneShift = (brickSeed - 0.5) * 26 - (1 - weather) * 22;
    const cr = mortar ? 162 + chip * 20 : 148 + clay * 22 + toneShift;
    const cg = mortar ? 156 + chip * 18 : 96 + clay * 16 + toneShift * 0.55;
    const cb = mortar ? 146 + chip * 16 : 78 + clay * 14 + toneShift * 0.45;
    return { h, r, c: [cr, cg, cb] };
  }, { normalStrength: 3.4, repeatX: 2, repeatY: 2, includeDiffuse: true });

  // Corrugated Metal Sheet & Rolled Shop Shutter (sinusoidal ribs + horizontal lap seams + zinc/oxidation texture)
  const corrugatedPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const rib = Math.sin(u * Math.PI * 2 * 14) * 0.5 + 0.5;
    const lapSeam = Math.min(fract(v * 2), 1 - fract(v * 2)) < 0.03;
    const patina = fbmPeriodic(u, v, 10, 3, 419);
    const fine = fbmPeriodic(u, v, 30, 2, 431);
    const h = (lapSeam ? 0.22 : 0.20 + rib * 0.70) + fine * 0.08;
    const rust = Math.max(0, (patina - 0.64) / 0.24);
    const r = Math.min(0.86, 0.36 + rust * 0.42 + (1 - rib) * 0.08);
    const baseG = 182 + rib * 34 + (fine - 0.5) * 14;
    const cr = baseG * (1 - rust * 0.28) + 128 * rust * 0.28;
    const cg = baseG * (1 - rust * 0.44) + 78 * rust * 0.44;
    const cb = (baseG + 6) * (1 - rust * 0.55) + 56 * rust * 0.55;
    return { h, r, c: [cr, cg, cb] };
  }, { normalStrength: 3.5, repeatX: 2, repeatY: 1, includeDiffuse: true });

  // Horizontal Rolled Shop Shutter (dense slats for commercial shops & bazaar garages)
  const shutterPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const slat = Math.sin(v * Math.PI * 2 * 18) * 0.5 + 0.5;
    const crease = fract(v * 18) < 0.12 ? 0.18 : 0.85;
    const grime = fbmPeriodic(u, v, 8, 3, 443);
    const h = slat * 0.58 * crease + grime * 0.14;
    const r = Math.min(0.85, 0.38 + (1 - crease) * 0.28 + grime * 0.16);
    const shade = 152 + slat * 32 - (1 - crease) * 28 + (grime - 0.5) * 18;
    return { h, r, c: [shade * 0.96, shade * 1.0, shade * 1.05] };
  }, { normalStrength: 3.2, repeatX: 1, repeatY: 1, includeDiffuse: true });

  // Sheesham / Teak Wood Planks (soft natural timber grain & plank seams — zero harsh stripes)
  const woodPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const plankSeam = fract(v * 3) < 0.025 ? 0.35 : 1.0;
    const warp = fbmPeriodic(u * 0.4, v * 2.0, 5, 3, 461) * 0.28;
    const ring = Math.sin((v * 8 + warp) * Math.PI * 2) * 0.5 + 0.5;
    const fiber = fbmPeriodic(u * 0.35, v * 3.0, 18, 2, 467);
    const h = plankSeam * (0.50 + ring * 0.22 + fiber * 0.18);
    const r = plankSeam < 0.5 ? 0.86 : 0.44 + (1 - ring) * 0.16 + fiber * 0.10;
    const grain = 0.88 + ring * 0.14 + (fiber - 0.5) * 0.10;
    const seamDark = plankSeam < 0.5 ? 0.68 : 1.0;
    return { h, r, c: [176 * grain * seamDark, 128 * grain * seamDark, 84 * grain * seamDark] };
  }, { normalStrength: 1.45, repeatX: 1, repeatY: 1, includeDiffuse: true });

  // Brushed Stainless Steel (canteen counters, bar fascia, kettle bases, station trims)
  const steelPBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const brush = fbmPeriodic(u * 0.25, v * 8.0, 28, 2, 479);
    const micro = fbmPeriodic(u, v, 32, 2, 487);
    return { h: 0.48 + brush * 0.38 + micro * 0.14, r: 0.20 + brush * 0.12 };
  }, { normalStrength: 1.4, repeatX: 2, repeatY: 2 });

  // Reflective Dark Club Porcelain / Slate Tile (roughness variation + crisp beveled grout)
  const clubTilePBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const pu = fract(u * 2);
    const pv = fract(v * 2);
    const edgeD = Math.min(pu, 1 - pu, pv, 1 - pv);
    const bevel = Math.min(1.0, edgeD / 0.055);
    const tileIdx = Math.floor(u * 2) * 7 + Math.floor(v * 2) * 13;
    const scuff = fbmPeriodic(u + tileIdx * 0.17, v, 14, 3, 541);
    const swirl = fbmPeriodic(u * 2.0, v * 2.0, 6, 3, 557);
    const h = edgeD < 0.022 ? 0.08 : 0.42 + bevel * 0.44 + (scuff - 0.5) * 0.06;
    const r = edgeD < 0.022
      ? 0.68
      : Math.min(0.46, Math.max(0.055, 0.075 + (1.0 - bevel) * 0.16 + Math.max(0, swirl - 0.46) * 0.42 + scuff * 0.08));
    return { h, r };
  }, { normalStrength: 2.2, repeatX: 1, repeatY: 1 });

  // Deep Diamond-Tufted Leather Upholstery (VIP club sofa booths & cushions)
  const tuftedLeatherPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const da = fract(u * 3.0 + v * 3.0);
    const db = fract(u * 3.0 - v * 3.0 + 3.0);
    const dCrease = Math.min(Math.min(da, 1 - da), Math.min(db, 1 - db));
    const pillow = Math.pow(Math.sin(Math.min(1, dCrease * 2.0) * Math.PI * 0.5), 0.72);
    // Recessed tuft button intersections at diamond corners
    const ca = Math.min(da, 1 - da);
    const cb = Math.min(db, 1 - db);
    const cornerDist = Math.hypot(ca, cb);
    const buttonPit = cornerDist < 0.16 ? (1.0 - cornerDist / 0.16) : 0;
    const pleat = Math.abs(Math.sin(Math.atan2(ca - 0.01, cb - 0.01) * 4.0)) * Math.max(0, 1.0 - cornerDist * 3.2) * 0.25;
    const pebble = fbmPeriodic(u, v, 36, 2, 577);
    const h = Math.max(0.05, pillow * 0.82 + pebble * 0.08 - buttonPit * 0.65 - pleat);
    const r = Math.min(0.84, Math.max(0.22, 0.24 + (1.0 - pillow) * 0.28 + buttonPit * 0.32 + pebble * 0.10));
    return { h, r };
  }, { normalStrength: 3.1, repeatX: 3, repeatY: 2 });

  // Bolted Structural Steel Truss & Gusset Plate Texture (rides, coaster lattice, ferris rim, water-park trusses)
  const steelTrussPBR = buildNormalAndRoughnessFromField(192, (u, v) => {
    const pu = fract(u * 2);
    const pv = fract(v * 2);
    const seam = pu < 0.032 || pu > 0.968 || pv < 0.032 || pv > 0.968;
    const flangeBand = (pu > 0.08 && pu < 0.20) || (pu > 0.80 && pu < 0.92) || (pv > 0.08 && pv < 0.20) || (pv > 0.80 && pv < 0.92);
    // Raised hex/domed bolt heads along structural gusset borders
    let bolt = 0;
    const boltCols = [0.14, 0.86];
    const boltRows = [0.14, 0.38, 0.62, 0.86];
    for (const bx of boltCols) {
      for (const by of boltRows) {
        const d = Math.hypot(pu - bx, pv - by);
        if (d < 0.034) bolt = Math.max(bolt, 1.0 - d / 0.034);
      }
    }
    const crossBrace = Math.abs(Math.abs(pu - 0.5) - Math.abs(pv - 0.5)) < 0.045;
    const brush = fbmPeriodic(u * 0.5, v * 4.0, 22, 3, 509);
    const wear = fbmPeriodic(u, v, 6, 3, 521);
    const h = seam ? 0.10 : (bolt > 0.15 ? 0.82 + bolt * 0.18 : (flangeBand || crossBrace ? 0.68 + brush * 0.12 : 0.44 + brush * 0.14));
    const r = seam ? 0.72 : (bolt > 0.15 ? 0.18 : Math.min(0.68, 0.26 + (1 - brush) * 0.16 + wear * 0.14));
    const metalTone = seam ? 142 : (bolt > 0.15 ? 245 : (flangeBand || crossBrace ? 220 : 198)) + (brush - 0.5) * 16;
    const gritDark = 1.0 - wear * 0.08;
    return { h, r: Math.min(0.56, r), c: [metalTone * 0.95 * gritDark, metalTone * 0.98 * gritDark, metalTone * 1.03 * gritDark] };
  }, { normalStrength: 3.6, repeatX: 2, repeatY: 4, includeDiffuse: true });

  // Modern Corporate Glass Curtain Wall: 2x2 razor-smooth reflective panes inside brushed anodized mullions
  const corporateGlassPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const cu = fract(u * 2);
    const cv = fract(v * 2);
    const mullion = cu < 0.048 || cu > 0.952 || cv < 0.056 || cv > 0.944;
    const micro = fbmPeriodic(u, v, 16, 2, 593);
    return {
      h: mullion ? 0.86 + micro * 0.06 : 0.12 + micro * 0.02,
      r: mullion ? 0.34 + micro * 0.08 : 0.05 + micro * 0.02,
    };
  }, { normalStrength: 3.1, repeatX: 1, repeatY: 1 });

  return {
    groundNormalTex: groundPBR.normalMap,
    groundRoughnessTex: groundPBR.roughnessMap,
    roadNormalTex: roadPBR.normalMap,
    roadRoughnessTex: roadPBR.roughnessMap,
    sidewalkNormalTex: sidewalkPBR.normalMap,
    sidewalkRoughnessTex: sidewalkPBR.roughnessMap,
    platformNormalTex: platformPBR.normalMap,
    platformRoughnessTex: platformPBR.roughnessMap,
    concreteNormalTex: concretePBR.normalMap,
    concreteRoughnessTex: concretePBR.roughnessMap,
    plasterNormalTex: plasterPBR.normalMap,
    plasterRoughnessTex: plasterPBR.roughnessMap,
    facadeNormalTex: facadePBR.normalMap,
    facadeRoughnessTex: facadePBR.roughnessMap,
    sandstoneNormalTex: sandstonePBR.normalMap,
    sandstoneRoughnessTex: sandstonePBR.roughnessMap,
    marbleNormalTex: marblePBR.normalMap,
    marbleRoughnessTex: marblePBR.roughnessMap,
    runwayNormalTex: runwayPBR.normalMap,
    runwayRoughnessTex: runwayPBR.roughnessMap,
    airportApronNormalTex: airportApronPBR.normalMap,
    airportApronRoughnessTex: airportApronPBR.roughnessMap,
    waterNormalTex: waterPBR.normalMap,
    waterRoughnessTex: waterPBR.roughnessMap,
    rockTex: rockPBR.map,
    rockNormalTex: rockPBR.normalMap,
    rockRoughnessTex: rockPBR.roughnessMap,
    barkTex: barkPBR.map,
    barkNormalTex: barkPBR.normalMap,
    barkRoughnessTex: barkPBR.roughnessMap,
    foliageTex: foliagePBR.map,
    foliageNormalTex: foliagePBR.normalMap,
    foliageRoughnessTex: foliagePBR.roughnessMap,
    leafCanopyTex,
    leafCanopyNormalTex,
    leafCanopyRoughnessTex,
    brickTex: brickPBR.map,
    brickNormalTex: brickPBR.normalMap,
    brickRoughnessTex: brickPBR.roughnessMap,
    corrugatedTex: corrugatedPBR.map,
    corrugatedNormalTex: corrugatedPBR.normalMap,
    corrugatedRoughnessTex: corrugatedPBR.roughnessMap,
    shutterTex: shutterPBR.map,
    shutterNormalTex: shutterPBR.normalMap,
    shutterRoughnessTex: shutterPBR.roughnessMap,
    woodTex: woodPBR.map,
    woodNormalTex: woodPBR.normalMap,
    woodRoughnessTex: woodPBR.roughnessMap,
    steelNormalTex: steelPBR.normalMap,
    steelRoughnessTex: steelPBR.roughnessMap,
    clubTileNormalTex: clubTilePBR.normalMap,
    clubTileRoughnessTex: clubTilePBR.roughnessMap,
    tuftedLeatherNormalTex: tuftedLeatherPBR.normalMap,
    tuftedLeatherRoughnessTex: tuftedLeatherPBR.roughnessMap,
    steelTrussTex: steelTrussPBR.map,
    steelTrussNormalTex: steelTrussPBR.normalMap,
    steelTrussRoughnessTex: steelTrussPBR.roughnessMap,
    corporateGlassNormalTex: corporateGlassPBR.normalMap,
    corporateGlassRoughnessTex: corporateGlassPBR.roughnessMap,
  };
}

/**
 * Applies subtle dry world-space asphalt tonal variation and locks matte dry
 * roughness (0.86–0.95) across NH-32, South Town Blvd & intersection segments.
 */
export function applyWorldRoadShader(mat, _cacheTag = 'road-dry') {
  if (!mat) return mat;
  mat.customProgramCacheKey = () => 'chandil-dry-road';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoadWPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRoadWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRoadWPos;
        float roadHash(vec2 p) {
          p = fract(p * vec2(127.1, 311.7));
          p += dot(p, p + 34.23);
          return fract(p.x * p.y);
        }
        float roadNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(roadHash(i), roadHash(i + vec2(1.0, 0.0)), u.x),
            mix(roadHash(i + vec2(0.0, 1.0)), roadHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float rN1 = roadNoise(vRoadWPos.xz * 0.055);
        float rN2 = roadNoise(vRoadWPos.xz * 0.16 + vec2(4.7, 9.2));
        float rMacro = rN1 * 0.65 + rN2 * 0.35;
        diffuseColor.rgb *= mix(0.92, 1.08, rMacro);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rRN = roadNoise(vRoadWPos.xz * 0.08);
        roughnessFactor = clamp(mix(roughnessFactor, 0.92 + rRN * 0.04, 0.72), 0.89, 0.96);`
      );
  };
  return mat;
}

/**
 * Applies world-space box-projected UVs (plus optional lower-wall base weathering
 * dampening) so bricks, plaster, shutters, and wood planks never stretch across long walls.
 */
export function applyWorldBoxUVs(mat, scaleX = 0.24, scaleY = 0.24, weatherBaseY = 0) {
  if (!mat) return mat;
  const hasWeather = weatherBaseY > 0;
  mat.customProgramCacheKey = () => (hasWeather ? 'world-box-uv-weather' : 'world-box-uv');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBoxUvScale = { value: new THREE.Vector2(scaleX, scaleY) };
    shader.uniforms.uBoxWeatherBaseY = { value: Math.max(0.01, weatherBaseY) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uBoxUvScale;\nvarying vec3 vArchWPos;\nvarying vec3 vArchWNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wArchP = vec4(transformed, 1.0);
        vec3 nArch = objectNormal;
        #ifdef USE_INSTANCING
          wArchP = instanceMatrix * wArchP;
          nArch = mat3(instanceMatrix) * nArch;
        #endif
        wArchP = modelMatrix * wArchP;
        vArchWPos = wArchP.xyz;
        vArchWNorm = normalize(mat3(modelMatrix) * nArch);
        vec3 aN = abs(vArchWNorm);
        vec2 boxUv = aN.y > 0.60 ? vArchWPos.xz : (aN.x > aN.z ? vArchWPos.zy : vArchWPos.xy);
        boxUv *= uBoxUvScale;
        #ifdef USE_MAP
          vMapUv = boxUv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = boxUv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = boxUv;
        #endif`
      );
    if (hasWeather) {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uBoxWeatherBaseY;\nvarying vec3 vArchWPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float baseWet = 1.0 - smoothstep(0.0, uBoxWeatherBaseY, max(0.0, vArchWPos.y));
          diffuseColor.rgb *= (1.0 - baseWet * 0.34);`
        );
    }
  };
  return mat;
}

/**
 * Applies world-space curtain-wall mullions + subtle view-angle interior depth parallax
 * and HDRI sky reflections so mid-rise glass towers and luxury apartments look genuinely 3D-recessed.
 */
export function applyInteriorParallaxGlass(mat, scaleX = 0.22, scaleY = 0.22) {
  if (!mat) return mat;
  mat.customProgramCacheKey = () => 'interior-parallax-glass';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlassUvScale = { value: new THREE.Vector2(scaleX, scaleY) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uGlassUvScale;\nvarying vec3 vGlassWPos;\nvarying vec3 vGlassWNorm;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wGlP = vec4(transformed, 1.0);
        vec3 nGl = objectNormal;
        #ifdef USE_INSTANCING
          wGlP = instanceMatrix * wGlP;
          nGl = mat3(instanceMatrix) * nGl;
        #endif
        wGlP = modelMatrix * wGlP;
        vGlassWPos = wGlP.xyz;
        vGlassWNorm = normalize(mat3(modelMatrix) * nGl);
        vec3 gaN = abs(vGlassWNorm);
        vec2 gBoxUv = gaN.y > 0.60 ? vGlassWPos.xz : (gaN.x > gaN.z ? vGlassWPos.zy : vGlassWPos.xy);
        gBoxUv *= uGlassUvScale;
        #ifdef USE_MAP
          vMapUv = gBoxUv;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = gBoxUv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = gBoxUv;
        #endif
        #ifdef USE_EMISSIVEMAP
          vEmissiveMapUv = gBoxUv;
        #endif`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlassWPos;\nvarying vec3 vGlassWNorm;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec3 gViewDir = normalize(cameraPosition - vGlassWPos);
          vec3 gTang = abs(vGlassWNorm.x) > abs(vGlassWNorm.z) ? vec3(0.0, 0.0, vGlassWNorm.x >= 0.0 ? -1.0 : 1.0) : vec3(vGlassWNorm.z >= 0.0 ? 1.0 : -1.0, 0.0, 0.0);
          vec2 gShift = vec2(dot(gViewDir, gTang), gViewDir.y) * 0.085;
          vec2 gCell = fract(vMapUv * 2.0);
          float gPane = step(0.052, gCell.x) * step(gCell.x, 0.948) * step(0.060, gCell.y) * step(gCell.y, 0.940);
          vec2 gParallaxUv = vMapUv - gShift * gPane;
          vec4 sampledDiffuseColor = texture2D( map, gParallaxUv );
          diffuseColor *= sampledDiffuseColor;
        #endif`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#ifdef USE_EMISSIVEMAP
          vec2 gEmUv = vEmissiveMapUv - vec2(dot(normalize(cameraPosition - vGlassWPos), abs(vGlassWNorm.x) > abs(vGlassWNorm.z) ? vec3(0.0, 0.0, vGlassWNorm.x >= 0.0 ? -1.0 : 1.0) : vec3(vGlassWNorm.z >= 0.0 ? 1.0 : -1.0, 0.0, 0.0)), normalize(cameraPosition - vGlassWPos).y) * 0.085 * step(0.052, fract(vEmissiveMapUv * 2.0).x) * step(fract(vEmissiveMapUv * 2.0).x, 0.948) * step(0.060, fract(vEmissiveMapUv * 2.0).y) * step(fract(vEmissiveMapUv * 2.0).y, 0.940);
          vec4 emissiveColor = texture2D( emissiveMap, gEmUv );
          totalEmissiveRadiance *= emissiveColor.rgb;
        #endif`
      );
  };
  return mat;
}

/**
 * Applies world-space dark porcelain tile bevels, variable scuff/polish roughness pockets,
 * and dynamic club neon reflections (EQ wall, backlit bar, sweeping spots, pyro burst).
 */
export function applyClubFloorShader(mat, clubUniforms, isDanceGrid = false) {
  if (!mat) return mat;
  mat.customProgramCacheKey = () => `chandil-club-floor-${isDanceGrid ? 'grid' : 'arena'}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uClubTime = clubUniforms.uClubTime;
    shader.uniforms.uPyroBoost = clubUniforms.uPyroBoost;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vClubWPos;\nvarying vec3 vClubLPos;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vClubLPos = position;
        vec4 wClubP = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wClubP = instanceMatrix * wClubP;
        #endif
        wClubP = modelMatrix * wClubP;
        vClubWPos = wClubP.xyz;
        vec2 cWorldUv = vClubWPos.xz * 0.25;
        #ifdef USE_NORMALMAP
          vNormalMapUv = cWorldUv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = cWorldUv;
        #endif`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vClubWPos;
        varying vec3 vClubLPos;
        uniform float uClubTime;
        uniform float uPyroBoost;
        float clubHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float clubNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(clubHash(i), clubHash(i + vec2(1.0, 0.0)), u.x),
            mix(clubHash(i + vec2(0.0, 1.0)), clubHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 cTileUv = fract(vClubWPos.xz * 0.5);
        float cGrout = smoothstep(0.045, 0.0, min(min(cTileUv.x, 1.0 - cTileUv.x), min(cTileUv.y, 1.0 - cTileUv.y)));
        ${isDanceGrid
          ? `vec3 cRimCol = diffuseColor.rgb;
             float cTileRim = smoothstep(1.50, 1.88, max(abs(vClubLPos.x), abs(vClubLPos.z)));
             diffuseColor.rgb = mix(vec3(0.04, 0.055, 0.085), cRimCol * 0.78, cTileRim * 0.90);`
          : `float cTileId = clubHash(floor(vClubWPos.xz * 0.5));
             diffuseColor.rgb *= mix(0.84 + cTileId * 0.24, 0.35, cGrout);`}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        vec2 rTileUv = fract(vClubWPos.xz * 0.5);
        float rGrout = smoothstep(0.045, 0.0, min(min(rTileUv.x, 1.0 - rTileUv.x), min(rTileUv.y, 1.0 - rTileUv.y)));
        float rScuff = clubNoise(vClubWPos.xz * 0.42 + vec2(3.1, 7.4));
        float rStreak = clubNoise(vClubWPos.xz * 1.15);
        float rWear = smoothstep(0.46, 0.78, rScuff * 0.7 + rStreak * 0.3);
        roughnessFactor = mix(${isDanceGrid ? '0.18' : '0.22'}, 0.44, rWear);
        roughnessFactor = mix(roughnessFactor, 0.72, rGrout);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec2 nTileUv = fract(vClubWPos.xz * 0.5);
          float nGrout = smoothstep(0.045, 0.0, min(min(nTileUv.x, 1.0 - nTileUv.x), min(nTileUv.y, 1.0 - nTileUv.y)));
          float nGloss = (1.0 - nGrout) * (1.0 - smoothstep(0.05, 0.42, roughnessFactor));
          float fresFloor = 0.28 + 0.72 * pow(max(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition + vec3(0.0, 0.0, 0.0001)))), 0.0, 1.0), 0.0001), 1.8);

          // 1. LED Equalizer Wall reflection stretching along floor in front of DJ Stage (z=223)
          float eqPull = exp(-max(0.0, 214.0 - vClubWPos.z) * 0.058) * smoothstep(14.0, 1.5, abs(vClubWPos.x + 242.0));
          float eqBand = 0.5 + 0.5 * sin(uClubTime * 7.2 + vClubWPos.x * 0.85);
          vec3 eqReflCol = mix(vec3(0.04, 0.86, 1.0), vec3(1.0, 0.14, 0.72), eqBand);

          // 2. Overhead Sweeping Truss Spot Pools projected & mirrored on glossy floor tiles
          float sx1 = -242.0 + sin(uClubTime * 2.15) * 11.5;
          float sz1 = 186.0 + cos(uClubTime * 1.65) * 6.5;
          float sx2 = -242.0 + sin(uClubTime * 2.15 + 2.4) * 11.5;
          float sz2 = 200.0 + cos(uClubTime * 1.7 + 1.4) * 6.5;
          float spot1 = exp(-dot(vClubWPos.xz - vec2(sx1, sz1), vClubWPos.xz - vec2(sx1, sz1)) * 0.022);
          float spot2 = exp(-dot(vClubWPos.xz - vec2(sx2, sz2), vClubWPos.xz - vec2(sx2, sz2)) * 0.022);

          // 3. West Backlit Liquor Bar (x=-270) & East VIP Lounge (x=-215) Floor Reflections
          float barWash = exp(-max(0.0, vClubWPos.x + 266.0) * 0.095) * smoothstep(18.0, 4.0, abs(vClubWPos.z - 193.0));
          float vipWash = exp(-max(0.0, -214.0 - vClubWPos.x) * 0.11) * smoothstep(19.0, 4.0, abs(vClubWPos.z - 195.0));

          // 4. Stage Pyro Burst Amber Specular Flash
          float pyroWash = uPyroBoost * exp(-max(0.0, 212.0 - vClubWPos.z) * 0.068) * smoothstep(15.0, 2.0, abs(vClubWPos.x + 242.0));

          vec3 neonFloorRefl =
            eqReflCol * eqPull * 0.56 +
            vec3(0.10, 0.92, 1.0) * spot1 * 0.52 +
            vec3(1.0, 0.16, 0.78) * spot2 * 0.52 +
            vec3(0.95, 0.35, 0.95) * barWash * 0.44 +
            vec3(0.68, 0.22, 1.0) * vipWash * 0.38 +
            vec3(1.0, 0.48, 0.10) * pyroWash * 0.58;

          totalEmissiveRadiance += neonFloorRefl * (0.35 + nGloss * 1.15) * fresFloor;
          ${isDanceGrid
            ? `float eGlowRim = smoothstep(1.56, 1.90, max(abs(vClubLPos.x), abs(vClubLPos.z)));
               totalEmissiveRadiance += diffuseColor.rgb * eGlowRim * 2.15;`
            : ''}
        }`
      );
  };
  return mat;
}

/**
 * Merges static, non-animated child meshes sharing exact (material, castShadow, receiveShadow,
 * attribute signature) within `root` into single GPU draw calls while preserving transforms and `excludeSet`.
 */
export function mergeStaticSubtree(root, excludeSet = null) {
  if (!root || typeof root.updateMatrixWorld !== 'function') return 0;
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMat = new THREE.Matrix4();

  const isExcluded = (obj) => {
    let p = obj;
    while (p && p !== root) {
      if ((excludeSet && excludeSet.has(p)) || p.userData?.noMerge || p.visible === false) return true;
      p = p.parent;
    }
    return Boolean((excludeSet && excludeSet.has(root)) || obj.userData?.noMerge || obj.visible === false);
  };

  const buckets = new Map();
  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh) return;
    if (isExcluded(obj)) return;
    const mat = obj.material;
    if (!mat || Array.isArray(mat) || mat.transparent) return;
    const g = obj.geometry;
    if (!g || !g.attributes?.position || g.attributes.position.count === 0) return;

    relMat.multiplyMatrices(invRoot, obj.matrixWorld);
    if (relMat.determinant() < 0) return;

    const usesTex = Boolean(mat.map || mat.normalMap || mat.bumpMap || mat.roughnessMap || mat.emissiveMap || mat.alphaMap);
    const hasColor = Boolean(g.attributes.color);
    const hasUv = usesTex && Boolean(g.attributes.uv);
    const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${hasColor ? 1 : 0}|${hasUv ? 1 : 0}`;
    let b = buckets.get(key);
    if (!b) {
      b = { mat, cast: !!obj.castShadow, recv: !!obj.receiveShadow, usesTex, items: [] };
      buckets.set(key, b);
    }
    b.items.push({ mesh: obj, matWorld: relMat.clone() });
  });

  let mergedCount = 0;
  for (const b of buckets.values()) {
    if (b.items.length < 2) continue;
    const geos = [];
    for (const item of b.items) {
      const src = item.mesh.geometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'color' && (attrName !== 'uv' || !b.usesTex)) {
          g.deleteAttribute(attrName);
        }
      }
      g.applyMatrix4(item.matWorld);
      geos.push(g);
    }
    const mergedGeo = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!mergedGeo) continue;
    for (const item of b.items) {
      if (item.mesh.parent) item.mesh.parent.remove(item.mesh);
      try { item.mesh.geometry?.dispose?.(); } catch {}
    }
    const mergedMesh = new THREE.Mesh(mergedGeo, b.mat);
    mergedMesh.castShadow = b.cast;
    mergedMesh.receiveShadow = b.recv;
    mergedMesh.frustumCulled = true;
    root.add(mergedMesh);
    mergedCount += b.items.length - 1;
  }
  return mergedCount;
}

const CACHED_MAT_POOL = new Map();

/**
 * Returns a shared cached Three.js material keyed by type, PBR maps, colors,
 * roughness/metalness, transparency, side, and polygonOffset, normalizing redundant flags
 * to minimize WebGL shader program variants.
 */
export function getCachedMaterial(kind = 'std', opts = {}) {
  const k = kind === 'basic' ? 'basic' : kind === 'lambert' ? 'lambert' : kind === 'phys' ? 'phys' : 'std';
  const colorHex = opts.color !== undefined ? new THREE.Color(opts.color).getHex() : 0xffffff;
  const mapUuid = opts.map ? opts.map.uuid : '';
  const normUuid = opts.normalMap ? opts.normalMap.uuid : '';
  const bumpUuid = opts.bumpMap ? opts.bumpMap.uuid : '';
  const roughUuid = opts.roughnessMap ? opts.roughnessMap.uuid : '';
  const emUuid = opts.emissiveMap ? opts.emissiveMap.uuid : '';
  const alphaUuid = opts.alphaMap ? opts.alphaMap.uuid : '';
  const opacity = opts.opacity ?? 1.0;
  const transparent = Boolean(opts.transparent && (opacity < 0.999 || alphaUuid || opts.keepTransparent));
  const emissiveIntensity = opts.emissiveIntensity ?? 1.0;
  const emissiveHex = (opts.emissive !== undefined && (emissiveIntensity > 0 || emUuid))
    ? new THREE.Color(opts.emissive).getHex()
    : 0x000000;
  const roughness = opts.roughness !== undefined ? Number(opts.roughness.toFixed(3)) : 0.5;
  const metalness = opts.metalness !== undefined ? Number(opts.metalness.toFixed(3)) : 0.0;
  const side = opts.side ?? THREE.FrontSide;
  const vc = Boolean(opts.vertexColors);
  const fs = Boolean(opts.flatShading);
  const dw = opts.depthWrite !== undefined ? Boolean(opts.depthWrite) : true;
  const at = opts.alphaTest ?? 0;
  const bl = opts.blending ?? THREE.NormalBlending;
  const po = Boolean(opts.polygonOffset);
  const pof = po ? (opts.polygonOffsetFactor ?? 0) : 0;
  const pou = po ? (opts.polygonOffsetUnits ?? 0) : 0;
  const envI = opts.envMapIntensity !== undefined ? Number(opts.envMapIntensity.toFixed(2)) : 1.0;
  const cc = k === 'phys' ? Number((opts.clearcoat ?? 0).toFixed(2)) : 0;
  const ccr = k === 'phys' ? Number((opts.clearcoatRoughness ?? 0).toFixed(2)) : 0;

  const key = `${k}|${colorHex}|${roughness}|${metalness}|${emissiveHex}|${Number(emissiveIntensity).toFixed(2)}|${mapUuid}|${normUuid}|${bumpUuid}|${roughUuid}|${emUuid}|${alphaUuid}|${vc ? 1 : 0}|${fs ? 1 : 0}|${transparent ? 1 : 0}|${Number(opacity).toFixed(2)}|${at}|${side}|${dw ? 1 : 0}|${bl}|${po ? `${pof}:${pou}` : 0}|${envI}|${cc}|${ccr}`;
  if (CACHED_MAT_POOL.has(key)) return CACHED_MAT_POOL.get(key);

  const params = {
    color: colorHex,
    vertexColors: vc,
    flatShading: fs,
    transparent,
    opacity,
    alphaTest: at,
    side,
    depthWrite: dw,
    blending: bl,
    polygonOffset: po,
    polygonOffsetFactor: pof,
    polygonOffsetUnits: pou,
  };
  if (opts.map) params.map = opts.map;
  if (opts.alphaMap) params.alphaMap = opts.alphaMap;

  let mat;
  if (k === 'basic') {
    mat = new THREE.MeshBasicMaterial(params);
  } else if (k === 'lambert') {
    if (emissiveHex || opts.emissiveMap) {
      params.emissive = emissiveHex;
      params.emissiveIntensity = emissiveIntensity;
      if (opts.emissiveMap) params.emissiveMap = opts.emissiveMap;
    }
    mat = new THREE.MeshLambertMaterial(params);
  } else {
    params.roughness = roughness;
    params.metalness = metalness;
    params.envMapIntensity = envI;
    if (opts.normalMap) {
      params.normalMap = opts.normalMap;
      if (opts.normalScale) params.normalScale = opts.normalScale;
    }
    if (opts.bumpMap) {
      params.bumpMap = opts.bumpMap;
      params.bumpScale = opts.bumpScale ?? 0.02;
    }
    if (opts.roughnessMap) params.roughnessMap = opts.roughnessMap;
    if (emissiveHex || opts.emissiveMap) {
      params.emissive = emissiveHex;
      params.emissiveIntensity = emissiveIntensity;
      if (opts.emissiveMap) params.emissiveMap = opts.emissiveMap;
    }
    if (k === 'phys') {
      if (cc > 0) params.clearcoat = cc;
      if (cc > 0) params.clearcoatRoughness = ccr;
      mat = new THREE.MeshPhysicalMaterial(params);
    } else {
      mat = new THREE.MeshStandardMaterial(params);
    }
  }
  CACHED_MAT_POOL.set(key, mat);
  return mat;
}

const CLOSED_SOLID_GEOS = new Set([
  'BoxGeometry',
  'SphereGeometry',
  'CylinderGeometry',
  'CapsuleGeometry',
  'ConeGeometry',
  'TorusGeometry',
  'IcosahedronGeometry',
  'DodecahedronGeometry',
  'ExtrudeGeometry',
]);

/**
 * Bakes static, plain-colored opaque `MeshStandardMaterial`s into vertex `color`
 * attributes so differently colored meshes share a tiny pool of `vertexColors: true`
 * materials and merge cleanly across colors.
 */
export function bakePlainColorMaterials(root, dynamicMatsSet = null) {
  if (!root || typeof root.traverse !== 'function') return 0;
  const defaultObc = THREE.Material.prototype.onBeforeCompile;
  const geoRefCount = new Map();
  const candidates = [];

  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isInstancedMesh) return;
    const g = obj.geometry;
    if (g) geoRefCount.set(g, (geoRefCount.get(g) || 0) + 1);
    if (obj.isSkinnedMesh || (obj.isInstancedMesh && obj.instanceColor) || obj.userData?.noBakeColor) return;
    const m = obj.material;
    if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return;
    if (
      (dynamicMatsSet && dynamicMatsSet.has(m)) ||
      m.userData?.dynamic ||
      m.userData?.noDedupe ||
      m.userData?.noBakeColor ||
      m.transparent ||
      m.flatShading ||
      m.map ||
      m.normalMap ||
      m.bumpMap ||
      m.roughnessMap ||
      m.emissiveMap ||
      m.alphaMap ||
      (m.emissive && m.emissive.getHex() > 0 && (m.emissiveIntensity ?? 1) > 0) ||
      (m.onBeforeCompile && m.onBeforeCompile !== defaultObc)
    ) {
      return;
    }
    if (!g || !g.attributes?.position || g.attributes.position.count === 0 || g.morphAttributes?.position) return;
    candidates.push(obj);
  });

  const bakedGeoCache = new Map();
  const qStep = (v, step) => Math.min(1, Math.max(0, Math.round((v ?? 0) / step) * step));
  let bakedCount = 0;

  for (let i = 0; i < candidates.length; i++) {
    const obj = candidates[i];
    const m = obj.material;
    const g = obj.geometry;
    const col = m.color || new THREE.Color(0xffffff);
    const hex = col.getHex();
    const cacheKey = `${g.uuid}|${hex}`;
    let bakedGeo = bakedGeoCache.get(cacheKey);

    if (!bakedGeo) {
      const refCount = geoRefCount.get(g) || 1;
      const inPlace = refCount === 1 && !g.attributes.color;
      bakedGeo = inPlace ? g : g.clone();
      const count = bakedGeo.attributes.position.count;
      const existing = bakedGeo.attributes.color;
      const arr = new Float32Array(count * 3);
      if (existing && existing.itemSize >= 3) {
        const cr = col.r;
        const cg = col.g;
        const cb = col.b;
        for (let k = 0; k < count; k++) {
          arr[k * 3] = existing.getX(k) * cr;
          arr[k * 3 + 1] = existing.getY(k) * cg;
          arr[k * 3 + 2] = existing.getZ(k) * cb;
        }
      } else {
        const cr = col.r;
        const cg = col.g;
        const cb = col.b;
        for (let k = 0; k < count; k++) {
          arr[k * 3] = cr;
          arr[k * 3 + 1] = cg;
          arr[k * 3 + 2] = cb;
        }
      }
      bakedGeo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      bakedGeoCache.set(cacheKey, bakedGeo);
    }

    obj.geometry = bakedGeo;
    const side = (m.side === THREE.DoubleSide && !CLOSED_SOLID_GEOS.has(g.type) && !obj.userData?.keepDoubleSide)
      ? THREE.DoubleSide
      : THREE.FrontSide;
    const rRaw = m.roughness ?? 0.5;
    const rough = rRaw < 0.35 ? 0.25 : rRaw < 0.72 ? 0.55 : 0.85;
    const mRaw = m.metalness ?? 0.0;
    const metal = mRaw < 0.22 ? 0.0 : mRaw < 0.68 ? 0.45 : 0.9;
    obj.material = getCachedMaterial('std', {
      color: 0xffffff,
      vertexColors: true,
      roughness: rough,
      metalness: metal,
      envMapIntensity: 1.0,
      side,
    });
    bakedCount++;
  }
  return bakedCount;
}

/**
 * Deduplicates static, non-dynamic materials across `root` and normalizes
 * redundant transparency/emissive/DoubleSide flags to shrink material & program counts.
 */
export function deduplicateStaticMaterials(root, dynamicMatsSet = null) {
  if (!root || typeof root.traverse !== 'function') return { before: 0, after: 0 };
  const defaultObc = THREE.Material.prototype.onBeforeCompile;
  const seenBefore = new Set();
  root.traverse((obj) => {
    if (!obj.material) return;
    if (Array.isArray(obj.material)) {
      for (let i = 0; i < obj.material.length; i++) if (obj.material[i]) seenBefore.add(obj.material[i]);
    } else {
      seenBefore.add(obj.material);
    }
  });

  bakePlainColorMaterials(root, dynamicMatsSet);

  const matNeedsDoubleSide = new Set();
  root.traverse((obj) => {
    if ((!obj.isMesh && !obj.isInstancedMesh) || !obj.material) return;
    const gType = obj.geometry?.type || '';
    const openGeo = !CLOSED_SOLID_GEOS.has(gType);
    const ms = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < ms.length; i++) {
      const m = ms[i];
      if (!m) continue;
      if (m.side === THREE.DoubleSide && (openGeo || m.transparent || m.alphaTest > 0 || obj.userData?.keepDoubleSide)) {
        matNeedsDoubleSide.add(m);
      }
    }
  });

  const seenAfter = new Set();
  const pool = new Map();

  const q05 = (v) => (Math.round((v ?? 0) * 20) / 20).toFixed(2);
  const q20 = (v) => (Math.round((v ?? 0) * 5) / 5).toFixed(1);
  const q50 = (v) => (Math.round((v ?? 0) * 2) / 2).toFixed(1);
  const qEnv = (v) => (Math.round((v ?? 1) * 2) / 2).toFixed(1);
  const quantHex = (hex) => {
    const r = Math.min(255, ((hex >> 16) & 0xff) & 0xe0);
    const g = Math.min(255, ((hex >> 8) & 0xff) & 0xe0);
    const b = Math.min(255, (hex & 0xff) & 0xe0);
    return (r << 16) | (g << 8) | b;
  };

  const makeMatKey = (m) => {
    const type = m.type || 'mat';
    const hasTex = Boolean(m.map || m.normalMap || m.bumpMap || m.roughnessMap || m.emissiveMap);
    const rawCol = m.color ? m.color.getHex() : 0xffffff;
    const rawEm = m.emissive ? m.emissive.getHex() : 0;
    const col = (!hasTex && rawEm > 0) ? quantHex(rawCol) : rawCol;
    const em = (!hasTex && rawEm > 0) ? quantHex(rawEm) : rawEm;
    const emI = em || m.emissiveMap ? q50(m.emissiveIntensity ?? 1) : '0.0';
    const r = q20(m.roughness ?? 0.5);
    const met = qStep(m.metalness ?? 0.0, 0.25).toFixed(2);
    const envI = qEnv(m.envMapIntensity ?? 1.0);
    const ns = m.normalScale ? `${q50(m.normalScale.x)},${q50(m.normalScale.y)}` : '';
    return `${type}|${col}|${em}|${emI}|${r}|${met}|${envI}|${ns}|${q20(m.bumpScale ?? 0)}|${m.map?.uuid || ''}|${m.normalMap?.uuid || ''}|${m.bumpMap?.uuid || ''}|${m.roughnessMap?.uuid || ''}|${m.emissiveMap?.uuid || ''}|${m.alphaMap?.uuid || ''}|${m.vertexColors ? 1 : 0}|${m.flatShading ? 1 : 0}|${m.transparent ? 1 : 0}|${q05(m.opacity ?? 1)}|${m.alphaTest ?? 0}|${m.side}|${m.depthWrite ? 1 : 0}|${m.blending}|${m.polygonOffset ? `${m.polygonOffsetFactor}:${m.polygonOffsetUnits}` : 0}|${q20(m.clearcoat ?? 0)}|${q20(m.clearcoatRoughness ?? 0)}`;
  };

  const processMat = (m) => {
    if (!m) return m;
    if (
      m.isShaderMaterial ||
      (dynamicMatsSet && dynamicMatsSet.has(m)) ||
      m.userData?.dynamic ||
      m.userData?.noDedupe ||
      (m.onBeforeCompile && m.onBeforeCompile !== defaultObc)
    ) {
      seenAfter.add(m);
      return m;
    }
    if (m.transparent && (m.opacity ?? 1) >= 0.999 && !m.alphaMap && !m.map?.format && !m.userData?.keepTransparent) {
      m.transparent = false;
    }
    if (m.emissive && m.emissiveIntensity === 0 && !m.emissiveMap) {
      m.emissive.setHex(0x000000);
    }
    if (m.side === THREE.DoubleSide && !matNeedsDoubleSide.has(m)) {
      m.side = THREE.FrontSide;
    }
    const key = makeMatKey(m);
    const canon = pool.get(key);
    if (canon) {
      seenAfter.add(canon);
      return canon;
    }
    pool.set(key, m);
    seenAfter.add(m);
    return m;
  };

  const qStep = (v, step) => Math.min(1, Math.max(0, Math.round((v ?? 0) / step) * step));
  root.traverse((obj) => {
    if (!obj.material) return;
    if (Array.isArray(obj.material)) {
      for (let i = 0; i < obj.material.length; i++) {
        obj.material[i] = processMat(obj.material[i]);
      }
    } else {
      obj.material = processMat(obj.material);
    }
  });

  // Unify receiveShadow across opaque static/prop meshes (including InstancedMesh) to minimize split shader programs
  root.traverse((obj) => {
    if (!obj.isMesh || Array.isArray(obj.material) || !obj.material) return;
    const m = obj.material;
    const isLightMat = m.isMeshBasicMaterial || m.transparent || (m.emissive && m.emissive.getHex() > 0 && (m.emissiveIntensity ?? 1) > 0.35 && !m.emissiveMap);
    const ck = typeof m.customProgramCacheKey === 'function' ? m.customProgramCacheKey() : '';
    if (isLightMat || ck === 'chandil-rwy-inst-light' || ck === 'dj-eq-cell' || ck === 'school-win-emissive') {
      obj.receiveShadow = false;
    } else if (!obj.userData?.noSSAO) {
      obj.receiveShadow = true;
    }
  });

  return { before: seenBefore.size, after: seenAfter.size };
}

/**
 * Computes static transforms once and disables `matrixAutoUpdate` on non-moving
 * static meshes and groups (skipping any object in `dynamicObjectsSet` and its subtree).
 */
export function freezeStaticMatrices(root, dynamicObjectsSet = null) {
  if (!root || typeof root.updateMatrixWorld !== 'function') return { frozen: 0, dynamic: 0 };
  root.updateMatrixWorld(true);
  let frozen = 0;
  let dynamic = 0;

  const visit = (obj) => {
    if (obj.userData?.dynamicTree) {
      dynamic++;
      return;
    }
    const isDynNode = (dynamicObjectsSet && dynamicObjectsSet.has(obj)) || obj.userData?.dynamicMatrix;
    if (isDynNode) {
      dynamic++;
    } else if (obj !== root) {
      obj.updateMatrix();
      obj.matrixAutoUpdate = false;
      if (obj.isInstancedMesh && obj.instanceMatrix) {
        obj.instanceMatrix.needsUpdate = false;
      }
      frozen++;
    }
    const ch = obj.children;
    for (let i = 0; i < ch.length; i++) {
      visit(ch[i]);
    }
  };
  visit(root);
  return { frozen, dynamic };
}
