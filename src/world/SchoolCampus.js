import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
      { geo: new THREE.LatheGeometry(torsoPts, 7), sx: 1.04, sz: 0.72 },
      { geo: new THREE.CapsuleGeometry(0.039, 0.12, 2, 6), x: -0.152, y: 0.13, rz: -0.08 },
      { geo: new THREE.CapsuleGeometry(0.039, 0.12, 2, 6), x: 0.152, y: 0.13, rz: 0.08 },
    ];
    if (includeBothForearms) {
      p.push(
        { geo: new THREE.CapsuleGeometry(0.030, 0.16, 2, 5), x: -0.164, y: -0.03, rz: -0.04 },
        { geo: new THREE.CapsuleGeometry(0.030, 0.16, 2, 5), x: 0.164, y: -0.03, rz: 0.04 }
      );
    }
    return p;
  };

  const seatedShirtGeo = mergeParts(makeTorsoParts(true), false);
  const assemblyShirtGeo = mergeParts(makeTorsoParts(false), false);

  const seatedPantGeo = mergeParts([
    { geo: new THREE.CylinderGeometry(0.125, 0.135, 0.10, 7), sx: 1.06, sz: 0.76, y: -0.01 },
    { geo: new THREE.CapsuleGeometry(0.058, 0.24, 2, 6), rx: Math.PI / 2, x: -0.085, y: -0.03, z: 0.11 },
    { geo: new THREE.CapsuleGeometry(0.058, 0.24, 2, 6), rx: Math.PI / 2, x: 0.085, y: -0.03, z: 0.11 },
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
    { geo: new THREE.CylinderGeometry(0.122, 0.128, 0.11, 7), sx: 1.04, sz: 0.75, y: 0.31, col: [1, 1, 1] },
    { geo: new THREE.LatheGeometry(thighPts, 7), x: -0.085, y: 0.01, col: [1, 1, 1] },
    { geo: new THREE.LatheGeometry(thighPts, 7), x: 0.085, y: 0.01, col: [1, 1, 1] },
    { geo: new THREE.CapsuleGeometry(0.038, 0.09, 2, 5), rx: Math.PI / 2, x: -0.085, y: -0.34, z: 0.035, col: [0.16, 0.16, 0.19] },
    { geo: new THREE.CapsuleGeometry(0.038, 0.09, 2, 5), rx: Math.PI / 2, x: 0.085, y: -0.34, z: 0.035, col: [0.16, 0.16, 0.19] },
  ], true);

  // High-res sculpted UV skin head + ears + nose bridge + integrated neck
  const rHead = 0.098;
  const sculptedSkull = new THREE.SphereGeometry(rHead, 22, 16);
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
    { geo: new THREE.CylinderGeometry(0.044, 0.055, 0.120, 8), y: -0.126 },
    { geo: sculptedSkull },
    { geo: new THREE.SphereGeometry(0.016, 6, 5), sx: 0.34, sy: 1.10, sz: 0.70, x: -0.083, y: -0.006, z: -0.006 },
    { geo: new THREE.SphereGeometry(0.016, 6, 5), sx: 0.34, sy: 1.10, sz: 0.70, x: 0.083, y: -0.006, z: -0.006 },
  ], false);

  const boyHairGeo = mergeParts([
    { geo: new THREE.SphereGeometry(0.103, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.50), sx: 0.87, sy: 1.04, sz: 1.04, rx: -0.04, y: 0.028, z: -0.012 },
    { geo: new THREE.SphereGeometry(0.093, 9, 6), sx: 0.86, sy: 0.88, sz: 0.86, y: 0.005, z: -0.028 },
    { geo: new THREE.SphereGeometry(0.060, 9, 6), sx: 1.02, sy: 0.34, sz: 1.04, y: 0.091, z: 0.006 },
  ], false);

  const girlHairGeo = mergeParts([
    { geo: new THREE.SphereGeometry(0.103, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.50), sx: 0.86, sy: 1.04, sz: 1.04, rx: -0.04, y: 0.028, z: -0.012 },
    { geo: new THREE.SphereGeometry(0.094, 9, 6), sx: 0.85, sy: 0.90, sz: 0.88, y: 0.005, z: -0.028 },
    { geo: new THREE.SphereGeometry(0.058, 8, 6), sx: 1.03, sy: 0.32, sz: 1.00, y: 0.090, z: 0.004 },
  ], false);

  const girlStrands = [];
  const mkRibbon = (w, len, cFwd, x, y, z, rx, ry) => {
    const rg = new THREE.PlaneGeometry(w, len, 1, 5);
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
    mkRibbon(0.050, 0.21, 0.012, sx * 0.068, -0.010, 0.020, 0.06, sx * 1.15);
  }
  for (let li = -1; li <= 1; li++) {
    mkRibbon(0.062, 0.26, -0.012, li * 0.030, -0.068, -0.085 + Math.abs(li) * 0.005, 0.14, li * 0.20);
  }
  const girlStrandGeo = mergeParts(girlStrands, false);

  const armGeo = mergeParts([
    { geo: new THREE.CapsuleGeometry(0.029, 0.20, 3, 7), y: -0.04 },
    { geo: new THREE.SphereGeometry(0.023, 6, 5), sx: 0.56, sy: 1.26, sz: 1.0, y: -0.185 },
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

function makeChalkboardTexture(concept, roomTitle, periodNum) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b3d2b';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#7c5331';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 182);

  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(28, 44, 456, 126);

  ctx.textAlign = 'left';
  ctx.font = 'bold 19px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#f7d86b';
  ctx.fillText(`P${periodNum} • ${roomTitle.toUpperCase()} • ${concept.subject}`, 22, 38);

  ctx.fillStyle = '#f0f4ec';
  ctx.font = '18px "Segoe UI", Arial, sans-serif';
  ctx.fillText(concept.chalkLine1, 22, 82);
  ctx.fillText(concept.chalkLine2, 22, 118);

  ctx.fillStyle = '#9dd9b8';
  ctx.font = 'italic 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`Teacher: ${concept.teacher}`, 22, 158);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
    this.fanCenters = [];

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

    // Compound Boundary Walls with wide 18m Main Gate (X=-9..+9, Z=152)
    m.makeBox(65, 2.6, 0.8, 0xc7ba9f, -41.5, 1.3, 152, { collide: true });
    m.makeBox(65, 2.6, 0.8, 0xc7ba9f, 41.5, 1.3, 152, { collide: true });
    m.makeBox(0.8, 2.6, 96, 0xc7ba9f, -74, 1.3, 200, { collide: true });
    m.makeBox(0.8, 2.6, 96, 0xc7ba9f, 74, 1.3, 200, { collide: true });
    m.makeBox(148, 2.6, 0.8, 0xc7ba9f, 0, 1.3, 248, { collide: true });

    m.makeBox(1.5, 5.4, 1.5, 0x9b8e78, -9.8, 2.7, 152, { collide: true });
    m.makeBox(1.5, 5.4, 1.5, 0x9b8e78, 9.8, 2.7, 152, { collide: true });
    m.makeBox(21.2, 1.8, 1.2, 0x1d2d42, 0, 5.8, 152, { collide: false });
    m.addSign('S.S. +2 HIGH SCHOOL, CHANDIL', '20 CLASSROOMS • 9:00 AM - 3:00 PM', 0, 5.8, 151.3, 18.5, 2.2, Math.PI, '#162436');
    m.addSign('S.S. +2 HIGH SCHOOL, CHANDIL', 'DISCIPLINE • KNOWLEDGE • EXCELLENCE', 0, 5.8, 152.7, 18.5, 2.2, 0, '#162436');

    // 2. Covered Cultural Program Stage (West Playground X=-36..-12, Z=185.5..192.5, Y=1.05m)
    const stgX = -24;
    m.makeBox(24, 1.05, 7.0, 0xa89b84, stgX, 0.525, 189.0, { map: m.textures.concreteTex, collide: false });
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

    m.zones.push({ id: 'school', name: 'S.S. +2 High School Courtyard', pos: new THREE.Vector3(0, 0, 174), radius: 16 });
    m.zones.push({ id: 'school_garden', name: 'College Garden Bench', pos: new THREE.Vector3(28, 0, 170), radius: 6 });
    m.zones.push({ id: 'school_canteen', name: 'College Canteen', pos: new THREE.Vector3(-56, 0, 170), radius: 12 });
    m.zones.push({ id: 'principal_office', name: 'Principal Office (S.S. +2)', pos: new THREE.Vector3(41, 0, 171), radius: 10 });
  }

  buildCanteenPavilion(floorMat) {
    const m = this.map;
    const canPad = new THREE.Mesh(new THREE.PlaneGeometry(27, 26), floorMat);
    canPad.rotation.x = -Math.PI / 2;
    canPad.position.set(-55.5, 0.028, 171);
    canPad.receiveShadow = true;
    this.scene.add(canPad);
    m.makeBox(26.5, 0.35, 25.5, 0xb85228, -55.5, 4.3, 171, { collide: false });
    for (const cx of [-68, -55.5, -43]) {
      for (const cz of [159, 183]) m.makeBox(0.38, 4.2, 0.38, 0xdfe3e8, cx, 2.1, cz, { collide: true });
    }
    m.makeBox(1.2, 3.6, 22, 0xd8cbb2, -68.2, 1.8, 171, { collide: true });
    m.makeBox(1.6, 1.05, 16, 0x694225, -64.0, 0.525, 169, { collide: true });
    m.addSign('COLLEGE CANTEEN', 'SAMOSA ₹15 | MAGGI ₹35 | CHAI ₹10 | THALI ₹70', -63.2, 3.2, 169, 9.5, 1.4, Math.PI / 2, '#7d281e');

    // Kitchen Equipment: Glowing Hot Samosa Kadhai Burner, Brass Chai Kettle, Beverage Cooler Fridge & Food Display Glass
    m.makeBox(1.4, 0.9, 2.4, 0x454c54, -66.6, 0.45, 164, { collide: true }); // Stove
    m.makeBox(1.0, 0.25, 1.0, 0x1a1c1f, -66.6, 1.02, 164, { collide: false }); // Kadhai pan
    const flameMat = new THREE.MeshStandardMaterial({ color: 0xff9a2e, emissive: 0xff6200, emissiveIntensity: 1.6 });
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 12), flameMat);
    glow.position.set(-66.6, 1.15, 164);
    this.scene.add(glow);

    m.makeBox(1.2, 0.9, 2.0, 0x454c54, -66.6, 0.45, 173, { collide: true }); // Chai kettle counter
    m.makeBox(0.55, 0.45, 0.55, 0xc7953c, -66.6, 1.15, 173, { collide: false }); // Brass kettle
    m.makeBox(1.2, 2.2, 1.4, 0x24628c, -66.8, 1.1, 178, { collide: true }); // Cold drink cooler fridge
    m.makeBox(0.9, 0.45, 2.8, 0xd8a84a, -63.8, 1.28, 166, { collide: false }); // Golden samosa & snacks display tray

    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 2; c++) {
        const tx = -56 + c * 7.5;
        const tz = 163 + r * 7.2;
        m.makeBox(2.8, 0.78, 1.5, 0x825532, tx, 0.39, tz, { collide: true });
        m.makeBox(2.6, 0.44, 0.45, 0x5c3c24, tx, 0.22, tz - 1.15, { collide: false });
        m.makeBox(2.6, 0.44, 0.45, 0x5c3c24, tx, 0.22, tz + 1.15, { collide: false });
        // Plates & chai cups on tables
        m.makeBox(0.45, 0.04, 0.45, 0xe8ecf0, tx - 0.55, 0.80, tz, { collide: false });
        m.makeBox(0.45, 0.04, 0.45, 0xe8ecf0, tx + 0.55, 0.80, tz, { collide: false });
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
    const faceMat = new THREE.MeshStandardMaterial({ map: getSchoolFaceTex(), roughness: 0.48 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.42, metalness: 0.06 });
    const eShirt = new THREE.InstancedMesh(hGeos.seatedShirtGeo, new THREE.MeshStandardMaterial({ roughness: 0.72 }), ec);
    const eHead = new THREE.InstancedMesh(hGeos.headGeo, new THREE.MeshStandardMaterial({ color: 0xc9936c, map: getSchoolFaceTex(), roughness: 0.48 }), ec);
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
    this.scene.add(eShirt, eHead, eHair);
  }

  buildPrincipalOffice(floorMat) {
    const m = this.map;
    const prinPad = new THREE.Mesh(new THREE.PlaneGeometry(25, 24), floorMat);
    prinPad.rotation.x = -Math.PI / 2;
    prinPad.position.set(55.5, 0.028, 171);
    prinPad.receiveShadow = true;
    this.scene.add(prinPad);

    m.makeBox(24, 4.4, 0.5, 0xdcd0b8, 56, 2.2, 159.5, { map: m.textures.plasterTex, collide: true });
    m.makeBox(24, 4.4, 0.5, 0xdcd0b8, 56, 2.2, 182.5, { map: m.textures.plasterTex, collide: true });
    m.makeBox(0.5, 4.4, 23, 0xdcd0b8, 67.8, 2.2, 171, { map: m.textures.plasterTex, collide: true });
    m.makeBox(0.5, 4.4, 9.7, 0xdcd0b8, 44.2, 2.2, 164.35, { collide: true });
    m.makeBox(0.5, 4.4, 9.7, 0xdcd0b8, 44.2, 2.2, 177.65, { collide: true });
    m.makeBox(0.5, 1.4, 3.6, 0xdcd0b8, 44.2, 3.7, 171, { collide: false });
    m.makeBox(25.2, 0.5, 24.4, 0x38495c, 56, 4.65, 171, { collide: false });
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
    this.scene.add(doorPivot);
    this.principalDoorPivot = doorPivot;

    m.addCollider(44.2, 171.0, 0.8, 3.8, 0, 4.2, 'principal_door_lock');
    this.principalDoorCollider = m.colliders[m.colliders.length - 1];

    // Exterior Peon Bench beside door
    m.makeBox(1.4, 0.5, 2.4, 0x5c3c22, 42.6, 0.25, 167.2, { collide: true });

    // Rich Executive Principal Office Furnishing
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshStandardMaterial({ color: 0x781e24, roughness: 0.85 }));
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(56, 0.035, 171);
    this.scene.add(carpet);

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

    m.makeBox(62, 9.2, 0.45, 0xd8cbb4, -39, 4.6, 195, { map: m.textures.buildingFacadeTex, collide: true });
    m.makeBox(62, 9.2, 0.45, 0xd8cbb4, 39, 4.6, 195, { map: m.textures.buildingFacadeTex, collide: true });
    m.makeBox(16, 4.6, 0.45, 0xd8cbb4, 0, 6.9, 195, { collide: true });
    m.addSign('ACADEMIC BLOCK • 2 FLOORS', 'CLASSES 1-10 (GROUND) • 11-12 SCI / ARTS / COM (UPSTAIRS)', 0, 8.2, 194.6, 15.5, 1.8, Math.PI, '#1d2b3a');

    m.makeBox(140, 9.2, 0.45, 0xd8cbb4, 0, 4.6, 232, { map: m.textures.buildingFacadeTex, collide: true });
    m.makeBox(0.45, 9.2, 37, 0xd8cbb4, -70, 4.6, 213.5, { map: m.textures.buildingFacadeTex, collide: true });
    m.makeBox(0.45, 9.2, 37, 0xd8cbb4, 70, 4.6, 213.5, { map: m.textures.buildingFacadeTex, collide: true });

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

    const hallLampMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xffefc2, emissiveIntensity: 0.9 });
    for (const fy of [4.35, 8.95]) {
      for (let lx = -60; lx <= 60; lx += 15) {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.65), hallLampMat);
        panel.position.set(lx, fy, 213.0);
        this.scene.add(panel);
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
      const boardMat = new THREE.MeshStandardMaterial({
        map: makeChalkboardTexture(concept, r.title, 1),
        roughness: 0.72,
      });
      const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.85), boardMat);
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

    const deskTopInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 0.08, 0.56), new THREE.MeshStandardMaterial({ color: 0x855834, roughness: 0.72 }), deskPositions.length);
    const benchInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.72, 0.44, 0.36), new THREE.MeshStandardMaterial({ color: 0x5c3c22, roughness: 0.8 }), deskPositions.length);
    const d = new THREE.Object3D();
    for (let i = 0; i < deskPositions.length; i++) {
      const p = deskPositions[i];
      d.position.set(p.x, p.y + 0.76, p.z);
      d.rotation.set(0, p.rotY, 0);
      d.updateMatrix();
      deskTopInst.setMatrixAt(i, d.matrix);

      const benchBack = p.rotY === 0 ? 0.46 : -0.46;
      d.position.set(p.x, p.y + 0.22, p.z + benchBack);
      d.updateMatrix();
      benchInst.setMatrixAt(i, d.matrix);
    }
    this.deskTopInst = deskTopInst;
    this.benchInst = benchInst;
    this.scene.add(deskTopInst, benchInst);

    const bagsMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.34, 0.18), new THREE.MeshStandardMaterial({ roughness: 0.75 }), bagPositions.length);
    for (let i = 0; i < bagPositions.length; i++) {
      const b = bagPositions[i];
      d.position.set(b.x, b.y + 0.1, b.z);
      d.rotation.set(0, (i % 5) * 0.12, 0);
      d.updateMatrix();
      bagsMesh.setMatrixAt(i, d.matrix);
      bagsMesh.setColorAt(i, new THREE.Color(b.color));
    }
    this.bagsMesh = bagsMesh;
    this.scene.add(bagsMesh);

    const count = seatStudentTransforms.length;
    const hGeos = getSchoolHumanGeos();
    const shirtInst = new THREE.InstancedMesh(hGeos.seatedShirtGeo, new THREE.MeshStandardMaterial({ roughness: 0.74 }), count);
    const pantInst = new THREE.InstancedMesh(hGeos.seatedPantGeo, new THREE.MeshStandardMaterial({ roughness: 0.82 }), count);
    const headInst = new THREE.InstancedMesh(hGeos.headGeo, new THREE.MeshStandardMaterial({ map: getSchoolFaceTex(), roughness: 0.48 }), count);
    const hairInst = new THREE.InstancedMesh(hGeos.boyHairGeo, new THREE.MeshStandardMaterial({ color: 0x1c1715, roughness: 0.42 }), count);
    const skins = [0xdba982, 0xc78f65, 0xe3b996, 0xb57952];

    for (let i = 0; i < count; i++) {
      const st = seatStudentTransforms[i];
      d.rotation.set(0, st.yaw, 0);
      d.position.set(st.x, st.y + 0.68, st.z);
      d.updateMatrix();
      shirtInst.setMatrixAt(i, d.matrix);
      shirtInst.setColorAt(i, new THREE.Color(st.shirt));

      d.position.set(st.x, st.y + 0.44, st.z - Math.sin(st.yaw) * 0.05);
      d.updateMatrix();
      pantInst.setMatrixAt(i, d.matrix);
      pantInst.setColorAt(i, new THREE.Color(st.pant));

      d.position.set(st.x, st.y + 1.05, st.z);
      d.updateMatrix();
      headInst.setMatrixAt(i, d.matrix);
      headInst.setColorAt(i, new THREE.Color(skins[i % skins.length]));
      hairInst.setMatrixAt(i, d.matrix);
    }
    this.seatedMeshes = [shirtInst, pantInst, headInst, hairInst];
    this.scene.add(shirtInst, pantInst, headInst, hairInst);
  }

  buildCeilingFans() {
    if (!this.fanCenters.length) return;
    const fanMat = new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.45, metalness: 0.3 });
    const fanGeo = new THREE.BoxGeometry(1.5, 0.04, 0.16);
    const inst = new THREE.InstancedMesh(fanGeo, fanMat, this.fanCenters.length * 2);
    this.fanBladesInst = inst;
    this.scene.add(inst);
    this.updateFans(0);
  }

  updateFans(t) {
    if (!this.fanBladesInst) return;
    const d = new THREE.Object3D();
    for (let i = 0; i < this.fanCenters.length; i++) {
      const [fx, fy, fz] = this.fanCenters[i];
      d.position.set(fx, fy, fz);
      d.rotation.set(0, t * 4.5 + i * 0.4, 0);
      d.updateMatrix();
      this.fanBladesInst.setMatrixAt(i * 2, d.matrix);

      d.rotation.set(0, t * 4.5 + i * 0.4 + Math.PI / 2, 0);
      d.updateMatrix();
      this.fanBladesInst.setMatrixAt(i * 2 + 1, d.matrix);
    }
    this.fanBladesInst.instanceMatrix.needsUpdate = true;
  }

  buildAssemblyCrowd() {
    const uniformKeys = Object.keys(UNIFORM_STYLES);
    for (let col = 0; col < 10; col++) {
      const isGirl = col >= 5;
      const baseX = isGirl ? (-22.0 + (col - 5) * 2.4) : (-36.0 + col * 2.4);
      const uStyle = UNIFORM_STYLES[uniformKeys[col % uniformKeys.length]];
      for (let row = 0; row < 18; row++) {
        const pz = 183.0 - row * 1.35;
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
    const body = new THREE.InstancedMesh(hGeos.assemblyShirtGeo, new THREE.MeshStandardMaterial({ roughness: 0.76, bumpMap: SHARED_CLOTH_BUMP, bumpScale: 0.005 }), n);
    const legs = new THREE.InstancedMesh(hGeos.standingLegGeo, new THREE.MeshStandardMaterial({ roughness: 0.84, vertexColors: true, bumpMap: SHARED_CLOTH_BUMP, bumpScale: 0.005 }), n);
    const head = new THREE.InstancedMesh(hGeos.headGeo, new THREE.MeshStandardMaterial({ map: getSchoolFaceTex(), roughness: 0.44, bumpMap: SHARED_SKIN_BUMP, bumpScale: 0.0012 }), n);
    const armL = new THREE.InstancedMesh(hGeos.armGeo, new THREE.MeshStandardMaterial({ roughness: 0.46, bumpMap: SHARED_SKIN_BUMP, bumpScale: 0.0012 }), n);
    const armR = new THREE.InstancedMesh(hGeos.armGeo, new THREE.MeshStandardMaterial({ roughness: 0.46, bumpMap: SHARED_SKIN_BUMP, bumpScale: 0.0012 }), n);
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
    this.assemblyMeshes = [body, legs, head, armL, armR, hairB, hairG, hairGS];
    this.updateAssemblyPose(0, 'savdhaan');
    this.scene.add(body, legs, head, armL, armR, hairB, hairG, hairGS);

    const roles = ['science', 'arts', 'commerce', 'senior910'];
    for (let i = 0; i < 4; i++) {
      const sx = -28.2 + i * 2.8;
      const rig = new CharacterRig(roles[i], `Stage Leader ${i + 1}`, i % 2 === 1);
      rig.group.position.set(sx, 1.05, 188.2);
      rig.group.rotation.y = Math.PI;
      this.scene.add(rig.group);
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
      this.scene.add(rig.group);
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
    for (let i = 0; i < this.rooms.length; i++) {
      const r = this.rooms[i];
      const c = r.concept;
      const rig = new CharacterRig(i % 2 === 0 ? 'jeet' : 'riya', c.teacher, false);
      rig.group.position.copy(r.teacherSpot);
      rig.group.rotation.y = r.teacherYaw;
      this.scene.add(rig.group);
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
      room.boardMesh.material.map = makeChalkboardTexture(concept, room.title, periodNum);
      room.boardMesh.material.needsUpdate = true;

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
    if (this.deskTopInst) this.deskTopInst.visible = nearCampusMesh;
    if (this.benchInst) this.benchInst.visible = nearCampusMesh;
    if (this.fanBladesInst) this.fanBladesInst.visible = nearCampusMesh;
    if (this.seatedMeshes) for (const sm of this.seatedMeshes) sm.visible = wantSeated && nearCampusMesh;
    if (this.bagsMesh) this.bagsMesh.visible = wantBags && nearCampusMesh;
    if (this.assemblyMeshes) for (const am of this.assemblyMeshes) am.visible = wantAssembly && nearCampusMesh;

    for (const a of this.stageAnchors) {
      a.rig.group.visible = this.assemblyActive && nearCampusMesh;
      if (a.rig.group.visible) a.rig.animate('idle', dt, 0);
    }

    const lerpYaw = (cur, target, factor) => {
      const diff = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      return cur + diff * Math.min(1, factor);
    };

    // Animate Canteen Kitchen Staff, Principal & Peon smoothly (lock onto player until Bye)
    for (const s of this.specialNPCs) {
      s.rig.group.visible = nearCampusMesh;
      if (!nearCampusMesh) continue;
      if (s.greetCooldown > 0) s.greetCooldown = Math.max(0, s.greetCooldown - dt);
      if (!playerPos || playerPos.distanceTo(s.pos) < 35) {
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
      if (!tr.rig.group.visible) continue;
      if (playerPos && playerPos.distanceTo(tr.pos) < 28) {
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
