import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createWorldTextures, createSignTexture } from './Textures.js';
import { SchoolCampus } from './SchoolCampus.js';
import { ChandilTrainSystem } from '../entities/ChandilTrain.js';
import { AirportTrafficSystem } from '../entities/AirportTraffic.js';
import { buildAyodhyaRamMandir } from './RamMandir.js';
import { buildVIPDJClub } from './DJClub.js';
import { buildEnvironmentProps } from './EnvironmentProps.js';

function pushColoredBox(list, w, h, d, colorHex, x, y, z, rotY = 0, rotX = 0, rotZ = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rotZ) geo.rotateZ(rotZ);
  if (rotX) geo.rotateX(rotX);
  if (rotY) geo.rotateY(rotY);
  geo.translate(x, y, z);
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
  const body = new THREE.SphereGeometry(0.18, 12, 10);
  body.scale(0.62, 0.95, 2.35);
  parts.push(colorizeGeo(body, 0xe8a838));

  const belly = new THREE.SphereGeometry(0.14, 10, 8);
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

    const eye = new THREE.SphereGeometry(0.028, 6, 6);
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
      indices.push(a, c, b, b, c, d);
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
    this.colliders = []; // { minX, maxX, minZ, maxZ, minY, maxY, tag }
    this._colGrid = new Map();
    this._colSeen = [];
    this._colStamp = 1;
    this._waveTimer = 0;
    this.cylColliders = []; // { x, z, r, minY, maxY }
    this.rooftops = [];  // { minX, maxX, minZ, maxZ, topY }
    this.mtnSegs = 128;
    this.mtnHeights = null;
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
    this.canopyZones = [];
    this.camBlockers = [];
    this._signMatCache = new Map();
    this.westGhatSegs = [];
    this.eastGhatSegs = [];
    this._batches = {
      solid: [],
      concrete: [],
      plaster: [],
      facade: [],
      curb: [],
      sidewalk: [],
      glass: [],
      lampBulb: [],
      asphalt: [],
    };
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
      if (!opts.map) {
        pushColoredBox(this._batches.solid, w, h, d, color, x, y, z, ry, rx, rz);
        return null;
      }
    }
    if (opts.batchGlass) {
      pushColoredBox(this._batches.glass, w, h, d, color, x, y, z, ry, rx, rz);
      return null;
    }

    const mat = opts.material || new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness ?? 0.78,
      metalness: opts.metalness ?? 0.06,
      map: opts.map ?? null,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow ?? false;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    if (rx) mesh.rotation.x = rx;
    if (ry) mesh.rotation.y = ry;
    if (rz) mesh.rotation.z = rz;
    this.scene.add(mesh);
    return mesh;
  }

  addSign(text, subText, x, y, z, w = 8, h = 2.4, rotY = 0, bg = '#1c2633', fg = '#f4f6f8') {
    const key = `${text}|${subText}|${bg}|${fg}`;
    let mat = this._signMatCache.get(key);
    if (!mat) {
      const tex = createSignTexture(text, bg, fg, subText);
      mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, side: THREE.DoubleSide });
      this._signMatCache.set(key, mat);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    this.scene.add(sign);
  }

  buildWorld() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(2400, 2400),
      new THREE.MeshStandardMaterial({
        map: this.textures.groundTex,
        normalMap: this.textures.groundNormalTex,
        normalScale: new THREE.Vector2(1.1, 1.1),
        roughnessMap: this.textures.groundRoughnessTex,
        roughness: 1.0,
        metalness: 0.02,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.08;
    ground.receiveShadow = true;
    this.scene.add(ground);

    this.buildRoads();
    this.buildCityRiverAndOverbridges();
    this.buildMountainGhats();

    this.buildChandilDam();
    this.buildUnderwaterLife();

    this.buildJeetHomeAndFruitShop();
    this.buildRiyaHouse();
    this.buildSchoolCampus();
    this.buildOyoAndPg();
    this.buildPoliceStation();
    this.buildPetrolPump();
    this.buildRailwayStation();
    this.buildAirportAndHelipads();
    this.ramMandir = buildAyodhyaRamMandir(this);
    this.djClub = buildVIPDJClub(this);
    this.buildDrivewayConnections();
    this.buildTownPropsAndNature();

    this.flushStaticBatches();
    this.camBlockers = this.colliders.filter((c) =>
      (c.maxY - c.minY) >= 2.0 &&
      (c.maxX - c.minX >= 1.2 || c.maxZ - c.minZ >= 1.2) &&
      c.tag !== 'fob_rail' && c.tag !== 'station_bench' && c.tag !== 'bank' && c.tag !== 'roof'
    );
  }

  addTrafficSignalPair(j) {
    // Cantilever Indian Chowk traffic signals strictly on diagonal sidewalk corners (never inside road lanes!)
    const sxOff = j.wx / 2 + 1.85;
    const szOff = j.wz / 2 + 1.85;
    const lampRed = new THREE.MeshStandardMaterial({ color: 0xff2b2b, emissive: 0xff1e1e, emissiveIntensity: 1.5 });
    const lampAmber = new THREE.MeshStandardMaterial({ color: 0xffb324, emissive: 0xffa600, emissiveIntensity: 0.7 });
    const lampGreen = new THREE.MeshStandardMaterial({ color: 0x29e35a, emissive: 0x16db49, emissiveIntensity: 1.6 });

    for (const dir of [-1, 1]) {
      const px = j.x + dir * sxOff;
      const pz = j.z + dir * szOff;
      this.makeBox(0.24, 5.5, 0.24, 0x2b3138, px, 2.75, pz, { collide: true, tag: 'signal_pole' });
      const armX = -dir * 1.9;
      pushColoredBox(this._batches.solid, 3.8, 0.14, 0.14, 0x373e47, px + armX, 5.35, pz);
      pushColoredBox(this._batches.solid, 0.26, 0.85, 0.34, 0x15181c, px + armX * 1.4, 5.2, pz);
      const headX = px + armX * 1.4;
      for (const [oy, mat] of [[5.45, lampRed], [5.2, lampAmber], [4.95, lampGreen]]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.38), mat);
        l.position.set(headX, oy, pz);
        this.scene.add(l);
      }
    }
  }

  addHighwaySign(x, z, text, subText, rotY = 0) {
    // Cantilever green NH highway signboard supported on outer sidewalk edge (clear 5.4m drive headroom)
    const postX = rotY === Math.PI / 2 ? x : x + 9.2;
    const postZ = rotY === Math.PI / 2 ? z - 9.2 : z;
    this.makeBox(0.28, 6.2, 0.28, 0x4b535c, postX, 3.1, postZ, { collide: true, tag: 'gantry_pole' });
    this.makeBox(rotY === Math.PI / 2 ? 0.22 : 10.5, 0.22, rotY === Math.PI / 2 ? 10.5 : 0.22, 0x4b535c, (x + postX) / 2, 6.0, (z + postZ) / 2, { collide: false });
    this.addSign(text, subText, x, 5.75, z, 11.5, 1.9, rotY, '#144a2a');
  }

  buildRailwayLevelCrossings() {
    const railCrossMat = new THREE.MeshStandardMaterial({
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
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(cr.ewRoad ? 19 : 14, cr.ewRoad ? 14 : 19), railCrossMat);
      pad.rotation.x = -Math.PI / 2;
      if (!cr.ewRoad) pad.rotation.z = Math.PI / 2;
      pad.position.set(cr.x, 0.025, cr.z);
      pad.receiveShadow = true;
      this.scene.add(pad);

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

      for (const [gx, gz, tiltDir] of pOffsets) {
        this.makeBox(0.58, 1.5, 0.58, 0xd8a828, gx, 0.75, gz, { collide: true, tag: 'crossing_post' });
        this.makeBox(0.66, 0.38, 0.66, 0x1a1c1f, gx, 1.32, gz, { collide: false });
        this.makeBox(0.14, 1.75, 0.14, 0x2a2f36, gx, 2.35, gz, { collide: false });

        // Twin warning LED bulbs on mast
        for (const sx of [-0.22, 0.22]) {
          const lMat = new THREE.MeshStandardMaterial({ color: 0x3b0d0a, emissive: 0xff1e18, emissiveIntensity: 0 });
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), lMat);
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
        pts.push([x, 0.042, r.z]);
      }
    }
    for (const x of [0, -180, 180, 280]) {
      const zEnd = x === 0 ? 128 : 328;
      for (let z = -100; z <= zEnd; z += 12) {
        if (isNearJunc(x, z)) continue;
        pts.push([x, 0.042, z]);
      }
    }
    for (let x = -156; x <= 156; x += 12) pts.push([x, DAM_CREST_Y + 0.042, -205]);
    for (let i = 2; i < this.westGhatSegs.length - 1; i += 2) {
      const s = this.westGhatSegs[i];
      pts.push([s.x0, s.y0 + 0.042, s.z0]);
    }
    for (let i = 1; i < this.eastGhatSegs.length - 1; i += 2) {
      const s = this.eastGhatSegs[i];
      pts.push([s.x0, s.y0 + 0.042, s.z0]);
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
    this.scene.add(inst);
  }

  buildDrivewayConnections() {
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x35393f,
      bumpMap: this.textures.roadBumpTex,
      bumpScale: 0.015,
      roughness: 0.78,
      metalness: 0.06,
    });
    const addApron = (cx, cz, w, d) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), apronMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, 0.018, cz);
      m.receiveShadow = true;
      this.scene.add(m);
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
  }

  flushStaticBatches() {
    const addMerged = (geos, mat, cast = false) => {
      if (!geos.length) return;
      const merged = mergeGeometries(geos, false);
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    };

    addMerged(this._batches.solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.80, metalness: 0.08 }), true);
    addMerged(this._batches.concrete, new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.concreteTex,
      normalMap: this.textures.concreteNormalTex,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: this.textures.concreteRoughnessTex,
      roughness: 1.0,
    }), true);
    addMerged(this._batches.plaster, new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.plasterTex,
      normalMap: this.textures.plasterNormalTex,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.plasterRoughnessTex,
      roughness: 1.0,
    }), true);
    addMerged(this._batches.facade, new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.buildingFacadeTex,
      normalMap: this.textures.facadeNormalTex,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: this.textures.facadeRoughnessTex,
      roughness: 1.0,
      metalness: 0.12,
    }), true);
    addMerged(this._batches.curb, new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.concreteTex,
      normalMap: this.textures.concreteNormalTex,
      roughnessMap: this.textures.concreteRoughnessTex,
      roughness: 1.0,
    }), false);
    addMerged(this._batches.sidewalk, new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.sidewalkTex,
      normalMap: this.textures.sidewalkNormalTex,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: this.textures.sidewalkRoughnessTex,
      roughness: 1.0,
    }), false);
    addMerged(this._batches.asphalt, new THREE.MeshStandardMaterial({
      vertexColors: true,
      normalMap: this.textures.roadNormalTex,
      roughnessMap: this.textures.roadRoughnessTex,
      roughness: 0.92,
      metalness: 0.08,
    }), false);
    addMerged(this._batches.glass, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.45 }), false);
    if (this._batches.lampBulb.length) {
      this.sharedBulbMat = new THREE.MeshStandardMaterial({
        color: 0xffebc2,
        emissive: 0xffd082,
        emissiveIntensity: 0,
      });
      const mergedBulbs = mergeGeometries(this._batches.lampBulb, false);
      if (mergedBulbs) this.scene.add(new THREE.Mesh(mergedBulbs, this.sharedBulbMat));
      for (const [lx, ly, lz] of this._lampCoords || []) {
        this.skyWeather.registerStreetLight(lx, ly, lz, this.sharedBulbMat);
      }
    }
    this.buildHighwayCatEyes();
  }

  getRoadMaterial(repY = 8) {
    if (!this._roadMatCache) this._roadMatCache = new Map();
    if (!this._roadMatCache.has(repY)) {
      const tex = this.textures.roadTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(1, repY);
      const bump = this.textures.roadBumpTex.clone();
      bump.needsUpdate = true;
      bump.repeat.set(2, repY * 2);
      const normalMap = this.textures.roadNormalTex.clone();
      normalMap.needsUpdate = true;
      normalMap.repeat.set(2, repY * 2);
      const roughnessMap = this.textures.roadRoughnessTex.clone();
      roughnessMap.needsUpdate = true;
      roughnessMap.repeat.set(2, repY * 2);
      this._roadMatCache.set(repY, new THREE.MeshStandardMaterial({
        map: tex,
        normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap,
        bumpMap: bump,
        bumpScale: 0.015,
        roughness: 0.94,
        metalness: 0.08,
        envMapIntensity: 0.75,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }));
    }
    return this._roadMatCache.get(repY);
  }

  addRoadSegment(cx, cz, width, length, horizontal = false, addCurbs = true) {
    const repY = Math.max(1, Math.round(length / 18));
    const geo = new THREE.PlaneGeometry(width, length);
    const mesh = new THREE.Mesh(geo, this.getRoadMaterial(repY));
    mesh.rotation.x = -Math.PI / 2;
    if (horizontal) mesh.rotation.z = Math.PI / 2;
    mesh.position.set(cx, 0.025, cz);
    mesh.receiveShadow = true;
    this.scene.add(mesh);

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
          0xaab0b6,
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
          0x9ea3a8,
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
    const northPad = new THREE.Mesh(
      new THREE.CircleGeometry(9.0, 20),
      new THREE.MeshStandardMaterial({ color: 0x24272c, roughness: 0.76, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    );
    northPad.rotation.x = -Math.PI / 2;
    northPad.position.set(-380, 0.02, -111);
    northPad.receiveShadow = true;
    this.scene.add(northPad);

    // 3. Textured 4-Way & 3-Way T-Junctions (flush at Y=0.025, ZERO double planes!)
    const crossMat = new THREE.MeshStandardMaterial({
      map: this.textures.junctionTex,
      normalMap: this.textures.roadNormalTex,
      roughnessMap: this.textures.roadRoughnessTex,
      bumpMap: this.textures.roadBumpTex,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const tJuncMat = new THREE.MeshStandardMaterial({
      map: this.textures.tJunctionTex,
      normalMap: this.textures.roadNormalTex,
      roughnessMap: this.textures.roadRoughnessTex,
      bumpMap: this.textures.roadBumpTex,
      bumpScale: 0.015,
      roughness: 0.92,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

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
      const mat = j.kind === 'cross' ? crossMat : tJuncMat;
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(j.wx, j.wz), mat);
      patch.rotation.x = -Math.PI / 2;
      if (j.rotZ) patch.rotation.z = j.rotZ;
      patch.position.set(j.x, 0.025, j.z);
      patch.receiveShadow = true;
      this.scene.add(patch);

      const cOffX = j.wx / 2 + 1.05;
      const cOffZ = j.wz / 2 + 1.05;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          pushColoredBox(this._batches.sidewalk, 2.0, 0.10, 2.0, 0x9ea3a8, j.x + sx * cOffX, -0.02, j.z + sz * cOffZ);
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

    const lampCoords = [
      [-10, 5.8, -80], [10, 5.8, -20], [-10, 5.8, 40], [10, 5.8, 100],
      [-135, 5.8, 9], [-40, 5.8, -9], [40, 5.8, 9], [110, 5.8, -9], [220, 5.8, 9],
      [-135, 5.8, 132], [12, 5.8, 132], [110, 5.8, 132],
      [-110, DAM_CREST_Y + 5.6, -211], [-30, DAM_CREST_Y + 5.6, -211],
      [45, DAM_CREST_Y + 5.6, -211], [120, DAM_CREST_Y + 5.6, -211],
      [270, 5.8, 12], [270, 5.8, 90], [270, 5.8, 180], [-294, 5.8, 40],
    ];
    this._lampCoords = lampCoords;
    for (const [lx, ly, lz] of lampCoords) {
      const baseY = ly - 5.8;
      this.makeBox(0.32, 6.2, 0.32, 0x3b4046, lx, baseY + 3.1, lz, { collide: true, tag: 'pole' });
      const bGeo = new THREE.BoxGeometry(0.9, 0.25, 0.45);
      bGeo.translate(lx, baseY + 6.2, lz);
      this._batches.lampBulb.push(bGeo);
    }
  }

  buildCityRiverAndOverbridges() {
    const riverMat = new THREE.MeshStandardMaterial({
      map: this.textures.riverTex,
      normalMap: this.textures.waterNormalTex,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.waterRoughnessTex,
      color: 0x1b8ce0,
      roughness: 0.12,
      metalness: 0.36,
      envMapIntensity: 1.25,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const riverGeo = new THREE.PlaneGeometry(18, 685, 8, 84);
    const riverMesh = new THREE.Mesh(riverGeo, riverMat);
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.set(RIVER_X, 0.25, 178);
    riverMesh.receiveShadow = true;
    riverMesh.userData.noSSAO = true;
    this.scene.add(riverMesh);
    this.waterMeshes.push(riverMesh);
    this.waveSurfaces.push({
      mesh: riverMesh,
      baseY: 0.25,
      amp: 0.075,
      freqX: 0.14,
      freqZ: 0.09,
      speed: 3.1,
      flowDir: 1,
    });

    const bankSpans = [[-150, -120], [-92, -10], [10, 131], [149, 250], [270, 330], [350, 366], [378, 515]];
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
      const segs = 16;
      const x0 = -121;
      const span = 54;
      const bridgePts = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const s = Math.sin(u * Math.PI);
        bridgePts.push(new THREE.Vector3(x0 + u * span, s * s * 3.8, bz));
      }
      const deckRibbon = new THREE.Mesh(createCurvedRoadRibbon(bridgePts, width, 1 / 18), this.getRoadMaterial(1));
      deckRibbon.receiveShadow = true;
      this.scene.add(deckRibbon);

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

      // Bridge Entry Wingwalls & Yellow/Black Portal Hazard Markers on both approaches
      for (const endX of [-121.4, -66.6]) {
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
    const westSurface = new THREE.Mesh(createCurvedRoadRibbon(westPts, 12.0, 1 / 18), this.getRoadMaterial(1));
    westSurface.receiveShadow = true;
    this.scene.add(westSurface);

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

      const supportH = Math.max(1.2, midY + 0.25);
      // Keep concrete girder cleanly below curved asphalt (-0.18m margin) so zero concrete pokes on bends!
      pushOrient(this._batches.concrete, 12.8, supportH, len3d, 0x707478, 0, -supportH / 2 - 0.18, 0);
      pushOrient(this._batches.concrete, 0.44, 0.9, len3d, 0xb0b5ba, -6.22, 0.42, 0);
      pushOrient(this._batches.concrete, 0.44, 0.9, len3d, 0xb0b5ba, 6.22, 0.42, 0);

      // Under-deck ghat wall strictly below structure (-2.4m) -> impossible to snag vehicles driving uphill!
      if (midY > 4.2) {
        this.addCollider(midX, midZ, 7.0, 7.0, 0, Math.max(0.2, midY - 2.4), 'ghat_wall');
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
    const eastSurface = new THREE.Mesh(createCurvedRoadRibbon(eastPts, 13.0, 1 / 18), this.getRoadMaterial(1));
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
      const supportH = Math.max(1.2, midY + 0.25);
      pushOrient(this._batches.concrete, 13.8, supportH, len3d, 0x707478, 0, -supportH / 2 - 0.18, 0);
      pushOrient(this._batches.concrete, 0.44, 0.9, len3d, 0xb0b5ba, -6.72, 0.42, 0);
      pushOrient(this._batches.concrete, 0.44, 0.9, len3d, 0xb0b5ba, 6.72, 0.42, 0);

      if (midY > 4.2) {
        this.addCollider(midX, midZ, 7.2, 7.2, 0, Math.max(0.2, midY - 2.4), 'ghat_wall');
      }
    }

    // Yellow/Black Curve Chevron Boards strictly outside outer guardrails along Mountain Ghats
    for (let i = 10; i <= 62; i += 10) {
      const p0 = westPts[i];
      const p1 = westPts[Math.min(westSegs, i + 1)];
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      pushColoredBox(this._batches.solid, 0.14, 1.25, 0.14, 0x3b4046, p0.x - Math.cos(yaw) * 6.55, p0.y + 0.65, p0.z + Math.sin(yaw) * 6.55);
      pushColoredBox(this._batches.solid, 0.95, 0.58, 0.1, 0xe6b42e, p0.x - Math.cos(yaw) * 6.55, p0.y + 1.35, p0.z + Math.sin(yaw) * 6.55, yaw);
    }
    for (let i = 6; i <= 40; i += 9) {
      const p0 = eastPts[i];
      const p1 = eastPts[Math.min(eastSegs, i + 1)];
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      pushColoredBox(this._batches.solid, 0.14, 1.25, 0.14, 0x3b4046, p0.x + Math.cos(yaw) * 7.0, p0.y + 0.65, p0.z - Math.sin(yaw) * 7.0);
      pushColoredBox(this._batches.solid, 0.95, 0.58, 0.1, 0xe6b42e, p0.x + Math.cos(yaw) * 7.0, p0.y + 1.35, p0.z - Math.sin(yaw) * 7.0, yaw);
    }

    this.addSign('CHANDIL DAM GHAT ROAD', 'WINDING MOUNTAIN ASCENT ↑', -188, 5.4, -102, 8.5, 1.7, 0, '#1b2838');
  }

  buildChandilDam() {
    const waterMat = new THREE.MeshStandardMaterial({
      map: this.textures.waterTex,
      normalMap: this.textures.waterNormalTex,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: this.textures.waterRoughnessTex,
      color: 0x1686e2,
      roughness: 0.11,
      metalness: 0.38,
      envMapIntensity: 1.3,
      transparent: true,
      opacity: 0.80,
      side: THREE.DoubleSide,
    });
    const resWater = new THREE.Mesh(new THREE.PlaneGeometry(1180, 540, 54, 34), waterMat);
    resWater.rotation.x = -Math.PI / 2;
    resWater.position.set(0, RESERVOIR_Y, -492);
    resWater.receiveShadow = true;
    resWater.userData.noSSAO = true;
    this.scene.add(resWater);
    this.waterMeshes.push(resWater);
    this.waveSurfaces.push({
      mesh: resWater,
      baseY: RESERVOIR_Y,
      amp: 0.14,
      freqX: 0.048,
      freqZ: 0.064,
      speed: 2.1,
      flowDir: 0,
    });

    // Floating Sparkling White Wave-Crest Foam Streaks across Upper Reservoir, Stilling Basin & River!
    const foamGeo = new THREE.BoxGeometry(2.8, 0.03, 0.55);
    const foamMat = new THREE.MeshStandardMaterial({ color: 0xeaf7ff, roughness: 0.36, metalness: 0.05, transparent: true, opacity: 0.44 });
    const foamCount = 78;
    this.waveFoamInst = new THREE.InstancedMesh(foamGeo, foamMat, foamCount);
    this.waveFoamInst.userData.noSSAO = true;
    for (let i = 0; i < foamCount; i++) {
      if (i < 42) {
        this.waveFoamData.push({
          x: (Math.random() - 0.5) * 420,
          y: RESERVOIR_Y + 0.06,
          z: -245 - Math.random() * 240,
          spd: 1.4 + Math.random() * 1.4,
          phase: Math.random() * 6.28,
          len: 0.8 + Math.random() * 1.8,
          zone: 'dam',
        });
      } else if (i < 58) {
        this.waveFoamData.push({
          x: -114 + Math.random() * 176,
          y: 0.34,
          z: -190 + Math.random() * 34,
          spd: 2.4 + Math.random() * 1.8,
          phase: Math.random() * 6.28,
          len: 0.9 + Math.random() * 1.4,
          zone: 'basin',
        });
      } else {
        this.waveFoamData.push({
          x: RIVER_X + (Math.random() - 0.5) * 11,
          y: 0.28,
          z: -140 + Math.random() * 610,
          spd: 3.4 + Math.random() * 2.2,
          phase: Math.random() * 6.28,
          len: 0.7 + Math.random() * 1.1,
          zone: 'river',
        });
      }
    }
    this.scene.add(this.waveFoamInst);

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

    const fallMat = new THREE.MeshStandardMaterial({
      map: this.textures.waterfallTex,
      color: 0xc2e9ff,
      emissive: 0x20689c,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });

    const pierXs = [-112, -90, -68, -46, -24, -2, 20, 42, 64];
    for (let i = 0; i < pierXs.length; i++) {
      const px = pierXs[i];
      this.makeBox(3.8, DAM_CREST_Y, 22, 0x767b80, px, DAM_CREST_Y / 2, -210, { map: this.textures.concreteTex, collide: true });
      pushColoredBox(this._batches.concrete, 3.2, 12.0, 5.2, 0x6b7075, px, 6.0, -197.5, 0, -0.22, 0);
      this.makeBox(3.4, 4.6, 4.4, 0x525a62, px, DAM_CREST_Y + 2.3, -215, { collide: true });
      this.makeBox(3.8, 0.55, 4.8, 0x353c44, px, DAM_CREST_Y + 4.8, -215, { collide: false });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), lampBeaconMat);
      beacon.position.set(px, DAM_CREST_Y + 5.25, -215);
      this.scene.add(beacon);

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
        this.makeBox(18.0, 0.42, 4.5, 0xe8f6ff, bayX, 0.35, -193.5, { collide: false });
      }
    }

    const basinMat = new THREE.MeshStandardMaterial({
      map: this.textures.riverTex,
      normalMap: this.textures.waterNormalTex,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.waterRoughnessTex,
      color: 0x269cf2,
      roughness: 0.13,
      metalness: 0.34,
      envMapIntensity: 1.2,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const tailBasin = new THREE.Mesh(new THREE.PlaneGeometry(196, 46, 30, 12), basinMat);
    tailBasin.rotation.x = -Math.PI / 2;
    tailBasin.position.set(-24, 0.28, -176);
    tailBasin.userData.noSSAO = true;
    this.scene.add(tailBasin);
    this.waterMeshes.push(tailBasin);
    this.waveSurfaces.push({
      mesh: tailBasin,
      baseY: 0.28,
      amp: 0.11,
      freqX: 0.12,
      freqZ: 0.18,
      speed: 3.8,
      flowDir: 1,
    });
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
    const floodMat = new THREE.MeshStandardMaterial({ color: 0xfff3d4, emissive: 0xffe4a8, emissiveIntensity: 1.8 });
    for (const fx of [-118, -68, 20, 72]) {
      pushColoredBox(this._batches.solid, 0.35, 9.5, 0.35, 0x3b424a, fx, DAM_CREST_Y + 4.75, -198.2);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.45, 0.45), floodMat);
      fl.position.set(fx, DAM_CREST_Y + 9.4, -198.2);
      this.scene.add(fl);
    }

    const crestRoad = new THREE.Mesh(new THREE.PlaneGeometry(12, 330), this.getRoadMaterial(18));
    crestRoad.rotation.x = -Math.PI / 2;
    crestRoad.rotation.z = Math.PI / 2;
    crestRoad.position.set(0, DAM_CREST_Y + 0.025, -205);
    crestRoad.receiveShadow = true;
    this.scene.add(crestRoad);
    this.makeBox(332, 0.9, 13, 0x858a8e, 0, DAM_CREST_Y - 0.50, -205, { map: this.textures.concreteTex, collide: false });

    this.makeBox(200.2, 1.15, 0.45, 0xb0b5ba, -64.9, DAM_CREST_Y + 0.58, -198.8, { collide: true });
    this.makeBox(112.2, 1.15, 0.45, 0xb0b5ba, 108.9, DAM_CREST_Y + 0.58, -198.8, { collide: true });
    // Open North Guardrail cleanly at Solid West Abutment (X = -143..-133) leading straight onto wide Boat Marina Stairs!
    this.makeBox(22, 1.15, 0.45, 0xb0b5ba, -154, DAM_CREST_Y + 0.58, -211.2, { collide: true });
    this.makeBox(298, 1.15, 0.45, 0xb0b5ba, 16, DAM_CREST_Y + 0.58, -211.2, { collide: true });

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
      pushColoredBox(this._batches.solid, 0.45, 0.02, 11.2, 0xe0b238, dx, DAM_CREST_Y + 0.036, -205);
    }
    this.addSign('CHANDIL DAM VIEWPOINT', '8 GATES • PANORAMIC SKY DECK', 0, DAM_CREST_Y + 3.6, -198.5, 14, 2.8, 0, '#16202b');

    // Unobstructed Solid-Abutment Boat Marina Staircase & Timber Scuba Jetty at X = -138 (ZERO spillway gate blocking path!)
    pushColoredBox(this._batches.concrete, 8.6, 0.55, 12.6, 0x7e8287, -138, 16.4, -217.0, 0, -0.26, 0);
    for (let s = 0; s < 10; s++) {
      this.makeBox(8.0, 0.34, 1.15, 0x9aa0a6, -138, 17.85 - s * 0.30, -212.0 - s * 1.12, { collide: false });
    }
    this.makeBox(0.28, 1.0, 12.0, 0xd6a44e, -142.4, 16.9, -217.0, { collide: true });
    this.makeBox(0.28, 1.0, 12.0, 0xd6a44e, -133.6, 16.9, -217.0, { collide: true });

    this.makeBox(26, 0.45, 20, 0x6b4b31, -138, RESERVOIR_Y + 0.22, -233, { collide: false });
    this.makeBox(10, 0.35, 5, 0x5c3e26, -138, RESERVOIR_Y - 0.04, -245, { collide: false });
    for (const [px, pz] of [[-150.5, -242.5], [-125.5, -242.5], [-150.5, -223.5], [-125.5, -223.5]]) {
      this.makeBox(0.36, 1.4, 0.36, 0x452f1d, px, RESERVOIR_Y + 0.7, pz, { collide: false });
    }
    this.makeBox(2.4, 1.8, 0.8, 0x1e5c8a, -130, RESERVOIR_Y + 1.1, -240, { collide: true });
    this.addSign('BOAT & SCUBA MARINA JETTY', 'PRESS [E] SCUBA GEAR • [F] BOAT', -138, RESERVOIR_Y + 2.5, -224.5, 9.2, 1.6, Math.PI, '#123654');

    this.zones.push({ id: 'chandil_dam', name: 'Chandil Dam Viewpoint', pos: new THREE.Vector3(44, DAM_CREST_Y, -205), radius: 18 });
    this.zones.push({ id: 'dam_jetty', name: 'Dam Boat & Scuba Jetty', pos: new THREE.Vector3(-138, RESERVOIR_Y + 0.43, -233), radius: 10 });
  }

  buildUnderwaterLife() {
    const dummy = new THREE.Object3D();

    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x3b4d54, roughness: 0.9 });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, 75);
    for (let i = 0; i < 75; i++) {
      dummy.position.set((Math.random() - 0.5) * 320, 0.2 + Math.random() * 0.4, -236 - Math.random() * 140);
      dummy.rotation.set(Math.random() * 2, Math.random() * 2, 0);
      dummy.scale.set(0.9 + Math.random() * 2.2, 0.5 + Math.random() * 1.1, 0.9 + Math.random() * 2.0);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(rockInst);

    const weedGeo = new THREE.ConeGeometry(0.28, 3.6, 5);
    weedGeo.translate(0, 1.8, 0);
    const weedMat = new THREE.MeshStandardMaterial({ color: 0x1d6b47, roughness: 0.85 });
    const weedInst = new THREE.InstancedMesh(weedGeo, weedMat, 95);
    for (let i = 0; i < 95; i++) {
      dummy.position.set((Math.random() - 0.5) * 300, 0, -236 - Math.random() * 135);
      dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * 3.14, (Math.random() - 0.5) * 0.2);
      const s = 0.6 + Math.random() * 1.3;
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      weedInst.setMatrixAt(i, dummy.matrix);
    }
    this.scene.add(weedInst);

    const fishGeo = createRealFishGeometry();
    const fishMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.32 });
    const fishCount = 45;
    this.fishInst = new THREE.InstancedMesh(fishGeo, fishMat, fishCount);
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
    this.scene.add(this.fishInst);
    this._fishDummy = new THREE.Object3D();
  }

  buildJeetHomeAndFruitShop() {
    const hx = -65;
    const hz = -30;
    this.makeBox(16, 4.4, 12, 0xd4c2a3, hx, 2.2, hz, { map: this.textures.plasterTex, collide: true });
    this.makeBox(17, 0.45, 13, 0x73695e, hx, 4.6, hz, { collide: false });
    this.makeBox(17, 0.6, 0.35, 0xbfb29d, hx, 5.1, hz + 6.3, { collide: false });
    this.makeBox(17, 0.6, 0.35, 0xbfb29d, hx, 5.1, hz - 6.3, { collide: false });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 1.35, 14), new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.45 }));
    tank.position.set(hx - 4.5, 5.5, hz - 2.5);
    tank.castShadow = true;
    this.scene.add(tank);

    const winGlass = new THREE.MeshStandardMaterial({ color: 0x182533, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.3 });
    this.makeBox(2.2, 1.4, 0.22, 0x182533, hx - 2.5, 2.3, hz + 6.06, { collide: false, material: winGlass });
    this.makeBox(2.2, 3.0, 0.2, 0x4f3524, hx + 4, 1.5, hz + 6.08, { collide: false });
    this.addSign("JEET'S HOUSE", 'CHANDIL BAZAAR • JEET, PAPA & MAA', hx + 4, 4.1, hz + 6.2, 5.2, 1.3, 0, '#1e272e');

    const sx = -65;
    const sz = -17;
    this.makeBox(10, 3.2, 4.2, 0xc9b492, sx - 2, 1.6, sz - 2, { collide: true });
    this.makeBox(8.5, 1.0, 2.2, 0x7a5131, sx - 2, 0.5, sz + 1.4, { collide: true });
    const awning = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.16, 4.6), new THREE.MeshStandardMaterial({ color: 0x2f5e3b, roughness: 0.75 }));
    awning.position.set(sx - 2, 3.3, sz + 0.5);
    awning.rotation.x = 0.14;
    this.scene.add(awning);

    const fruitData = [
      { x: sx - 5.0, col: 0xd94336 },
      { x: sx - 3.1, col: 0xe6a82e },
      { x: sx - 1.2, col: 0xd9c936 },
      { x: sx + 0.7, col: 0x2f7038 },
    ];
    for (const f of fruitData) {
      this.makeBox(1.5, 0.4, 1.3, 0x5c3e26, f.x, 1.15, sz + 1.4, { collide: false });
      for (let i = 0; i < 6; i++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshStandardMaterial({ color: f.col, roughness: 0.55 }));
        fruit.position.set(f.x + ((i % 3) - 1) * 0.4, 1.45, sz + 1.2 + Math.floor(i / 3) * 0.4);
        this.scene.add(fruit);
      }
    }

    this.addSign('PAPA FRUIT SHOP', 'FRESH FRUITS • EARN ₹250/SHIFT', sx - 2, 3.85, sz + 2.8, 6.2, 1.4, 0, '#1f3624');
    this.zones.push({ id: 'jeet_home', name: "Jeet's Home", pos: new THREE.Vector3(hx + 4, 0, hz + 8), radius: 7 });
    this.zones.push({ id: 'fruit_shop', name: "Papa's Fruit Shop", pos: new THREE.Vector3(sx - 2, 0, sz + 4.5), radius: 6 });
  }

  buildRiyaHouse() {
    const rx = 75;
    const rz = -36;
    this.makeBox(16, 4.2, 14, 0xd8cbbb, rx, 2.1, rz, { map: this.textures.plasterTex, collide: true });
    this.makeBox(2.2, 3.0, 0.2, 0x3b2a1e, rx, 1.5, rz + 7.08, { collide: false });
    this.makeBox(18.5, 0.4, 17, 0xbab4ab, rx - 0.5, 4.2, rz + 0.5, { collide: false });

    this.makeBox(12, 3.6, 0.4, 0xe3d8cc, 77.5, 6.2, -43.2, { collide: true });
    this.makeBox(0.4, 3.6, 12.2, 0xe3d8cc, 83.3, 6.2, -37.2, { collide: true });
    this.makeBox(7.2, 3.6, 0.4, 0xe3d8cc, 79.8, 6.2, -31.2, { collide: true });
    this.makeBox(0.4, 3.6, 7.6, 0xe3d8cc, 71.7, 6.2, -39.6, { collide: true });
    this.makeBox(13, 0.4, 13, 0x625a52, 77.5, 8.2, -37.2, { collide: false });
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

    this.addSign("RIYA'S HOUSE", 'POLICE QUARTERS • UPPER FLOOR ACCESS', rx, 4.6, rz + 7.2, 6.2, 1.4, 0, '#1e2838');
    this.zones.push({ id: 'riya_house', name: "Riya's House", pos: new THREE.Vector3(rx, 0, rz + 9), radius: 8 });
    this.zones.push({ id: 'riya_room', name: "Riya's Upper Floor Room", pos: new THREE.Vector3(76.5, 4.4, -36.5), radius: 5.5 });
  }

  buildSchoolCampus() {
    this.schoolCampus = new SchoolCampus(this);
  }

  buildOyoAndPg() {
    const ox = -125;
    const oz = 95;
    this.makeBox(24, 11.5, 12, 0xd8d3cb, ox, 5.75, oz - 6, { map: this.textures.plasterTex, collide: true });
    this.makeBox(24.4, 1.6, 12.4, 0xa82828, ox, 10.8, oz - 6, { collide: false });
    this.addSign('OYO CHANDIL RESIDENCY', 'AC ROOMS & PG RENTALS • ₹600 / STAY', ox, 10.8, oz + 0.3, 14, 2.5, 0, '#8f1f1f');

    this.makeBox(0.5, 3.8, 12, 0xd4cdc2, ox - 10, 1.9, oz + 6, { collide: true });
    this.makeBox(0.5, 3.8, 12, 0xd4cdc2, ox + 10, 1.9, oz + 6, { collide: true });
    this.makeBox(8.2, 3.8, 0.5, 0xd4cdc2, ox - 5.9, 1.9, oz + 12, { collide: true });
    this.makeBox(8.2, 3.8, 0.5, 0xd4cdc2, ox + 5.9, 1.9, oz + 12, { collide: true });
    this.makeBox(21, 0.4, 12.8, 0x57524c, ox, 4.0, oz + 6, { collide: false });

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
    const px = 135;
    const pz = 42;
    this.makeBox(22, 6.2, 14, 0xc9bca6, px, 3.1, pz, { map: this.textures.plasterTex, collide: true });
    this.makeBox(23, 0.5, 15, 0x46515c, px, 6.45, pz, { collide: false });
    this.addSign('CHANDIL THANA', 'JHARKHAND POLICE STATION', px, 5.4, pz - 7.2, 12, 2.2, Math.PI, '#1d2d44');
    this.zones.push({ id: 'police_station', name: 'Chandil Police Station', pos: new THREE.Vector3(px, 0, pz - 12), radius: 10 });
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

  buildHelipad(hx, hz, label) {
    const hpad = new THREE.Mesh(
      new THREE.CylinderGeometry(10, 10.2, 0.08, 24),
      new THREE.MeshStandardMaterial({ map: this.textures.concreteTex, color: 0x3b4047, roughness: 0.82 })
    );
    hpad.position.set(hx, 0.04, hz);
    hpad.receiveShadow = true;
    this.scene.add(hpad);
    this.makeBox(1.0, 0.02, 6.8, 0xd6a44e, hx - 2.1, 0.09, hz, { collide: false });
    this.makeBox(1.0, 0.02, 6.8, 0xd6a44e, hx + 2.1, 0.09, hz, { collide: false });
    this.makeBox(4.2, 0.02, 1.0, 0xd6a44e, hx, 0.09, hz, { collide: false });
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
    const s = cfg.airsideSign;
    const tx = cfg.termCenterX;
    const rx = cfg.runwayX;
    const zMid = 54;
    const wallMatColor = 0xdbe0e6;
    const steelBlue = 0x162b44;
    const trimGold = 0xd6a44e;
    const mullionHex = 0x2a333d;
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x24557a,
      roughness: 0.06,
      metalness: 0.35,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.28,
    });

    // 1. Textured Concrete Apron + Weathered Touchdown Runway + Illuminated Taxiways + Blast Pads
    const rwyMinZ = cfg.rwyMinZ ?? -68;
    const rwyMaxZ = cfg.rwyMaxZ ?? 248;
    const rwyLen = rwyMaxZ - rwyMinZ;
    const rwyCenterZ = (rwyMinZ + rwyMaxZ) * 0.5;
    const apronCx = tx + s * 46;
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(58, Math.max(310, rwyLen + 12)),
      new THREE.MeshStandardMaterial({
        map: this.textures.concreteTex,
        normalMap: this.textures.concreteNormalTex,
        roughnessMap: this.textures.concreteRoughnessTex,
        color: 0x747a80,
        roughness: 0.95,
      })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(apronCx, 0.035, rwyCenterZ);
    apron.receiveShadow = true;
    this.scene.add(apron);

    this.makeBox(cfg.linkW, 0.04, 144, 0x2c3037, cfg.linkX, 0.02, zMid, { collide: false });

    const rwyTex = this.textures.runwayTex.clone();
    rwyTex.needsUpdate = true;
    rwyTex.repeat.set(1, Math.max(6, Math.round(rwyLen / 46)));
    const rwyNorm = this.textures.runwayNormalTex.clone();
    rwyNorm.needsUpdate = true;
    rwyNorm.repeat.set(1, Math.max(6, Math.round(rwyLen / 46)));
    const rwyRough = this.textures.runwayRoughnessTex.clone();
    rwyRough.needsUpdate = true;
    rwyRough.repeat.set(1, Math.max(6, Math.round(rwyLen / 46)));
    const runway = new THREE.Mesh(
      new THREE.PlaneGeometry(42, rwyLen + 16),
      new THREE.MeshStandardMaterial({
        map: rwyTex,
        normalMap: rwyNorm,
        roughnessMap: rwyRough,
        color: 0xffffff,
        roughness: 0.92,
        metalness: 0.06,
      })
    );
    runway.rotation.x = -Math.PI / 2;
    runway.position.set(rx, 0.045, rwyCenterZ);
    runway.receiveShadow = true;
    this.scene.add(runway);

    // Centerline Dash + Threshold Piano Keys + Aiming Point Blocks + Touchdown Zone Bars!
    for (let z = rwyMinZ + 22; z <= rwyMaxZ - 22; z += 16) {
      this.makeBox(0.95, 0.05, 8.5, 0xe8ecf0, rx, 0.05, z, { collide: false });
    }
    for (const thrZ of [rwyMinZ + 9, rwyMaxZ - 9]) {
      for (let ex = rx - 15.5; ex <= rx + 15.5; ex += 4.4) {
        this.makeBox(1.55, 0.05, 10.5, 0xe8ecf0, ex, 0.05, thrZ, { collide: false });
      }
    }
    for (const aimZ of [rwyMinZ + 44, rwyMaxZ - 44]) {
      this.makeBox(4.2, 0.052, 18.0, 0xf2f4f7, rx - 9.2, 0.05, aimZ, { collide: false });
      this.makeBox(4.2, 0.052, 18.0, 0xf2f4f7, rx + 9.2, 0.05, aimZ, { collide: false });
    }
    for (const tdZ of [rwyMinZ + 26, rwyMinZ + 66, rwyMaxZ - 26, rwyMaxZ - 66]) {
      this.makeBox(2.0, 0.05, 8.5, 0xe8ecf0, rx - 7.5, 0.05, tdZ, { collide: false });
      this.makeBox(2.0, 0.05, 8.5, 0xe8ecf0, rx + 7.5, 0.05, tdZ, { collide: false });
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
      this.makeBox(Math.abs(taxiX - (tx + s * 22)), 0.045, 0.45, 0xf2b718, (taxiX + tx + s * 22) * 0.5, 0.048, gz, { collide: false });
      this.makeBox(0.65, 0.048, 5.8, 0xd9483b, tx + s * 22.5, 0.049, gz, { collide: false });
    }

    // Single InstancedMesh: Runway Edge Lights + Blue Taxiway Lights + PAPI 4-Light Glide Boxes + Threshold & Approach Lamps!
    const lightPts = [];
    for (let z = rwyMinZ + 4; z <= rwyMaxZ - 4; z += 18) {
      lightPts.push([rx - 20.2, z, 0xfff0c2]);
      lightPts.push([rx + 20.2, z, 0xfff0c2]);
      lightPts.push([taxiX - s * 4.5, z, 0x2f8cff]);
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
    const rLightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.1 });
    rLightMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance += diffuseColor.rgb * 1.15;\n#endif'
      );
    };
    const rLightInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.28, 6, 6),
      rLightMat,
      lightPts.length
    );
    const dummy = new THREE.Object3D();
    const lc = new THREE.Color();
    lightPts.forEach(([lx, lz, hex], idx) => {
      dummy.position.set(lx, 0.16, lz);
      dummy.updateMatrix();
      rLightInst.setMatrixAt(idx, dummy.matrix);
      rLightInst.setColorAt(idx, lc.setHex(hex));
    });
    this.scene.add(rLightInst);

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
    for (const wz of [7, 27, 81, 101]) {
      this.makeBox(0.30, 3.8, 14, 0x24557a, curbX, 1.9, wz, { collide: false, material: glassMat });
      this.makeBox(0.38, 4.4, 14, wallMatColor, curbX, 6.8, wz, { collide: false });
      this.makeBox(0.34, 3.8, 0.16, mullionHex, curbX, 1.9, wz - 3.5, { collide: false });
      this.makeBox(0.34, 3.8, 0.16, mullionHex, curbX, 1.9, wz + 3.5, { collide: false });
    }
    for (const wz of [26, 40, 68, 82]) {
      this.makeBox(0.30, 8.8, 10, 0x24557a, airX, 4.4, wz, { collide: false, material: glassMat });
      this.makeBox(0.36, 8.8, 0.18, mullionHex, airX, 4.4, wz, { collide: false });
    }
    for (const ez of [-4, 112]) {
      this.makeBox(40, 3.4, 0.6, wallMatColor, tx, 1.7, ez, { map: this.textures.plasterTex, collide: true });
      this.makeBox(36, 5.2, 0.25, 0x24557a, tx, 6.0, ez, { collide: false, material: glassMat });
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
      this.addSign(`BOARDING GATE ${gi + 1}`, '25s HALT • WALK THROUGH TO PLANE', airX - s * 1.2, 4.4, gz, 5.2, 1.1, extRotY, '#0b1829', '#4fe3ff');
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
    this.addSign('NATIONAL FLIGHTS • 25s TURNAROUND', 'AI-402 • 6E-215 • QP-118 • UK-709 • BOARDING GATES', tx - s * 1.5, 5.6, zMid, 10.6, 1.85, extRotY, '#0b121c', '#3df283');

    // Elevated Glass & Steel Passenger Boarding Bridges (Jetways) at Gates 1, 2, 3
    for (const gz of [10, 54, 98]) {
      const jx = airX + s * 6.4;
      this.makeBox(12.6, 2.2, 2.5, 0xcbd5e1, jx, 4.15, gz, { collide: false });
      this.makeBox(10.8, 1.35, 2.56, 0x24557a, jx, 4.2, gz, { collide: false, material: glassMat });
      this.makeBox(12.8, 0.25, 2.7, steelBlue, jx, 5.25, gz, { collide: false });
      this.makeBox(0.45, 3.1, 0.45, 0x454e58, airX + s * 11.5, 1.55, gz + s * 1.8, { collide: true });
    }

    // 3. Tall 30m ATC Control Tower + White Geodesic Radar Dome + Rotating Radar!
    this.makeBox(7.2, 23, 7.2, 0xc3c8ce, cfg.towerX, 11.5, cfg.towerZ, { map: this.textures.concreteTex, collide: true });
    this.makeBox(11.8, 4.4, 11.8, 0x16293d, cfg.towerX, 25.2, cfg.towerZ, { collide: false, material: glassMat });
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
      this.scene.add(fTank);
    }
    this.makeBox(5.2, 2.6, 2.4, 0xc92a2a, apronCx - s * 10, 1.3, -18, { collide: true });
    this.makeBox(2.2, 2.1, 2.4, 0xf2b718, apronCx - s * 10, 2.75, -18, { collide: false });
    for (const hz of [-32, 172]) this.buildHelipad(cfg.heliX, hz, `${cfg.shortLabel} HELIPAD`);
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
    // Truss-supported V-pitched galvanized Indian Railway platform shed with spaced B1 / B2 coach boards (never overlapping center LED!)
    const wingY = 4.32;
    if (alongX) {
      const halfZ = spanD * 0.27;
      this.makeBox(spanW, 0.14, spanD * 0.54, roofHex, cx, wingY, cz - halfZ, { rotX: 0.16, collide: false });
      this.makeBox(spanW, 0.14, spanD * 0.54, roofHex, cx, wingY, cz + halfZ, { rotX: -0.16, collide: false });
      this.makeBox(spanW, 0.20, 0.28, 0xd8dfe6, cx, 4.52, cz, { collide: false });
      for (let tx = cx - spanW * 0.42; tx <= cx + spanW * 0.42 + 0.1; tx += 12) {
        this.makeBox(0.14, 0.14, spanD * 0.94, 0x6c757e, tx, 4.02, cz, { collide: false });
      }
      const off = spanW * 0.32;
      this.addSign('B1', 'COACH', cx - off, 3.60, cz, 1.45, 0.46, trackFaceRotY, '#0d141c', '#ffcf4d');
      this.addSign('B2', 'COACH', cx + off, 3.60, cz, 1.45, 0.46, trackFaceRotY, '#0d141c', '#ffcf4d');
    } else {
      const halfX = spanW * 0.27;
      this.makeBox(spanW * 0.54, 0.14, spanD, roofHex, cx - halfX, wingY, cz, { rotZ: -0.16, collide: false });
      this.makeBox(spanW * 0.54, 0.14, spanD, roofHex, cx + halfX, wingY, cz, { rotZ: 0.16, collide: false });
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
    this.makeBox(3.2, 1.05, 1.8, 0x204878, bx, y + 0.525, bz, { rotY, collide: false });
    this.makeBox(3.35, 0.08, 1.95, 0xd0d6dc, bx, y + 1.08, bz, { rotY, collide: false });
    this.makeBox(3.6, 0.18, 2.4, 0xc2362a, bx, y + 2.65, bz, { rotY, collide: false });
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
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff5db, emissive: 0xffe29a, emissiveIntensity: 0.4 });
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(alongX ? length : 0.22, 0.08, alongX ? 0.22 : length),
      lampMat
    );
    lamp.position.set(x, y, z);
    this.scene.add(lamp);
    this.skyWeather?.registerStreetLight(x, y - 0.3, z, lampMat);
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
    this.makeBox(15.0, 0.78, 96, 0x9ca0a4, -338.75, 0.39, jz, { map: this.textures.concreteTex, collide: false });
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
    this.makeBox(11.0, 0.78, 94, 0x9ca0a4, -364.45, 0.39, jz, { map: this.textures.concreteTex, collide: false });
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
    this.makeBox(12.2, 6.8, 28, 0xd8c6a6, -323.0, 3.4, jz - 21, { map: this.textures.buildingFacadeTex, collide: true }); // North Ticket Wing
    this.makeBox(12.8, 0.48, 29, 0x254368, -323.0, 7.0, jz - 21, { collide: false });
    this.addSign('BOOKING • TICKET COUNTER', 'RESERVATION • UTS PASSES', -316.7, 3.5, jz - 21, 7.6, 1.25, Math.PI / 2, '#132842');
    this.makeBox(12.2, 6.8, 28, 0xd8c6a6, -323.0, 3.4, jz + 21, { map: this.textures.buildingFacadeTex, collide: true }); // South Waiting Lounge
    this.makeBox(12.8, 0.48, 29, 0x254368, -323.0, 7.0, jz + 21, { collide: false });
    this.addSign('WAITING HALL • RPF', 'RETIREMENT ROOMS • ENQUIRY', -316.7, 3.5, jz + 21, 7.6, 1.25, Math.PI / 2, '#132842');
    // Central Open Concourse Bridge Floor (Z = jz-7 .. jz+7) + Vaulted Tower Roof (y = 6.8..12.8) + Porch Columns
    this.makeBox(14.5, 0.78, 14, 0xb8b2a6, -324.0, 0.39, jz, { map: this.textures.concreteTex, collide: false });
    this.makeBox(14.5, 1.6, 14.4, 0x254368, -323.0, 7.6, jz, { collide: false });
    this.makeBox(7.2, 4.4, 8.2, 0xdccbb0, -321.0, 10.6, jz, { map: this.textures.plasterTex, collide: false }); // Clock Tower Turret
    this.makeBox(8.0, 1.2, 9.0, 0x99352b, -321.0, 13.4, jz, { collide: false });
    this.makeBox(4.8, 0.36, 14.4, 0x99352b, -314.6, 5.2, jz, { collide: false }); // Street Drop-off Portico Canopy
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
    this.makeBox(66, 0.78, 11.0, 0xa2a6aa, dHx, 0.39, pf1Z, { map: this.textures.concreteTex, collide: false });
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
    this.makeBox(66, 0.78, 3.1, 0xa2a6aa, dHx, 0.39, pf2Z, { map: this.textures.concreteTex, collide: false });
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
    this.makeBox(17, 5.4, 8.2, 0xd4c3a4, -59.5, 2.7, -75.35, { map: this.textures.buildingFacadeTex, collide: true }); // West Ticket Wing
    this.makeBox(18, 0.45, 9.0, 0x1e3c62, -59.5, 5.6, -75.35, { collide: false });
    this.addSign('DAM HALT TICKETS', 'RESERVATION • UTS COUNTER', -59.5, 2.9, -71.15, 7.4, 1.2, 0, '#132842');
    this.makeBox(17, 5.4, 8.2, 0xd4c3a4, -32.5, 2.7, -75.35, { map: this.textures.buildingFacadeTex, collide: true }); // East Waiting Wing
    this.makeBox(18, 0.45, 9.0, 0x1e3c62, -32.5, 5.6, -75.35, { collide: false });
    this.addSign('BOARD ANY TRAIN', '6 TRAINS LOOP • WAITING HALL', -32.5, 2.9, -71.15, 7.4, 1.2, 0, '#132842');
    // Open Walk-through Central Concourse Portico (X = -51 .. -41, straight onto PF 1!)
    this.makeBox(10.2, 0.78, 8.2, 0xb8b2a6, -46.0, 0.39, -75.35, { map: this.textures.concreteTex, collide: false });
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
    this.makeBox(9.85, 0.78, 94, 0xa2a6aa, 445.4, 0.39, mz, { map: this.textures.concreteTex, collide: false });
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
    this.makeBox(11.4, 0.78, 94, 0xa2a6aa, 468.8, 0.39, mz, { map: this.textures.concreteTex, collide: false });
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
    this.makeBox(3.4, 0.78, 14, 0xb8b2a6, 439.1, 0.39, mz, { map: this.textures.concreteTex, collide: false });
    this.makeBox(3.8, 1.0, 14.4, 0x164a41, 439.1, 5.9, mz, { collide: false });
    this.addSign('MANIKUI TERMINAL GATE', 'PLATFORMS 1 & 2', 437.1, 5.9, mz, 9.6, 1.5, -Math.PI / 2, '#144a38');
    this.addConcourseSteps({ axis: 'x', x1: 434.2, x2: 437.5, z1: mz - 7, z2: mz + 7, goingPos: true });
    this.makeBox(3.4, 5.4, 18, 0xd8cfc0, 438.8, 2.7, mz - 16, { map: this.textures.buildingFacadeTex, collide: true });
    this.addSign('AIRPORT RLY TICKETS', 'RESERVATION COUNTER', 437.0, 2.9, mz - 16, 6.8, 1.15, -Math.PI / 2, '#10362b');
    this.makeBox(3.4, 5.4, 18, 0xd8cfc0, 438.8, 2.7, mz + 16, { map: this.textures.buildingFacadeTex, collide: true });
    this.addSign('AIRPORT SHUTTLE GATE', 'TERMINAL 1 WALKWAY', 437.0, 2.9, mz + 16, 6.8, 1.15, -Math.PI / 2, '#10362b');
    this.makeBox(12, 6.8, 56, 0xd8cfc0, 480.8, 3.4, mz, { map: this.textures.buildingFacadeTex, collide: true });
    this.makeBox(13, 0.6, 58, 0x164a41, 480.8, 7.0, mz, { collide: false });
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
      deck.translate(mx, my - 0.30, rz);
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
      paraM.castShadow = true;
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
      pierM.castShadow = true;
      pierM.receiveShadow = true;
      this.scene.add(pierM);
    }

    // Twin Steel Girder Clearance & Highway Name Boards above Lake Road (-180, -96.65)
    this.addSign('CHANDIL DAM RAIL VIADUCT', 'CLEARANCE 5.2M • LAKE RD UNDERPASS', -180, 6.25, rz + 7.15, 13.5, 1.35, 0, '#133a63');
    this.addSign('CHANDIL DAM RAIL VIADUCT', '4-TRACK ELEVATED CORRIDOR', -180, 6.25, rz - 7.15, 13.5, 1.35, Math.PI, '#133a63');
  }

  buildTownPropsAndNature() {
    const townBlocks = [
      { x: -128, z: -26, w: 16, h: 7.4, d: 12, c: 0xd0c4b2, awning: 0x2f5370 },
      { x: -30, z: -26, w: 14, h: 6.2, d: 11, c: 0xc9beae, awning: 0x78362c },
      { x: 28, z: -28, w: 16, h: 8.2, d: 12, c: 0xbec4c9, awning: 0x2e5e46 },
      { x: 118, z: -28, w: 18, h: 6.8, d: 12, c: 0xc7b49e, awning: 0x825b2d },
      { x: -124, z: 26, w: 16, h: 6.8, d: 12, c: 0xc4b8a6, awning: 0x3b4d5e },
      { x: -35, z: 28, w: 15, h: 8.8, d: 12, c: 0xb4bcc2, awning: 0x6b2c2c },
      { x: 35, z: 28, w: 16, h: 6.4, d: 12, c: 0xcbb69b, awning: 0x335c3e },
      { x: -62, z: 95, w: 16, h: 7.2, d: 14, c: 0xbfb4a3, awning: 0x2d4861 },
      { x: 65, z: 95, w: 18, h: 8.0, d: 14, c: 0xb6bec4, awning: 0x5c3e2e },
    ];
    for (const b of townBlocks) {
      this.makeBox(b.w, b.h, b.d, b.c, b.x, b.h / 2, b.z, { map: this.textures.buildingFacadeTex, collide: true });
      this.makeBox(b.w + 0.5, 0.55, b.d + 0.5, 0x8f887d, b.x, b.h + 0.25, b.z, { collide: false });
      this.makeBox(1.1, 1.25, 1.1, 0x16181b, b.x - b.w * 0.25, b.h + 1.12, b.z - b.d * 0.2, { collide: false });
      const frontZ = b.z < 0 ? b.z + b.d / 2 + 1.1 : b.z - b.d / 2 - 1.1;
      this.makeBox(b.w * 0.85, 0.14, 2.2, b.awning, b.x, 3.15, frontZ, { collide: false });
    }

    const wireMat = new THREE.LineBasicMaterial({ color: 0x1a1c1f });
    const poleXs = [-165, -130, -40, 20, 80, 140];
    for (let i = 0; i < poleXs.length; i++) {
      const px = poleXs[i];
      const pz = -10.5;
      this.makeBox(0.24, 7.6, 0.24, 0x5c6066, px, 3.8, pz, { collide: true, tag: 'pole' });
      this.makeBox(1.8, 0.12, 0.12, 0x45494e, px, 7.3, pz, { collide: false });
      if (i < poleXs.length - 1) {
        const nx = poleXs[i + 1];
        for (const wz of [-0.7, 0.7]) {
          const pts = [new THREE.Vector3(px, 7.3, pz + wz), new THREE.Vector3((px + nx) / 2, 6.7, pz + wz), new THREE.Vector3(nx, 7.3, pz + wz)];
          this.scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
        }
      }
    }

    // Center Forested Mountain Peak cleanly INSIDE West Ghat Loop (-226, -155, r=24m -> well clear of all road asphalt!)
    const ghatPeak = new THREE.Mesh(
      new THREE.CylinderGeometry(6, 24, 26, 16, 1),
      new THREE.MeshStandardMaterial({ color: 0x3b4d2e, roughness: 0.94 })
    );
    ghatPeak.position.set(-226, 12.8, -155);
    ghatPeak.receiveShadow = true;
    this.scene.add(ghatPeak);
    const ghatCap = new THREE.Mesh(
      new THREE.DodecahedronGeometry(8.5, 1),
      new THREE.MeshStandardMaterial({ color: 0x575449, roughness: 0.92 })
    );
    ghatCap.scale.set(1.15, 0.7, 1.15);
    ghatCap.position.set(-226, 25.5, -155);
    this.scene.add(ghatCap);
    this.addCylinderCollider(-226, -155, 23.5, 0, 27);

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

    const mtnMesh = new THREE.Mesh(
      mtnGeo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        normalMap: this.textures.rockNormalTex,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughnessMap: this.textures.rockRoughnessTex,
        roughness: 0.96,
        metalness: 0.04,
      })
    );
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
    // Clear Airport Aprons, Extended Runways, Aviation Approach/Departure Valleys & Railway Station Plazas
    if (x >= 278 && x <= 495 && z >= -95 && z <= 275) return true;
    if (x >= 352 && x <= 464 && z >= -290 && z <= 550) return true; // East T1 Aviation Approach & Climb Valley Funnel!
    if (x >= -610 && x <= -384 && z >= -205 && z <= 445) return true;
    if (x >= -578 && x <= -450 && z >= -360 && z <= 660) return true; // West T2 Aviation Approach & Climb Valley Funnel!
    if (x >= -378 && x <= -304 && z >= 52 && z <= 168) return true;
    if (x >= -84 && x <= -8 && z >= -114 && z <= -56) return true;
    if (x >= 208 && x <= 252 && z >= 6 && z <= 26) return true; // Ayodhya Ram Mandir Drop-off Forecourt
    if (x >= -276 && x <= -208 && z >= 146 && z <= 165) return true; // VIP DJ Club Forecourt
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

    if (x < -175 && z < -240 && z > -540) {
      const wFactor = THREE.MathUtils.smoothstep(-175 - x, 0, 125) * THREE.MathUtils.smoothstep(-240 - z, 0, 50);
      y = Math.max(y, (38 + noise * 65) * wFactor);
    }
    if (x > 175 && x < 285 && z < -240 && z > -540) {
      const eFactor = THREE.MathUtils.smoothstep(x - 175, 0, 45) * THREE.MathUtils.smoothstep(285 - x, 0, 40) * THREE.MathUtils.smoothstep(-240 - z, 0, 50);
      y = Math.max(y, (38 + noise * 58) * eFactor);
    }

    if (x > -170 && x < 170 && z < -220 && z > -520) {
      y = -1.2;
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

    const westGhatY = queryPolylineHeight(this.westGhatSegs, x, z, 7.2);
    if (westGhatY >= 0 && (westGhatY < 2.2 || currentY >= westGhatY - 2.6)) h = Math.max(h, westGhatY);
    const eastGhatY = queryPolylineHeight(this.eastGhatSegs, x, z, 7.7);
    if (eastGhatY >= 0 && (eastGhatY < 2.2 || currentY >= eastGhatY - 2.6)) h = Math.max(h, eastGhatY);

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
    return z < -222 && Math.abs(x) < 520 && this.getMountainHeight(x, z) < RESERVOIR_Y - 0.5;
  }

  isOnDrivableSurface(x, z) {
    if (this.isRoadCorridor(x, z)) return true;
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
        const maxInside = hw - Math.min(0.85, radius * 0.55);
        if (bestD > maxInside && bestD > 0.001) {
          const pull = maxInside / bestD;
          pos.x = bestCx + (pos.x - bestCx) * pull;
          pos.z = bestCz + (pos.z - bestCz) * pull;
          hit = true;
        }
      }
    };
    if (this.westGhatSegs.length) constrainGhat(this.westGhatSegs, 5.9);
    if (this.eastGhatSegs.length) constrainGhat(this.eastGhatSegs, 6.4);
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
    return null;
  }

  resolveCameraRayCollision(focusPos, camTarget, ceilY = null) {
    const tmp = new THREE.Vector3();
    const blockers = this.camBlockers;
    for (let k = 1; k <= 5; k++) {
      const u = k / 5;
      tmp.lerpVectors(focusPos, camTarget, u);
      let blocked = false;
      for (let i = 0; i < blockers.length; i++) {
        const c = blockers[i];
        if (tmp.x >= c.minX - 0.25 && tmp.x <= c.maxX + 0.25 && tmp.z >= c.minZ - 0.25 && tmp.z <= c.maxZ + 0.25 && tmp.y >= c.minY && tmp.y <= c.maxY) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        const safeU = Math.max(0.28, u - 0.14);
        camTarget.lerpVectors(focusPos, camTarget, safeU);
        break;
      }
    }
    if (ceilY !== null) camTarget.y = Math.min(camTarget.y, ceilY - 0.36);
    if (this.train) {
      this.train.resolveSolidTrainCollision(camTarget, 0.36, camTarget.y, false);
    }
  }

  getLocationName(x, z, y) {
    if (y >= 3.5 && x > 62 && x < 86 && z < -25 && z > -48) return "Riya's Upper Floor";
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
    if (x < -45 && x > -85 && z < -5 && z > -45) return "Jeet's Home & Fruit Shop";
    if (x > 58 && x < 92 && z < -15 && z > -50) return "Riya's Home (Police Quarters)";
    if (x > 115 && x < 160 && z > 20 && z < 65) return 'Chandil Police Station';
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
    if (x <= -400 && x >= -440 && z >= -5 && z <= 113) return 'Subarnarekha Airport • Terminal 2';
    if (x < -390 && z >= -185 && z <= 430) return 'Subarnarekha National Airport (West Airside)';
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
        return j.kind === 'cross' ? `CROSSROADS JUNC (${Math.round(j.x)}, ${Math.round(j.z)})` : `T-JUNCTION (${Math.round(j.x)}, ${Math.round(j.z)})`;
      }
    }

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
    if (x >= -280 && x <= -204 && z >= 146 && z <= 234) return 'CLUB CHANDIL VIP • NIGHTCLUB';
    if (Math.abs(x - 280) < 11 && z >= -145 && z <= 345) return 'AIRPORT EXPRESSWAY';
    if (Math.abs(x + 304) < 11 && z >= -5 && z <= 345) return 'STATION LINK HIGHWAY';
    if (Math.abs(x + 380) < 11 && z >= -115 && z <= 345) return 'FAR WEST EXPRESS ROAD';
    return 'OFF-ROAD / LOCAL STREET';
  }

  update(dt, playerPos = null, sound = null, hud = null, particles = null) {
    const t = performance.now() * 0.001;
    if (this.waterMeshes.length) {
      this.textures.waterTex.offset.x += dt * 0.032;
      this.textures.waterTex.offset.y += dt * 0.048;
      if (this.textures.riverTex) {
        this.textures.riverTex.offset.y -= dt * 0.42;
      }
    }
    // Dynamic 3D Lahar / Wave Undulation throttled to ~15 Hz & distance-culled to nearby water (< 260m)!
    this._waveTimer += dt;
    if (this._waveTimer >= 0.066) {
      this._waveTimer = 0;
      const nearDamOrRiver = !playerPos || playerPos.z < -85 || Math.abs(playerPos.x + 94) < 180;
      if (nearDamOrRiver) {
        for (let s = 0; s < this.waveSurfaces.length; s++) {
          const ws = this.waveSurfaces[s];
          const wxOff = ws.mesh.position.x;
          const wzOff = ws.mesh.position.z;
          if (playerPos && !ws.flowDir && playerPos.z > -40 && Math.abs(playerPos.x - wxOff) > 280) continue;
          const posAttr = ws.mesh.geometry.attributes.position;
          const count = posAttr.count;
          for (let i = 0; i < count; i++) {
            const lx = posAttr.getX(i);
            const ly = posAttr.getY(i);
            const wx = wxOff + lx;
            const wz = wzOff - ly;
            const wave = Math.sin(wx * ws.freqX + t * ws.speed) * ws.amp +
              Math.cos(wz * ws.freqZ - t * ws.speed * (ws.flowDir ? 1.4 : 0.78)) * ws.amp * 0.72;
            posAttr.setZ(i, wave);
          }
          posAttr.needsUpdate = true;
        }
      }
    }
    // Animated White Wave-Crest Foam Streaks only when within view of Dam Lake or City River
    if (this.waveFoamInst && this.waveFoamData.length && (!playerPos || playerPos.z < -85 || Math.abs(playerPos.x + 94) < 165)) {
      const d = this._fishDummy;
      for (let i = 0; i < this.waveFoamData.length; i++) {
        const f = this.waveFoamData[i];
        if (f.zone === 'river') {
          f.z += f.spd * dt * 2.1;
          if (f.z > 475) f.z = -145;
        } else if (f.zone === 'basin') {
          f.z += f.spd * dt * 1.4;
          if (f.z > -156) f.z = -192;
        } else {
          f.x += Math.sin(t * 0.6 + f.phase) * dt * 0.8;
        }
        const bob = Math.sin(t * 2.6 + f.phase) * 0.05;
        d.position.set(f.x, f.y + bob, f.z);
        d.rotation.set(0, f.zone === 'river' ? Math.PI / 2 : 0.1 * Math.sin(f.phase), 0);
        d.scale.set(f.len, 1, 0.8 + 0.35 * Math.sin(t * 3 + f.phase));
        d.updateMatrix();
        this.waveFoamInst.setMatrixAt(i, d.matrix);
      }
      this.waveFoamInst.instanceMatrix.needsUpdate = true;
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
      this.airportTraffic.update(dt, playerPos, sound, hud, particles);
    }
    if (this.ramMandir) {
      this.ramMandir.update(dt, playerPos, sound, hud);
    }
    if (this.djClub) {
      this.djClub.update(dt, playerPos, sound, hud, particles);
    }
    if (this.skyWeather && typeof this.skyWeather.setZoneLights === 'function') {
      const zoneLights = this.djClub?.getZoneLights?.(playerPos) || this.ramMandir?.getZoneLights?.(playerPos) || null;
      this.skyWeather.setZoneLights(zoneLights);
    }
    for (let i = 0; i < this.airportRadarDishes.length; i++) {
      this.airportRadarDishes[i].rotation.y += dt * 1.45;
    }
    if (this.fishSchools.length && this.fishInst && (!playerPos || playerPos.z < -70 || Math.abs(playerPos.x + 94) < 120)) {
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
