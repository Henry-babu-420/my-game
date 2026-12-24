import * as THREE from 'three';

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
  const groundPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const macro = fbmPeriodic(u, v, 6, 4, 11);
    const blade = fbmPeriodic(u, v, 24, 3, 29);
    const h = macro * 0.65 + blade * 0.35;
    const r = 0.78 + macro * 0.16 + (1 - blade) * 0.05;
    return { h, r: Math.min(0.98, r) };
  }, { normalStrength: 3.1 });
  copyRepeat(groundPBR.normalMap, base.groundTex);
  copyRepeat(groundPBR.roughnessMap, base.groundTex);

  const roadPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const aggregate = fbmPeriodic(u, v, 32, 3, 37);
    const crack = Math.max(0, 0.52 - Math.abs(fbmPeriodic(u, v, 4, 3, 51) - 0.5) * 4.5);
    // Subtle smoother tire tracks around u ~= 0.32 and 0.68
    const wheelTrack = Math.exp(-((u - 0.32) ** 2) / 0.012) + Math.exp(-((u - 0.68) ** 2) / 0.012);
    const h = aggregate * 0.78 - crack * 0.45;
    const r = Math.max(0.46, Math.min(0.94, 0.86 - wheelTrack * 0.24 + aggregate * 0.08));
    return { h, r };
  }, { normalStrength: 2.6 });
  copyRepeat(roadPBR.normalMap, base.roadTex);
  copyRepeat(roadPBR.roughnessMap, base.roadTex);

  const sidewalkPBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const gx = Math.abs(fract(u * 4) - 0.5);
    const gy = Math.abs(fract(v * 4) - 0.5);
    const seam = (gx > 0.465 || gy > 0.465) ? 1 : 0;
    const grit = fbmPeriodic(u, v, 16, 3, 61);
    return { h: grit * 0.45 - seam * 0.55, r: seam ? 0.94 : 0.76 + grit * 0.14 };
  }, { normalStrength: 2.8 });
  copyRepeat(sidewalkPBR.normalMap, base.sidewalkTex);
  copyRepeat(sidewalkPBR.roughnessMap, base.sidewalkTex);

  const concretePBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const seamY = Math.abs(fract(v * 3) - 0.5) > 0.47 ? 1 : 0;
    const seamX = Math.abs(fract(u * 2) - 0.5) > 0.475 ? 1 : 0;
    const grain = fbmPeriodic(u, v, 14, 4, 73);
    return { h: grain * 0.55 - (seamY || seamX ? 0.35 : 0), r: 0.72 + grain * 0.18 };
  }, { normalStrength: 2.3 });
  copyRepeat(concretePBR.normalMap, base.concreteTex);
  copyRepeat(concretePBR.roughnessMap, base.concreteTex);

  const plasterPBR = buildNormalAndRoughnessFromField(96, (u, v) => {
    const trowel = fbmPeriodic(u, v, 10, 4, 89);
    const stipple = fbmPeriodic(u, v, 28, 2, 97);
    return { h: trowel * 0.5 + stipple * 0.3, r: 0.76 + trowel * 0.14 };
  }, { normalStrength: 1.7 });
  copyRepeat(plasterPBR.normalMap, base.plasterTex);
  copyRepeat(plasterPBR.roughnessMap, base.plasterTex);

  // Building facade: smooth sky-reflecting glass panes inside deeply recessed concrete frames
  const facadePBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const fu = fract(u * 4);
    const fv = fract(v * 4);
    const isWindow = fu > 0.18 && fu < 0.82 && fv > 0.18 && fv < 0.82;
    const wallGrain = fbmPeriodic(u, v, 18, 3, 109);
    if (isWindow) {
      return { h: 0.18, r: 0.14 };
    }
    return { h: 0.75 + wallGrain * 0.25, r: 0.82 + wallGrain * 0.1 };
  }, { normalStrength: 3.4 });
  copyRepeat(facadePBR.normalMap, base.buildingFacadeTex);
  copyRepeat(facadePBR.roughnessMap, base.buildingFacadeTex);

  const sandstonePBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const row = Math.floor(v * 8);
    const uShift = fract(u * 4 + (row % 2) * 0.5);
    const vBlock = fract(v * 8);
    const mortar = uShift < 0.04 || uShift > 0.96 || vBlock < 0.06 || vBlock > 0.94;
    const grain = fbmPeriodic(u, v, 16, 4, 131);
    return { h: mortar ? 0.12 : 0.7 + grain * 0.3, r: mortar ? 0.95 : 0.68 + grain * 0.22 };
  }, { normalStrength: 3.0 });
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
    const groove = Math.sin(v * Math.PI * 2 * 32) * 0.15;
    const grit = fbmPeriodic(u, v, 24, 3, 173);
    const rubber = Math.exp(-((u - 0.5) ** 2) / 0.05) * 0.22;
    return { h: 0.55 + grit * 0.3 + groove, r: Math.max(0.45, 0.8 - rubber + grit * 0.12) };
  }, { normalStrength: 2.2 });
  copyRepeat(runwayPBR.normalMap, base.runwayTex);
  copyRepeat(runwayPBR.roughnessMap, base.runwayTex);

  // Seamless wave ripples for reservoir and river sunlight glints
  const waterPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const w1 = Math.sin((u * 6 + v * 3) * Math.PI * 2) * 0.35;
    const w2 = Math.cos((u * 4 - v * 7) * Math.PI * 2) * 0.25;
    const micro = fbmPeriodic(u, v, 16, 3, 193) * 0.4;
    return { h: 0.5 + (w1 + w2) * 0.4 + micro * 0.35, r: 0.07 + micro * 0.08 };
  }, { normalStrength: 2.6 });
  copyRepeat(waterPBR.normalMap, base.waterTex);
  copyRepeat(waterPBR.roughnessMap, base.waterTex);

  // Granite / Quartzite Rock diffuse + normal + roughness (for instanced boulders & peaks)
  const rockPBR = buildNormalAndRoughnessFromField(128, (u, v) => {
    const strata = fbmPeriodic(u, v * 1.4, 5, 4, 211);
    const crackRaw = Math.abs(fbmPeriodic(u, v, 9, 4, 227) - 0.5) * 2.0;
    const fracture = Math.pow(Math.min(1, crackRaw * 1.9), 0.7);
    const grit = fbmPeriodic(u, v, 24, 3, 241);
    const h = strata * 0.45 + fracture * 0.4 + grit * 0.15;
    const r = Math.min(0.96, 0.66 + (1 - fracture) * 0.24 + grit * 0.08);
    const baseTone = 96 + strata * 58 + fracture * 34 - (1 - grit) * 18;
    const mossMix = Math.max(0, 0.42 - strata) * 0.7;
    const cr = baseTone * (1 - mossMix) + 64 * mossMix;
    const cg = (baseTone + 2) * (1 - mossMix) + 82 * mossMix;
    const cb = (baseTone - 4) * (1 - mossMix) + 52 * mossMix;
    return { h, r, c: [cr, cg, cb] };
  }, { normalStrength: 4.0, repeatX: 2, repeatY: 2, includeDiffuse: true });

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

  return {
    groundNormalTex: groundPBR.normalMap,
    groundRoughnessTex: groundPBR.roughnessMap,
    roadNormalTex: roadPBR.normalMap,
    roadRoughnessTex: roadPBR.roughnessMap,
    sidewalkNormalTex: sidewalkPBR.normalMap,
    sidewalkRoughnessTex: sidewalkPBR.roughnessMap,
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
  };
}
