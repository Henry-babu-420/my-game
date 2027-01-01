import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const RIVER_X = -94;

function isCityUrbanCore(x, z) {
  return x > -308 && x < 284 && z > -112 && z < 344;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function isZoneClearForNature(map, x, z, minWaterDist = 17, allowCityCore = false) {
  if (!allowCityCore && isCityUrbanCore(x, z)) return false;
  if (map.isRoadCorridor(x, z)) return false;
  if (map.f1Loop?.isOnF1Corridor(x, z, 20.0)) return false;
  if (Math.abs(x - RIVER_X) < minWaterDist && z > -205 && z < 520) return false;
  // Dam stilling basin & reservoir lake
  if (z < -138 && x > -165 && x < 145) return false;
  if (z < -220) return false;
  // Jeet Home & Fruit Shop
  if (x > -86 && x < -44 && z > -46 && z < -2) return false;
  // Petrol Pump
  if (x > -176 && x < -130 && z > -50 && z < -2) return false;
  // Riya House
  if (x > 54 && x < 98 && z > -56 && z < -2) return false;
  // Chandil Police HQ Compound (X: 106..168, Z: 12..76)
  if (x > 102 && x < 172 && z > 8 && z < 80) return false;
  // Chandil Air Force Base (X: 295..485, Z: -625..-335)
  if (x > 295 && x < 485 && z > -625 && z < -335) return false;
  // OYO & PG
  if (x > -152 && x < -98 && z > 74 && z < 144) return false;
  // S.S. +2 High School Campus & Stage/Ground
  if (Math.abs(x) < 92 && z > 134 && z < 262) return false;
  // Ayodhya Shri Ram Mandir Complex
  if (x > 184 && x < 276 && z > 6 && z < 124) return false;
  // Chandil 360° Mega Amusement Park (Two Joined East Plots across z=260 Tunnel: X: 184..276, Z: 143..337)
  if (x > 183 && x < 277 && z > 143 && z < 337) return false;
  // Chandil Aqua World Mega Water Park (West Resort District: X: -290..-194, Z: 12..128)
  if (x > -290 && x < -194 && z > 12 && z < 128) return false;
  // Club Chandil VIP & Parking
  if (x > -290 && x < -196 && z > 142 && z < 240) return false;
  // Chandil Junction West Railway Station & Tracks
  if (x > -378 && x < -312 && z > 48 && z < 172) return false;
  if (Math.abs(x + 352.65) < 16) return false;
  if (Math.abs(z + 96.65) < 16 || Math.abs(z - 376.65) < 16) return false;
  // Central South Station
  if (x > -86 && x < -6 && z > -118 && z < -68) return false;
  // Manikui East Station & Airport / Runways + West Subarnarekha Airport + All 6 Helipads
  if (x > 272 && z > -120 && z < 285) return false;
  if (x < -385 && z > -200 && z < 445) return false;
  for (const [hx, hz] of [[-245, -60], [165, -80], [352, -32], [352, 172], [-458, -32], [-458, 172]]) {
    if (Math.hypot(x - hx, z - hz) < 14.5) return false;
  }
  // Avoid steep ridges, peaks, or sloped cliffs where bases would overhang
  const h = map.getMountainHeight ? map.getMountainHeight(x, z) : 0;
  if (h > 8.0) return false;
  if (map.getMountainHeight) {
    const samples = [
      map.getMountainHeight(x + 2.5, z),
      map.getMountainHeight(x - 2.5, z),
      map.getMountainHeight(x, z + 2.5),
      map.getMountainHeight(x, z - 2.5),
    ];
    const minH = Math.min(h, ...samples);
    const maxH = Math.max(h, ...samples);
    if (maxH - minH > 1.45) return false;
  }
  return true;
}

/**
 * Builds an irregular multi-bough botanical leaf cluster geometry using angled
 * crisscrossing leaf-sprig cards so tree canopies look organic (no spheres/cones).
 */
export function createBotanicalClusterGeometry(numPlanes = 6, radius = 1.0, flattenY = 0.78, seedStart = 17) {
  const rand = seededRand(seedStart);
  const parts = [];
  for (let i = 0; i < numPlanes; i++) {
    const phi = (i / numPlanes) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const tilt = (rand() - 0.5) * 1.15;
    const w = radius * (1.05 + rand() * 0.55);
    const h = radius * flattenY * (0.95 + rand() * 0.50);
    const card = new THREE.PlaneGeometry(w, h, 1, 1);
    // Gentle botanical arch curvature on each leaf bough card
    const pos = card.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const px = pos.getX(k);
      const py = pos.getY(k);
      const arch = -(px * px + py * py) * 0.16;
      pos.setZ(k, arch);
    }
    card.rotateX(tilt);
    card.rotateY(phi);
    card.rotateZ((rand() - 0.5) * 0.65);
    card.translate(
      (rand() - 0.5) * radius * 0.58,
      (rand() - 0.5) * radius * flattenY * 0.48,
      (rand() - 0.5) * radius * 0.58
    );
    card.computeVertexNormals();
    parts.push(card);
  }
  return mergeGeometries(parts, false);
}

function createGrassClumpGeometry() {
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const rootCol = new THREE.Color(0x284018);
  const tipCol = new THREE.Color(0x8bb84d);
  const rand = seededRand(90125);
  let vertOff = 0;
  const blades = 6;

  for (let b = 0; b < blades; b++) {
    const ang = (b / blades) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const dist = 0.03 + rand() * 0.14;
    const ox = Math.cos(ang) * dist;
    const oz = Math.sin(ang) * dist;
    const h = 0.36 + rand() * 0.28;
    const w = 0.055 + rand() * 0.025;
    const lean = 0.14 + rand() * 0.22;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const sx = -dz * w;
    const sz = dx * w;

    // Root L/R -> Mid L/R -> Sharp Curved Tip
    const midY = h * 0.54;
    const midOut = lean * 0.36;
    const tipOut = lean;

    positions.push(
      ox - sx, 0, oz - sz,
      ox + sx, 0, oz + sz,
      ox + dx * midOut - sx * 0.55, midY, oz + dz * midOut - sz * 0.55,
      ox + dx * midOut + sx * 0.55, midY, oz + dz * midOut + sz * 0.55,
      ox + dx * tipOut, h, oz + dz * tipOut
    );
    uvs.push(0, 0, 1, 0, 0.2, 0.55, 0.8, 0.55, 0.5, 1);

    const midC = rootCol.clone().lerp(tipCol, 0.55);
    colors.push(
      rootCol.r, rootCol.g, rootCol.b,
      rootCol.r, rootCol.g, rootCol.b,
      midC.r, midC.g, midC.b,
      midC.r, midC.g, midC.b,
      tipCol.r, tipCol.g, tipCol.b
    );
    indices.push(
      vertOff, vertOff + 1, vertOff + 2,
      vertOff + 1, vertOff + 3, vertOff + 2,
      vertOff + 2, vertOff + 3, vertOff + 4
    );
    vertOff += 5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function isPavedRoadSurface(map, x, z, pad = 1.0) {
  const ew = [
    [-111, 5.2, -180, 280],
    [0, 7.2, -380, 310],
    [140, 6.2, -304, 280],
    [260, 7.2, -304, 438],
    [340, 7.2, -380, 363],
  ];
  for (let i = 0; i < ew.length; i++) {
    const [cz, hw, mn, mx] = ew[i];
    if (Math.abs(z - cz) < hw + pad && x >= mn - pad && x <= mx + pad) return true;
  }
  const ns = [
    [0, 7.2, -111, 140],
    [0, 7.2, 260, 395],
    [-180, 6.2, -111, 340],
    [-304, 6.7, 0, 340],
    [-380, 6.7, -111, 340],
    [180, 6.2, -111, 408],
    [280, 6.7, -140, 340],
    [433, 4.7, 185, 260],
  ];
  for (let i = 0; i < ns.length; i++) {
    const [cx, hw, mn, mx] = ns[i];
    if (Math.abs(x - cx) < hw + pad && z >= mn - pad && z <= mx + pad) return true;
  }
  // Overbridge ramps & approaches over Subarnarekha Canal (x = -124..-64 around E-W corridors)
  if (x >= -126 - pad && x <= -62 + pad) {
    for (const bz of [-111, 0, 140, 260, 340]) {
      if (Math.abs(z - bz) < 10.5 + pad) return true;
    }
  }
  // Clear Airport runways/terminals, Amusement Park, Water Park, School plaza, Mandir & Club forecourts
  if (x >= 278 && x <= 495 && z >= -95 && z <= 275) return true;
  if (x >= 352 && x <= 464 && z >= -290 && z <= 550) return true;
  if (x >= -610 && x <= -384 && z >= -205 && z <= 445) return true;
  if (x >= -578 && x <= -450 && z >= -360 && z <= 660) return true;
  if (x >= -378 && x <= -304 && z >= 52 && z <= 168) return true;
  if (x >= -84 && x <= -8 && z >= -114 && z <= -56) return true;
  if (x >= 208 && x <= 252 && z >= 6 && z <= 26) return true;
  if (x >= 184 && x <= 276 && z >= 143 && z <= 336) return true;
  if (x >= -276 && x <= -208 && z >= 146 && z <= 165) return true;
  if (x >= -290 && x <= -194 && z >= 12 && z <= 128) return true;
  if (isNearGhatSegs(map.westGhatSegs, x, z, 17.5 + pad)) return true;
  if (isNearGhatSegs(map.eastGhatSegs, x, z, 17.5 + pad)) return true;
  return false;
}

function isNearGhatSegs(segs, x, z, maxHalfWidth = 11) {
  if (!segs || !segs.length) return false;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const vx = s.x1 - s.x0;
    const vz = s.z1 - s.z0;
    const lenSq = vx * vx + vz * vz;
    const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((x - s.x0) * vx + (z - s.z0) * vz) / lenSq, 0, 1) : 0;
    if (Math.hypot(x - (s.x0 + u * vx), z - (s.z0 + u * vz)) < maxHalfWidth) return true;
  }
  return false;
}

function isSpotClearOfColliders(map, x, z, clearRad = 2.4) {
  if (!map) return true;
  if (isPavedRoadSurface(map, x, z, Math.min(clearRad, 1.4))) return false;
  if (Math.abs(x - RIVER_X) < 12.2 && z > -205 && z < 520) return false;
  if (Math.abs(x + 352.65) < 14 || Math.abs(z + 96.65) < 14 || Math.abs(z - 376.65) < 14) return false;
  if (z < -220 || (z < -138 && x > -165 && x < 145)) return false;
  const canopies = map.canopyZones || [];
  for (let i = 0; i < canopies.length; i++) {
    const cz = canopies[i];
    if (x >= cz.minX - clearRad && x <= cz.maxX + clearRad && z >= cz.minZ - clearRad && z <= cz.maxZ + clearRad) {
      return false;
    }
  }
  const cols = map.colliders || [];
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c.maxY <= 0.35) continue;
    if (x >= c.minX - clearRad && x <= c.maxX + clearRad && z >= c.minZ - clearRad && z <= c.maxZ + clearRad) {
      return false;
    }
  }
  return true;
}

let CACHED_PALM_FROND_TEX = null;
function createPalmFrondTexture() {
  if (CACHED_PALM_FROND_TEX) return CACHED_PALM_FROND_TEX;
  const w = 96;
  const h = 96;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1); // 0 = base stalk, 1 = frond tip
    for (let x = 0; x < w; x++) {
      const u = x / (w - 1);
      const dx = Math.abs(u - 0.5) * 2.0; // 0 = center spine, 1 = outer edge
      const env = Math.sin(Math.pow(v, 0.72) * Math.PI) * (0.28 + 0.74 * Math.sin(v * Math.PI * 0.92));
      const spine = dx < 0.045 && v < 0.95;
      // Serrated radiating pinnate palm leaflets along swept V-ribs
      const ribCoord = v * 22.0 - dx * 2.4;
      const leaflet = Math.abs(Math.sin(ribCoord * Math.PI));
      const leafletEnv = env * (0.52 + 0.48 * Math.pow(leaflet, 0.55));
      const inside = (spine || (dx < leafletEnv && leaflet > 0.20)) && v > 0.02 && v < 0.99;

      const idx = (y * w + x) * 4;
      if (inside) {
        const tipMix = v * 0.55 + dx * 0.45;
        const sunMix = 0.76 + tipMix * 0.36;
        data[idx] = Math.min(255, Math.round((spine ? 112 : 66 + tipMix * 44) * sunMix));
        data[idx + 1] = Math.min(255, Math.round((spine ? 142 : 148 + tipMix * 48) * sunMix));
        data[idx + 2] = Math.min(255, Math.round((spine ? 64 : 44 + tipMix * 24) * sunMix));
        data[idx + 3] = 255;
      } else {
        data[idx] = 48;
        data[idx + 1] = 120;
        data[idx + 2] = 42;
        data[idx + 3] = 0;
      }
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  CACHED_PALM_FROND_TEX = tex;
  return tex;
}

/**
 * Builds an arching, multi-tiered tropical palm crown (18 V-creased pinnate fronds
 * across 3 lush concentric tiers) so avenue and coastal palms render in one InstancedMesh draw call.
 */
function createPalmCrownGeometry() {
  const parts = [];
  const tiers = [
    { count: 5, pitchBase: 0.72, archHeight: 0.95, dropEnd: 0.75, bladeLen: 2.55, bladeW: 1.12, tint: 1.06, yOff: 0.16, rotOff: 0.10 },
    { count: 6, pitchBase: 0.46, archHeight: 0.78, dropEnd: 1.28, bladeLen: 3.35, bladeW: 1.30, tint: 0.96, yOff: 0.04, rotOff: 0.36 },
    { count: 4, pitchBase: 0.18, archHeight: 0.48, dropEnd: 1.65, bladeLen: 3.60, bladeW: 1.34, tint: 0.84, yOff: -0.08, rotOff: 0.62 },
  ];

  for (const tier of tiers) {
    for (let i = 0; i < tier.count; i++) {
      const yaw = (i / tier.count) * Math.PI * 2 + tier.rotOff;
      const bladeLen = tier.bladeLen + (i % 2) * 0.25;
      const card = new THREE.PlaneGeometry(tier.bladeW, bladeLen, 1, 2);
      card.rotateX(-Math.PI / 2);
      card.translate(0, 0, bladeLen * 0.5);
      const pos = card.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const px = pos.getX(k);
        const pz = pos.getZ(k);
        const u = Math.max(0, Math.min(1, pz / bladeLen));
        const archY = Math.sin(u * Math.PI * 0.68) * tier.archHeight - u * u * tier.dropEnd + tier.yOff;
        // Crease side leaflets into a crisp 3D V-trough around central rachis
        const vCrease = Math.abs(px) > 0.04 ? -Math.abs(px) * (0.28 + u * 0.22) : 0.05;
        pos.setXYZ(k, px, archY + vCrease, pz);
      }
      card.rotateY(yaw);
      card.computeVertexNormals();
      const g = card.index ? card.toNonIndexed() : card;
      const cnt = g.attributes.position.count;
      const cols = new Float32Array(cnt * 3);
      for (let v = 0; v < cnt; v++) {
        cols[v * 3] = tier.tint;
        cols[v * 3 + 1] = tier.tint * 1.03;
        cols[v * 3 + 2] = tier.tint * 0.94;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      parts.push(g);
      if (g !== card) card.dispose();
    }
  }
  return mergeGeometries(parts, false);
}

function createSculptedRockGeometry() {
  const geo = new THREE.DodecahedronGeometry(1.0, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n =
      0.86 +
      0.16 * Math.sin(vx * 3.1 + vy * 2.4) +
      0.11 * Math.cos(vz * 4.2 - vx * 1.9);
    // Flatten underside slightly so boulders seat firmly into terrain
    const yScale = vy < 0 ? 0.68 : 0.92;
    pos.setXYZ(i, vx * n, vy * n * yScale, vz * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds instanced environmental trees, boulders/rocks, and meadow grass tufts
 * using PBR diffuse + normal + roughness textures and THREE.InstancedMesh for high FPS.
 */
export function buildEnvironmentProps(map) {
  const scene = map.scene;
  const tex = map.textures;
  const rand = seededRand(20240505);

  const trunkMat = new THREE.MeshStandardMaterial({
    map: tex.barkTex || null,
    normalMap: tex.barkNormalTex || null,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: tex.barkRoughnessTex || null,
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.02,
  });

  const leafMat = new THREE.MeshStandardMaterial({
    map: tex.leafCanopyTex || tex.foliageTex || null,
    normalMap: tex.leafCanopyNormalTex || tex.foliageNormalTex || null,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughnessMap: tex.leafCanopyRoughnessTex || tex.foliageRoughnessTex || null,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.02,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });

  // Curated outer foothill, dam lake flank, riverbank & highway-approach trees (zero inside city core blocks!)
  const baseTreeCoords = [
    [-220, -162], [-255, -130], [-290, -142], [-195, -165],
    [-82, -138], [88, -138], [150, -135], [-128, -132], [-45, -138],
    [-330, -52], [-330, 12], [-332, 220], [-332, 295],
    [326, -130], [225, -142], [-140, 392], [118, 392], [145, 368],
    [-248, 376], [-48, 376], [235, 378],
  ];

  const treeCoords = [];
  for (const [tx, tz] of baseTreeCoords) {
    treeCoords.push([tx, tz]);
  }
  // Lush Riverfront, Dam Promenade, & Urban Pocket-Park Trees (verified clear of roads, tracks & buildings!)
  const avenueWaterfrontCandidates = [
    // Subarnarekha Canal Waterfront Promenade Parks
    [-108.5, -84], [-108.5, -56], [-108.5, -24], [-108.5, 24], [-108.5, 58], [-108.5, 92], [-108.5, 118],
    [-108.5, 166], [-108.5, 206], [-108.5, 236], [-108.5, 290], [-108.5, 318],
    [-79.5, -84], [-79.5, -58], [-79.5, -20], [-79.5, 24], [-79.5, 62], [-79.5, 118], [-79.5, 166], [-79.5, 208], [-79.5, 290],
    // Downtown Plaza, NH-32 & South Town Blvd Pocket Parks
    [68, -22], [118, -22], [-28, -22], [42, 272], [104, 272], [144, 272], [-44, 272], [-134, 24], [148, 24],
    // Chandil Dam Viewpoint Park Flanks
    [-156, -190], [-118, -190], [88, -190], [118, -190], [146, -190],
    // Lakeview & Boulevard Corner Parks
    [-168.5, -76], [-168.5, 36], [-168.5, 76], [-168.5, 114], [-168.5, 208],
    [168.5, -62], [168.5, 14], [168.5, 120],
    [-18, -86], [18, -86], [-18, 126], [18, 126],
    [-18, 280], [22, 280], [-108, 280], [96, 280],
  ];
  for (const [px, pz] of avenueWaterfrontCandidates) {
    if (!isSpotClearOfColliders(map, px, pz, 2.2)) continue;
    if (treeCoords.some(([ex, ez]) => Math.hypot(ex - px, ez - pz) < 11)) continue;
    treeCoords.push([px, pz]);
  }
  for (let i = 0; i < 900 && treeCoords.length < 96; i++) {
    const tx = (rand() - 0.5) * 980;
    const tz = -260 + rand() * 720;
    if (!isZoneClearForNature(map, tx, tz, 19, false)) continue;
    if (treeCoords.some(([ex, ez]) => Math.hypot(ex - tx, ez - tz) < 22)) continue;
    treeCoords.push([tx, tz]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.56, 4.4, 6);
  const branchGeo = new THREE.CylinderGeometry(0.08, 0.20, 2.5, 4, 1, true);
  const canopyGeo = createBotanicalClusterGeometry(6, 1.58, 0.78, 17);

  const addSpatialInstanced = (geo, mat, matrices, colors = null, { castShadow = false, receiveShadow = true, cellSize = 360 } = {}) => {
    const cells = new Map();
    for (let i = 0; i < matrices.length; i++) {
      const m = matrices[i];
      const e = m.elements;
      const key = `${Math.floor(e[12] / cellSize)},${Math.floor(e[14] / cellSize)}`;
      let bucket = cells.get(key);
      if (!bucket) { bucket = { mats: [], cols: colors ? [] : null }; cells.set(key, bucket); }
      bucket.mats.push(m);
      if (colors) bucket.cols.push(colors[i]);
    }
    let first = null;
    for (const bucket of cells.values()) {
      const inst = new THREE.InstancedMesh(geo, mat, bucket.mats.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = receiveShadow;
      for (let i = 0; i < bucket.mats.length; i++) {
        inst.setMatrixAt(i, bucket.mats[i]);
        if (bucket.cols) inst.setColorAt(i, bucket.cols[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingBox();
      inst.computeBoundingSphere();
      inst.frustumCulled = true;
      scene.add(inst);
      if (!first) first = inst;
    }
    return first;
  };

  const trunkMats = [];
  const branchMats = [];
  const crownMats = [];
  const crownCols = [];

  const dummy = new THREE.Object3D();
  const foliagePalette = [
    new THREE.Color(0x9ee078),
    new THREE.Color(0x82cc60),
    new THREE.Color(0xb2e884),
    new THREE.Color(0x70ba52),
    new THREE.Color(0xc2e276),
  ];
  let _unusedBi = 0;
  let _unusedCi = 0;
  treeCoords.forEach(([tx, tz], idx) => {
    const baseY = Math.max(0, map.getMountainHeight ? map.getMountainHeight(tx, tz) : 0) - 0.08;
    const rotY = rand() * Math.PI * 2;
    const species = idx % 3; // 0: Broad Banyan/Peepal, 1: Tall Sal/Ashoka, 2: Spreading Umbrella Gulmohar
    const sc = (species === 1 ? 1.05 : 0.90) + rand() * 0.36;
    const leanX = (rand() - 0.5) * 0.07;

    dummy.position.set(tx, baseY + 2.15 * sc, tz);
    dummy.rotation.set(leanX, rotY, (rand() - 0.5) * 0.06);
    dummy.scale.set(sc * (species === 0 ? 1.15 : 0.95), sc * (species === 1 ? 1.24 : 1.0), sc * (species === 0 ? 1.15 : 0.95));
    dummy.updateMatrix();
    trunkMats.push(dummy.matrix.clone());

    const branchSpecs = species === 1
      ? [[0.65, 0.25, -0.45], [-0.60, -0.25, 0.42], [0.22, -0.62, -0.38], [-0.25, 0.58, 0.40]]
      : [[0.92, 0.38, -0.68], [-0.88, -0.34, 0.65], [0.35, -0.88, -0.62], [-0.32, 0.86, 0.64]];
    for (let b = 0; b < 4; b++) {
      const [bx, bz, tilt] = branchSpecs[b];
      dummy.position.set(tx + bx * 0.55 * sc, baseY + (species === 1 ? 4.4 : 3.9) * sc, tz + bz * 0.55 * sc);
      dummy.rotation.set(b >= 2 ? tilt * 0.7 : 0, rotY + b * 0.4, b < 2 ? tilt : 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      branchMats.push(dummy.matrix.clone());
    }

    const tierClusters = species === 1
      ? [
          [0.0, 4.75, 0.0, 1.48, 1.05, foliagePalette[(idx + 1) % 5]],
          [0.85, 4.45, 0.48, 1.26, 0.92, foliagePalette[idx % 5]],
          [-0.82, 4.55, -0.45, 1.28, 0.92, foliagePalette[(idx + 3) % 5]],
          [0.38, 5.55, -0.55, 1.20, 0.96, foliagePalette[(idx + 2) % 5]],
          [0.0, 6.25, 0.0, 1.10, 1.02, foliagePalette[(idx + 2) % 5]],
        ]
      : species === 2
        ? [
            [0.0, 4.35, 0.0, 1.72, 0.78, foliagePalette[idx % 5]],
            [1.42, 4.20, 0.68, 1.48, 0.72, foliagePalette[(idx + 4) % 5]],
            [-1.38, 4.15, -0.64, 1.48, 0.72, foliagePalette[(idx + 2) % 5]],
            [0.64, 4.25, -1.35, 1.42, 0.70, foliagePalette[(idx + 1) % 5]],
            [0.08, 5.15, 0.08, 1.40, 0.74, foliagePalette[(idx + 4) % 5]],
          ]
        : [
            [0.0, 4.20, 0.0, 1.76, 0.96, foliagePalette[(idx + 1) % 5]],
            [1.35, 3.95, 0.72, 1.48, 0.88, foliagePalette[idx % 5]],
            [-1.28, 4.05, -0.68, 1.50, 0.88, foliagePalette[(idx + 3) % 5]],
            [-0.58, 4.95, 0.75, 1.38, 0.90, foliagePalette[(idx + 1) % 5]],
            [0.12, 5.45, -0.12, 1.32, 0.92, foliagePalette[(idx + 2) % 5]],
          ];

    for (let k = 0; k < 5; k++) {
      const [ox, oy, oz, radW, radH, col] = tierClusters[k];
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      const rx = ox * cosR - oz * sinR;
      const rz = ox * sinR + oz * cosR;
      dummy.position.set(tx + rx * sc, baseY + oy * sc, tz + rz * sc);
      dummy.rotation.set((rand() - 0.5) * 0.18, rotY + k * 1.1, (rand() - 0.5) * 0.18);
      dummy.scale.set(radW * sc, radH * sc, radW * sc);
      dummy.updateMatrix();
      crownMats.push(dummy.matrix.clone());
      crownCols.push(col);
    }
    map.addCollider(tx, tz, 1.05 * sc, 1.05 * sc, baseY, baseY + 5.2 * sc, 'tree');
  });
  const trunkInst = addSpatialInstanced(trunkGeo, trunkMat, trunkMats, null, { castShadow: false, receiveShadow: true });
  const branchInst = addSpatialInstanced(branchGeo, trunkMat, branchMats, null, { castShadow: false, receiveShadow: true });
  const crownInst = addSpatialInstanced(canopyGeo, leafMat, crownMats, crownCols, { castShadow: false, receiveShadow: true });

  // 2. Repeating PBR Boulders & Foothill / Riverbank Rocks via THREE.InstancedMesh (High FPS!)
  const rockGeo = createSculptedRockGeometry();
  const rockMat = new THREE.MeshStandardMaterial({
    map: tex.rockTex || null,
    normalMap: tex.rockNormalTex || null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: tex.rockRoughnessTex || null,
    color: 0xffffff,
    roughness: 0.84,
    metalness: 0.06,
  });

  const rockCountMax = 72;
  const rockMats = [];
  const rockCols = [];

  const rockColors = [
    new THREE.Color(0xd2cfc7),
    new THREE.Color(0xbfb9ae),
    new THREE.Color(0xc9c2b4),
    new THREE.Color(0xa9aba3),
  ];
  let rockCount = 0;

  // Scenic Riverbank & Dam Flank boulders first, then outer countryside & foothill outcrops
  for (let i = 0; i < 1600 && rockCount < rockCountMax; i++) {
    let rx;
    let rz;
    if (i < 110) {
      const side = i % 2 === 0 ? -1 : 1;
      rx = RIVER_X + side * (12.2 + rand() * 3.8);
      rz = -145 + rand() * 480;
    } else {
      rx = (rand() - 0.5) * 980;
      rz = -260 + rand() * 720;
    }
    const allowRiver = Math.abs(rx - RIVER_X) < 18;
    if (!isZoneClearForNature(map, rx, rz, 14.0, allowRiver)) continue;
    if (map.f1Loop?.isOnF1Corridor?.(rx, rz, 15.0)) continue;
    if (treeCoords.some(([tx, tz]) => Math.hypot(tx - rx, tz - rz) < 4.5)) continue;

    const ry = Math.max(0, map.getMountainHeight ? map.getMountainHeight(rx, rz) : 0);
    const sx = 0.65 + rand() * 1.45;
    const sy = 0.48 + rand() * 0.95;
    const sz = 0.65 + rand() * 1.35;
    dummy.position.set(rx, ry - sy * 0.12, rz);
    dummy.rotation.set((rand() - 0.5) * 0.28, rand() * Math.PI * 2, (rand() - 0.5) * 0.28);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMats.push(dummy.matrix.clone());
    rockCols.push(rockColors[rockCount % rockColors.length]);

    if (Math.max(sx, sz) >= 1.15 && ry < 14) {
      map.addCollider(rx, rz, sx * 1.45, sz * 1.45, ry, ry + sy * 1.3, 'rock');
    }
    rockCount++;
  }
  const rockInst = addSpatialInstanced(rockGeo, rockMat, rockMats, rockCols, { castShadow: false, receiveShadow: true, cellSize: 480 });

  // 3. Natural Outer Foothill Grass Tufts & Bushes (strictly OUTSIDE city urban blocks!)
  const grassGeo = createGrassClumpGeometry();
  const grassMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const grassAnchors = [...treeCoords];
  const grassMax = 140;
  const grassMats = [];
  let placedGrass = 0;
  for (let i = 0; i < 2200 && placedGrass < grassMax; i++) {
    let gx;
    let gz;
    if (i < 900 && grassAnchors.length) {
      const [ax, az] = grassAnchors[i % grassAnchors.length];
      const ang = rand() * Math.PI * 2;
      const rr = 0.8 + rand() * 5.2;
      gx = ax + Math.cos(ang) * rr;
      gz = az + Math.sin(ang) * rr;
    } else {
      gx = (rand() - 0.5) * 820;
      gz = -245 + rand() * 680;
    }
    if (!isZoneClearForNature(map, gx, gz, 13.5, false)) continue;
    const gy = Math.max(0, map.getMountainHeight ? map.getMountainHeight(gx, gz) : 0) - 0.05;
    dummy.position.set(gx, gy, gz);
    dummy.rotation.set((rand() - 0.5) * 0.14, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    const sw = 1.15 + rand() * 1.15;
    const sh = 1.05 + rand() * 1.15;
    dummy.scale.set(sw, sh, sw);
    dummy.updateMatrix();
    grassMats.push(dummy.matrix.clone());
    placedGrass++;
  }
  const grassInst = addSpatialInstanced(grassGeo, grassMat, grassMats, null, { castShadow: false, receiveShadow: true, cellSize: 480 });

  // 4. Instanced Foothill Multi-Leaf Bushes (outside urban city blocks)
  const bushGeo = createBotanicalClusterGeometry(4, 0.98, 0.68, 97);
  const bushMax = 72;
  const bushMats = [];
  const bushCols = [];
  const bushColors = [
    new THREE.Color(0xa6d288),
    new THREE.Color(0x8bb96d),
    new THREE.Color(0x7aa460),
    new THREE.Color(0xc2d47c),
  ];
  let placedBushes = 0;
  for (let i = 0; i < 1200 && placedBushes < bushMax; i++) {
    let bx;
    let bz;
    if (i < 240 && grassAnchors.length) {
      const [tx, tz] = grassAnchors[i % grassAnchors.length];
      const ang = rand() * Math.PI * 2;
      const rr = 1.8 + rand() * 5.2;
      bx = tx + Math.cos(ang) * rr;
      bz = tz + Math.sin(ang) * rr;
    } else {
      bx = (rand() - 0.5) * 820;
      bz = -245 + rand() * 680;
    }
    if (!isZoneClearForNature(map, bx, bz, 14.5, false)) continue;
    const by = Math.max(0, map.getMountainHeight ? map.getMountainHeight(bx, bz) : 0) + 0.34;
    const bs = 0.78 + rand() * 0.78;
    dummy.position.set(bx, by, bz);
    dummy.rotation.set((rand() - 0.5) * 0.2, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(bs * 1.18, bs * 0.78, bs * 1.18);
    dummy.updateMatrix();
    bushMats.push(dummy.matrix.clone());
    bushCols.push(bushColors[placedBushes % bushColors.length]);
    placedBushes++;
  }
  const bushInst = addSpatialInstanced(bushGeo, leafMat, bushMats, bushCols, { castShadow: false, receiveShadow: true, cellSize: 480 });

  // 5. GTA 5/6 Coastal Palms along Avenues, South Town Blvd & Waterfront Promenades (3 GPU Draw Calls!)
  const rawPalmSpots = [
    // NH-32 Main Blvd sidewalks
    [-165, 9.6], [-134, 9.6], [-52, 9.6], [-16, 9.6], [16, 9.6], [38, 9.6], [68, 9.6], [102, 9.6], [136, 9.6], [164, 9.6],
    [-134, -9.6], [-125, -9.6], [-36, -9.6], [-16, -9.6], [16, -9.6], [42, -9.6], [108, -9.6], [142, -9.6], [166, -9.6],
    [196, -9.6], [228, -9.6], [262, -9.6], [194, 9.6], [266, 9.6],
    // Central Main Ave (X=0) outer planter edge (leaves X=±11 pedestrian walkway completely open)
    [9.4, -74], [9.4, -48], [9.4, -18], [9.4, 22], [9.4, 54], [9.4, 88], [9.4, 118],
    [-9.4, -48], [-9.4, -18], [-9.4, 22], [-9.4, 54], [-9.4, 88], [-9.4, 118],
    // Campus Ave (Z=140) & South Town Blvd (Z=260) sidewalks
    [-162, 131.5], [-138, 131.5], [-66, 131.5], [-26, 131.5], [26, 131.5], [66, 131.5], [108, 131.5], [156, 131.5],
    [-162, 148.5], [-128, 148.5], [96, 148.5], [148, 148.5],
    [-162, 251.5], [-126, 251.5], [-58, 251.5], [-18, 251.5], [22, 251.5], [64, 251.5], [98, 251.5], [152, 251.5],
    [-258, 269.5], [-212, 269.5], [-156, 269.5], [-56, 269.5], [48, 269.5], [128, 269.5],
    // Eastern Bypass (X=180) & Airport Boulevard (X=280) sidewalks
    [171.5, -52], [171.5, 42], [171.5, 96], [171.5, 174], [171.5, 226],
    [270.8, -58], [270.8, -24], [270.8, 36], [270.8, 86], [270.8, 176], [270.8, 228],
    // Lake Rd (X=-180) & Subarnarekha Waterfront Promenade Palms
    [-169.5, 18], [-169.5, 58], [-169.5, 96], [-169.5, 178], [-169.5, 224], [-169.5, 286],
    [-107.0, -40], [-107.0, -18], [-107.0, 18], [-107.0, 40], [-107.0, 106], [-107.0, 184], [-107.0, 296],
    [-81.0, -70], [-81.0, -18], [-81.0, 18], [-81.0, 42], [-81.0, 184], [-81.0, 296],
  ];
  const palmSpots = rawPalmSpots.filter(([px, pz]) => isSpotClearOfColliders(map, px, pz, 1.05));

  const palmTrunkGeo = new THREE.CylinderGeometry(0.15, 0.34, 10.2, 5, 3);
  const ptPos = palmTrunkGeo.attributes.position;
  for (let i = 0; i < ptPos.count; i++) {
    const py = ptPos.getY(i);
    const u = (py + 5.1) / 10.2;
    const ringSwell = 1.0 + 0.05 * Math.sin(u * Math.PI * 16);
    ptPos.setX(i, ptPos.getX(i) * ringSwell + Math.sin(u * 1.9) * 0.44 + u * u * 0.36);
    ptPos.setZ(i, ptPos.getZ(i) * ringSwell);
  }
  palmTrunkGeo.computeVertexNormals();
  const palmCrownGeo = createPalmCrownGeometry();
  const palmTrunkMat = new THREE.MeshStandardMaterial({
    map: tex.barkTex || null,
    normalMap: tex.barkNormalTex || null,
    roughnessMap: tex.barkRoughnessTex || null,
    color: 0xa6927c,
    roughness: 0.90,
  });
  const palmLeafMat = new THREE.MeshStandardMaterial({
    map: createPalmFrondTexture(),
    vertexColors: true,
    roughness: 0.60,
    metalness: 0.02,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });
  const palmPlanterGeo = new THREE.BoxGeometry(1.18, 0.18, 1.18);
  const palmPlanterMat = new THREE.MeshStandardMaterial({
    map: tex.concreteTex || null,
    color: 0x9aa0a8,
    roughness: 0.88,
  });

  const palmPlanterMats = [];
  const palmTrunkMats = [];
  const palmCrownMats = [];

  palmSpots.forEach(([px, pz], idx) => {
    const sc = 0.92 + (idx % 5) * 0.08;
    const ry = ((idx * 137) % 360) * (Math.PI / 180);
    const tipBend = (Math.sin(1.9) * 0.44 + 0.36) * sc;
    const topBendX = Math.cos(ry) * tipBend;
    const topBendZ = -Math.sin(ry) * tipBend;
    dummy.position.set(px, 0.09, pz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    palmPlanterMats.push(dummy.matrix.clone());

    dummy.position.set(px, 5.1 * sc, pz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    palmTrunkMats.push(dummy.matrix.clone());

    dummy.position.set(px + topBendX * 0.96, 10.12 * sc, pz + topBendZ * 0.96);
    dummy.rotation.set(0, ry + 0.35, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    palmCrownMats.push(dummy.matrix.clone());
    map.addCollider(px, pz, 0.72, 0.72, 0, 5.2, 'palm');
  });
  const palmPlanterInst = addSpatialInstanced(palmPlanterGeo, palmPlanterMat, palmPlanterMats, null, { castShadow: false, receiveShadow: true, cellSize: 300 });
  const palmTrunkInst = addSpatialInstanced(palmTrunkGeo, palmTrunkMat, palmTrunkMats, null, { castShadow: false, receiveShadow: true, cellSize: 300 });
  const palmCrownInst = addSpatialInstanced(palmCrownGeo, palmLeafMat, palmCrownMats, null, { castShadow: false, receiveShadow: true, cellSize: 300 });

  return {
    trunkInst,
    branchInst,
    crownInst,
    rockInst,
    grassInst,
    bushInst,
    palmPlanterInst,
    palmTrunkInst,
    palmCrownInst,
    treeCount: treeCoords.length,
    rockCount,
    palmCount: palmSpots.length,
  };
}
