import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Exact Mixamo binary FBX files under `public/models/animations/` (case-sensitive).
 * There is NO `idle.fbx`: we synthesize a clean neutral `'stand'` breathing clip on the
 * Mixamo skeleton so standing still never throws or freezes mid-stride.
 */
export const MIXAMO_FBX_FILES = Object.freeze([
  'walk.fbx',
  'runing.fbx',
  'Jump.fbx',
]);

const MIXAMO_CLIP_ALIASES = Object.freeze({
  walk: 'run',
  run: 'run',
  runing: 'run',
  sprint: 'run',
  jump: 'jump',
  Jump: 'jump',
  stand: 'stand',
  idle: 'stand',
  land: 'stand',
  action: 'jump',
});

// Shared PBR materials matching X Bot & Riya palettes without duplicating shader programs
const SHARED_XBOT_SURFACE_MAT = new THREE.MeshStandardMaterial({
  color: 0xab3e36,
  roughness: 0.46,
  metalness: 0.14,
  envMapIntensity: 0.65,
});

const SHARED_XBOT_JOINTS_MAT = new THREE.MeshStandardMaterial({
  color: 0x3a1815,
  roughness: 0.68,
  metalness: 0.28,
  envMapIntensity: 0.45,
});

const SHARED_RIYA_SURFACE_MAT = new THREE.MeshStandardMaterial({
  color: 0x8f2939,
  roughness: 0.50,
  metalness: 0.08,
  envMapIntensity: 0.55,
});

const SHARED_RIYA_JOINTS_MAT = new THREE.MeshStandardMaterial({
  color: 0x284166,
  roughness: 0.66,
  metalness: 0.12,
  envMapIntensity: 0.45,
});

let _sharedMixamoPromise = null;
let _sharedMixamoAssets = null;
let _sharedJeetClipsCache = null;

function _disposeUnusedFbxScene(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry) {
      try { obj.geometry.dispose(); } catch {}
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < mats.length; i++) {
        const m = mats[i];
        if (!m) continue;
        try {
          m.map?.dispose?.();
          m.normalMap?.dispose?.();
          m.roughnessMap?.dispose?.();
          m.dispose?.();
        } catch {}
      }
    }
  });
}

function _stripHorizontalRootMotion(clip, clampYMin = null, clampYMax = null) {
  if (!clip || !clip.tracks) return clip;
  for (let i = 0; i < clip.tracks.length; i++) {
    const tr = clip.tracks[i];
    if (!tr.name || !tr.name.endsWith('Hips.position')) continue;
    const vals = tr.values;
    if (!vals || vals.length < 3) continue;
    const baseX = vals[0];
    const baseZ = vals[2];
    for (let k = 0; k < vals.length; k += 3) {
      vals[k] = baseX;
      vals[k + 2] = baseZ;
      if (clampYMin !== null && vals[k + 1] < clampYMin) vals[k + 1] = clampYMin;
      if (clampYMax !== null && vals[k + 1] > clampYMax) vals[k + 1] = clampYMax;
    }
  }
  return clip;
}

/**
 * Synthesize a clean neutral upright standing loop with relaxed arms-down posture
 * and gentle chest breathing directly on the Mixamo rest skeleton (no idle.fbx needed).
 */
function _buildMixamoStandClip(templateRoot) {
  templateRoot.updateMatrixWorld(true);
  const byName = new Map();
  templateRoot.traverse((o) => {
    if (o.isBone && o.name && !byName.has(o.name)) byName.set(o.name, o);
  });

  const charZ = new THREE.Vector3(0, 0, 1);
  const charX = new THREE.Vector3(1, 0, 0);
  const wQ = new THREE.Quaternion();
  const invWQ = new THREE.Quaternion();
  const dq = new THREE.Quaternion();
  const qOut = new THREE.Quaternion();
  const ax = new THREE.Vector3();

  const localCharRot = (boneName, rx, ry, rz) => {
    const b = byName.get(boneName);
    if (!b) return [0, 0, 0, 1];
    b.getWorldQuaternion(wQ);
    invWQ.copy(wQ).invert();
    qOut.copy(b.quaternion);
    if (rx) {
      ax.copy(charX).applyQuaternion(invWQ).normalize();
      dq.setFromAxisAngle(ax, rx);
      qOut.multiply(dq);
    }
    if (ry) {
      ax.set(0, 1, 0).applyQuaternion(invWQ).normalize();
      dq.setFromAxisAngle(ax, ry);
      qOut.multiply(dq);
    }
    if (rz) {
      ax.copy(charZ).applyQuaternion(invWQ).normalize();
      dq.setFromAxisAngle(ax, rz);
      qOut.multiply(dq);
    }
    return qOut.toArray();
  };

  const times = new Float32Array([0, 1.2, 2.4]);
  const tracks = [];

  const hips = byName.get('mixamorigHips');
  if (hips) {
    const px = hips.position.x;
    const py = hips.position.y;
    const pz = hips.position.z;
    tracks.push(new THREE.VectorKeyframeTrack(
      'mixamorigHips.position',
      times,
      new Float32Array([px, py, pz, px, py - 0.15, pz, px, py, pz])
    ));
  }

  const pushStaticQuat = (boneName, rx, ry, rz) => {
    const q = localCharRot(boneName, rx, ry, rz);
    tracks.push(new THREE.QuaternionKeyframeTrack(
      `${boneName}.quaternion`,
      times,
      new Float32Array([...q, ...q, ...q])
    ));
  };

  const pushBreathQuat = (boneName, rx0, rx1, ry0 = 0, rz0 = 0) => {
    const q0 = localCharRot(boneName, rx0, ry0, rz0);
    const q1 = localCharRot(boneName, rx1, ry0, rz0);
    tracks.push(new THREE.QuaternionKeyframeTrack(
      `${boneName}.quaternion`,
      times,
      new Float32Array([...q0, ...q1, ...q0])
    ));
  };

  pushStaticQuat('mixamorigHips', 0, 0, 0);
  pushStaticQuat('mixamorigSpine', 0.015, 0, 0);
  pushBreathQuat('mixamorigSpine1', 0.01, 0.028);
  pushBreathQuat('mixamorigSpine2', 0.005, 0.024);
  pushBreathQuat('mixamorigNeck', 0.01, -0.005);
  pushBreathQuat('mixamorigHead', 0.015, 0.005);

  pushStaticQuat('mixamorigLeftShoulder', 0, 0, -0.05);
  pushStaticQuat('mixamorigRightShoulder', 0, 0, 0.05);
  pushBreathQuat('mixamorigLeftArm', -0.04, -0.025, 0, -1.36);
  pushBreathQuat('mixamorigRightArm', -0.04, -0.025, 0, 1.36);
  pushStaticQuat('mixamorigLeftForeArm', -0.24, 0, 0);
  pushStaticQuat('mixamorigRightForeArm', -0.24, 0, 0);
  pushStaticQuat('mixamorigLeftHand', 0, 0, 0.06);
  pushStaticQuat('mixamorigRightHand', 0, 0, -0.06);

  pushStaticQuat('mixamorigLeftUpLeg', -0.02, 0.06, -0.025);
  pushStaticQuat('mixamorigRightUpLeg', -0.02, -0.06, 0.025);
  pushStaticQuat('mixamorigLeftLeg', 0.05, 0, 0);
  pushStaticQuat('mixamorigRightLeg', 0.05, 0, 0);
  pushStaticQuat('mixamorigLeftFoot', -0.03, 0, 0);
  pushStaticQuat('mixamorigRightFoot', -0.03, 0, 0);
  pushStaticQuat('mixamorigLeftToeBase', 0, 0, 0);
  pushStaticQuat('mixamorigRightToeBase', 0, 0, 0);

  return new THREE.AnimationClip('stand', 2.4, tracks);
}

/**
 * Loads all 4 Mixamo FBX files ONCE globally, extracts & renames clips to
 * `'walk'`, `'run'`, `'jump'`, `'sit'` (plus neutral `'stand'`), strips horizontal
 * root motion, keeps ONLY ONE normalized `Beta_Surface` template root from `walk.fbx`,
 * and disposes all duplicate geometries/materials from the other 3 FBX scenes.
 */
export function loadSharedMixamoAssets(baseUrl = null) {
  if (_sharedMixamoAssets) return Promise.resolve(_sharedMixamoAssets);
  if (_sharedMixamoPromise) return _sharedMixamoPromise;

  const rootBase = baseUrl || ((typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) ? import.meta.env.BASE_URL : '/');
  const loader = new FBXLoader();
  const loadOne = (file) => new Promise((resolve, reject) => {
    loader.load(`${rootBase}models/animations/${file}`, resolve, undefined, reject);
  });

  _sharedMixamoPromise = (async () => {
    const [baseFbx, runFbx, jumpFbx] = await Promise.all([
      loadOne('walk.fbx'),
      loadOne('runing.fbx'),
      loadOne('Jump.fbx'),
    ]);

    baseFbx.updateMatrixWorld(true);
    const rawBox = new THREE.Box3().setFromObject(baseFbx);
    const rawHeight = Math.max(0.1, rawBox.max.y - rawBox.min.y);
    const normScale = 1.75 / rawHeight;
    baseFbx.scale.setScalar(normScale);
    baseFbx.position.set(0, -rawBox.min.y * normScale, 0);
    baseFbx.updateMatrixWorld(true);

    baseFbx.traverse((obj) => {
      if (!obj.isMesh) return;
      const prevMat = obj.material;
      obj.material = obj.name === 'Beta_Surface' ? SHARED_XBOT_SURFACE_MAT : SHARED_XBOT_JOINTS_MAT;
      obj.castShadow = obj.name === 'Beta_Surface';
      obj.receiveShadow = true;
      obj.frustumCulled = true;
      if (obj.geometry) {
        obj.geometry.computeBoundingSphere();
        if (!obj.geometry.boundingSphere || !Number.isFinite(obj.geometry.boundingSphere.radius)) {
          obj.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 90, 0), 140);
        }
      }
      const mats = Array.isArray(prevMat) ? prevMat : [prevMat];
      for (let i = 0; i < mats.length; i++) {
        try { mats[i]?.dispose?.(); } catch {}
      }
    });

    const clips = new Map();

    const runClip = runFbx?.animations?.[0];
    if (runClip) {
      runClip.name = 'run';
      _stripHorizontalRootMotion(runClip);
      clips.set('run', runClip);
    }
    _disposeUnusedFbxScene(runFbx);

    const rawJump = jumpFbx?.animations?.[0];
    if (rawJump) {
      // Trim the 0.32s pre-takeoff step & late somersault tail so Jump plays crisply over physics arc
      const trimClip = THREE.AnimationUtils.subclip(rawJump, 'jump', Math.round(0.32 * 30), Math.round(1.38 * 30), 30);
      trimClip.name = 'jump';
      _stripHorizontalRootMotion(trimClip, 84, 128);
      clips.set('jump', trimClip);
    }
    _disposeUnusedFbxScene(jumpFbx);

    clips.set('stand', _buildMixamoStandClip(baseFbx));

    _sharedMixamoAssets = {
      templateRoot: baseFbx,
      clips,
      normScale,
    };
    return _sharedMixamoAssets;
  })().catch((err) => {
    _sharedMixamoPromise = null;
    throw err;
  });

  return _sharedMixamoPromise;
}

/**
 * Retargets the 5 shared Mixamo clips (`'walk'`, `'run'`, `'jump'`, `'sit'`, `'stand'`)
 * cleanly onto a target Mixamo-compatible hierarchy (`jeet.glb`) using rest-pose world
 * quaternion offset preservation and scaled Y hip deltas (with X/Z root motion stripped).
 */
export function retargetMixamoClipsForTarget(dstRoot, targetScale = 1, useCache = true) {
  if (!dstRoot || !_sharedMixamoAssets) return null;
  if (useCache && _sharedJeetClipsCache) return _sharedJeetClipsCache;

  const { templateRoot, clips } = _sharedMixamoAssets;
  // Clone lightweight skeleton wrapper so retarget sampling never mutates live templateRoot
  const srcRoot = SkeletonUtils.clone(templateRoot);
  srcRoot.updateMatrixWorld(true);
  dstRoot.updateMatrixWorld(true);

  const srcBones = new Map();
  srcRoot.traverse((o) => {
    if (o.isBone && o.name && !srcBones.has(o.name)) srcBones.set(o.name, o);
  });
  const dstBonesList = [];
  dstRoot.traverse((o) => {
    if (o.isBone) dstBonesList.push(o);
  });

  const pairs = [];
  const sRestW = new THREE.Quaternion();
  const dRestW = new THREE.Quaternion();
  for (let i = 0; i < dstBonesList.length; i++) {
    const db = dstBonesList[i];
    const sb = srcBones.get(`mixamorig${db.name}`) || srcBones.get(db.name);
    if (!sb) continue;
    sb.getWorldQuaternion(sRestW);
    db.getWorldQuaternion(dRestW);
    const offsetQ = sRestW.clone().invert().multiply(dRestW);
    pairs.push({ db, sb, offsetQ, dRestPos: db.position.clone() });
  }

  const hipPair = pairs.find((p) => p.db.name === 'Hips');
  const sHipRestWPos = new THREE.Vector3();
  const dHipRestWPos = new THREE.Vector3();
  if (hipPair) {
    hipPair.sb.getWorldPosition(sHipRestWPos);
    hipPair.db.getWorldPosition(dHipRestWPos);
  }
  const hipYRatio = sHipRestWPos.y > 0.1 ? (dHipRestWPos.y / sHipRestWPos.y) : 1;
  const invDstScale = targetScale > 0 ? 1 / targetScale : 1;

  const savedQuats = dstBonesList.map((b) => b.quaternion.clone());
  const savedHipPos = hipPair ? hipPair.db.position.clone() : null;

  const sW = new THREE.Quaternion();
  const dW = new THREE.Quaternion();
  const pW = new THREE.Quaternion();
  const qLoc = new THREE.Quaternion();
  const sHPos = new THREE.Vector3();

  const outClips = new Map();
  const mixer = new THREE.AnimationMixer(srcRoot);

  for (const [clipName, srcClip] of clips.entries()) {
    const fps = clipName === 'stand' ? 4 : 30;
    const numFrames = Math.max(2, Math.round(srcClip.duration * fps) + 1);
    const times = new Float32Array(numFrames);
    const qArrs = pairs.map(() => new Float32Array(numFrames * 4));
    const hipPosArr = hipPair ? new Float32Array(numFrames * 3) : null;

    const action = mixer.clipAction(srcClip);
    action.reset();
    action.enabled = true;
    action.setEffectiveWeight(1);
    action.play();

    for (let i = 0; i < numFrames; i++) {
      const t = (i / (numFrames - 1)) * srcClip.duration;
      times[i] = t;
      mixer.setTime(Math.min(srcClip.duration - 1e-5, t));
      srcRoot.updateMatrixWorld(true);

      for (let j = 0; j < pairs.length; j++) {
        const { db, sb, offsetQ } = pairs[j];
        sb.getWorldQuaternion(sW);
        dW.copy(sW).multiply(offsetQ);
        if (db.parent) {
          db.parent.getWorldQuaternion(pW);
          qLoc.copy(pW).invert().multiply(dW);
        } else {
          qLoc.copy(dW);
        }
        db.quaternion.copy(qLoc);
        db.updateMatrixWorld(true);
        qLoc.toArray(qArrs[j], i * 4);
      }

      if (hipPair && hipPosArr) {
        hipPair.sb.getWorldPosition(sHPos);
        const dyWorld = (sHPos.y - sHipRestWPos.y) * hipYRatio;
        hipPosArr[i * 3] = hipPair.dRestPos.x;
        hipPosArr[i * 3 + 1] = hipPair.dRestPos.y + dyWorld * invDstScale;
        hipPosArr[i * 3 + 2] = hipPair.dRestPos.z;
      }
    }

    action.stop();
    mixer.uncacheAction(srcClip);

    const tracks = [];
    if (hipPair && hipPosArr) {
      tracks.push(new THREE.VectorKeyframeTrack('Hips.position', times, hipPosArr));
    }
    for (let j = 0; j < pairs.length; j++) {
      tracks.push(new THREE.QuaternionKeyframeTrack(`${pairs[j].db.name}.quaternion`, times, qArrs[j]));
    }
    outClips.set(clipName, new THREE.AnimationClip(clipName, srcClip.duration, tracks));
  }

  mixer.uncacheRoot(srcRoot);
  for (let i = 0; i < dstBonesList.length; i++) dstBonesList[i].quaternion.copy(savedQuats[i]);
  if (hipPair && savedHipPos) hipPair.db.position.copy(savedHipPos);
  dstRoot.updateMatrixWorld(true);

  if (useCache) _sharedJeetClipsCache = outClips;
  return outClips;
}

/**
 * Lightweight AnimationMixer driver over a target skeleton (`jeet.glb`) or cloned
 * `Beta_Surface` rig (`riya` / X Bot NPC), supporting smooth crossfading across
 * `'stand'`, `'walk'`, `'run'`, `'jump'`, and `'sit'`.
 */
export class MixamoClipPlayer {
  constructor(root, clips) {
    this.root = root;
    this.clips = clips;
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = new Map();
    this.currentClipName = null;
    this._returnClipName = 'stand';
    this._paused = false;

    for (const [name, clip] of clips.entries()) {
      const action = this.mixer.clipAction(clip);
      if (name === 'jump') {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions.set(name, action);
    }

    this._onFinished = (e) => {
      const doneName = e?.action?.getClip?.()?.name;
      if (doneName === 'jump' && this.currentClipName === 'jump') {
        // Clamp final jump landing frame smoothly; return blend triggers once grounded or via fallback
        const next = this._returnClipName && this._returnClipName !== 'jump' ? this._returnClipName : 'stand';
        this.play(next, 0.20);
      }
    };
    this.mixer.addEventListener('finished', this._onFinished);
  }

  static resolveClipName(state) {
    return MIXAMO_CLIP_ALIASES[state] || state;
  }

  play(state, fadeDuration = 0.20, speedScale = 1.0, returnState = null) {
    const resolved = MixamoClipPlayer.resolveClipName(state);
    const nextAction = this.actions.get(resolved);
    if (!nextAction) return false;
    if (returnState) {
      const ret = MixamoClipPlayer.resolveClipName(returnState);
      if (ret !== 'jump') this._returnClipName = ret;
    } else if (resolved !== 'jump') {
      this._returnClipName = resolved;
    }

    if (this._paused) {
      this._paused = false;
      this.currentClipName = null;
    }

    if (this.currentClipName === resolved) {
      nextAction.timeScale = resolved === 'jump' ? 1.32 : speedScale;
      return true;
    }

    const prevAction = this.currentClipName ? this.actions.get(this.currentClipName) : null;
    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(fadeDuration);
    }
    nextAction.reset();
    nextAction.enabled = true;
    nextAction.timeScale = resolved === 'jump' ? 1.32 : speedScale;
    nextAction.setEffectiveWeight(1);
    nextAction.fadeIn(prevAction && prevAction !== nextAction ? fadeDuration : 0);
    nextAction.play();
    this.currentClipName = resolved;
    return true;
  }

  pauseToProcedural() {
    if (this._paused) return;
    this._paused = true;
    this.mixer.stopAllAction();
    this.currentClipName = null;
  }

  update(dt) {
    if (this._paused) return;
    const clampedDt = Math.min(0.05, Math.max(0, dt || 0));
    if (clampedDt > 0) this.mixer.update(clampedDt);
  }

  dispose() {
    this.mixer.removeEventListener('finished', this._onFinished);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.actions.clear();
  }
}

/**
 * Self-contained controller cloning the single shared `Beta_Surface` rig from `walk.fbx`
 * (used by Riya Female player & NPC promenade actor without reloading/duplicating FBX meshes).
 */
export class MixamoFbxController {
  constructor(options = {}) {
    this.group = new THREE.Group();
    this.modelRoot = null;
    this.player = null;
    this.clips = new Map();
    this.currentClipName = null;
    this.targetHeight = Number.isFinite(options.targetHeight) ? options.targetHeight : 1.75;
    this.style = options.style === 'riya' ? 'riya' : 'xbot';
    this.loaded = false;
    this.disposed = false;
    this._shadowMeshes = [];
    this._lastCastShadow = null;
  }

  async load(baseUrl = null) {
    if (this.loaded || this.disposed) return this;
    const assets = await loadSharedMixamoAssets(baseUrl);
    if (this.disposed) return this;

    const cloned = SkeletonUtils.clone(assets.templateRoot);
    const localScale = (this.targetHeight / 1.75) * assets.normScale;
    cloned.scale.setScalar(localScale);
    cloned.position.y = assets.templateRoot.position.y * (this.targetHeight / 1.75);
    cloned.updateMatrixWorld(true);

    const surfMat = this.style === 'riya' ? SHARED_RIYA_SURFACE_MAT : SHARED_XBOT_SURFACE_MAT;
    const jntMat = this.style === 'riya' ? SHARED_RIYA_JOINTS_MAT : SHARED_XBOT_JOINTS_MAT;
    cloned.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.name === 'Beta_Surface') {
        obj.material = surfMat;
        obj.castShadow = this._lastCastShadow !== null ? this._lastCastShadow : true;
        this._shadowMeshes.push(obj);
      } else {
        obj.material = jntMat;
        obj.castShadow = false;
      }
      obj.receiveShadow = true;
      obj.frustumCulled = true;
    });

    this.modelRoot = cloned;
    this.group.add(cloned);
    this.clips = assets.clips;
    this.player = new MixamoClipPlayer(cloned, assets.clips);
    this.loaded = true;
    this.playAnimation('stand', 0);
    return this;
  }

  playAnimation(name, fadeDuration = 0.20, speedScale = 1.0) {
    if (!this.loaded || !this.player || this.disposed) return false;
    const ok = this.player.play(name, fadeDuration, speedScale);
    if (ok) this.currentClipName = this.player.currentClipName;
    return ok;
  }

  setCastShadow(enabled) {
    const flag = !!enabled;
    if (this._lastCastShadow === flag) return;
    this._lastCastShadow = flag;
    for (let i = 0; i < this._shadowMeshes.length; i++) {
      this._shadowMeshes[i].castShadow = flag;
    }
  }

  update(dt) {
    if (!this.loaded || !this.player || this.disposed) return;
    this.player.update(dt);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    if (this.player) {
      this.player.dispose();
      this.player = null;
    }
    if (this.modelRoot) {
      // Do NOT dispose shared template geometries/materials used by other instances
      this.group.remove(this.modelRoot);
      this.modelRoot = null;
    }
    this._shadowMeshes.length = 0;
  }
}
