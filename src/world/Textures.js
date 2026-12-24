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

  // 1. Photoreal Asphalt Road Texture (aggregate grain, tire wear, tar seams, cat-eye center studs)
  const roadC = makeCanvas(512, 512);
  const rctx = roadC.getContext('2d');
  rctx.fillStyle = '#23262b';
  rctx.fillRect(0, 0, 512, 512);

  // Subtle dusty shoulder wear outside white edge lines
  rctx.fillStyle = 'rgba(58, 56, 50, 0.36)';
  rctx.fillRect(0, 0, 18, 512);
  rctx.fillRect(494, 0, 18, 512);

  // Longitudinal tire wear bands & center oily crown
  rctx.fillStyle = 'rgba(12, 14, 17, 0.38)';
  rctx.fillRect(92, 0, 56, 512);
  rctx.fillRect(166, 0, 56, 512);
  rctx.fillRect(290, 0, 56, 512);
  rctx.fillRect(364, 0, 56, 512);

  // Fine mineral stone aggregate speckle
  for (let i = 0; i < 32000; i++) {
    const shade = 25 + Math.floor(rand() * 34);
    const warm = rand() > 0.86 ? 4 : 0;
    rctx.fillStyle = `rgb(${shade + warm},${shade + 1},${shade + 2})`;
    rctx.fillRect(rand() * 512, rand() * 512, 1 + (rand() > 0.88 ? 1 : 0), 1);
  }

  // Subtle bitumen seal seams & asphalt patch variation
  rctx.strokeStyle = 'rgba(10, 11, 13, 0.32)';
  rctx.lineWidth = 2;
  rctx.beginPath();
  rctx.moveTo(0, 256); rctx.lineTo(512, 256);
  rctx.moveTo(256, 0); rctx.lineTo(256, 512);
  rctx.stroke();

  // Crisp thermoplastic edge stripes
  rctx.fillStyle = '#dfe4ea';
  rctx.fillRect(18, 0, 8, 512);
  rctx.fillRect(486, 0, 8, 512);
  // Subtle shoulder rumble hatch notches near outer edge
  rctx.fillStyle = 'rgba(220, 226, 232, 0.25)';
  for (let y = 0; y < 512; y += 32) {
    rctx.fillRect(14, y, 4, 14);
    rctx.fillRect(494, y, 4, 14);
  }

  // Amber dashed centerline + painted cat-eye base housings
  rctx.fillStyle = '#e0b84c';
  for (let y = 14; y < 512; y += 128) {
    rctx.fillRect(252, y, 8, 72);
    rctx.fillStyle = '#ffe999';
    rctx.fillRect(253, y + 78, 6, 4);
    rctx.fillStyle = '#e0b84c';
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

  // 1c. Realistic 4-Way Road Junction Texture (Crosswalks, Stop Lines, Turning Tire Arcs)
  const drawIntersectionBase = (ctx) => {
    ctx.fillStyle = '#23262b';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24000; i++) {
      const shade = 26 + Math.floor(rand() * 32);
      ctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
      ctx.fillRect(rand() * 512, rand() * 512, 1, 1);
    }
    // Dark rubber turning tire arcs across the center box
    ctx.strokeStyle = 'rgba(12, 13, 16, 0.36)';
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
    ctx.fillStyle = '#dde2e8';
    const stripes = 7;
    if (side === 'N' || side === 'S') {
      const yZ = side === 'N' ? 14 : 446;
      const yStop = side === 'N' ? 78 : 426;
      ctx.fillRect(28, yStop, 456, 8); // Stop bar
      for (let i = 0; i < stripes; i++) {
        ctx.fillRect(46 + i * 62, yZ, 34, 52);
      }
    } else {
      const xZ = side === 'W' ? 14 : 446;
      const xStop = side === 'W' ? 78 : 426;
      ctx.fillRect(xStop, 28, 8, 456);
      for (let i = 0; i < stripes; i++) {
        ctx.fillRect(xZ, 46 + i * 62, 52, 34);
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

  // 1f. Interlocking Concrete Paver Sidewalk Texture
  const swC = makeCanvas(256, 256);
  const swctx = swC.getContext('2d');
  swctx.fillStyle = '#9aa0a5';
  swctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 16;
    for (let col = -1; col < 8; col++) {
      const shade = 138 + Math.floor(rand() * 24);
      swctx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
      swctx.fillRect(col * 32 + off + 1, row * 32 + 1, 30, 30);
    }
  }
  const sidewalkTex = finalizeTex(swC, 6, 1, true, 2);

  // 2. Crisp Jharkhand Grass & Soil Ground (512x512 fine grain, fast fill-rate)
  const groundC = makeCanvas(512, 512);
  const gctx = groundC.getContext('2d');
  gctx.fillStyle = '#3b4f2d';
  gctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 220; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 10 + Math.random() * 24;
    gctx.fillStyle = Math.random() > 0.72 ? 'rgba(92, 82, 52, 0.12)' : 'rgba(44, 68, 32, 0.14)';
    gctx.beginPath();
    gctx.arc(px, py, rad, 0, Math.PI * 2);
    gctx.fill();
  }
  for (let i = 0; i < 28000; i++) {
    const r = 45 + Math.floor(Math.random() * 36);
    const g = 66 + Math.floor(Math.random() * 40);
    const b = 31 + Math.floor(Math.random() * 22);
    gctx.fillStyle = `rgb(${r},${g},${b})`;
    gctx.fillRect(Math.random() * 512, Math.random() * 512, 1, 2);
  }
  const groundTex = finalizeTex(groundC, 130, 130, true, 2);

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
  cctx.strokeStyle = 'rgba(32,35,38,0.3)';
  cctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    cctx.beginPath(); cctx.moveTo(0, y); cctx.lineTo(256, y); cctx.stroke();
  }
  const concreteTex = finalizeTex(concC, 6, 2, true, 2);

  // 4. Stucco Plaster Wall + Architectural Facade Texture
  const brickC = makeCanvas(256, 256);
  const bctx = brickC.getContext('2d');
  bctx.fillStyle = '#c8b89f';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const d = 172 + Math.floor(Math.random() * 38);
    bctx.fillStyle = `rgb(${d},${d - 14},${d - 30})`;
    bctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const plasterTex = finalizeTex(brickC, 2, 2, true, 2);

  const facC = makeCanvas(512, 512);
  const fctx = facC.getContext('2d');
  fctx.fillStyle = '#cec2ae';
  fctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = 178 + Math.floor(Math.random() * 32);
    fctx.fillStyle = `rgb(${v},${v - 10},${v - 22})`;
    fctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  fctx.fillStyle = '#8c8376';
  fctx.fillRect(0, 240, 512, 16);
  fctx.fillRect(0, 12, 512, 14);
  for (let wx = 44; wx < 460; wx += 112) {
    fctx.fillStyle = '#5c5349';
    fctx.fillRect(wx - 4, 52, 76, 12);
    fctx.fillStyle = '#243240';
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

  // 7. National Airport Runway Asphalt (tire skid rubber streaks + micro texture)
  const rwyC = makeCanvas(512, 512);
  const rwCtx = rwyC.getContext('2d');
  rwCtx.fillStyle = '#1f2328';
  rwCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 24000; i++) {
    const shade = 24 + Math.floor(rand() * 26);
    rwCtx.fillStyle = `rgb(${shade},${shade + 1},${shade + 2})`;
    rwCtx.fillRect(rand() * 512, rand() * 512, 2, 1);
  }
  rwCtx.fillStyle = 'rgba(10, 11, 13, 0.34)';
  for (let x = 140; x <= 372; x += 28) {
    rwCtx.fillRect(x, 0, 12 + rand() * 8, 512);
  }
  rwCtx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  rwCtx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    rwCtx.beginPath(); rwCtx.moveTo(0, y); rwCtx.lineTo(512, y); rwCtx.stroke();
  }
  const runwayTex = finalizeTex(rwyC, 1, 6, true, 4);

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

  // 10. Bansi Paharpur Pink Sandstone (Ayodhya Nagara Temple Ashlar & Fluted Reliefs)
  const sndC = makeCanvas(512, 512);
  const sCtx = sndC.getContext('2d');
  sCtx.fillStyle = '#cf8463';
  sCtx.fillRect(0, 0, 512, 512);
  const rowH = 64;
  for (let row = 0; row < 8; row++) {
    const y0 = row * rowH;
    const cols = row % 2 === 0 ? 4 : 4;
    const offset = row % 2 === 0 ? 0 : 64;
    const blockW = 512 / cols;
    for (let col = -1; col <= cols; col++) {
      const x0 = col * blockW + offset;
      const warm = Math.floor((rand() - 0.5) * 18);
      const r = Math.min(242, Math.max(178, 212 + warm));
      const g = Math.min(182, Math.max(112, 134 + Math.floor(warm * 0.72)));
      const b = Math.min(150, Math.max(82, 102 + Math.floor(warm * 0.55)));
      sCtx.fillStyle = `rgb(${r},${g},${b})`;
      sCtx.fillRect(x0 + 2, y0 + 2, blockW - 4, rowH - 4);
      // Carved sandstone moulding highlight + recessed mortar shadow
      sCtx.fillStyle = 'rgba(255, 224, 198, 0.22)';
      sCtx.fillRect(x0 + 4, y0 + 3, blockW - 8, 4);
      sCtx.fillStyle = 'rgba(116, 62, 42, 0.34)';
      sCtx.fillRect(x0 + 2, y0 + rowH - 4, blockW - 4, 3);
      // Subtle lotus / geometric temple border band on alternating courses
      if (row % 3 === 1) {
        sCtx.fillStyle = 'rgba(155, 84, 56, 0.22)';
        for (let px = x0 + 12; px < x0 + blockW - 10; px += 18) {
          sCtx.beginPath();
          sCtx.arc(px, y0 + rowH * 0.5, 5, 0, Math.PI, true);
          sCtx.fill();
        }
      }
    }
  }
  for (let i = 0; i < 6500; i++) {
    sCtx.fillStyle = rand() > 0.5 ? 'rgba(255, 232, 210, 0.14)' : 'rgba(108, 56, 36, 0.14)';
    sCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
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

  const baseTextures = {
    roadTex,
    roadBumpTex,
    junctionTex,
    tJunctionTex,
    railCrossingTex,
    sidewalkTex,
    groundTex,
    concreteTex,
    plasterTex,
    buildingFacadeTex,
    waterTex,
    riverTex,
    waterfallTex,
    runwayTex,
    terrazzoTex,
    aircraftPanelTex,
    sandstoneTex,
    sandstoneBumpTex,
    marbleFloorTex,
  };
  return {
    ...baseTextures,
    ...buildPBRMapsForWorld(baseTextures),
  };
}

export function createSignTexture(text, bgColor = '#1c2633', textColor = '#f4f6f8', subText = '') {
  const c = makeCanvas(512, 160);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText(text, 256, subText ? 62 : 80);

  if (subText) {
    ctx.font = '600 20px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#d6a44e';
    ctx.fillText(subText, 256, 108);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 2;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
