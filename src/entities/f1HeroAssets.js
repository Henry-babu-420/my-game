import * as THREE from 'three';
import { mergeStaticSubtree } from '../world/PBRMaps.js';

let HERO_RES_CACHE = null;
let HERO_GEO_CACHE = null;
let HERO_LIVERY_CACHE = new Map();
let HERO_SHARED_WHEEL_PARTS = null;
let HERO_PMREM_ENV = null;
let HERO_PMREM_BAKING = false;
let F1_FLAME_ASSETS_CACHE = null;

export const F1_LIVERIES = {
  'f1-01': {
    key: 'f1-01',
    number: '01',
    badge: 'CHANDIL',
    team: 'SCUDERIA CHANDIL',
    driver: 'J. NAG  #01',
    baseHex: '#ac121a',
    flakeHi: 'rgba(218, 38, 46, 0.14)',
    flakeLo: 'rgba(90, 8, 14, 0.16)',
    louverHi: 'rgba(218, 44, 52, 0.35)',
    aoSideTop: 'rgba(195, 28, 36, 0.08)',
    stripeHex: '#c99b44',
    trimHex: '#d8dde3',
    tyreHex: '#d4242c',
    tyreLabel: 'S-SOFT',
    helmetHex: 0xb4141d,
    visorHex: 0x102840,
    visorSheenHex: 0x9333ea,
    nutHex: 0xc81e24,
  },
  'f1-02': {
    key: 'f1-02',
    number: '02',
    badge: 'DALMA',
    team: 'DALMA BLUE RACING',
    driver: 'A. ROY  #02',
    baseHex: '#1246a0',
    flakeHi: 'rgba(56, 142, 240, 0.14)',
    flakeLo: 'rgba(8, 28, 74, 0.18)',
    louverHi: 'rgba(56, 148, 245, 0.32)',
    aoSideTop: 'rgba(30, 102, 210, 0.08)',
    stripeHex: '#38bdf8',
    trimHex: '#d8dde3',
    tyreHex: '#e0b422',
    tyreLabel: 'M-MED',
    helmetHex: 0x154fae,
    visorHex: 0x0c2d5e,
    visorSheenHex: 0x38bdf8,
    nutHex: 0xe0b422,
  },
  'f1-03': {
    key: 'f1-03',
    number: '03',
    badge: 'SPARK',
    team: 'PAPAYA SPARK',
    driver: 'R. SEN  #03',
    baseHex: '#d45c10',
    flakeHi: 'rgba(248, 138, 52, 0.14)',
    flakeLo: 'rgba(105, 38, 4, 0.18)',
    louverHi: 'rgba(245, 132, 42, 0.32)',
    aoSideTop: 'rgba(220, 102, 24, 0.08)',
    stripeHex: '#253140',
    trimHex: '#d8dde3',
    tyreHex: '#d4242c',
    tyreLabel: 'S-SOFT',
    helmetHex: 0xd96014,
    visorHex: 0x241a0d,
    visorSheenHex: 0xf59e0b,
    nutHex: 0xd45c10,
  },
  'f1-04': {
    key: 'f1-04',
    number: '04',
    badge: 'APEX',
    team: 'EMERALD APEX',
    driver: 'K. DAS  #04',
    baseHex: '#0d5e40',
    flakeHi: 'rgba(34, 152, 104, 0.14)',
    flakeLo: 'rgba(6, 50, 32, 0.18)',
    louverHi: 'rgba(38, 162, 112, 0.32)',
    aoSideTop: 'rgba(22, 128, 86, 0.08)',
    stripeHex: '#b9c846',
    trimHex: '#d8dde3',
    tyreHex: '#d0d6dc',
    tyreLabel: 'H-HARD',
    helmetHex: 0x0f6b47,
    visorHex: 0x0b2a24,
    visorSheenHex: 0x10b981,
    nutHex: 0xc99b44,
  },
};

export const F1_SUIT_PALETTES = {
  'f1-01': {
    key: 'f1-01',
    teamBadge: 'CHANDIL #01',
    suitHex: '#9e1118',
    accentHex: '#e2e8f0',
    trimHex: '#d4af37',
    gloveHex: '#171b24',
    gloveGripHex: '#dc2626',
    helmetHex: 0xb4141d,
    visorHex: 0x0e2238,
  },
  'f1-02': {
    key: 'f1-02',
    teamBadge: 'DALMA #02',
    suitHex: '#103b8a',
    accentHex: '#38bdf8',
    trimHex: '#f1f5f9',
    gloveHex: '#141c2c',
    gloveGripHex: '#38bdf8',
    helmetHex: 0x154fae,
    visorHex: 0x0c2d5e,
  },
  'f1-03': {
    key: 'f1-03',
    teamBadge: 'SPARK #03',
    suitHex: '#c2510c',
    accentHex: '#1e293b',
    trimHex: '#f8fafc',
    gloveHex: '#181c24',
    gloveGripHex: '#f97316',
    helmetHex: 0xd96014,
    visorHex: 0x241a0d,
  },
  'f1-04': {
    key: 'f1-04',
    teamBadge: 'APEX #04',
    suitHex: '#0c5238',
    accentHex: '#b9c846',
    trimHex: '#e2e8f0',
    gloveHex: '#141c19',
    gloveGripHex: '#10b981',
    helmetHex: 0x0f6b47,
    visorHex: 0x0b2a24,
  },
};

export function resolveF1LiveryKey(name = '', paintColor = null) {
  const up = (name || '').toUpperCase();
  if (up.includes('F1-02') || up.includes('DALMA')) return 'f1-02';
  if (up.includes('F1-03') || up.includes('PAPAYA')) return 'f1-03';
  if (up.includes('F1-04') || up.includes('EMERALD')) return 'f1-04';
  if (up.includes('F1-01') || up.includes('SCUDERIA')) return 'f1-01';
  if (paintColor === 0x1d4ed8) return 'f1-02';
  if (paintColor === 0xf97316) return 'f1-03';
  if (paintColor === 0x047857) return 'f1-04';
  return 'f1-01';
}

export function getF1FlameSharedAssets() {
  if (F1_FLAME_ASSETS_CACHE) return F1_FLAME_ASSETS_CACHE;

  // Soft vertical tapered exhaust flame gradient (base bright cyan-white -> electric cyan -> amber-orange tip -> alpha 0)
  const fCan = document.createElement('canvas');
  fCan.width = 128;
  fCan.height = 256;
  const fCtx = fCan.getContext('2d');
  const fg = fCtx.createLinearGradient(0, 256, 0, 0);
  fg.addColorStop(0.0, 'rgba(235, 252, 255, 0.96)');
  fg.addColorStop(0.22, 'rgba(110, 232, 255, 0.88)');
  fg.addColorStop(0.55, 'rgba(255, 162, 64, 0.56)');
  fg.addColorStop(0.84, 'rgba(255, 92, 24, 0.20)');
  fg.addColorStop(1.0, 'rgba(255, 60, 10, 0.0)');
  fCtx.fillStyle = fg;
  fCtx.fillRect(0, 0, 128, 256);
  // Radial side taper so cone edges softly feather to zero alpha
  fCtx.globalCompositeOperation = 'destination-in';
  const sideMask = fCtx.createLinearGradient(0, 0, 128, 0);
  sideMask.addColorStop(0.0, 'rgba(255,255,255,0.28)');
  sideMask.addColorStop(0.25, 'rgba(255,255,255,1.0)');
  sideMask.addColorStop(0.75, 'rgba(255,255,255,1.0)');
  sideMask.addColorStop(1.0, 'rgba(255,255,255,0.28)');
  fCtx.fillStyle = sideMask;
  fCtx.fillRect(0, 0, 128, 256);
  fCtx.globalCompositeOperation = 'source-over';
  const flameTex = new THREE.CanvasTexture(fCan);
  flameTex.colorSpace = THREE.SRGBColorSpace;

  // Soft feathered radial glow halo at exhaust nozzle
  const gCan = document.createElement('canvas');
  gCan.width = 64;
  gCan.height = 64;
  const gCtx = gCan.getContext('2d');
  const rg = gCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  rg.addColorStop(0.0, 'rgba(220, 248, 255, 0.95)');
  rg.addColorStop(0.32, 'rgba(92, 224, 255, 0.55)');
  rg.addColorStop(0.68, 'rgba(255, 138, 48, 0.22)');
  rg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  gCtx.fillStyle = rg;
  gCtx.fillRect(0, 0, 64, 64);
  const glowTex = new THREE.CanvasTexture(gCan);
  glowTex.colorSpace = THREE.SRGBColorSpace;

  // Subtle elongated air-wisp / slipstream gradient texture (zero solid circles)
  const wCan = document.createElement('canvas');
  wCan.width = 64;
  wCan.height = 64;
  const wCtx = wCan.getContext('2d');
  const wg = wCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  wg.addColorStop(0.0, 'rgba(240, 248, 255, 0.85)');
  wg.addColorStop(0.45, 'rgba(220, 232, 244, 0.32)');
  wg.addColorStop(1.0, 'rgba(220, 232, 244, 0.0)');
  wCtx.fillStyle = wg;
  wCtx.fillRect(0, 0, 64, 64);
  const wispTex = new THREE.CanvasTexture(wCan);
  wispTex.colorSpace = THREE.SRGBColorSpace;

  // Reusable tapered geometries (base at z = 0 extending along -Z)
  const outerGeo = new THREE.ConeGeometry(0.105, 1.05, 10, 1, true);
  outerGeo.rotateX(-Math.PI / 2);
  outerGeo.translate(0, 0, -0.525);

  const coreGeo = new THREE.ConeGeometry(0.052, 0.68, 8, 1, true);
  coreGeo.rotateX(-Math.PI / 2);
  coreGeo.translate(0, 0, -0.34);

  const haloGeo = new THREE.PlaneGeometry(0.42, 0.42);

  F1_FLAME_ASSETS_CACHE = { flameTex, glowTex, wispTex, outerGeo, coreGeo, haloGeo };
  return F1_FLAME_ASSETS_CACHE;
}

export function attachF1ExhaustFlame(veh, anchorPos) {
  const A = getF1FlameSharedAssets();
  const group = new THREE.Group();
  group.position.copy(anchorPos);

  const outerMat = new THREE.MeshBasicMaterial({
    map: A.flameTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    map: A.flameTex,
    color: 0xdff8ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    map: A.glowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const outer = new THREE.Mesh(A.outerGeo, outerMat);
  const core = new THREE.Mesh(A.coreGeo, coreMat);
  const halo = new THREE.Mesh(A.haloGeo, haloMat);
  halo.position.z = -0.02;
  group.add(outer, core, halo);
  group.visible = false;
  group.userData.noSSAO = true;

  veh.group.add(group);
  veh.exhaustFlameGroup = group;
  veh.flameOuterMat = outerMat;
  veh.flameCoreMat = coreMat;
  veh.flameHaloMat = haloMat;
  veh.flameOuterMesh = outer;
  veh.flameCoreMesh = core;
}

/**
 * Generates a cached 512x256 procedural daylight sky / horizon / asphalt
 * equirectangular reflection texture, upgraded to a CubeUV PMREM envMap on
 * first render of Scuderia Chandil F1-01 (scoped strictly to F1-01 materials).
 */
function buildDaylightEquirectTex() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Upper hemisphere: crisp balanced daylight sky (desaturated zenith/horizon prevents blue/magenta cast on crimson F1 paint)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 128);
  skyGrad.addColorStop(0.0, '#4f6e91');
  skyGrad.addColorStop(0.45, '#7f99b4');
  skyGrad.addColorStop(0.82, '#c2d0dc');
  skyGrad.addColorStop(1.0, '#e8ecee');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 512, 128);

  // Soft studio-like daylight cloud bands for clean paint highlight ribbons
  ctx.fillStyle = 'rgba(255, 250, 244, 0.28)';
  ctx.beginPath();
  ctx.ellipse(150, 74, 110, 16, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(390, 62, 95, 14, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // Warm directional sun specular lobe
  const sunGrad = ctx.createRadialGradient(340, 56, 2, 340, 56, 44);
  sunGrad.addColorStop(0.0, 'rgba(255, 248, 228, 1.0)');
  sunGrad.addColorStop(0.24, 'rgba(255, 232, 184, 0.72)');
  sunGrad.addColorStop(1.0, 'rgba(255, 222, 166, 0.0)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(290, 10, 100, 95);

  // Lower hemisphere: weathered dark asphalt + faint horizon bounce
  const gndGrad = ctx.createLinearGradient(0, 128, 0, 256);
  gndGrad.addColorStop(0.0, '#787e84');
  gndGrad.addColorStop(0.14, '#363b42');
  gndGrad.addColorStop(0.48, '#21252b');
  gndGrad.addColorStop(1.0, '#14171c');
  ctx.fillStyle = gndGrad;
  ctx.fillRect(0, 128, 512, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates shared 1024x1024 panel shut-line, Dzus fastener & satin decal
 * roughnessMap + bumpMap reused by ALL 4 F1 liveries.
 */
function buildSharedLiveryBumpRough() {
  const S = 1024;
  const rghCan = document.createElement('canvas');
  rghCan.width = S;
  rghCan.height = S;
  const r = rghCan.getContext('2d');

  const bmpCan = document.createElement('canvas');
  bmpCan.width = S;
  bmpCan.height = S;
  const b = bmpCan.getContext('2d');

  r.fillStyle = '#484848';
  r.fillRect(0, 0, S, S);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, S, S);

  for (let i = 0; i < 6500; i++) {
    const px = ((i * 733) % 1021);
    const py = ((i * 397 + 19) % 1019);
    const bright = (i & 1) === 0;
    r.fillStyle = bright ? 'rgba(90, 90, 90, 0.18)' : 'rgba(54, 54, 54, 0.18)';
    r.fillRect(px, py, 2, 2);
  }

  const drawShutMask = (x1, y1, x2, y2, width = 3) => {
    b.strokeStyle = '#262626';
    b.lineWidth = width + 1;
    b.beginPath();
    b.moveTo(x1, y1);
    b.lineTo(x2, y2);
    b.stroke();

    r.strokeStyle = '#b4b4b4';
    r.lineWidth = width + 1;
    r.beginPath();
    r.moveTo(x1, y1);
    r.lineTo(x2, y2);
    r.stroke();
  };

  const drawDzusMask = (x1, y1, x2, y2, count) => {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      b.fillStyle = '#1a1a1a';
      b.beginPath();
      b.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2.6, 0, Math.PI * 2);
      b.fill();
    }
  };

  r.fillStyle = '#848484';
  r.fillRect(220, 40, 72, 920);
  r.fillStyle = '#8c8c8c';
  r.beginPath();
  r.arc(256, 175, 42, 0, Math.PI * 2);
  r.fill();

  drawShutMask(188, 238, 324, 238, 3);
  drawDzusMask(195, 244, 317, 244, 6);
  drawShutMask(180, 360, 332, 360, 2);
  drawShutMask(176, 360, 176, 560, 2);
  drawShutMask(336, 360, 336, 560, 2);
  drawShutMask(88, 560, 424, 560, 2.5);
  drawDzusMask(96, 568, 200, 568, 5);
  drawDzusMask(312, 568, 416, 568, 5);

  r.fillStyle = '#848484';
  r.fillRect(530, 520, 470, 54);
  for (let i = 0; i < 10; i++) {
    const gx = 740 + i * 20;
    drawShutMask(gx, 420, gx - 18, 488, 5);
  }
  r.fillStyle = '#8c8c8c';
  r.fillRect(750, 175, 170, 130);
  drawShutMask(720, 180, 700, 780, 3);
  drawDzusMask(716, 220, 704, 740, 9);

  // Satin off-white corner swatch roughness >= 0.55 (anti-glare)
  r.fillStyle = '#8e8e8e';
  r.fillRect(6, 988, 28, 28);
  r.fillStyle = '#484848';
  r.fillRect(36, 988, 28, 28);

  const roughnessMap = new THREE.CanvasTexture(rghCan);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  const bumpMap = new THREE.CanvasTexture(bmpCan);
  bumpMap.colorSpace = THREE.NoColorSpace;
  return { roughnessMap, bumpMap };
}

/**
 * Generates parameterized 1024x1024 livery colorMap for F1-01..F1-04
 * sharing identical shut-lines, Dzus fasteners, louvers, and baked AO layout.
 */
function buildLiveryColorMap(cfg) {
  const S = 1024;
  const colCan = document.createElement('canvas');
  colCan.width = S;
  colCan.height = S;
  const c = colCan.getContext('2d');

  c.fillStyle = cfg.baseHex;
  c.fillRect(0, 0, S, S);

  for (let i = 0; i < 6500; i++) {
    const px = ((i * 733) % 1021);
    const py = ((i * 397 + 19) % 1019);
    c.fillStyle = (i & 1) === 0 ? cfg.flakeHi : cfg.flakeLo;
    c.fillRect(px, py, 2, 2);
  }

  const drawShutLine = (x1, y1, x2, y2, width = 3) => {
    c.strokeStyle = 'rgba(18, 10, 12, 0.72)';
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  };

  const drawDzusRow = (x1, y1, x2, y2, count) => {
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      c.fillStyle = '#1d1f24';
      c.beginPath();
      c.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 2.2, 0, Math.PI * 2);
      c.fill();
    }
  };

  const aoTop = c.createRadialGradient(256, 520, 40, 256, 520, 260);
  aoTop.addColorStop(0.0, 'rgba(0,0,0,0)');
  aoTop.addColorStop(0.68, 'rgba(16,12,18,0.18)');
  aoTop.addColorStop(1.0, 'rgba(10,8,14,0.44)');
  c.fillStyle = aoTop;
  c.fillRect(0, 0, 512, 1024);

  c.fillStyle = '#181b21';
  c.fillRect(236, 40, 40, 920);
  c.fillStyle = cfg.stripeHex;
  c.fillRect(230, 40, 6, 920);
  c.fillRect(276, 40, 6, 920);
  c.fillStyle = cfg.trimHex;
  c.fillRect(222, 65, 8, 860);
  c.fillRect(282, 65, 8, 860);

  // Nose Race Number Roundel ("01".."04") — vertically inverted in top-down Canvas2D so Front View reads 100% upright!
  c.fillStyle = cfg.trimHex;
  c.beginPath();
  c.arc(256, 175, 42, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(256, 175);
  c.scale(1, -1);
  c.fillStyle = '#15181e';
  c.font = 'bold 46px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(cfg.number, 0, 2);
  c.restore();

  c.fillStyle = cfg.stripeHex;
  c.fillRect(238, 250, 36, 14);
  c.save();
  c.translate(256, 257);
  c.scale(1, -1);
  c.fillStyle = '#15181e';
  c.font = 'bold 10px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(cfg.badge, 0, 0);
  c.restore();

  c.save();
  c.translate(184, 480);
  c.scale(1, -1);
  c.fillStyle = cfg.trimHex;
  c.font = 'bold 11px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(cfg.driver, 0, 0);
  c.restore();
  c.save();
  c.translate(328, 480);
  c.scale(1, -1);
  c.fillStyle = cfg.trimHex;
  c.font = 'bold 11px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(cfg.driver, 0, 0);
  c.restore();

  drawShutLine(188, 238, 324, 238, 3);
  drawDzusRow(195, 244, 317, 244, 6);
  drawShutLine(180, 360, 332, 360, 2);
  drawShutLine(176, 360, 176, 560, 2);
  drawShutLine(336, 360, 336, 560, 2);
  drawShutLine(88, 560, 424, 560, 2.5);
  drawDzusRow(96, 568, 200, 568, 5);
  drawDzusRow(312, 568, 416, 568, 5);

  // Right Half: Side Profile & Shark Fin
  const aoSide = c.createLinearGradient(512, 0, 512, 1024);
  aoSide.addColorStop(0.0, cfg.aoSideTop);
  aoSide.addColorStop(0.68, 'rgba(0,0,0,0)');
  aoSide.addColorStop(1.0, 'rgba(10, 10, 14, 0.52)');
  c.fillStyle = aoSide;
  c.fillRect(512, 0, 512, 1024);

  c.fillStyle = '#181b21';
  c.fillRect(530, 540, 470, 34);
  c.fillStyle = cfg.stripeHex;
  c.fillRect(530, 534, 470, 6);
  c.fillStyle = cfg.trimHex;
  c.fillRect(530, 522, 470, 10);

  for (let i = 0; i < 10; i++) {
    const gx = 740 + i * 20;
    drawShutLine(gx, 420, gx - 18, 488, 5);
    c.fillStyle = cfg.louverHi;
    c.fillRect(gx - 14, 422, 3, 64);
  }

  c.fillStyle = cfg.trimHex;
  c.font = 'bold 118px sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(cfg.number, 835, 240);

  c.fillStyle = cfg.stripeHex;
  c.font = 'bold 26px sans-serif';
  c.fillText(cfg.team, 770, 345);

  drawShutLine(720, 180, 700, 780, 3);
  drawDzusRow(716, 220, 704, 740, 9);

  // Dedicated bottom-left UV swatches for solid wing flaps/calipers & anti-glare off-white trim
  c.fillStyle = cfg.trimHex;
  c.fillRect(6, 988, 28, 28);
  c.fillStyle = cfg.baseHex;
  c.fillRect(36, 988, 28, 28);

  const map = new THREE.CanvasTexture(colCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/**
 * Generates high-res 512x512 2x2 twill carbon fiber canvas set (`map`, `bumpMap`, `roughnessMap`).
 */
function buildCarbonMaps() {
  const S = 512;
  const colCan = document.createElement('canvas');
  colCan.width = S;
  colCan.height = S;
  const c = colCan.getContext('2d');

  const rghCan = document.createElement('canvas');
  rghCan.width = S;
  rghCan.height = S;
  const r = rghCan.getContext('2d');

  const bmpCan = document.createElement('canvas');
  bmpCan.width = S;
  bmpCan.height = S;
  const b = bmpCan.getContext('2d');

  c.fillStyle = '#171b21';
  c.fillRect(0, 0, S, S);
  r.fillStyle = '#727272';
  r.fillRect(0, 0, S, S);
  b.fillStyle = '#767676';
  b.fillRect(0, 0, S, S);

  const cell = 8;
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const diag = ((x / cell) + (y / cell)) % 4;
      if (diag < 2) {
        c.fillStyle = diag === 0 ? '#272e37' : '#20262e';
        r.fillStyle = '#626262';
        b.fillStyle = '#9c9c9c';
      } else {
        c.fillStyle = diag === 2 ? '#15191f' : '#1b2028';
        r.fillStyle = '#808080';
        b.fillStyle = '#5e5e5e';
      }
      c.fillRect(x, y, cell, cell);
      r.fillRect(x, y, cell, cell);
      b.fillRect(x, y, cell, cell);

      c.fillStyle = 'rgba(0,0,0,0.22)';
      c.fillRect(x + cell - 1, y, 1, cell);
      c.fillRect(x, y + cell - 1, cell, 1);
    }
  }

  const configure = (tex, srgb) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  return {
    map: configure(new THREE.CanvasTexture(colCan), true),
    roughnessMap: configure(new THREE.CanvasTexture(rghCan), false),
    bumpMap: configure(new THREE.CanvasTexture(bmpCan), false),
  };
}

/**
 * Generates brushed directional titanium & heat-blued exhaust gradient textures.
 */
function buildTitaniumMaps() {
  const mkBrushed = (heatTint = false) => {
    const can = document.createElement('canvas');
    can.width = 256;
    can.height = 256;
    const ctx = can.getContext('2d');
    if (heatTint) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0.0, '#3858a8'); // Blue tip
      grad.addColorStop(0.28, '#6e4796'); // Violet transition
      grad.addColorStop(0.58, '#b8945a'); // Straw-gold
      grad.addColorStop(1.0, '#8e96a0'); // Clean titanium base
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#9aa3ad';
    }
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      ctx.fillStyle = (y % 4 === 0) ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.09)';
      ctx.fillRect(0, y, 256, 1);
    }
    const tex = new THREE.CanvasTexture(can);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { brushedMap: mkBrushed(false), bluedMap: mkBrushed(true) };
}

/**
 * Generates 512x512 satin charcoal slick tyre texture with scrubbed center tread,
 * sidewall ribs, curved red soft-compound arcs, and generic motorsport lettering.
 */
function buildSharedTyreRoughMap() {
  const S = 512;
  const rghCan = document.createElement('canvas');
  rghCan.width = S;
  rghCan.height = S;
  const r = rghCan.getContext('2d');
  r.fillStyle = '#d4d4d4';
  r.fillRect(0, 0, S, S);
  r.fillStyle = '#c4c4c4';
  r.fillRect(0, 185, S, 142);
  r.fillStyle = '#929292';
  r.fillRect(0, 104, S, 18);
  r.fillRect(0, 388, S, 18);
  const roughnessMap = new THREE.CanvasTexture(rghCan);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.colorSpace = THREE.NoColorSpace;
  return roughnessMap;
}

function buildTyreCompoundColorMap(cfg) {
  const S = 512;
  const colCan = document.createElement('canvas');
  colCan.width = S;
  colCan.height = S;
  const c = colCan.getContext('2d');

  c.fillStyle = '#191c21';
  c.fillRect(0, 0, S, S);

  const treadGrad = c.createLinearGradient(0, 170, 0, 342);
  treadGrad.addColorStop(0.0, '#191c21');
  treadGrad.addColorStop(0.2, '#22262d');
  treadGrad.addColorStop(0.5, '#252930');
  treadGrad.addColorStop(0.8, '#22262d');
  treadGrad.addColorStop(1.0, '#191c21');
  c.fillStyle = treadGrad;
  c.fillRect(0, 170, S, 172);

  for (let y = 172; y < 340; y += 22) {
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.fillRect(0, y, S, 2);
  }

  const paintSidewall = (yMid) => {
    c.fillStyle = cfg.tyreHex;
    c.fillRect(24, yMid - 7, 165, 11);
    c.fillRect(280, yMid - 7, 165, 11);
    // Crisp motorsport sidewall brand tick notches
    c.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (let tx = 8; tx < S; tx += 32) {
      c.fillRect(tx, yMid + 8, 2, 5);
    }
    c.fillStyle = '#cfd4da';
    c.font = 'bold 13px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('CHANDIL', 235, yMid - 1);
    c.fillText(cfg.tyreLabel, 478, yMid - 1);
  };
  paintSidewall(114);
  paintSidewall(398);

  const map = new THREE.CanvasTexture(colCan);
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/**
 * Generates drilled & slotted carbon-ceramic brake rotor disc texture.
 */
function buildCarbonBrakeDiscTex() {
  const can = document.createElement('canvas');
  can.width = 256;
  can.height = 256;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#2a2e35';
  ctx.fillRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;
  // Concentric swept wear rings
  for (let rad = 52; rad < 118; rad += 6) {
    ctx.strokeStyle = rad % 12 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Cross-drilled ventilation holes
  ctx.fillStyle = '#0e1014';
  for (let a = 0; a < 16; a++) {
    const th = (a * Math.PI * 2) / 16;
    for (let k = 0; k < 3; k++) {
      const rr = 66 + k * 18;
      const aa = th + k * 0.12;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates F1 butterfly steering wheel canvas texture (LED shift lights + rotary dials).
 */
function buildSteeringFaceTex() {
  const can = document.createElement('canvas');
  can.width = 256;
  can.height = 128;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, 256, 128);
  // Shift LED bar across top
  const ledColors = ['#22c55e', '#22c55e', '#22c55e', '#ef4444', '#ef4444', '#3b82f6', '#3b82f6'];
  for (let i = 0; i < ledColors.length; i++) {
    ctx.fillStyle = ledColors[i];
    ctx.fillRect(68 + i * 17, 10, 12, 8);
  }
  // Center telemetry screen
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(86, 26, 84, 42);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(86, 26, 84, 42);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('G4  01', 128, 53);
  // Colored rotary knobs
  for (const [kx, ky, col] of [
    [60, 94, '#ef4444'],
    [104, 96, '#eab308'],
    [152, 96, '#3b82f6'],
    [196, 94, '#22c55e'],
  ]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(kx, ky, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111419';
    ctx.beginPath();
    ctx.arc(kx, ky, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates quilted gold/silver thermal heatshield foil texture inside rear exhaust bay.
 */
function buildHeatShieldTex() {
  const can = document.createElement('canvas');
  can.width = 128;
  can.height = 128;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#c59d45';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#8b6822';
  ctx.lineWidth = 2;
  for (let i = -128; i < 256; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 128, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates 256x256 baked top-down contact shadow silhouette matching F1-01 floor,
 * front & rear wings, and 4 tire footprints.
 */
function buildSilhouetteShadowTex() {
  const S = 256;
  const can = document.createElement('canvas');
  can.width = S;
  can.height = S;
  const ctx = can.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  // Soft outer penumbra under floor & wings
  ctx.filter = 'blur(8px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  // Main floor + sidepods
  ctx.beginPath();
  ctx.roundRect(82, 58, 92, 148, 22);
  ctx.fill();
  // Nose + Front wing footprint
  ctx.beginPath();
  ctx.roundRect(44, 18, 168, 34, 10);
  ctx.fill();
  // Rear wing footprint
  ctx.beginPath();
  ctx.roundRect(56, 212, 144, 28, 8);
  ctx.fill();

  // Tight dark cores directly under the 4 tyre footprints + center floor
  ctx.filter = 'blur(4px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.beginPath();
  ctx.roundRect(96, 72, 64, 124, 16);
  ctx.fill();
  for (const [tx, ty, tw, th] of [
    [48, 52, 28, 42],
    [180, 52, 28, 42],
    [44, 178, 32, 46],
    [180, 178, 32, 46],
  ]) {
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, 8);
    ctx.fill();
  }
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates matte woven Nomex racing fabric bump map for cockpit collar/harness.
 */
function buildNomexBumpTex() {
  const can = document.createElement('canvas');
  can.width = 128;
  can.height = 128;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      ctx.fillStyle = ((x + y) & 4) ? '#9a9a9a' : '#646464';
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(can);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function getF1HeroResources(shared = {}) {
  if (HERO_RES_CACHE) return HERO_RES_CACHE;

  const envFallback = buildDaylightEquirectTex();
  const sharedLivery = buildSharedLiveryBumpRough();
  const sharedTyreRough = buildSharedTyreRoughMap();
  const carbon = buildCarbonMaps();
  const ti = buildTitaniumMaps();
  const discTex = buildCarbonBrakeDiscTex();
  const swTex = buildSteeringFaceTex();
  const foilTex = buildHeatShieldTex();
  const shadowTex = buildSilhouetteShadowTex();
  const nomexBump = buildNomexBumpTex();

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbon.map,
    bumpMap: carbon.bumpMap,
    bumpScale: 0.008,
    roughnessMap: carbon.roughnessMap,
    metalness: 0.18,
    roughness: 0.44,
    envMap: envFallback,
    envMapIntensity: 0.85,
  });

  const titaniumMat = new THREE.MeshStandardMaterial({
    map: ti.brushedMap,
    metalness: 0.90,
    roughness: 0.28,
    envMap: envFallback,
    envMapIntensity: 1.30,
  });
  const bluedTiMat = new THREE.MeshStandardMaterial({
    map: ti.bluedMap,
    metalness: 0.92,
    roughness: 0.24,
    envMap: envFallback,
    envMapIntensity: 1.40,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.86,
    roughness: 0.25,
    envMap: envFallback,
    envMapIntensity: 1.32,
  });

  const discMat = new THREE.MeshStandardMaterial({
    map: discTex,
    metalness: 0.45,
    roughness: 0.46,
    emissive: 0xff3b00,
    emissiveIntensity: 0,
    envMap: envFallback,
    envMapIntensity: 0.75,
  });
  const darkIntakeMat = new THREE.MeshStandardMaterial({
    color: 0x0a0d11,
    metalness: 0.16,
    roughness: 0.82,
    envMap: envFallback,
    envMapIntensity: 0.22,
  });
  const foilMat = new THREE.MeshStandardMaterial({
    map: foilTex,
    metalness: 0.82,
    roughness: 0.32,
    envMap: envFallback,
    envMapIntensity: 1.10,
  });
  const steeringFaceMat = new THREE.MeshStandardMaterial({
    map: swTex,
    roughness: 0.48,
    metalness: 0.22,
    envMap: envFallback,
    envMapIntensity: 0.65,
  });
  const nomexMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f26,
    bumpMap: nomexBump,
    bumpScale: 0.012,
    roughness: 0.86,
    metalness: 0.03,
    envMap: envFallback,
    envMapIntensity: 0.30,
  });
  const glassLipMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f263c,
    metalness: 0.18,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
    envMap: envFallback,
    envMapIntensity: 1.65,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const envTargets = [
    carbonMat, titaniumMat, bluedTiMat, rimMat,
    discMat, darkIntakeMat, foilMat, steeringFaceMat,
    nomexMat, glassLipMat,
  ];

  const registerEnvTarget = (mat) => {
    if (!mat) return;
    if (HERO_PMREM_ENV) {
      mat.envMap = HERO_PMREM_ENV;
      mat.needsUpdate = true;
    } else {
      mat.envMap = envFallback;
    }
    envTargets.push(mat);
  };

  // Upgrade cached equirectangular map via PMREMGenerator once on first F1 render
  const ensurePMREM = (renderer) => {
    if (HERO_PMREM_ENV || HERO_PMREM_BAKING || !renderer || typeof THREE.PMREMGenerator !== 'function') return;
    HERO_PMREM_BAKING = true;
    try {
      const prevRT = renderer.getRenderTarget();
      const prevAutoClear = renderer.autoClear;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromEquirectangular(envFallback);
      HERO_PMREM_ENV = rt.texture;
      pmrem.dispose();
      envFallback.dispose();
      renderer.setRenderTarget(prevRT);
      renderer.autoClear = prevAutoClear;
      for (const m of envTargets) {
        m.envMap = HERO_PMREM_ENV;
        m.needsUpdate = true;
      }
    } catch {
      // Retain equirectangular fallback safely
    } finally {
      HERO_PMREM_BAKING = false;
    }
  };

  HERO_RES_CACHE = {
    carbonMat, titaniumMat, bluedTiMat, rimMat,
    discMat, darkIntakeMat, foilMat, steeringFaceMat,
    nomexMat, glassLipMat, shadowMat, nomexBump,
    sharedLivery, sharedTyreRough,
    tyreNorm: shared.vehiclePbr?.tyreNorm || null,
    envFallback, registerEnvTarget, ensurePMREM,
  };
  return HERO_RES_CACHE;
}

function getF1LiveryMats(liveryKey, R) {
  const cfg = F1_LIVERIES[liveryKey] || F1_LIVERIES['f1-01'];
  if (HERO_LIVERY_CACHE.has(cfg.key)) return HERO_LIVERY_CACHE.get(cfg.key);

  const liveryMap = buildLiveryColorMap(cfg);
  const tyreMap = buildTyreCompoundColorMap(cfg);

  const isCrimson = cfg.key === 'f1-01';
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: liveryMap,
    roughnessMap: R.sharedLivery.roughnessMap,
    bumpMap: R.sharedLivery.bumpMap,
    bumpScale: 0.008,
    metalness: isCrimson ? 0.44 : 0.58,
    roughness: isCrimson ? 0.30 : 0.28,
    clearcoat: isCrimson ? 0.92 : 1.0,
    clearcoatRoughness: isCrimson ? 0.09 : 0.075,
    envMapIntensity: isCrimson ? 0.90 : 1.25,
  });

  const tyreMat = new THREE.MeshStandardMaterial({
    map: tyreMap,
    roughnessMap: R.sharedTyreRough,
    normalMap: R.tyreNorm,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.82,
    metalness: 0.04,
    envMapIntensity: 0.38,
  });

  const helmetMat = new THREE.MeshStandardMaterial({
    color: cfg.helmetHex,
    metalness: 0.48,
    roughness: 0.22,
    envMapIntensity: 1.15,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: cfg.visorHex,
    metalness: 0.86,
    roughness: 0.08,
    envMapIntensity: 1.45,
  });

  const harnessMat = new THREE.MeshStandardMaterial({
    color: cfg.helmetHex,
    bumpMap: R.nomexBump,
    bumpScale: 0.010,
    roughness: 0.78,
    metalness: 0.05,
    envMapIntensity: 0.32,
  });

  R.registerEnvTarget(paintMat);
  R.registerEnvTarget(tyreMat);
  R.registerEnvTarget(helmetMat);
  R.registerEnvTarget(visorMat);
  R.registerEnvTarget(harnessMat);

  const entry = { cfg, paintMat, tyreMat, helmetMat, visorMat, harnessMat };
  HERO_LIVERY_CACHE.set(cfg.key, entry);
  return entry;
}

/**
 * Generates a continuous multi-station lofted BufferGeometry with smooth normals
 * and surface-normal-aware atlas UVs (top-down left half vs side-profile right half).
 */
function buildBodyLoftGeo(stations, segs = 20, atlasMode = 'auto') {
  const positions = [];
  const uvs = [];
  const rings = stations.map((st) => {
    const ring = [];
    const cy = (st.yBot + st.yTop) * 0.5;
    const ryTop = Math.max(0.014, st.yTop - cy);
    const ryBot = Math.max(0.014, cy - st.yBot);
    const cx = st.cx || 0;
    const rx = Math.max(0.014, st.rx);
    for (let k = 0; k < segs; k++) {
      const th = (k / segs) * Math.PI * 2;
      const s = Math.sin(th);
      const c = Math.cos(th);
      // Slight sculpted shoulder pinch near top-mid and tight undercut pinch near bottom
      const pinch = c < -0.35 ? (st.botScale ?? 0.80) : (c > 0.25 && c < 0.72 ? (st.shoulderScale ?? 1.0) : 1.0);
      const y = cy + (c >= 0 ? c * ryTop : c * ryBot);
      const x = cx + s * rx * pinch;
      ring.push([x, y, st.z, c]);
    }
    return ring;
  });

  const projectUV = (x, y, z, cosTop) => {
    const useTop = atlasMode === 'top' || (atlasMode === 'auto' && Math.abs(cosTop) >= 0.45);
    if (useTop) {
      const u = THREE.MathUtils.clamp(0.25 + x / 3.8, 0.01, 0.49);
      const v = THREE.MathUtils.clamp(1.0 - (2.70 - z) / 5.1, 0.01, 0.99);
      return [u, v];
    }
    // Right atlas half: side profile (nose right -> rear left along x = 512..1024)
    const u = THREE.MathUtils.clamp(0.51 + (2.70 - z) / 10.6, 0.51, 0.99);
    const v = THREE.MathUtils.clamp(0.08 + (y - 0.08) / 1.15, 0.02, 0.98);
    return [u, v];
  };

  const pushTri = (a, b, c) => {
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    const avgCos = (a[3] + b[3] + c[3]) / 3;
    const uva = projectUV(a[0], a[1], a[2], avgCos);
    const uvb = projectUV(b[0], b[1], b[2], avgCos);
    const uvc = projectUV(c[0], c[1], c[2], avgCos);
    uvs.push(uva[0], uva[1], uvb[0], uvb[1], uvc[0], uvc[1]);
  };

  for (let s = 0; s < rings.length - 1; s++) {
    const r0 = rings[s];
    const r1 = rings[s + 1];
    for (let k = 0; k < segs; k++) {
      const kn = (k + 1) % segs;
      pushTri(r0[k], r0[kn], r1[k]);
      pushTri(r1[k], r0[kn], r1[kn]);
    }
  }

  // Watertight front & rear end caps
  const first = stations[0];
  const last = stations[stations.length - 1];
  const fC = [first.cx || 0, (first.yBot + first.yTop) * 0.5, first.z, 0.6];
  const lC = [last.cx || 0, (last.yBot + last.yTop) * 0.5, last.z, 0.6];
  for (let k = 0; k < segs; k++) {
    const kn = (k + 1) % segs;
    pushTri(fC, rings[0][kn], rings[0][k]);
    pushTri(lC, rings[rings.length - 1][k], rings[rings.length - 1][kn]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a cambered airfoil wing section extruded cleanly along local X.
 */
function buildAirfoilWingGeo(span, chord, camber, thickness, sweepX = 0, dihedral = 0) {
  const shape = new THREE.Shape();
  const hc = chord * 0.5;
  shape.moveTo(-hc, 0.0);
  shape.quadraticCurveTo(-hc * 0.55, thickness + camber, 0, camber + thickness * 0.55);
  shape.quadraticCurveTo(hc * 0.60, camber * 0.6 + thickness * 0.25, hc, -thickness * 0.12);
  shape.quadraticCurveTo(0, camber * 0.35 - thickness * 0.25, -hc, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
    curveSegments: 8,
  });
  // Map extrude depth -> X, chord -> Z, thickness -> Y
  geo.rotateY(Math.PI / 2);
  geo.translate(-span * 0.5, 0, 0);

  if (sweepX !== 0 || dihedral !== 0) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const t = Math.abs(px) / Math.max(0.01, span * 0.5);
      pos.setZ(i, pos.getZ(i) - t * t * sweepX);
      pos.setY(i, pos.getY(i) + t * dihedral);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

/**
 * Generates an airfoil-section suspension strut directly between two world/local endpoints.
 */
function colorGeo(geo, hex) {
  const g = geo.clone();
  const c = new THREE.Color(hex);
  const count = g.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

function remapSolidUV(geo, u, v) {
  const g = geo.clone();
  const uv = g.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  }
  return g;
}

const HERO_WHEEL_GEO_CACHE = new Map();
function buildHeroWheelGeos(G, nutHex = 0xc81e24) {
  if (!HERO_SHARED_WHEEL_PARTS) {
    const gunBarrelF = colorGeo(G.fRimBarrelGeo, 0x262b35);
    const gunBarrelR = colorGeo(G.rRimBarrelGeo, 0x262b35);
    const spoke = colorGeo(new THREE.BoxGeometry(0.016, 0.34, 0.018), 0x2f3643);
    const lip = colorGeo(G.rimLipGeo, 0xb2bac4);
    const lockCollarBase = new THREE.CylinderGeometry(0.062, 0.062, 0.024, 12);
    lockCollarBase.rotateZ(Math.PI / 2);
    const lockCollar = colorGeo(lockCollarBase, 0xb2bac4);
    HERO_SHARED_WHEEL_PARTS = { gunBarrelF, gunBarrelR, spoke, lip, lockCollar };
  }
  if (!HERO_WHEEL_GEO_CACHE.has(nutHex)) {
    const nutBase = new THREE.CylinderGeometry(0.040, 0.046, 0.064, 8);
    nutBase.rotateZ(Math.PI / 2);
    HERO_WHEEL_GEO_CACHE.set(nutHex, { ...HERO_SHARED_WHEEL_PARTS, centerNut: colorGeo(nutBase, nutHex) });
  }
  return HERO_WHEEL_GEO_CACHE.get(nutHex);
}

/**
 * Generates an airfoil-section suspension strut directly between two world/local endpoints.
 */
function buildAeroStrutGeo(p1, p2, chordW = 0.042, thickY = 0.016) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = Math.max(0.01, dir.length());
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const g = new THREE.CylinderGeometry(thickY * 0.5, thickY * 0.5, len, 6, 1);
  g.scale(1.0, 1.0, chordW / thickY);
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

export function getF1HeroGeos() {
  if (HERO_GEO_CACHE) return HERO_GEO_CACHE;

  // 1. Continuous 10-station Monocoque + Raised Shoulders + Droop Nose Cone
  const noseMonoGeo = buildBodyLoftGeo([
    { z: -0.44, yBot: 0.11, yTop: 0.65, rx: 0.34, botScale: 0.84, shoulderScale: 0.96 },
    { z: -0.05, yBot: 0.10, yTop: 0.63, rx: 0.34, botScale: 0.82, shoulderScale: 0.98 },
    { z: 0.44, yBot: 0.11, yTop: 0.62, rx: 0.32, botScale: 0.80, shoulderScale: 1.02 },
    { z: 0.78, yBot: 0.12, yTop: 0.59, rx: 0.29, botScale: 0.78, shoulderScale: 1.05 },
    { z: 1.18, yBot: 0.15, yTop: 0.52, rx: 0.23, botScale: 0.76, shoulderScale: 1.02 },
    { z: 1.56, yBot: 0.17, yTop: 0.43, rx: 0.18, botScale: 0.78, shoulderScale: 0.98 },
    { z: 1.98, yBot: 0.19, yTop: 0.34, rx: 0.135, botScale: 0.82, shoulderScale: 0.96 },
    { z: 2.36, yBot: 0.195, yTop: 0.28, rx: 0.095, botScale: 0.86, shoulderScale: 0.96 },
    { z: 2.58, yBot: 0.20, yTop: 0.25, rx: 0.056, botScale: 0.92, shoulderScale: 0.96 },
    { z: 2.70, yBot: 0.215, yTop: 0.24, rx: 0.022, botScale: 0.95, shoulderScale: 0.98 },
  ], 22, 'auto');

  // 2. Sculpted Downwash Coke-Bottle Sidepods with Deep Undercut Venturi Channels
  const makeSidepodGeo = (sx) => buildBodyLoftGeo([
    { z: -1.52, cx: sx * 0.16, yBot: 0.13, yTop: 0.37, rx: 0.095, botScale: 0.85, shoulderScale: 0.92 },
    { z: -1.16, cx: sx * 0.25, yBot: 0.13, yTop: 0.43, rx: 0.145, botScale: 0.74, shoulderScale: 0.95 },
    { z: -0.78, cx: sx * 0.37, yBot: 0.14, yTop: 0.48, rx: 0.205, botScale: 0.64, shoulderScale: 0.98 },
    { z: -0.35, cx: sx * 0.50, yBot: 0.17, yTop: 0.54, rx: 0.250, botScale: 0.58, shoulderScale: 1.02 },
    { z: 0.12, cx: sx * 0.55, yBot: 0.22, yTop: 0.55, rx: 0.255, botScale: 0.56, shoulderScale: 1.02 },
    { z: 0.44, cx: sx * 0.53, yBot: 0.27, yTop: 0.53, rx: 0.235, botScale: 0.66, shoulderScale: 0.98 },
    { z: 0.58, cx: sx * 0.51, yBot: 0.30, yTop: 0.51, rx: 0.205, botScale: 0.76, shoulderScale: 0.96 },
  ], 18, 'auto');
  const sidepodL = makeSidepodGeo(-1);
  const sidepodR = makeSidepodGeo(1);

  // 3. Engine Cover Spine & Roll-Hoop + Tapered Shark Fin
  const engCoverGeo = buildBodyLoftGeo([
    { z: -1.88, yBot: 0.16, yTop: 0.43, rx: 0.155, botScale: 0.88, shoulderScale: 0.95 },
    { z: -1.44, yBot: 0.19, yTop: 0.56, rx: 0.195, botScale: 0.86, shoulderScale: 0.94 },
    { z: -0.92, yBot: 0.23, yTop: 0.76, rx: 0.215, botScale: 0.84, shoulderScale: 0.92 },
    { z: -0.44, yBot: 0.29, yTop: 0.96, rx: 0.195, botScale: 0.86, shoulderScale: 0.92 },
    { z: -0.18, yBot: 0.50, yTop: 1.01, rx: 0.155, botScale: 0.90, shoulderScale: 0.95 },
  ], 16, 'auto');

  const finShape = new THREE.Shape();
  finShape.moveTo(-0.30, 0.99);
  finShape.lineTo(-1.66, 0.61);
  finShape.lineTo(-1.76, 0.42);
  finShape.lineTo(-0.36, 0.73);
  finShape.closePath();
  const sharkFinGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  sharkFinGeo.rotateY(-Math.PI / 2);
  sharkFinGeo.translate(0.013, 0, 0);
  // Project shark fin UVs squarely onto the "01" side-profile half (u: 0.68..0.96, v: 0.60..0.92)
  {
    const pos = sharkFinGeo.attributes.position;
    const uv = sharkFinGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const pz = pos.getZ(i);
      const py = pos.getY(i);
      const u = THREE.MathUtils.clamp(0.68 + (-pz - 0.30) / 1.50 * 0.28, 0.66, 0.98);
      const v = THREE.MathUtils.clamp(0.62 + (py - 0.42) / 0.60 * 0.30, 0.58, 0.96);
      uv.setXY(i, u, v);
    }
  }

  // 4. Contoured Ground-Effect Carbon Floor & Bargeboard Curl Edge
  const flShape = new THREE.Shape();
  flShape.moveTo(-0.24, -1.84);
  flShape.lineTo(-0.42, -1.24);
  flShape.lineTo(-0.77, -0.88);
  flShape.lineTo(-0.79, 0.46);
  flShape.lineTo(-0.35, 0.88);
  flShape.lineTo(0.35, 0.88);
  flShape.lineTo(0.79, 0.46);
  flShape.lineTo(0.77, -0.88);
  flShape.lineTo(0.42, -1.24);
  flShape.lineTo(0.24, -1.84);
  flShape.closePath();
  const floorGeo = new THREE.ExtrudeGeometry(flShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.010,
    bevelSegments: 1,
  });
  floorGeo.rotateX(Math.PI / 2);
  floorGeo.translate(0, 0.105, 0);

  // 5. Cambered Airfoil Wings (4-element Front Wing + Dual-element Rear Wing + Beam Wing)
  const fwMainGeo = buildAirfoilWingGeo(1.94, 0.18, 0.018, 0.022, 0.10, 0.01);
  const fwFlap1Geo = buildAirfoilWingGeo(1.90, 0.13, 0.016, 0.018, 0.11, 0.015);
  const fwFlap2Geo = buildAirfoilWingGeo(1.86, 0.11, 0.014, 0.016, 0.12, 0.020);
  const fwFlap3Geo = buildAirfoilWingGeo(1.80, 0.09, 0.012, 0.014, 0.13, 0.025);

  const rwMainGeo = buildAirfoilWingGeo(1.56, 0.24, 0.026, 0.026, 0.02, 0.015);
  const rwDrsGeo = buildAirfoilWingGeo(1.54, 0.16, 0.020, 0.020, 0.02, 0.015);
  const beamWingGeo = buildAirfoilWingGeo(1.06, 0.18, 0.016, 0.018, 0.03, 0.0);

  // 6. Front-Wheel Carbon Aero Brows (ground-effect wheel wake deflectors)
  const wheelBrowGeo = new THREE.CylinderGeometry(0.415, 0.415, 0.16, 14, 1, true, -0.35, 1.85);
  wheelBrowGeo.rotateZ(Math.PI / 2);

  // 7. Curved Slender Halo & Endplates (clear driver sightline above sculpted wheel in Cockpit View!)
  const haloMainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.23, 0.70, -0.22),
    new THREE.Vector3(-0.26, 0.84, 0.08),
    new THREE.Vector3(-0.15, 0.89, 0.34),
    new THREE.Vector3(0.0, 0.89, 0.40),
    new THREE.Vector3(0.15, 0.89, 0.34),
    new THREE.Vector3(0.26, 0.84, 0.08),
    new THREE.Vector3(0.23, 0.70, -0.22),
  ]);
  const haloLoopGeo = new THREE.TubeGeometry(haloMainCurve, 24, 0.022, 8, false);
  const haloPillarCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, 0.62),
    new THREE.Vector3(0, 0.74, 0.50),
    new THREE.Vector3(0, 0.89, 0.39),
  ]);
  const haloPillarGeo = new THREE.TubeGeometry(haloPillarCurve, 8, 0.017, 8, false);

  const rwEpShape = new THREE.Shape();
  rwEpShape.moveTo(-0.26, -0.28);
  rwEpShape.lineTo(0.22, -0.23);
  rwEpShape.quadraticCurveTo(0.28, 0.02, 0.21, 0.23);
  rwEpShape.lineTo(-0.20, 0.25);
  rwEpShape.quadraticCurveTo(-0.28, 0.04, -0.26, -0.28);
  rwEpShape.closePath();
  const rwEndplateGeo = new THREE.ExtrudeGeometry(rwEpShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 1,
  });
  rwEndplateGeo.rotateY(-Math.PI / 2);
  rwEndplateGeo.translate(0.013, 0, 0);

  const fwEpShape = new THREE.Shape();
  fwEpShape.moveTo(-0.30, -0.02);
  fwEpShape.lineTo(0.30, -0.02);
  fwEpShape.quadraticCurveTo(0.28, 0.16, 0.12, 0.22);
  fwEpShape.lineTo(-0.22, 0.23);
  fwEpShape.quadraticCurveTo(-0.32, 0.12, -0.30, -0.02);
  fwEpShape.closePath();
  const fwEndplateGeo = new THREE.ExtrudeGeometry(fwEpShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 1,
  });
  fwEndplateGeo.rotateY(-Math.PI / 2);
  fwEndplateGeo.translate(0.012, 0, 0);

  // 8. Rounded-Profile Lathe Slick Tyres & Forged 12-Spoke Rim Flange
  const makeF1TyreGeo = (R, width) => {
    const hw = width * 0.5;
    const rRim = R * 0.61;
    const pts = [
      new THREE.Vector2(rRim, -hw * 0.88),
      new THREE.Vector2(R * 0.89, -hw * 0.98),
      new THREE.Vector2(R * 0.985, -hw * 0.82),
      new THREE.Vector2(R, -hw * 0.50),
      new THREE.Vector2(R, hw * 0.50),
      new THREE.Vector2(R * 0.985, hw * 0.82),
      new THREE.Vector2(R * 0.89, hw * 0.98),
      new THREE.Vector2(rRim, hw * 0.88),
      new THREE.Vector2(rRim * 0.92, hw * 0.30),
      new THREE.Vector2(rRim * 0.92, -hw * 0.30),
    ];
    const g = new THREE.LatheGeometry(pts, 28);
    g.rotateZ(Math.PI / 2);
    return g;
  };
  const fTyreGeo = makeF1TyreGeo(0.35, 0.34);
  const rTyreGeo = makeF1TyreGeo(0.36, 0.42);
  const fRimBarrelGeo = new THREE.CylinderGeometry(0.214, 0.214, 0.24, 18);
  fRimBarrelGeo.rotateZ(Math.PI / 2);
  const rRimBarrelGeo = new THREE.CylinderGeometry(0.220, 0.220, 0.30, 18);
  rRimBarrelGeo.rotateZ(Math.PI / 2);
  const rimLipGeo = new THREE.TorusGeometry(0.208, 0.012, 6, 22);
  rimLipGeo.rotateY(Math.PI / 2);

  HERO_GEO_CACHE = {
    noseMonoGeo, sidepodL, sidepodR, engCoverGeo, sharkFinGeo, floorGeo,
    fwMainGeo, fwFlap1Geo, fwFlap2Geo, fwFlap3Geo, rwMainGeo, rwDrsGeo, beamWingGeo,
    wheelBrowGeo, haloLoopGeo, haloPillarGeo, rwEndplateGeo, fwEndplateGeo,
    fTyreGeo, rTyreGeo, fRimBarrelGeo, rRimBarrelGeo, rimLipGeo,
  };
  return HERO_GEO_CACHE;
}

export function buildF1HeroCar(veh, liveryKeyOrName = 'f1-01', shared = {}) {
  const R = getF1HeroResources(shared);
  const G = getF1HeroGeos();
  const liveryKey = F1_LIVERIES[liveryKeyOrName] ? liveryKeyOrName : resolveF1LiveryKey(liveryKeyOrName, veh.paintColor);
  const L = getF1LiveryMats(liveryKey, R);

  // 1. Silhouette-Matched Ground Contact Shadow Plane (baked 256px AO, zero Z-fighting)
  const shGeo = new THREE.PlaneGeometry(2.55, 5.40);
  shGeo.rotateX(-Math.PI / 2);
  const sh = new THREE.Mesh(shGeo, R.shadowMat);
  sh.position.set(0, 0.018, 0.12);
  sh.userData.noSSAO = true;
  veh.group.add(sh);

  // 2. Main Sculpted Monocoque, Nose Cone, Twin Pitot Tubes & First-Render PMREM Trigger
  const monoMesh = new THREE.Mesh(G.noseMonoGeo, L.paintMat);
  monoMesh.castShadow = true;
  monoMesh.receiveShadow = true;
  monoMesh.onBeforeRender = (renderer) => {
    R.ensurePMREM(renderer);
  };
  veh.chassisVisual.add(monoMesh);

  for (const px of [-0.028, 0.028]) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.09, 6), R.titaniumMat);
    stem.position.set(px, 0.51, 1.48);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.12, 6), R.titaniumMat);
    tip.rotation.x = Math.PI / 2;
    tip.position.set(px, 0.555, 1.54);
    veh.chassisVisual.add(stem, tip);
  }

  // 3. Recessed Carbon Cockpit Tub, Headrest, Windscreen Lip, Halo + Collar & Mirrors
  const tubFloor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.80), R.carbonMat);
  tubFloor.position.set(0, 0.12, 0.06);
  const tubBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.10), R.carbonMat);
  tubBack.position.set(0, 0.36, -0.30);
  const headrest = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.052, 8, 14, Math.PI), R.darkIntakeMat);
  headrest.rotation.x = Math.PI / 2;
  headrest.rotation.z = Math.PI;
  headrest.position.set(0, 0.64, -0.10);
  const windLip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.24, 0.075, 12, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    R.glassLipMat
  );
  windLip.position.set(0, 0.60, 0.44);
  windLip.rotation.x = -0.35;
  const haloLoop = new THREE.Mesh(G.haloLoopGeo, R.carbonMat);
  const haloPillar = new THREE.Mesh(G.haloPillarGeo, R.carbonMat);
  veh.chassisVisual.add(tubFloor, tubBack, headrest, windLip, haloLoop, haloPillar);

  for (const sx of [-1, 1]) {
    const hCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.05, 8), R.titaniumMat);
    hCollar.position.set(sx * 0.23, 0.67, -0.22);
    hCollar.rotation.x = 0.35;
    veh.chassisVisual.add(hCollar);

    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(sx * 0.28, 0.59, 0.42), new THREE.Vector3(sx * 0.46, 0.635, 0.42), 0.020, 0.007), R.carbonMat));
    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(sx * 0.46, 0.51, 0.46), new THREE.Vector3(sx * 0.46, 0.635, 0.42), 0.016, 0.006), R.carbonMat));
    const mPod = new THREE.Mesh(remapSolidUV(new THREE.CapsuleGeometry(0.030, 0.088, 4, 8), 0.045, 0.022), L.paintMat);
    mPod.rotation.z = Math.PI / 2;
    mPod.scale.set(1.0, 1.0, 1.15);
    mPod.position.set(sx * 0.47, 0.64, 0.42);
    const mBezel = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.050, 0.026), R.carbonMat);
    mBezel.position.set(sx * 0.47, 0.64, 0.394);
    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.038), L.visorMat);
    mGlass.rotation.y = Math.PI;
    mGlass.position.set(sx * 0.47, 0.64, 0.380);
    veh.chassisVisual.add(mPod, mBezel, mGlass);
  }

  // 4. Sculpted Sidepods, Recessed Radiator Mouths, Engine Cover, Shark Fin & T-Cam Pod
  const podL = new THREE.Mesh(G.sidepodL, L.paintMat);
  const podR = new THREE.Mesh(G.sidepodR, L.paintMat);
  const engCover = new THREE.Mesh(G.engCoverGeo, L.paintMat);
  const sharkFin = new THREE.Mesh(G.sharkFinGeo, L.paintMat);
  veh.chassisVisual.add(podL, podR, engCover, sharkFin);

  for (const sx of [-1, 1]) {
    const podMouth = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.145, 0.09), R.darkIntakeMat);
    podMouth.position.set(sx * 0.51, 0.40, 0.54);
    const podLip = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.028, 0.18), R.carbonMat);
    podLip.position.set(sx * 0.52, 0.295, 0.59);
    for (let g = 0; g < 4; g++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, 0.03), R.darkIntakeMat);
      gill.position.set(sx * 0.42, 0.538, -0.05 - g * 0.14);
      gill.rotation.y = sx * -0.25;
      veh.chassisVisual.add(gill);
    }
    veh.chassisVisual.add(podMouth, podLip);
  }

  // Airbox Intake + Carbon T-Cam Pod with Dual Side Lenses + Livery Top Identification Strip
  const airboxIntake = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.14, 0.11), R.darkIntakeMat);
  airboxIntake.position.set(0, 0.90, -0.15);
  const tCamStem = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.08, 0.05), R.carbonMat);
  tCamStem.position.set(0, 1.03, -0.26);
  const tCamBar = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.030, 0.065), R.carbonMat);
  tCamBar.position.set(0, 1.07, -0.26);
  const tCamTopStrip = new THREE.Mesh(remapSolidUV(new THREE.BoxGeometry(0.16, 0.010, 0.068), 0.045, 0.022), L.paintMat);
  tCamTopStrip.position.set(0, 1.088, -0.26);
  veh.chassisVisual.add(airboxIntake, tCamStem, tCamBar, tCamTopStrip);
  for (const sx of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.072, 8), L.visorMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(sx * 0.125, 1.07, -0.26);
    veh.chassisVisual.add(lens);
  }

  // 5. Carbon Undertray, Edge Wing Curls, Venturi Strakes, Aero Wheel Brows & Rear Diffuser
  const floor = new THREE.Mesh(G.floorGeo, R.carbonMat);
  floor.receiveShadow = true;
  veh.chassisVisual.add(floor);

  for (const sx of [-1, 1]) {
    const edgeWing = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.052, 1.28), R.carbonMat);
    edgeWing.position.set(sx * 0.785, 0.125, -0.20);
    edgeWing.rotation.z = sx * -0.18;
    const bargeStrake = new THREE.Mesh(remapSolidUV(new THREE.BoxGeometry(0.028, 0.135, 0.28), 0.045, 0.022), L.paintMat);
    bargeStrake.position.set(sx * 0.69, 0.175, 0.56);
    bargeStrake.rotation.y = sx * 0.24;
    const venturiFence = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.095, 0.34), R.carbonMat);
    venturiFence.position.set(sx * 0.48, 0.145, 0.68);
    venturiFence.rotation.y = sx * 0.14;
    const brow = new THREE.Mesh(G.wheelBrowGeo, R.carbonMat);
    brow.position.set(sx * 0.72, 0.35, 1.48);
    brow.rotation.y = sx > 0 ? 0.15 : -0.15;
    veh.chassisVisual.add(edgeWing, bargeStrake, venturiFence, brow);
  }

  // Ground-effect rear Venturi diffuser tunnel shell + recessed strakes flush inside tunnel + floor winglet stays
  const diffSlope = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.036, 0.56), R.carbonMat);
  diffSlope.position.set(0, 0.19, -1.96);
  diffSlope.rotation.x = 0.28;
  const diffBridge = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.030, 0.24), R.carbonMat);
  diffBridge.position.set(0, 0.115, -1.78);
  veh.chassisVisual.add(diffSlope, diffBridge);
  for (const sx of [-1, 1]) {
    const diffWall = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.145, 0.54), R.carbonMat);
    diffWall.position.set(sx * 0.43, 0.175, -1.96);
    const stay = new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(sx * 0.46, 0.125, -1.16), new THREE.Vector3(sx * 0.72, 0.115, -0.96), 0.011, 0.008), R.titaniumMat);
    veh.chassisVisual.add(diffWall, stay);
  }
  for (const fx of [-0.26, -0.09, 0.09, 0.26]) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.088, 0.46), R.carbonMat);
    strake.position.set(fx, 0.175, -1.97);
    strake.rotation.x = 0.28;
    veh.chassisVisual.add(strake);
  }
  const heatBay = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.23, 0.44), R.foilMat);
  heatBay.position.set(0, 0.32, -1.98);
  const crashShroud = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.16, 0.29), R.carbonMat);
  crashShroud.position.set(0, 0.42, -2.07);
  const tailPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.28, 14, 1, false), R.bluedTiMat);
  tailPipe.rotation.x = Math.PI / 2;
  tailPipe.position.set(0, 0.44, -2.11);
  const tailBore = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.06, 12), R.darkIntakeMat);
  tailBore.rotation.x = Math.PI / 2;
  tailBore.position.set(0, 0.44, -2.225);
  veh.chassisVisual.add(heatBay, crashShroud, tailPipe, tailBore);
  for (const wx of [-0.074, 0.074]) {
    const wg = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.24, 8), R.bluedTiMat);
    wg.rotation.x = Math.PI / 2;
    wg.position.set(wx, 0.405, -2.105);
    veh.chassisVisual.add(wg);
  }

  const rainBezel = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.19, 0.052), R.carbonMat);
  rainBezel.position.set(0, 0.29, -2.20);
  veh.taillightLensMat = new THREE.MeshStandardMaterial({ color: 0x881313, emissive: 0xdc2626, emissiveIntensity: 0.95 });
  const rainLeds = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.148, 0.058), veh.taillightLensMat);
  rainLeds.position.set(0, 0.29, -2.205);
  veh.chassisVisual.add(rainBezel, rainLeds);

  // 6. 4-Element Cambered Front Wing + Slot-Gap Brackets + Nose Pylons + Diveplanes (symmetric x=0, ground-clearance safe)
  const fwMain = new THREE.Mesh(G.fwMainGeo, R.carbonMat);
  fwMain.position.set(0, 0.155, 2.56);
  fwMain.castShadow = true;
  const fwF1 = new THREE.Mesh(remapSolidUV(G.fwFlap1Geo, 0.045, 0.022), L.paintMat);
  fwF1.position.set(0, 0.185, 2.43);
  fwF1.rotation.x = -0.14;
  const fwF2 = new THREE.Mesh(remapSolidUV(G.fwFlap2Geo, 0.045, 0.022), L.paintMat);
  fwF2.position.set(0, 0.218, 2.32);
  fwF2.rotation.x = -0.24;
  const fwF3 = new THREE.Mesh(remapSolidUV(G.fwFlap3Geo, 0.018, 0.022), L.paintMat);
  fwF3.position.set(0, 0.248, 2.23);
  fwF3.rotation.x = -0.32;
  veh.chassisVisual.add(fwMain, fwF1, fwF2, fwF3);

  for (const sx of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.24), R.carbonMat);
    pylon.position.set(sx * 0.082, 0.205, 2.38);
    const fwEp = new THREE.Mesh(remapSolidUV(G.fwEndplateGeo, 0.045, 0.022), L.paintMat);
    fwEp.position.set(sx * 0.97, 0.15, 2.40);
    fwEp.rotation.z = sx * 0.10;
    const diveplane = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.17), R.carbonMat);
    diveplane.position.set(sx * 1.00, 0.235, 2.38);
    diveplane.rotation.x = -0.18;
    veh.chassisVisual.add(pylon, fwEp, diveplane);
    for (const bx of [0.32, 0.68]) {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.072, 0.22), R.carbonMat);
      brk.position.set(sx * bx, 0.202, 2.38);
      veh.chassisVisual.add(brk);
    }
  }

  // 7. Dual-Element Cambered Rear Wing + Beam Wing + DRS Actuator Pod & Links + Swan-Neck
  const beamWing = new THREE.Mesh(G.beamWingGeo, R.carbonMat);
  beamWing.position.set(0, 0.56, -2.08);
  beamWing.rotation.x = -0.18;
  const rwMain = new THREE.Mesh(G.rwMainGeo, R.carbonMat);
  rwMain.position.set(0, 0.87, -2.12);
  rwMain.rotation.x = -0.14;
  rwMain.castShadow = true;
  const drsPivot = new THREE.Group();
  drsPivot.position.set(0, 0.97, -2.23);
  const rwDrs = new THREE.Mesh(remapSolidUV(G.rwDrsGeo, 0.045, 0.022), L.paintMat);
  rwDrs.rotation.x = -0.44;
  rwDrs.castShadow = true;
  const rwDrsTrim = new THREE.Mesh(remapSolidUV(new THREE.BoxGeometry(1.48, 0.016, 0.05), 0.018, 0.022), L.paintMat);
  rwDrsTrim.position.set(0, 0.03, -0.04);
  rwDrsTrim.rotation.x = -0.44;
  drsPivot.add(rwDrs, rwDrsTrim);
  veh.drsFlapPivot = drsPivot;

  const drsPod = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.16, 4, 8), R.carbonMat);
  drsPod.rotation.x = Math.PI / 2;
  drsPod.position.set(0, 0.96, -2.16);
  for (const lx of [-0.016, 0.016]) {
    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(lx, 0.95, -2.21), new THREE.Vector3(lx, 1.00, -2.26), 0.012, 0.008), R.titaniumMat));
  }
  for (const sx of [-0.085, 0.085]) {
    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(sx, 0.42, -1.94), new THREE.Vector3(sx, 0.92, -2.10), 0.048, 0.020), R.carbonMat));
  }
  for (const sx of [-0.79, 0.79]) {
    const rwEp = new THREE.Mesh(G.rwEndplateGeo, R.carbonMat);
    rwEp.position.set(sx, 0.78, -2.15);
    const rwAccent = new THREE.Mesh(remapSolidUV(new THREE.BoxGeometry(0.032, 0.075, 0.34), 0.045, 0.022), L.paintMat);
    rwAccent.position.set(sx, 0.91, -2.16);
    veh.chassisVisual.add(rwEp, rwAccent);
  }
  veh.chassisVisual.add(beamWing, rwMain, drsPivot, drsPod);

  // 8. Sculpted F1 Butterfly Steering Wheel (Live Canvas OLED + Shift Paddles + Cockpit Gloved Hands)
  veh.steeringWheel = new THREE.Group();
  veh.steeringWheel.position.set(0, 0.57, 0.33);
  veh.steeringWheel.rotation.x = 0.28;

  const lcdCan = document.createElement('canvas');
  lcdCan.width = 256;
  lcdCan.height = 128;
  const lcdCtx = lcdCan.getContext('2d');
  const lcdTex = new THREE.CanvasTexture(lcdCan);
  lcdTex.colorSpace = THREE.SRGBColorSpace;
  const lcdMat = new THREE.MeshBasicMaterial({ map: lcdTex });

  const f1SwBar = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.135, 0.022), R.carbonMat);
  const f1SwTop = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.020, 0.026), R.carbonMat);
  f1SwTop.position.set(0, 0.068, 0);
  const f1SwBot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.024), R.carbonMat);
  f1SwBot.position.set(0, -0.068, 0);
  const f1SwFace = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.105), lcdMat);
  f1SwFace.rotation.y = Math.PI;
  f1SwFace.position.z = -0.013;
  veh.steeringWheel.add(f1SwBar, f1SwTop, f1SwBot, f1SwFace);

  const gloveBaseMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.78, metalness: 0.06 });
  const handsGrp = new THREE.Group();
  handsGrp.visible = false;
  for (const sx of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.072, 4, 8), R.carbonMat);
    grip.position.set(sx * 0.126, 0, 0.002);
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.008), R.titaniumMat);
    paddle.position.set(sx * 0.088, 0.016, 0.024);
    veh.steeringWheel.add(grip, paddle);

    // Gloved Driver Hand + Team Nomex Wrist Cuff molded directly onto 9-and-3 grips
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.12, 8), L.paintMat);
    cuff.rotation.x = Math.PI * 0.42;
    cuff.rotation.z = sx * 0.24;
    cuff.position.set(sx * 0.146, -0.034, -0.076);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.068, 0.046), gloveBaseMat);
    palm.position.set(sx * 0.130, 0.002, -0.008);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.024, 3, 6), L.paintMat);
    thumb.rotation.z = sx * -0.82;
    thumb.position.set(sx * 0.104, 0.024, -0.022);
    handsGrp.add(cuff, palm, thumb);
  }
  veh.steeringWheel.add(handsGrp);
  veh.cockpitHandsGroup = handsGrp;
  veh._wheelLcdState = {
    ctx: lcdCtx,
    tex: lcdTex,
    lastMs: -1,
    sig: '',
    draw(kmh = 0, gear = 'N', rpmNorm = 0.04, ersPct = 100, drsOpen = false) {
      if (!lcdCtx) return;
      const nowM = typeof performance !== 'undefined' ? performance.now() : 0;
      const ledOnCount = Math.round(Math.max(0, Math.min(1, rpmNorm)) * 7);
      const sig = `${kmh}|${gear}|${ledOnCount}|${ersPct}|${drsOpen ? 1 : 0}`;
      if (sig === this.sig && (nowM - this.lastMs) < 90) return;
      if ((nowM - this.lastMs) < 55) return;
      this.sig = sig;
      this.lastMs = nowM;

      lcdCtx.fillStyle = '#11161e';
      lcdCtx.fillRect(0, 0, 256, 128);
      // 7 Top RPM Shift LEDs
      const ledCols = ['#22c55e', '#22c55e', '#eab308', '#eab308', '#ef4444', '#ef4444', '#e879f9'];
      for (let i = 0; i < 7; i++) {
        lcdCtx.fillStyle = i < ledOnCount ? ledCols[i] : '#232a35';
        lcdCtx.fillRect(58 + i * 20, 7, 15, 9);
      }
      // Central Telemetry OLED Box
      lcdCtx.fillStyle = '#071019';
      lcdCtx.fillRect(62, 22, 132, 68);
      lcdCtx.strokeStyle = drsOpen ? '#22c55e' : '#38bdf8';
      lcdCtx.lineWidth = 2;
      lcdCtx.strokeRect(62, 22, 132, 68);
      lcdCtx.fillStyle = '#fde047';
      lcdCtx.font = 'bold 34px monospace';
      lcdCtx.textAlign = 'center';
      lcdCtx.textBaseline = 'middle';
      lcdCtx.fillText(String(gear || 'N'), 96, 48);
      lcdCtx.fillStyle = '#f8fafc';
      lcdCtx.font = 'bold 24px monospace';
      lcdCtx.fillText(String(kmh).padStart(3, ' '), 156, 44);
      lcdCtx.fillStyle = '#7dd3fc';
      lcdCtx.font = 'bold 13px monospace';
      lcdCtx.fillText(`ERS ${ersPct}%${drsOpen ? ' DRS' : ''}`, 128, 76);
      // Colored Rotary Knobs on lower wheel
      for (const [kx, ky, col] of [[52, 106, '#ef4444'], [98, 108, '#eab308'], [158, 108, '#3b82f6'], [204, 106, '#22c55e']]) {
        lcdCtx.fillStyle = col;
        lcdCtx.beginPath();
        lcdCtx.arc(kx, ky, 10, 0, Math.PI * 2);
        lcdCtx.fill();
      }
      lcdTex.needsUpdate = true;
    },
  };
  veh._wheelLcdState.draw(0, 'N', 0.04, 100, false);
  veh.chassisVisual.add(veh.steeringWheel);

  veh.heroHelmet = new THREE.Group();
  veh.heroHelmet.position.set(0, 1.12, -0.02);
  const hShell = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 14), L.helmetMat);
  hShell.scale.set(0.95, 0.98, 1.14);
  const hSpoiler = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.042, 0.10), R.carbonMat);
  hSpoiler.position.set(0, 0.04, -0.11);
  hSpoiler.rotation.x = 0.28;
  const hVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.126, 0.128, 0.072, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    L.visorMat
  );
  hVisor.position.set(0, 0.01, 0.032);
  const neckCollar = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.032, 6, 12), R.nomexMat);
  neckCollar.rotation.x = Math.PI / 2;
  neckCollar.position.set(0, -0.14, -0.01);
  veh.heroHelmet.add(hShell, hSpoiler, hVisor, neckCollar);
  for (const sx of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.022, 0.24), L.harnessMat);
    strap.position.set(sx * 0.095, -0.22, 0.04);
    strap.rotation.x = 0.42;
    veh.heroHelmet.add(strap);
  }
  mergeStaticSubtree(veh.heroHelmet);
  veh.heroHelmet.visible = false;
  veh.group.add(veh.heroHelmet);

  // 9. Airfoil Carbon Wishbones, Pushrods, Track-Rods, Clevis Collars, Forged 12-Spoke Rims & Ceramic Brakes
  const wg = buildHeroWheelGeos(G, L.cfg.nutHex);
  const carDiscMat = R.discMat.clone();
  veh.f1BrakeDiscMat = carDiscMat;
  const discGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.028, 16);
  discGeo.rotateZ(Math.PI / 2);
  const ductGeo = new THREE.BoxGeometry(0.052, 0.25, 0.21);
  const clevisGeo = new THREE.BoxGeometry(0.036, 0.032, 0.045);

  for (const [wx, wz, isRear] of [[-0.88, 1.48, false], [0.88, 1.48, false], [-0.92, -1.42, true], [0.92, -1.42, true]]) {
    const sx = wx > 0 ? 1 : -1;
    const wy = isRear ? 0.36 : 0.35;
    const hubX = sx * (Math.abs(wx) - 0.16);
    const monoX = isRear ? sx * 0.16 : sx * 0.21;

    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(monoX, wy + 0.05, wz + 0.13), new THREE.Vector3(hubX, wy + 0.03, wz), 0.044, 0.014), R.carbonMat));
    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(monoX, wy + 0.05, wz - 0.15), new THREE.Vector3(hubX, wy + 0.03, wz), 0.044, 0.014), R.carbonMat));
    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(monoX, wy - 0.08, wz + 0.11), new THREE.Vector3(hubX, wy - 0.04, wz), 0.040, 0.014), R.carbonMat));
    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(monoX, wy - 0.08, wz - 0.13), new THREE.Vector3(hubX, wy - 0.04, wz), 0.040, 0.014), R.carbonMat));
    veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(monoX, isRear ? wy + 0.12 : wy - 0.09, wz - 0.02), new THREE.Vector3(hubX, isRear ? wy - 0.03 : wy + 0.05, wz), 0.028, 0.011), R.carbonMat));
    if (!isRear) {
      veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(monoX, wy, wz - 0.05), new THREE.Vector3(hubX, wy, wz - 0.07), 0.024, 0.010), R.titaniumMat));
    } else {
      veh.chassisVisual.add(new THREE.Mesh(buildAeroStrutGeo(new THREE.Vector3(sx * 0.14, wy, wz), new THREE.Vector3(hubX, wy, wz), 0.032, 0.032), R.titaniumMat));
    }

    const clevU = new THREE.Mesh(clevisGeo, R.titaniumMat);
    clevU.position.set(monoX, wy + 0.05, wz);
    const clevL = new THREE.Mesh(clevisGeo, R.titaniumMat);
    clevL.position.set(monoX, wy - 0.08, wz);
    veh.chassisVisual.add(clevU, clevL);

    const bDuct = new THREE.Mesh(ductGeo, R.carbonMat);
    bDuct.position.set(hubX + sx * 0.02, wy, wz);
    const bDisc = new THREE.Mesh(discGeo, carDiscMat);
    bDisc.position.set(hubX + sx * 0.055, wy, wz);
    const bCal = new THREE.Mesh(remapSolidUV(new THREE.BoxGeometry(0.042, 0.095, 0.072), 0.045, 0.022), L.paintMat);
    bCal.position.set(hubX + sx * 0.055, wy + 0.075, wz - 0.095);
    veh.chassisVisual.add(bDuct, bDisc, bCal);

    const hw = isRear ? 0.21 : 0.17;
    const wGrp = new THREE.Group();
    const tyre = new THREE.Mesh(isRear ? G.rTyreGeo : G.fTyreGeo, L.tyreMat);
    tyre.castShadow = true;
    const barrel = new THREE.Mesh(isRear ? wg.gunBarrelR : wg.gunBarrelF, R.rimMat);
    const rimLip = new THREE.Mesh(wg.lip, R.rimMat);
    rimLip.position.x = sx * (hw * 0.72);
    wGrp.add(tyre, barrel, rimLip);

    const spokeX = sx * (hw * 0.60);
    for (let k = 0; k < 6; k++) {
      const sp = new THREE.Mesh(wg.spoke, R.rimMat);
      sp.position.x = spokeX;
      sp.rotation.x = (k * Math.PI) / 6;
      wGrp.add(sp);
    }
    const lockCollar = new THREE.Mesh(wg.lockCollar, R.rimMat);
    lockCollar.position.x = sx * (hw * 0.70);
    const centerLock = new THREE.Mesh(wg.centerNut, R.rimMat);
    centerLock.position.x = sx * (hw * 0.80);
    wGrp.add(lockCollar, centerLock);

    mergeStaticSubtree(wGrp);
    if (!isRear) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wy, wz);
      steerPivot.add(wGrp);
      veh.group.add(steerPivot);
      if (!veh.frontWheelPivots) veh.frontWheelPivots = [];
      veh.frontWheelPivots.push(steerPivot);
    } else {
      wGrp.position.set(wx, wy, wz);
      veh.group.add(wGrp);
    }
    veh.wheels.push(wGrp);
  }

  veh.driverSeat.set(0, -0.17, -0.09);
  veh.passengerSeat.set(0, 0.28, -0.46);
  veh.radius = 2.05;
  veh.liveryKey = liveryKey;
  veh.f1LiveryKey = liveryKey;
  attachF1ExhaustFlame(veh, new THREE.Vector3(0, 0.44, -2.23));
}

export function buildHeroF101(veh, shared) {
  return buildF1HeroCar(veh, 'f1-01', shared);
}
