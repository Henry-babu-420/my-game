import * as THREE from 'three';
import { buildPBRMapsForWorld } from './PBRMaps.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTex(canvas, repeatX = 1, repeatY = 1, isColor = true, aniso = 2) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWorldTextures() {
  // Deterministic fast hash for repeatable crisp road grain without visual shimmer
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // 1. Dry Matte Sunlit Asphalt Road Texture (coarse basalt/granite aggregate, subtle wear, crisp lane markings)
  const roadC = makeCanvas(512, 512);
  const rctx = roadC.getContext('2d');
  rctx.fillStyle = '#474c54';
  rctx.fillRect(0, 0, 512, 512);

  // Subtle dusty Jharkhand shoulder blend along outer curb edge
  rctx.fillStyle = 'rgba(116, 102, 86, 0.24)';
  rctx.fillRect(0, 0, 18, 512);
  rctx.fillRect(494, 0, 18, 512);

  // Gentle dry longitudinal tire wear tracks (never pitch-black streaks)
  rctx.fillStyle = 'rgba(38, 41, 46, 0.22)';
  rctx.fillRect(80, 0, 44, 512);
  rctx.fillRect(156, 0, 44, 512);
  rctx.fillRect(312, 0, 44, 512);
  rctx.fillRect(388, 0, 44, 512);
  rctx.fillStyle = 'rgba(42, 46, 52, 0.14)';
  rctx.fillRect(116, 0, 48, 512);
  rctx.fillRect(348, 0, 48, 512);

  // Rich fine salt-and-pepper mineral crushed-stone aggregate speckle
  for (let i = 0; i < 42000; i++) {
    const shade = 56 + Math.floor(rand() * 44);
    const warm = rand() > 0.80 ? 5 : 0;
    const cool = rand() > 0.86 ? 4 : 0;
    rctx.fillStyle = `rgb(${shade + warm},${shade + 1},${shade + 2 + cool})`;
    rctx.fillRect(rand() * 512, rand() * 512, 1 + (rand() > 0.88 ? 1 : 0), 1);
  }

  // Subtle irregular dry hairline bitumen crack veins
  rctx.strokeStyle = 'rgba(28, 30, 34, 0.26)';
  rctx.lineWidth = 1.5;
  for (let cr = 0; cr < 5; cr++) {
    let cx = 44 + rand() * 424;
    let cy = rand() * 512;
    rctx.beginPath();
    rctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 34;
      cy += 18 + rand() * 28;
      rctx.lineTo(cx, cy);
    }
    rctx.stroke();
  }
  rctx.strokeStyle = 'rgba(32, 34, 38, 0.20)';
  rctx.beginPath();
  rctx.moveTo(0, 256); rctx.lineTo(512, 256);
  rctx.moveTo(256, 0); rctx.lineTo(256, 512);
  rctx.stroke();

  // Crisp, flat weathered white thermoplastic shoulder lines
  rctx.fillStyle = '#dde2e8';
  rctx.fillRect(18, 0, 8, 512);
  rctx.fillRect(486, 0, 8, 512);
  rctx.fillStyle = 'rgba(71, 76, 84, 0.26)';
  for (let i = 0; i < 360; i++) {
    rctx.fillRect(17 + rand() * 10, rand() * 512, 2 + rand() * 2, 2 + rand() * 4);
    rctx.fillRect(485 + rand() * 10, rand() * 512, 2 + rand() * 2, 2 + rand() * 4);
  }
  // Shoulder rumble hatch notches near outer edge
  rctx.fillStyle = 'rgba(205, 212, 220, 0.24)';
  for (let y = 0; y < 512; y += 32) {
    rctx.fillRect(14, y, 4, 14);
    rctx.fillRect(494, y, 4, 14);
  }

  // Multi-lane Double-Amber Boulevard Centerline + Crisp Dashed White Sub-Lane Dividers
  for (let y = 0; y < 512; y += 64) {
    // Crisp continuous/weathered double-amber center divider
    rctx.fillStyle = '#dba836';
    rctx.fillRect(247, y, 5, 64);
    rctx.fillRect(260, y, 5, 64);
    rctx.fillStyle = 'rgba(35, 38, 43, 0.30)';
    for (let s = 0; s < 14; s++) {
      rctx.fillRect(246 + rand() * 20, y + rand() * 64, 2 + rand() * 2, 2 + rand() * 3);
    }
  }
  // Dashed crisp white lane dividers splitting fast & slow lanes on both carriageways
  for (let y = 16; y < 512; y += 128) {
    rctx.fillStyle = '#dde3ea';
    rctx.fillRect(130, y, 6, 66);
    rctx.fillRect(376, y, 6, 66);
    rctx.fillStyle = 'rgba(34, 37, 42, 0.32)';
    for (let s = 0; s < 22; s++) {
      rctx.fillRect(129 + rand() * 8, y + rand() * 66, 2, 2 + rand() * 3);
      rctx.fillRect(375 + rand() * 8, y + rand() * 66, 2, 2 + rand() * 3);
    }
    rctx.fillStyle = '#ffe999';
    rctx.fillRect(253, y + 78, 6, 4);
  }
  const roadTex = finalizeTex(roadC, 1, 1, true, 4);

  // 1b. Lightweight Asphalt Aggregate Bump Relief Map
  const bumpC = makeCanvas(256, 256);
  const bumpCtx = bumpC.getContext('2d');
  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18000; i++) {
    const v = 90 + Math.floor(rand() * 88);
    bumpCtx.fillStyle = `rgb(${v},${v},${v})`;
    bumpCtx.fillRect(rand() * 256, rand() * 256, 1, 1);
  }
  const roadBumpTex = finalizeTex(bumpC, 1, 1, false, 2);

  // 1c. Realistic 4-Way Road Junction Texture (Dry Matte Asphalt, Crisp Crosswalks, Stop Lines)
  const drawIntersectionBase = (ctx) => {
    ctx.fillStyle = '#474c54';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24000; i++) {
      const shade = 56 + Math.floor(rand() * 44);
      ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
      ctx.fillRect(rand() * 512, rand() * 512, 1, 1);
    }
    // Subtle dry rubber turning tire scuffs across center box
    ctx.strokeStyle = 'rgba(34, 37, 42, 0.20)';
    ctx.lineWidth = 14;
    for (const [cx, cy, a0, a1] of [
      [0, 0, 0.12, 1.45], [512, 0, 1.69, 3.02],
      [512, 512, 3.26, 4.59], [0, 512, 4.83, 6.16],
    ]) {
      ctx.beginPath(); ctx.arc(cx, cy, 175, a0, a1); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 330, a0, a1); ctx.stroke();
    }
  };

  const drawZebraArm = (ctx, side) => {
    const paint = '#e0e5eb';
    const stripes = 7;
    if (side === 'N' || side === 'S') {
      const yZ = side === 'N' ? 14 : 446;
      const yStop = side === 'N' ? 78 : 426;
      ctx.fillStyle = paint;
      ctx.fillRect(28, yStop, 456, 8);
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = paint;
        ctx.fillRect(46 + i * 62, yZ, 34, 52);
        // Subtle dry tire wear over zebra paint
        ctx.fillStyle = 'rgba(70, 75, 83, 0.24)';
        for (let k = 0; k < 18; k++) {
          ctx.fillRect(46 + i * 62 + rand() * 34, yZ + rand() * 52, 2 + rand() * 3, 2 + rand() * 5);
        }
      }
    } else {
      const xZ = side === 'W' ? 14 : 446;
      const xStop = side === 'W' ? 78 : 426;
      ctx.fillStyle = paint;
      ctx.fillRect(xStop, 28, 8, 456);
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = paint;
        ctx.fillRect(xZ, 46 + i * 62, 52, 34);
        ctx.fillStyle = 'rgba(70, 75, 83, 0.24)';
        for (let k = 0; k < 18; k++) {
          ctx.fillRect(xZ + rand() * 52, 46 + i * 62 + rand() * 34, 2 + rand() * 5, 2 + rand() * 3);
        }
      }
    }
  };

  const junc4C = makeCanvas(512, 512);
  const j4ctx = junc4C.getContext('2d');
  drawIntersectionBase(j4ctx);
  drawZebraArm(j4ctx, 'N');
  drawZebraArm(j4ctx, 'S');
  drawZebraArm(j4ctx, 'E');
  drawZebraArm(j4ctx, 'W');
  const junctionTex = finalizeTex(junc4C, 1, 1, true, 4);

  // 1d. 3-Way T-Junction Texture (Through edge on North edge, Zebra Crossings on E/W/S arms)
  const juncTC = makeCanvas(512, 512);
  const jtctx = juncTC.getContext('2d');
  drawIntersectionBase(jtctx);
  jtctx.fillStyle = '#dfe4ea';
  jtctx.fillRect(0, 18, 512, 8); // Continuous through shoulder line on top side
  drawZebraArm(jtctx, 'S');
  drawZebraArm(jtctx, 'E');
  drawZebraArm(jtctx, 'W');
  const tJunctionTex = finalizeTex(juncTC, 1, 1, true, 4);

  // 1e. Railway Level Crossing Hazard Texture (Diagonal Yellow/Black Warning + Concrete Plate)
  const railC = makeCanvas(256, 256);
  const rlctx = railC.getContext('2d');
  rlctx.fillStyle = '#6f7377';
  rlctx.fillRect(0, 0, 256, 256);
  rlctx.fillStyle = '#33373d';
  rlctx.fillRect(0, 44, 256, 168);
  for (let x = -256; x < 512; x += 36) {
    rlctx.fillStyle = '#e0aa2b';
    rlctx.beginPath();
    rlctx.moveTo(x, 0); rlctx.lineTo(x + 18, 0); rlctx.lineTo(x + 42, 42); rlctx.lineTo(x + 24, 42);
    rlctx.closePath(); rlctx.fill();
    rlctx.beginPath();
    rlctx.moveTo(x, 214); rlctx.lineTo(x + 18, 214); rlctx.lineTo(x + 42, 256); rlctx.lineTo(x + 24, 256);
    rlctx.closePath(); rlctx.fill();
  }
  const railCrossingTex = finalizeTex(railC, 1, 1, true, 4);

  // 1f. Clean Sunlit Concrete Sidewalk Slabs (smooth architectural expansion joints, zero noisy tiles)
  const swC = makeCanvas(512, 512);
  const swctx = swC.getContext('2d');
  swctx.fillStyle = '#c4c8cd';
  swctx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const bx = col * 128;
      const by = row * 128;
      const warmShift = (row + col) % 2 === 0 ? 3 : -2;
      const shade = 194 + Math.floor(rand() * 10);
      swctx.fillStyle = `rgb(${shade + warmShift},${shade + 1},${shade - 1})`;
      swctx.fillRect(bx + 2, by + 2, 124, 124);
      // Soft broom finish concrete hairline streaks
      swctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      for (let s = 10; s < 120; s += 12) swctx.fillRect(bx + 6, by + s, 116, 1);
    }
  }
  for (let i = 0; i < 6500; i++) {
    const v = 166 + Math.floor(rand() * 42);
    swctx.fillStyle = `rgba(${v},${v},${v},0.12)`;
    swctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  swctx.strokeStyle = 'rgba(82, 86, 92, 0.34)';
  swctx.lineWidth = 3;
  for (let g = 0; g <= 512; g += 128) {
    swctx.beginPath(); swctx.moveTo(g, 0); swctx.lineTo(g, 512); swctx.stroke();
    swctx.beginPath(); swctx.moveTo(0, g); swctx.lineTo(512, g); swctx.stroke();
  }
  const sidewalkTex = finalizeTex(swC, 6, 1, true, 4);

  // 1g. High-Detail Indian Railways Brushed Concrete Platform Slab Texture (joints + foot-traffic wear)
  const platC = makeCanvas(512, 512);
  const pctx = platC.getContext('2d');
  pctx.fillStyle = '#8b9096';
  pctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 128) {
    for (let x = 0; x < 512; x += 128) {
      const v = 136 + Math.floor(rand() * 18);
      pctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
      pctx.fillRect(x + 2, y + 2, 124, 124);
      // Brushed hairline broom marks across slab
      pctx.fillStyle = 'rgba(215, 222, 228, 0.08)';
      for (let s = 6; s < 120; s += 8) pctx.fillRect(x + 4, y + s, 120, 1);
    }
  }
  // Subtle mineral spots & foot-traffic wear along waiting deck
  for (let i = 0; i < 24; i++) {
    pctx.fillStyle = rand() > 0.4 ? 'rgba(42, 46, 52, 0.14)' : 'rgba(92, 82, 68, 0.10)';
    pctx.beginPath();
    pctx.arc(rand() * 512, rand() * 512, 12 + rand() * 26, 0, Math.PI * 2);
    pctx.fill();
  }
  for (let i = 0; i < 18000; i++) {
    const v = 104 + Math.floor(rand() * 68);
    pctx.fillStyle = `rgba(${v},${v},${v - 2},0.25)`;
    pctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  // Expansion joint dark grooves
  pctx.strokeStyle = 'rgba(34, 38, 44, 0.55)';
  pctx.lineWidth = 3;
  for (let g = 0; g <= 512; g += 128) {
    pctx.beginPath(); pctx.moveTo(g, 0); pctx.lineTo(g, 512); pctx.stroke();
    pctx.beginPath(); pctx.moveTo(0, g); pctx.lineTo(512, g); pctx.stroke();
  }
  const platformTex = finalizeTex(platC, 4, 18, true, 4);

  // 2. Crisp Jharkhand Meadow Grass & Laterite Soil Flecks (512x512 multi-tone grain)
  const groundC = makeCanvas(512, 512);
  const gctx = groundC.getContext('2d');
  gctx.fillStyle = '#3b522c';
  gctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 260; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 8 + Math.random() * 24;
    const pick = Math.random();
    gctx.fillStyle = pick > 0.78
      ? 'rgba(104, 84, 52, 0.16)'
      : pick > 0.42
        ? 'rgba(72, 102, 42, 0.15)'
        : 'rgba(40, 66, 28, 0.16)';
    gctx.beginPath();
    gctx.arc(px, py, rad, 0, Math.PI * 2);
    gctx.fill();
  }
  for (let i = 0; i < 34000; i++) {
    const r = 46 + Math.floor(Math.random() * 44);
    const g = 68 + Math.floor(Math.random() * 46);
    const b = 30 + Math.floor(Math.random() * 24);
    gctx.fillStyle = `rgb(${r},${g},${b})`;
    gctx.fillRect(Math.random() * 512, Math.random() * 512, 1, 2);
  }
  const groundTex = finalizeTex(groundC, 130, 130, true, 4);

  // 3. Weathered Concrete (Chandil Dam, Curbs & Sidewalks)
  const concC = makeCanvas(256, 256);
  const cctx = concC.getContext('2d');
  cctx.fillStyle = '#8a8e90';
  cctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8000; i++) {
    const v = 108 + Math.floor(Math.random() * 44);
    cctx.fillStyle = `rgb(${v},${v},${v - 2})`;
    cctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  cctx.strokeStyle = 'rgba(32,35,38,0.22)';
  cctx.lineWidth = 2;
  for (let g = 0; g < 256; g += 64) {
    cctx.beginPath(); cctx.moveTo(0, g); cctx.lineTo(256, g); cctx.stroke();
    cctx.beginPath(); cctx.moveTo(g, 0); cctx.lineTo(g, 256); cctx.stroke();
  }
  const concreteTex = finalizeTex(concC, 6, 2, true, 2);

  // 4. Stucco Plaster Wall (subtle weathering, base plinth dampness & warm lime mottling) + Architectural Facade
  const brickC = makeCanvas(256, 256);
  const bctx = brickC.getContext('2d');
  bctx.fillStyle = '#d4c6b0';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const d = 182 + Math.floor(rand() * 38);
    bctx.fillStyle = `rgb(${d},${d - 12},${d - 28})`;
    bctx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  // Subtle vertical rain wash streaks & warm mineral patination
  for (let s = 0; s < 36; s++) {
    bctx.fillStyle = s % 2 === 0 ? 'rgba(92, 82, 68, 0.08)' : 'rgba(244, 238, 226, 0.09)';
    bctx.fillRect(rand() * 256, rand() * 140, 2 + rand() * 6, 30 + rand() * 95);
  }
  // Subtle darker weathered plinth/splash band at bottom of plastered walls
  const dampGrad = bctx.createLinearGradient(0, 178, 0, 256);
  dampGrad.addColorStop(0, 'rgba(66, 58, 48, 0)');
  dampGrad.addColorStop(1, 'rgba(54, 48, 40, 0.34)');
  bctx.fillStyle = dampGrad;
  bctx.fillRect(0, 178, 256, 78);
  const plasterTex = finalizeTex(brickC, 2, 2, true, 2);

  const facC = makeCanvas(512, 512);
  const fctx = facC.getContext('2d');
  fctx.fillStyle = '#d2c6b3';
  fctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 180 + Math.floor(rand() * 32);
    fctx.fillStyle = `rgb(${v},${v - 9},${v - 20})`;
    fctx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  // Ground-contact dampness & splash darkening gradient along facade base
  const fDamp = fctx.createLinearGradient(0, 448, 0, 512);
  fDamp.addColorStop(0, 'rgba(48, 44, 38, 0)');
  fDamp.addColorStop(1, 'rgba(38, 35, 30, 0.38)');
  fctx.fillStyle = fDamp;
  fctx.fillRect(0, 448, 512, 64);

  fctx.fillStyle = '#877e71';
  fctx.fillRect(0, 240, 512, 16);
  fctx.fillRect(0, 12, 512, 14);
  for (let wx = 44; wx < 460; wx += 112) {
    fctx.fillStyle = '#5c5349';
    fctx.fillRect(wx - 4, 52, 76, 12);
    fctx.fillStyle = '#1b2836';
    fctx.fillRect(wx, 64, 68, 92);
    const glG = fctx.createLinearGradient(wx, 64, wx + 68, 156);
    glG.addColorStop(0, 'rgba(130, 178, 220, 0.24)');
    glG.addColorStop(0.5, 'rgba(26, 44, 62, 0.08)');
    glG.addColorStop(1, 'rgba(90, 130, 168, 0.16)');
    fctx.fillStyle = glG;
    fctx.fillRect(wx, 64, 68, 92);
    fctx.strokeStyle = '#d8d0c4';
    fctx.lineWidth = 4;
    fctx.strokeRect(wx, 64, 68, 92);
    fctx.beginPath();
    fctx.moveTo(wx + 34, 64); fctx.lineTo(wx + 34, 156);
    fctx.moveTo(wx, 110); fctx.lineTo(wx + 68, 110);
    fctx.stroke();
  }
  for (let sx = 40; sx < 440; sx += 150) {
    fctx.fillStyle = '#474e57';
    fctx.fillRect(sx, 310, 110, 198);
    fctx.strokeStyle = '#2d3238';
    fctx.lineWidth = 2;
    for (let sy = 320; sy < 504; sy += 12) {
      fctx.beginPath(); fctx.moveTo(sx, sy); fctx.lineTo(sx + 110, sy); fctx.stroke();
    }
  }
  const buildingFacadeTex = finalizeTex(facC, 1, 1, true, 2);

  // 5. Vivid Blue Subarnarekha Dam Reservoir & River Water Texture
  const waterC = makeCanvas(256, 256);
  const wctx = waterC.getContext('2d');
  const wg = wctx.createLinearGradient(0, 0, 256, 256);
  wg.addColorStop(0, '#0c5ea8');
  wg.addColorStop(0.5, '#1377cc');
  wg.addColorStop(1, '#0b5496');
  wctx.fillStyle = wg;
  wctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    wctx.fillStyle = Math.random() > 0.42 ? 'rgba(130, 210, 255, 0.24)' : 'rgba(6, 48, 96, 0.22)';
    wctx.fillRect(Math.random() * 256, Math.random() * 256, 16 + Math.random() * 28, 2);
  }
  const waterTex = finalizeTex(waterC, 22, 22, true, 2);

  // 5b. Directional Flowing River Texture (Subarnarekha Canal & Tail Basin current)
  const rivC = makeCanvas(128, 256);
  const rvctx = rivC.getContext('2d');
  const rvg = rvctx.createLinearGradient(0, 0, 128, 0);
  rvg.addColorStop(0, '#0a4e8c');
  rvg.addColorStop(0.5, '#1986de');
  rvg.addColorStop(1, '#0a4e8c');
  rvctx.fillStyle = rvg;
  rvctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 480; i++) {
    rvctx.fillStyle = Math.random() > 0.38 ? 'rgba(175, 228, 255, 0.28)' : 'rgba(8, 52, 98, 0.22)';
    rvctx.fillRect(Math.random() * 128, Math.random() * 256, 2 + Math.random() * 3, 14 + Math.random() * 28);
  }
  const riverTex = finalizeTex(rivC, 2, 34, true, 2);

  // 6. White-Blue Spillway Waterfall Cascade Texture
  const fallC = makeCanvas(128, 256);
  const flctx = fallC.getContext('2d');
  const flg = flctx.createLinearGradient(0, 0, 0, 256);
  flg.addColorStop(0, '#389ee8');
  flg.addColorStop(0.45, '#82cef7');
  flg.addColorStop(1, '#e8f6ff');
  flctx.fillStyle = flg;
  flctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 650; i++) {
    flctx.fillStyle = Math.random() > 0.35 ? 'rgba(255, 255, 255, 0.52)' : 'rgba(28, 128, 210, 0.28)';
    flctx.fillRect(Math.random() * 128, Math.random() * 256, 2 + Math.random() * 4, 18 + Math.random() * 42);
  }
  const waterfallTex = finalizeTex(fallC, 1, 2, true, 2);

  // 7. National Airport Runway Asphalt (weathered aggregate + dual-bogie rubber touchdown skid streaks + drainage grooves)
  const rwyC = makeCanvas(512, 512);
  const rwCtx = rwyC.getContext('2d');
  rwCtx.fillStyle = '#1e2227';
  rwCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 32000; i++) {
    const shade = 22 + Math.floor(rand() * 30);
    rwCtx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
    rwCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  // Dual-bogie rubber touchdown tire skid marks (left track ~185-235, right track ~277-327) + nosewheel scuffs
  for (let s = 0; s < 38; s++) {
    const sideTrack = s % 2 === 0 ? 186 + rand() * 44 : 278 + rand() * 44;
    const len = 70 + rand() * 240;
    const y0 = rand() * (512 - len);
    const alpha = 0.22 + rand() * 0.30;
    rwCtx.fillStyle = `rgba(7, 8, 10, ${alpha.toFixed(2)})`;
    rwCtx.fillRect(sideTrack, y0, 4 + rand() * 7, len);
  }
  for (let s = 0; s < 14; s++) {
    const len = 60 + rand() * 160;
    rwCtx.fillStyle = `rgba(8, 9, 11, ${(0.18 + rand() * 0.20).toFixed(2)})`;
    rwCtx.fillRect(248 + rand() * 16, rand() * (512 - len), 3 + rand() * 4, len);
  }
  rwCtx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  rwCtx.lineWidth = 2;
  for (let y = 0; y < 512; y += 128) {
    rwCtx.beginPath(); rwCtx.moveTo(0, y); rwCtx.lineTo(512, y); rwCtx.stroke();
  }
  const runwayTex = finalizeTex(rwyC, 1, 6, true, 4);

  // 7b. Large-Scale Blended Airport Concrete Apron Slabs (natural pour variation, fine hairline expansion joints, oil stains & turn tire marks)
  const apC = makeCanvas(512, 512);
  const apCtx = apC.getContext('2d');
  apCtx.fillStyle = '#767c83';
  apCtx.fillRect(0, 0, 512, 512);
  // Subtle large-slab pour modulation (soft shade variation, zero checkerboard contrast)
  const slabTones = ['#797f86', '#72787f', '#7b8188', '#747a81'];
  for (let sy = 0; sy < 2; sy++) {
    for (let sx = 0; sx < 2; sx++) {
      apCtx.fillStyle = slabTones[(sy * 2 + sx) % slabTones.length];
      apCtx.fillRect(sx * 256, sy * 256, 256, 256);
    }
  }
  // Organic weathered concrete mottled washes & fine 1px mineral aggregate speckle
  for (let i = 0; i < 48; i++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rad = 26 + rand() * 52;
    const tone = rand() > 0.5 ? 'rgba(98,104,110,0.09)' : 'rgba(138,144,150,0.08)';
    apCtx.fillStyle = tone;
    apCtx.beginPath();
    apCtx.arc(px, py, rad, 0, Math.PI * 2);
    apCtx.fill();
  }
  for (let i = 0; i < 36000; i++) {
    const v = 104 + Math.floor(rand() * 34);
    apCtx.fillStyle = `rgb(${v},${v + 2},${v + 3})`;
    apCtx.fillRect(rand() * 512, rand() * 512, 1, 1);
  }
  // Subtle hairline expansion joints (faint thin seam only, no dark trench border)
  apCtx.strokeStyle = 'rgba(58, 63, 68, 0.16)';
  apCtx.lineWidth = 1;
  for (const g of [0, 256]) {
    apCtx.beginPath(); apCtx.moveTo(g, 0); apCtx.lineTo(g, 512); apCtx.stroke();
    apCtx.beginPath(); apCtx.moveTo(0, g); apCtx.lineTo(512, g); apCtx.stroke();
  }
  // Subtle aircraft APU/hydraulic oil patches & sweeping main-gear tire scrubbing arcs
  for (let o = 0; o < 6; o++) {
    const ox = 64 + rand() * 384;
    const oy = 64 + rand() * 384;
    const og = apCtx.createRadialGradient(ox, oy, 2, ox, oy, 16 + rand() * 20);
    og.addColorStop(0, 'rgba(24, 26, 28, 0.28)');
    og.addColorStop(0.55, 'rgba(34, 36, 40, 0.12)');
    og.addColorStop(1, 'rgba(34, 36, 40, 0)');
    apCtx.fillStyle = og;
    apCtx.beginPath();
    apCtx.arc(ox, oy, 38, 0, Math.PI * 2);
    apCtx.fill();
  }
  apCtx.strokeStyle = 'rgba(18, 20, 22, 0.16)';
  apCtx.lineWidth = 3;
  for (let t = 0; t < 5; t++) {
    apCtx.beginPath();
    apCtx.arc(rand() * 512, rand() * 512, 48 + rand() * 90, rand() * 3, rand() * 3 + 1.2);
    apCtx.stroke();
  }
  const airportApronTex = finalizeTex(apC, 3, 12, true, 4);

  // 8. Polished Airport Terrazzo Concourse Floor Grid
  const terC = makeCanvas(256, 256);
  const tCtx = terC.getContext('2d');
  tCtx.fillStyle = '#d8dde3';
  tCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 64) {
    for (let x = 0; x < 256; x += 64) {
      tCtx.fillStyle = ((x / 64 + y / 64) % 2 === 0) ? '#dde2e8' : '#cfd6de';
      tCtx.fillRect(x + 2, y + 2, 60, 60);
    }
  }
  tCtx.strokeStyle = 'rgba(72, 84, 96, 0.28)';
  tCtx.lineWidth = 2;
  for (let g = 0; g <= 256; g += 64) {
    tCtx.beginPath(); tCtx.moveTo(g, 0); tCtx.lineTo(g, 256); tCtx.stroke();
    tCtx.beginPath(); tCtx.moveTo(0, g); tCtx.lineTo(256, g); tCtx.stroke();
  }
  const terrazzoTex = finalizeTex(terC, 8, 22, true, 4);

  // 9. Aircraft Brushed Aluminum Fuselage Seams & Micro-Rivet Bump Map
  const airC = makeCanvas(256, 256);
  const aCtx = airC.getContext('2d');
  aCtx.fillStyle = '#f2f5f8';
  aCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    aCtx.fillStyle = (y / 32) % 2 === 0 ? 'rgba(225, 232, 240, 0.35)' : 'rgba(255, 255, 255, 0.25)';
    aCtx.fillRect(0, y, 256, 32);
    aCtx.fillStyle = 'rgba(90, 104, 120, 0.22)';
    aCtx.fillRect(0, y, 256, 1.5);
  }
  for (let x = 0; x < 256; x += 64) {
    aCtx.fillStyle = 'rgba(80, 96, 112, 0.20)';
    aCtx.fillRect(x, 0, 1.5, 256);
    for (let y = 6; y < 256; y += 10) {
      aCtx.fillStyle = 'rgba(70, 82, 98, 0.26)';
      aCtx.fillRect(x + 4, y, 1.5, 1.5);
    }
  }
  const aircraftPanelTex = finalizeTex(airC, 2, 2, true, 4);

  // 10. Bansi Paharpur Pink Sandstone (Ayodhya Nagara Temple Carved Ashlar, Fluted Bands & Natural Sediment)
  const sndC = makeCanvas(512, 512);
  const sCtx = sndC.getContext('2d');
  sCtx.fillStyle = '#c88062';
  sCtx.fillRect(0, 0, 512, 512);
  const rowH = 64;
  for (let row = 0; row < 8; row++) {
    const y0 = row * rowH;
    const cols = 4;
    const offset = row % 2 === 0 ? 0 : 64;
    const blockW = 512 / cols;
    for (let col = -1; col <= cols; col++) {
      const x0 = col * blockW + offset;
      const warm = Math.floor((rand() - 0.5) * 20);
      const r = Math.min(238, Math.max(176, 206 + warm));
      const g = Math.min(182, Math.max(114, 138 + Math.floor(warm * 0.72)));
      const b = Math.min(152, Math.max(88, 108 + Math.floor(warm * 0.56)));
      sCtx.fillStyle = `rgb(${r},${g},${b})`;
      sCtx.fillRect(x0 + 2, y0 + 2, blockW - 4, rowH - 4);
      // Chiselled sandstone ashlar bevel + dry mortar shadow
      sCtx.fillStyle = 'rgba(255, 226, 202, 0.24)';
      sCtx.fillRect(x0 + 4, y0 + 3, blockW - 8, 4);
      sCtx.fillStyle = 'rgba(104, 56, 38, 0.36)';
      sCtx.fillRect(x0 + 2, y0 + rowH - 4, blockW - 4, 3);
      // Vertical fluted ribbing & sacred lotus/chaitya arches on carved masonry courses
      if (row % 3 === 1) {
        sCtx.fillStyle = 'rgba(140, 74, 48, 0.26)';
        for (let px = x0 + 12; px < x0 + blockW - 10; px += 16) {
          sCtx.beginPath();
          sCtx.arc(px, y0 + rowH * 0.52, 5.5, 0, Math.PI, true);
          sCtx.fill();
        }
      } else if (row % 3 === 2) {
        sCtx.fillStyle = 'rgba(116, 60, 40, 0.16)';
        for (let gx = x0 + 10; gx < x0 + blockW - 8; gx += 12) {
          sCtx.fillRect(gx, y0 + 8, 4, rowH - 16);
        }
      }
    }
  }
  // Natural sedimentary sandstone stratification & subtle monsoon weathering
  for (let i = 0; i < 8500; i++) {
    sCtx.fillStyle = rand() > 0.48 ? 'rgba(255, 232, 210, 0.15)' : 'rgba(98, 52, 34, 0.16)';
    sCtx.fillRect(rand() * 512, rand() * 512, 2 + (rand() > 0.7 ? 2 : 0), 1);
  }
  const sandstoneTex = finalizeTex(sndC, 2, 2, true, 4);

  // 10b. Carved Nagara Sandstone Relief Bump Map (recessed joints, lotus arches, carved friezes)
  const sndBC = makeCanvas(512, 512);
  const sbCtx = sndBC.getContext('2d');
  sbCtx.fillStyle = '#969696';
  sbCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const y0 = row * 64;
    const offset = row % 2 === 0 ? 0 : 64;
    for (let col = -1; col <= 4; col++) {
      const x0 = col * 128 + offset;
      sbCtx.fillStyle = '#b8b8b8';
      sbCtx.fillRect(x0 + 4, y0 + 4, 120, 56);
      sbCtx.fillStyle = '#404040';
      sbCtx.fillRect(x0, y0, 128, 3);
      sbCtx.fillRect(x0, y0, 3, 64);
      if (row % 3 === 1) {
        sbCtx.fillStyle = '#d8d8d8';
        for (let px = x0 + 12; px < x0 + 114; px += 18) {
          sbCtx.beginPath();
          sbCtx.arc(px, y0 + 32, 6, 0, Math.PI, true);
          sbCtx.fill();
        }
      }
    }
  }
  for (let i = 0; i < 9000; i++) {
    const v = 90 + Math.floor(rand() * 80);
    sbCtx.fillStyle = `rgb(${v},${v},${v})`;
    sbCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const sandstoneBumpTex = finalizeTex(sndBC, 2, 2, false, 4);

  // 11. Makrana White Marble Floor & Sacred Inlay Geometric Grid (Garbhagriha & Mandaps)
  const mrbC = makeCanvas(512, 512);
  const mCtx = mrbC.getContext('2d');
  mCtx.fillStyle = '#f4efe6';
  mCtx.fillRect(0, 0, 512, 512);
  const tileSz = 128;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const bx = tx * tileSz;
      const by = ty * tileSz;
      mCtx.fillStyle = (tx + ty) % 2 === 0 ? '#f7f3eb' : '#ede6d8';
      mCtx.fillRect(bx + 2, by + 2, tileSz - 4, tileSz - 4);
      // Warm sandstone/gold diamond inlay inside marble slab
      mCtx.strokeStyle = 'rgba(196, 128, 72, 0.32)';
      mCtx.lineWidth = 2;
      mCtx.beginPath();
      mCtx.moveTo(bx + tileSz / 2, by + 16);
      mCtx.lineTo(bx + tileSz - 16, by + tileSz / 2);
      mCtx.lineTo(bx + tileSz / 2, by + tileSz - 16);
      mCtx.lineTo(bx + 16, by + tileSz / 2);
      mCtx.closePath();
      mCtx.stroke();
    }
  }
  // Subtle natural Makrana calcite veining
  mCtx.strokeStyle = 'rgba(168, 152, 134, 0.22)';
  mCtx.lineWidth = 1.5;
  for (let v = 0; v < 18; v++) {
    mCtx.beginPath();
    let vx = rand() * 512;
    let vy = rand() * 512;
    mCtx.moveTo(vx, vy);
    for (let k = 0; k < 5; k++) {
      vx += (rand() - 0.5) * 90;
      vy += (rand() - 0.5) * 90;
      mCtx.lineTo(vx, vy);
    }
    mCtx.stroke();
  }
  const marbleFloorTex = finalizeTex(mrbC, 4, 4, true, 4);

  // 12. Modern Corporate Tower Interior-Mapped Curtain Wall + Night Occupancy Emissive Map (2x2 High-Definition Bays)
  const corpC = makeCanvas(512, 512);
  const corpCtx = corpC.getContext('2d');
  const corpEmC = makeCanvas(512, 512);
  const corpEmCtx = corpEmC.getContext('2d');
  corpCtx.fillStyle = '#c4ccd4';
  corpCtx.fillRect(0, 0, 512, 512);
  corpEmCtx.fillStyle = '#000000';
  corpEmCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const x0 = col * 256 + 12;
      const y0 = row * 256 + 14;
      const pw = 232;
      const ph = 228;
      const litRoll = rand();
      const litWarm = litRoll > 0.36;

      // Deep smoked architectural tinted glass + subtle interior office depth & dark mullions (zero flat sky sticker!)
      const bg = corpCtx.createLinearGradient(x0, y0, x0, y0 + ph);
      if (litWarm) {
        bg.addColorStop(0, '#132738');
        bg.addColorStop(0.35, '#19354c');
        bg.addColorStop(0.75, '#0f2233');
        bg.addColorStop(1, '#08131d');
      } else {
        bg.addColorStop(0, '#0e1f2f');
        bg.addColorStop(0.38, '#162f45');
        bg.addColorStop(0.76, '#0d1e2e');
        bg.addColorStop(1, '#07111a');
      }
      corpCtx.fillStyle = bg;
      corpCtx.fillRect(x0, y0, pw, ph);

      // Subtle dark interior ceiling troffer & desk depth silhouettes behind smoked glass
      corpCtx.fillStyle = litWarm ? 'rgba(218, 198, 162, 0.24)' : 'rgba(135, 185, 220, 0.18)';
      corpCtx.fillRect(x0 + 28, y0 + 18, pw - 56, 8);
      corpCtx.fillRect(x0 + 44, y0 + 40, pw - 88, 5);
      corpCtx.fillStyle = 'rgba(8, 14, 22, 0.68)';
      corpCtx.fillRect(x0, y0 + ph - 48, pw, 48); // Lower spandrel & furniture silhouette
      corpCtx.fillRect(x0 + 40, y0 + ph - 72, 48, 24);
      corpCtx.fillRect(x0 + 132, y0 + ph - 68, 42, 20);
      corpCtx.fillStyle = 'rgba(24, 38, 52, 0.68)';
      corpCtx.fillRect(x0 + pw * 0.48, y0, 6, ph);

      // Subtle blind slats & crisp smoked glass specular reflection diagonal
      if ((row + col) % 2 === 0) {
        corpCtx.fillStyle = 'rgba(165, 200, 225, 0.12)';
        for (let b = y0 + 8; b < y0 + 68; b += 12) corpCtx.fillRect(x0, b, pw, 2);
      }
      const gl = corpCtx.createLinearGradient(x0, y0, x0 + pw, y0 + ph);
      gl.addColorStop(0, 'rgba(170, 212, 238, 0.16)');
      gl.addColorStop(0.50, 'rgba(80, 125, 165, 0.04)');
      gl.addColorStop(1, 'rgba(180, 218, 242, 0.12)');
      corpCtx.fillStyle = gl;
      corpCtx.fillRect(x0, y0, pw, ph);

      // Crisp inner shadow reveal framing recessed glass pane inside anodized mullion
      corpCtx.strokeStyle = '#182430';
      corpCtx.lineWidth = 5;
      corpCtx.strokeRect(x0 + 2, y0 + 2, pw - 4, ph - 4);

      if (litRoll > 0.34) {
        const emG = corpEmCtx.createLinearGradient(x0, y0, x0, y0 + ph);
        emG.addColorStop(0, litWarm ? '#ffdba6' : '#8ad2f5');
        emG.addColorStop(0.45, litWarm ? '#c48f4f' : '#3a86b8');
        emG.addColorStop(1, '#091018');
        corpEmCtx.fillStyle = emG;
        corpEmCtx.fillRect(x0 + 8, y0 + 8, pw - 16, ph - 16);
        corpEmCtx.fillStyle = 'rgba(6, 10, 15, 0.90)';
        corpEmCtx.fillRect(x0, y0 + ph - 48, pw, 48);
      }
    }
    // Crisp dark-tinted aluminum spandrel band
    corpCtx.fillStyle = '#3b444f';
    corpCtx.fillRect(0, row * 256, 512, 16);
  }
  const corporateGlassTex = finalizeTex(corpC, 1, 1, true, 4);
  const corporateGlassEmissiveTex = finalizeTex(corpEmC, 1, 1, true, 2);

  // 13. Modern Vice / Indian High-Rise Apartment Window & Drapes Texture + Night Warm Glow (2x2)
  const aptC = makeCanvas(512, 512);
  const aptCtx = aptC.getContext('2d');
  const aptEmC = makeCanvas(512, 512);
  const aptEmCtx = aptEmC.getContext('2d');
  aptCtx.fillStyle = '#28313c';
  aptCtx.fillRect(0, 0, 512, 512);
  aptEmCtx.fillStyle = '#000000';
  aptEmCtx.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      const x0 = col * 256 + 14;
      const y0 = row * 256 + 14;
      const pw = 228;
      const ph = 228;
      const onRoom = rand() > 0.32;
      aptCtx.fillStyle = onRoom ? '#182b3b' : '#0f1c28';
      aptCtx.fillRect(x0, y0, pw, ph);
      // Muted interior curtains behind dark reflective glass
      aptCtx.fillStyle = col % 2 === 0 ? 'rgba(135, 122, 108, 0.36)' : 'rgba(84, 118, 128, 0.34)';
      aptCtx.fillRect(x0, y0, 38, ph);
      aptCtx.fillRect(x0 + pw - 34, y0, 34, ph);
      aptCtx.fillStyle = 'rgba(160, 200, 228, 0.10)';
      aptCtx.fillRect(x0 + 38, y0 + 8, pw - 72, ph - 16);
      aptCtx.fillStyle = '#18222c';
      aptCtx.fillRect(x0 + pw * 0.5 - 4, y0, 8, ph);
      if (onRoom) {
        const rg = aptEmCtx.createRadialGradient(x0 + pw * 0.5, y0 + ph * 0.38, 12, x0 + pw * 0.5, y0 + ph * 0.5, ph * 0.58);
        rg.addColorStop(0, row % 2 === 0 ? '#ffd796' : '#ffc68c');
        rg.addColorStop(1, '#1a1008');
        aptEmCtx.fillStyle = rg;
        aptEmCtx.fillRect(x0 + 8, y0 + 8, pw - 16, ph - 16);
      }
    }
  }
  const modernAptTex = finalizeTex(aptC, 1, 1, true, 4);
  const modernAptEmissiveTex = finalizeTex(aptEmC, 1, 1, true, 2);

  const baseTextures = {
    roadTex,
    roadBumpTex,
    junctionTex,
    tJunctionTex,
    railCrossingTex,
    sidewalkTex,
    platformTex,
    groundTex,
    concreteTex,
    plasterTex,
    buildingFacadeTex,
    waterTex,
    riverTex,
    waterfallTex,
    runwayTex,
    airportApronTex,
    terrazzoTex,
    aircraftPanelTex,
    sandstoneTex,
    sandstoneBumpTex,
    marbleFloorTex,
    corporateGlassTex,
    corporateGlassEmissiveTex,
    modernAptTex,
    modernAptEmissiveTex,
  };
  return {
    ...baseTextures,
    ...buildPBRMapsForWorld(baseTextures),
  };
}

const SIGN_TEX_CACHE = new Map();
const SIGN_ATLAS_W = 1024;
const SIGN_ATLAS_H = 1024;
const SIGN_ATLAS_COLS = 4;
const SIGN_ATLAS_ROWS = 12;
const SIGN_CELL_W = 256;
const SIGN_CELL_H = 85;
const SIGN_DRAW_H = 80;
const SIGN_ATLASES = [];
const SIGN_ATLAS_SLOT_CACHE = new Map();

function drawSignFace(ctx, ox, oy, text, bgColor, textColor, subText, padY = 0) {
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, -padY * 2, 512, 160 + padY * 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText(text, 256, subText ? 62 : 80, 476);

  if (subText) {
    ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#d6a44e';
    ctx.fillText(subText, 256, 108, 476);
  }
  ctx.restore();
}

export function createSignTexture(text, bgColor = '#1c2633', textColor = '#f4f6f8', subText = '') {
  const key = `${text}|${bgColor}|${textColor}|${subText}`;
  if (SIGN_TEX_CACHE.has(key)) return SIGN_TEX_CACHE.get(key);
  const c = makeCanvas(256, 80);
  const ctx = c.getContext('2d');
  drawSignFace(ctx, 0, 0, text, bgColor, textColor, subText, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 2;
  tex.colorSpace = THREE.SRGBColorSpace;
  SIGN_TEX_CACHE.set(key, tex);
  return tex;
}

/**
 * Packs static street/shop signboards into shared 2048x2048 (4x12 = 48 slot) CanvasTexture atlases
 * so hundreds of signs render in a handful of merged draw calls and GPU textures.
 */
export function createSignAtlasSlot(text, bgColor = '#1c2633', textColor = '#f4f6f8', subText = '') {
  const key = `${text}|${bgColor}|${textColor}|${subText}`;
  if (SIGN_ATLAS_SLOT_CACHE.has(key)) return SIGN_ATLAS_SLOT_CACHE.get(key);
  if (typeof document === 'undefined') {
    const stub = { atlasId: 0, tex: null, u0: 0, v0: 0, u1: 1, v1: 1 };
    SIGN_ATLAS_SLOT_CACHE.set(key, stub);
    return stub;
  }

  let atlas = SIGN_ATLASES[SIGN_ATLASES.length - 1];
  const maxSlots = SIGN_ATLAS_COLS * SIGN_ATLAS_ROWS;
  if (!atlas || atlas.count >= maxSlots) {
    const canvas = makeCanvas(SIGN_ATLAS_W, SIGN_ATLAS_H);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#141920';
    ctx.fillRect(0, 0, SIGN_ATLAS_W, SIGN_ATLAS_H);
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 2;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    atlas = { id: SIGN_ATLASES.length, canvas, ctx, tex, count: 0 };
    SIGN_ATLASES.push(atlas);
  }

  const slotIdx = atlas.count++;
  const col = slotIdx % SIGN_ATLAS_COLS;
  const row = Math.floor(slotIdx / SIGN_ATLAS_COLS);
  const ox = col * SIGN_CELL_W;
  const oy = row * SIGN_CELL_H + 2;
  drawSignFace(atlas.ctx, ox, oy, text, bgColor, textColor, subText, 2);
  atlas.tex.needsUpdate = true;

  // 2px inset prevents mipmap bleeding from neighboring sign cells (CanvasTexture flipY = true)
  const u0 = (ox + 2) / SIGN_ATLAS_W;
  const u1 = (ox + SIGN_CELL_W - 2) / SIGN_ATLAS_W;
  const v0 = 1 - (oy + SIGN_DRAW_H - 2) / SIGN_ATLAS_H;
  const v1 = 1 - (oy + 2) / SIGN_ATLAS_H;
  const slot = { atlasId: atlas.id, tex: atlas.tex, u0, v0, u1, v1 };
  SIGN_ATLAS_SLOT_CACHE.set(key, slot);
  return slot;
}

const ATLAS_SIGN_MAT_CACHE = new Map();

export function createAtlasSignMesh(w, h, text, bgColor = '#1c2633', textColor = '#f4f6f8', subText = '', glowing = false, rotY = 0) {
  const slot = createSignAtlasSlot(text, bgColor, textColor, subText);
  const matKey = `${slot.atlasId}|${glowing ? 1 : 0}`;
  let mat = ATLAS_SIGN_MAT_CACHE.get(matKey);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      map: slot.tex,
      roughness: glowing ? 0.34 : 0.42,
      side: THREE.DoubleSide,
      emissive: glowing ? new THREE.Color(0xffffff) : new THREE.Color(0x000000),
      emissiveMap: glowing ? slot.tex : null,
      emissiveIntensity: glowing ? 0.42 : 0.0,
    });
    ATLAS_SIGN_MAT_CACHE.set(matKey, mat);
  }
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
  const m = new THREE.Mesh(geo, mat);
  if (rotY) m.rotation.y = rotY;
  return m;
}

export function createDynamicSignTexture(text, bgColor = '#1c2633', textColor = '#f4f6f8', subText = '') {
  const c = makeCanvas(256, 80);
  const ctx = c.getContext('2d');
  if (ctx) drawSignFace(ctx, 0, 0, text, bgColor, textColor, subText, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 2;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function updateDynamicSignTexture(tex, text, bgColor = '#1c2633', textColor = '#f4f6f8', subText = '') {
  if (!tex || !tex.image) return;
  const ctx = tex.image.getContext?.('2d');
  if (!ctx) return;
  drawSignFace(ctx, 0, 0, text, bgColor, textColor, subText, 0);
  tex.needsUpdate = true;
}
