/* GLASSWORK · Термолаборатория
   Интерактивные термоузлы: реальный сеточный решатель теплопроводности,
   изотермы, конденсат и наледь. 2D-canvas, без зависимостей. */

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

/* ═══════════ каталоги ═══════════ */

const TI = 22, DEW = 11.1; // интерьер +22° / 50% RH → точка росы 11.1°

const CITIES = {
  yerevan:     { name: 'Ереван',     te: -15, snow: 0.25, wind: 0.30, note: '990 м' },
  dilijan:     { name: 'Дилижан',    te: -22, snow: 0.60, wind: 0.50, note: '1250 м' },
  tsaghkadzor: { name: 'Цахкадзор',  te: -28, snow: 1.00, wind: 0.85, note: '1841 м' },
};

const BRANDS = { schueco: 'Schüco', cortizo: 'CORTIZO', saray: 'SARAY' };

const SERIES = [
  { id: 'aws75',  brand: 'schueco', cat: 'window', name: 'AWS 75.SI+',        uf: 1.2, depth: 75 },
  { id: 'aws50',  brand: 'schueco', cat: 'window', name: 'AWS 50.NI · хол.',  uf: 5.6, depth: 50, cold: true },
  { id: 'ads75',  brand: 'schueco', cat: 'door',   name: 'ADS 75 HD.HI',      uf: 1.6, depth: 75 },
  { id: 'fws50s', brand: 'schueco', cat: 'facade', name: 'FWS 50.SI',         uf: 0.9, depth: 130 },
  { id: 'fws50',  brand: 'schueco', cat: 'facade', name: 'FWS 50',            uf: 1.6, depth: 130 },
  { id: 'cor70',  brand: 'cortizo', cat: 'window', name: 'COR 70 Industrial', uf: 1.3, depth: 70 },
  { id: 'cor60',  brand: 'cortizo', cat: 'window', name: 'COR 60',            uf: 2.4, depth: 60 },
  { id: 'mill',   brand: 'cortizo', cat: 'door',   name: 'Millenium Plus',    uf: 2.0, depth: 80 },
  { id: 'tp52',   brand: 'cortizo', cat: 'facade', name: 'TP 52',             uf: 1.8, depth: 120 },
  { id: 's64',    brand: 'saray',   cat: 'window', name: 'S64 Isı',           uf: 1.9, depth: 64 },
  { id: 's50',    brand: 'saray',   cat: 'window', name: 'S50 · холодная',    uf: 5.8, depth: 50, cold: true },
  { id: 'sd75',   brand: 'saray',   cat: 'door',   name: 'SD 75',             uf: 2.2, depth: 75 },
  { id: 'sf50',   brand: 'saray',   cat: 'facade', name: 'SF 50',             uf: 2.3, depth: 120 },
];

const GLASS = {
  mono: { name: 'Моностекло 6',      ug: 5.8, panes: 1 },
  dgu:  { name: '4-16-4',            ug: 2.7, panes: 2 },
  lowe: { name: '4-16Ar-4i Low-E',   ug: 1.3, panes: 2, coat: true },
  dgu2: { name: '4-14Ar-4-14Ar-4i',  ug: 0.7, panes: 3, coat: true },
};

const NODES = [
  { id: 'window',   name: 'Окно',   sub: 'узлы примыкания', cat: 'window',
    zones: [['sill', 'Подоконник'], ['jamb', 'Откос'], ['head', 'Перемычка']] },
  { id: 'door',     name: 'Дверь',  sub: 'порог · выход',   cat: 'door' },
  { id: 'facade',   name: 'Фасад СПК', sub: 'стойка · ригель', cat: 'facade' },
  { id: 'nvf',      name: 'НВФ',    sub: 'кронштейн' },
  { id: 'monolith', name: 'Монолит', sub: 'балконная плита' },
];

const BREAK_LABELS = {
  window:   ['Холодный алюминий', 'Терморазрыв 24', 'Терморазрыв 42'],
  door:     ['Холодный алюминий', 'Терморазрыв 24', 'Терморазрыв 42'],
  facade:   ['Без изолятора', 'Изолятор 24', 'Изолятор 42'],
  nvf:      ['Без прокладки', 'Паронит 3 мм', 'Термо-ПТФЭ 10'],
  monolith: ['Плита сплошная', 'Терморазрыв 60', 'Терморазрыв 100'],
};
const BREAK_CAP = { window: 'Профиль', door: 'Профиль', facade: 'Изолятор', nvf: 'Кронштейн', monolith: 'Плита' };
const INSUL_CAP = { window: 'Утепление откоса', door: 'Утепление узла', nvf: 'Утеплитель НВФ', monolith: 'Утепление фасада' };

/* видимость контролов по узлам */
const VIS = {
  window:   { brand: 1, series: 1, brk: 1, glass: 1, insul: 1, joint: 1 },
  door:     { brand: 1, series: 1, brk: 1, glass: 1, insul: 1, joint: 1 },
  facade:   { brand: 1, series: 1, brk: 1, glass: 1 },
  nvf:      { brk: 1, insul: 1 },
  monolith: { brk: 1, insul: 1 },
};

/* ═══════════ материалы ═══════════ */

const MATS = [
  /* k откалиброван: ячейка 25 мм; воздух — плёночные сопротивления Rse/Rsi */
  { id: 'out',      k: 0.55 },                    // улица (BC, Rse ≈ 0.045)
  { id: 'in',       k: 0.19 },                    // интерьер (BC, Rsi ≈ 0.13)
  { id: 'alu',      k: 120, fill: 'rgba(226,231,236,.92)', stroke: '#262d34' },
  { id: 'steel',    k: 45,  fill: 'rgba(158,166,175,.9)',  stroke: '#262d34' },
  { id: 'poly',     k: 0.24, fill: 'rgba(20,24,28,.92)' },
  { id: 'glass',    k: 0.9, fill: 'rgba(190,225,238,.42)', stroke: 'rgba(23,26,29,.75)' },
  { id: 'gas',      k: 0.07, fill: 'rgba(255,255,255,.05)' },
  { id: 'airGap',   k: 0.42, fill: 'rgba(255,255,255,.04)', stroke: 'rgba(23,26,29,.2)', dash: 1 },
  { id: 'foam',     k: 0.045, fill: 'rgba(240,228,170,.30)', pat: 'dots' },
  { id: 'wool',     k: 0.05, fill: 'rgba(250,240,205,.24)', pat: 'hatch' },
  { id: 'concrete', k: 1.8, fill: 'rgba(150,152,150,.34)', pat: 'diag', stroke: 'rgba(23,26,29,.5)' },
  { id: 'brick',    k: 0.8, fill: 'rgba(196,122,92,.26)', pat: 'cross', stroke: 'rgba(23,26,29,.4)' },
  { id: 'wood',     k: 0.16, fill: 'rgba(196,152,92,.55)', stroke: 'rgba(23,26,29,.5)' },
  { id: 'screed',   k: 1.1, fill: 'rgba(172,168,158,.4)', pat: 'diag' },
  { id: 'tape',     k: 0.09, fill: 'rgba(200,176,46,.85)' },
];
const MID = {}; MATS.forEach((m, i) => (MID[m.id] = i));
const KARR = MATS.map((m) => m.k);

/* ═══════════ состояние ═══════════ */

const state = {
  city: 'yerevan', node: 'window', zone: 'jamb',
  brand: 'schueco', series: 'aws75',
  brk: 1, glass: 'dgu', insul: 50, joint: 'foam',
};
const layers = { field: true, iso: true, fx: true };

const seriesOf = () => SERIES.find((s) => s.id === state.series) || SERIES[0];
const cityOf = () => CITIES[state.city];
const nodeOf = () => NODES.find((n) => n.id === state.node);
const hasGlass = () => !!VIS[state.node].glass;

/* ═══════════ сетка и решатель ═══════════ */

const W = 1200, H = 800, GW = 120, GH = 80, CELL = 10;
const N = GW * GH;
const matG = new Uint8Array(N);
const T = new Float32Array(N);
const wL = new Float32Array(N), wR = new Float32Array(N), wU = new Float32Array(N), wD = new Float32Array(N), wS = new Float32Array(N);
const fixed = new Uint8Array(N);

const maskCv = document.createElement('canvas'); maskCv.width = W; maskCv.height = H;
const maskCtx = maskCv.getContext('2d', { willReadFrequently: true });

let MODE = 'visual', CTX = null;

function shape(mat, fn) {
  const c = CTX;
  c.beginPath(); fn(c);
  if (MODE === 'mask') { c.fillStyle = `rgb(${MID[mat] * 16},0,0)`; c.fill(); return; }
  const st = MATS[MID[mat]];
  if (!st.fill) return;
  c.fillStyle = st.fill; c.fill();
  if (st.pat) pattern(c, fn, st.pat);
  if (st.stroke) {
    c.strokeStyle = st.stroke; c.lineWidth = 1.4;
    c.setLineDash(st.dash ? [4, 4] : []);
    c.stroke(); c.setLineDash([]);
  }
}
const rect = (mat, x, y, w, h) => shape(mat, (c) => c.rect(x, y, w, h));

function pattern(c, fn, kind) {
  c.save(); c.beginPath(); fn(c); c.clip();
  c.strokeStyle = 'rgba(23,26,29,.20)'; c.lineWidth = 1; c.beginPath();
  if (kind === 'hatch' || kind === 'diag' || kind === 'cross') {
    const step = kind === 'diag' ? 22 : 12;
    for (let i = -H; i < W + H; i += step) { c.moveTo(i, 0); c.lineTo(i + H, H); }
    if (kind === 'cross') for (let i = -H; i < W + H; i += step) { c.moveTo(i + H, 0); c.lineTo(i, H); }
  } else if (kind === 'dots') {
    for (let y = 4; y < H; y += 14) for (let x = 4 + (y % 28 ? 7 : 0); x < W; x += 14) { c.moveTo(x, y); c.arc(x, y, 1.1, 0, 7); }
    c.fillStyle = 'rgba(23,26,29,.25)'; c.fill();
  }
  c.stroke(); c.restore();
}

/* ═══════════ геометрия узлов ═══════════ */

function airSplit(x) { rect('out', 0, 0, x, H); rect('in', x, 0, W - x, H); }
const glassTh = () => { const g = GLASS[state.glass]; return g.panes * 7 + (g.panes - 1) * 26; };
function inPoly(pts) { rect('out', 0, 0, W, H); shape('in', (c) => { c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]); c.closePath(); }); }

function frameBody(x, y, w, h, vertical) {
  // профиль с терморазрывом: композиция вдоль главной оси (x при vertical=false)
  const bw = state.brk === 0 ? 0 : state.brk === 1 ? 26 : 40;
  const s = seriesOf();
  const cold = state.brk === 0 || s.cold;
  if (vertical) {
    const a = h * 0.38;
    rect('alu', x, y, w, cold ? h : a);
    if (!cold) { rect('poly', x, y + a, w, bw); rect('alu', x, y + a + bw, w, h - a - bw); }
    rect('gas', x + 7, y + 6, w - 14, Math.max(8, a - 14));
    rect('gas', x + 7, y + h - 6 - Math.max(8, h - a - bw - 14), w - 14, Math.max(8, h - a - bw - 14));
  } else {
    const a = w * 0.38;
    rect('alu', x, y, cold ? w : a, h);
    if (!cold) { rect('poly', x + a, y, bw, h); rect('alu', x + a + bw, y, w - a - bw, h); }
    rect('gas', x + 6, y + 7, Math.max(8, a - 14), h - 14);
    rect('gas', x + w - 6 - Math.max(8, w - a - bw - 14), y + 7, Math.max(8, w - a - bw - 14), h - 14);
  }
}

function glassStack(cx, y0, y1) {
  // вертикальные стёкла: пакет по оси x с центром cx, от y0 до y1
  const g = GLASS[state.glass];
  const th = g.panes * 7 + (g.panes - 1) * 26;
  let x = cx - th / 2;
  for (let p = 0; p < g.panes; p++) {
    rect('glass', x, y0, 7, y1 - y0);
    if (MODE === 'visual' && g.coat && p === g.panes - 1) {
      CTX.strokeStyle = 'rgba(60,200,220,.9)'; CTX.lineWidth = 1.6;
      CTX.beginPath(); CTX.moveTo(x + 1.5, y0); CTX.lineTo(x + 1.5, y1); CTX.stroke();
    }
    if (p < g.panes - 1) { rect('gas', x + 7, y0, 26, y1 - y0); x += 33; }
  }
  return th;
}

function drawWindowNode() {
  const zone = state.node === 'window' ? state.zone : 'sill';
  const top = zone !== 'sill';
  const t = state.insul * 1.6;
  const gIn = 586 + glassTh() / 2 - 2;   // граница сред — чуть внутри крайнего стекла
  if (top) inPoly([[740, 0], [740, 310], [640, 310], [640, 426], [gIn, 426], [gIn, 800], [1200, 800], [1200, 0]]);
  else inPoly([[740, 800], [740, 490], [640, 490], [640, 374], [gIn, 374], [gIn, 0], [1200, 0], [1200, 800]]);
  const wy0 = top ? 0 : 490, wy1 = top ? 310 : 800;
  rect('brick', 340, wy0, 400, wy1 - wy0);
  if (zone === 'head') rect('concrete', 340, 240, 400, 70);
  if (t > 2) {
    rect('wool', 340 - t, wy0, t, wy1 - wy0);
    if (state.insul >= 30) rect('wool', 340, top ? 310 : 464, 180, 26); // заведение на откос
  }
  const jy = top ? 310 : 464, fy = top ? 336 : 374;
  const jm = state.joint === 'none' ? 'airGap' : 'foam';
  rect(jm, 520, jy, 120, 26);
  if (state.joint === 'full') { rect('tape', 520, jy, 9, 26); rect('tape', 631, jy, 9, 26); }
  frameBody(520, fy, 120, 90, false);
  const spacer = GLASS[state.glass].coat ? 'poly' : 'alu';
  if (top) { glassStack(586, 426, 800); rect(spacer, 573, 426, 26, 9); }
  else { glassStack(586, 0, 374); rect(spacer, 573, 365, 26, 9); }
  if (zone === 'sill') {
    rect('wood', 640, 366, 220, 12);          // подоконник
    rect('alu', 330, 380, 190, 6);            // отлив
  }
}

function drawDoorNode() {
  const t = state.insul * 1.2;
  const gIn = 586 + glassTh() / 2 - 2;
  inPoly([[gIn, 0], [gIn, 530], [640, 530], [640, 610], [1200, 610], [1200, 0]]);
  rect('concrete', 0, 640, 520, 160);         // крыльцо
  rect('concrete', 520, 662, 680, 138);       // плита
  const jm = state.joint === 'none' ? 'airGap' : 'foam';
  rect(jm, 520, 640, 120, 22);                // шов под коробкой
  rect('alu', 500, 620, 160, 22);             // порог — мост
  if (state.brk > 0 && !seriesOf().cold) rect('poly', 552, 620, state.brk === 1 ? 26 : 44, 22);
  frameBody(520, 530, 120, 90, false);
  glassStack(586, 0, 530);
  rect(GLASS[state.glass].coat ? 'poly' : 'alu', 573, 520, 26, 9);
  if (t > 2) rect('wool', 640, 640, 560, Math.max(10, t * 0.5)); // утепление в стяжке
  rect('screed', 640, 610, 560, 30);
  if (state.joint === 'full') { rect('tape', 520, 640, 9, 22); rect('tape', 631, 640, 9, 22); }
}

function drawFacadeNode() {
  const gInF = 478 + glassTh() / 2 - 2;
  rect('out', 0, 0, W, H);
  rect('in', gInF, 0, W - gInF, H);
  const bw = state.brk === 0 ? 0 : state.brk === 1 ? 24 : 40;
  glassStack(478, 0, 340);
  glassStack(478, 460, 800);
  rect('alu', 356, 316, 70, 168);             // крышка
  rect('alu', 426, 330, 16, 140);             // прижимная планка
  rect('steel', 426, 396, 120, 8);            // винт насквозь
  if (bw) rect('poly', 494, 330, bw, 140);
  else rect('alu', 494, 330, 24, 140);
  rect('foam', 442, 334, 52, 20);   // уплотнение фальца сверху
  rect('foam', 442, 446, 52, 20);   // уплотнение фальца снизу
  const mx = 494 + (bw || 24);
  rect('alu', mx, 348, 700 - mx, 104);        // стойка
  rect('gas', mx + 14, 362, 700 - mx - 28, 76);
  const spacer = GLASS[state.glass].coat ? 'poly' : 'alu';
  rect(spacer, 452, 330, 52, 9);
  rect(spacer, 452, 461, 52, 9);
}

function drawNvfNode() {
  const t = Math.max(6, state.insul * 1.6);
  airSplit(820);
  rect('concrete', 700, 0, 250, 800);         // несущая стена
  rect('wool', 700 - t, 0, t, 800);           // утеплитель
  rect('alu', 600, 0, 14, 800);               // облицовка
  rect('airGap', 600, 196, 14, 12);           // открытые швы
  rect('airGap', 600, 592, 14, 12);
  rect('alu', 614, 368, 12, 64);              // вертикаль кронштейна
  rect('alu', 614, 392, 86, 16);              // консоль сквозь утеплитель
  if (state.brk === 1) rect('tape', 692, 386, 8, 28);
  if (state.brk === 2) rect('poly', 686, 384, 14, 32);
  rect('steel', 700, 396, 60, 8);             // анкер
}

function drawMonolithNode() {
  const t = Math.max(4, state.insul * 1.4);
  airSplit(690);
  rect('concrete', 600, 0, 160, 800);         // стена
  rect('wool', 600 - t, 0, t, 800);           // утепление фасада
  rect('concrete', 250, 400, 510, 110);       // плита + балкон
  if (state.brk > 0) rect('poly', 596, 400, state.brk === 1 ? 60 : 100, 110); // терморазрыв
  if (state.insul >= 45) {                    // обёртка балконной плиты
    rect('wool', 250, 374, 350, 26);
    rect('wool', 250, 510, 350, 26);
    rect('wool', 224, 374, 26, 162);
  }
  rect('screed', 760, 384, 440, 16);
  rect('screed', 250, 384, 350, 16);
}

const NODE_DRAW = { window: drawWindowNode, door: drawDoorNode, facade: drawFacadeNode, nvf: drawNvfNode, monolith: drawMonolithNode };

/* ═══════════ растеризация → сетка ═══════════ */

function rasterize() {
  MODE = 'mask'; CTX = maskCtx;
  maskCtx.setTransform(1, 0, 0, 1, 0, 0);
  maskCtx.clearRect(0, 0, W, H);
  NODE_DRAW[state.node]();
  MODE = 'visual';
  const px = maskCtx.getImageData(0, 0, W, H).data;
  const te = cityOf().te;
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const i = gy * GW + gx;
    const p = ((gy * CELL + 5) * W + gx * CELL + 5) * 4;
    matG[i] = clamp(Math.round(px[p] / 16), 0, MATS.length - 1);
    fixed[i] = matG[i] <= 1 ? 1 : 0;
    if (matG[i] === 0) T[i] = te;
    else if (matG[i] === 1) T[i] = TI;
  }
  // веса связей (гармоническое среднее k)
  for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
    const i = gy * GW + gx, kc = KARR[matG[i]];
    const hm = (ka, kb) => (2 * ka * kb) / (ka + kb);
    wL[i] = gx > 0 ? hm(kc, KARR[matG[i - 1]]) : 0;
    wR[i] = gx < GW - 1 ? hm(kc, KARR[matG[i + 1]]) : 0;
    wU[i] = gy > 0 ? hm(kc, KARR[matG[i - GW]]) : 0;
    wD[i] = gy < GH - 1 ? hm(kc, KARR[matG[i + GW]]) : 0;
    wS[i] = wL[i] + wR[i] + wU[i] + wD[i] || 1;
  }
}

function relax(iters) {
  for (let it = 0; it < iters; it++) {
    for (let i = GW + 1; i < N - GW - 1; i++) {
      if (fixed[i]) continue;
      T[i] = (wL[i] * T[i - 1] + wR[i] * T[i + 1] + wU[i] * T[i - GW] + wD[i] * T[i + GW]) / wS[i];
    }
    /* адиабатические границы: срез узла не обменивается теплом через край кадра */
    for (let x = 0; x < GW; x++) {
      if (!fixed[x]) T[x] = T[x + GW];
      if (!fixed[N - GW + x]) T[N - GW + x] = T[N - 2 * GW + x];
    }
    for (let y = 0; y < GH; y++) {
      if (!fixed[y * GW]) T[y * GW] = T[y * GW + 1];
      if (!fixed[y * GW + GW - 1]) T[y * GW + GW - 1] = T[y * GW + GW - 2];
    }
  }
}

/* ═══════════ палитра поля ═══════════ */

const STOPS = [
  [-30, 11, 42, 102], [-15, 45, 111, 214], [0, 127, 212, 240],
  [8, 247, 239, 220], [15, 246, 178, 62], [22, 216, 53, 31], [30, 200, 40, 24],
];
function colorT(t, out) {
  let a = STOPS[0], b = STOPS[STOPS.length - 1];
  for (let i = 0; i < STOPS.length - 1; i++)
    if (t >= STOPS[i][0] && t <= STOPS[i + 1][0]) { a = STOPS[i]; b = STOPS[i + 1]; break; }
  const f = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1);
  out[0] = a[1] + (b[1] - a[1]) * f; out[1] = a[2] + (b[2] - a[2]) * f; out[2] = a[3] + (b[3] - a[3]) * f;
}

const fieldCv = document.createElement('canvas'); fieldCv.width = GW; fieldCv.height = GH;
const fieldCtx = fieldCv.getContext('2d');
const fieldImg = fieldCtx.createImageData(GW, GH);
function renderField() {
  const d = fieldImg.data, c = [0, 0, 0];
  for (let i = 0; i < N; i++) {
    colorT(T[i], c);
    d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255;
  }
  fieldCtx.putImageData(fieldImg, 0, 0);
}

/* изолинии (marching squares) */
function isoSegments(level) {
  const segs = [];
  const at = (x, y) => T[y * GW + x];
  for (let y = 0; y < GH - 1; y++) for (let x = 0; x < GW - 1; x++) {
    const a = at(x, y), b = at(x + 1, y), c2 = at(x + 1, y + 1), dd = at(x, y + 1);
    let m = 0;
    if (a > level) m |= 1; if (b > level) m |= 2; if (c2 > level) m |= 4; if (dd > level) m |= 8;
    if (m === 0 || m === 15) continue;
    const X = x * CELL + 5, Y = y * CELL + 5;
    const ix = (p, q, P, Q) => P + ((level - p) / (q - p || 1)) * (Q - P);
    const e = {
      t: [ix(a, b, X, X + CELL), Y], r: [X + CELL, ix(b, c2, Y, Y + CELL)],
      b: [ix(dd, c2, X, X + CELL), Y + CELL], l: [X, ix(a, dd, Y, Y + CELL)],
    };
    const LUT = { 1: 'lt', 2: 'tr', 3: 'lr', 4: 'rb', 5: 'lt rb', 6: 'tb', 7: 'lb', 8: 'bl', 9: 'tb', 10: 'tr bl', 11: 'rb', 12: 'lr', 13: 'tr', 14: 'lt' };
    (LUT[m] || '').split(' ').forEach((pair) => {
      if (pair.length === 2) segs.push([e[pair[0]], e[pair[1]]]);
    });
  }
  return segs;
}

/* ═══════════ поверхности и метрики ═══════════ */

let surfIn = [];   // {i,x,y,t} — твёрдые ячейки, граничащие с интерьером
let surfOut = [];
function scanSurfaces() {
  surfIn = []; surfOut = [];
  for (let gy = 1; gy < GH - 1; gy++) for (let gx = 1; gx < GW - 1; gx++) {
    const i = gy * GW + gx, m = matG[i];
    if (m <= 1) continue;
    const nb = [matG[i - 1], matG[i + 1], matG[i - GW], matG[i + GW]];
    const cell = { i, x: gx * CELL + 5, y: gy * CELL + 5, m };
    if (nb.includes(1)) surfIn.push(cell);
    if (nb.includes(0)) surfOut.push(cell);
  }
}

const metrics = { u: 0, q: 0, tsi: 0, frsi: 0, shown: { u: 0, q: 0, tsi: 0, frsi: 0 } };
let bridgePt = null, status = 'ok';

/* для НВФ и монолита минимум ищем в критической зоне узла (анкер / тело плиты) */
const PROBE_BOX = {
  nvf:      [700, 350, 800, 450],   // за прокладкой: анкер и тело стены
  monolith: [700, 300, 830, 600],   // угол пол/стена + плита за терморазрывом
};

function computeMetrics() {
  const te = cityOf().te, s = seriesOf();
  if (hasGlass()) {
    const uf = state.brk === 0 || s.cold ? Math.max(s.uf, 5.5) : state.brk === 2 ? Math.max(0.8, s.uf * 0.82) : s.uf;
    metrics.u = 0.3 * uf + 0.7 * GLASS[state.glass].ug + 0.06;
  } else if (state.node === 'nvf') {
    const R = 0.27 + state.insul / 1000 / 0.05;
    metrics.u = [1.55, 1.22, 1.07][state.brk] / R;
  } else {
    const R = 0.25 + state.insul / 1000 / 0.05;
    metrics.u = [2.4, 1.5, 1.18][state.brk] / R;
  }
  metrics.q = metrics.u * (TI - te);
  let tmin = 99, pt = null;
  const box = PROBE_BOX[state.node];
  if (box) {
    for (let gy = (box[1] / CELL) | 0; gy < box[3] / CELL; gy++)
      for (let gx = (box[0] / CELL) | 0; gx < box[2] / CELL; gx++) {
        const i = gy * GW + gx;
        if (matG[i] > 1 && T[i] < tmin) { tmin = T[i]; pt = { i, x: gx * CELL + 5, y: gy * CELL + 5, m: matG[i] }; }
      }
  } else {
    for (const c of surfIn) if (T[c.i] < tmin) { tmin = T[c.i]; pt = c; }
  }
  metrics.tsi = tmin === 99 ? TI : tmin;
  metrics.frsi = clamp((metrics.tsi - te) / (TI - te), 0, 1);
  bridgePt = pt;
  const condTh = box ? 4 : state.node === 'facade' ? 8 : DEW;
  status = metrics.tsi <= -0.3 ? 'ice' : metrics.tsi < condTh ? 'cond' : 'ok';
}

/* ═══════════ эффекты ═══════════ */

const frost = [], drops = [], wisps = [], flakes = [];
function cellAt(x, y) {
  const gx = clamp(Math.floor(x / CELL), 0, GW - 1), gy = clamp(Math.floor(y / CELL), 0, GH - 1);
  return gy * GW + gx;
}
function stepEffects(dt) {
  const te = cityOf().te, city = cityOf();
  // ── иней/наледь на внутренних поверхностях
  if (layers.fx) for (let n = 0; n < 6; n++) {
    if (frost.length >= 150) break;
    const pool = Math.random() < 0.8 ? surfIn : surfOut;
    if (!pool.length) break;
    const c = pool[(Math.random() * pool.length) | 0];
    const t = T[c.i];
    const cond = pool === surfIn ? t < -0.3 : te <= -18 && (c.m === MID.alu || c.m === MID.steel) && Math.random() < 0.35;
    if (cond) frost.push({
      x: c.x + (Math.random() - 0.5) * 9, y: c.y + (Math.random() - 0.5) * 9,
      r: 0, max: 3.5 + Math.random() * 6 * clamp(-t / 8, 0.3, 1.6),
      rot: Math.random() * Math.PI, a: 0, i: c.i, big: t < -6,
    });
  }
  for (let i = frost.length - 1; i >= 0; i--) {
    const f = frost[i];
    const alive = T[f.i] < 0.5 && layers.fx;
    f.r = lerp(f.r, alive ? f.max : 0, dt * 1.5);
    f.a = lerp(f.a, alive ? 1 : 0, dt * 2);
    if (!alive && f.a < 0.03) frost.splice(i, 1);
  }
  // ── конденсат
  if (layers.fx) for (let n = 0; n < 3; n++) {
    if (drops.length >= 70 || !surfIn.length) break;
    const c = surfIn[(Math.random() * surfIn.length) | 0];
    const t = T[c.i];
    if (t > 0.4 && t < DEW - 0.6 && (c.m === MID.glass || c.m === MID.alu))
      drops.push({ x: c.x + (Math.random() - 0.5) * 8, y: c.y, y0: c.y, r: 0.6, i: c.i, vy: 0 });
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    const t = T[d.i];
    if (t < 0.2 || t > DEW || !layers.fx) { drops.splice(i, 1); continue; }
    d.r += dt * 0.9;
    if (d.r > 3.2) { d.vy += dt * 40; d.y += d.vy * dt; }
    if (d.y - d.y0 > 70) drops.splice(i, 1);
  }
  // ── струи холода из точки прорыва
  if (layers.fx && bridgePt && metrics.tsi < 3 && wisps.length < 40 && Math.random() < 0.5)
    wisps.push({ x: bridgePt.x, y: bridgePt.y, vx: 14 + Math.random() * 20, vy: 8 + Math.random() * 14, life: 1, ph: Math.random() * 7 });
  for (let i = wisps.length - 1; i >= 0; i--) {
    const w2 = wisps[i];
    w2.x += w2.vx * dt; w2.y += w2.vy * dt + Math.sin(w2.ph += dt * 4) * 0.4;
    w2.life -= dt * 0.5;
    if (w2.life <= 0) wisps.splice(i, 1);
  }
  // ── снег на улице
  const want = layers.fx ? Math.round(90 * city.snow) : 0;
  while (flakes.length < want) flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 26 + Math.random() * 30, ph: Math.random() * 7 });
  flakes.length = Math.min(flakes.length, want);
  for (const f of flakes) {
    f.y += f.v * dt; f.x -= city.wind * 34 * dt + Math.sin(f.ph += dt) * 0.3;
    if (f.y > H || f.x < 0) { f.y = -4; f.x = Math.random() * W; }
  }
}

function drawCrystal(c, f) {
  c.save(); c.translate(f.x, f.y); c.rotate(f.rot);
  c.strokeStyle = `rgba(222,242,255,${0.75 * f.a})`;
  c.lineWidth = f.big ? 1.3 : 0.9;
  c.shadowColor = 'rgba(150,210,255,.8)'; c.shadowBlur = f.big ? 7 : 3;
  c.beginPath();
  for (let a = 0; a < 6; a++) {
    const ang = (a * Math.PI) / 3;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    c.moveTo(0, 0); c.lineTo(dx * f.r, dy * f.r);
    const br = f.r * 0.55;
    c.moveTo(dx * br, dy * br);
    c.lineTo(dx * br + Math.cos(ang + 0.6) * f.r * 0.3, dy * br + Math.sin(ang + 0.6) * f.r * 0.3);
    c.moveTo(dx * br, dy * br);
    c.lineTo(dx * br + Math.cos(ang - 0.6) * f.r * 0.3, dy * br + Math.sin(ang - 0.6) * f.r * 0.3);
  }
  c.stroke(); c.restore();
}

/* ═══════════ рендер кадра ═══════════ */

const cv = $('#lab-canvas');
const ctx = cv.getContext('2d');
let scale = 1, ox = 0, oy = 0, dpr = 1;

function fit() {
  const st = cv.parentElement.getBoundingClientRect();
  dpr = Math.min(devicePixelRatio, 2);
  cv.width = Math.max(2, st.width * dpr); cv.height = Math.max(2, st.height * dpr);
  scale = Math.min(st.width / W, st.height / H) * 0.98;
  ox = (st.width - W * scale) / 2; oy = (st.height - H * scale) / 2;
}

function render() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);

  if (layers.field) {
    renderField();
    ctx.save(); ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(fieldCv, 5, 5, GW * CELL, GH * CELL);
    ctx.restore();
  } else {
    ctx.fillStyle = '#efefec'; ctx.fillRect(0, 0, W, H);
  }

  MODE = 'visual'; CTX = ctx;
  NODE_DRAW[state.node]();

  if (layers.iso) {
    const draw = (level, style, width, dash) => {
      const segs = isoSegments(level);
      ctx.strokeStyle = style; ctx.lineWidth = width;
      ctx.setLineDash(dash || []);
      ctx.beginPath();
      for (const s of segs) { ctx.moveTo(s[0][0], s[0][1]); ctx.lineTo(s[1][0], s[1][1]); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    ctx.save();
    ctx.shadowColor = 'rgba(120,220,255,.9)'; ctx.shadowBlur = 6;
    draw(0, 'rgba(228,248,255,.95)', 2);
    ctx.restore();
    draw(DEW, 'rgba(255,255,255,.55)', 1, [5, 5]);
    draw(-15, 'rgba(120,170,240,.4)', 1, [2, 5]);
  }

  // эффекты
  for (const f of frost) drawCrystal(ctx, f);
  ctx.shadowBlur = 0;
  for (const d of drops) {
    const g = ctx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.3, 0.2, d.x, d.y, d.r);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(140,190,220,.25)');
    if (d.y > d.y0 + 1) {
      ctx.strokeStyle = 'rgba(150,200,230,.28)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(d.x, d.y0); ctx.lineTo(d.x, d.y); ctx.stroke();
    }
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
  }
  for (const w2 of wisps) {
    ctx.strokeStyle = `rgba(90,160,235,${0.4 * w2.life})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(w2.x - 9, w2.y - 4); ctx.lineTo(w2.x, w2.y); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(240,248,255,.85)';
  for (const f of flakes) {
    if (matG[cellAt(f.x, f.y)] !== 0) continue;
    ctx.beginPath(); ctx.arc(f.x, f.y, 1.6, 0, 7); ctx.fill();
  }
  // пульс мостика холода
  if (bridgePt && metrics.tsi < 3) {
    const p = 0.5 + Math.sin(performance.now() * 0.004) * 0.5;
    const g = ctx.createRadialGradient(bridgePt.x, bridgePt.y, 1, bridgePt.x, bridgePt.y, 26 + p * 10);
    g.addColorStop(0, `rgba(90,170,255,${0.35 + p * 0.2})`); g.addColorStop(1, 'rgba(90,170,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bridgePt.x, bridgePt.y, 40, 0, 7); ctx.fill();
  }
}

/* ═══════════ DOM: интерфейс ═══════════ */

function buildUI() {
  // города
  $('#lab-cities').innerHTML = Object.entries(CITIES).map(([id, c]) =>
    `<button data-city="${id}" class="${id === state.city ? 'on' : ''}">${c.name}<i>${c.te}° · ${c.note}</i></button>`).join('');
  // узлы
  $('#lab-nodes').innerHTML = `<div class="ln-cap">Узлы</div>` + NODES.map((n) =>
    `<button class="node ${n.id === state.node ? 'on' : ''}" data-node="${n.id}">${n.name}<small>${n.sub}</small></button>
     ${n.zones ? `<div class="lab-zones" data-fornode="${n.id}">${n.zones.map(([z, l]) =>
       `<button data-zone="${z}" class="${z === state.zone ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}`).join('') +
    `<div class="lab-note">Изотермы считаются сеточным решателем в реальном времени. Синяя линия — 0 °C, пунктир — точка росы ${DEW}°.</div>`;
  // панель
  $('#lab-panel').innerHTML = `
    <div class="cg" data-c="brand"><label>Бренд профиля</label><div class="row brands" id="lab-brands"></div></div>
    <div class="cg" data-c="series"><label>Система</label><div class="row" id="lab-series"></div><div class="series-hint" id="lab-shint"></div></div>
    <div class="cg" data-c="brk"><label id="lab-brk-cap">Профиль</label><div class="row" id="lab-brk"></div></div>
    <div class="cg" data-c="glass"><label>Стеклопакет</label><div class="row" id="lab-glass"></div></div>
    <div class="cg" data-c="insul"><label id="lab-ins-cap">Утеплитель</label>
      <input id="lab-insul" type="range" min="0" max="100" step="5" value="${state.insul}">
      <span class="range-val" id="lab-ins-val"></span></div>
    <div class="cg" data-c="joint"><label>Монтажный шов</label><div class="row" id="lab-joint">
      <button data-v="none">Пустой</button><button data-v="foam">Пена</button><button data-v="full">Пена + ленты</button>
    </div></div>`;
  $('#lab-metrics').innerHTML = `
    <div class="lm-tile"><b id="lm-u">—</b><span id="lm-u-cap">U, Вт/м²K</span></div>
    <div class="lm-tile"><b id="lm-q">—</b><span>Потери, Вт/м²</span></div>
    <div class="lm-tile" id="lm-tsi-tile"><b id="lm-tsi">—</b><span id="lm-tsi-cap">T внутр. поверхности</span></div>
    <div class="lm-tile"><b id="lm-frsi">—</b><span>fRsi (норма ≥ 0.71)</span></div>
    <div id="lab-status"><span class="badge-st">—</span><p>—</p></div>`;
  refreshPanel();
}

function refreshPanel() {
  const vis = VIS[state.node];
  document.querySelectorAll('#lab-panel .cg').forEach((el) =>
    el.classList.toggle('hidden', !vis[el.dataset.c]));
  document.querySelectorAll('.lab-zones').forEach((el) =>
    (el.style.display = el.dataset.fornode === state.node ? 'flex' : 'none'));
  if (vis.brand) {
    $('#lab-brands').innerHTML = Object.entries(BRANDS).map(([id, n]) =>
      `<button data-brand="${id}" class="${id === state.brand ? 'on' : ''}">${n}</button>`).join('');
    const cat = nodeOf().cat;
    const list = SERIES.filter((s) => s.brand === state.brand && s.cat === cat);
    if (!list.find((s) => s.id === state.series)) state.series = list[0].id;
    $('#lab-series').innerHTML = list.map((s) =>
      `<button data-series="${s.id}" class="${s.id === state.series ? 'on' : ''}">${s.name}</button>`).join('');
    const s = seriesOf();
    $('#lab-shint').textContent = s.cold
      ? '⚠ серия без терморазрыва — профиль всегда холодный'
      : `Uf ${s.uf} Вт/м²K · монтажная глубина ${s.depth} мм`;
  }
  $('#lab-brk-cap').textContent = BREAK_CAP[state.node];
  $('#lab-brk').innerHTML = BREAK_LABELS[state.node].map((l, i) =>
    `<button data-brk="${i}" class="${i === state.brk ? 'on' : ''}" ${seriesOf().cold && vis.series && i > 0 ? 'disabled' : ''}>${l}</button>`).join('');
  if (vis.glass) $('#lab-glass').innerHTML = Object.entries(GLASS).map(([id, g]) =>
    `<button data-glass="${id}" class="${id === state.glass ? 'on' : ''}">${g.name}</button>`).join('');
  $('#lab-ins-cap').textContent = INSUL_CAP[state.node] || 'Утеплитель';
  $('#lab-ins-val').textContent = state.insul === 0 ? 'без утепления' : `${state.insul} мм минваты`;
  $('#lab-te').textContent = `${cityOf().te}°`;
  document.querySelectorAll('#lab-cities button').forEach((b) => b.classList.toggle('on', b.dataset.city === state.city));
  document.querySelectorAll('.lab-nodes .node').forEach((b) => b.classList.toggle('on', b.dataset.node === state.node));
  document.querySelectorAll('.lab-zones button').forEach((b) => b.classList.toggle('on', b.dataset.zone === state.zone));
}

function applyState() {
  refreshPanel();
  rasterize();
  scanSurfaces();
  computeMetrics();
}

/* делегирование кликов */
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.city) { state.city = d.city; applyState(); }
  else if (d.node) { state.node = d.node; applyState(); }
  else if (d.zone) { state.zone = d.zone; applyState(); }
  else if (d.brand) { state.brand = d.brand; applyState(); }
  else if (d.series) { state.series = d.series; if (seriesOf().cold) state.brk = 0; else if (state.brk === 0) state.brk = 1; applyState(); }
  else if (d.brk !== undefined) { state.brk = +d.brk; applyState(); }
  else if (d.glass) { state.glass = d.glass; applyState(); }
  else if (b.parentElement && b.parentElement.id === 'lab-joint') { state.joint = d.v;
    b.parentElement.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); applyState(); }
  else if (d.layer) { layers[d.layer] = !layers[d.layer]; b.classList.toggle('on', layers[d.layer]); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'lab-insul') { state.insul = +e.target.value; applyState(); }
});

/* метрики → DOM */
function pushMetrics() {
  const sh = metrics.shown, k = 0.12;
  sh.u = lerp(sh.u, metrics.u, k); sh.q = lerp(sh.q, metrics.q, k);
  sh.tsi = lerp(sh.tsi, metrics.tsi, k); sh.frsi = lerp(sh.frsi, metrics.frsi, k);
  $('#lm-u').textContent = sh.u.toFixed(2);
  $('#lm-u-cap').textContent = hasGlass() ? 'Uw окна, Вт/м²K' : 'Uпр стены, Вт/м²K';
  $('#lm-q').textContent = Math.round(sh.q);
  $('#lm-tsi').textContent = sh.tsi.toFixed(1) + '°';
  $('#lm-tsi-cap').textContent = PROBE_BOX[state.node] ? 'T критической точки узла' : 'T внутр. поверхности';
  $('#lm-frsi').textContent = sh.frsi.toFixed(2);
  const tile = $('#lm-tsi-tile');
  tile.classList.toggle('bad', status === 'ice');
  tile.classList.toggle('warn', status === 'cond');
  const st = $('#lab-status');
  st.className = status;
  const msgs = {
    ok:   ['НОРМА', `Тёплый контур непрерывен. fRsi ${metrics.frsi.toFixed(2)} — конденсат и наледь исключены при ${cityOf().te}° в г. ${cityOf().name}.`],
    cond: ['КОНДЕНСАТ', `Точка росы ${DEW}° пробита: минимальная температура поверхности ${metrics.tsi.toFixed(1)}°. На узле выпадает влага — смените конфигурацию.`],
    ice:  ['НАЛЕДЬ', `Изотерма 0 °C входит в интерьер (${metrics.tsi.toFixed(1)}° на поверхности). При ${cityOf().te}° в г. ${cityOf().name} узел промерзает — наледь и лёд.`],
  };
  st.querySelector('.badge-st').textContent = msgs[status][0];
  st.querySelector('p').textContent = msgs[status][1];
  // маркер мостика
  const br = $('#lab-bridge');
  if (bridgePt && metrics.tsi < 5) {
    br.classList.add('on');
    br.textContent = `мост холода · ${metrics.tsi.toFixed(1)}°`;
    br.style.left = (ox + bridgePt.x * scale) + 'px';
    br.style.top = (oy + bridgePt.y * scale) + 'px';
  } else br.classList.remove('on');
}

/* подсказка при наведении */
const tip = $('#lab-tip');
cv.addEventListener('pointermove', (e) => {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left - ox) / scale, y = (e.clientY - r.top - oy) / scale;
  if (x < 0 || y < 0 || x > W || y > H) { tip.style.opacity = 0; return; }
  const i = cellAt(x, y);
  const names = { out: 'улица', in: 'интерьер', alu: 'алюминий', steel: 'сталь', poly: 'полиамид', glass: 'стекло', gas: 'аргон', airGap: 'возд. зазор', foam: 'пена', wool: 'минвата', concrete: 'бетон', brick: 'кладка', wood: 'дерево', screed: 'стяжка', tape: 'лента' };
  tip.textContent = `${T[i].toFixed(1)}° · ${names[MATS[matG[i]].id]}`;
  tip.style.left = (e.clientX - r.left) + 'px';
  tip.style.top = (e.clientY - r.top) + 'px';
  tip.style.opacity = 1;
});
cv.addEventListener('pointerleave', () => (tip.style.opacity = 0));

/* ═══════════ открытие/закрытие и цикл ═══════════ */

let open = false, raf = 0, frameN = 0;
const clockPrev = { t: 0 };

function labFrame(dt) {
  relax(22);
  frameN++;
  if (frameN % 10 === 0) computeMetrics();
  stepEffects(dt);
  render();
  pushMetrics();
}
function loop(now) {
  if (!open) return;
  const dt = clamp((now - clockPrev.t) / 1000 || 0.016, 0.001, 0.05);
  clockPrev.t = now;
  labFrame(dt);
  raf = requestAnimationFrame(loop);
}

function openLab() {
  if (open) return;
  open = true;
  document.body.classList.add('lab-open');
  $('#lab').setAttribute('aria-hidden', 'false');
  fit(); applyState();
  // мгновенный прогрев поля до стационара
  const te = cityOf().te;
  for (let i = 0; i < N; i++) if (!fixed[i]) T[i] = lerp(te, TI, (i % GW) / GW);
  relax(500);
  computeMetrics();
  if (location.hash !== '#lab') history.replaceState(null, '', '#lab');
  clockPrev.t = performance.now();
  raf = requestAnimationFrame(loop);
}
function closeLab() {
  open = false;
  cancelAnimationFrame(raf);
  document.body.classList.remove('lab-open');
  $('#lab').setAttribute('aria-hidden', 'true');
  if (location.hash === '#lab') history.replaceState(null, '', location.pathname + location.search);
}

$('#lab-close').addEventListener('click', closeLab);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) closeLab(); });
addEventListener('resize', () => open && fit());

document.querySelectorAll('[data-open-lab]').forEach((el) =>
  el.addEventListener('click', (e) => { e.preventDefault(); openLab(); }));
if (location.hash === '#lab') setTimeout(openLab, 150);
addEventListener('hashchange', () => (location.hash === '#lab' ? openLab() : closeLab()));

/* слои */
$('#lab-layers-host').innerHTML =
  `<button data-layer="field" class="on">Поле</button>
   <button data-layer="iso" class="on">Изолинии</button>
   <button data-layer="fx" class="on">Эффекты</button>`;

buildUI();

/* отладочный API (той же формы, что __gw на основном сайте) */
window.__lab = {
  open: openLab, close: closeLab,
  set(patch) { Object.assign(state, patch); applyState(); },
  step(n = 1) { for (let i = 0; i < n; i++) labFrame(1 / 60); },
  state, metrics,
};
