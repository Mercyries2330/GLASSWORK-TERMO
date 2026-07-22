/* GLASSWORK · Концепция II — «Анатомия точности»
   Макро-узел фасадной стойки Schüco: инерционное вращение за курсором,
   exploded view, чертёж, термограмма, статика, масштаб «мм → башня». */

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const canvas = document.getElementById('scene');
const wfade = document.getElementById('wfade');
const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const deg = THREE.MathUtils.radToDeg;

/* ---------- renderer / scene ---------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f4f2);
const bgTarget = new THREE.Color(0xf4f4f2);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 2000);
camera.position.set(0.2, 0.4, 9.4);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(6, 10, 8); scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8f2, 1.3); rim.position.set(-8, 4, -6); scene.add(rim);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9096, 0.55));

/* ---------- материалы ---------- */
const alu = new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.85, roughness: 0.32 });
const aluDark = new THREE.MeshStandardMaterial({ color: 0x585f66, metalness: 0.8, roughness: 0.4 });
const poly = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.9 });
const epdm = new THREE.MeshStandardMaterial({ color: 0x0b0d0f, roughness: 0.95 });
const steel = new THREE.MeshStandardMaterial({ color: 0x9aa2ab, metalness: 0.95, roughness: 0.25 });
const glassPhys = () => new THREE.MeshPhysicalMaterial({
  color: 0xf2f6f7, metalness: 0, roughness: 0.05, transmission: 0.92, ior: 1.5, thickness: 0.12, envMapIntensity: 1.3 });
const bpMat = new THREE.MeshBasicMaterial({ color: 0xfbfbfa, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
const edgeMat = new THREE.LineBasicMaterial({ color: 0x2a3644 });

/* ---------- узел (1 unit = 40 мм) ---------- */
const node = new THREE.Group();
node.position.set(1.35, 0, 0);
node.scale.setScalar(0.85);
scene.add(node);

const meshes = [];               // все меши узла
const edges = [];                // контуры для чертежа
function box(w, h, d, mat, x, y, z, parent, thermo) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); parent.add(m);
  m.userData.orig = mat; m.userData.thermo = thermo || 0x9fb6d0;
  meshes.push(m);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), edgeMat);
  e.visible = false; m.add(e); edges.push(e);
  return m;
}
function mullionGeom() {
  const t = 0.14, sh = new THREE.Shape();
  sh.moveTo(-0.625, -3.2); sh.lineTo(0.625, -3.2); sh.lineTo(0.625, 0); sh.lineTo(-0.625, 0); sh.closePath();
  [[-3.06, -1.67], [-1.53, -0.14]].forEach(([a, b]) => {
    const h = new THREE.Path();
    h.moveTo(-0.625 + t, a); h.lineTo(0.625 - t, a); h.lineTo(0.625 - t, b); h.lineTo(-0.625 + t, b); h.closePath();
    sh.holes.push(h);
  });
  const g = new THREE.ExtrudeGeometry(sh, { depth: 3, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  g.translate(0, 0, -1.5); return g;
}

/* части узла: [группа, экспл. смещение, имя, спецификация] */
const parts = [];
function part(offset, name, sub) {
  const g = new THREE.Group(); node.add(g);
  const p = { g, off: new THREE.Vector3(...offset), cur: 0, target: 0, name, sub };
  parts.push(p); return p;
}
/* 1 · стойка + внутренние уплотнители */
const pMull = part([0, -1.0, 0], 'Стойка 50×130', 'EN AW-6060 T66 · Ix 246 см⁴');
{
  const m = new THREE.Mesh(mullionGeom(), alu);
  m.userData.orig = alu; m.userData.thermo = 0xe8622e; meshes.push(m); pMull.g.add(m);
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 28), edgeMat);
  e.visible = false; m.add(e); edges.push(e);
  box(0.25, 0.22, 3, epdm, -0.5, 0.11, 0, pMull.g, 0xd8542a);
  box(0.25, 0.22, 3, epdm, 0.5, 0.11, 0, pMull.g, 0xd8542a);
}
/* 2 · термоизолятор */
const pIso = part([0, 0.62, 0], 'Термоизолятор', 'полиамид PA66 GF25 · разрыв моста');
box(0.5, 1.34, 3, poly, 0, 0.89, 0, pIso.g, 0x2fb268);
/* 3-4 · стеклопакеты L/R */
const paneY = [0.42, 0.95, 1.48];
const unitL = { panes: [], spacers: [] }, unitR = { panes: [], spacers: [] };
const pGlassL = part([-1.6, 0, 0], 'Стеклопакет 52 мм', '4-16Ar-4-16Ar-4 · Ug 0.5');
const pGlassR = part([1.6, 0, 0], 'Стеклопакет 52 мм', 'триплекс / мультифункциональное');
[[pGlassL, -1.85, unitL], [pGlassR, 1.85, unitR]].forEach(([p, cx, unit]) => {
  paneY.forEach((y, i) => unit.panes.push(
    box(2.9, 0.14, 3, glassPhys(), cx, y, 0, p.g, [0xe89a4e, 0xa8bdd4, 0x4d86e4][i])));
  [0.68, 1.21].forEach((y) => unit.spacers.push(
    box(0.12, 0.36, 3, steel, cx + (cx < 0 ? 1.39 : -1.39), y, 0, p.g, 0x74a4ea)));
  box(0.16, 1.3, 3, epdm, cx + (cx < 0 ? 1.47 : -1.47), 0.95, 0, p.g, 0x223140);
});
/* 5 · винты */
const pScrew = part([0, 1.1, 0], 'Винты A2', 'шаг 250 мм · момент 4 Н·м');
[-1, 0, 1].forEach((z) => {
  const s = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.3, 12), steel);
  s.position.set(0, 0.55, z); s.userData.orig = steel; s.userData.thermo = 0x74a4ea;
  meshes.push(s); pScrew.g.add(s);
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 12), steel);
  h.position.set(0, 1.72, z); h.userData.orig = steel; h.userData.thermo = 0x74a4ea;
  meshes.push(h); pScrew.g.add(h);
});
/* 6 · прижимная планка + её уплотнители */
const pPlate = part([0, 1.7, 0], 'Прижимная планка', 'клеммный профиль · EPDM два контура');
box(1.25, 0.2, 3, aluDark, 0, 1.78, 0, pPlate.g, 0x3f7ce4);
box(0.22, 0.16, 3, epdm, -0.45, 1.62, 0, pPlate.g, 0x35619e);
box(0.22, 0.16, 3, epdm, 0.45, 1.62, 0, pPlate.g, 0x35619e);
/* 7 · крышка */
const pCap = part([0, 2.5, 0], 'Крышка 50 мм', 'видимая линия фасада · RAL на выбор');
box(1.25, 0.16, 3, alu, 0, 2.06, 0, pCap.g, 0x2f66d8);
box(0.14, 0.34, 3, alu, -0.555, 1.88, 0, pCap.g, 0x2f66d8);
box(0.14, 0.34, 3, alu, 0.555, 1.88, 0, pCap.g, 0x2f66d8);

node.rotation.set(-0.28, 0.55, 0);

/* мягкая тень под узлом */
{
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const cx = cv.getContext('2d');
  const gr = cx.createRadialGradient(128, 128, 10, 128, 128, 128);
  gr.addColorStop(0, 'rgba(23,26,29,.32)'); gr.addColorStop(1, 'rgba(23,26,29,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; sh.position.set(1.35, -3.1, 0); scene.add(sh);
}

/* размерные линии (чертёж) */
const dims = new THREE.Group(); dims.visible = false; node.add(dims);
{
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    -0.625, 2.5, 0, -0.625, 2.8, 0,  0.625, 2.5, 0, 0.625, 2.8, 0,  -0.625, 2.68, 0, 0.625, 2.68, 0,
    1.05, 0, 0, 1.35, 0, 0,  1.05, -3.2, 0, 1.35, -3.2, 0,  1.22, 0, 0, 1.22, -3.2, 0,
  ]), 3));
  dims.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2a3644 })));
}
const dimAnchors = [
  { el: null, text: '50 мм', local: new THREE.Vector3(0, 2.95, 0) },
  { el: null, text: '130 мм', local: new THREE.Vector3(1.5, -1.6, 0) },
];

/* термо-режим: частицы холода/тепла */
function flow(n, area, color, op) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = lerp(area.x[0], area.x[1], Math.random());
    pos[i * 3 + 1] = lerp(area.y[0], area.y[1], Math.random());
    pos[i * 3 + 2] = lerp(area.z[0], area.z[1], Math.random());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size: 0.07, transparent: true, opacity: op, depthWrite: false }));
  p.visible = false; node.add(p); return p;
}
const coldPts = flow(280, { x: [-2.6, 2.6], y: [2.6, 6], z: [-1.4, 1.4] }, 0x3f7ce4, 0.65);
const warmPts = flow(160, { x: [-2.6, 2.6], y: [-6, -3.4], z: [-1.4, 1.4] }, 0xe8622e, 0.5);

/* статика: стрелки ветра */
const arrows = new THREE.Group(); arrows.visible = false; node.add(arrows);
const arrowMat = new THREE.MeshBasicMaterial({ color: 0xe84e10 });
for (let i = 0; i < 6; i++) {
  const a = new THREE.Group();
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 8), arrowMat); sh.position.y = 0.75;
  const cn = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.36, 10), arrowMat); cn.rotation.x = Math.PI; cn.position.y = 0.05;
  a.add(sh, cn);
  a.position.set(-2.4 + (i % 3) * 2.4, 3.1, -1 + Math.floor(i / 3) * 2);
  a.userData.i = i; arrows.add(a);
}

/* ---------- мир «Масштаб»: фасад башни (y −500) ---------- */
const FY = -500;
const facade = new THREE.Group(); facade.position.y = FY; scene.add(facade);
{
  const slab = new THREE.Mesh(new THREE.BoxGeometry(21, 30, 0.24),
    new THREE.MeshPhysicalMaterial({ color: 0xbfd4de, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.42, envMapIntensity: 1.3 }));
  slab.position.z = -0.35; facade.add(slab);
  const back = new THREE.Mesh(new THREE.BoxGeometry(20.6, 29.6, 6), new THREE.MeshStandardMaterial({ color: 0x2e343a, roughness: 0.9 }));
  back.position.z = -3.7; facade.add(back);
  const vGeo = new THREE.BoxGeometry(0.1, 30, 0.14), hGeo = new THREE.BoxGeometry(21, 0.1, 0.14);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x565d64, metalness: 0.8, roughness: 0.35 });
  const vI = new THREE.InstancedMesh(vGeo, capMat, 15), hI = new THREE.InstancedMesh(hGeo, capMat, 21);
  const M = new THREE.Matrix4();
  for (let i = 0; i < 15; i++) { M.setPosition(-10.5 + i * 1.5, 0, 0); vI.setMatrixAt(i, M); }
  for (let j = 0; j < 21; j++) { M.setPosition(0, -15 + j * 1.5, 0.02); hI.setMatrixAt(j, M); }
  facade.add(vI, hI);
  const slabMat = new THREE.MeshStandardMaterial({ color: 0x22272c, roughness: 0.9 });
  for (let f = 0; f < 10; f++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(20.8, 0.35, 0.2), slabMat);
    s.position.set(0, -14 + f * 3, -0.75); facade.add(s);
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.MeshStandardMaterial({ color: 0xcdd1d3, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -15.15; facade.add(ground);
  const ctx = new THREE.MeshStandardMaterial({ color: 0xb9bfc3, roughness: 0.95 });
  [[-28, 9, -20, 10, 18], [26, 7, -26, 12, 14], [-20, 12, -46, 14, 24], [34, 5, -8, 8, 10]].forEach(([x, , z, w, h]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), ctx);
    b.position.set(x, -15 + h / 2, z); facade.add(b);
  });
}

/* ---------- мир «Производство» (y −1000) ---------- */
const KY = -1000;
const factory = new THREE.Group(); factory.position.y = KY; scene.add(factory);
let sheet, sheetGlow;
{
  const floor = new THREE.Mesh(new THREE.BoxGeometry(64, 0.3, 26), new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.4, metalness: 0.3 }));
  floor.position.y = -0.15; factory.add(floor);
  const wallB = new THREE.Mesh(new THREE.BoxGeometry(64, 9, 0.3), new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.95 }));
  wallB.position.set(0, 4.5, -12); factory.add(wallB);
  const body = new THREE.Mesh(new THREE.BoxGeometry(9, 2.6, 4.6), new THREE.MeshStandardMaterial({ color: 0x2a2f35, metalness: 0.6, roughness: 0.5 }));
  body.position.set(-3, 1.3, 0); factory.add(body);
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x331508, emissive: 0xff8a3a, emissiveIntensity: 3.4 });
  [[1.53, 0], [-7.53, 0]].forEach(([x, z]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.0, 3.5), mouthMat);
    m.position.set(x, 1.0, z); factory.add(m);
  });
  const glow = new THREE.PointLight(0xff7a26, 140, 34, 2); glow.position.set(-3, 1.6, 0); factory.add(glow);
  const fill = new THREE.PointLight(0x6f89a8, 50, 40, 2); fill.position.set(9, 4.5, 9); factory.add(fill);
  const rollMat = new THREE.MeshStandardMaterial({ color: 0x3a4148, metalness: 0.85, roughness: 0.3 });
  for (let x = -14; x <= 14; x += 1.1) {
    if (x > -7.6 && x < 1.6) continue;
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.8, 12), rollMat);
    r.rotation.x = Math.PI / 2; r.position.set(x, 0.55, 0); factory.add(r);
  }
  sheet = new THREE.Mesh(new THREE.BoxGeometry(6, 0.08, 3.2), new THREE.MeshPhysicalMaterial({
    color: 0xdff0ee, roughness: 0.06, transmission: 0.9, thickness: 0.06,
    emissive: 0xff6a1a, emissiveIntensity: 0, envMapIntensity: 1.2 }));
  sheet.position.set(-13, 0.72, 0); factory.add(sheet);
  sheetGlow = sheet.material;
}

/* ---------- режимы ---------- */
const thermoCache = new Map();
function thermoMat(hex) {
  if (!thermoCache.has(hex))
    thermoCache.set(hex, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, emissive: hex, emissiveIntensity: 0.22 }));
  return thermoCache.get(hex);
}
let mode = 'real', userMode = 'real';
function applyMode(m) {
  mode = m;
  meshes.forEach((msh) => {
    msh.material = m === 'blueprint' ? bpMat : m === 'thermo' ? thermoMat(msh.userData.thermo) : msh.userData.orig;
  });
  edges.forEach((e) => (e.visible = m === 'blueprint'));
  dims.visible = m === 'blueprint';
  arrows.visible = m === 'statics';
  coldPts.visible = warmPts.visible = m === 'thermo';
  dimAnchors.forEach((d) => d.el && d.el.classList.toggle('on', m === 'blueprint'));
}

/* ---------- теги деталей ---------- */
const tagsBox = document.getElementById('tags');
parts.forEach((p) => {
  const el = document.createElement('div');
  el.className = 'tag'; el.innerHTML = `<b>${p.name}</b><span>${p.sub}</span><i></i>`;
  tagsBox.appendChild(el); p.el = el;
});
dimAnchors.forEach((d) => {
  const el = document.createElement('div');
  el.className = 'tag dim'; el.innerHTML = `<b>${d.text}</b>`;
  tagsBox.appendChild(el); d.el = el;
});
const V = new THREE.Vector3();
function place(el, obj, local) {
  V.copy(local); obj.localToWorld(V); V.project(camera);
  el.style.left = ((V.x * 0.5 + 0.5) * innerWidth) + 'px';
  el.style.top = ((-V.y * 0.5 + 0.5) * innerHeight) + 'px';
}

/* ---------- взаимодействие ---------- */
const ptr = { x: 0, y: 0, cx: 0, cy: 0, ndc: new THREE.Vector2() };
addEventListener('pointermove', (e) => {
  ptr.x = (e.clientX / innerWidth) * 2 - 1;
  ptr.y = -((e.clientY / innerHeight) * 2 - 1);
  ptr.ndc.set(ptr.x, ptr.y);
});
const raycaster = new THREE.Raycaster();
let hoverPart = null;
addEventListener('dblclick', () => {
  if (document.body.classList.contains('lab-open')) return;
  if (uiState.ch !== 0 && uiState.ch !== 6) return;
  userMode = mode === 'blueprint' ? 'real' : 'blueprint';
  applyMode(userMode);
  document.querySelectorAll('[data-group="mode"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === userMode));
});

/* ---------- инженерный стол ---------- */
let userExplode = 0;
$('#explode-ctl').addEventListener('input', (e) => (userExplode = e.target.value / 100));
const UNITS = {
  double:   { ug: '1.0', rw: '34 дБ', g: '63%' },
  triple:   { ug: '0.5', rw: '42 дБ', g: '50%' },
  acoustic: { ug: '0.6', rw: '47 дБ', g: '48%' },
};
let unitName = 'triple';
document.querySelectorAll('#bench .row[data-group]').forEach((row) => {
  row.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    row.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    if (row.dataset.group === 'mode') { userMode = b.dataset.v; applyMode(userMode); }
    if (row.dataset.group === 'unit') {
      unitName = b.dataset.v;
      [unitL, unitR].forEach((u) => {
        u.panes[1].visible = unitName !== 'double';
        u.spacers[0].visible = true;
        u.spacers[1].visible = unitName !== 'double';
        u.panes[2].scale.y = unitName === 'acoustic' ? 1.55 : 1;
      });
      const U = UNITS[unitName];
      $('#m-ug').textContent = 'Ug ' + U.ug; $('#m-rw').textContent = 'Rw ' + U.rw; $('#m-g').textContent = 'g ' + U.g;
    }
  });
});
$('#dl-spec').addEventListener('click', () => {
  const U = UNITS[unitName];
  const txt = [
    'GLASSWORK — спецификация узла (демо-конфигуратор)',
    '=================================================',
    'Система:              Schüco FWS 50 · стойка 50×130 мм',
    'Стеклопакет:          ' + { double: '4-16Ar-4', triple: '4-16Ar-4-16Ar-4', acoustic: '6-16Ar-4-12Ar-4' }[unitName],
    'Ug:                   ' + U.ug + ' Вт/м²K',
    'Звукоизоляция Rw:     ' + U.rw,
    'Солнечный фактор g:   ' + U.g,
    'Ветровая нагрузка:    1.2 кПа · прогиб ≤ L/300',
    'Термоизолятор:        полиамид PA66 GF25',
    '',
    'glasswork.am · Ереван · Тбилиси · Дубай',
  ].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' }));
  a.download = 'glasswork-node-spec.txt'; a.click();
  toast('Спецификация сформирована.');
});
$('#dl-dwg').addEventListener('click', () =>
  toast('Комплект DWG вышлем на почту — оставьте контакт в конце страницы.'));

/* ветер */
const windCtl = $('#wind');
let windV = 0.55;
windCtl.addEventListener('input', () => {
  windV = windCtl.value / 100;
  const kpa = (windV * 1.2).toFixed(2), mm = (windV * 1.2 * 7.7).toFixed(1).replace('.', ',');
  $('#wind-val').textContent = `${kpa} кПа · прогиб ${mm} мм`;
});
windCtl.dispatchEvent(new Event('input'));

/* ---------- скролл-режиссура ---------- */
const chapters = [...document.querySelectorAll('.chapter')];
let ranges = [];
const layout = () => {
  ranges = chapters.map((s) => ({ a: s.offsetTop, b: Math.max(s.offsetTop + s.offsetHeight - innerHeight, s.offsetTop + 1) }));
};
layout();
let smoothY = 0, globalExplode = 0;
const camPos = new THREE.Vector3(0.2, 0.4, 9.4), camLook = new THREE.Vector3(1.0, -0.2, 0);
const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
const CAMS = [
  { a: v3(0.2, 0.4, 9.4), b: v3(0.6, 0.6, 9.0), la: v3(1.0, -0.2, 0), lb: v3(1.1, -0.1, 0) },
  { a: v3(0.6, 0.6, 9.0), b: v3(1.0, 1.0, 11.2), la: v3(1.1, -0.1, 0), lb: v3(1.35, 0.2, 0) },
  { a: v3(1.0, 1.0, 11.2), b: v3(2.5, 0.3, 8.4), la: v3(1.35, 0.2, 0), lb: v3(1.35, 0.3, 0) },
  { a: v3(2.5, 0.3, 8.4), b: v3(-0.7, 1.5, 10.4), la: v3(1.35, 0.3, 0), lb: v3(1.35, -0.1, 0) },
];
const rotTargets = [
  { x: -0.28, y: 0.55 }, { x: -0.18, y: 0.9 }, { x: -0.1, y: 0.32 }, { x: -0.3, y: 0.8 },
  null, null, { x: -0.24, y: 0.5 },
];
const uiState = { ch: -1, counters: false, tags: -1 };

function updateChapter(y, t) {
  let ch = ranges.length - 1, u = 1;
  if (ranges[ranges.length - 1].b <= 2) { ch = 0; u = 0; }
  else for (let i = 0; i < ranges.length; i++)
    if (y < ranges[i].b || i === ranges.length - 1) {
      ch = i; u = clamp((y - ranges[i].a) / (ranges[i].b - ranges[i].a), 0, 1); break;
    }
  let fade = 0;
  bgTarget.set(0xf4f4f2);

  if (ch <= 3) {
    const C = CAMS[ch];
    camPos.lerpVectors(C.a, C.b, sm(0, 1, u));
    camLook.lerpVectors(C.la, C.lb, sm(0, 1, u));
    if (ch === 3) fade = sm(0.93, 1, u);
  } else if (ch === 4) {
    bgTarget.set(0xdfe6ec);
    fade = 1 - sm(0.02, 0.09, u) + sm(0.93, 1, u);
    if (u < 0.45) {
      const t2 = sm(0, 0.45, u);
      camPos.lerpVectors(v3(0.9, FY + 3.4, 2.4), v3(4.5, FY + 4.5, 17), t2);
      camLook.lerpVectors(v3(0.75, FY + 2.8, 0), v3(0, FY, 0), t2);
    } else {
      const t2 = sm(0.45, 1, u);
      camPos.lerpVectors(v3(4.5, FY + 4.5, 17), v3(14, FY + 8, 46), t2);
      camLook.set(0, FY - lerp(0, 2, t2), 0);
    }
  } else if (ch === 5) {
    bgTarget.set(0x191c20);
    fade = 1 - sm(0.02, 0.09, u) + sm(0.93, 1, u);
    const t2 = sm(0, 1, u);
    camPos.lerpVectors(v3(-7, KY + 2.6, 11.5), v3(6, KY + 1.7, 8), t2);
    camLook.lerpVectors(v3(-3, KY + 1.2, 0), v3(0, KY + 0.8, 0), t2);
  } else if (ch === 6) {
    fade = 1 - sm(0.02, 0.09, u);
    camPos.lerpVectors(v3(0.4, 0.5, 9.8), v3(0.6, 0.5, 9.2), sm(0, 1, u));
    camLook.set(1.35, -0.15, 0);
  }
  wfade.style.opacity = clamp(fade, 0, 1).toFixed(3);

  /* режимы и explode по главам */
  const autoMode = ch === 2 ? 'thermo' : ch === 3 ? 'statics' : (ch === 0 || ch === 6) ? userMode : 'real';
  if (autoMode !== mode) applyMode(autoMode);
  globalExplode = ch === 1 ? sm(0.06, 0.72, u) * (1 - sm(0.88, 1, u)) : ch === 6 ? userExplode : 0;

  /* вращение узла */
  const rt = rotTargets[ch];
  const k = 0.035;
  if (ch === 0 || ch === 6) {
    node.rotation.y += ((rt.y + ptr.cx * 0.55) - node.rotation.y) * k;
    node.rotation.x += ((rt.x - ptr.cy * 0.3) - node.rotation.x) * k;
  } else if (rt) {
    node.rotation.y += (rt.y - node.rotation.y) * k;
    node.rotation.x += (rt.x - node.rotation.x) * k;
  } else if (ch === 1) {
    node.rotation.y += ((0.45 + u * 0.9) - node.rotation.y) * k;
  }
  node.rotation.z = Math.sin(t * 0.5) * 0.015;
  node.position.y = Math.sin(t * 0.7) * 0.05;

  /* DOM-состояния */
  if (ch !== uiState.ch) {
    uiState.ch = ch;
    chapters.forEach((s, i) => { const c = s.querySelector('.copy'); if (c) c.classList.toggle('show', i === ch); });
    $('#bench').classList.toggle('on', ch === 6);
    $('.hint').style.opacity = ch === 0 ? 1 : 0;
  }
  if (ch === 4 && u > 0.4 && !uiState.counters) { uiState.counters = true; runCounters(); }

  /* теги: в главе разбора — каскадом; иначе — по ховеру */
  parts.forEach((p, i) => {
    const staged = ch === 1 && globalExplode > 0.22 + i * 0.07;
    p.el.classList.toggle('on', staged || hoverPart === p);
  });
}

function runCounters() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = +el.dataset.count, t0 = performance.now();
    const step = (now) => {
      const t = clamp((now - t0) / 1400, 0, 1);
      el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3))).toLocaleString('ru-RU');
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

let toastTimer;
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
$('#lead').addEventListener('submit', (e) => {
  e.preventDefault(); toast('Запрос принят. Расчёт узла придёт в течение двух рабочих дней.'); e.target.reset();
});

/* ---------- цикл ---------- */
const clock = new THREE.Clock();
let layoutKey = '';
function layoutCheck() {
  const key = innerWidth + 'x' + innerHeight + 'x' + document.body.scrollHeight;
  if (key === layoutKey || innerHeight === 0) return;
  layoutKey = key;
  camera.aspect = innerWidth / Math.max(innerHeight, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, Math.max(innerHeight, 1));
  layout();
}
let simT = 0;
function frame(dt) {
  layoutCheck();
  simT += dt; const t = simT;
  smoothY = lerp(smoothY, scrollY, 1 - Math.pow(0.001, dt));
  ptr.cx = lerp(ptr.cx, ptr.x, 1 - Math.pow(0.02, dt));
  ptr.cy = lerp(ptr.cy, ptr.y, 1 - Math.pow(0.02, dt));

  /* ховер-рейкаст только в интерактивных главах */
  hoverPart = null;
  if (uiState.ch === 0 || uiState.ch === 6) {
    raycaster.setFromCamera(ptr.ndc, camera);
    const hit = raycaster.intersectObjects(meshes, false)[0];
    if (hit) hoverPart = parts.find((p) => p.g === hit.object.parent || p.g === hit.object.parent?.parent);
  }

  updateChapter(smoothY, t);

  /* explode: цель на часть */
  parts.forEach((p) => {
    p.target = Math.max(globalExplode, hoverPart === p ? 0.45 : 0);
    p.cur = lerp(p.cur, p.target, 1 - Math.pow(0.005, dt));
    p.g.position.copy(p.off).multiplyScalar(p.cur);
  });

  /* термо-поток */
  if (coldPts.visible) {
    [[coldPts, -1.6, 1.1, 6], [warmPts, 1.0, -0.4, -6]].forEach(([pts, vy, stopY, resetY]) => {
      const a = pts.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        a.array[i * 3 + 1] += vy * dt;
        if ((vy < 0 && a.array[i * 3 + 1] < stopY) || (vy > 0 && a.array[i * 3 + 1] > stopY)) a.array[i * 3 + 1] = resetY;
      }
      a.needsUpdate = true;
    });
  }
  /* статика: пульс стрелок + «дыхание» стекла */
  if (arrows.visible) {
    arrows.children.forEach((a) => (a.position.y = 3.1 + Math.sin(t * 2.4 + a.userData.i) * 0.14 * (0.3 + windV)));
    const f = windV * 0.02;
    pGlassL.g.rotation.z = Math.sin(t * 2.1) * f;
    pGlassR.g.rotation.z = -Math.sin(t * 2.1) * f;
  } else { pGlassL.g.rotation.z = pGlassR.g.rotation.z = 0; }

  /* производство: лист сквозь печь */
  sheet.position.x = -14 + ((t * 2.1) % 28);
  sheetGlow.emissiveIntensity = clamp(1 - Math.abs(sheet.position.x + 3) / 5, 0, 1) * 2.4;

  scene.background.lerp(bgTarget, 1 - Math.pow(0.02, dt));
  camera.position.copy(camPos).add(new THREE.Vector3(ptr.cx * 0.15, ptr.cy * 0.1, 0));
  camera.lookAt(camLook);

  /* теги и размеры */
  parts.forEach((p) => { if (p.el.classList.contains('on')) place(p.el, p.g, new THREE.Vector3(0, 1.2, 0)); });
  if (dims.visible) dimAnchors.forEach((d) => place(d.el, node, d.local));

  /* readout */
  $('#readout').textContent =
    `α ${(deg(node.rotation.x) >= 0 ? '+' : '') + deg(node.rotation.x).toFixed(1)}° · ` +
    `β ${(deg(node.rotation.y) >= 0 ? '+' : '') + deg(node.rotation.y).toFixed(1)}° · ` +
    `explode ${parts[0].cur.toFixed(2)}`;

  if (!document.body.classList.contains('lab-open')) renderer.render(scene, camera);
}
function tick() { frame(Math.min(clock.getDelta(), 0.05)); requestAnimationFrame(tick); }
/* отладочный API: мгновенный прыжок к главе + ручной прогон кадров */
window.__gw = {
  jump(i, u = 0.5) {
    const r = ranges[i], y = Math.round(r.a + (r.b - r.a) * u);
    const el = document.documentElement, prev = el.style.scrollBehavior;
    el.style.scrollBehavior = 'auto';
    scrollTo(0, y); smoothY = y; frame(1 / 60);
    el.style.scrollBehavior = prev;
  },
  step(n = 1) { for (let k = 0; k < n; k++) frame(1 / 60); },
};

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  layout();
});

document.documentElement.style.scrollBehavior = 'smooth';
document.querySelector('#hero .copy').classList.add('show');
tick();
setTimeout(() => $('#loader').classList.add('off'), 900);

/* deep-link: ?ch=N&u=0..1 — прыжок к главе при загрузке */
const q = new URLSearchParams(location.search);
if (q.has('ch')) {
  const tryJump = () => {
    if (innerHeight === 0) { setTimeout(tryJump, 120); return; }
    document.documentElement.style.scrollBehavior = 'auto';
    window.__gw.step(2);
    window.__gw.jump(+q.get('ch'), q.has('u') ? +q.get('u') : 0.5);
    window.__gw.step(4);
    document.documentElement.style.scrollBehavior = 'smooth';
  };
  addEventListener('load', () => setTimeout(tryJump, 80));
}
