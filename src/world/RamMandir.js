import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createAtlasSignMesh } from './Textures.js';
import { createBotanicalClusterGeometry } from './EnvironmentProps.js';
import { mergeStaticSubtree, bakePlainColorMaterials, freezeStaticMatrices } from './PBRMaps.js';

export const MANDIR_CX = 230;
export const MANDIR_CZ = 72;
export const JAGATI_Y = 2.2;
export const GARBHAGRIHA_FLOOR_Y = 2.36;

export const SURAJ_POS = new THREE.Vector3(223.8, 0.02, 22.0);
export const SURAJ_2_POS = new THREE.Vector3(236.2, 0.02, 22.0);
export const PANDIT_POS = new THREE.Vector3(228.5, GARBHAGRIHA_FLOOR_Y, 89.2);
export const MURTI_POS = new THREE.Vector3(230.0, GARBHAGRIHA_FLOOR_Y, 93.2);

export function buildAyodhyaRamMandir(map) {
  const mandirRoot = new THREE.Group();
  map.scene.add(mandirRoot);
  const scene = mandirRoot;
  const sandTex = map.textures.sandstoneTex;
  const sandBump = map.textures.sandstoneBumpTex || sandTex;
  const marbleTex = map.textures.marbleFloorTex;

  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xe3b18d,
    map: sandTex,
    normalMap: map.textures.sandstoneNormalTex || null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: map.textures.sandstoneRoughnessTex || null,
    roughness: 0.96,
    metalness: 0.03,
  });
  const sandstoneDarkMat = new THREE.MeshStandardMaterial({
    color: 0xc88d6b,
    map: sandTex,
    normalMap: map.textures.sandstoneNormalTex || null,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: map.textures.sandstoneRoughnessTex || null,
    roughness: 1.0,
    metalness: 0.04,
  });
  const sandstoneLightMat = new THREE.MeshStandardMaterial({
    color: 0xf2cfb2,
    map: sandTex,
    normalMap: map.textures.sandstoneNormalTex || null,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: map.textures.sandstoneRoughnessTex || null,
    roughness: 0.92,
    metalness: 0.03,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xf0ebe0,
    map: marbleTex,
    normalMap: map.textures.marbleNormalTex || null,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: map.textures.marbleRoughnessTex || null,
    roughness: 0.36,
    metalness: 0.04,
  });
  const marbleTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf2ede2,
    normalMap: map.textures.marbleNormalTex || null,
    roughnessMap: map.textures.marbleRoughnessTex || null,
    roughness: 0.34,
    metalness: 0.04,
  });
  // Realistic aged burnished gold (Kalash, Amalaka rims & Hanging Temple Bells)
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad3c,
    normalMap: map.textures.steelNormalTex || null,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: map.textures.steelRoughnessTex || null,
    roughness: 0.22,
    metalness: 0.92,
    emissive: 0x331f00,
    emissiveIntensity: 0.14,
    envMapIntensity: 1.55,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe4e8ef,
    roughness: 0.18,
    metalness: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99432,
    normalMap: map.textures.steelNormalTex || null,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: map.textures.steelRoughnessTex || null,
    roughness: 0.22,
    metalness: 0.92,
    envMapIntensity: 1.45,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xb85828,
    roughness: 0.34,
    metalness: 0.7,
  });
  const ivoryMat = new THREE.MeshStandardMaterial({
    color: 0xf8f1dc,
    roughness: 0.32,
  });
  const bhagwaMat = new THREE.MeshStandardMaterial({
    color: 0xff6200,
    roughness: 0.68,
    metalness: 0.04,
    emissive: 0x6b2200,
    emissiveIntensity: 0.32,
    side: THREE.DoubleSide,
  });
  const krishnaShilaMat = new THREE.MeshStandardMaterial({
    color: 0x181a20,
    roughness: 0.2,
    metalness: 0.22,
  });
  const pitambarMat = new THREE.MeshStandardMaterial({
    color: 0xf6ab27,
    roughness: 0.38,
    metalness: 0.32,
    emissive: 0x4d2a00,
    emissiveIntensity: 0.22,
  });
  const garlandMat = new THREE.MeshStandardMaterial({ color: 0xff7218, roughness: 0.62 });
  const yellowGarlandMat = new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: 0.62 });
  const roseGarlandMat = new THREE.MeshStandardMaterial({ color: 0xd42236, roughness: 0.58 });
  const leafGreenMat = new THREE.MeshStandardMaterial({ color: 0x2c6e2c, roughness: 0.76 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4f3a2a, roughness: 0.9 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffe47a,
    emissive: 0xff941a,
    emissiveIntensity: 1.85,
    roughness: 0.14,
  });
  const redVelvetMat = new THREE.MeshStandardMaterial({ color: 0x8f1822, roughness: 0.8 });
  const matJuteMat = new THREE.MeshStandardMaterial({ color: 0x9c7c52, roughness: 0.94 });

  const addStaticBox = (w, h, d, x, y, z, mat, collide = false, opts = {}) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.castShadow ?? false;
    mesh.receiveShadow = opts.receiveShadow ?? true;
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
    scene.add(mesh);
    if (collide) {
      map.addCollider(x, z, w, d, y - h / 2, y + h / 2, opts.tag || 'mandir');
    }
    return mesh;
  };

  // Sculpted Nagara Geometry Helpers (Carved Fluted Pillars, Bracket Capitals, Cusped Arches, Cornices & Multi-Ratha Shikhara)
  const buildFlutedColumnGeo = (baseR = 0.40, topR = 0.30, height = 5.2, radialSegs = 14, flutes = 8) => {
    const geo = new THREE.CylinderGeometry(topR, baseR, height, radialSegs, 5, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const rad = Math.hypot(px, pz);
      if (rad < 0.001) continue;
      const u = (py + height * 0.5) / height;
      const ang = Math.atan2(pz, px);
      let mod = 1.0;
      if (u < 0.14) mod = 1.18 - Math.abs(u - 0.07) * 1.6;
      else if (u < 0.24) mod = 1.06 + Math.sin(((u - 0.14) / 0.10) * Math.PI) * 0.22;
      else if (u > 0.84) mod = 1.04 + Math.sin(((u - 0.84) / 0.16) * Math.PI) * 0.20;
      else {
        const fluteWave = Math.cos(ang * flutes);
        const belt1 = Math.exp(-Math.pow((u - 0.50) / 0.025, 2)) * 0.16;
        const belt2 = Math.exp(-Math.pow((u - 0.78) / 0.022, 2)) * 0.14;
        mod = 1.0 + fluteWave * 0.075 + belt1 + belt2;
      }
      pos.setXYZ(i, px * mod, py, pz * mod);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const buildBracketCapitalGeo = (scale = 1.0) => {
    const parts = [];
    const neck = new THREE.CylinderGeometry(0.46 * scale, 0.34 * scale, 0.26 * scale, 12);
    neck.translate(0, -0.18 * scale, 0);
    parts.push(neck);
    const abacus = new THREE.BoxGeometry(1.16 * scale, 0.22 * scale, 1.16 * scale);
    abacus.translate(0, 0.04 * scale, 0);
    parts.push(abacus);
    const crownPlate = new THREE.BoxGeometry(1.42 * scale, 0.18 * scale, 1.42 * scale);
    crownPlate.translate(0, 0.22 * scale, 0);
    parts.push(crownPlate);
    for (let arm = 0; arm < 4; arm++) {
      const rot = (arm * Math.PI) / 2;
      const corbel = new THREE.BoxGeometry(0.42 * scale, 0.28 * scale, 0.52 * scale);
      corbel.translate(0, -0.04 * scale, 0.58 * scale);
      corbel.rotateY(rot);
      parts.push(corbel);
      const scroll = new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 0.38 * scale, 8);
      scroll.rotateZ(Math.PI / 2);
      scroll.translate(0, -0.12 * scale, 0.78 * scale);
      scroll.rotateY(rot);
      parts.push(scroll);
    }
    const merged = mergeGeometries(parts, false);
    merged.computeVertexNormals();
    return merged;
  };

  const buildSteppedKumbhaPlinthGeo = () => {
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.66, 0.0),
      new THREE.Vector2(0.66, 0.16),
      new THREE.Vector2(0.56, 0.22),
      new THREE.Vector2(0.58, 0.36),
      new THREE.Vector2(0.46, 0.46),
      new THREE.Vector2(0.49, 0.56),
      new THREE.Vector2(0.39, 0.64),
      new THREE.Vector2(0.0, 0.64),
    ];
    const g = new THREE.LatheGeometry(pts, 8);
    g.rotateY(Math.PI / 8);
    g.computeVertexNormals();
    return g;
  };

  const buildNagaraShikharaMeshGeo = (baseHalf = 9.8, height = 21.2, rSegs = 12, hSegs = 10) => {
    const geo = new THREE.BoxGeometry(1, 1, 1, rSegs, hSegs, rSegs);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const ox = pos.getX(i);
      const oy = pos.getY(i);
      const oz = pos.getZ(i);
      const u = THREE.MathUtils.clamp(oy + 0.5, 0, 1);
      const curve = Math.pow(1 - u * 0.73, 0.76);
      // Plan-view multi-ratha projection (central Bhadra + Pratiratha ribs + Karna corners)
      const ax = Math.abs(ox);
      const az = Math.abs(oz);
      const bhadraX = ax < 0.22 ? 0.14 : ax < 0.38 ? 0.06 : 0.0;
      const bhadraZ = az < 0.22 ? 0.14 : az < 0.38 ? 0.06 : 0.0;
      const chamferCut = (ax > 0.44 && az > 0.44) ? -0.04 : 0.0;
      // Crisp stone bhumi horizontal moulding ridges along height
      const bhumiRelief = 1.0 + Math.sin(u * Math.PI * 2 * 16) * 0.018;
      const scaleW = baseHalf * 2.0 * curve * bhumiRelief;
      const nx = ox * scaleW * (1.0 + (az > 0.45 ? bhadraX : 0) + chamferCut);
      const nz = oz * scaleW * (1.0 + (ax > 0.45 ? bhadraZ : 0) + chamferCut);
      const ny = (u - 0.5) * height;
      pos.setXYZ(i, nx, ny, nz);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const buildAmalakaDiscGeo = (rad = 2.9, h = 1.25, teeth = 24) => {
    const geo = new THREE.CylinderGeometry(rad * 0.94, rad, h, teeth * 2, 4, false);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const r = Math.hypot(px, pz);
      if (r < 0.001) continue;
      const ang = Math.atan2(pz, px);
      const vNorm = py / (h * 0.5);
      const bulge = Math.sqrt(Math.max(0.25, 1.0 - vNorm * vNorm * 0.72));
      const flute = 1.0 + Math.cos(ang * teeth) * 0.11;
      pos.setXYZ(i, px * bulge * flute, py, pz * bulge * flute);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const addHorizontalCorniceMoulding = (cx, y, z, w, d, proj = 0.42, mainMat = sandstoneDarkMat, accentMat = sandstoneLightMat) => {
    addStaticBox(w + proj * 0.8, 0.24, d + proj * 0.8, cx, y - 0.14, z, mainMat, false);
    addStaticBox(w + proj * 2.0, 0.20, d + proj * 2.0, cx, y + 0.08, z, accentMat, false);
    addStaticBox(w + proj * 1.1, 0.14, d + proj * 1.1, cx, y + 0.24, z, mainMat, false);
  };

  // Recessed Multi-Cusped Nagara Torana Arch between columns
  const addCuspedNagaraArch = (cx, topY, z, spanW = 7.4, riseH = 1.85, depth = 0.72, archMat = sandstoneLightMat, soffitMat = sandstoneDarkMat, rotY = 0) => {
    const grp = new THREE.Group();
    grp.position.set(cx, topY, z);
    grp.rotation.y = rotY;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(spanW + 1.2, 0.56, depth), soffitMat);
    beam.position.set(0, 0.22, 0);
    grp.add(beam);

    // Recessed sandstone tympanum/spandrel architrave corners
    const wingW = spanW * 0.28;
    for (const sx of [-1, 1]) {
      const spandrel = new THREE.Mesh(new THREE.BoxGeometry(wingW, riseH * 0.62, depth * 0.62), soffitMat);
      spandrel.position.set(sx * (spanW * 0.5 - wingW * 0.42), -riseH * 0.28, 0);
      grp.add(spandrel);
    }

    // Main curved scalloped arch rib + inner cusp pendants
    const radius = spanW * 0.46;
    const curveScaleY = riseH / radius;
    const mainArch = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.19, 8, 22, Math.PI), archMat);
    mainArch.scale.set(1, curveScaleY, depth / 0.38);
    mainArch.position.set(0, -riseH * 0.88, 0);
    grp.add(mainArch);

    // 5 Cusped lotus foil drops following semi-elliptical arch inner rim
    const cusps = 5;
    for (let k = 0; k < cusps; k++) {
      const theta = ((k + 1) / (cusps + 1)) * Math.PI;
      const lx = Math.cos(theta) * (radius - 0.18);
      const ly = -riseH * 0.88 + Math.sin(theta) * (radius - 0.18) * curveScaleY;
      const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), archMat);
      lobe.rotation.z = Math.PI;
      lobe.position.set(lx, ly - 0.12, 0);
      grp.add(lobe);
    }
    scene.add(grp);
    return grp;
  };

  // Ground-contact Ambient Darkening Skirts (anchored wall-ground crevices)
  const aoSkirtMat = new THREE.MeshStandardMaterial({
    color: 0x16120e,
    roughness: 0.96,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const addGroundAO = (x, y, z, w, d) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), aoSkirtMat);
    skirt.position.set(x, y, z);
    skirt.receiveShadow = true;
    scene.add(skirt);
  };

  // Helper: Draped Marigold + Rose Swag Garland between two x spans
  const addFloralGarlandSwag = (cx, y, z, radius, tube = 0.11, rotY = 0) => {
    const g = new THREE.Mesh(new THREE.TorusGeometry(radius, tube * 0.72, 7, 18, Math.PI), leafGreenMat);
    g.position.set(cx, y, z);
    g.rotation.z = Math.PI;
    if (rotY) g.rotation.y = rotY;
    scene.add(g);
    const beads = 9;
    for (let b = 0; b < beads; b++) {
      const a = ((b + 0.5) / beads) * Math.PI;
      const bx = cx + Math.cos(a) * radius * Math.cos(rotY);
      const bz = z + Math.cos(a) * radius * Math.sin(rotY);
      const by = y - Math.sin(a) * radius;
      const cluster = new THREE.Mesh(
        new THREE.DodecahedronGeometry(tube * 1.15, 0),
        b % 3 === 0 ? roseGarlandMat : b % 2 === 0 ? yellowGarlandMat : garlandMat
      );
      cluster.position.set(bx, by, bz);
      scene.add(cluster);
      if (b % 2 === 1) {
        const tassel = new THREE.Mesh(new THREE.ConeGeometry(tube * 0.85, tube * 1.9, 6), b % 4 === 1 ? garlandMat : roseGarlandMat);
        tassel.rotation.x = Math.PI;
        tassel.position.set(bx, by - tube * 1.5, bz);
        scene.add(tassel);
      }
    }
  };

  // 1. Forecourt Approach Apron connecting NH-32 (Z=0) directly to Singhdwar Courtyard
  const forecourtPave = new THREE.Mesh(
    new THREE.PlaneGeometry(48, 23),
    new THREE.MeshStandardMaterial({ color: 0xce8e6e, map: sandTex, roughness: 0.82 })
  );
  forecourtPave.rotation.x = -Math.PI / 2;
  forecourtPave.position.set(MANDIR_CX, 0.022, 16.5);
  forecourtPave.receiveShadow = true;
  scene.add(forecourtPave);

  // Granite / Sandstone Forecourt Entrance Bollards framing Arrival from NH-32
  for (const sx of [-1, 1]) {
    for (const bz of [9.0, 14.5]) {
      const boll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.9, 10), sandstoneDarkMat);
      boll.position.set(MANDIR_CX + sx * 10.5, 0.45, bz);
      const topOrb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), goldMat);
      topOrb.position.set(MANDIR_CX + sx * 10.5, 0.96, bz);
      scene.add(boll, topOrb);
    }
  }

  // Full Courtyard Flagstone Floor inside Parkota (X=193..267, Z=23..115)
  const yardFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(74, 92),
    new THREE.MeshStandardMaterial({ color: 0xd99978, map: sandTex, roughness: 0.8 })
  );
  yardFloor.rotation.x = -Math.PI / 2;
  yardFloor.position.set(MANDIR_CX, 0.02, 69);
  yardFloor.receiveShadow = true;
  scene.add(yardFloor);

  // Central White Makrana Inlay Path + Crimson Velvet Ceremonial Carpet up to Staircase
  addStaticBox(9.6, 0.03, 18.5, MANDIR_CX, 0.028, 19.8, marbleMat, false);
  addStaticBox(4.2, 0.036, 17.5, MANDIR_CX, 0.038, 20.3, redVelvetMat, false);

  // 2. Courtyard Boundary Parkota Wall (X=192..268, Z=24..115) with Wide Open 16m North Singhdwar Entry
  addStaticBox(30, 3.2, 1.4, 207, 1.6, 24.0, sandstoneMat, true);
  addStaticBox(30, 3.2, 1.4, 253, 1.6, 24.0, sandstoneMat, true);
  addStaticBox(30.4, 0.55, 1.85, 207, 3.35, 24.0, sandstoneDarkMat, false);
  addStaticBox(30.4, 0.55, 1.85, 253, 3.35, 24.0, sandstoneDarkMat, false);
  // Decorative carved balustrade merlons along top of North Parkota wall
  for (let mx = 194; mx <= 266; mx += 4.5) {
    if (mx > 220 && mx < 240) continue;
    addStaticBox(0.9, 0.55, 0.9, mx, 3.85, 24.0, sandstoneLightMat, false);
  }
  // West, East, South Parkota Enclosure Walls
  addStaticBox(1.4, 3.2, 91, 192, 1.6, 69.5, sandstoneMat, true);
  addStaticBox(1.4, 3.2, 91, 268, 1.6, 69.5, sandstoneMat, true);
  addStaticBox(77, 3.2, 1.4, MANDIR_CX, 1.6, 115.0, sandstoneMat, true);
  addStaticBox(1.85, 0.55, 91.5, 192, 3.35, 69.5, sandstoneDarkMat, false);
  addStaticBox(1.85, 0.55, 91.5, 268, 3.35, 69.5, sandstoneDarkMat, false);
  addStaticBox(77.6, 0.55, 1.85, MANDIR_CX, 3.35, 115.0, sandstoneDarkMat, false);

  // Grand Carved Singhdwar Outer Torana Gateway Arch (Pillar sides X=221.4 & 238.6, open center 15.2m!)
  const singhdwarShaftGeo = buildFlutedColumnGeo(0.88, 0.72, 5.7, 16, 10);
  const singhdwarCapGeo = buildBracketCapitalGeo(1.45);
  for (const sx of [-1, 1]) {
    const px = MANDIR_CX + sx * 8.6;
    addGroundAO(px, 0.04, 24.0, 2.75, 2.95);
    addStaticBox(2.35, 0.78, 2.55, px, 0.39, 24.0, sandstoneDarkMat, false);
    const sh = new THREE.Mesh(singhdwarShaftGeo, sandstoneMat);
    sh.position.set(px, 3.62, 24.0);
    sh.receiveShadow = true;
    scene.add(sh);
    map.addCollider(px, 24.0, 1.85, 2.0, 0, 6.6, 'mandir');
    const brCap = new THREE.Mesh(singhdwarCapGeo, sandstoneLightMat);
    brCap.position.set(px, 6.65, 24.0);
    scene.add(brCap);
    const chhatriRoof = new THREE.Mesh(buildAmalakaDiscGeo(1.15, 0.52, 16), sandstoneDarkMat);
    chhatriRoof.position.set(px, 7.22, 24.0);
    const kal = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), goldMat);
    kal.position.set(px, 7.82, 24.0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.78, 12), goldMat);
    tip.position.set(px, 8.42, 24.0);
    scene.add(chhatriRoof, kal, tip);
  }
  addHorizontalCorniceMoulding(MANDIR_CX, 6.45, 24.0, 19.6, 1.9, 0.44, sandstoneDarkMat, sandstoneLightMat);
  addCuspedNagaraArch(MANDIR_CX, 6.08, 24.0, 14.8, 1.65, 0.88, sandstoneLightMat, sandstoneDarkMat, 0);
  const archRoofCrown = new THREE.Mesh(buildAmalakaDiscGeo(1.05, 0.5, 20), goldMat);
  archRoofCrown.position.set(MANDIR_CX, 8.48, 24.0);
  const archUpperCanopy = new THREE.Mesh(
    new THREE.LatheGeometry([
      new THREE.Vector2(8.8, 0.0),
      new THREE.Vector2(7.6, 0.55),
      new THREE.Vector2(5.4, 1.15),
      new THREE.Vector2(1.4, 1.78),
    ], 16),
    sandstoneMat
  );
  archUpperCanopy.scale.set(1.0, 1.0, 0.22);
  archUpperCanopy.position.set(MANDIR_CX, 6.70, 24.0);
  for (const px of [-6.8, -2.4, 2.4, 6.8]) {
    addStaticBox(0.55, 0.9, 0.55, MANDIR_CX + px, 6.75, 24.0, sandstoneDarkMat, false);
  }
  const archTopCrown = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.45, 12), goldMat);
  archTopCrown.position.set(MANDIR_CX, 9.58, 24.0);
  scene.add(archUpperCanopy, archRoofCrown, archTopCrown);

  // Scalloped Marigold Garlands beneath Singhdwar Gateway Arch
  addFloralGarlandSwag(225.8, 5.72, 23.25, 3.2, 0.13);
  addFloralGarlandSwag(234.2, 5.72, 23.25, 3.2, 0.13);

  // Authentic Ayodhya Mandir Signboard cleanly framed below cornice (front + inner faces, non-mirrored!)
  const frontBoard = createAtlasSignMesh(10.6, 1.65, 'SHREE RAM MANDIR', '#7a1e12', '#ffe08a', 'AYODHYA DHAM • JAI SHRI RAM', false, Math.PI);
  frontBoard.position.set(MANDIR_CX, 5.72, 22.72);
  const innerBoard = createAtlasSignMesh(10.6, 1.65, 'SHREE RAM MANDIR', '#7a1e12', '#ffe08a', 'AYODHYA DHAM • JAI SHRI RAM', false, 0);
  innerBoard.position.set(MANDIR_CX, 5.72, 25.08);
  scene.add(frontBoard, innerBoard);

  // 3. Suraj & Suraj 2 Entrance Seating Mats + Brass Begging Bowls (Clear outside Singhdwar at Z=22.0)
  const buildBeggarStation = (pos) => {
    const towardCenter = pos.x < MANDIR_CX ? 0.45 : -0.45;
    const matMesh = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 1.38), matJuteMat);
    matMesh.position.set(pos.x, 0.03, pos.z);
    matMesh.receiveShadow = true;
    scene.add(matMesh);

    const katora = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.11, 0.13, 12), brassMat);
    katora.position.set(pos.x + towardCenter, 0.1, pos.z - 0.65);
    scene.add(katora);

    const coinPile = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 10), goldMat);
    coinPile.position.set(katora.position.x, 0.165, katora.position.z);
    scene.add(coinPile);

    const clayPot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), sandstoneDarkMat);
    clayPot.position.set(pos.x - towardCenter * 1.15, 0.16, pos.z + 0.32);
    scene.add(clayPot);
  };
  buildBeggarStation(SURAJ_POS);
  buildBeggarStation(SURAJ_2_POS);

  // Four Ornate Nagara Corner Shrines inside Parkota (Surya, Bhagwati, Ganesh, Shiv)
  const miniShikGeo = buildNagaraShikharaMeshGeo(2.05, 4.1, 10, 8);
  const miniAmalGeo = buildAmalakaDiscGeo(0.62, 0.30, 14);
  const addMiniShrine = (sx, sz) => {
    addGroundAO(sx, 0.04, sz, 6.2, 6.2);
    addStaticBox(5.6, 0.85, 5.6, sx, 0.42, sz, sandstoneDarkMat, true);
    addHorizontalCorniceMoulding(sx, 0.88, sz, 5.5, 5.5, 0.28, sandstoneDarkMat, sandstoneLightMat);
    addStaticBox(4.0, 2.9, 4.0, sx, 2.3, sz, sandstoneMat, true);
    addHorizontalCorniceMoulding(sx, 3.8, sz, 4.1, 4.1, 0.36, sandstoneDarkMat, sandstoneLightMat);
    const shik = new THREE.Mesh(miniShikGeo, sandstoneMat);
    shik.position.set(sx, 6.02, sz);
    const amal = new THREE.Mesh(miniAmalGeo, goldMat);
    amal.position.set(sx, 8.22, sz);
    const gOrb = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.92, 10), goldMat);
    gOrb.position.set(sx, 8.78, sz);
    scene.add(shik, amal, gOrb);
  };
  addMiniShrine(197.5, 29.5);
  addMiniShrine(262.5, 29.5);
  addMiniShrine(197.5, 109.5);
  addMiniShrine(262.5, 109.5);

  // Twin Towering Carved Stone Deepastambh (Temple Lamp Towers) with Flickering Brass Diyas!
  const diyaFlames = [];
  const addDeepastambh = (dx, dz) => {
    addStaticBox(2.2, 0.9, 2.2, dx, 0.45, dz, sandstoneDarkMat, true);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 6.2, 10), sandstoneMat);
    shaft.position.set(dx, 3.8, dz);
    scene.add(shaft);
    for (let tier = 0; tier < 3; tier++) {
      const ty = 2.6 + tier * 1.45;
      const rad = 1.05 - tier * 0.14;
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 0.9, 0.18, 8), sandstoneLightMat);
      ring.position.set(dx, ty, dz);
      scene.add(ring);
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + tier * 0.4;
        const lx = dx + Math.cos(ang) * (rad * 0.85);
        const lz = dz + Math.sin(ang) * (rad * 0.85);
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.06, 0.1, 8), brassMat);
        cup.position.set(lx, ty + 0.14, lz);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), flameMat);
        fl.position.set(lx, ty + 0.27, lz);
        scene.add(cup, fl);
        diyaFlames.push(fl);
      }
    }
    const topDome = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.1, 8), goldMat);
    topDome.position.set(dx, 7.35, dz);
    scene.add(topDome);
  };
  addDeepastambh(213.5, 29.0);
  addDeepastambh(246.5, 29.0);

  // Sacred Courtyard Trees (Ashok & Peepal Multi-Layered Canopies) inside Sandstone Octagon Chabutra Planters
  const mandirLeafMat = new THREE.MeshStandardMaterial({
    map: map.textures.leafCanopyTex || map.textures.foliageTex || null,
    normalMap: map.textures.leafCanopyNormalTex || map.textures.foliageNormalTex || null,
    roughnessMap: map.textures.leafCanopyRoughnessTex || map.textures.foliageRoughnessTex || null,
    color: 0xa6dc88,
    roughness: 0.74,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
  });
  const mandirClusterGeo = createBotanicalClusterGeometry(12, 1.25, 0.74, 332);
  const addSacredCourtyardTree = (tx, tz) => {
    addStaticBox(2.6, 0.75, 2.6, tx, 0.37, tz, sandstoneDarkMat, true);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 4.2, 6), barkMat);
    trunk.position.set(tx, 2.4, tz);
    trunk.castShadow = false;
    scene.add(trunk);
    for (const [ox, oy, oz, rad] of [[0, 4.8, 0, 1.35], [-0.95, 4.3, 0.55, 1.05], [0.95, 4.4, -0.45, 1.08], [0.2, 5.6, 0.2, 1.02]]) {
      const crown = new THREE.Mesh(mandirClusterGeo, mandirLeafMat);
      crown.scale.setScalar(rad);
      crown.position.set(tx + ox, oy, tz + oz);
      crown.castShadow = false;
      scene.add(crown);
    }
  };
  addSacredCourtyardTree(198.5, 52.0);
  addSacredCourtyardTree(261.5, 52.0);

  // Courtyard Prasad & Footwear Pavilion + Tulsi Vrindavan Planter + Daan Patra
  addStaticBox(6.8, 0.25, 3.8, 206.0, 0.12, 29.5, sandstoneDarkMat, false);
  addStaticBox(6.6, 0.28, 3.6, 206.0, 3.1, 29.5, sandstoneLightMat, false);
  addStaticBox(6.4, 1.0, 1.1, 206.0, 0.72, 28.4, copperMat, true);
  map.addSign('PRASAD & JOOTA GHAR', 'FREE CHAPPAL STAND', 206.0, 2.75, 27.6, 5.2, 1.0, Math.PI, '#5c2414', '#ffe49c');

  // Sacred Tulsi Vrindavan Planter on East side of Courtyard
  addStaticBox(1.8, 1.15, 1.8, 253.5, 0.58, 30.5, sandstoneLightMat, true);
  const tulsiBush = new THREE.Mesh(createBotanicalClusterGeometry(10, 0.72, 0.76, 357), mandirLeafMat);
  tulsiBush.position.set(253.5, 1.48, 30.5);
  scene.add(tulsiBush);

  // 4. Grand Carved Singhdwar Staircase (X=224.2..235.8, Z=29..38, 0.02 -> 2.2m) + Detailed Elephant & Lion Statues
  const numSteps = 14;
  for (let s = 0; s < numSteps; s++) {
    const frac = (s + 1) / numSteps;
    const stepH = frac * JAGATI_Y;
    const stepZ = 29.0 + (s + 0.5) * (9.0 / numSteps);
    addStaticBox(11.6, stepH, 0.72, MANDIR_CX, stepH * 0.5, stepZ, s % 2 === 0 ? sandstoneLightMat : sandstoneMat, false);
  }
  // Ceremonial Red Carpet Stair Runner up the center of the staircase!
  addStaticBox(3.6, 0.05, 10.6, MANDIR_CX, JAGATI_Y * 0.5 + 0.14, 33.6, redVelvetMat, false, { rx: -Math.atan2(JAGATI_Y, 9.0) });

  // Sculpted Ceremonial Sandstone Elephants (Gaja) & Roaring Lions (Simha) guarding Stairs
  const buildGuardianElephant = (ex, ez) => {
    addStaticBox(1.85, 1.05, 2.2, ex, 0.52, ez, sandstoneDarkMat, true, { castShadow: false });
    const g = new THREE.Group();
    g.position.set(ex, 1.05, ez);
    g.rotation.y = Math.PI; // Facing North (-Z) to welcome visitors
    // 4 Carved Pillar Legs
    for (const lx of [-0.36, 0.36]) {
      for (const lz of [-0.45, 0.45]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.78, 8), sandstoneMat);
        leg.position.set(lx, 0.39, lz);
        g.add(leg);
      }
    }
    // Rounded Barrel Body + Royal Gold-Bordered Velvet Jhul Saddle Blanket
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), sandstoneMat);
    body.scale.set(0.88, 0.92, 1.32);
    body.position.set(0, 0.96, 0);
    const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.55, 0.98), redVelvetMat);
    blanket.position.set(0, 1.08, -0.05);
    const goldHem = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 1.02), goldMat);
    goldHem.position.set(0, 0.84, -0.05);
    // Head, Ears, Curved Saluting Trunk, Twin Ivory Tusks & Crown
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), sandstoneLightMat);
    head.position.set(0, 1.24, 0.72);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.48), sandstoneMat);
      ear.position.set(sx * 0.44, 1.24, 0.56);
      ear.rotation.y = sx * 0.38;
      const tusk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.055, 0.55, 8), ivoryMat);
      tusk.position.set(sx * 0.18, 1.02, 1.04);
      tusk.rotation.x = Math.PI * 0.42;
      g.add(ear, tusk);
    }
    const trunkUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.55, 8), sandstoneLightMat);
    trunkUpper.position.set(0, 1.02, 1.05);
    trunkUpper.rotation.x = -0.35;
    const trunkTip = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.055, 0.42, 8), sandstoneLightMat);
    trunkTip.position.set(0, 1.28, 1.22);
    trunkTip.rotation.x = 0.55;
    const headCrown = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.34, 8), goldMat);
    headCrown.position.set(0, 1.68, 0.72);
    g.add(body, blanket, goldHem, head, trunkUpper, trunkTip, headCrown);
    scene.add(g);
  };

  const buildGuardianLion = (lx, lz) => {
    addStaticBox(1.65, 1.45, 2.0, lx, 0.72, lz, sandstoneDarkMat, true, { castShadow: false });
    const g = new THREE.Group();
    g.position.set(lx, 1.45, lz);
    g.rotation.y = Math.PI;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 1.25), sandstoneMat);
    torso.position.set(0, 0.52, -0.08);
    torso.rotation.x = -0.22;
    const mane = new THREE.Mesh(new THREE.SphereGeometry(0.52, 12, 10), sandstoneDarkMat);
    mane.position.set(0, 0.94, 0.38);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.46), sandstoneLightMat);
    snout.position.set(0, 0.9, 0.72);
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.32, 8), goldMat);
    crown.position.set(0, 1.46, 0.4);
    for (const sx of [-1, 1]) {
      const paw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.75, 8), sandstoneLightMat);
      paw.position.set(sx * 0.28, 0.38, 0.45);
      g.add(paw);
    }
    g.add(torso, mane, snout, crown);
    scene.add(g);
  };

  for (const sx of [-1, 1]) {
    const bx = MANDIR_CX + sx * 6.6;
    addStaticBox(1.5, 1.7, 9.2, bx, 0.85, 33.5, sandstoneDarkMat, true, { castShadow: false });
    buildGuardianElephant(bx, 27.6);
    buildGuardianLion(bx, 31.4);
  }

  // 5. Elevated Sandstone Jagati Plinth (X=203..257, Z=38..105, Y=2.2m) with Open Stair Arrival
  addGroundAO(MANDIR_CX, 0.04, 71.5, 55.4, 68.4);
  const jagatiDeck = new THREE.Mesh(new THREE.BoxGeometry(54, JAGATI_Y, 67), sandstoneDarkMat);
  jagatiDeck.position.set(MANDIR_CX, JAGATI_Y * 0.5, 71.5);
  jagatiDeck.receiveShadow = true;
  jagatiDeck.castShadow = true;
  scene.add(jagatiDeck);

  // Carved Multi-Step overhanging Nagara Pitha / Kapota Cornice Moulding around Jagati Edge
  addHorizontalCorniceMoulding(MANDIR_CX, JAGATI_Y - 0.16, 71.5, 54.0, 67.0, 0.48, sandstoneDarkMat, sandstoneLightMat);

  // Solid Plinth Colliders (open stair mouth at X=223.8..236.2, Z=38..39.2)
  map.addCollider(213.4, 71.5, 20.8, 67, -0.2, JAGATI_Y - 0.22, 'mandir_plinth');
  map.addCollider(246.6, 71.5, 20.8, 67, -0.2, JAGATI_Y - 0.22, 'mandir_plinth');
  map.addCollider(MANDIR_CX, 72.1, 12.6, 65.8, -0.2, JAGATI_Y - 0.22, 'mandir_plinth');

  // Parapet Stone Railings with Carved Balustrade Posts around Jagati Perimeter (leaving North stairs open!)
  addStaticBox(21.0, 0.92, 0.65, 213.5, JAGATI_Y + 0.46, 38.2, sandstoneLightMat, true);
  addStaticBox(21.0, 0.92, 0.65, 246.5, JAGATI_Y + 0.46, 38.2, sandstoneLightMat, true);
  addStaticBox(0.65, 0.92, 67.0, 203.3, JAGATI_Y + 0.46, 71.5, sandstoneLightMat, true);
  addStaticBox(0.65, 0.92, 67.0, 256.7, JAGATI_Y + 0.46, 71.5, sandstoneLightMat, true);
  addStaticBox(54.0, 0.92, 0.65, MANDIR_CX, JAGATI_Y + 0.46, 104.7, sandstoneLightMat, true);

  // Polished Makrana White Marble Hall Floor + Red Ceremonial Carpet up to Garbhagriha
  const mandapMarbleFloor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.06, 61), marbleMat);
  mandapMarbleFloor.position.set(MANDIR_CX, JAGATI_Y + 0.03, 69.5);
  mandapMarbleFloor.receiveShadow = true;
  scene.add(mandapMarbleFloor);

  const sideWingFloor = new THREE.Mesh(new THREE.BoxGeometry(47, 0.055, 15.5), marbleMat);
  sideWingFloor.position.set(MANDIR_CX, JAGATI_Y + 0.028, 71.5);
  sideWingFloor.receiveShadow = true;
  scene.add(sideWingFloor);

  // Red Ceremonial Nave Carpet from Top of Stairs (Z=38) right up to Garbhagriha (Z=84)
  addStaticBox(3.4, 0.03, 45.0, MANDIR_CX, JAGATI_Y + 0.075, 60.5, redVelvetMat, false);

  // Brass Temple Daan Patra (Donation Box) at entrance of Nritya Mandap
  addStaticBox(1.1, 1.05, 0.75, MANDIR_CX - 4.0, JAGATI_Y + 0.54, 41.2, brassMat, true);
  addStaticBox(1.16, 0.14, 0.8, MANDIR_CX - 4.0, JAGATI_Y + 1.08, 41.2, goldMat, false);

  // 6. High-Detail Multi-Tier Instanced Nagara Pillars (5 Draw Calls for all 70+ Carved Pillars!)
  const pillarCoords = [];
  const addPillarRow = (xs, zs) => {
    for (const px of xs) {
      for (const pz of zs) {
        pillarCoords.push([px, pz]);
        if (Math.abs(px - MANDIR_CX) >= 4.7) {
          map.addCollider(px, pz, 0.92, 0.92, JAGATI_Y, JAGATI_Y + 7.2, 'mandir_pillar');
        }
      }
    }
  };
  addPillarRow([220.5, 224.8, 235.2, 239.5], [39.5, 44.5, 49.5]);
  addPillarRow([216.5, 220.5, 224.8, 235.2, 239.5, 243.5], [54.0, 58.5, 63.0]);
  addPillarRow([207.5, 212.0, 216.5, 220.5, 224.8, 235.2, 239.5, 243.5, 248.0, 252.5], [67.0, 72.5, 77.5]);

  const count = pillarCoords.length;
  const plinthInst = new THREE.InstancedMesh(buildSteppedKumbhaPlinthGeo(), sandstoneDarkMat, count);
  const kumbhaInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.47, 0.38, 0.58, 12), sandstoneLightMat, count);
  const shaftInst = new THREE.InstancedMesh(buildFlutedColumnGeo(0.39, 0.30, 5.2, 14, 8), sandstoneMat, count);
  const collarInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.46, 0.33, 0.46, 12), sandstoneDarkMat, count);
  const capInst = new THREE.InstancedMesh(buildBracketCapitalGeo(1.0), sandstoneLightMat, count);
  shaftInst.castShadow = false;
  shaftInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  pillarCoords.forEach(([px, pz], idx) => {
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(px, JAGATI_Y, pz);
    dummy.updateMatrix();
    plinthInst.setMatrixAt(idx, dummy.matrix);

    dummy.rotation.set(0, Math.PI / 8, 0);
    dummy.position.set(px, JAGATI_Y + 0.92, pz);
    dummy.updateMatrix();
    kumbhaInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, JAGATI_Y + 3.82, pz);
    dummy.updateMatrix();
    shaftInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(px, JAGATI_Y + 6.42, pz);
    dummy.updateMatrix();
    collarInst.setMatrixAt(idx, dummy.matrix);

    dummy.rotation.set(0, 0, 0);
    dummy.position.set(px, JAGATI_Y + 6.86, pz);
    dummy.updateMatrix();
    capInst.setMatrixAt(idx, dummy.matrix);
  });
  [plinthInst, kumbhaInst, shaftInst, collarInst, capInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    scene.add(inst);
  });

  // Recessed Cusped Nagara Torana Arches, Cornice Lintels & Golden Festoons across Central & Side Bays
  for (const az of [44.5, 54.0, 63.0, 72.5]) {
    addCuspedNagaraArch(MANDIR_CX, JAGATI_Y + 7.12, az, 9.6, 1.85, 0.85, sandstoneLightMat, sandstoneDarkMat, 0);
    addFloralGarlandSwag(MANDIR_CX, JAGATI_Y + 6.52, az, 3.4, 0.1);
  }
  for (const bx of [214.2, 245.8]) {
    addCuspedNagaraArch(bx, JAGATI_Y + 7.12, 67.0, 8.2, 1.45, 0.72, sandstoneLightMat, sandstoneDarkMat, 0);
    addCuspedNagaraArch(bx, JAGATI_Y + 7.12, 77.5, 8.2, 1.45, 0.72, sandstoneLightMat, sandstoneDarkMat, 0);
  }

  // 7. Interactive Hanging Aged-Gold Temple Bells (Ghantas inside Rang Mandap & Gudh Mandap)
  const bellLatheGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, -0.58),
    new THREE.Vector2(0.0, -0.50),
    new THREE.Vector2(0.42, -0.52),
    new THREE.Vector2(0.46, -0.56),
    new THREE.Vector2(0.48, -0.60),
    new THREE.Vector2(0.38, -0.56),
    new THREE.Vector2(0.28, -0.34),
    new THREE.Vector2(0.24, -0.18),
    new THREE.Vector2(0.20, -0.05),
    new THREE.Vector2(0.11, 0.04),
    new THREE.Vector2(0.0, 0.06),
  ], 24);
  bellLatheGeo.computeVertexNormals();
  const buildTempleBell = (bx, bz) => {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.1, 8), goldMat);
    chain.position.set(bx, JAGATI_Y + 5.7, bz);
    scene.add(chain);

    const bellPivot = new THREE.Group();
    bellPivot.position.set(bx, JAGATI_Y + 4.2, bz);
    const bellDome = new THREE.Mesh(bellLatheGeo, goldMat);
    const bellNeckRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 18), goldMat);
    bellNeckRing.rotation.x = Math.PI / 2;
    bellNeckRing.position.y = -0.22;
    const bellCrown = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), goldMat);
    bellCrown.position.y = 0.06;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), goldMat);
    clapper.position.y = -0.62;
    bellPivot.add(bellDome, bellNeckRing, bellCrown, clapper);
    scene.add(bellPivot);
    return {
      pivot: bellPivot,
      pos: new THREE.Vector3(bx, JAGATI_Y, bz),
      swingVel: 0,
      swingAng: 0,
    };
  };
  const bells = [
    buildTempleBell(MANDIR_CX, 51.0),
    buildTempleBell(MANDIR_CX, 77.2),
  ];

  // Ornate Double-Tier Overhead Brass Temple Chandeliers (Jhumars) lighting Hall Ceiling
  for (const cz of [44.5, 58.5, 70.0]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.065, 8, 20), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(MANDIR_CX, JAGATI_Y + 6.15, cz);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 6, 16), goldMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.set(MANDIR_CX, JAGATI_Y + 5.9, cz);
    scene.add(ring, innerRing);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), flameMat);
      bulb.position.set(MANDIR_CX + Math.cos(a) * 1.18, JAGATI_Y + 6.26, cz + Math.sin(a) * 1.18);
      scene.add(bulb);
    }
  }

  // 8. Makrana White Marble Garbhagriha (Inner Sanctum, X=220..240, Z=79..99)
  const garbhFloor = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.16, 20.0), marbleMat);
  garbhFloor.position.set(MANDIR_CX, JAGATI_Y + 0.08, 89.0);
  garbhFloor.receiveShadow = true;
  scene.add(garbhFloor);

  // Sacred Lotus Mandala Brass & Pink-Sandstone Medallion Inlay on Garbhagriha Floor
  const floorMandalaOuter = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.025, 24), sandstoneLightMat);
  floorMandalaOuter.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.012, 86.2);
  const floorMandalaRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.05, 6, 24), goldMat);
  floorMandalaRing.rotation.x = Math.PI / 2;
  floorMandalaRing.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.025, 86.2);
  scene.add(floorMandalaOuter, floorMandalaRing);

  // Sanctum Walls (Sandstone Exterior + Makrana Marble Interior + Wide 9m Darshan Arch)
  addStaticBox(5.5, 7.2, 1.4, 222.75, JAGATI_Y + 3.6, 79.3, sandstoneMat, true, { castShadow: true });
  addStaticBox(5.5, 7.2, 1.4, 237.25, JAGATI_Y + 3.6, 79.3, sandstoneMat, true, { castShadow: true });
  addStaticBox(5.0, 6.8, 0.35, 222.8, JAGATI_Y + 3.5, 80.1, marbleTrimMat, false);
  addStaticBox(5.0, 6.8, 0.35, 237.2, JAGATI_Y + 3.5, 80.1, marbleTrimMat, false);
  // Gold-carved Chaukhat Sanctum Doorframe, Recessed Cusped Makar-Torana Arch & Molded Architrave
  addGroundAO(MANDIR_CX, JAGATI_Y + 0.04, 79.3, 20.6, 1.8);
  addStaticBox(0.48, 6.6, 0.48, 225.3, JAGATI_Y + 3.4, 79.3, silverMat, false);
  addStaticBox(0.48, 6.6, 0.48, 234.7, JAGATI_Y + 3.4, 79.3, silverMat, false);
  addCuspedNagaraArch(MANDIR_CX, JAGATI_Y + 6.9, 79.3, 9.0, 1.35, 1.3, goldMat, sandstoneDarkMat, 0);
  addHorizontalCorniceMoulding(MANDIR_CX, JAGATI_Y + 7.62, 89.2, 20.4, 20.2, 0.48, sandstoneDarkMat, sandstoneLightMat);

  // West, East, and South Garbhagriha Walls
  addStaticBox(1.4, 7.4, 20.2, 220.2, JAGATI_Y + 3.7, 89.2, sandstoneMat, true, { castShadow: true });
  addStaticBox(1.4, 7.4, 20.2, 239.8, JAGATI_Y + 3.7, 89.2, sandstoneMat, true, { castShadow: true });
  addStaticBox(20.8, 7.4, 1.4, MANDIR_CX, JAGATI_Y + 3.7, 98.8, sandstoneMat, true, { castShadow: true });
  addStaticBox(0.35, 6.8, 18.2, 221.05, JAGATI_Y + 3.5, 89.2, marbleTrimMat, false);
  addStaticBox(0.35, 6.8, 18.2, 238.95, JAGATI_Y + 3.5, 89.2, marbleTrimMat, false);
  addStaticBox(18.0, 6.8, 0.35, MANDIR_CX, JAGATI_Y + 3.5, 97.9, marbleTrimMat, false);

  // Warm Illuminated White Marble Garbhagriha Ceiling + Carved Lotus Medallion + Gold Chandelier + Pilasters
  addStaticBox(21.2, 0.75, 20.5, MANDIR_CX, JAGATI_Y + 7.4, 89.0, marbleTrimMat, false);
  const ceilLotus = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.2, 0.25, 16), goldMat);
  ceilLotus.position.set(MANDIR_CX, JAGATI_Y + 6.95, 88.5);
  const garbhChandelierRing = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 8, 22), goldMat);
  garbhChandelierRing.rotation.x = Math.PI / 2;
  garbhChandelierRing.position.set(MANDIR_CX, JAGATI_Y + 6.35, 88.5);
  scene.add(ceilLotus, garbhChandelierRing);

  for (const sx of [-1, 1]) {
    for (const pz of [82.5, 89.2, 95.8]) {
      const px = MANDIR_CX + sx * 8.4;
      addStaticBox(0.75, 6.4, 0.75, px, JAGATI_Y + 3.4, pz, sandstoneLightMat, false);
      addStaticBox(0.98, 0.45, 0.98, px, JAGATI_Y + 0.35, pz, goldMat, false);
      addStaticBox(0.98, 0.5, 0.98, px, JAGATI_Y + 6.5, pz, goldMat, false);
    }
    const swag = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), garlandMat);
    swag.position.set(MANDIR_CX + sx * 4.1, JAGATI_Y + 5.1, 80.2);
    scene.add(swag);
  }
  addFloralGarlandSwag(MANDIR_CX, JAGATI_Y + 6.2, 80.2, 3.2, 0.14);

  // Sculpted Samvarna / Phamsana Nagara Mandap Vault Roofs (Curved Kapota Bell-Tiers + Corner Kutas + Aged-Gold Kalash)
  const mandapAmalGeo = buildAmalakaDiscGeo(0.95, 0.48, 20);
  const mandapBellKalashGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.55, 0.0),
    new THREE.Vector2(0.42, 0.14),
    new THREE.Vector2(0.56, 0.36),
    new THREE.Vector2(0.52, 0.56),
    new THREE.Vector2(0.22, 0.78),
    new THREE.Vector2(0.32, 0.88),
    new THREE.Vector2(0.16, 1.05),
    new THREE.Vector2(0.0, 1.55),
  ], 20);
  mandapBellKalashGeo.computeVertexNormals();

  const buildMandapRoof = (rx, rz, baseW, baseD, tiers, peakH) => {
    addHorizontalCorniceMoulding(rx, JAGATI_Y + 7.22, rz, baseW, baseD, 0.55, sandstoneDarkMat, sandstoneLightMat);
    const tierH = peakH / tiers;
    for (let t = 0; t < tiers; t++) {
      const frac = t / tiers;
      const eaveCurve = Math.pow(1 - frac * 0.76, 0.82);
      const w = baseW * eaveCurve;
      const d = baseD * eaveCurve;
      const ty = JAGATI_Y + 7.56 + t * tierH;
      const tierDome = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.46, w * 0.56, tierH * 0.92, 12), t % 2 === 0 ? sandstoneMat : sandstoneDarkMat);
      tierDome.scale.set(1.0, 1.0, d / Math.max(w, 0.1));
      tierDome.rotation.y = Math.PI / 12;
      tierDome.position.set(rx, ty, rz);
      tierDome.castShadow = false;
      tierDome.receiveShadow = true;
      const kapotaRim = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.51, w * 0.58, 0.16, 12), sandstoneLightMat);
      kapotaRim.scale.set(1.0, 1.0, d / Math.max(w, 0.1));
      kapotaRim.rotation.y = Math.PI / 12;
      kapotaRim.position.set(rx, ty - tierH * 0.34, rz);
      scene.add(tierDome, kapotaRim);
      if (t % 2 === 1 && w > 4.2) {
        for (const sx of [-1, 1]) {
          for (const sz of [-1, 1]) {
            const kuta = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.46, 0.86, 8), sandstoneLightMat);
            kuta.position.set(rx + sx * (w * 0.40), ty + 0.38, rz + sz * (d * 0.40));
            scene.add(kuta);
          }
        }
      }
    }
    const topY = JAGATI_Y + 7.52 + peakH;
    const amalaka = new THREE.Mesh(mandapAmalGeo, goldMat);
    amalaka.position.set(rx, topY + 0.18, rz);
    const kalash = new THREE.Mesh(mandapBellKalashGeo, goldMat);
    kalash.position.set(rx, topY + 0.44, rz);
    scene.add(amalaka, kalash);
  };

  buildMandapRoof(MANDIR_CX, 44.5, 15.6, 12.0, 6, 5.6);
  buildMandapRoof(MANDIR_CX, 57.5, 22.0, 13.5, 7, 7.4);
  buildMandapRoof(MANDIR_CX, 71.5, 18.0, 14.5, 8, 9.0);
  buildMandapRoof(212.0, 71.5, 11.8, 14.5, 6, 6.0);
  buildMandapRoof(248.0, 71.5, 11.8, 14.5, 6, 6.0);

  // 9. Towering Continuous Curvilinear Multi-Ratha Rekha-Prasada Shikhara (~40m Tall with Carved Ribs, Bhumi-Amalakas & Urushringas!)
  const shikharaX = MANDIR_CX;
  const shikharaZ = 89.2;
  const shikBaseY = JAGATI_Y + 7.75;
  const shikHeight = 20.6;
  const mainShikharaGeo = buildNagaraShikharaMeshGeo(9.85, shikHeight, 12, 10);
  const mainShikharaMesh = new THREE.Mesh(mainShikharaGeo, sandstoneMat);
  mainShikharaMesh.position.set(shikharaX, shikBaseY + shikHeight * 0.5, shikharaZ);
  mainShikharaMesh.castShadow = false;
  mainShikharaMesh.receiveShadow = true;
  scene.add(mainShikharaMesh);

  // Carved Corner Karna Bhumi-Amalaka Discs & Horizontal Sandstone Waist Cornice Rings ascending Shikhara
  const bhumiDiscGeo = buildAmalakaDiscGeo(0.72, 0.42, 12);
  for (let b = 0; b < 7; b++) {
    const u = (b + 0.7) / 7.5;
    const curve = Math.pow(1 - u * 0.73, 0.76);
    const ly = shikBaseY + u * shikHeight;
    const half = 9.85 * curve;
    const collar = new THREE.Mesh(new THREE.BoxGeometry(half * 2.04, 0.24, half * 2.04), sandstoneDarkMat);
    collar.position.set(shikharaX, ly, shikharaZ);
    scene.add(collar);
    if (half > 2.2) {
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const bhumi = new THREE.Mesh(bhumiDiscGeo, goldMat);
          bhumi.position.set(shikharaX + sx * half * 0.96, ly + 0.1, shikharaZ + sz * half * 0.96);
          scene.add(bhumi);
        }
      }
    }
  }
  // Double-Tiered Curvilinear Urushringa Cluster Spires clinging gracefully up the Shikhara flanks
  const uruDiscGeo = buildAmalakaDiscGeo(0.70, 0.34, 12);
  const addUrushringa = (ox, oz, baseH, spireH, scaleW) => {
    const uriGeo = buildNagaraShikharaMeshGeo(2.05 * scaleW, spireH, 8, 8);
    const uriCone = new THREE.Mesh(uriGeo, sandstoneLightMat);
    uriCone.position.set(shikharaX + ox, shikBaseY + baseH + spireH * 0.5, shikharaZ + oz);
    uriCone.castShadow = false;
    const uriAmal = new THREE.Mesh(uruDiscGeo, goldMat);
    uriAmal.scale.setScalar(scaleW);
    uriAmal.position.set(shikharaX + ox, shikBaseY + baseH + spireH + 0.18, shikharaZ + oz);
    const uriCap = new THREE.Mesh(mandapBellKalashGeo, goldMat);
    uriCap.scale.setScalar(scaleW * 0.72);
    uriCap.position.set(shikharaX + ox, shikBaseY + baseH + spireH + 0.35 * scaleW, shikharaZ + oz);
    scene.add(uriCone, uriAmal, uriCap);
  };
  for (const [ox, oz] of [[0, -7.8], [0, 7.8], [-7.8, 0], [7.8, 0]]) {
    addUrushringa(ox, oz, 0.2, 8.2, 1.05);
    addUrushringa(ox * 0.66, oz * 0.66, 7.4, 6.0, 0.72);
  }

  // Grand Turned Griva, Fluted Aged-Gold Amalaka, Turned Purna-Kalash & Flowing Bhagwa Dhwaja Flag
  const apexY = shikBaseY + shikHeight; // ~30.55m
  const griva = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.75, 1.35, 24), sandstoneLightMat);
  griva.position.set(shikharaX, apexY + 0.62, shikharaZ);
  const mainAmalaka = new THREE.Mesh(buildAmalakaDiscGeo(3.05, 1.35, 26), goldMat);
  mainAmalaka.position.set(shikharaX, apexY + 1.65, shikharaZ);
  const mainAmalakaCap = new THREE.Mesh(buildAmalakaDiscGeo(2.05, 0.80, 22), goldMat);
  mainAmalakaCap.position.set(shikharaX, apexY + 2.52, shikharaZ);
  const grandKalashGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.25, 0.0),
    new THREE.Vector2(1.10, 0.28),
    new THREE.Vector2(0.75, 0.42),
    new THREE.Vector2(1.18, 0.92),
    new THREE.Vector2(1.12, 1.38),
    new THREE.Vector2(0.42, 1.85),
    new THREE.Vector2(0.68, 2.08),
    new THREE.Vector2(0.32, 2.38),
    new THREE.Vector2(0.0, 3.65),
  ], 28);
  grandKalashGeo.computeVertexNormals();
  const kalashUrn = new THREE.Mesh(grandKalashGeo, goldMat);
  kalashUrn.position.set(shikharaX, apexY + 2.86, shikharaZ);
  kalashUrn.castShadow = false;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 4.6, 10), goldMat);
  mast.position.set(shikharaX, apexY + 7.35, shikharaZ);
  scene.add(griva, mainAmalaka, mainAmalakaCap, kalashUrn, mast);

  const flagGeo = new THREE.PlaneGeometry(4.1, 1.95, 12, 4);
  const flagMesh = new THREE.Mesh(flagGeo, bhagwaMat);
  flagMesh.position.set(shikharaX + 2.1, apexY + 8.55, shikharaZ);
  scene.add(flagMesh);

  // 10. Inside Garbhagriha: Marble Singhasan, Golden Prabhavali, Raj-Chhatra & Sculpted Ram Lalla Ji Idol!
  const throneZ = MURTI_POS.z; // 93.2
  addStaticBox(4.9, 1.15, 3.6, MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.57, throneZ + 0.4, marbleTrimMat, true, { tag: 'ram_lalla_altar' });
  addStaticBox(5.2, 0.2, 3.9, MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 1.2, throneZ + 0.4, goldMat, false);

  // Sacred Brass Darshan Rail Bar + Ornate Corner Gold Pillars
  addStaticBox(6.9, 0.09, 0.09, MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 0.96, 90.5, goldMat, false);
  for (const px of [MANDIR_CX - 3.3, MANDIR_CX + 3.3]) {
    addStaticBox(0.14, 1.02, 0.14, px, GARBHAGRIHA_FLOOR_Y + 0.51, 90.5, goldMat, false);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), goldMat);
    knob.position.set(px, GARBHAGRIHA_FLOOR_Y + 1.08, 90.5);
    scene.add(knob);
  }

  // Carved Golden Prabhavali Arch + Royal Golden Chhatra Umbrella
  const prabhaGroup = new THREE.Group();
  prabhaGroup.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 1.3, throneZ + 1.12);
  scene.add(prabhaGroup);

  const prabhaArch = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.15, 12, 28, Math.PI), goldMat);
  prabhaArch.position.y = 1.68;
  for (const sx of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.78, 12), goldMat);
    pillar.position.set(sx * 1.62, 0.88, 0);
    const chakra = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 6, 14), goldMat);
    chakra.position.set(sx * 1.62, 1.95, 0.06);
    prabhaGroup.add(pillar, chakra);
  }
  const chhatraStem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), goldMat);
  chhatraStem.position.set(0, 3.05, -0.45);
  const chhatraCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.28, 18), goldMat);
  chhatraCanopy.position.set(0, 2.78, -0.78);
  const sunHalo = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 0.06, 24),
    new THREE.MeshStandardMaterial({
      color: 0xffd76a,
      emissive: 0xffae24,
      emissiveIntensity: 2.25,
      roughness: 0.22,
      metalness: 0.82,
    })
  );
  sunHalo.rotation.x = Math.PI / 2;
  sunHalo.position.set(0, 2.52, -0.06);
  prabhaGroup.add(prabhaArch, chhatraStem, chhatraCanopy, sunHalo);

  // Sacred Ram Lalla Ji Idol Group (Krishnashila Granite + Gold Ornaments + Pitambara + Kodanda Bow)
  const murtiGroup = new THREE.Group();
  murtiGroup.position.set(MANDIR_CX, GARBHAGRIHA_FLOOR_Y + 1.32, throneZ + 0.2);
  murtiGroup.rotation.y = Math.PI;
  scene.add(murtiGroup);

  const lotusPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.82, 0.28, 18), goldMat);
  lotusPedestal.position.y = 0.14;
  murtiGroup.add(lotusPedestal);

  const dhotiLower = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.37, 0.86, 16), pitambarMat);
  dhotiLower.position.y = 0.72;
  const waistSash = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 8, 16), goldMat);
  waistSash.rotation.x = Math.PI / 2;
  waistSash.position.y = 1.15;
  murtiGroup.add(dhotiLower, waistSash);

  const torsoPts = [
    new THREE.Vector2(0.0, 1.12),
    new THREE.Vector2(0.24, 1.15),
    new THREE.Vector2(0.22, 1.35),
    new THREE.Vector2(0.32, 1.65),
    new THREE.Vector2(0.11, 1.80),
    new THREE.Vector2(0.0, 1.82),
  ];
  const murtiTorsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  murtiTorsoGeo.scale(1.1, 1, 0.78);
  const murtiTorso = new THREE.Mesh(murtiTorsoGeo, krishnaShilaMat);
  murtiGroup.add(murtiTorso);

  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.15, 10), krishnaShilaMat);
  neckM.position.y = 1.86;
  const faceHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 18), krishnaShilaMat);
  faceHead.scale.set(0.92, 1.08, 0.96);
  faceHead.position.y = 2.08;
  murtiGroup.add(neckM, faceHead);

  // Expressive Eyes, Urdhva-Pundra Vaishnava Tilak & Kaustubha Chest Ruby Jewel
  const eyeWMat = new THREE.MeshStandardMaterial({ color: 0xf7f4eb, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.1 });
  for (const sx of [-1, 1]) {
    const ew = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeWMat);
    ew.scale.set(1.25, 0.7, 0.5);
    ew.position.set(sx * 0.072, 2.1, 0.19);
    const ep = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), pupilMat);
    ep.position.set(sx * 0.072, 2.1, 0.205);
    murtiGroup.add(ew, ep);
  }
  const tilak = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.088, 0.02), silverMat);
  tilak.position.set(0, 2.16, 0.208);
  const kumkumDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xe6241c, emissive: 0x7a0000 })
  );
  kumkumDot.position.set(0, 2.15, 0.218);
  const gentleSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.044, 0.01, 6, 12, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xd9967d, roughness: 0.4 })
  );
  gentleSmile.rotation.z = Math.PI;
  gentleSmile.position.set(0, 2.02, 0.202);

  const kaustubha = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.048),
    new THREE.MeshStandardMaterial({ color: 0xff1e4d, emissive: 0x8f001f, roughness: 0.12 })
  );
  kaustubha.position.set(0, 1.62, 0.245);
  murtiGroup.add(tilak, kumkumDot, gentleSmile, kaustubha);

  const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.15, 16), goldMat);
  crownBase.position.y = 2.26;
  const crownSpire = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 14), goldMat);
  crownSpire.position.y = 2.54;
  const crownGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.044),
    new THREE.MeshStandardMaterial({ color: 0xff1e4d, emissive: 0x7a0018, roughness: 0.15 })
  );
  crownGem.position.set(0, 2.27, 0.205);
  murtiGroup.add(crownBase, crownSpire, crownGem);

  const neckMala = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 18), garlandMat);
  neckMala.rotation.x = Math.PI * 0.24;
  neckMala.position.set(0, 1.56, 0.12);
  const lowerMala = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.048, 8, 18), roseGarlandMat);
  lowerMala.rotation.x = Math.PI * 0.18;
  lowerMala.position.set(0, 1.36, 0.15);
  murtiGroup.add(neckMala, lowerMala);

  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.48, 6, 10), krishnaShilaMat);
    arm.position.set(sx * 0.36, 1.48, 0.08);
    arm.rotation.z = sx * 0.18;
    arm.rotation.x = -0.32;
    const armlet = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 6, 12), goldMat);
    armlet.rotation.x = Math.PI / 2;
    armlet.position.set(sx * 0.35, 1.56, 0.05);
    murtiGroup.add(arm, armlet);
  }
  const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.032, 6, 20, Math.PI * 1.1), goldMat);
  bowArc.rotation.y = Math.PI / 2;
  bowArc.rotation.z = -Math.PI * 0.05;
  bowArc.position.set(0.45, 1.52, 0.16);
  const goldenArrow = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.88, 6), goldMat);
  goldenArrow.position.set(-0.42, 1.45, 0.22);
  goldenArrow.rotation.z = 0.22;
  murtiGroup.add(bowArc, goldenArrow);

  // Pooja Sacred Kalash, Shankh, Copper Vessel & Standing Brass Akhand Jyoti Deepam Stands
  const mangalKalash = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), copperMat);
  mangalKalash.position.set(MANDIR_CX - 1.35, GARBHAGRIHA_FLOOR_Y + 1.42, 92.2);
  const coconut = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), barkMat);
  coconut.position.set(MANDIR_CX - 1.35, GARBHAGRIHA_FLOOR_Y + 1.58, 92.2);
  const shankh = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.24, 10), ivoryMat);
  shankh.rotation.z = Math.PI / 2;
  shankh.position.set(MANDIR_CX + 1.35, GARBHAGRIHA_FLOOR_Y + 1.36, 92.2);
  scene.add(mangalKalash, coconut, shankh);

  for (const dx of [MANDIR_CX - 1.9, MANDIR_CX + 1.9]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.26, 1.15, 10), brassMat);
    stand.position.set(dx, GARBHAGRIHA_FLOOR_Y + 0.58, 91.2);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.14, 0.14, 12), goldMat);
    bowl.position.set(dx, GARBHAGRIHA_FLOOR_Y + 1.2, 91.2);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 8), flameMat);
    fl.position.set(dx, GARBHAGRIHA_FLOOR_Y + 1.42, 91.2);
    scene.add(stand, bowl, fl);
    diyaFlames.push(fl);
  }

  // Animated Drifting Sacred Flower Petals & Agarbatti Incense Aura inside Garbhagriha (1 Single InstancedMesh!)
  const petalCount = 26;
  const petalGeo = new THREE.PlaneGeometry(0.14, 0.09);
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xff8a24,
    emissive: 0x993000,
    emissiveIntensity: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.5,
  });
  const petalInst = new THREE.InstancedMesh(petalGeo, petalMat, petalCount);
  const petalData = [];
  for (let i = 0; i < petalCount; i++) {
    petalData.push({
      x: MANDIR_CX + (Math.random() - 0.5) * 6.5,
      y: GARBHAGRIHA_FLOOR_Y + 0.6 + Math.random() * 4.5,
      z: 84.5 + Math.random() * 7.0,
      spd: 0.35 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
    });
  }
  scene.add(petalInst);

  // Virtual Warm Sanctum Lighting routed through SkyWeather's shared PointLight pool (ZERO outdoor shader overhead!)
  const sanctumLight = { intensity: 5.4, x: MANDIR_CX, y: GARBHAGRIHA_FLOOR_Y + 4.4, z: 87.2, color: 0xffcb78, distance: 34 };
  const mandapWarmLight = { intensity: 3.4, x: MANDIR_CX, y: JAGATI_Y + 5.6, z: 54.0, color: 0xffba66, distance: 46 };

  map.canopyZones.push({
    minX: 205,
    maxX: 255,
    minZ: 38.2,
    maxZ: 98.5,
    ceilY: JAGATI_Y + 7.1,
  });

  map.zones.push({
    id: 'ram_mandir',
    name: 'Ayodhya Shri Ram Mandir',
    pos: new THREE.Vector3(MANDIR_CX, 0, 18.0),
    radius: 36,
  });

  let chimeTimer = 14.0;
  let animAccum = 0;
  let wasNearMandir = false;
  const mandirExclude = new Set([...diyaFlames, flagMesh, petalInst, ...bells.map((b) => b.pivot)].filter(Boolean));
  bakePlainColorMaterials(mandirRoot, mandirExclude);
  mergeStaticSubtree(mandirRoot, mandirExclude);
  for (const dynObj of mandirExclude) {
    dynObj.traverse?.((d) => { d.userData.dynamicMatrix = true; });
  }
  freezeStaticMatrices(mandirRoot, mandirExclude);
  const petalDummy = new THREE.Object3D();

  return {
    root: mandirRoot,
    center: new THREE.Vector3(MANDIR_CX, 0, MANDIR_CZ),
    bells,
    getZoneLights(playerPos) {
      if (!playerPos || Math.hypot(playerPos.x - MANDIR_CX, playerPos.z - MANDIR_CZ) > 85) return null;
      return [
        { x: sanctumLight.x, y: sanctumLight.y, z: sanctumLight.z, color: sanctumLight.color, intensity: sanctumLight.intensity, distance: 34 },
        { x: mandapWarmLight.x, y: mandapWarmLight.y, z: mandapWarmLight.z, color: mandapWarmLight.color, intensity: mandapWarmLight.intensity, distance: 46 },
      ];
    },
    ringBell(bellObj, sound = null) {
      if (bellObj) bellObj.swingVel = 4.6;
      if (sound && typeof sound.playTempleBell === 'function') {
        sound.playTempleBell(1.0);
      }
    },
    getNearestBell(pos) {
      if (!pos) return null;
      let best = null;
      let bestD = 4.4;
      for (let i = 0; i < bells.length; i++) {
        const b = bells[i];
        const d = Math.hypot(pos.x - b.pos.x, pos.z - b.pos.z) + Math.abs(pos.y - JAGATI_Y) * 0.5;
        if (d < bestD) {
          bestD = d;
          best = b;
        }
      }
      return best;
    },
    getSurfaceHeight(x, z, currentY = 0) {
      if (x < 190 || x > 270 || z < 18 || z > 116) return -1;
      let h = 0.02;
      if (x >= 224.0 && x <= 236.0 && z >= 28.6 && z <= 38.4) {
        const u = THREE.MathUtils.clamp((z - 28.8) / 9.2, 0, 1);
        const sy = 0.02 + u * (JAGATI_Y - 0.02);
        if (currentY >= sy - 1.35) h = Math.max(h, sy);
      }
      if (x >= 203.0 && x <= 257.0 && z >= 38.0 && z <= 105.0 && currentY >= 1.05) {
        h = Math.max(h, JAGATI_Y + 0.065);
      }
      if (x >= 220.4 && x <= 239.6 && z >= 79.0 && z <= 98.4 && currentY >= 1.25) {
        h = Math.max(h, GARBHAGRIHA_FLOOR_Y);
      }
      return h;
    },
    update(dt, playerPos = null, sound = null, hud = null) {
      const mandirDistSq = playerPos
        ? ((playerPos.x - MANDIR_CX) * (playerPos.x - MANDIR_CX) + (playerPos.z - MANDIR_CZ) * (playerPos.z - MANDIR_CZ))
        : 0;
      const inRange = !playerPos || mandirDistSq < (190 * 190);
      if (mandirRoot.visible !== inRange) mandirRoot.visible = inRange;

      const t = inRange ? performance.now() * 0.001 : 0;
      animAccum += dt;
      const runAnimStep = animAccum >= 0.045;
      if (runAnimStep) animAccum = 0;
      if (inRange) {
        if (runAnimStep) {
          const posAttr = flagGeo.attributes.position;
          for (let i = 0; i < posAttr.count; i++) {
            const fx = posAttr.getX(i);
            const u = THREE.MathUtils.clamp((fx + 2.05) / 4.1, 0, 1);
            posAttr.setZ(i, Math.sin(t * 4.8 - u * 5.4) * 0.28 * u);
          }
          posAttr.needsUpdate = true;

          for (let i = 0; i < diyaFlames.length; i++) {
            diyaFlames[i].scale.setScalar(0.86 + Math.sin(t * 11.5 + i * 2.1) * 0.16);
          }
          sanctumLight.intensity = 5.1 + Math.sin(t * 8.2) * 0.35;
        }

        for (let i = 0; i < bells.length; i++) {
          const b = bells[i];
          if (Math.abs(b.swingAng) > 0.001 || Math.abs(b.swingVel) > 0.001) {
            b.swingVel += (-18.5 * b.swingAng - 1.35 * b.swingVel) * dt;
            b.swingAng += b.swingVel * dt;
            b.pivot.rotation.x = b.swingAng;
          }
        }
      }

      if (runAnimStep && (!playerPos || Math.hypot(playerPos.x - MANDIR_CX, playerPos.z - MANDIR_CZ) < 95)) {
        for (let i = 0; i < petalCount; i++) {
          const pd = petalData[i];
          pd.y -= pd.spd * dt;
          if (pd.y < GARBHAGRIHA_FLOOR_Y + 0.25) pd.y = GARBHAGRIHA_FLOOR_Y + 5.2;
          petalDummy.position.set(pd.x + Math.sin(t * 1.4 + pd.phase) * 0.22, pd.y, pd.z + Math.cos(t * 1.2 + pd.phase) * 0.18);
          petalDummy.rotation.set(t + pd.phase, t * 1.3, pd.phase);
          petalDummy.updateMatrix();
          petalInst.setMatrixAt(i, petalDummy.matrix);
        }
        petalInst.instanceMatrix.needsUpdate = true;
      }

      // Strictly Scoped Ayodhya Shri Ram Mandir Bhajan & Chime (Silent across rest of map!)
      if (playerPos && sound) {
        const edgeDx = Math.max(0, 192 - playerPos.x, playerPos.x - 268);
        const edgeDz = Math.max(0, 16 - playerPos.z, playerPos.z - 115);
        const edgeDist = Math.hypot(edgeDx, edgeDz);

        if (typeof sound.updateRamBhajanSpatialAudio === 'function') {
          sound.updateRamBhajanSpatialAudio(playerPos.y > 11.5 ? 999 : edgeDist);
        }

        const inMandirZone = edgeDist < 18;
        if (inMandirZone && !wasNearMandir && hud) {
          hud.toast('🕉️ Jai Shri Ram — Ayodhya Shri Ram Mandir Bhajan', 5500);
        }
        wasNearMandir = inMandirZone;

        if (edgeDist < 26 && typeof sound.playTempleBell === 'function') {
          chimeTimer -= dt;
          if (chimeTimer <= 0) {
            chimeTimer = 24.0 + Math.random() * 8.0;
            const vol = Math.max(0.14, 0.38 * (1 - edgeDist / 26));
            sound.playTempleBell(vol);
          }
        }
      }
    },
  };
}
