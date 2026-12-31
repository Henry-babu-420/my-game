import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function buildSegSpatialGrid(segs, pad = 24, cellSize = 64) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  const buckets = new Map();
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const sMinX = Math.min(s.x0, s.x1) - pad;
    const sMaxX = Math.max(s.x0, s.x1) + pad;
    const sMinZ = Math.min(s.z0, s.z1) - pad;
    const sMaxZ = Math.max(s.z0, s.z1) + pad;
    if (sMinX < minX) minX = sMinX;
    if (sMaxX > maxX) maxX = sMaxX;
    if (sMinZ < minZ) minZ = sMinZ;
    if (sMaxZ > maxZ) maxZ = sMaxZ;
    const gx0 = Math.floor(sMinX / cellSize);
    const gx1 = Math.floor(sMaxX / cellSize);
    const gz0 = Math.floor(sMinZ / cellSize);
    const gz1 = Math.floor(sMaxZ / cellSize);
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const key = `${gx},${gz}`;
        let list = buckets.get(key);
        if (!list) { list = []; buckets.set(key, list); }
        list.push(i);
      }
    }
  }
  return {
    cellSize,
    minX,
    maxX,
    minZ,
    maxZ,
    buckets,
    seen: new Int32Array(segs.length),
    stamp: 0,
  };
}

function querySegHeight(segs, x, z, halfW, grid = null, hint = null) {
  if (grid) {
    if (x < grid.minX - halfW || x > grid.maxX + halfW || z < grid.minZ - halfW || z > grid.maxZ + halfW) return -1;
    // Fast-path warm segment hint (e.g. last frame's closest segment)
    if (hint && hint.idx >= 0 && hint.idx < segs.length) {
      const s = segs[hint.idx];
      const vx = s.x1 - s.x0;
      const vz = s.z1 - s.z0;
      const lenSq = vx * vx + vz * vz;
      const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((x - s.x0) * vx + (z - s.z0) * vz) / lenSq, 0, 1) : 0;
      const d = Math.hypot(x - (s.x0 + u * vx), z - (s.z0 + u * vz));
      if (d < halfW * 0.65) {
        return s.y0 + u * (s.y1 - s.y0);
      }
    }
    const cs = grid.cellSize;
    const gx0 = Math.floor((x - halfW) / cs);
    const gx1 = Math.floor((x + halfW) / cs);
    const gz0 = Math.floor((z - halfW) / cs);
    const gz1 = Math.floor((z + halfW) / cs);
    const stamp = ++grid.stamp;
    const seen = grid.seen;
    let bestD = halfW;
    let bestY = -1;
    let bestIdx = -1;
    for (let gx = gx0; gx <= gx1; gx++) {
      for (let gz = gz0; gz <= gz1; gz++) {
        const list = grid.buckets.get(`${gx},${gz}`);
        if (!list) continue;
        for (let b = 0; b < list.length; b++) {
          const i = list[b];
          if (seen[i] === stamp) continue;
          seen[i] = stamp;
          const s = segs[i];
          const minX = Math.min(s.x0, s.x1) - halfW;
          const maxX = Math.max(s.x0, s.x1) + halfW;
          if (x < minX || x > maxX) continue;
          const minZ = Math.min(s.z0, s.z1) - halfW;
          const maxZ = Math.max(s.z0, s.z1) + halfW;
          if (z < minZ || z > maxZ) continue;
          const vx = s.x1 - s.x0;
          const vz = s.z1 - s.z0;
          const lenSq = vx * vx + vz * vz;
          const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((x - s.x0) * vx + (z - s.z0) * vz) / lenSq, 0, 1) : 0;
          const d = Math.hypot(x - (s.x0 + u * vx), z - (s.z0 + u * vz));
          if (d < bestD) {
            bestD = d;
            bestY = s.y0 + u * (s.y1 - s.y0);
            bestIdx = i;
          }
        }
      }
    }
    if (hint && bestIdx >= 0) hint.idx = bestIdx;
    return bestY;
  }

  let bestD = halfW;
  let bestY = -1;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const minX = Math.min(s.x0, s.x1) - halfW;
    const maxX = Math.max(s.x0, s.x1) + halfW;
    if (x < minX || x > maxX) continue;
    const minZ = Math.min(s.z0, s.z1) - halfW;
    const maxZ = Math.max(s.z0, s.z1) + halfW;
    if (z < minZ || z > maxZ) continue;
    const vx = s.x1 - s.x0;
    const vz = s.z1 - s.z0;
    const lenSq = vx * vx + vz * vz;
    const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((x - s.x0) * vx + (z - s.z0) * vz) / lenSq, 0, 1) : 0;
    const cx = s.x0 + u * vx;
    const cz = s.z0 + u * vz;
    const d = Math.hypot(x - cx, z - cz);
    if (d < bestD) {
      bestD = d;
      bestY = s.y0 + u * (s.y1 - s.y0);
    }
  }
  return bestY;
}

export function createSeamlessHighwayMaterialSet(isF1 = false) {
  const W = 1024;
  const H = 1024;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = W;
  colCanvas.height = H;
  const ctx = colCanvas.getContext('2d');

  const rghCanvas = document.createElement('canvas');
  rghCanvas.width = W;
  rghCanvas.height = H;
  const rctx = rghCanvas.getContext('2d');

  // Photoreal daylight weathered charcoal asphalt (matte finish, ZERO shiny glare streaks!)
  ctx.fillStyle = isF1 ? '#292e36' : '#32373f';
  ctx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#ebebeb'; // ~0.92 matte asphalt
  rctx.fillRect(0, 0, W, H);

  // Paved darker breakdown shoulders
  const shW = Math.round(W * 0.055);
  ctx.fillStyle = isF1 ? '#20242b' : '#252a31';
  ctx.fillRect(0, 0, shW, H);
  ctx.fillRect(W - shW, 0, shW, H);
  rctx.fillStyle = '#f2f2f2';
  rctx.fillRect(0, 0, shW, H);
  rctx.fillRect(W - shW, 0, shW, H);

  // Subtle longitudinal tire-wear darkening in lanes (matte-safe roughness 0.84, no mirror glare!)
  const laneCenters = [0.18, 0.38, 0.62, 0.82];
  for (const lc of laneCenters) {
    for (const off of [-0.032, 0.032]) {
      const tx = Math.round((lc + off) * W);
      const grad = ctx.createLinearGradient(tx - 18, 0, tx + 18, 0);
      grad.addColorStop(0, 'rgba(18,21,26,0)');
      grad.addColorStop(0.5, isF1 ? 'rgba(16,19,24,0.26)' : 'rgba(20,24,30,0.22)');
      grad.addColorStop(1, 'rgba(18,21,26,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 18, 0, 36, H);

      const rGrad = rctx.createLinearGradient(tx - 16, 0, tx + 16, 0);
      rGrad.addColorStop(0, 'rgba(220,220,220,0)');
      rGrad.addColorStop(0.5, 'rgba(214,214,214,0.35)'); // ~0.84 subtle tire track
      rGrad.addColorStop(1, 'rgba(220,220,220,0)');
      rctx.fillStyle = rGrad;
      rctx.fillRect(tx - 16, 0, 32, H);
    }
  }

  // Fine multi-scale aggregate micro-grain (zero square grid seams!)
  let seed = isF1 ? 4242 : 1337;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 18000; i++) {
    const gx = Math.floor(rnd() * W);
    const gy = Math.floor(rnd() * H);
    const bright = rnd() > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.030)' : 'rgba(0,0,0,0.042)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Crisp off-white thermoplastic outer edge lines (no blinding glare)
  ctx.fillStyle = '#dce2ea';
  ctx.fillRect(shW, 0, 12, H);
  ctx.fillRect(W - shW - 12, 0, 12, H);

  // Rumble notches on shoulders
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  for (let y = 16; y < H; y += 64) {
    ctx.fillRect(Math.round(shW * 0.42), y, 16, 10);
    ctx.fillRect(W - Math.round(shW * 0.42) - 16, y, 16, 10);
  }

  if (isF1) {
    // FIA Grade-1 Circuit: muted-green shoulder run-off strips, painted track-limit lines, rubberized racing groove & off-line marbles
    ctx.fillStyle = '#24352a';
    ctx.fillRect(0, 0, Math.max(4, shW - 2), H);
    ctx.fillRect(W - Math.max(4, shW - 2), 0, Math.max(4, shW - 2), H);

    // Off-line shredded rubber marbles concentrated along dirty edge zones
    for (let m = 0; m < 1900; m++) {
      const leftBand = (m & 1) === 0;
      const bandT = rnd();
      const mx = leftBand ? (shW + 18 + bandT * (W * 0.16)) : (W - shW - 18 - bandT * (W * 0.16));
      const my = Math.floor(rnd() * H);
      ctx.fillStyle = rnd() > 0.3 ? 'rgba(11,13,17,0.38)' : 'rgba(42,46,54,0.28)';
      ctx.fillRect(mx, my, 2 + Math.floor(rnd() * 2), 2 + Math.floor(rnd() * 3));
    }

    // Crisp matte white FIA track-limit lines + inner dark border contrast key
    ctx.fillStyle = '#191d24';
    ctx.fillRect(shW + 12, 0, 5, H);
    ctx.fillRect(W - shW - 17, 0, 5, H);
    ctx.fillStyle = '#d6dde6';
    ctx.fillRect(shW, 0, 12, H);
    ctx.fillRect(W - shW - 12, 0, 12, H);

    const raceGrad = ctx.createLinearGradient(W * 0.28, 0, W * 0.72, 0);
    raceGrad.addColorStop(0, 'rgba(10,12,15,0)');
    raceGrad.addColorStop(0.5, 'rgba(10,12,15,0.36)');
    raceGrad.addColorStop(1, 'rgba(10,12,15,0)');
    ctx.fillStyle = raceGrad;
    ctx.fillRect(W * 0.28, 0, W * 0.44, H);

    ctx.fillStyle = 'rgba(218, 224, 232, 0.22)';
    const midTickX = Math.round(W * 0.5) - 3;
    for (let y = 32; y < H; y += 192) {
      ctx.fillRect(midTickX, y, 6, 36);
    }
  } else {
    // GTA 6 Expressway: Crisp double yellow center median + dashed white lane dividers
    const midX = Math.round(W * 0.5);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(midX - 11, 0, 8, H);
    ctx.fillRect(midX + 3, 0, 8, H);

    ctx.fillStyle = 'rgba(238, 242, 247, 0.88)';
    for (const dx of [0.28, 0.72]) {
      const lx = Math.round(dx * W) - 4;
      for (let y = 24; y < H; y += 128) {
        ctx.fillRect(lx, y, 8, 54);
      }
    }
  }

  const mapTex = new THREE.CanvasTexture(colCanvas);
  mapTex.wrapS = THREE.ClampToEdgeWrapping;
  mapTex.wrapT = THREE.RepeatWrapping;
  mapTex.anisotropy = 4;
  mapTex.colorSpace = THREE.SRGBColorSpace;

  const roughTex = new THREE.CanvasTexture(rghCanvas);
  roughTex.wrapS = THREE.ClampToEdgeWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.anisotropy = 4;

  return new THREE.MeshStandardMaterial({
    map: mapTex,
    roughnessMap: roughTex,
    roughness: isF1 ? 0.86 : 0.94,
    metalness: 0.0,
    envMapIntensity: isF1 ? 0.16 : 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function makeGridBoxTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 256);
    // Matte FIA white U-bracket grid box + front yellow stop-line bar
    ctx.fillStyle = 'rgba(241, 245, 249, 0.86)';
    ctx.fillRect(10, 16, 12, 198);
    ctx.fillRect(106, 16, 12, 198);
    ctx.fillRect(10, 16, 108, 12);
    ctx.fillStyle = 'rgba(234, 179, 8, 0.92)';
    ctx.fillRect(24, 24, 80, 9);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMatteDRSPaintTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 128);
    // Flat matte F1 white transverse detection/activation line + stenciled DRS letters (zero arcade glow!)
    ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
    for (let x = 12; x < 244; x += 28) {
      ctx.fillRect(x, 12, 18, 9);
    }
    ctx.fillStyle = 'rgba(226, 232, 240, 0.74)';
    ctx.font = 'bold 54px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DRS', 128, 76);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBrakingSkidTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 256);
    const g = ctx.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0.0, 'rgba(10, 11, 14, 0.0)');
    g.addColorStop(0.25, 'rgba(10, 11, 14, 0.56)');
    g.addColorStop(0.75, 'rgba(10, 11, 14, 0.68)');
    g.addColorStop(1.0, 'rgba(10, 11, 14, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(16, 0, 26, 256);
    ctx.fillRect(86, 0, 26, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChicaneHazardTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(30, 36, 46, 0.86)';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.88)';
    ctx.lineWidth = 18;
    for (let i = -128; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.90)';
    ctx.lineWidth = 18;
    for (let i = -96; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpeedBreakerTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#23272e';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#e5a91a';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x + 42, 64);
      ctx.lineTo(x + 18, 64);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(20, 23, 28, 0.42)';
    ctx.fillRect(0, 0, 256, 10);
    ctx.fillRect(0, 54, 256, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSmoothBreakerGeometry(width = 20.6, length = 2.6, height = 0.085) {
  const segZ = 10;
  const hw = width * 0.5;
  const hl = length * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iz = 0; iz <= segZ; iz++) {
    const t = iz / segZ;
    const z = -hl + t * length;
    const y = Math.sin(t * Math.PI) * Math.sin(t * Math.PI) * height;
    positions.push(-hw, y, z, hw, y, z);
    uvs.push(0, t, 1, t);
  }
  for (let iz = 0; iz < segZ; iz++) {
    const a = iz * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeBrakingBoardTex(meters) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 192;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 128, 192);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 184);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, 144, 120, 44);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 58px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(meters), 64, 78);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('METERS', 64, 166);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeCatchFenceTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(52, 61, 74, 0.92)';
    ctx.lineWidth = 1.4;
    for (let i = -128; i <= 256; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i + 128, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.95)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.lineTo(128, 3);
    ctx.moveTo(0, 125);
    ctx.lineTo(128, 125);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildRibbonGeo(pts, width, texRepeatPerMeter = 1 / 20, closed = false, yOff = 0.03) {
  const n = pts.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices = [];
  let accum = 0;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i > 0) accum += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z, p.y - pts[i - 1].y);
    const pPrev = pts[i === 0 ? (closed ? n - 2 : 0) : i - 1];
    const pNext = pts[i === n - 1 ? (closed ? 1 : n - 1) : i + 1];
    let tx = pNext.x - pPrev.x;
    let tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    tx /= tLen;
    tz /= tLen;
    const rx = -tz;
    const rz = tx;
    const hw = width * 0.5;
    const vi = i * 2;
    positions[vi * 3] = p.x - rx * hw;
    positions[vi * 3 + 1] = p.y + yOff;
    positions[vi * 3 + 2] = p.z - rz * hw;
    positions[(vi + 1) * 3] = p.x + rx * hw;
    positions[(vi + 1) * 3 + 1] = p.y + yOff;
    positions[(vi + 1) * 3 + 2] = p.z + rz * hw;
    const vCoord = accum * texRepeatPerMeter;
    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = vCoord;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = vCoord;
    if (i < n - 1) {
      // +Y upward winding order so FrontSide asphalt & markings render cleanly from above!
      indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function pushColoredBox(list, w, h, d, colorHex, q, x, y, z, ox = 0, oy = 0, oz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ox || oy || oz) g.translate(ox, oy, oz);
  if (q) g.applyQuaternion(q);
  g.translate(x, y, z);
  const cnt = g.attributes.position.count;
  const c = new THREE.Color(colorHex);
  const cols = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  list.push(g);
}

function createTunnelVaultGeo(pts, width = 25.0, height = 8.6) {
  const n = pts.length;
  const arcSteps = 12;
  const ringVerts = arcSteps + 1;
  const positions = new Float32Array(n * ringVerts * 3);
  const uvs = new Float32Array(n * ringVerts * 2);
  const indices = [];
  let accum = 0;
  const hw = width * 0.5;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i > 0) accum += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z, p.y - pts[i - 1].y);
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    let tx = pNext.x - pPrev.x;
    let tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    tx /= tLen;
    tz /= tLen;
    const rx = -tz;
    const rz = tx;
    for (let a = 0; a <= arcSteps; a++) {
      const ang = (a / arcSteps) * Math.PI;
      const lat = -Math.cos(ang) * hw;
      const vert = Math.sin(ang) * height;
      const vi = i * ringVerts + a;
      positions[vi * 3] = p.x + rx * lat;
      positions[vi * 3 + 1] = p.y + vert;
      positions[vi * 3 + 2] = p.z + rz * lat;
      uvs[vi * 2] = a / arcSteps;
      uvs[vi * 2 + 1] = accum * 0.06;
    }
    if (i < n - 1) {
      for (let a = 0; a < arcSteps; a++) {
        const a0 = i * ringVerts + a;
        const a1 = a0 + 1;
        const b0 = (i + 1) * ringVerts + a;
        const b1 = b0 + 1;
        indices.push(a0, a1, b0, a1, b1, b0);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Hollow 3D hillside rock-cap arching smoothly OVER the tunnel concrete vault + broad shoulder flanks (never blocking road!)
function createTunnelRockOverburdenGeo(pts, innerSpan = 27.6, outerSpan = 104.0, crestH = 29.0) {
  const n = pts.length;
  const arcSteps = 12;
  const ringVerts = arcSteps + 1;
  const positions = new Float32Array(n * ringVerts * 3);
  const uvs = new Float32Array(n * ringVerts * 2);
  const colors = new Float32Array(n * ringVerts * 3);
  const indices = [];
  let accum = 0;
  const grassCol = new THREE.Color(0x3a4d2c);
  const rockCol = new THREE.Color(0x635d52);

  for (let i = 0; i < n; i++) {
    const p = pts[i];
    if (i > 0) accum += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z, p.y - pts[i - 1].y);
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    let tx = pNext.x - pPrev.x;
    let tz = pNext.z - pPrev.z;
    const tLen = Math.hypot(tx, tz) || 1;
    tx /= tLen;
    tz /= tLen;
    const rx = -tz;
    const rz = tx;

    // Taper smoothly down at tunnel portals (u=0 and u=1) so mouths stay wide open!
    const uLen = i / (n - 1);
    const portalTaper = Math.sin(Math.min(1, Math.max(0, (uLen - 0.03) / 0.94)) * Math.PI);
    const envH = 9.4 + (crestH - 9.4) * Math.pow(portalTaper, 0.52);

    for (let a = 0; a <= arcSteps; a++) {
      const s = a / arcSteps; // 0..1 across width
      const ang = s * Math.PI;
      const lat = -Math.cos(ang) * (outerSpan * 0.5);
      // Outside innerSpan/2, slope gradually across wide rocky shoulders down to -1.5m ground; inside, stay cleanly ABOVE tunnel vault (>= 9.2m)!
      const absLat = Math.abs(lat);
      let vert = -1.5;
      if (absLat < innerSpan * 0.5) {
        vert = Math.max(9.2, Math.sin(ang) * envH);
      } else {
        const slopeT = 1.0 - THREE.MathUtils.clamp((absLat - innerSpan * 0.5) / ((outerSpan - innerSpan) * 0.5), 0, 1);
        const shoulderH = Math.max(9.4, Math.sin(ang) * envH * 0.88);
        vert = -1.5 + Math.pow(slopeT, 0.78) * (shoulderH + 1.5);
      }
      const jitter = (Math.sin(accum * 0.12 + a * 1.7) * 1.05 + Math.cos(accum * 0.075 - a * 1.3) * 0.75) * (s > 0.08 && s < 0.92 ? 1 : 0.25);
      const wy = (vert > 0 ? p.y + vert + jitter : -1.5);
      const vi = i * ringVerts + a;
      positions[vi * 3] = p.x + rx * lat;
      positions[vi * 3 + 1] = wy;
      positions[vi * 3 + 2] = p.z + rz * lat;
      // World-scaled UVs so rock texture never stretches horizontally!
      uvs[vi * 2] = (a / arcSteps) * 6.5;
      uvs[vi * 2 + 1] = accum * 0.065;

      const c = grassCol.clone().lerp(rockCol, THREE.MathUtils.clamp((wy - p.y) / 14, 0.2, 0.88));
      colors[vi * 3] = c.r;
      colors[vi * 3 + 1] = c.g;
      colors[vi * 3 + 2] = c.b;
    }
    if (i < n - 1) {
      for (let a = 0; a < arcSteps; a++) {
        const a0 = i * ringVerts + a;
        const a1 = a0 + 1;
        const b0 = (i + 1) * ringVerts + a;
        const b1 = b0 + 1;
        // Outward (+Y) winding so FrontSide rock shell renders cleanly with 50% less overdraw!
        indices.push(a0, a1, b0, a1, b1, b0);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Broad sloped rocky wing embankments flanking each tunnel portal (outside road clearance |lat| >= 15.2m)
function createTunnelWingFlankGeo(ep, tx, tz, side, len = 24.0, innerOff = 15.2, outerOff = 52.0, ridgeH = 11.5) {
  const rx = -tz * side;
  const rz = tx * side;
  const uSteps = 4;
  const vSteps = 4;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  const grassCol = new THREE.Color(0x3a4d2c);
  const rockCol = new THREE.Color(0x635d52);

  for (let ui = 0; ui <= uSteps; ui++) {
    const u = ui / uSteps;
    const along = u * len;
    const endFade = 1.0 - THREE.MathUtils.smoothstep(u, 0.08, 1.0);
    for (let vi = 0; vi <= vSteps; vi++) {
      const v = vi / vSteps;
      const lat = THREE.MathUtils.lerp(innerOff, outerOff, v);
      const latFade = 1.0 - Math.pow(v, 0.85);
      const h = -1.5 + endFade * latFade * (ridgeH + 1.5);
      const wy = ep.y + h;
      positions.push(ep.x + tx * along + rx * lat, wy, ep.z + tz * along + rz * lat);
      uvs.push(v * 2.4, u * 1.8);
      const c = grassCol.clone().lerp(rockCol, THREE.MathUtils.clamp(h / 10.0, 0.12, 0.82));
      colors.push(c.r, c.g, c.b);
    }
  }
  const colsPerRow = vSteps + 1;
  for (let ui = 0; ui < uSteps; ui++) {
    for (let vi = 0; vi < vSteps; vi++) {
      const a0 = ui * colsPerRow + vi;
      const a1 = a0 + 1;
      const b0 = (ui + 1) * colsPerRow + vi;
      const b1 = b0 + 1;
      if (side > 0) indices.push(a0, a1, b0, a1, b1, b0);
      else indices.push(a0, b0, a1, a1, b0, b1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addBackedSign(map, text, subText, x, y, z, w, h, rotY, bg = '#152436', rearText = null, rearSubText = null) {
  map.addSign(text, subText, x, y, z, w, h, rotY, bg);
  const fwdX = Math.sin(rotY);
  const fwdZ = Math.cos(rotY);
  map.makeBox(w + 0.35, h + 0.25, 0.14, 0x222933, x - fwdX * 0.09, y, z - fwdZ * 0.09, { rotY, collide: false });
  if (rearText) {
    map.addSign(rearText, rearSubText || subText, x - fwdX * 0.18, y, z - fwdZ * 0.18, w, h, rotY + Math.PI, bg);
  }
}

export function buildF1HighwayLoop(map, westGhatPts = null, eastGhatPts = null) {
  const scene = map.scene;
  const f1Width = 22.0;
  const connWidth = 16.0;

  if (!map._f1HighwayMat) map._f1HighwayMat = createSeamlessHighwayMaterialSet(false);
  if (!map._f1CircuitMat) map._f1CircuitMat = createSeamlessHighwayMaterialSet(true);

  // Closed F1-Style Coastal & Mountain Perimeter Highway Loop
  const loopControlPts = [
    new THREE.Vector3(-635, 6.0, -310),  // West Connector T-Junction
    new THREE.Vector3(-635, 7.2, -470),
    new THREE.Vector3(-605, 9.8, -610),  // NW Sweeping Hairpin
    new THREE.Vector3(-470, 12.2, -675),
    new THREE.Vector3(-340, 14.2, -675), // Tunnel 1 Entry
    new THREE.Vector3(-230, 15.0, -675), // Tunnel 1 Exit
    new THREE.Vector3(-40, 14.2, -678),  // Scenic North Dam Panorama
    new THREE.Vector3(135, 14.5, -675),  // Tunnel 2 Entry
    new THREE.Vector3(255, 13.8, -675),  // Tunnel 2 Exit
    new THREE.Vector3(415, 11.4, -662),  // NE Fast Chicane
    new THREE.Vector3(512, 9.2, -575),
    new THREE.Vector3(520, 7.6, -310),   // East Connector T-Junction
    new THREE.Vector3(520, 6.2, -160),   // Start / Finish Gantry Straight
    new THREE.Vector3(520, 6.8, 35),     // Tunnel 3 Entry
    new THREE.Vector3(520, 7.2, 155),    // Tunnel 3 Exit
    new THREE.Vector3(520, 7.8, 330),
    new THREE.Vector3(485, 7.2, 445),    // SE Sweeping Bend
    new THREE.Vector3(310, 6.2, 465),
    new THREE.Vector3(110, 5.6, 465),
    new THREE.Vector3(-10, 6.2, 465),    // Tunnel 4 Entry
    new THREE.Vector3(-130, 6.4, 465),   // Tunnel 4 Exit
    new THREE.Vector3(-340, 5.8, 465),
    new THREE.Vector3(-545, 5.4, 455),   // SW Hairpin
    new THREE.Vector3(-632, 5.6, 355),
    new THREE.Vector3(-635, 5.8, 95),
    new THREE.Vector3(-635, 6.0, -135),
  ];

  const loopCurve = new THREE.CatmullRomCurve3(loopControlPts, true, 'catmullrom', 0.45);
  const loopSteps = 220;
  const loopPts = [];
  for (let i = 0; i <= loopSteps; i++) {
    const u = i === loopSteps ? 0 : i / loopSteps;
    loopPts.push(loopCurve.getPoint(u));
  }

  // West Dam Y-Junction: branch cleanly off OUTER west shoulder of westPts (ZERO jagged diagonal overlap!)
  let westSplitPt = new THREE.Vector3(-264, 14.0, -189);
  if (westGhatPts && westGhatPts.length) {
    let bestD = 999;
    for (const wp of westGhatPts) {
      const d = Math.hypot(wp.x + 266, wp.z + 186);
      if (d < bestD) { bestD = d; westSplitPt = wp.clone(); }
    }
  }
  const westConnControls = [
    new THREE.Vector3(westSplitPt.x - 4.2, westSplitPt.y + 0.01, westSplitPt.z + 0.8),
    new THREE.Vector3(-294, westSplitPt.y + 0.25, -196),
    new THREE.Vector3(-348, 10.6, -222),
    new THREE.Vector3(-425, 9.4, -252),
    new THREE.Vector3(-525, 7.6, -282),
    new THREE.Vector3(-623.5, 6.0, -308),
  ];
  const westConnCurve = new THREE.CatmullRomCurve3(westConnControls, false, 'catmullrom', 0.45);
  const westConnPts = [];
  for (let i = 0; i <= 48; i++) westConnPts.push(westConnCurve.getPoint(i / 48));

  // East Dam Merge: start cleanly at (280, 0, -140) with zero blocking barriers at merge
  const eastStartPt = (eastGhatPts && eastGhatPts.length) ? eastGhatPts[eastGhatPts.length - 1].clone() : new THREE.Vector3(280, 0.0, -140);
  const eastConnControls = [
    eastStartPt,
    new THREE.Vector3(316, 1.2, -162),
    new THREE.Vector3(376, 4.2, -204),
    new THREE.Vector3(448, 7.2, -258),
    new THREE.Vector3(478, 7.6, -286),
    new THREE.Vector3(495, 7.6, -298),
    new THREE.Vector3(509.0, 7.6, -308),
  ];
  const eastConnCurve = new THREE.CatmullRomCurve3(eastConnControls, false, 'catmullrom', 0.45);
  const eastConnPts = [];
  for (let i = 0; i <= 48; i++) eastConnPts.push(eastConnCurve.getPoint(i / 48));

  const loopSegs = [];
  const westConnSegs = [];
  const eastConnSegs = [];
  const pushSegs = (pts, out) => {
    for (let i = 0; i < pts.length - 1; i++) {
      out.push({ x0: pts[i].x, y0: pts[i].y, z0: pts[i].z, x1: pts[i + 1].x, y1: pts[i + 1].y, z1: pts[i + 1].z });
    }
  };
  pushSegs(loopPts, loopSegs);
  pushSegs(westConnPts, westConnSegs);
  pushSegs(eastConnPts, eastConnSegs);
  const loopGrid = buildSegSpatialGrid(loopSegs, 36, 64);
  const westConnGrid = buildSegSpatialGrid(westConnSegs, 30, 64);
  const eastConnGrid = buildSegSpatialGrid(eastConnSegs, 30, 64);
  const _hintLoop = { idx: -1 };
  const _hintWest = { idx: -1 };
  const _hintEast = { idx: -1 };
  const _kerbProbe = { onKerb: false, onBreaker: false };

  // 1. Seamless Asphalt Ribbons (loopMesh sits slightly higher at +0.036m so F1 through-lanes stay continuous!)
  const loopGeo = buildRibbonGeo(loopPts, f1Width, 1 / 22, true, 0.036);
  loopGeo.computeBoundingSphere();
  const loopMesh = new THREE.Mesh(loopGeo, map._f1CircuitMat);
  loopMesh.castShadow = false;
  loopMesh.receiveShadow = true;
  scene.add(loopMesh);

  const westConnGeo = buildRibbonGeo(westConnPts, connWidth, 1 / 20, false, 0.030);
  westConnGeo.computeBoundingSphere();
  const westConnMesh = new THREE.Mesh(westConnGeo, map._f1HighwayMat);
  westConnMesh.castShadow = false;
  westConnMesh.receiveShadow = true;
  scene.add(westConnMesh);

  const eastConnGeo = buildRibbonGeo(eastConnPts, connWidth, 1 / 20, false, 0.030);
  eastConnGeo.computeBoundingSphere();
  const eastConnMesh = new THREE.Mesh(eastConnGeo, map._f1HighwayMat);
  eastConnMesh.castShadow = false;
  eastConnMesh.receiveShadow = true;
  scene.add(eastConnMesh);

  // Start / Finish Checkered Line at (520, 6.2, -160)
  const sfGeo = new THREE.PlaneGeometry(f1Width - 1.2, 2.2);
  sfGeo.rotateX(-Math.PI / 2);
  const sfCanvas = document.createElement('canvas');
  sfCanvas.width = 256; sfCanvas.height = 32;
  const sfc = sfCanvas.getContext('2d');
  for (let cx = 0; cx < 32; cx++) {
    for (let cy = 0; cy < 4; cy++) {
      sfc.fillStyle = (cx + cy) % 2 === 0 ? '#f8fafc' : '#111827';
      sfc.fillRect(cx * 8, cy * 8, 8, 8);
    }
  }
  const sfTex = new THREE.CanvasTexture(sfCanvas);
  const sfMesh = new THREE.Mesh(sfGeo, new THREE.MeshStandardMaterial({ map: sfTex, roughness: 0.85 }));
  sfMesh.position.set(520, 6.25, -160);
  scene.add(sfMesh);

  // Staggered 2x2+1 Painted Starting Grid U-Boxes + Yellow Stopping Lines behind Start/Finish Gantry
  const gridBoxGeo = new THREE.PlaneGeometry(2.8, 5.6);
  gridBoxGeo.rotateX(-Math.PI / 2);
  const gridBoxMat = new THREE.MeshBasicMaterial({
    map: makeGridBoxTex(),
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  for (const [gxBox, gzBox] of [[516.8, -166.0], [523.2, -170.5], [516.8, -176.0], [523.2, -180.5], [516.8, -186.0]]) {
    const gb = new THREE.Mesh(gridBoxGeo, gridBoxMat);
    gb.position.set(gxBox, 6.245, gzBox);
    gb.castShadow = false;
    scene.add(gb);
  }

  // Helpers to check junction cutouts (NO barriers or poles ever placed inside junction throats!)
  const isInJunctionCutout = (x, z) => (
    Math.hypot(x - westSplitPt.x, z - westSplitPt.z) < 26 ||
    Math.hypot(x - 280, z + 140) < 30 ||
    Math.hypot(x + 635, z + 310) < 38 ||
    Math.hypot(x - 520, z + 310) < 38
  );

  // 2. Concrete Roadbed Decks, Beveled Jersey Barriers, F1 Rumble Kerbs & Props
  const concreteParts = [];
  const kerbParts = [];
  const lampTransforms = [];
  const chevronTransforms = [];
  const pierTransforms = [];
  const catEyeTransforms = [];
  const rockTransforms = [];
  const placementObstacles = []; // Tracked for static sanity verification

  const addDeckAndFurniture = (pts, width, isLoop) => {
    const hw = width * 0.5;
    const connCutoffIdx = Math.floor(0.72 * (pts.length - 1));
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const mz = (p0.z + p1.z) * 0.5;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const dz = p1.z - p0.z;
      const hLen = Math.hypot(dx, dz);
      const len3d = Math.hypot(hLen, dy) + 0.45;
      const yaw = Math.atan2(dx, dz);
      const slopeX = -Math.atan2(dy, hLen);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(slopeX, yaw, 0, 'YXZ'));

      // Concrete roadbed slab strictly below asphalt (skip inside Y-fork apron so zero slab overhangs lower West Ghat!)
      const nearWestForkApron = !isLoop && Math.hypot(mx - westSplitPt.x, mz - westSplitPt.z) < 17.5;
      if (!nearWestForkApron) {
        pushColoredBox(concreteParts, width + 1.6, 1.05, len3d, 0x6b727a, q, mx, my - 0.56, mz);
        // Compacted earth/gravel verge shoulder skirt outside barriers (softens grass-to-road edge)
        if (my < 3.5) {
          pushColoredBox(concreteParts, 2.2, 0.26, len3d, 0x4e4b43, q, mx, my - 0.14, mz, -(hw + 1.9), 0, 0);
          pushColoredBox(concreteParts, 2.2, 0.26, len3d, 0x4e4b43, q, mx, my - 0.14, mz, hw + 1.9, 0, 0);
        }
      }

      const openJunc = isInJunctionCutout(mx, mz);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const skipSideBarrier = (sideSign) => {
        const ox = sideSign * (hw + 0.48);
        const bx = mx + cosY * ox;
        const bz = mz - sinY * ox;
        if (isLoop) {
          // Only open the CONNECTOR-FACING barrier at West (-623.5, -310) & East (508.5, -310); keep outer cliff barriers continuous!
          if (Math.hypot(bx + 623.5, bz + 310) < 35 && bx > -635) return true;
          if (Math.hypot(bx - 508.5, bz + 310) < 35 && bx < 520) return true;
          return false;
        }
        if (i >= connCutoffIdx) return true;
        if (Math.hypot(mx - westSplitPt.x, mz - westSplitPt.z) < 22) return true;
        if (Math.hypot(mx - 280, mz + 140) < 26) return true;
        return false;
      };
      if (!skipSideBarrier(-1)) {
        pushColoredBox(concreteParts, 0.68, 0.34, len3d, 0x5c636d, q, mx, my + 0.16, mz, -(hw + 0.48), 0, 0);
        pushColoredBox(concreteParts, 0.36, 0.58, len3d, 0x676f7a, q, mx, my + 0.62, mz, -(hw + 0.48), 0, 0);
      }
      if (!skipSideBarrier(1)) {
        pushColoredBox(concreteParts, 0.68, 0.34, len3d, 0x5c636d, q, mx, my + 0.16, mz, hw + 0.48, 0, 0);
        pushColoredBox(concreteParts, 0.36, 0.58, len3d, 0x676f7a, q, mx, my + 0.62, mz, hw + 0.48, 0, 0);
      }

      // F1 Red-White-Yellow Alternating Rumble Kerbs seated flush on inner shoulder + Muted-Green Astroturf Runoff Aprons
      if (isLoop && !openJunc) {
        const pPrev = pts[(i - 1 + pts.length - 1) % (pts.length - 1)];
        const yawPrev = Math.atan2(p0.x - pPrev.x, p0.z - pPrev.z);
        let dYaw = yaw - yawPrev;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        if (Math.abs(dYaw) > 0.022) {
          const kMod = i % 3;
          const kerbCol = kMod === 0 ? 0xdc2626 : kMod === 1 ? 0xf1f5f9 : 0xfacc15;
          const sideSign = dYaw > 0 ? 1 : -1;
          pushColoredBox(kerbParts, 1.15, 0.09, len3d, kerbCol, q, mx, my + 0.04, mz, sideSign * (hw - 0.56), 0, 0);
          pushColoredBox(kerbParts, 1.05, 0.07, len3d, 0x22382b, q, mx, my + 0.032, mz, -sideSign * (hw - 0.48), 0, 0);
          if (i % 3 === 0 && Math.abs(dYaw) > 0.030) {
            const cx = mx - sideSign * Math.cos(yaw) * (hw + 1.35);
            const cz = mz + sideSign * Math.sin(yaw) * (hw + 1.35);
            chevronTransforms.push({ x: cx, y: my + 1.35, z: cz, yaw: yaw + (sideSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) });
            placementObstacles.push({ x: cx, z: cz, kind: 'chevron' });
          }
        }
      }

      // Reflective cat's-eye studs strictly outside 34m junction cutouts (no stray offset studs!)
      const nearAnyJunc = isInJunctionCutout(mx, mz) ||
        Math.hypot(mx + 635, mz + 310) < 34 ||
        Math.hypot(mx - 520, mz + 310) < 34 ||
        Math.hypot(mx - 280, mz + 140) < 34;
      if (i % 2 === 0 && !nearAnyJunc) {
        catEyeTransforms.push({ x: mx, y: my + 0.04, z: mz });
        catEyeTransforms.push({ x: mx - Math.cos(yaw) * (hw * 0.44), y: my + 0.04, z: mz + Math.sin(yaw) * (hw * 0.44) });
        catEyeTransforms.push({ x: mx + Math.cos(yaw) * (hw * 0.44), y: my + 0.04, z: mz - Math.sin(yaw) * (hw * 0.44) });
      }

      // Viaduct piers under elevated spans
      if (my > 3.2 && i % 4 === 0 && !openJunc) {
        pierTransforms.push({ x: mx, y: my * 0.5 - 0.35, z: mz, h: my + 0.35, yaw });
      }

      // Streetlamps strictly behind outer barrier curb (+1.25m outside halfWidth) & never in junctions!
      if (i % 5 === 0 && !openJunc) {
        const side = (i % 10 === 0) ? 1 : -1;
        const lx = mx + side * Math.cos(yaw) * (hw + 1.25);
        const lz = mz - side * Math.sin(yaw) * (hw + 1.25);
        if (!isInJunctionCutout(lx, lz)) {
          lampTransforms.push({
            x: lx,
            y: my,
            z: lz,
            yaw: yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5),
          });
          placementObstacles.push({ x: lx, z: lz, kind: 'lamp' });
        }
      }
    }
  };

  addDeckAndFurniture(loopPts, f1Width, true);
  addDeckAndFurniture(westConnPts, connWidth, false);
  addDeckAndFurniture(eastConnPts, connWidth, false);

  const concreteMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: map.textures.concreteTex,
    roughness: 0.90,
    metalness: 0.04,
  });
  if (concreteParts.length) {
    const cg = mergeGeometries(concreteParts, false);
    cg.computeBoundingSphere();
    const m = new THREE.Mesh(cg, concreteMat);
    m.castShadow = false;
    m.receiveShadow = true;
    scene.add(m);
    for (const g of concreteParts) g.dispose();
  }

  const kerbMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.02 });
  if (kerbParts.length) {
    const kg = mergeGeometries(kerbParts, false);
    kg.computeBoundingSphere();
    const km = new THREE.Mesh(kg, kerbMat);
    km.castShadow = false;
    km.receiveShadow = true;
    scene.add(km);
    for (const g of kerbParts) g.dispose();
  }

  // 3. Instanced Viaduct Piers, Lamps, Chevrons & Cat's-Eye Studs
  const dummy = new THREE.Object3D();
  if (pierTransforms.length) {
    const pierGeo = new THREE.CylinderGeometry(0.95, 1.18, 1.0, 8);
    const pierMat = new THREE.MeshStandardMaterial({
      color: 0x7c8289,
      map: map.textures.concreteTex,
      roughness: 0.90,
      metalness: 0.04,
    });
    const pierInst = new THREE.InstancedMesh(pierGeo, pierMat, pierTransforms.length);
    pierInst.receiveShadow = true;
    for (let i = 0; i < pierTransforms.length; i++) {
      const p = pierTransforms[i];
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, p.h, 1);
      dummy.updateMatrix();
      pierInst.setMatrixAt(i, dummy.matrix);
    }
    pierInst.instanceMatrix.needsUpdate = true;
    pierInst.computeBoundingSphere();
    scene.add(pierInst);
  }

  if (lampTransforms.length) {
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.15, 6.4, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.65, metalness: 0.55 });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampTransforms.length);
    const bulbGeo = new THREE.BoxGeometry(1.1, 0.16, 0.36);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc66e, emissiveIntensity: 1.5 });
    const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, lampTransforms.length);
    for (let i = 0; i < lampTransforms.length; i++) {
      const l = lampTransforms[i];
      dummy.position.set(l.x, l.y + 3.2, l.z);
      dummy.rotation.set(0, l.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(l.x + Math.sin(l.yaw) * 0.65, l.y + 6.35, l.z + Math.cos(l.yaw) * 0.65);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);
    }
    poleInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    scene.add(poleInst, bulbInst);
  }

  if (chevronTransforms.length) {
    const chevGeo = new THREE.BoxGeometry(1.4, 0.85, 0.12);
    const chevMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, roughness: 0.6, metalness: 0.1 });
    const chevInst = new THREE.InstancedMesh(chevGeo, chevMat, chevronTransforms.length);
    for (let i = 0; i < chevronTransforms.length; i++) {
      const c = chevronTransforms[i];
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      chevInst.setMatrixAt(i, dummy.matrix);
    }
    chevInst.instanceMatrix.needsUpdate = true;
    chevInst.computeBoundingSphere();
    scene.add(chevInst);
  }

  if (catEyeTransforms.length) {
    const ceGeo = new THREE.BoxGeometry(0.18, 0.04, 0.18);
    const ceMat = new THREE.MeshStandardMaterial({ color: 0xffd24c, emissive: 0xffb82e, emissiveIntensity: 1.4 });
    const ceInst = new THREE.InstancedMesh(ceGeo, ceMat, catEyeTransforms.length);
    for (let i = 0; i < catEyeTransforms.length; i++) {
      const ce = catEyeTransforms[i];
      dummy.position.set(ce.x, ce.y, ce.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      ceInst.setMatrixAt(i, dummy.matrix);
    }
    ceInst.instanceMatrix.needsUpdate = true;
    ceInst.computeBoundingSphere();
    scene.add(ceInst);
  }

  // 4. Four Hollow 3D Mountain Tunnels (Carved Road + Concrete Arch Vault + Rock Overburden Shell!)
  const tunnelDefs = [
    { name: 'NW DAM RIDGE TUNNEL', axis: 'x', minX: -340, maxX: -232, centerZ: -675, floorY: 14.6 },
    { name: 'NE DALMA MOUNTAIN TUNNEL', axis: 'x', minX: 138, maxX: 252, centerZ: -675, floorY: 14.2 },
    { name: 'EAST MOUNTAIN RIDGE TUNNEL', axis: 'z', centerX: 520, minZ: 38, maxZ: 152, floorY: 7.0 },
    { name: 'SOUTH VALLEY RIDGE TUNNEL', axis: 'x', minX: -126, maxX: -12, centerZ: 465, floorY: 6.3 },
  ];

  const tunnelVaultMat = new THREE.MeshStandardMaterial({
    color: 0x6f757c,
    map: map.textures.concreteTex,
    roughness: 0.88,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const rockOverMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: map.textures.rockTex,
    normalMap: map.textures.rockNormalTex,
    roughnessMap: map.textures.rockRoughnessTex,
    roughness: 0.92,
    side: THREE.FrontSide,
  });
  const portalMat = new THREE.MeshStandardMaterial({
    color: 0x868c94,
    map: map.textures.concreteTex,
    roughness: 0.86,
    metalness: 0.06,
  });
  const tunnelLightMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffa83b,
    emissiveIntensity: 1.65,
    roughness: 0.3,
  });

  const portalParts = [];
  const tunnelLightTransforms = [];
  const tunnelBoxes = [];

  for (const td of tunnelDefs) {
    const tPts = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      if (td.axis === 'x') {
        const px = THREE.MathUtils.lerp(td.minX, td.maxX, u);
        const py = querySegHeight(loopSegs, px, td.centerZ, 16);
        tPts.push(new THREE.Vector3(px, py >= 0 ? py : td.floorY, td.centerZ));
      } else {
        const pz = THREE.MathUtils.lerp(td.minZ, td.maxZ, u);
        const py = querySegHeight(loopSegs, td.centerX, pz, 16);
        tPts.push(new THREE.Vector3(td.centerX, py >= 0 ? py : td.floorY, pz));
      }
    }
    // Inner concrete vault (8.6m high, 25m wide)
    const vaultGeo = createTunnelVaultGeo(tPts, 25.0, 8.6);
    vaultGeo.computeBoundingSphere();
    const vaultMesh = new THREE.Mesh(vaultGeo, tunnelVaultMat);
    vaultMesh.castShadow = false;
    vaultMesh.receiveShadow = true;
    scene.add(vaultMesh);

    // Hollow 3D hillside rock overburden + wide sloping shoulder wings (FrontSide + frustum culled!)
    const rockGeo = createTunnelRockOverburdenGeo(tPts, 27.6, 104.0, 29.0);
    rockGeo.computeBoundingSphere();
    const rockShell = new THREE.Mesh(rockGeo, rockOverMat);
    rockShell.castShadow = false;
    rockShell.receiveShadow = true;
    scene.add(rockShell);

    // Flared rocky portal wing embankments extending smoothly from portal sides onto surrounding terrain
    const epStart = tPts[0];
    const epEnd = tPts[tPts.length - 1];
    const tDirX = td.axis === 'x' ? 1 : 0;
    const tDirZ = td.axis === 'z' ? 1 : 0;
    for (const [epPt, sSign] of [[epStart, -1], [epEnd, 1]]) {
      for (const side of [-1, 1]) {
        const wingGeo = createTunnelWingFlankGeo(epPt, tDirX * sSign, tDirZ * sSign, side, 24.0, 15.2, 52.0, 11.5);
        wingGeo.computeBoundingSphere();
        const wingMesh = new THREE.Mesh(wingGeo, rockOverMat);
        wingMesh.castShadow = false;
        wingMesh.receiveShadow = true;
        scene.add(wingMesh);
      }
    }

    // Open concrete portals + grounded embankment abutments (never floating with sky beneath on elevated viaducts!)
    for (const endIdx of [0, tPts.length - 1]) {
      const ep = tPts[endIdx];
      const yaw = td.axis === 'x' ? Math.PI * 0.5 : 0;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      const baseH = ep.y > 0.5 ? ep.y + 1.5 : 0;
      const pillarH = 9.4 + baseH;
      const pillarCY = ep.y + 9.4 - pillarH * 0.5;
      pushColoredBox(portalParts, 3.0, pillarH, 3.2, 0x868c94, q, ep.x, pillarCY, ep.z, -13.6, 0, 0);
      pushColoredBox(portalParts, 3.0, pillarH, 3.2, 0x868c94, q, ep.x, pillarCY, ep.z, 13.6, 0, 0);
      pushColoredBox(portalParts, 30.0, 2.2, 3.1, 0x7b8189, q, ep.x, ep.y + 9.2, ep.z, 0, 0, 0);
      pushColoredBox(portalParts, 24.4, 0.55, 0.25, 0xe6b42e, q, ep.x, ep.y + 8.05, ep.z, 0, 0, 1.55);

      const signRot = td.axis === 'x'
        ? (endIdx === 0 ? -Math.PI * 0.5 : Math.PI * 0.5)
        : (endIdx === 0 ? Math.PI : 0);
      const sx = ep.x + Math.sin(signRot) * 1.65;
      const sz = ep.z + Math.cos(signRot) * 1.65;
      addBackedSign(map, td.name, 'CLEARANCE 5.5m • LIGHTS ON', sx, ep.y + 9.2, sz, 11.5, 1.6, signRot, '#1b2838');
    }

    // Side rock/concrete embankment retaining walls along elevated tunnels so outer shoulders drop solidly to y = -1.5m
    if (td.floorY > 1.0) {
      const yaw = td.axis === 'x' ? Math.PI * 0.5 : 0;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      for (let i = 0; i < tPts.length - 1; i++) {
        const p0 = tPts[i];
        const p1 = tPts[i + 1];
        const mx = (p0.x + p1.x) * 0.5;
        const my = (p0.y + p1.y) * 0.5;
        const mz = (p0.z + p1.z) * 0.5;
        const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z) + 0.4;
        const wallH = my + 1.9;
        const wallCY = my + 0.4 - wallH * 0.5;
        pushColoredBox(portalParts, 2.4, wallH, segLen, 0x6f757d, q, mx, wallCY, mz, -13.6, 0, 0);
        pushColoredBox(portalParts, 2.4, wallH, segLen, 0x6f757d, q, mx, wallCY, mz, 13.6, 0, 0);
      }
      // Solid ground-level wingwall colliders outside viaduct deck so ground cars can't drive inside hollow rock overburden
      const midX = td.axis === 'x' ? (td.minX + td.maxX) * 0.5 : td.centerX;
      const midZ = td.axis === 'z' ? (td.minZ + td.maxZ) * 0.5 : td.centerZ;
      const spanLen = td.axis === 'x' ? (td.maxX - td.minX) : (td.maxZ - td.minZ);
      for (const sgn of [-1, 1]) {
        if (td.axis === 'z') {
          map.addCollider(midX + sgn * 14.5, midZ, 3.6, spanLen, -1.5, td.floorY + 1.0, 'tunnel_abutment');
        } else {
          map.addCollider(midX, midZ + sgn * 14.5, spanLen, 3.6, -1.5, td.floorY + 1.0, 'tunnel_abutment');
        }
      }
    }

    for (let i = 1; i < tPts.length; i += 2) {
      const tp = tPts[i];
      tunnelLightTransforms.push({ x: tp.x, y: tp.y + 8.15, z: tp.z, yaw: td.axis === 'x' ? Math.PI * 0.5 : 0 });
    }

    tunnelBoxes.push({
      name: td.name,
      minX: td.axis === 'x' ? td.minX - 2 : td.centerX - 13.5,
      maxX: td.axis === 'x' ? td.maxX + 2 : td.centerX + 13.5,
      minZ: td.axis === 'z' ? td.minZ - 2 : td.centerZ - 13.5,
      maxZ: td.axis === 'z' ? td.maxZ + 2 : td.centerZ + 13.5,
      ceilY: td.floorY + 8.1,
    });
  }

  if (portalParts.length) {
    const pm = new THREE.Mesh(mergeGeometries(portalParts, false), portalMat);
    pm.receiveShadow = true;
    scene.add(pm);
    for (const g of portalParts) g.dispose();
  }

  if (tunnelLightTransforms.length) {
    const tlGeo = new THREE.BoxGeometry(4.2, 0.18, 0.48);
    const tlInst = new THREE.InstancedMesh(tlGeo, tunnelLightMat, tunnelLightTransforms.length);
    for (let i = 0; i < tunnelLightTransforms.length; i++) {
      const tl = tunnelLightTransforms[i];
      dummy.position.set(tl.x, tl.y, tl.z);
      dummy.rotation.set(0, tl.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      tlInst.setMatrixAt(i, dummy.matrix);
    }
    tlInst.instanceMatrix.needsUpdate = true;
    tlInst.computeBoundingSphere();
    scene.add(tlInst);
  }

  // 5. Start / Finish Overhead F1 Highway Gantry at (520, 6.2, -160)
  const gx = 520;
  const gz = -160;
  const gy = 6.2;
  const gantryParts = [];
  const gq = new THREE.Quaternion();
  pushColoredBox(gantryParts, 0.9, 9.6, 0.9, 0x333c48, gq, gx - 12.2, gy + 4.8, gz);
  pushColoredBox(gantryParts, 0.9, 9.6, 0.9, 0x333c48, gq, gx + 12.2, gy + 4.8, gz);
  pushColoredBox(gantryParts, 25.3, 1.5, 1.2, 0x1e293b, gq, gx, gy + 8.8, gz);
  // Suspended FIA 5-Pod Start Gantry Housing (bottom at gy+7.55m -> clean 7.55m clearance over track!)
  pushColoredBox(gantryParts, 7.6, 0.56, 0.96, 0x0f172a, gq, gx, gy + 7.83, gz);
  const gm = new THREE.Mesh(mergeGeometries(gantryParts, false), kerbMat);
  gm.castShadow = false;
  scene.add(gm);
  for (const g of gantryParts) g.dispose();
  addBackedSign(map, 'CHANDIL F1 PERIMETER CIRCUIT', 'START / FINISH • FIA GRADE-1 LOOP', gx, gy + 8.8, gz - 0.70, 16, 1.6, Math.PI, '#15202e');
  addBackedSign(map, 'CHANDIL F1 PERIMETER CIRCUIT', 'START / FINISH • FIA GRADE-1 LOOP', gx, gy + 8.8, gz + 0.70, 16, 1.6, 0, '#15202e');

  // 5-Red-Light Start Signal Bulbs on Forward & Rear Pod Faces (synced with GRID_COUNTDOWN!)
  const gantryRedMats = [];
  const gantryBulbGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.08, 12);
  gantryBulbGeo.rotateX(Math.PI / 2);
  for (let p = 0; p < 5; p++) {
    const px = gx - 2.6 + p * 1.3;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x2b0a0a,
      emissive: 0xdc2626,
      emissiveIntensity: 0.0,
      roughness: 0.25,
    });
    mat.userData.dynamic = true;
    gantryRedMats.push(mat);
    for (const fz of [-0.50, 0.50]) {
      const m = new THREE.Mesh(gantryBulbGeo, mat);
      m.position.set(px, gy + 7.83, gz + fz);
      m.castShadow = false;
      m.userData.noSSAO = true;
      scene.add(m);
    }
  }
  const gantryGoMat = new THREE.MeshStandardMaterial({
    color: 0x0b2615,
    emissive: 0x22c55e,
    emissiveIntensity: 0.0,
    roughness: 0.25,
  });
  gantryGoMat.userData.dynamic = true;
  const gantryGoBarGeo = new THREE.BoxGeometry(6.8, 0.09, 1.04);
  const gantryGoMesh = new THREE.Mesh(gantryGoBarGeo, gantryGoMat);
  gantryGoMesh.position.set(gx, gy + 8.12, gz);
  gantryGoMesh.castShadow = false;
  gantryGoMesh.userData.noSSAO = true;
  scene.add(gantryGoMesh);

  const setGantryLights = (redLights = 0, isGo = false) => {
    for (let i = 0; i < gantryRedMats.length; i++) {
      const on = !isGo && i < redLights;
      gantryRedMats[i].color.setHex(on ? 0xef4444 : 0x2b0a0a);
      gantryRedMats[i].emissiveIntensity = on ? 2.4 : 0.0;
    }
    gantryGoMat.color.setHex(isGo ? 0x22c55e : 0x0b2615);
    gantryGoMat.emissiveIntensity = isGo ? 1.85 : 0.0;
  };

  // 6. Road-Hugging Corner Fillet Polygons + Layered Curved Markings (ZERO lane-blocking barriers!)
  const createJunctionAsphaltMat = (isF1Tone = false) => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const jctx = c.getContext('2d');
    jctx.fillStyle = isF1Tone ? '#252930' : '#31363e';
    jctx.fillRect(0, 0, 512, 512);
    let s = isF1Tone ? 9191 : 7373;
    const jr = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 12000; i++) {
      jctx.fillStyle = jr() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
      jctx.fillRect(Math.floor(jr() * 512), Math.floor(jr() * 512), 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  };
  const juncExprMat = createJunctionAsphaltMat(false);
  const juncF1Mat = createJunctionAsphaltMat(true);
  const juncMarkMat = new THREE.MeshStandardMaterial({
    color: 0xdce2ea,
    roughness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    depthWrite: false,
  });

  // Drivable barycentric surface triangles for ALL junction fillet aprons so cars/players never fall through!
  const junctionFilletTris = [];

  const buildJunctionPolygonMesh = (contourXZ, yFn, mat, addSkirt = false) => {
    const vec2s = contourXZ.map(([x, z]) => new THREE.Vector2(x, z));
    const tris = THREE.ShapeUtils.triangulateShape(vec2s, []);
    const pos = [];
    const uv = [];
    const idx = [];
    const ys = [];
    for (let i = 0; i < vec2s.length; i++) {
      const p = vec2s[i];
      const py = yFn(p.x, p.y);
      ys.push(py);
      pos.push(p.x, py, p.y);
      uv.push(p.x * 0.05, p.y * 0.05);
    }
    for (const [a, b, c] of tris) {
      // Ensure +Y upward normal
      const ax = vec2s[b].x - vec2s[a].x, az = vec2s[b].y - vec2s[a].y;
      const bx = vec2s[c].x - vec2s[a].x, bz = vec2s[c].y - vec2s[a].y;
      if (ax * bz - az * bx < 0) idx.push(a, b, c);
      else idx.push(a, c, b);
      junctionFilletTris.push({
        ax: vec2s[a].x, ay: ys[a], az: vec2s[a].y,
        bx: vec2s[b].x, by: ys[b], bz: vec2s[b].y,
        cx: vec2s[c].x, cy: ys[c], cz: vec2s[c].y,
        minX: Math.min(vec2s[a].x, vec2s[b].x, vec2s[c].x) - 0.6,
        maxX: Math.max(vec2s[a].x, vec2s[b].x, vec2s[c].x) + 0.6,
        minZ: Math.min(vec2s[a].y, vec2s[b].y, vec2s[c].y) - 0.6,
        maxZ: Math.max(vec2s[a].y, vec2s[b].y, vec2s[c].y) + 0.6,
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    scene.add(mesh);

    if (addSkirt) {
      const skirtParts = [];
      for (let i = 0; i < vec2s.length; i++) {
        const p0 = vec2s[i];
        const p1 = vec2s[(i + 1) % vec2s.length];
        const y0 = yFn(p0.x, p0.y);
        const y1 = yFn(p1.x, p1.y);
        const mx = (p0.x + p1.x) * 0.5;
        const mz = (p0.y + p1.y) * 0.5;
        const my = (y0 + y1) * 0.5;
        const len = Math.hypot(p1.x - p0.x, p1.y - p0.y) + 0.2;
        const yaw = Math.atan2(p1.x - p0.x, p1.y - p0.y);
        const h = Math.max(1.2, my + 1.5);
        const sq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
        pushColoredBox(skirtParts, 0.65, h, len, 0x6b727a, sq, mx, my - h * 0.5 - 0.05, mz);
      }
      if (skirtParts.length) {
        const sm = new THREE.Mesh(mergeGeometries(skirtParts, false), concreteMat);
        sm.receiveShadow = true;
        scene.add(sm);
        for (const g of skirtParts) g.dispose();
      }
    }
  };

  const markGeos = [];
  const pushMarkCurve = (pts3, width = 0.26, dashed = false) => {
    for (let i = 0; i < pts3.length - 1; i++) {
      if (dashed && i % 2 === 1) continue;
      const p0 = pts3[i], p1 = pts3[i + 1];
      const x0 = Array.isArray(p0) ? p0[0] : p0.x;
      const y0 = Array.isArray(p0) ? p0[1] : p0.y;
      const z0 = Array.isArray(p0) ? p0[2] : p0.z;
      const x1 = Array.isArray(p1) ? p1[0] : p1.x;
      const y1 = Array.isArray(p1) ? p1[1] : p1.y;
      const z1 = Array.isArray(p1) ? p1[2] : p1.z;
      if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(z0) ||
          !Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(z1)) continue;
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len <= 0.01) continue;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const g = new THREE.PlaneGeometry(width, len + 0.08);
      g.rotateX(-Math.PI / 2);
      g.rotateY(yaw);
      g.translate((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.045, (z0 + z1) * 0.5);
      markGeos.push(g);
    }
  };

  // Guaranteed World-Orientation-Safe Side Edge Sampler (wantSouth=true ALWAYS picks +Z side, wantSouth=false ALWAYS picks -Z side!)
  const sampleCurveNorthSouthEdge = (curve, t, wantSouth, offsetM) => {
    const p = curve.getPoint(t);
    const tang = curve.getTangent(t);
    tang.y = 0;
    if (tang.lengthSq() > 1e-6) tang.normalize();
    const px = tang.z;
    const pz = -tang.x;
    const wantZ = wantSouth ? 1 : -1;
    const sign = (pz * wantZ) >= 0 ? 1 : -1;
    return [p.x + px * sign * offsetM, p.z + pz * sign * offsetM, p.y];
  };

  // Exact t where addDeckAndFurniture stops placing straight connector barriers
  const connArcStartT = Math.floor(0.72 * 48) / 48; // 0.729166...

  // A. West Connector <-> F1 Loop Flared Corner Fillets (non-crossing, North-to-North & South-to-South!)
  const wA_n0 = sampleCurveNorthSouthEdge(westConnCurve, connArcStartT, false, 8.05);
  const wA_n1 = sampleCurveNorthSouthEdge(westConnCurve, 0.84, false, 8.8);
  const wA_n2 = sampleCurveNorthSouthEdge(westConnCurve, 0.94, false, 11.2);
  const wA_s2 = sampleCurveNorthSouthEdge(westConnCurve, 0.94, true, 11.2);
  const wA_s1 = sampleCurveNorthSouthEdge(westConnCurve, 0.84, true, 8.8);
  const wA_s0 = sampleCurveNorthSouthEdge(westConnCurve, connArcStartT, true, 8.05);
  buildJunctionPolygonMesh([
    [-625, -342],
    [wA_n2[0], wA_n2[1]], [wA_n1[0], wA_n1[1]], [wA_n0[0], wA_n0[1]],
    [wA_s0[0], wA_s0[1]], [wA_s1[0], wA_s1[1]], [wA_s2[0], wA_s2[1]],
    [-625, -278],
  ], () => 6.026, juncF1Mat, false);
  pushMarkCurve([[-624.8, 6.03, -342], [wA_n2[0], 6.03, wA_n2[1]], [wA_n1[0], 6.03, wA_n1[1]], [wA_n0[0], 6.03, wA_n0[1]]], 0.28, false);
  pushMarkCurve([[-624.8, 6.03, -278], [wA_s2[0], 6.03, wA_s2[1]], [wA_s1[0], 6.03, wA_s1[1]], [wA_s0[0], 6.03, wA_s0[1]]], 0.28, false);

  // B. East Connector <-> F1 Loop Flared Corner Fillets (flat at 7.624m matching loop/connector elevation, ZERO crossed edges!)
  const eB_n0 = sampleCurveNorthSouthEdge(eastConnCurve, connArcStartT, false, 8.05);
  const eB_n1 = sampleCurveNorthSouthEdge(eastConnCurve, 0.84, false, 8.8);
  const eB_n2 = sampleCurveNorthSouthEdge(eastConnCurve, 0.94, false, 11.2);
  const eB_s2 = sampleCurveNorthSouthEdge(eastConnCurve, 0.94, true, 11.2);
  const eB_s1 = sampleCurveNorthSouthEdge(eastConnCurve, 0.84, true, 8.8);
  const eB_s0 = sampleCurveNorthSouthEdge(eastConnCurve, connArcStartT, true, 8.05);
  buildJunctionPolygonMesh([
    [510, -342],
    [eB_n2[0], eB_n2[1]], [eB_n1[0], eB_n1[1]], [eB_n0[0], eB_n0[1]],
    [eB_s0[0], eB_s0[1]], [eB_s1[0], eB_s1[1]], [eB_s2[0], eB_s2[1]],
    [510, -278],
  ], () => 7.624, juncF1Mat, false);
  pushMarkCurve([[509.8, 7.63, -342], [eB_n2[0], 7.63, eB_n2[1]], [eB_n1[0], 7.63, eB_n1[1]], [eB_n0[0], 7.63, eB_n0[1]]], 0.28, false);
  pushMarkCurve([[509.8, 7.63, -278], [eB_s2[0], 7.63, eB_s2[1]], [eB_s1[0], 7.63, eB_s1[1]], [eB_s0[0], 7.63, eB_s0[1]]], 0.28, false);

  // Outer Corner Concrete Curbs & Retaining Toe (strictly OUTSIDE North-to-North & South-to-South verges -> ZERO road crossbars!)
  const cornerBarrierParts = [];
  const cornerBarrierSegments = []; // Tracked for static sanity verification
  const pushBarrierArc = (pts3, yVal) => {
    for (let i = 0; i < pts3.length - 1; i++) {
      const [x0, z0] = pts3[i], [x1, z1] = pts3[i + 1];
      const len = Math.hypot(x1 - x0, z1 - z0) + 0.2;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      const bq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
      pushColoredBox(cornerBarrierParts, 0.65, 0.34, len, 0x5c636d, bq, (x0 + x1) * 0.5, yVal + 0.16, (z0 + z1) * 0.5);
      pushColoredBox(cornerBarrierParts, 0.36, 0.58, len, 0x676f7a, bq, (x0 + x1) * 0.5, yVal + 0.62, (z0 + z1) * 0.5);
      cornerBarrierSegments.push({ x0, z0, x1, z1 });
    }
  };
  // West Loop <-> West Connector outer flared corner barriers (flush continuation from connArcStartT, strictly outside BOTH roads!)
  const wB_n0 = sampleCurveNorthSouthEdge(westConnCurve, connArcStartT, false, 8.48);
  const wB_n1 = sampleCurveNorthSouthEdge(westConnCurve, 0.82, false, 9.6);
  const wB_n2 = [Math.max(-622.8, wB_n1[0] - 8.5), Math.min(-332, wB_n1[1] - 11.0)];
  const wB_s0 = sampleCurveNorthSouthEdge(westConnCurve, connArcStartT, true, 8.48);
  const wB_s1 = sampleCurveNorthSouthEdge(westConnCurve, 0.82, true, 9.6);
  const wB_s2 = [Math.max(-622.8, wB_s1[0] - 8.5), Math.max(-284, wB_s1[1] + 9.0)];
  pushBarrierArc([[-623.5, -345], wB_n2, [Math.max(-621.0, wB_n1[0]), wB_n1[1]], [wB_n0[0], wB_n0[1]]], 6.0);
  pushBarrierArc([[-623.5, -275], wB_s2, [Math.max(-621.0, wB_s1[0]), wB_s1[1]], [wB_s0[0], wB_s0[1]]], 6.0);

  // East Loop <-> East Connector outer flared corner barriers (flush continuation from connArcStartT, strictly x <= 508.5!)
  const eB_barNW0 = sampleCurveNorthSouthEdge(eastConnCurve, connArcStartT, false, 8.48);
  const eB_barNW1 = sampleCurveNorthSouthEdge(eastConnCurve, 0.82, false, 9.6);
  const eB_barNW2 = [Math.min(506.8, eB_barNW1[0] + 10.0), Math.min(-326, eB_barNW1[1] - 13.0)];
  const eB_barSE0 = sampleCurveNorthSouthEdge(eastConnCurve, connArcStartT, true, 8.48);
  const eB_barSE1 = sampleCurveNorthSouthEdge(eastConnCurve, 0.82, true, 9.6);
  const eB_barSE2 = [Math.min(506.8, eB_barSE1[0] + 10.0), Math.max(-281, eB_barSE1[1] + 6.0)];
  pushBarrierArc([[508.5, -345], eB_barNW2, [Math.min(504.5, eB_barNW1[0]), eB_barNW1[1]], [eB_barNW0[0], eB_barNW0[1]]], 7.6);
  pushBarrierArc([[508.5, -275], eB_barSE2, [Math.min(504.5, eB_barSE1[0]), eB_barSE1[1]], [eB_barSE0[0], eB_barSE0[1]]], 7.6);

  if (cornerBarrierParts.length) {
    const cbm = new THREE.Mesh(mergeGeometries(cornerBarrierParts, false), concreteMat);
    cbm.receiveShadow = true;
    scene.add(cbm);
    for (const g of cornerBarrierParts) g.dispose();
  }

  // C. West Dam Y-Junction: Continuous flared asphalt fillet + flush Y-split decals (ZERO fall-through!)
  const wC_n0 = sampleCurveNorthSouthEdge(westConnCurve, 0.01, false, 8.0);
  const wC_n1 = sampleCurveNorthSouthEdge(westConnCurve, 0.16, false, 8.0);
  const wC_s1 = sampleCurveNorthSouthEdge(westConnCurve, 0.16, true, 8.0);
  const wC_s0 = sampleCurveNorthSouthEdge(westConnCurve, 0.01, true, 8.0);
  buildJunctionPolygonMesh([
    [westSplitPt.x + 6.5, westSplitPt.z + 6.2],
    [wC_s0[0], wC_s0[1]],
    [wC_s1[0], wC_s1[1]],
    [wC_n1[0], wC_n1[1]],
    [wC_n0[0], wC_n0[1]],
    [westSplitPt.x + 7.5, westSplitPt.z - 6.8],
  ], (px, pz) => {
    const cy = querySegHeight(westConnSegs, px, pz, 20);
    return cy >= 0 ? cy + 0.015 : westSplitPt.y + 0.015;
  }, juncExprMat, false);
  pushMarkCurve([
    [westSplitPt.x - 4, westSplitPt.y + 0.042, westSplitPt.z + 6],
    [westSplitPt.x - 8, westSplitPt.y + 0.042, westSplitPt.z - 2],
    [westSplitPt.x - 14, westSplitPt.y - 0.06, westSplitPt.z - 8],
  ], 0.26, true);
  pushMarkCurve([
    [westSplitPt.x + 2, westSplitPt.y + 0.042, westSplitPt.z + 6],
    [westSplitPt.x + 4, westSplitPt.y + 0.08, westSplitPt.z - 1],
    [westSplitPt.x + 7, westSplitPt.y + 0.22, westSplitPt.z - 10],
  ], 0.26, true);

  // D. East Dam Merge Tight Y-Merge Polygon (280, 0, -140) + Gore Chevrons + Flexible Delineators (zero protruding wings!)
  buildJunctionPolygonMesh([
    [266, -146], [266, -133],
    [272.5, -121], [287.5, -121],
    [299, -144], [292, -153],
    [280, -147],
  ], () => 0.022, juncExprMat, false);
  pushMarkCurve([[266, 0.038, -133], [271, 0.038, -126], [273.2, 0.038, -120]], 0.28, false);
  pushMarkCurve([[299, 0.038, -144], [289, 0.038, -127], [286.8, 0.038, -120]], 0.28, false);
  pushMarkCurve([[267, 0.038, -146], [280, 0.038, -147], [292, 0.038, -152]], 0.28, false);
  pushMarkCurve([[267, 0.038, -139], [276, 0.038, -134], [280, 0.038, -120]], 0.24, true);
  pushMarkCurve([[296, 0.038, -148], [286, 0.038, -135], [280, 0.038, -120]], 0.24, true);
  for (let g = 0; g < 5; g++) {
    const cg = new THREE.PlaneGeometry(2.4, 0.42);
    cg.rotateX(-Math.PI / 2);
    cg.rotateY(-0.58);
    cg.translate(277 + g * 2.0, 0.042, -144 - g * 1.1);
    markGeos.push(cg);
  }
  // Flexible Orange/White Spring Delineator Bollards in East Dam Merge V-Gore Nose (never blocking lanes!)
  {
    const bolGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.85, 8);
    const bolMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    for (const [bx, bz] of [[279, -146.5], [280.5, -148.5], [282, -150.5]]) {
      const bm = new THREE.Mesh(bolGeo, bolMat);
      bm.position.set(bx, 0.42, bz);
      scene.add(bm);
    }
  }
  if (markGeos.length) {
    const mm = new THREE.Mesh(mergeGeometries(markGeos, false), juncMarkMat);
    scene.add(mm);
    for (const g of markGeos) g.dispose();
  }

  // 7. Cliffside Rock Outcrops strictly ON TERRAIN & FAR OFF-ASPHALT (>= 25m clear of ALL roads/junctions!)
  for (let i = 0; i < 14; i++) {
    const t = (i + 0.5) / 14;
    const p = eastConnCurve.getPoint(t);
    const tang = eastConnCurve.getTangent(t);
    const side = i % 2 === 0 ? 1 : -1;
    const rx = p.x + (-tang.z) * side * 31.0;
    const rz = p.z + (tang.x) * side * 31.0;
    if (isInJunctionCutout(rx, rz)) continue;
    if (querySegHeight(eastConnSegs, rx, rz, 24.0) >= 0) continue;
    if (querySegHeight(westConnSegs, rx, rz, 24.0) >= 0) continue;
    if (querySegHeight(loopSegs, rx, rz, 24.0) >= 0) continue;
    const terrY = Math.max(0, map.getMountainHeight ? map.getMountainHeight(rx, rz) : 0);
    rockTransforms.push({ x: rx, y: terrY - 0.25, z: rz, s: 1.7 + (i % 3) * 0.6, yaw: i * 1.1 });
    placementObstacles.push({ x: rx, z: rz, kind: 'rock' });
  }
  if (rockTransforms.length) {
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      map: map.textures.rockTex,
      normalMap: map.textures.rockNormalTex,
      roughnessMap: map.textures.rockRoughnessTex,
      roughness: 0.92,
    });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockTransforms.length);
    for (let i = 0; i < rockTransforms.length; i++) {
      const r = rockTransforms[i];
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0.2, r.yaw, 0.1);
      dummy.scale.set(r.s * 1.3, r.s * 0.78, r.s);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.computeBoundingSphere();
    scene.add(rockInst);
  }

  // Anchored Wide-Span Steel Portal Gantry at West Y-Junction (48m span -> BOTH pillars strictly outside road shoulders!)
  {
    const wyRot = Math.PI * 0.30;
    const wSpan = 48.0;
    const wGx = westSplitPt.x - 1.5;
    const wGz = westSplitPt.z + 1.5;
    const wGy = westSplitPt.y + 8.2;
    const wC = Math.cos(wyRot);
    const wS = Math.sin(wyRot);
    const p1x = wGx - wC * (wSpan * 0.5);
    const p1z = wGz + wS * (wSpan * 0.5);
    const p2x = wGx + wC * (wSpan * 0.5);
    const p2z = wGz - wS * (wSpan * 0.5);
    const pH = wGy + 2.4;
    map.makeBox(0.55, pH, 0.55, 0x333c48, p1x, (pH * 0.5) - 1.5, p1z, { collide: true, tag: 'gantry_pole' });
    map.makeBox(0.55, pH, 0.55, 0x333c48, p2x, (pH * 0.5) - 1.5, p2z, { collide: true, tag: 'gantry_pole' });
    map.makeBox(wSpan + 0.8, 0.52, 0.52, 0x333c48, wGx, wGy + 0.65, wGz, { rotY: wyRot, collide: false });
    addBackedSign(
      map,
      'WEST DAM Y-JUNCTION',
      '← TOWN / MARKET  •  F1 MOUNTAIN LOOP ↑',
      wGx, wGy, wGz, 11.5, 1.7, wyRot, '#1b2838',
      '← CHANDIL DAM CREST  •  TOWN / AIRPORT →',
      'WEST DAM Y-JUNCTION'
    );
  }
  // Secondary East Connector Portal Gantry shifted ~85m ahead along connector (no double-stacked gantry at merge!)
  {
    const ecPt = eastConnCurve.getPoint(0.34);
    const ecTan = eastConnCurve.getTangent(0.34);
    const ecYaw = Math.atan2(ecTan.x, ecTan.z);
    const eC = Math.cos(ecYaw);
    const eS = Math.sin(ecYaw);
    const eSpan = 22.0;
    const eGy = ecPt.y + 7.8;
    map.makeBox(0.45, eGy + 0.8, 0.45, 0x333c48, ecPt.x - eC * (eSpan * 0.5), (eGy + 0.8) * 0.5, ecPt.z + eS * (eSpan * 0.5), { collide: true, tag: 'gantry_pole' });
    map.makeBox(0.45, eGy + 0.8, 0.45, 0x333c48, ecPt.x + eC * (eSpan * 0.5), (eGy + 0.8) * 0.5, ecPt.z - eS * (eSpan * 0.5), { collide: true, tag: 'gantry_pole' });
    map.makeBox(eSpan + 0.6, 0.45, 0.45, 0x333c48, ecPt.x, eGy + 0.65, ecPt.z, { rotY: ecYaw, collide: false });
    addBackedSign(
      map,
      'EAST DAM HIGHWAY MERGE',
      '← AIRPORT EXPWY  •  F1 MOUNTAIN LOOP ↗',
      ecPt.x, eGy, ecPt.z, 11.5, 1.7, ecYaw + Math.PI, '#1b2838',
      'TO CHANDIL DAM & TOWN ↓',
      'EAST DAM CONNECTOR'
    );
  }

  const checkpoints = [
    { id: 'S1', name: 'East Mountain Tunnel', x: 520, z: 95, r: 22 },
    { id: 'S2', name: 'South Ridge Tunnel', x: -69, z: 465, r: 22 },
    { id: 'S3', name: 'NW Dam Ridge Tunnel', x: -286, z: -675, r: 22 },
    { id: 'S4', name: 'NE Dalma Tunnel', x: 195, z: -675, r: 22 },
  ];
  const speedTrap = { x: 520, z: 18, r: 20 };
  const loopLen = Math.max(1, loopCurve.getLength());
  const MIN_VALID_LAP_MS = Math.max(44000, Math.round((loopLen / 95) * 1000));
  const bestSectorMs = [0, 0, 0, 0];
  let bestLapMs = 0;
  try {
    const saved = Number(localStorage.getItem('chandil_f1_best_v2_ms'));
    if (Number.isFinite(saved) && saved >= MIN_VALID_LAP_MS) bestLapMs = saved;
  } catch { /* ignore */ }
  const lapState = {
    active: false,
    lap: 1,
    lapStartMs: 0,
    lastLapMs: 0,
    sectorStartMs: 0,
    sectorColors: ['none', 'none', 'none', 'none'],
    sectorIdx: 0, // 0..3 (must hit all 4 sectors S1..S4 before Start/Finish completes a valid lap)
    sectorsHit: 0,
    topKmh: 0,
    lastTrapKmh: 0,
    offLoopTimer: 0,
    lastStartCrossMs: 0,
  };

  const ARC_SAMPLES = 400;
  const arcPts = new Array(ARC_SAMPLES);
  const arcGrid = new Map();
  const ARC_CELL = 80;
  for (let i = 0; i < ARC_SAMPLES; i++) {
    const pt = loopCurve.getPointAt(i / ARC_SAMPLES);
    arcPts[i] = pt;
    const key = `${Math.floor(pt.x / ARC_CELL)},${Math.floor(pt.z / ARC_CELL)}`;
    let list = arcGrid.get(key);
    if (!list) { list = []; arcGrid.set(key, list); }
    list.push(i);
  }
  const findClosestLoopU = (px, pz) => {
    let bestI = -1;
    let bestD2 = Infinity;
    const cx = Math.floor(px / ARC_CELL);
    const cz = Math.floor(pz / ARC_CELL);
    for (let gx = cx - 1; gx <= cx + 1; gx++) {
      for (let gz = cz - 1; gz <= cz + 1; gz++) {
        const list = arcGrid.get(`${gx},${gz}`);
        if (!list) continue;
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          const dx = arcPts[i].x - px;
          const dz = arcPts[i].z - pz;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) { bestD2 = d2; bestI = i; }
        }
      }
    }
    if (bestI < 0) {
      for (let i = 0; i < ARC_SAMPLES; i++) {
        const dx = arcPts[i].x - px;
        const dz = arcPts[i].z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; bestI = i; }
      }
    }
    let bestU = bestI / ARC_SAMPLES;
    const span = 1.2 / ARC_SAMPLES;
    let bestRefD2 = Infinity;
    for (let s = -10; s <= 10; s++) {
      const u = (((bestU + (s / 10) * span) % 1) + 1) % 1;
      const pt = loopCurve.getPointAt(u);
      const d2 = (pt.x - px) ** 2 + (pt.z - pz) ** 2;
      if (d2 < bestRefD2) {
        bestRefD2 = d2;
        bestU = u;
      }
    }
    return bestU;
  };
  const sfU = findClosestLoopU(520, -160);
  const cpUs = checkpoints.map((cp) => findClosestLoopU(cp.x, cp.z));

  const getPoseAtU = (uNorm, lateral = 0) => {
    const u = ((uNorm % 1) + 1) % 1;
    const pt = loopCurve.getPointAt(u);
    const tang = loopCurve.getTangentAt(u);
    tang.y = 0;
    if (tang.lengthSq() > 1e-6) tang.normalize();
    else tang.set(0, 0, 1);
    const rx = tang.z;
    const rz = -tang.x;
    const gx = pt.x + rx * lateral;
    const gz = pt.z + rz * lateral;
    const segY = querySegHeight(loopSegs, gx, gz, 12.0);
    const gy = segY >= 0 ? segY : pt.y;
    return { x: gx, y: gy, z: gz, yaw: Math.atan2(tang.x, tang.z), u };
  };

  // Real FIA Grade-1 Track Surface Markings, Braking Skid Marks & Painted Matte DRS Lines (ZERO Boost Pads!)
  // 1. Subtle Rubberized Racing-Line Marbling around circuit
  {
    const rlTransforms = [];
    for (let i = 0; i < loopPts.length - 1; i += 2) {
      const p0 = loopPts[i];
      const p1 = loopPts[(i + 1) % (loopPts.length - 1)];
      if (isInJunctionCutout(p0.x, p0.z)) continue;
      const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z) * 1.9;
      rlTransforms.push({ x: (p0.x + p1.x) * 0.5, y: (p0.y + p1.y) * 0.5 + 0.037, z: (p0.z + p1.z) * 0.5, yaw, len });
    }
    if (rlTransforms.length) {
      const rlGeo = new THREE.PlaneGeometry(5.2, 1.0);
      rlGeo.rotateX(-Math.PI / 2);
      const rlMat = new THREE.MeshBasicMaterial({
        color: 0x101216,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const rlInst = new THREE.InstancedMesh(rlGeo, rlMat, rlTransforms.length);
      rlInst.castShadow = false;
      rlInst.userData.noSSAO = true;
      for (let i = 0; i < rlTransforms.length; i++) {
        const r = rlTransforms[i];
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, r.yaw, 0);
        dummy.scale.set(1, 1, r.len);
        dummy.updateMatrix();
        rlInst.setMatrixAt(i, dummy.matrix);
      }
      rlInst.instanceMatrix.needsUpdate = true;
      rlInst.computeBoundingSphere();
      scene.add(rlInst);
    }
  }

  // 2. Painted Matte DRS Activation Lines + Road Stencils on Clean Straights (Visual Marker ONLY — Manual [Shift/B] ERS!)
  const drsZoneCoords = [
    { x: 520, z: -115 },
    { x: 520, z: 215 },
    { x: 200, z: 465 },
    { x: -635, z: -155 },
    { x: -95, z: -675 },
  ];
  {
    const drsPaintGeo = new THREE.PlaneGeometry(16.0, 5.4);
    drsPaintGeo.rotateX(-Math.PI / 2);
    const drsPaintMat = new THREE.MeshBasicMaterial({
      map: makeMatteDRSPaintTex(),
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const drsInst = new THREE.InstancedMesh(drsPaintGeo, drsPaintMat, drsZoneCoords.length);
    drsInst.castShadow = false;
    drsInst.userData.noSSAO = true;
    for (let i = 0; i < drsZoneCoords.length; i++) {
      const dz = drsZoneCoords[i];
      const u = findClosestLoopU(dz.x, dz.z);
      const pose = getPoseAtU(u, 0);
      dummy.position.set(pose.x, pose.y + 0.039, pose.z);
      dummy.rotation.set(0, pose.yaw + Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      drsInst.setMatrixAt(i, dummy.matrix);
    }
    drsInst.instanceMatrix.needsUpdate = true;
    drsInst.computeBoundingSphere();
    scene.add(drsInst);
  }

  // 3. Elevated Viaduct Semi-Transparent Catch-Fence Uprights & Crisp Dark-Steel Chain-Link Mesh (tangent & slope aligned!)
  {
    const fenceSegs = [];
    const nLoop = loopPts.length - 1;
    const normX = new Float32Array(nLoop);
    const normZ = new Float32Array(nLoop);
    for (let i = 0; i < nLoop; i++) {
      const pPrev = loopPts[(i - 1 + nLoop) % nLoop];
      const pNext = loopPts[(i + 1) % nLoop];
      const tx = pNext.x - pPrev.x;
      const tz = pNext.z - pPrev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      normX[i] = tz / tLen;
      normZ[i] = -tx / tLen;
    }
    const isTunnelArea = (px, pz) => {
      for (const td of tunnelDefs) {
        if (px >= td.minX - 6 && px <= td.maxX + 6 && pz >= td.minZ - 6 && pz <= td.maxZ + 6) return true;
      }
      return false;
    };
    const BARRIER_LAT = 11.48;
    const FENCE_H = 1.24;
    const FENCE_CENTER_OFF = 0.91 + FENCE_H * 0.5;
    for (let i = 0; i < nLoop; i += 2) {
      const iNext = (i + 2) % nLoop;
      const p0 = loopPts[i];
      const p1 = loopPts[iNext];
      const my = (p0.y + p1.y) * 0.5;
      if (my < 4.5) continue;
      for (const side of [-1, 1]) {
        const ax = p0.x + side * normX[i] * BARRIER_LAT;
        const ay = p0.y;
        const az = p0.z + side * normZ[i] * BARRIER_LAT;
        const bx = p1.x + side * normX[iNext] * BARRIER_LAT;
        const by = p1.y;
        const bz = p1.z + side * normZ[iNext] * BARRIER_LAT;
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        if (isInJunctionCutout(mx, mz) || isInJunctionCutout(ax, az) || isInJunctionCutout(bx, bz)) continue;
        if (isTunnelArea(mx, mz) || isTunnelArea(ax, az) || isTunnelArea(bx, bz)) continue;
        const dx = bx - ax;
        const dy = by - ay;
        const dz = bz - az;
        const segLen3D = Math.hypot(dx, dy, dz);
        if (segLen3D < 0.5) continue;
        fenceSegs.push({
          mx,
          my: my + FENCE_CENTER_OFF,
          mz,
          dx: dx / segLen3D,
          dy: dy / segLen3D,
          dz: dz / segLen3D,
          len: segLen3D,
          postX: ax,
          postY: ay + FENCE_CENTER_OFF,
          postZ: az,
        });
      }
    }
    if (fenceSegs.length) {
      const meshGeo = new THREE.PlaneGeometry(1.0, FENCE_H);
      const meshMat = new THREE.MeshStandardMaterial({
        map: makeCatchFenceTex(),
        alphaTest: 0.42,
        roughness: 0.65,
        metalness: 0.50,
        side: THREE.DoubleSide,
      });
      const fenceInst = new THREE.InstancedMesh(meshGeo, meshMat, fenceSegs.length);
      fenceInst.castShadow = false;
      fenceInst.receiveShadow = false;
      const fPostGeo = new THREE.BoxGeometry(0.08, FENCE_H + 0.06, 0.08);
      const fPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.52 });
      const fPostInst = new THREE.InstancedMesh(fPostGeo, fPostMat, fenceSegs.length);
      fPostInst.castShadow = false;
      fPostInst.receiveShadow = false;

      const xAxis = new THREE.Vector3();
      const yAxis = new THREE.Vector3();
      const zAxis = new THREE.Vector3();
      const worldUp = new THREE.Vector3(0, 1, 0);
      const rotMat = new THREE.Matrix4();
      const postQuat = new THREE.Quaternion();

      for (let i = 0; i < fenceSegs.length; i++) {
        const fs = fenceSegs[i];
        xAxis.set(fs.dx, fs.dy, fs.dz).normalize();
        zAxis.crossVectors(xAxis, worldUp);
        if (zAxis.lengthSq() < 1e-6) zAxis.set(0, 0, 1);
        else zAxis.normalize();
        yAxis.crossVectors(zAxis, xAxis).normalize();
        rotMat.makeBasis(xAxis, yAxis, zAxis);

        dummy.position.set(fs.mx, fs.my, fs.mz);
        dummy.quaternion.setFromRotationMatrix(rotMat);
        dummy.scale.set(fs.len, 1, 1);
        dummy.updateMatrix();
        fenceInst.setMatrixAt(i, dummy.matrix);

        postQuat.setFromAxisAngle(worldUp, Math.atan2(fs.dx, fs.dz));
        dummy.position.set(fs.postX, fs.postY, fs.postZ);
        dummy.quaternion.copy(postQuat);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        fPostInst.setMatrixAt(i, dummy.matrix);
      }
      fenceInst.instanceMatrix.needsUpdate = true;
      fPostInst.instanceMatrix.needsUpdate = true;
      fenceInst.computeBoundingSphere();
      fPostInst.computeBoundingSphere();
      scene.add(fenceInst, fPostInst);
    }
  }

  // 3b. FIA Grade-1 Trackside Racing Sponsor Hoardings (Shared 512x512 Atlas, FrontSide, castShadow=false)
  {
    const brands = [
      { title: 'CHANDIL GP', bg: '#111827', bar: '#dc2626', fg: '#f8fafc' },
      { title: 'DALMA ENERGY', bg: '#0c2340', bar: '#38bdf8', fg: '#f1f5f9' },
      { title: 'APEX TYRES', bg: '#18181b', bar: '#eab308', fg: '#fef08a' },
      { title: 'SUBARNAREKHA', bg: '#064e3b', bar: '#10b981', fg: '#ecfdf5' },
      { title: 'JHAR AERO', bg: '#31102f', bar: '#f97316', fg: '#fff7ed' },
      { title: 'DRS ZONE', bg: '#0f172a', bar: '#22c55e', fg: '#dcfce7' },
    ];
    const atlas = document.createElement('canvas');
    atlas.width = 512;
    atlas.height = 512;
    const actx = atlas.getContext('2d');
    const slotH = 512 / 6;
    if (actx) {
      for (let b = 0; b < 6; b++) {
        const y0 = b * slotH;
        const br = brands[b];
        actx.fillStyle = br.bg;
        actx.fillRect(0, y0, 512, slotH);
        actx.fillStyle = br.bar;
        actx.fillRect(0, y0, 512, 9);
        actx.fillRect(0, y0 + slotH - 9, 512, 9);
        actx.fillStyle = br.fg;
        actx.font = 'bold 42px "Segoe UI", Arial, sans-serif';
        actx.textAlign = 'center';
        actx.textBaseline = 'middle';
        actx.fillText(br.title, 256, y0 + slotH * 0.5 + 1);
      }
    }
    const sponsorTex = new THREE.CanvasTexture(atlas);
    sponsorTex.colorSpace = THREE.SRGBColorSpace;
    sponsorTex.anisotropy = 4;
    const sponsorMat = new THREE.MeshStandardMaterial({
      map: sponsorTex,
      roughness: 0.52,
      metalness: 0.08,
      side: THREE.FrontSide,
    });
    const sponsorBackMat = new THREE.MeshStandardMaterial({
      color: 0x1e2530,
      roughness: 0.78,
      metalness: 0.2,
      side: THREE.FrontSide,
    });

    const nLoopB = loopPts.length - 1;
    const slots = [[], [], [], [], [], []];
    const backs = [];
    for (let i = 4; i < nLoopB; i += 6) {
      const pPrev = loopPts[(i - 1 + nLoopB) % nLoopB];
      const pCur = loopPts[i];
      const pNext = loopPts[(i + 1) % nLoopB];
      if (isInJunctionCutout(pCur.x, pCur.z)) continue;
      let insideTun = false;
      for (const td of tunnelDefs) {
        if (pCur.x >= td.minX - 10 && pCur.x <= td.maxX + 10 && pCur.z >= td.minZ - 10 && pCur.z <= td.maxZ + 10) {
          insideTun = true;
          break;
        }
      }
      if (insideTun) continue;
      const tx = pNext.x - pPrev.x;
      const tz = pNext.z - pPrev.z;
      const tLen = Math.hypot(tx, tz) || 1;
      const nx = tz / tLen;
      const nz = -tx / tLen;
      const roadYaw = Math.atan2(tx, tz);
      const side = (Math.floor(i / 6) % 2 === 0) ? 1 : -1;
      const bx = pCur.x + nx * side * 12.18;
      const bz = pCur.z + nz * side * 12.18;
      if (isInJunctionCutout(bx, bz)) continue;
      const faceYaw = Math.atan2(-nx * side, -nz * side);
      const bIdx = (Math.floor(i / 6)) % 6;
      slots[bIdx].push({ x: bx, y: pCur.y + 1.48, z: bz, yaw: faceYaw });
      backs.push({ x: bx + nx * side * 0.06, y: pCur.y + 1.48, z: bz + nz * side * 0.06, yaw: roadYaw });
    }
    for (let b = 0; b < 6; b++) {
      const arr = slots[b];
      if (!arr.length) continue;
      const g = new THREE.PlaneGeometry(5.8, 1.05);
      const uv = g.attributes.uv;
      const vTop = 1.0 - b / 6;
      const vBot = 1.0 - (b + 1) / 6;
      for (let k = 0; k < uv.count; k++) {
        uv.setY(k, uv.getY(k) > 0.5 ? vTop - 0.004 : vBot + 0.004);
      }
      const inst = new THREE.InstancedMesh(g, sponsorMat, arr.length);
      inst.castShadow = false;
      inst.receiveShadow = false;
      for (let k = 0; k < arr.length; k++) {
        dummy.position.set(arr[k].x, arr[k].y, arr[k].z);
        dummy.rotation.set(0, arr[k].yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(k, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    }
    if (backs.length) {
      const bkGeo = new THREE.BoxGeometry(0.10, 1.12, 5.95);
      const bkInst = new THREE.InstancedMesh(bkGeo, sponsorBackMat, backs.length);
      bkInst.castShadow = false;
      bkInst.receiveShadow = false;
      for (let k = 0; k < backs.length; k++) {
        dummy.position.set(backs[k].x, backs[k].y, backs[k].z);
        dummy.rotation.set(0, backs[k].yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bkInst.setMatrixAt(k, dummy.matrix);
      }
      bkInst.instanceMatrix.needsUpdate = true;
      bkInst.computeBoundingSphere();
      scene.add(bkInst);
    }
  }

  // 3c. Night-Only Glowing Apex Corner LED Strips (Single InstancedMesh, emissive-only, 0 PointLights)
  let nightApexLedInst = null;
  {
    const ledTransforms = [];
    const nLed = loopPts.length - 1;
    for (let i = 0; i < nLed; i += 2) {
      const pPrev = loopPts[(i - 1 + nLed) % nLed];
      const p0 = loopPts[i];
      const pNext = loopPts[(i + 1) % nLed];
      if (isInJunctionCutout(p0.x, p0.z)) continue;
      const yaw0 = Math.atan2(p0.x - pPrev.x, p0.z - pPrev.z);
      const yaw1 = Math.atan2(pNext.x - p0.x, pNext.z - p0.z);
      let dYaw = yaw1 - yaw0;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      if (Math.abs(dYaw) <= 0.022) continue;
      const sideSign = dYaw > 0 ? 1 : -1;
      const dx = pNext.x - p0.x;
      const dz = pNext.z - p0.z;
      const segL = Math.hypot(dx, dz) || 1;
      const rx = dz / segL;
      const rz = -dx / segL;
      ledTransforms.push({
        x: p0.x + rx * sideSign * 10.62,
        y: p0.y + 0.075,
        z: p0.z + rz * sideSign * 10.62,
        yaw: Math.atan2(dx, dz),
        len: Math.min(8.5, segL * 1.45),
      });
    }
    if (ledTransforms.length) {
      const ledGeo = new THREE.BoxGeometry(0.14, 0.04, 1.0);
      const ledMat = new THREE.MeshStandardMaterial({
        color: 0xff9e44,
        emissive: 0xff6b2b,
        emissiveIntensity: 1.55,
        roughness: 0.35,
      });
      nightApexLedInst = new THREE.InstancedMesh(ledGeo, ledMat, ledTransforms.length);
      nightApexLedInst.castShadow = false;
      nightApexLedInst.receiveShadow = false;
      nightApexLedInst.visible = false;
      nightApexLedInst.userData.noSSAO = true;
      for (let i = 0; i < ledTransforms.length; i++) {
        const lt = ledTransforms[i];
        dummy.position.set(lt.x, lt.y, lt.z);
        dummy.rotation.set(0, lt.yaw, 0);
        dummy.scale.set(1, 1, lt.len);
        dummy.updateMatrix();
        nightApexLedInst.setMatrixAt(i, dummy.matrix);
      }
      nightApexLedInst.instanceMatrix.needsUpdate = true;
      nightApexLedInst.computeBoundingSphere();
      scene.add(nightApexLedInst);
    }
  }

  // 8. Realistic F1 Alternating Left <-> Right Chicanes across ALL 4 Straights (spaced 65m-110m apart for smooth top-speed flow!)
  // sideSign = -1 anchors barrier to Driver's RIGHT (-rx) leaving open LEFT corridor; +1 anchors to LEFT (+rx) leaving open RIGHT corridor
  const chicaneSpecs = [
    { id: 'E1', groupName: 'East Straight Chicane', x: 520, z: -70, sideSign: -1 },   // Flick Left (+X)
    { id: 'E2', groupName: 'East Straight Chicane', x: 520, z: -5, sideSign: 1 },     // Flick Right (-X) [65m gap]
    { id: 'S1', groupName: 'South Valley Chicane', x: -295, z: 465, sideSign: -1 },   // Flick Left (Southward)
    { id: 'S2', groupName: 'South Valley Chicane', x: -395, z: 463, sideSign: 1 },    // Flick Right -> Exit [100m gap]
    { id: 'W1', groupName: 'West Back Straight Chicane', x: -635, z: 125, sideSign: 1 },   // Flick Right (+X)
    { id: 'W2', groupName: 'West Back Straight Chicane', x: -635, z: 35, sideSign: -1 },   // Flick Left (-X) [90m gap]
    { id: 'W3', groupName: 'West Back Straight Chicane', x: -635, z: -55, sideSign: 1 },   // Flick Right -> Exit [90m gap]
    { id: 'N1', groupName: 'North Panorama Chicane', x: -95, z: -677, sideSign: 1 },  // Flick Right
    { id: 'N2', groupName: 'North Panorama Chicane', x: 15, z: -677, sideSign: -1 },  // Flick Left -> Tunnel Approach [110m gap]
  ];

  const chicaneObstacles = [];
  const chicaneBarrierParts = [];
  const chicaneKerbParts = [];
  const tyreTransforms = [];
  const tyreWallBlkTransforms = [];
  const tyreWallRedTransforms = [];
  const tyreWallWhtTransforms = [];
  const sausageKerbTransforms = [];
  const hazardTransforms = [];
  const bollardTransforms = [];
  const brakePostTransforms = [];

  for (const cs of chicaneSpecs) {
    const u = findClosestLoopU(cs.x, cs.z);
    const pose = getPoseAtU(u, 0);
    const tang = loopCurve.getTangentAt(u);
    tang.y = 0;
    if (tang.lengthSq() > 1e-6) tang.normalize();
    else tang.set(0, 0, cs.z >= -60 && cs.x > 0 ? 1 : -1);
    const tx = tang.x;
    const tz = tang.z;
    const rx = tang.z;   // Driver's Left
    const rz = -tang.x;
    const yaw = Math.atan2(tx, tz);
    const cq = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));

    // Anchor at outer guardrail (+-11.05m) and protrude past center to -+0.78m + 0.72m tyre nose = -+1.50m (9.50m clear gap!)
    const wallEdgeLat = cs.sideSign * 11.05;
    const innerEdgeLat = -cs.sideSign * 0.78;
    const rectMinLat = Math.min(wallEdgeLat, innerEdgeLat);
    const rectMaxLat = Math.max(wallEdgeLat, innerEdgeLat);
    const tyreR = 0.72;
    const tipLat = innerEdgeLat - cs.sideSign * tyreR; // -+1.50m
    const halfDepth = 1.15;
    const bodySpan = rectMaxLat - rectMinLat; // ~11.83m

    // Rubber anchor base + Cylindrical FIA stacked Tyre-Barrier Wall + Tapered Tecpro wedge nose + Steel-Truss board pylons
    pushColoredBox(chicaneBarrierParts, bodySpan + 0.10, 0.14, 2.38, 0x161b22, cq, pose.x + rx * ((rectMinLat + rectMaxLat) * 0.5), pose.y + 0.07, pose.z + rz * ((rectMinLat + rectMaxLat) * 0.5));
    // Sculpted tapered Tecpro tip nose block at inner apex end
    const tipConeX = pose.x + rx * (innerEdgeLat - cs.sideSign * 0.18);
    const tipConeZ = pose.z + rz * (innerEdgeLat - cs.sideSign * 0.18);
    pushColoredBox(chicaneBarrierParts, 0.55, 0.76, 1.56, 0x1b222c, cq, tipConeX, pose.y + 0.42, tipConeZ);
    pushColoredBox(chicaneBarrierParts, 0.42, 0.20, 1.24, 0xdc2626, cq, tipConeX, pose.y + 0.90, tipConeZ);

    const cylCols = 14;
    const colW = (bodySpan - 0.65) / cylCols;
    for (let s = 0; s < cylCols; s++) {
      const segLat = rectMinLat + (s + 0.5) * (bodySpan / cylCols);
      const sx = pose.x + rx * segLat;
      const sz = pose.z + rz * segLat;
      const altCol = s % 2 === 0;
      for (const fzOff of [-0.48, 0.48]) {
        const cx = sx + tx * fzOff;
        const cz = sz + tz * fzOff;
        tyreWallBlkTransforms.push({ x: cx, y: pose.y + 0.30, z: cz, r: Math.min(0.45, colW * 0.56) });
        if (altCol) {
          tyreWallRedTransforms.push({ x: cx, y: pose.y + 0.66, z: cz, r: Math.min(0.44, colW * 0.54) });
          tyreWallWhtTransforms.push({ x: cx, y: pose.y + 1.00, z: cz, r: Math.min(0.43, colW * 0.52) });
        } else {
          tyreWallWhtTransforms.push({ x: cx, y: pose.y + 0.66, z: cz, r: Math.min(0.44, colW * 0.54) });
          tyreWallRedTransforms.push({ x: cx, y: pose.y + 1.00, z: cz, r: Math.min(0.43, colW * 0.52) });
        }
      }
    }

    // Diagonal red/white painted hazard runoff apron flush on asphalt framing the chicane island
    const boardLat = (rectMinLat + rectMaxLat) * 0.5;
    const bx = pose.x + rx * boardLat;
    const bz = pose.z + rz * boardLat;
    hazardTransforms.push({ x: bx, y: pose.y + 0.036, z: bz, yaw, w: bodySpan + 1.6, d: 4.1 });

    // Steel-truss twin A-frame pylons + cross-bracing supporting chevron board cleanly above tyre wall
    for (const pxOff of [-1.45, 1.45]) {
      pushColoredBox(chicaneBarrierParts, 0.11, 1.56, 0.11, 0x334155, cq, bx + rx * pxOff, pose.y + 1.48, bz + rz * pxOff);
    }
    const braceQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0.42));
    pushColoredBox(chicaneBarrierParts, 0.08, 1.80, 0.08, 0x475569, braceQ, bx, pose.y + 1.50, bz);
    const braceQ2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, -0.42));
    pushColoredBox(chicaneBarrierParts, 0.08, 1.80, 0.08, 0x475569, braceQ2, bx, pose.y + 1.50, bz);

    // Bidirectional high-contrast chevron arrow board (NEVER mirrored: forward traffic sees open gap direction; reverse traffic sees opposite!)
    const gapIsLeftFwd = cs.sideSign < 0;
    const fwdTitle = gapIsLeftFwd ? '<<<  CHICANE LEFT  <<<' : '>>>  CHICANE RIGHT  >>>';
    const fwdSub = gapIsLeftFwd ? 'KEEP LEFT • 9.5m RACING GATE' : 'KEEP RIGHT • 9.5m RACING GATE';
    const revTitle = gapIsLeftFwd ? '>>>  CHICANE RIGHT  >>>' : '<<<  CHICANE LEFT  <<<';
    const revSub = gapIsLeftFwd ? 'KEEP RIGHT • 9.5m RACING GATE' : 'KEEP LEFT • 9.5m RACING GATE';
    addBackedSign(
      map,
      fwdTitle,
      fwdSub,
      bx - tx * 0.09,
      pose.y + 2.08,
      bz - tz * 0.09,
      4.9,
      1.18,
      yaw + Math.PI,
      gapIsLeftFwd ? '#b91c1c' : '#1d4ed8',
      revTitle,
      revSub
    );

    // Rounded black/red rubber tyre-stack impact nose facing oncoming traffic at inner tip
    const tyreX = pose.x + rx * innerEdgeLat;
    const tyreZ = pose.z + rz * innerEdgeLat;
    tyreTransforms.push({ x: tyreX, y: pose.y, z: tyreZ, r: tyreR });

    // 3 thin flexible orange/white apex bollards bordering the open racing line
    for (const bs of [-1.25, 0.0, 1.25]) {
      bollardTransforms.push({
        x: pose.x + rx * (tipLat - cs.sideSign * 0.36) + tx * bs,
        y: pose.y,
        z: pose.z + rz * (tipLat - cs.sideSign * 0.36) + tz * bs,
      });
    }

    // Sloped F1 red/white/yellow apex rumble + chunky rounded yellow/red sausage kerbs on racing edge (smooth slide!)
    const kerbLat = tipLat - cs.sideSign * 0.45;
    for (let k = -2; k <= 2; k++) {
      const kMod = (k + 2) % 3;
      const kCol = kMod === 0 ? 0xdc2626 : kMod === 1 ? 0xf8fafc : 0xfacc15;
      pushColoredBox(
        chicaneKerbParts,
        0.84,
        0.045,
        1.18,
        kCol,
        cq,
        pose.x + rx * kerbLat + tx * (k * 1.20),
        pose.y + 0.032,
        pose.z + rz * kerbLat + tz * (k * 1.20)
      );
      if (Math.abs(k) <= 1) {
        sausageKerbTransforms.push({
          x: pose.x + rx * (kerbLat + cs.sideSign * 0.24) + tx * (k * 1.45),
          y: pose.y + 0.055,
          z: pose.z + rz * (kerbLat + cs.sideSign * 0.24) + tz * (k * 1.45),
          yaw,
          yellow: k === 0,
        });
      }
    }

    chicaneObstacles.push({
      id: cs.id,
      groupName: cs.groupName,
      cx: pose.x,
      cy: pose.y,
      cz: pose.z,
      u: pose.u,
      tx,
      tz,
      rx,
      rz,
      sideSign: cs.sideSign,
      rectMinLat,
      rectMaxLat,
      tipLat,
      halfDepth,
      tyreX,
      tyreZ,
      tyreR,
      openGapMeters: Number((11.0 - Math.abs(tipLat)).toFixed(2)),
    });
  }

  // Merge chicane barriers & kerbs cleanly (castShadow = false on low stripes/kerbs for low-end PC FPS)
  if (chicaneBarrierParts.length) {
    const chMesh = new THREE.Mesh(mergeGeometries(chicaneBarrierParts, false), kerbMat);
    chMesh.receiveShadow = true;
    chMesh.castShadow = false;
    scene.add(chMesh);
    for (const g of chicaneBarrierParts) g.dispose();
  }
  if (chicaneKerbParts.length) {
    const ckMesh = new THREE.Mesh(mergeGeometries(chicaneKerbParts, false), kerbMat);
    ckMesh.receiveShadow = true;
    ckMesh.castShadow = false;
    scene.add(ckMesh);
    for (const g of chicaneKerbParts) g.dispose();
  }

  // Instanced diagonal red/white chicane hazard runoff aprons (1 draw call, castShadow = false)
  if (hazardTransforms.length) {
    const hazGeo = new THREE.PlaneGeometry(1.0, 1.0);
    hazGeo.rotateX(-Math.PI / 2);
    const hazMat = new THREE.MeshStandardMaterial({
      map: makeChicaneHazardTex(),
      roughness: 0.90,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const hazInst = new THREE.InstancedMesh(hazGeo, hazMat, hazardTransforms.length);
    hazInst.castShadow = false;
    hazInst.receiveShadow = true;
    for (let i = 0; i < hazardTransforms.length; i++) {
      const h = hazardTransforms[i];
      dummy.position.set(h.x, h.y, h.z);
      dummy.rotation.set(0, h.yaw, 0);
      dummy.scale.set(h.w, 1, h.d);
      dummy.updateMatrix();
      hazInst.setMatrixAt(i, dummy.matrix);
    }
    hazInst.instanceMatrix.needsUpdate = true;
    hazInst.computeBoundingSphere();
    scene.add(hazInst);
  }

  // Instanced stacked FIA black/red rubber tyres at each chicane nose (3 tyres per stack -> 2 InstancedMeshes)
  if (tyreTransforms.length) {
    const blkTyreMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.88, metalness: 0.04 });
    const redTyreMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.72, metalness: 0.04 });
    const tyreGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.38, 14);
    const blkInst = new THREE.InstancedMesh(tyreGeo, blkTyreMat, tyreTransforms.length * 2);
    const redInst = new THREE.InstancedMesh(tyreGeo, redTyreMat, tyreTransforms.length);
    blkInst.castShadow = false;
    redInst.castShadow = false;
    let bi = 0;
    for (let i = 0; i < tyreTransforms.length; i++) {
      const t = tyreTransforms[i];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(t.x, t.y + 0.20, t.z);
      dummy.updateMatrix();
      blkInst.setMatrixAt(bi++, dummy.matrix);

      dummy.position.set(t.x, t.y + 0.59, t.z);
      dummy.updateMatrix();
      redInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, t.y + 0.98, t.z);
      dummy.updateMatrix();
      blkInst.setMatrixAt(bi++, dummy.matrix);
    }
    blkInst.instanceMatrix.needsUpdate = true;
    redInst.instanceMatrix.needsUpdate = true;
    blkInst.computeBoundingSphere();
    redInst.computeBoundingSphere();
    scene.add(blkInst, redInst);
  }

  // Instanced stacked cylindrical FIA tyre-wall modules across every chicane barrier + sloped sausage kerbs
  if (tyreWallBlkTransforms.length) {
    const blkMat = new THREE.MeshStandardMaterial({ color: 0x15181e, roughness: 0.88, metalness: 0.05 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.68, metalness: 0.04 });
    const whtMat = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.68, metalness: 0.04 });
    const cylGeo = new THREE.CylinderGeometry(1.0, 1.0, 0.34, 12);

    const buildTyreWallInst = (arr, mat) => {
      if (!arr.length) return;
      const inst = new THREE.InstancedMesh(cylGeo, mat, arr.length);
      inst.castShadow = false;
      inst.receiveShadow = true;
      for (let i = 0; i < arr.length; i++) {
        const t = arr[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(t.r, 1, t.r);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    };
    buildTyreWallInst(tyreWallBlkTransforms, blkMat);
    buildTyreWallInst(tyreWallRedTransforms, redMat);
    buildTyreWallInst(tyreWallWhtTransforms, whtMat);
  }

  if (sausageKerbTransforms.length) {
    const sgGeo = new THREE.CapsuleGeometry(0.11, 0.92, 4, 8);
    sgGeo.rotateX(Math.PI / 2);
    sgGeo.scale(1.45, 0.52, 1.0);
    const sgMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, metalness: 0.04 });
    const sgInst = new THREE.InstancedMesh(sgGeo, sgMat, sausageKerbTransforms.length);
    sgInst.castShadow = false;
    sgInst.receiveShadow = true;
    const sgYellow = new THREE.Color(0xfacc15);
    const sgRed = new THREE.Color(0xdc2626);
    for (let i = 0; i < sausageKerbTransforms.length; i++) {
      const s = sausageKerbTransforms[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sgInst.setMatrixAt(i, dummy.matrix);
      sgInst.setColorAt(i, s.yellow ? sgYellow : sgRed);
    }
    sgInst.instanceMatrix.needsUpdate = true;
    if (sgInst.instanceColor) sgInst.instanceColor.needsUpdate = true;
    sgInst.computeBoundingSphere();
    scene.add(sgInst);
  }

  // Visual non-blocking orange/white apex bollard cones
  if (bollardTransforms.length) {
    const bolGeo = new THREE.CylinderGeometry(0.085, 0.125, 0.86, 8);
    const bolMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 });
    const colGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.24, 8);
    const colMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xffffff, emissiveIntensity: 0.18, roughness: 0.35 });
    const bolInst = new THREE.InstancedMesh(bolGeo, bolMat, bollardTransforms.length);
    const colInst = new THREE.InstancedMesh(colGeo, colMat, bollardTransforms.length);
    bolInst.castShadow = false;
    colInst.castShadow = false;
    for (let i = 0; i < bollardTransforms.length; i++) {
      const b = bollardTransforms[i];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(b.x, b.y + 0.43, b.z);
      dummy.updateMatrix();
      bolInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(b.x, b.y + 0.62, b.z);
      dummy.updateMatrix();
      colInst.setMatrixAt(i, dummy.matrix);
    }
    bolInst.instanceMatrix.needsUpdate = true;
    colInst.instanceMatrix.needsUpdate = true;
    bolInst.computeBoundingSphere();
    colInst.computeBoundingSphere();
    scene.add(bolInst, colInst);
  }

  // Heavy Twin Tyre Braking Skid Marks approaching Chicanes (E1, S1, W1, N1) + Sharp Hairpins
  {
    const entryChicaneList = chicaneObstacles.filter((c) => c.id.endsWith('1'));
    const skidPoseList = [];
    for (const ec of entryChicaneList) {
      for (const distOff of [76, 44]) {
        const sp = getPoseAtU(ec.u - distOff / loopLen, 0);
        skidPoseList.push(sp);
      }
    }
    for (const [hx, hz] of [[-585, -605], [500, -560], [490, 425], [-555, 445]]) {
      const hu = findClosestLoopU(hx, hz);
      skidPoseList.push(getPoseAtU(hu - 48 / loopLen, -1.6));
    }
    const skidGeo = new THREE.PlaneGeometry(2.3, 28.0);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      map: makeBrakingSkidTex(),
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, skidPoseList.length);
    skidInst.castShadow = false;
    skidInst.userData.noSSAO = true;
    for (let i = 0; i < skidPoseList.length; i++) {
      const sp = skidPoseList[i];
      dummy.position.set(sp.x, sp.y + 0.039, sp.z);
      dummy.rotation.set(0, sp.yaw + Math.PI, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      skidInst.setMatrixAt(i, dummy.matrix);
    }
    skidInst.instanceMatrix.needsUpdate = true;
    skidInst.computeBoundingSphere();
    scene.add(skidInst);
  }

  // Smooth Low-Profile Asphalt + Yellow/Black Striped F1 Speed Breakers (spaced ~180-320m apart, clear of tunnels & junctions!)
  const speedBreakerZones = [];
  {
    const breakerSpecs = [
      { x: 520, z: 245 },    // East Southbound straight (after Tunnel 3)
      { x: 240, z: 465 },    // SE straightaway
      { x: -205, z: 465 },   // South straight (before S1)
      { x: -635, z: 245 },   // West straight (before W1)
      { x: -635, z: -195 },  // West straight (after W3, before West Connector)
      { x: 355, z: -668 },   // NE fast straight (after Tunnel 2)
    ];
    const brkGeo = buildSmoothBreakerGeometry(20.6, 2.6, 0.085);
    const brkMat = new THREE.MeshStandardMaterial({
      map: makeSpeedBreakerTex(),
      roughness: 0.86,
      metalness: 0.04,
    });
    const brkInst = new THREE.InstancedMesh(brkGeo, brkMat, breakerSpecs.length);
    brkInst.castShadow = false;
    brkInst.receiveShadow = true;
    for (let i = 0; i < breakerSpecs.length; i++) {
      const bs = breakerSpecs[i];
      const u = findClosestLoopU(bs.x, bs.z);
      const bp = getPoseAtU(u, 0);
      const bt = loopCurve.getTangentAt(bp.u);
      bt.y = 0;
      if (bt.lengthSq() > 1e-6) bt.normalize();
      const yaw = Math.atan2(bt.x, bt.z);
      dummy.position.set(bp.x, bp.y + 0.036, bp.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      brkInst.setMatrixAt(i, dummy.matrix);
      speedBreakerZones.push({
        x: bp.x,
        y: bp.y,
        z: bp.z,
        tx: bt.x,
        tz: bt.z,
        rx: bt.z,
        rz: -bt.x,
        halfLen: 1.4,
        halfW: 10.3,
      });
    }
    brkInst.instanceMatrix.needsUpdate = true;
    brkInst.computeBoundingSphere();
    scene.add(brkInst);
  }

  // FIA Compact Trackside Marshal / Digital LED Flag Panels (InstancedMesh, zero bloom blowout!)
  {
    const marshalSpots = [];
    for (let m = 0; m < 14; m++) {
      const mu = m / 14;
      const mp = getPoseAtU(mu, 0);
      if (isInJunctionCutout(mp.x, mp.z)) continue;
      const nearChicane = chicaneObstacles.some((c) => Math.hypot(c.cx - mp.x, c.cz - mp.z) < 120);
      const mpTang = loopCurve.getTangentAt(mp.u);
      mpTang.y = 0;
      if (mpTang.lengthSq() > 1e-6) mpTang.normalize();
      const side = (m % 2 === 0) ? 1 : -1;
      marshalSpots.push({
        x: mp.x + mpTang.z * (side * 12.25),
        y: mp.y,
        z: mp.z - mpTang.x * (side * 12.25),
        yaw: Math.atan2(mpTang.x, mpTang.z) + (side > 0 ? Math.PI * 0.15 : -Math.PI * 0.15),
        amber: nearChicane,
      });
    }
    if (marshalSpots.length) {
      const mPostGeo = new THREE.BoxGeometry(0.14, 2.35, 0.14);
      const mPanelGeo = new THREE.BoxGeometry(0.85, 0.85, 0.12);
      const mLedGeo = new THREE.BoxGeometry(0.68, 0.68, 0.14);
      const mPostMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72 });
      const mLedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x22c55e, emissiveIntensity: 0.65, roughness: 0.35 });
      const mPostInst = new THREE.InstancedMesh(mPostGeo, mPostMat, marshalSpots.length);
      const mPanelInst = new THREE.InstancedMesh(mPanelGeo, mPostMat, marshalSpots.length);
      const mLedInst = new THREE.InstancedMesh(mLedGeo, mLedMat, marshalSpots.length);
      mPostInst.castShadow = false;
      mPanelInst.castShadow = false;
      mLedInst.castShadow = false;
      const greenCol = new THREE.Color(0x22c55e);
      const amberCol = new THREE.Color(0xf59e0b);
      for (let i = 0; i < marshalSpots.length; i++) {
        const ms = marshalSpots[i];
        dummy.position.set(ms.x, ms.y + 1.18, ms.z);
        dummy.rotation.set(0, ms.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mPostInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(ms.x, ms.y + 2.45, ms.z);
        dummy.updateMatrix();
        mPanelInst.setMatrixAt(i, dummy.matrix);
        mLedInst.setMatrixAt(i, dummy.matrix);
        mLedInst.setColorAt(i, ms.amber ? amberCol : greenCol);
      }
      mPostInst.instanceMatrix.needsUpdate = true;
      mPanelInst.instanceMatrix.needsUpdate = true;
      mLedInst.instanceMatrix.needsUpdate = true;
      if (mLedInst.instanceColor) mLedInst.instanceColor.needsUpdate = true;
      mPostInst.computeBoundingSphere();
      mPanelInst.computeBoundingSphere();
      mLedInst.computeBoundingSphere();
      scene.add(mPostInst, mPanelInst, mLedInst);

      // Angled fluttering corner flags atop marshal posts
      const flagGeo = new THREE.PlaneGeometry(0.62, 0.38);
      const flagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65, side: THREE.FrontSide });
      const flagInst = new THREE.InstancedMesh(flagGeo, flagMat, marshalSpots.length);
      flagInst.castShadow = false;
      for (let i = 0; i < marshalSpots.length; i++) {
        const ms = marshalSpots[i];
        dummy.position.set(ms.x + Math.sin(ms.yaw + 0.35) * 0.30, ms.y + 3.05, ms.z + Math.cos(ms.yaw + 0.35) * 0.30);
        dummy.rotation.set(0.08, ms.yaw + 0.35, -0.06);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        flagInst.setMatrixAt(i, dummy.matrix);
        flagInst.setColorAt(i, ms.amber ? amberCol : greenCol);
      }
      flagInst.instanceMatrix.needsUpdate = true;
      if (flagInst.instanceColor) flagInst.instanceColor.needsUpdate = true;
      flagInst.computeBoundingSphere();
      scene.add(flagInst);
    }
  }

  // 3d. Grade-1 Covered Spectator Grandstands (Stepped Tiers + Real 3D Animated InstancedMesh Crowd + Waving Flags)
  const standCrowdAnim = {
    stands: [],
    spectators: [],
    flags: [],
    bodyInst: null,
    headInst: null,
    capInst: null,
    armInst: null,
    flagInst: null,
    cheerBoost: 0,
    accum: 0,
    phase: 0,
    lastFlybyAtMs: 0,
  };
  {
    const standStructMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.12 });
    const gsStructParts = [];
    const standSpecs = [
      { x: 547, z: -155, yaw: -Math.PI * 0.5, len: 56 }, // Main Start/Finish Straight East Side (behind JHAR AERO)
      { x: -30, z: -704, yaw: 0, len: 48 },               // North Dalma Panorama
      { x: 220, z: 492, yaw: Math.PI, len: 46 },          // South Straight Spectators
    ];

    const clothingPalette = [
      0x992b2b, 0xc25e1a, 0x1e3a5f, 0x2d333d, 0xd9dde3,
      0x4b5d3b, 0x3b5978, 0x334e6e, 0x6b2737, 0xb5852a,
    ];
    const skinPalette = [0xd9a883, 0xc48b63, 0xa86f49, 0xe3bfa0, 0x8c5938];
    const capPalette = [0x1a1c20, 0x33241c, 0x1e3a5f, 0xa62626, 0xc85d19];
    const flagPalette = [0xdc2626, 0x1d4ed8, 0xf97316, 0x047857, 0xeab308];

    const numRows = 6;
    const rowStepZ = 1.28;
    const rowStepY = 0.64;

    for (let sIdx = 0; sIdx < standSpecs.length; sIdx++) {
      const sp = standSpecs[sIdx];
      const groundH = Math.max(querySegHeight(loopSegs, sp.x, sp.z, 34), 0);
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, sp.yaw, 0));
      const baseY = Math.max(0, groundH - 0.3);
      const fwdX = Math.sin(sp.yaw);
      const fwdZ = Math.cos(sp.yaw);
      const rightX = Math.cos(sp.yaw);
      const rightZ = -Math.sin(sp.yaw);

      standCrowdAnim.stands.push({ x: sp.x, y: baseY + 2.0, z: sp.z, len: sp.len });

      // Concrete foundation plinth, back wall, canopy roof, rear pillars & front safety rail
      const plinthH = baseY + 1.05;
      pushColoredBox(gsStructParts, sp.len, plinthH, 9.6, 0x2b323c, q, sp.x, plinthH * 0.5 - 0.4, sp.z);
      pushColoredBox(gsStructParts, sp.len, 3.6, 0.55, 0x38424f, q, sp.x, baseY + 2.9, sp.z, 0, 0, -4.35);
      pushColoredBox(gsStructParts, sp.len + 1.2, 0.34, 11.8, 0x1e2530, q, sp.x, baseY + 6.45, sp.z, 0, 0, 0.4);
      for (const sx of [-sp.len * 0.44, 0, sp.len * 0.44]) {
        pushColoredBox(gsStructParts, 0.42, 6.2, 0.42, 0x334155, q, sp.x, baseY + 3.1, sp.z, sx, 0, -4.1);
      }
      // Front safety guardrail & end side walls
      pushColoredBox(gsStructParts, sp.len - 0.4, 0.08, 0.08, 0x64748b, q, sp.x, baseY + 1.65, sp.z, 0, 0, 4.15);
      for (let p = -sp.len * 0.46; p <= sp.len * 0.46 + 0.1; p += sp.len * 0.23) {
        pushColoredBox(gsStructParts, 0.08, 0.72, 0.08, 0x475569, q, sp.x, baseY + 1.32, sp.z, p, 0, 4.15);
      }

      const aisle1 = -sp.len * 0.25;
      const aisle2 = sp.len * 0.25;

      // 6 stepped concrete tiers + dark charcoal/navy plastic bucket-seat benches + 2 stair aisles
      for (let r = 0; r < numRows; r++) {
        const rz = 3.25 - r * rowStepZ;
        const ry = baseY + 1.05 + r * rowStepY;
        const tierCol = r % 2 === 0 ? 0x3b4452 : 0x333c48;
        pushColoredBox(gsStructParts, sp.len - 0.4, 0.56, 1.32, tierCol, q, sp.x, ry - 0.28, sp.z, 0, 0, rz);
        // Plastic bench seat & backrest (split around the 2 stair aisles)
        const segments = [
          [-sp.len * 0.47, aisle1 - 0.95],
          [aisle1 + 0.95, aisle2 - 0.95],
          [aisle2 + 0.95, sp.len * 0.47],
        ];
        const benchCol = r % 2 === 0 ? 0x1e293b : 0x243144;
        for (const [x0, x1] of segments) {
          const segW = x1 - x0;
          if (segW < 1.0) continue;
          const cx = (x0 + x1) * 0.5;
          pushColoredBox(gsStructParts, segW, 0.10, 0.46, benchCol, q, sp.x, ry + 0.08, sp.z, cx, 0, rz + 0.08);
          pushColoredBox(gsStructParts, segW, 0.34, 0.08, benchCol, q, sp.x, ry + 0.26, sp.z, cx, 0, rz - 0.14);
        }
        // Stair steps in both aisles
        for (const ax of [aisle1, aisle2]) {
          pushColoredBox(gsStructParts, 1.65, 0.30, 0.64, 0x475569, q, sp.x, ry - 0.12, sp.z, ax, 0, rz + 0.32);
        }

        // Populate real 3D spectators along this tier (~75% seated, ~25% standing, ~20% empty seats)
        const seatStep = 1.06;
        const halfSpan = sp.len * 0.46;
        const colCount = Math.floor((halfSpan * 2) / seatStep);
        for (let c = 0; c <= colCount; c++) {
          const lx = -halfSpan + c * seatStep + (((sIdx * 13 + r * 7 + c * 5) % 5) - 2) * 0.04;
          if (Math.abs(lx - aisle1) < 1.02 || Math.abs(lx - aisle2) < 1.02) continue;
          const h = ((sIdx * 97 + r * 37 + c * 53) >>> 0) % 100;
          if (h < 20) continue; // ~20% empty seat realism

          const isStanding = (r === 0 && h < 45) || (Math.abs(Math.abs(lx) - Math.abs(aisle1)) < 1.65 && h < 52) || h >= 82;
          const scale = 0.92 + ((h * 17) % 17) * 0.01;
          const yawOff = (((h * 29) % 29) - 14) * 0.017; // +-14 deg
          const wx = sp.x + rightX * lx + fwdX * (rz + (isStanding ? 0.16 : 0.08));
          const wz = sp.z + rightZ * lx + fwdZ * (rz + (isStanding ? 0.16 : 0.08));
          const wy = ry + (isStanding ? 0.38 : 0.18);

          standCrowdAnim.spectators.push({
            standIdx: sIdx,
            x: wx,
            y: wy,
            z: wz,
            yaw: sp.yaw + yawOff,
            scale,
            standing: isStanding,
            phase: ((sIdx * 31 + r * 19 + c * 11) % 628) * 0.01,
            shirtCol: clothingPalette[(sIdx * 3 + r * 5 + c * 7) % clothingPalette.length],
            skinCol: skinPalette[(sIdx + r * 3 + c * 2) % skinPalette.length],
            capCol: capPalette[(sIdx * 2 + r + c * 3) % capPalette.length],
            hasFlags: false,
          });
        }
      }

      // 8 softly waving team flags along front rail & top row per grandstand
      for (let f = 0; f < 8; f++) {
        const lx = -sp.len * 0.42 + (f / 7) * (sp.len * 0.84);
        const topRow = f % 2 === 1;
        const rz = topRow ? (3.25 - 5 * rowStepZ - 0.1) : 4.02;
        const ry = baseY + (topRow ? (1.05 + 5 * rowStepY + 0.95) : 1.98);
        standCrowdAnim.flags.push({
          standIdx: sIdx,
          x: sp.x + rightX * lx + fwdX * rz,
          y: ry,
          z: sp.z + rightZ * lx + fwdZ * rz,
          yaw: sp.yaw,
          phase: f * 0.85 + sIdx * 1.4,
          col: flagPalette[(f + sIdx) % flagPalette.length],
        });
      }
    }

    if (gsStructParts.length) {
      const gm = new THREE.Mesh(mergeGeometries(gsStructParts, false), standStructMat);
      gm.castShadow = false;
      gm.receiveShadow = true;
      scene.add(gm);
      for (const g of gsStructParts) g.dispose();
    }

    // Build shared low-poly spectator InstancedMeshes (5 draw calls total across all 3 grandstands!)
    const specCount = standCrowdAnim.spectators.length;
    if (specCount > 0) {
      const torsoGeo = new THREE.CylinderGeometry(0.165, 0.14, 0.44, 7);
      torsoGeo.translate(0, 0.22, 0);
      const shoulderGeo = new THREE.SphereGeometry(0.175, 7, 5);
      shoulderGeo.scale(1.16, 0.44, 0.68);
      shoulderGeo.translate(0, 0.40, 0);
      const bodyGeo = mergeGeometries([torsoGeo, shoulderGeo], false);
      torsoGeo.dispose();
      shoulderGeo.dispose();

      const headGeo = new THREE.SphereGeometry(0.11, 7, 5);
      headGeo.translate(0, 0.56, 0.01);

      const capGeo = new THREE.SphereGeometry(0.118, 7, 4, 0, Math.PI * 2, 0, Math.PI * 0.56);
      capGeo.translate(0, 0.565, 0.005);

      const armGeo = new THREE.CylinderGeometry(0.038, 0.032, 0.36, 5);
      armGeo.translate(0, 0.16, 0);

      const crowdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.02 });
      const bodyInst = new THREE.InstancedMesh(bodyGeo, crowdMat, specCount);
      const headInst = new THREE.InstancedMesh(headGeo, crowdMat, specCount);
      const capInst = new THREE.InstancedMesh(capGeo, crowdMat, specCount);
      const armInst = new THREE.InstancedMesh(armGeo, crowdMat, specCount * 2);

      for (const inst of [bodyInst, headInst, capInst, armInst]) {
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = false;
      }

      const tmpC = new THREE.Color();
      for (let i = 0; i < specCount; i++) {
        const spc = standCrowdAnim.spectators[i];
        bodyInst.setColorAt(i, tmpC.setHex(spc.shirtCol));
        headInst.setColorAt(i, tmpC.setHex(spc.skinCol));
        capInst.setColorAt(i, tmpC.setHex(spc.capCol));
        armInst.setColorAt(i * 2, tmpC.setHex(spc.shirtCol));
        armInst.setColorAt(i * 2 + 1, tmpC.setHex(spc.shirtCol));
      }
      if (bodyInst.instanceColor) bodyInst.instanceColor.needsUpdate = true;
      if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
      if (capInst.instanceColor) capInst.instanceColor.needsUpdate = true;
      if (armInst.instanceColor) armInst.instanceColor.needsUpdate = true;

      standCrowdAnim.bodyInst = bodyInst;
      standCrowdAnim.headInst = headInst;
      standCrowdAnim.capInst = capInst;
      standCrowdAnim.armInst = armInst;
      scene.add(bodyInst, headInst, capInst, armInst);
    }

    if (standCrowdAnim.flags.length) {
      const fGeo = new THREE.PlaneGeometry(0.72, 0.44);
      fGeo.translate(0.36, 0, 0);
      const fMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide });
      const flagInst = new THREE.InstancedMesh(fGeo, fMat, standCrowdAnim.flags.length);
      flagInst.castShadow = false;
      flagInst.receiveShadow = false;
      flagInst.frustumCulled = false;
      const tmpC = new THREE.Color();
      for (let i = 0; i < standCrowdAnim.flags.length; i++) {
        flagInst.setColorAt(i, tmpC.setHex(standCrowdAnim.flags[i].col));
      }
      if (flagInst.instanceColor) flagInst.instanceColor.needsUpdate = true;
      standCrowdAnim.flagInst = flagInst;
      scene.add(flagInst);
    }
  }

  // 3e. Pit-Wall Mesh Barrier + Overhead Steel Sponsor Trusses on Main Straights
  {
    const trussSpecs = [
      { x: 520, z: 235, title: 'DRS DETECTION  •  EAST STRAIGHT', sub: 'CHANDIL GP  •  FULL THROTTLE ZONE', bg: '#0f172a' },
      { x: -635, z: -155, title: 'APEX TYRES  •  WEST BACKSTRAIGHT', sub: 'CHANDIL F1 CIRCUIT  •  DRS ACTIVE', bg: '#18181b' },
    ];
    for (const ts of trussSpecs) {
      const u = findClosestLoopU(ts.x, ts.z);
      const p = getPoseAtU(u, 0);
      const yaw = p.yaw;
      const cq = Math.cos(yaw);
      const sq = Math.sin(yaw);
      const span = 25.0;
      const ty = p.y + 8.4;
      map.makeBox(0.46, 9.2, 0.46, 0x2c3440, p.x - cq * (span * 0.5), p.y + 4.6, p.z + sq * (span * 0.5), { collide: true, tag: 'gantry_pole' });
      map.makeBox(0.46, 9.2, 0.46, 0x2c3440, p.x + cq * (span * 0.5), p.y + 4.6, p.z - sq * (span * 0.5), { collide: true, tag: 'gantry_pole' });
      map.makeBox(span + 0.6, 0.52, 0.52, 0x262e3a, p.x, ty + 0.55, p.z, { rotY: yaw, collide: false });
      addBackedSign(map, ts.title, ts.sub, p.x, ty, p.z, 13.5, 1.45, yaw + Math.PI, ts.bg, ts.title, ts.sub);
    }

    // Start/Finish Pit-Wall LED Status & Debris Catch-Mesh Bar along West side of Grid (x ~ 508.5)
    const pitWallGeo = new THREE.PlaneGeometry(140, 1.15);
    pitWallGeo.rotateY(Math.PI * 0.5);
    const pitWallMat = new THREE.MeshStandardMaterial({
      map: makeCatchFenceTex(),
      alphaTest: 0.40,
      roughness: 0.6,
      metalness: 0.45,
      side: THREE.DoubleSide,
    });
    const pitMesh = new THREE.Mesh(pitWallGeo, pitWallMat);
    pitMesh.position.set(508.4, 7.62, -160);
    pitMesh.castShadow = false;
    scene.add(pitMesh);

    const pitLedGeo = new THREE.BoxGeometry(0.10, 0.14, 130);
    const pitLedMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.15, roughness: 0.3 });
    const pitLed = new THREE.Mesh(pitLedGeo, pitLedMat);
    pitLed.position.set(508.52, 7.12, -160);
    pitLed.castShadow = false;
    scene.add(pitLed);
  }

  // Crisp Vertical 150 / 100 / 50m Black-on-White Braking Distance Boards (Instanced per distance -> 4 draw calls total!)
  const entryChicanes = chicaneObstacles.filter((c) => c.id.endsWith('1'));
  const brakeBoardTex = {
    150: makeBrakingBoardTex(150),
    100: makeBrakingBoardTex(100),
    50: makeBrakingBoardTex(50),
  };
  const brakeBoardGeo = new THREE.PlaneGeometry(1.30, 2.00);
  const brakeBoardBackGeo = new THREE.BoxGeometry(1.38, 2.08, 0.08);
  const brakeBackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const brakeBoardMats = {
    150: new THREE.MeshStandardMaterial({ map: brakeBoardTex[150], roughness: 0.45, side: THREE.FrontSide }),
    100: new THREE.MeshStandardMaterial({ map: brakeBoardTex[100], roughness: 0.45, side: THREE.FrontSide }),
    50: new THREE.MeshStandardMaterial({ map: brakeBoardTex[50], roughness: 0.45, side: THREE.FrontSide }),
  };

  const boardSlots = { 150: [], 100: [], 50: [] };
  const backSlots = [];
  for (const ec of entryChicanes) {
    for (const distM of [150, 100, 50]) {
      const bPose = getPoseAtU(ec.u - distM / loopLen, 0);
      const bTang = loopCurve.getTangentAt(bPose.u);
      bTang.y = 0;
      if (bTang.lengthSq() > 1e-6) bTang.normalize();
      const bRx = bTang.z;
      const bRz = -bTang.x;
      const bYaw = Math.atan2(bTang.x, bTang.z);
      for (const side of [-1, 1]) {
        const mx = bPose.x + bRx * (side * 12.65);
        const mz = bPose.z + bRz * (side * 12.65);
        if (isInJunctionCutout(mx, mz)) continue;
        let inTun = false;
        for (const td of tunnelDefs) {
          if (mx >= td.minX - 6 && mx <= td.maxX + 6 && mz >= td.minZ - 6 && mz <= td.maxZ + 6) {
            inTun = true;
            break;
          }
        }
        if (inTun) continue;
        brakePostTransforms.push({ x: mx, y: bPose.y, z: mz });
        const faceYaw = bYaw + Math.PI;
        boardSlots[distM].push({ x: mx, y: bPose.y + 2.15, z: mz, yaw: faceYaw });
        backSlots.push({ x: mx - Math.sin(faceYaw) * 0.055, y: bPose.y + 2.15, z: mz - Math.cos(faceYaw) * 0.055, yaw: faceYaw });
      }
    }
  }
  for (const distM of [150, 100, 50]) {
    const arr = boardSlots[distM];
    if (!arr.length) continue;
    const inst = new THREE.InstancedMesh(brakeBoardGeo, brakeBoardMats[distM], arr.length);
    inst.castShadow = false;
    for (let i = 0; i < arr.length; i++) {
      dummy.position.set(arr[i].x, arr[i].y, arr[i].z);
      dummy.rotation.set(0, arr[i].yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  }
  if (backSlots.length) {
    const bInst = new THREE.InstancedMesh(brakeBoardBackGeo, brakeBackMat, backSlots.length);
    bInst.castShadow = false;
    for (let i = 0; i < backSlots.length; i++) {
      dummy.position.set(backSlots[i].x, backSlots[i].y, backSlots[i].z);
      dummy.rotation.set(0, backSlots[i].yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
    }
    bInst.instanceMatrix.needsUpdate = true;
    bInst.computeBoundingSphere();
    scene.add(bInst);
  }
  if (brakePostTransforms.length) {
    const bpGeo = new THREE.CylinderGeometry(0.06, 0.07, 1.15, 6);
    const bpMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7, metalness: 0.4 });
    const bpInst = new THREE.InstancedMesh(bpGeo, bpMat, brakePostTransforms.length);
    bpInst.castShadow = false;
    for (let i = 0; i < brakePostTransforms.length; i++) {
      const bp = brakePostTransforms[i];
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(bp.x, bp.y + 0.575, bp.z);
      dummy.updateMatrix();
      bpInst.setMatrixAt(i, dummy.matrix);
    }
    bpInst.instanceMatrix.needsUpdate = true;
    bpInst.computeBoundingSphere();
    scene.add(bpInst);
  }

  let chicaneMinX = Infinity, chicaneMaxX = -Infinity, chicaneMinZ = Infinity, chicaneMaxZ = -Infinity;
  for (let i = 0; i < chicaneObstacles.length; i++) {
    const ch = chicaneObstacles[i];
    if (ch.cx - 16 < chicaneMinX) chicaneMinX = ch.cx - 16;
    if (ch.cx + 16 > chicaneMaxX) chicaneMaxX = ch.cx + 16;
    if (ch.cz - 16 < chicaneMinZ) chicaneMinZ = ch.cz - 16;
    if (ch.cz + 16 > chicaneMaxZ) chicaneMaxZ = ch.cz + 16;
  }

  let tunMinX = Infinity, tunMaxX = -Infinity, tunMinZ = Infinity, tunMaxZ = -Infinity;
  for (let i = 0; i < tunnelBoxes.length; i++) {
    const tb = tunnelBoxes[i];
    if (tb.minX < tunMinX) tunMinX = tb.minX;
    if (tb.maxX > tunMaxX) tunMaxX = tb.maxX;
    if (tb.minZ < tunMinZ) tunMinZ = tb.minZ;
    if (tb.maxZ > tunMaxZ) tunMaxZ = tb.maxZ;
  }

  const lastChicaneHit = {
    active: false,
    nx: 0,
    nz: 0,
    isTyre: false,
    openDirX: 0,
    openDirZ: 0,
  };

  const resolveChicaneCollisions = (pos, radius = 0.75, y = 0) => {
    if (pos.x + radius < chicaneMinX || pos.x - radius > chicaneMaxX || pos.z + radius < chicaneMinZ || pos.z - radius > chicaneMaxZ) {
      return false;
    }
    let hit = false;
    for (let i = 0; i < chicaneObstacles.length; i++) {
      const ch = chicaneObstacles[i];
      if (y + 1.6 <= ch.cy - 0.5 || y >= ch.cy + 2.2) continue;
      const dx = pos.x - ch.cx;
      const dz = pos.z - ch.cz;
      if (dx * dx + dz * dz > (13.6 + radius) * (13.6 + radius)) continue;

      // 1. Rounded inner rubber tyre stack nose (smooth circular bevel deflection!)
      const tdx = pos.x - ch.tyreX;
      const tdz = pos.z - ch.tyreZ;
      const minTyreDist = ch.tyreR + radius;
      const tDistSq = tdx * tdx + tdz * tdz;
      if (tDistSq < minTyreDist * minTyreDist) {
        const tDist = Math.sqrt(tDistSq);
        let nx = 0;
        let nz = 0;
        if (tDist > 0.001) {
          nx = tdx / tDist;
          nz = tdz / tDist;
        } else {
          nx = -ch.sideSign * ch.rx;
          nz = -ch.sideSign * ch.rz;
        }
        const push = minTyreDist - tDist;
        pos.x += nx * push;
        pos.z += nz * push;
        lastChicaneHit.active = true;
        lastChicaneHit.nx = nx;
        lastChicaneHit.nz = nz;
        lastChicaneHit.isTyre = true;
        lastChicaneHit.openDirX = -ch.sideSign * ch.rx;
        lastChicaneHit.openDirZ = -ch.sideSign * ch.rz;
        hit = true;
      }

      // 2. Main Tecpro padded rectangular body in local tangent/lateral frame
      const ldx = pos.x - ch.cx;
      const ldz = pos.z - ch.cz;
      const s = ldx * ch.tx + ldz * ch.tz;
      const lat = ldx * ch.rx + ldz * ch.rz;
      const cs = THREE.MathUtils.clamp(s, -ch.halfDepth, ch.halfDepth);
      const clat = THREE.MathUtils.clamp(lat, ch.rectMinLat, ch.rectMaxLat);
      const ds = s - cs;
      const dlat = lat - clat;
      const dSq = ds * ds + dlat * dlat;
      if (dSq < radius * radius) {
        let pS = 0;
        let pLat = 0;
        if (dSq > 1e-6) {
          const d = Math.sqrt(dSq);
          const push = radius - d;
          pS = (ds / d) * push;
          pLat = (dlat / d) * push;
        } else {
          const distFront = ch.halfDepth + s + radius;
          const distBack = ch.halfDepth - s + radius;
          const distTip = Math.abs(lat - (-ch.sideSign * 0.78)) + radius;
          if (distTip < Math.min(distFront, distBack)) {
            pLat = -ch.sideSign * distTip;
          } else if (s <= 0) {
            pS = -distFront;
          } else {
            pS = distBack;
          }
        }
        const pushX = ch.tx * pS + ch.rx * pLat;
        const pushZ = ch.tz * pS + ch.rz * pLat;
        pos.x += pushX;
        pos.z += pushZ;
        const pLen = Math.hypot(pushX, pushZ) || 1;
        lastChicaneHit.active = true;
        lastChicaneHit.nx = pushX / pLen;
        lastChicaneHit.nz = pushZ / pLen;
        lastChicaneHit.isTyre = false;
        lastChicaneHit.openDirX = -ch.sideSign * ch.rx;
        lastChicaneHit.openDirZ = -ch.sideSign * ch.rz;
        hit = true;
      }
    }
    return hit;
  };

  return {
    loopSegs,
    westConnSegs,
    eastConnSegs,
    loopGrid,
    westConnGrid,
    eastConnGrid,
    queryLoopHeight: (x, z, hw = 11.4) => querySegHeight(loopSegs, x, z, hw, loopGrid, _hintLoop),
    queryWestConnHeight: (x, z, hw = 8.4) => querySegHeight(westConnSegs, x, z, hw, westConnGrid, _hintWest),
    queryEastConnHeight: (x, z, hw = 8.4) => querySegHeight(eastConnSegs, x, z, hw, eastConnGrid, _hintEast),
    tunnelBoxes,
    placementObstacles,
    cornerBarrierSegments,
    chicaneObstacles,
    checkpoints,
    speedTrap,
    loopLength: loopLen,
    sfU,
    setGantryLights,
    setNightMode(isNight = false) {
      if (nightApexLedInst) nightApexLedInst.visible = !!isNight;
    },
    triggerCrowdCheer(intensity = 1.0) {
      standCrowdAnim.cheerBoost = Math.max(standCrowdAnim.cheerBoost, THREE.MathUtils.clamp(intensity, 0.2, 1.0));
    },
    grandstandCenters: standCrowdAnim.stands,
    updateCrowd(dt, playerPos, vehicle = null, sound = null, gfxPreset = 'med') {
      const ca = standCrowdAnim;
      if (!ca.bodyInst || !ca.spectators.length) return;
      if (ca.cheerBoost > 0) ca.cheerBoost = Math.max(0, ca.cheerBoost - dt * 0.28);

      let nearAnyStand = !playerPos;
      let nearestStandDist = 999;
      if (playerPos) {
        for (let s = 0; s < ca.stands.length; s++) {
          const st = ca.stands[s];
          const d = Math.hypot(playerPos.x - st.x, playerPos.z - st.z);
          if (d < nearestStandDist) nearestStandDist = d;
          if (d <= 165) nearAnyStand = true;
        }
      }

      if (ca._initialized && !nearAnyStand) return;

      const isF1 = vehicle?.type === 'f1';
      const spd = vehicle ? Math.abs(vehicle.speed || 0) : 0;
      const boosting = !!(isF1 && vehicle?.isBoosting);
      if (isF1 && nearestStandDist < 72 && (spd > 50 || boosting)) {
        ca.cheerBoost = Math.max(ca.cheerBoost, boosting ? 0.95 : 0.72);
        const nowMs = performance.now();
        if (nowMs - ca.lastFlybyAtMs > 9000) {
          ca.lastFlybyAtMs = nowMs;
          sound?.triggerF1CrowdCheer?.(boosting ? 0.95 : 0.75, false);
        }
      }

      ca.accum += dt;
      const stepDt = gfxPreset === 'low' ? 0.095 : 0.055;
      if (ca._initialized && ca.accum < stepDt) return;
      ca.accum = 0;
      ca._initialized = true;
      ca.phase += stepDt;

      const t = ca.phase;
      const excite = ca.cheerBoost;
      const stride = gfxPreset === 'low' ? 2 : 1;
      const specs = ca.spectators;

      for (let i = 0; i < specs.length; i += stride) {
        const spc = specs[i];
        if (playerPos) {
          const st = ca.stands[spc.standIdx];
          if (Math.hypot(playerPos.x - st.x, playerPos.z - st.z) > 165) continue;
        }
        const ph = spc.phase;
        const bounce = excite > 0.08
          ? Math.abs(Math.sin(t * (7.2 + excite * 3.8) + ph)) * (spc.standing ? 0.14 : 0.08) * excite
          : Math.sin(t * 2.1 + ph) * 0.012;
        const swayYaw = spc.yaw + Math.sin(t * 1.4 + ph) * 0.09;
        const s = spc.scale;

        dummy.position.set(spc.x, spc.y + bounce, spc.z);
        dummy.rotation.set(excite > 0.2 ? -0.06 * excite : 0, swayYaw, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        ca.bodyInst.setMatrixAt(i, dummy.matrix);

        dummy.rotation.set(Math.sin(t * 1.9 + ph) * 0.06, swayYaw + Math.sin(t * 1.2 + ph * 1.7) * 0.16, 0);
        dummy.updateMatrix();
        ca.headInst.setMatrixAt(i, dummy.matrix);
        ca.capInst.setMatrixAt(i, dummy.matrix);

        const armRaise = excite > 0.12
          ? (0.75 + Math.sin(t * 9.5 + ph) * 0.45) * excite
          : (spc.standing && ((i % 5) === 0) ? 0.35 + Math.sin(t * 2.4 + ph) * 0.15 : 0.06);
        const rx = Math.cos(swayYaw);
        const rz = -Math.sin(swayYaw);
        for (let side = -1; side <= 1; side += 2) {
          const armIdx = i * 2 + (side < 0 ? 0 : 1);
          dummy.position.set(
            spc.x + rx * side * 0.21 * s,
            spc.y + 0.36 * s + bounce,
            spc.z + rz * side * 0.21 * s
          );
          dummy.rotation.set(0.35 + armRaise * 0.85, swayYaw, -side * (0.28 + armRaise * 0.65));
          dummy.scale.set(s, s, s);
          dummy.updateMatrix();
          ca.armInst.setMatrixAt(armIdx, dummy.matrix);
        }
      }
      ca.bodyInst.instanceMatrix.needsUpdate = true;
      ca.headInst.instanceMatrix.needsUpdate = true;
      ca.capInst.instanceMatrix.needsUpdate = true;
      ca.armInst.instanceMatrix.needsUpdate = true;

      if (ca.flagInst && ca.flags.length) {
        const fStride = gfxPreset === 'low' ? 2 : 1;
        for (let i = 0; i < ca.flags.length; i += fStride) {
          const fl = ca.flags[i];
          const wave = Math.sin(t * (4.8 + excite * 3.5) + fl.phase) * (0.28 + excite * 0.24);
          dummy.position.set(fl.x, fl.y, fl.z);
          dummy.rotation.set(wave * 0.35, fl.yaw + wave, Math.sin(t * 3.2 + fl.phase) * 0.16);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          ca.flagInst.setMatrixAt(i, dummy.matrix);
        }
        ca.flagInst.instanceMatrix.needsUpdate = true;
      }
    },
    consumeChicaneHit() {
      if (!lastChicaneHit.active) return null;
      lastChicaneHit.active = false;
      return lastChicaneHit;
    },
    resolveChicaneCollisions,
    getGridPose(slotIndex = 0) {
      const row = Math.floor(slotIndex / 2);
      const isRight = slotIndex % 2 === 1;
      const lateral = isRight ? 3.0 : -3.0;
      const backMeters = 6.5 + row * 10.0 + (isRight ? 4.5 : 0.0);
      return getPoseAtU(sfU - backMeters / loopLen, lateral);
    },
    getCheckpointPose(cpIdx = -1) {
      const u = (cpIdx >= 0 && cpIdx < cpUs.length) ? cpUs[cpIdx] : sfU;
      return getPoseAtU(u, 0);
    },
    getProgressAt(pos) {
      if (!pos) return 0;
      const u = findClosestLoopU(pos.x, pos.z);
      return (((u - sfU) % 1) + 1) % 1;
    },
    resetSoloLapState() {
      lapState.active = false;
      lapState.lastLapMs = 0;
      lapState.sectorsHit = 0;
      lapState.sectorIdx = 0;
      lapState.sectorStartMs = 0;
      lapState.sectorColors = ['none', 'none', 'none', 'none'];
      lapState.offLoopTimer = 0;
      lapState.lastStartCrossMs = 0;
    },
    updateLapTimer(dt, playerPos, vehicle, hud, mp, playerName, raceActive = false, soundEngine = null) {
      if (!playerPos || !hud) return;
      if (raceActive) {
        if (lapState.active) lapState.active = false;
        return;
      }
      const loopY = querySegHeight(loopSegs, playerPos.x, playerPos.z, 15.0, loopGrid, _hintLoop);
      const onLoop = loopY >= 0 && Math.abs(playerPos.y - loopY) <= 3.5;
      const driving = Boolean(vehicle && vehicle.type !== 'plane' && vehicle.type !== 'jet' && vehicle.type !== 'heli');
      const nowMs = performance.now();

      if (onLoop && driving) {
        lapState.offLoopTimer = 0;
        const kmh = Math.round(Math.abs(vehicle.speed || 0) * 3.6);
        if (lapState.active && kmh > lapState.topKmh) lapState.topKmh = kmh;

        // Speed Trap check before East Mountain Tunnel
        if (Math.hypot(playerPos.x - speedTrap.x, playerPos.z - speedTrap.z) < speedTrap.r && kmh > 40) {
          if (kmh > lapState.lastTrapKmh) {
            lapState.lastTrapKmh = kmh;
            hud.toast(`⚡ Speed Trap: ${kmh} km/h!`);
          }
        }

        // Sector checkpoints + F1 Purple / Green / Yellow sector split evaluation
        const nextCp = checkpoints[lapState.sectorIdx];
        if (lapState.active && nextCp && Math.hypot(playerPos.x - nextCp.x, playerPos.z - nextCp.z) < nextCp.r) {
          const sIdx = lapState.sectorIdx;
          const splitMs = Math.round(nowMs - (lapState.sectorStartMs || lapState.lapStartMs));
          lapState.sectorStartMs = nowMs;
          const prevBest = bestSectorMs[sIdx];
          if (!prevBest || splitMs < prevBest) {
            bestSectorMs[sIdx] = splitMs;
            lapState.sectorColors[sIdx] = !prevBest ? 'green' : 'purple';
            if (prevBest) soundEngine?.f1Audio?.playTeamRadioChime?.('purple');
          } else {
            lapState.sectorColors[sIdx] = 'yellow';
          }
          lapState.sectorsHit++;
          lapState.sectorIdx = (lapState.sectorIdx + 1) % checkpoints.length;
          hud.toast(`🏁 Sector ${lapState.sectorsHit}/4 (${nextCp.name})`);
        }

        // Start/Finish Gantry at (520, -160)
        const nearSF = Math.hypot(playerPos.x - 520, playerPos.z + 160) < 18 && Math.abs(playerPos.y - 6.2) < 3.5;
        if (nearSF && nowMs - lapState.lastStartCrossMs > 8000) {
          lapState.lastStartCrossMs = nowMs;
          if (!lapState.active) {
            lapState.active = true;
            lapState.lap = 1;
            lapState.lapStartMs = nowMs;
            lapState.sectorStartMs = nowMs;
            lapState.sectorColors = ['none', 'none', 'none', 'none'];
            lapState.sectorIdx = 0;
            lapState.sectorsHit = 0;
            lapState.topKmh = kmh;
            lapState.lastTrapKmh = 0;
            hud.toast('🏎️ F1 Lap 1 Started! Clockwise through 4 Tunnels!');
          } else if (lapState.sectorsHit >= 4) {
            const finalSplitMs = Math.round(nowMs - (lapState.sectorStartMs || lapState.lapStartMs));
            const prevS4 = bestSectorMs[3];
            if (!prevS4 || finalSplitMs < prevS4) {
              bestSectorMs[3] = finalSplitMs;
              lapState.sectorColors[3] = !prevS4 ? 'green' : 'purple';
            } else {
              lapState.sectorColors[3] = 'yellow';
            }
            const lapMs = Math.round(nowMs - lapState.lapStartMs);
            lapState.lastLapMs = lapMs;
            const validFullLap = lapMs >= MIN_VALID_LAP_MS;
            const isBest = validFullLap && (!bestLapMs || lapMs < bestLapMs);
            if (isBest) {
              bestLapMs = lapMs;
              try { localStorage.setItem('chandil_f1_best_v2_ms', String(bestLapMs)); } catch { /* ignore */ }
              soundEngine?.f1Audio?.playTeamRadioChime?.('best_lap');
            }
            const fmt = (ms) => {
              const s = ms / 1000;
              const m = Math.floor(s / 60);
              const rem = (s % 60).toFixed(1).padStart(4, '0');
              return `${String(m).padStart(2, '0')}:${rem}`;
            };
            const trap = lapState.lastTrapKmh || lapState.topKmh;
            hud.toast(`🏁 Lap ${lapState.lap} Finished: ${fmt(lapMs)} (${trap} km/h)${isBest ? ' ★ NEW BEST!' : ''}`, 4200);
            standCrowdAnim.cheerBoost = 1.0;
            soundEngine?.triggerF1CrowdCheer?.(isBest ? 1.0 : 0.85, isBest);
            if (mp?.connected) {
              mp.send({ type: 'f1_lap_finish', name: playerName || 'Driver', lap: lapState.lap, lapMs, trapKmh: trap });
            }
            lapState.lap += 1;
            lapState.lapStartMs = nowMs;
            lapState.sectorStartMs = nowMs;
            lapState.sectorIdx = 0;
            lapState.sectorsHit = 0;
            lapState.topKmh = kmh;
          }
        }
      } else if (lapState.active) {
        lapState.offLoopTimer += dt;
        if (lapState.offLoopTimer > 15.0) {
          lapState.active = false;
          lapState.offLoopTimer = 0;
        }
      }

      let progress = (((findClosestLoopU(playerPos.x, playerPos.z) - sfU) % 1) + 1) % 1;
      const elapsedMs = lapState.active ? Math.max(0, nowMs - lapState.lapStartMs) : 0;
      if (elapsedMs < 10000 && progress > 0.80) progress = 0;
      let deltaMs = null;
      if (lapState.active && bestLapMs >= MIN_VALID_LAP_MS && elapsedMs > 1200) {
        const expectedMs = progress * bestLapMs;
        deltaMs = Math.round(elapsedMs - expectedMs);
      }
      hud.updateF1Hud?.(lapState.active ? {
        lap: lapState.lap,
        sector: `${Math.min(4, lapState.sectorsHit + 1)}/4`,
        sectorColors: lapState.sectorColors,
        elapsedMs,
        lastMs: lapState.lastLapMs,
        bestMs: bestLapMs,
        deltaMs,
        topKmh: lapState.lastTrapKmh || lapState.topKmh,
        pos: vehicle?.f1LoopRank || 0,
        total: vehicle?.f1LoopCount || 0,
      } : null);
    },
    isOnKerbOrBreaker(x, z, y = 0) {
      let onBreaker = false;
      for (let i = 0; i < speedBreakerZones.length; i++) {
        const sb = speedBreakerZones[i];
        if (Math.abs(y - sb.y) > 2.2) continue;
        const dx = x - sb.x;
        const dz = z - sb.z;
        const along = dx * sb.tx + dz * sb.tz;
        const lat = dx * sb.rx + dz * sb.rz;
        if (Math.abs(along) <= sb.halfLen && Math.abs(lat) <= sb.halfW) {
          onBreaker = true;
          break;
        }
      }
      if (!onBreaker && x >= chicaneMinX && x <= chicaneMaxX && z >= chicaneMinZ && z <= chicaneMaxZ) {
        for (let i = 0; i < chicaneObstacles.length; i++) {
          const ch = chicaneObstacles[i];
          if (Math.abs(y - ch.cy) > 2.2) continue;
          const dx = x - ch.cx;
          const dz = z - ch.cz;
          if (dx * dx + dz * dz < 14 * 14) {
            onBreaker = true;
            break;
          }
        }
      }
      let onKerb = false;
      const grid = loopGrid;
      if (x >= grid.minX - 12 && x <= grid.maxX + 12 && z >= grid.minZ - 12 && z <= grid.maxZ + 12) {
        const cs = grid.cellSize;
        const gx0 = Math.floor((x - 13) / cs);
        const gx1 = Math.floor((x + 13) / cs);
        const gz0 = Math.floor((z - 13) / cs);
        const gz1 = Math.floor((z + 13) / cs);
        const stamp = ++grid.stamp;
        const seen = grid.seen;
        let bestD = 99;
        let bestH = -1;
        for (let gx = gx0; gx <= gx1; gx++) {
          for (let gz = gz0; gz <= gz1; gz++) {
            const list = grid.buckets.get(`${gx},${gz}`);
            if (!list) continue;
            for (let b = 0; b < list.length; b++) {
              const i = list[b];
              if (seen[i] === stamp) continue;
              seen[i] = stamp;
              const s = loopSegs[i];
              const vx = s.x1 - s.x0;
              const vz = s.z1 - s.z0;
              const lenSq = vx * vx + vz * vz;
              const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((x - s.x0) * vx + (z - s.z0) * vz) / lenSq, 0, 1) : 0;
              const d = Math.hypot(x - (s.x0 + u * vx), z - (s.z0 + u * vz));
              if (d < bestD) {
                bestD = d;
                bestH = s.y0 + u * (s.y1 - s.y0);
              }
            }
          }
        }
        if (bestD >= 9.35 && bestD <= 11.45 && Math.abs(y - bestH) <= 2.2) {
          onKerb = true;
        }
      }
      _kerbProbe.onKerb = onKerb;
      _kerbProbe.onBreaker = onBreaker;
      return _kerbProbe;
    },
    getCorridorClearance(x, z) {
      let bestD = 999;
      let bestY = 0;
      let bestHW = 11.0;
      const scanGrid = (grid, segs, hw) => {
        const searchR = 70;
        if (x < grid.minX - searchR || x > grid.maxX + searchR || z < grid.minZ - searchR || z > grid.maxZ + searchR) return;
        const cs = grid.cellSize;
        const gx0 = Math.floor((x - searchR) / cs);
        const gx1 = Math.floor((x + searchR) / cs);
        const gz0 = Math.floor((z - searchR) / cs);
        const gz1 = Math.floor((z + searchR) / cs);
        const stamp = ++grid.stamp;
        const seen = grid.seen;
        for (let gx = gx0; gx <= gx1; gx++) {
          for (let gz = gz0; gz <= gz1; gz++) {
            const list = grid.buckets.get(`${gx},${gz}`);
            if (!list) continue;
            for (let b = 0; b < list.length; b++) {
              const i = list[b];
              if (seen[i] === stamp) continue;
              seen[i] = stamp;
              const s = segs[i];
              const vx = s.x1 - s.x0;
              const vz = s.z1 - s.z0;
              const lenSq = vx * vx + vz * vz;
              const u = lenSq > 0.001 ? THREE.MathUtils.clamp(((x - s.x0) * vx + (z - s.z0) * vz) / lenSq, 0, 1) : 0;
              const d = Math.hypot(x - (s.x0 + u * vx), z - (s.z0 + u * vz));
              if (d < bestD) {
                bestD = d;
                bestY = s.y0 + u * (s.y1 - s.y0);
                bestHW = hw;
              }
            }
          }
        }
      };
      scanGrid(loopGrid, loopSegs, 11.0);
      scanGrid(westConnGrid, westConnSegs, 8.0);
      scanGrid(eastConnGrid, eastConnSegs, 8.0);
      return { dist: bestD, roadY: bestY, halfW: bestHW };
    },
    getSurfaceHeight(x, z, currentY = 0) {
      let best = -1;
      const ly = querySegHeight(loopSegs, x, z, 11.4, loopGrid, _hintLoop);
      if (ly >= 0 && (ly < 2.5 || currentY >= ly - 3.2)) best = Math.max(best, ly);
      const wy = querySegHeight(westConnSegs, x, z, 8.4, westConnGrid, _hintWest);
      if (wy >= 0 && (wy < 2.5 || currentY >= wy - 3.2)) best = Math.max(best, wy);
      const ey = querySegHeight(eastConnSegs, x, z, 8.4, eastConnGrid, _hintEast);
      if (ey >= 0 && (ey < 2.5 || currentY >= ey - 3.2)) best = Math.max(best, ey);
      for (let i = 0; i < junctionFilletTris.length; i++) {
        const t = junctionFilletTris[i];
        if (x < t.minX || x > t.maxX || z < t.minZ || z > t.maxZ) continue;
        const v0x = t.cx - t.ax, v0z = t.cz - t.az;
        const v1x = t.bx - t.ax, v1z = t.bz - t.az;
        const v2x = x - t.ax, v2z = z - t.az;
        const dot00 = v0x * v0x + v0z * v0z;
        const dot01 = v0x * v1x + v0z * v1z;
        const dot02 = v0x * v2x + v0z * v2z;
        const dot11 = v1x * v1x + v1z * v1z;
        const dot12 = v1x * v2x + v1z * v2z;
        const denom = dot00 * dot11 - dot01 * dot01;
        if (Math.abs(denom) < 1e-8) continue;
        const inv = 1 / denom;
        const u = (dot11 * dot02 - dot01 * dot12) * inv;
        const v = (dot00 * dot12 - dot01 * dot02) * inv;
        if (u >= -0.06 && v >= -0.06 && u + v <= 1.06) {
          const uc = Math.min(1, Math.max(0, u));
          const vc = Math.min(1, Math.max(0, v));
          const wc = Math.max(0, 1 - uc - vc);
          const sum = uc + vc + wc || 1;
          const triY = (wc * t.ay + vc * t.by + uc * t.cy) / sum;
          if (triY < 2.5 || currentY >= triY - 3.6) {
            best = Math.max(best, triY);
          }
        }
      }
      return best;
    },
    isOnF1Corridor(x, z, margin = 0) {
      if (querySegHeight(loopSegs, x, z, 11.0 + margin, loopGrid, _hintLoop) >= 0) return true;
      if (querySegHeight(westConnSegs, x, z, 8.0 + margin, westConnGrid, _hintWest) >= 0) return true;
      if (querySegHeight(eastConnSegs, x, z, 8.0 + margin, eastConnGrid, _hintEast) >= 0) return true;
      for (let i = 0; i < junctionFilletTris.length; i++) {
        const t = junctionFilletTris[i];
        if (x < t.minX - margin || x > t.maxX + margin || z < t.minZ - margin || z > t.maxZ + margin) continue;
        const v0x = t.cx - t.ax, v0z = t.cz - t.az;
        const v1x = t.bx - t.ax, v1z = t.bz - t.az;
        const v2x = x - t.ax, v2z = z - t.az;
        const dot00 = v0x * v0x + v0z * v0z;
        const dot01 = v0x * v1x + v0z * v1z;
        const dot02 = v0x * v2x + v0z * v2z;
        const dot11 = v1x * v1x + v1z * v1z;
        const dot12 = v1x * v2x + v1z * v2z;
        const denom = dot00 * dot11 - dot01 * dot01;
        if (Math.abs(denom) < 1e-8) continue;
        const inv = 1 / denom;
        const u = (dot11 * dot02 - dot01 * dot12) * inv;
        const v = (dot00 * dot12 - dot01 * dot02) * inv;
        if (u >= -0.06 && v >= -0.06 && u + v <= 1.06) return true;
      }
      return false;
    },
    isInsideTunnel(x, z) {
      if (x < tunMinX || x > tunMaxX || z < tunMinZ || z > tunMaxZ) return null;
      for (let i = 0; i < tunnelBoxes.length; i++) {
        const tb = tunnelBoxes[i];
        if (x >= tb.minX && x <= tb.maxX && z >= tb.minZ && z <= tb.maxZ) return tb;
      }
      return null;
    },
    getOverheadCeilingY(x, y, z) {
      const tb = this.isInsideTunnel(x, z);
      if (tb && y < tb.ceilY - 0.3) return tb.ceilY;
      return null;
    },
    constrainGuardrails(pos, radius, y) {
      let hit = false;
      const checkSegs = (grid, segs, hw, isLoop) => {
        const reach = hw + 2.5;
        if (pos.x < grid.minX - reach || pos.x > grid.maxX + reach || pos.z < grid.minZ - reach || pos.z > grid.maxZ + reach) return;
        const cs = grid.cellSize;
        const gx0 = Math.floor((pos.x - reach) / cs);
        const gx1 = Math.floor((pos.x + reach) / cs);
        const gz0 = Math.floor((pos.z - reach) / cs);
        const gz1 = Math.floor((pos.z + reach) / cs);
        const stamp = ++grid.stamp;
        const seen = grid.seen;
        let bestIdx = -1;
        let bestD = reach;
        let bestCx = 0;
        let bestCz = 0;
        let bestH = -1;
        for (let gx = gx0; gx <= gx1; gx++) {
          for (let gz = gz0; gz <= gz1; gz++) {
            const list = grid.buckets.get(`${gx},${gz}`);
            if (!list) continue;
            for (let b = 0; b < list.length; b++) {
              const i = list[b];
              if (seen[i] === stamp) continue;
              seen[i] = stamp;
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
          }
        }
        if (bestIdx >= 0 && y >= bestH - 1.2 && y <= bestH + 2.8) {
          if (isInJunctionCutout(bestCx, bestCz)) {
            // Keep outer cliff guardrail protected at West/East mouths while leaving connector side 100% open
            const isOuterCliffWest = isLoop && bestCx < -630 && pos.x < -636;
            const isOuterCliffEast = isLoop && bestCx > 515 && pos.x > 521;
            if (!isOuterCliffWest && !isOuterCliffEast) return;
          }
          if (!isLoop && (bestIdx < 4 || bestIdx >= Math.floor(0.72 * (segs.length)))) return;
          const maxInside = hw - Math.max(1.25, radius * 0.75);
          if (bestD > maxInside && bestD > 0.001) {
            const pull = maxInside / bestD;
            pos.x = bestCx + (pos.x - bestCx) * pull;
            pos.z = bestCz + (pos.z - bestCz) * pull;
            hit = true;
          }
        }
      };
      checkSegs(loopGrid, loopSegs, 11.0, true);
      checkSegs(westConnGrid, westConnSegs, 8.0, false);
      checkSegs(eastConnGrid, eastConnSegs, 8.0, false);
      if (resolveChicaneCollisions(pos, radius, y)) hit = true;
      return hit;
    },
    getCrowdStats() {
      return {
        stands: standCrowdAnim.stands.length,
        spectators: standCrowdAnim.spectators.length,
        flags: standCrowdAnim.flags.length,
        breakers: speedBreakerZones.length,
        chicanes: chicaneObstacles.length,
      };
    },
  };
}
