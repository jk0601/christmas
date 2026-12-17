// Knitted Page. A live web page, drawn as knitting: every stitch takes its colour from the page.
(() => {
'use strict';
const WHAT_IS_THIS_URL = 'https://claude.ai/artifact/7cCNqKnoFSoib9SuNLB3vk';
const $ = (id) => document.getElementById(id);
const canvas = $('stage'), page = $('page'), mount = $('mount'), card = $('card'), head = $('head'), sub = $('sub'), caret = $('caret'), hint = $('hint'), what = $('what');
const gateOpts = { title: 'Merry Christmas - AISH -', url: WHAT_IS_THIS_URL, needs: ['webgl'] };
if (WHAT_IS_THIS_URL) { what.href = WHAT_IS_THIS_URL; what.hidden = false; }
if (window.Unsupported && window.Unsupported.gate(gateOpts)) return;
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
const HAS_SUB = !!gl && typeof gl.texElementSubImage2D === 'function';
const HAS_IMG = !!gl && typeof gl.texElementImage2D === 'function';
if (!gl || (!HAS_SUB && !HAS_IMG)) { if (window.Unsupported) window.Unsupported.show(gateOpts); return; }

const HASH = (location.hash || '') + (window.KNIT_TEST || '');
const TEST = { manual: /manual/.test(HASH), nointro: /nointro/.test(HASH), q: 0, t: 0 };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

const COLS = 120, ROWS = 80, NST = COLS * ROWS, DW = 10, DH = 8;
const orderOf = (i, j) => j * COLS + ((j & 1) === 0 ? COLS - 1 - i : i);
const S = { w: 1, h: 1, ratio: 1, z: 1, cx: 0, cy: 0, cw: 1440, ch: 768, W: 10, H: 8, q: 1 };
function stitchPos(k) {
  k = Math.max(0, Math.min(NST - 1, Math.floor(k)));
  const j = Math.floor(k / COLS), ii = k - j * COLS, i = (j & 1) === 0 ? COLS - 1 - ii : ii;
  return [S.cx + (i + 0.5) * S.W, S.cy + (j + 0.05) * S.H, i, j];
}

function compile(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function program(vs, fs) {
  const p = gl.createProgram(); gl.attachShader(p, compile(gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(p, i); const name = info.name.replace(/\[0\]$/, ''); u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}
const progDown = program(VS_FULL, FS_DOWN), progFab = program(VS_FULL, FS_FABRIC), progYarn = program(VS_YARN, FS_YARN), progBlob = program(VS_FULL, FS_BLOB);
const vaoFull = gl.createVertexArray();

function tex(unit, filter, wrap) {
  const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return t;
}
(() => {
  const n = 256, d = new Uint8Array(n * n * 4); let s = 1234567;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n * n * 4; i++) d[i] = Math.floor(rnd() * 256);
  tex(0, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
})();
const bufFrom = new Uint8Array(NST * 4), bufTo = new Uint8Array(NST * 4), target = new Uint8Array(NST * 4), readBuf = new Uint8Array(NST * 4);
const texFrom = tex(2, gl.NEAREST, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, bufFrom);
const texTo = tex(3, gl.NEAREST, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, bufTo);
const texSt = tex(4, gl.NEAREST, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, COLS, ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
const fboSt = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fboSt); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texSt, 0);
let texScene = null, fboScene = gl.createFramebuffer(), sceneW = 0, sceneH = 0;
gl.bindFramebuffer(gl.FRAMEBUFFER, null);

let texPage = null, pageTW = 0, pageTH = 0, pageReady = false, pageFresh = false, pageErr = 0;
function allocPage(w, h) {
  if (w === pageTW && h === pageTH && texPage) return;
  if (texPage) gl.deleteTexture(texPage);
  texPage = tex(1, gl.LINEAR_MIPMAP_LINEAR, gl.CLAMP_TO_EDGE); pageTW = w; pageTH = h;
  if (HAS_SUB) gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
  pageReady = false;
}
function uploadPage() {
  if (!texPage) return;
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texPage);
  try {
    if (HAS_SUB) gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, page, { width: pageTW, height: pageTH });
    else gl.texElementImage2D(gl.TEXTURE_2D, gl.RGBA8, page, { width: pageTW, height: pageTH });
    const err = gl.getError();
    if (err) { pageErr++; return; }
    gl.generateMipmap(gl.TEXTURE_2D);
    pageReady = true; pageFresh = true;
  } catch (err) { /* no picture yet */ }
}
canvas.onpaint = () => { uploadPage(); wake(); if (sceneW && !TEST.manual) present(); };
try { if (canvas.updateElementGeometry) canvas.updateElementGeometry(page, { canvasTransform: new DOMMatrix() }); } catch (err) { /* older builds */ }

let tNow = 0, lastReal = performance.now();
let awake = 0;
function wake() { awake = 3; }

const t0 = new Float32Array(NST).fill(NaN);
const dur = new Float32Array(NST);
let active = [], isActive = new Uint8Array(NST), firstRead = true, texDirty = false;
let sweep = null;
const changedByRow = [];
for (let j = 0; j < ROWS; j++) changedByRow.push([]);
function readStitches() {
  pageFresh = false;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboSt); gl.viewport(0, 0, COLS, ROWS);
  gl.useProgram(progDown.p); gl.bindVertexArray(vaoFull);
  gl.uniform1i(progDown.u.uPage, 1);
  gl.uniform4f(progDown.u.uCardUV, S.cx / S.w, S.cy / S.h, S.cw / S.w, S.ch / S.h);
  gl.uniform2f(progDown.u.uGrid, COLS, ROWS);
  gl.uniform1f(progDown.u.uLod, Math.max(0, Math.log2(Math.max(1, S.W * pageTW / S.w / 4)) - 1));
  gl.disable(gl.BLEND); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, readBuf);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (firstRead) {
    firstRead = false;
    for (let k = 0; k < NST; k++) { const o = k * 4; target[o] = bufTo[o] = bufFrom[o] = readBuf[o]; target[o + 1] = bufTo[o + 1] = bufFrom[o + 1] = readBuf[o + 1]; target[o + 2] = bufTo[o + 2] = bufFrom[o + 2] = readBuf[o + 2]; bufFrom[o + 3] = 255; bufTo[o + 3] = 0; }
    texDirty = true; return;
  }
  let rowsHit = 0;
  for (let j = 0; j < ROWS; j++) {
    const list = changedByRow[j]; list.length = 0;
    for (let i = 0; i < COLS; i++) {
      const o = (j * COLS + i) * 4;
      const d = Math.abs(readBuf[o] - target[o]) + Math.abs(readBuf[o + 1] - target[o + 1]) + Math.abs(readBuf[o + 2] - target[o + 2]);
      if (d > 9) list.push(i);
    }
    if (list.length) rowsHit++;
  }
  if (!rowsHit) return;
  const rowLag = Math.min(0.014, 0.5 / rowsHit);
  let rank = 0, total = 0;
  const sw = { t0: tNow, t1: tNow, rows: [] };
  for (let j = ROWS - 1; j >= 0; j--) {
    const list = changedByRow[j]; if (!list.length) continue;
    const x0 = list[0], x1 = list[list.length - 1], span = x1 - x0 + 1;
    const rowDur = Math.min(0.40, Math.max(0.05, span * 0.011));
    const fwd = (j & 1) === 1;
    const base = tNow + rank * rowLag; rank++;
    sw.rows.push([j, x0, x1, fwd, base, rowDur]); sw.t1 = base + rowDur; total += list.length;
    for (let n = 0; n < list.length; n++) {
      const i = list[n], idx = j * COLS + i, o = idx * 4;
      if (bufFrom[o + 3] >= 128) { bufFrom[o] = bufTo[o]; bufFrom[o + 1] = bufTo[o + 1]; bufFrom[o + 2] = bufTo[o + 2]; }
      bufFrom[o + 3] = 0; bufTo[o + 3] = 0;
      bufTo[o] = target[o] = readBuf[o]; bufTo[o + 1] = target[o + 1] = readBuf[o + 1]; bufTo[o + 2] = target[o + 2] = readBuf[o + 2];
      t0[idx] = base + (fwd ? i - x0 : x1 - i) / span * rowDur; dur[idx] = 0.15;
      if (!isActive[idx]) { isActive[idx] = 1; active.push(idx); }
    }
  }
  if (total >= 60) sweep = sw;
  texDirty = true;
}
function sweepFront() {
  if (!sweep || tNow > sweep.t1 + 0.12) { sweep = null; return null; }
  let row = sweep.rows[0];
  for (const r of sweep.rows) { if (r[4] <= tNow) row = r; else break; }
  const u = Math.max(0, Math.min(1, (tNow - row[4]) / row[5])), x = row[3] ? row[1] + (row[2] - row[1]) * u : row[2] - (row[2] - row[1]) * u;
  const fade = Math.min(1, (tNow - sweep.t0) / 0.10, (sweep.t1 + 0.12 - tNow) / 0.12);
  return [S.cx + (x + 0.5) * S.W, S.cy + (row[0] + 0.5) * S.H, row[0] * COLS + ((row[0] & 1) === 0 ? COLS - 1 - Math.round(x) : Math.round(x)), Math.max(0, fade)];
}
function stepStitches() {
  if (!active.length) return;
  let w = 0;
  for (let n = 0; n < active.length; n++) {
    const idx = active[n], o = idx * 4;
    const p = (tNow - t0[idx]) / dur[idx];
    if (p >= 1) { bufFrom[o + 3] = 255; bufTo[o + 3] = 0; isActive[idx] = 0; continue; }
    if (p > 0) { const e = p * p * (3 - 2 * p); bufFrom[o + 3] = Math.round(e * 255); bufTo[o + 3] = Math.round(Math.sin(Math.PI * p) * 255); }
    active[w++] = idx;
  }
  active.length = w; texDirty = true;
}
function uploadStitches() {
  if (!texDirty) return; texDirty = false;
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texFrom); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, bufFrom);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texTo); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, COLS, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, bufTo);
  sceneDirty = true;
}

const STRIDE = 9;
function makeRibbonBuffer(maxPts) {
  const vao = gl.createVertexArray(), vbo = gl.createBuffer(), data = new Float32Array(maxPts * 2 * STRIDE);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, STRIDE * 4, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, STRIDE * 4, 16);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, STRIDE * 4, 32);
  gl.bindVertexArray(null);
  return { vao, vbo, data, n: 0 };
}
function fillRibbon(rb, pts, count, kOf, wOf, nOf, start) {
  const d = rb.data; let o = (start || 0) * 2 * STRIDE, len = 0;
  for (let i = 0; i < count; i++) {
    const x = pts[i * 2], y = pts[i * 2 + 1];
    const a = Math.max(0, i - 1), b = Math.min(count - 1, i + 1);
    let tx = pts[b * 2] - pts[a * 2], ty = pts[b * 2 + 1] - pts[a * 2 + 1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    if (i > 0) len += Math.hypot(x - pts[i * 2 - 2], y - pts[i * 2 - 1]);
    const k = kOf(i, len), wd = wOf ? wOf(i) : 1, nn = nOf ? nOf(i) : 1e9;
    for (let s = -1; s <= 1; s += 2) { d[o++] = x; d[o++] = y; d[o++] = tx; d[o++] = ty; d[o++] = s; d[o++] = len; d[o++] = k; d[o++] = nn; d[o++] = wd; }
  }
  return (start || 0) + count;
}
const HEAP_N = 24000, heapPts = new Float32Array(HEAP_N * 2), heap = makeRibbonBuffer(HEAP_N);
(() => {
  let s = 99991; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const tab = new Float32Array(1024); for (let i = 0; i < 1024; i++) tab[i] = rnd();
  const n1 = (x) => { const i = Math.floor(x), f = x - i, a = tab[i & 1023], b = tab[(i + 1) & 1023], u = f * f * (3 - 2 * f); return a + (b - a) * u; };
  let phi = 0, dir = 1, ang = 0;
  for (let n = 0; n < HEAP_N; n++) {
    const u = n / HEAP_N;
    const R = 2.5 + 19.0 * Math.sqrt(u);
    ang += 0.010 + 0.03 * (n1(n * 0.0021 + 40) - 0.35);
    const cr = R * (0.05 + 0.95 * Math.pow(n1(n * 0.0037 + 7), 0.75));
    const ca = ang + 5 * n1(n * 0.0009 + 90);
    const cx = cr * Math.cos(ca), cy = cr * Math.sin(ca) * 0.84;
    const lr = 1.6 + 3.4 * n1(n * 0.011 + 3);
    phi += dir * 0.5 / lr;
    const ex = 0.7 + 0.6 * n1(n * 0.006 + 200);
    let x = cx + lr * Math.cos(phi) * ex, y = cy + lr * Math.sin(phi) * 0.88;
    const cw = Math.sin(n * 0.5 * 6.2831853 / 2.5) * (0.13 + 0.12 * n1(n * 0.03 + 500));
    x += Math.cos(phi) * cw; y += Math.sin(phi) * cw;
    heapPts[n * 2] = x; heapPts[n * 2 + 1] = y;
  }
  fillRibbon(heap, heapPts, HEAP_N, (i) => Math.floor(i / HEAP_N * NST), null, (i) => i);
  gl.bindBuffer(gl.ARRAY_BUFFER, heap.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, heap.data);
})();
const strand = makeRibbonBuffer(1400), strandPts = new Float32Array(1400 * 2);

const K = {
  mode: 'boot',
  U: 0, speed: 0, heapShown: 0,
  cam: { x: 0, y: 0, z: 1 }, introT: 0,
  dent: { x: -999, y: -999, d: 0, td: 0, tx: -999, ty: -999, press: 0 },
  needle: [{ x: 0, y: 0, a: 0, v: 0 }, { x: 0, y: 0, a: 0, v: 0 }], needleOn: 0, nx: 0, ny: 0,
  hand: { x: 0, y: 0, on: false }, pulled: false, typed: false, holdT: 0, autoT: 0,
};
let sceneDirty = true;
const RN = 20, rope = { x: new Float32Array(RN), y: new Float32Array(RN), px: new Float32Array(RN), py: new Float32Array(RN), seg: 9, pinEnd: false, ex: 0, ey: 0, rest: true, energy: 1 };
function ropeReset() {
  const a = stitchPos(K.U); rope.seg = S.W * 1.05; rope.pinEnd = false;
  const room = Math.max(1.6, Math.min(5.5, (S.w - S.cx - S.cw) / S.W - 1.2));
  for (let i = 0; i < RN; i++) {
    const u = i / (RN - 1);
    rope.x[i] = rope.px[i] = a[0] + S.W * (0.35 + room * (0.62 * Math.sin(Math.min(1, u * 3.2) * 1.5708) + 0.30 * Math.sin(u * 5.2) * u));
    rope.y[i] = rope.py[i] = a[1] + S.W * (u * 18.5 - 1.3 * Math.sin(u * 3.1));
  }
  rope.energy = 1;
}
function ropeStep(dt, ax, ay) {
  const g = 0, damp = 0.80, n = RN; let en = 0;
  for (let i = 1; i < n; i++) {
    if (rope.pinEnd && i === n - 1) continue;
    const vx = (rope.x[i] - rope.px[i]) * damp, vy = (rope.y[i] - rope.py[i]) * damp;
    rope.px[i] = rope.x[i]; rope.py[i] = rope.y[i];
    rope.x[i] += vx; rope.y[i] += vy + g * dt * dt;
    en += vx * vx + vy * vy;
  }
  for (let it = 0; it < 10; it++) {
    rope.x[0] = ax; rope.y[0] = ay;
    if (rope.pinEnd) { rope.x[n - 1] = rope.ex; rope.y[n - 1] = rope.ey; }
    for (let i = 0; i < n - 1; i++) {
      let dx = rope.x[i + 1] - rope.x[i], dy = rope.y[i + 1] - rope.y[i]; const d = Math.hypot(dx, dy) || 1e-6, df = (d - rope.seg) / d * 0.5;
      const m0 = i === 0 ? 0 : 1, m1 = (rope.pinEnd && i + 1 === n - 1) ? 0 : 1, mt = m0 + m1; if (!mt) continue;
      rope.x[i] += dx * df * 2 * m0 / mt; rope.y[i] += dy * df * 2 * m0 / mt;
      rope.x[i + 1] -= dx * df * 2 * m1 / mt; rope.y[i + 1] -= dy * df * 2 * m1 / mt;
    }
  }
  rope.energy = en / (S.W * S.W);
}

function layout() {
  const r = canvas.getBoundingClientRect();
  S.w = Math.max(1, r.width); S.h = Math.max(1, r.height);
  let ratio = Math.min(window.devicePixelRatio || 1, 2);
  const maxPx = 4.4e6; if (S.w * S.h * ratio * ratio > maxPx) ratio = Math.sqrt(maxPx / (S.w * S.h));
  S.ratio = ratio;
  const w = Math.round(S.w * ratio), h = Math.round(S.h * ratio);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const mx = Math.max(34, S.w * 0.055), mt = Math.max(30, S.h * 0.06), mb = Math.max(64, S.h * 0.09);
  S.z = Math.max(0.2, Math.min((S.w - 2 * mx) / (COLS * DW), (S.h - mt - mb) / (ROWS * DH)));
  S.cw = COLS * DW * S.z; S.ch = ROWS * DH * S.z; S.W = DW * S.z; S.H = DH * S.z;
  S.cx = Math.round((S.w - S.cw) / 2); S.cy = Math.round(mt + (S.h - mt - mb - S.ch) / 2);
  mount.style.left = S.cx + 'px'; mount.style.top = S.cy + 'px'; card.style.zoom = String(S.z);
  const tw = Math.min(2048, Math.max(256, Math.round(S.w))), th = Math.max(1, Math.round(S.h * tw / S.w));
  allocPage(tw, th);
  allocScene();
  K.cam.x = S.w / 2; K.cam.y = S.h / 2;
  if (K.mode !== 'boot') ropeReset();
  placeCaret();
  if (canvas.requestPaint) canvas.requestPaint();
  uploadPage();
  sceneDirty = true; wake();
}
function allocScene() {
  const q = TEST.q || S.q;
  const w = Math.max(2, Math.round(canvas.width * q)), h = Math.max(2, Math.round(canvas.height * q));
  if (w === sceneW && h === sceneH) return;
  if (texScene) gl.deleteTexture(texScene);
  texScene = tex(5, gl.LINEAR, gl.CLAMP_TO_EDGE); sceneW = w; sceneH = h;
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboScene); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texScene, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  sceneDirty = true;
}
const resizer = new ResizeObserver(layout);
resizer.observe(canvas);
matchMedia('(resolution: 1dppx)').addEventListener('change', layout);

(() => {
  const tile = [
    '000000000000',
    '.....11.....',
    '....1111....',
    '0..11..11..0',
    '0.11.00.11.0',
    '0..11..11..0',
    '....1111....',
    '.....11.....',
    '000000000000'];
  const sh = [[], []];
  for (let y = 0; y < tile.length; y++) for (let x = 0; x < COLS; x++) { const c = tile[y][x % 12]; if (c !== '.') sh[+c].push(`${(x + 1) * DW}px ${y * DH}px 0 0`); }
  document.querySelectorAll('.band .p0').forEach((el) => { el.style.boxShadow = sh[0].join(','); });
  document.querySelectorAll('.band .p1').forEach((el) => { el.style.boxShadow = sh[1].join(','); });
})();
// lettering drawn square by square on the stitch grid, so every square is exactly one stitch (or a 2x2 block)
(() => {
  const F = {
    U: ['1..1', '1..1', '1..1', '1..1', '1111'],
    N: ['1..1', '11.1', '1.11', '1..1', '1..1'],
    R: ['111.', '1..1', '111.', '1.1.', '1..1'],
    A: ['.11.', '1..1', '1111', '1..1', '1..1'],
    V: ['1..1', '1..1', '1..1', '.11.', '.11.'],
    E: ['1111', '1...', '111.', '1...', '1111'],
    L: ['1...', '1...', '1...', '1...', '1111'],
  };
  function letters(el, text, sc) {
    const w = DW * sc, h = DH * sc, sh = []; let cx = 0;
    for (const ch of text) { const g = F[ch]; g.forEach((row, y) => [...row].forEach((c, x) => { if (c === '1') sh.push(`${(cx + x + 1) * w}px ${y * h}px 0 0`); })); cx += g[0].length + 1; }
    const i = document.createElement('i');
    i.style.cssText = `position:absolute;left:${-w}px;top:0;width:${w}px;height:${h}px;box-shadow:${sh.join(',')}`;
    el.appendChild(i);
  }
  letters(document.querySelector('#unravel .glyph'), 'UNRAVEL', 1);
  letters(document.querySelector('.size .a1'), 'A', 1);
  letters(document.querySelector('.size .a2'), 'A', 2);
})();
document.querySelectorAll('input[name="yarn"]').forEach((el) => el.addEventListener('change', () => {
  card.classList.remove('y0', 'y1', 'y2', 'y3'); card.classList.add(el.value); wake();
}));
$('size').addEventListener('input', (e) => { head.style.fontSize = e.target.value + 'px'; head.style.lineHeight = e.target.value + 'px'; placeCaret(); wake(); });
$('unravel').addEventListener('click', () => { if (K.mode === 'idle') startAuto(); });

let caretOn = true, caretT = 0, fakeCaret = false;
const edits = [head, sub];
function caretRect() {
  let rg, el;
  if (fakeCaret) { el = sub; rg = document.createRange(); const tn = sub.lastChild; if (tn && tn.nodeType === 3) { rg.setStart(tn, tn.data.length); rg.collapse(true); } else { rg.selectNodeContents(sub); rg.collapse(false); } }
  else {
    const sel = getSelection();
    el = edits.find((x) => x === document.activeElement);
    if (!el || !sel.rangeCount || !sel.isCollapsed || !el.contains(sel.anchorNode)) return null;
    rg = sel.getRangeAt(0).cloneRange();
  }
  const hr = el.getBoundingClientRect(), fs = parseFloat(getComputedStyle(el).fontSize) * S.z;
  let rc = rg.getClientRects()[0];
  if (!rc || (!rc.width && !rc.height)) {
    const node = rg.startContainer, off = rg.startOffset; rc = null;
    if (node.nodeType === 3 && off > 0 && node.data[off - 1] !== '\n') { const r2 = document.createRange(); r2.setStart(node, off - 1); r2.setEnd(node, off); const q = r2.getClientRects(); const l = q[q.length - 1]; if (l) rc = { left: l.right, top: l.top, height: l.height }; }
    else if (node.nodeType === 3 && off < node.data.length && node.data[off] !== '\n') { const r2 = document.createRange(); r2.setStart(node, off); r2.setEnd(node, off + 1); const l = r2.getClientRects()[0]; if (l) rc = { left: l.left, top: l.top, height: l.height }; }
    if (!rc) {
      let line = 0;
      if (node.nodeType === 3) line = (node.data.slice(0, off).match(/\n/g) || []).length;
      rc = { left: hr.left, top: hr.top + line * fs, height: fs };
    }
  }
  return { x: (rc.left - S.cx) / S.z, y: (rc.top - S.cy) / S.z, h: rc.height / S.z, fs: fs / S.z };
}
function placeCaret() {
  const c = caretRect();
  if (!c) { caret.classList.remove('on'); return; }
  const h = Math.round(c.fs * 0.80 / DH) * DH, x = Math.round((c.x + 4) / DW) * DW, y = Math.round((c.y + (c.h - h) * 0.5 + c.fs * 0.02) / DH) * DH;
  caret.style.transform = `translate(${x}px, ${y}px)`; caret.style.height = h + 'px';
  caret.classList.toggle('on', caretOn && y + h <= 416 && x < 1150);
}
function caretKick() { caretOn = true; caretT = tNow; placeCaret(); wake(); }
document.addEventListener('selectionchange', caretKick);
edits.forEach((el) => {
  el.addEventListener('input', () => { K.typed = true; caretKick(); });
  el.addEventListener('focus', () => { fakeCaret = false; caretKick(); });
  el.addEventListener('blur', () => { placeCaret(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
});

// the second line types itself in, so it is plain that this is live text
const FULL = sub.textContent, typeQueue = [];
function startTyping() {
  if (typeQueue.length || K.typed) return;
  sub.textContent = '';
  fakeCaret = true; caretKick();
  for (let i = 0; i < FULL.length; i++) typeQueue.push({ ch: FULL[i], at: tNow + 0.55 + i * 0.11 });
}
function stepTyping() {
  if (!typeQueue.length) return;
  if (K.typed) { typeQueue.length = 0; return; }
  while (typeQueue.length && typeQueue[0].at <= tNow) { sub.textContent += typeQueue.shift().ch; caretOn = true; caretT = tNow; placeCaret(); }
  if (!typeQueue.length) {
    try { sub.focus({ preventScroll: true }); const sel = getSelection(); sel.selectAllChildren(sub); sel.collapseToEnd(); } catch (err) { /* stays a drawn caret */ }
  }
  wake();
}

function ropeDist(x, y) { let best = 1e9; for (let i = 0; i < RN; i++) best = Math.min(best, Math.hypot(rope.x[i] - x, rope.y[i] - y)); return best; }
function local(e) { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
let pointerId = -1;
window.addEventListener('pointermove', (e) => {
  const [x, y] = local(e);
  if (K.mode === 'pull') { K.hand.x = x; K.hand.y = y; wake(); return; }
  K.dent.tx = x; K.dent.ty = y;
  const inside = x > S.cx && x < S.cx + S.cw && y > S.cy && y < S.cy + S.ch;
  K.dent.td = inside && K.mode === 'idle' ? 1 : 0;
  canvas.classList.toggle('grab', K.mode === 'idle' && ropeDist(x, y) < 16);
  wake();
}, true);
window.addEventListener('pointerdown', (e) => {
  const [x, y] = local(e);
  if (K.mode === 'intro') { skipIntro(); }
  if (K.mode === 'idle' && ropeDist(x, y) < 18) {
    e.preventDefault(); e.stopPropagation();
    K.mode = 'pull'; K.hand.x = x; K.hand.y = y; K.speed = 0; pointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    canvas.classList.add('pull'); page.style.pointerEvents = 'none'; K.dent.td = 0;
    wake(); return;
  }
  K.dent.press = 1; wake();
  netDown(e);
}, true);
function endPull() {
  if (K.mode !== 'pull') return;
  canvas.classList.remove('pull'); canvas.classList.remove('grab');
  if (K.U > 0) { K.mode = 'knit'; K.pulled = true; hint.classList.add('gone'); }
  else { K.mode = 'idle'; page.style.pointerEvents = ''; rope.pinEnd = false; }
  wake();
}
window.addEventListener('pointerup', (e) => { K.dent.press = 0; endPull(); netUp(e); wake(); }, true);
window.addEventListener('pointercancel', () => { K.dent.press = 0; endPull(); }, true);
window.addEventListener('blur', () => { K.dent.td = 0; });
document.addEventListener('pointerleave', () => { K.dent.td = 0; wake(); });

let netPick = null;
function pickAt(cx, cy) {
  const els = card.querySelectorAll('[data-live]');
  for (const el of els) { if (el === head || el === sub) continue; const r = el.getBoundingClientRect(); if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return el; }
  return null;
}
function netDown(e) {
  netPick = null;
  if (K.mode !== 'idle') return;
  const pick = pickAt(e.clientX, e.clientY);
  if (pick && !(e.target instanceof Node && pick.contains(e.target))) netPick = pick;
}
function netUp(e) {
  const pick = netPick; netPick = null;
  if (!pick || pickAt(e.clientX, e.clientY) !== pick) return;
  const inp = pick.matches('button') ? pick : pick.querySelector('input');
  if (!inp) return;
  if (inp.type === 'range') {
    const r = inp.getBoundingClientRect(), u = Math.max(0, Math.min(1, (e.clientX - r.left - 15 * S.z) / (r.width - 30 * S.z)));
    inp.value = String(Math.round(+inp.min + u * (+inp.max - +inp.min))); inp.dispatchEvent(new Event('input', { bubbles: true }));
  } else inp.click();
}

function startAuto() {
  K.mode = 'auto'; K.autoT = 0; K.speed = 0; page.style.pointerEvents = 'none'; K.dent.td = 0;
  K.hand.x = rope.x[RN - 1]; K.hand.y = rope.y[RN - 1];
  hint.classList.add('gone'); wake();
}
function skipIntro() {
  if (K.mode !== 'intro') return;
  K.U = 0; K.cam.z = 1; K.cam.x = S.w / 2; K.cam.y = S.h / 2; K.mode = 'idle'; K.needleOn = 0; page.style.pointerEvents = '';
  ropeReset(); sceneDirty = true;
}

const heapAt = () => [S.cx + S.cw - 24 * S.W, S.cy + S.ch - 22 * S.H];
function heapTop() {
  const n = Math.max(0, Math.min(HEAP_N - 1, K.heapShown - 1)), c = heapAt();
  return [c[0] + heapPts[n * 2] * S.W, c[1] + heapPts[n * 2 + 1] * S.W];
}
function frontPos() {
  const kp = stitchPos(K.U), rowsPerSec = K.speed / COLS;
  const sweepX = S.cx + S.cw * (0.5 + 0.46 * Math.sin(tNow * 11.0));
  const m = Math.max(0, Math.min(1, (rowsPerSec - 3) / 5));
  return [kp[0] + (sweepX - kp[0]) * m, kp[1]];
}
const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
let fontsReady = false;
function update(dt) {
  if (pageFresh && pageReady) readStitches();
  stepTyping();
  if (caretRect()) {
    const ph = (tNow - caretT) % 1.5, on = ph < 0.9;
    if (on !== caretOn) { caretOn = on; placeCaret(); }
    wake();
  } else if (caret.classList.contains('on')) placeCaret();
  stepStitches();

  const U0 = K.U;
  if (K.mode === 'boot' && !firstRead && fontsReady) {
    if (TEST.nointro || REDUCED) { K.mode = 'idle'; K.U = 0; ropeReset(); }
    else { K.mode = 'intro'; K.U = NST * 0.70; K.introT = 0; page.style.pointerEvents = 'none'; }
    sceneDirty = true;
  }
  if (K.mode === 'intro') {
    K.introT += dt;
    K.speed = Math.max(300, K.U / 0.50); K.U = Math.max(0, K.U - K.speed * dt);
    const u = ease(K.introT / 2.5), kp = stitchPos(K.U);
    K.cam.z = 1 + 2.3 * (1 - u) * (1 - u);
    const fx = S.cx + S.cw * 0.40, fy = kp[1] + S.H * 4;
    K.cam.x = fx + (S.w / 2 - fx) * u; K.cam.y = fy + (S.h / 2 - fy) * u;
    if (K.U < COLS * 30 && !typeQueue.length && !K.typed && sub.textContent === FULL) startTyping();
    if (K.U <= 0 && K.introT > 2.5) { K.mode = 'idle'; K.cam.z = 1; K.cam.x = S.w / 2; K.cam.y = S.h / 2; page.style.pointerEvents = ''; ropeReset(); }
    sceneDirty = true; wake();
  } else if (K.mode === 'pull' || K.mode === 'auto') {
    const a = stitchPos(K.U);
    if (K.mode === 'auto') {
      K.autoT += dt;
      const tx = S.cx + S.cw + Math.min(S.w - S.cx - S.cw - 12, 6 * S.W), ty = S.cy + S.ch * 0.42, u = ease(K.autoT / 0.7);
      K.hand.x += (tx - K.hand.x) * Math.min(1, dt * 7) * u; K.hand.y += (ty - K.hand.y) * Math.min(1, dt * 7) * u;
    }
    const d = Math.hypot(K.hand.x - a[0], K.hand.y - a[1]), free = RN * S.W * 1.05;
    let vmax = 0;
    if (K.mode === 'auto') vmax = 9000 * ease(K.autoT / 2.2) + 260;
    else if (d > free * 0.92 || K.U > 0) { const T = Math.max(0, Math.min(1, (d - free * 0.6) / (S.h * 0.45))); vmax = d > free * 0.8 ? 160 + 7000 * T * T : 0; }
    K.speed += (vmax - K.speed) * Math.min(1, dt * 5);
    K.U = Math.min(NST, K.U + K.speed * dt);
    rope.pinEnd = true; rope.ex = K.hand.x; rope.ey = K.hand.y; rope.seg = Math.max(S.W * 1.05, d / (RN - 1) * 1.01);
    if (K.mode === 'auto' && K.U >= NST) { K.mode = 'hold'; K.holdT = 0; }
    wake();
  } else if (K.mode === 'hold') {
    K.holdT += dt; if (K.holdT > 1.1) K.mode = 'knit'; wake();
  } else if (K.mode === 'knit') {
    K.speed = Math.max(300, K.U / 0.55); K.U = Math.max(0, K.U - K.speed * dt);
    if (K.U <= 0) { K.mode = 'idle'; page.style.pointerEvents = ''; rope.pinEnd = false; ropeReset(); }
    wake();
  }
  if (K.U !== U0) sceneDirty = true;
  K.heapShown = K.mode === 'intro' ? 0 : Math.round(HEAP_N * Math.pow(K.U / NST, 0.85));

  const knitting = (K.mode === 'intro' || K.mode === 'knit') && K.U > 0;
  K.needleOn += ((knitting ? 1 : 0) - K.needleOn) * Math.min(1, dt * (knitting ? 14 : 5));
  if (K.needleOn > 0.002 || knitting) {
    const fp = frontPos(), tx = fp[0], ty = fp[1];
    if (!knitting) { /* keep the last place while they leave */ } else if (K.nx === 0) { K.nx = tx; K.ny = ty; } else { K.nx += (tx - K.nx) * Math.min(1, dt * 30); K.ny += (ty - K.ny) * Math.min(1, dt * 30); }
    const wig = Math.sin(tNow * 46), wig2 = Math.cos(tNow * 46);
    const out = (1 - K.needleOn) * 70 * S.W;
    const a0 = -0.60 + 0.03 * wig2, a1 = Math.PI + 0.52 - 0.05 * wig;
    K.needle[0].a = a0; K.needle[0].x = K.nx + Math.cos(a0) * (2.2 * S.W - out); K.needle[0].y = K.ny + Math.sin(a0) * (2.2 * S.W - out) + 0.4 * S.H; K.needle[0].v = Math.min(1, K.needleOn * 3);
    K.needle[1].a = a1; K.needle[1].x = K.nx + Math.cos(a1) * (2.0 * S.W + wig * 0.9 * S.W - out); K.needle[1].y = K.ny + Math.sin(a1) * (2.0 * S.W + wig * 0.9 * S.W - out) + 0.2 * S.H; K.needle[1].v = Math.min(1, K.needleOn * 3);
    sceneDirty = true; wake();
  } else { K.needle[0].v = K.needle[1].v = 0; K.nx = 0; }

  const D = K.dent, kf = Math.min(1, dt * 16);
  const want = D.td * (0.55 + 0.45 * D.press);
  if (Math.abs(want - D.d) > 0.002 || Math.abs(D.tx - D.x) > 0.05 || Math.abs(D.ty - D.y) > 0.05) {
    if (D.d < 0.01) { D.x = D.tx; D.y = D.ty; }
    D.x += (D.tx - D.x) * kf; D.y += (D.ty - D.y) * kf; D.d += (want - D.d) * Math.min(1, dt * 9);
    if (D.d > 0.003 || want > 0) { sceneDirty = true; wake(); }
  }

  if (K.mode === 'idle' || K.mode === 'pull' || K.mode === 'auto') {
    const a = K.U > 0 ? frontPos() : stitchPos(0);
    const sub = 2; for (let i = 0; i < sub; i++) ropeStep(Math.min(dt, 0.033) / sub, a[0] + S.W * 0.35, a[1]);
    if (rope.pinEnd) {
      const d = Math.hypot(rope.ex - a[0], rope.ey - a[1]), taut = Math.max(0, Math.min(1, (d / ((RN - 1) * S.W * 1.05) - 0.85) * 4));
      for (let i = 1; i < RN - 1; i++) { const u = i / (RN - 1), tx = a[0] + (rope.ex - a[0]) * u, ty = a[1] + (rope.ey - a[1]) * u; rope.x[i] += (tx - rope.x[i]) * 0.7 * taut; rope.y[i] += (ty - rope.y[i]) * 0.7 * taut; rope.px[i] = rope.x[i]; rope.py[i] = rope.y[i]; }
    }
    if (rope.energy > 0.0004 || rope.pinEnd) wake();
  }
}

function drawScene() {
  sceneDirty = false;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fboScene); gl.viewport(0, 0, sceneW, sceneH);
  gl.useProgram(progFab.p); gl.bindVertexArray(vaoFull); gl.disable(gl.BLEND);
  const u = progFab.u;
  gl.uniform1i(u.uNoise, 0); gl.uniform1i(u.uFrom, 2); gl.uniform1i(u.uTo, 3);
  gl.uniform2f(u.uRes, sceneW, sceneH); gl.uniform1f(u.uDpr, sceneW / S.w); gl.uniform2f(u.uView, S.w, S.h);
  gl.uniform4f(u.uCard, S.cx, S.cy, S.cw, S.ch); gl.uniform2f(u.uGrid, COLS, ROWS);
  gl.uniform1f(u.uU, K.U); gl.uniform1f(u.uTime, tNow);
  gl.uniform3f(u.uCam, K.cam.x, K.cam.y, K.cam.z);
  gl.uniform4f(u.uDent, K.dent.x, K.dent.y, 9 * S.W, K.dent.d);
  gl.uniform4f(u.uLamp, S.w * 0.36, S.h * 0.30, Math.max(S.w, S.h) * 0.62, 0);
  gl.uniform4fv(u.uNeedle, [K.needle[0].x, K.needle[0].y, K.needle[0].a, K.needle[0].v, K.needle[1].x, K.needle[1].y, K.needle[1].a, K.needle[1].v]);
  gl.uniform1f(u.uNeedleLen, 62 * S.W);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function yarnUniforms(origin, scale, heapMode, count) {
  const u = progYarn.u;
  gl.uniform1i(u.uNoise, 0); gl.uniform1i(u.uTo, 3);
  gl.uniform2f(u.uOrigin, origin[0], origin[1]); gl.uniform1f(u.uScale, scale); gl.uniform1f(u.uHalf, 0.27 * S.W);
  gl.uniform3f(u.uCam, K.cam.x, K.cam.y, K.cam.z); gl.uniform2f(u.uView, S.w, S.h); gl.uniform2f(u.uGrid, COLS, ROWS);
  gl.uniform4f(u.uLamp, S.w * 0.36, S.h * 0.30, Math.max(S.w, S.h) * 0.62, 0);
  gl.uniform1f(u.uPx, S.w / canvas.width / K.cam.z); gl.uniform1f(u.uHeap, heapMode); gl.uniform1f(u.uCount, count);
}
function ropeToPts(out, o, tension) {
  let n = 0; const SUB = 6;
  for (let i = 0; i < RN - 1; i++) {
    const i0 = Math.max(0, i - 1), i3 = Math.min(RN - 1, i + 2);
    for (let s = 0; s < SUB; s++) {
      const t = s / SUB, t2 = t * t, t3 = t2 * t;
      const cr = (p0, p1, p2, p3) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
      out[(o + n) * 2] = cr(rope.x[i0], rope.x[i], rope.x[i + 1], rope.x[i3]); out[(o + n) * 2 + 1] = cr(rope.y[i0], rope.y[i], rope.y[i + 1], rope.y[i3]); n++;
    }
  }
  out[(o + n) * 2] = rope.x[RN - 1]; out[(o + n) * 2 + 1] = rope.y[RN - 1]; n++;
  crimp(out, o, n, 0.20 * S.W * (1 - tension));
  return n;
}
function crimp(out, o, n, amp) {
  let len = 0;
  for (let i = 1; i < n - 1; i++) {
    const a = (o + i) * 2, tx = out[a + 2] - out[a - 2], ty = out[a + 3] - out[a - 1], tl = Math.hypot(tx, ty) || 1;
    len += Math.hypot(out[a] - out[a - 2], out[a + 1] - out[a - 1]);
    const c = Math.sin(len / (2.5 * S.W) * 6.2831853) * amp * Math.min(1, i / 4, (n - 1 - i) / 4);
    out[a] += -ty / tl * c; out[a + 1] += tx / tl * c;
  }
}
function curveToPts(out, o, ax, ay, bx, by, sag) {
  const d = Math.hypot(bx - ax, by - ay), n = Math.max(8, Math.min(240, Math.round(d / 3)));
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + sag;
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out[(o + i) * 2] = u * u * ax + 2 * u * t * mx + t * t * bx; out[(o + i) * 2 + 1] = u * u * ay + 2 * u * t * my + t * t * by; }
  crimp(out, o, n + 1, 0.20 * S.W);
  return n + 1;
}
function present() {
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fboScene); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  gl.blitFramebuffer(0, 0, sceneW, sceneH, 0, 0, canvas.width, canvas.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (K.heapShown > 4) {
    const c = heapAt(), grow = Math.sqrt(K.heapShown / HEAP_N), dpr = canvas.width / S.w;
    gl.useProgram(progBlob.p); gl.bindVertexArray(vaoFull);
    const bx = (c[0] + S.W * 1.2 - K.cam.x) * K.cam.z + S.w / 2, by = (c[1] + S.W * 1.8 - K.cam.y) * K.cam.z + S.h / 2;
    gl.uniform4f(progBlob.u.uBlob, bx * dpr, canvas.height - by * dpr, (5 + 23 * grow) * S.W * dpr * K.cam.z, 0.66 * Math.min(1, grow * 3));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(progYarn.p); yarnUniforms(c, S.W, 1, K.heapShown);
    gl.bindVertexArray(heap.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, K.heapShown * 2);
  }
  let n = 0; const kNow = Math.floor(K.U);
  const draws = [];
  if (K.mode === 'idle' || K.mode === 'pull' || K.mode === 'auto') {
    const a = [rope.x[0], rope.y[0]], d = Math.hypot(rope.x[RN - 1] - a[0], rope.y[RN - 1] - a[1]);
    const tension = rope.pinEnd ? Math.max(0, Math.min(1, (d / ((RN - 1) * S.W * 1.05) - 0.8) * 3)) : 0;
    const c = ropeToPts(strandPts, n, tension * 0.85);
    draws.push([n, c, true]); n += c;
    if (rope.pinEnd && K.heapShown > 4) {
      const ht = heapTop(); const dd = Math.hypot(ht[0] - K.hand.x, ht[1] - K.hand.y);
      const c2 = curveToPts(strandPts, n, K.hand.x, K.hand.y, ht[0], ht[1], 10 + dd * 0.22);
      draws.push([n, c2, false]); n += c2;
    }
  } else if ((K.mode === 'knit' && K.heapShown > 4) || (K.mode === 'intro' && K.U > 0)) {
    const ht = K.mode === 'intro' ? [S.cx + S.cw + 30 * S.W, S.cy + S.ch * 0.9] : heapTop(), a = [K.nx || stitchPos(K.U)[0], K.ny || stitchPos(K.U)[1]]; const dd = Math.hypot(ht[0] - a[0], ht[1] - a[1]);
    const c2 = curveToPts(strandPts, n, a[0], a[1], ht[0], ht[1], 8 + dd * 0.10);
    draws.push([n, c2, false]); n += c2;
  }
  const sf = K.mode === 'idle' ? sweepFront() : null;
  if (sf) {
    const ex = S.w + 30, ey = sf[1] + (S.w - sf[0]) * 0.22 + 4 * S.W; const dd = Math.hypot(ex - sf[0], ey - sf[1]);
    const c3 = curveToPts(strandPts, n, sf[0], sf[1], ex, ey, -dd * 0.10);
    draws.push([n, c3, false, sf]); n += c3; wake();
  }
  if (n) {
    let v = 0;
    for (const [o, c, taper, sf2] of draws) {
      const sub = strandPts.subarray(o * 2, (o + c) * 2);
      if (sf2) v = fillRibbon(strand, sub, c, () => sf2[2], () => sf2[3], null, v);
      else v = fillRibbon(strand, sub, c, (i, len) => Math.max(0, kNow - len / (2.6 * S.W)), taper && !rope.pinEnd ? (i) => (i > c - 4 ? 0.55 + 0.15 * (c - 1 - i) : 1) : null, null, v);
      strand.data.copyWithin(v * 2 * STRIDE, (v - 1) * 2 * STRIDE, v * 2 * STRIDE);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, strand.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, strand.data.subarray(0, v * 2 * STRIDE));
    gl.useProgram(progYarn.p); yarnUniforms([0, 0], 1, 0, 0); gl.bindVertexArray(strand.vao);
    let o = 0; for (const [, c] of draws) { gl.drawArrays(gl.TRIANGLE_STRIP, o * 2, c * 2); o += c; }
  }
  gl.disable(gl.BLEND); gl.bindVertexArray(null);
}

let slow = 0, fast = 0, frames = 0;
function tick(dt, noDraw) {
  tNow += dt;
  update(dt);
  uploadStitches();
  if (noDraw) return false;
  const heavy = sceneDirty;
  if (heavy) drawScene();
  present();
  return heavy;
}
function frame(ms) {
  requestAnimationFrame(frame);
  const real = ms - lastReal; lastReal = ms;
  if (TEST.manual) return;
  if (awake <= 0 && !sceneDirty && !pageFresh) return;
  awake--;
  const heavy = tick(Math.min(0.05, Math.max(0.001, real / 1000)));
  frames++;
  if (heavy && frames > 20 && !TEST.q) {
    if (real > 26) slow++; else if (real < 19) fast++;
    if (slow > 24 && S.q > 0.5) { S.q = Math.max(0.5, S.q * 0.82); slow = 0; fast = 0; allocScene(); }
    if (slow + fast > 240) { slow = 0; fast = 0; }
  }
}
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => Promise.all([document.fonts.load("800 128px Outfit")]).catch(() => {})).then(() => { fontsReady = true; layout(); });
setTimeout(() => { fontsReady = true; wake(); }, 1500);
layout();
requestAnimationFrame(frame);

window.__knit = {
  S, K, TEST, rope, COLS, ROWS, stitchPos, heapAt,
  step(ms) { const n = Math.max(1, Math.round(ms / 16.6667)); for (let i = 0; i < n; i++) tick(ms / n / 1000, i < n - 1); },
  get time() { return tNow; }, get active() { return active.length; }, get pageErr() { return pageErr; }, get ready() { return !firstRead; },
  skipIntro, startAuto, layout, dirty() { sceneDirty = true; },
};
})();
