import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { F1_SUIT_PALETTES } from './f1HeroAssets.js';
import {
  loadSharedMixamoAssets,
  retargetMixamoClipsForTarget,
  MixamoClipPlayer,
  MixamoFbxController,
} from './MixamoAnimator.js';
import {
  getSculptedHumanHeadGeo,
  getHumanFaceMat,
  getHumanBodyMaterial,
  getF1SuitBodyMaterial,
  getSkinnedHumanBodyGeo,
  getHeadHairAndEars,
  getHairMaterial,
  getSolidHairCapMaterial,
  SHARED_SKIN_MAT,
} from './HumanMeshBuilder.js';
const SHARED_CONTACT_GEO = new THREE.PlaneGeometry(0.64, 0.52);
SHARED_CONTACT_GEO.rotateX(-Math.PI / 2);
const SHARED_EARRING_GEO = new THREE.SphereGeometry(0.0055, 6, 5);
const EARRING_MAT = new THREE.MeshStandardMaterial({ color: 0xeec45c, roughness: 0.22, metalness: 0.88 });
const SHARED_ACC_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.16, envMapIntensity: 0.85 });
const SHARED_SCUBA_TANK_MAT = new THREE.MeshStandardMaterial({ color: 0xe6b82e, roughness: 0.35, metalness: 0.55 });
const SHARED_SCUBA_STRAP_MAT = new THREE.MeshStandardMaterial({ color: 0x181a1d, roughness: 0.8 });
const SHARED_MASK_FRAME_MAT = new THREE.MeshStandardMaterial({ color: 0x1b232b, roughness: 0.5 });
const SHARED_MASK_LENS_MAT = new THREE.MeshStandardMaterial({ color: 0x4fd1ff, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.72 });
const SHARED_CUP_GEO = new THREE.CylinderGeometry(0.035, 0.035, 0.024, 10);
SHARED_CUP_GEO.rotateZ(Math.PI / 2);
const SHARED_BROW_GEO = new THREE.CapsuleGeometry(0.0028, 0.020, 2, 5);
SHARED_BROW_GEO.rotateZ(Math.PI / 2);
const SHARED_MOUTH_GEO = new THREE.CapsuleGeometry(0.0040, 0.016, 2, 6);
SHARED_MOUTH_GEO.rotateZ(Math.PI / 2);
const SHARED_AARTI_BRASS_MAT = new THREE.MeshStandardMaterial({ color: 0xe6b647, roughness: 0.25, metalness: 0.85 });
const SHARED_AARTI_PLATE_GEO = new THREE.CylinderGeometry(0.14, 0.11, 0.024, 14);
const SHARED_AARTI_DIYA_GEO = new THREE.CylinderGeometry(0.036, 0.024, 0.026, 10);
const SHARED_AARTI_FLAME_GEO = new THREE.ConeGeometry(0.024, 0.075, 8);
const SHARED_SCUBA_TANK_GEO = new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10);
const SHARED_SCUBA_HARNESS_GEO = new THREE.BoxGeometry(0.24, 0.28, 0.05);
const SHARED_MASK_FRAME_GEO = new THREE.BoxGeometry(0.14, 0.070, 0.046);
const SHARED_MASK_LENS_GEO = new THREE.BoxGeometry(0.118, 0.048, 0.052);
const SHARED_SNORKEL_GEO = new THREE.CylinderGeometry(0.011, 0.011, 0.21, 6);
const SHARED_F1_HELMET_GEO = new THREE.SphereGeometry(0.128, 16, 12);
SHARED_F1_HELMET_GEO.scale(0.96, 0.98, 1.14);
const SHARED_F1_SPOILER_GEO = new THREE.BoxGeometry(0.135, 0.038, 0.095);
const SHARED_F1_VISOR_GEO = new THREE.CylinderGeometry(0.124, 0.126, 0.068, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
const SHARED_F1_HANS_COLLAR_GEO = new THREE.TorusGeometry(0.096, 0.028, 6, 12);
SHARED_F1_HANS_COLLAR_GEO.rotateX(Math.PI / 2);
const SHARED_F1_HANS_STRAP_GEO = new THREE.BoxGeometry(0.046, 0.018, 0.20);
const SHARED_F1_CARBON_MAT = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.42, metalness: 0.28 });
const SHARED_F1_NOMEX_MAT = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.85, metalness: 0.04 });
// Lightweight shared casual accessories for Jeet (zero per-instance materials, castShadow = false)
const SHARED_LANYARD_GEO = new THREE.BoxGeometry(0.015, 0.172, 0.004);
const SHARED_LANYARD_NECK_GEO = new THREE.TorusGeometry(0.080, 0.0065, 5, 14);
SHARED_LANYARD_NECK_GEO.rotateX(Math.PI / 2);
const SHARED_LANYARD_CLIP_GEO = new THREE.BoxGeometry(0.012, 0.022, 0.007);
const SHARED_ID_BADGE_GEO = new THREE.BoxGeometry(0.068, 0.044, 0.0035);
const SHARED_ID_BADGE_BORDER_GEO = new THREE.BoxGeometry(0.071, 0.047, 0.0022);
const SHARED_WATCH_BAND_GEO = new THREE.TorusGeometry(0.0305, 0.0052, 5, 14);
SHARED_WATCH_BAND_GEO.rotateX(Math.PI / 2);
const SHARED_WATCH_CASE_GEO = new THREE.CylinderGeometry(0.0145, 0.0145, 0.007, 12);
SHARED_WATCH_CASE_GEO.rotateZ(Math.PI / 2);
const SHARED_WATCH_DIAL_GEO = new THREE.CylinderGeometry(0.0115, 0.0115, 0.0076, 12);
SHARED_WATCH_DIAL_GEO.rotateZ(Math.PI / 2);
const SHARED_KALAVA_GEO = new THREE.TorusGeometry(0.0302, 0.0035, 5, 14);
SHARED_KALAVA_GEO.rotateX(Math.PI / 2);
const SHARED_RING_GEO = new THREE.TorusGeometry(0.0078, 0.0020, 5, 10);
SHARED_RING_GEO.rotateX(Math.PI / 2);
const SHARED_LANYARD_MAT = new THREE.MeshStandardMaterial({ color: 0x1e54c8, roughness: 0.62, metalness: 0.04 });
const SHARED_BADGE_WHITE_MAT = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36, metalness: 0.02 });
const SHARED_BADGE_TRIM_MAT = new THREE.MeshStandardMaterial({ color: 0xd8dee6, roughness: 0.44, metalness: 0.08 });
const SHARED_STEEL_MAT = new THREE.MeshStandardMaterial({ color: 0xd6dde6, roughness: 0.24, metalness: 0.86 });
const SHARED_WATCH_DIAL_MAT = new THREE.MeshStandardMaterial({ color: 0xc5ced9, roughness: 0.28, metalness: 0.35 });
const SHARED_KALAVA_MAT = new THREE.MeshStandardMaterial({ color: 0xe84a1b, roughness: 0.85, metalness: 0.02 });

const _glbScratchQ1 = new THREE.Quaternion();
const _glbScratchQ2 = new THREE.Quaternion();
const _glbScratchWorldQ = new THREE.Quaternion();
const _CHAR_AXIS_X = new THREE.Vector3(1, 0, 0);
const _CHAR_AXIS_Y = new THREE.Vector3(0, 1, 0);
const _CHAR_AXIS_Z = new THREE.Vector3(0, 0, 1);

const JEET_GLB_BONE_NAMES = [
  'Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head',
  'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand',
  'LeftHandThumb1', 'LeftHandThumb2', 'LeftHandThumb3',
  'LeftHandIndex1', 'LeftHandIndex2', 'LeftHandIndex3',
  'LeftHandMiddle1', 'LeftHandMiddle2', 'LeftHandMiddle3',
  'LeftHandRing1', 'LeftHandRing2', 'LeftHandRing3',
  'LeftHandPinky1', 'LeftHandPinky2', 'LeftHandPinky3',
  'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
  'RightHandThumb1', 'RightHandThumb2', 'RightHandThumb3',
  'RightHandIndex1', 'RightHandIndex2', 'RightHandIndex3',
  'RightHandMiddle1', 'RightHandMiddle2', 'RightHandMiddle3',
  'RightHandRing1', 'RightHandRing2', 'RightHandRing3',
  'RightHandPinky1', 'RightHandPinky2', 'RightHandPinky3',
  'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase',
  'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase',
];

let _jeetGltfTemplate = null;
let _jeetGltfPromise = null;

function _configureGlbTemplate(root) {
  root.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(root);
  const rawHeight = Math.max(0.1, rawBox.max.y - rawBox.min.y);
  const targetScale = 1.74 / rawHeight;
  root.scale.setScalar(targetScale);
  root.position.set(0, -rawBox.min.y * targetScale, 0);
  root.updateMatrixWorld(true);

  const texSlots = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const isShadowBody = obj.name === 'avaturn_body' || obj.name === 'avaturn_look_0';
    obj.castShadow = isShadowBody;
    obj.receiveShadow = true;
    obj.frustumCulled = true;
    if (obj.geometry) {
      obj.geometry.computeBoundingSphere();
      if (!obj.geometry.boundingSphere || !Number.isFinite(obj.geometry.boundingSphere.radius)) {
        obj.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.8);
      }
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const keepDoubleSide = obj.name === 'avaturn_hair_0' || obj.name === 'avaturn_look_0';
    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;
      if (!keepDoubleSide && m.side === THREE.DoubleSide) m.side = THREE.FrontSide;
      // Tune PBR response: eliminate plastic skin glare, keep subtle leather jacket sheen & matte hair/shoes
      if (obj.name === 'avaturn_body') {
        m.metalness = 0.0;
        m.roughness = 1.0;
        m.envMapIntensity = 0.30;
        if (m.normalScale) m.normalScale.set(0.85, 0.85);
      } else if (obj.name === 'avaturn_hair_0') {
        m.metalness = 0.0;
        m.roughness = 0.94;
        m.envMapIntensity = 0.28;
      } else if (obj.name === 'avaturn_look_0') {
        m.metalness = 0.05;
        m.roughness = 0.84;
        m.envMapIntensity = 0.56;
      } else if (obj.name === 'avaturn_shoes_0') {
        m.metalness = 0.0;
        m.roughness = 0.90;
        m.envMapIntensity = 0.38;
      }
      for (let t = 0; t < texSlots.length; t++) {
        const tex = m[texSlots[t]];
        if (tex && tex.anisotropy > 4) tex.anisotropy = 4;
      }
    }
  });
  return { scene: root, targetScale };
}

function loadJeetGltfTemplate() {
  if (_jeetGltfTemplate) return Promise.resolve(_jeetGltfTemplate);
  if (_jeetGltfPromise) return _jeetGltfPromise;
  const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) ? import.meta.env.BASE_URL : '/';
  const url = `${baseUrl}models/jeet.glb`;
  const loader = new GLTFLoader();
  _jeetGltfPromise = new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        _jeetGltfTemplate = _configureGlbTemplate(gltf.scene);
        resolve(_jeetGltfTemplate);
      },
      undefined,
      (err) => reject(err)
    );
  });
  return _jeetGltfPromise;
}

function _buildGlbBoneRig(root) {
  root.updateMatrixWorld(true);
  const byName = new Map();
  const shadowMeshes = [];
  root.traverse((obj) => {
    if (obj.isBone && obj.name && !byName.has(obj.name)) byName.set(obj.name, obj);
    if (obj.isMesh && obj.name === 'avaturn_body') {
      shadowMeshes.push(obj);
    }
  });
  const bones = {};
  for (let i = 0; i < JEET_GLB_BONE_NAMES.length; i++) {
    const name = JEET_GLB_BONE_NAMES[i];
    const bone = byName.get(name);
    if (!bone) continue;
    bone.getWorldQuaternion(_glbScratchWorldQ);
    _glbScratchQ2.copy(_glbScratchWorldQ).invert();
    bones[name] = {
      bone,
      restQ: bone.quaternion.clone(),
      restPos: bone.position.clone(),
      ax: _CHAR_AXIS_X.clone().applyQuaternion(_glbScratchQ2).normalize(),
      ay: _CHAR_AXIS_Y.clone().applyQuaternion(_glbScratchQ2).normalize(),
      az: _CHAR_AXIS_Z.clone().applyQuaternion(_glbScratchQ2).normalize(),
    };
  }
  return { bones, shadowMeshes };
}

function _setGlbBoneCharRot(entry, rx, ry, rz) {
  if (!entry) return;
  const { bone, restQ, ax, ay, az } = entry;
  bone.quaternion.copy(restQ);
  if (ry) { _glbScratchQ1.setFromAxisAngle(ay, ry); bone.quaternion.multiply(_glbScratchQ1); }
  if (rx) { _glbScratchQ1.setFromAxisAngle(ax, rx); bone.quaternion.multiply(_glbScratchQ1); }
  if (rz) { _glbScratchQ1.setFromAxisAngle(az, rz); bone.quaternion.multiply(_glbScratchQ1); }
}

function _setGlbArmCharRot(entry, dropZ, rx, ry, rz) {
  if (!entry) return;
  const { bone, restQ, ax, ay, az } = entry;
  bone.quaternion.copy(restQ);
  if (ry) { _glbScratchQ1.setFromAxisAngle(ay, ry); bone.quaternion.multiply(_glbScratchQ1); }
  if (rx) { _glbScratchQ1.setFromAxisAngle(ax, rx); bone.quaternion.multiply(_glbScratchQ1); }
  const totalZ = dropZ + (rz || 0);
  if (totalZ) { _glbScratchQ1.setFromAxisAngle(az, totalZ); bone.quaternion.multiply(_glbScratchQ1); }
}

function _applyGlbFingerCurl(bones, sidePrefix, signZ, curlAmt) {
  const fingers = [
    ['Index', 0.78],
    ['Middle', 0.96],
    ['Ring', 1.12],
    ['Pinky', 1.28],
  ];
  const baseAngle = signZ * curlAmt;
  for (let f = 0; f < fingers.length; f++) {
    const [fname, weight] = fingers[f];
    const a1 = baseAngle * weight * 0.75;
    const a2 = baseAngle * weight * 1.05;
    const a3 = baseAngle * weight * 0.85;
    _setGlbBoneCharRot(bones[`${sidePrefix}Hand${fname}1`], 0, 0, a1);
    _setGlbBoneCharRot(bones[`${sidePrefix}Hand${fname}2`], 0, 0, a2);
    _setGlbBoneCharRot(bones[`${sidePrefix}Hand${fname}3`], 0, 0, a3);
  }
  const tAmt = curlAmt * 0.55;
  _setGlbBoneCharRot(bones[`${sidePrefix}HandThumb1`], 0, signZ * tAmt * 0.55, signZ * tAmt * 0.65);
  _setGlbBoneCharRot(bones[`${sidePrefix}HandThumb2`], 0, signZ * tAmt * 0.45, signZ * tAmt * 0.55);
  _setGlbBoneCharRot(bones[`${sidePrefix}HandThumb3`], 0, 0, signZ * tAmt * 0.45);
}

function _stepSpring(sp, target, omega, dt) {
  if (dt <= 0) {
    sp.x = target;
    sp.v = 0;
    return sp.x;
  }
  const steps = omega * dt > 0.35 ? 2 : 1;
  const h = dt / steps;
  const w2 = omega * omega;
  const twoW = 2 * omega;
  for (let i = 0; i < steps; i++) {
    const f = (target - sp.x) * w2 - twoW * sp.v;
    sp.v += f * h;
    sp.x += sp.v * h;
  }
  return sp.x;
}

function _solveLegIK2Bone(footLiftAboveLowest, l1 = 0.401, l2 = 0.389) {
  if (footLiftAboveLowest <= 0.004) return { hipAdd: 0, kneeAdd: 0 };
  const maxReach = l1 + l2 - 0.006;
  const minReach = 0.30;
  const targetDist = Math.max(minReach, Math.min(maxReach, maxReach - footLiftAboveLowest));
  const cosKnee = Math.max(-0.98, Math.min(0.999, (l1 * l1 + l2 * l2 - targetDist * targetDist) / (2 * l1 * l2)));
  const kneeAngle = Math.PI - Math.acos(cosKnee);
  const cosHip = Math.max(-0.999, Math.min(0.999, (l1 * l1 + targetDist * targetDist - l2 * l2) / (2 * l1 * targetDist)));
  const hipRaise = -Math.acos(cosHip);
  return { hipAdd: hipRaise, kneeAdd: kneeAngle };
}

const _GLB_STATE_DEFAULTS = () => ({
  prevState: 'idle',
  prevYaw: 0,
  hasPrevYaw: false,
  turnBank: 0,
  stridePhase: 0,
  lastHalfStep: 0,
  landTimer: 0,
  landImpact: 0.35,
  takeoffTimer: 0,
  stopRecoverTimer: 0,
  bumpTimer: 0,
  bumpSide: 0,
  bumpFwd: 0,
  wasGrounded: true,
  sPelvisY: { x: 0, v: 0 },
  sAccelPitch: { x: 0, v: 0 },
  sTurnBank: { x: 0, v: 0 },
  sClavL: { x: -0.06, v: 0 },
  sClavR: { x: 0.06, v: 0 },
  sHeadPitch: { x: 0, v: 0 },
  sHeadYaw: { x: 0, v: 0 },
  sIkDrop: { x: 0, v: 0 },
  sIkHipL: { x: 0, v: 0 },
  sIkKneeL: { x: 0, v: 0 },
  sIkHipR: { x: 0, v: 0 },
  sIkKneeR: { x: 0, v: 0 },
  hipsY: 0,
  hipsX: 0,
  hipsZ: 0,
  hipsRx: 0,
  hipsRy: 0,
  hipsRz: 0,
  spineRx: 0,
  spineRy: 0,
  spineRz: 0,
  headRx: 0,
  headRy: 0,
  headRz: 0,
  shL: -0.06,
  shR: 0.06,
  lax: -0.04,
  lay: 0,
  laz: 0,
  lex: -0.30,
  rax: -0.04,
  ray: 0,
  raz: 0,
  rex: -0.30,
  curlL: 0.30,
  curlR: 0.30,
  llx: 0,
  lly: 0.10,
  llz: -0.015,
  lkx: 0.06,
  lfx: 0,
  ltx: 0,
  rlx: 0,
  rly: -0.10,
  rlz: 0.015,
  rkx: 0.06,
  rfx: 0,
  rtx: 0,
});
const F1_HELMET_MAT_CACHE = new Map();
function getF1HelmetTeamMats(cfg) {
  const key = cfg?.key || 'f1-01';
  if (F1_HELMET_MAT_CACHE.has(key)) return F1_HELMET_MAT_CACHE.get(key);
  const mats = {
    shellMat: new THREE.MeshStandardMaterial({ color: cfg?.helmetHex ?? 0xb4141d, roughness: 0.22, metalness: 0.32 }),
    visorMat: new THREE.MeshStandardMaterial({ color: cfg?.visorHex ?? 0x0e2238, roughness: 0.08, metalness: 0.88 }),
    strapMat: new THREE.MeshStandardMaterial({ color: cfg?.accentHex || '#e2e8f0', roughness: 0.52, metalness: 0.08 }),
  };
  F1_HELMET_MAT_CACHE.set(key, mats);
  return mats;
}

const LABEL_MAT_CACHE = new Map();
const MAX_LABEL_CACHE = 20;

function acquireLabelMat(text, ownerRig) {
  let entry = LABEL_MAT_CACHE.get(text);
  if (entry) {
    // Refresh LRU order
    LABEL_MAT_CACHE.delete(text);
    LABEL_MAT_CACHE.set(text, entry);
    if (ownerRig) entry.rigs.add(ownerRig);
    return entry.mat;
  }
  while (LABEL_MAT_CACHE.size >= MAX_LABEL_CACHE) {
    const oldestKey = LABEL_MAT_CACHE.keys().next().value;
    const oldEntry = LABEL_MAT_CACHE.get(oldestKey);
    LABEL_MAT_CACHE.delete(oldestKey);
    if (oldEntry) {
      for (const r of oldEntry.rigs) {
        if (r.labelSprite) {
          r.group.remove(r.labelSprite);
          r.labelSprite = null;
        }
      }
      oldEntry.rigs.clear();
      try { oldEntry.mat.map?.dispose?.(); } catch {}
      try { oldEntry.mat.dispose?.(); } catch {}
    }
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#f4f6f8';
  ctx.fillText(text, 128, 24);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  entry = { mat, rigs: new Set() };
  if (ownerRig) entry.rigs.add(ownerRig);
  LABEL_MAT_CACHE.set(text, entry);
  return mat;
}

function createLabelSprite(text, ownerRig = null) {
  const mat = acquireLabelMat(text, ownerRig);
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.6, 0.3, 1);
  sprite.userData.noSSAO = true;
  return sprite;
}

const DENIM_TEX_CACHE = new Map();
function makeDenimTex(baseHex) {
  if (DENIM_TEX_CACHE.has(baseHex)) return DENIM_TEX_CACHE.get(baseHex);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  DENIM_TEX_CACHE.set(baseHex, tex);
  return tex;
}

function makeContactShadowTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 96);

  // Broad soft grounded ambient occlusion under stance
  const ao = ctx.createRadialGradient(64, 48, 8, 64, 48, 54);
  ao.addColorStop(0, 'rgba(0,0,0,0.42)');
  ao.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  ao.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ao;
  ctx.fillRect(0, 0, 128, 96);

  // Crisp left & right sole contact ovals firmly grounding sneakers/shoes onto floor
  for (const fx of [43, 85]) {
    const soleG = ctx.createRadialGradient(fx, 49, 2, fx, 49, 23);
    soleG.addColorStop(0, 'rgba(0,0,0,0.72)');
    soleG.addColorStop(0.55, 'rgba(0,0,0,0.40)');
    soleG.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = soleG;
    ctx.beginPath();
    ctx.ellipse(fx, 49, 14, 23, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
}

const SHARED_SHADOW_TEX = makeContactShadowTex();
const SHARED_CONTACT_MAT = new THREE.MeshBasicMaterial({ map: SHARED_SHADOW_TEX, transparent: true, depthWrite: false });
const SHARED_MOUTH_MAT = new THREE.MeshStandardMaterial({
  color: 0xa45850,
  roughness: 0.36,
});
const SHARED_CUP_MAT = new THREE.MeshStandardMaterial({ color: 0x111520, emissive: 0x00d8ff, emissiveIntensity: 0.8, roughness: 0.25 });

export const CHARACTER_PRESETS = {
  jeet: {
    skin: 0xc2865e,
    hair: 0x151211,
    shirt: 0xf4f6f8,
    pants: '#1b1e24',
    shoes: 0x3b414a,
    gender: 'male',
    scale: 1.0,
  },
  riya: {
    skin: 0xd29c77,
    hair: 0x171210,
    shirt: 0x8f2939,
    pants: '#284166',
    shoes: 0xe2e4e8,
    gender: 'female',
    scale: 0.95,
  },
  police: {
    skin: 0xb9825c,
    hair: 0x22201f,
    shirt: 0xa68f63,
    pants: '#7d6b47',
    shoes: 0x161618,
    gender: 'male',
    hat: true,
    scale: 1.02,
  },
  fruit_papa: {
    skin: 0xb57f59,
    hair: 0x45413e,
    shirt: 0xc2b699,
    pants: '#35373d',
    shoes: 0x241e1a,
    gender: 'male',
    scale: 0.99,
  },
  maa: {
    skin: 0xc7926c,
    hair: 0x221d1b,
    shirt: 0x8c3b4a,
    pants: '#752e3b',
    shoes: 0x2b221e,
    gender: 'female',
    scale: 0.94,
  },
  chota_bhai: {
    skin: 0xc8936e,
    hair: 0x1a1817,
    shirt: 0x3a6180,
    pants: '#292e38',
    shoes: 0x222222,
    gender: 'male',
    scale: 0.78,
  },
  didi: {
    skin: 0xcf9b76,
    hair: 0x1a1514,
    shirt: 0x2a6f68,
    pants: '#d8d0c0',
    shoes: 0x28211f,
    gender: 'female',
    scale: 0.96,
  },
  badi_didi: {
    skin: 0xcc9772,
    hair: 0x1c1715,
    shirt: 0x6d3d7a,
    pants: '#2b2734',
    shoes: 0x26201e,
    gender: 'female',
    scale: 0.98,
  },
  student: {
    skin: 0xc08b65,
    hair: 0x1b1918,
    shirt: 0xc9d1da,
    pants: '#232b38',
    shoes: 0x1a1a1c,
    gender: 'male',
    scale: 0.98,
  },
  principal: {
    skin: 0xb88460,
    hair: 0x5c5b59,
    shirt: 0x1e2c42,
    pants: '#1a202b',
    shoes: 0x121214,
    gender: 'male',
    tie: 0x992424,
    scale: 1.03,
  },
  canteen_staff: {
    skin: 0xb6805b,
    hair: 0x262423,
    shirt: 0xf0eadc,
    pants: '#2e333a',
    shoes: 0x1c1c1e,
    gender: 'male',
    apron: 0x8f2d22,
    chefCap: true,
    scale: 0.99,
  },
  peon: {
    skin: 0xb37c57,
    hair: 0x52504e,
    shirt: 0x948766,
    pants: '#574e3b',
    shoes: 0x1c1a18,
    gender: 'male',
    scale: 0.98,
  },
  pilot: {
    skin: 0xc28a63,
    hair: 0x1e1c1b,
    shirt: 0xf4f6f8,
    pants: '#131d2d',
    shoes: 0x141518,
    gender: 'male',
    hat: true,
    tie: 0x13264a,
    scale: 1.02,
  },
  air_crew: {
    skin: 0xd09974,
    hair: 0x1b1513,
    shirt: 0x173a72,
    pants: '#17294a',
    shoes: 0x19181c,
    gender: 'female',
    scale: 0.96,
  },
  airport_agent: {
    skin: 0xc58c64,
    hair: 0x221f1d,
    shirt: 0x1e4c8a,
    pants: '#1c2432',
    shoes: 0x151518,
    gender: 'female',
    scale: 0.95,
  },
  airport_security: {
    skin: 0xb6805a,
    hair: 0x1a1817,
    shirt: 0x4b535e,
    pants: '#222831',
    shoes: 0x121316,
    gender: 'male',
    hat: true,
    scale: 1.03,
  },
  pujari: {
    skin: 0xc28a62,
    hair: 0x2b2623,
    shirt: 0xd96818,
    pants: '#f2ece0',
    shoes: 0x8a5e32,
    gender: 'male',
    aartiPlate: true,
    scale: 1.0,
  },
  bhakt_m: {
    skin: 0xbe8862,
    hair: 0x1c1a18,
    shirt: 0xe8a838,
    pants: '#f0ece3',
    shoes: 0x3b2a1e,
    gender: 'male',
    scale: 0.99,
  },
  bhakt_f: {
    skin: 0xcf9a74,
    hair: 0x191412,
    shirt: 0xc94228,
    pants: '#d98a2b',
    shoes: 0x3d241d,
    gender: 'female',
    scale: 0.95,
  },
  beggar_1: {
    skin: 0xa97652,
    hair: 0x2c2723,
    shirt: 0x6e6051,
    pants: '#3a342e',
    shoes: 0x302923,
    gender: 'male',
    scale: 0.96,
  },
  beggar_2: {
    skin: 0xb17d57,
    hair: 0x3b3530,
    shirt: 0x5c5749,
    pants: '#32302b',
    shoes: 0x2a241f,
    gender: 'male',
    scale: 0.95,
  },
  dj_pro: {
    skin: 0xc48b63,
    hair: 0x15141a,
    shirt: 0x1b1433,
    pants: '#161822',
    shoes: 0x101218,
    gender: 'male',
    headphones: true,
    sunglasses: true,
    scale: 1.03,
  },
  bartender: {
    skin: 0xb8815c,
    hair: 0x1e1a18,
    shirt: 0x17181f,
    pants: '#14151c',
    shoes: 0x101014,
    gender: 'male',
    tie: 0xb8183b,
    scale: 1.0,
  },
  bouncer: {
    skin: 0xad7854,
    hair: 0x141416,
    shirt: 0x121318,
    pants: '#101116',
    shoes: 0x0e0f12,
    gender: 'male',
    sunglasses: true,
    scale: 1.09,
  },
  club_m1: {
    skin: 0xc28a62,
    hair: 0x1a1716,
    shirt: 0x8f163b,
    pants: '#181a24',
    shoes: 0x121216,
    gender: 'male',
    sunglasses: true,
    scale: 0.99,
  },
  club_m2: {
    skin: 0xb6805a,
    hair: 0x201c1a,
    shirt: 0x164a8a,
    pants: '#191d28',
    shoes: 0x141418,
    gender: 'male',
    scale: 1.0,
  },
  club_m3: {
    skin: 0xcb946e,
    hair: 0x151314,
    shirt: 0x56237a,
    pants: '#15161e',
    shoes: 0x111216,
    gender: 'male',
    scale: 0.98,
  },
  club_f1: {
    skin: 0xd19b75,
    hair: 0x181312,
    shirt: 0xb81d78,
    pants: '#281528',
    shoes: 0x1b111a,
    gender: 'female',
    scale: 0.95,
  },
  club_f2: {
    skin: 0xc9926c,
    hair: 0x1c1614,
    shirt: 0x147a74,
    pants: '#162426',
    shoes: 0x16141a,
    gender: 'female',
    scale: 0.96,
  },
  club_f3: {
    skin: 0xd4a07a,
    hair: 0x171211,
    shirt: 0xc97b1e,
    pants: '#241815',
    shoes: 0x1c1412,
    gender: 'female',
    scale: 0.95,
  },
  lifeguard: {
    skin: 0xb97e56,
    hair: 0x161413,
    shirt: 0xdc2626,
    pants: '#b91c1c',
    shoes: 0xfacc15,
    gender: 'male',
    swimwear: true,
    lifeguardVest: true,
    sunglasses: true,
    scale: 1.04,
  },
  wp_guide: {
    skin: 0xd09974,
    hair: 0x1a1412,
    shirt: 0x0284c7,
    pants: '#0f172a',
    shoes: 0x38bdf8,
    gender: 'female',
    swimwear: true,
    sunglasses: true,
    scale: 0.96,
  },
  wp_vendor: {
    skin: 0xc18a62,
    hair: 0x1c1917,
    shirt: 0xf97316,
    pants: '#fef08a',
    shoes: 0x92400e,
    gender: 'male',
    swimwear: true,
    sunglasses: true,
    scale: 0.99,
  },
  swimmer_m1: {
    skin: 0xc28962,
    hair: 0x181514,
    shirt: 0x0284c7,
    pants: '#0ea5e9',
    shoes: 0x0284c7,
    gender: 'male',
    swimwear: true,
    bareChest: true,
    goggles: 0x38bdf8,
    scale: 1.0,
  },
  swimmer_m2: {
    skin: 0xb47b53,
    hair: 0x1d1a18,
    shirt: 0xf97316,
    pants: '#ea580c',
    shoes: 0xf97316,
    gender: 'male',
    swimwear: true,
    bareChest: true,
    sunglasses: true,
    scale: 1.02,
  },
  swimmer_m3: {
    skin: 0xcf976f,
    hair: 0x151313,
    shirt: 0x10b981,
    pants: '#059669',
    shoes: 0x10b981,
    gender: 'male',
    swimwear: true,
    goggles: 0xfacc15,
    scale: 0.98,
  },
  swimmer_m4: {
    skin: 0xc78f67,
    hair: 0x26211e,
    shirt: 0x6366f1,
    pants: '#facc15',
    shoes: 0xf59e0b,
    gender: 'male',
    swimwear: true,
    bareChest: true,
    scale: 0.85,
  },
  swimmer_f1: {
    skin: 0xd49d78,
    hair: 0x191311,
    shirt: 0xf43f5e,
    pants: '#e11d48',
    shoes: 0xf43f5e,
    gender: 'female',
    swimwear: true,
    sunglasses: true,
    scale: 0.95,
  },
  swimmer_f2: {
    skin: 0xc89069,
    hair: 0x1d1715,
    shirt: 0x06b6d4,
    pants: '#0e7490',
    shoes: 0x22d3ee,
    gender: 'female',
    swimwear: true,
    goggles: 0xf43f5e,
    scale: 0.96,
  },
  swimmer_f3: {
    skin: 0xd9a480,
    hair: 0x1b1513,
    shirt: 0xa855f7,
    pants: '#7e22ce',
    shoes: 0xc084fc,
    gender: 'female',
    swimwear: true,
    sunglasses: true,
    scale: 0.94,
  },
  swimmer_f4: {
    skin: 0xce9771,
    hair: 0x161210,
    shirt: 0xf59e0b,
    pants: '#d97706',
    shoes: 0xfbbf24,
    gender: 'female',
    swimwear: true,
    scale: 0.84,
  },
};

export class CharacterRig {
  constructor(presetKey = 'jeet', labelText = '', isLocalPlayer = false) {
    const p = CHARACTER_PRESETS[presetKey] || CHARACTER_PRESETS.jeet;
    this.preset = p;
    this.group = new THREE.Group();

    const hairSolidMat = getSolidHairCapMaterial(p.hair);
    const hairStrandMat = getHairMaterial(p.hair);
    const isClubCrowd = presetKey.startsWith('club_') || presetKey.startsWith('swimmer_');
    const isHero = true;
    const isFemale = p.gender === 'female';
    const isKid = presetKey === 'chota_bhai';
    const fullSleeves = !p.swimwear && !!(p.tie || p.aartiPlate || presetKey === 'bouncer' || presetKey === 'dj_pro' || presetKey === 'maa' || presetKey === 'badi_didi' || presetKey === 'bhakt_f');
    const rolledSleeve = presetKey === 'jeet' && !p.swimwear;
    const withKurti = isFemale && (presetKey === 'maa' || presetKey === 'didi' || presetKey === 'badi_didi' || presetKey === 'bhakt_f');
    const shoulderX = isKid ? 0.148 : isFemale ? 0.152 : 0.184;
    const hipX = isFemale ? 0.094 : 0.098;

    // Grounded Dual-Sole Contact Shadow
    const contactShadow = new THREE.Mesh(SHARED_CONTACT_GEO, SHARED_CONTACT_MAT);
    contactShadow.position.y = 0.005;
    contactShadow.userData.noSSAO = true;
    this.group.add(contactShadow);
    this.contactShadow = contactShadow;

    // 1. 11-Bone Continuous Humanoid Skeleton (Bones extend Object3D -> zero break with animations or tests!)
    this.bodyPivot = new THREE.Bone();
    this.group.add(this.bodyPivot);

    this.torso = new THREE.Bone();
    this.torso.position.set(0, 1.12, 0);
    this.bodyPivot.add(this.torso);

    this.headGroup = new THREE.Bone();
    this.headGroup.position.set(0, 0.398, 0.010);
    if (isKid) this.headGroup.scale.setScalar(1.14);
    this.torso.add(this.headGroup);

    this.leftArmPivot = new THREE.Bone();
    this.leftArmPivot.position.set(-shoulderX, 0.218, 0);
    this.torso.add(this.leftArmPivot);

    this.leftElbowPivot = new THREE.Bone();
    this.leftElbowPivot.position.set(0, -0.222, 0);
    this.leftArmPivot.add(this.leftElbowPivot);

    this.rightArmPivot = new THREE.Bone();
    this.rightArmPivot.position.set(shoulderX, 0.218, 0);
    this.torso.add(this.rightArmPivot);

    this.rightElbowPivot = new THREE.Bone();
    this.rightElbowPivot.position.set(0, -0.222, 0);
    this.rightArmPivot.add(this.rightElbowPivot);

    this.leftLegPivot = new THREE.Bone();
    this.leftLegPivot.position.set(-hipX, 0.82, 0);
    this.bodyPivot.add(this.leftLegPivot);

    this.leftKneePivot = new THREE.Bone();
    this.leftKneePivot.position.set(0, -0.375, 0);
    this.leftLegPivot.add(this.leftKneePivot);

    this.rightLegPivot = new THREE.Bone();
    this.rightLegPivot.position.set(hipX, 0.82, 0);
    this.bodyPivot.add(this.rightLegPivot);

    this.rightKneePivot = new THREE.Bone();
    this.rightKneePivot.position.set(0, -0.375, 0);
    this.rightLegPivot.add(this.rightKneePivot);

    // 2. Single Seamless Watertight Anatomical SkinnedMesh Body (Torso + Neck + Arms + Hands + Legs + Footwear!)
    const bodyGeo = getSkinnedHumanBodyGeo(isFemale, fullSleeves, withKurti, rolledSleeve);
    const bodyMat = getHumanBodyMaterial(p, presetKey);
    const bodyMesh = new THREE.SkinnedMesh(bodyGeo, bodyMat);
    const bones = [
      this.bodyPivot,
      this.torso,
      this.headGroup,
      this.leftArmPivot,
      this.leftElbowPivot,
      this.rightArmPivot,
      this.rightElbowPivot,
      this.leftLegPivot,
      this.leftKneePivot,
      this.rightLegPivot,
      this.rightKneePivot,
    ];
    this.group.updateMatrixWorld(true);
    bodyMesh.bind(new THREE.Skeleton(bones));
    bodyMesh._lastSkelFrame = -1;
    bodyMesh.onBeforeRender = (renderer) => {
      const f = renderer?.info?.render?.frame ?? -1;
      if (f === -1 || bodyMesh._lastSkelFrame !== f) {
        bodyMesh._lastSkelFrame = f;
        bodyMesh.skeleton.update();
      }
    };
    bodyMesh.onBeforeShadow = (renderer) => {
      const f = renderer?.info?.render?.frame ?? -1;
      if (f === -1 || bodyMesh._lastSkelFrame !== f) {
        bodyMesh._lastSkelFrame = f;
        bodyMesh.skeleton.update();
      }
    };
    bodyMesh.castShadow = isLocalPlayer;
    bodyMesh.receiveShadow = true;
    bodyMesh.frustumCulled = true; // Padded boundingSphere enables fast frustum culling for off-screen NPCs
    this.group.add(bodyMesh);
    this.bodySkinnedMesh = bodyMesh;
    this._isFemale = isFemale;
    this._defaultBodyGeo = bodyGeo;
    this._defaultBodyMat = bodyMat;
    this._activeF1SuitKey = null;

    // 3. High-Resolution Sculpted Head (34x26) + Cornea Eye Gloss + Ears + Layered Hair Strand Cards
    const headGeo = getSculptedHumanHeadGeo(isFemale, presetKey === 'jeet');
    const headMesh = new THREE.Mesh(headGeo, getHumanFaceMat(p, presetKey));
    headMesh.castShadow = isLocalPlayer;
    headMesh.receiveShadow = true;
    this.headGroup.add(headMesh);
    this._headMesh = headMesh;
    this.presetKey = presetKey;

    const { capGeo, strandGeo, accGeo } = getHeadHairAndEars(presetKey, p);
    const hairCapMesh = new THREE.Mesh(capGeo, hairSolidMat);
    const hairStrandMesh = new THREE.Mesh(strandGeo, hairStrandMat);
    this.headGroup.add(hairCapMesh, hairStrandMesh);
    this._headDressMeshes = [hairCapMesh, hairStrandMesh];

    if (accGeo) {
      const accMesh = new THREE.Mesh(accGeo, SHARED_ACC_MAT);
      this.headGroup.add(accMesh);
      this._headDressMeshes.push(accMesh);
    }
    if (isFemale && !p.hat) {
      for (const sx of [-1, 1]) {
        const earStud = new THREE.Mesh(SHARED_EARRING_GEO, EARRING_MAT);
        earStud.position.set(sx * 0.079, -0.020, -0.007);
        this.headGroup.add(earStud);
        this._headDressMeshes.push(earStud);
      }
    }
    if (p.headphones) {
      for (const sx of [-1, 1]) {
        const cup = new THREE.Mesh(SHARED_CUP_GEO, SHARED_CUP_MAT);
        cup.position.set(sx * 0.099, 0.010, -0.009);
        this.headGroup.add(cup);
      }
    }

    // Dynamic facial mood & speech overlays (hidden cleanly at rest so high-res UV face shines!)
    this.brows = [];
    this.mouthMesh = null;
    if (!isClubCrowd) {
      for (const sx of [-1, 1]) {
        const brow = new THREE.Mesh(SHARED_BROW_GEO, hairSolidMat);
        brow.position.set(sx * 0.030, 0.032, 0.089);
        brow.visible = false;
        this.brows.push({ mesh: brow, sx });
        this.headGroup.add(brow);
      }
      this.mouthMesh = new THREE.Mesh(SHARED_MOUTH_GEO, SHARED_MOUTH_MAT);
      this.mouthMesh.scale.set(0.88, 0.56, 0.72);
      this.mouthMesh.position.set(0, -0.044, 0.085);
      this.mouthMesh.visible = false;
      this.headGroup.add(this.mouthMesh);
    }
    this.currentMood = 'neutral';

    this._casualTorsoMeshes = [];
    if (presetKey === 'jeet' && !p.swimwear) {
      // Royal-blue neck lanyard draping smoothly into generic blank white chest ID badge (no personal text, castShadow=false)
      const lanyardGroup = new THREE.Group();
      const neckLoop = new THREE.Mesh(SHARED_LANYARD_NECK_GEO, SHARED_LANYARD_MAT);
      neckLoop.position.set(0, 0.270, 0.008);
      neckLoop.scale.set(0.96, 1.0, 0.90);
      neckLoop.rotation.x = 0.26;
      neckLoop.castShadow = false;
      lanyardGroup.add(neckLoop);

      const upAxis = new THREE.Vector3(0, 1, 0);
      const apex = new THREE.Vector3(0, 0.095, 0.143);
      for (const sx of [-1, 1]) {
        const strapTop = new THREE.Vector3(sx * 0.062, 0.246, 0.088);
        const dir = apex.clone().sub(strapTop).normalize();
        const strap = new THREE.Mesh(SHARED_LANYARD_GEO, SHARED_LANYARD_MAT);
        strap.position.copy(strapTop).add(apex).multiplyScalar(0.5);
        strap.quaternion.setFromUnitVectors(upAxis, dir);
        strap.castShadow = false;
        lanyardGroup.add(strap);
      }
      const clip = new THREE.Mesh(SHARED_LANYARD_CLIP_GEO, SHARED_STEEL_MAT);
      clip.position.set(0, 0.088, 0.144);
      clip.castShadow = false;
      const badgeBorder = new THREE.Mesh(SHARED_ID_BADGE_BORDER_GEO, SHARED_BADGE_TRIM_MAT);
      badgeBorder.position.set(0, 0.056, 0.142);
      badgeBorder.rotation.x = -0.02;
      badgeBorder.castShadow = false;
      const badgeCard = new THREE.Mesh(SHARED_ID_BADGE_GEO, SHARED_BADGE_WHITE_MAT);
      badgeCard.position.set(0, 0.056, 0.1435);
      badgeCard.rotation.x = -0.02;
      badgeCard.castShadow = false;
      lanyardGroup.add(clip, badgeBorder, badgeCard);
      this.torso.add(lanyardGroup);
      this._casualTorsoMeshes.push(lanyardGroup);

      // Left-wrist steel analog wristwatch + right-wrist orange-red kalava thread + small silver ring
      const watchGroup = new THREE.Group();
      watchGroup.position.set(0, -0.206, 0);
      const wBand = new THREE.Mesh(SHARED_WATCH_BAND_GEO, SHARED_STEEL_MAT);
      wBand.scale.set(0.95, 1.0, 1.04);
      wBand.castShadow = false;
      const wCase = new THREE.Mesh(SHARED_WATCH_CASE_GEO, SHARED_STEEL_MAT);
      wCase.position.set(-0.028, 0, 0.002);
      wCase.castShadow = false;
      const wDial = new THREE.Mesh(SHARED_WATCH_DIAL_GEO, SHARED_WATCH_DIAL_MAT);
      wDial.position.set(-0.0285, 0, 0.002);
      wDial.castShadow = false;
      watchGroup.add(wBand, wCase, wDial);
      this.leftElbowPivot.add(watchGroup);
      this._casualTorsoMeshes.push(watchGroup);

      const kalava = new THREE.Mesh(SHARED_KALAVA_GEO, SHARED_KALAVA_MAT);
      kalava.position.set(0, -0.206, 0);
      kalava.scale.set(0.95, 1.0, 1.04);
      kalava.castShadow = false;
      this.rightElbowPivot.add(kalava);
      this._casualTorsoMeshes.push(kalava);

      const ring = new THREE.Mesh(SHARED_RING_GEO, SHARED_STEEL_MAT);
      ring.position.set(0.004, -0.264, 0.007);
      ring.rotation.z = 0.14;
      ring.castShadow = false;
      this.rightElbowPivot.add(ring);
      this._casualTorsoMeshes.push(ring);
    }

    if (p.aartiPlate) {
      const aartiGroup = new THREE.Group();
      aartiGroup.position.set(0, -0.26, 0.14);
      const plate = new THREE.Mesh(SHARED_AARTI_PLATE_GEO, SHARED_AARTI_BRASS_MAT);
      const diyaBowl = new THREE.Mesh(SHARED_AARTI_DIYA_GEO, SHARED_AARTI_BRASS_MAT);
      diyaBowl.position.set(0, 0.022, 0.02);
      this.aartiFlameMat = new THREE.MeshStandardMaterial({
        color: 0xffd26a,
        emissive: 0xff8c1a,
        emissiveIntensity: 3.0,
        roughness: 0.2,
      });
      this.aartiFlame = new THREE.Mesh(SHARED_AARTI_FLAME_GEO, this.aartiFlameMat);
      this.aartiFlame.position.set(0, 0.068, 0.02);
      aartiGroup.add(plate, diyaBowl, this.aartiFlame);
      this.rightElbowPivot.add(aartiGroup);
      this.aartiGroup = aartiGroup;
    }

    const shadowMeshes = [bodyMesh, headMesh];
    this._shadowMeshes = shadowMeshes;
    this._lastShadowCast = isLocalPlayer;
    this._glbRoot = null;
    this._glbBones = null;
    this._glbShadowMeshes = [];
    this._glbLoaded = false;
    this._glbScale = 1;
    this._lastGlbFootYaw = [0, 0];
    this._glbState = presetKey === 'jeet' ? _GLB_STATE_DEFAULTS() : null;
    this.usesGlbPhysics = presetKey === 'jeet';
    this._motionCtx = null;
    this._mixamoPlayer = null;
    this._betaRigCtrl = null;
    this._mixamoForceProc = false;
    this._mixamoFootTimer = 0;
    this._mixamoFootIdx = 0;
    this._mixamoDisposed = false;
    if (presetKey === 'jeet' && this.contactShadow) {
      this.contactShadow.position.y = 0.004;
      this.contactShadow.scale.setScalar(0.86);
    }

    this.animTime = 0;
    this.gesture = null;
    this.gestureTimer = 0;
    this.isSpeaking = false;
    this.talkTime = 0;
    this.dancePhase = Math.random() * Math.PI * 2;
    this.danceStyle = Math.floor(Math.random() * 6);
    this._lastAnimState = null;
    this._pose = {
      by: 0, bz: 0, brx: 0,
      tx: 0, ty: 0, tz: 0,
      hx: 0, hy: 0, hz: 0,
      llx: 0, llz: -0.025, lkx: 0,
      rlx: 0, rlz: 0.025, rkx: 0,
      lax: 0, lay: 0, laz: -0.085, lex: -0.22,
      rax: 0, ray: 0, raz: 0.085, rex: -0.22,
    };

    if (presetKey === 'jeet' && typeof fetch !== 'undefined') {
      loadSharedMixamoAssets().catch(() => { /* fallback cleanly to GLB procedural */ });
      if (_jeetGltfTemplate) {
        this._attachJeetGlb(_jeetGltfTemplate);
      } else {
        loadJeetGltfTemplate()
          .then((tpl) => { if (!this._mixamoDisposed) this._attachJeetGlb(tpl); })
          .catch(() => { /* keep procedural jeet fallback cleanly on load error */ });
      }
    } else if (presetKey === 'riya' && typeof fetch !== 'undefined') {
      const betaCtrl = new MixamoFbxController({
        targetHeight: 1.72 / (p.scale || 0.95),
        style: 'riya',
      });
      betaCtrl.setCastShadow(this._lastShadowCast);
      betaCtrl.group.visible = false;
      this._betaRigCtrl = betaCtrl;
      this.group.add(betaCtrl.group);
      betaCtrl.load().then(() => {
        if (this._mixamoDisposed) {
          betaCtrl.dispose();
          return;
        }
        betaCtrl.setCastShadow(this._lastShadowCast);
        this._syncGlbVisibility();
      }).catch(() => { /* keep procedural Riya cleanly on load error */ });
    }

    // Toggleable Scuba Diving Gear
    this.scubaTankGroup = null;
    this.scubaMaskGroup = null;
    if (isHero) {
      this.scubaTankGroup = new THREE.Group();
      for (const sx of [-0.065, 0.065]) {
        const t = new THREE.Mesh(SHARED_SCUBA_TANK_GEO, SHARED_SCUBA_TANK_MAT);
        t.position.set(sx, 0.02, -0.17);
        this.scubaTankGroup.add(t);
      }
      const harness = new THREE.Mesh(SHARED_SCUBA_HARNESS_GEO, SHARED_SCUBA_STRAP_MAT);
      harness.position.set(0, 0.04, -0.12);
      this.scubaTankGroup.add(harness);
      this.scubaTankGroup.visible = false;
      this.torso.add(this.scubaTankGroup);

      this.scubaMaskGroup = new THREE.Group();
      const maskFrame = new THREE.Mesh(SHARED_MASK_FRAME_GEO, SHARED_MASK_FRAME_MAT);
      maskFrame.position.set(0, 0.016, 0.105);
      const maskLens = new THREE.Mesh(SHARED_MASK_LENS_GEO, SHARED_MASK_LENS_MAT);
      maskLens.position.set(0, 0.016, 0.108);
      const snorkel = new THREE.Mesh(SHARED_SNORKEL_GEO, SHARED_SCUBA_TANK_MAT);
      snorkel.position.set(0.088, 0.074, 0.045);
      this.scubaMaskGroup.add(maskFrame, maskLens, snorkel);
      this.scubaMaskGroup.visible = false;
      this.headGroup.add(this.scubaMaskGroup);
    }

    this.group.scale.setScalar(p.scale);

    // Only allocate label Sprite lazily when visible within range (cuts 128+ startup CanvasTextures!)
    this.isLocalPlayer = !!isLocalPlayer;
    this.labelText = (!isLocalPlayer && labelText) ? String(labelText) : '';
    this.labelSprite = null;
  }

  _attachJeetGlb(tpl) {
    if (!tpl || !tpl.scene || this._glbLoaded || this._mixamoDisposed) return;
    const cloned = SkeletonUtils.clone(tpl.scene);
    const { bones, shadowMeshes } = _buildGlbBoneRig(cloned);
    this._glbRoot = cloned;
    this._glbBones = bones;
    this._glbShadowMeshes = shadowMeshes;
    this._glbScale = tpl.targetScale || 1;
    this._glbLoaded = true;
    for (let i = 0; i < shadowMeshes.length; i++) {
      shadowMeshes[i].castShadow = this._lastShadowCast;
      shadowMeshes[i].receiveShadow = true;
    }
    this.group.add(cloned);
    this._syncGlbVisibility();
    this._applyGlbPose(this._pose, this._lastGlbFootYaw[0], this._lastGlbFootYaw[1]);

    if (typeof fetch !== 'undefined') {
      loadSharedMixamoAssets().then(() => {
        if (this._mixamoDisposed || !this._glbRoot || this._mixamoPlayer) return;
        // Always retarget from the untouched pristine T-pose template so prior _applyGlbPose mutations never skew rest offsets
        const pristineDst = _jeetGltfTemplate?.scene || this._glbRoot;
        const clips = retargetMixamoClipsForTarget(pristineDst, this._glbScale, true);
        if (clips && clips.size > 0) {
          this._mixamoPlayer = new MixamoClipPlayer(this._glbRoot, clips);
          this._mixamoPlayer.play('stand', 0);
          this._mixamoPlayer.update(0.001);
        }
      }).catch(() => { /* keep procedural GLB fallback */ });
    }
  }

  _syncGlbVisibility(forceProcedural = false) {
    this._mixamoForceProc = !!forceProcedural;
    const useGlb = !!(this._glbLoaded && this._glbRoot && !this._activeF1SuitKey);
    const useBeta = !!(this._betaRigCtrl && this._betaRigCtrl.loaded && !this._activeF1SuitKey && !forceProcedural);
    const hideProc = useGlb || useBeta;
    if (this._glbRoot) this._glbRoot.visible = useGlb;
    if (this._betaRigCtrl) this._betaRigCtrl.group.visible = useBeta;
    if (this.bodySkinnedMesh) this.bodySkinnedMesh.visible = !hideProc;
    if (this._headMesh) this._headMesh.visible = !hideProc;
    if (this._headDressMeshes) {
      const showProcHeadDress = !hideProc && !this._activeF1SuitKey;
      for (let i = 0; i < this._headDressMeshes.length; i++) this._headDressMeshes[i].visible = showProcHeadDress;
    }
    if (this._casualTorsoMeshes) {
      const showProcCasual = !hideProc && !this._activeF1SuitKey;
      for (let i = 0; i < this._casualTorsoMeshes.length; i++) this._casualTorsoMeshes[i].visible = showProcCasual;
    }
  }

  dispose() {
    this._mixamoDisposed = true;
    if (this._mixamoPlayer) {
      this._mixamoPlayer.dispose();
      this._mixamoPlayer = null;
    }
    if (this._betaRigCtrl) {
      this._betaRigCtrl.dispose();
      this._betaRigCtrl = null;
    }
  }

  triggerBump(localX = 0, localZ = -1, intensity = 0.6) {
    const gs = this._glbState;
    if (!gs) return;
    gs.bumpTimer = 0.28;
    gs.bumpSide = Math.max(-1, Math.min(1, localX));
    gs.bumpFwd = Math.max(-1, Math.min(1, localZ));
    gs.sPelvisY.v -= 0.45 * intensity;
    gs.sAccelPitch.v += gs.bumpFwd * 2.4 * intensity;
    gs.sClavL.v -= 1.6 * intensity;
    gs.sClavR.v += 1.6 * intensity;
  }

  _resetGlbSprings() {
    const gs = this._glbState;
    if (!gs) return;
    gs.sPelvisY.x = 0; gs.sPelvisY.v = 0;
    gs.sAccelPitch.x = 0; gs.sAccelPitch.v = 0;
    gs.sTurnBank.x = 0; gs.sTurnBank.v = 0;
    gs.sClavL.x = -0.06; gs.sClavL.v = 0;
    gs.sClavR.x = 0.06; gs.sClavR.v = 0;
    gs.sHeadPitch.x = 0; gs.sHeadPitch.v = 0;
    gs.sHeadYaw.x = 0; gs.sHeadYaw.v = 0;
    gs.sIkDrop.x = 0; gs.sIkDrop.v = 0;
    gs.sIkHipL.x = 0; gs.sIkHipL.v = 0;
    gs.sIkKneeL.x = 0; gs.sIkKneeL.v = 0;
    gs.sIkHipR.x = 0; gs.sIkHipR.v = 0;
    gs.sIkKneeR.x = 0; gs.sIkKneeR.v = 0;
    gs.landTimer = 0;
    gs.takeoffTimer = 0;
    gs.stopRecoverTimer = 0;
    gs.bumpTimer = 0;
  }

  _applyGlbPose(p, lly = 0, rly = 0, state = 'idle', dt = 0.016, speed = 0) {
    const b = this._glbBones;
    const gs = this._glbState;
    if (!b || !gs || !this._glbRoot || !this._glbRoot.visible) return;
    const pose = p || this._pose;
    const mc = this._motionCtx;

    const safeDt = Math.min(0.05, Math.max(0, dt || 0));
    const t = this.talkTime || 0;
    const invS = this._glbScale > 0 ? 1 / this._glbScale : 1;

    // Velocity-driven gait cycle (zero moonwalking/ice-skating)
    const horizSpeed = mc ? Math.max(0, mc.horizSpeed || 0) : (state === 'run' ? Math.max(6.5, speed || 7.8) : state === 'walk' ? Math.max(1.2, speed || 4.8) : 0);
    if (state === 'walk' || state === 'run') {
      const strideLen = state === 'run' ? 2.55 : 1.55;
      const effSpd = Math.max(0.4, horizSpeed);
      gs.stridePhase += (effSpd / strideLen) * Math.PI * 2 * safeDt;
      const curHalf = Math.floor((gs.stridePhase + 0.15) / Math.PI);
      if (curHalf !== gs.lastHalfStep && safeDt > 0) {
        gs.lastHalfStep = curHalf;
        const plantedFoot = (curHalf % 2 === 0) ? 0 : 1;
        // Inject crisp footstrike shock into vertical pelvis spring
        gs.sPelvisY.v -= state === 'run' ? 0.52 : 0.24;
        if (mc?.onFootPlant) mc.onFootPlant(plantedFoot, state === 'run', horizSpeed);
      }
    } else if (mc?.stopStepActive && horizSpeed > 0.4) {
      gs.stridePhase += (horizSpeed / 1.6) * Math.PI * 2 * safeDt;
    }

    if (gs.prevState !== state) {
      if (state === 'jump') {
        gs.takeoffTimer = 0.085;
        gs.landTimer = 0;
      } else if (gs.prevState === 'jump' && (state === 'idle' || state === 'walk' || state === 'run' || state === 'land')) {
        const dropNorm = mc?.dropImpact ?? 0.45;
        gs.landImpact = Math.max(0.20, Math.min(1.0, dropNorm));
        gs.landTimer = 0.18 + gs.landImpact * 0.16;
        gs.sPelvisY.v -= 1.2 + gs.landImpact * 1.9;
      } else if ((gs.prevState === 'run' || gs.prevState === 'walk') && state === 'idle') {
        gs.stopRecoverTimer = gs.prevState === 'run' ? 0.26 : 0.14;
      }
      gs.prevState = state;
    }
    if (gs.takeoffTimer > 0) gs.takeoffTimer = Math.max(0, gs.takeoffTimer - safeDt);
    if (gs.landTimer > 0) gs.landTimer = Math.max(0, gs.landTimer - safeDt);
    if (gs.stopRecoverTimer > 0) gs.stopRecoverTimer = Math.max(0, gs.stopRecoverTimer - safeDt);
    if (gs.bumpTimer > 0) gs.bumpTimer = Math.max(0, gs.bumpTimer - safeDt);

    const curYaw = this.group.rotation.y || 0;
    let rawTurnRate = 0;
    if (gs.hasPrevYaw && safeDt > 0.0005) {
      let dyaw = curYaw - gs.prevYaw;
      if (dyaw > Math.PI) dyaw -= Math.PI * 2;
      if (dyaw < -Math.PI) dyaw += Math.PI * 2;
      rawTurnRate = Math.max(-6, Math.min(6, dyaw / safeDt));
    }
    gs.prevYaw = curYaw;
    gs.hasPrevYaw = true;

    const speedBankScale = Math.min(1.25, Math.max(0.25, horizSpeed / 6.5));
    const targetBank = (state === 'run' || state === 'walk')
      ? Math.max(-0.24, Math.min(0.24, -rawTurnRate * 0.042 * speedBankScale))
      : 0;
    _stepSpring(gs.sTurnBank, targetBank, 12, safeDt);
    gs.turnBank = gs.sTurnBank.x;

    // Acceleration / braking CoM lean + pivot inertia
    const accelLeanTarget = mc
      ? Math.max(-0.14, Math.min(0.18, (mc.accelFwd || 0) * 0.012))
      : 0;
    _stepSpring(gs.sAccelPitch, accelLeanTarget, 11, safeDt);

    let tHipsY = pose?.by || 0, tHipsX = 0, tHipsZ = pose?.bz || 0;
    let tHipsRx = pose?.brx || 0, tHipsRy = 0, tHipsRz = 0;
    let tSpineRx = this.torso ? this.torso.rotation.x : (pose?.tx || 0);
    let tSpineRy = this.torso ? this.torso.rotation.y : (pose?.ty || 0);
    let tSpineRz = this.torso ? this.torso.rotation.z : (pose?.tz || 0);
    let tHeadRx = this.headGroup ? this.headGroup.rotation.x : (pose?.hx || 0);
    let tHeadRy = this.headGroup ? this.headGroup.rotation.y : (pose?.hy || 0);
    let tHeadRz = this.headGroup ? this.headGroup.rotation.z : (pose?.hz || 0);
    let tShL = -0.06, tShR = 0.06;
    let tLax = pose?.lax || 0, tLay = pose?.lay || 0, tLaz = pose?.laz || 0, tLex = pose?.lex ?? -0.30;
    let tRax = pose?.rax || 0, tRay = pose?.ray || 0, tRaz = pose?.raz || 0, tRex = pose?.rex ?? -0.30;
    let tCurlL = 0.30, tCurlR = 0.30;
    let tLlx = pose?.llx || 0, tLly = lly || 0, tLlz = pose?.llz || 0, tLkx = pose?.lkx || 0, tLfx = 0, tLtx = 0;
    let tRlx = pose?.rlx || 0, tRly = rly || 0, tRlz = pose?.rlz || 0, tRkx = pose?.rkx || 0, tRfx = 0, tRtx = 0;

    const kdProgress = mc?.knockdownProgress ?? 0; // > 0 when knocked down (0..1.55)
    if (state === 'knockdown' || state === 'getup' || kdProgress > 0) {
      // Ragdoll-lite tumble -> damped slide -> smooth get-up recovery
      const pT = state === 'getup' ? Math.max(0.72, kdProgress || 1.0) : (kdProgress || 0.35);
      if (pT < 0.72) {
        const k = Math.min(1, pT / 0.28);
        const flail = Math.sin(pT * 14.0) * Math.exp(-pT * 1.8);
        tHipsY = -0.80 * k;
        tHipsRx = -1.42 * k;
        tHipsRz = (mc?.kdSide || 0.35) * 0.45 * k;
        tSpineRx = -0.24 * k + flail * 0.14;
        tHeadRx = 0.34 * k;
        tLlx = -0.35 * k + flail * 0.25; tLkx = 0.55 * k;
        tRlx = -0.18 * k - flail * 0.20; tRkx = 0.35 * k;
        tLax = -1.15 * k + flail * 0.35; tLaz = -0.45 * k; tLex = -0.55;
        tRax = -0.95 * k - flail * 0.30; tRaz = 0.45 * k; tRex = -0.65;
        tCurlL = 0.18; tCurlR = 0.18;
      } else {
        // Get-up recovery transition back to upright standing
        const u = Math.max(0, Math.min(1, (pT - 0.72) / 0.83));
        const ease = u * u * (3 - 2 * u);
        tHipsY = -0.78 * (1 - ease);
        tHipsRx = -1.42 * Math.max(0, 1 - ease * 1.8) + Math.sin(ease * Math.PI) * 0.38;
        tSpineRx = -0.24 * (1 - ease) + Math.sin(ease * Math.PI) * 0.32;
        tLlx = -0.75 * Math.sin(ease * Math.PI);
        tLkx = 1.15 * Math.sin(ease * Math.PI);
        tRlx = -0.32 * (1 - ease);
        tRkx = 0.55 * Math.sin(ease * Math.PI);
        tLax = -0.95 * (1 - ease) - Math.sin(ease * Math.PI) * 0.55;
        tRax = -0.90 * (1 - ease) - Math.sin(ease * Math.PI) * 0.55;
        tLex = -0.65 * (1 - ease * 0.55);
        tRex = -0.65 * (1 - ease * 0.55);
        tCurlL = 0.32; tCurlR = 0.32;
      }
    } else if (state === 'idle' && !this.gesture && !this.isSpeaking) {
      const breath = Math.sin(t * 1.85);
      const shift = Math.sin(t * 1.36);
      const softLeft = Math.max(0, shift);
      const softRight = Math.max(0, -shift);
      tHipsX = shift * 0.014;
      tHipsY = breath * 0.002 - 0.004;
      tHipsRz = -shift * 0.032;
      tHipsRy = shift * 0.024;
      tSpineRx = 0.015 + breath * 0.016;
      tSpineRz = shift * 0.024;
      tSpineRy = -shift * 0.022;
      tShL = -0.06 + breath * 0.018 + softLeft * 0.014;
      tShR = 0.06 - breath * 0.018 - softRight * 0.014;
      tLax = -0.04 + breath * 0.018;
      tRax = -0.04 - breath * 0.018;
      tLaz = 0.038;
      tRaz = -0.038;
      tLex = -0.30 + breath * 0.022;
      tRex = -0.32 - breath * 0.022;
      tCurlL = 0.28 + breath * 0.02;
      tCurlR = 0.30 - breath * 0.02;
      tLly = 0.10;
      tRly = -0.10;
      tLlz = -0.018 - softLeft * 0.012;
      tRlz = 0.018 + softRight * 0.012;
      tLkx = 0.055 + softLeft * 0.055;
      tRkx = 0.055 + softRight * 0.055;
      tLlx = -softLeft * 0.025;
      tRlx = -softRight * 0.025;
      tHeadRx = breath * 0.016;
      tHeadRy = Math.sin(t * 0.45) * 0.085;
      // Forward/backward slope posture alignment
      const slPitch = mc?.slopePitch || 0;
      tSpineRx += slPitch;
      tHeadRx -= slPitch * 0.45;
    } else if (state === 'walk') {
      const ph = gs.stridePhase;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      const spdScale = Math.max(0.35, Math.min(1.15, horizSpeed / 4.8));
      const amp = (0.30 + 0.26 * spdScale);
      tHipsY = -0.010 + Math.cos(ph * 2) * 0.015 * spdScale;
      tHipsX = -c * 0.018 * spdScale;
      tHipsRz = c * 0.038 * spdScale + gs.turnBank * 0.38;
      tHipsRy = -s * 0.088 * spdScale;
      tSpineRx = 0.045 * spdScale + gs.sAccelPitch.x * 0.65 + (mc?.slopePitch || 0);
      tSpineRy = s * 0.135 * spdScale;
      tSpineRz = -c * 0.028 * spdScale + gs.turnBank * 0.65;
      tShL = -0.06 - s * 0.035 * spdScale;
      tShR = 0.06 + s * 0.035 * spdScale;
      tLlx = s * amp;
      tRlx = -s * amp;
      tLly = 0.07;
      tRly = -0.07;
      tLlz = -0.015;
      tRlz = 0.015;
      tLkx = s < 0 ? Math.max(0.08, -s * 0.80 * spdScale) : 0.05 + s * 0.08;
      tRkx = s > 0 ? Math.max(0.08, s * 0.80 * spdScale) : 0.05 - s * 0.08;
      tLfx = s > 0.15 ? -0.22 * s * spdScale : (s < -0.15 ? 0.32 * (-s) * spdScale : 0);
      tLtx = s < -0.15 ? -0.44 * (-s) * spdScale : (s > 0.2 ? 0.12 * s * spdScale : 0);
      tRfx = -s > 0.15 ? -0.22 * (-s) * spdScale : (-s < -0.15 ? 0.32 * s * spdScale : 0);
      tRtx = -s < -0.15 ? -0.44 * s * spdScale : (-s > 0.2 ? 0.12 * (-s) * spdScale : 0);
      tLax = -s * amp * 0.78;
      tRax = s * amp * 0.78;
      tLaz = 0.032;
      tRaz = -0.032;
      tLex = -0.26 - Math.max(0, -s) * 0.44 * spdScale;
      tRex = -0.26 - Math.max(0, s) * 0.44 * spdScale;
      tCurlL = 0.32;
      tCurlR = 0.32;
    } else if (state === 'run') {
      const ph = gs.stridePhase;
      const s = Math.sin(ph);
      const c = Math.cos(ph);
      const lKick = Math.max(0, -s);
      const rKick = Math.max(0, s);
      const spdScale = Math.max(0.70, Math.min(1.18, horizSpeed / 9.0));
      const amp = Math.min(1.06, 0.78 + 0.24 * spdScale);
      tHipsY = Math.abs(c) * 0.052 - 0.022;
      tHipsX = -c * 0.016;
      tHipsRz = c * 0.044 + gs.turnBank * 0.48;
      tHipsRy = -s * 0.125;
      tSpineRx = 0.21 + gs.sAccelPitch.x * 0.80 + (mc?.slopePitch || 0) * 0.85;
      tSpineRy = s * 0.215;
      tSpineRz = -c * 0.036 + gs.turnBank * 0.82;
      tShL = -0.07 - s * 0.05;
      tShR = 0.07 + s * 0.05;
      tLlx = s * amp;
      tRlx = -s * amp;
      tLkx = 0.16 + Math.pow(lKick, 0.85) * 1.48;
      tRkx = 0.16 + Math.pow(rKick, 0.85) * 1.48;
      tLfx = s > 0 ? -0.18 * s : 0.36 * (-s);
      tLtx = s < -0.1 ? -0.52 * (-s) : 0;
      tRfx = -s > 0 ? -0.18 * (-s) : 0.36 * s;
      tRtx = -s < -0.1 ? -0.52 * s : 0;
      tLax = -s * amp * 0.94;
      tRax = s * amp * 0.94;
      tLay = -s * 0.20;
      tRay = -s * 0.20;
      tLaz = -0.035;
      tRaz = 0.035;
      tLex = -1.44 - rKick * 0.36;
      tRex = -1.44 - lKick * 0.36;
      tCurlL = 0.56;
      tCurlR = 0.56;
    } else if (state === 'jump') {
      const vy = mc ? (mc.vy ?? speed) : (Number.isFinite(speed) ? speed : 0);
      if (gs.takeoffTimer > 0) {
        tHipsY = -0.09;
        tSpineRx = 0.20;
        tLlx = -0.40; tRlx = -0.38;
        tLkx = 0.66; tRkx = 0.60;
        tLax = 0.28; tRax = 0.25;
        tLex = -0.48; tRex = -0.46;
      } else if (vy < -1.2) {
        const fallScale = Math.min(1.0, Math.abs(vy) / 14);
        tHipsY = 0.02;
        tSpineRx = 0.12 + fallScale * 0.14;
        tLlx = -0.44 - fallScale * 0.14; tRlx = -0.22 - fallScale * 0.10;
        tLkx = 0.86 + fallScale * 0.22; tRkx = 0.42 + fallScale * 0.20;
        tLax = -0.72 - fallScale * 0.24; tRax = -0.52 - fallScale * 0.24;
        tLaz = -0.28 - fallScale * 0.24; tRaz = 0.28 + fallScale * 0.24;
        tLex = -0.52; tRex = -0.46;
      } else {
        tHipsY = 0.05;
        tSpineRx = -0.04;
        tLlx = -0.80; tRlx = 0.24;
        tLkx = 1.22; tRkx = 0.36;
        tLax = -1.04; tRax = -0.72;
        tLaz = -0.18; tRaz = 0.18;
        tLex = -0.82; tRex = -0.54;
      }
      tCurlL = 0.26;
      tCurlR = 0.26;
    } else if (state === 'ride_bike') {
      // Motorcycle straddle posture tuned to bike saddle (y=0.875, z=-0.28), tank half-width (±0.195),
      // footpegs (±0.174, 0.36, 0.02), and handlebar grips (±0.30, 1.05, 0.45)
      const vib = Math.sin(t * 2.2) * 0.006;
      tHipsY = -0.60;
      tHipsZ = -0.08;
      tHipsRx = 0.08;
      tSpineRx = 0.36 + vib;
      tHeadRx = -0.16;
      tHeadRy = Math.sin(t * 0.45) * 0.05;
      tShL = -0.03;
      tShR = 0.03;
      tLlx = -1.08;
      tRlx = -1.08;
      tLlz = 0.35;
      tRlz = -0.35;
      tLly = 0.10;
      tRly = -0.10;
      tLkx = 1.36;
      tRkx = 1.36;
      tLfx = -0.22;
      tRfx = -0.22;
      tLax = -1.26;
      tRax = -1.26;
      tLaz = 0.04;
      tRaz = -0.04;
      tLex = -0.22;
      tRex = -0.22;
      tCurlL = 0.88;
      tCurlR = 0.88;
    } else if (state === 'pedal') {
      // Bicycle straddle posture tuned to saddle (y=0.945, z=-0.24), pedals (±0.12, 0.36, -0.04), grips (±0.245, 0.98, 0.42)
      const cyc = Math.sin(this.animTime);
      tHipsY = -0.48;
      tHipsZ = -0.04;
      tHipsRx = 0.08;
      tSpineRx = 0.36;
      tHeadRx = -0.16;
      tShL = -0.03;
      tShR = 0.03;
      tLlx = -0.92 + cyc * 0.32;
      tRlx = -0.92 - cyc * 0.32;
      tLlz = 0.20;
      tRlz = -0.20;
      tLly = 0.06;
      tRly = -0.06;
      tLkx = 1.24 + Math.max(0, -cyc) * 0.24;
      tRkx = 1.24 + Math.max(0, cyc) * 0.24;
      tLfx = -0.22;
      tRfx = -0.22;
      tLax = -1.22;
      tRax = -1.22;
      tLaz = 0.02;
      tRaz = -0.02;
      tLex = -0.22;
      tRex = -0.22;
      tCurlL = 0.85;
      tCurlR = 0.85;
    } else if (state === 'sit' || state === 'drive_f1' || state === 'drive_auto' || state === 'drive_truck' || state === 'coaster_ride' || state === 'tube_relax') {
      tCurlL = 0.65;
      tCurlR = 0.65;
      tLly = 0.06;
      tRly = -0.06;
    } else {
      tLaz = 0.02;
      tRaz = -0.02;
      tCurlL = 0.32;
      tCurlR = 0.32;
    }

    // Scaled landing cushion crouch & plant-and-brake stop step
    if (gs.landTimer > 0 && kdProgress <= 0 && state !== 'jump' && state !== 'sit' && state !== 'ride_bike') {
      const dur = 0.18 + gs.landImpact * 0.16;
      const kLand = Math.sin((gs.landTimer / dur) * Math.PI) * (0.65 + gs.landImpact * 0.95);
      tHipsY -= kLand * 0.095;
      tSpineRx += kLand * 0.22;
      tHeadRx -= kLand * 0.12;
      tLkx += kLand * 0.56;
      tRkx += kLand * 0.52;
      tLlx -= kLand * 0.32;
      tRlx -= kLand * 0.30;
      tLax -= kLand * 0.20;
      tRax -= kLand * 0.20;
    } else if (gs.stopRecoverTimer > 0 && state === 'idle' && kdProgress <= 0) {
      const kStop = gs.stopRecoverTimer / 0.26;
      tSpineRx += kStop * 0.10;
      tHipsY -= kStop * 0.028;
      tLlx -= kStop * 0.18;
      tRlx += kStop * 0.14;
      tLkx += kStop * 0.22;
    }

    // Light wall/car brush recoil
    if (gs.bumpTimer > 0 && kdProgress <= 0) {
      const kb = Math.sin((gs.bumpTimer / 0.28) * Math.PI);
      tSpineRz += gs.bumpSide * kb * 0.16;
      tSpineRx -= gs.bumpFwd * kb * 0.12;
      tShL -= kb * 0.06;
      tShR += kb * 0.06;
    }

    // Vertical pelvis shock absorption spring & clavicle lag springs
    const springPelvis = _stepSpring(gs.sPelvisY, tHipsY, 16, safeDt);
    const clavL = _stepSpring(gs.sClavL, tShL, 14, safeDt);
    const clavR = _stepSpring(gs.sClavR, tShR, 14, safeDt);

    // Vestibular head stabilization (counteract torso pitch/yaw bounce) + clamped look-at (±35° yaw, ±20° pitch)
    const lookYawTarget = mc ? Math.max(-0.61, Math.min(0.61, mc.lookYaw || 0)) : 0;
    const lookPitchTarget = mc ? Math.max(-0.35, Math.min(0.35, mc.lookPitch || 0)) : 0;
    const stableHeadPitch = (tHeadRx - tSpineRx * 0.72) + lookPitchTarget;
    const stableHeadYaw = (tHeadRy - tSpineRy * 0.45) + lookYawTarget;
    const springHeadPitch = _stepSpring(gs.sHeadPitch, Math.max(-0.48, Math.min(0.48, stableHeadPitch)), 10, safeDt);
    const springHeadYaw = _stepSpring(gs.sHeadYaw, Math.max(-0.72, Math.min(0.72, stableHeadYaw)), 10, safeDt);

    // Analytical 2-bone Foot IK on slopes/kerbs/stairs (only when grounded upright)
    let ikDropTarget = 0, ikHipLTarget = 0, ikKneeLTarget = 0, ikHipRTarget = 0, ikKneeRTarget = 0;
    if (mc && mc.onGround && kdProgress <= 0 && state !== 'jump' && state !== 'sit' && state !== 'ride_bike' && state !== 'drive_f1') {
      const ikWeight = Math.max(0.28, Math.min(1.0, 1.0 - Math.max(0, horizSpeed - 4.8) / 8.0));
      const dL = Math.max(-0.28, Math.min(0.28, mc.footDeltaL || 0));
      const dR = Math.max(-0.28, Math.min(0.28, mc.footDeltaR || 0));
      const minD = Math.min(dL, dR);
      ikDropTarget = Math.min(0, minD) * ikWeight;
      const liftL = Math.max(0, dL - minD);
      const liftR = Math.max(0, dR - minD);
      const solL = _solveLegIK2Bone(liftL);
      const solR = _solveLegIK2Bone(liftR);
      ikHipLTarget = solL.hipAdd * ikWeight;
      ikKneeLTarget = solL.kneeAdd * ikWeight;
      ikHipRTarget = solR.hipAdd * ikWeight;
      ikKneeRTarget = solR.kneeAdd * ikWeight;
    }
    const ikDrop = _stepSpring(gs.sIkDrop, ikDropTarget, 18, safeDt);
    const ikHipL = _stepSpring(gs.sIkHipL, ikHipLTarget, 18, safeDt);
    const ikKneeL = _stepSpring(gs.sIkKneeL, ikKneeLTarget, 18, safeDt);
    const ikHipR = _stepSpring(gs.sIkHipR, ikHipRTarget, 18, safeDt);
    const ikKneeR = _stepSpring(gs.sIkKneeR, ikKneeRTarget, 18, safeDt);

    const immediate = state === 'sit' || state === 'ride_bike' || state === 'pedal' || state === 'drive_f1' || state === 'drive_auto' || state === 'drive_truck' || state === 'coaster_ride' || state === 'swim' || state === 'dive';
    const blendAlpha = (safeDt <= 0 || immediate) ? 1 : 1 - Math.exp(-13.5 * safeDt);
    const L = THREE.MathUtils.lerp;
    gs.hipsY = springPelvis + ikDrop;
    gs.hipsX = L(gs.hipsX, tHipsX, blendAlpha);
    gs.hipsZ = L(gs.hipsZ, tHipsZ, blendAlpha);
    gs.hipsRx = L(gs.hipsRx, tHipsRx, blendAlpha);
    gs.hipsRy = L(gs.hipsRy, tHipsRy, blendAlpha);
    gs.hipsRz = L(gs.hipsRz, tHipsRz, blendAlpha);
    gs.spineRx = L(gs.spineRx, tSpineRx, blendAlpha);
    gs.spineRy = L(gs.spineRy, tSpineRy, blendAlpha);
    gs.spineRz = L(gs.spineRz, tSpineRz, blendAlpha);
    gs.headRx = kdProgress > 0 ? L(gs.headRx, tHeadRx, blendAlpha) : springHeadPitch;
    gs.headRy = kdProgress > 0 ? L(gs.headRy, tHeadRy, blendAlpha) : springHeadYaw;
    gs.headRz = L(gs.headRz, tHeadRz, blendAlpha);
    gs.shL = clavL;
    gs.shR = clavR;
    gs.lax = L(gs.lax, tLax, blendAlpha);
    gs.lay = L(gs.lay, tLay, blendAlpha);
    gs.laz = L(gs.laz, tLaz, blendAlpha);
    gs.lex = L(gs.lex, tLex, blendAlpha);
    gs.rax = L(gs.rax, tRax, blendAlpha);
    gs.ray = L(gs.ray, tRay, blendAlpha);
    gs.raz = L(gs.raz, tRaz, blendAlpha);
    gs.rex = L(gs.rex, tRex, blendAlpha);
    gs.curlL = L(gs.curlL, tCurlL, blendAlpha);
    gs.curlR = L(gs.curlR, tCurlR, blendAlpha);
    gs.llx = L(gs.llx, tLlx, blendAlpha) + ikHipL;
    gs.lly = L(gs.lly, tLly, blendAlpha);
    gs.llz = L(gs.llz, tLlz, blendAlpha);
    gs.lkx = L(gs.lkx, tLkx, blendAlpha) + ikKneeL;
    gs.lfx = L(gs.lfx, tLfx, blendAlpha) - (ikHipL + ikKneeL) * 0.45;
    gs.ltx = L(gs.ltx, tLtx, blendAlpha);
    gs.rlx = L(gs.rlx, tRlx, blendAlpha) + ikHipR;
    gs.rly = L(gs.rly, tRly, blendAlpha);
    gs.rlz = L(gs.rlz, tRlz, blendAlpha);
    gs.rkx = L(gs.rkx, tRkx, blendAlpha) + ikKneeR;
    gs.rfx = L(gs.rfx, tRfx, blendAlpha) - (ikHipR + ikKneeR) * 0.45;
    gs.rtx = L(gs.rtx, tRtx, blendAlpha);

    if (b.Hips) {
      b.Hips.bone.position.set(
        b.Hips.restPos.x + gs.hipsX * invS,
        b.Hips.restPos.y + gs.hipsY * invS,
        b.Hips.restPos.z + gs.hipsZ * invS
      );
      _setGlbBoneCharRot(b.Hips, gs.hipsRx, gs.hipsRy, gs.hipsRz);
    }

    _setGlbBoneCharRot(b.Spine, gs.spineRx * 0.36, gs.spineRy * 0.34, gs.spineRz * 0.34);
    _setGlbBoneCharRot(b.Spine1, gs.spineRx * 0.34, gs.spineRy * 0.36, gs.spineRz * 0.36);
    _setGlbBoneCharRot(b.Spine2, gs.spineRx * 0.30, gs.spineRy * 0.30, gs.spineRz * 0.30);

    _setGlbBoneCharRot(b.Neck, gs.headRx * 0.35, gs.headRy * 0.35, gs.headRz * 0.35);
    _setGlbBoneCharRot(b.Head, gs.headRx * 0.65, gs.headRy * 0.65, gs.headRz * 0.65);

    _setGlbBoneCharRot(b.LeftShoulder, 0, 0, gs.shL);
    _setGlbBoneCharRot(b.RightShoulder, 0, 0, gs.shR);

    _setGlbArmCharRot(b.LeftArm, -1.40, gs.lax, gs.lay, gs.laz);
    _setGlbBoneCharRot(b.LeftForeArm, 0, gs.lex, 0);
    _setGlbBoneCharRot(b.LeftHand, 0, -0.14, 0.04);
    _applyGlbFingerCurl(b, 'Left', -1, gs.curlL);

    _setGlbArmCharRot(b.RightArm, 1.40, gs.rax, gs.ray, gs.raz);
    _setGlbBoneCharRot(b.RightForeArm, 0, -gs.rex, 0);
    _setGlbBoneCharRot(b.RightHand, 0, 0.14, -0.04);
    _applyGlbFingerCurl(b, 'Right', 1, gs.curlR);

    _setGlbBoneCharRot(b.LeftUpLeg, gs.llx, gs.lly, gs.llz);
    _setGlbBoneCharRot(b.LeftLeg, gs.lkx, 0, 0);
    _setGlbBoneCharRot(b.LeftFoot, gs.lfx, 0, 0);
    _setGlbBoneCharRot(b.LeftToeBase, gs.ltx, 0, 0);

    _setGlbBoneCharRot(b.RightUpLeg, gs.rlx, gs.rly, gs.rlz);
    _setGlbBoneCharRot(b.RightLeg, gs.rkx, 0, 0);
    _setGlbBoneCharRot(b.RightFoot, gs.rfx, 0, 0);
    _setGlbBoneCharRot(b.RightToeBase, gs.rtx, 0, 0);
  }

  setCastShadow(enabled) {
    const flag = !!enabled;
    if (this._lastShadowCast === flag) return;
    this._lastShadowCast = flag;
    for (let i = 0; i < this._shadowMeshes.length; i++) {
      this._shadowMeshes[i].castShadow = flag;
    }
    if (this._glbShadowMeshes) {
      for (let i = 0; i < this._glbShadowMeshes.length; i++) {
        this._glbShadowMeshes[i].castShadow = flag;
      }
    }
    if (this._betaRigCtrl) {
      this._betaRigCtrl.setCastShadow(flag);
    }
  }

  setScubaGear(active) {
    if (this.scubaTankGroup) this.scubaTankGroup.visible = !!active;
    if (this.scubaMaskGroup) this.scubaMaskGroup.visible = !!active;
  }

  setF1Suit(liveryKey = null) {
    const key = liveryKey && F1_SUIT_PALETTES[liveryKey] ? liveryKey : null;
    if (this._activeF1SuitKey === key) return;
    this._activeF1SuitKey = key;

    if (!key) {
      if (this.bodySkinnedMesh) {
        if (this._defaultBodyGeo) this.bodySkinnedMesh.geometry = this._defaultBodyGeo;
        if (this._defaultBodyMat) this.bodySkinnedMesh.material = this._defaultBodyMat;
      }
      if (this.f1HelmetGroup) this.f1HelmetGroup.visible = false;
      if (this.f1HansGroup) this.f1HansGroup.visible = false;
      this._resetGlbSprings();
      this._syncGlbVisibility();
      if (this._glbLoaded) this._applyGlbPose(this._pose, this._lastGlbFootYaw[0], this._lastGlbFootYaw[1]);
      return;
    }

    const cfg = F1_SUIT_PALETTES[key];
    const tm = getF1HelmetTeamMats(cfg);
    if (this.bodySkinnedMesh) {
      this.bodySkinnedMesh.geometry = getSkinnedHumanBodyGeo(this._isFemale, true, false);
      this.bodySkinnedMesh.material = getF1SuitBodyMaterial(cfg);
    }
    this._syncGlbVisibility();
    if (!this.f1HelmetGroup) {
      const hg = new THREE.Group();
      const shell = new THREE.Mesh(SHARED_F1_HELMET_GEO, tm.shellMat);
      shell.position.set(0, 0.015, -0.005);
      const spoiler = new THREE.Mesh(SHARED_F1_SPOILER_GEO, SHARED_F1_CARBON_MAT);
      spoiler.position.set(0, 0.052, -0.108);
      spoiler.rotation.x = 0.28;
      const visor = new THREE.Mesh(SHARED_F1_VISOR_GEO, tm.visorMat);
      visor.position.set(0, 0.018, 0.026);
      hg.add(shell, spoiler, visor);
      this.f1HelmetShellMesh = shell;
      this.f1HelmetVisorMesh = visor;
      this.f1HelmetGroup = hg;
      this.headGroup.add(hg);
    } else {
      if (this.f1HelmetShellMesh) this.f1HelmetShellMesh.material = tm.shellMat;
      if (this.f1HelmetVisorMesh) this.f1HelmetVisorMesh.material = tm.visorMat;
    }
    this.f1HelmetGroup.visible = true;

    if (!this.f1HansGroup) {
      const hans = new THREE.Group();
      const collar = new THREE.Mesh(SHARED_F1_HANS_COLLAR_GEO, SHARED_F1_NOMEX_MAT);
      collar.position.set(0, 0.278, 0.005);
      hans.add(collar);
      this.f1HansStrapMeshes = [];
      for (const sx of [-1, 1]) {
        const strap = new THREE.Mesh(SHARED_F1_HANS_STRAP_GEO, tm.strapMat);
        strap.position.set(sx * 0.082, 0.215, 0.055);
        strap.rotation.x = 0.48;
        hans.add(strap);
        this.f1HansStrapMeshes.push(strap);
      }
      this.f1HansGroup = hans;
      this.torso.add(hans);
    } else if (this.f1HansStrapMeshes) {
      for (let i = 0; i < this.f1HansStrapMeshes.length; i++) this.f1HansStrapMeshes[i].material = tm.strapMat;
    }
    this.f1HansGroup.visible = true;
  }

  setSpeaking(active) {
    this.isSpeaking = !!active;
    if (!this.isSpeaking) this.setMood(this.currentMood);
  }

  setLabelVisible(visible) {
    if (this.isLocalPlayer || !this.labelText) {
      if (this.labelSprite) this.labelSprite.visible = false;
      return;
    }
    if (!visible) {
      if (this.labelSprite) this.labelSprite.visible = false;
      return;
    }
    if (!this.labelSprite) {
      const sprite = createLabelSprite(this.labelText, this);
      sprite.position.set(0, 2.02, 0);
      this.group.add(sprite);
      this.labelSprite = sprite;
    }
    this.labelSprite.visible = true;
  }

  setLabelText(text) {
    if (this.isLocalPlayer) return;
    const wasVisible = Boolean(this.labelSprite && this.labelSprite.visible);
    if (this.labelSprite) {
      const oldEntry = LABEL_MAT_CACHE.get(this.labelText);
      if (oldEntry) oldEntry.rigs.delete(this);
      this.group.remove(this.labelSprite);
      this.labelSprite = null;
    }
    this.labelText = text ? String(text) : '';
    if (this.labelText && wasVisible) {
      this.setLabelVisible(true);
    }
  }

  triggerGesture(gesture = 'explain', duration = 2.8) {
    this.gesture = gesture;
    this.gestureTimer = duration;
  }

  setMood(mood = 'neutral') {
    this.currentMood = mood;
    const showDynamicBrows = mood === 'angry' || mood === 'sad' || mood === 'happy' || mood === 'proud';
    for (const b of this.brows || []) {
      b.mesh.visible = showDynamicBrows;
      if (mood === 'angry') {
        b.mesh.rotation.z = -b.sx * 0.35;
        b.mesh.position.y = 0.027;
      } else if (mood === 'sad') {
        b.mesh.rotation.z = b.sx * 0.28;
        b.mesh.position.y = 0.030;
      } else if (mood === 'happy' || mood === 'proud') {
        b.mesh.rotation.z = 0;
        b.mesh.position.y = 0.037;
      } else {
        b.mesh.rotation.z = 0;
        b.mesh.position.y = 0.032;
      }
    }
    if (this.mouthMesh) {
      this.mouthMesh.visible = this.isSpeaking || mood !== 'neutral';
      if (mood === 'happy' || mood === 'proud') {
        this.mouthMesh.scale.set(1.22, 1.05, 0.9);
        this.mouthMesh.position.y = -0.042;
      } else if (mood === 'angry') {
        this.mouthMesh.scale.set(0.85, 0.88, 0.85);
        this.mouthMesh.position.y = -0.047;
      } else if (mood === 'sad') {
        this.mouthMesh.scale.set(0.82, 0.70, 0.82);
        this.mouthMesh.position.y = -0.048;
      } else {
        this.mouthMesh.scale.set(1, 0.74, 0.84);
        this.mouthMesh.position.y = -0.044;
      }
    }
  }

  animate(state, dt, speed = 0) {
    // Synchronize walk/run stride phase with actual ground velocity (prevents foot sliding for player & NPCs)
    const clampedDt = Math.min(0.05, Math.max(0, dt || 0));
    if (state === 'walk') {
      const effSpd = Math.max(0.45, Number.isFinite(speed) ? speed : 1.5);
      this.animTime += (effSpd / 1.55) * Math.PI * 2 * clampedDt;
    } else if (state === 'run') {
      const effSpd = Math.max(2.6, Number.isFinite(speed) ? speed : 6.8);
      this.animTime += (effSpd / 2.45) * Math.PI * 2 * clampedDt;
    } else {
      const rate = (state === 'pedal' || state === 'swim') ? 9 : 6.4;
      this.animTime += clampedDt * rate;
    }
    this.talkTime += dt;
    const t = this.talkTime;

    if (this.gestureTimer > 0) {
      this.gestureTimer = Math.max(0, this.gestureTimer - dt);
      if (this.gestureTimer <= 0) this.gesture = null;
    }

    // Check whether state requires crisp biomechanical damping vs immediate posture transition
    const immediateStates = state === 'swim' || state === 'dive' || state === 'tread' || state === 'tube_relax' || state === 'lounger_sunbathe' || state === 'slide_ride' || state === 'sit' || state === 'drive_f1' || state === 'drive_auto' || state === 'drive_truck' || state === 'ride_bike' || state === 'pedal' || state === 'coaster_ride' || state === 'beg' || state === 'hug' || state === 'kiss' || state === 'namaste' || state === 'aarti' || state === 'dj_mix' || state === 'bartender_pour';
    const prevImmediate = this._lastAnimState === 'swim' || this._lastAnimState === 'dive' || this._lastAnimState === 'tread' || this._lastAnimState === 'tube_relax' || this._lastAnimState === 'lounger_sunbathe' || this._lastAnimState === 'slide_ride' || this._lastAnimState === 'sit' || this._lastAnimState === 'drive_f1' || this._lastAnimState === 'drive_auto' || this._lastAnimState === 'drive_truck' || this._lastAnimState === 'ride_bike' || this._lastAnimState === 'pedal' || this._lastAnimState === 'coaster_ride' || this._lastAnimState === 'beg';
    const hardSnap = this._lastAnimState === null || dt <= 0 || immediateStates || prevImmediate || !!this.gesture || this.isSpeaking;
    const damp = hardSnap ? 1 : 1 - Math.exp(-14.5 * Math.min(0.1, dt));
    this._lastAnimState = state;

    let by = 0, bz = 0, brx = 0;
    let tx = 0, ty = 0, tz = 0;
    let hx = 0, hy = 0, hz = 0;
    let llx = 0, lly = 0, llz = -0.025, lkx = 0;
    let rlx = 0, rly = 0, rlz = 0.025, rkx = 0;
    let lax = 0, lay = 0, laz = -0.085, lex = -0.22;
    let rax = 0, ray = 0, raz = 0.085, rex = -0.22;

    if (state === 'walk' || state === 'run') {
      const isRun = state === 'run';
      const slopeP = this.slopePitch || 0;
      const amp = isRun
        ? Math.min(1.06, 0.72 + (speed || 6.8) * 0.028)
        : Math.min(0.60, 0.24 + (speed || 2.0) * 0.075);
      const s = Math.sin(this.animTime);
      const c = Math.cos(this.animTime);
      if (isRun) {
        // Motion-capture inspired sprint/run biomechanics: high knee drive, late-recovery heel kick, cross-chest arm pump, steady forward gaze
        const lKick = Math.max(0, -s);
        const rKick = Math.max(0, s);
        const lFollow = Math.max(0, -c);
        const rFollow = Math.max(0, c);
        llx = s * amp;
        rlx = -s * amp;
        llz = -0.03;
        rlz = 0.03;
        lkx = 0.14 + Math.pow(lKick, 0.85) * 1.44 + lFollow * 0.24;
        rkx = 0.14 + Math.pow(rKick, 0.85) * 1.44 + rFollow * 0.24;
        const armAmp = amp * 0.94;
        lax = -s * armAmp;
        rax = s * armAmp;
        lay = -s * 0.22;
        ray = -s * 0.22;
        lex = -1.32 - rKick * 0.56;
        rex = -1.32 - lKick * 0.56;
        laz = -0.15;
        raz = 0.15;
        tx = 0.22 + Math.min(0.08, Math.max(0, speed - 6) * 0.012) + slopeP * 0.75;
        ty = s * 0.19;
        tz = c * 0.048;
        hy = -s * 0.12;
        hx = -tx * 0.85;
        by = Math.abs(c) * 0.058 - 0.026;
      } else {
        llx = s * amp;
        rlx = -s * amp;
        llz = -0.025;
        rlz = 0.025;
        lkx = s < 0 ? Math.max(0.08, -s * 0.70) : 0.06 + s * 0.08;
        rkx = s > 0 ? Math.max(0.08, s * 0.70) : 0.06 - s * 0.08;
        const armAmp = amp * 0.72;
        lax = -s * armAmp;
        rax = s * armAmp;
        lex = -0.28 - Math.max(0, -s) * 0.36;
        rex = -0.28 - Math.max(0, s) * 0.36;
        laz = -0.085;
        raz = 0.085;
        tx = 0.045 + slopeP;
        ty = s * 0.09;
        tz = c * 0.028;
        hy = -s * 0.045;
        hx = -tx * 0.35;
        by = 0.026 * Math.abs(c) - 0.010;
      }
    } else if (state === 'jump') {
      const vy = Number.isFinite(speed) ? speed : 0;
      if (vy > 1.8) {
        // Ascending takeoff drive
        by = 0.05;
        tx = -0.05;
        llx = -0.84;
        rlx = 0.26;
        lkx = 1.24;
        rkx = 0.38;
        lax = -1.08;
        rax = -0.78;
        lex = -0.82;
        rex = -0.58;
        laz = -0.24;
        raz = 0.24;
      } else if (vy < -1.8) {
        // Descending landing preparation
        by = 0.02;
        tx = 0.16;
        hx = 0.10;
        llx = -0.48;
        rlx = -0.26;
        lkx = 0.94;
        rkx = 0.48;
        lax = -0.74;
        rax = -0.48;
        lex = -0.52;
        rex = -0.42;
        laz = -0.34;
        raz = 0.34;
      } else {
        // Athletic mid-air apex poise
        by = 0.06;
        tx = 0.10;
        llx = -0.72;
        rlx = -0.32;
        lkx = 1.12;
        rkx = 0.60;
        lax = -0.92;
        rax = -0.54;
        lex = -0.68;
        rex = -0.46;
        laz = -0.26;
        raz = 0.26;
      }
    } else if (state === 'land') {
      by = -0.14;
      tx = 0.24;
      hx = -0.10;
      llx = -0.48;
      rlx = -0.44;
      lkx = 0.64;
      rkx = 0.60;
      lax = -0.32;
      rax = -0.36;
      lex = -0.56;
      rex = -0.52;
      laz = -0.20;
      raz = 0.20;
    } else if (state === 'crouch') {
      by = -0.32;
      tx = 0.32;
      hx = -0.14;
      llx = -0.65;
      rlx = -0.52;
      lkx = 0.96;
      rkx = 0.84;
      lax = -0.36;
      rax = -0.34;
      lex = -0.72;
      rex = -0.68;
      laz = -0.10;
      raz = 0.10;
    } else if (state === 'drive_f1') {
      // Formula 1 monocoque cockpit posture: reclined low pelvis & horizontal legs hidden cleanly inside nose tub
      by = -0.49;
      tx = -0.22;
      llx = -1.62;
      rlx = -1.62;
      llz = -0.045;
      rlz = 0.045;
      lkx = 0.08;
      rkx = 0.08;
      lax = -0.96;
      rax = -0.96;
      laz = -0.06;
      raz = 0.06;
      lex = -0.42;
      rex = -0.42;
      hx = 0.12;
      hy = Math.sin(t * 0.45) * 0.04;
    } else if (state === 'sit') {
      // Natural relaxed seated human posture: slight outward knee splay, soft torso lean, casual lap arms
      by = -0.44;
      tx = -0.07 + Math.sin(t * 1.6) * 0.012;
      llx = -1.50;
      rlx = -1.50;
      llz = -0.065;
      rlz = 0.065;
      lkx = 1.46;
      rkx = 1.46;
      lax = -0.24;
      rax = -0.20;
      lex = -1.04;
      rex = -0.94;
      laz = -0.06;
      raz = 0.06;
      hy = Math.sin(t * 0.45) * 0.09;
      hx = 0.03 + Math.sin(t * 1.1) * 0.02;
    } else if (state === 'drive_auto') {
      // Auto Rickshaw upright seated posture: feet together on floorboard, hands forward holding Bajaj handlebar
      by = -0.44;
      tx = 0.08 + Math.sin(t * 2.4) * 0.014;
      llx = -1.42;
      rlx = -1.42;
      llz = -0.06;
      rlz = 0.06;
      lkx = 1.44;
      rkx = 1.44;
      lax = -0.96;
      rax = -0.96;
      laz = -0.10;
      raz = 0.10;
      lex = -0.34;
      rex = -0.34;
      hx = -0.04;
      hy = Math.sin(t * 0.45) * 0.06;
    } else if (state === 'drive_truck') {
      // High-cab highway truck seated posture: hands gripping large tilted truck steering wheel
      by = -0.44;
      tx = -0.03 + Math.sin(t * 1.8) * 0.012;
      llx = -1.46;
      rlx = -1.46;
      llz = -0.08;
      rlz = 0.08;
      lkx = 1.46;
      rkx = 1.46;
      lax = -0.84;
      rax = -0.84;
      laz = -0.14;
      raz = 0.14;
      lex = -0.58;
      rex = -0.58;
      hx = 0.02 + Math.sin(t * 1.1) * 0.015;
      hy = Math.sin(t * 0.45) * 0.08;
    } else if (state === 'ride_bike') {
      // Natural motorcycle straddle posture: hips seated squarely on leather saddle, knees splayed outside tank, hands on bars!
      by = -0.34;
      tx = 0.22 + Math.sin(t * 2.2) * 0.012;
      llx = -0.78;
      rlx = -0.78;
      llz = -0.28;
      rlz = 0.28;
      lkx = 1.18;
      rkx = 1.18;
      lax = -0.88;
      rax = -0.88;
      lex = -0.42;
      rex = -0.42;
      laz = -0.14;
      raz = 0.14;
      hx = -0.14;
      hy = Math.sin(t * 0.45) * 0.06;
    } else if (state === 'pedal') {
      by = -0.30;
      tx = 0.26;
      const p = Math.sin(this.animTime);
      llx = -0.72 + p * 0.34;
      rlx = -0.72 - p * 0.34;
      llz = -0.19;
      rlz = 0.19;
      lkx = 1.02 + Math.max(0, -p) * 0.22;
      rkx = 1.02 + Math.max(0, p) * 0.22;
      lax = -0.86;
      rax = -0.86;
      lex = -0.36;
      rex = -0.36;
      laz = -0.11;
      raz = 0.11;
      hx = -0.16;
    } else if (state === 'hug') {
      lax = -1.25;
      rax = -1.25;
      laz = 0.35;
      raz = -0.35;
      lex = -0.45;
      rex = -0.45;
      tx = 0.08;
    } else if (state === 'kiss') {
      lax = -1.05;
      rax = -1.05;
      laz = 0.25;
      raz = -0.25;
      lex = -0.52;
      rex = -0.52;
      hx = -0.18;
      tx = 0.12;
    } else if (state === 'swim' || state === 'dive') {
      const kick = Math.sin(this.animTime * 1.35);
      const stroke = Math.sin(this.animTime * 0.72);
      const recL = Math.max(0, Math.cos(this.animTime * 0.72));
      const recR = Math.max(0, -Math.cos(this.animTime * 0.72));
      by = state === 'dive' ? 0.96 : 0.94 + Math.sin(t * 2.2) * 0.025;
      brx = state === 'dive' ? Math.PI * 0.50 : Math.PI * 0.44;
      tz = state === 'swim' ? Math.cos(this.animTime * 0.72) * 0.16 : 0;
      hx = state === 'dive' ? -0.35 : -0.62;
      llx = kick * 0.52;
      rlx = -kick * 0.52;
      lkx = Math.max(0.06, -kick * 0.34);
      rkx = Math.max(0.06, kick * 0.34);
      lax = -2.25 + stroke * 1.10;
      rax = -2.25 - stroke * 1.10;
      lex = -0.20 - recL * 0.65;
      rex = -0.20 - recR * 0.65;
      laz = -0.26;
      raz = 0.26;
    } else if (state === 'tread') {
      // Natural upright treading-water posture: sculling figure-8 arms & underwater flutter kick
      const scull = Math.sin(t * 3.6 + this.dancePhase);
      const kick = Math.sin(t * 5.0 + this.dancePhase);
      by = Math.sin(t * 2.4 + this.dancePhase) * 0.04;
      tx = 0.10 + Math.sin(t * 1.8) * 0.03;
      hx = -0.08 + Math.sin(t * 1.3 + this.dancePhase) * 0.04;
      hy = Math.sin(t * 0.65 + this.dancePhase) * 0.20;
      llx = -0.24 + kick * 0.34;
      rlx = -0.24 - kick * 0.34;
      lkx = 0.46 + Math.max(0, -kick) * 0.44;
      rkx = 0.46 + Math.max(0, kick) * 0.44;
      llz = -0.10;
      rlz = 0.10;
      lax = -0.78 + scull * 0.28;
      rax = -0.78 - scull * 0.28;
      laz = -0.46 - Math.cos(t * 3.6 + this.dancePhase) * 0.24;
      raz = 0.46 + Math.cos(t * 3.6 + this.dancePhase) * 0.24;
      lex = -0.72 + Math.abs(scull) * 0.24;
      rex = -0.72 + Math.abs(scull) * 0.24;
    } else if (state === 'tube_relax') {
      // Relaxed reclining posture seated inside an inflatable Lazy River float tube with gentle ankle kick!
      const bob = Math.sin(t * 2.1 + this.dancePhase);
      by = -0.34 + bob * 0.015;
      bz = 0.04;
      brx = -0.32;
      tx = -0.18 + Math.sin(t * 1.4) * 0.02;
      hx = 0.26 + Math.sin(t * 0.9) * 0.03;
      hy = Math.sin(t * 0.52 + this.dancePhase) * 0.28;
      llx = -1.32 + Math.sin(t * 2.8 + this.dancePhase) * 0.06;
      rlx = -1.24 - Math.sin(t * 2.8 + this.dancePhase) * 0.06;
      llz = -0.16;
      rlz = 0.16;
      lkx = 0.95;
      rkx = 0.85;
      lax = -0.28;
      rax = -0.24;
      laz = -0.62;
      raz = 0.62;
      lex = -0.58;
      rex = -0.54;
    } else if (state === 'slide_ride') {
      // Aerodynamic water-slide seated recline: arms crossed over chest / elbows tucked, heels raised together!
      by = -0.38;
      bz = 0.18;
      brx = -0.68;
      tx = -0.14;
      hx = 0.34;
      llx = -0.92;
      rlx = -0.92;
      llz = -0.05;
      rlz = 0.05;
      lkx = 0.18;
      rkx = 0.18;
      lax = -0.78;
      rax = -0.78;
      laz = 0.36;
      raz = -0.36;
      lex = -1.42;
      rex = -1.42;
    } else if (state === 'coaster_ride') {
      // Thrill ride / 360 roller coaster seating: firmly seated with arms thrown up cheering!
      const cheer = Math.sin(t * 5.2 + this.dancePhase);
      by = -0.44;
      tx = -0.08 + cheer * 0.04;
      llx = -1.48;
      rlx = -1.48;
      llz = -0.07;
      rlz = 0.07;
      lkx = 1.44;
      rkx = 1.44;
      lax = -2.62 + cheer * 0.24;
      rax = -2.62 - cheer * 0.24;
      laz = -0.32;
      raz = 0.32;
      lex = -0.35;
      rex = -0.35;
      hx = -0.12 + cheer * 0.06;
      hy = Math.sin(t * 1.4 + this.dancePhase) * 0.18;
    } else if (state === 'lounger_sunbathe') {
      // Precision-aligned flush lie-down posture on slatted 24-deg pool sun lounger mattress & headrest pillow!
      const breath = Math.sin(t * 1.5 + this.dancePhase);
      by = -0.21;
      bz = 0.52;
      brx = -1.16;
      tx = -0.06 + breath * 0.014;
      hx = 0.28 + breath * 0.015;
      hy = Math.sin(t * 0.35 + this.dancePhase) * 0.16;
      llx = -0.40;
      rlx = -0.38;
      llz = -0.06;
      rlz = 0.06;
      lkx = 0.16;
      rkx = 0.22;
      lax = -2.35;
      rax = -2.35;
      laz = -0.28;
      raz = 0.28;
      lex = -1.52;
      rex = -1.52;
    } else if (state === 'hold_hands') {
      rax = -0.5;
      raz = 0.28;
      lax = 0.02;
      laz = -0.08;
    } else if (state === 'aarti') {
      tx = 0.05;
      ty = Math.sin(t * 2.1) * 0.08;
      rax = -1.02 + Math.sin(t * 2.8) * 0.22;
      ray = -0.15;
      raz = -0.22 + Math.cos(t * 2.8) * 0.20;
      rex = -0.68;
      lax = -0.92;
      lay = 0.24;
      laz = 0.34;
      lex = -0.95;
      hx = 0.08 + Math.sin(t * 2.0) * 0.04;
      if (this.aartiFlame) {
        this.aartiFlame.scale.setScalar(0.88 + Math.sin(t * 14.0) * 0.14);
      }
    } else if (state === 'namaste') {
      tx = 0.08;
      lax = -1.12; lay = 0.25; laz = 0.54;
      rax = -1.12; ray = -0.25; raz = -0.54;
      lex = -1.28; rex = -1.28;
      hx = 0.18 + Math.sin(t * 1.4) * 0.04;
    } else if (state === 'beg') {
      by = -0.66;
      tx = 0.14 + Math.sin(t * 1.8) * 0.04;
      llx = -1.42; lly = 0.45; llz = -0.42;
      rlx = -1.42; rly = -0.45; rlz = 0.42;
      lkx = 1.95; rkx = 1.95;
      lax = -0.55; laz = -0.16; lex = -0.85;
      rax = -1.05 + Math.sin(t * 3.1) * 0.16;
      raz = 0.14;
      rex = -0.42 + Math.sin(t * 3.1) * 0.10;
      hx = -0.14 + Math.sin(t * 2.2) * 0.07;
      hy = Math.sin(t * 0.9) * 0.18;
    } else if (state === 'dance') {
      const bt = (t + this.dancePhase) * (128 / 60 * Math.PI);
      const halfBt = bt * 0.5;
      const quarterBt = bt * 0.25;
      const bounce = Math.abs(Math.sin(bt));
      const style = ((this.danceStyle || 0) % 6 + 6) % 6;

      if (style === 0) {
        const hop = Math.pow(bounce, 1.3);
        const legKick = Math.max(0, Math.sin(halfBt));
        const rLegKick = Math.max(0, -Math.sin(halfBt));
        by = -0.04 + hop * 0.095;
        llx = -legKick * 0.42; llz = -0.08;
        rlx = -rLegKick * 0.42; rlz = 0.08;
        lkx = 0.22 + legKick * 0.62;
        rkx = 0.22 + rLegKick * 0.62;
        tx = 0.06; ty = Math.sin(halfBt) * 0.16; tz = Math.sin(bt * 2) * 0.09;
        hx = Math.sin(bt) * 0.12; hy = Math.sin(halfBt) * 0.18; hz = Math.sin(bt * 2) * 0.08;
        lax = -2.05 + Math.sin(bt) * 0.34; laz = -0.48 - Math.cos(halfBt) * 0.18;
        rax = -2.05 + Math.sin(bt) * 0.34; raz = 0.48 + Math.cos(halfBt) * 0.18;
        lex = -1.35 + Math.sin(bt) * 0.28;
        rex = -1.35 + Math.sin(bt) * 0.28;
      } else if (style === 1) {
        const subPhrase = Math.floor((t + this.dancePhase * 0.5) / 3.8) % 2;
        by = -0.05 + bounce * 0.075;
        llx = Math.sin(halfBt) * 0.22;
        rlx = -Math.sin(halfBt) * 0.22;
        lkx = 0.18 + bounce * 0.32;
        rkx = 0.18 + bounce * 0.32;
        tx = 0.04 + Math.sin(bt) * 0.06; ty = Math.cos(quarterBt) * 0.18; tz = Math.sin(halfBt) * 0.07;
        hx = Math.sin(bt) * 0.15; hy = Math.sin(halfBt) * 0.14;
        if (subPhrase === 0) {
          lax = -2.45 + Math.sin(bt) * 0.26; laz = -0.26 - Math.cos(halfBt) * 0.18;
          rax = -2.45 - Math.sin(bt) * 0.26; raz = 0.26 + Math.cos(halfBt) * 0.18;
          lex = -0.45; rex = -0.45;
        } else {
          rax = -2.55 + Math.sin(bt) * 0.3; raz = 0.22; rex = -0.35;
          lax = -1.15 + Math.cos(bt) * 0.42; laz = -0.34; lex = -1.25;
        }
      } else if (style === 2) {
        const hip = Math.sin(halfBt);
        by = -0.04 + bounce * 0.045;
        llx = Math.sin(halfBt) * 0.16; llz = -Math.max(0, hip) * 0.12;
        rlx = -Math.sin(halfBt) * 0.16; rlz = Math.max(0, -hip) * 0.12;
        lkx = 0.24 + (1 - bounce) * 0.18;
        rkx = 0.24 + bounce * 0.18;
        tx = 0.05; ty = hip * 0.24; tz = -hip * 0.14;
        hx = Math.sin(bt) * 0.07; hy = -hip * 0.18; hz = hip * 0.10;
        lax = -0.62 + Math.cos(halfBt) * 0.25; lay = 0.25; laz = -0.42; lex = -1.32;
        rax = -1.72 + Math.sin(bt) * 0.32; ray = -0.2; raz = 0.34 + Math.cos(halfBt) * 0.24;
        rex = -0.78 + Math.sin(halfBt) * 0.25;
      } else if (style === 3) {
        const lean = Math.sin(halfBt);
        by = -0.07 + bounce * 0.065;
        llx = -0.18 + Math.sin(halfBt) * 0.24; llz = -0.14;
        rlx = -0.18 - Math.sin(halfBt) * 0.24; rlz = 0.14;
        lkx = 0.36 + bounce * 0.26;
        rkx = 0.36 + bounce * 0.26;
        tx = 0.14 + Math.sin(bt) * 0.09; ty = lean * 0.26; tz = lean * 0.10;
        hx = -0.08 + Math.sin(bt) * 0.18; hy = lean * 0.15;
        lax = -1.05 + lean * 0.55; lay = 0.35 * lean; laz = -0.32;
        rax = -1.05 - lean * 0.55; ray = 0.35 * lean; raz = 0.32;
        lex = -1.15 - Math.cos(bt) * 0.28;
        rex = -1.15 + Math.cos(bt) * 0.28;
      } else if (style === 4) {
        const step = Math.sin(bt);
        const side = Math.cos(halfBt);
        by = -0.045 + Math.abs(Math.cos(bt)) * 0.06;
        llx = step * 0.36; llz = -Math.max(0, side) * 0.22;
        rlx = -step * 0.36; rlz = Math.max(0, -side) * 0.22;
        lkx = Math.max(0.08, -step * 0.52);
        rkx = Math.max(0.08, step * 0.52);
        tx = 0.08; ty = side * 0.22; tz = -side * 0.06;
        hx = Math.sin(bt) * 0.10; hy = -side * 0.14;
        lax = -0.82 - step * 0.38; laz = -0.22; lex = -1.42;
        rax = -0.82 + step * 0.38; raz = 0.22; rex = -1.42;
      } else {
        by = -0.025 + bounce * 0.032;
        llx = Math.sin(halfBt) * 0.12;
        rlx = -Math.sin(halfBt) * 0.12;
        lkx = 0.14 + bounce * 0.14;
        rkx = 0.14 + bounce * 0.14;
        tx = 0.03; ty = Math.sin(halfBt) * 0.16; tz = Math.cos(halfBt) * 0.08;
        hx = Math.sin(bt) * 0.14; hy = Math.sin(halfBt) * 0.16; hz = Math.sin(quarterBt) * 0.06;
        lax = -0.88; laz = -0.18; lex = -1.35;
        rax = -1.35 + Math.sin(bt) * 0.28; raz = 0.28 + Math.cos(halfBt) * 0.18;
        rex = -0.85 + Math.sin(halfBt) * 0.22;
      }
    } else if (state === 'dj_mix') {
      const bt = t * (128 / 60 * Math.PI);
      by = Math.abs(Math.sin(bt)) * 0.03;
      tx = 0.1;
      hx = Math.sin(bt) * 0.15; hy = Math.sin(bt * 0.5) * 0.18;
      lax = -1.45; laz = -0.18; lex = -1.55;
      rax = -0.98 + Math.sin(bt * 0.8) * 0.18; raz = 0.18 + Math.cos(bt * 1.4) * 0.22;
      rex = -0.78;
    } else if (state === 'bartender_pour') {
      tx = 0.04;
      lax = -0.72; laz = -0.16; lex = -0.88;
      rax = -0.95 + Math.sin(t * 5.2) * 0.24; raz = 0.14;
      rex = -1.05 + Math.cos(t * 5.2) * 0.22;
      hy = Math.sin(t * 0.7) * 0.22;
    } else {
      // Natural human breathing + gentle asymmetric weight-shift idle (soles flush on y=0, arms clear of hips!)
      const breath = Math.sin(t * 1.85);
      const sway = Math.sin(t * 0.65);
      by = breath * 0.003 - 0.002;
      tx = 0.015 + breath * 0.014;
      tz = sway * 0.014;
      llz = -0.022 - Math.max(0, sway) * 0.012;
      rlz = 0.022 + Math.max(0, -sway) * 0.012;
      lkx = 0.03 + Math.max(0, sway) * 0.04;
      rkx = 0.03 + Math.max(0, -sway) * 0.04;
      lax = 0.02 + breath * 0.022;
      rax = 0.02 - breath * 0.022;
      lex = -0.18 + breath * 0.025;
      rex = -0.17 - breath * 0.025;
      laz = -0.072;
      raz = 0.072;
      hx = breath * 0.022;
      hy = Math.sin(t * 0.48) * 0.065;
    }

    // Smoothly damp joint targets toward target pose (preserves realistic muscle inertia!)
    const p = this._pose;
    const L = THREE.MathUtils.lerp;
    p.by = L(p.by, by, damp); p.bz = L(p.bz || 0, bz, damp); p.brx = L(p.brx, brx, damp);
    p.tx = L(p.tx, tx, damp); p.ty = L(p.ty, ty, damp); p.tz = L(p.tz, tz, damp);
    p.hx = L(p.hx, hx, damp); p.hy = L(p.hy, hy, damp); p.hz = L(p.hz, hz, damp);
    p.llx = L(p.llx, llx, damp); p.llz = L(p.llz, llz, damp); p.lkx = L(p.lkx, lkx, damp);
    p.rlx = L(p.rlx, rlx, damp); p.rlz = L(p.rlz, rlz, damp); p.rkx = L(p.rkx, rkx, damp);
    p.lax = L(p.lax, lax, damp); p.lay = L(p.lay, lay, damp); p.laz = L(p.laz, laz, damp); p.lex = L(p.lex, lex, damp);
    p.rax = L(p.rax, rax, damp); p.ray = L(p.ray, ray, damp); p.raz = L(p.raz, raz, damp); p.rex = L(p.rex, rex, damp);

    this.bodyPivot.position.set(0, p.by, p.bz);
    this.bodyPivot.rotation.x = p.brx;
    if (this.contactShadow) {
      const airLift = Math.max(0, p.by);
      const shadowScale = Math.max(0.45, 1.0 - airLift * 1.15);
      this.contactShadow.visible = Math.abs(p.brx) < 0.7;
      this.contactShadow.scale.setScalar(shadowScale);
    }
    this.torso.rotation.set(p.tx, p.ty, p.tz);
    this.leftLegPivot.rotation.set(p.llx, lly, p.llz);
    this.rightLegPivot.rotation.set(p.rlx, rly, p.rlz);
    this.leftKneePivot.rotation.x = p.lkx;
    this.rightKneePivot.rotation.x = p.rkx;
    this.leftArmPivot.rotation.set(p.lax, p.lay, p.laz);
    this.rightArmPivot.rotation.set(p.rax, p.ray, p.raz);
    this.leftElbowPivot.rotation.x = p.lex;
    this.rightElbowPivot.rotation.x = p.rex;
    this.headGroup.rotation.set(p.hx, p.hy, p.hz);

    // Apply Realistic Human Body Language Overlays when standing/chatting/sitting
    const inMotion = state === 'walk' || state === 'run' || state === 'jump' || state === 'land' || state === 'swim' || state === 'dive' || state === 'tread' || state === 'tube_relax' || state === 'lounger_sunbathe' || state === 'slide_ride' || state === 'pedal' || state === 'hug' || state === 'kiss' || state === 'beg' || state === 'aarti' || state === 'namaste' || state === 'dance' || state === 'dj_mix' || state === 'bartender_pour';
    if (!inMotion && (this.gesture || this.isSpeaking)) {
      const g = this.gesture || (this.isSpeaking ? 'explain' : null);
      if (g === 'namaste') {
        this.leftArmPivot.rotation.set(-1.15, 0.28, 0.54);
        this.rightArmPivot.rotation.set(-1.15, -0.28, -0.54);
        this.leftElbowPivot.rotation.x = -1.28;
        this.rightElbowPivot.rotation.x = -1.28;
        this.torso.rotation.x = 0.09;
        this.headGroup.rotation.x = 0.22 + Math.sin(t * 2.4) * 0.04;
      } else if (g === 'wave') {
        this.rightArmPivot.rotation.set(0.28, 0, -2.35 + Math.sin(t * 6.5) * 0.24);
        this.rightElbowPivot.rotation.x = -0.46;
        this.leftArmPivot.rotation.set(0.04, 0, -0.06);
        this.headGroup.rotation.z = 0.08;
        this.headGroup.rotation.x = -0.04;
      } else if (g === 'nod_listen') {
        this.leftArmPivot.rotation.set(-0.22, 0, 0.14);
        this.rightArmPivot.rotation.set(-0.36, 0, 0.10);
        this.torso.rotation.x = 0.06;
        this.headGroup.rotation.x = Math.max(0, Math.sin(t * 4.5)) * 0.20;
      } else if (g === 'welcome') {
        this.leftArmPivot.rotation.set(-0.92, 0, 0.42 + Math.sin(t * 2.8) * 0.08);
        this.rightArmPivot.rotation.set(-0.92, 0, -0.42 - Math.sin(t * 2.8) * 0.08);
        this.torso.rotation.x = 0.06;
        this.headGroup.rotation.x = 0.08;
      } else if (g === 'salute') {
        this.rightArmPivot.rotation.set(-1.95, 0, 0.42);
        this.leftArmPivot.rotation.set(0.04, 0, 0.08);
        this.headGroup.rotation.x = -0.06;
      } else if (g === 'proud' || g === 'cheer') {
        this.rightArmPivot.rotation.set(-1.68 + Math.sin(t * 5.2) * 0.18, 0, -0.35);
        this.leftArmPivot.rotation.set(-0.42, 0, 0.18);
        this.torso.rotation.x = -0.04;
        this.headGroup.rotation.x = -0.06 + Math.sin(t * 3.5) * 0.05;
      } else if (g === 'angry') {
        this.rightArmPivot.rotation.set(-1.22 + Math.sin(t * 9.5) * 0.24, 0, -0.14);
        this.leftArmPivot.rotation.set(-0.25, 0, 0.34);
        this.torso.rotation.x = 0.12;
        this.headGroup.rotation.y = Math.sin(t * 7.0) * 0.11;
      } else if (g === 'sad' || g === 'empathy') {
        this.torso.rotation.x = 0.09;
        this.headGroup.rotation.x = 0.20;
        this.headGroup.rotation.z = 0.08;
        this.rightArmPivot.rotation.set(-0.62, 0, 0.30);
        this.leftArmPivot.rotation.set(-0.18, 0, 0.12);
      } else {
        this.leftArmPivot.rotation.set(-0.75 + Math.sin(t * 3.3) * 0.28, 0, 0.24 + Math.cos(t * 2.5) * 0.12);
        this.rightArmPivot.rotation.set(-0.80 - Math.sin(t * 3.3) * 0.28, 0, -0.24 - Math.sin(t * 2.5) * 0.12);
        this.headGroup.rotation.y = Math.sin(t * 2.0) * 0.11;
        this.headGroup.rotation.x = Math.sin(t * 3.6) * 0.07;
      }
    } else if (this.currentMood === 'sad' && state === 'idle') {
      this.headGroup.rotation.x = 0.14;
      this.torso.rotation.x = 0.05;
    } else if (this.currentMood === 'angry' && state === 'idle') {
      this.headGroup.rotation.x = -0.05;
      this.leftArmPivot.rotation.z = 0.22;
      this.rightArmPivot.rotation.z = -0.22;
    }

    // Natural Lip-Sync Mouth Movement during SpeechSynthesis
    if (this.mouthMesh) {
      if (this.isSpeaking) {
        this.mouthMesh.visible = true;
        const open = 0.95 + Math.abs(Math.sin(t * 14.5) * Math.cos(t * 6.2)) * 1.9;
        this.mouthMesh.scale.set(0.95 + Math.sin(t * 10) * 0.14, open, 0.9);
        this.headGroup.rotation.x += Math.sin(t * 5.8) * 0.04;
      } else {
        this.mouthMesh.visible = this.currentMood !== 'neutral';
      }
    }

    this._lastGlbFootYaw[0] = lly;
    this._lastGlbFootYaw[1] = rly;

    const isMixamoState =
      state === 'idle' || state === 'stand' || state === 'land' ||
      state === 'walk' || state === 'run' || state === 'jump';
    const speakingOverlay = (state === 'idle' || state === 'stand') && (!!this.gesture || this.isSpeaking);

    if (this._betaRigCtrl && this._betaRigCtrl.loaded && !this._activeF1SuitKey) {
      const wantsBeta = isMixamoState && !speakingOverlay;
      if (this._mixamoForceProc !== !wantsBeta) this._syncGlbVisibility(!wantsBeta);
      if (wantsBeta) {
        const isMove = state === 'walk' || state === 'run';
        const horizSpd = this._motionCtx?.horizSpeed ?? (Number.isFinite(speed) ? Math.abs(speed) : 0);
        const clipName = isMove ? 'run' : state;
        const clipRate = isMove
          ? THREE.MathUtils.clamp((horizSpd || 4.8) / 5.4, 0.72, 1.32)
          : 1.0;
        const fade = state === 'jump' ? 0.10 : 0.20;
        this._betaRigCtrl.playAnimation(clipName, fade, clipRate);
        this._betaRigCtrl.update(clampedDt);
        return;
      }
    }

    if (this._glbLoaded && this._glbRoot && !this._activeF1SuitKey) {
      if (this._mixamoPlayer && isMixamoState && !speakingOverlay && !(this._motionCtx?.knockdownProgress > 0)) {
        if (this._wasProceduralGlb) {
          this._wasProceduralGlb = false;
          const bHips = this._glbBones?.Hips;
          if (bHips) bHips.bone.position.copy(bHips.restPos);
          if (this._glbState) {
            this._glbState.hipsX = 0;
            this._glbState.hipsY = 0;
            this._glbState.hipsZ = 0;
            this._glbState.hipsRx = 0;
            this._glbState.sPelvisY.x = 0;
            this._glbState.sPelvisY.v = 0;
          }
        }
        const isMove = state === 'walk' || state === 'run';
        const horizSpd = this._motionCtx?.horizSpeed ?? (Number.isFinite(speed) ? Math.abs(speed) : 0);
        const clipName = isMove ? 'run' : state;
        const clipRate = isMove
          ? THREE.MathUtils.clamp((horizSpd || 4.8) / 5.4, 0.72, 1.32)
          : 1.0;
        const fade = state === 'jump' ? 0.10 : 0.20;
        this._mixamoPlayer.play(clipName, fade, clipRate);
        this._mixamoPlayer.update(clampedDt);
        // Trigger synchronized footstep audio & ground dust particles on Mixamo run strides
        if (isMove && this._motionCtx?.onFootPlant && clampedDt > 0) {
          const halfCycle = 0.316 / clipRate;
          this._mixamoFootTimer += clampedDt;
          if (this._mixamoFootTimer >= halfCycle) {
            this._mixamoFootTimer -= halfCycle;
            this._mixamoFootIdx = 1 - this._mixamoFootIdx;
            this._motionCtx.onFootPlant(this._mixamoFootIdx, state === 'run' || horizSpd >= 5.2, horizSpd);
          }
        } else {
          this._mixamoFootTimer = 0;
        }
        return;
      }
      this._wasProceduralGlb = true;
      if (this._mixamoPlayer) this._mixamoPlayer.pauseToProcedural();
      this._applyGlbPose(p, lly, rly, state, dt, speed);
    }
  }
}
