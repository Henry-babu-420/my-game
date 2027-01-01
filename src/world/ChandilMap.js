import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createWorldTextures, createSignTexture, createSignAtlasSlot, createAtlasSignMesh } from './Textures.js';
import { applyWorldBoxUVs, applyWorldRoadShader, applyInteriorParallaxGlass, mergeStaticSubtree, getCachedMaterial } from './PBRMaps.js';
import { createSedanGeometry, createSuvGeometry, getCarCabinGeos, VEHICLE_SHADOW_GEO, VEHICLE_SHADOW_MAT } from '../entities/Vehicles.js';

const _matBatchPos = new THREE.Vector3();
const _matBatchEuler = new THREE.Euler();
const _matBatchQuat = new THREE.Quaternion();
const _matBatchOne = new THREE.Vector3(1, 1, 1);
const _matBatchM4 = new THREE.Matrix4();
import { SchoolCampus } from './SchoolCampus.js';
import { ChandilTrainSystem } from '../entities/ChandilTrain.js';
import { AirportTrafficSystem } from '../entities/AirportTraffic.js';
import { buildAyodhyaRamMandir } from './RamMandir.js';
import { buildVIPDJClub } from './DJClub.js';
import { buildWaterPark } from './WaterPark.js';
import { buildAmusementPark } from './AmusementPark.js';
import { buildEnvironmentProps, createBotanicalClusterGeometry } from './EnvironmentProps.js';
import { buildF1HighwayLoop, createSeamlessHighwayMaterialSet } from './F1HighwayLoop.js';
import { createSharedWaterUniforms, syncSharedWaterUniforms, createOpenWaterMaterial } from './WaterShader.js';

function pushColoredGeo(list, geo, colorHex, x, y, z, rotY = 0, rotX = 0, rotZ = 0) {
  if (rotZ) geo.rotateZ(rotZ);
  if (rotX) geo.rotateX(rotX);
  if (rotY) geo.rotateY(rotY);
  if (x || y || z) geo.translate(x, y, z);
  const count = geo.attributes.position.count;
  const c = new THREE.Color(colorHex);
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  list.push(geo);
}

function pushColoredBox(list, w, h, d, colorHex, x, y, z, rotY = 0, rotX = 0, rotZ = 0) {
  pushColoredGeo(list, new THREE.BoxGeometry(w, h, d), colorHex, x, y, z, rotY, rotX, rotZ);
}

function pushStaticUVGeo(list, rawGeo, uvScaleU = 1, uvScaleV = 1, x = 0, y = 0, z = 0, rotX = 0, rotY = 0, rotZ = 0) {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (uvScaleU !== 1 || uvScaleV !== 1) {
    const uv = g.attributes.uv;
    if (uv) {
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * uvScaleU, uv.getY(i) * uvScaleV);
      }
      uv.needsUpdate = true;
    }
  }
  if (rotZ) g.rotateZ(rotZ);
  if (rotX) g.rotateX(rotX);
  if (rotY) g.rotateY(rotY);
  if (x || y || z) g.translate(x, y, z);
  list.push(g);
  rawGeo.dispose();
}

function colorizeGeo(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const count = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return g;
}

function createRealFishGeometry() {
  const parts = [];
  const body = new THREE.SphereGeometry(0.18, 8, 6);
  body.scale(0.62, 0.95, 2.35);
  parts.push(colorizeGeo(body, 0xe8a838));

  const belly = new THREE.SphereGeometry(0.14, 7, 5);
  belly.scale(0.55, 0.65, 2.1);
  belly.translate(0, -0.05, 0.02);
  parts.push(colorizeGeo(belly, 0xf2f4f7));

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, 0);
  tailShape.lineTo(-0.34, 0.24);
  tailShape.lineTo(-0.22, 0);
  tailShape.lineTo(-0.34, -0.24);
  tailShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.025, bevelEnabled: false });
  tailGeo.translate(0, 0, -0.0125);
  tailGeo.rotateY(Math.PI / 2);
  tailGeo.translate(0, 0, -0.36);
  parts.push(colorizeGeo(tailGeo, 0xd45b28));

  const dorsalShape = new THREE.Shape();
  dorsalShape.moveTo(0.14, 0);
  dorsalShape.lineTo(-0.02, 0.16);
  dorsalShape.lineTo(-0.22, 0.10);
  dorsalShape.lineTo(-0.18, 0);
  dorsalShape.closePath();
  const dorsalGeo = new THREE.ExtrudeGeometry(dorsalShape, { depth: 0.018, bevelEnabled: false });
  dorsalGeo.translate(0, 0, -0.009);
  dorsalGeo.rotateY(-Math.PI / 2);
  dorsalGeo.translate(0, 0.14, -0.02);
  parts.push(colorizeGeo(dorsalGeo, 0xd45b28));

  for (const sx of [-1, 1]) {
    const pec = new THREE.ConeGeometry(0.065, 0.18, 4);
    pec.rotateZ(sx * 1.15);
    pec.rotateY(-sx * 0.4);
    pec.translate(sx * 0.13, -0.04, 0.12);
    parts.push(colorizeGeo(pec, 0xf0c26e));

    const eye = new THREE.SphereGeometry(0.028, 4, 4);
    eye.translate(sx * 0.075, 0.045, 0.30);
    parts.push(colorizeGeo(eye, 0x111317));
  }

  return mergeGeometries(parts, false);
}

function createCurvedRoadRibbon(pts, width, texRepeatPerMeter = 1 / 18) {
  const n = pts.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];
  let accumDist = 0;

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i > 0) {
      accumDist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z, p.y - pts[i - 1].y);
    }
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    let tx = pNext.x - pPrev.x;
    let tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    tx /= tLen;
    tz /= tLen;

    const rx = -tz;
    const rz = tx;
    const hw = width / 2;

    const vi = i * 2;
    positions[vi * 3] = p.x - rx * hw;
    positions[vi * 3 + 1] = p.y + 0.025;
    positions[vi * 3 + 2] = p.z - rz * hw;

    positions[(vi + 1) * 3] = p.x + rx * hw;
    positions[(vi + 1) * 3 + 1] = p.y + 0.025;
    positions[(vi + 1) * 3 + 2] = p.z + rz * hw;

    const vCoord = accumDist * texRepeatPerMeter;
    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = vCoord;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = vCoord;

    if (i < n - 1) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function queryPolylineHeight(segs, x, z, maxHalfWidth = 6.2) {
  if (!segs || !segs.length) return -1;
  let b = segs._bounds;
  if (!b) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s.x0 < minX) minX = s.x0; if (s.x1 < minX) minX = s.x1;
      if (s.x0 > maxX) maxX = s.x0; if (s.x1 > maxX) maxX = s.x1;
      if (s.z0 < minZ) minZ = s.z0; if (s.z1 < minZ) minZ = s.z1;
      if (s.z0 > maxZ) maxZ = s.z0; if (s.z1 > maxZ) maxZ = s.z1;
    }
    b = segs._bounds = { minX, maxX, minZ, maxZ };
  }
  if (x < b.minX - maxHalfWidth || x > b.maxX + maxHalfWidth || z < b.minZ - maxHalfWidth || z > b.maxZ + maxHalfWidth) {
    return -1;
  }
  let bestH = -1;
  let bestD = maxHalfWidth;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const vx = s.x1 - s.x0;
    const vz = s.z1 - s.z0;
    const lenSq = vx * vx + vz * vz;
    const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((x - s.x0) * vx + (z - s.z0) * vz) / lenSq, 0, 1) : 0;
    const cx = s.x0 + u * vx;
    const cz = s.z0 + u * vz;
    const d = Math.hypot(x - cx, z - cz);
    if (d < bestD) {
      bestD = d;
      bestH = s.y0 + u * (s.y1 - s.y0);
    }
  }
  return bestH;
}

const RIVER_X = -94;
const BRIDGE_ZS = [-111, 0, 140, 260, 340];
const DAM_CREST_Y = 18.0;
const RESERVOIR_Y = 14.5;

export class ChandilMap {
  constructor(scene, skyWeather) {
    this.scene = scene;
    this.skyWeather = skyWeather;
    this.textures = createWorldTextures();
    this.waterUniforms = createSharedWaterUniforms(this.textures, this.skyWeather);
    this.colliders = []; // { minX, maxX, minZ, maxZ, minY, maxY, tag }
    this._colGrid = new Map();
    this._colSeen = [];
    this._colStamp = 1;
    this._waveTimer = 0;
    this._camRayTmp = new THREE.Vector3();
    this.cylColliders = []; // { x, z, r, minY, maxY }
    this.rooftops = [];  // { minX, maxX, minZ, maxZ, topY }
    this.mtnSegs = 160;
    this.mtnHeights = null;
    this._plainBoxMatCache = new Map();
    this.zones = [];     // Interactive map zones & locations
    this.lamps = [];
    this.waterMeshes = [];
    this.waveSurfaces = [];
    this.waveFoamInst = null;
    this.waveFoamData = [];
    this.waterfallMeshes = [];
    this.fishSchools = [];
    this.crossingGates = [];
    this.fobWalkSurfaces = [];
    this.stationBenchSpots = [];
    this.airportSeatSpots = [];
    this.airportRadarDishes = [];
    this.airportTraffic = null;
    this.ramMandir = null;
    this.djClub = null;
    this.waterPark = null;
    this.amusementPark = null;
    this.canopyZones = [];
    this.camBlockers = [];
    this._signMatCache = new Map();
    this._signAtlasMatCache = new Map();
    this._signAtlasBatches = new Map();
    this._westAirportGroup = null;
    this._eastAirportGroup = null;
    this._underwaterGroup = null;
    this._activeBuildGroup = null;
    this._westApVisible = false;
    this._eastApVisible = false;
    this._uwVisible = false;
    this._lodSigns = [];
    this.westGhatSegs = [];
    this.eastGhatSegs = [];
    this._batches = {
      solid: [],
      concrete: [],
      plaster: [],
      facade: [],
      brick: [],
      corrugated: [],
      shutter: [],
      wood: [],
      aoSkirt: [],
      cables: [],
      curb: [],
      sidewalk: [],
      glass: [],
      airportGlass: [],
      corpGlass: [],
      aptGlass: [],
      neonCyan: [],
      neonPink: [],
      neonAmber: [],
      lampBulb: [],
      asphalt: [],
      nhRoad: [],
      crossJunc: [],
      tJunc: [],
      apron: [],
      railCross: [],
      damFlood: [],
      damBeacon: [],
      heliRing: [],
      heliBulb: [],
      sigRed: [],
      sigAmber: [],
      sigGreen: [],
    };
    this._matBatches = new Map();
    this._flushedBatches = false;
    this._glowSignMats = [];
    this._neonCityMats = [];
    this._corpGlassMat = null;
    this._aptGlassMat = null;
    this._waterTankPlacements = [];
    this._acUnitPlacements = [];
    this.hidingSpots = [
      { id: 'wardrobe', name: 'Wardrobe Corner', pos: new THREE.Vector3(79.5, 4.4, -42.5) },
      { id: 'balcony', name: 'Balcony Railing Shadow', pos: new THREE.Vector3(68.2, 4.4, -31.0) },
    ];
    this.buildWorld();
  }

  _indexCollider(idx, c) {
    const gMinX = Math.floor(c.minX / 32);
    const gMaxX = Math.floor(c.maxX / 32);
    const gMinZ = Math.floor(c.minZ / 32);
    const gMaxZ = Math.floor(c.maxZ / 32);
    for (let gx = gMinX; gx <= gMaxX; gx++) {
      for (let gz = gMinZ; gz <= gMaxZ; gz++) {
        const key = `${gx},${gz}`;
        let bucket = this._colGrid.get(key);
        if (!bucket) { bucket = []; this._colGrid.set(key, bucket); }
        bucket.push(idx);
      }
    }
  }

  addCollider(cx, cz, w, d, minY = 0, maxY = 12, tag = 'solid') {
    const minX = cx - w / 2;
    const maxX = cx + w / 2;
    const minZ = cz - d / 2;
    const maxZ = cz + d / 2;
    const idx = this.colliders.length;
    const col = { minX, maxX, minZ, maxZ, minY, maxY, tag };
    this.colliders.push(col);
    this._indexCollider(idx, col);
    if (tag === 'roof' || (maxY >= 4.0 && w >= 5 && d >= 5)) {
      this.rooftops.push({ minX, maxX, minZ, maxZ, topY: maxY });
    }
  }

  addCylinderCollider(x, z, r, minY = 0, maxY = 30) {
    this.cylColliders.push({ x, z, r, minY, maxY });
  }

  makeBox(w, h, d, color, x, y, z, opts = {}) {
    if (opts.collide) {
      this.addCollider(x, z, w, d, y - h / 2, y + h / 2, opts.tag || 'solid');
    }
    const rx = opts.rotX || 0;
    const ry = opts.rotY || 0;
    const rz = opts.rotZ || 0;
    if (!opts.material) {
      if (opts.map === this.textures.concreteTex) {
        pushColoredBox(this._batches.concrete, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
      if (opts.map === this.textures.plasterTex) {
        pushColoredBox(this._batches.plaster, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
      if (opts.map === this.textures.buildingFacadeTex) {
        pushColoredBox(this._batches.facade, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
      if (opts.map === this.textures.brickTex) {
        pushColoredBox(this._batches.brick, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
      if (opts.map === this.textures.corrugatedTex) {
        pushColoredBox(this._batches.corrugated, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
      if (opts.map === this.textures.shutterTex) {
        pushColoredBox(this._batches.shutter, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
      if (opts.map === this.textures.woodTex) {
        pushColoredBox(this._batches.wood, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
      if (!opts.map) {
        pushColoredBox(this._batches.solid, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
    }
    if (opts.batchGlass) {
      pushColoredBox(this._batches.glass, w, h, d, color, x, y, z, ry, rx, rz);
      return null;
    }

    if (opts.material && !opts.dynamic && !opts.material.vertexColors && !opts.material.transparent && !this._flushedBatches) {
      const cast = !!(opts.castShadow ?? false);
      const recv = !!(opts.receiveShadow ?? true);
      const tagGroup = this._activeBuildGroup || null;
      const key = `${tagGroup ? tagGroup.uuid : 's'}|${opts.material.uuid}|${cast ? 1 : 0}|${recv ? 1 : 0}`;
      let entry = this._matBatches.get(key);
      if (!entry) {
        entry = { mat: opts.material, cast, recv, group: tagGroup || this.scene, geos: [] };
        this._matBatches.set(key, entry);
      }
      const raw = new THREE.BoxGeometry(w, h, d);
      const g = raw.index ? raw.toNonIndexed() : raw;
      if (rx || ry || rz || x || y || z) {
        _matBatchPos.set(x, y, z);
        _matBatchQuat.setFromEuler(_matBatchEuler.set(rx, ry, rz, 'XYZ'));
        _matBatchM4.compose(_matBatchPos, _matBatchQuat, _matBatchOne);
        g.applyMatrix4(_matBatchM4);
      }
      if (g !== raw) raw.dispose();
      entry.geos.push(g);
      return null;
    }

    const rgh = opts.roughness ?? 0.78;
    const met = opts.metalness ?? 0.06;
    const mapUuid = opts.map ? opts.map.uuid : '';
    let mat = opts.material;
    if (!mat) {
      const mKey = `${color}|${rgh}|${met}|${mapUuid}`;
      mat = this._plainBoxMatCache.get(mKey);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({
          color,
          roughness: rgh,
          metalness: met,
          map: opts.map ?? null,
        });
        this._plainBoxMatCache.set(mKey, mat);
      }
      if (!opts.dynamic && !mat.transparent && !mat.vertexColors && !this._flushedBatches) {
        const cast = !!(opts.castShadow ?? false);
        const recv = !!(opts.receiveShadow ?? true);
        const tagGroup = this._activeBuildGroup || null;
        const key = `${tagGroup ? tagGroup.uuid : 's'}|${mat.uuid}|${cast ? 1 : 0}|${recv ? 1 : 0}`;
        let entry = this._matBatches.get(key);
        if (!entry) {
          entry = { mat, cast, recv, group: tagGroup || this.scene, geos: [] };
          this._matBatches.set(key, entry);
        }
        const raw = new THREE.BoxGeometry(w, h, d);
        const g = raw.index ? raw.toNonIndexed() : raw;
        if (rx || ry || rz || x || y || z) {
          _matBatchPos.set(x, y, z);
          _matBatchQuat.setFromEuler(_matBatchEuler.set(rx, ry, rz, 'XYZ'));
          _matBatchM4.compose(_matBatchPos, _matBatchQuat, _matBatchOne);
          g.applyMatrix4(_matBatchM4);
        }
        if (g !== raw) raw.dispose();
        entry.geos.push(g);
        return null;
      }
    }
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow ?? false;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    (this._activeBuildGroup || this.scene).add(mesh);
    return mesh;
  }

  addGroundAmbientSkirt(x, z, w, d, yBase = 0.028, brickDadoH = 0, brickHex = 0xc67e63) {
    pushColoredBox(this._batches.aoSkirt, w + 0.52, 0.05, d + 0.52, 0x151310, x, yBase, z, 0, 0, 0);
    if (brickDadoH > 0) {
      pushColoredBox(this._batches.brick, w + 0.14, brickDadoH, d + 0.14, brickHex, x, yBase + brickDadoH * 0.5, z, 0, 0, 0);
    }
  }

  addRecessedWindow(x, y, z, w = 2.0, h = 1.4, rotY = 0) {
    const dirX = Math.sin(rotY);
    const dirZ = Math.cos(rotY);
    pushColoredBox(this._batches.concrete, w + 0.34, 0.11, 0.34, 0x857d72, x + dirX * 0.12, y + h * 0.5 + 0.06, z + dirZ * 0.12, rotY, 0, 0);
    pushColoredBox(this._batches.concrete, w + 0.24, 0.09, 0.24, 0x7c746a, x + dirX * 0.08, y - h * 0.5 - 0.04, z + dirZ * 0.08, rotY, 0, 0);
    pushColoredBox(this._batches.solid, w, 0.06, 0.12, 0x242c35, x, y + h * 0.5, z, rotY, 0, 0);
    pushColoredBox(this._batches.solid, w, 0.06, 0.12, 0x242c35, x, y - h * 0.5, z, rotY, 0, 0);
    pushColoredBox(this._batches.solid, 0.06, h, 0.12, 0x242c35, x, y, z, rotY, 0, 0);
    pushColoredBox(this._batches.glass, w - 0.12, h - 0.12, 0.06, 0x0d1c29, x - dirX * 0.02, y, z - dirZ * 0.02, rotY, 0, 0);
  }

  addCorrugatedAwning(x, y, z, w, d, colorHex = 0x3b6e52, rotX = 0.18, rotY = 0) {
    pushColoredBox(this._batches.corrugated, w, 0.09, d, colorHex, x, y, z, rotY, rotX, 0);
    pushColoredBox(this._batches.solid, w + 0.06, 0.07, 0.08, 0x262d36, x, y - Math.sin(rotX) * d * 0.48, z + Math.cos(rotY) * (rotX >= 0 ? d * 0.48 : -d * 0.48), rotY, 0, 0);
    const numStruts = Math.max(2, Math.round(w / 4.2) + 1);
    for (let i = 0; i < numStruts; i++) {
      const lx = -w * 0.42 + (w * 0.84 * i) / Math.max(1, numStruts - 1);
      const sx = x + lx * Math.cos(rotY);
      const sz = z - lx * Math.sin(rotY);
      pushColoredBox(this._batches.solid, 0.06, 0.06, d * 0.78, 0x262d36, sx, y - 0.28, sz, rotY, rotX - 0.32 * (rotX >= 0 ? 1 : -1), 0);
    }
  }

  addShopShutter(x, y, z, w = 3.2, h = 2.6, rotY = 0, tintHex = 0x8f98a2) {
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    pushColoredBox(this._batches.shutter, w, h, 0.09, tintHex, x, y, z, rotY, 0, 0);
    pushColoredBox(this._batches.solid, w + 0.22, 0.28, 0.26, 0x262c34, x + nx * 0.08, y + h * 0.5 + 0.12, z + nz * 0.08, rotY, 0, 0);
    pushColoredBox(this._batches.solid, 0.09, h, 0.15, 0x262c34, x - Math.cos(rotY) * (w * 0.5 + 0.04), y, z + Math.sin(rotY) * (w * 0.5 + 0.04), rotY, 0, 0);
    pushColoredBox(this._batches.solid, 0.09, h, 0.15, 0x262c34, x + Math.cos(rotY) * (w * 0.5 + 0.04), y, z - Math.sin(rotY) * (w * 0.5 + 0.04), rotY, 0, 0);
    pushColoredBox(this._batches.solid, w + 0.04, 0.08, 0.14, 0x1b2026, x + nx * 0.04, y - h * 0.5 + 0.05, z + nz * 0.04, rotY, 0, 0);
  }

  addRooftopWaterTank(x, roofTopY, z, colorHex = 0x181b20) {
    pushColoredBox(this._batches.brick, 1.45, 0.34, 1.45, 0xb86d54, x, roofTopY + 0.17, z, 0, 0, 0);
    pushColoredBox(this._batches.concrete, 1.54, 0.10, 1.54, 0x858a90, x, roofTopY + 0.38, z, 0, 0, 0);
    this._waterTankPlacements.push({ x, y: roofTopY + 0.43, z, colorHex });
    pushColoredBox(this._batches.solid, 0.06, 0.06, 1.4, 0x3b424a, x, roofTopY + 0.52, z + 1.05, 0, 0, 0);
    pushColoredBox(this._batches.solid, 0.06, 1.1, 0.06, 0x3b424a, x, roofTopY - 0.15, z + 1.72, 0, 0, 0);
  }

  addACOutdoorUnit(x, y, z, rotY = 0) {
    this._acUnitPlacements.push({ x, y, z, rotY });
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    const px = -Math.cos(rotY);
    const pz = Math.sin(rotY);
    pushColoredBox(this._batches.solid, 0.05, 0.36, 0.36, 0x2f363e, x - px * 0.30 - nx * 0.04, y - 0.36, z - pz * 0.30 - nz * 0.04, rotY, 0, 0);
    pushColoredBox(this._batches.solid, 0.05, 0.36, 0.36, 0x2f363e, x + px * 0.30 - nx * 0.04, y - 0.36, z + pz * 0.30 - nz * 0.04, rotY, 0, 0);
    pushColoredBox(this._batches.solid, 0.07, 0.42, 0.07, 0x1e2228, x + px * 0.44 - nx * 0.06, y - 0.12, z + pz * 0.44 - nz * 0.06, rotY, 0, 0);
  }

  addElectricalCableSpan(p1, p2, sag = 0.72, radius = 0.025) {
    const mid = p1.clone().lerp(p2, 0.5);
    mid.y -= sag;
    const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
    this._batches.cables.push(new THREE.TubeGeometry(curve, 10, radius, 4, false));
  }

  _getSignAtlasMaterial(slot, glowing) {
    const matKey = `${slot.atlasId}|${glowing ? 1 : 0}`;
    let mat = this._signAtlasMatCache.get(matKey);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        map: slot.tex,
        roughness: glowing ? 0.36 : 0.45,
        side: THREE.FrontSide,
        emissive: glowing ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
        emissiveMap: glowing ? slot.tex : null,
        emissiveIntensity: glowing ? 0.25 : 0.0,
      });
      if (glowing) mat.userData.dynamic = true;
      this._signAtlasMatCache.set(matKey, mat);
      if (glowing) this._glowSignMats.push(mat);
    }
    return mat;
  }

  addSign(text, subText, x, y, z, w = 8, h = 2.4, rotY = 0, bg = '#1c2633', fg = '#f4f6f8', glowing = false) {
    const slot = createSignAtlasSlot(text, bg, fg, subText);
    this._getSignAtlasMaterial(slot, glowing);

    const raw = new THREE.PlaneGeometry(w, h);
    const geo = raw.index ? raw.toNonIndexed() : raw;
    if (geo !== raw) raw.dispose();

    const uv = geo.attributes.uv;
    if (uv) {
      const du = slot.u1 - slot.u0;
      const dv = slot.v1 - slot.v0;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, slot.u0 + uv.getX(i) * du, slot.v0 + uv.getY(i) * dv);
      }
      uv.needsUpdate = true;
    }

    if (!this._flushedBatches) {
      if (rotY) geo.rotateY(rotY);
      if (x || y || z) geo.translate(x, y, z);
      const tagGroup = this._activeBuildGroup || null;
      const batchKey = `${tagGroup ? tagGroup.uuid : 's'}|${slot.atlasId}|${glowing ? 1 : 0}`;
      let entry = this._signAtlasBatches.get(batchKey);
      if (!entry) {
        entry = { slot, glowing, group: tagGroup || this.scene, geos: [] };
        this._signAtlasBatches.set(batchKey, entry);
      }
      entry.geos.push(geo);
      return;
    }

    const sign = new THREE.Mesh(geo, this._getSignAtlasMaterial(slot, glowing));
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    this.scene.add(sign);
    this._lodSigns.push({ mesh: sign, x, z, maxDSq: w >= 10 ? 250 * 250 : 165 * 165 });
  }

  buildWorld() {
    const gShape = new THREE.Shape();
    gShape.moveTo(-1200, -1200);
    gShape.lineTo(1200, -1200);
    gShape.lineTo(1200, 1200);
    gShape.lineTo(-1200, 1200);
    gShape.closePath();
    // Cut out Chandil Aqua World sunken pool basin footprint (X:-284..-200, Z:18..122 -> shapeY = -worldZ)
    const wpCut = new THREE.Path();
    wpCut.moveTo(-284, -122);
    wpCut.lineTo(-200, -122);
    wpCut.lineTo(-200, -18);
    wpCut.lineTo(-284, -18);
    wpCut.closePath();
    gShape.holes.push(wpCut);

    const groundGeo = new THREE.ShapeGeometry(gShape, 1);
    const gPos = groundGeo.attributes.position;
    const gUv = groundGeo.attributes.uv;
    for (let i = 0; i < gPos.count; i++) {
      gUv.setXY(i, (gPos.getX(i) + 1200) / 2400, (gPos.getY(i) + 1200) / 2400);
    }
    groundGeo.rotateX(-Math.PI / 2);

    const groundMat = new THREE.MeshStandardMaterial({
      map: this.textures.groundTex,
      normalMap: this.textures.groundNormalTex,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: this.textures.groundRoughnessTex,
      roughness: 0.98,
      metalness: 0.02,
    });
    groundMat.customProgramCacheKey = () => 'chandil-ground';
    groundMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGroundPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroundPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGroundPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float gMacro = sin(vGroundPos.x * 0.022 + cos(vGroundPos.z * 0.019) * 1.4) * 0.5 + 0.5;
          float gMicro = sin(vGroundPos.x * 0.085 - vGroundPos.z * 0.072) * 0.5 + 0.5;
          vec3 bioTint = mix(vec3(0.84, 0.95, 0.78), vec3(1.14, 1.04, 0.74), gMacro);
          bioTint = mix(bioTint, vec3(0.96, 0.76, 0.55), smoothstep(0.76, 0.98, gMicro) * 0.34);
          diffuseColor.rgb *= bioTint;

          // Clean sunlit concrete plaza pavement inside downtown blocks (zero muddy charcoal tar!)
          float cityMaskX = smoothstep(-314.0, -300.0, vGroundPos.x) * (1.0 - smoothstep(276.0, 292.0, vGroundPos.x));
          float cityMaskZ = smoothstep(-116.0, -104.0, vGroundPos.z) * (1.0 - smoothstep(336.0, 352.0, vGroundPos.z));
          float riverKeep = smoothstep(10.5, 19.5, abs(vGroundPos.x + 94.0));
          float cityMask = cityMaskX * cityMaskZ * riverKeep;
          float pGrain = fract(sin(dot(floor(vGroundPos.xz * 2.0), vec2(127.1, 311.7))) * 43758.5453);
          float pTile = smoothstep(0.05, 0.11, min(fract(vGroundPos.x * 0.25), fract(vGroundPos.z * 0.25)));
          vec3 urbanPave = mix(vec3(0.185, 0.194, 0.205), vec3(0.225, 0.236, 0.248), gMicro * 0.65 + pGrain * 0.35) * (0.93 + 0.07 * pTile);
          diffuseColor.rgb = mix(diffuseColor.rgb, urbanPave, cityMask);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          float rVar = sin(vGroundPos.x * 0.07 + vGroundPos.z * 0.06) * 0.5 + 0.5;
          float cMaskX = smoothstep(-314.0, -300.0, vGroundPos.x) * (1.0 - smoothstep(276.0, 292.0, vGroundPos.x));
          float cMaskZ = smoothstep(-116.0, -104.0, vGroundPos.z) * (1.0 - smoothstep(336.0, 352.0, vGroundPos.z));
          float cMask = cMaskX * cMaskZ * smoothstep(10.5, 19.5, abs(vGroundPos.x + 94.0));
          roughnessFactor = mix(clamp(roughnessFactor - 0.08 + rVar * 0.12, 0.70, 0.98), 0.88 + rVar * 0.07, cMask);`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          {
            float nMaskX = smoothstep(-314.0, -300.0, vGroundPos.x) * (1.0 - smoothstep(276.0, 292.0, vGroundPos.x));
            float nMaskZ = smoothstep(-116.0, -104.0, vGroundPos.z) * (1.0 - smoothstep(336.0, 352.0, vGroundPos.z));
            float nMask = nMaskX * nMaskZ * smoothstep(10.5, 19.5, abs(vGroundPos.x + 94.0));
            normal = normalize(mix(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), nMask * 0.90));
          }`
        );
    };
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.y = -0.08;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.buildRoads();
    this.buildCityRiverAndOverbridges();
    const ghatPts = this.buildMountainGhats();
    this.f1Loop = buildF1HighwayLoop(this, ghatPts.westPts, ghatPts.eastPts);

    this.buildChandilDam();
    this.buildUnderwaterLife();

    this.buildJeetHomeAndFruitShop();
    this.buildRiyaHouse();
    this.buildSquadHouses();
    this.buildSchoolCampus();
    this.buildOyoAndPg();
    this.buildPoliceStation();
    this.buildPetrolPump();
    this.buildRailwayStation();
    this.buildAirportAndHelipads();
    this.ramMandir = buildAyodhyaRamMandir(this);
    this.djClub = buildVIPDJClub(this);
    this.waterPark = buildWaterPark(this);
    this.amusementPark = buildAmusementPark(this);
    this.buildDrivewayConnections();
    this.buildTownPropsAndNature();

    this.flushStaticBatches();
    this.camBlockers = this.colliders.filter((c) =>
      (c.maxY - c.minY) >= 1.6 &&
      (c.maxX - c.minX >= 0.7 || c.maxZ - c.minZ >= 0.7) &&
      c.tag !== 'fob_rail' && c.tag !== 'station_bench' && c.tag !== 'bank' && c.tag !== 'roof'
    );
  }

  addTrafficSignalPair(j) {
    // Cantilever Indian Chowk traffic signals strictly on diagonal sidewalk corners (never inside road lanes!)
    const sxOff = j.wx / 2 + 1.85;
    const szOff = j.wz / 2 + 1.85;

    for (const dir of [-1, 1]) {
      const px = j.x + dir * sxOff;
      const pz = j.z + dir * szOff;
      this.makeBox(0.24, 5.5, 0.24, 0x2b3138, px, 2.75, pz, { collide: true, tag: 'signal_pole' });
      const armX = -dir * 1.9;
      pushColoredBox(this._batches.solid, 3.8, 0.14, 0.14, 0x373e47, px + armX, 5.35, pz);
      pushColoredBox(this._batches.solid, 0.26, 0.85, 0.34, 0x15181c, px + armX * 1.4, 5.2, pz);
      const headX = px + armX * 1.4;
      pushStaticUVGeo(this._batches.sigRed, new THREE.BoxGeometry(0.16, 0.16, 0.38), 1, 1, headX, 5.45, pz);
      pushStaticUVGeo(this._batches.sigAmber, new THREE.BoxGeometry(0.16, 0.16, 0.38), 1, 1, headX, 5.2, pz);
      pushStaticUVGeo(this._batches.sigGreen, new THREE.BoxGeometry(0.16, 0.16, 0.38), 1, 1, headX, 4.95, pz);
    }
  }

  addHighwaySign(x, z, text, subText, rotY = 0) {
    // Cantilever green NH highway signboard raised cleanly above horizon (7.2m clearance, pillars outside shoulder!)
    const fwdX = Math.sin(rotY);
    const fwdZ = Math.cos(rotY);
    const postX = (rotY === Math.PI / 2 ? x : x + 10.8) - fwdX * 0.22;
    const postZ = (rotY === Math.PI / 2 ? z - 10.8 : z) - fwdZ * 0.22;
    this.makeBox(0.34, 7.9, 0.34, 0x4b535c, postX, 3.95, postZ, { collide: true, tag: 'gantry_pole' });
    this.makeBox(rotY === Math.PI / 2 ? 0.24 : 11.8, 0.24, rotY === Math.PI / 2 ? 11.8 : 0.24, 0x4b535c, (x - fwdX * 0.22 + postX) / 2, 7.55, (z - fwdZ * 0.22 + postZ) / 2, { collide: false });
    this.addSign(text, subText, x, 7.25, z, 11.5, 1.9, rotY, '#144a2a');
    this.makeBox(11.7, 2.05, 0.14, 0x222933, x - fwdX * 0.09, 7.25, z - fwdZ * 0.09, { rotY, collide: false });
  }

  buildRailwayLevelCrossings() {
    this._railCrossMat = new THREE.MeshStandardMaterial({
      map: this.textures.railCrossingTex,
      roughness: 0.78,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const armRedMat = new THREE.MeshStandardMaterial({ color: 0xd92b20, roughness: 0.45 });
    const armWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf7f4eb, roughness: 0.48 });
    const crossings = [
      { x: 0, z: -96.65, ewRoad: false },
      { x: 180, z: -96.65, ewRoad: false },
      { x: 280, z: -96.65, ewRoad: false },
      { x: 0, z: 376.65, ewRoad: false },
      { x: 180, z: 376.65, ewRoad: false },
      { x: -352.65, z: 0, ewRoad: true },
      { x: -352.65, z: 340, ewRoad: true },
    ];
    for (let idx = 0; idx < crossings.length; idx++) {
      const cr = crossings[idx];
      pushStaticUVGeo(
        this._batches.railCross,
        new THREE.PlaneGeometry(cr.ewRoad ? 19 : 14, cr.ewRoad ? 14 : 19),
        1,
        1,
        cr.x,
        0.025,
        cr.z,
        -Math.PI / 2,
        0,
        !cr.ewRoad ? Math.PI / 2 : 0
      );

      // Flush concrete crossing slab across ALL 4 tracks (zero tire bump over railway tracks!)
      this.makeBox(cr.ewRoad ? 12.6 : 13.6, 0.025, cr.ewRoad ? 13.6 : 12.6, 0x7c8085, cr.x, 0.022, cr.z, { collide: false });

      // Dynamic Fatak Barrier Colliders on BOTH approaches outside all 4 tracks (OPEN maxY = -10 at t = 0)
      const barriers = [];
      const bOffsets = cr.ewRoad
        ? [[cr.x - 6.8, cr.z, 0.85, 12.0], [cr.x + 6.8, cr.z, 0.85, 12.0]]
        : [[cr.x, cr.z - 6.7, 13.6, 0.85], [cr.x, cr.z + 6.8, 13.6, 0.85]];
      for (const [bx, bz, bw, bd] of bOffsets) {
        const col = {
          minX: bx - bw / 2,
          maxX: bx + bw / 2,
          minZ: bz - bd / 2,
          maxZ: bz + bd / 2,
          minY: -11,
          maxY: -10,
          tag: 'fatak_barrier',
        };
        this.colliders.push(col);
        this._indexCollider(this.colliders.length - 1, col);
        barriers.push(col);
      }

      // Motorized Sidewalk-Mounted Fatak Pedestals outside road lanes & 4 tracks
      const pOffsets = cr.ewRoad
        ? [[cr.x - 6.9, cr.z - 8.8, 1], [cr.x + 6.9, cr.z + 8.8, -1]]
        : [[cr.x - 8.8, cr.z - 6.7, 1], [cr.x + 8.8, cr.z + 6.8, -1]];
      const arms = [];
      const lights = [];

      const bulbGeo = this._crossingBulbGeo || (this._crossingBulbGeo = new THREE.SphereGeometry(0.13, 6, 4));
      for (const [gx, gz, tiltDir] of pOffsets) {
        this.makeBox(0.58, 1.5, 0.58, 0xd8a828, gx, 0.75, gz, { collide: true, tag: 'crossing_post' });
        this.makeBox(0.66, 0.38, 0.66, 0x1a1c1f, gx, 1.32, gz, { collide: false });
        this.makeBox(0.14, 1.75, 0.14, 0x2a2f36, gx, 2.35, gz, { collide: false });

        // Twin warning LED bulbs on mast (shared pair of dynamic blinking materials across all crossings)
        if (!this._crossingBlinkMats) {
          const mA = new THREE.MeshStandardMaterial({ color: 0x3b0d0a, emissive: 0xff1e18, emissiveIntensity: 0 });
          const mB = new THREE.MeshStandardMaterial({ color: 0x3b0d0a, emissive: 0xff1e18, emissiveIntensity: 0 });
          mA.userData.dynamic = true;
          mB.userData.dynamic = true;
          this._crossingBlinkMats = [mA, mB];
        }
        for (let si = 0; si < 2; si++) {
          const sx = si === 0 ? -0.22 : 0.22;
          const lMat = this._crossingBlinkMats[si];
          const bulb = new THREE.Mesh(bulbGeo, lMat);
          bulb.receiveShadow = true;
          bulb.position.set(gx + (cr.ewRoad ? 0 : sx), 3.05, gz + (cr.ewRoad ? sx : 0));
          this.scene.add(bulb);
          lights.push(lMat);
        }

        // Hinged Striped Boom Arm Pivot (Open = UP at +0.85 rad, Closed = 0 rad horizontal across road)
        const armPivot = new THREE.Group();
        armPivot.position.set(gx, 1.38, gz);
        const armLen = cr.ewRoad ? 7.4 : 7.8;
        const segs = 6;
        const segLen = armLen / segs;
        for (let k = 0; k < segs; k++) {
          const segDist = tiltDir * (0.45 + (k + 0.5) * segLen * 0.92);
          const segMesh = new THREE.Mesh(
            new THREE.BoxGeometry(cr.ewRoad ? 0.13 : segLen * 0.92, 0.15, cr.ewRoad ? segLen * 0.92 : 0.13),
            k % 2 === 0 ? armRedMat : armWhiteMat
          );
          if (cr.ewRoad) segMesh.position.set(0, 0, segDist);
          else segMesh.position.set(segDist, 0, 0);
          armPivot.add(segMesh);
        }
        if (cr.ewRoad) armPivot.rotation.x = -tiltDir * 0.85;
        else armPivot.rotation.z = tiltDir * 0.85;
        mergeStaticSubtree(armPivot);
        this.scene.add(armPivot);
        arms.push({ pivot: armPivot, ewRoad: cr.ewRoad, tiltDir });
      }

      this.crossingGates.push({ id: idx, x: cr.x, z: cr.z, arms, lights, barriers, closeAmount: 0 });

      if (cr.ewRoad || cr.x === 0) {
        const signX = cr.ewRoad ? cr.x + 8.8 : cr.x;
        const signZ = cr.ewRoad ? cr.z - 9.0 : cr.z + 7.4;
        this.addSign('4-TRACK RAILWAY CROSSING', 'CHANDIL EXPRESS • FATAK AUTO-LOCK', signX, 5.4, signZ, 8.6, 1.4, 0, '#96281b');
      }
    }
  }

  buildHighwayCatEyes() {
    // Batched reflective highway cat-eye studs (1 GPU draw call across the whole town & ghats!)
    const pts = [];
    const skipBridge = (x) => x > -126 && x < -62;
    const isNearJunc = (x, z) => {
      for (const j of this.junctions || []) {
        if (Math.abs(x - j.x) < j.wx * 0.65 && Math.abs(z - j.z) < j.wz * 0.65) return true;
      }
      return false;
    };

    for (const r of [
      { z: -111, minX: -170, maxX: 270 },
      { z: 0, minX: -368, maxX: 300 },
      { z: 140, minX: -292, maxX: 270 },
      { z: 260, minX: -292, maxX: 270 },
    ]) {
      for (let x = r.minX; x <= r.maxX; x += 12) {
        if (skipBridge(x) || isNearJunc(x, r.z)) continue;
        pts.push([x, 0.052, r.z]);
      }
    }
    for (const x of [0, -180, 180, 280]) {
      const zEnd = x === 0 ? 128 : 328;
      for (let z = -100; z <= zEnd; z += 12) {
        if (isNearJunc(x, z)) continue;
        pts.push([x, 0.052, z]);
      }
    }
    for (let x = -156; x <= 156; x += 12) pts.push([x, DAM_CREST_Y + 0.056, -205]);
    for (let i = 2; i < this.westGhatSegs.length - 1; i += 2) {
      const s = this.westGhatSegs[i];
      pts.push([s.x0, s.y0 + 0.056, s.z0]);
    }
    for (let i = 1; i < this.eastGhatSegs.length - 1; i += 2) {
      const s = this.eastGhatSegs[i];
      pts.push([s.x0, s.y0 + 0.056, s.z0]);
    }

    if (!pts.length) return;
    const studGeo = new THREE.BoxGeometry(0.18, 0.032, 0.18);
    const studMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      emissive: 0xffaa18,
      emissiveIntensity: 0.72,
      roughness: 0.2,
    });
    const inst = new THREE.InstancedMesh(studGeo, studMat, pts.length);
    const d = new THREE.Object3D();
    for (let i = 0; i < pts.length; i++) {
      d.position.set(pts[i][0], pts[i][1], pts[i][2]);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.receiveShadow = true;
    inst.computeBoundingBox();
    inst.computeBoundingSphere();
    inst.frustumCulled = true;
    this.scene.add(inst);
  }

  buildDrivewayConnections() {
    this._apronMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0xc8cdd4,
      map: this.textures.sidewalkTex,
      normalMap: this.textures.sidewalkNormalTex,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: this.textures.sidewalkRoughnessTex,
      roughness: 0.91,
      metalness: 0.0,
      envMapIntensity: 0.22,
    }), 0.18, 0.18, 0);
    const addApron = (cx, cz, w, d) => {
      pushStaticUVGeo(this._batches.apron, new THREE.PlaneGeometry(w, d), 1, 1, cx, 0.018, cz, -Math.PI / 2, 0, 0);
    };

    // Airport Terminal 1 Arrival / Drop-off Plaza joining X=280 & Z=0 to Terminal doors
    addApron(293, 24, 15, 58);
    // Petrol Pump dual entry/exit driveways joining Z=0
    addApron(-160, -13, 6.5, 13);
    addApron(-144, -13, 6.5, 13);
    // OYO Chandil Residency front forecourt connecting south to Campus Ave Z=140
    addApron(-125, 122, 22, 26);
    // Chandil Thana Police Station front courtyard connecting north to Z=0
    addApron(135, 21, 20, 29);
    // Jeet's Home & Fruit Shop & Riya's House roadside aprons joining Z=0
    addApron(-65, -11.5, 14, 10);
    addApron(75, -16, 16, 19);
    // Ayodhya Shri Ram Mandir Forecourt joining NH-32 (Z=0) at X=230
    addApron(230, 14, 34, 22);
    // Club Chandil VIP Drop-Off & Valet Forecourt joining Campus Ave (Z=140) at X=-242
    addApron(-242, 151, 52, 22);
    // Chandil Aqua World Water Park (West Resort District): North Gate NH-32 (Z=0) & East Gate Lake Rd (X=-180) (South closed away from DJ Club!)
    addApron(-242, 10, 28, 18);
    addApron(-192, 70, 18, 18);
    // Chandil 360° Mega Amusement Park (Near Ram Mandir): Campus Ave North Portal, East/West Portals & South Bypass Portal
    addApron(230, 144, 28, 14);
    addApron(185, 200, 12, 18);
    addApron(275, 200, 12, 18);
    addApron(230, 336, 22, 14);
  }

  flushStaticBatches() {
    const _tmpCtr = new THREE.Vector3();
    const _tmpSize = new THREE.Vector3();
    const addMerged = (geos, mat, cast = false, receive = true, targetParent = this.scene) => {
      if (!geos.length) return;
      if (geos.length <= 68) {
        const merged = mergeGeometries(geos, false);
        for (const g of geos) g.dispose();
        if (!merged) return;
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow = cast;
        mesh.receiveShadow = receive;
        mesh.frustumCulled = true;
        targetParent.add(mesh);
        return;
      }
      const chunks = new Map();
      for (let i = 0; i < geos.length; i++) {
        const g = geos[i];
        if (!g.boundingBox) g.computeBoundingBox();
        const bb = g.boundingBox;
        let key = 'wide';
        if (bb) {
          bb.getSize(_tmpSize);
          if (Math.max(_tmpSize.x, _tmpSize.z) <= 265) {
            bb.getCenter(_tmpCtr);
            key = `${Math.floor(_tmpCtr.x / 240)},${Math.floor(_tmpCtr.z / 240)}`;
          }
        }
        let arr = chunks.get(key);
        if (!arr) { arr = []; chunks.set(key, arr); }
        arr.push(g);
      }
      for (const [key, subGeos] of chunks.entries()) {
        const merged = mergeGeometries(subGeos, false);
        for (const g of subGeos) g.dispose();
        if (!merged) continue;
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, mat);
        let castChunk = cast;
        if (castChunk) {
          const triCount = merged.attributes?.position ? merged.attributes.position.count / 3 : 0;
          if (triCount < 60) {
            castChunk = false;
          } else if (key !== 'wide') {
            const [kxStr, kzStr] = key.split(',');
            const kx = Number(kxStr);
            const kz = Number(kzStr);
            if (Math.abs(kx) > 1 || Math.abs(kz) > 1) castChunk = false;
          } else {
            castChunk = false;
          }
        }
        mesh.castShadow = castChunk;
        mesh.receiveShadow = receive;
        mesh.frustumCulled = true;
        targetParent.add(mesh);
      }
    };

    addMerged(this._batches.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.80, metalness: 0.08 }), true);
    addMerged(this._batches.concrete, new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.concreteTex,
      normalMap: this.textures.concreteNormalTex,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: this.textures.concreteRoughnessTex,
      roughness: 1.0,
    }), false);
    addMerged(this._batches.plaster, applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.plasterTex,
      normalMap: this.textures.plasterNormalTex,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.plasterRoughnessTex,
      roughness: 1.0,
    }), 0.22, 0.22, 1.15), true);
    addMerged(this._batches.facade, new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.buildingFacadeTex,
      normalMap: this.textures.facadeNormalTex,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: this.textures.facadeRoughnessTex,
      roughness: 1.0,
      metalness: 0.12,
    }), true);
    addMerged(this._batches.brick, applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.brickTex,
      normalMap: this.textures.brickNormalTex,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: this.textures.brickRoughnessTex,
      roughness: 1.0,
    }), 0.36, 0.42, 0.75), true);
    addMerged(this._batches.corrugated, applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.corrugatedTex,
      normalMap: this.textures.corrugatedNormalTex,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: this.textures.corrugatedRoughnessTex,
      roughness: 0.92,
      metalness: 0.36,
    }), 0.42, 0.32), false);
    addMerged(this._batches.shutter, applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.shutterTex,
      normalMap: this.textures.shutterNormalTex,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: this.textures.shutterRoughnessTex,
      roughness: 0.88,
      metalness: 0.48,
    }), 0.42, 0.38), false);
    addMerged(this._batches.wood, applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.woodTex,
      normalMap: this.textures.woodNormalTex,
      roughnessMap: this.textures.woodRoughnessTex,
      roughness: 0.90,
      metalness: 0.04,
    }), 0.55, 0.55), false);
    if (this._batches.aoSkirt.length) {
      const mergedAO = mergeGeometries(this._batches.aoSkirt, false);
      if (mergedAO) {
        const aoMesh = new THREE.Mesh(mergedAO, new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.96,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
        }));
        this.scene.add(aoMesh);
      }
    }
    if (this._batches.cables.length) {
      const mergedCables = mergeGeometries(this._batches.cables, false);
      if (mergedCables) {
        this.scene.add(new THREE.Mesh(mergedCables, new THREE.MeshStandardMaterial({
          color: 0x14171c,
          roughness: 0.68,
          metalness: 0.25,
        })));
      }
    }
    if (this._waterTankPlacements.length) {
      const wtPts = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.62, 0.0),
        new THREE.Vector2(0.64, 0.16),
        new THREE.Vector2(0.60, 0.24),
        new THREE.Vector2(0.65, 0.36),
        new THREE.Vector2(0.60, 0.46),
        new THREE.Vector2(0.65, 0.58),
        new THREE.Vector2(0.60, 0.68),
        new THREE.Vector2(0.65, 0.80),
        new THREE.Vector2(0.61, 0.96),
        new THREE.Vector2(0.55, 1.12),
        new THREE.Vector2(0.28, 1.18),
        new THREE.Vector2(0.28, 1.28),
        new THREE.Vector2(0.0, 1.28),
      ];
      const wtGeo = new THREE.LatheGeometry(wtPts, 7);
      wtGeo.computeVertexNormals();
      const wtMat = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.08 });
      const wtHalves = [
        this._waterTankPlacements.filter((wt) => wt.x < 0),
        this._waterTankPlacements.filter((wt) => wt.x >= 0),
      ];
      const dWt = new THREE.Object3D();
      for (const half of wtHalves) {
        if (!half.length) continue;
        const wtInst = new THREE.InstancedMesh(wtGeo, wtMat, half.length);
        wtInst.castShadow = false;
        wtInst.receiveShadow = true;
        half.forEach((wt, idx) => {
          dWt.position.set(wt.x, wt.y, wt.z);
          dWt.rotation.set(0, 0, 0);
          dWt.updateMatrix();
          wtInst.setMatrixAt(idx, dWt.matrix);
          wtInst.setColorAt(idx, new THREE.Color(wt.colorHex));
        });
        wtInst.computeBoundingBox();
        wtInst.computeBoundingSphere();
        this.scene.add(wtInst);
      }
    }
    if (this._acUnitPlacements.length) {
      const acBoxGeo = new THREE.BoxGeometry(0.84, 0.56, 0.32);
      const acBoxMat = new THREE.MeshStandardMaterial({ color: 0xe3e0d8, roughness: 0.44, metalness: 0.24 });
      const acGrillGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.03, 6);
      const acGrillMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.72, metalness: 0.4 });
      const acHalves = [
        this._acUnitPlacements.filter((ac) => ac.x < 0),
        this._acUnitPlacements.filter((ac) => ac.x >= 0),
      ];
      const dAc = new THREE.Object3D();
      for (const half of acHalves) {
        if (!half.length) continue;
        const acBoxInst = new THREE.InstancedMesh(acBoxGeo, acBoxMat, half.length);
        const acGrillInst = new THREE.InstancedMesh(acGrillGeo, acGrillMat, half.length);
        acBoxInst.receiveShadow = true;
        acGrillInst.receiveShadow = true;
        half.forEach((ac, idx) => {
          dAc.position.set(ac.x, ac.y, ac.z);
          dAc.rotation.set(0, ac.rotY, 0);
          dAc.updateMatrix();
          acBoxInst.setMatrixAt(idx, dAc.matrix);
          const fx = ac.x - Math.cos(ac.rotY) * 0.14 + Math.sin(ac.rotY) * 0.165;
          const fz = ac.z + Math.sin(ac.rotY) * 0.14 + Math.cos(ac.rotY) * 0.165;
          dAc.position.set(fx, ac.y, fz);
          dAc.rotation.set(Math.PI / 2, 0, -ac.rotY);
          dAc.updateMatrix();
          acGrillInst.setMatrixAt(idx, dAc.matrix);
        });
        acBoxInst.computeBoundingBox();
        acBoxInst.computeBoundingSphere();
        acGrillInst.computeBoundingBox();
        acGrillInst.computeBoundingSphere();
        this.scene.add(acBoxInst, acGrillInst);
      }
    }
    addMerged(this._batches.nhRoad, this.getRoadMaterial(1), false, true);
    if (this._crossMat) addMerged(this._batches.crossJunc, this._crossMat, false, true);
    if (this._tJuncMat) addMerged(this._batches.tJunc, this._tJuncMat, false, true);
    if (this._apronMat) addMerged(this._batches.apron, this._apronMat, false, true);
    if (this._railCrossMat) addMerged(this._batches.railCross, this._railCrossMat, false, true);
    addMerged(this._batches.damFlood, new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffe4a8, emissiveIntensity: 1.8 }), false, true);
    addMerged(this._batches.damBeacon, new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7722, emissiveIntensity: 1.5 }), false, true);
    addMerged(this._batches.heliRing, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.48 }), false, true);
    addMerged(this._batches.heliBulb, new THREE.MeshStandardMaterial({ color: 0x22ff88, emissive: 0x22ff88, emissiveIntensity: 1.65 }), false, true);
    addMerged(this._batches.sigRed, new THREE.MeshStandardMaterial({ color: 0xff2b2b, emissive: 0xff1e1e, emissiveIntensity: 2.35 }), false, true);
    addMerged(this._batches.sigAmber, new THREE.MeshStandardMaterial({ color: 0xffb324, emissive: 0xffa600, emissiveIntensity: 1.15 }), false, true);
    addMerged(this._batches.sigGreen, new THREE.MeshStandardMaterial({ color: 0x29e35a, emissive: 0x16db49, emissiveIntensity: 2.25 }), false, true);
    for (const entry of this._matBatches.values()) {
      addMerged(entry.geos, entry.mat, entry.cast, entry.recv, entry.group || this.scene);
    }
    this._matBatches.clear();
    if (this._airportGlassMat && this._batches.airportGlass.length) {
      addMerged(this._batches.airportGlass, this._airportGlassMat, false, false);
    }
    for (const entry of this._signAtlasBatches.values()) {
      addMerged(entry.geos, this._getSignAtlasMaterial(entry.slot, entry.glowing), false, true, entry.group || this.scene);
    }
    this._signAtlasBatches.clear();
    this._flushedBatches = true;
    addMerged(this._batches.curb, applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.concreteTex,
      normalMap: this.textures.concreteNormalTex,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: this.textures.concreteRoughnessTex,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.32,
    }), 0.36, 0.36, 0.18), false);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.sidewalkTex,
      normalMap: this.textures.sidewalkNormalTex,
      normalScale: new THREE.Vector2(0.30, 0.30),
      roughnessMap: this.textures.sidewalkRoughnessTex,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.32,
    });
    // Smooth sunlit world-space concrete sidewalk slab coordinates (1.4m expansion-joint slabs)
    sidewalkMat.customProgramCacheKey = () => 'chandil-sidewalk';
    sidewalkMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vec2 swWorld = vec2(position.x * 0.18, position.z * 0.18);
        #ifdef USE_MAP
          vMapUv = swWorld;
        #endif
        #ifdef USE_NORMALMAP
          vNormalMapUv = swWorld;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv = swWorld;
        #endif`
      );
    };
    addMerged(this._batches.sidewalk, sidewalkMat, false);
    addMerged(this._batches.asphalt, applyWorldRoadShader(new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: this.textures.roadNormalTex,
      normalScale: new THREE.Vector2(0.11, 0.11),
      roughnessMap: this.textures.roadRoughnessTex,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.18,
    }), 'asphalt-batch'), false);
    addMerged(this._batches.glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.72, envMapIntensity: 2.25 }), false);
    this._corpGlassMat = applyInteriorParallaxGlass(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.corporateGlassTex,
      normalMap: this.textures.corporateGlassNormalTex,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.textures.corporateGlassRoughnessTex,
      roughness: 0.07,
      metalness: 0.62,
      envMapIntensity: 2.35,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.textures.corporateGlassEmissiveTex,
      emissiveIntensity: 0.02,
    }), 0.14, 0.14);
    addMerged(this._batches.corpGlass, this._corpGlassMat, false);

    this._aptGlassMat = applyInteriorParallaxGlass(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.modernAptTex,
      normalMap: this.textures.corporateGlassNormalTex,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.textures.corporateGlassRoughnessTex,
      roughness: 0.08,
      metalness: 0.56,
      envMapIntensity: 2.25,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: this.textures.modernAptEmissiveTex,
      emissiveIntensity: 0.02,
    }), 0.15, 0.15);
    addMerged(this._batches.aptGlass, this._aptGlassMat, false);

    const addNeonBatch = (geos, hex) => {
      if (!geos.length) return;
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.38,
        roughness: 0.22,
      });
      mat.userData.dynamic = true;
      this._neonCityMats.push(mat);
      addMerged(geos, mat, false, false);
    };
    addNeonBatch(this._batches.neonCyan, 0x22d3ee);
    addNeonBatch(this._batches.neonPink, 0xf43f8e);
    addNeonBatch(this._batches.neonAmber, 0xfbbf24);
    if (this._batches.lampBulb.length) {
      this.sharedBulbMat = new THREE.MeshStandardMaterial({
        color: 0xffebc2,
        emissive: 0xffd082,
        emissiveIntensity: 0,
      });
      const mergedBulbs = mergeGeometries(this._batches.lampBulb, false);
      if (mergedBulbs) {
        const bm = new THREE.Mesh(mergedBulbs, this.sharedBulbMat);
        bm.receiveShadow = true;
        this.scene.add(bm);
      }
      for (const [lx, ly, lz] of this._lampCoords || []) {
        this.skyWeather.registerStreetLight(lx, ly, lz, this.sharedBulbMat);
      }
    }
    this.buildHighwayCatEyes();
  }

  getRoadMaterial(repY = 8) {
    if (!this._roadMatCache) this._roadMatCache = new Map();
    if (!this._roadMatCache.has(repY)) {
      const useBase = repY === 1;
      const tex = useBase ? this.textures.roadTex : this.textures.roadTex.clone();
      if (!useBase) { tex.needsUpdate = true; tex.repeat.set(1, repY); }
      const normalMap = useBase ? this.textures.roadNormalTex : this.textures.roadNormalTex.clone();
      if (!useBase) { normalMap.needsUpdate = true; normalMap.repeat.set(1, repY); }
      const roughnessMap = useBase ? this.textures.roadRoughnessTex : this.textures.roadRoughnessTex.clone();
      if (!useBase) { roughnessMap.needsUpdate = true; roughnessMap.repeat.set(1, repY); }
      this._roadMatCache.set(repY, applyWorldRoadShader(new THREE.MeshStandardMaterial({
        map: tex,
        normalMap,
        normalScale: new THREE.Vector2(0.11, 0.11),
        roughnessMap,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.18,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }), 'nh32-road'));
    }
    return this._roadMatCache.get(repY);
  }

  getPlatformMaterial(repX = 4, repY = 18) {
    if (!this._platformSharedMat) {
      this._platformSharedMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
        map: this.textures.platformTex,
        normalMap: this.textures.platformNormalTex,
        normalScale: new THREE.Vector2(1.2, 1.2),
        roughnessMap: this.textures.platformRoughnessTex,
        roughness: 1.0,
        metalness: 0.04,
        envMapIntensity: 0.92,
      }), 0.25, 0.25, 0);
    }
    return this._platformSharedMat;
  }

  addRoadSegment(cx, cz, width, length, horizontal = false, addCurbs = true) {
    const repY = Math.max(1, Math.round(length / 18));
    pushStaticUVGeo(
      this._batches.nhRoad,
      new THREE.PlaneGeometry(width, length),
      1,
      repY,
      cx,
      0.025,
      cz,
      -Math.PI / 2,
      0,
      horizontal ? Math.PI / 2 : 0
    );

    if (!addCurbs) return;

    const crossGaps = horizontal
      ? [[-388, -372], [-357, -339], [-312, -296], [-188, -172], [-122, -66], [-8, 8], [172, 188], [272, 288]]
      : [[-118, -104], [-8, 8], [133, 147], [252, 268], [332, 348]];

    const centerCoord = horizontal ? cx : cz;
    let spans = [[centerCoord - length / 2, centerCoord + length / 2]];
    for (const [gMin, gMax] of crossGaps) {
      const next = [];
      for (const [sA, sB] of spans) {
        if (gMax <= sA || gMin >= sB) next.push([sA, sB]);
        else {
          if (sA < gMin) next.push([sA, gMin]);
          if (sB > gMax) next.push([gMax, sB]);
        }
      }
      spans = next;
    }

    const kerbOffset = width / 2 + 0.18;
    const walkOffset = width / 2 + 1.24;
    for (const [sA, sB] of spans) {
      const segLen = sB - sA;
      if (segLen < 1.5) continue;
      const mid = (sA + sB) / 2;
      for (const s of [-1, 1]) {
        // Trim south Foothill Blvd sidewalk along Dam Halt PF2 so concrete curbs stay cleanly separated
        if (horizontal && Math.abs(cz + 111) < 2 && s === 1 && mid >= -86 && mid <= -8) continue;
        const kw = horizontal ? segLen : 0.36;
        const kd = horizontal ? 0.36 : segLen;
        pushColoredBox(
          this._batches.curb,
          kw,
          0.16,
          kd,
          0xd0d5dc,
          horizontal ? mid : cx + s * kerbOffset,
          0.03,
          horizontal ? cz + s * kerbOffset : mid
        );
        const ww = horizontal ? segLen : 1.76;
        const wd = horizontal ? 1.76 : segLen;
        pushColoredBox(
          this._batches.sidewalk,
          ww,
          0.10,
          wd,
          0xdce0e6,
          horizontal ? mid : cx + s * walkOffset,
          -0.02,
          horizontal ? cz + s * walkOffset : mid
        );
      }
    }
  }

  // Split East-West roads strictly BETWEEN Overbridges, Rail Crossings & N-S Junctions -> ZERO ROAD-ON-ROAD OVERLAP!
  addSegmentedEWRoad(z, width, minX, maxX, railGap = false) {
    const gapBands = [
      [-121, -67],       // Overbridges
      [-386.5, -373.5],  // Far West Express
      [-310.5, -297.5],  // West Hwy
      [-186, -174],      // Lake Road
      [-7, 7],           // Central Main Rd
      [174, 186],        // Eastern Bypass
      [273.5, 286.5],    // Airport Expressway
    ];
    if (railGap) gapBands.push([-357, -339]);
    let spans = [[minX, maxX]];
    for (const [gA, gB] of gapBands) {
      const next = [];
      for (const [a, c] of spans) {
        if (gB <= a || gA >= c) {
          next.push([a, c]);
        } else {
          if (a < gA) next.push([a, gA]);
          if (c > gB) next.push([gB, c]);
        }
      }
      spans = next;
    }
    for (const [xA, xB] of spans) {
      const len = xB - xA;
      if (len < 1.0) continue;
      this.addRoadSegment((xA + xB) / 2, z, width, len, true, true);
    }
  }

  // Split North-South roads strictly BETWEEN East-West road junctions -> ZERO Z-FIGHTING OVERLAP ANYWHERE!
  addSegmentedNSRoad(x, width, minZ, maxZ) {
    const ewBands = [
      { z: -111, hw: 6.0 },
      { z: 0, hw: 7.0 },
      { z: 140, hw: 6.0 },
      { z: 260, hw: 7.0 },
      { z: 340, hw: 7.0 },
    ];
    let spans = [[minZ, maxZ]];
    for (const b of ewBands) {
      const next = [];
      for (const [a, c] of spans) {
        if (b.z + b.hw <= a || b.z - b.hw >= c) {
          next.push([a, c]);
        } else {
          if (a < b.z - b.hw) next.push([a, b.z - b.hw]);
          if (c > b.z + b.hw) next.push([b.z + b.hw, c]);
        }
      }
      spans = next;
    }
    for (const [zA, zB] of spans) {
      const len = zB - zA;
      if (len < 1.0) continue;
      this.addRoadSegment(x, (zA + zB) / 2, width, len, false, true);
    }
  }

  buildRoads() {
    // 1. East-West Corridors segmented cleanly between ALL Junctions, Bridges & Railway Crossings -> ZERO overlapping roads!
    const ewRoads = [
      { cz: -111, w: 10.0, minX: -180, maxX: 280, rail: false },
      { cz: 0, w: 14, minX: -380, maxX: 310, rail: true },
      { cz: 140, w: 12, minX: -304, maxX: 280, rail: false },
      { cz: 260, w: 14, minX: -304, maxX: 438, rail: false },
      { cz: 340, w: 14, minX: -380, maxX: 362.5, rail: true },
    ];
    for (const r of ewRoads) {
      this.addSegmentedEWRoad(r.cz, r.w, r.minX, r.maxX, r.rail);
    }

    // 2. North-South Corridors segmented BETWEEN East-West junctions -> ZERO double-layer asphalt Z-fighting!
    this.addSegmentedNSRoad(0, 14, -111, 140);    // Central Main Road terminates cleanly at Campus Ave T-junction
    this.addSegmentedNSRoad(0, 14, 260, 395);     // South Bypass south of S.S. +2 High School campus
    this.addSegmentedNSRoad(-180, 12, -111, 340); // Western Lake Road (Dam Ghat -111 to Outer Bypass 340)
    this.addSegmentedNSRoad(-304, 13, 0, 340);    // West Highway cleanly West of Dam Ghat & Airport!
    this.addSegmentedNSRoad(-380, 13, -111, 340); // Far Western Express Road
    this.addSegmentedNSRoad(180, 12, -111, 408);  // Eastern Bypass joins Foothill Blvd (-111) south across Track Crossing (376.65)
    this.addSegmentedNSRoad(280, 13, -140, 340);  // Airport Expressway joins East Ghat cleanly at (280, -140)!
    this.addSegmentedNSRoad(433, 9, 185, 260);   // Manikui Station Approach Road (East of Runway!)

    // Clean northern end-cap apron for (-380, -111) lookout turnaround
    pushStaticUVGeo(
      this._batches.asphalt,
      colorizeGeo(new THREE.CircleGeometry(9.0, 20), 0x4d525b),
      1,
      1,
      -380,
      0.02,
      -111,
      -Math.PI / 2,
      0,
      0
    );

    // 3. Textured 4-Way & 3-Way T-Junctions (dry matte asphalt, flush at Y=0.029, ZERO Z-fighting!)
    const crossMat = applyWorldRoadShader(new THREE.MeshStandardMaterial({
      map: this.textures.junctionTex,
      normalMap: this.textures.roadNormalTex,
      normalScale: new THREE.Vector2(0.11, 0.11),
      roughnessMap: this.textures.roadRoughnessTex,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }), 'junc-cross');
    const tJuncMat = applyWorldRoadShader(new THREE.MeshStandardMaterial({
      map: this.textures.tJunctionTex,
      normalMap: this.textures.roadNormalTex,
      normalScale: new THREE.Vector2(0.11, 0.11),
      roughnessMap: this.textures.roadRoughnessTex,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }), 'junc-t');
    this._crossMat = crossMat;
    this._tJuncMat = tJuncMat;

    const junctions = [
      { x: -180, z: -111, wx: 12, wz: 12, kind: 'T', rotZ: 0, label: 'WEST DAM GHAT CHOWK', signal: true },
      { x: 0, z: -111, wx: 14, wz: 12, kind: 'T', rotZ: 0, label: 'DAM FOOTHILL CHOWK' },
      { x: 180, z: -111, wx: 12, wz: 12, kind: 'T', rotZ: 0 },
      { x: 280, z: -111, wx: 13, wz: 12, kind: 'T', rotZ: -Math.PI / 2 },

      { x: -380, z: 0, wx: 13, wz: 14, kind: 'T', rotZ: Math.PI / 2 },
      { x: -304, z: 0, wx: 13, wz: 14, kind: 'T', rotZ: 0, label: 'CHANDIL JN. CHOWK' },
      { x: -180, z: 0, wx: 12, wz: 14, kind: 'cross', rotZ: 0, label: 'LAKE ROAD CHOWK', signal: true },
      { x: 0, z: 0, wx: 14, wz: 14, kind: 'cross', rotZ: 0, label: 'CHANDIL MAIN CHOWK', signal: true },
      { x: 180, z: 0, wx: 12, wz: 14, kind: 'cross', rotZ: 0, label: 'EASTERN BYPASS CHOWK', signal: true },
      { x: 280, z: 0, wx: 13, wz: 14, kind: 'cross', rotZ: 0, label: 'AIRPORT GATE CHOWK', signal: true },

      { x: -304, z: 140, wx: 13, wz: 12, kind: 'T', rotZ: Math.PI / 2 },
      { x: -180, z: 140, wx: 12, wz: 12, kind: 'cross', rotZ: 0 },
      { x: 0, z: 140, wx: 14, wz: 12, kind: 'cross', rotZ: 0, label: 'SCHOOL AVENUE CHOWK', signal: true },
      { x: 180, z: 140, wx: 12, wz: 12, kind: 'cross', rotZ: 0 },
      { x: 280, z: 140, wx: 13, wz: 12, kind: 'T', rotZ: -Math.PI / 2 },

      { x: -304, z: 260, wx: 13, wz: 14, kind: 'T', rotZ: Math.PI / 2 },
      { x: -180, z: 260, wx: 12, wz: 14, kind: 'cross', rotZ: 0 },
      { x: 0, z: 260, wx: 14, wz: 14, kind: 'T', rotZ: 0 },
      { x: 180, z: 260, wx: 12, wz: 14, kind: 'cross', rotZ: 0 },
      { x: 280, z: 260, wx: 13, wz: 14, kind: 'T', rotZ: -Math.PI / 2 },

      { x: -380, z: 340, wx: 13, wz: 14, kind: 'T', rotZ: Math.PI },
      { x: -304, z: 340, wx: 13, wz: 14, kind: 'T', rotZ: Math.PI },
      { x: -180, z: 340, wx: 12, wz: 14, kind: 'T', rotZ: Math.PI },
      { x: 0, z: 340, wx: 14, wz: 14, kind: 'cross', rotZ: 0 },
      { x: 180, z: 340, wx: 12, wz: 14, kind: 'cross', rotZ: 0 },
      { x: 280, z: 340, wx: 13, wz: 14, kind: 'T', rotZ: Math.PI },
    ];

    this.junctions = junctions;
    for (const j of junctions) {
      pushStaticUVGeo(
        j.kind === 'cross' ? this._batches.crossJunc : this._batches.tJunc,
        new THREE.PlaneGeometry(j.wx, j.wz),
        1,
        1,
        j.x,
        0.029,
        j.z,
        -Math.PI / 2,
        0,
        j.rotZ || 0
      );

      const cOffX = j.wx / 2 + 1.05;
      const cOffZ = j.wz / 2 + 1.05;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          pushColoredBox(this._batches.sidewalk, 2.0, 0.10, 2.0, 0xdce0e6, j.x + sx * cOffX, -0.02, j.z + sz * cOffZ);
          if (j.signal) {
            pushColoredBox(this._batches.solid, 0.24, 0.48, 0.24, (sx + sz) === 0 ? 0xe0aa2b : 0x202428, j.x + sx * (cOffX - 0.35), 0.27, j.z + sz * (cOffZ - 0.35));
          }
        }
      }
      if (j.signal) this.addTrafficSignalPair(j);
    }

    // Highway Directional Gantry Signboards at Key Connections
    this.addHighwaySign(0, -14, '← LAKE RD / DAM | RANCHI MAIN RD | AIRPORT ✈ →', 'CHANDIL MAIN CHOWK • NH-32', Math.PI);
    this.addHighwaySign(-180, -13, '↑ CHANDIL DAM GHAT | STATION ← | BAZAAR →', 'LAKE ROAD CONNECTION', 0);
    this.addHighwaySign(280, -122, '↑ CHANDIL DAM (8 GATES) | AIRPORT ✈ ↓', 'EAST GHAT EXPRESSWAY MERGE', 0);
    this.addHighwaySign(-24, 131, 'S.S. +2 HIGH SCHOOL GATE ↓', 'SCHOOL ZONE • MAX 20 KM/H', 0);

    // Railway Level Crossings (X = -348 at Z = 0 & Z = 340)
    this.buildRailwayLevelCrossings();

    // Boulevard Concrete Center Median Dividers (no center colliders so emergency/junction crossings stay clear!)
    const dividerSpansEW = [
      { z: 0, spans: [[-288, -194], [-166, -128], [-60, -14], [14, 166], [194, 266]] },
      { z: 260, spans: [[-288, -194], [-166, -128], [-60, -14], [14, 166]] },
    ];
    for (const row of dividerSpansEW) {
      for (const [xA, xB] of row.spans) {
        const len = xB - xA;
        const cx = (xA + xB) / 2;
        pushColoredBox(this._batches.concrete, len, 0.085, 0.34, 0xbec4cc, cx, 0.045, row.z);
        for (let sx = xA + 4; sx <= xB - 4; sx += 16) {
          pushStaticUVGeo(this._batches.neonAmber, new THREE.BoxGeometry(0.14, 0.055, 0.14), 1, 1, sx, 0.105, row.z);
        }
      }
    }
    for (const [zA, zB] of [[-96, -14], [14, 126]]) {
      const len = zB - zA;
      const cz = (zA + zB) / 2;
      pushColoredBox(this._batches.concrete, 0.34, 0.085, len, 0xbec4cc, 0, 0.045, cz);
      for (let sz = zA + 4; sz <= zB - 4; sz += 16) {
        pushStaticUVGeo(this._batches.neonAmber, new THREE.BoxGeometry(0.14, 0.055, 0.14), 1, 1, 0, 0.105, sz);
      }
    }

    // Cast-Iron Curbside Storm Drainage Grates (batched into solid metal draw call!)
    for (const gx of [-260, -210, -150, -45, -18, 22, 62, 102, 148, 212, 248]) {
      for (const s of [-1, 1]) {
        pushColoredBox(this._batches.solid, 1.35, 0.032, 0.56, 0x20262e, gx, 0.032, s * 6.55);
      }
    }
    for (const gz of [-76, -42, 28, 68, 106]) {
      for (const s of [-1, 1]) {
        pushColoredBox(this._batches.solid, 0.56, 0.032, 1.35, 0x20262e, s * 6.55, 0.032, gz);
      }
    }

    // Modern Tapered Boulevard LED Streetlamps & Glowing Arms (registered to SkyWeather)
    const lampCoords = [
      // Dam Crest Lamps
      [-110, DAM_CREST_Y + 5.6, -211], [-30, DAM_CREST_Y + 5.6, -211],
      [45, DAM_CREST_Y + 5.6, -211], [120, DAM_CREST_Y + 5.6, -211],
      // NH-32 Main Blvd (Z=0) alternating sidewalks
      [-265, 6.0, 8.8], [-220, 6.0, -8.8], [-156, 6.0, 8.8], [-135, 6.0, -8.8],
      [-52, 6.0, 8.8], [-26, 6.0, -8.8], [26, 6.0, 8.8], [62, 6.0, -8.8],
      [96, 6.0, 8.8], [132, 6.0, -8.8], [160, 6.0, 8.8], [208, 6.0, -8.8], [248, 6.0, 8.8],
      // Central Main Rd (X=0) sidewalks
      [-8.8, 6.0, -82], [8.8, 6.0, -56], [-8.8, 6.0, -26], [8.8, 6.0, 26], [-8.8, 6.0, 64], [8.8, 6.0, 102],
      // Campus Ave (Z=140)
      [-150, 6.0, 132.5], [-120, 6.0, 147.5], [-46, 6.0, 132.5], [22, 6.0, 132.5], [64, 6.0, 132.5], [116, 6.0, 132.5], [156, 6.0, 147.5],
      // South Town Blvd (Z=260), Lake Rd (-180), Eastern Bypass (180), Airport Expwy (280)
      [-240, 6.0, 268.8], [-145, 6.0, 251.2], [-35, 6.0, 268.8], [45, 6.0, 268.8], [135, 6.0, 251.2],
      [-172.2, 6.0, 40], [-172.2, 6.0, 96], [-172.2, 6.0, 196],
      [172.2, 6.0, -48], [172.2, 6.0, 52], [172.2, 6.0, 192],
      [272.2, 6.0, -48], [272.2, 6.0, 18], [272.2, 6.0, 90], [272.2, 6.0, 180], [-295.2, 6.0, 40],
    ];
    this._lampCoords = lampCoords;
    for (const [lx, ly, lz] of lampCoords) {
      const baseY = ly - 6.0;
      const onEW = Math.abs(Math.abs(lz) - 8.8) < 1.2 || Math.abs(lz - 132.5) < 1.2 || Math.abs(lz - 147.5) < 1.2 || Math.abs(lz - 251.2) < 1.2 || Math.abs(lz - 268.8) < 1.2 || Math.abs(lz + 211) < 1.2;
      const armSign = onEW ? (lz >= 0 ? -1 : 1) : (lx >= 0 ? -1 : 1);
      pushColoredBox(this._batches.solid, 0.24, 6.1, 0.24, 0x2c333c, lx, baseY + 3.05, lz);
      pushColoredBox(this._batches.solid, 0.44, 0.35, 0.44, 0x3b4450, lx, baseY + 0.18, lz);
      this.addCollider(lx, lz, 0.32, 0.32, baseY, baseY + 6.0, 'pole');
      if (onEW) {
        const az = lz + armSign * 0.95;
        pushColoredBox(this._batches.solid, 0.14, 0.12, 1.9, 0x3d4652, lx, baseY + 6.05, az);
        const bGeo = new THREE.BoxGeometry(0.46, 0.12, 0.86);
        bGeo.translate(lx, baseY + 5.96, lz + armSign * 1.55);
        this._batches.lampBulb.push(bGeo);
      } else {
        const ax = lx + armSign * 0.95;
        pushColoredBox(this._batches.solid, 1.9, 0.12, 0.14, 0x3d4652, ax, baseY + 6.05, lz);
        const bGeo = new THREE.BoxGeometry(0.86, 0.12, 0.46);
        bGeo.translate(lx + armSign * 1.55, baseY + 5.96, lz);
        this._batches.lampBulb.push(bGeo);
      }
    }

    // Single-draw-call subtle warm Night ground light pools under streetlamps & key landmarks
    const poolCoords = [
      ...lampCoords.map(([lx, ly, lz]) => [lx, ly - 5.95, lz, 1.0]),
      [-58.5, 0.05, -11.5, 1.15], // West Villa porch
      [230.0, 2.28, 54.0, 1.45],  // Ram Mandir outer mandap
      [-56.0, 0.05, 171.0, 1.35], // S.S. +2 School Canteen
      [230.0, 0.08, 175.0, 1.50], // Amusement Park plaza
      [-242.0, 0.05, 170.0, 1.45], // Club Chandil VIP perimeter
      [-118.0, 0.05, -45.5, 1.10], // House 3 Lakeview Cottage porch
      [0.0, 0.05, 286.5, 1.10],    // House 4 Greenview Bungalow porch
      [148.0, 0.05, -56.5, 1.10],  // House 5 Bypass Corner House porch
    ];
    const poolCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    let poolTex = null;
    if (poolCanvas) {
      poolCanvas.width = 64;
      poolCanvas.height = 64;
      const pctx = poolCanvas.getContext('2d');
      const g = pctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, 'rgba(255, 206, 128, 0.95)');
      g.addColorStop(0.45, 'rgba(255, 182, 92, 0.42)');
      g.addColorStop(1, 'rgba(255, 160, 64, 0)');
      pctx.fillStyle = g;
      pctx.fillRect(0, 0, 64, 64);
      poolTex = new THREE.CanvasTexture(poolCanvas);
    }
    const poolGeo = new THREE.PlaneGeometry(8.4, 8.4);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      color: 0xffd28a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const poolInst = new THREE.InstancedMesh(poolGeo, poolMat, poolCoords.length);
    const pDummy = new THREE.Object3D();
    for (let i = 0; i < poolCoords.length; i++) {
      const [px, py, pz, sc] = poolCoords[i];
      pDummy.position.set(px, py, pz);
      pDummy.scale.setScalar(sc);
      pDummy.updateMatrix();
      poolInst.setMatrixAt(i, pDummy.matrix);
    }
    poolInst.instanceMatrix.needsUpdate = true;
    poolInst.visible = false;
    this._nightLightPools = poolInst;
    this.scene.add(poolInst);

    // Modern Illuminated Bus Shelters along Downtown Sidewalks (batched!)
    const addBusShelter = (bx, bz, rotY, routeTitle) => {
      const nX = Math.sin(rotY);
      const nZ = Math.cos(rotY);
      const tX = Math.cos(rotY);
      const tZ = -Math.sin(rotY);
      const rotW = Math.abs(Math.sin(rotY)) > 0.5 ? 1.85 : 5.4;
      const rotD = Math.abs(Math.sin(rotY)) > 0.5 ? 5.4 : 1.85;
      pushColoredBox(this._batches.concrete, rotW + 0.5, 0.10, rotD + 0.5, 0x8d939c, bx, 0.05, bz);
      for (const end of [-2.35, 2.35]) {
        pushColoredBox(this._batches.solid, 0.12, 2.65, 0.12, 0x29323d, bx + tX * end - nX * 0.72, 1.35, bz + tZ * end - nZ * 0.72);
      }
      pushColoredBox(this._batches.glass, Math.abs(Math.sin(rotY)) > 0.5 ? 0.08 : 4.7, 2.2, Math.abs(Math.sin(rotY)) > 0.5 ? 4.7 : 0.08, 0x1b3b54, bx - nX * 0.72, 1.38, bz - nZ * 0.72, rotY === 0 || Math.abs(rotY - Math.PI) < 0.1 ? 0 : Math.PI / 2);
      pushColoredBox(this._batches.solid, Math.abs(Math.sin(rotY)) > 0.5 ? 1.9 : 5.4, 0.14, Math.abs(Math.sin(rotY)) > 0.5 ? 5.4 : 1.9, 0x222933, bx - nX * 0.05, 2.72, bz - nZ * 0.05);
      pushColoredBox(this._batches.wood, Math.abs(Math.sin(rotY)) > 0.5 ? 0.52 : 3.2, 0.10, Math.abs(Math.sin(rotY)) > 0.5 ? 3.2 : 0.52, 0x855532, bx - nX * 0.25, 0.52, bz - nZ * 0.25);
      pushStaticUVGeo(this._batches.neonCyan, new THREE.BoxGeometry(Math.abs(Math.sin(rotY)) > 0.5 ? 0.12 : 5.2, 0.09, Math.abs(Math.sin(rotY)) > 0.5 ? 5.2 : 0.12), 1, 1, bx + nX * 0.88, 2.72, bz + nZ * 0.88);
      this.addCollider(bx, bz, rotW, rotD, 0, 2.8, 'bus_shelter');
      this.addSign(routeTitle, 'CITY BUS STOP • AC EXPRESS', bx + tX * 2.1, 1.9, bz + tZ * 2.1, 2.0, 0.9, rotY, '#0d2238', '#4be8ff', true);
    };
    addBusShelter(-41, 10.6, Math.PI, 'NH-32 BAZAAR');
    addBusShelter(46, -10.6, 0, 'TECH TOWER STOP');
    addBusShelter(12.2, 46, Math.PI / 2, 'MAIN CHOWK NORTH');
    addBusShelter(-42, 130.0, Math.PI, 'CAMPUS PLAZA');
    addBusShelter(268.6, 60, -Math.PI / 2, 'AIRPORT BLVD');
    addBusShelter(-150, 10.6, Math.PI, 'MARINA LAKEVIEW');
  }

  buildCityRiverAndOverbridges() {
    const riverMat = createOpenWaterMaterial(2, this.waterUniforms, {
      flowSpeed: 0.54,
      waveAmp: 0.022,
      normalStrength: 0.28,
    });
    const riverGeo = new THREE.PlaneGeometry(18, 673.5, 2, 24);
    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.set(RIVER_X, 0.28, 183.75);
    riverMesh.receiveShadow = true;
    riverMesh.userData.noSSAO = true;
    this.scene.add(riverMesh);
    this.waterMeshes.push(riverMesh);

    const bankSpans = [[-150, -117.5], [-104.5, -99.5], [-93.5, -7.5], [7.5, 133.5], [146.5, 252.5], [267.5, 332.5], [347.5, 369.5], [383.5, 515]];
    for (const [zA, zB] of bankSpans) {
      const len = zB - zA;
      const midZ = (zA + zB) / 2;
      this.makeBox(1.8, 1.35, len, 0x7c8084, RIVER_X - 10, 0.675, midZ, { map: this.textures.concreteTex, collide: true, tag: 'bank' });
      this.makeBox(1.8, 1.35, len, 0x7c8084, RIVER_X + 10, 0.675, midZ, { map: this.textures.concreteTex, collide: true, tag: 'bank' });
    }

    // Two Pedestrian River & Basin Swim Entry Stairs (West Canal Bank & Lower Dam Stilling Basin)
    for (let s = 0; s < 5; s++) {
      this.makeBox(5.5, 0.28, 1.1, 0x9aa0a6, -112, 0.2 - s * 0.26, -153 - s * 0.9, { collide: false });
      this.makeBox(1.1, 0.28, 5.5, 0x9aa0a6, -84 - s * 0.9, 0.2 - s * 0.26, -116, { collide: false });
    }

    for (const bz of BRIDGE_ZS) {
      const width = bz === 140 || bz === -111 ? 12 : 14;
      const segs = 28;
      const x0 = -121;
      const span = 54;
      const bridgePts = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const s = Math.sin(u * Math.PI);
        bridgePts.push(new THREE.Vector3(x0 + u * span, s * s * 3.8, bz));
      }
      pushStaticUVGeo(this._batches.nhRoad, createCurvedRoadRibbon(bridgePts, width, 1 / 18), 1, 1);

      for (let i = 0; i < segs; i++) {
        const p0 = bridgePts[i];
        const p1 = bridgePts[i + 1];
        const pxMid = (p0.x + p1.x) / 2;
        const yMid = (p0.y + p1.y) / 2;
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const segLen = Math.hypot(dx, dy) + 0.14;
        const pitchZ = Math.atan2(dy, dx);

        // Keep concrete deck cleanly below yMid + 0.03 asphalt surface (zero Z-fighting!)
        pushColoredBox(this._batches.concrete, segLen, 0.44, width + 1.2, 0x8e9397, pxMid, yMid - 0.25, bz, 0, 0, pitchZ);
        for (const side of [-1, 1]) {
          const rz = bz + side * (width / 2 + 0.38);
          pushColoredBox(this._batches.concrete, segLen, 0.92, 0.45, 0xaab0b5, pxMid, yMid + 0.46, rz, 0, 0, pitchZ);
        }
      }

      for (const side of [-1, 1]) {
        const rz = bz + side * (width / 2 + 0.45);
        this.addCollider(RIVER_X, rz, 48, 0.8, 0.5, 5.2, 'bridge_rail');
      }
      for (const px of [-102, -86]) {
        const pu = (px - x0) / span;
        const ps = Math.sin(pu * Math.PI);
        const pierTopY = ps * ps * 3.8 - 0.46;
        const pierH = pierTopY + 0.3;
        this.makeBox(1.5, pierH, width - 0.6, 0x6f7479, px, -0.3 + pierH / 2, bz, {
          map: this.textures.concreteTex,
          collide: true,
          tag: 'bridge_pier',
        });
      }
      this.addSign(
        bz === -111 ? 'DAM VIEW OVERBRIDGE' : 'SUBARNAREKHA OVERBRIDGE',
        'CHANDIL RIVER CANAL',
        RIVER_X, 5.6, bz - width / 2 - 0.4, 8.5, 1.3, 0, '#182432'
      );

      // Bridge Entry Wingwalls, Under-Approach Abutment Seal (strictly BELOW road deck y <= -0.08m down to -1.55m!) & Portal Markers
      for (const endX of [-121.4, -66.6]) {
        pushColoredBox(this._batches.concrete, 2.4, 1.47, width + 1.4, 0x767c82, endX, -0.815, bz);
        for (const side of [-1, 1]) {
          const pz = bz + side * (width / 2 + 0.38);
          pushColoredBox(this._batches.concrete, 2.2, 0.96, 0.52, 0x9aa0a6, endX, 0.48, pz);
          pushColoredBox(this._batches.solid, 0.25, 0.88, 0.56, 0xe0aa2b, endX + (endX < -100 ? -1.05 : 1.05), 0.5, pz);
        }
      }
    }
  }

  buildMountainGhats() {
    // 1. ZERO-CROSSING, ZERO-OVERLAP WINDING WEST MOUNTAIN GHAT (strictly NORTH of Foothill/Rail tracks -> never crosses Z=-92..-101!):
    const westControls = [
      new THREE.Vector3(-186, 0.0, -111),
      new THREE.Vector3(-208, 0.2, -111.5),
      new THREE.Vector3(-246, 3.6, -116),
      new THREE.Vector3(-276, 8.6, -148),
      new THREE.Vector3(-264, 14.0, -189),
      new THREE.Vector3(-214, 17.8, -205),
      new THREE.Vector3(-188, DAM_CREST_Y, -205),
      new THREE.Vector3(-165, DAM_CREST_Y, -205),
    ];
    const westSpline = new THREE.CatmullRomCurve3(westControls, false, 'catmullrom', 0.45);
    const westSegs = 72;
    const westPts = [];
    for (let i = 0; i <= westSegs; i++) {
      const u = i / westSegs;
      const p = westSpline.getPoint(u);
      const cu = THREE.MathUtils.clamp((u - 0.07) / 0.86, 0, 1);
      const smoothClimb = cu * cu * (3 - 2 * cu);
      p.y = DAM_CREST_Y * smoothClimb;
      if (i === 0) { p.x = -186; p.z = -111; p.y = 0; }
      if (i === westSegs) { p.x = -165; p.z = -205; p.y = DAM_CREST_Y; }
      westPts.push(p);
    }
    if (!this._f1HighwayMat) this._f1HighwayMat = createSeamlessHighwayMaterialSet(false);
    const westSurface = new THREE.Mesh(createCurvedRoadRibbon(westPts, 14.5, 1 / 20), this._f1HighwayMat);
    westSurface.receiveShadow = true;
    this.scene.add(westSurface);

    const ghatPierTransforms = [];
    for (let i = 0; i < westSegs; i++) {
      const p0 = westPts[i];
      const p1 = westPts[i + 1];
      this.westGhatSegs.push({ x0: p0.x, z0: p0.z, y0: p0.y, x1: p1.x, z1: p1.z, y1: p1.y });
      const midX = (p0.x + p1.x) / 2;
      const midY = (p0.y + p1.y) / 2;
      const midZ = (p0.z + p1.z) / 2;
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const dy = p1.y - p0.y;
      const hLen = Math.hypot(dx, dz);
      const len3d = Math.hypot(hLen, dy) + 0.35;
      const yaw = Math.atan2(dx, dz);
      const slopeX = -Math.atan2(dy, hLen);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(slopeX, yaw, 0, 'YXZ'));

      const pushOrient = (list, w, h, d, col, ox, oy, oz) => {
        const g = new THREE.BoxGeometry(w, h, d);
        const uv = g.attributes.uv;
        const nrm = g.attributes.normal;
        if (uv && nrm) {
          for (let k = 0; k < uv.count; k++) {
            const nx = Math.abs(nrm.getX(k));
            const ny = Math.abs(nrm.getY(k));
            const px = g.attributes.position.getX(k);
            const py = g.attributes.position.getY(k);
            const pz = g.attributes.position.getZ(k);
            if (ny > 0.5) uv.setXY(k, px * 0.25, pz * 0.25);
            else if (nx > 0.5) uv.setXY(k, pz * 0.25, py * 0.35);
            else uv.setXY(k, px * 0.25, py * 0.35);
          }
        }
        g.translate(ox, oy, oz);
        g.applyQuaternion(q);
        g.translate(midX, midY, midZ);
        const cnt = g.attributes.position.count;
        const c = new THREE.Color(col);
        const cols = new Float32Array(cnt * 3);
        for (let k = 0; k < cnt; k++) { cols[k * 3] = c.r; cols[k * 3 + 1] = c.g; cols[k * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        list.push(g);
      };

      const deckThickness = Math.min(1.55, Math.max(0.75, midY + 0.35));
      pushOrient(this._batches.concrete, 15.2, deckThickness, len3d, 0x767c82, 0, -deckThickness * 0.5 - 0.16, 0);
      const openWestFork = Math.hypot(midX + 264, midZ + 189) < 22;
      if (!openWestFork) {
        pushOrient(this._batches.concrete, 0.48, 0.88, len3d, 0xb0b5ba, -7.42, 0.40, 0);
        pushOrient(this._batches.concrete, 0.48, 0.88, len3d, 0xb0b5ba, 7.42, 0.40, 0);
        pushOrient(this._batches.solid, 0.14, 0.28, len3d, 0x9aa3ad, -7.12, 0.62, 0);
        pushOrient(this._batches.solid, 0.14, 0.28, len3d, 0x9aa3ad, 7.12, 0.62, 0);
      }

      if (midY > 2.2 && i % 6 === 3) {
        ghatPierTransforms.push({ x: midX, y: midY * 0.5 - 0.4, z: midZ, h: midY + 0.2, yaw });
      }
    }

    // 2. East Seamless Cubic Hermite Mountain Ghat Highway (+165,-205 Eastbound Y=18m -> +280,-140 Southbound Y=0m)
    const eastPts = [];
    const eastSegs = 48;
    const P0x = 165;
    const P0z = -205;
    const T0x = 115;
    const T0z = 0;
    const P1x = 280;
    const P1z = -140;
    const T1x = 0;
    const T1z = 115;
    for (let i = 0; i <= eastSegs; i++) {
      const s = i / eastSegs;
      const s2 = s * s;
      const s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1;
      const h10 = s3 - 2 * s2 + s;
      const h01 = -2 * s3 + 3 * s2;
      const h11 = s3 - s2;
      const ex = h00 * P0x + h10 * T0x + h01 * P1x + h11 * T1x;
      const ez = h00 * P0z + h10 * T0z + h01 * P1z + h11 * T1z;
      const smoothDrop = s2 * (3 - 2 * s);
      eastPts.push(new THREE.Vector3(ex, DAM_CREST_Y * (1 - smoothDrop), ez));
    }
    const eastSurface = new THREE.Mesh(createCurvedRoadRibbon(eastPts, 16.0, 1 / 20), this._f1HighwayMat);
    eastSurface.receiveShadow = true;
    this.scene.add(eastSurface);

    for (let i = 0; i < eastSegs; i++) {
      const p0 = eastPts[i];
      const p1 = eastPts[i + 1];
      this.eastGhatSegs.push({ x0: p0.x, z0: p0.z, y0: p0.y, x1: p1.x, z1: p1.z, y1: p1.y });
      const midX = (p0.x + p1.x) / 2;
      const midY = (p0.y + p1.y) / 2;
      const midZ = (p0.z + p1.z) / 2;
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const dy = p1.y - p0.y;
      const hLen = Math.hypot(dx, dz);
      const len3d = Math.hypot(hLen, dy) + 0.35;
      const yaw = Math.atan2(dx, dz);
      const slopeX = -Math.atan2(dy, hLen);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(slopeX, yaw, 0, 'YXZ'));

      const pushOrient = (list, w, h, d, col, ox, oy, oz) => {
        const g = new THREE.BoxGeometry(w, h, d);
        const uv = g.attributes.uv;
        const nrm = g.attributes.normal;
        if (uv && nrm) {
          for (let k = 0; k < uv.count; k++) {
            const nx = Math.abs(nrm.getX(k));
            const ny = Math.abs(nrm.getY(k));
            const px = g.attributes.position.getX(k);
            const py = g.attributes.position.getY(k);
            const pz = g.attributes.position.getZ(k);
            if (ny > 0.5) uv.setXY(k, px * 0.25, pz * 0.25);
            else if (nx > 0.5) uv.setXY(k, pz * 0.25, py * 0.35);
            else uv.setXY(k, px * 0.25, py * 0.35);
          }
        }
        g.translate(ox, oy, oz);
        g.applyQuaternion(q);
        g.translate(midX, midY, midZ);
        const cnt = g.attributes.position.count;
        const c = new THREE.Color(col);
        const cols = new Float32Array(cnt * 3);
        for (let k = 0; k < cnt; k++) { cols[k * 3] = c.r; cols[k * 3 + 1] = c.g; cols[k * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        list.push(g);
      };
      const deckThickness = Math.min(1.55, Math.max(0.75, midY + 0.35));
      pushOrient(this._batches.concrete, 16.8, deckThickness, len3d, 0x767c82, 0, -deckThickness * 0.5 - 0.16, 0);
      const openEastMerge = Math.hypot(midX - 280, midZ + 140) < 25;
      if (!openEastMerge) {
        pushOrient(this._batches.concrete, 0.48, 0.88, len3d, 0xb0b5ba, -8.22, 0.40, 0);
        pushOrient(this._batches.concrete, 0.48, 0.88, len3d, 0xb0b5ba, 8.22, 0.40, 0);
        pushOrient(this._batches.solid, 0.14, 0.28, len3d, 0x9aa3ad, -7.92, 0.62, 0);
        pushOrient(this._batches.solid, 0.14, 0.28, len3d, 0x9aa3ad, 7.92, 0.62, 0);
      }

      if (midY > 2.2 && i % 5 === 2) {
        ghatPierTransforms.push({ x: midX, y: midY * 0.5 - 0.4, z: midZ, h: midY + 0.2, yaw });
      }
    }

    if (ghatPierTransforms.length) {
      const pierGeo = new THREE.CylinderGeometry(1.05, 1.32, 1.0, 8);
      const pierMat = new THREE.MeshStandardMaterial({
        color: 0x7c8289,
        map: this.textures.concreteTex,
        roughness: 0.90,
      });
      const pierInst = new THREE.InstancedMesh(pierGeo, pierMat, ghatPierTransforms.length);
      pierInst.receiveShadow = true;
      const d = new THREE.Object3D();
      for (let i = 0; i < ghatPierTransforms.length; i++) {
        const gp = ghatPierTransforms[i];
        d.position.set(gp.x, gp.y, gp.z);
        d.rotation.set(0, gp.yaw, 0);
        d.scale.set(1, gp.h, 1);
        d.updateMatrix();
        pierInst.setMatrixAt(i, d.matrix);
      }
      pierInst.instanceMatrix.needsUpdate = true;
      pierInst.computeBoundingSphere();
      this.scene.add(pierInst);
    }

    // Yellow/Black Curve Chevron Boards strictly outside outer guardrails along Mountain Ghats (dark-metal backing!)
    for (let i = 10; i <= 62; i += 10) {
      const p0 = westPts[i];
      const p1 = westPts[Math.min(westSegs, i + 1)];
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      const bx = p0.x - Math.cos(yaw) * 7.8;
      const bz = p0.z + Math.sin(yaw) * 7.8;
      pushColoredBox(this._batches.solid, 0.14, 1.25, 0.14, 0x3b4046, bx, p0.y + 0.65, bz);
      this.addSign('>>>', '', bx - Math.sin(yaw) * 0.07, p0.y + 1.35, bz - Math.cos(yaw) * 0.07, 1.05, 0.62, yaw + Math.PI, '#e6b42e', '#111827');
      pushColoredBox(this._batches.solid, 1.08, 0.66, 0.08, 0x222933, bx + Math.sin(yaw) * 0.04, p0.y + 1.35, bz + Math.cos(yaw) * 0.04, yaw);
    }
    for (let i = 6; i <= 40; i += 9) {
      const p0 = eastPts[i];
      const p1 = eastPts[Math.min(eastSegs, i + 1)];
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      const bx = p0.x + Math.cos(yaw) * 8.4;
      const bz = p0.z - Math.sin(yaw) * 8.4;
      pushColoredBox(this._batches.solid, 0.14, 1.25, 0.14, 0x3b4046, bx, p0.y + 0.65, bz);
      this.addSign('<<<', '', bx + Math.sin(yaw) * 0.07, p0.y + 1.35, bz + Math.cos(yaw) * 0.07, 1.05, 0.62, yaw, '#e6b42e', '#111827');
      pushColoredBox(this._batches.solid, 1.08, 0.66, 0.08, 0x222933, bx - Math.sin(yaw) * 0.04, p0.y + 1.35, bz - Math.cos(yaw) * 0.04, yaw);
    }

    this.addSign('CHANDIL DAM GHAT ROAD', 'WINDING MOUNTAIN ASCENT ↑', -188, 5.4, -102, 8.5, 1.7, 0, '#1b2838');
    return { westPts, eastPts };
  }

  buildChandilDam() {
    const waterMat = createOpenWaterMaterial(0, this.waterUniforms, {
      flowSpeed: 0.0,
      waveAmp: 0.068,
      normalStrength: 0.31,
    });
    const resWater = new THREE.Mesh(new THREE.PlaneGeometry(493, 427.5, 24, 16), waterMat);
    resWater.rotation.x = -Math.PI / 2;
    resWater.position.set(-18.5, RESERVOIR_Y, -434.25);
    resWater.receiveShadow = true;
    resWater.userData.noSSAO = true;
    this.scene.add(resWater);
    this.waterMeshes.push(resWater);

    // Reservoir shore foam, boat wakes & ripples rendered organically by custom GLSL shader!

    // West Abutment Concrete Wings cleanly flanking Open Marina Stair Trench (X = -143..-133, ZERO barrier blocking steps!)
    this.makeBox(23, DAM_CREST_Y, 22, 0x7c8186, -154.5, DAM_CREST_Y / 2, -210, { map: this.textures.concreteTex, collide: true });
    this.makeBox(22, DAM_CREST_Y, 22, 0x7c8186, -122.0, DAM_CREST_Y / 2, -210, { map: this.textures.concreteTex, collide: true });
    this.makeBox(10, DAM_CREST_Y, 12, 0x7c8186, -138.0, DAM_CREST_Y / 2, -205, { map: this.textures.concreteTex, collide: true });
    this.makeBox(10, 14.8, 10, 0x7c8186, -138.0, 7.4, -216, { map: this.textures.concreteTex, collide: true });
    this.makeBox(102, DAM_CREST_Y, 22, 0x7c8186, 114.5, DAM_CREST_Y / 2, -210, { map: this.textures.concreteTex, collide: true });

    const lampBeaconMat = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff7722, emissiveIntensity: 1.5 });
    for (const gx of [-160, 160]) {
      this.makeBox(1.8, 7.2, 1.8, 0x8d9297, gx, DAM_CREST_Y + 3.6, -211.5, { map: this.textures.concreteTex, collide: false });
      this.makeBox(1.8, 7.2, 1.8, 0x8d9297, gx, DAM_CREST_Y + 3.6, -198.5, { map: this.textures.concreteTex, collide: false });
      this.makeBox(2.2, 1.2, 14.8, 0x263547, gx, DAM_CREST_Y + 7.2, -205, { collide: false });
    }
    this.addSign('CHANDIL DAM • JHARKHAND', 'SUBARNAREKHA PROJECT', -160, DAM_CREST_Y + 7.2, -205, 11, 2.2, Math.PI / 2, '#172536');
    this.addSign('CHANDIL DAM • EXIT', 'TO CHANDIL AIRPORT & TOWN', 160, DAM_CREST_Y + 7.2, -205, 11, 2.2, -Math.PI / 2, '#172536');

    // Left (West) & Right (East) Concrete Dam Retaining Wing Walls (seal reservoir seamlessly into mountains!)
    const southWings = [
      { cx: -219.5, w: 113, buttresses: [-268, -254, -240, -226, -212, -198, -184, -170], cornerX: -268 },
      { cx: 200.5, w: 75, buttresses: [170, 184, 198, 212, 226], cornerX: 230 },
    ];
    for (const wing of southWings) {
      this.makeBox(wing.w, DAM_CREST_Y, 12.5, 0x7c8186, wing.cx, DAM_CREST_Y / 2, -220.75, { map: this.textures.concreteTex, collide: true });
      this.makeBox(wing.w, 0.9, 12.5, 0x8a8f94, wing.cx, DAM_CREST_Y + 0.45, -220.75, { map: this.textures.concreteTex, collide: true });
      this.makeBox(wing.w + 0.6, 0.42, 13.1, 0xb0b5ba, wing.cx, DAM_CREST_Y + 1.11, -220.75, { collide: false });
      this.makeBox(wing.w + 0.4, 1.8, 13.9, 0x5c6166, wing.cx, 0.9, -220.75, { map: this.textures.concreteTex, collide: true });
      pushColoredBox(this._batches.concrete, wing.w, 2.0, 0.35, 0x464f57, wing.cx, RESERVOIR_Y + 0.1, -227.1);
      for (const bx of wing.buttresses) {
        pushColoredBox(this._batches.concrete, 2.4, 15.0, 1.8, 0x6b7075, bx, 7.5, -214.0, 0, -0.09, 0);
        pushColoredBox(this._batches.concrete, 1.4, DAM_CREST_Y + 0.9, 0.45, 0x63686d, bx, (DAM_CREST_Y + 0.9) / 2, -214.4);
      }
      this.makeBox(0.42, 1.6, 0.42, 0x353c44, wing.cornerX, DAM_CREST_Y + 1.9, -220.75, { collide: false });
      pushStaticUVGeo(this._batches.damBeacon, new THREE.SphereGeometry(0.28, 8, 8), 1, 1, wing.cornerX, DAM_CREST_Y + 2.85, -220.75);
    }

    const sideWings = [
      { cx: -268.0, cz: -255.0, w: 16.0, d: 62.0, outX: -276.4, ribZs: [-234, -248, -262, -276] },
      { cx: 230.0, cz: -253.0, w: 16.0, d: 58.0, outX: 238.4, ribZs: [-234, -248, -262, -276] },
    ];
    for (const sw of sideWings) {
      this.makeBox(sw.w, DAM_CREST_Y, sw.d, 0x7c8186, sw.cx, DAM_CREST_Y / 2, sw.cz, { map: this.textures.concreteTex, collide: true });
      this.makeBox(sw.w, 0.9, sw.d, 0x8a8f94, sw.cx, DAM_CREST_Y + 0.45, sw.cz, { map: this.textures.concreteTex, collide: true });
      this.makeBox(sw.w + 0.6, 0.42, sw.d + 0.6, 0xb0b5ba, sw.cx, DAM_CREST_Y + 1.11, sw.cz, { collide: false });
      this.makeBox(sw.w + 1.4, 1.8, sw.d + 1.0, 0x5c6166, sw.cx, 0.9, sw.cz, { map: this.textures.concreteTex, collide: true });
      for (const rz of sw.ribZs) {
        pushColoredBox(this._batches.concrete, 1.6, 15.0, 2.4, 0x6b7075, sw.outX, 7.5, rz);
      }
    }

    const fallMat = new THREE.MeshStandardMaterial({
      map: this.textures.waterfallTex,
      color: 0xd8f3ff,
      emissive: 0x164a6e,
      emissiveIntensity: 0.08,
      roughness: 0.32,
      transparent: true,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    fallMat.customProgramCacheKey = () => 'dam-spillway-foam';
    fallMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWaterTime = this.waterUniforms.uTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vFallUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFallUv = uv;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWaterTime;\nvarying vec2 vFallUv;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float streak = sin(vFallUv.x * 26.0 + sin(vFallUv.y * 12.0 + uWaterTime * 4.5)) * 0.5 + 0.5;
          float toeFoam = smoothstep(0.35, 0.02, vFallUv.y) * (0.55 + 0.45 * sin(vFallUv.x * 18.0 - uWaterTime * 6.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.98, 1.0), clamp(streak * 0.35 + toeFoam * 0.65, 0.0, 0.9));`
        );
    };

    const pierXs = [-112, -90, -68, -46, -24, -2, 20, 42, 64];
    for (let i = 0; i < pierXs.length; i++) {
      const px = pierXs[i];
      this.makeBox(3.8, DAM_CREST_Y, 22, 0x767b80, px, DAM_CREST_Y / 2, -210, { map: this.textures.concreteTex, collide: true });
      pushColoredBox(this._batches.concrete, 3.2, 12.0, 5.2, 0x6b7075, px, 6.0, -197.5, 0, -0.22, 0);
      this.makeBox(3.4, 4.6, 4.4, 0x525a62, px, DAM_CREST_Y + 2.3, -215, { collide: true });
      this.makeBox(3.8, 0.55, 4.8, 0x353c44, px, DAM_CREST_Y + 4.8, -215, { collide: false });
      pushStaticUVGeo(this._batches.damBeacon, new THREE.SphereGeometry(0.28, 8, 8), 1, 1, px, DAM_CREST_Y + 5.25, -215);

      if (i < pierXs.length - 1) {
        const bayX = px + 11;
        this.makeBox(18.6, 11.5, 16, 0x6c7176, bayX, 5.75, -213, { map: this.textures.concreteTex, collide: true });
        pushColoredBox(this._batches.concrete, 18.6, 2.2, 24, 0x6f7479, bayX, 6.2, -203, 0, 0.56, 0);
        this.makeBox(18.4, 5.6, 1.0, 0x2a333d, bayX, 14.8, -214.5, { collide: true });
        this.makeBox(18.4, 0.45, 1.2, 0xd6a44e, bayX, 17.5, -214.5, { collide: false });
        const fallMesh = new THREE.Mesh(new THREE.PlaneGeometry(17.8, 25), fallMat);
        fallMesh.position.set(bayX, 7.6, -201.5);
        fallMesh.rotation.x = -0.78;
        fallMesh.userData.noSSAO = true;
        this.scene.add(fallMesh);
        this.waterfallMeshes.push(fallMesh);
        const toeFoam = new THREE.Mesh(new THREE.PlaneGeometry(18.0, 5.2), fallMat);
        toeFoam.rotation.x = -Math.PI / 2;
        toeFoam.position.set(bayX, 0.34, -193.2);
        toeFoam.userData.noSSAO = true;
        this.scene.add(toeFoam);
        this.waterfallMeshes.push(toeFoam);
      }
    }

    const basinMat = createOpenWaterMaterial(1, this.waterUniforms, {
      flowSpeed: 0.36,
      waveAmp: 0.052,
      normalStrength: 0.38,
    });
    const tailBasin = new THREE.Mesh(new THREE.PlaneGeometry(196, 46, 20, 10), basinMat);
    tailBasin.rotation.x = -Math.PI / 2;
    tailBasin.position.set(-24, 0.28, -176);
    tailBasin.userData.noSSAO = true;
    this.scene.add(tailBasin);
    this.waterMeshes.push(tailBasin);
    this.makeBox(200, 1.6, 2.4, 0x73777c, -24, 0.8, -195, { map: this.textures.concreteTex, collide: true, tag: 'bank' });
    this.makeBox(148, 1.4, 2.4, 0x73777c, -8, 0.7, -153, { map: this.textures.concreteTex, collide: true, tag: 'bank' });
    // Enclose East & West sides of Stilling Basin + Hoist Crane Catwalk Bridge across 8 Dam Spillway Piers!
    this.makeBox(2.4, 3.2, 46, 0x73777c, -122, 1.6, -176, { map: this.textures.concreteTex, collide: true, tag: 'bank' });
    this.makeBox(2.4, 3.2, 46, 0x73777c, 74, 1.6, -176, { map: this.textures.concreteTex, collide: true, tag: 'bank' });
    pushColoredBox(this._batches.concrete, 180, 0.55, 2.2, 0x454d56, -24, DAM_CREST_Y + 4.9, -215);

    // Dam Hydro-Control House & 4 Tall Spillway Floodlight Towers on West/East Wings
    this.makeBox(12, 3.8, 6.5, 0xc9c2b6, -154, DAM_CREST_Y + 1.9, -215.5, { map: this.textures.plasterTex, collide: true });
    this.makeBox(13, 0.4, 7.2, 0x2a3744, -154, DAM_CREST_Y + 4.0, -215.5, { collide: false });
    this.addSign('SUBARNAREKHA CONTROL', '8 RADIAL GATES • CHANDIL DAM', -154, DAM_CREST_Y + 3.2, -212.1, 8.2, 1.3, 0, '#172536');
    for (const fx of [-118, -68, 20, 72]) {
      pushColoredBox(this._batches.solid, 0.35, 9.5, 0.35, 0x3b424a, fx, DAM_CREST_Y + 4.75, -198.2);
      pushStaticUVGeo(this._batches.damFlood, new THREE.BoxGeometry(1.8, 0.45, 0.45), 1, 1, fx, DAM_CREST_Y + 9.4, -198.2);
    }

    {
      const damRoadGeo = new THREE.PlaneGeometry(16.4, 330);
      damRoadGeo.rotateX(-Math.PI / 2);
      damRoadGeo.rotateY(Math.PI / 2);
      const uv = damRoadGeo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 16.5);
      const damRoadMesh = new THREE.Mesh(damRoadGeo, this._f1HighwayMat || this.getRoadMaterial(1));
      damRoadMesh.position.set(0, DAM_CREST_Y + 0.025, -205);
      damRoadMesh.receiveShadow = true;
      this.scene.add(damRoadMesh);
    }
    this.makeBox(332, 0.9, 17.4, 0x858a8e, 0, DAM_CREST_Y - 0.50, -205, { map: this.textures.concreteTex, collide: false });

    // Widened Dam Crest Jersey Barriers (opening at X = 35..53 for Sky Deck & X = -143..-133 for Boat Marina Stairs)
    this.makeBox(200.2, 1.15, 0.45, 0xb0b5ba, -64.9, DAM_CREST_Y + 0.58, -196.6, { collide: true });
    this.makeBox(112.2, 1.15, 0.45, 0xb0b5ba, 108.9, DAM_CREST_Y + 0.58, -196.6, { collide: true });
    this.makeBox(22, 1.15, 0.45, 0xb0b5ba, -154, DAM_CREST_Y + 0.58, -213.4, { collide: true });
    this.makeBox(298, 1.15, 0.45, 0xb0b5ba, 16, DAM_CREST_Y + 0.58, -213.4, { collide: true });

    // Dam Crest LED Highway Streetlamps (InstancedMesh)
    {
      const damPoleGeo = new THREE.CylinderGeometry(0.10, 0.14, 5.8, 6);
      const damPoleMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.65, metalness: 0.55 });
      const damLampXs = [-145, -110, -75, -40, -5, 30, 65, 100, 135];
      const damPoleInst = new THREE.InstancedMesh(damPoleGeo, damPoleMat, damLampXs.length);
      const damBulbGeo = new THREE.BoxGeometry(0.95, 0.14, 0.34);
      const damBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc66e, emissiveIntensity: 1.5 });
      const damBulbInst = new THREE.InstancedMesh(damBulbGeo, damBulbMat, damLampXs.length);
      const d = new THREE.Object3D();
      for (let i = 0; i < damLampXs.length; i++) {
        const lx = damLampXs[i];
        d.position.set(lx, DAM_CREST_Y + 2.9, -196.4);
        d.rotation.set(0, 0, 0);
        d.scale.set(1, 1, 1);
        d.updateMatrix();
        damPoleInst.setMatrixAt(i, d.matrix);
        d.position.set(lx, DAM_CREST_Y + 5.75, -197.0);
        d.updateMatrix();
        damBulbInst.setMatrixAt(i, d.matrix);
      }
      damPoleInst.instanceMatrix.needsUpdate = true;
      damBulbInst.instanceMatrix.needsUpdate = true;
      damPoleInst.computeBoundingSphere();
      damBulbInst.computeBoundingSphere();
      this.scene.add(damPoleInst, damBulbInst);
    }

    this.makeBox(18, 0.5, 9, 0x9aa0a6, 44, DAM_CREST_Y - 0.15, -196, { collide: false });
    this.makeBox(18, 1.0, 0.35, 0xd6a44e, 44, DAM_CREST_Y + 0.5, -191.7, { collide: true });
    this.makeBox(0.35, 1.0, 9, 0xd6a44e, 35.2, DAM_CREST_Y + 0.5, -196, { collide: true });
    this.makeBox(0.35, 1.0, 9, 0xd6a44e, 52.8, DAM_CREST_Y + 0.5, -196, { collide: true });
    for (const [bx, bz] of [[37, -193], [51, -193]]) {
      this.makeBox(0.28, 3.8, 0.28, 0x2c353f, bx, DAM_CREST_Y + 1.9, bz, { collide: false });
    }
    this.makeBox(16.5, 0.25, 4.5, 0x263547, 44, DAM_CREST_Y + 3.9, -194.2, { collide: false });
    // Dam Crest Portal Yellow Rumble Warning Strips at Entry (-156) & Exit (+156)
    for (const dx of [-156, -154.5, -153, 153, 154.5, 156]) {
      pushColoredBox(this._batches.solid, 0.45, 0.02, 11.2, 0xe0b238, dx, DAM_CREST_Y + 0.048, -205);
    }
    this.addSign('CHANDIL DAM VIEWPOINT', '8 GATES • PANORAMIC SKY DECK', 0, DAM_CREST_Y + 3.6, -198.5, 14, 2.8, 0, '#16202b');

    // Unobstructed Solid-Abutment Boat Marina Staircase & Timber Scuba Jetty at X = -138 (ZERO spillway gate blocking path!)
    pushColoredBox(this._batches.concrete, 8.6, 0.55, 12.6, 0x7e8287, -138, 16.4, -217.0, 0, -0.26, 0);
    for (let s = 0; s < 10; s++) {
      this.makeBox(8.0, 0.34, 1.15, 0x9aa0a6, -138, 17.85 - s * 0.30, -212.0 - s * 1.12, { collide: false });
    }
    this.makeBox(0.28, 1.0, 12.0, 0xd6a44e, -142.4, 16.9, -217.0, { collide: true });
    this.makeBox(0.28, 1.0, 12.0, 0xd6a44e, -133.6, 16.9, -217.0, { collide: true });

    this.makeBox(26, 0.45, 20, 0x6b4b31, -138, RESERVOIR_Y + 0.22, -233, { map: this.textures.woodTex, roughness: 0.88, metalness: 0.02, collide: false });
    this.makeBox(10, 0.35, 5, 0x5c3e26, -138, RESERVOIR_Y - 0.04, -245, { map: this.textures.woodTex, roughness: 0.88, metalness: 0.02, collide: false });
    for (const [px, pz] of [[-150.5, -242.5], [-125.5, -242.5], [-150.5, -223.5], [-125.5, -223.5]]) {
      this.makeBox(0.36, 1.4, 0.36, 0x452f1d, px, RESERVOIR_Y + 0.7, pz, { map: this.textures.woodTex, roughness: 0.86, collide: false });
    }
    // Textured Scuba Diving Gear Locker + Twin Yellow Cylinders + Mask Rack
    this.makeBox(2.6, 0.24, 1.1, 0x7d8287, -130, RESERVOIR_Y + 0.56, -240, { map: this.textures.concreteTex, roughness: 0.88, collide: true });
    this.makeBox(2.3, 1.45, 0.82, 0x1e4d78, -130, RESERVOIR_Y + 1.38, -240, { map: this.textures.corrugatedTex, roughness: 0.55, metalness: 0.28, collide: true });
    this.makeBox(2.42, 0.14, 0.94, 0x262d36, -130, RESERVOIR_Y + 2.12, -240, { roughness: 0.5, collide: false });
    const tankGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.62, 8);
    const tankMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.36, metalness: 0.45 });
    for (const tx of [-130.55, -130.25, -129.65, -129.35]) {
      const tm = new THREE.Mesh(tankGeo, tankMat);
      tm.position.set(tx, RESERVOIR_Y + 2.48, -240);
      this.scene.add(tm);
    }
    this.addSign('SCUBA GEAR', 'PRESS [E] EQUIP', -130, RESERVOIR_Y + 1.48, -239.56, 1.75, 0.52, 0, '#0c2742', '#ffd44d');
    this.addSign('BOAT & SCUBA MARINA JETTY', 'PRESS [E] SCUBA GEAR • [F] BOAT', -138, RESERVOIR_Y + 2.5, -224.5, 9.2, 1.6, Math.PI, '#123654');

    this.zones.push({ id: 'chandil_dam', name: 'Chandil Dam Viewpoint', pos: new THREE.Vector3(44, DAM_CREST_Y, -205), radius: 18 });
    this.zones.push({ id: 'dam_jetty', name: 'Dam Boat & Scuba Jetty', pos: new THREE.Vector3(-138, RESERVOIR_Y + 0.43, -233), radius: 10 });
  }

  buildUnderwaterLife() {
    const dummy = new THREE.Object3D();
    const uwGroup = new THREE.Group();
    uwGroup.visible = false;
    this.scene.add(uwGroup);
    this._underwaterGroup = uwGroup;

    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4d54, roughness: 0.9 });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, 75);
    rockInst.receiveShadow = true;
    for (let i = 0; i < 75; i++) {
      dummy.position.set((Math.random() - 0.5) * 320, 0.2 + Math.random() * 0.4, -236 - Math.random() * 140);
      dummy.rotation.set(Math.random() * 2, Math.random() * 2, 0);
      dummy.scale.set(0.9 + Math.random() * 2.2, 0.5 + Math.random() * 1.1, 0.9 + Math.random() * 2.0);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.computeBoundingBox();
    rockInst.computeBoundingSphere();
    uwGroup.add(rockInst);

    const weedGeo = new THREE.ConeGeometry(0.28, 3.6, 5);
    weedGeo.translate(0, 1.8, 0);
    const weedMat = new THREE.MeshStandardMaterial({ color: 0x1d6b47, roughness: 0.85 });
    const weedInst = new THREE.InstancedMesh(weedGeo, weedMat, 95);
    weedInst.receiveShadow = true;
    for (let i = 0; i < 95; i++) {
      dummy.position.set((Math.random() - 0.5) * 300, 0, -236 - Math.random() * 135);
      dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * 3.14, (Math.random() - 0.5) * 0.2);
      const s = 0.6 + Math.random() * 1.3;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      weedInst.setMatrixAt(i, dummy.matrix);
    }
    weedInst.computeBoundingBox();
    weedInst.computeBoundingSphere();
    uwGroup.add(weedInst);

    const fishGeo = createRealFishGeometry();
    const fishMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.32 });
    const fishCount = 45;
    this.fishInst = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
    this.fishInst.receiveShadow = true;
    const tintPalette = [new THREE.Color(0xffffff), new THREE.Color(0xd0e8ff), new THREE.Color(0xffd088), new THREE.Color(0x9be2c8)];
    for (let i = 0; i < fishCount; i++) {
      const fish = {
        cx: (Math.random() - 0.5) * 140 - 30,
        cy: 2.5 + Math.random() * 10.0,
        cz: -242 - Math.random() * 110,
        rad: 5 + Math.random() * 15,
        speed: 0.4 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        scale: 0.78 + Math.random() * 0.65,
      };
      this.fishSchools.push(fish);
      dummy.position.set(fish.cx, fish.cy, fish.cz);
      dummy.scale.setScalar(fish.scale);
      dummy.updateMatrix();
      this.fishInst.setMatrixAt(i, dummy.matrix);
      this.fishInst.setColorAt(i, tintPalette[i % tintPalette.length]);
    }
    this.fishInst.computeBoundingBox();
    this.fishInst.computeBoundingSphere();
    uwGroup.add(this.fishInst);
    this._fishDummy = new THREE.Object3D();
  }

  buildJeetHomeAndFruitShop() {
    const hx = -65;
    const hz = -30;
    this.makeBox(16, 4.4, 12, 0xe8d9c0, hx, 2.2, hz, { map: this.textures.plasterTex, collide: true });
    this.addGroundAmbientSkirt(hx, hz, 16, 12, 0.025, 0.56, 0x9b5a42);
    this.makeBox(17, 0.45, 13, 0x73695e, hx, 4.6, hz, { map: this.textures.concreteTex, collide: false });
    this.makeBox(17.1, 0.18, 13.1, 0xcac0ae, hx, 4.86, hz, { map: this.textures.concreteTex, collide: false });
    this.makeBox(17, 0.6, 0.35, 0xbfb29d, hx, 5.1, hz + 6.3, { map: this.textures.plasterTex, collide: false });
    this.makeBox(17, 0.6, 0.35, 0xbfb29d, hx, 5.1, hz - 6.3, { map: this.textures.plasterTex, collide: false });
    // Architectural Front Verandah Portico Canopy + Pillars + Stone Plinth Step
    this.makeBox(5.8, 0.22, 2.6, 0xd8cfc2, hx + 4, 0.11, hz + 7.2, { map: this.textures.concreteTex, collide: false });
    this.makeBox(5.8, 0.24, 2.6, 0xe2d8c7, hx + 4, 3.42, hz + 7.2, { map: this.textures.concreteTex, collide: false });
    this.makeBox(0.32, 3.25, 0.32, 0xd2c8b6, hx + 1.5, 1.72, hz + 8.15, { map: this.textures.plasterTex, collide: true });
    this.makeBox(0.32, 3.25, 0.32, 0xd2c8b6, hx + 6.5, 1.72, hz + 8.15, { map: this.textures.plasterTex, collide: true });
    this.addRooftopWaterTank(hx - 4.5, 4.82, hz - 2.5, 0x191d22);
    this.addACOutdoorUnit(hx - 5.2, 2.95, hz + 6.16, 0);
    this.addACOutdoorUnit(hx + 8.16, 2.85, hz - 1.5, Math.PI / 2);

    this.addRecessedWindow(hx - 2.5, 2.35, hz + 6.04, 2.3, 1.4, 0);
    this.addRecessedWindow(hx + 0.5, 2.35, hz + 6.04, 1.8, 1.4, 0);
    this.makeBox(2.2, 3.0, 0.2, 0x4f3524, hx + 4, 1.5, hz + 6.08, { map: this.textures.woodTex, collide: false });
    this.addSign('WEST VILLA', 'CHANDIL BAZAAR • FRUIT SHOP', hx + 4, 4.15, hz + 8.52, 5.2, 1.15, 0, '#1e272e');

    const sx = -65;
    const sz = -17;
    this.makeBox(10, 3.2, 4.2, 0xc9b492, sx - 2, 1.6, sz - 2, { map: this.textures.brickTex, collide: true });
    this.addGroundAmbientSkirt(sx - 2, sz - 2, 10, 4.2, 0.025, 0.36, 0xa86048);
    this.addShopShutter(sx - 2, 1.45, sz + 0.14, 7.6, 2.4, 0, 0x7e8a96);
    this.makeBox(8.5, 1.0, 2.2, 0x7a5131, sx - 2, 0.5, sz + 1.4, { map: this.textures.woodTex, collide: true });
    this.addGroundAmbientSkirt(sx - 2, sz + 1.4, 8.5, 2.2, 0.022, 0);
    this.addCorrugatedAwning(sx - 2, 3.28, sz + 0.65, 10.6, 4.6, 0x2f5e3b, 0.18, 0);

    const fruitData = [
      { x: sx - 5.0, col: 0xd94336 },
      { x: sx - 3.1, col: 0xe6a82e },
      { x: sx - 1.2, col: 0xd9c936 },
      { x: sx + 0.7, col: 0x2f7038 },
    ];
    const fruitGeo = new THREE.SphereGeometry(0.2, 6, 5);
    const fruitInst = new THREE.InstancedMesh(fruitGeo, new THREE.MeshStandardMaterial({ roughness: 0.48 }), fruitData.length * 6);
    fruitInst.receiveShadow = true;
    const fDummy = new THREE.Object3D();
    const fCol = new THREE.Color();
    let fIdx = 0;
    for (const f of fruitData) {
      this.makeBox(1.5, 0.4, 1.3, 0x754e2e, f.x, 1.15, sz + 1.4, { map: this.textures.woodTex, collide: false });
      fCol.setHex(f.col);
      for (let i = 0; i < 6; i++) {
        fDummy.position.set(f.x + ((i % 3) - 1) * 0.4, 1.45, sz + 1.2 + Math.floor(i / 3) * 0.4);
        fDummy.rotation.set(0, 0, 0);
        fDummy.scale.setScalar(1);
        fDummy.updateMatrix();
        fruitInst.setMatrixAt(fIdx, fDummy.matrix);
        fruitInst.setColorAt(fIdx, fCol);
        fIdx++;
      }
    }
    this.scene.add(fruitInst);

    this.addSign('PAPA FRUIT SHOP', 'FRESH FRUITS • EARN ₹250/SHIFT', sx + 1.5, 4.15, sz + 2.8, 6.2, 1.4, 0, '#1f3624');
    pushColoredBox(this._batches.solid, 6.4, 1.55, 0.10, 0x222933, sx + 1.5, 4.15, sz + 2.73);
    this.makeBox(0.10, 1.15, 0.10, 0x262c34, sx - 4.4, 3.25, sz + 2.74, { collide: false });
    this.makeBox(0.10, 1.15, 0.10, 0x262c34, sx + 0.4, 3.25, sz + 2.74, { collide: false });

    // Grounded Spawn Courtyard Curb Framing, Planters, Shrubs, Benches & Bollards (breaks up bare concrete apron cleanly!)
    this.addGroundAmbientSkirt(hx + 4, hz + 7.2, 5.8, 2.6, 0.022, 0);
    pushColoredBox(this._batches.concrete, 18.2, 0.13, 0.34, 0x9aa0a8, -63.1, 0.065, -9.85);
    pushColoredBox(this._batches.concrete, 0.34, 0.13, 12.2, 0x9aa0a8, -72.05, 0.065, -15.8);
    pushColoredBox(this._batches.concrete, 0.34, 0.13, 9.6, 0x9aa0a8, -54.15, 0.065, -17.2);
    pushColoredBox(this._batches.aoSkirt, 18.5, 0.04, 0.52, 0x16171a, -63.1, 0.02, -9.85);
    for (const bx of [-71.4, -68.4, -65.4, -59.5, -54.6]) {
      pushColoredBox(this._batches.solid, 0.13, 0.68, 0.13, 0x28303a, bx, 0.34, -9.85);
      pushStaticUVGeo(this._batches.neonAmber, new THREE.BoxGeometry(0.15, 0.08, 0.15), 1, 1, bx, 0.66, -9.85);
    }
    const shrubParts = [];
    const planterSpots = [
      [-73.1, -14.2, 2.1, 1.3],
      [-69.5, -23.0, 2.2, 1.3],
      [-54.8, -23.0, 1.8, 1.2],
    ];
    for (const [px, pz, pw, pd] of planterSpots) {
      pushColoredBox(this._batches.brick, pw, 0.44, pd, 0xa86048, px, 0.22, pz);
      pushColoredBox(this._batches.concrete, pw + 0.14, 0.08, pd + 0.14, 0xb8b2a6, px, 0.46, pz);
      pushColoredBox(this._batches.aoSkirt, pw + 0.35, 0.04, pd + 0.35, 0x161512, px, 0.02, pz);
      this.addCollider(px, pz, pw + 0.15, pd + 0.15, 0, 0.8, 'planter');
      for (const offX of [-pw * 0.24, pw * 0.24]) {
        const sg = new THREE.DodecahedronGeometry(0.42, 0);
        sg.scale(1.05, 0.86, 1.05);
        sg.translate(px + offX, 0.72, pz);
        const sNon = sg.index ? sg.toNonIndexed() : sg;
        const cnt = sNon.attributes.position.count;
        const cols = new Float32Array(cnt * 3);
        for (let ci = 0; ci < cnt; ci++) {
          const gTint = 0.78 + 0.22 * ((ci % 5) / 4);
          cols[ci * 3] = 0.20 * gTint;
          cols[ci * 3 + 1] = 0.48 * gTint;
          cols[ci * 3 + 2] = 0.19 * gTint;
        }
        sNon.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        shrubParts.push(sNon);
        if (sNon !== sg) sg.dispose();
      }
    }
    if (shrubParts.length) {
      const mShrub = new THREE.Mesh(
        mergeGeometries(shrubParts, false),
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02 })
      );
      mShrub.receiveShadow = true;
      this.scene.add(mShrub);
      for (const sg of shrubParts) sg.dispose();
    }
    for (const [bx, bz, rotY] of [[-71.2, -11.6, Math.PI / 2], [-66.8, -23.4, 0]]) {
      const alongX = Math.abs(Math.sin(rotY)) < 0.5;
      pushColoredBox(this._batches.wood, alongX ? 1.8 : 0.48, 0.08, alongX ? 0.48 : 1.8, 0x7c502e, bx, 0.44, bz);
      pushColoredBox(this._batches.wood, alongX ? 1.8 : 0.08, 0.36, alongX ? 0.08 : 1.8, 0x7c502e, bx - (alongX ? 0 : 0.20), 0.72, bz - (alongX ? 0.20 : 0));
      pushColoredBox(this._batches.solid, alongX ? 0.10 : 0.44, 0.44, alongX ? 0.44 : 0.10, 0x22272e, bx - (alongX ? 0.74 : 0), 0.22, bz - (alongX ? 0 : 0.74));
      pushColoredBox(this._batches.solid, alongX ? 0.10 : 0.44, 0.44, alongX ? 0.44 : 0.10, 0x22272e, bx + (alongX ? 0.74 : 0), 0.22, bz + (alongX ? 0 : 0.74));
      this.addCollider(bx, bz, alongX ? 1.85 : 0.65, alongX ? 0.65 : 1.85, 0, 0.9, 'bench');
    }

    this.zones.push({ id: 'jeet_home', name: 'West Villa & Fruit Shop', pos: new THREE.Vector3(hx + 4, 0, hz + 8), radius: 7 });
    this.zones.push({ id: 'fruit_shop', name: "Papa's Fruit Shop", pos: new THREE.Vector3(sx - 2, 0, sz + 4.5), radius: 6 });
  }

  buildRiyaHouse() {
    const rx = 75;
    const rz = -36;
    this.makeBox(16, 4.2, 14, 0xd8cbbb, rx, 2.1, rz, { map: this.textures.plasterTex, collide: true });
    this.addGroundAmbientSkirt(rx, rz, 16, 14, 0.025, 0.42);
    this.makeBox(2.2, 3.0, 0.2, 0x4f3524, rx, 1.5, rz + 7.08, { map: this.textures.woodTex, collide: false });
    this.addRecessedWindow(rx - 4.4, 2.2, rz + 7.04, 2.2, 1.4, 0);
    this.addRecessedWindow(rx + 4.4, 2.2, rz + 7.04, 2.2, 1.4, 0);
    this.addACOutdoorUnit(rx + 6.4, 3.1, rz + 7.16, 0);
    this.makeBox(18.5, 0.4, 17, 0xbab4ab, rx - 0.5, 4.2, rz + 0.5, { map: this.textures.concreteTex, collide: false });

    this.makeBox(12, 3.6, 0.4, 0xe3d8cc, 77.5, 6.2, -43.2, { map: this.textures.plasterTex, collide: true });
    this.makeBox(0.4, 3.6, 12.2, 0xe3d8cc, 83.3, 6.2, -37.2, { map: this.textures.plasterTex, collide: true });
    this.makeBox(7.2, 3.6, 0.4, 0xe3d8cc, 79.8, 6.2, -31.2, { map: this.textures.plasterTex, collide: true });
    this.makeBox(0.4, 3.6, 7.6, 0xe3d8cc, 71.7, 6.2, -39.6, { map: this.textures.plasterTex, collide: true });
    this.makeBox(13, 0.4, 13, 0x625a52, 77.5, 8.2, -37.2, { map: this.textures.concreteTex, collide: false });
    this.addRooftopWaterTank(74.2, 8.4, -39.8, 0x1e4066);
    this.addACOutdoorUnit(79.6, 6.2, -30.86, 0);
    this.addRecessedWindow(79.8, 6.25, -30.96, 2.4, 1.35, 0);
    this.addCorrugatedAwning(rx, 4.18, rz + 7.9, 5.4, 2.0, 0x2d4861, 0.16, 0);
    this.rooftops.push({ minX: 71.0, maxX: 84.0, minZ: -43.7, maxZ: -30.7, topY: 8.4 });

    this.makeBox(2.6, 0.7, 3.6, 0x5c3e2b, 80.5, 4.75, -40.5, { collide: true });
    this.makeBox(2.4, 0.28, 3.4, 0xd9cfc4, 80.5, 5.15, -40.5, { collide: false });
    this.makeBox(1.8, 2.4, 1.2, 0x4b3324, 79.5, 5.6, -42.3, { collide: false });
    this.makeBox(1.8, 0.9, 1.0, 0x634832, 74.2, 4.85, -42.0, { collide: false });

    this.makeBox(0.3, 1.15, 4.0, 0x3b4046, 66.2, 4.95, -29.2, { collide: true });
    this.makeBox(0.3, 1.15, 8.8, 0x3b4046, 66.2, 4.95, -39.2, { collide: true });
    this.makeBox(17.5, 1.15, 0.3, 0x3b4046, 75.0, 4.95, -27.2, { collide: true });
    this.makeBox(6.2, 1.15, 0.3, 0x3b4046, 69.0, 4.95, -43.5, { collide: true });

    const stairRamp = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.36, 15.0), new THREE.MeshStandardMaterial({ color: 0x7c7e80, roughness: 0.85 }));
    stairRamp.position.set(64.5, 2.1, -27.2);
    stairRamp.rotation.x = Math.atan2(4.4, 14.0);
    stairRamp.castShadow = true;
    stairRamp.receiveShadow = true;
    this.scene.add(stairRamp);
    this.makeBox(3.2, 0.4, 3.0, 0x6f7276, 64.5, 0.2, -21.2, { collide: false });
    this.makeBox(3.2, 3.6, 2.2, 0x6f7276, 64.5, 1.8, -33.2, { collide: false });
    for (let i = 0; i < 14; i++) {
      this.makeBox(3.1, 0.32, 1.0, 0x8d9094, 64.5, 0.14 + i * 0.31, -20.4 - i * 1.0, { collide: false });
    }

    this.addSign('UPPER VILLA', 'COUPLE RESIDENCE • UPPER LOUNGE ACCESS', rx, 4.6, rz + 7.2, 6.2, 1.4, 0, '#1e2838');
    pushColoredBox(this._batches.solid, 6.4, 1.55, 0.10, 0x222933, rx, 4.6, rz + 7.13);
    this.zones.push({ id: 'riya_house', name: 'Upper Villa', pos: new THREE.Vector3(rx, 0, rz + 9), radius: 8 });
    this.zones.push({ id: 'riya_room', name: 'Upper Villa Lounge', pos: new THREE.Vector3(76.5, 4.4, -36.5), radius: 5.5 });
  }

  buildSchoolCampus() {
    this.schoolCampus = new SchoolCampus(this);
  }

  buildOyoAndPg() {
    const ox = -125;
    const oz = 95;
    this.makeBox(24, 11.5, 12, 0xd8d3cb, ox, 5.75, oz - 6, { map: this.textures.plasterTex, collide: true });
    this.addGroundAmbientSkirt(ox, oz - 6, 24, 12, 0.025, 0.58, 0xb56b52);
    this.makeBox(24.4, 1.6, 12.4, 0xa82828, ox, 10.8, oz - 6, { collide: false });
    this.addSign('OYO CHANDIL RESIDENCY', 'AC ROOMS & PG RENTALS • ₹600 / STAY', ox, 10.8, oz + 0.3, 14, 2.5, 0, '#8f1f1f');
    this.addRooftopWaterTank(ox - 7.5, 11.6, oz - 7.5, 0x16191e);
    this.addRooftopWaterTank(ox - 4.2, 11.6, oz - 7.5, 0x16191e);
    for (const fy of [4.2, 7.6]) {
      for (const wx of [ox - 7.8, ox - 2.8, ox + 2.8, ox + 7.8]) {
        this.addRecessedWindow(wx, fy + 1.1, oz + 0.04, 2.4, 1.35, 0);
        this.addACOutdoorUnit(wx + 1.1, fy - 0.1, oz + 0.16, 0);
      }
    }
    this.addShopShutter(ox - 7.5, 1.6, oz + 0.06, 3.6, 2.8, 0, 0x8d97a2);

    this.makeBox(0.5, 3.8, 12, 0xd4cdc2, ox - 10, 1.9, oz + 6, { map: this.textures.brickTex, collide: true });
    this.makeBox(0.5, 3.8, 12, 0xd4cdc2, ox + 10, 1.9, oz + 6, { map: this.textures.brickTex, collide: true });
    this.makeBox(8.2, 3.8, 0.5, 0xd4cdc2, ox - 5.9, 1.9, oz + 12, { map: this.textures.brickTex, collide: true });
    this.makeBox(8.2, 3.8, 0.5, 0xd4cdc2, ox + 5.9, 1.9, oz + 12, { map: this.textures.brickTex, collide: true });
    this.addGroundAmbientSkirt(ox, oz + 6, 20.6, 12.6, 0.025, 0);
    this.makeBox(21, 0.4, 12.8, 0x57524c, ox, 4.0, oz + 6, { map: this.textures.concreteTex, collide: false });
    this.addCorrugatedAwning(ox + 6.5, 3.2, oz + 13.8, 6.2, 2.4, 0x8f2424, 0.18, 0);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(19.5, 11.5), new THREE.MeshStandardMaterial({ color: 0x6b5645, roughness: 0.7 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(ox, 0.05, oz + 6);
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.makeBox(3.4, 0.65, 4.0, 0x4d3423, ox - 5.5, 0.35, oz + 3.2, { collide: true });
    this.makeBox(3.2, 0.3, 3.8, 0xe8e2d9, ox - 5.5, 0.75, oz + 3.2, { collide: false });
    this.makeBox(1.1, 0.8, 1.1, 0x5a3e2b, ox - 8.2, 0.4, oz + 2.0, { collide: false });
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.32, 0.36, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd296, emissive: 0xffaa44, emissiveIntensity: 1.4, roughness: 0.4 })
    );
    lampShade.position.set(ox - 8.2, 1.05, oz + 2.0);
    this.scene.add(lampShade);

    this.makeBox(3.8, 0.8, 1.4, 0x4e5861, ox + 5.5, 0.4, oz + 3.2, { collide: true });
    this.makeBox(2.2, 0.5, 1.2, 0x4a3322, ox + 5.5, 0.25, oz + 5.6, { collide: false });
    this.makeBox(3.4, 1.1, 1.2, 0x453124, ox + 6.5, 0.55, oz + 14.2, { collide: true });
    this.addSign('RECEPTION / PG DESK', 'PRESS [E] TO BOOK SUITE #104', ox + 6.5, 2.2, oz + 14.2, 4.5, 1.1, 0, '#222831');

    this.zones.push({ id: 'oyo_reception', name: 'OYO / PG Reception', pos: new THREE.Vector3(ox + 6.5, 0, oz + 16), radius: 5.5 });
    this.zones.push({ id: 'oyo_room', name: 'OYO Suite #104', pos: new THREE.Vector3(ox, 0, oz + 6), radius: 8 });
  }

  buildPoliceStation() {
    // Grand Chandil Police Headquarters Compound (X: 106..168, Z: 12..76) — clear of NH-32 (Z=0), Eastern Bypass (X=180), & SBI Plaza (Z>=85)
    const cx = 137;
    const cz = 44;

    // 1. Compound Asphalt Courtyard & Concrete Apron
    const yard = new THREE.Mesh(
      new THREE.PlaneGeometry(62, 64),
      new THREE.MeshStandardMaterial({ color: 0x353b42, roughness: 0.88 })
    );
    yard.rotation.x = -Math.PI / 2;
    yard.position.set(cx, 0.025, cz);
    yard.receiveShadow = true;
    yard.matrixAutoUpdate = false;
    yard.updateMatrix();
    this.scene.add(yard);

    // Painted Police Parking Bays (P1..P4) on West Courtyard (X: 110..124, Z: 20..40) + Driveway to NH-32
    const bayCanvas = document.createElement('canvas');
    bayCanvas.width = 512;
    bayCanvas.height = 512;
    const bCtx = bayCanvas.getContext('2d');
    bCtx.fillStyle = '#2d333a';
    bCtx.fillRect(0, 0, 512, 512);
    bCtx.strokeStyle = '#facc15';
    bCtx.lineWidth = 8;
    for (let i = 0; i < 4; i++) {
      const y = 30 + i * 118;
      bCtx.strokeRect(24, y, 464, 102);
      bCtx.fillStyle = '#facc15';
      bCtx.font = 'bold 34px sans-serif';
      bCtx.fillText(`POLICE BAY P${i + 1}`, 115, y + 62);
    }
    const bayTex = new THREE.CanvasTexture(bayCanvas);
    bayTex.colorSpace = THREE.SRGBColorSpace;
    bayTex.anisotropy = 4;
    const bayPad = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 24),
      new THREE.MeshStandardMaterial({ map: bayTex, roughness: 0.82 })
    );
    bayPad.rotation.x = -Math.PI / 2;
    bayPad.position.set(116, 0.04, 30);
    bayPad.receiveShadow = true;
    bayPad.matrixAutoUpdate = false;
    bayPad.updateMatrix();
    this.scene.add(bayPad);
    this.addSign('POLICE PARKING', 'OFFICIAL FLEET ONLY', 108.5, 2.2, 30, 5.2, 1.1, Math.PI / 2, '#1d2d44');

    // 2. Perimeter Compound Wall + Dark-Steel Jali Fencing + Open 12m Drive-Through Main Gate (X: 131..143, Z=12)
    const wallH = 2.1;
    const wallSegments = [
      [25, wallH, 0.55, 118.5, wallH * 0.5, 12],   // North-West wall (X: 106..131)
      [25, wallH, 0.55, 155.5, wallH * 0.5, 12],   // North-East wall (X: 143..168)
      [62, wallH, 0.55, 137, wallH * 0.5, 76],     // South rear wall
      [0.55, wallH, 64, 106, wallH * 0.5, 44],     // West wall
      [0.55, wallH, 64, 168, wallH * 0.5, 44],     // East wall
    ];
    for (const [w, h, d, wx, wy, wz] of wallSegments) {
      this.makeBox(w, h, d, 0xc7bba4, wx, wy, wz, { map: this.textures.plasterTex, collide: true });
      // Navy & red police trim band along top of wall
      this.makeBox(w + 0.06, 0.24, d + 0.06, 0x1b3052, wx, wallH - 0.12, wz, { collide: false });
    }

    // Procedural Jali / Wire-Mesh Fencing above Compound Walls
    const jaliCanvas = document.createElement('canvas');
    jaliCanvas.width = 64;
    jaliCanvas.height = 64;
    const jCtx = jaliCanvas.getContext('2d');
    jCtx.clearRect(0, 0, 64, 64);
    jCtx.strokeStyle = '#334155';
    jCtx.lineWidth = 4;
    for (let k = -64; k < 128; k += 16) {
      jCtx.beginPath(); jCtx.moveTo(k, 0); jCtx.lineTo(k + 64, 64); jCtx.stroke();
      jCtx.beginPath(); jCtx.moveTo(k + 64, 0); jCtx.lineTo(k, 64); jCtx.stroke();
    }
    const jaliTex = new THREE.CanvasTexture(jaliCanvas);
    jaliTex.wrapS = THREE.RepeatWrapping;
    jaliTex.wrapT = THREE.RepeatWrapping;
    jaliTex.anisotropy = 2;
    const jaliMat = new THREE.MeshStandardMaterial({
      map: jaliTex,
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.65,
      metalness: 0.5,
    });
    const addJaliStrip = (len, x, z, rotY) => {
      const t = jaliTex.clone();
      t.needsUpdate = true;
      t.repeat.set(Math.max(1, Math.round(len / 1.8)), 1);
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(len, 0.95),
        new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.65, metalness: 0.5 })
      );
      m.position.set(x, wallH + 0.48, z);
      m.rotation.y = rotY;
      m.castShadow = false;
      m.matrixAutoUpdate = false;
      m.updateMatrix();
      this.scene.add(m);
    };
    addJaliStrip(25, 118.5, 12, 0);
    addJaliStrip(25, 155.5, 12, 0);
    addJaliStrip(62, 137, 76, 0);
    addJaliStrip(64, 106, 44, Math.PI / 2);
    addJaliStrip(64, 168, 44, Math.PI / 2);

    // Main Entry Checkpoint Arch + Gatehouse Booth + Striped Bollards (X: 131..143, Z=12)
    this.makeBox(0.65, 5.4, 0.65, 0x1b3052, 131.0, 2.7, 12, { collide: true });
    this.makeBox(0.65, 5.4, 0.65, 0x1b3052, 143.0, 2.7, 12, { collide: true });
    this.makeBox(12.8, 0.9, 0.75, 0x1b3052, 137.0, 5.2, 12, { collide: false });
    this.addSign('CHANDIL POLICE HEADQUARTERS', 'JHARKHAND POLICE • 24x7 CONTROL ROOM', 137.0, 5.2, 11.55, 11.2, 1.3, Math.PI, '#122238');
    // Gatehouse Booth (West of gate driveway)
    this.makeBox(3.4, 2.8, 3.0, 0xd4cab8, 128.4, 1.4, 14.5, { map: this.textures.plasterTex, collide: true });
    this.makeBox(3.8, 0.25, 3.4, 0x1e3554, 128.4, 2.9, 14.5, { collide: false });
    this.addRecessedWindow(128.4, 1.65, 12.96, 1.8, 1.0, Math.PI);
    // Striped yellow-black bollards flanking driveway
    for (const bx of [131.4, 142.6]) {
      for (const bz of [10.4, 13.8]) {
        this.makeBox(0.26, 0.95, 0.26, 0xfacc15, bx, 0.475, bz, { collide: false });
        this.makeBox(0.28, 0.22, 0.28, 0x18181b, bx, 0.72, bz, { collide: false });
      }
    }

    // 3. Two Elevated Corner Guard Watchtowers (NW @ 108.5, 14.5 & NE @ 165.5, 14.5)
    for (const [tx, tz] of [[108.5, 14.5], [165.5, 14.5]]) {
      this.makeBox(3.4, 4.4, 3.4, 0x9aa3ad, tx, 2.2, tz, { map: this.textures.concreteTex, collide: true });
      this.makeBox(4.4, 0.35, 4.4, 0x46515c, tx, 4.55, tz, { collide: true }); // Guard deck floor y=4.725
      // Waist railings + 4 roof posts + canopy
      this.makeBox(4.3, 0.9, 0.14, 0x1e293b, tx, 5.15, tz - 2.1, { collide: false });
      this.makeBox(4.3, 0.9, 0.14, 0x1e293b, tx, 5.15, tz + 2.1, { collide: false });
      this.makeBox(0.14, 0.9, 4.3, 0x1e293b, tx - 2.1, 5.15, tz, { collide: false });
      this.makeBox(0.14, 0.9, 4.3, 0x1e293b, tx + 2.1, 5.15, tz, { collide: false });
      for (const [pxOff, pzOff] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]]) {
        this.makeBox(0.22, 2.4, 0.22, 0x334155, tx + pxOff, 5.9, tz + pzOff, { collide: false });
      }
      this.makeBox(4.8, 0.28, 4.8, 0x1e3554, tx, 7.15, tz, { collide: false });
    }

    // 4. Grand Two-Storey Main Police HQ Building (X: 124..152, Z: 48..66, centered at 138, 57)
    const hqX = 138;
    const hqZ = 57;
    this.makeBox(28, 9.6, 16, 0xd6cab6, hqX, 4.8, hqZ, { map: this.textures.plasterTex, collide: true });
    this.addGroundAmbientSkirt(hqX, hqZ, 28, 16, 0.025, 0.55, 0x1b3052);
    // Police Navy & Crimson Trim Bands (Ground & 1st Floor Belt)
    this.makeBox(28.25, 0.48, 16.25, 0x1b3052, hqX, 4.75, hqZ, { collide: false });
    this.makeBox(28.25, 0.24, 16.25, 0xb91c1c, hqX, 5.08, hqZ, { collide: false });
    // Rooftop Parapet Slab
    this.makeBox(29.0, 0.55, 17.0, 0x46515c, hqX, 9.88, hqZ, { map: this.textures.concreteTex, collide: false });
    // Covered Front Portico & Steps (North Face Z=48.9)
    this.makeBox(10.5, 0.42, 4.2, 0x8f98a3, hqX, 0.21, hqZ - 9.8, { map: this.textures.concreteTex, collide: false });
    this.makeBox(10.6, 0.48, 4.2, 0x1e3554, hqX, 4.45, hqZ - 9.8, { collide: false });
    for (const colX of [hqX - 4.6, hqX + 4.6]) {
      this.makeBox(0.55, 4.2, 0.55, 0xe2d9c8, colX, 2.2, hqZ - 11.4, { collide: true });
    }
    // Recessed Windows across Both Floors + AC Units + Water Tanks + Comms Tower
    for (const wx of [hqX - 10.5, hqX - 6.8, hqX + 6.8, hqX + 10.5]) {
      this.addRecessedWindow(wx, 2.4, hqZ - 8.04, 2.3, 1.4, Math.PI);
      this.addRecessedWindow(wx, 7.1, hqZ - 8.04, 2.3, 1.4, Math.PI);
    }
    for (const wx of [hqX - 8.0, hqX, hqX + 8.0]) {
      this.addRecessedWindow(wx, 7.1, hqZ + 8.04, 2.3, 1.4, 0);
    }
    this.addACOutdoorUnit(hqX - 10.5, 4.1, hqZ - 8.16, Math.PI);
    this.addACOutdoorUnit(hqX + 10.5, 4.1, hqZ - 8.16, Math.PI);
    this.addRooftopWaterTank(hqX - 9.0, 10.16, hqZ + 4.2, 0x181b20);
    this.addRooftopWaterTank(hqX - 6.8, 10.16, hqZ + 4.2, 0x181b20);
    // Radio / Comms Antenna Tower on East Rear Roof (well clear of courtyard helipad)
    this.makeBox(0.45, 7.2, 0.45, 0x64748b, hqX + 11.2, 13.7, hqZ + 5.2, { collide: false });
    this.makeBox(1.8, 0.14, 0.14, 0x94a3b8, hqX + 11.2, 15.8, hqZ + 5.2, { collide: false });
    const antennaBeacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2.2 })
    );
    antennaBeacon.position.set(hqX + 11.2, 17.45, hqZ + 5.2);
    antennaBeacon.matrixAutoUpdate = false;
    antennaBeacon.updateMatrix();
    this.scene.add(antennaBeacon);

    // Twin Flagpoles Flanking Portico (Indian Tricolor + Jharkhand Police Flag)
    for (const [fx, fCol] of [[hqX - 6.5, 0xf97316], [hqX + 6.5, 0x1d4ed8]]) {
      this.makeBox(0.14, 7.5, 0.14, 0xd1d5db, fx, 3.75, hqZ - 11.8, { collide: false });
      this.makeBox(1.8, 1.05, 0.06, fCol, fx + 0.95, 6.95, hqZ - 11.8, { collide: false });
      if (fCol === 0xf97316) {
        this.makeBox(1.8, 0.35, 0.07, 0xffffff, fx + 0.95, 6.95, hqZ - 11.8, { collide: false });
        this.makeBox(1.8, 0.35, 0.07, 0x15803d, fx + 0.95, 6.60, hqZ - 11.8, { collide: false });
      }
    }
    this.addSign('CHANDIL POLICE HEADQUARTERS', 'JHARKHAND POLICE • CONTROL ROOM', hqX, 8.75, hqZ - 8.15, 16, 2.2, Math.PI, '#122238');

    // 5. Walkable & Distance-Culled Jail / Lock-Up Wing (X: 109..124, Z: 44..66, Open North Doorway at Z=44, X: 114..119)
    const jX = 116.5;
    const jZ = 55;
    // Outer Jail Shell (with open 5m doorway on North face X: 114..119)
    this.makeBox(15, 0.45, 22, 0x46515c, jX, 4.95, jZ, { map: this.textures.concreteTex, collide: false }); // Roof
    this.makeBox(5.0, 4.8, 0.5, 0xc7bba4, 111.5, 2.4, 44, { map: this.textures.plasterTex, collide: true }); // N-W wall
    this.makeBox(5.0, 4.8, 0.5, 0xc7bba4, 121.5, 2.4, 44, { map: this.textures.plasterTex, collide: true }); // N-E wall
    this.makeBox(5.2, 1.4, 0.5, 0x1b3052, 116.5, 4.1, 44, { collide: false }); // Doorway lintel
    this.makeBox(15, 4.8, 0.5, 0xc7bba4, jX, 2.4, 66, { map: this.textures.plasterTex, collide: true });   // South wall
    this.makeBox(0.5, 4.8, 22, 0xc7bba4, 109, 2.4, jZ, { map: this.textures.plasterTex, collide: true });   // West wall
    this.makeBox(0.5, 4.8, 22, 0xc7bba4, 124, 2.4, jZ, { map: this.textures.plasterTex, collide: true });   // East wall
    this.addSign('LOCK-UP / JAIL', 'AUTHORIZED PERSONNEL ONLY', jX, 4.15, 43.65, 5.2, 1.1, Math.PI, '#450a0a');

    // Distance-Culled Jail Interior Group (Iron-Barred Cells, Benches, FIR Desk, Prisoner Silhouettes)
    this._policeJailInteriorGrp = new THREE.Group();
    const cellFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(14.4, 21.4),
      new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 })
    );
    cellFloor.rotation.x = -Math.PI / 2;
    cellFloor.position.set(jX, 0.05, jZ);
    this._policeJailInteriorGrp.add(cellFloor);

    const barMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.32 });
    const barGeo = new THREE.CylinderGeometry(0.032, 0.032, 3.6, 6);
    const barCoords = [];
    // Front iron-bar grille along X = 114.2 from Z = 48.5 to 65.0 (3 Lock-Up Cells)
    for (let bz = 48.6; bz <= 65.0; bz += 0.34) {
      barCoords.push([114.2, 1.8, bz]);
    }
    // Cell divider walls & concrete benches
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
    for (const divZ of [54.0, 59.5]) {
      const div = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.6, 0.22), concreteMat);
      div.position.set(111.7, 1.8, divZ);
      this._policeJailInteriorGrp.add(div);
    }
    for (const cellCenterZ of [51.2, 56.7, 62.2]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.52, 3.2), concreteMat);
      bench.position.set(110.2, 0.26, cellCenterZ);
      this._policeJailInteriorGrp.add(bench);
    }
    // Instanced iron bars (1 draw call for all cell bars!)
    const barInst = new THREE.InstancedMesh(barGeo, barMat, barCoords.length);
    const dummy = new THREE.Object3D();
    for (let bi = 0; bi < barCoords.length; bi++) {
      dummy.position.set(barCoords[bi][0], barCoords[bi][1], barCoords[bi][2]);
      dummy.updateMatrix();
      barInst.setMatrixAt(bi, dummy.matrix);
    }
    barInst.instanceMatrix.needsUpdate = true;
    barInst.castShadow = false;
    this._policeJailInteriorGrp.add(barInst);

    // FIR / Reception Desk + Evidence Rack on East side of Lock-Up Hall
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 });
    const firDesk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.88, 3.2), deskMat);
    firDesk.position.set(121.6, 0.44, 51.0);
    const evRack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.2, 3.0), barMat);
    evRack.position.set(122.4, 1.1, 58.0);
    this._policeJailInteriorGrp.add(firDesk, evRack);

    // Warm Emissive Ceiling Strips (NO shadow lights)
    const stripMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 1.5 });
    for (const sz of [49, 56, 63]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.22), stripMat);
      strip.position.set(jX, 4.65, sz);
      this._policeJailInteriorGrp.add(strip);
    }

    // 2 Lightweight Seated/Standing Prisoner Silhouettes inside Cells 1 & 2
    const prisClothMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 });
    const prisSkinMat = new THREE.MeshStandardMaterial({ color: 0xb9835b, roughness: 0.7 });
    for (const [pxP, pzP] of [[111.0, 51.2], [111.0, 62.2]]) {
      const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.22), prisClothMat);
      pTorso.position.set(pxP, 0.82, pzP);
      const pHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), prisSkinMat);
      pHead.position.set(pxP, 1.24, pzP);
      this._policeJailInteriorGrp.add(pTorso, pHead);
    }
    this.scene.add(this._policeJailInteriorGrp);

    // 6. Courtyard Police Helipad (X=156, Z=30) + Windsock Pole
    this.buildHelipad(156, 30, 'POLICE HQ HELIPAD');
    this.makeBox(0.12, 4.2, 0.12, 0xcbd5e1, 165.0, 2.1, 39.5, { collide: false });
    this.makeBox(1.1, 0.34, 0.34, 0xf97316, 165.5, 4.0, 39.5, { collide: false });

    this.zones.push({ id: 'police_station', name: 'Chandil Police HQ', pos: new THREE.Vector3(137, 0, 28), radius: 16 });
  }

  buildPetrolPump() {
    const fx = -152;
    const fz = -28;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.85 }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(fx, 0.04, fz);
    pad.receiveShadow = true;
    this.scene.add(pad);

    this.makeBox(16, 0.7, 9, 0xd45b28, fx, 4.6, fz + 1.5, { collide: false });
    this.makeBox(16.2, 0.22, 9.2, 0x1e3554, fx, 5.05, fz + 1.5, { collide: false });
    this.addSign('CHANDIL FUEL STATION', '24x7 PETROL & DIESEL', fx, 4.6, fz + 6.1, 8.5, 1.5, 0, '#182840');
    for (const px of [fx - 6, fx + 6]) this.makeBox(0.55, 4.4, 0.55, 0xd8dce0, px, 2.2, fz + 1.5, { collide: true });
    for (const px of [fx - 2.5, fx + 2.5]) this.makeBox(1.1, 1.5, 0.7, 0xd9483b, px, 0.75, fz + 1.5, { collide: true });
    this.makeBox(12, 3.6, 5, 0xcfcfc8, fx, 1.8, fz - 6.2, { collide: true });
    this.zones.push({ id: 'petrol_pump', name: 'Chandil Petrol Pump', pos: new THREE.Vector3(fx, 0, fz + 5), radius: 8 });
  }

  buildSquadHouses() {
    this.playerHouses = [
      {
        slot: 0,
        defaultTitle: 'WEST VILLA',
        name: 'West Villa & Market',
        color: '#f59e0b',
        spawn: new THREE.Vector3(-56.0, 0, -10.8),
        yaw: 1.48,
        housePos: new THREE.Vector3(-62.0, 0, -22.0),
      },
      {
        slot: 1,
        defaultTitle: 'UPPER VILLA',
        name: 'Upper Lounge Villa',
        color: '#ec4899',
        spawn: new THREE.Vector3(74.5, 0, -21.5),
        yaw: Math.PI,
        housePos: new THREE.Vector3(74.5, 0, -32.0),
      },
    ];

    const specs = [
      {
        slot: 2,
        defaultTitle: 'LAKEVIEW COTTAGE',
        name: 'Lakeview Cottage (P3)',
        color: '#38bdf8',
        hx: -118,
        hz: -52,
        sx: -118,
        sz: -45.5,
        yaw: 0,
        wallHex: 0xe6ded2,
        roofHex: 0x1e5c78,
        accentHex: 0x38bdf8,
        faceDir: 1, // front faces +Z
      },
      {
        slot: 3,
        defaultTitle: 'GREENVIEW BUNGALOW',
        name: 'Greenview Bungalow (P4)',
        color: '#22c55e',
        hx: 0,
        hz: 294,
        sx: 0,
        sz: 286.5,
        yaw: Math.PI,
        wallHex: 0xe8e1d5,
        roofHex: 0x1d5e3a,
        accentHex: 0x22c55e,
        faceDir: -1, // front faces -Z toward South Town Blvd
      },
      {
        slot: 4,
        defaultTitle: 'BYPASS CORNER HOUSE',
        name: 'Bypass Corner House (P5)',
        color: '#a855f7',
        hx: 148,
        hz: -64,
        sx: 148,
        sz: -56.5,
        yaw: 0,
        wallHex: 0xebe5dc,
        roofHex: 0x4c2868,
        accentHex: 0xa855f7,
        faceDir: 1, // front faces +Z
      },
    ];

    for (const h of specs) {
      // Concrete foundation pad & grounded main house shell (reusing shared plaster & corrugated textures!)
      this.makeBox(13.2, 0.24, 11.2, 0x9aa0a6, h.hx, 0.12, h.hz, { map: this.textures.concreteTex, collide: false });
      this.makeBox(11.4, 4.4, 9.2, h.wallHex, h.hx, 2.44, h.hz, { map: this.textures.plasterTex, collide: true });
      this.addGroundAmbientSkirt(h.hx, h.hz, 11.4, 9.2, 0.24, 0.45, h.roofHex);
      // Sloped/overhanging corrugated roof + accent trim + rooftop tank
      this.makeBox(12.4, 0.42, 10.2, h.roofHex, h.hx, 4.85, h.hz, { map: this.textures.corrugatedTex, collide: false });
      this.makeBox(12.6, 0.14, 10.4, h.accentHex, h.hx, 4.60, h.hz, { collide: false });
      this.addRooftopWaterTank(h.hx - 3.4, 5.06, h.hz - 2.2 * h.faceDir, 0x181b20);

      // Front Porch Canopy, Pillars & Recessed Doorway
      const frontZ = h.hz + h.faceDir * 4.6;
      this.makeBox(4.4, 0.20, 2.4, h.roofHex, h.hx, 3.2, frontZ + h.faceDir * 1.1, { collide: false });
      for (const px of [-1.9, 1.9]) {
        this.makeBox(0.28, 3.0, 0.28, 0xe8e2d8, h.hx + px, 1.65, frontZ + h.faceDir * 2.0, { collide: true });
      }
      this.makeBox(1.5, 2.35, 0.18, 0x4a3121, h.hx, 1.42, frontZ + h.faceDir * 0.04, { collide: false });
      for (const wx of [-3.4, 3.4]) {
        this.addRecessedWindow(h.hx + wx, 2.3, frontZ + h.faceDir * 0.02, 2.1, 1.25, h.faceDir > 0 ? 0 : Math.PI);
      }

      // Dynamic Player Nameplate Sign above Porch
      const signTex = createSignTexture(h.defaultTitle, '#141a24', h.color, `PLAYER ${h.slot + 1} RESIDENCE`);
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
      const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.05), signMat);
      signMesh.position.set(h.hx, 3.85, frontZ + h.faceDir * 0.15);
      signMesh.rotation.y = h.faceDir > 0 ? 0 : Math.PI;
      this.scene.add(signMesh);

      this.zones.push({ id: `house_slot_${h.slot}`, name: h.name, pos: new THREE.Vector3(h.sx, 0, h.sz), radius: 8 });
      this.playerHouses.push({
        slot: h.slot,
        defaultTitle: h.defaultTitle,
        name: h.name,
        color: h.color,
        spawn: new THREE.Vector3(h.sx, 0, h.sz),
        yaw: h.yaw,
        housePos: new THREE.Vector3(h.hx, 0, h.hz),
        signMat,
      });
    }
  }

  setHouseOwnerName(slot, playerName) {
    const h = this.playerHouses?.find((item) => item.slot === slot);
    if (!h || !h.signMat) return;
    const label = playerName ? `${String(playerName).toUpperCase().slice(0, 14)}'S HOUSE` : h.defaultTitle;
    if (h._lastLabel === label) return;
    h._lastLabel = label;
    const oldMap = h.signMat.map;
    h.signMat.map = createSignTexture(label, '#141a24', h.color, `${h.defaultTitle} • P${slot + 1}`);
    h.signMat.needsUpdate = true;
    if (oldMap && oldMap.dispose) oldMap.dispose();
  }

  buildHelipad(hx, hz, label) {
    const hpad = new THREE.Mesh(
      new THREE.CylinderGeometry(10, 10.2, 0.08, 24),
      new THREE.MeshStandardMaterial({
        map: this.textures.concreteTex,
        normalMap: this.textures.concreteNormalTex,
        roughnessMap: this.textures.concreteRoughnessTex,
        color: 0x3b4047,
        roughness: 0.86,
      })
    );
    hpad.position.set(hx, 0.04, hz);
    hpad.receiveShadow = true;
    this.scene.add(hpad);
    pushStaticUVGeo(this._batches.heliRing, new THREE.RingGeometry(8.1, 8.6, 28), 1, 1, hx, 0.09, hz, -Math.PI / 2, 0, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      pushStaticUVGeo(this._batches.heliBulb, new THREE.CylinderGeometry(0.14, 0.16, 0.10, 8), 1, 1, hx + Math.cos(a) * 9.3, 0.11, hz + Math.sin(a) * 9.3);
    }
    this.makeBox(1.15, 0.024, 7.2, 0xf2f4f7, hx - 2.15, 0.088, hz, { roughness: 0.72, collide: false });
    this.makeBox(1.15, 0.024, 7.2, 0xf2f4f7, hx + 2.15, 0.088, hz, { roughness: 0.72, collide: false });
    this.makeBox(4.4, 0.024, 1.15, 0xf2f4f7, hx, 0.088, hz, { roughness: 0.72, collide: false });
    this.addSign(label, 'HELIPAD ZONE', hx, 1.6, hz - 11.2, 6, 1.3, 0, '#1a232e');
  }

  addAirportLoungeSeat(x, z, rotY = 0) {
    const rotPts = (lx, lz) => [x + lx * Math.cos(rotY) + lz * Math.sin(rotY), z - lx * Math.sin(rotY) + lz * Math.cos(rotY)];
    const [bx, bz] = rotPts(0, 0);
    const [bkx, bkz] = rotPts(0, -0.26);
    this.makeBox(3.1, 0.08, 0.56, 0x262d36, bx, 0.30, bz, { rotY, collide: false });
    this.makeBox(3.2, 0.12, 0.54, 0x1e4c82, bx, 0.44, bz, { rotY, collide: false });
    this.makeBox(3.2, 0.46, 0.10, 0x1e4c82, bkx, 0.72, bkz, { rotY, collide: false });
    for (const ax of [-1.45, -0.48, 0.48, 1.45]) {
      const [px, pz] = rotPts(ax, 0);
      this.makeBox(0.06, 0.24, 0.50, 0xc8d0d8, px, 0.56, pz, { rotY, collide: false });
    }
    const wideX = Math.abs(Math.cos(rotY)) > 0.5;
    this.addCollider(x, z, wideX ? 3.2 : 0.75, wideX ? 0.75 : 3.2, 0.0, 1.2, 'station_bench');
    this.airportSeatSpots.push({ x, y: 0.50, z, yaw: rotY, label: 'Sit in Airport Departure Lounge', isStationBench: true });
  }

  getNearestAirportSeat(pos) {
    let best = null;
    let bestDist = 2.4;
    for (let i = 0; i < this.airportSeatSpots.length; i++) {
      const s = this.airportSeatSpots[i];
      if (Math.abs(pos.y - s.y) > 1.4) continue;
      const d = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  _buildSingleNationalAirport(cfg) {
    const apGroup = new THREE.Group();
    apGroup.visible = false;
    this.scene.add(apGroup);
    if (cfg.runwayX < 0) this._westAirportGroup = apGroup;
    else this._eastAirportGroup = apGroup;
    this._activeBuildGroup = apGroup;
    const s = cfg.airsideSign;
    const tx = cfg.termCenterX;
    const rx = cfg.runwayX;
    const zMid = 54;
    const wallMatColor = 0xdbe0e6;
    const steelBlue = 0x162b44;
    const trimGold = 0xd6a44e;
    const mullionHex = 0x262f3a;
    if (!this._airportGlassMat) {
      this._airportGlassMat = new THREE.MeshStandardMaterial({
        color: 0x245e86,
        roughness: 0.04,
        metalness: 0.28,
        envMapIntensity: 2.15,
        transparent: true,
        opacity: 0.42,
      });
    }
    const glassMat = this._airportGlassMat;
    // GPU Parallax Interior Depth Mapping Material for Upper Terminal Concourse Curtain Glazing (early-Z opaque for high FPS + zero sky/building bleed)
    if (!this._airportInteriorGlassMat) {
      this._airportInteriorGlassMat = new THREE.MeshStandardMaterial({
        color: 0x0e2033,
        roughness: 0.04,
        metalness: 0.28,
        envMapIntensity: 2.2,
        transparent: false,
      });
      this._airportInteriorGlassMat.customProgramCacheKey = () => 'chandil-airport-glass';
      this._airportInteriorGlassMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vTermWorldPos;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTermWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vTermWorldPos;')
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
          {
            vec3 rDir = normalize(vTermWorldPos - cameraPosition);
            vec3 rOrigin = vTermWorldPos;
            vec3 cellSz = vec3(10.0, 4.4, 11.0);
            vec3 relPos = mod(rOrigin + vec3(500.0), cellSz) / cellSz;
            vec3 sDir = vec3(rDir.x >= 0.0 ? 1.0 : -1.0, rDir.y >= 0.0 ? 1.0 : -1.0, rDir.z >= 0.0 ? 1.0 : -1.0);
            vec3 boxDist = ((sDir * 0.5 + 0.5) - relPos) * cellSz / (rDir + sDir * 0.0005);
            boxDist = max(boxDist, vec3(0.001));
            float tHit = min(boxDist.x, min(boxDist.y, boxDist.z));
            vec3 hitPos = fract((rOrigin + rDir * min(tHit, 16.0) + vec3(500.0)) / cellSz);
            vec3 roomGlow = vec3(0.05, 0.09, 0.14);
            // Illuminated coffered concourse ceiling + LED light strips
            if (boxDist.y <= boxDist.x && boxDist.y <= boxDist.z && rDir.y > 0.0) {
              float ledStrip = smoothstep(0.14, 0.04, abs(fract(hitPos.x * 2.0) - 0.5))
                             * smoothstep(0.45, 0.25, abs(hitPos.z - 0.5));
              roomGlow = mix(vec3(0.16, 0.22, 0.30), vec3(1.0, 0.94, 0.80) * 1.45, ledStrip);
            } else if (boxDist.y <= boxDist.x && boxDist.y <= boxDist.z) {
              // Polished terrazzo floor bounce
              float floorTile = step(0.08, fract(hitPos.x * 4.0)) * step(0.08, fract(hitPos.z * 4.0));
              roomGlow = vec3(0.10, 0.15, 0.21) * (0.75 + 0.25 * floorTile);
            } else {
              // Back terminal wall with warm gate arch + cyan Departure FIDS boards + mezzanine silhouette
              float isFloorBand = step(hitPos.y, 0.18);
              float wallU = boxDist.x < boxDist.z ? hitPos.z : hitPos.x;
              float fidsMask = smoothstep(0.10, 0.02, abs(hitPos.y - 0.62))
                             * smoothstep(0.28, 0.18, abs(fract(wallU * 2.0) - 0.5));
              float wallShade = 0.55 + 0.45 * smoothstep(0.0, 0.8, hitPos.y);
              vec3 concWall = mix(vec3(0.11, 0.17, 0.25), vec3(0.24, 0.32, 0.42), wallShade);
              concWall = mix(concWall, vec3(0.06, 0.08, 0.12), isFloorBand);
              concWall = mix(concWall, vec3(0.18, 0.84, 1.0) * 1.35, fidsMask);
              roomGlow = concWall;
            }
            float depthAtten = exp(-min(tHit, 16.0) * 0.085);
            vec3 viewDirW = normalize(cameraPosition - vTermWorldPos);
            float glassFresnel = 0.15 + 0.65 * pow(1.0 - max(0.0, abs(viewDirW.x)), 3.0);
            totalEmissiveRadiance += roomGlow * depthAtten * (1.0 - glassFresnel * 0.55);
          }`
          );
      };
    }
    const interiorDepthGlassMat = this._airportInteriorGlassMat;
    if (!this._airportMullionMat) {
      this._airportMullionMat = new THREE.MeshStandardMaterial({
        color: mullionHex,
        metalness: 0.78,
        roughness: 0.24,
      });
    }
    const mullionMat = this._airportMullionMat;

    // 1. Large-Scale Blended Concrete Apron + Weathered Touchdown Runway + Crisp Yellow Taxi Lines + Blast Pads
    const rwyMinZ = cfg.rwyMinZ ?? -68;
    const rwyMaxZ = cfg.rwyMaxZ ?? 248;
    const rwyLen = rwyMaxZ - rwyMinZ;
    const rwyCenterZ = (rwyMinZ + rwyMaxZ) * 0.5;
    const apronCx = tx + s * 46;
    const apronLen = Math.max(310, rwyLen + 12);
    const apRepY = Math.max(8, Math.round(apronLen / 26));
    if (!this._airportApronMat) {
      this._airportApronMat = new THREE.MeshStandardMaterial({
        map: this.textures.airportApronTex || this.textures.concreteTex,
        normalMap: this.textures.airportApronNormalTex || this.textures.concreteNormalTex,
        normalScale: new THREE.Vector2(0.45, 0.45),
        roughnessMap: this.textures.airportApronRoughnessTex || this.textures.concreteRoughnessTex,
        color: 0xffffff,
        roughness: 0.90,
        metalness: 0.04,
      });
    }
    const apronGeo = new THREE.PlaneGeometry(58, apronLen);
    const apUv = apronGeo.attributes.uv;
    if (apUv) {
      for (let i = 0; i < apUv.count; i++) apUv.setXY(i, apUv.getX(i) * 3, apUv.getY(i) * apRepY);
      apUv.needsUpdate = true;
    }
    const apron = new THREE.Mesh(apronGeo, this._airportApronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(apronCx, 0.035, rwyCenterZ);
    apron.receiveShadow = true;
    this.scene.add(apron);

    this.makeBox(cfg.linkW, 0.04, 144, 0x2c3037, cfg.linkX, 0.02, zMid, { collide: false });

    const rwyRepY = Math.max(6, Math.round(rwyLen / 46));
    if (!this._airportRunwayMat) {
      this._airportRunwayMat = new THREE.MeshStandardMaterial({
        map: this.textures.runwayTex,
        normalMap: this.textures.runwayNormalTex,
        roughnessMap: this.textures.runwayRoughnessTex,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.06,
      });
    }
    const runwayGeo = new THREE.PlaneGeometry(42, rwyLen + 16);
    const rwUv = runwayGeo.attributes.uv;
    if (rwUv) {
      for (let i = 0; i < rwUv.count; i++) rwUv.setXY(i, rwUv.getX(i), rwUv.getY(i) * rwyRepY);
      rwUv.needsUpdate = true;
    }
    const runway = new THREE.Mesh(runwayGeo, this._airportRunwayMat);
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(rx, 0.045, rwyCenterZ);
    runway.receiveShadow = true;
    this.scene.add(runway);

    // Centerline Dash + Threshold Piano Keys + Runway Numbers (18L/36R & 18R/36L) + Aiming Point Blocks + Blast Chevrons!
    const rwyPaintMat = new THREE.MeshStandardMaterial({
      color: 0xeef2f6,
      normalMap: this.textures.runwayNormalTex,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: this.textures.runwayRoughnessTex,
      roughness: 0.50,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const rwyPaintOpts = { collide: false, material: rwyPaintMat };
    for (let z = rwyMinZ + 38; z <= rwyMaxZ - 38; z += 16) {
      this.makeBox(0.95, 0.05, 8.5, 0xe8ecf0, rx, 0.062, z, rwyPaintOpts);
    }
    for (const thrZ of [rwyMinZ + 9, rwyMaxZ - 9]) {
      for (let ex = rx - 15.5; ex <= rx + 15.5; ex += 4.4) {
        this.makeBox(1.55, 0.05, 10.5, 0xe8ecf0, ex, 0.062, thrZ, rwyPaintOpts);
      }
    }
    // Crisp Stenciled Threshold Runway Numbers (`18R`/`36L` at West, `18L`/`36R` at East)
    const addRwyStencil = (textStr, pz, rotY) => {
      if (typeof document === 'undefined') return;
      const sc = document.createElement('canvas');
      sc.width = 256;
      sc.height = 256;
      const sctx = sc.getContext('2d');
      sctx.clearRect(0, 0, 256, 256);
      sctx.fillStyle = 'rgba(242, 246, 250, 0.92)';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.font = 'bold 124px "Segoe UI", Arial, sans-serif';
      sctx.fillText(textStr, 128, 128, 240);
      const sTex = new THREE.CanvasTexture(sc);
      sTex.colorSpace = THREE.SRGBColorSpace;
      sTex.anisotropy = 4;
      const plate = new THREE.Mesh(
        new THREE.PlaneGeometry(11.5, 9.5),
        new THREE.MeshStandardMaterial({ map: sTex, transparent: true, roughness: 0.56, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
      );
      plate.rotation.x = -Math.PI / 2;
      plate.rotation.z = rotY;
      plate.position.set(rx, 0.092, pz);
      (this._activeBuildGroup || this.scene).add(plate);
    };
    addRwyStencil(s > 0 ? '18L' : '18R', rwyMinZ + 22, Math.PI);
    addRwyStencil(s > 0 ? '36R' : '36L', rwyMaxZ - 22, 0);
    // Blast-Pad Yellow Chevrons at Runway Overruns
    if (!this._chevMat) this._chevMat = new THREE.MeshStandardMaterial({ color: 0xf2b718, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    for (const [bz, dir] of [[rwyMinZ - 5.5, 1], [rwyMaxZ + 5.5, -1]]) {
      for (const sx of [-1, 1]) {
        this.makeBox(10.5, 0.05, 0.95, 0xf2b718, rx + sx * 4.4, 0.062, bz, {
          rotY: sx * dir * 0.62,
          collide: false,
          material: this._chevMat,
        });
      }
    }
    for (const aimZ of [rwyMinZ + 46, rwyMaxZ - 46]) {
      this.makeBox(4.2, 0.052, 18.0, 0xf2f4f7, rx - 9.2, 0.062, aimZ, rwyPaintOpts);
      this.makeBox(4.2, 0.052, 18.0, 0xf2f4f7, rx + 9.2, 0.062, aimZ, rwyPaintOpts);
    }
    for (const tdZ of [rwyMinZ + 32, rwyMinZ + 68, rwyMaxZ - 32, rwyMaxZ - 68]) {
      this.makeBox(2.0, 0.05, 8.5, 0xe8ecf0, rx - 7.5, 0.062, tdZ, rwyPaintOpts);
      this.makeBox(2.0, 0.05, 8.5, 0xe8ecf0, rx + 7.5, 0.062, tdZ, rwyPaintOpts);
    }
    this.makeBox(0.45, 0.05, rwyLen - 16, 0xf2b718, rx - s * 19.5, 0.05, rwyCenterZ, { collide: false });
    this.makeBox(0.45, 0.05, rwyLen - 16, 0xf2b718, rx + s * 19.5, 0.05, rwyCenterZ, { collide: false });
    const taxiX = cfg.taxiX;
    this.makeBox(0.50, 0.045, rwyLen - 20, 0xf2b718, taxiX, 0.048, rwyCenterZ, { collide: false });
    for (const tz of [rwyMinZ + 18, rwyMaxZ - 18]) {
      this.makeBox(Math.abs(rx - taxiX), 0.045, 0.65, 0xf2b718, (rx + taxiX) / 2, 0.048, tz, { collide: false });
      this.makeBox(0.65, 0.048, 8.0, 0xd9483b, taxiX + s * 8.5, 0.049, tz, { collide: false }); // Runway Hold-Short Bar
    }
    for (const gz of [10, 54, 98]) {
      const gateApronX = tx + s * 22;
      this.makeBox(Math.abs(taxiX - gateApronX), 0.046, 0.52, 0xf2b718, (taxiX + gateApronX) * 0.5, 0.048, gz, { collide: false });
      this.makeBox(0.65, 0.048, 5.8, 0xd9483b, tx + s * 22.5, 0.049, gz, { collide: false });
      // Aircraft parking stand lead-in yellow cross stop-bar + safety wingtip boundary box!
      const stopX = tx + s * 26.5;
      this.makeBox(0.45, 0.048, 4.6, 0xf2b718, stopX, 0.049, gz, { collide: false });
      this.makeBox(0.32, 0.046, 22.0, 0xc92a2a, stopX + s * 10.5, 0.047, gz, { collide: false });
    }

    // Single InstancedMesh: Bright Emissive Runway Edge Lights + Blue Taxiway Lights + Centerline Flush Lamps + PAPI 4-Light Glide Boxes + Threshold & Approach Lamps!
    const lightPts = [];
    for (let z = rwyMinZ + 4; z <= rwyMaxZ - 4; z += 18) {
      lightPts.push([rx - 20.2, z, 0xfff0c2]);
      lightPts.push([rx + 20.2, z, 0xfff0c2]);
      lightPts.push([taxiX - s * 4.5, z, 0x2f8cff]);
      lightPts.push([taxiX + s * 4.5, z, 0x2f8cff]);
      lightPts.push([taxiX, z, 0x22e580]);
    }
    for (let ex = rx - 15; ex <= rx + 15; ex += 5.5) {
      lightPts.push([ex, rwyMinZ - 2, 0x22ff66]);
      lightPts.push([ex, rwyMaxZ + 2, 0xff2b2b]);
    }
    // South ALS Lead-In Centerline Bar Array (gives real cockpit runway alignment view on final descent!)
    for (let az = rwyMaxZ + 12; az <= rwyMaxZ + (cfg.rwyMaxZ > 300 ? 72 : 36); az += 12) {
      lightPts.push([rx, az, 0xffffff]);
      lightPts.push([rx - 4.2, az, 0xfff0c2]);
      lightPts.push([rx + 4.2, az, 0xfff0c2]);
    }
    // 4-Box PAPI Approach Bar near South Aiming Point
    for (let k = 0; k < 4; k++) {
      lightPts.push([rx - s * (23 + k * 2.2), rwyMaxZ - 44, k < 2 ? 0xff2b2b : 0xffffff]);
    }
    const rLightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.15 });
    rLightMat.customProgramCacheKey = () => 'chandil-rwy-inst-light';
    rLightMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance += diffuseColor.rgb * 3.65;\n#endif'
      );
    };
    const rLightGeo = new THREE.SphereGeometry(0.11, 5, 4);
    const rBaseGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.06, 6);
    const rLightInst = new THREE.InstancedMesh(rLightGeo, rLightMat, lightPts.length);
    const rBaseInst = new THREE.InstancedMesh(rBaseGeo, mullionMat, lightPts.length);
    rLightInst.receiveShadow = false;
    rBaseInst.receiveShadow = false;
    const dummy = new THREE.Object3D();
    const lc = new THREE.Color();
    lightPts.forEach(([lx, lz, hex], idx) => {
      dummy.position.set(lx, 0.18, lz);
      dummy.updateMatrix();
      rLightInst.setMatrixAt(idx, dummy.matrix);
      rLightInst.setColorAt(idx, lc.setHex(hex));
      dummy.position.set(lx, 0.06, lz);
      dummy.updateMatrix();
      rBaseInst.setMatrixAt(idx, dummy.matrix);
    });
    if (rLightInst.instanceColor) rLightInst.instanceColor.needsUpdate = true;
    rLightInst.computeBoundingBox();
    rLightInst.computeBoundingSphere();
    rBaseInst.computeBoundingBox();
    rBaseInst.computeBoundingSphere();
    apGroup.add(rBaseInst, rLightInst);

    // 2. GRAND CANTILEVERED WALK-INSIDE TERMINAL (Terrazzo Grid + Skylight Truss Roof + Glass Mullions!)
    this.makeBox(40, 0.08, 116, 0xffffff, tx, 0.04, zMid, { map: this.textures.terrazzoTex, collide: false });
    this.makeBox(46, 0.45, 124, steelBlue, tx, 9.15, zMid, { collide: false });
    this.makeBox(16, 0.85, 112, 0x254b72, tx, 9.65, zMid, { collide: false }); // Raised luminous skylight spine
    this.makeBox(46.6, 0.22, 124.6, trimGold, tx, 9.42, zMid, { collide: false });
    // Cantilevered Steel Roof Overhang Trusses
    for (let rtz = 0; rtz <= 108; rtz += 18) {
      this.makeBox(48, 0.24, 0.28, 0x3b4856, tx, 8.82, rtz, { collide: false });
    }
    this.canopyZones.push({ minX: tx - 21, maxX: tx + 21, minZ: -6, maxZ: 114, ceilY: 8.55 });

    const curbX = tx - s * 19.8;
    const airX = tx + s * 19.8;
    for (const pz of [-4, 18, 36, 72, 90, 112]) {
      this.makeBox(0.68, 8.9, 0.68, mullionHex, curbX, 4.45, pz, { collide: true });
      this.makeBox(0.68, 8.9, 0.68, mullionHex, airX, 4.45, pz, { collide: true });
    }
    // Curtain-wall aluminum structural columns, multi-tier glazed mullions & GPU Interior-Depth-Mapped upper concourse curtain walls!
    for (const wz of [7, 27, 81, 101]) {
      pushStaticUVGeo(this._batches.airportGlass, new THREE.BoxGeometry(0.30, 3.8, 14), 1, 1, curbX, 1.9, wz);
      this.makeBox(0.32, 4.9, 14, 0x1d4a6e, curbX, 6.45, wz, { collide: false, material: interiorDepthGlassMat });
      this.makeBox(0.42, 0.18, 14, mullionHex, curbX, 3.85, wz, { collide: false, material: mullionMat });
      this.makeBox(0.40, 0.14, 14, mullionHex, curbX, 6.45, wz, { collide: false, material: mullionMat });
      this.makeBox(0.34, 8.8, 0.16, mullionHex, curbX, 4.4, wz - 3.5, { collide: false, material: mullionMat });
      this.makeBox(0.34, 8.8, 0.16, mullionHex, curbX, 4.4, wz + 3.5, { collide: false, material: mullionMat });
      this.makeBox(0.34, 0.12, 14, mullionHex, curbX, 1.95, wz, { collide: false, material: mullionMat });
    }
    for (const wz of [26, 40, 68, 82]) {
      pushStaticUVGeo(this._batches.airportGlass, new THREE.BoxGeometry(0.30, 4.2, 10), 1, 1, airX, 2.1, wz);
      this.makeBox(0.32, 4.6, 10, 0x1d4a6e, airX, 6.5, wz, { collide: false, material: interiorDepthGlassMat });
      this.makeBox(0.36, 8.8, 0.18, mullionHex, airX, 4.4, wz, { collide: false, material: mullionMat });
      this.makeBox(0.36, 8.8, 0.14, mullionHex, airX, 4.4, wz - 3.2, { collide: false, material: mullionMat });
      this.makeBox(0.36, 8.8, 0.14, mullionHex, airX, 4.4, wz + 3.2, { collide: false, material: mullionMat });
      for (const ty of [2.6, 4.25, 6.5, 7.9]) {
        this.makeBox(0.36, 0.12, 10.2, mullionHex, airX, ty, wz, { collide: false, material: mullionMat });
      }
    }
    for (const ez of [-4, 112]) {
      this.makeBox(40, 3.4, 0.6, wallMatColor, tx, 1.7, ez, { map: this.textures.plasterTex, collide: true });
      this.makeBox(36, 5.2, 0.25, 0x1d4a6e, tx, 6.0, ez, { collide: false, material: interiorDepthGlassMat });
      this.makeBox(36.2, 0.14, 0.30, mullionHex, tx, 6.0, ez, { collide: false, material: mullionMat });
    }
    // Warm Emissive Concourse Ceiling Light Ribbons (visible clearly through reflective terminal curtain walls!)
    if (!this._termLightMat) this._termLightMat = new THREE.MeshStandardMaterial({ color: 0xfff4dd, emissive: 0xffdf9e, emissiveIntensity: 1.35 });
    for (const lxOff of [-8, 8]) {
      this.makeBox(0.95, 0.14, 106, 0xfff4dd, tx + lxOff, 8.65, zMid, { collide: false, material: this._termLightMat });
    }
    // Swept Departure Drop-off Canopy Porch + Glowing Fascia Trim
    this.makeBox(6.8, 0.36, 44, 0x1d344f, curbX - s * 3.4, 5.3, zMid, { collide: false });
    this.makeBox(0.28, 0.16, 44, 0x45c4f9, curbX - s * 6.75, 5.15, zMid, { collide: false });

    const extRotY = s > 0 ? -Math.PI / 2 : Math.PI / 2;
    this.addSign(cfg.title, cfg.subTitle, curbX - s * 0.45, 7.6, zMid, 24, 3.1, extRotY, '#102136', '#ffd466');
    this.addSign(cfg.title, 'AIRSIDE DEPARTURE GATES 1 • 2 • 3', airX + s * 0.45, 7.6, zMid, 24, 3.1, -extRotY, '#102136', '#ffffff');

    // Interior: 6 Check-In Islands with Monitors & Suitcases + Stanchions + Security Scanners + Gate Signs + Airport Cafe!
    const airlines = ['AIR INDIA', 'INDIGO', 'AKASA AIR', 'VISTARA', 'SPICEJET', 'AI EXPRESS'];
    const deskZs = [14, 28, 42, 66, 80, 94];
    for (let i = 0; i < deskZs.length; i++) {
      const dz = deskZs[i];
      const dx = tx - s * 9.5;
      this.makeBox(1.8, 1.12, 6.4, 0x223040, dx, 0.56, dz, { collide: true });
      this.makeBox(2.05, 0.10, 6.6, 0xe8edf2, dx, 1.16, dz, { collide: false });
      this.makeBox(0.35, 2.2, 6.4, 0x142640, dx + s * 0.7, 2.2, dz, { collide: false });
      // Luggage weigh scale & colorful suitcases
      this.makeBox(0.95, 0.28, 1.4, 0x161a1f, dx - s * 1.1, 0.14, dz - 1.8, { collide: false });
      this.makeBox(0.55, 0.72, 0.36, i % 2 === 0 ? 0xb5241f : 0x1a4c8a, dx - s * 1.1, 0.64, dz - 1.8, { collide: false });
      this.addSign(airlines[i], `CHECK-IN COUNTER ${i + 1}`, dx + s * 0.48, 2.75, dz, 4.6, 0.78, extRotY, '#0d1b30', '#ffd15c');
    }
    for (const sz of [22, 54, 86]) {
      const sx = tx + s * 0.5;
      this.makeBox(0.85, 2.7, 0.4, 0x45505c, sx, 1.35, sz - 1.5, { collide: true });
      this.makeBox(0.85, 2.7, 0.4, 0x45505c, sx, 1.35, sz + 1.5, { collide: true });
      this.makeBox(0.95, 0.45, 3.4, 0x1f3a5c, sx, 2.85, sz, { collide: false });
      this.makeBox(2.6, 1.25, 1.4, 0x2c343d, sx, 0.625, sz + 2.8, { collide: true });
    }
    // Hanging Illuminated Gate Signs inside Airside Gates (Z = 10, 54, 98)
    [10, 54, 98].forEach((gz, gi) => {
      this.addSign(`BOARDING GATE ${gi + 1}`, '25s HALT • WALK THROUGH TO PLANE', airX - s * 1.2, 4.4, gz, 5.2, 1.1, extRotY, '#0b1829', '#4fe3ff', true);
      // Indoor Planter Pots flanking Gates
      this.makeBox(0.9, 0.65, 0.9, 0x4a3d33, airX - s * 3.2, 0.32, gz - 5.5, { collide: true });
      this.makeBox(1.2, 1.4, 1.2, 0x28592b, airX - s * 3.2, 1.35, gz - 5.5, { collide: false });
    });
    // Interior Duty-Free / Coffee Island (out of main aisle at Z = 36)
    this.makeBox(3.4, 1.1, 5.8, 0x5c3e26, tx + s * 6.5, 0.55, 38, { collide: true });
    this.makeBox(3.6, 0.14, 6.0, 0x1d406b, tx + s * 6.5, 3.1, 38, { collide: false });
    this.addSign('AIRPORT CAFE & DUTY FREE', 'ESPRESSO • SNACKS • TRAVEL', tx + s * 4.7, 2.9, 38, 4.8, 0.85, extRotY, '#142640', '#ffd15c');

    for (const lz of [14, 28, 44, 64, 80, 94]) {
      this.addAirportLoungeSeat(tx + s * 11.2, lz, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    this.addSign('NATIONAL FLIGHTS • 25s TURNAROUND', 'AI-402 • 6E-215 • QP-118 • UK-709 • BOARDING GATES', tx - s * 1.5, 5.6, zMid, 10.6, 1.85, extRotY, '#0b121c', '#3df283', true);

    // Elevated Glass & Steel Passenger Boarding Bridges (Jetways) at Gates 1, 2, 3
    for (const gz of [10, 54, 98]) {
      const jx = airX + s * 6.4;
      this.makeBox(12.6, 2.2, 2.5, 0xcbd5e1, jx, 4.15, gz, { collide: false });
      this.makeBox(10.8, 1.35, 2.56, 0x24557a, jx, 4.2, gz, { collide: false, material: glassMat });
      this.makeBox(12.8, 0.25, 2.7, steelBlue, jx, 5.25, gz, { collide: false });
      this.makeBox(0.45, 3.1, 0.45, 0x454e58, airX + s * 4.5, 1.55, gz + s * 0.7, { collide: false });
      this.makeBox(0.45, 3.1, 0.45, 0x454e58, airX + s * 11.5, 1.55, gz + s * 1.8, { collide: true });
      this.makeBox(7.2, 0.24, 0.35, 0x3b444f, airX + s * 8.0, 2.95, gz + s * 1.25, { collide: false });
    }

    // 3. Tall 30m ATC Control Tower + Glazed Cab Interior Console + White Geodesic Radar Dome + Rotating Radar!
    this.makeBox(7.2, 23, 7.2, 0xc3c8ce, cfg.towerX, 11.5, cfg.towerZ, { map: this.textures.concreteTex, collide: true });
    this.makeBox(11.8, 4.4, 11.8, 0x16293d, cfg.towerX, 25.2, cfg.towerZ, { collide: false, material: glassMat });
    this.makeBox(6.8, 1.1, 6.8, 0x1c2530, cfg.towerX, 23.8, cfg.towerZ, { collide: false });
    const atcConsole = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.45, 5.6),
      new THREE.MeshStandardMaterial({ color: 0x18a0fb, emissive: 0x1478c8, emissiveIntensity: 1.15 })
    );
    atcConsole.position.set(cfg.towerX, 24.5, cfg.towerZ);
    this.scene.add(atcConsole);
    for (const mx of [-5.85, 5.85]) {
      for (const mz of [-5.85, 0, 5.85]) {
        this.makeBox(0.28, 4.4, 0.28, mullionHex, cfg.towerX + mx, 25.2, cfg.towerZ + mz, { collide: false, material: mullionMat });
      }
    }
    this.makeBox(12.6, 0.75, 12.6, 0x353f4b, cfg.towerX, 27.7, cfg.towerZ, { collide: false });
    this.makeBox(0.4, 3.2, 0.4, 0xcfd4da, cfg.towerX, 29.6, cfg.towerZ, { collide: false });
    const radar = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.85, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xf4f6f8, emissive: 0xd6a44e, emissiveIntensity: 0.4, metalness: 0.65, roughness: 0.25 })
    );
    radar.position.set(cfg.towerX, 31.4, cfg.towerZ);
    this.scene.add(radar);
    this.airportRadarDishes.push(radar);

    const radome = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 16, 12),
      new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.45, metalness: 0.1 })
    );
    radome.position.set(cfg.towerX + s * 14, 4.8, cfg.towerZ);
    this.scene.add(radome);
    this.makeBox(6.2, 2.2, 6.2, 0x5c636b, cfg.towerX + s * 14, 1.1, cfg.towerZ, { collide: true });

    // Windsock Pole near South Runway Approach
    this.makeBox(0.18, 6.5, 0.18, 0xd8dce0, rx - s * 22, 3.25, 224, { collide: false });
    this.makeBox(1.8, 0.48, 0.48, 0xff6b1a, rx - s * 21, 6.3, 224, { collide: false });

    // 4. Twin Hangars, Jet-A1 Fuel Farm, Fire Crash Tender & 2 Illuminated Helipads
    for (const hz of [148, 202]) {
      this.makeBox(26, 9.2, 28, 0x5c6670, cfg.hangarX, 4.6, hz, { map: this.textures.concreteTex, collide: true });
      this.makeBox(27, 0.7, 29, steelBlue, cfg.hangarX, 9.5, hz, { collide: false });
    }
    // Aviation Jet-A1 Fuel Tanks
    for (const fz of [168, 180]) {
      const fTank = new THREE.Mesh(
        new THREE.CylinderGeometry(3.2, 3.2, 9.0, 14),
        new THREE.MeshStandardMaterial({ color: 0xe8ecf0, metalness: 0.45, roughness: 0.35 })
      );
      fTank.rotation.z = Math.PI / 2;
      fTank.position.set(cfg.hangarX, 3.4, fz);
      apGroup.add(fTank);
    }
    this.makeBox(5.2, 2.6, 2.4, 0xc92a2a, apronCx - s * 10, 1.3, -18, { collide: true });
    this.makeBox(2.2, 2.1, 2.4, 0xf2b718, apronCx - s * 10, 2.75, -18, { collide: false });
    for (const hz of [-32, 172]) this.buildHelipad(cfg.heliX, hz, `${cfg.shortLabel} HELIPAD`);
    this._activeBuildGroup = null;
  }

  buildAirportAndHelipads() {
    this._buildSingleNationalAirport({
      airsideSign: 1,
      termCenterX: 316,
      runwayX: 408,
      taxiX: 385,
      rwyMinZ: -68,
      rwyMaxZ: 248,
      linkX: 291.5,
      linkW: 11,
      towerX: 314,
      towerZ: -32,
      hangarX: 320,
      heliX: 352,
      shortLabel: 'EAST AIRPORT',
      title: 'CHANDIL NATIONAL AIRPORT',
      subTitle: 'TERMINAL 1 • DOMESTIC & CHARTER',
    });

    this._buildSingleNationalAirport({
      airsideSign: -1,
      termCenterX: -420,
      runwayX: -514,
      taxiX: -489,
      rwyMinZ: -165,
      rwyMaxZ: 415,
      linkX: -393.5,
      linkW: 15,
      towerX: -418,
      towerZ: -32,
      hangarX: -424,
      heliX: -458,
      shortLabel: 'WEST AIRPORT',
      title: 'SUBARNAREKHA NATIONAL AIRPORT',
      subTitle: 'TERMINAL 2 • INTERNATIONAL HEAVY RUNWAY',
    });

    this.buildHelipad(-245, -60, 'DAM VIEW HELIPAD');
    this.buildHelipad(165, -80, 'CHANDIL TOWN HELIPAD');

    this.airportTraffic = new AirportTrafficSystem(this.scene, this);

    this.zones.push({ id: 'airport', name: 'Chandil National Airport (T1 East)', pos: new THREE.Vector3(316, 0, 54), radius: 28 });
    this.zones.push({ id: 'airport_west', name: 'Subarnarekha National Airport (T2 West)', pos: new THREE.Vector3(-420, 0, 54), radius: 28 });
    this.zones.push({ id: 'airport_west_helipad', name: 'West Airport Helipad', pos: new THREE.Vector3(-458, 0, -32), radius: 14 });
    this.zones.push({ id: 'dam_helipad', name: 'Chandil Dam Helipad', pos: new THREE.Vector3(-245, 0, -60), radius: 14 });
    this.zones.push({ id: 'town_helipad', name: 'Chandil Town Helipad', pos: new THREE.Vector3(165, 0, -80), radius: 14 });
    this.zones.push({ id: 'f1_circuit', name: 'F1 Circuit Start/Finish Pit Grid', pos: new THREE.Vector3(520, 6.2, -165), radius: 20 });
  }

  addStationFOB({ axis = 'x', x1, x2, z1, z2, deckCoord, stairStart, stairEnd, pf1Center, pf2Center }) {
    const deckY = 6.25;
    const baseY = 0.78;
    const steps = 18;
    const steelHex = 0x48525e;
    const railHex = 0xd8a828;
    const concreteHex = 0x848990;

    if (axis === 'x') {
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const span = maxX - minX;
      const cx = (minX + maxX) / 2;
      // Overhead Walkable Steel Bridge Deck over 4 tracks & OHE
      this.makeBox(span + 3.2, 0.34, 3.3, concreteHex, cx, deckY - 0.17, deckCoord, { collide: false });
      this.makeBox(span + 3.2, 0.22, 3.4, steelHex, cx, deckY - 0.38, deckCoord, { collide: false });
      // Overhead safety railings (only collide at y >= 5.8 -> zero interference with trains below!)
      for (const rz of [deckCoord - 1.58, deckCoord + 1.58]) {
        this.makeBox(span, 1.15, 0.14, steelHex, cx, deckY + 0.56, rz, { collide: false });
        this.makeBox(span, 0.08, 0.18, railHex, cx, deckY + 1.15, rz, { collide: false });
        this.addCollider(cx, rz, Math.max(2, span - 3.6), 0.25, 5.8, 7.8, 'fob_rail');
      }
      this.fobWalkSurfaces.push({
        minX: minX - 1.6,
        maxX: maxX + 1.6,
        minZ: deckCoord - 1.65,
        maxZ: deckCoord + 1.65,
        yA: deckY,
        yB: deckY,
        slopeAxis: null,
      });

      // Twin Walkable Steel Staircases on PF 1 & PF 2 rising cleanly from baseY to deckY
      const minZ = Math.min(stairStart, stairEnd);
      const maxZ = Math.max(stairStart, stairEnd);
      const goingPosZ = stairEnd > stairStart;
      for (const px of [pf1Center, pf2Center]) {
        this.makeBox(0.38, deckY - 0.2, 0.38, steelHex, px - 1.45, deckY / 2, deckCoord, { collide: false });
        this.makeBox(0.38, deckY - 0.2, 0.38, steelHex, px + 1.45, deckY / 2, deckCoord, { collide: false });
        for (let s = 0; s < steps; s++) {
          const u = (s + 0.5) / steps;
          const tz = stairStart + (stairEnd - stairStart) * u;
          const ty = baseY + (deckY - baseY) * u;
          this.makeBox(2.9, 0.28, Math.abs(stairEnd - stairStart) / steps + 0.12, concreteHex, px, ty - 0.14, tz, { collide: false });
        }
        // Inclined handrail stringers
        const sLen = Math.hypot(stairEnd - stairStart, deckY - baseY);
        const sAng = Math.atan2(deckY - baseY, stairEnd - stairStart);
        for (const sx of [-1.42, 1.42]) {
          this.makeBox(0.10, 0.10, sLen, railHex, px + sx, (baseY + deckY) / 2 + 0.95, (minZ + maxZ) / 2, { rotX: -sAng, collide: false });
        }
        this.fobWalkSurfaces.push({
          minX: px - 1.55,
          maxX: px + 1.55,
          minZ,
          maxZ,
          yA: goingPosZ ? baseY : deckY,
          yB: goingPosZ ? deckY : baseY,
          slopeAxis: 'z',
        });
      }
    } else {
      const minZ = Math.min(z1, z2);
      const maxZ = Math.max(z1, z2);
      const span = maxZ - minZ;
      const cz = (minZ + maxZ) / 2;
      this.makeBox(3.3, 0.34, span + 3.2, concreteHex, deckCoord, deckY - 0.17, cz, { collide: false });
      this.makeBox(3.4, 0.22, span + 3.2, steelHex, deckCoord, deckY - 0.38, cz, { collide: false });
      for (const rx of [deckCoord - 1.58, deckCoord + 1.58]) {
        this.makeBox(0.14, 1.15, span, steelHex, rx, deckY + 0.56, cz, { collide: false });
        this.makeBox(0.18, 0.08, span, railHex, rx, deckY + 1.15, cz, { collide: false });
        this.addCollider(rx, cz, 0.25, Math.max(2, span - 3.6), 5.8, 7.8, 'fob_rail');
      }
      this.fobWalkSurfaces.push({
        minX: deckCoord - 1.65,
        maxX: deckCoord + 1.65,
        minZ: minZ - 1.6,
        maxZ: maxZ + 1.6,
        yA: deckY,
        yB: deckY,
        slopeAxis: null,
      });

      const minX = Math.min(stairStart, stairEnd);
      const maxX = Math.max(stairStart, stairEnd);
      const goingPosX = stairEnd > stairStart;
      for (const pz of [pf1Center, pf2Center]) {
        this.makeBox(0.38, deckY - 0.2, 0.38, steelHex, deckCoord, deckY / 2, pz - 1.35, { collide: false });
        this.makeBox(0.38, deckY - 0.2, 0.38, steelHex, deckCoord, deckY / 2, pz + 1.35, { collide: false });
        for (let s = 0; s < steps; s++) {
          const u = (s + 0.5) / steps;
          const tx = stairStart + (stairEnd - stairStart) * u;
          const ty = baseY + (deckY - baseY) * u;
          this.makeBox(Math.abs(stairEnd - stairStart) / steps + 0.12, 0.28, 2.7, concreteHex, tx, ty - 0.14, pz, { collide: false });
        }
        const sLen = Math.hypot(stairEnd - stairStart, deckY - baseY);
        const sAng = Math.atan2(deckY - baseY, stairEnd - stairStart);
        for (const sz of [-1.32, 1.32]) {
          this.makeBox(sLen, 0.10, 0.10, railHex, (minX + maxX) / 2, (baseY + deckY) / 2 + 0.95, pz + sz, { rotZ: sAng, collide: false });
        }
        this.fobWalkSurfaces.push({
          minX,
          maxX,
          minZ: pz - 1.45,
          maxZ: pz + 1.45,
          yA: goingPosX ? baseY : deckY,
          yB: goingPosX ? deckY : baseY,
          slopeAxis: 'x',
        });
      }
    }
  }

  addIndianStationBoard(name, sub, x, y, z, rotY = 0) {
    const legOff = 1.95;
    const dx = Math.cos(rotY) * legOff;
    const dz = -Math.sin(rotY) * legOff;
    for (const s of [-1, 1]) {
      this.makeBox(0.18, 2.55, 0.18, 0xe2e6ea, x + dx * s, y + 1.25, z + dz * s, { rotY, collide: false });
      this.makeBox(0.32, 0.35, 0.32, 0x5c636b, x + dx * s, y + 0.18, z + dz * s, { rotY, collide: false });
    }
    this.addSign(name, sub, x, y + 2.05, z, 4.6, 1.35, rotY, '#f4be1a', '#12161c');
  }

  addStationBench3Seater(x, y, z, rotY = 0) {
    const rotPts = (lx, lz) => [x + lx * Math.cos(rotY) + lz * Math.sin(rotY), z - lx * Math.sin(rotY) + lz * Math.cos(rotY)];
    const [bx, bz] = rotPts(0, 0);
    const [bkx, bkz] = rotPts(0, -0.24);
    this.makeBox(2.7, 0.08, 0.55, 0x262d36, bx, y + 0.26, bz, { rotY, collide: false });
    this.makeBox(2.85, 0.06, 0.54, 0xc8d0d8, bx, y + 0.42, bz, { rotY, collide: false });
    this.makeBox(2.85, 0.42, 0.06, 0x1e5c96, bkx, y + 0.66, bkz, { rotY, collide: false });
    for (const lx of [-1.25, 0, 1.25]) {
      const [px, pz] = rotPts(lx, 0);
      this.makeBox(0.08, 0.42, 0.52, 0x262d36, px, y + 0.21, pz, { rotY, collide: false });
    }
    for (const ax of [-1.38, -0.46, 0.46, 1.38]) {
      const [px, pz] = rotPts(ax, 0);
      this.makeBox(0.05, 0.22, 0.48, 0xc8d0d8, px, y + 0.54, pz, { rotY, collide: false });
    }
    const wideX = Math.abs(Math.cos(rotY)) > 0.5;
    this.addCollider(x, z, wideX ? 2.8 : 0.7, wideX ? 0.7 : 2.8, y, y + 1.2, 'station_bench');
    this.stationBenchSpots.push({ x, y: y + 0.44, z, yaw: rotY, label: 'Sit on Station Bench', isStationBench: true });
  }

  getNearestStationSeat(pos) {
    let best = null;
    let bestDist = 2.3;
    for (let i = 0; i < this.stationBenchSpots.length; i++) {
      const s = this.stationBenchSpots[i];
      if (Math.abs(pos.y - s.y) > 1.35) continue;
      const d = Math.hypot(pos.x - s.x, pos.z - s.z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  addStationCanopyRoof(cx, cz, spanW, spanD, alongX = false, roofHex = 0x2c4768, trackFaceRotY = Math.PI) {
    // Truss-supported V-pitched corrugated galvanized Indian Railway platform shed with spaced B1 / B2 coach boards
    const wingY = 4.32;
    if (alongX) {
      const halfZ = spanD * 0.27;
      this.makeBox(spanW, 0.14, spanD * 0.54, roofHex, cx, wingY, cz - halfZ, { map: this.textures.corrugatedTex, rotX: 0.16, collide: false });
      this.makeBox(spanW, 0.14, spanD * 0.54, roofHex, cx, wingY, cz + halfZ, { map: this.textures.corrugatedTex, rotX: -0.16, collide: false });
      this.makeBox(spanW, 0.20, 0.28, 0xd8dfe6, cx, 4.52, cz, { collide: false });
      for (let tx = cx - spanW * 0.42; tx <= cx + spanW * 0.42 + 0.1; tx += 12) {
        this.makeBox(0.14, 0.14, spanD * 0.94, 0x6c757e, tx, 4.02, cz, { collide: false });
      }
      const off = spanW * 0.32;
      this.addSign('B1', 'COACH', cx - off, 3.60, cz, 1.45, 0.46, trackFaceRotY, '#0d141c', '#ffcf4d');
      this.addSign('B2', 'COACH', cx + off, 3.60, cz, 1.45, 0.46, trackFaceRotY, '#0d141c', '#ffcf4d');
    } else {
      const halfX = spanW * 0.27;
      this.makeBox(spanW * 0.54, 0.14, spanD, roofHex, cx - halfX, wingY, cz, { map: this.textures.corrugatedTex, rotZ: -0.16, collide: false });
      this.makeBox(spanW * 0.54, 0.14, spanD, roofHex, cx + halfX, wingY, cz, { map: this.textures.corrugatedTex, rotZ: 0.16, collide: false });
      this.makeBox(0.28, 0.20, spanD, 0xd8dfe6, cx, 4.52, cz, { collide: false });
      for (let tz = cz - spanD * 0.42; tz <= cz + spanD * 0.42 + 0.1; tz += 12) {
        this.makeBox(spanW * 0.94, 0.14, 0.14, 0x6c757e, cx, 4.02, tz, { collide: false });
      }
      const off = spanD * 0.32;
      this.addSign('B1', 'COACH', cx, 3.60, cz - off, 1.45, 0.46, trackFaceRotY, '#0d141c', '#ffcf4d');
      this.addSign('B2', 'COACH', cx, 3.60, cz + off, 1.45, 0.46, trackFaceRotY, '#0d141c', '#ffcf4d');
    }
    this.canopyZones.push({
      minX: cx - spanW / 2 - 2.0,
      maxX: cx + spanW / 2 + 2.0,
      minZ: cz - spanD / 2 - 2.0,
      maxZ: cz + spanD / 2 + 2.0,
      ceilY: 3.92,
    });
  }

  addStationChaiStall(x, y, z, rotY = 0) {
    const rotPts = (lx, lz) => [x + lx * Math.cos(rotY) + lz * Math.sin(rotY), z - lx * Math.sin(rotY) + lz * Math.cos(rotY)];
    const [bx, bz] = rotPts(0, 0);
    const [ux, uz] = rotPts(-0.7, 0.2);
    const [mx, mz] = rotPts(0, 0.85);
    this.makeBox(3.2, 1.05, 1.8, 0x204878, bx, y + 0.525, bz, { map: this.textures.brickTex, rotY, collide: false });
    this.makeBox(3.35, 0.08, 1.95, 0xd4dde6, bx, y + 1.08, bz, { roughness: 0.24, metalness: 0.86, rotY, collide: false });
    this.makeBox(3.6, 0.16, 2.4, 0xc2362a, bx, y + 2.65, bz, { map: this.textures.corrugatedTex, rotY, collide: false });
    for (const px of [-1.45, 1.45]) {
      for (const pz of [-0.8, 0.8]) {
        const [cx, cz] = rotPts(px, pz);
        this.makeBox(0.10, 1.55, 0.10, 0xd0d6dc, cx, y + 1.85, cz, { rotY, collide: false });
      }
    }
    this.makeBox(0.42, 0.44, 0.42, 0xd0d6dc, ux, y + 1.32, uz, { rotY, collide: false });
    const warmMat = new THREE.MeshStandardMaterial({ color: 0xfff0c8, emissive: 0xffd584, emissiveIntensity: 1.8 });
    this.makeBox(2.6, 0.35, 0.12, 0xfff0c8, mx, y + 2.42, mz, { rotY, collide: false, material: warmMat });
    this.addSign('IRCTC CHAI & SNACKS', 'GARAM CHAI • SAMOSA • WATER', x, y + 2.95, z, 3.3, 0.72, rotY, '#1b3d6e');
    this.addCollider(x, z, Math.abs(Math.sin(rotY)) > 0.5 ? 2.0 : 3.3, Math.abs(Math.sin(rotY)) > 0.5 ? 3.3 : 2.0, y, y + 2.6, 'chai_stall');
  }

  addStationLightingStrip(x, y, z, length, alongX = false) {
    if (!this._stationLampMat) {
      this._stationLampMat = new THREE.MeshStandardMaterial({ color: 0xfff5db, emissive: 0xffe29a, emissiveIntensity: 0.4 });
    }
    this.makeBox(alongX ? length : 0.22, 0.08, alongX ? 0.22 : length, 0xfff5db, x, y, z, {
      collide: false,
      material: this._stationLampMat,
    });
    this.skyWeather?.registerStreetLight(x, y - 0.3, z, this._stationLampMat);
  }

  addConcourseSteps({ axis = 'x', x1, x2, z1, z2, goingPos }) {
    const baseY = 0;
    const deckY = 0.78;
    const steps = 4;
    const stepMat = 0x8d9298;
    if (axis === 'x') {
      const minX = Math.min(x1, x2);
      const maxX = Math.max(x1, x2);
      const span = maxX - minX;
      const stepW = span / steps;
      const midZ = (z1 + z2) / 2;
      const dZ = Math.abs(z2 - z1);
      for (let i = 0; i < steps; i++) {
        const u = (i + 0.5) / steps;
        const sx = minX + span * u;
        const sy = goingPos ? baseY + (deckY - baseY) * u : deckY + (baseY - deckY) * u;
        this.makeBox(stepW + 0.08, sy, dZ, stepMat, sx, sy / 2, midZ, { collide: false });
      }
      this.fobWalkSurfaces.push({
        minX,
        maxX,
        minZ: Math.min(z1, z2),
        maxZ: Math.max(z1, z2),
        yA: goingPos ? baseY : deckY,
        yB: goingPos ? deckY : baseY,
        slopeAxis: 'x',
      });
    } else {
      const minZ = Math.min(z1, z2);
      const maxZ = Math.max(z1, z2);
      const span = maxZ - minZ;
      const stepD = span / steps;
      const midX = (x1 + x2) / 2;
      const dX = Math.abs(x2 - x1);
      for (let i = 0; i < steps; i++) {
        const u = (i + 0.5) / steps;
        const sz = minZ + span * u;
        const sy = goingPos ? baseY + (deckY - baseY) * u : deckY + (baseY - deckY) * u;
        this.makeBox(dX, sy, stepD + 0.08, stepMat, midX, sy / 2, sz, { collide: false });
      }
      this.fobWalkSurfaces.push({
        minX: Math.min(x1, x2),
        maxX: Math.max(x1, x2),
        minZ,
        maxZ,
        yA: goingPos ? baseY : deckY,
        yB: goingPos ? deckY : baseY,
        slopeAxis: 'z',
      });
    }
  }

  buildRailwayStation() {
    // 1. Station 1: CHANDIL JN. (West 4-Track Grand Junction, X = -348..-357.3, Z = 62..158)
    // Open central concourse archway allows direct walk-in from West Highway plaza onto wide 96m PF 1 & PF 2!
    const jz = 110;
    // Platform 1 (96m long x 15m wide: X = -346.25 .. -331.25)
    this.makeBox(15.0, 0.78, 96, 0x9ca0a4, -338.75, 0.39, jz, { material: this.getPlatformMaterial(3, 18), collide: false });
    this.makeBox(0.36, 0.10, 96, 0x70757a, -346.15, 0.77, jz, { collide: false });
    this.makeBox(0.45, 0.04, 95.4, 0xf2b718, -345.65, 0.80, jz, { collide: false });
    this.addStationCanopyRoof(-339.2, jz - 2, 13.6, 68, false, 0x254368, -Math.PI / 2);
    this.addStationLightingStrip(-339.2, 4.02, jz - 2, 62, false);
    for (const pz of [jz - 32, jz - 20, jz - 8, jz + 6, jz + 18, jz + 30]) {
      this.makeBox(0.32, 3.8, 0.32, 0x5c636b, -336.5, 2.2, pz, { collide: true });
      this.makeBox(0.42, 0.28, 0.42, 0xd9dfe6, -336.85, 3.82, pz, { collide: false });
      this.makeBox(0.30, 0.65, 0.22, 0x1e5c96, -336.2, 1.45, pz + 0.3, { collide: false });
    }
    for (const bz of [jz - 26, jz - 15, jz + 11]) this.addStationBench3Seater(-334.8, 0.78, bz, -Math.PI / 2);
    this.addIndianStationBoard('CHANDIL JN.', 'चांडिल जंक्शन • PF 1', -339.0, 0.78, jz - 44.5, 0);
    this.addIndianStationBoard('CHANDIL JN.', 'SOUTH EASTERN RLY', -339.0, 0.78, jz + 44.5, Math.PI);
    this.makeBox(3.4, 2.3, 4.8, 0x99352b, -333.2, 1.95, jz - 32, { collide: true });
    this.addSign('PEENE KA PANI', 'DRINKING WATER • PF 1', -335.0, 3.05, jz - 32, 3.8, 0.72, -Math.PI / 2, '#1e4e79');
    this.addStationChaiStall(-333.4, 0.78, jz + 16.5, -Math.PI / 2);
    this.addSign('12802 CHANDIL SF • PF 1', '18625 HATIA IC • PF 2 | ON TIME', -335.5, 3.55, jz, 5.4, 0.9, -Math.PI / 2, '#0d141c', '#3df283');

    // Platform 2 (94m long x 11m wide: X = -358.95 .. -369.95)
    this.makeBox(11.0, 0.78, 94, 0x9ca0a4, -364.45, 0.39, jz, { material: this.getPlatformMaterial(2.4, 18), collide: false });
    this.makeBox(0.32, 0.10, 94, 0x70757a, -359.05, 0.77, jz, { collide: false });
    this.makeBox(0.42, 0.04, 93.4, 0xf2b718, -359.45, 0.80, jz, { collide: false });
    this.addStationCanopyRoof(-364.4, jz - 2, 9.2, 64, false, 0x254368, Math.PI / 2);
    this.addStationLightingStrip(-364.4, 4.02, jz - 2, 58, false);
    for (const pz of [jz - 30, jz - 16, jz - 2, jz + 12, jz + 26]) {
      this.makeBox(0.30, 3.6, 0.30, 0x5c636b, -365.4, 2.2, pz, { collide: true });
      this.makeBox(0.40, 0.26, 0.40, 0xd9dfe6, -365.0, 3.7, pz, { collide: false });
    }
    for (const bz of [jz - 26, jz - 8, jz + 12]) this.addStationBench3Seater(-367.2, 0.78, bz, Math.PI / 2);
    this.addIndianStationBoard('CHANDIL JN.', 'PLATFORM 2 • PF 2', -364.4, 0.78, jz - 44, 0);
    this.addIndianStationBoard('PLATFORM 2 • TRACK 3-4', 'USE FOOT OVERBRIDGE', -364.4, 0.78, jz + 44, Math.PI);
    this.addSign('18625 HATIA IC • PF 2', '58014 MEMU • TRACK 3-4', -367.2, 3.55, jz, 5.2, 0.88, Math.PI / 2, '#0d141c', '#3df283');
    this.addStationFOB({ axis: 'x', x1: -338.75, x2: -364.45, deckCoord: jz + 38, stairStart: jz + 22, stairEnd: jz + 36.5, pf1Center: -338.75, pf2Center: -364.45 });
    this.addSign('← PF 1 | FOOT OVERBRIDGE | PF 2 →', 'SAFE CROSSING TO PLATFORM 2', -351.6, 7.8, jz + 36.4, 10.2, 1.15, Math.PI, '#15395e');

    // Grand Heritage Concourse Wings + Open Central Clock Tower Archway + East Circulating Drop-Off Plaza!
    this.makeBox(12.2, 6.8, 28, 0xd8c6a6, -323.0, 3.4, jz - 21, { map: this.textures.plasterTex, collide: true }); // North Ticket Wing
    this.addGroundAmbientSkirt(-323.0, jz - 21, 12.2, 28, 0.025, 0.55, 0xb86d54);
    this.makeBox(12.8, 0.48, 29, 0x254368, -323.0, 7.0, jz - 21, { map: this.textures.concreteTex, collide: false });
    this.addRooftopWaterTank(-325.0, 7.24, jz - 28, 0x181b20);
    this.addACOutdoorUnit(-316.75, 4.9, jz - 14, Math.PI / 2);
    this.addACOutdoorUnit(-316.75, 4.9, jz - 28, Math.PI / 2);
    for (const wz of [jz - 29, jz - 13]) this.addRecessedWindow(-316.86, 4.7, wz, 2.4, 1.35, Math.PI / 2);
    this.addShopShutter(-316.86, 1.5, jz - 31.0, 3.4, 2.6, Math.PI / 2, 0x86909a);
    this.addSign('BOOKING • TICKET COUNTER', 'RESERVATION • UTS PASSES', -316.7, 3.5, jz - 21, 7.6, 1.25, Math.PI / 2, '#132842');
    this.makeBox(12.2, 6.8, 28, 0xd8c6a6, -323.0, 3.4, jz + 21, { map: this.textures.plasterTex, collide: true }); // South Waiting Lounge
    this.addGroundAmbientSkirt(-323.0, jz + 21, 12.2, 28, 0.025, 0.55, 0xb86d54);
    this.makeBox(12.8, 0.48, 29, 0x254368, -323.0, 7.0, jz + 21, { map: this.textures.concreteTex, collide: false });
    this.addRooftopWaterTank(-325.0, 7.24, jz + 28, 0x181b20);
    this.addACOutdoorUnit(-316.75, 4.9, jz + 14, Math.PI / 2);
    this.addACOutdoorUnit(-316.75, 4.9, jz + 28, Math.PI / 2);
    for (const wz of [jz + 13, jz + 29]) this.addRecessedWindow(-316.86, 4.7, wz, 2.4, 1.35, Math.PI / 2);
    this.addSign('WAITING HALL • RPF', 'RETIREMENT ROOMS • ENQUIRY', -316.7, 3.5, jz + 21, 7.6, 1.25, Math.PI / 2, '#132842');
    // Central Open Concourse Bridge Floor (Z = jz-7 .. jz+7) + Vaulted Tower Roof (y = 6.8..12.8) + Porch Columns
    this.makeBox(14.5, 0.78, 14, 0xb8b2a6, -324.0, 0.39, jz, { material: this.getPlatformMaterial(3, 3), collide: false });
    this.makeBox(14.5, 1.6, 14.4, 0x254368, -323.0, 7.6, jz, { collide: false });
    this.makeBox(7.2, 4.4, 8.2, 0xdccbb0, -321.0, 10.6, jz, { map: this.textures.plasterTex, collide: false }); // Clock Tower Turret
    this.makeBox(8.0, 1.2, 9.0, 0x99352b, -321.0, 13.4, jz, { map: this.textures.corrugatedTex, collide: false });
    this.makeBox(4.8, 0.36, 14.4, 0x99352b, -314.6, 5.2, jz, { map: this.textures.corrugatedTex, collide: false }); // Street Drop-off Portico Canopy
    for (const pz of [jz - 6.2, jz + 6.2]) this.makeBox(0.48, 5.2, 0.48, 0xd8d0c4, -312.6, 2.6, pz, { collide: true });
    this.addSign('CHANDIL JUNCTION', 'SOUTH EASTERN RAILWAY • STOP 1 MIN', -315.4, 8.6, jz, 13.0, 2.3, Math.PI / 2, '#b8761c');
    this.makeBox(10.5, 0.04, 84, 0x2c3037, -314.5, 0.02, jz, { collide: false }); // Circulating Pick-Up / Taxi Plaza
    this.addConcourseSteps({ axis: 'x', x1: -317.2, x2: -313.2, z1: jz - 7, z2: jz + 7, goingPos: false });
    this.zones.push({ id: 'railway_station', name: 'Chandil Jn. Railway Station', pos: new THREE.Vector3(-338.75, 0.8, jz), radius: 22 });

    // 2. Station 2: CHANDIL DAM HALT (North Corridor X = -78..-14, Track 0 Z = -92.0) — Spacious 66m PF1 + Open Concourse Arch + Zero Collisions!
    const dHx = -46;
    const pf1Z = -84.95;
    const pf2Z = -104.35;
    // Wide PF 1 (66m long x 11.0m wide: Z = -90.45 .. -79.45)
    this.makeBox(66, 0.78, 11.0, 0xa2a6aa, dHx, 0.39, pf1Z, { material: this.getPlatformMaterial(13, 2.4), collide: false });
    this.makeBox(66, 0.10, 0.34, 0x70757a, dHx, 0.77, -90.35, { collide: false });
    this.makeBox(65.4, 0.04, 0.44, 0xf2b718, dHx, 0.80, -89.95, { collide: false });
    this.addStationCanopyRoof(dHx, -85.2, 48, 9.2, true, 0x1e3c62, Math.PI);
    this.addStationLightingStrip(dHx, 4.02, -85.2, 42, true);
    for (const px of [dHx - 22, dHx - 10, dHx + 2, dHx + 14]) {
      this.makeBox(0.32, 3.8, 0.32, 0x5c636b, px, 2.2, -83.4, { collide: true });
      this.makeBox(0.42, 0.28, 0.42, 0xd9dfe6, px, 3.82, -83.8, { collide: false });
      this.makeBox(0.22, 0.65, 0.30, 0x1e5c96, px + 0.32, 1.45, -83.1, { collide: false });
    }
    for (const bx of [-59.5, -53.5, -37.5]) this.addStationBench3Seater(bx, 0.78, -81.8, Math.PI);
    this.addIndianStationBoard('CHANDIL DAM HALT', 'चांडिल डैम हॉल्ट • PF 1', -75.0, 0.78, pf1Z, Math.PI / 2);
    this.addIndianStationBoard('CHANDIL DAM HALT', 'LAKE VIEW GATE • 1 MIN STOP', -14.5, 0.78, -81.5, -Math.PI / 2);
    this.makeBox(4.0, 2.3, 2.8, 0x99352b, -71.5, 1.95, -80.8, { collide: true });
    this.addSign('PEENE KA PANI', 'DRINKING WATER', -71.5, 3.05, -82.3, 3.6, 0.7, Math.PI, '#1e4e79');
    this.addStationChaiStall(-65.5, 0.78, -80.8, Math.PI);
    this.addSign('12802 CHANDIL SF • PF 1', '13512 SUBARNAREKHA • ON TIME', -45.5, 3.55, -80.4, 5.4, 0.9, Math.PI, '#0d141c', '#3df283');

    // Dam Halt PF 2 (66m long: Z = -102.85 .. -105.95, flush with Track 3 -101.3 & clean guardrail boundary against Foothill -106.0)
    this.makeBox(66, 0.78, 3.1, 0xa2a6aa, dHx, 0.39, pf2Z, { material: this.getPlatformMaterial(13, 1), collide: false });
    this.makeBox(66, 0.08, 0.14, 0x3b4856, dHx, 0.82, -106.0, { collide: true });
    for (let rx = dHx - 30; rx <= dHx + 30; rx += 4) {
      this.makeBox(0.10, 0.95, 0.10, 0x264b78, rx, 1.25, -106.0, { collide: false });
    }
    this.makeBox(66, 0.07, 0.09, 0xd8e0e8, dHx, 1.72, -106.0, { collide: false });
    this.makeBox(66, 0.10, 0.28, 0x70757a, dHx, 0.77, -102.85, { collide: false });
    this.makeBox(65.4, 0.04, 0.36, 0xf2b718, dHx, 0.80, -103.1, { collide: false });
    this.addStationCanopyRoof(dHx, pf2Z, 44, 2.85, true, 0x1e3c62, 0);
    this.addStationLightingStrip(dHx, 4.02, pf2Z, 38, true);
    for (const px of [-64, -50, -36]) this.makeBox(0.26, 3.5, 0.26, 0x5c636b, px, 2.1, pf2Z - 0.65, { collide: true });
    for (const bx of [-58, -42]) this.addStationBench3Seater(bx, 0.78, pf2Z - 0.45, 0);
    this.addIndianStationBoard('CHANDIL DAM HALT', 'PLATFORM 2 • TRACK 3-4', -74.0, 0.78, pf2Z, Math.PI / 2);
    // Clean East-End FOB Bridge & Stairs (X = -32 .. -18 -> > 6m clear of Chai Stall & Benches!)
    this.addStationFOB({ axis: 'z', z1: -85.0, z2: pf2Z, deckCoord: -18, stairStart: -34, stairEnd: -19.5, pf1Center: -85.0, pf2Center: pf2Z });
    this.addSign('← PF 1 | FOOT OVERBRIDGE | PF 2 →', 'DAM HALT SKYWAY', -19.6, 7.8, -94.6, 9.2, 1.1, -Math.PI / 2, '#15395e');

    // Open-Archway Dam Halt Station Wings & Bazaar Entrance Courtyard (X = -68 .. -24, Z = -79.45 .. -67.5)
    this.makeBox(17, 5.4, 8.2, 0xd4c3a4, -59.5, 2.7, -75.35, { map: this.textures.plasterTex, collide: true }); // West Ticket Wing
    this.addGroundAmbientSkirt(-59.5, -75.35, 17, 8.2, 0.025, 0.48, 0xb86d54);
    this.makeBox(18, 0.45, 9.0, 0x1e3c62, -59.5, 5.6, -75.35, { map: this.textures.corrugatedTex, collide: false });
    this.addRooftopWaterTank(-64.5, 5.82, -76.5, 0x181b20);
    this.addACOutdoorUnit(-53.5, 3.6, -71.09, 0);
    this.addRecessedWindow(-64.5, 3.2, -71.21, 2.4, 1.35, 0);
    this.addSign('DAM HALT TICKETS', 'RESERVATION • UTS COUNTER', -59.5, 2.9, -71.15, 7.4, 1.2, 0, '#132842');
    this.makeBox(17, 5.4, 8.2, 0xd4c3a4, -32.5, 2.7, -75.35, { map: this.textures.plasterTex, collide: true }); // East Waiting Wing
    this.addGroundAmbientSkirt(-32.5, -75.35, 17, 8.2, 0.025, 0.48, 0xb86d54);
    this.makeBox(18, 0.45, 9.0, 0x1e3c62, -32.5, 5.6, -75.35, { map: this.textures.corrugatedTex, collide: false });
    this.addRooftopWaterTank(-28.0, 5.82, -76.5, 0x181b20);
    this.addACOutdoorUnit(-38.5, 3.6, -71.09, 0);
    this.addRecessedWindow(-27.5, 3.2, -71.21, 2.4, 1.35, 0);
    this.addSign('BOARD ANY TRAIN', '6 TRAINS LOOP • WAITING HALL', -32.5, 2.9, -71.15, 7.4, 1.2, 0, '#132842');
    // Open Walk-through Central Concourse Portico (X = -51 .. -41, straight onto PF 1!)
    this.makeBox(10.2, 0.78, 8.2, 0xb8b2a6, -46.0, 0.39, -75.35, { material: this.getPlatformMaterial(2.2, 2), collide: false });
    this.makeBox(10.4, 1.4, 9.0, 0x1e3c62, -46.0, 6.1, -75.35, { collide: false });
    this.makeBox(6.4, 3.2, 5.4, 0xdccbb0, -46.0, 8.4, -75.35, { map: this.textures.plasterTex, collide: false });
    this.makeBox(7.2, 0.9, 6.2, 0x99352b, -46.0, 10.4, -75.35, { collide: false });
    this.addSign('CHANDIL DAM HALT', 'PF 1 & PF 2 • CHANDIL LAKE EXPRESS', -46.0, 7.4, -72.5, 11.5, 2.0, 0, '#15395e');
    this.addConcourseSteps({ axis: 'z', x1: -51, x2: -41, z1: -71.3, z2: -67.5, goingPos: false });
    this.makeBox(52, 0.04, 8.5, 0x2c3037, -46.0, 0.02, -64.5, { collide: false }); // South Bazaar Arrival Plaza
    this.zones.push({ id: 'dam_station', name: 'Chandil Dam Halt Station', pos: new THREE.Vector3(dHx, 0.8, pf1Z), radius: 22 });

    // 3. Station 3: MANIKUI AIRPORT TERMINAL (East 4-Track Terminal, X = 440.5..487.5, Z = 158..252)
    const mz = 205;
    // Platform 1 (94m long x 9.85m wide: X = 440.5 .. 450.35)
    this.makeBox(9.85, 0.78, 94, 0xa2a6aa, 445.4, 0.39, mz, { material: this.getPlatformMaterial(2.2, 18), collide: false });
    this.makeBox(0.32, 0.10, 94, 0x70757a, 450.25, 0.77, mz, { collide: false });
    this.makeBox(0.45, 0.04, 93.4, 0xf2b718, 449.8, 0.80, mz, { collide: false });
    this.addStationCanopyRoof(445.4, mz - 2, 8.4, 64, false, 0x164a41, Math.PI / 2);
    this.addStationLightingStrip(445.4, 4.02, mz - 2, 58, false);
    for (const pz of [mz - 30, mz - 18, mz - 7, mz + 7, mz + 19, mz + 30]) {
      this.makeBox(0.32, 3.8, 0.32, 0x5c636b, 443.8, 2.2, pz, { collide: true });
      this.makeBox(0.42, 0.28, 0.42, 0xd9dfe6, 444.2, 3.82, pz, { collide: false });
      this.makeBox(0.30, 0.65, 0.22, 0x164a41, 443.5, 1.45, pz + 0.3, { collide: false });
    }
    for (const bz of [mz - 22, mz - 13, mz + 12]) this.addStationBench3Seater(442.8, 0.78, bz, Math.PI / 2);
    this.addIndianStationBoard('MANIKUI TERMINAL', 'माणिकुई एयरपोर्ट • PF 1', 445.4, 0.78, mz - 43.5, 0);
    this.addIndianStationBoard('MANIKUI TERMINAL', 'CHANDIL AIRPORT RLY', 445.4, 0.78, mz + 44.5, Math.PI);
    this.makeBox(3.2, 2.3, 4.2, 0x99352b, 442.2, 1.95, mz - 30, { collide: true });
    this.addSign('PEENE KA PANI', 'DRINKING WATER', 443.9, 3.05, mz - 30, 3.4, 0.7, Math.PI / 2, '#1e4e79');
    this.addStationChaiStall(442.4, 0.78, mz + 18.5, Math.PI / 2);
    this.addSign('12020 SHATABDI • PF 1', '58014 MEMU • ON TIME', 442.6, 3.55, mz, 5.2, 0.9, Math.PI / 2, '#0d141c', '#3df283');

    // Platform 2 (94m long x 11.4m wide: X = 463.1 .. 474.5)
    this.makeBox(11.4, 0.78, 94, 0xa2a6aa, 468.8, 0.39, mz, { material: this.getPlatformMaterial(2.4, 18), collide: false });
    this.makeBox(0.32, 0.10, 94, 0x70757a, 463.25, 0.77, mz, { collide: false });
    this.makeBox(0.42, 0.04, 93.4, 0xf2b718, 463.65, 0.80, mz, { collide: false });
    this.addStationCanopyRoof(468.8, mz - 2, 9.4, 64, false, 0x164a41, -Math.PI / 2);
    this.addStationLightingStrip(468.8, 4.02, mz - 2, 58, false);
    for (const pz of [mz - 30, mz - 16, mz - 2, mz + 12, mz + 26]) {
      this.makeBox(0.30, 3.6, 0.30, 0x5c636b, 469.6, 2.2, pz, { collide: true });
      this.makeBox(0.40, 0.26, 0.40, 0xd9dfe6, 469.2, 3.7, pz, { collide: false });
    }
    for (const bz of [mz - 21, mz - 2, mz + 16]) this.addStationBench3Seater(471.4, 0.78, bz, -Math.PI / 2);
    this.addIndianStationBoard('MANIKUI TERMINAL', 'PLATFORM 2 • PF 2', 468.8, 0.78, mz - 43.5, 0);
    this.addIndianStationBoard('MANIKUI PLATFORM 2', 'TRACK 3 & 4 EXPRESS', 468.8, 0.78, mz + 44.5, Math.PI);
    this.addSign('18182 TATA MAIL • PF 2', '6 TRAINS EXPRESS LOOP', 471.4, 3.55, mz, 5.2, 0.88, -Math.PI / 2, '#0d141c', '#3df283');
    this.addStationFOB({ axis: 'x', x1: 445.4, x2: 468.8, deckCoord: mz + 40, stairStart: mz + 24, stairEnd: mz + 38.5, pf1Center: 445.4, pf2Center: 468.8 });
    this.addSign('← PF 1 | FOOT OVERBRIDGE | PF 2 →', 'MANIKUI TERMINAL SKYWAY', 457.1, 7.8, mz + 38.4, 10.2, 1.15, Math.PI, '#144a38');

    // West Approach Open Gate & East Grand Glass Airport Terminal Hall (Zero Sign Overlap!)
    this.makeBox(3.4, 0.78, 14, 0xb8b2a6, 439.1, 0.39, mz, { material: this.getPlatformMaterial(1.5, 3), collide: false });
    this.makeBox(3.8, 1.0, 14.4, 0x164a41, 439.1, 5.9, mz, { collide: false });
    this.addSign('MANIKUI TERMINAL GATE', 'PLATFORMS 1 & 2', 437.1, 5.9, mz, 9.6, 1.5, -Math.PI / 2, '#144a38');
    this.addConcourseSteps({ axis: 'x', x1: 434.2, x2: 437.5, z1: mz - 7, z2: mz + 7, goingPos: true });
    this.makeBox(3.4, 5.4, 18, 0xd8cfc0, 438.8, 2.7, mz - 16, { map: this.textures.plasterTex, collide: true });
    this.addGroundAmbientSkirt(438.8, mz - 16, 3.4, 18, 0.025, 0.48, 0xb86d54);
    this.addSign('AIRPORT RLY TICKETS', 'RESERVATION COUNTER', 437.0, 2.9, mz - 16, 6.8, 1.15, -Math.PI / 2, '#10362b');
    this.makeBox(3.4, 5.4, 18, 0xd8cfc0, 438.8, 2.7, mz + 16, { map: this.textures.plasterTex, collide: true });
    this.addGroundAmbientSkirt(438.8, mz + 16, 3.4, 18, 0.025, 0.48, 0xb86d54);
    this.addSign('AIRPORT SHUTTLE GATE', 'TERMINAL 1 WALKWAY', 437.0, 2.9, mz + 16, 6.8, 1.15, -Math.PI / 2, '#10362b');
    this.makeBox(12, 6.8, 56, 0xd8cfc0, 480.8, 3.4, mz, { map: this.textures.plasterTex, collide: true });
    this.addGroundAmbientSkirt(480.8, mz, 12, 56, 0.025, 0.55, 0xb86d54);
    this.makeBox(13, 0.6, 58, 0x164a41, 480.8, 7.0, mz, { map: this.textures.corrugatedTex, collide: false });
    this.addRooftopWaterTank(480.8, 7.3, mz - 18, 0x181b20);
    this.addRooftopWaterTank(480.8, 7.3, mz + 18, 0x181b20);
    for (const wz of [mz - 18, mz + 18]) {
      this.addACOutdoorUnit(474.64, 4.9, wz, -Math.PI / 2);
      this.addRecessedWindow(474.76, 4.8, wz - 6, 2.4, 1.35, -Math.PI / 2);
    }
    this.addSign('MANIKUI AIRPORT TERMINAL', 'CHANDIL AIRPORT RAIL • STOP 1 MIN', 474.6, 5.6, mz, 13.5, 2.3, -Math.PI / 2, '#144a38');
    this.zones.push({ id: 'manikui_airport', name: 'Manikui Airport Terminal Station', pos: new THREE.Vector3(445.4, 0.8, mz), radius: 22 });

    // 4. Twin Wide 4-Track Steel Truss Railway Bridges over Subarnarekha River (North Z = -96.65 & South Z = +376.65)
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x3f4954, metalness: 0.72, roughness: 0.36 });
    for (const rz of [-96.65, 376.65]) {
      this.makeBox(28, 0.55, 13.8, 0x585d63, RIVER_X, 0.92, rz, { collide: false });
      for (const sz of [rz - 6.7, rz + 6.7]) {
        this.makeBox(28, 0.4, 0.32, 0x3f4954, RIVER_X, 4.4, sz, { collide: false, material: steelMat });
        for (let px = RIVER_X - 12; px <= RIVER_X + 12; px += 6) {
          this.makeBox(0.32, 3.6, 0.32, 0x3f4954, px, 2.7, sz, { collide: false, material: steelMat });
        }
      }
      for (let px = RIVER_X - 12; px <= RIVER_X + 12; px += 6) {
        this.makeBox(0.28, 0.28, 13.6, 0x3f4954, px, 4.4, rz, { collide: false, material: steelMat });
      }
    }

    // 5. Complete 4-Track Circular Railway Network + Elevated Concrete Dam Rail Viaduct Pull OVER Lake Road + 6 Trains!
    this.train = new ChandilTrainSystem(this.scene);
    this.buildChandilDamRailViaduct();
  }

  buildChandilDamRailViaduct() {
    if (!this.train) return;
    const deckParts = [];
    const parapetParts = [];
    const abutmentParts = [];
    const pierParts = [];
    const rz = -96.65;
    const segStep = 3.0;

    // Concrete box-girder bridge deck + approach embankment walls from X = -290 to X = -108 (over Lake Road X = -180 at Y = 6.0m)
    for (let x = -290; x < -108; x += segStep) {
      const mx = x + segStep * 0.5;
      const hA = this.train.getBridgeHeightAt(x, rz);
      const hB = this.train.getBridgeHeightAt(x + segStep, rz);
      const my = (hA + hB) * 0.5;
      if (my < 0.08) continue;
      const slope = Math.atan2(hB - hA, segStep);
      const segLen = Math.hypot(segStep, hB - hA) + 0.08;

      const deck = new THREE.BoxGeometry(segLen, 0.62, 13.8);
      deck.rotateZ(slope);
      deck.translate(mx, my - 0.38, rz);
      deckParts.push(deck);

      for (const sz of [-6.76, 6.76]) {
        const wall = new THREE.BoxGeometry(segLen, 0.96, 0.32);
        wall.rotateZ(slope);
        wall.translate(mx, my + 0.48, rz + sz);
        parapetParts.push(wall);
        const rail = new THREE.BoxGeometry(segLen, 0.09, 0.14);
        rail.rotateZ(slope);
        rail.translate(mx, my + 1.02, rz + sz);
        pierParts.push(rail);
      }

      // Solid earth/concrete embankment under gentle approach slopes (leaving X = -202 .. -158 COMPLETELY OPEN for Lake Road traffic!)
      if (mx < -204 || mx > -156) {
        const embH = Math.max(0.2, my - 0.55);
        const emb = new THREE.BoxGeometry(segStep + 0.04, embH, 13.0);
        emb.translate(mx, embH * 0.5, rz);
        abutmentParts.push(emb);
      }
    }

    // Twin Main Portal Bridge Piers straddling Lake Road cleanly outside sidewalks (X = -192 & -168) + intermediate piers
    const pierXs = [-232, -214, -192, -168, -148, -128];
    for (const px of pierXs) {
      const py = this.train.getBridgeHeightAt(px, rz);
      if (py < 1.1) continue;
      const colH = py - 0.55;
      for (const sz of [-4.6, 0, 4.6]) {
        const col = new THREE.BoxGeometry(1.7, colH, 1.7);
        col.translate(px, colH * 0.5, rz + sz);
        pierParts.push(col);
        const cap = new THREE.BoxGeometry(2.3, 0.55, 2.3);
        cap.translate(px, colH - 0.25, rz + sz);
        pierParts.push(cap);
        this.addCollider(px, rz + sz, 1.9, 1.9, 0, py + 0.4, 'viaduct_pier');
      }
      // Crosshead beam tying the 3 columns cleanly under box girder
      const hdr = new THREE.BoxGeometry(1.8, 0.65, 13.6);
      hdr.translate(px, colH - 0.3, rz);
      pierParts.push(hdr);
    }

    // Protect solid embankment approaches so vehicles cannot drive into ramp undersides
    this.addCollider(-246, rz, 82, 13.2, 0, 5.8, 'viaduct_ramp_w');
    this.addCollider(-132, rz, 44, 13.2, 0, 5.8, 'viaduct_ramp_e');

    if (deckParts.length) {
      const deckM = new THREE.Mesh(
        mergeGeometries(deckParts, false),
        new THREE.MeshStandardMaterial({ color: 0x7d838a, map: this.textures.concreteTex, roughness: 0.84, metalness: 0.08 })
      );
      deckM.receiveShadow = true;
      deckM.castShadow = true;
      this.scene.add(deckM);
    }
    if (parapetParts.length) {
      const paraM = new THREE.Mesh(
        mergeGeometries(parapetParts, false),
        new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.82 })
      );
      paraM.castShadow = false;
      paraM.receiveShadow = true;
      this.scene.add(paraM);
    }
    if (abutmentParts.length) {
      const abtM = new THREE.Mesh(
        mergeGeometries(abutmentParts, false),
        new THREE.MeshStandardMaterial({ color: 0x625f59, map: this.textures.concreteTex, roughness: 0.92 })
      );
      abtM.receiveShadow = true;
      this.scene.add(abtM);
    }
    if (pierParts.length) {
      const pierM = new THREE.Mesh(
        mergeGeometries(pierParts, false),
        new THREE.MeshStandardMaterial({ color: 0x5c646d, metalness: 0.25, roughness: 0.65 })
      );
      pierM.castShadow = false;
      pierM.receiveShadow = true;
      this.scene.add(pierM);
    }

    // Twin Steel Girder Clearance & Highway Name Boards above Lake Road (-180, -96.65)
    this.addSign('CHANDIL DAM RAIL VIADUCT', 'CLEARANCE 5.2M • LAKE RD UNDERPASS', -180, 6.25, rz + 7.15, 13.5, 1.35, 0, '#133a63');
    this.addSign('CHANDIL DAM RAIL VIADUCT', '4-TRACK ELEVATED CORRIDOR', -180, 6.25, rz - 7.15, 13.5, 1.35, Math.PI, '#133a63');
  }

  buildTownPropsAndNature() {
    // 1. Modular GTA 6 / Vice City Modern Indian Urban Architecture Helpers (100% Batched / Instanced!)
    const addCityBlockPlaza = (cx, cz, w, d) => {
      pushColoredBox(this._batches.concrete, w + 1.4, 0.08, d + 1.4, 0xd8dde4, cx, 0.016, cz);
      pushColoredBox(this._batches.aoSkirt, w + 0.9, 0.04, d + 0.9, 0x16181c, cx, 0.032, cz);
    };

    const faceDirs = {
      N: { rotY: Math.PI, nx: 0, nz: -1 },
      S: { rotY: 0, nx: 0, nz: 1 },
      E: { rotY: Math.PI / 2, nx: 1, nz: 0 },
      W: { rotY: -Math.PI / 2, nx: -1, nz: 0 },
    };

    const addNeonBar = (batchList, w, h, d, x, y, z, rotY = 0) => {
      pushStaticUVGeo(batchList, new THREE.BoxGeometry(w, h, d), 1, 1, x, y, z, 0, rotY, 0);
    };

    const addModernTower = ({
      x, z, w = 22, d = 16, h = 24, podiumH = 4.6, wallHex = 0xebe6dd, trimHex = 0xcfd6de,
      neon = 'cyan', face = 'S', roofTitle = 'CHANDIL TECH TOWER', roofSub = 'CORPORATE & FINTECH PLAZA', signBg = '#0b1e33',
    }) => {
      const f = faceDirs[face] || faceDirs.S;
      const neonList = neon === 'pink' ? this._batches.neonPink : neon === 'amber' ? this._batches.neonAmber : this._batches.neonCyan;
      const alongZ = face === 'E' || face === 'W';
      const frontSpan = alongZ ? d : w;
      const sideHalf = alongZ ? w * 0.5 : d * 0.5;

      addCityBlockPlaza(x, z, w + 3.2, d + 3.2);
      this.addGroundAmbientSkirt(x, z, w + 0.5, d + 0.5, 0.03, 0.45, trimHex);
      this.addCollider(x, z, w + 0.4, d + 0.4, 0, h + 1.5, 'tower');

      // Double-Height Light Limestone Podium Base + Full Glazed Atrium Frontage + Cantilever Canopy
      pushColoredBox(this._batches.concrete, w + 0.5, podiumH, d + 0.5, 0xd8dee6, x, podiumH * 0.5, z);
      pushStaticUVGeo(this._batches.corpGlass, new THREE.BoxGeometry(w + 0.6, podiumH - 1.1, d + 0.6), 1, 1, x, podiumH * 0.48, z);
      const canopyLen = 3.4;
      pushColoredBox(this._batches.concrete, alongZ ? canopyLen : frontSpan * 0.72, 0.26, alongZ ? frontSpan * 0.72 : canopyLen, 0xebeff4, x + f.nx * (sideHalf + canopyLen * 0.5), podiumH - 0.35, z + f.nz * (sideHalf + canopyLen * 0.5));
      addNeonBar(neonList, alongZ ? 0.16 : frontSpan * 0.72, 0.16, alongZ ? frontSpan * 0.72 : 0.16, x + f.nx * (sideHalf + canopyLen + 0.06), podiumH - 0.35, z + f.nz * (sideHalf + canopyLen + 0.06));

      // Interior-Mapped Curtain Wall Glass Core + Stepped Executive Penthouse Crown
      const isStepped = h >= 21.0;
      const lowerH = isStepped ? Math.round((h - podiumH) * 0.66) : (h - podiumH);
      const lowerMidY = podiumH + lowerH * 0.5;
      pushStaticUVGeo(this._batches.corpGlass, new THREE.BoxGeometry(w - 0.15, lowerH - 0.15, d - 0.15), 1, 1, x, lowerMidY, z);

      // Crisp Architectural Corner Piers + Intermediate Mullion Fins on ALL 4 Sides
      const xPiers = Math.max(3, Math.round(w / 5.5) + 1);
      for (let i = 0; i < xPiers; i++) {
        const pxOff = -w * 0.5 + 0.45 + ((w - 0.9) * i) / (xPiers - 1);
        const pw = (i === 0 || i === xPiers - 1) ? 1.25 : 0.38;
        for (const pzOff of [-d * 0.5 + 0.35, d * 0.5 - 0.35]) {
          pushColoredBox(this._batches.plaster, pw, lowerH + 0.5, 0.85, wallHex, x + pxOff, lowerMidY + 0.15, z + pzOff);
        }
      }
      const zPiers = Math.max(3, Math.round(d / 5.5) + 1);
      for (let j = 1; j < zPiers - 1; j++) {
        const pzOff = -d * 0.5 + 0.45 + ((d - 0.9) * j) / (zPiers - 1);
        for (const pxOff of [-w * 0.5 + 0.35, w * 0.5 - 0.35]) {
          pushColoredBox(this._batches.plaster, 0.85, lowerH + 0.5, 0.38, wallHex, x + pxOff, lowerMidY + 0.15, z + pzOff);
        }
      }
      for (let fy = podiumH + 3.8; fy < podiumH + lowerH; fy += 3.8) {
        pushColoredBox(this._batches.concrete, w + 0.24, 0.34, d + 0.24, trimHex, x, fy, z);
      }

      if (isStepped) {
        const upperH = h - (podiumH + lowerH);
        const uw = w - 2.6;
        const ud = d - 2.6;
        const upperMidY = podiumH + lowerH + upperH * 0.5;
        pushColoredBox(this._batches.concrete, w + 0.5, 0.45, d + 0.5, wallHex, x, podiumH + lowerH + 0.22, z);
        pushStaticUVGeo(this._batches.corpGlass, new THREE.BoxGeometry(uw, upperH, ud), 1, 1, x, upperMidY, z);
        for (const sx of [-uw * 0.5 + 0.4, uw * 0.5 - 0.4]) {
          for (const sz of [-ud * 0.5 + 0.4, ud * 0.5 - 0.4]) {
            pushColoredBox(this._batches.plaster, 0.95, upperH + 0.4, 0.95, wallHex, x + sx, upperMidY, z + sz);
          }
        }
        pushColoredBox(this._batches.concrete, uw + 0.5, 0.72, ud + 0.5, wallHex, x, h + 0.36, z);
        addNeonBar(neonList, alongZ ? 0.18 : uw + 0.58, 0.18, alongZ ? ud + 0.58 : 0.18, x + f.nx * ((alongZ ? uw : ud) * 0.5 + 0.28), h + 0.55, z + f.nz * ((alongZ ? uw : ud) * 0.5 + 0.28));
        addNeonBar(neonList, alongZ ? 0.18 : uw + 0.58, 0.18, alongZ ? ud + 0.58 : 0.18, x - f.nx * ((alongZ ? uw : ud) * 0.5 + 0.28), h + 0.55, z - f.nz * ((alongZ ? uw : ud) * 0.5 + 0.28));
      } else {
        pushColoredBox(this._batches.concrete, w + 0.6, 0.85, d + 0.6, wallHex, x, h + 0.42, z);
        addNeonBar(neonList, alongZ ? 0.18 : w + 0.68, 0.18, alongZ ? d + 0.68 : 0.18, x + f.nx * (sideHalf + 0.32), h + 0.65, z + f.nz * (sideHalf + 0.32));
        addNeonBar(neonList, alongZ ? 0.18 : w + 0.68, 0.18, alongZ ? d + 0.68 : 0.18, x - f.nx * (sideHalf + 0.32), h + 0.65, z - f.nz * (sideHalf + 0.32));
      }
      pushColoredBox(this._batches.concrete, w * 0.36, 1.9, d * 0.32, 0xcad1da, x - w * 0.12, h + 1.65, z - d * 0.10);
      this.addRooftopWaterTank(x + w * 0.18, h + 0.72, z - d * 0.18, 0x1a2838);
      pushColoredBox(this._batches.solid, 0.16, 4.4, 0.16, 0x9aa4b2, x + w * 0.16, h + 2.8, z + d * 0.12);
      addNeonBar(this._batches.neonPink, 0.28, 0.28, 0.28, x + w * 0.16, h + 5.05, z + d * 0.12);

      if (roofTitle) {
        const sW = Math.min(16, frontSpan * 0.72);
        const sDist = isStepped ? ((alongZ ? w - 2.6 : d - 2.6) * 0.5 + 0.36) : (sideHalf + 0.42);
        this.addSign(roofTitle, roofSub, x + f.nx * sDist, h - 0.95, z + f.nz * sDist, sW, 2.4, f.rotY, signBg, '#f4f8ff', true);
      }
    };

    // Sculpted Curved & Stepped Coastal Miami Tower (Curved Glass Drum + Cantilevered Off-White Concrete Balconies!)
    const addCurvedMiamiTower = ({
      x, z, w = 26, d = 18, h = 23.0, wallHex = 0xf2ede3, neon = 'cyan', face = 'N',
      roofTitle = 'BAYVIEW RESIDENCY', roofSub = 'COASTAL SUITES & SKY DECK', signBg = '#0d2238',
    }) => {
      const f = faceDirs[face] || faceDirs.N;
      const neonList = neon === 'pink' ? this._batches.neonPink : neon === 'amber' ? this._batches.neonAmber : this._batches.neonCyan;
      const drumR = Math.min(w, d) * 0.48;
      const drumH = h - 3.6;
      const sideHalf = (face === 'E' || face === 'W') ? w * 0.5 : d * 0.5;
      const frontSpan = (face === 'E' || face === 'W') ? d : w;

      addCityBlockPlaza(x, z, w + 3.4, d + 3.4);
      this.addGroundAmbientSkirt(x, z, w + 0.4, d + 0.4, 0.03, 0.40, 0x9ca4b0);
      this.addCollider(x, z, w, d, 0, h + 1.2, 'miami_tower');

      // Base Cream Concrete Wing + Reflective Blue Glass Cylindrical Core (zero flat dark boxes!)
      pushColoredBox(this._batches.plaster, w * 0.84, h - 4.4, d * 0.72, wallHex, x, (h - 4.4) * 0.5, z);
      pushStaticUVGeo(this._batches.corpGlass, new THREE.BoxGeometry(w * 0.86, h - 7.8, d * 0.74), 1, 1, x, 4.2 + (h - 7.8) * 0.5, z);
      pushStaticUVGeo(this._batches.corpGlass, new THREE.CylinderGeometry(drumR, drumR, drumH, 14), 1, 1, x + f.nx * (d * 0.14), 3.4 + drumH * 0.5, z + f.nz * (d * 0.14));

      // Ground Colonnade Piers framing Sunlit Atrium Lobby
      for (let i = -2; i <= 2; i++) {
        pushColoredBox(this._batches.concrete, 0.72, 4.0, 0.72, 0xf4f0e8, x + i * (w * 0.20), 2.0, z + f.nz * (sideHalf + 0.2));
      }

      // Wraparound Curved Cream Concrete Balcony Rings + Sleek Glass Rail Bands on Every Floor
      for (let by = 4.0; by <= drumH + 2.4; by += 3.4) {
        pushColoredGeo(this._batches.concrete, new THREE.CylinderGeometry(drumR + 1.35, drumR + 1.35, 0.28, 14), 0xf3efe8, x + f.nx * (d * 0.14), by, z + f.nz * (d * 0.14));
        pushColoredBox(this._batches.concrete, w * 0.88 + 1.6, 0.26, d * 0.76 + 1.6, wallHex, x, by, z);
        pushColoredGeo(this._batches.glass, new THREE.CylinderGeometry(drumR + 1.28, drumR + 1.28, 0.86, 14, 1, true), 0x1e3c54, x + f.nx * (d * 0.14), by + 0.56, z + f.nz * (d * 0.14));
      }

      // Stepped Crown Penthouse & Art-Deco Accent Strip + Rooftop AC/Mechanical Box
      pushStaticUVGeo(this._batches.corpGlass, new THREE.CylinderGeometry(drumR * 0.72, drumR * 0.72, 3.6, 12), 1, 1, x, h + 0.4, z);
      pushColoredGeo(this._batches.concrete, new THREE.CylinderGeometry(drumR * 0.78, drumR * 0.78, 0.46, 12), wallHex, x, h + 2.3, z);
      addNeonBar(neonList, w * 0.65, 0.16, 0.16, x + f.nx * (drumR * 0.78), h + 2.55, z + f.nz * (drumR * 0.78), f.rotY);
      pushColoredBox(this._batches.concrete, 4.4, 1.4, 3.2, 0xd8dee6, x - w * 0.22, h + 0.7, z - d * 0.16);
      this.addRooftopWaterTank(x + w * 0.26, h + 0.2, z - d * 0.2, 0x1e4068);
      if (roofTitle) {
        this.addSign(roofTitle, roofSub, x + f.nx * (sideHalf + 0.6), h - 1.2, z + f.nz * (sideHalf + 0.6), Math.min(14, frontSpan * 0.68), 2.1, f.rotY, signBg, '#f2f9ff', true);
      }
    };

    const addNeonShoppingPlaza = ({
      x, z, w = 28, d = 16, h = 11.5, wallHex = 0xeee6da, awningHex = 0xc0395b, neon = 'pink',
      face = 'S', title = 'CHANDIL PLAZA', sub = 'BRANDED RETAIL • FOOD COURT', bg = '#2b102c',
    }) => {
      const f = faceDirs[face] || faceDirs.S;
      const alongZ = face === 'E' || face === 'W';
      const frontSpan = alongZ ? d : w;
      const sideHalf = alongZ ? w * 0.5 : d * 0.5;
      const neonList = neon === 'cyan' ? this._batches.neonCyan : neon === 'amber' ? this._batches.neonAmber : this._batches.neonPink;

      addCityBlockPlaza(x, z, w + 2.8, d + 2.8);
      this.addGroundAmbientSkirt(x, z, w + 0.4, d + 0.4, 0.03, 0.48, 0xb8c0c9);
      this.addCollider(x, z, w, d, 0, h + 1.0, 'plaza');

      // 4-Sided Glazed Showroom Core framed by Protruding Off-White Architectural Pilasters & Cornices (ZERO blank walls!)
      pushColoredBox(this._batches.plaster, w - 0.35, h - 0.2, d - 0.35, wallHex, x, h * 0.5, z);
      pushStaticUVGeo(this._batches.corpGlass, new THREE.BoxGeometry(w - 0.04, h - 4.4, d - 0.04), 1, 1, x, 4.1 + (h - 4.4) * 0.5, z);
      pushStaticUVGeo(this._batches.aptGlass, new THREE.BoxGeometry(w - 0.08, 3.0, d - 0.08), 1, 1, x, 1.7, z);
      for (const pxOff of [-w * 0.5 + 0.55, 0, w * 0.5 - 0.55]) {
        for (const pzOff of [-d * 0.5 + 0.35, d * 0.5 - 0.35]) {
          pushColoredBox(this._batches.plaster, Math.abs(pxOff) < 1 ? 0.8 : 1.3, h + 0.55, 0.85, wallHex, x + pxOff, h * 0.5 + 0.15, z + pzOff);
        }
      }
      for (const pxOff of [-w * 0.5 + 0.35, w * 0.5 - 0.35]) {
        pushColoredBox(this._batches.plaster, 0.85, h + 0.55, 0.85, wallHex, x + pxOff, h * 0.5 + 0.15, z);
      }
      // Wraparound Mid-Floor Sunlit Canopy Ledge + Rooftop Parapet + HVAC Mechanical Box
      pushColoredBox(this._batches.concrete, w + 0.9, 0.36, d + 0.9, 0xf2efe9, x, 3.68, z);
      pushColoredBox(this._batches.concrete, w + 0.9, 0.65, d + 0.9, 0xe8e4dc, x, h + 0.32, z);
      pushColoredBox(this._batches.concrete, w * 0.32, 1.4, d * 0.28, 0xd4dbe2, x + w * 0.18, h + 1.0, z);
      addNeonBar(neonList, alongZ ? 0.22 : frontSpan + 0.6, 0.22, alongZ ? frontSpan + 0.6 : 0.22, x + f.nx * (sideHalf + 0.45), 3.72, z + f.nz * (sideHalf + 0.45));

      const wallPosX = x + f.nx * (sideHalf + 0.05);
      const wallPosZ = z + f.nz * (sideHalf + 0.05);
      this.addCorrugatedAwning(wallPosX + f.nx * 1.1, 3.35, wallPosZ + f.nz * 1.1, frontSpan * 0.88, 2.3, awningHex, alongZ ? 0 : (face === 'N' ? -0.18 : 0.18), f.rotY);

      const bays = Math.max(2, Math.floor(frontSpan / 8));
      for (let bi = 0; bi < bays; bi++) {
        const off = -frontSpan * 0.34 + (frontSpan * 0.68 * bi) / Math.max(1, bays - 1);
        const sx = wallPosX + (alongZ ? 0 : off);
        const sz = wallPosZ + (alongZ ? off : 0);
        this.addShopShutter(sx, 1.55, sz, Math.min(4.8, frontSpan / bays * 0.72), 2.7, f.rotY, bi % 2 === 0 ? 0x8994a0 : 0x6f7c8a);
      }
      this.addACOutdoorUnit(wallPosX - f.nx * 0.02 + (alongZ ? 0 : w * 0.35), h - 2.2, wallPosZ - f.nz * 0.02 + (alongZ ? d * 0.35 : 0), f.rotY);
      this.addRooftopWaterTank(x - w * 0.25, h + 0.65, z - d * 0.2, 0x1a2430);

      this.addSign(title, sub, x + f.nx * (sideHalf + 0.52), h - 1.35, z + f.nz * (sideHalf + 0.52), Math.min(18, frontSpan * 0.76), 2.4, f.rotY, bg, '#fff5fa', true);
    };

    const addBalconyApartmentTower = ({
      x, z, w = 22, d = 16, h = 17.5, wallHex = 0xf0eae0, trimHex = 0xdfe4ea, face = 'S',
    }) => {
      const f = faceDirs[face] || faceDirs.S;
      const alongZ = face === 'E' || face === 'W';
      const frontSpan = alongZ ? d : w;
      const sideHalf = alongZ ? w * 0.5 : d * 0.5;

      addCityBlockPlaza(x, z, w + 2.6, d + 2.6);
      this.addGroundAmbientSkirt(x, z, w + 0.4, d + 0.4, 0.03, 0.50, 0xb8826a);
      this.addCollider(x, z, w, d, 0, h + 1.0, 'apartment');

      // 4-Sided Sunlit Cream Masonry Core + Recessed Apartment Windows on ALL 4 Sides
      pushColoredBox(this._batches.plaster, w - 0.35, h - 0.2, d - 0.35, wallHex, x, h * 0.5, z);
      pushStaticUVGeo(this._batches.aptGlass, new THREE.BoxGeometry(w - 0.04, h - 3.9, d - 0.04), 1, 1, x, 3.6 + (h - 3.9) * 0.5, z);
      for (const pxOff of [-w * 0.5 + 0.55, 0, w * 0.5 - 0.55]) {
        for (const pzOff of [-d * 0.5 + 0.35, d * 0.5 - 0.35]) {
          pushColoredBox(this._batches.plaster, Math.abs(pxOff) < 1 ? 0.75 : 1.35, h + 0.4, 0.85, wallHex, x + pxOff, h * 0.5, z + pzOff);
        }
      }
      for (const pxOff of [-w * 0.5 + 0.35, w * 0.5 - 0.35]) {
        pushColoredBox(this._batches.plaster, 0.85, h + 0.4, 0.85, wallHex, x + pxOff, h * 0.5, z);
      }

      // Wraparound Cream Concrete Floor Ledges on ALL 4 Sides + Cantilevered Street-Facing Miami Balconies
      for (let by = 3.8; by < h - 1.5; by += 3.4) {
        pushColoredBox(this._batches.concrete, w + 0.75, 0.22, d + 0.75, 0xeeebe4, x, by, z);
        const bx = x + f.nx * (sideHalf + 0.72);
        const bz = z + f.nz * (sideHalf + 0.72);
        pushColoredBox(this._batches.concrete, alongZ ? 1.48 : frontSpan * 0.84, 0.24, alongZ ? frontSpan * 0.84 : 1.48, 0xf2efe8, bx, by, bz);
        pushColoredBox(this._batches.glass, alongZ ? 0.08 : frontSpan * 0.84, 0.92, alongZ ? frontSpan * 0.84 : 0.08, 0x3b6a8c, x + f.nx * (sideHalf + 1.40), by + 0.56, z + f.nz * (sideHalf + 1.40));
        pushColoredBox(this._batches.solid, alongZ ? 0.08 : frontSpan * 0.84, 0.10, alongZ ? frontSpan * 0.84 : 0.08, 0x2a333d, x + f.nx * (sideHalf + 1.40), by + 1.04, z + f.nz * (sideHalf + 1.40));
      }
      this.addShopShutter(x + f.nx * (sideHalf + 0.06) + (alongZ ? 0 : -frontSpan * 0.24), 1.55, z + f.nz * (sideHalf + 0.06) + (alongZ ? -frontSpan * 0.24 : 0), 4.0, 2.7, f.rotY, 0x848f9c);
      this.addShopShutter(x + f.nx * (sideHalf + 0.06) + (alongZ ? 0 : frontSpan * 0.24), 1.55, z + f.nz * (sideHalf + 0.06) + (alongZ ? frontSpan * 0.24 : 0), 4.0, 2.7, f.rotY, 0x76828f);

      pushColoredBox(this._batches.concrete, w + 0.7, 0.55, d + 0.7, trimHex, x, h + 0.26, z);
      pushColoredBox(this._batches.plaster, w * 0.34, 2.6, d * 0.36, wallHex, x - w * 0.20, h + 1.55, z);
      pushColoredBox(this._batches.concrete, w * 0.38, 0.32, d * 0.40, trimHex, x - w * 0.20, h + 2.95, z);
      this.addRooftopWaterTank(x + w * 0.24, h + 0.52, z - d * 0.22, 0x161b22);
      this.addRooftopWaterTank(x + w * 0.24, h + 0.52, z + d * 0.16, 0x1d4776);
      this.addACOutdoorUnit(x - f.nx * (sideHalf + 0.14), h * 0.52, z - f.nz * (sideHalf + 0.14), (f.rotY + Math.PI) % (Math.PI * 2));
    };

    const addStreetCafeBlock = ({
      x, z, w = 18, d = 12, h = 7.2, wallHex = 0xf2e8da, awningHex = 0xc93b5b, face = 'S',
      title = 'VICE BREW CAFE', sub = 'ESPRESSO • BAKERY • GELATO', bg = '#2b1512',
    }) => {
      const f = faceDirs[face] || faceDirs.S;
      const alongZ = face === 'E' || face === 'W';
      const frontSpan = alongZ ? d : w;
      const sideHalf = alongZ ? w * 0.5 : d * 0.5;
      addCityBlockPlaza(x, z, w + 4.4, d + 4.4);
      this.addGroundAmbientSkirt(x, z, w + 0.4, d + 0.4, 0.03, 0.42, 0xb8755c);
      this.addCollider(x, z, w, d, 0, h + 0.8, 'cafe');

      pushColoredBox(this._batches.plaster, w - 0.3, h - 0.2, d - 0.3, wallHex, x, h * 0.5, z);
      pushStaticUVGeo(this._batches.aptGlass, new THREE.BoxGeometry(w - 0.04, h - 1.5, d - 0.04), 1, 1, x, h * 0.48, z);
      for (const sx of [-w * 0.5 + 0.45, w * 0.5 - 0.45]) {
        for (const sz of [-d * 0.5 + 0.45, d * 0.5 - 0.45]) {
          pushColoredBox(this._batches.plaster, 1.15, h + 0.4, 1.15, wallHex, x + sx, h * 0.5, z + sz);
        }
      }
      pushColoredBox(this._batches.concrete, w + 0.7, 0.48, d + 0.7, 0xebebe4, x, h + 0.24, z);
      this.addCorrugatedAwning(x + f.nx * (sideHalf + 1.25), 3.38, z + f.nz * (sideHalf + 1.25), frontSpan * 0.90, 2.5, awningHex, alongZ ? 0 : (face === 'N' ? -0.18 : 0.18), f.rotY);
      addNeonBar(this._batches.neonAmber, alongZ ? 0.16 : frontSpan * 0.82, 0.12, alongZ ? frontSpan * 0.82 : 0.16, x + f.nx * (sideHalf + 0.2), 3.15, z + f.nz * (sideHalf + 0.2));

      // Outdoor Patio Tables & Tropical Umbrellas cleanly under sidewalk plaza zone
      for (const tOff of [-frontSpan * 0.28, frontSpan * 0.28]) {
        const tx = x + f.nx * (sideHalf + 2.3) + (alongZ ? 0 : tOff);
        const tz = z + f.nz * (sideHalf + 2.3) + (alongZ ? tOff : 0);
        pushColoredBox(this._batches.wood, 1.15, 0.10, 1.15, 0x8b5a34, tx, 0.78, tz);
        pushColoredBox(this._batches.solid, 0.12, 0.76, 0.12, 0x2a3038, tx, 0.39, tz);
        pushColoredBox(this._batches.solid, 0.08, 2.25, 0.08, 0xd0d6de, tx, 1.12, tz);
        pushColoredBox(this._batches.corrugated, 2.05, 0.16, 2.05, 0x0ea5e9, tx, 2.28, tz);
      }
      this.addRooftopWaterTank(x - w * 0.24, h + 0.48, z - d * 0.2, 0x1a1e24);
      this.addSign(title, sub, x + f.nx * (sideHalf + 0.36), h - 1.25, z + f.nz * (sideHalf + 0.36), Math.min(13, frontSpan * 0.72), 1.8, f.rotY, bg, '#ffdf9a', true);
    };

    const addCityBillboard = (bx, bz, w, h, rotY, title, sub, bg, fg, neon = 'cyan') => {
      const nX = Math.sin(rotY);
      const nZ = Math.cos(rotY);
      const neonList = neon === 'pink' ? this._batches.neonPink : neon === 'amber' ? this._batches.neonAmber : this._batches.neonCyan;
      pushColoredBox(this._batches.solid, 0.56, 7.2, 0.56, 0x262e38, bx, 3.6, bz);
      this.addCollider(bx, bz, 0.75, 0.75, 0, 7.2, 'pole');
      const boardY = 7.4 + h * 0.5;
      pushColoredBox(this._batches.solid, Math.abs(nX) > 0.5 ? 0.28 : w + 0.35, h + 0.35, Math.abs(nX) > 0.5 ? w + 0.35 : 0.28, 0x1d242c, bx, boardY, bz);
      addNeonBar(neonList, Math.abs(nX) > 0.5 ? 0.34 : w + 0.42, 0.14, Math.abs(nX) > 0.5 ? w + 0.42 : 0.34, bx, boardY + h * 0.5 + 0.16, bz);
      this.addSign(title, sub, bx + nX * 0.18, boardY, bz + nZ * 0.18, w, h, rotY, bg, fg, true);
      this.addSign(title, sub, bx - nX * 0.18, boardY, bz - nZ * 0.18, w, h, rotY + Math.PI, bg, fg, true);
    };

    // --- DENSE REALISTIC CHANDIL / VICE CITY DOWNTOWN BLOCKS (Clear of all landmarks, roads & spawns!) ---
    // North-Central-West (next to West Villa, south of Dam Halt station)
    addStreetCafeBlock({ x: -28, z: -22, w: 18, d: 11, h: 7.4, face: 'S', title: 'CHAI & BREW CAFE', sub: '24x7 ESPRESSO • SNACKS • BAZAAR', awningHex: 0x9b2c3e });
    addBalconyApartmentTower({ x: -28, z: -42, w: 20, d: 13, h: 14.8, wallHex: 0xd9cbb8, face: 'E' });
    addNeonShoppingPlaza({ x: -124, z: -24, w: 16, d: 12, h: 10.2, wallHex: 0xe2d4c2, neon: 'cyan', face: 'S', title: 'CHANDIL MOTORS', sub: 'SUPERBIKE SHOWROOM & GEAR', bg: '#0c2236' });
    addBalconyApartmentTower({ x: -146, z: -66, w: 28, d: 14, h: 13.6, wallHex: 0xcfc4b4, face: 'E' });

    // North-Central-East Financial & Cyber Core (clear of Riya House X:54..98 & Town Helipad 165,-80)
    addModernTower({ x: 32, z: -28, w: 22, d: 16, h: 26.5, neon: 'cyan', face: 'S', roofTitle: 'JHARKHAND TECH TOWER', roofSub: 'CORPORATE HQ • LEVEL 7' });
    addModernTower({ x: 32, z: -66, w: 24, d: 16, h: 22.0, neon: 'amber', face: 'W', roofTitle: 'SUBARNAREKHA FINTECH', roofSub: 'BUSINESS CENTRE', signBg: '#1c1824' });
    addNeonShoppingPlaza({ x: 126, z: -28, w: 24, d: 16, h: 13.2, wallHex: 0xebdcd0, neon: 'pink', face: 'S', title: 'VICE BAY PLAZA', sub: 'FASHION • GAMING • LOUNGE', awningHex: 0x0e7490 });
    addBalconyApartmentTower({ x: 96, z: -66, w: 32, d: 14, h: 16.5, wallHex: 0xd6c8b8, face: 'N' });

    // Downtown West Core (between River X=-84 & Central Main X=0, Z=14..128)
    addNeonShoppingPlaza({ x: -42, z: 28, w: 34, d: 15, h: 13.8, wallHex: 0xefe1d4, neon: 'pink', face: 'N', title: 'MALL OF CHANDIL', sub: 'SHOPPING • FOOD COURT • AC ARCADE', awningHex: 0xc0266a });
    addModernTower({ x: -28, z: 66, w: 20, d: 18, h: 24.0, neon: 'cyan', face: 'E', roofTitle: 'NEXUS CORPORATE PLAZA', roofSub: 'OFFICES & ATRIUM' });
    addBalconyApartmentTower({ x: -60, z: 68, w: 20, d: 18, h: 18.2, wallHex: 0xdecbb6, face: 'N' });
    addStreetCafeBlock({ x: -42, z: 108, w: 32, d: 15, h: 9.8, face: 'S', title: 'BOMBAY BAKERS & GYM', sub: 'ROOFTOP FITNESS • PASTRIES & COFFEE', awningHex: 0x2a5d46 });

    // Downtown East Core (East of X=0, South of Z=0; clear of Truck @(52,11) & Police Station @(114..166, 2..62))
    addModernTower({ x: 30, z: 34, w: 20, d: 16, h: 29.0, neon: 'cyan', face: 'N', roofTitle: 'CHANDIL SKYLINE HQ', roofSub: 'CENTRAL FINANCIAL TOWER' });
    addNeonShoppingPlaza({ x: 74, z: 34, w: 26, d: 16, h: 14.0, wallHex: 0xf0ddd2, neon: 'pink', face: 'N', title: 'INOX CINEPLEX • IMAX', sub: 'BOLLYWOOD & HOLLYWOOD MOVIES', bg: '#2c0f28', awningHex: 0x86198f });
    addBalconyApartmentTower({ x: 36, z: 74, w: 26, d: 18, h: 19.2, wallHex: 0xdccbb8, face: 'W' });
    addModernTower({ x: 84, z: 74, w: 22, d: 18, h: 21.5, neon: 'amber', face: 'W', roofTitle: 'EMERALD IT PARK', roofSub: 'SOFTWARE & CLOUD LABS', wallHex: 0xc8d4df });
    addNeonShoppingPlaza({ x: 52, z: 112, w: 42, d: 14, h: 11.4, wallHex: 0xe6dacb, neon: 'amber', face: 'S', title: 'CAMPUS GATE GALLERIA', sub: 'BOOKSTORE • TECH • CAFE', bg: '#1e2230', awningHex: 0x1d4ed8 });
    addNeonShoppingPlaza({ x: 138, z: 96, w: 30, d: 22, h: 14.2, wallHex: 0xe0d2c0, neon: 'cyan', face: 'E', title: 'SBI CITY PLAZA & ATM', sub: 'BANKING • SUPERMARKET • CLINIC', bg: '#0c233a', awningHex: 0x0f766e });

    // Waterfront Marina West Plaza (North of OYO Z=74, facing NH-32 & Lake Rd)
    addModernTower({ x: -138, z: 28, w: 24, d: 15, h: 20.5, neon: 'cyan', face: 'N', roofTitle: 'AQUA MARINA TOWERS', roofSub: 'WATERFRONT OFFICES' });
    addStreetCafeBlock({ x: -138, z: 54, w: 24, d: 13, h: 8.6, face: 'W', title: 'PALM COAST BISTRO', sub: 'SEASIDE VIBES • FRESH SHAKES', awningHex: 0x0891b2 });

    // Airport Boulevard Neon District (North of Ram Mandir Z=12, South of Train Viaduct Z=-88)
    addModernTower({ x: 230, z: -30, w: 32, d: 16, h: 21.0, neon: 'amber', face: 'S', roofTitle: 'CHANDIL AERO PLAZA', roofSub: 'BUSINESS HOTEL & SUITES', signBg: '#1c1828' });
    addNeonShoppingPlaza({ x: 210, z: -60, w: 22, d: 14, h: 11.5, wallHex: 0xe6d8ca, neon: 'cyan', face: 'W', title: 'DUTY FREE ARCADE', sub: 'ELECTRONICS & LOUNGE', bg: '#0d2638', awningHex: 0x0369a1 });
    addModernTower({ x: 250, z: -60, w: 22, d: 14, h: 17.5, neon: 'pink', face: 'E', roofTitle: 'AIRPORT CYBER HUB', roofSub: 'GLOBAL CARGO & IT', signBg: '#24112e' });

    // South Midtown Residential & Commercial Belts (Miami/GTA6 Sunlit Skyline framing South Town Blvd & Crossroads!)
    addCurvedMiamiTower({ x: -242, z: 300, w: 36, d: 18, h: 20.5, wallHex: 0xf4efe6, neon: 'cyan', face: 'N', roofTitle: 'OCEAN DRIVE RESIDENCES', roofSub: 'SOUTH TOWN BOULEVARD • SUITES', signBg: '#0b2238' });
    addStreetCafeBlock({ x: -206, z: 298, w: 18, d: 14, h: 8.2, face: 'N', title: 'CLUB SIDE GRILL', sub: 'LATE NIGHT BURGERS & MOJITOS', awningHex: 0xbe185d });
    addBalconyApartmentTower({ x: -140, z: 178, w: 24, d: 18, h: 16.5, wallHex: 0xf0e8dc, face: 'W' });
    addCurvedMiamiTower({ x: -140, z: 222, w: 24, d: 18, h: 23.0, wallHex: 0xf2ece2, neon: 'cyan', face: 'S', roofTitle: 'RIVERFRONT BAY TOWERS', roofSub: 'CROSSROADS PLAZA • CONDOS' });
    addNeonShoppingPlaza({ x: -140, z: 300, w: 30, d: 18, h: 13.4, wallHex: 0xf0e6d8, neon: 'amber', face: 'N', title: 'SOUTH TOWN MART', sub: '24/7 GROCERY & PHARMACY', bg: '#1e2838' });
    addCurvedMiamiTower({ x: 108, z: 176, w: 26, d: 18, h: 24.5, wallHex: 0xede8df, neon: 'pink', face: 'W', roofTitle: 'PARKSIDE VIEW TOWER', roofSub: 'COMMERCIAL SUITES', signBg: '#29122e' });
    addStreetCafeBlock({ x: 146, z: 176, w: 22, d: 16, h: 8.8, face: 'N', title: 'AMUSEMENT BAZAAR CAFE', sub: 'ICE CREAM • PIZZA • COLD COFFEE', awningHex: 0xd97706 });
    addBalconyApartmentTower({ x: 128, z: 222, w: 34, d: 18, h: 18.8, wallHex: 0xf2e8da, face: 'E' });
    addNeonShoppingPlaza({ x: -46, z: 300, w: 32, d: 18, h: 13.2, wallHex: 0xf1e8dc, neon: 'cyan', face: 'N', title: 'BYPASS HYPERMART', sub: 'ELECTRONICS & DINING', bg: '#0c2336' });
    addBalconyApartmentTower({ x: 46, z: 300, w: 32, d: 18, h: 19.2, wallHex: 0xeee4d6, face: 'N' });
    addCurvedMiamiTower({ x: 112, z: 300, w: 32, d: 18, h: 22.0, wallHex: 0xede9e2, neon: 'amber', face: 'N', roofTitle: 'GRAND TRADE CENTRE', roofSub: 'SOUTH TOWN SKYLINE PLAZA', signBg: '#182436' });

    // Glowing Street & Plaza Billboards (pop softly at night with HDR Bloom!)
    addCityBillboard(-16, -15, 7.6, 3.2, Math.PI * 0.25, 'CHANDIL CYBER CITY', '24x7 OPEN WORLD • DRIVE & EXPLORE', '#0b1e36', '#45e6ff', 'cyan');
    addCityBillboard(16, 15, 7.6, 3.2, -Math.PI * 0.75, 'VICE BAZAAR & INOX', 'FOOD • GAMES • CLUB CHANDIL', '#2c0f2e', '#ff64b8', 'pink');
    addCityBillboard(196, -15, 8.2, 3.4, Math.PI * 0.22, 'RAM MANDIR & AERO HUB', 'AYODHYA DHAM • NATIONAL AIRPORT ✈', '#2b160a', '#ffd369', 'amber');
    addCityBillboard(-164, 122, 7.4, 3.0, Math.PI * 0.75, 'AQUA WORLD & CLUB VIP', 'WAVES • SLIDES • DJ KABIR LIVE', '#0a2238', '#4be8ff', 'cyan');

    // Instanced Curbside Parked Cars cleanly inside paved bays (4 Draw Calls for 16 Sleek Metallic Cars!)
    const parkedSpecs = [
      { x: -24, z: -12.6, yaw: Math.PI / 2, col: 0xd9383a, suv: false },
      { x: -34, z: -12.6, yaw: Math.PI / 2, col: 0x2563eb, suv: true },
      { x: 24, z: -12.6, yaw: -Math.PI / 2, col: 0xe2e8f0, suv: false },
      { x: 40, z: -12.6, yaw: -Math.PI / 2, col: 0x1e293b, suv: true },
      { x: 122, z: -12.6, yaw: -Math.PI / 2, col: 0xf59e0b, suv: false },
      { x: 224, z: -12.6, yaw: Math.PI / 2, col: 0x0f766e, suv: true },
      { x: -50, z: 12.6, yaw: Math.PI / 2, col: 0xf43f5e, suv: false },
      { x: -138, z: 12.6, yaw: Math.PI / 2, col: 0x38bdf8, suv: false },
      { x: 28, z: 12.6, yaw: -Math.PI / 2, col: 0x475569, suv: true },
      { x: 76, z: 12.6, yaw: -Math.PI / 2, col: 0xdc2626, suv: false },
      { x: 12.8, z: 24, yaw: 0, col: 0xfafafa, suv: false },
      { x: 12.8, z: 68, yaw: Math.PI, col: 0x1d4ed8, suv: true },
      { x: -12.8, z: 54, yaw: Math.PI, col: 0x64748b, suv: false },
      { x: 112, z: 128.4, yaw: -Math.PI / 2, col: 0xeab308, suv: true },
      { x: -46, z: 271.5, yaw: Math.PI / 2, col: 0x0284c7, suv: false },
      { x: 50, z: 271.5, yaw: -Math.PI / 2, col: 0x334155, suv: true },
    ];
    // Instanced Curbside Parked Cars: contoured unified bodies + dark tinted glass + dark tyres + contact shadows (low-poly!)
    const buildParkedCarGeos = () => {
      const toNon = (g) => {
        const ng = g.index ? g.toNonIndexed() : g;
        if (ng !== g) g.dispose();
        return ng;
      };
      const lowerSh = new THREE.Shape();
      lowerSh.moveTo(-2.14, 0.36);
      lowerSh.lineTo(-1.66, 0.36);
      lowerSh.absarc(-1.30, 0.36, 0.39, Math.PI, 0, true);
      lowerSh.lineTo(0.92, 0.36);
      lowerSh.absarc(1.30, 0.36, 0.39, Math.PI, 0, true);
      lowerSh.lineTo(2.14, 0.36);
      lowerSh.lineTo(2.16, 0.74);
      lowerSh.lineTo(1.88, 0.86);
      lowerSh.lineTo(0.92, 0.98);
      lowerSh.lineTo(-1.38, 1.00);
      lowerSh.lineTo(-2.12, 0.92);
      lowerSh.closePath();
      const lowerGeo = toNon(new THREE.ExtrudeGeometry(lowerSh, { depth: 1.76, bevelEnabled: false, curveSegments: 6 }));
      lowerGeo.translate(0, 0, -0.88);
      lowerGeo.rotateY(-Math.PI / 2);

      // Solid painted upper cabin with integrated A/B/C pillars & roof (no floating roof!)
      const cabSh = new THREE.Shape();
      cabSh.moveTo(-1.34, 0.96);
      cabSh.lineTo(0.90, 0.96);
      cabSh.lineTo(0.42, 1.46);
      cabSh.lineTo(-0.82, 1.46);
      cabSh.closePath();
      const cabGeo = toNon(new THREE.ExtrudeGeometry(cabSh, { depth: 1.46, bevelEnabled: false, curveSegments: 1 }));
      cabGeo.translate(0, 0, -0.73);
      cabGeo.rotateY(-Math.PI / 2);
      const bodyGeo = mergeGeometries([lowerGeo, cabGeo], false);
      lowerGeo.dispose();
      cabGeo.dispose();

      // Dark tinted reflective greenhouse glass wrap (windshield, rear window, left/right side glass)
      const fWin = new THREE.BoxGeometry(1.34, 0.44, 0.06);
      fWin.rotateX(-0.76);
      fWin.translate(0, 1.21, 0.67);
      const rWin = new THREE.BoxGeometry(1.32, 0.44, 0.06);
      rWin.rotateX(0.79);
      rWin.translate(0, 1.21, -1.07);
      const sideGlass = new THREE.BoxGeometry(1.50, 0.34, 1.16);
      sideGlass.translate(0, 1.21, -0.20);
      const glassGeo = mergeGeometries([fWin, rWin, sideGlass].map(toNon), false);

      // Dark lower bumpers, grille & wheel-well liners
      const bF = new THREE.BoxGeometry(1.80, 0.16, 0.14);
      bF.translate(0, 0.38, 2.15);
      const bR = new THREE.BoxGeometry(1.80, 0.16, 0.14);
      bR.translate(0, 0.38, -2.14);
      const grille = new THREE.BoxGeometry(1.16, 0.24, 0.06);
      grille.translate(0, 0.64, 2.16);
      const underPan = new THREE.BoxGeometry(1.42, 0.12, 3.70);
      underPan.translate(0, 0.36, 0);
      const trimGeo = mergeGeometries([bF, bR, grille, underPan].map(toNon), false);

      // Dark tyre + recessed alloy hub in one vertex-colored wheel geometry
      const wTyre = toNon(new THREE.CylinderGeometry(0.35, 0.35, 0.22, 10));
      wTyre.rotateZ(Math.PI / 2);
      const wRim = toNon(new THREE.CylinderGeometry(0.20, 0.20, 0.235, 8));
      wRim.rotateZ(Math.PI / 2);
      const colorFill = (geo, r, g, b) => {
        const cnt = geo.attributes.position.count;
        const arr = new Float32Array(cnt * 3);
        for (let i = 0; i < cnt; i++) { arr[i * 3] = r; arr[i * 3 + 1] = g; arr[i * 3 + 2] = b; }
        geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      };
      colorFill(wTyre, 0.08, 0.09, 0.10);
      colorFill(wRim, 0.62, 0.66, 0.72);
      const wheelGeo = mergeGeometries([wTyre, wRim], false);
      wTyre.dispose();
      wRim.dispose();
      return { bodyGeo, glassGeo, trimGeo, wheelGeo };
    };
    const { bodyGeo: parkBodyGeo, glassGeo: parkGlassGeo, trimGeo: parkTrimGeo, wheelGeo: parkWheelGeo } = buildParkedCarGeos();
    const parkBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.64, roughness: 0.18, envMapIntensity: 1.75 });
    const parkGlassMat = new THREE.MeshStandardMaterial({ color: 0x0b1824, metalness: 0.74, roughness: 0.06, envMapIntensity: 2.25 });
    const parkTrimMat = new THREE.MeshStandardMaterial({ color: 0x161a20, roughness: 0.85 });
    const parkWheelMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.35 });
    const pcDummy = new THREE.Object3D();
    const pwDummy = new THREE.Object3D();
    const psDummy = new THREE.Object3D();
    const pColor = new THREE.Color();
    for (const halfSpecs of [parkedSpecs.filter((p) => p.x < 0), parkedSpecs.filter((p) => p.x >= 0)]) {
      if (!halfSpecs.length) continue;
      const pBodyInst = new THREE.InstancedMesh(parkBodyGeo, parkBodyMat, halfSpecs.length);
      const pGlassInst = new THREE.InstancedMesh(parkGlassGeo, parkGlassMat, halfSpecs.length);
      const pTrimInst = new THREE.InstancedMesh(parkTrimGeo, parkTrimMat, halfSpecs.length);
      const pWheelInst = new THREE.InstancedMesh(parkWheelGeo, parkWheelMat, halfSpecs.length * 4);
      const pShadowInst = new THREE.InstancedMesh(VEHICLE_SHADOW_GEO, VEHICLE_SHADOW_MAT, halfSpecs.length);
      pBodyInst.castShadow = false;
      pBodyInst.receiveShadow = true;
      pGlassInst.castShadow = false;
      pGlassInst.receiveShadow = true;
      pShadowInst.userData.noSSAO = true;
      let pwi = 0;
      halfSpecs.forEach((pc, idx) => {
        const sy = pc.suv ? 1.12 : 1.0;
        const sx = pc.suv ? 1.04 : 1.0;
        pushStaticUVGeo(this._batches.apron, new THREE.PlaneGeometry(Math.abs(Math.sin(pc.yaw)) > 0.5 ? 5.2 : 2.6, Math.abs(Math.sin(pc.yaw)) > 0.5 ? 2.6 : 5.2), 1, 1, pc.x, 0.020, pc.z, -Math.PI / 2, 0, 0);
        pcDummy.position.set(pc.x, 0, pc.z);
        pcDummy.rotation.set(0, pc.yaw, 0);
        pcDummy.scale.set(sx, sy, 1.0);
        pcDummy.updateMatrix();
        pBodyInst.setMatrixAt(idx, pcDummy.matrix);
        pGlassInst.setMatrixAt(idx, pcDummy.matrix);
        pTrimInst.setMatrixAt(idx, pcDummy.matrix);
        psDummy.position.set(pc.x, 0.036, pc.z);
        psDummy.rotation.set(0, pc.yaw, 0);
        psDummy.scale.set(2.35 * sx, 1, 4.75);
        psDummy.updateMatrix();
        pShadowInst.setMatrixAt(idx, psDummy.matrix);
        pColor.setHex(pc.col);
        pBodyInst.setColorAt(idx, pColor);
        for (const [wx, wz] of [[-0.86, 1.30], [0.86, 1.30], [-0.86, -1.30], [0.86, -1.30]]) {
          const cosY = Math.cos(pc.yaw);
          const sinY = Math.sin(pc.yaw);
          pwDummy.position.set(pc.x + wx * sx * cosY + wz * sinY, 0.35, pc.z - wx * sx * sinY + wz * cosY);
          pwDummy.rotation.set(0, pc.yaw, 0);
          pwDummy.updateMatrix();
          pWheelInst.setMatrixAt(pwi++, pwDummy.matrix);
        }
        this.addCollider(pc.x, pc.z, Math.abs(Math.sin(pc.yaw)) > 0.5 ? 4.3 : 2.1, Math.abs(Math.sin(pc.yaw)) > 0.5 ? 2.1 : 4.3, 0, 1.8, 'parked_car');
      });
      if (pBodyInst.instanceColor) pBodyInst.instanceColor.needsUpdate = true;
      for (const inst of [pBodyInst, pGlassInst, pTrimInst, pWheelInst, pShadowInst]) {
        inst.computeBoundingBox();
        inst.computeBoundingSphere();
      }
      pTrimInst.receiveShadow = true;
      pWheelInst.receiveShadow = true;
      this.scene.add(pBodyInst, pGlassInst, pTrimInst, pWheelInst, pShadowInst);
    }

    const poleXs = [-165, -130, -85, -40, 20, 80, 140];
    for (let i = 0; i < poleXs.length; i++) {
      const px = poleXs[i];
      const pz = -10.5;
      this.makeBox(0.24, 7.6, 0.24, 0x5c6066, px, 3.8, pz, { map: this.textures.concreteTex, collide: true, tag: 'pole' });
      this.addGroundAmbientSkirt(px, pz, 0.44, 0.44, 0.025, 0);
      this.makeBox(1.85, 0.12, 0.12, 0x45494e, px, 7.3, pz, { collide: false });
      for (const wz of [-0.7, 0.0, 0.7]) {
        this.makeBox(0.10, 0.20, 0.10, 0xd8dce2, px, 7.42, pz + wz, { collide: false });
      }
      if (i % 2 === 1) {
        this.makeBox(0.72, 1.05, 0.56, 0x4e565e, px, 5.1, pz + 0.38, { collide: false }); // Pole transformer
      }
      if (i < poleXs.length - 1) {
        const nx = poleXs[i + 1];
        for (const wz of [-0.7, 0.0, 0.7]) {
          this.addElectricalCableSpan(new THREE.Vector3(px, 7.50, pz + wz), new THREE.Vector3(nx, 7.50, pz + wz), 0.78, 0.024);
        }
      }
    }
    // Service feeder cables from poles to West Villa, Upper Villa, OYO & Town Bazaar rooftops
    this.addElectricalCableSpan(new THREE.Vector3(-85, 7.48, -10.5), new THREE.Vector3(-65, 5.05, -24.0), 0.65, 0.022);
    this.addElectricalCableSpan(new THREE.Vector3(-130, 7.48, -10.5), new THREE.Vector3(-128, 7.55, -20.0), 0.55, 0.022);
    this.addElectricalCableSpan(new THREE.Vector3(80, 7.48, -10.5), new THREE.Vector3(75, 4.45, -29.0), 0.65, 0.022);
    this.addElectricalCableSpan(new THREE.Vector3(-40, 7.48, -10.5), new THREE.Vector3(-30, 6.25, -20.5), 0.55, 0.022);
    this.addElectricalCableSpan(new THREE.Vector3(20, 7.48, -10.5), new THREE.Vector3(28, 8.20, -22.0), 0.55, 0.022);

    // Height-and-Slope Jharkhand Terrain Material (Fast 3-Tap World-Space Grass, Laterite Soil & Craggy Rock Strata)
    const jharkhandTerrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.04,
    });
    jharkhandTerrainMat.customProgramCacheKey = () => 'chandil-terrain';
    jharkhandTerrainMat.onBeforeCompile = (shader) => {
      shader.uniforms.uRockMap = { value: this.textures.rockTex };
      shader.uniforms.uRockNormalMap = { value: this.textures.rockNormalTex };
      shader.uniforms.uGroundMap = { value: this.textures.groundTex };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTerrainPos;\nvarying vec3 vTerrainNorm;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vTerrainPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vTerrainNorm = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uRockMap;
          uniform sampler2D uRockNormalMap;
          uniform sampler2D uGroundMap;
          varying vec3 vTerrainPos;
          varying vec3 vTerrainNorm;`
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 tN = normalize(vTerrainNorm);
          vec3 aN = abs(tN);
          float slope = 1.0 - clamp(tN.y, 0.0, 1.0);
          float elev = vTerrainPos.y;

          vec2 uvRock = (aN.x > aN.z && aN.x > aN.y) ? vTerrainPos.zy * 0.045 : (aN.z > aN.y ? vTerrainPos.xy * 0.045 : vTerrainPos.xz * 0.045);
          vec3 grassTexel = texture2D(uGroundMap, vTerrainPos.xz * 0.075).rgb;
          vec3 rockTexel = texture2D(uRockMap, uvRock).rgb;

          // Organic irregular rock strata & Dalma hillside vegetation patches (zero uniform zebra stripes!)
          float macroVar = sin(vTerrainPos.x * 0.024 + cos(vTerrainPos.z * 0.029) * 1.8) * 0.5 + 0.5;
          float microVar = sin((elev + macroVar * 14.0) * 0.34 + cos(vTerrainPos.z * 0.06) * 2.2) * 0.5 + 0.5;
          rockTexel *= mix(vec3(0.80, 0.75, 0.68), vec3(1.12, 1.06, 0.96), microVar * 0.75 + macroVar * 0.25);

          vec3 hillForest = grassTexel * mix(vec3(0.80, 0.94, 0.76), vec3(0.68, 0.84, 0.58), clamp(elev / 38.0, 0.0, 1.0));
          vec3 lateriteSoil = vec3(0.16, 0.095, 0.052) * (0.85 + 0.30 * microVar);

          float slopeExposure = slope + smoothstep(18.0, 48.0, elev) * (0.28 + 0.16 * macroVar);
          float rockWeight = smoothstep(0.24, 0.52, slopeExposure);
          float dirtWeight = smoothstep(0.10, 0.26, slope) * (1.0 - smoothstep(0.30, 0.52, slope)) * (1.0 - smoothstep(18.0, 38.0, elev));

          vec3 lowerBio = mix(hillForest, lateriteSoil, clamp(dirtWeight * 0.82, 0.0, 1.0));
          diffuseColor.rgb = mix(lowerBio, rockTexel, rockWeight);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          vec3 tNR = normalize(vTerrainNorm);
          float slopeR = 1.0 - clamp(tNR.y, 0.0, 1.0);
          float rw = smoothstep(0.24, 0.52, slopeR + smoothstep(18.0, 48.0, vTerrainPos.y) * 0.32);
          roughnessFactor = mix(0.94, 0.76, rw);`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec3 tNN = normalize(vTerrainNorm);
          vec3 aNN = abs(tNN);
          vec2 uvRockN = (aNN.x > aNN.z && aNN.x > aNN.y) ? vTerrainPos.zy * 0.048 : (aNN.z > aNN.y ? vTerrainPos.xy * 0.048 : vTerrainPos.xz * 0.048);
          float nw = smoothstep(0.14, 0.48, (1.0 - clamp(tNN.y, 0.0, 1.0)) + smoothstep(16.0, 44.0, vTerrainPos.y) * 0.32);
          vec3 nTap = texture2D(uRockNormalMap, uvRockN).xyz * 2.0 - 1.0;
          vec3 worldBump = (aNN.x > aNN.z && aNN.x > aNN.y) ? nTap.zyx : (aNN.z > aNN.y ? nTap.xyz : nTap.xzy);
          vec3 viewBump = (viewMatrix * vec4(worldBump, 0.0)).xyz;
          normal = normalize(normal + viewBump * mix(0.18, 1.15, nw));`
        );
    };

    // Soften West Ghat Peak into a gentle landscaped forested hill behind V-fork (no pointy cone!)
    const ghatPeakGeo = new THREE.ConeGeometry(21, 13, 18, 6, false);
    const gpPos = ghatPeakGeo.attributes.position;
    for (let i = 0; i < gpPos.count; i++) {
      const x = gpPos.getX(i);
      let y = gpPos.getY(i);
      const z = gpPos.getZ(i);
      const normY = THREE.MathUtils.clamp((y + 6.5) / 13.0, 0, 1);
      if (normY > 0.58) y -= (normY - 0.58) * 6.2;
      const w = 1.0 + 0.10 * Math.sin(x * 0.18 + y * 0.14) + 0.07 * Math.cos(z * 0.20 - y * 0.12);
      gpPos.setXYZ(i, x * w, y, z * w);
    }
    ghatPeakGeo.computeVertexNormals();
    const gpCols = new Float32Array(gpPos.count * 3).fill(1);
    ghatPeakGeo.setAttribute('color', new THREE.BufferAttribute(gpCols, 3));
    const ghatPeak = new THREE.Mesh(ghatPeakGeo, jharkhandTerrainMat);
    ghatPeak.position.set(-224, 6.2, -155);
    ghatPeak.receiveShadow = true;
    this.scene.add(ghatPeak);
    this.addCylinderCollider(-224, -155, 20.0, 0, 14);

    // 128x128 Exact Heightfield Mountain Mesh (mtnHeights[] drives BOTH visuals & physics = 0.000m error!)
    const segs = this.mtnSegs;
    const mtnGeo = new THREE.PlaneGeometry(2000, 2000, segs, segs);
    mtnGeo.rotateX(-Math.PI / 2);
    const posAttr = mtnGeo.attributes.position;
    this.mtnHeights = new Float32Array(posAttr.count);
    const colors = [];
    const valleyCol = new THREE.Color(0x3a4d2c);
    const forestCol = new THREE.Color(0x2e4223);
    const rockCol = new THREE.Color(0x635d52);
    const cliffCol = new THREE.Color(0x787166);

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const y = this.sampleMountainRaw(vx, vz);
      this.mtnHeights[i] = y;
      posAttr.setY(i, y);

      const c = valleyCol.clone();
      const strata = (Math.sin(y * 0.28 + vx * 0.02) + 1) * 0.5;
      if (y > 8 && y <= 32) {
        c.lerp(forestCol, 0.35).lerp(rockCol, ((y - 8) / 24) * 0.35);
      } else if (y > 32) {
        c.copy(rockCol).lerp(cliffCol, strata * 0.55).lerp(forestCol, 0.22);
      }
      colors.push(c.r, c.g, c.b);
    }
    mtnGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mtnGeo.computeVertexNormals();

    const mtnMesh = new THREE.Mesh(mtnGeo, jharkhandTerrainMat);
    mtnMesh.receiveShadow = true;
    this.scene.add(mtnMesh);

    this.environmentProps = buildEnvironmentProps(this);
  }

  isRoadCorridor(x, z) {
    // Buffer flat terrain cleanly (28m) around ALL city roads, bridges, dam abutments & ghats so mountain triangles NEVER touch road edges!
    if (z >= -232 && z <= -185 && Math.abs(x) <= 185) return true;
    if (z >= -130 && z <= 362) {
      if (Math.abs(z + 111) < 28 && x > -205 && x < 305) return true;
      if (Math.abs(z) < 28 && x > -405 && x < 340) return true;
      if (Math.abs(z - 140) < 28 && x > -330 && x < 305) return true;
      if (Math.abs(z - 260) < 28 && x > -330 && x < 308) return true;
      if (Math.abs(z - 340) < 28 && x > -405 && x < 388) return true;
      if (Math.abs(x) < 28 || Math.abs(x + 180) < 28 || Math.abs(x - 180) < 28 || Math.abs(x - 280) < 28 || Math.abs(x + 304) < 28 || Math.abs(x + 380) < 28) return true;
    }
    if (Math.abs(x - 180) < 28 && z >= 340 && z <= 425) return true;
    if (Math.abs(z + 96.65) < 24 && x >= -300 && x <= -75) return true;
    // Clear West & East Winding Ghat bands (~28m margin exceeds 15.6m grid diagonal cleanly)
    if (this.westGhatSegs.length && queryPolylineHeight(this.westGhatSegs, x, z, 28) >= 0) return true;
    if (this.eastGhatSegs.length && queryPolylineHeight(this.eastGhatSegs, x, z, 28) >= 0) return true;
    if (this.f1Loop?.isOnF1Corridor(x, z, 22.0)) return true;
    // Clear Airport Aprons, Extended Runways, Aviation Approach/Departure Valleys & Railway Station Plazas
    if (x >= 278 && x <= 495 && z >= -95 && z <= 275) return true;
    if (x >= 352 && x <= 464 && z >= -290 && z <= 550) return true; // East T1 Aviation Approach & Climb Valley Funnel!
    if (x >= -610 && x <= -384 && z >= -205 && z <= 445) return true;
    if (x >= -578 && x <= -450 && z >= -360 && z <= 660) return true; // West T2 Aviation Approach & Climb Valley Funnel!
    if (x >= -378 && x <= -304 && z >= 52 && z <= 168) return true;
    if (x >= -84 && x <= -8 && z >= -114 && z <= -56) return true;
    if (x >= 208 && x <= 252 && z >= 6 && z <= 26) return true; // Ayodhya Ram Mandir Drop-off Forecourt
    if (x >= 184 && x <= 276 && z >= 143 && z <= 336) return true; // Chandil 360° Amusement Park (Two Joined Plots + z=260 Tunnel)
    if (x >= -276 && x <= -208 && z >= 146 && z <= 165) return true; // VIP DJ Club Forecourt
    if (x >= -290 && x <= -194 && z >= 12 && z <= 128) return true; // Chandil Aqua World West Resort Parcel
    return false;
  }

  sampleMountainRaw(x, z) {
    if (this.isRoadCorridor(x, z)) return -2.5;

    const dxOut = Math.max(0, x > 540 ? x - 540 : x < -600 ? -600 - x : 0);
    const dzOut = z < -540 ? (-540 - z) : z > 440 ? (z - 440) : 0;
    const rimDist = Math.hypot(dxOut, dzOut);

    const s1 = Math.sin(x * 0.01 + Math.cos(z * 0.008)) * Math.cos(z * 0.009);
    const s2 = Math.sin(x * 0.022 - z * 0.019) * 0.45;
    const s3 = Math.cos(x * 0.048 + z * 0.042) * 0.2;
    const noise = Math.abs(s1 + s2 + s3);

    let y = -1.6;
    if (rimDist > 0) {
      const blend = THREE.MathUtils.smoothstep(rimDist, 0, 200);
      y = Math.max(y, (45 + noise * 95) * blend - 1.4);
    }

    const peakDist = Math.hypot(x + 226, z + 155);
    if (peakDist < 22) {
      y = Math.max(y, Math.min(26, ((22 - peakDist) / 16) * 26));
    }

    if (x < -175 && z < -240 && z > -660) {
      const wFactor = THREE.MathUtils.smoothstep(-175 - x, 0, 125) * THREE.MathUtils.smoothstep(-240 - z, 0, 50);
      y = Math.max(y, (38 + noise * 65) * wFactor);
    }
    if (x > 175 && x < 285 && z < -240 && z > -660) {
      const eFactor = THREE.MathUtils.smoothstep(x - 175, 0, 45) * THREE.MathUtils.smoothstep(285 - x, 0, 40) * THREE.MathUtils.smoothstep(-240 - z, 0, 50);
      y = Math.max(y, (38 + noise * 58) * eFactor);
    }

    if (x > -170 && x < 170 && z < -220 && z > -520) {
      y = -1.2;
    }

    // Smooth vertex-level terrain shoulder blend outside F1 Loop & Connectors (prevents coarse triangles clipping kerbs!)
    if (this.f1Loop?.getCorridorClearance) {
      const clr = this.f1Loop.getCorridorClearance(x, z);
      const innerClear = clr.halfW + 22.0;
      const outerBlend = clr.halfW + 60.0;
      const floorClamp = Math.min(-1.4, clr.roadY - 1.4);
      if (clr.dist <= innerClear) {
        y = Math.min(y, floorClamp);
      } else if (clr.dist < outerBlend) {
        const t = THREE.MathUtils.smoothstep(clr.dist, innerClear, outerBlend);
        y = THREE.MathUtils.lerp(floorClamp, y, t);
      }
    }

    return y;
  }

  // Exact Barycentric Triangle Height Query directly matching PlaneGeometry(2000, 2000, 128, 128)!
  getMountainHeight(x, z) {
    if (!this.mtnHeights) return this.sampleMountainRaw(x, z);
    const segs = this.mtnSegs;
    const cols = segs + 1;
    const gx = THREE.MathUtils.clamp(((x + 1000) / 2000) * segs, 0, segs - 0.0001);
    const gz = THREE.MathUtils.clamp(((z + 1000) / 2000) * segs, 0, segs - 0.0001);
    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const u = gx - ix;
    const v = gz - iz;
    const hA = this.mtnHeights[ix + cols * iz];
    const hB = this.mtnHeights[ix + cols * (iz + 1)];
    const hC = this.mtnHeights[(ix + 1) + cols * (iz + 1)];
    const hD = this.mtnHeights[(ix + 1) + cols * iz];
    if (u + v <= 1) {
      return hA + u * (hD - hA) + v * (hB - hA);
    }
    return hC + (1 - u) * (hB - hC) + (1 - v) * (hD - hC);
  }

  getWaterLevel(x, z, currentY = 0) {
    // 1. Upper Chandil Reservoir Lake (excluding Boat Jetty Deck & Dam Stair Trench)
    if (this.isInReservoirWater(x, z)) {
      const onJettyOrStairs = x >= -152.2 && x <= -123.8 && z >= -248 && z <= -221 && currentY >= RESERVOIR_Y + 0.05;
      if (!onJettyOrStairs) return RESERVOIR_Y;
    }
    // 2. Lower Dam Spillway Stilling Basin (Water flowing below Dam gates)
    if (x >= -121.0 && x <= 73.0 && z >= -194.2 && z <= -154.0) {
      return 0.30;
    }
    // 3. Flowing Subarnarekha City River (ONLY below Overbridges & Rail Bridges!)
    if (Math.abs(x - RIVER_X) <= 8.9 && z >= -160 && z <= 515) {
      if (currentY >= 1.15 && BRIDGE_ZS.some((bz) => Math.abs(z - bz) <= 8.2)) return null;
      if (currentY >= 0.72 && (Math.abs(z + 96.65) <= 7.5 || Math.abs(z - 376.65) <= 7.5)) return null;
      return 0.26;
    }
    // 4. Chandil Aqua World Water Park Pools, Wave Bay & Lazy River
    if (this.waterPark) {
      const wpWater = this.waterPark.getWaterLevel(x, z, currentY);
      if (wpWater !== null) return wpWater;
    }
    return null;
  }

  getSurfaceHeight(x, z, currentY = 0) {
    let h = Math.max(0, this.getMountainHeight(x, z));

    // Submerged depth inside Lower Stilling Basin & City Riverbed (only below overbridges!)
    const inBasinBed = x >= -120.5 && x <= 72.5 && z >= -194.0 && z <= -154.0;
    const inRiverBed = Math.abs(x - RIVER_X) <= 8.6 && z >= -160 && z <= 515 && currentY < 1.15;
    if (inBasinBed || inRiverBed) {
      h = -1.35;
    }

    // Swimming stairs into Lower Stilling Basin (-112, -153) & Riverbank (-84, -116)
    if (x >= -115 && x <= -109 && z >= -157.5 && z <= -151.5 && currentY >= -1.4) {
      const st = THREE.MathUtils.clamp((z + 157.5) / 5.5, 0, 1);
      h = Math.max(h, -1.2 + st * 1.4);
    }

    // Station Platforms (PF 1 + PF 2 at ALL 3 Expanded Stations — flush with Track 0 & Track 3!)
    if (((x >= -346.4 && x <= -331.0 || x >= -370.1 && x <= -358.8) && z >= 61.5 && z <= 158.5 || (x >= -331.5 && x <= -316.5 && z >= 102.5 && z <= 117.5)) && currentY >= -0.2) {
      h = Math.max(h, 0.78);
    }
    if (((x >= -79.2 && x <= -12.8 && (z >= -90.6 && z <= -79.3 || z >= -106.0 && z <= -102.7)) || (x >= -51.5 && x <= -40.5 && z >= -79.8 && z <= -71.2)) && currentY >= -0.2) {
      h = Math.max(h, 0.78);
    }
    if ((x >= 437.4 && x <= 450.5 || x >= 463.0 && x <= 474.7) && z >= 157.5 && z <= 252.5 && currentY >= -0.2) {
      h = Math.max(h, 0.78);
    }
    // Walkable Foot Overbridges (FOBs), Dual Platform Staircases & Concourse Entry Steps!
    if (currentY >= -0.25 && this.fobWalkSurfaces.length) {
      for (let i = 0; i < this.fobWalkSurfaces.length; i++) {
        const f = this.fobWalkSurfaces[i];
        if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
          let sy = f.yA;
          if (f.slopeAxis === 'z') {
            const u = THREE.MathUtils.clamp((z - f.minZ) / Math.max(0.01, f.maxZ - f.minZ), 0, 1);
            sy = f.yA + u * (f.yB - f.yA);
          } else if (f.slopeAxis === 'x') {
            const u = THREE.MathUtils.clamp((x - f.minX) / Math.max(0.01, f.maxX - f.minX), 0, 1);
            sy = f.yA + u * (f.yB - f.yA);
          }
          if (currentY >= sy - 1.35) h = Math.max(h, sy);
        }
      }
    }
    // Elevated Dam Rail Viaduct Deck & River Truss Bridge Decks (Lake Road underneath keeps h=0 when currentY < by-1.5!)
    if (Math.abs(z + 96.65) < 7.2 && x >= -290 && x <= -79 && this.train) {
      const by = this.train.getBridgeHeightAt(x, z);
      if (by > 0.04 && currentY >= by - 1.45) {
        h = Math.max(h, by + 0.03);
      }
    }
    if ((Math.abs(z + 96.65) < 7.2 || Math.abs(z - 376.65) < 7.2) && Math.abs(x + 94) <= 14.5 && currentY >= 0.4) {
      h = Math.max(h, 1.2);
    }

    if (x >= -152 && x <= -124 && z >= -244 && z <= -222 && currentY >= 13.0) {
      h = Math.max(h, RESERVOIR_Y + 0.44);
    }
    if (x >= -143.5 && x <= -132.5 && z >= -247.5 && z <= -243.0 && currentY >= 13.0) {
      h = Math.max(h, RESERVOIR_Y + 0.14);
    }
    if (x >= -143 && x <= -133 && z >= -223.5 && z <= -211.0 && currentY >= 13.0) {
      const st = THREE.MathUtils.clamp((z + 223.5) / 12.0, 0, 1);
      h = Math.max(h, RESERVOIR_Y + 0.44 + st * (DAM_CREST_Y - (RESERVOIR_Y + 0.44)));
    }
    if (this.isInReservoirWater(x, z) && currentY >= RESERVOIR_Y - 0.6) {
      h = Math.max(h, RESERVOIR_Y);
    }

    // Main Dam Crest Deck
    if (z >= -214 && z <= -196 && x >= -166 && x <= 166) {
      h = Math.max(h, DAM_CREST_Y);
    }

    const westGhatY = queryPolylineHeight(this.westGhatSegs, x, z, 8.2);
    if (westGhatY >= 0 && (westGhatY < 2.2 || currentY >= westGhatY - 2.6)) h = Math.max(h, westGhatY);
    const eastGhatY = queryPolylineHeight(this.eastGhatSegs, x, z, 9.0);
    if (eastGhatY >= 0 && (eastGhatY < 2.2 || currentY >= eastGhatY - 2.6)) h = Math.max(h, eastGhatY);
    if (this.f1Loop) {
      const f1Y = this.f1Loop.getSurfaceHeight(x, z, currentY);
      if (f1Y >= 0) {
        if (this.f1Loop.isInsideTunnel(x, z)) return f1Y;
        h = Math.max(h, f1Y);
      }
    }

    if (x >= 35 && x <= 53 && z >= -200 && z <= -191.5) {
      h = Math.max(h, DAM_CREST_Y + 0.1);
    }

    if (x >= -121.5 && x <= -66.5) {
      for (let i = 0; i < BRIDGE_ZS.length; i++) {
        const bz = BRIDGE_ZS[i];
        const bw = bz === 140 || bz === -111 ? 6.4 : 7.4;
        if (Math.abs(z - bz) <= bw) {
          const u = THREE.MathUtils.clamp((x - (-121)) / 54, 0, 1);
          const s = Math.sin(u * Math.PI);
          const archY = s * s * 3.8;
          if (currentY >= archY - 1.5 || Math.abs(x - RIVER_X) > 10.5) {
            h = Math.max(h, archY);
          }
        }
      }
    }

    if (x >= 62.6 && x <= 66.4 && z >= -34.5 && z <= -19.8) {
      const t = THREE.MathUtils.clamp((-20.0 - z) / 14.0, 0, 1);
      h = Math.max(h, t * 4.4);
    }
    if (currentY >= 2.3 && x >= 65.8 && x <= 84.0 && z >= -44.0 && z <= -27.0) {
      h = Math.max(h, 4.4);
    }

    if (
      (x - 352) ** 2 + (z + 32) ** 2 <= 105 ||
      (x - 352) ** 2 + (z - 172) ** 2 <= 105 ||
      (x + 458) ** 2 + (z + 32) ** 2 <= 105 ||
      (x + 458) ** 2 + (z - 172) ** 2 <= 105 ||
      (x + 245) ** 2 + (z + 60) ** 2 <= 105 ||
      (x - 165) ** 2 + (z + 80) ** 2 <= 105
    ) {
      h = Math.max(h, 0.08);
    }
    if ((x >= 296 && x <= 336 || x >= -440 && x <= -400) && z >= -4 && z <= 112 && currentY >= -0.2) {
      h = Math.max(h, 0.08);
    }

    if (this.schoolCampus) {
      const sh = this.schoolCampus.getSurfaceHeight(x, z, currentY);
      if (sh >= 0) h = Math.max(h, sh);
    }

    if (this.ramMandir) {
      const mh = this.ramMandir.getSurfaceHeight(x, z, currentY);
      if (mh >= 0) h = Math.max(h, mh);
    }

    if (this.djClub) {
      const ch = this.djClub.getSurfaceHeight(x, z, currentY);
      if (ch >= 0) h = Math.max(h, ch);
    }

    if (this.waterPark) {
      const wph = this.waterPark.getSurfaceHeight(x, z, currentY);
      if (wph > -900) return wph;
    }

    if (this.amusementPark) {
      const ah = this.amusementPark.getSurfaceHeight(x, z, currentY);
      if (ah > -900) return ah;
    }

    if (currentY >= 3.2) {
      for (let i = 0; i < this.rooftops.length; i++) {
        const r = this.rooftops[i];
        if (currentY >= r.topY - 0.5 && x >= r.minX - 0.6 && x <= r.maxX + 0.6 && z >= r.minZ - 0.6 && z <= r.maxZ + 0.6) {
          h = Math.max(h, r.topY);
        }
      }
    }

    return h;
  }

  isInReservoirWater(x, z) {
    return x >= -260 && x <= 224 && z >= -645 && z < -222 && this.getMountainHeight(x, z) < RESERVOIR_Y - 0.5;
  }

  isOnDrivableSurface(x, z) {
    if (this.isRoadCorridor(x, z)) return true;
    if (this.f1Loop?.isOnF1Corridor(x, z)) return true;
    if (z >= -215 && z <= -195 && Math.abs(x) <= 170) return true;
    return false;
  }

  // Smooth continuous curved guardrail containment along West & East Ghats (zero cliff drop-offs or sawtooth AABB corners!)
  resolveGhatGuardrails(pos, radius = 0.45, y = pos.y) {
    let hit = false;
    const constrainGhat = (segs, hw) => {
      let bestIdx = -1;
      let bestD = hw + 2.0;
      let bestCx = 0;
      let bestCz = 0;
      let bestH = -1;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const vx = s.x1 - s.x0;
        const vz = s.z1 - s.z0;
        const lenSq = vx * vx + vz * vz;
        const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((pos.x - s.x0) * vx + (pos.z - s.z0) * vz) / lenSq, 0, 1) : 0;
        const cx = s.x0 + u * vx;
        const cz = s.z0 + u * vz;
        const d = Math.hypot(pos.x - cx, pos.z - cz);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
          bestCx = cx;
          bestCz = cz;
          bestH = s.y0 + u * (s.y1 - s.y0);
        }
      }
      if (bestIdx >= 2 && bestIdx <= segs.length - 3 && y >= bestH - 1.2 && y <= bestH + 2.6) {
        if (Math.hypot(bestCx + 264, bestCz + 189) < 22 || Math.hypot(bestCx - 280, bestCz + 140) < 25) return;
        const maxInside = hw - Math.max(1.25, radius * 0.75);
        if (bestD > maxInside && bestD > 0.001) {
          const pull = maxInside / bestD;
          pos.x = bestCx + (pos.x - bestCx) * pull;
          pos.z = bestCz + (pos.z - bestCz) * pull;
          hit = true;
        }
      }
    };
    if (this.westGhatSegs.length) constrainGhat(this.westGhatSegs, 7.1);
    if (this.eastGhatSegs.length) constrainGhat(this.eastGhatSegs, 7.8);
    if (this.f1Loop?.constrainGuardrails(pos, radius, y)) hit = true;
    return hit;
  }

  // Iterative Gradient Slope Solver: prevents ANY player, car, plane, or chopper from entering or getting stuck in mountains!
  resolveSteepMountainCollision(pos, radius = 1.0, currentY = pos.y) {
    if (this.isOnDrivableSurface(pos.x, pos.z)) return false;
    let pushed = false;
    const probeR = Math.max(1.2, radius * 1.15);
    for (let iter = 0; iter < 4; iter++) {
      const hC = this.getMountainHeight(pos.x, pos.z);
      let maxSample = hC;
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        const sx = pos.x + Math.cos(ang) * probeR;
        const sz = pos.z + Math.sin(ang) * probeR;
        if (!this.isOnDrivableSurface(sx, sz)) {
          const sh = this.getMountainHeight(sx, sz);
          if (sh > maxSample) maxSample = sh;
        }
      }
      if (maxSample <= currentY + 0.95) break;

      const hx = this.getMountainHeight(pos.x + probeR, pos.z) - this.getMountainHeight(pos.x - probeR, pos.z);
      const hz = this.getMountainHeight(pos.x, pos.z + probeR) - this.getMountainHeight(pos.x, pos.z - probeR);
      const gLen = Math.hypot(hx, hz);
      if (gLen > 0.001) {
        const pushDist = Math.min(2.4, Math.max(0.65, (maxSample - currentY) * 0.45));
        pos.x -= (hx / gLen) * pushDist;
        pos.z -= (hz / gLen) * pushDist;
      } else {
        pos.x += (pos.x >= 0 ? -0.9 : 0.9);
        pos.z += (pos.z >= 0 ? -0.9 : 0.9);
      }
      pushed = true;
    }
    return pushed;
  }

  resolveHorizontalCollision(pos, radius = 0.45, y = pos.y, skipMountainPush = false) {
    let hit = false;
    const stamp = ++this._colStamp;
    const seen = this._colSeen;
    const gMinX = Math.floor((pos.x - radius) / 32);
    const gMaxX = Math.floor((pos.x + radius) / 32);
    const gMinZ = Math.floor((pos.z - radius) / 32);
    const gMaxZ = Math.floor((pos.z + radius) / 32);

    for (let gx = gMinX; gx <= gMaxX; gx++) {
      for (let gz = gMinZ; gz <= gMaxZ; gz++) {
        const bucket = this._colGrid.get(`${gx},${gz}`);
        if (!bucket) continue;
        for (let b = 0; b < bucket.length; b++) {
          const idx = bucket[b];
          if (seen[idx] === stamp) continue;
          seen[idx] = stamp;
          const c = this.colliders[idx];
          if (pos.x + radius < c.minX || pos.x - radius > c.maxX || pos.z + radius < c.minZ || pos.z - radius > c.maxZ) continue;
          if (y + 1.6 <= c.minY || y >= c.maxY - 0.15) continue;

          const closestX = THREE.MathUtils.clamp(pos.x, c.minX, c.maxX);
          const closestZ = THREE.MathUtils.clamp(pos.z, c.minZ, c.maxZ);
          const dx = pos.x - closestX;
          const dz = pos.z - closestZ;
          const distSq = dx * dx + dz * dz;

          if (distSq < radius * radius) {
            hit = true;
            const dist = Math.sqrt(distSq) || 0.0001;
            if (distSq > 0.00001) {
              const push = radius - dist;
              pos.x += (dx / dist) * push;
              pos.z += (dz / dist) * push;
            } else {
              const leftPen = Math.abs(pos.x - c.minX);
              const rightPen = Math.abs(c.maxX - pos.x);
              const topPen = Math.abs(pos.z - c.minZ);
              const botPen = Math.abs(c.maxZ - pos.z);
              const minPen = Math.min(leftPen, rightPen, topPen, botPen);
              if (minPen === leftPen) pos.x = c.minX - radius;
              else if (minPen === rightPen) pos.x = c.maxX + radius;
              else if (minPen === topPen) pos.z = c.minZ - radius;
              else pos.z = c.maxZ + radius;
            }
          }
        }
      }
    }

    // Solid cylinder collision for forested mountain peak inside West Ghat loop!
    if (!skipMountainPush) {
      for (let i = 0; i < this.cylColliders.length; i++) {
        const cyl = this.cylColliders[i];
        if (y + 1.6 <= cyl.minY || y >= cyl.maxY - 0.2) continue;
        const dx = pos.x - cyl.x;
        const dz = pos.z - cyl.z;
        const minDist = cyl.r + radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist) {
          hit = true;
          const d = Math.sqrt(dSq) || 0.0001;
          const push = minDist - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        }
      }
    }

    if (this.resolveGhatGuardrails(pos, radius, y)) hit = true;
    if (!skipMountainPush && this.resolveSteepMountainCollision(pos, radius, y)) hit = true;
    return hit;
  }

  getOverheadCeilingY(x, y, z) {
    // 1. Station platform canopies (keeps camera comfortably below tin roof shed!)
    for (let i = 0; i < this.canopyZones.length; i++) {
      const cz = this.canopyZones[i];
      if (x >= cz.minX && x <= cz.maxX && z >= cz.minZ && z <= cz.maxZ && y >= -0.2 && y < cz.ceilY - 0.35) {
        return cz.ceilY;
      }
    }
    // 2. College 2-Floor Academic Block interior ceilings (ground floor vs 1st floor)
    if (Math.abs(x) <= 70 && z >= 194.5 && z <= 232.0) {
      if (y < 3.2) return 4.25;
      if (y < 7.6) return 7.85;
    }
    // 3. Riya's House Ground / Upper Floor porch
    if (x >= 66 && x <= 84 && z >= -44 && z <= -28 && y < 3.5) {
      return 3.95;
    }
    // 4. Amusement Park z=260 Road Tunnel overhead clearance
    if (this.amusementPark) {
      const ac = this.amusementPark.getOverheadCeilingY(x, y, z);
      if (ac !== null) return ac;
    }
    // 5. F1 Mountain Highway Tunnels overhead clearance
    if (this.f1Loop) {
      const tc = this.f1Loop.getOverheadCeilingY(x, y, z);
      if (tc !== null) return tc;
    }
    return null;
  }

  resolveCameraRayCollision(focusPos, camTarget, ceilY = null) {
    const tmp = this._camRayTmp || (this._camRayTmp = new THREE.Vector3());
    const blockers = this.camBlockers;
    const steps = 14;
    for (let k = 1; k <= steps; k++) {
      const u = k / steps;
      tmp.lerpVectors(focusPos, camTarget, u);
      let blocked = false;
      for (let i = 0; i < blockers.length; i++) {
        const c = blockers[i];
        if (tmp.x >= c.minX - 0.30 && tmp.x <= c.maxX + 0.30 && tmp.z >= c.minZ - 0.30 && tmp.z <= c.maxZ + 0.30 && tmp.y >= c.minY && tmp.y <= c.maxY) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        const hillY = this.getMountainHeight(tmp.x, tmp.z);
        if (hillY > 0.6 && tmp.y < hillY + 0.38) {
          blocked = true;
        }
      }
      if (blocked) {
        const safeU = Math.max(0.24, (k - 1) / steps);
        camTarget.lerpVectors(focusPos, camTarget, safeU);
        break;
      }
    }
    const camWater = this.getWaterLevel(camTarget.x, camTarget.z, camTarget.y);
    const minHillCam = this.getMountainHeight(camTarget.x, camTarget.z) + 0.42;
    if (camWater === null) {
      camTarget.y = Math.max(camTarget.y, Math.min(minHillCam, focusPos.y + 1.4));
    }
    if (ceilY !== null) camTarget.y = Math.min(camTarget.y, ceilY - 0.36);
    if (this.train) {
      this.train.resolveSolidTrainCollision(camTarget, 0.36, camTarget.y, false);
    }
  }

  getLocationName(x, z, y) {
    if (y >= 3.5 && x > 62 && x < 86 && z < -25 && z > -48) return 'Upper Villa Lounge';
    const wpLoc = this.waterPark?.getLocationLabel?.(x, z, y);
    if (wpLoc) return wpLoc;
    const ampLoc = this.amusementPark?.getLocationLabel?.(x, z, y);
    if (ampLoc) return ampLoc;
    if (this.isInReservoirWater(x, z) && y < RESERVOIR_Y - 1.2) return 'Chandil Reservoir (Underwater Scuba)';
    if (this.isInReservoirWater(x, z)) return 'Chandil Dam Lake (Boating Zone)';
    if (this.getWaterLevel(x, z, y) !== null) return 'Subarnarekha River (Swim Zone)';
    if (x >= -81 && x <= -12 && z <= -64 && z >= -106.5) return 'Chandil Dam Halt (PF 1 & PF 2)';
    if (x >= -372 && x <= -310 && z >= 58 && z <= 162) return 'Chandil Jn. (PF 1 & PF 2)';
    if (x >= 437 && x <= 490 && z >= 155 && z <= 255) return 'Manikui Airport Terminal (PF 1 & PF 2)';
    if (z < -125 && z > -245 && x > -275 && x < 285) return 'Chandil Dam & Mountain Ghat';
    if (Math.abs(x - RIVER_X) < 15 && z > -155 && z < 400) return 'Subarnarekha Overbridge';
    if (x < -215 && z < -30 && z > -95) return 'Chandil Dam Helipad';
    if (x < -290 && z > 65 && z < 160) return 'Chandil Jn. Railway Station';
    if (z >= 150 && z <= 250 && Math.abs(x) <= 76) {
      const rm = this.schoolCampus?.getRoomAt(x, z, y);
      if (rm) return `S.S. +2 • ${rm.title}`;
      if (x <= -41 && z >= 156 && z <= 185) return 'S.S. +2 • College Canteen';
      if (x >= 41 && z >= 156 && z <= 185) return 'S.S. +2 • Principal Office';
      if (x >= -39 && x <= -9 && z >= 185 && z <= 194) return 'S.S. +2 • Program Stage';
      return y >= 3.2 ? 'S.S. +2 High School (1st Floor)' : 'S.S. +2 High School';
    }
    if (x < -105 && x > -145 && z > 80 && z < 120) return 'OYO Chandil Residency / PG';
    if (x < -130 && x > -175 && z < -10 && z > -45) return 'Chandil Petrol Station';
    if (x < -45 && x > -85 && z < -5 && z > -45) return 'West Villa & Fruit Shop';
    if (x > 58 && x < 92 && z < -15 && z > -50) return 'Upper Villa Residence';
    if (x >= -130 && x <= -106 && z >= -64 && z <= -34) return 'Lakeview Cottage (P3)';
    if (x >= -14 && x <= 14 && z >= 276 && z <= 308) return 'Greenview Bungalow (P4)';
    if (x >= 134 && x <= 162 && z >= -78 && z <= -44) return 'Bypass Corner House (P5)';
    if (x > 104 && x < 170 && z > 10 && z < 78) return 'Chandil Police HQ';
    if (x >= 190 && x <= 270 && z >= 12 && z <= 118) {
      if (y >= 2.25 && x >= 220 && x <= 240 && z >= 79 && z <= 99) return 'Ayodhya Shri Ram Mandir • Garbhagriha';
      if (y >= 2.0 && x >= 203 && x <= 257 && z >= 38 && z <= 105) return 'Ayodhya Shri Ram Mandir • Mandaps';
      return 'Ayodhya Shri Ram Mandir Dham';
    }
    if (x >= -280 && x <= -204 && z >= 148 && z <= 232) {
      if (x <= -260 && z >= 178 && z <= 208) return 'Club Chandil VIP • Cocktail & Daru Bar';
      if (y >= 1.5 && z >= 211) return 'Club Chandil VIP • Main DJ Console Stage';
      if (this.djClub?.isOnDanceFloor(x, z, y)) return 'Club Chandil VIP • LED Dance Floor';
      return 'Club Chandil VIP Nightclub';
    }
    if (x >= 296 && x <= 336 && z >= -5 && z <= 113) return 'Chandil National Airport • Terminal 1';
    if (x > 290 && x <= 432 && z >= -75 && z <= 265) return 'Chandil National Airport (East Airside)';
    if (x <= -392 && x >= -448 && z >= -10 && z <= 118) return 'Subarnarekha Airport • Terminal 2';
    if (x < -390 && z >= -185 && z <= 430) return 'Subarnarekha National Airport (West Airside)';
    if (x >= 186 && x <= 274 && z >= 144 && z <= 334) return 'Chandil 360° Amusement Park';
    if (x > 290) return 'Chandil Regional Corridor';
    return 'Chandil Town';
  }

  getRoadConnectionLabel(x, z, y) {
    if (y >= 22) return 'AIRSPACE • CHANDIL SKY CORRIDOR';
    if (this.isInReservoirWater(x, z)) return 'WATERWAY • SUBARNAREKHA RESERVOIR';
    if (y > 16.5 && z >= -214 && z <= -196 && x >= -168 && x <= 168) {
      if (x < -145) return 'DAM ENTRY PORTAL ↔ WEST GHAT';
      if (x > 145) return 'DAM EXIT PORTAL ↔ EAST GHAT';
      return 'CHANDIL DAM CREST HWY (8 GATES)';
    }
    if (Math.hypot(x - 280, z + 140) < 22) return 'EAST GHAT MERGE ↔ AIRPORT EXPWY';
    if (Math.abs(x + 348) < 16 && (Math.abs(z) < 14 || Math.abs(z - 340) < 14)) return 'RAILWAY LEVEL CROSSING • CHANDIL JN';
    if (Math.abs(x + 180) < 14 && Math.abs(z + 96.65) < 14) {
      return y >= 3.2 ? 'CHANDIL DAM RAIL VIADUCT (ELEVATED)' : 'LAKE RD UNDER CHANDIL RAIL VIADUCT';
    }
    if ((Math.abs(z + 98) < 12 && (Math.abs(x) < 14 || Math.abs(x - 180) < 14 || Math.abs(x - 280) < 14)) || ((Math.abs(x) < 14 || Math.abs(x - 180) < 14) && Math.abs(z - 372) < 12)) return 'RAILWAY LEVEL CROSSING • DAM LOOP';

    for (const j of this.junctions || []) {
      const dist = Math.hypot(x - j.x, z - j.z);
      if (dist < 22) {
        if (j.label) return `${j.label} (${j.kind === 'cross' ? '4-WAY' : 'T-JUNC'})`;
        return j.kind === 'cross' ? 'MAIN AVENUE CROSSROADS' : 'TOWN T-JUNCTION';
      }
    }

    const tun = this.f1Loop?.isInsideTunnel?.(x, z);
    if (tun && y < tun.ceilY + 1.0) return tun.name;
    if (this.f1Loop?.queryWestConnHeight && this.f1Loop.queryWestConnHeight(x, z, 11) >= 0) return 'WEST DAM Y-JUNCTION ↔ F1 LOOP';
    if (this.f1Loop?.queryEastConnHeight && this.f1Loop.queryEastConnHeight(x, z, 11) >= 0) return 'EAST DAM CONNECTOR ↔ F1 LOOP';
    if (this.f1Loop?.queryLoopHeight && this.f1Loop.queryLoopHeight(x, z, 14) >= 0) return 'CHANDIL F1 PERIMETER HIGHWAY';
    if (queryPolylineHeight(this.westGhatSegs, x, z, 11) >= 0) return 'WEST MOUNTAIN GHAT ↔ DAM CREST';
    if (queryPolylineHeight(this.eastGhatSegs, x, z, 11) >= 0) return 'EAST MOUNTAIN GHAT ↔ AIRPORT EXPWY';
    if (Math.abs(x - RIVER_X) < 30 && BRIDGE_ZS.some((bz) => Math.abs(z - bz) < 11)) return 'SUBARNAREKHA OVERBRIDGE ARCH';
    if (Math.abs(z + 111) < 11 && x >= -185 && x <= 285) return 'FOOTHILL BLVD ↔ DAM GHAT CONN.';
    if (Math.abs(z) < 11 && x >= -385 && x <= 315) return 'NH-32 MAIN MARKET ↔ AIRPORT BLVD';
    if (Math.abs(z - 140) < 11 && x >= -308 && x <= 285) return 'CAMPUS AVE ↔ SCHOOL & OYO CONN.';
    if (Math.abs(z - 260) < 11 && x >= -308 && x <= 285) return 'SOUTH TOWN BLVD (4-LANE)';
    if (Math.abs(z - 340) < 11 && x >= -385 && x <= 368) return 'OUTER RING BYPASS HIGHWAY';
    if (Math.abs(x) < 11 && z >= -115 && z <= 152) return 'CENTRAL MAIN RD → SCHOOL GATE';
    if (Math.abs(x + 180) < 11 && z >= -115 && z <= 345) return 'WESTERN LAKE RD → DAM GHAT';
    if (Math.abs(x - 180) < 11 && z >= -115 && z <= 345) return 'EASTERN BYPASS RD';
    if (x >= 190 && x <= 270 && z >= 6 && z <= 118) return 'AYODHYA SHRI RAM MANDIR DHAM';
    if (x >= 190 && x <= 270 && Math.abs(z - 260) < 9 && y < 4.5) return 'AMUSEMENT PARK SKY-BRIDGE TUNNEL';
    if (x >= 187 && x <= 273 && z >= 147 && z <= 333) return 'CHANDIL 360° AMUSEMENT PARK';
    if (x >= -285 && x <= -199 && z >= 17 && z <= 123) return 'CHANDIL AQUA WORLD • WATER PARK';
    if (x >= -280 && x <= -204 && z >= 146 && z <= 234) return 'CLUB CHANDIL VIP • NIGHTCLUB';
    if (Math.abs(x - 280) < 11 && z >= -145 && z <= 345) return 'AIRPORT EXPRESSWAY';
    if (Math.abs(x + 304) < 11 && z >= -5 && z <= 345) return 'STATION LINK HIGHWAY';
    if (Math.abs(x + 380) < 11 && z >= -115 && z <= 345) return 'FAR WEST EXPRESS ROAD';
    return 'OFF-ROAD / LOCAL STREET';
  }

  update(dt, playerPos = null, sound = null, hud = null, particles = null, vehicles = null, syncedTimeSec = null) {
    const t = Number.isFinite(syncedTimeSec) ? syncedTimeSec : (performance.now() * 0.001);
    syncSharedWaterUniforms(this.waterUniforms, this.skyWeather, t, vehicles);
    if (playerPos && this._lodSigns.length) {
      const px = playerPos.x;
      const pz = playerPos.z;
      for (let i = 0; i < this._lodSigns.length; i++) {
        const s = this._lodSigns[i];
        const dx = s.x - px;
        const dz = s.z - pz;
        const vis = (dx * dx + dz * dz) <= s.maxDSq;
        if (s.mesh.visible !== vis) s.mesh.visible = vis;
      }
    }
    const isNightCity = Boolean(this.skyWeather?.isNight?.());
    if (this._lastNightMatState !== isNightCity) {
      this._lastNightMatState = isNightCity;
      if (this._nightLightPools) this._nightLightPools.visible = isNightCity;
      if (this._corpGlassMat) this._corpGlassMat.emissiveIntensity = isNightCity ? 0.58 : 0.02;
      this.f1Loop?.setNightMode?.(isNightCity);
      if (this._aptGlassMat) this._aptGlassMat.emissiveIntensity = isNightCity ? 0.56 : 0.02;
      for (let i = 0; i < this._neonCityMats.length; i++) {
        this._neonCityMats[i].emissiveIntensity = isNightCity ? 2.55 : 0.42;
      }
      for (let i = 0; i < this._glowSignMats.length; i++) {
        this._glowSignMats[i].emissiveIntensity = isNightCity ? 1.50 : 0.25;
      }
    }
    if (this.waterMeshes.length) {
      this.textures.waterTex.offset.x += dt * 0.032;
      this.textures.waterTex.offset.y += dt * 0.048;
      if (this.textures.riverTex) {
        this.textures.riverTex.offset.y -= dt * 0.42;
      }
    }
    if (this.waterfallMeshes.length) {
      this.textures.waterfallTex.offset.y -= dt * 2.2;
    }
    if (this.train) {
      this.train.update(dt, playerPos, sound, hud, particles);
      // Sync motorized Fatak boom gates, warning LEDs, and road-blocking colliders!
      const blink = Math.floor(t * 3.5) % 2 === 0;
      for (let gi = 0; gi < this.crossingGates.length; gi++) {
        const g = this.crossingGates[gi];
        const st = this.train.crossingStates[gi];
        const targetClose = st && st.closed ? 1.0 : 0.0;
        g.closeAmount = THREE.MathUtils.lerp(g.closeAmount, targetClose, 1 - Math.exp(-3.4 * dt));
        const openRatio = 1.0 - g.closeAmount;
        for (const a of g.arms) {
          if (a.ewRoad) a.pivot.rotation.x = -a.tiltDir * 0.85 * openRatio;
          else a.pivot.rotation.z = a.tiltDir * 0.85 * openRatio;
        }
        for (let li = 0; li < g.lights.length; li++) {
          const activeGlow = targetClose > 0.5 && (blink ? li % 2 === 0 : li % 2 === 1);
          g.lights[li].emissiveIntensity = activeGlow ? 3.4 : 0.0;
        }
        const solid = g.closeAmount > 0.45;
        for (const col of g.barriers) {
          col.minY = solid ? 0 : -11;
          col.maxY = solid ? 3.2 : -10;
        }
      }
    }
    if (this.airportTraffic) {
      this.airportTraffic.update(dt, playerPos, sound, hud, particles, syncedTimeSec);
    }
    if (playerPos) {
      if (this._westAirportGroup) {
        const wdSq = (playerPos.x + 365) ** 2 + (playerPos.z - 54) ** 2;
        const showW = this._westApVisible ? wdSq < 285 * 285 : wdSq < 265 * 265;
        this._westApVisible = showW;
        this._westAirportGroup.visible = showW;
      }
      if (this._eastAirportGroup) {
        const edSq = (playerPos.x - 375) ** 2 + (playerPos.z - 54) ** 2;
        const showE = this._eastApVisible ? edSq < 285 * 285 : edSq < 265 * 265;
        this._eastApVisible = showE;
        this._eastAirportGroup.visible = showE;
      }
      if (this._underwaterGroup) {
        const inUw = this._uwVisible
          ? (playerPos.z < -118 && playerPos.x > -280 && playerPos.x < 220)
          : (playerPos.z < -130 && playerPos.x > -265 && playerPos.x < 205);
        this._uwVisible = inUw;
        this._underwaterGroup.visible = inUw;
      }
    }
    if (this.ramMandir) {
      this.ramMandir.update(dt, playerPos, sound, hud);
    }
    if (this.djClub) {
      this.djClub.update(dt, playerPos, sound, hud, particles);
    }
    if (this.waterPark) {
      this.waterPark.update(dt, playerPos, sound, hud, particles);
    }
    if (this.amusementPark) {
      this.amusementPark.update(dt, playerPos, sound, hud, particles, syncedTimeSec);
    }
    if (this._policeJailInteriorGrp) {
      const showJail = !playerPos || (((playerPos.x - 116.5) * (playerPos.x - 116.5) + (playerPos.z - 55) * (playerPos.z - 55)) <= 6400);
      if (this._policeJailInteriorGrp.visible !== showJail) this._policeJailInteriorGrp.visible = showJail;
    }
    if (this.skyWeather && typeof this.skyWeather.setZoneLights === 'function') {
      const zoneLights = this.djClub?.getZoneLights?.(playerPos) || this.ramMandir?.getZoneLights?.(playerPos) || this.waterPark?.getZoneLights?.(playerPos) || this.amusementPark?.getZoneLights?.(playerPos) || null;
      this.skyWeather.setZoneLights(zoneLights);
    }
    for (let i = 0; i < this.airportRadarDishes.length; i++) {
      this.airportRadarDishes[i].rotation.y += dt * 1.45;
    }
    if (this.fishSchools.length && this.fishInst) {
      const showFish = !playerPos || playerPos.z < -75 || Math.abs(playerPos.x + 94) < 75;
      if (this.fishInst.visible !== showFish) this.fishInst.visible = showFish;
      if (showFish) {
        for (let i = 0; i < this.fishSchools.length; i++) {
          const f = this.fishSchools[i];
          const ang = t * f.speed + f.phase;
          const fx = f.cx + Math.cos(ang) * f.rad;
          const fz = f.cz + Math.sin(ang) * f.rad;
          const fy = f.cy + Math.sin(ang * 2.1) * 0.45;
          this._fishDummy.position.set(fx, fy, fz);
          this._fishDummy.rotation.set(0, -ang + Math.sin(t * 7.5 + f.phase) * 0.14, 0);
          this._fishDummy.scale.setScalar(f.scale);
          this._fishDummy.updateMatrix();
          this.fishInst.setMatrixAt(i, this._fishDummy.matrix);
        }
        this.fishInst.instanceMatrix.needsUpdate = true;
      }
    }
  }
}
