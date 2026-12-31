import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyWorldBoxUVs, mergeStaticSubtree, freezeStaticMatrices } from './PBRMaps.js';
import { CharacterRig } from '../entities/CharacterRig.js';
import { getHairMaterial, getSolidHairCapMaterial, SHARED_CLOTH_BUMP, SHARED_SKIN_BUMP } from '../entities/HumanMeshBuilder.js';

let SCHOOL_HUMAN_GEOS = null;
let SCHOOL_FACE_TEX = null;
function getSchoolFaceTex() {
  if (SCHOOL_FACE_TEX) return SCHOOL_FACE_TEX;
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const cx = 128; // u = 0.25 -> +Z front pole
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  // Natural healthy cheekbone glow
  for (const sx of [-1, 1]) {
    ctx.fillStyle = 'rgba(228, 172, 166, 0.26)';
    ctx.beginPath();
    ctx.ellipse(cx + sx * 30, 136, 16, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Wide human IPD eyes + deep iris + pupil + dual catchlights + arched brows
  for (const sx of [-1, 1]) {
    const ex = cx + sx * 24.5;
    const ey = 123;
    ctx.fillStyle = '#f2ece5';
    ctx.beginPath();
    ctx.ellipse(ex, ey, 8.0, 3.6, sx * -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d180c';
    ctx.beginPath();
    ctx.arc(ex, ey, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#080606';
    ctx.beginPath();
    ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.arc(ex - 1.3, ey - 1.1, 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18110e';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(ex - 8.4 * sx, ey + 0.3);
    ctx.quadraticCurveTo(ex, ey - 4.4, ex + 8.8 * sx, ey + 0.2);
    ctx.stroke();

    ctx.strokeStyle = '#1b1411';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex - 8.5 * sx, 110);
    ctx.quadraticCurveTo(ex + 1.0 * sx, 105, ex + 9.2 * sx, 108.5);
    ctx.stroke();
  }
  // Natural sculpted nose cue & healthy lips
  for (const sx of [-1, 1]) {
    ctx.fillStyle = 'rgba(130, 96, 84, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx + sx * 4.5, 144, 2.3, 1.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#cb8078';
  ctx.beginPath();
  ctx.ellipse(cx, 162, 10.6, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 42, 38, 0.45)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(cx - 10.5, 162);
  ctx.quadraticCurveTo(cx, 163, cx + 10.5, 162);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  SCHOOL_FACE_TEX = tex;
  return tex;
}

function getSchoolHumanGeos() {
  if (SCHOOL_HUMAN_GEOS) return SCHOOL_HUMAN_GEOS;
  const mergeParts = (parts, useColor = false) => {
    const arr = [];
    for (const { geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, col = [1, 1, 1] } of parts) {
      if (!geo.getAttribute('normal')) geo.computeVertexNormals();
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (sx !== 1 || sy !== 1 || sz !== 1) g.scale(sx, sy, sz);
      if (rx) g.rotateX(rx);
      if (ry) g.rotateY(ry);
      if (rz) g.rotateZ(rz);
      if (x || y || z) g.translate(x, y, z);
      const count = g.getAttribute('position').count;
      if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      if (useColor) {
        const colors = new Float32Array(count * 3);
        for (let k = 0; k < count; k++) {
          colors[k * 3] = col[0];
          colors[k * 3 + 1] = col[1];
          colors[k * 3 + 2] = col[2];
        }
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      arr.push(g);
      geo.dispose();
    }
    const merged = mergeGeometries(arr, false);
    for (const g of arr) g.dispose();
    return merged;
  };

  const torsoPts = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(0.130, -0.32),
    new THREE.Vector2(0.120, -0.05),
    new THREE.Vector2(0.148, 0.12),
    new THREE.Vector2(0.148, 0.21),
    new THREE.Vector2(0.066, 0.25),
    new THREE.Vector2(0.0, 0.26),
  ];
  // Shirt with tailored fitted sleeves on both shoulders so uniforms frame shoulders cleanly
  const makeTorsoParts = (includeBothForearms) => {
    const p = [
      { geo: new THREE.LatheGeometry(torsoPts, 4), sx: 1.04, sz: 0.72 },
      { geo: new THREE.CapsuleGeometry(0.039, 0.12, 1, 3), x: -0.152, y: 0.13, rz: -0.08 },
      { geo: new THREE.CapsuleGeometry(0.039, 0.12, 1, 3), x: 0.152, y: 0.13, rz: 0.08 },
    ];
    if (includeBothForearms) {
      p.push(
        { geo: new THREE.CapsuleGeometry(0.030, 0.16, 1, 3), x: -0.164, y: -0.03, rz: -0.04 },
        { geo: new THREE.CapsuleGeometry(0.030, 0.16, 1, 3), x: 0.164, y: -0.03, rz: 0.04 }
      );
    }
    return p;
  };

  const seatedShirtGeo = mergeParts(makeTorsoParts(true), false);
  const assemblyShirtGeo = mergeParts(makeTorsoParts(false), false);

  const seatedPantGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(0.125, 0.135, 0.10, 4), sx: 1.06, sz: 0.76, y: -0.01 },
    { geo: new THREE.CapsuleGeometry(0.056, 0.23, 1, 3), rx: Math.PI / 2, x: -0.085, y: -0.02, z: 0.10 },
    { geo: new THREE.CapsuleGeometry(0.056, 0.23, 1, 3), rx: Math.PI / 2, x: 0.085, y: -0.02, z: 0.10 },
    { geo: new THREE.CapsuleGeometry(0.044, 0.22, 1, 3), x: -0.085, y: -0.17, z: 0.21 },
    { geo: new THREE.CapsuleGeometry(0.044, 0.22, 1, 3), x: 0.085, y: -0.17, z: 0.21 },
  ], false);

  const thighPts = [
    new THREE.Vector2(0.0, -0.34),
    new THREE.Vector2(0.033, -0.32),
    new THREE.Vector2(0.046, -0.14),
    new THREE.Vector2(0.056, 0.06),
    new THREE.Vector2(0.062, 0.29),
    new THREE.Vector2(0.0, 0.34),
  ];
  const standingLegGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(0.122, 0.128, 0.11, 4), sx: 1.04, sz: 0.75, y: 0.31, col: [1, 1, 1] },
    { geo: new THREE.LatheGeometry(thighPts, 4), x: -0.085, y: 0.01, col: [1, 1, 1] },
    { geo: new THREE.LatheGeometry(thighPts, 4), x: 0.085, y: 0.01, col: [1, 1, 1] },
    { geo: new THREE.CapsuleGeometry(0.038, 0.09, 1, 3), rx: Math.PI / 2, x: -0.085, y: -0.34, z: 0.035, col: [0.16, 0.16, 0.19] },
    { geo: new THREE.CapsuleGeometry(0.038, 0.09, 1, 3), rx: Math.PI / 2, x: 0.085, y: -0.34, z: 0.035, col: [0.16, 0.16, 0.19] },
  ], true);

  // Sculpted UV skin head + ears + nose bridge + integrated neck (lean triangle budget for instanced crowds)
  const rHead = 0.098;
  const sculptedSkull = new THREE.SphereGeometry(rHead, 7, 5);
  const sPos = sculptedSkull.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    let x = sPos.getX(i) * 0.84;
    let y = sPos.getY(i) * 1.05;
    let z = sPos.getZ(i) * 1.00;
    const ny = sPos.getY(i) / rHead;
    const nx = sPos.getX(i) / rHead;
    const nz = sPos.getZ(i) / rHead;
    if (nz > 0.05) {
      if (ny < -0.15) {
        const jU = Math.min(1, (-ny - 0.15) / 0.85);
        x *= 1 - 0.28 * Math.pow(jU, 1.15);
        z += 0.010 * Math.exp(-Math.pow(nx / 0.25, 2) - Math.pow((ny + 0.78) / 0.20, 2)) * nz;
      }
      z -= 0.0038 * Math.exp(-Math.pow((Math.abs(nx) - 0.32) / 0.14, 2) - Math.pow((ny - 0.08) / 0.09, 2)) * nz;
      z += 0.0045 * Math.exp(-Math.pow((Math.abs(nx) - 0.46) / 0.21, 2) - Math.pow((ny + 0.07) / 0.17, 2)) * nz;
      const nb = Math.exp(-Math.pow(nx / 0.10, 2) - Math.pow((ny + 0.02) / 0.20, 2));
      const nt = Math.exp(-Math.pow(nx / 0.095, 2) - Math.pow((ny + 0.16) / 0.085, 2));
      z += (0.011 * nb + 0.0085 * nt) * nz;
    }
    sPos.setXYZ(i, x, y, z);
  }
  sculptedSkull.computeVertexNormals();
  const headGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(0.044, 0.055, 0.120, 5), y: -0.126 },
    { geo: sculptedSkull },
    { geo: new THREE.SphereGeometry(0.016, 4, 3), sx: 0.34, sy: 1.10, sz: 0.70, x: -0.083, y: -0.006, z: -0.006 },
    { geo: new THREE.SphereGeometry(0.016, 4, 3), sx: 0.34, sy: 1.10, sz: 0.70, x: 0.083, y: -0.006, z: -0.006 },
  ], false);

  const boyHairGeo = mergeParts([
    { geo: new THREE.SphereGeometry(0.104, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.50), sx: 0.88, sy: 1.04, sz: 1.04, rx: -0.09, y: 0.024, z: -0.012 },
    { geo: new THREE.SphereGeometry(0.093, 5, 3), sx: 0.87, sy: 0.88, sz: 0.88, y: 0.005, z: -0.028 },
    { geo: new THREE.SphereGeometry(0.064, 5, 3), sx: 1.04, sy: 0.36, sz: 1.06, y: 0.089, z: 0.006 },
  ], false);

  const girlHairGeo = mergeParts([
    { geo: new THREE.SphereGeometry(0.104, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.50), sx: 0.87, sy: 1.04, sz: 1.04, rx: -0.09, y: 0.024, z: -0.012 },
    { geo: new THREE.SphereGeometry(0.094, 5, 3), sx: 0.86, sy: 0.90, sz: 0.89, y: 0.005, z: -0.028 },
    { geo: new THREE.SphereGeometry(0.062, 5, 3), sx: 1.03, sy: 0.34, sz: 1.02, y: 0.089, z: 0.004 },
  ], false);

  const girlStrands = [];
  const mkRibbon = (w, len, cFwd, x, y, z, rx, ry) => {
    const rg = new THREE.PlaneGeometry(w, len, 1, 3);
    const rp = rg.attributes.position;
    for (let k = 0; k < rp.count; k++) {
      const vy = rp.getY(k);
      const tTip = 0.5 - vy / len;
      rp.setX(k, rp.getX(k) * (1 - 0.16 * tTip));
      rp.setZ(k, cFwd * Math.sin(tTip * Math.PI * 0.85));
    }
    rg.rotateX(rx);
    rg.rotateY(ry);
    rg.translate(x, y, z);
    rg.computeVertexNormals();
    girlStrands.push({ geo: rg });
  };
  for (const sx of [-1, 1]) {
    mkRibbon(0.044, 0.21, -0.008, sx * 0.062, -0.064, -0.020, 0.06, sx * 0.44);
  }
  for (let li = -1; li <= 1; li++) {
    mkRibbon(0.062, 0.26, -0.012, li * 0.030, -0.070, -0.085 + Math.abs(li) * 0.005, 0.14, li * 0.20);
  }
  const girlStrandGeo = mergeParts(girlStrands, false);

  const armGeo = mergeParts([
    { geo: new THREE.CapsuleGeometry(0.029, 0.20, 1, 3), y: -0.04 },
    { geo: new THREE.SphereGeometry(0.023, 4, 3), sx: 0.56, sy: 1.26, sz: 1.0, y: -0.185 },
  ], false);

  SCHOOL_HUMAN_GEOS = { seatedShirtGeo, assemblyShirtGeo, seatedPantGeo, standingLegGeo, headGeo, boyHairGeo, girlHairGeo, girlStrandGeo, armGeo };
  return SCHOOL_HUMAN_GEOS;
}

const CANTEEN_MENU = [
  { id: 'samosa', name: 'Hot Samosa Plate (2 pcs)', price: 15, hp: 14 },
  { id: 'chai', name: 'Kulhad Masala Chai', price: 10, hp: 8 },
  { id: 'maggi', name: 'Special Masala Maggi', price: 35, hp: 24 },
  { id: 'sandwich', name: 'Cheese Veg Sandwich', price: 45, hp: 28 },
  { id: 'cold_drink', name: 'Chilled Lemon Soda / Cola', price: 25, hp: 16 },
  { id: 'thali', name: 'Full College Veg Thali', price: 70, hp: 48 },
];

const UNIFORM_STYLES = {
  junior: { shirt: 0xf6eedb, pant: 0x1e2c44, tie: 0xd99b26, label: 'Junior (Class 1-5)' },
  middle: { shirt: 0x8cc2eb, pant: 0x242a33, tie: 0x274c77, label: 'Middle (Class 6-8)' },
  senior910: { shirt: 0x5c8dc4, pant: 0x1d2430, tie: 0xa82e2e, label: 'High (Class 9-10)' },
  science: { shirt: 0xd9ecff, pant: 0x18253d, tie: 0x1d5fa3, label: '11-12 Science' },
  arts: { shirt: 0x8f2d3b, pant: 0x2b2e35, tie: 0xf0d6a8, label: '11-12 Arts' },
  commerce: { shirt: 0x245e3d, pant: 0x323842, tie: 0xd9d9d9, label: '11-12 Commerce' },
};

const ROOM_DEFS = [
  // GROUND FLOOR (Y = 0.05) — Classes 1 to 10 (10 Rooms)
  { id: 1, title: 'Class 1', grade: 1, floor: 0, row: 'N', x0: -68, x1: -38, z0: 195, z1: 209.5, uniform: 'junior', stream: 'Primary' },
  { id: 2, title: 'Class 2', grade: 2, floor: 0, row: 'N', x0: -38, x1: -8, z0: 195, z1: 209.5, uniform: 'junior', stream: 'Primary' },
  { id: 3, title: 'Class 3', grade: 3, floor: 0, row: 'N', x0: 8, x1: 38, z0: 195, z1: 209.5, uniform: 'junior', stream: 'Primary' },
  { id: 4, title: 'Class 4', grade: 4, floor: 0, row: 'N', x0: 38, x1: 68, z0: 195, z1: 209.5, uniform: 'junior', stream: 'Primary' },
  { id: 5, title: 'Class 5', grade: 5, floor: 0, row: 'S', x0: -68, x1: -45.3, z0: 216.5, z1: 232, uniform: 'junior', stream: 'Primary' },
  { id: 6, title: 'Class 6', grade: 6, floor: 0, row: 'S', x0: -45.3, x1: -22.6, z0: 216.5, z1: 232, uniform: 'middle', stream: 'Middle' },
  { id: 7, title: 'Class 7', grade: 7, floor: 0, row: 'S', x0: -22.6, x1: 0, z0: 216.5, z1: 232, uniform: 'middle', stream: 'Middle' },
  { id: 8, title: 'Class 8', grade: 8, floor: 0, row: 'S', x0: 0, x1: 22.6, z0: 216.5, z1: 232, uniform: 'middle', stream: 'Middle' },
  { id: 9, title: 'Class 9', grade: 9, floor: 0, row: 'S', x0: 22.6, x1: 45.3, z0: 216.5, z1: 232, uniform: 'senior910', stream: 'High' },
  { id: 10, title: 'Class 10', grade: 10, floor: 0, row: 'S', x0: 45.3, x1: 68, z0: 216.5, z1: 232, uniform: 'senior910', stream: 'Matric' },

  // FIRST FLOOR (Y = 4.65) — 11th & 12th: 4 Science Sections + 6 Arts & Commerce Sections (10 Rooms)
  { id: 11, title: 'Class 11 Science (Sec A)', grade: 11, floor: 1, row: 'N', x0: -68, x1: -38, z0: 195, z1: 209.5, uniform: 'science', stream: 'Science' },
  { id: 12, title: 'Class 11 Science (Sec B)', grade: 11, floor: 1, row: 'N', x0: -38, x1: -8, z0: 195, z1: 209.5, uniform: 'science', stream: 'Science' },
  { id: 13, title: 'Class 12 Science (Sec A)', grade: 12, floor: 1, row: 'N', x0: 8, x1: 38, z0: 195, z1: 209.5, uniform: 'science', stream: 'Science' },
  { id: 14, title: 'Class 12 Science (Sec B)', grade: 12, floor: 1, row: 'N', x0: 38, x1: 68, z0: 195, z1: 209.5, uniform: 'science', stream: 'Science' },
  { id: 15, title: 'Class 11 Arts (Sec A)', grade: 11, floor: 1, row: 'S', x0: -68, x1: -45.3, z0: 216.5, z1: 232, uniform: 'arts', stream: 'Arts' },
  { id: 16, title: 'Class 11 Arts (Sec B)', grade: 11, floor: 1, row: 'S', x0: -45.3, x1: -22.6, z0: 216.5, z1: 232, uniform: 'arts', stream: 'Arts' },
  { id: 17, title: 'Class 11 Commerce', grade: 11, floor: 1, row: 'S', x0: -22.6, x1: 0, z0: 216.5, z1: 232, uniform: 'commerce', stream: 'Commerce' },
  { id: 18, title: 'Class 12 Arts', grade: 12, floor: 1, row: 'S', x0: 0, x1: 22.6, z0: 216.5, z1: 232, uniform: 'arts', stream: 'Arts' },
  { id: 19, title: 'Class 12 Commerce (Sec A)', grade: 12, floor: 1, row: 'S', x0: 22.6, x1: 45.3, z0: 216.5, z1: 232, uniform: 'commerce', stream: 'Commerce' },
  { id: 20, title: 'Class 12 Commerce (Sec B)', grade: 12, floor: 1, row: 'S', x0: 45.3, x1: 68, z0: 216.5, z1: 232, uniform: 'commerce', stream: 'Commerce' },
];

// Grade-accurate Real Concepts taught across Class 1-10 + Class 11-12 Science/Arts/Commerce!
function getConceptForRoom(room, periodNum) {
  const g = room.grade;
  const idx = (periodNum - 1) % 3;
  if (g <= 2) {
    return [
      { subject: 'Hindi Varnamala', teacher: 'Mrs. Shukla', chalkLine1: 'अ आ इ ई उ ऊ ए ऐ ओ औ', chalkLine2: 'कमल • आम • अनार — पढ़ो और लिखो', explain: 'Chhote bachho, Hindi ke swar अ se अः tak bol-bol kar likho!' },
      { subject: 'Basic Maths', teacher: 'Mr. Das', chalkLine1: 'Counting: 1 to 100 | 4 + 3 = 7', chalkLine2: '2 × 5 = 10   |   9 - 4 = 5', explain: 'Addition aur Counting table 2 se 10 tak yaad karo!' },
      { subject: 'English Phonics', teacher: 'Miss Roy', chalkLine1: 'A for Apple • B for Ball • C for Cat', chalkLine2: 'Vowels: A, E, I, O, U', explain: 'English alphabets capital aur small dono neat writing mein likho!' },
    ][idx];
  }
  if (g <= 5) {
    return [
      { subject: 'Mathematics', teacher: 'Mr. Prasad', chalkLine1: 'Fractions: 1/2 + 1/4 = 3/4', chalkLine2: 'Perimeter of Square = 4 × Side', explain: 'LCM nikal kar Fractions ko add karna seekho aur Multiplication Tables yaad rakho!' },
      { subject: 'EVS Science', teacher: 'Mrs. Mahato', chalkLine1: 'Solar System: Sun -> Mercury, Venus, Earth, Mars', chalkLine2: 'States of Matter: Solid, Liquid, Gas', explain: 'Water cycle mein Evaporation aur Condensation kaise baarish banate hain!' },
      { subject: 'Hindi Vyakaran', teacher: 'Mr. Tiwari', chalkLine1: 'संज्ञा, सर्वनाम एवं क्रिया के उदाहरण', chalkLine2: 'विराम चिन्ह और शुद्ध वर्तनी', explain: 'Vakya mein Sangya (Noun) aur Kriya (Verb) pehchan kar copy mein likho!' },
    ][idx];
  }
  if (g <= 8) {
    return [
      { subject: 'Middle Maths', teacher: 'Mr. Sinha', chalkLine1: 'Triangle Angle Sum: ∠A + ∠B + ∠C = 180°', chalkLine2: '(a + b)² = a² + 2ab + b²', explain: 'Algebraic identities aur Triangle angles property se missing angle nikalna seekho!' },
      { subject: 'General Science', teacher: 'Mrs. Sen', chalkLine1: 'Photosynthesis: 6CO₂ + 6H₂O -> C₆H₁₂O₆ + 6O₂', chalkLine2: 'Cell Organelles: Nucleus & Mitochondria', explain: 'Mitochondria ko Cell ka Powerhouse kehte hain — Chlorophyll light absorb karta hai!' },
      { subject: 'Civics & History', teacher: 'Mr. Oraon', chalkLine1: 'Indian Constitution • Preamble & Fundamental Rights', chalkLine2: '1857 First War of Independence', explain: 'India ke Fundamental Rights aur Jharkhand ki Birsa Munda kranti ke baare mein padho!' },
    ][idx];
  }
  if (g <= 10) {
    return [
      { subject: 'Board Maths', teacher: 'Mr. Singh', chalkLine1: 'Quadratic: x = (-b ± √(b² - 4ac)) / 2a', chalkLine2: 'Pythagoras & Sin²θ + Cos²θ = 1', explain: 'Matric Board exam ke liye Trigonometry aur Quadratic Discriminant D = b² - 4ac pakka karo!' },
      { subject: 'Physics & Chem', teacher: 'Dr. Roy', chalkLine1: 'Ohm Law: V = I·R | Mirror: 1/f = 1/v + 1/u', chalkLine2: 'Acids & Bases • pH < 7 Acidic', explain: 'Ohm law mein Voltage Current ke proportional hota hai jab temperature constant ho!' },
      { subject: 'English & Hindi', teacher: 'Mrs. Verma', chalkLine1: 'Active -> Passive & Formal Letter Format', chalkLine2: 'कबीर के दोहे • रस एवं अलंकार', explain: 'Board paper ke liye Formal Letter aur Kabir ke dohon ka bhavarth taiyaar karo!' },
    ][idx];
  }
  if (room.stream === 'Science') {
    return [
      { subject: 'Class 12 Physics', teacher: 'Dr. Mukherjee', chalkLine1: 'Gauss Law: ∮E·dA = q/ε₀ | F = m·a', chalkLine2: 'Maxwell Equations & EM Waves', explain: 'Electric Flux enclosed charge divided by epsilon zero ke barabar hota hai!' },
      { subject: 'Higher Maths', teacher: 'Prof. Yadav', chalkLine1: 'Calculus: d/dx(sin x) = cos x | ∫xⁿ dx = xⁿ⁺¹/(n+1)', chalkLine2: 'Matrices, Determinants & Vectors', explain: 'Integration aur Differentiation ek dusre ke inverse processes hain — rate of change samjho!' },
      { subject: 'Organic Chemistry', teacher: 'Mrs. Banerjee', chalkLine1: 'Benzene C₆H₆ • Aromatic Electrophilic Sub.', chalkLine2: 'Aldol Condensation & IUPAC Naming', explain: 'Resonance ki wajah se Benzene ring extra stable hoti hai — Sigma aur Pi bonds count karo!' },
    ][idx];
  }
  if (room.stream === 'Commerce') {
    return [
      { subject: 'Accountancy', teacher: 'Mr. Agarwal', chalkLine1: 'Balance Sheet: Assets = Liabilities + Capital', chalkLine2: 'Golden Rules: Debit Receiver, Credit Giver', explain: 'Trial Balance ke baad Trading & P/L Account banakar Net Profit Balance Sheet mein transfer hota hai!' },
      { subject: 'Economics', teacher: 'Mrs. Gupta', chalkLine1: 'Law of Demand: Price ↑ => Demand ↓', chalkLine2: 'GDP = C + I + G + (X - M)', explain: 'Macroeconomics mein Aggregate Demand aur RBI Monetary Policy ka effect samjho!' },
      { subject: 'Business Studies', teacher: 'Mr. Verma', chalkLine1: '14 Principles of Management (Henri Fayol)', chalkLine2: 'Marketing Mix: Product, Price, Place, Promo', explain: 'Planning, Organizing, Staffing, Directing & Controlling Management ke 5 pillars hain!' },
    ][idx];
  }
  // Arts stream
  return [
    { subject: 'Modern History', teacher: 'Mrs. Kumari', chalkLine1: '1857 -> 1947 Indian National Freedom Movement', chalkLine2: 'Non-Cooperation, Dandi March & Quit India', explain: 'Freedom struggle mein Gandhiji ke Non-Cooperation aur Netaji ke Azad Hind Fauj ka role!' },
    { subject: 'Political Science', teacher: 'Mr. Pathak', chalkLine1: 'Parliament: Lok Sabha + Rajya Sabha + President', chalkLine2: 'Articles 14-32: Right to Equality & Freedom', explain: 'Constitutional Amendments aur Federal system mein Center-State powers samjho!' },
    { subject: 'Geography', teacher: 'Mrs. Toppo', chalkLine1: 'Chotanagpur Plateau • Subarnarekha River Basin', chalkLine2: 'Monsoon Winds, Soil Types & Plate Tectonics', explain: 'Southwest Monsoon se Jharkhand aur Bihar mein June se September tak varsha hoti hai!' },
  ][idx];
}

export { CANTEEN_MENU, ROOM_DEFS, getConceptForRoom };

const CHALK_ATLAS_W = 1024;
const CHALK_ATLAS_H = 512; // 4 cols (256) x 5 rows (102) -> holds all 20 classrooms in 1 compact texture!
const CHALK_CELL_W = 256;
const CHALK_CELL_H = 102;
const CHALK_DRAW_H = 96;
let SHARED_CHALK_ATLAS = null;

function ensureChalkAtlas() {
  if (SHARED_CHALK_ATLAS) return SHARED_CHALK_ATLAS;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = CHALK_ATLAS_W;
  c.height = CHALK_ATLAS_H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b3d2b';
  ctx.fillRect(0, 0, CHALK_ATLAS_W, CHALK_ATLAS_H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 });
  SHARED_CHALK_ATLAS = { canvas: c, ctx, tex, mat };
  return SHARED_CHALK_ATLAS;
}

function paintChalkboardSlot(slotIdx, concept, roomTitle, periodNum) {
  const atlas = ensureChalkAtlas();
  if (!atlas) {
    return { mat: new THREE.MeshStandardMaterial({ color: 0x1b3d2b, roughness: 0.72 }), u0: 0, v0: 0, u1: 1, v1: 1 };
  }
  const col = slotIdx % 4;
  const row = Math.floor(slotIdx / 4);
  const ox = col * CHALK_CELL_W;
  const oy = row * CHALK_CELL_H + 3;
  const ctx = atlas.ctx;
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(0.5, 0.5);
  ctx.fillStyle = '#1b3d2b';
  ctx.fillRect(0, -6, 512, 204);
  ctx.strokeStyle = '#7c5331';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 182);

  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(28, 44, 456, 126);

  ctx.textAlign = 'left';
  ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#f7d86b';
  ctx.fillText(`P${periodNum} • ${roomTitle.toUpperCase()} • ${concept.subject}`, 22, 38, 466);

  ctx.fillStyle = '#f0f4ec';
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText(concept.chalkLine1, 22, 82, 466);
  ctx.fillText(concept.chalkLine2, 22, 118, 466);

  ctx.fillStyle = '#9dd9b8';
  ctx.font = 'italic 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Teacher: ${concept.teacher}`, 22, 158, 466);
  ctx.restore();
  atlas.tex.needsUpdate = true;

  const u0 = (ox + 2) / CHALK_ATLAS_W;
  const u1 = (ox + CHALK_CELL_W - 2) / CHALK_ATLAS_W;
  const v0 = 1 - (oy + CHALK_DRAW_H - 2) / CHALK_ATLAS_H;
  const v1 = 1 - (oy + 2) / CHALK_ATLAS_H;
  return { mat: atlas.mat, u0, v0, u1, v1 };
}

export class SchoolCampus {
  constructor(map) {
    this.map = map;
    this.scene = map.scene;
    this.rooms = [];
    this.emptySeatSpots = [];
    this.canteenBenchSpots = [];
    this.canteenCounterPos = new THREE.Vector3(-61.5, 0, 168);
    this.principalPos = new THREE.Vector3(60, 0, 171);

    this.teachers = [];
    this.stageAnchors = [];
    this.specialNPCs = []; // Principal, Peon, Canteen Staff, Queue Students (all voice/text interactive!)
    this.fanBladesInst = null;
    this.fanHubInst = null;
    this.fanCenters = [];
    this.canteenSteamPuffs = [];
    this.archDetailMeshes = [];
    this.deskFrameInst = null;
    this.benchFrameInst = null;

    this.principalEntryGranted = false;
    this.principalDoorPivot = null;
    this.principalDoorCollider = null;

    this.seatedMeshes = null;
    this.bagsMesh = null;
    this.assemblyMeshes = null;
    this.assemblyData = [];

    this.schedulePhase = 'arrival';
    this.assemblyActive = false;
    this.assemblyCompletedToday = false;
    this.assemblyTimer = 0; // Real seconds timer so Vande Mataram & commands never rush!
    this.classElapsed = 0;
    this.periodDurationSec = 40;
    this.outsideCooldown = 0;
    this.currentPeriod = 0;
    this.lastSpeechTime = 0;
    this.assemblyStepDone = new Set();

    this.buildCampus();
  }

  buildCampus() {
    const m = this.map;
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, map: m.textures.concreteTex, roughness: 0.82 });

    // 1. Campus Apron & Paved Courtyard (X=-74..+74, Z=152..248 -> 148m x 96m!)
    m.addRoadSegment(0, 149.0, 18.0, 5.9, false, false);

    const yardFloor = new THREE.Mesh(new THREE.PlaneGeometry(148, 96), new THREE.MeshStandardMaterial({ color: 0x868a87, map: m.textures.concreteTex, roughness: 0.9 }));
    yardFloor.rotation.x = -Math.PI / 2;
    yardFloor.position.set(0, 0.015, 200);
    yardFloor.receiveShadow = true;
    this.scene.add(yardFloor);

    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(72, 27.5), new THREE.MeshStandardMaterial({ color: 0x386632, map: m.textures.groundTex, roughness: 0.92 }));
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, 0.025, 171);
    lawn.receiveShadow = true;
    this.scene.add(lawn);

    // Compound Boundary Walls with wide 18m Main Gate (X=-9..+9, Z=152) + Plastered Weathering & Plinth AO
    const plasterWallMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0xd4c8b2,
      map: m.textures.plasterTex,
      normalMap: m.textures.plasterNormalTex,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: m.textures.plasterRoughnessTex,
      roughness: 0.96,
    }), 0.20, 0.20, 1.35);
    const plinthCurbMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0x6f6960,
      map: m.textures.concreteTex,
      normalMap: m.textures.concreteNormalTex,
      roughnessMap: m.textures.concreteRoughnessTex,
      roughness: 0.92,
    }), 0.30, 0.30);
    const aoBaseMat = new THREE.MeshStandardMaterial({
      color: 0x151310,
      roughness: 0.96,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this._plasterWallMat = plasterWallMat;
    this._plinthCurbMat = plinthCurbMat;
    this._aoBaseMat = aoBaseMat;

    const aoGeos = [];
    const addWallGroundDetail = (wx, wz, ww, wd, hBase = 0.28) => {
      m.makeBox(ww + 0.14, hBase, wd + 0.14, 0x6f6960, wx, hBase * 0.5, wz, { collide: false, material: plinthCurbMat });
      const g = new THREE.BoxGeometry(ww + 0.45, 0.06, wd + 0.45);
      g.translate(wx, 0.032, wz);
      aoGeos.push(g);
    };
    this._aoGeos = aoGeos;
    this._addWallGroundDetail = addWallGroundDetail;
    this.interiorGroup = new THREE.Group();
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);
    this._interiorVisible = false;

    m.makeBox(65, 2.6, 0.8, 0xe5ddd0, -41.5, 1.3, 152, { collide: true, material: plasterWallMat });
    m.makeBox(65, 2.6, 0.8, 0xe5ddd0, 41.5, 1.3, 152, { collide: true, material: plasterWallMat });
    m.makeBox(0.8, 2.6, 96, 0xe5ddd0, -74, 1.3, 200, { collide: true, material: plasterWallMat });
    m.makeBox(0.8, 2.6, 96, 0xe5ddd0, 74, 1.3, 200, { collide: true, material: plasterWallMat });
    m.makeBox(148, 2.6, 0.8, 0xe5ddd0, 0, 1.3, 248, { collide: true, material: plasterWallMat });
    for (const [wx, wz, ww, wd] of [[-41.5, 152, 65, 0.8], [41.5, 152, 65, 0.8], [-74, 200, 0.8, 96], [74, 200, 0.8, 96], [0, 248, 148, 0.8]]) {
      m.makeBox(ww + 0.24, 0.16, wd + 0.28, 0xc8c0b4, wx, 2.64, wz, { collide: false, material: plinthCurbMat });
      addWallGroundDetail(wx, wz, ww, wd, 0.26);
    }
    // Rhythmic sunlit masonry pilasters + capstones along South Town Blvd (Z=248) & flanking walls
    for (let px = -72; px <= 72; px += 12) {
      m.makeBox(1.15, 2.85, 1.15, 0xd8cfc0, px, 1.425, 248, { collide: false, material: plasterWallMat });
      m.makeBox(1.32, 0.18, 1.32, 0xeee8dc, px, 2.92, 248, { collide: false, material: plinthCurbMat });
    }
    for (let pz = 160; pz <= 240; pz += 16) {
      for (const sx of [-74, 74]) {
        m.makeBox(1.15, 2.85, 1.15, 0xd8cfc0, sx, 1.425, pz, { collide: false, material: plasterWallMat });
        m.makeBox(1.32, 0.18, 1.32, 0xeee8dc, sx, 2.92, pz, { collide: false, material: plinthCurbMat });
      }
    }

    m.makeBox(1.5, 5.4, 1.5, 0x9b8e78, -9.8, 2.7, 152, { collide: true, material: plasterWallMat });
    m.makeBox(1.5, 5.4, 1.5, 0x9b8e78, 9.8, 2.7, 152, { collide: true, material: plasterWallMat });
    addWallGroundDetail(-9.8, 152, 1.6, 1.6, 0.45);
    addWallGroundDetail(9.8, 152, 1.6, 1.6, 0.45);
    m.makeBox(21.2, 1.8, 1.2, 0x1d2d42, 0, 5.8, 152, { collide: false });
    m.addSign('S.S. +2 HIGH SCHOOL, CHANDIL', '20 CLASSROOMS • 9:00 AM - 3:00 PM', 0, 5.8, 151.3, 18.5, 2.2, Math.PI, '#162436');
    m.addSign('S.S. +2 HIGH SCHOOL, CHANDIL', 'DISCIPLINE • KNOWLEDGE • EXCELLENCE', 0, 5.8, 152.7, 18.5, 2.2, 0, '#162436');

    // 2. Covered Cultural Program Stage (West Playground X=-36..-12, Z=185.5..192.5, Y=1.05m)
    const stgX = -24;
    m.makeBox(24, 1.05, 7.0, 0xa89b84, stgX, 0.525, 189.0, { map: m.textures.concreteTex, collide: false });
    addWallGroundDetail(stgX, 189.0, 24.2, 7.2, 0.24);
    m.makeBox(2.8, 0.35, 3.2, 0x948c80, stgX - 13.4, 0.175, 189.0, { collide: false });
    m.makeBox(2.8, 0.70, 3.2, 0x948c80, stgX - 12.6, 0.35, 189.0, { collide: false });
    m.makeBox(2.8, 0.35, 3.2, 0x948c80, stgX + 13.4, 0.175, 189.0, { collide: false });
    m.makeBox(2.8, 0.70, 3.2, 0x948c80, stgX + 12.6, 0.35, 189.0, { collide: false });

    for (const sx of [stgX - 11.2, stgX + 11.2]) {
      for (const sz of [186.0, 192.0]) m.makeBox(0.45, 4.4, 0.45, 0xdfe4ea, sx, 3.2, sz, { collide: false });
      m.makeBox(1.1, 1.6, 0.85, 0x1c2026, sx, 1.85, 186.6, { collide: true });
    }
    m.makeBox(25.5, 0.32, 8.0, 0x223854, stgX, 5.55, 189.0, { collide: false });
    m.makeBox(1.1, 1.15, 0.75, 0x70492b, stgX, 1.62, 186.6, { collide: true });
    m.makeBox(0.06, 0.55, 0.06, 0x1a1c1f, stgX, 2.35, 186.6, { collide: false });
    m.addSign('S.S. +2 ASSEMBLY STAGE', 'VANDE MATARAM • CULTURAL PROGRAMS', stgX, 4.5, 185.3, 14.0, 1.6, Math.PI, '#182b44');

    m.makeBox(0.16, 11.0, 0.16, 0xe2e6eb, stgX - 14.5, 5.5, 185.5, { collide: true });
    m.makeBox(1.8, 0.34, 0.05, 0xff9933, stgX - 13.5, 10.65, 185.5, { collide: false });
    m.makeBox(1.8, 0.34, 0.05, 0xffffff, stgX - 13.5, 10.31, 185.5, { collide: false });
    m.makeBox(1.8, 0.34, 0.05, 0x138808, stgX - 13.5, 9.97, 185.5, { collide: false });

    // Garden Romance Corner Bench (Ch 3 Proposal around (28, 0, 170))
    m.makeBox(3.4, 0.5, 1.0, 0x6b4528, 28, 0.45, 172, { collide: true });
    m.makeBox(3.4, 0.85, 0.2, 0x6b4528, 28, 0.9, 172.4, { collide: false });

    // 3. Busy Living School Canteen Pavilion (West Courtyard X=-69..-42, Z=158..184)
    this.buildCanteenPavilion(floorMat);

    // 4. Furnished Executive Principal Office + "May I Come In, Sir?" Door Gate (East Courtyard)
    this.buildPrincipalOffice(floorMat);

    // 5. GRAND 2-FLOOR MAIN ACADEMIC BUILDING (10 Rooms Downstairs + 10 Rooms Upstairs)
    this.buildTwoFloorAcademicBlock(floorMat);

    // 6. Classroom Interiors, 60-Seat Desks, Uniform Students, Rotating Ceiling Fans, Assembly & NPCs
    this.buildClassroomsInterior();
    this.buildAssemblyCrowd();
    this.buildTeachersAndSpecialNPCs();
    this.buildCeilingFans();

    const intExclude = new Set([
      this.principalDoorPivot,
      this.fanBladesInst,
      this.fanHubInst,
      this.deskTopInst,
      this.deskFrameInst,
      this.benchInst,
      this.benchFrameInst,
      this.bagsMesh,
      ...(this.seatedMeshes || []),
      ...(this.assemblyMeshes || []),
      ...(this.canteenSteamPuffs || []),
      ...this.teachers.map((t) => t.rig.group),
      ...this.specialNPCs.map((s) => s.rig.group),
      ...this.stageAnchors.map((a) => a.rig.group),
      ...this.rooms.map((r) => r.boardMesh),
    ].filter(Boolean));
    mergeStaticSubtree(this.interiorGroup, intExclude);
    for (const dynObj of intExclude) {
      dynObj.traverse?.((d) => { d.userData.dynamicMatrix = true; });
    }
    freezeStaticMatrices(this.interiorGroup, intExclude);

    if (this._aoGeos?.length) {
      const mergedAO = mergeGeometries(this._aoGeos, false);
      for (const g of this._aoGeos) g.dispose();
      this._aoGeos.length = 0;
      if (mergedAO) {
        const aoMesh = new THREE.Mesh(mergedAO, aoBaseMat);
        aoMesh.receiveShadow = false;
        this.scene.add(aoMesh);
      }
    }

    m.zones.push({ id: 'school', name: 'S.S. +2 High School Courtyard', pos: new THREE.Vector3(0, 0, 174), radius: 16 });
    m.zones.push({ id: 'school_garden', name: 'S.S. +2 School Garden Bench', pos: new THREE.Vector3(28, 0, 170), radius: 6 });
    m.zones.push({ id: 'school_canteen', name: 'S.S. +2 School Canteen', pos: new THREE.Vector3(-56, 0, 170), radius: 12 });
    m.zones.push({ id: 'principal_office', name: 'Principal Office (S.S. +2)', pos: new THREE.Vector3(41, 0, 171), radius: 10 });
  }

  buildCanteenPavilion(floorMat) {
    const m = this.map;
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xd4dde6,
      normalMap: m.textures.steelNormalTex || null,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: m.textures.steelRoughnessTex || null,
      roughness: 0.92,
      metalness: 0.88,
      envMapIntensity: 1.45,
    });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x26313d, metalness: 0.64, roughness: 0.38 });
    const woodMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0xa67c54,
      map: m.textures.woodTex || null,
      normalMap: m.textures.woodNormalTex || null,
      roughnessMap: m.textures.woodRoughnessTex || null,
      roughness: 0.88,
      metalness: 0.04,
    }), 0.55, 0.55);
    const corrRoofMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0xa64628,
      map: m.textures.corrugatedTex || null,
      normalMap: m.textures.corrugatedNormalTex || null,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughnessMap: m.textures.corrugatedRoughnessTex || null,
      roughness: 0.9,
      metalness: 0.32,
    }), 0.40, 0.32);
    const brickDadoMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0xb67a64,
      map: m.textures.brickTex || null,
      normalMap: m.textures.brickNormalTex || null,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: m.textures.brickRoughnessTex || null,
      roughness: 1.0,
    }), 0.36, 0.42, 0.85);
    const sneezeGlassMat = new THREE.MeshStandardMaterial({
      color: 0xd6eefc,
      roughness: 0.06,
      metalness: 0.14,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.36,
    });

    const canPad = new THREE.Mesh(new THREE.PlaneGeometry(27, 26), floorMat);
    canPad.rotation.x = -Math.PI / 2;
    canPad.position.set(-55.5, 0.028, 171);
    canPad.receiveShadow = true;
    this.scene.add(canPad);

    // Pitched Corrugated Metal Pavilion Roof + Exposed Steel Trusses & I-Column Plinths
    m.makeBox(26.6, 0.24, 25.6, 0xa64628, -55.5, 4.38, 171, { collide: false, material: corrRoofMat, castShadow: true });
    m.makeBox(26.8, 0.26, 25.8, 0x26313d, -55.5, 4.18, 171, { collide: false, material: darkSteelMat });
    for (const tz of [159.5, 165.2, 171.0, 176.8, 182.5]) {
      m.makeBox(25.2, 0.16, 0.18, 0x26313d, -55.5, 4.02, tz, { collide: false, material: darkSteelMat });
    }
    for (const cx of [-68, -55.5, -43]) {
      for (const cz of [159, 183]) {
        m.makeBox(0.34, 4.2, 0.34, 0xdfe3e8, cx, 2.1, cz, { collide: true, material: darkSteelMat });
        m.makeBox(0.56, 0.42, 0.56, 0x6c665d, cx, 0.21, cz, { collide: false, material: this._plinthCurbMat });
      }
    }

    // Weathered Brick Dado + Plastered Concrete Canteen Back Wall + Ground AO + Clerestory Grill Windows
    m.makeBox(1.2, 3.6, 22, 0xd8cbb2, -68.2, 1.8, 171, { collide: true, material: this._plasterWallMat });
    m.makeBox(1.28, 1.15, 22.1, 0xc27b62, -68.2, 0.575, 171, { collide: false, material: brickDadoMat });
    this._addWallGroundDetail(-68.2, 171, 1.35, 22.3, 0.28);
    for (const wz of [163, 168.5, 174.0, 179.5]) {
      m.makeBox(0.24, 0.95, 2.6, 0x222a33, -67.55, 3.05, wz, { collide: false, material: darkSteelMat });
      m.makeBox(0.16, 0.78, 2.35, 0x284e6e, -67.52, 3.05, wz, { collide: false, material: sneezeGlassMat });
    }

    // Brushed Stainless-Steel Serving Counter + Lower Masonry Cladding + Overhead Sneeze Guard
    m.makeBox(1.5, 0.96, 16.0, 0x6f675d, -64.0, 0.48, 169, { collide: true, material: brickDadoMat });
    this._addWallGroundDetail(-64.0, 169, 1.65, 16.2, 0.20);
    m.makeBox(1.72, 0.08, 16.2, 0xd4dde6, -64.0, 1.00, 169, { collide: false, material: steelMat });
    m.makeBox(0.08, 0.08, 15.8, 0xd4dde6, -62.95, 0.94, 169, { collide: false, material: steelMat }); // tray rail bar
    // Sneeze-guard display glass cabinet over counter front
    m.makeBox(0.06, 0.72, 9.2, 0xd6eefc, -63.48, 1.40, 167.2, { collide: false, material: sneezeGlassMat });
    m.makeBox(0.55, 0.05, 9.2, 0xd4dde6, -63.75, 1.76, 167.2, { collide: false, material: steelMat });
    for (const pz of [162.7, 165.8, 168.8, 171.7]) {
      m.makeBox(0.06, 0.76, 0.06, 0xd4dde6, -63.48, 1.40, pz, { collide: false, material: steelMat });
    }
    m.addSign('S.S. +2 SCHOOL CANTEEN', 'SAMOSA ₹15 | MAGGI ₹35 | CHAI ₹10 | THALI ₹70', -63.2, 3.2, 169, 9.5, 1.4, Math.PI / 2, '#7d281e');

    // Kitchen Equipment: Glowing Samosa Kadhai, Brass Chai Samovar Kettle, Beverage Cooler & Stainless Serving Trays!
    m.makeBox(1.4, 0.9, 2.4, 0x454c54, -66.6, 0.45, 164, { collide: true, material: steelMat }); // Stove
    const kadhaiGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.28, 0.03),
      new THREE.Vector2(0.50, 0.16),
      new THREE.Vector2(0.58, 0.30),
    ], 16);
    const kadhai = new THREE.Mesh(kadhaiGeo, new THREE.MeshStandardMaterial({ color: 0x202327, roughness: 0.48, metalness: 0.65, side: THREE.DoubleSide }));
    kadhai.position.set(-66.6, 0.94, 164);
    const oilBath = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0xd98a1c, roughness: 0.15, metalness: 0.1 }));
    oilBath.position.set(-66.6, 1.13, 164);
    const flameMat = new THREE.MeshStandardMaterial({ color: 0xff9a2e, emissive: 0xff6200, emissiveIntensity: 1.75 });
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.06, 12), flameMat);
    glow.position.set(-66.6, 0.95, 164);
    this.interiorGroup.add(kadhai, oilBath, glow);

    // Brushed Stainless Chai Kettle Counter + Brass/Copper Samovar + Kulhads & Cutting Chai Glasses
    m.makeBox(1.25, 0.92, 2.4, 0xd4dde6, -66.6, 0.46, 173, { collide: true, material: steelMat });
    const kettleMat = new THREE.MeshStandardMaterial({ color: 0xc97b32, roughness: 0.24, metalness: 0.88 });
    const kettleGeo = new THREE.LatheGeometry([
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.24, 0.0),
      new THREE.Vector2(0.28, 0.24),
      new THREE.Vector2(0.20, 0.46),
      new THREE.Vector2(0.24, 0.52),
      new THREE.Vector2(0.04, 0.60),
    ], 16);
    const kettle = new THREE.Mesh(kettleGeo, kettleMat);
    kettle.position.set(-66.5, 0.92, 172.7);
    this.interiorGroup.add(kettle);
    // Textured Beverage Cooler Fridge (dark frame + glass door + glowing interior + shelves)
    m.makeBox(1.22, 2.22, 1.42, 0x1d2733, -66.8, 1.11, 178, { collide: true, material: darkSteelMat });
    m.makeBox(0.10, 1.62, 1.16, 0xcbe8f7, -66.16, 1.05, 178, { collide: false, material: sneezeGlassMat });
    m.makeBox(0.12, 0.34, 1.24, 0x145388, -66.16, 2.02, 178, { collide: false });
    m.addSign('COLD DRINKS', 'CHILLED SODA • LASSI', -66.08, 2.02, 178, 1.18, 0.28, Math.PI / 2, '#0f3d6e', '#fef08a');

    // 5 Elevated Brushed Stainless-Steel Gastronorm Counter Trays with Steaming Samosas, Chutney, Jalebi & Cutting Chai Glasses!
    const trayLipGeo = new THREE.BoxGeometry(0.84, 0.10, 1.24);
    const samosaMat = new THREE.MeshStandardMaterial({ color: 0xd98f2b, roughness: 0.58, metalness: 0.04 });
    const samosaGeo = new THREE.ConeGeometry(0.115, 0.17, 4);
    const chutneyMat = new THREE.MeshStandardMaterial({ color: 0x2e8238, roughness: 0.35 });
    const tamarindMat = new THREE.MeshStandardMaterial({ color: 0x7a1e16, roughness: 0.32 });
    const jalebiMat = new THREE.MeshStandardMaterial({ color: 0xf27b13, emissive: 0x3b1800, emissiveIntensity: 0.18, roughness: 0.28 });
    const kulhadMat = new THREE.MeshStandardMaterial({ color: 0xb66039, roughness: 0.88 });
    const teaGlassMat = new THREE.MeshStandardMaterial({ color: 0xc27a3c, roughness: 0.18, metalness: 0.1 });

    // Brushed Stainless Display Riser + Warm Underglow Hood Strip illuminating the food trays
    m.makeBox(0.92, 0.08, 7.2, 0xd4dde6, -63.84, 1.08, 166.5, { collide: false, material: steelMat });
    const cabinetLed = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.04, 7.0),
      new THREE.MeshStandardMaterial({ color: 0xfff4d4, emissive: 0xffd278, emissiveIntensity: 1.65 })
    );
    cabinetLed.position.set(-63.75, 1.72, 166.5);
    this.interiorGroup.add(cabinetLed);

    for (let ti = 0; ti < 5; ti++) {
      const tz = 163.5 + ti * 1.44;
      const pan = new THREE.Mesh(trayLipGeo, steelMat);
      pan.position.set(-63.84, 1.15, tz);
      this.interiorGroup.add(pan);
      if (ti < 2) {
        for (let sx = -1; sx <= 1; sx += 2) {
          for (let sz = -0.38; sz <= 0.40; sz += 0.25) {
            const sam = new THREE.Mesh(samosaGeo, samosaMat);
            sam.position.set(-63.84 + sx * 0.16, 1.26, tz + sz);
            sam.rotation.y = (sx + sz) * 0.6;
            this.interiorGroup.add(sam);
          }
        }
      } else if (ti === 2) {
        for (const [bx, bz, cMat] of [[-0.14, -0.25, chutneyMat], [0.14, -0.25, tamarindMat], [0, 0.22, jalebiMat]]) {
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.09, 12), steelMat);
          bowl.position.set(-63.84 + bx, 1.23, tz + bz);
          const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12), cMat);
          fill.position.set(-63.84 + bx, 1.26, tz + bz);
          this.interiorGroup.add(bowl, fill);
        }
      } else {
        for (let k = 0; k < 6; k++) {
          const gx = -64.04 + (k % 2) * 0.36;
          const gz = tz - 0.34 + Math.floor(k / 2) * 0.34;
          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.072, 0.050, 0.15, 10),
            k % 2 === 0 ? kulhadMat : teaGlassMat
          );
          cup.position.set(gx, 1.26, gz);
          this.interiorGroup.add(cup);
        }
      }
    }

    // Soft Animated Steam Wisps rising from Kadhai, Chai Samovar & Hot Samosa/Chai Counter Trays
    const steamMat = new THREE.MeshStandardMaterial({
      color: 0xf4f7fa,
      roughness: 0.9,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const steamGeo = new THREE.SphereGeometry(0.14, 7, 6);
    for (const [sx, sy, sz] of [
      [-66.6, 1.32, 164.0],
      [-66.5, 1.56, 172.7],
      [-63.82, 1.32, 163.5],
      [-63.82, 1.32, 164.9],
      [-63.82, 1.32, 168.4],
    ]) {
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(steamGeo, steamMat);
        puff.position.set(sx, sy + p * 0.28, sz);
        this.interiorGroup.add(puff);
        this.canteenSteamPuffs.push({ mesh: puff, bx: sx, by: sy, bz: sz, phase: p * 2.1 + sz });
      }
    }

    // Overhead Enamel Pendant Lights & Linear Kitchen Tube Lighting in Canteen
    const canteenShadeMat = new THREE.MeshStandardMaterial({ color: 0x1e384e, roughness: 0.36, metalness: 0.55, side: THREE.DoubleSide });
    const warmBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff2d2, emissive: 0xffc66e, emissiveIntensity: 1.55 });
    for (const [lx, lz] of [[-63.6, 164], [-63.6, 169], [-63.6, 174], [-56, 166], [-48.5, 166], [-56, 176], [-48.5, 176]]) {
      m.makeBox(0.03, 0.72, 0.03, 0x1c2128, lx, 3.68, lz, { collide: false });
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.20, 12, 1, true), canteenShadeMat);
      shade.position.set(lx, 3.30, lz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), warmBulbMat);
      bulb.position.set(lx, 3.24, lz);
      this.interiorGroup.add(shade, bulb);
    }
    this.fanCenters.push([-56, 4.02, 166.5], [-56, 4.02, 175.5], [-48.5, 4.02, 171]);

    // Detailed Wooden Canteen Tables with Steel Legs, Stainless Thali Plates & Kulhad Chai Cups
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const tx = -56 + c * 7.5;
        const tz = 163 + r * 7.2;
        m.makeBox(2.8, 0.08, 1.5, 0x8a5b36, tx, 0.76, tz, { collide: false, material: woodMat });
        m.addCollider(tx, tz, 2.8, 1.5, 0, 0.82, 'canteen_table');
        for (const lx of [-1.22, 1.22]) {
          m.makeBox(0.08, 0.74, 1.22, 0x26313d, tx + lx, 0.37, tz, { collide: false, material: darkSteelMat });
        }
        m.makeBox(2.6, 0.06, 0.44, 0x6b4528, tx, 0.43, tz - 1.15, { collide: false, material: woodMat });
        m.makeBox(2.6, 0.06, 0.44, 0x6b4528, tx, 0.43, tz + 1.15, { collide: false, material: woodMat });
        for (const lx of [-1.05, 1.05]) {
          m.makeBox(0.07, 0.40, 0.36, 0x26313d, tx + lx, 0.20, tz - 1.15, { collide: false, material: darkSteelMat });
          m.makeBox(0.07, 0.40, 0.36, 0x26313d, tx + lx, 0.20, tz + 1.15, { collide: false, material: darkSteelMat });
        }
        // Stainless-steel thali plates + kulhad cups on tables
        for (const px of [-0.62, 0.62]) {
          const thali = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.20, 0.025, 14), steelMat);
          thali.position.set(tx + px, 0.815, tz);
          const teaCup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.11, 10), kulhadMat);
          teaCup.position.set(tx + px + 0.28, 0.86, tz + 0.16);
          this.interiorGroup.add(thali, teaCup);
        }
        this.canteenBenchSpots.push({ x: tx, y: 0.44, z: tz + 1.15, yaw: Math.PI });
      }
    }

    // 8 Seated Eating Students on opposite canteen benches (InstancedMesh = 1 draw call!)
    const eatPositions = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const tx = -56 + c * 7.5;
        const tz = 163 + r * 7.2;
        eatPositions.push({ x: tx - 0.5, z: tz - 1.15, col: 0x8cc2eb });
        if ((r + c) % 2 === 0) eatPositions.push({ x: tx + 0.5, z: tz - 1.15, col: 0xd9ecff });
      }
    }
    const ec = eatPositions.length;
    const hGeos = getSchoolHumanGeos();
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.50, metalness: 0.04 });
    const eShirt = new THREE.InstancedMesh(hGeos.seatedShirtGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), ec);
    const eHead = new THREE.InstancedMesh(hGeos.headGeo, new THREE.MeshStandardMaterial({ color: 0xc9936c, map: getSchoolFaceTex(), roughness: 0.62 }), ec);
    const eHair = new THREE.InstancedMesh(hGeos.boyHairGeo, hairMat, ec);
    const d = new THREE.Object3D();
    for (let i = 0; i < ec; i++) {
      d.position.set(eatPositions[i].x, 0.68, eatPositions[i].z);
      d.updateMatrix();
      eShirt.setMatrixAt(i, d.matrix);
      eShirt.setColorAt(i, new THREE.Color(eatPositions[i].col));
      d.position.set(eatPositions[i].x, 1.05, eatPositions[i].z);
      d.updateMatrix();
      eHead.setMatrixAt(i, d.matrix);
      eHair.setMatrixAt(i, d.matrix);
    }
    eShirt.receiveShadow = true;
    eHead.receiveShadow = true;
    eHair.receiveShadow = true;
    this.interiorGroup.add(eShirt, eHead, eHair);
  }

  buildPrincipalOffice(floorMat) {
    const m = this.map;
    const prinPad = new THREE.Mesh(new THREE.PlaneGeometry(25, 24), floorMat);
    prinPad.rotation.x = -Math.PI / 2;
    prinPad.position.set(55.5, 0.028, 171);
    prinPad.receiveShadow = true;
    this.scene.add(prinPad);

    m.makeBox(24, 4.4, 0.5, 0xdcd0b8, 56, 2.2, 159.5, { collide: true, material: this._plasterWallMat });
    m.makeBox(24, 4.4, 0.5, 0xdcd0b8, 56, 2.2, 182.5, { collide: true, material: this._plasterWallMat });
    m.makeBox(0.5, 4.4, 23, 0xdcd0b8, 67.8, 2.2, 171, { collide: true, material: this._plasterWallMat });
    m.makeBox(0.5, 4.4, 9.7, 0xdcd0b8, 44.2, 2.2, 164.35, { collide: true, material: this._plasterWallMat });
    m.makeBox(0.5, 4.4, 9.7, 0xdcd0b8, 44.2, 2.2, 177.65, { collide: true, material: this._plasterWallMat });
    m.makeBox(0.5, 1.4, 3.6, 0xdcd0b8, 44.2, 3.7, 171, { collide: false, material: this._plasterWallMat });
    m.makeBox(25.2, 0.5, 24.4, 0x38495c, 56, 4.65, 171, { collide: false });
    for (const [wx, wz, ww, wd] of [[56, 159.5, 24, 0.5], [56, 182.5, 24, 0.5], [67.8, 171, 0.5, 23], [44.2, 164.35, 0.5, 9.7], [44.2, 177.65, 0.5, 9.7]]) {
      this._addWallGroundDetail(wx, wz, ww, wd, 0.28);
    }
    m.addSign('PRINCIPAL OFFICE', 'KNOCK & ASK: "MAY I COME IN, SIR?"', 43.8, 3.8, 171, 8.6, 1.45, -Math.PI / 2, '#1b2d42');

    // Swinging Wood/Glass Principal Door + Lock Collider (Unlocks cleanly ONLY after "May I come in, Sir?"!)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(44.2, 0, 169.2);
    const doorPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 2.8, 3.55),
      new THREE.MeshStandardMaterial({ color: 0x613a1f, roughness: 0.52 })
    );
    doorPanel.position.set(0, 1.4, 1.78);
    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 1.2, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x203547, roughness: 0.1, metalness: 0.35 })
    );
    doorGlass.position.set(0, 1.85, 1.78);
    doorPivot.add(doorPanel, doorGlass);
    this.interiorGroup.add(doorPivot);
    this.principalDoorPivot = doorPivot;

    m.addCollider(44.2, 171.0, 0.8, 3.8, 0, 4.2, 'principal_door_lock');
    this.principalDoorCollider = m.colliders[m.colliders.length - 1];

    // Exterior Peon Bench beside door
    m.makeBox(1.4, 0.5, 2.4, 0x5c3c22, 42.6, 0.25, 167.2, { collide: true });

    // Rich Executive Principal Office Furnishing
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshStandardMaterial({ color: 0x781e24, roughness: 0.85 }));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(56, 0.035, 171);
    this.interiorGroup.add(carpet);

    m.makeBox(2.2, 0.85, 4.6, 0x4f2c17, 59.5, 0.425, 171, { collide: true }); // U-desk main
    m.makeBox(1.4, 0.85, 1.8, 0x4f2c17, 61.5, 0.425, 173.4, { collide: true }); // Return wing
    m.makeBox(0.12, 0.48, 0.82, 0x161a1f, 59.2, 1.12, 170.2, { collide: false }); // Computer Monitor
    m.makeBox(0.45, 0.18, 0.65, 0xe8e2d6, 59.4, 0.94, 171.8, { collide: false }); // File stack
    m.makeBox(0.05, 0.45, 0.05, 0xd9b24c, 59.0, 1.08, 172.8, { collide: false }); // Desk Flag pole
    m.makeBox(0.24, 0.16, 0.02, 0xff9933, 59.12, 1.24, 172.8, { collide: false });
    m.makeBox(0.24, 0.16, 0.02, 0x138808, 59.12, 1.08, 172.8, { collide: false });

    // Executive Leather Chair, 2 Front Visitor Chairs & 3-Seater Sofa along South Wall
    m.makeBox(0.85, 1.25, 0.85, 0x1b1e23, 61.8, 0.625, 171, { collide: false });
    m.makeBox(0.75, 0.55, 0.75, 0x2a2420, 56.5, 0.275, 169.6, { collide: false });
    m.makeBox(0.75, 0.55, 0.75, 0x2a2420, 56.5, 0.275, 172.4, { collide: false });
    m.makeBox(5.2, 0.85, 1.6, 0x452b1e, 56, 0.425, 180.5, { collide: true }); // Visitor Sofa
    m.makeBox(2.4, 0.48, 1.1, 0x5c3c22, 56, 0.24, 178.4, { collide: false }); // Coffee Table

    // Wall Bookshelf, Trophy Cabinet (Gold Trophies!), Framed Portraits & AC Unit
    m.makeBox(1.1, 2.8, 5.2, 0x3b2214, 66.8, 1.4, 171, { collide: true });
    for (const tz of [169.4, 171.0, 172.6]) {
      m.makeBox(0.32, 0.48, 0.32, 0xe8b838, 66.6, 2.95, tz, { collide: false }); // Gold trophies
    }
    m.addSign('S.S. +2 MERIT ROLL', 'ESTD. 1962 • BOARD TOPPERS', 56, 2.5, 160.1, 4.6, 1.8, 0, '#2a3846');
    m.makeBox(0.3, 0.55, 2.2, 0xe8ecf0, 67.3, 3.4, 175.5, { collide: false }); // Split AC
    const pPot = 0x7c4529;
    for (const [px, pz] of [[46.5, 161.5], [46.5, 180.5]]) {
      m.makeBox(0.7, 0.7, 0.7, pPot, px, 0.35, pz, { collide: false });
      m.makeBox(0.95, 1.2, 0.95, 0x265929, px, 1.25, pz, { collide: false });
    }
    this.fanCenters.push([56, 4.25, 171]);
  }

  buildTwoFloorAcademicBlock(floorMat) {
    const m = this.map;
    const gf = new THREE.Mesh(new THREE.PlaneGeometry(140, 38), floorMat);
    gf.rotation.x = -Math.PI / 2;
    gf.position.set(0, 0.04, 213.5);
    gf.receiveShadow = true;
    this.scene.add(gf);

    const makeSlab = (x0, x1, z0, z1, yTop, h = 0.28) => {
      m.makeBox(x1 - x0, h, z1 - z0, 0xc7c2b8, (x0 + x1) / 2, yTop - h / 2, (z0 + z1) / 2, { map: m.textures.concreteTex, collide: false });
    };
    makeSlab(-70, -4.8, 195, 232, 4.65);
    makeSlab(4.8, 70, 195, 232, 4.65);
    makeSlab(-4.8, 4.8, 213, 232, 4.65);

    makeSlab(-71, 71, 194, 233, 9.25, 0.4);
    m.rooftops.push({ minX: -71, maxX: 71, minZ: 194, maxZ: 233, topY: 9.25 });

    const stairSteps = 18;
    for (let i = 0; i < stairSteps; i++) {
      const sz = 199.4 + i * (13.6 / stairSteps);
      const sy = 0.25 + i * (4.4 / stairSteps);
      m.makeBox(9.0, 0.26, 0.9, 0xa8a39a, 0, sy, sz, { collide: false });
    }
    m.makeBox(0.24, 5.2, 13.0, 0x3b4046, -4.75, 2.7, 205.5, { collide: true });
    m.makeBox(0.24, 5.2, 13.0, 0x3b4046, 4.75, 2.7, 205.5, { collide: true });

    // Weathered Plastered Concrete Outer Walls + Moulded Horizontal String-Courses & Ground Base Skirting
    m.makeBox(62, 9.2, 0.45, 0xd8cbb4, -39, 4.6, 195, { collide: true, material: this._plasterWallMat });
    m.makeBox(62, 9.2, 0.45, 0xd8cbb4, 39, 4.6, 195, { collide: true, material: this._plasterWallMat });
    m.makeBox(16, 4.6, 0.45, 0xd8cbb4, 0, 6.9, 195, { collide: true, material: this._plasterWallMat });
    m.addSign('ACADEMIC BLOCK • 2 FLOORS', 'CLASSES 1-10 (GROUND) • 11-12 SCI / ARTS / COM (UPSTAIRS)', 0, 8.2, 194.6, 15.5, 1.8, Math.PI, '#1d2b3a');

    m.makeBox(140, 9.2, 0.45, 0xd8cbb4, 0, 4.6, 232, { collide: true, material: this._plasterWallMat });
    m.makeBox(0.45, 9.2, 37, 0xd8cbb4, -70, 4.6, 213.5, { collide: true, material: this._plasterWallMat });
    m.makeBox(0.45, 9.2, 37, 0xd8cbb4, 70, 4.6, 213.5, { collide: true, material: this._plasterWallMat });

    for (const [wx, wz, ww, wd] of [[-39, 195, 62, 0.48], [39, 195, 62, 0.48], [0, 232, 140, 0.48], [-70, 213.5, 0.48, 37], [70, 213.5, 0.48, 37]]) {
      this._addWallGroundDetail(wx, wz, ww, wd, 0.38);
      m.makeBox(ww + 0.32, 0.22, wd + 0.36, 0x90877a, wx, 4.62, wz, { collide: false, material: this._plinthCurbMat });
      m.makeBox(ww + 0.40, 0.28, wd + 0.44, 0x867e72, wx, 9.36, wz, { collide: false, material: this._plinthCurbMat });
    }
    // Overhanging Porch Chajja Canopy above Academic Entryway
    m.makeBox(16.6, 0.26, 3.2, 0x7c756b, 0, 4.55, 193.4, { collide: false, material: this._plinthCurbMat });
    for (const px of [-7.2, 7.2]) {
      m.makeBox(0.46, 4.5, 0.46, 0xd8ccb8, px, 2.25, 192.1, { collide: true, material: this._plasterWallMat });
      this._addWallGroundDetail(px, 192.1, 0.54, 0.54, 0.30);
    }

    // Recessed Architectural Window Frames + Reflective Physical Glass + Parallax Interior Depth Mapping (Instanced!)
    const winPlacements = [];
    for (const fy of [2.42, 7.02]) {
      for (const wx of [-62, -52, -42, -32, -22, 22, 32, 42, 52, 62]) {
        if (fy < 4.0 && wx > -38 && wx < -10) continue; // Keep clear of Assembly Stage canopy behind Stage
        winPlacements.push({ x: wx, y: fy, z: 194.74, ry: 0 });
      }
      for (const wx of [-62, -52, -42, -32, -22, 22, 32, 42, 52, 62]) {
        winPlacements.push({ x: wx, y: fy, z: 232.26, ry: Math.PI });
      }
      if (fy > 5.0) {
        winPlacements.push({ x: -4.2, y: fy, z: 194.74, ry: 0 }, { x: 4.2, y: fy, z: 194.74, ry: 0 });
      }
      for (const wz of [200.5, 209.5, 218.5, 226.5]) {
        winPlacements.push({ x: -70.26, y: fy, z: wz, ry: Math.PI / 2 });
        winPlacements.push({ x: 70.26, y: fy, z: wz, ry: -Math.PI / 2 });
      }
    }
    for (const px of [49.0, 56.0, 63.0]) winPlacements.push({ x: px, y: 2.38, z: 159.22, ry: 0 });
    for (const pz of [164.5, 177.5]) winPlacements.push({ x: 43.92, y: 2.38, z: pz, ry: Math.PI / 2 });

    const wc = winPlacements.length;
    const chajjaGeo = mergeGeometries([
      new THREE.BoxGeometry(3.55, 0.14, 0.48).translate(0, 1.05, -0.14), // Overhanging concrete sunshade chajja
      new THREE.BoxGeometry(3.45, 0.12, 0.34).translate(0, -1.02, -0.08), // Bottom drip sill
      new THREE.BoxGeometry(0.18, 2.02, 0.22).translate(-1.62, 0, -0.04), // Left plaster jamb
      new THREE.BoxGeometry(0.18, 2.02, 0.22).translate(1.62, 0, -0.04),  // Right plaster jamb
    ], false);
    const mullionGeo = mergeGeometries([
      new THREE.BoxGeometry(3.12, 0.06, 0.08).translate(0, 0.94, 0.02),
      new THREE.BoxGeometry(3.12, 0.06, 0.08).translate(0, -0.94, 0.02),
      new THREE.BoxGeometry(0.06, 1.88, 0.08).translate(0, 0, 0.02),
      new THREE.BoxGeometry(0.06, 1.88, 0.08).translate(-1.53, 0, 0.02),
      new THREE.BoxGeometry(0.06, 1.88, 0.08).translate(1.53, 0, 0.02),
      new THREE.BoxGeometry(3.08, 0.045, 0.04).translate(0, 0.32, 0.01),
      new THREE.BoxGeometry(3.08, 0.045, 0.04).translate(0, -0.32, 0.01),
    ], false);
    const winGlassMat = new THREE.MeshStandardMaterial({
      color: 0x162b3d,
      roughness: 0.05,
      metalness: 0.28,
      envMapIntensity: 2.2,
    });
    winGlassMat.customProgramCacheKey = () => 'school-win-emissive';
    winGlassMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vClassWinPos;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 wpWin = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wpWin = instanceMatrix * wpWin;
          #endif
          vClassWinPos = (modelMatrix * wpWin).xyz;`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vClassWinPos;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          {
            vec3 rDir = normalize(vClassWinPos - cameraPosition);
            vec3 cell = vec3(8.0, 4.6, 8.0);
            vec3 rel = mod(vClassWinPos + vec3(400.0), cell) / cell;
            vec3 sD = vec3(rDir.x >= 0.0 ? 1.0 : -1.0, rDir.y >= 0.0 ? 1.0 : -1.0, rDir.z >= 0.0 ? 1.0 : -1.0);
            vec3 bDist = max(((sD * 0.5 + 0.5) - rel) * cell / (rDir + sD * 0.0005), vec3(0.001));
            float tH = min(bDist.x, min(bDist.y, bDist.z));
            vec3 hP = fract((vClassWinPos + rDir * min(tH, 10.0) + vec3(400.0)) / cell);
            vec3 interior = vec3(0.07, 0.11, 0.15);
            if (bDist.y <= bDist.x && bDist.y <= bDist.z && rDir.y > 0.0) {
              float tube = smoothstep(0.10, 0.02, abs(fract(hP.x * 2.0) - 0.5)) * smoothstep(0.42, 0.18, abs(hP.z - 0.5));
              interior = mix(vec3(0.20, 0.24, 0.28), vec3(1.0, 0.95, 0.84) * 1.18, tube);
            } else if (bDist.y <= bDist.x && bDist.y <= bDist.z) {
              interior = vec3(0.12, 0.09, 0.07);
            } else {
              float boardBand = smoothstep(0.18, 0.04, abs(hP.y - 0.55)) * smoothstep(0.32, 0.18, abs(hP.x - 0.5));
              interior = mix(vec3(0.16, 0.20, 0.24) * (0.65 + 0.35 * hP.y), vec3(0.08, 0.24, 0.14), boardBand * 0.7);
            }
            totalEmissiveRadiance += interior * 0.52;
          }`
        );
    };
    const chajjaInst = new THREE.InstancedMesh(chajjaGeo, this._plinthCurbMat, wc);
    const mullionInst = new THREE.InstancedMesh(mullionGeo, new THREE.MeshStandardMaterial({ color: 0x242c36, metalness: 0.58, roughness: 0.36 }), wc);
    const glassInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.08, 1.88, 0.03), winGlassMat, wc);
    const wd = new THREE.Object3D();
    for (let i = 0; i < wc; i++) {
      const wp = winPlacements[i];
      wd.position.set(wp.x, wp.y, wp.z);
      wd.rotation.set(0, wp.ry, 0);
      wd.updateMatrix();
      chajjaInst.setMatrixAt(i, wd.matrix);
      mullionInst.setMatrixAt(i, wd.matrix);
      glassInst.setMatrixAt(i, wd.matrix);
    }
    this.scene.add(chajjaInst, mullionInst, glassInst);

    for (const floorY of [0.05, 4.65]) {
      const wallH = 4.35;
      const wallCY = floorY + wallH / 2;
      for (const px of [-38, -8, 8, 38]) {
        m.makeBox(0.32, wallH, 14.5, 0xe4dccb, px, wallCY, 202.25, { collide: true });
      }
      for (const px of [-45.3, -22.6, 0, 22.6, 45.3]) {
        m.makeBox(0.32, wallH, 15.5, 0xe4dccb, px, wallCY, 224.25, { collide: true });
      }
    }

    for (const r of ROOM_DEFS) {
      const floorY = r.floor === 0 ? 0.05 : 4.65;
      const cx = (r.x0 + r.x1) / 2;
      const hallZ = r.row === 'N' ? r.z1 : r.z0;
      const halfLeft = (cx - 1.5) - r.x0;
      const halfRight = r.x1 - (cx + 1.5);

      m.makeBox(halfLeft, 4.35, 0.28, 0xe8e1d3, r.x0 + halfLeft / 2, floorY + 2.18, hallZ, { collide: true });
      m.makeBox(halfRight, 4.35, 0.28, 0xe8e1d3, cx + 1.5 + halfRight / 2, floorY + 2.18, hallZ, { collide: true });
      m.makeBox(3.0, 1.5, 0.28, 0xe8e1d3, cx, floorY + 3.6, hallZ, { collide: false });

      const signFaceZ = r.row === 'N' ? hallZ + 0.22 : hallZ - 0.22;
      const signRot = r.row === 'N' ? 0 : Math.PI;
      m.addSign(r.title.toUpperCase(), `${r.stream} • 60 SEATS`, cx, floorY + 3.35, signFaceZ, 4.2, 0.85, signRot, '#1e3044');
      this.fanCenters.push([cx, floorY + 4.1, (r.z0 + r.z1) / 2]);
    }

    const hallLampMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffefc2, emissiveIntensity: 1.05 });
    const lampGeos = [];
    for (const fy of [4.35, 8.95]) {
      for (let lx = -60; lx <= 60; lx += 15) {
        const g = new THREE.BoxGeometry(2.4, 0.08, 0.65);
        g.translate(lx, fy, 213.0);
        lampGeos.push(g);
      }
      // Two Overhead Tube-Light Fixtures inside every classroom
      for (const r of ROOM_DEFS.filter((rm) => (rm.floor === 0 ? 4.35 : 8.95) === fy)) {
        const rcx = (r.x0 + r.x1) / 2;
        const rcz = (r.z0 + r.z1) / 2;
        for (const ox of [-2.8, 2.8]) {
          const g = new THREE.BoxGeometry(1.4, 0.06, 0.14);
          g.translate(rcx + ox, fy - 0.18, rcz);
          lampGeos.push(g);
        }
      }
    }
    if (lampGeos.length) {
      const mergedLamps = mergeGeometries(lampGeos, false);
      for (const g of lampGeos) g.dispose();
      if (mergedLamps) {
        const lm = new THREE.Mesh(mergedLamps, hallLampMat);
        lm.receiveShadow = false;
        this.interiorGroup.add(lm);
      }
    }
  }

  buildClassroomsInterior() {
    const deskPositions = [];
    const bagPositions = [];
    const seatStudentTransforms = [];

    for (let idx = 0; idx < ROOM_DEFS.length; idx++) {
      const r = ROOM_DEFS[idx];
      const floorY = r.floor === 0 ? 0.05 : 4.65;
      const cx = (r.x0 + r.x1) / 2;
      const faceDir = r.row === 'N' ? -1 : 1;
      const boardZ = r.row === 'N' ? r.z0 + 0.35 : r.z1 - 0.35;
      const boardRotY = r.row === 'N' ? 0 : Math.PI;

      const concept = getConceptForRoom(r, 1);
      const slotIdx = this.rooms.length;
      const slot = paintChalkboardSlot(slotIdx, concept, r.title, 1);
      const rawBoardGeo = new THREE.PlaneGeometry(5.2, 1.85);
      const uvAttr = rawBoardGeo.attributes.uv;
      if (uvAttr) {
        const du = slot.u1 - slot.u0;
        const dv = slot.v1 - slot.v0;
        for (let ui = 0; ui < uvAttr.count; ui++) {
          uvAttr.setXY(ui, slot.u0 + uvAttr.getX(ui) * du, slot.v0 + uvAttr.getY(ui) * dv);
        }
        uvAttr.needsUpdate = true;
      }
      const boardMesh = new THREE.Mesh(rawBoardGeo, slot.mat);
      boardMesh.position.set(cx, floorY + 2.05, boardZ);
      boardMesh.rotation.y = boardRotY;
      this.scene.add(boardMesh);

      const tDeskZ = boardZ - faceDir * 2.1;
      this.map.makeBox(2.0, 0.8, 1.0, 0x6b4528, cx + 2.6, floorY + 0.4, tDeskZ, { collide: true });

      const cols = 6;
      const rows = 5;
      const spanX = (r.x1 - r.x0) - 4.4;
      const stepX = spanX / (cols - 1);
      const startX = r.x0 + 2.2;
      const startZ = boardZ - faceDir * 4.4;
      const uniform = UNIFORM_STYLES[r.uniform];

      let seatedInRoom = 0;
      for (let row = 0; row < rows; row++) {
        const dz = startZ - faceDir * row * 1.68;
        for (let col = 0; col < cols; col++) {
          const dx = startX + col * stepX;
          deskPositions.push({ x: dx, y: floorY, z: dz, rotY: boardRotY });

          const isOpenAisle = row === 0 && (col === 2 || col === 3);
          for (const seatOff of [-0.46, 0.46]) {
            if (isOpenAisle && seatOff > 0) {
              this.emptySeatSpots.push({
                roomId: r.id,
                roomTitle: r.title,
                x: dx + seatOff,
                y: floorY + 0.46,
                z: dz - faceDir * 0.44,
                yaw: r.row === 'N' ? Math.PI : 0,
              });
            } else if (seatedInRoom < 58) {
              seatedInRoom++;
              seatStudentTransforms.push({
                x: dx + seatOff,
                y: floorY,
                z: dz - faceDir * 0.44,
                yaw: r.row === 'N' ? Math.PI : 0,
                shirt: uniform.shirt,
                pant: uniform.pant,
              });
              bagPositions.push({
                x: dx + seatOff * 0.72,
                y: floorY + 0.85,
                z: dz,
                color: [0x264b7a, 0x8f2828, 0x2a613c, 0x3b3f47][(row + col + idx) % 4],
              });
            }
          }
        }
      }

      this.rooms.push({
        ...r,
        cx,
        floorY,
        boardZ,
        teacherSpot: new THREE.Vector3(cx - 0.6, floorY, tDeskZ),
        teacherYaw: boardRotY,
        boardMesh,
        concept,
      });
    }

    // Detailed Sheesham/Teak Wooden Student Desks & Slatted Backrest Benches with Steel Frames (4 Clean Instanced Calls!)
    const deskWoodGeo = mergeGeometries([
      new THREE.BoxGeometry(1.78, 0.06, 0.56).translate(0, 0.76, 0),
      new THREE.BoxGeometry(1.66, 0.04, 0.40).translate(0, 0.57, 0.02),
      new THREE.BoxGeometry(1.70, 0.24, 0.04).translate(0, 0.62, -0.22),
    ], false);
    const deskSteelGeo = mergeGeometries([
      new THREE.BoxGeometry(0.055, 0.74, 0.055).translate(-0.82, 0.37, -0.22),
      new THREE.BoxGeometry(0.055, 0.74, 0.055).translate(0.82, 0.37, -0.22),
      new THREE.BoxGeometry(0.055, 0.74, 0.055).translate(-0.82, 0.37, 0.22),
      new THREE.BoxGeometry(0.055, 0.74, 0.055).translate(0.82, 0.37, 0.22),
      new THREE.BoxGeometry(0.045, 0.045, 0.44).translate(-0.82, 0.14, 0),
      new THREE.BoxGeometry(0.045, 0.045, 0.44).translate(0.82, 0.14, 0),
    ], false);
    const benchWoodGeo = mergeGeometries([
      new THREE.BoxGeometry(1.74, 0.055, 0.36).translate(0, 0.44, 0),
      new THREE.BoxGeometry(1.74, 0.16, 0.045).translate(0, 0.74, 0.17),
    ], false);
    const benchSteelGeo = mergeGeometries([
      new THREE.BoxGeometry(0.045, 0.44, 0.045).translate(-0.78, 0.22, -0.13),
      new THREE.BoxGeometry(0.045, 0.44, 0.045).translate(0.78, 0.22, -0.13),
      new THREE.BoxGeometry(0.045, 0.80, 0.045).translate(-0.78, 0.40, 0.14),
      new THREE.BoxGeometry(0.045, 0.80, 0.045).translate(0.78, 0.40, 0.14),
    ], false);

    const woodDeskMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0xc29264,
      map: this.map.textures.woodTex || null,
      normalMap: this.map.textures.woodNormalTex || null,
      roughnessMap: this.map.textures.woodRoughnessTex || null,
      roughness: 0.88,
      metalness: 0.04,
    }), 0.85, 0.85);
    const woodBenchMat = applyWorldBoxUVs(new THREE.MeshStandardMaterial({
      color: 0xa6784c,
      map: this.map.textures.woodTex || null,
      normalMap: this.map.textures.woodNormalTex || null,
      roughnessMap: this.map.textures.woodRoughnessTex || null,
      roughness: 0.90,
      metalness: 0.04,
    }), 0.85, 0.85);
    const frameSteelMat = new THREE.MeshStandardMaterial({ color: 0x242a32, roughness: 0.42, metalness: 0.62 });

    const deskTopInst = new THREE.InstancedMesh(deskWoodGeo, woodDeskMat, deskPositions.length);
    const deskFrameInst = new THREE.InstancedMesh(deskSteelGeo, frameSteelMat, deskPositions.length);
    const benchInst = new THREE.InstancedMesh(benchWoodGeo, woodBenchMat, deskPositions.length);
    const benchFrameInst = new THREE.InstancedMesh(benchSteelGeo, frameSteelMat, deskPositions.length);

    const d = new THREE.Object3D();
    for (let i = 0; i < deskPositions.length; i++) {
      const p = deskPositions[i];
      d.position.set(p.x, p.y, p.z);
      d.rotation.set(0, p.rotY, 0);
      d.updateMatrix();
      deskTopInst.setMatrixAt(i, d.matrix);
      deskFrameInst.setMatrixAt(i, d.matrix);

      const benchBack = p.rotY === 0 ? 0.46 : -0.46;
      d.position.set(p.x, p.y, p.z + benchBack);
      d.updateMatrix();
      benchInst.setMatrixAt(i, d.matrix);
      benchFrameInst.setMatrixAt(i, d.matrix);
    }
    deskTopInst.receiveShadow = true;
    deskFrameInst.receiveShadow = true;
    benchInst.receiveShadow = true;
    benchFrameInst.receiveShadow = true;
    this.deskTopInst = deskTopInst;
    this.deskFrameInst = deskFrameInst;
    this.benchInst = benchInst;
    this.benchFrameInst = benchFrameInst;
    this.interiorGroup.add(deskTopInst, deskFrameInst, benchInst, benchFrameInst);

    const bookColors = [0x263b54, 0x5c362c, 0x2c4736, 0x3b4048];
    const notebookGeo = mergeGeometries([
      new THREE.BoxGeometry(0.24, 0.028, 0.18).translate(0, 0.014, 0),
      new THREE.BoxGeometry(0.22, 0.012, 0.16).translate(0.02, 0.032, 0.01),
    ], false);
    const bagsMesh = new THREE.InstancedMesh(notebookGeo, new THREE.MeshStandardMaterial({ roughness: 0.78 }), bagPositions.length);
    for (let i = 0; i < bagPositions.length; i++) {
      const b = bagPositions[i];
      d.position.set(b.x, b.y - 0.055, b.z);
      d.rotation.set(0, ((i % 5) - 2) * 0.18, 0);
      d.updateMatrix();
      bagsMesh.setMatrixAt(i, d.matrix);
      bagsMesh.setColorAt(i, new THREE.Color(bookColors[i % bookColors.length]));
    }
    bagsMesh.receiveShadow = true;
    this.bagsMesh = bagsMesh;
    this.interiorGroup.add(bagsMesh);

    const count = seatStudentTransforms.length;
    const hGeos = getSchoolHumanGeos();
    const shirtInst = new THREE.InstancedMesh(hGeos.seatedShirtGeo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), count);
    const pantInst = new THREE.InstancedMesh(hGeos.seatedPantGeo, new THREE.MeshStandardMaterial({ roughness: 0.88 }), count);
    const headInst = new THREE.InstancedMesh(hGeos.headGeo, new THREE.MeshStandardMaterial({ map: getSchoolFaceTex(), roughness: 0.62 }), count);
    const hairInst = new THREE.InstancedMesh(hGeos.boyHairGeo, new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.50 }), count);
    const skins = [0xdba982, 0xc78f65, 0xe3b996, 0xb57952];

    for (let i = 0; i < count; i++) {
      const st = seatStudentTransforms[i];
      d.rotation.set(0, st.yaw, 0);
      d.position.set(st.x, st.y + 0.68, st.z);
      d.updateMatrix();
      shirtInst.setMatrixAt(i, d.matrix);
      shirtInst.setColorAt(i, new THREE.Color(st.shirt));

      d.position.set(st.x, st.y + 0.49, st.z - Math.sin(st.yaw) * 0.05);
      d.updateMatrix();
      pantInst.setMatrixAt(i, d.matrix);
      pantInst.setColorAt(i, new THREE.Color(st.pant));

      d.position.set(st.x, st.y + 1.05, st.z);
      d.updateMatrix();
      headInst.setMatrixAt(i, d.matrix);
      headInst.setColorAt(i, new THREE.Color(skins[i % skins.length]));
      hairInst.setMatrixAt(i, d.matrix);
    }
    shirtInst.receiveShadow = true;
    pantInst.receiveShadow = true;
    headInst.receiveShadow = true;
    hairInst.receiveShadow = true;
    this.seatedMeshes = [shirtInst, pantInst, headInst, hairInst];
    this.interiorGroup.add(shirtInst, pantInst, headInst, hairInst);
  }

  buildCeilingFans() {
    if (!this.fanCenters.length) return;
    const fanMat = new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.36, metalness: 0.42 });
    const hubGeo = mergeGeometries([
      new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8).translate(0, 0.17, 0),
      new THREE.CylinderGeometry(0.06, 0.085, 0.09, 10).translate(0, 0.30, 0),
      new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12).translate(0, -0.01, 0),
    ], false);
    const hubInst = new THREE.InstancedMesh(hubGeo, new THREE.MeshStandardMaterial({ color: 0x4b3526, roughness: 0.42, metalness: 0.5 }), this.fanCenters.length);
    const fanGeo = new THREE.BoxGeometry(0.68, 0.025, 0.15).translate(0.42, -0.01, 0);
    const inst = new THREE.InstancedMesh(fanGeo, fanMat, this.fanCenters.length * 3);
    const d = new THREE.Object3D();
    for (let i = 0; i < this.fanCenters.length; i++) {
      const [fx, fy, fz] = this.fanCenters[i];
      d.position.set(fx, fy, fz);
      d.rotation.set(0, 0, 0);
      d.updateMatrix();
      hubInst.setMatrixAt(i, d.matrix);
    }
    this.fanHubInst = hubInst;
    this.fanBladesInst = inst;
    this.interiorGroup.add(hubInst, inst);
    this.updateFans(0);
  }

  updateFans(t) {
    if (!this.fanBladesInst || !this.interiorGroup?.visible) return;
    if (!this._fanDummy) this._fanDummy = new THREE.Object3D();
    const d = this._fanDummy;
    for (let i = 0; i < this.fanCenters.length; i++) {
      const [fx, fy, fz] = this.fanCenters[i];
      const baseAngle = t * 4.8 + i * 0.6;
      d.position.set(fx, fy, fz);
      for (let b = 0; b < 3; b++) {
        d.rotation.set(0, baseAngle + (b * Math.PI * 2) / 3, 0);
        d.updateMatrix();
        this.fanBladesInst.setMatrixAt(i * 3 + b, d.matrix);
      }
    }
    this.fanBladesInst.instanceMatrix.needsUpdate = true;
  }

  buildAssemblyCrowd() {
    const uniformKeys = Object.keys(UNIFORM_STYLES);
    for (let col = 0; col < 8; col++) {
      const isGirl = col >= 4;
      const baseX = isGirl ? (-22.0 + (col - 4) * 2.8) : (-36.0 + col * 2.8);
      const uStyle = UNIFORM_STYLES[uniformKeys[col % uniformKeys.length]];
      for (let row = 0; row < 12; row++) {
        const pz = 183.0 - row * 1.85;
        this.assemblyData.push({
          baseX,
          baseZ: pz,
          isGirl,
          shirt: uStyle.shirt,
          pant: uStyle.pant,
          skin: [0xdba982, 0xc78f65, 0xe3b996, 0xb57952][(col + row) % 4],
        });
      }
    }

    const n = this.assemblyData.length;
    const boyCount = this.assemblyData.filter((s) => !s.isGirl).length;
    const girlCount = n - boyCount;
    const hGeos = getSchoolHumanGeos();
    const hairSolidMat = getSolidHairCapMaterial(0x1a1513);
    const hairStrandMat = getHairMaterial(0x1a1513);
    const body = new THREE.InstancedMesh(hGeos.assemblyShirtGeo, new THREE.MeshStandardMaterial({ roughness: 0.86 }), n);
    const legs = new THREE.InstancedMesh(hGeos.standingLegGeo, new THREE.MeshStandardMaterial({ roughness: 0.90, vertexColors: true }), n);
    const head = new THREE.InstancedMesh(hGeos.headGeo, new THREE.MeshStandardMaterial({ map: getSchoolFaceTex(), roughness: 0.62 }), n);
    const armL = new THREE.InstancedMesh(hGeos.armGeo, new THREE.MeshStandardMaterial({ roughness: 0.64 }), n);
    const armR = new THREE.InstancedMesh(hGeos.armGeo, new THREE.MeshStandardMaterial({ roughness: 0.64 }), n);
    const hairB = new THREE.InstancedMesh(hGeos.boyHairGeo, hairSolidMat, Math.max(1, boyCount));
    const hairG = new THREE.InstancedMesh(hGeos.girlHairGeo, hairSolidMat, Math.max(1, girlCount));
    const hairGS = new THREE.InstancedMesh(hGeos.girlStrandGeo, hairStrandMat, Math.max(1, girlCount));

    for (let i = 0; i < n; i++) {
      const st = this.assemblyData[i];
      const skinCol = new THREE.Color(st.skin);
      body.setColorAt(i, new THREE.Color(st.shirt));
      legs.setColorAt(i, new THREE.Color(st.pant));
      head.setColorAt(i, skinCol);
      armL.setColorAt(i, skinCol);
      armR.setColorAt(i, skinCol);
    }
    body.receiveShadow = true;
    legs.receiveShadow = true;
    head.receiveShadow = true;
    armL.receiveShadow = true;
    armR.receiveShadow = true;
    hairB.receiveShadow = true;
    hairG.receiveShadow = true;
    hairGS.receiveShadow = true;
    this.assemblyMeshes = [body, legs, head, armL, armR, hairB, hairG, hairGS];
    this.updateAssemblyPose(0, 'savdhaan');
    this.interiorGroup.add(body, legs, head, armL, armR, hairB, hairG, hairGS);

    const roles = ['science', 'arts', 'commerce', 'senior910'];
    for (let i = 0; i < 4; i++) {
      const sx = -28.2 + i * 2.8;
      const rig = new CharacterRig(roles[i], `Stage Leader ${i + 1}`, i % 2 === 1);
      rig.group.position.set(sx, 1.05, 188.2);
      rig.group.rotation.y = Math.PI;
      this.interiorGroup.add(rig.group);
      this.stageAnchors.push({ id: `stage_leader_${i}`, name: `Stage Leader ${i + 1}`, role: 'student', rig, pos: rig.group.position });
    }
  }

  updateAssemblyPose(t, stance = 'savdhaan', marchProgress = 0) {
    if (!this.assemblyMeshes) return;
    const [body, legs, head, armL, armR, hairB, hairG, hairGS] = this.assemblyMeshes;
    const d = new THREE.Object3D();
    let bi = 0;
    let gi = 0;
    for (let i = 0; i < this.assemblyData.length; i++) {
      const st = this.assemblyData[i];
      const px = THREE.MathUtils.lerp(st.baseX, st.isGirl ? 2.5 : -2.5, marchProgress);
      const pz = st.baseZ + marchProgress * 15.0;
      const walkBob = marchProgress > 0.01 ? Math.abs(Math.sin(t * 7 + i)) * 0.05 : 0;
      const sway = stance === 'vande' ? Math.sin(t * 1.15 + i * 0.12) * 0.015 : 0; // Calm stately breathing, zero spin!

      d.rotation.set(0, 0, sway);
      d.position.set(px, 1.05 + walkBob, pz);
      d.updateMatrix();
      body.setMatrixAt(i, d.matrix);

      d.rotation.set(0, 0, 0);
      d.position.set(px, 0.36 + walkBob, pz);
      d.updateMatrix();
      legs.setMatrixAt(i, d.matrix);

      d.position.set(px, 1.48 + walkBob, pz);
      d.updateMatrix();
      head.setMatrixAt(i, d.matrix);
      if (!st.isGirl && hairB && bi < hairB.count) {
        hairB.setMatrixAt(bi++, d.matrix);
      } else if (st.isGirl && hairG && gi < hairG.count) {
        if (hairGS) hairGS.setMatrixAt(gi, d.matrix);
        hairG.setMatrixAt(gi++, d.matrix);
      }

      const walkSwing = marchProgress > 0.01 ? Math.sin(t * 7 + i) * 0.32 : 0;
      d.rotation.set(-walkSwing, 0, -0.05);
      d.position.set(px - 0.158, 1.10 + walkBob, pz);
      d.updateMatrix();
      armL.setMatrixAt(i, d.matrix);

      if (stance === 'jai') {
        d.rotation.set(-2.7, 0, 0);
        d.position.set(px + 0.158, 1.50, pz + 0.12);
      } else if (stance === 'vishram') {
        d.rotation.set(0.14, 0, 0.12);
        d.position.set(px + 0.158, 1.04, pz - 0.05);
      } else {
        d.rotation.set(walkSwing, 0, 0.05);
        d.position.set(px + 0.158, 1.10 + walkBob, pz);
      }
      d.updateMatrix();
      armR.setMatrixAt(i, d.matrix);
    }
    body.instanceMatrix.needsUpdate = true;
    legs.instanceMatrix.needsUpdate = true;
    head.instanceMatrix.needsUpdate = true;
    armL.instanceMatrix.needsUpdate = true;
    armR.instanceMatrix.needsUpdate = true;
    if (hairB) hairB.instanceMatrix.needsUpdate = true;
    if (hairG) hairG.instanceMatrix.needsUpdate = true;
    if (hairGS) hairGS.instanceMatrix.needsUpdate = true;
  }

  buildTeachersAndSpecialNPCs() {
    const addSpNPC = (id, name, role, preset, pos, yaw, extra = {}) => {
      const rig = new CharacterRig(preset, name);
      rig.group.position.copy(pos);
      rig.group.rotation.y = yaw;
      this.interiorGroup.add(rig.group);
      const item = { id, name, role, rig, pos: rig.group.position, baseYaw: yaw, attentionTimer: 0, inConversation: false, greetCooldown: 0, ...extra };
      this.specialNPCs.push(item);
      return item;
    };

    // 1. Principal Sharma (Inside Executive Office) & Peon Ramu Kaka (Beside Door)
    addSpNPC('principal', 'Principal R.K. Sharma', 'principal', 'principal', this.principalPos, -Math.PI / 2, {
      talkLine: 'Namaste beta! S.S. +2 High School mein anushasan aur padhai sabse pehle hai.',
    });
    addSpNPC('peon_ramu', 'Ramu Kaka (Peon)', 'peon', 'peon', new THREE.Vector3(42.6, 0, 167.2), -Math.PI / 2, {
      talkLine: 'Principal Sir andar office mein hain — door par "May I come in, Sir?" poochh kar jaana beta!',
    });

    // 2. Busy College Canteen Staff (4 Workers!) + 4 Uniform Queue Students
    addSpNPC('canteen_ramesh', 'Ramesh Bhaiya (Counter)', 'canteen_staff', 'canteen_staff', new THREE.Vector3(-62.5, 0, 168), Math.PI / 2, {
      talkLine: 'Haan beta batao aaj kya khaoge? Garama-garam Samosa, Maggi aur Chai taiyaar hai!',
    });
    addSpNPC('canteen_halwai', 'Suresh Halwai (Chef)', 'canteen_staff', 'canteen_staff', new THREE.Vector3(-65.4, 0, 164), Math.PI / 2, {
      talkLine: 'Kadhai mein fresh garam Samosa tal raha hoon beta!',
    });
    addSpNPC('canteen_chai', 'Mohan Chaiwala', 'canteen_staff', 'canteen_staff', new THREE.Vector3(-65.4, 0, 173), Math.PI / 2, {
      talkLine: 'Kulhad wali kadak adrak masala chai bas ₹10 mein!',
    });
    addSpNPC('canteen_sunita', 'Sunita Didi (Server)', 'canteen_staff', 'maa', new THREE.Vector3(-51.0, 0, 176.5), -0.4, {
      talkLine: 'Tables saaf hain beta, aram se baith ke lunch khao!',
    });

    for (let q = 0; q < 4; q++) {
      addSpNPC(`canteen_q_${q}`, `Student ${q + 1}`, 'student', q % 2 === 0 ? 'student' : 'didi', new THREE.Vector3(-58.2 + q * 1.15, 0, 166 + q * 1.35), -Math.PI / 2, {
        talkLine: 'Canteen ki Masala Maggi bahut tasty hoti hai bhai!',
      });
    }

    // 3. 20 Classroom Subject Teachers (Class 1-10 + Class 11-12 Sci/Arts/Com)
    // Use lightweight procedural teacher presets instead of hero GLB/FBX rigs (~720k tris saved!)
    for (let i = 0; i < this.rooms.length; i++) {
      const r = this.rooms[i];
      const c = r.concept;
      const teacherPreset = i % 2 === 0 ? 'principal' : (i % 4 === 1 ? 'badi_didi' : 'maa');
      const rig = new CharacterRig(teacherPreset, c.teacher, false);
      rig.group.position.copy(r.teacherSpot);
      rig.group.rotation.y = r.teacherYaw;
      this.interiorGroup.add(rig.group);
      this.teachers.push({
        id: `teacher_${r.id}`,
        role: 'teacher',
        rig,
        roomIdx: i,
        room: r,
        concept: c,
        name: `${c.teacher} (${r.title})`,
        pos: r.teacherSpot,
        baseYaw: r.teacherYaw,
        attentionTimer: 0,
        inConversation: false,
      });
    }
  }

  rotatePeriodSubjects(periodNum) {
    this.currentPeriod = periodNum;
    for (let i = 0; i < this.rooms.length; i++) {
      const room = this.rooms[i];
      const concept = getConceptForRoom(room, periodNum);
      room.concept = concept;
      paintChalkboardSlot(i, concept, room.title, periodNum);

      if (this.teachers[i]) {
        this.teachers[i].concept = concept;
        this.teachers[i].name = `${concept.teacher} (${room.title})`;
      }
    }
  }

  grantPrincipalEntry() {
    this.principalEntryGranted = true;
    if (this.principalDoorPivot) this.principalDoorPivot.rotation.y = -Math.PI * 0.48;
    if (this.principalDoorCollider) this.principalDoorCollider.maxY = -10; // Door physically open!
  }

  getSurfaceHeight(x, z, currentY = 0) {
    if (x < -75 || x > 75 || z < 151 || z > 249) return -1;
    let h = 0.03;

    if (z >= 185.5 && z <= 192.5) {
      const dx = Math.abs(x + 24);
      if (dx <= 12.0) h = Math.max(h, 1.05);
      else if (dx <= 14.8) {
        const st = THREE.MathUtils.clamp((14.8 - dx) / 2.8, 0, 1);
        h = Math.max(h, st * 1.05);
      }
    }

    if (Math.abs(x) <= 4.6 && z >= 199.0 && z <= 213.2) {
      const t = THREE.MathUtils.clamp((z - 199.0) / 14.0, 0, 1);
      h = Math.max(h, 0.05 + t * 4.60);
    }

    const inStairwell = Math.abs(x) < 4.8 && z >= 195 && z < 213.0;
    if (currentY >= 3.2 && !inStairwell && Math.abs(x) <= 70 && z >= 195 && z <= 232) {
      h = Math.max(h, 4.65);
    }

    return h;
  }

  getInteractableNPC(playerPos) {
    let best = null;
    let bestDist = 3.2;
    for (const s of this.specialNPCs) {
      if (Math.abs(playerPos.y - s.pos.y) > 2.0) continue;
      const d = playerPos.distanceTo(s.pos);
      if (d < bestDist) { bestDist = d; best = s; }
    }
    for (const t of this.teachers) {
      if (Math.abs(playerPos.y - t.pos.y) > 2.0) continue;
      const d = playerPos.distanceTo(t.pos);
      if (d < bestDist) { bestDist = d; best = t; }
    }
    for (const st of this.stageAnchors) {
      if (!st.rig.group.visible || Math.abs(playerPos.y - st.pos.y) > 2.0) continue;
      const d = playerPos.distanceTo(st.pos);
      if (d < bestDist) { bestDist = d; best = st; }
    }
    return best;
  }

  getNearestBenchOrSpot(playerPos) {
    // 0. Closed Principal Office Door Knock Permission Check ("May I come in, Sir?")
    if (!this.principalEntryGranted && playerPos.x >= 40.5 && playerPos.x <= 44.8 && playerPos.z >= 167 && playerPos.z <= 175 && playerPos.y < 2.0) {
      return { type: 'principal_door', label: 'Knock & Ask: "May I come in, Sir?"' };
    }

    // 1. Canteen Counter
    if (playerPos.distanceTo(this.canteenCounterPos) < 3.6) {
      return { type: 'canteen_order', label: 'Order Canteen Menu (Talk to Ramesh Bhaiya)' };
    }

    // 2. Canteen Tables & Empty Classroom Study Desks + Closest Campus Character
    let best = null;
    let bestDist = 2.1;
    for (const spot of this.emptySeatSpots) {
      if (Math.abs(playerPos.y - (spot.y - 0.41)) > 1.8) continue;
      const d = Math.hypot(playerPos.x - spot.x, playerPos.z - spot.z);
      if (d < bestDist) {
        bestDist = d;
        best = { type: 'sit', label: `Sit on Desk (${spot.roomTitle})`, spot };
      }
    }
    for (const spot of this.canteenBenchSpots) {
      if (playerPos.y > 1.5) continue;
      const d = Math.hypot(playerPos.x - spot.x, playerPos.z - spot.z);
      if (d < bestDist) {
        bestDist = d;
        best = { type: 'sit', label: 'Sit at Canteen Table', spot };
      }
    }

    const nearNpc = this.getInteractableNPC(playerPos);
    if (best && bestDist < 1.35 && (!nearNpc || nearNpc.pos.distanceTo(playerPos) > bestDist + 0.6)) {
      return best;
    }
    if (nearNpc) {
      return { type: 'talk_npc', label: `Talk to ${nearNpc.name}`, npc: nearNpc };
    }
    return best;
  }

  getRoomAt(x, z, y) {
    const floor = y >= 3.2 ? 1 : 0;
    for (const r of this.rooms) {
      if (r.floor === floor && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) {
        return r;
      }
    }
    return null;
  }

  startAssemblyCeremony() {
    this.assemblyActive = true;
    this.assemblyCompletedToday = false;
    this.assemblyTimer = 0;
    this.vandeEndAt = null;
    this.assemblyStepDone.clear();
  }

  resetCampusSession(sound = null) {
    this.assemblyActive = false;
    this.assemblyCompletedToday = false;
    this.assemblyTimer = 0;
    this.vandeEndAt = null;
    this.classElapsed = 0;
    this.outsideCooldown = 0;
    this.currentPeriod = 0;
    this.schedulePhase = 'arrival';
    this.assemblyStepDone.clear();
    sound?.stopVandeMataram?.();
  }

  update(dt, timeHours, playerPos, sound, hud) {
    void timeHours;
    const t = performance.now() * 0.001;
    this.updateFans(t);
    // Exact distance from S.S. +2 High School bounds (X: -76..+76, Z: 150..250 -> 0m inside campus, silent beyond 22m outside!)
    const dxOut = playerPos ? Math.max(0, Math.abs(playerPos.x) - 76) : 999;
    const dzOut = playerPos ? (playerPos.z < 150 ? 150 - playerPos.z : playerPos.z > 250 ? playerPos.z - 250 : 0) : 999;
    const campusEdgeDist = Math.hypot(dxOut, dzOut);
    if (this.interiorGroup) {
      const showInt = this._interiorVisible ? campusEdgeDist < 84 : campusEdgeDist < 72;
      this._interiorVisible = showInt;
      this.interiorGroup.visible = showInt;
    }
    const inCampus = campusEdgeDist <= 16.0; // Starts right near College gate (Z>=134) & inside grounds
    const audibleInCampus = campusEdgeDist < 22.0;

    if (inCampus) {
      this.outsideCooldown = 0;
      if (!this.assemblyActive && !this.assemblyCompletedToday) {
        this.startAssemblyCeremony();
        if (hud) hud.toast('S.S. +2 High School: Morning Assembly shuru — Savdhaan / Vishram!');
      }
    } else if (this.assemblyActive || this.assemblyCompletedToday) {
      this.outsideCooldown += dt;
      if (this.outsideCooldown >= 8.0) {
        this.resetCampusSession(sound);
      }
    }

    let wantSeated = false;
    let wantAssembly = false;
    const wantBags = this.assemblyActive || this.schedulePhase === 'classes';

    if (this.assemblyActive) {
      this.assemblyTimer += dt;
      wantAssembly = true;
      const at = this.assemblyTimer;

      if (at < 3.4) {
        this.schedulePhase = 'savdhaan';
        this.updateAssemblyPose(t, 'savdhaan', 0);
        if (audibleInCampus && !this.assemblyStepDone.has('s1')) {
          this.assemblyStepDone.add('s1');
          if (sound) { sound.playSchoolBell(false); sound.playAssemblyCommand('cmd', 'Sabhi vidyarthi line mein khade ho jaayein! Savdhaan!'); }
          if (hud) hud.toast('Stage: "SAVDHAAN! (Stand at Attention)"');
        }
      } else if (at < 6.6) {
        this.schedulePhase = 'vishram';
        this.updateAssemblyPose(t, 'vishram', 0);
        if (audibleInCampus && !this.assemblyStepDone.has('v1')) {
          this.assemblyStepDone.add('v1');
          if (sound) sound.playAssemblyCommand('cmd', 'Vishram!');
          if (hud) hud.toast('Stage: "VISHRAM! (Stand at Ease)"');
        }
      } else if (at < 9.8) {
        this.schedulePhase = 'savdhaan2';
        this.updateAssemblyPose(t, 'savdhaan', 0);
        if (audibleInCampus && !this.assemblyStepDone.has('s2')) {
          this.assemblyStepDone.add('s2');
          if (sound) sound.playAssemblyCommand('cmd', 'Savdhaan! Vande Mataram shuru karein!');
          if (hud) hud.toast('Stage: "SAVDHAAN! Vande Mataram shuru ho raha hai..."');
        }
      } else {
        if (audibleInCampus && !this.assemblyStepDone.has('vande')) {
          this.assemblyStepDone.add('vande');
          if (sound) sound.playVandeMataramVerse();
          if (hud) hud.toast('♪ Vande Mataram — Sujalam Sufalam Malayaja Sheetalam ♪', 8000);
        }
        const songDur = (sound && Number.isFinite(sound.vandeDuration) && sound.vandeDuration > 10) ? sound.vandeDuration : 189.0;
        const audioDone = !!(sound && sound.vandeEnded);
        if (this.vandeEndAt === null && (audioDone || at >= 9.8 + songDur)) {
          this.vandeEndAt = at;
        }
        if (this.vandeEndAt === null) {
          this.schedulePhase = 'vande';
          this.updateAssemblyPose(t, 'vande', 0);
        } else {
          const postSong = at - this.vandeEndAt;
          if (postSong < 9.6) {
            this.schedulePhase = 'jai';
            const jaiSlot = Math.min(2, Math.floor(postSong / 3.2));
            const inShout = (postSong % 3.2) > 0.9;
            this.updateAssemblyPose(t, inShout ? 'jai' : 'savdhaan', 0);
            for (let k = 0; k < 3; k++) {
              if (audibleInCampus && jaiSlot >= k && !this.assemblyStepDone.has(`jai_${k}`)) {
                this.assemblyStepDone.add(`jai_${k}`);
                if (sound) {
                  sound.playAssemblyCommand('cmd', 'Bharat Mata Ki, Jai!');
                  setTimeout(() => sound.playAssemblyCommand('jai_crowd'), 900);
                }
                if (hud) hud.toast(`(${k + 1}/3) "BHARAT MATA KI — JAI!!"`);
              }
            }
          } else if (postSong < 15.6) {
            this.schedulePhase = 'return_class';
            const mp = THREE.MathUtils.clamp((postSong - 9.6) / 6.0, 0, 1);
            this.updateAssemblyPose(t, 'savdhaan', mp);
            if (audibleInCampus && !this.assemblyStepDone.has('march')) {
              this.assemblyStepDone.add('march');
              if (hud) hud.toast('Assembly samapt! Boys & Girls line se apne classrooms mein jaa rahe hain.');
            }
          } else {
            this.assemblyActive = false;
            this.assemblyCompletedToday = true;
            this.classElapsed = 0;
            this.schedulePhase = 'classes';
            wantSeated = true;
            if (this.currentPeriod !== 1) {
              this.rotatePeriodSubjects(1);
              if (audibleInCampus) {
                if (sound) sound.playSchoolBell(false);
                if (hud) hud.toast('Period 1 Bell! Class 1-12 mein padhai shuru ho gayi.');
              }
            }
          }
        }
      }
    } else if (this.assemblyCompletedToday) {
      this.classElapsed += dt;
      const pNum = Math.floor(this.classElapsed / this.periodDurationSec) + 1;
      if (pNum <= 6) {
        this.schedulePhase = 'classes';
        wantSeated = true;
        if (pNum !== this.currentPeriod) {
          this.rotatePeriodSubjects(pNum);
          if (inCampus) {
            if (sound) sound.playSchoolBell(false);
            if (hud) hud.toast(`Period ${pNum} Bell! Subject teachers Class 1-12 mein padha rahe hain.`);
          }
        }
      } else {
        this.schedulePhase = 'dismissal';
        if (inCampus && !this.assemblyStepDone.has('dismissal')) {
          this.assemblyStepDone.add('dismissal');
          if (sound) sound.playSchoolBell(true);
          if (hud) hud.toast('Classes Complete — School Chhutti! Baad mein wapas aayein ya Chandil ghumne chalein!');
        }
      }
    } else {
      this.schedulePhase = 'arrival';
    }

    if (sound && typeof sound.updateVandeSpatialAudio === 'function') {
      sound.updateVandeSpatialAudio(campusEdgeDist, this.assemblyActive && this.schedulePhase === 'vande');
    }

    const nearCampusMesh = !playerPos || campusEdgeDist < 125;
    for (const sp of this.canteenSteamPuffs) {
      sp.mesh.visible = nearCampusMesh;
      if (nearCampusMesh) {
        const cycle = (t * 0.55 + sp.phase) % 1.0;
        sp.mesh.position.set(
          sp.bx + Math.sin(t * 2.2 + sp.phase) * 0.09,
          sp.by + cycle * 0.92,
          sp.bz + Math.cos(t * 1.9 + sp.phase) * 0.09
        );
        sp.mesh.scale.setScalar(0.65 + cycle * 1.15);
      }
    }
    if (this.deskTopInst) this.deskTopInst.visible = nearCampusMesh;
    if (this.deskFrameInst) this.deskFrameInst.visible = nearCampusMesh;
    if (this.benchInst) this.benchInst.visible = nearCampusMesh;
    if (this.benchFrameInst) this.benchFrameInst.visible = nearCampusMesh;
    if (this.fanBladesInst) this.fanBladesInst.visible = nearCampusMesh;
    if (this.fanHubInst) this.fanHubInst.visible = nearCampusMesh;
    if (this.seatedMeshes) for (const sm of this.seatedMeshes) sm.visible = wantSeated && nearCampusMesh;
    if (this.bagsMesh) this.bagsMesh.visible = wantBags && nearCampusMesh;
    if (this.assemblyMeshes) for (const am of this.assemblyMeshes) am.visible = wantAssembly && nearCampusMesh;
    for (let ri = 0; ri < this.rooms.length; ri++) {
      if (this.rooms[ri].boardMesh) this.rooms[ri].boardMesh.visible = nearCampusMesh;
    }

    for (const a of this.stageAnchors) {
      a.rig.group.visible = this.assemblyActive && nearCampusMesh;
      a.rig.setLabelVisible?.(a.rig.group.visible && !!playerPos && playerPos.distanceToSquared(a.pos) <= 225);
      if (a.rig.group.visible) a.rig.animate('idle', dt, 0);
    }

    const lerpYaw = (cur, target, factor) => {
      const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      return cur + diff * Math.min(1, factor);
    };

    // Animate Canteen Kitchen Staff, Principal & Peon smoothly (lock onto player until Bye)
    for (const s of this.specialNPCs) {
      s.rig.group.visible = nearCampusMesh;
      const dSqS = playerPos ? playerPos.distanceToSquared(s.pos) : 9999;
      s.rig.setLabelVisible?.(nearCampusMesh && dSqS <= 225);
      if (!nearCampusMesh) continue;
      if (s.greetCooldown > 0) s.greetCooldown = Math.max(0, s.greetCooldown - dt);
      if (!playerPos || dSqS < 1225) {
        if (s.attentionTimer > 0) s.attentionTimer = Math.max(0, s.attentionTimer - dt);
        if (s.inConversation && (!playerPos || playerPos.distanceTo(s.pos) > 12.5)) s.inConversation = false;
        const conversing = s.inConversation || s.attentionTimer > 0 || s.rig.isSpeaking || s.rig.gestureTimer > 0;
        if (conversing && playerPos) {
          const aim = Math.atan2(playerPos.x - s.pos.x, playerPos.z - s.pos.z);
          s.rig.group.rotation.y = lerpYaw(s.rig.group.rotation.y, aim, dt * 7.5);
        } else if (typeof s.baseYaw === 'number') {
          s.rig.group.rotation.y = lerpYaw(s.rig.group.rotation.y, s.baseYaw, dt * 3.0);
        }
        const busy = !conversing && (s.id === 'canteen_halwai' || s.id === 'canteen_chai');
        s.rig.animate(busy ? 'walk' : 'idle', dt, busy ? 0.45 : 0);
      }
    }

    // Teachers animate, turn to student & pause class walking during active conversation
    const classesRunning = this.schedulePhase === 'classes';
    for (let i = 0; i < this.teachers.length; i++) {
      const tr = this.teachers[i];
      tr.rig.group.visible = nearCampusMesh && this.schedulePhase !== 'dismissal';
      const dSqT = playerPos ? playerPos.distanceToSquared(tr.pos) : 9999;
      tr.rig.setLabelVisible?.(tr.rig.group.visible && dSqT <= 225);
      if (!tr.rig.group.visible) continue;
      if (playerPos && dSqT < 784) {
        if (tr.attentionTimer > 0) tr.attentionTimer = Math.max(0, tr.attentionTimer - dt);
        if (tr.inConversation && playerPos.distanceTo(tr.pos) > 12.5) tr.inConversation = false;
        const conversing = tr.inConversation || tr.attentionTimer > 0 || tr.rig.isSpeaking || tr.rig.gestureTimer > 0;
        if (conversing) {
          const aim = Math.atan2(playerPos.x - tr.pos.x, playerPos.z - tr.pos.z);
          tr.rig.group.rotation.y = lerpYaw(tr.rig.group.rotation.y, aim, dt * 7.5);
        } else if (typeof tr.baseYaw === 'number') {
          tr.rig.group.rotation.y = lerpYaw(tr.rig.group.rotation.y, tr.baseYaw, dt * 3.0);
        }
        const walking = classesRunning && !conversing;
        tr.rig.animate(walking ? 'walk' : 'idle', dt, walking ? 1.1 : 0);
      }
    }

    const anyActiveNpc = this.specialNPCs.some((s) => s.inConversation || s.attentionTimer > 0) || this.teachers.some((tr) => tr.inConversation || tr.attentionTimer > 0);
    if (classesRunning && inCampus && playerPos && !sound?.isSpeaking && !anyActiveNpc) {
      const room = this.getRoomAt(playerPos.x, playerPos.z, playerPos.y);
      if (room && t - this.lastSpeechTime > 18.0) {
        this.lastSpeechTime = t;
        const c = room.concept;
        const tObj = this.teachers[this.rooms.indexOf(room)];
        if (sound) sound.playTeacherTeaching(c.subject, `${room.title}: ${c.explain}`, tObj?.rig || null);
        if (hud) hud.toast(`${room.title} • ${c.teacher}: "${c.explain}"`);
      }
    }
  }
}
