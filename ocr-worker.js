// 사진 속 글자를 휴대폰 안에서 읽는다. PP-OCRv5(글자 찾기)와 Qota-OCR(한국어 읽기)을 onnxruntime-web으로 돌린다. 사진은 이 일꾼 밖으로 나가지 않는다
import * as ort from './vendor/ocr-2/ort.wasm.min.mjs';
const AT = new URL('./vendor/ocr-2/', import.meta.url).href, FILES = { wasm: ['ort-wasm-simd-threaded.wasm', 14848852], det: ['det.onnx', 4826518], rec: ['rec.onnx', 15330687] };
const LONG = 1280, KEEP = .3, SURE = .55, GROW = 1.6; // 찾기에 넣는 긴 쪽 길이, 글자로 볼 문턱, 덩이로 볼 문턱, 덩이를 넓히는 정도
let ready;
const load = say => ready ??= (async () => {
  const total = Object.values(FILES).reduce((a, f) => a + f[1], 0); let got = 0; const get = async ([name, size]) => {
    const r = await fetch(AT + name); if (!r.ok) throw new Error('받지 못함 ' + name); const out = new Uint8Array(size), rd = r.body.getReader(); let n = 0;
    for (let x; !(x = await rd.read()).done;) { if (n + x.value.length > size) throw new Error('크기가 다름 ' + name); out.set(x.value, n); n += x.value.length; got += x.value.length; say(got / total); }
    if (n !== size) throw new Error('덜 받음 ' + name); return out;
  };
  const [wasm, det, rec, dict] = await Promise.all([get(FILES.wasm), get(FILES.det), get(FILES.rec), fetch(AT + 'dict.txt').then(r => { if (!r.ok) throw new Error('받지 못함 dict'); return r.text(); })]);
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = AT; ort.env.wasm.wasmBinary = wasm.buffer; ort.env.logLevel = 'error';
  const open = m => ort.InferenceSession.create(m, { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3 });
  return { det: await open(det), rec: await open(rec), chars: ['', ...dict.split('\n'), ' '] };
})().catch(e => { ready = null; throw e; });

// 사진은 { width, height, data(RGBA) }다. 그림판(OffscreenCanvas)이 없는 휴대폰이 있어 오리고 돌리는 것을 셈으로 한다
function turn({ width: w, height: h, data }, deg) {
  if (!deg) return { width: w, height: h, data }; const q = deg % 180 !== 0, W = q ? h : w, H = q ? w : h, a = new Uint32Array(data.buffer, data.byteOffset, w * h), o = new Uint32Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) o[deg === 90 ? x * W + (W - 1 - y) : deg === 180 ? w * h - 1 - i : (H - 1 - x) * W + y] = a[i]; return { width: W, height: H, data: new Uint8ClampedArray(o.buffer) };
}
// 가로 w, 세로 h로 오린다. 오린 그림의 (u, v)는 사진의 (ax*u + bx*v + cx, ay*u + by*v + cy)다. 줄일 때는 여러 곳을 재어 평균한다. 사진 밖은 하양
function crop({ width: W, height: H, data: d }, w, h, [ax, bx, cx, ay, by, cy]) {
  const n = Math.max(1, Math.min(4, Math.round(Math.hypot(ax, ay)))), N = w * h, o = new Float32Array(N * 3), k = 1 / (n * n);
  for (let v = 0, i = 0; v < h; v++) for (let u = 0; u < w; u++, i++) for (let q = 0; q < n * n; q++) {
    const uu = u + (q % n + .5) / n, vv = v + ((q / n | 0) + .5) / n, x = ax * uu + bx * vv + cx - .5, y = ay * uu + by * vv + cy - .5; if (x < -.5 || y < -.5 || x > W - .5 || y > H - .5) { o[i] += 255 * k; o[N + i] += 255 * k; o[2 * N + i] += 255 * k; continue; }
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), fx = Math.max(0, x - x0), fy = Math.max(0, y - y0), a = (y0 * W + x0) * 4, b = (y0 * W + x1) * 4, c = (y1 * W + x0) * 4, e = (y1 * W + x1) * 4;
    for (let z = 0; z < 3; z++) { const r = 2 - z; o[z * N + i] += ((d[a + r] * (1 - fx) + d[b + r] * fx) * (1 - fy) + (d[c + r] * (1 - fx) + d[e + r] * fx) * fy) * k; }
  }
  return o; // 파랑, 초록, 빨강 차례로 한 겹씩
}

// 볼록한 테두리를 돌며 가장 작은 네모를 찾는다
function rectOf(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = ps => { const h = []; for (const p of ps) { while (h.length > 1 && cross(h.at(-2), h.at(-1), p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half([...pts].reverse())]; let best = null;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length], t = Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), s = Math.sin(t); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of hull) { const u = x * c + y * s, v = y * c - x * s; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1; if (!best || w * h < best.w * best.h) { const u = (x0 + x1) / 2, v = (y0 + y1) / 2; best = { w, h, t, cx: u * c - v * s, cy: u * s + v * c }; }
  }
  if (!best) return null; if (best.w < best.h) { [best.w, best.h] = [best.h, best.w]; best.t += Math.PI / 2; } while (best.t > Math.PI / 2) best.t -= Math.PI; while (best.t <= -Math.PI / 2) best.t += Math.PI; return best;
}
async function boxes(m, img) {
  const k = Math.min(1, LONG / Math.max(img.width, img.height)), W = Math.max(32, Math.round(img.width * k / 32) * 32), H = Math.max(32, Math.round(img.height * k / 32) * 32);
  const n = W * H, x = crop(img, W, H, [img.width / W, 0, 0, 0, img.height / H, 0]), mean = [.485, .456, .406], std = [.229, .224, .225]; for (let c = 0; c < 3; c++) for (let i = c * n; i < (c + 1) * n; i++) x[i] = (x[i] / 255 - mean[c]) / std[c];
  const p = Object.values(await m.det.run({ [m.det.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, H, W]) }))[0].data, seen = new Uint8Array(n), stack = new Int32Array(n), out = [];
  for (let i = 0; i < n; i++) {
    if (seen[i] || p[i] <= KEEP) continue; let top = 0, area = 0, sum = 0; const edge = []; stack[top++] = i; seen[i] = 1;
    while (top) { const j = stack[--top], px = j % W, py = (j - px) / W; area++; sum += p[j]; let rim = 0; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const u = px + dx, v = py + dy; if (u < 0 || v < 0 || u >= W || v >= H) { rim = 1; continue; } const q = v * W + u; if (p[q] <= KEEP) rim = 1; else if (!seen[q]) { seen[q] = 1; stack[top++] = q; } } if (rim) edge.push([px, py]); }
    if (area < 24 || sum / area < SURE) continue; const r = rectOf(edge); if (!r || r.h < 4) continue; const grow = r.w * r.h * GROW / (r.w + r.h); r.w += grow; r.h += grow; const sx = img.width / W, sy = img.height / H; out.push({ cx: r.cx * sx, cy: r.cy * sy, w: r.w * sx, h: r.h * sy, t: r.t });
  }
  return out;
}
async function readOne(m, img, b) {
  const w = Math.max(16, Math.min(1600, Math.round(48 * b.w / b.h))), s = b.h / 48, c = Math.cos(b.t) * s, z = Math.sin(b.t) * s;
  const x = crop(img, w, 48, [c, -z, b.cx - c * w / 2 + z * 24, z, c, b.cy - z * w / 2 - c * 24]); for (let i = 0; i < x.length; i++) x[i] = x[i] / 127.5 - 1;
  const o = Object.values(await m.rec.run({ [m.rec.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, 48, w]) }))[0], [, T, C] = o.dims; let last = 0, t = '', sum = 0, cnt = 0;
  for (let i = 0; i < T; i++) { let k = 0, v = -1; for (let c = 0, q = i * C; c < C; c++) if (o.data[q + c] > v) { v = o.data[q + c]; k = c; } if (k && k !== last) { t += m.chars[k] ?? ''; sum += v; cnt++; } last = k; }
  return { t: t.trim(), c: cnt ? sum / cnt : 0 };
}
const mid = a => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 0;
async function read(id, img, say) {
  const m = await load(p => say({ id, step: 'load', p })); say({ id, step: 'find' }); let deg = 0, bs = await boxes(m, img);
  // 옆으로 누운 사진이면 세우고, 거꾸로면 뒤집는다. 긴 줄 여섯을 읽어 더 또렷한 쪽을 고른다
  // 누운 줄은 +90도와 -90도가 섞여 나온다. 크기만 보지 않으면 가운뎃값이 0이 되어 바로 선 것으로 잘못 안다
  if (bs.length && mid(bs.filter(b => b.w > b.h * 2).map(b => Math.abs(b.t))) > Math.PI / 4) { deg = 90; img = turn(img, 90); bs = await boxes(m, img); }
  const probe = async (im, a) => { const l = [...a].sort((x, y) => y.w - x.w).slice(0, 6); let s = 0; for (const b of l) s += (b.r = await readOne(m, im, b)).c; return l.length ? s / l.length : 0; };
  let c6 = 0; if (bs.length) { c6 = await probe(img, bs); if (c6 < .8) { const f = turn(img, 180), fb = await boxes(m, f), a = await probe(f, fb); if (a > c6 + .05) { img = f; bs = fb; deg += 180; c6 = a; } } }
  say({ id, step: 'seen', c: c6 }); // 여섯 줄의 또렷함. 흐리면 화면이 다 읽기 전에 다시 찍기를 권한다
  bs = bs.filter(b => b.w > 8 && b.h > 6).slice(0, 160); const tilt = mid(bs.filter(b => b.w > b.h * 3).map(b => b.t)), c = Math.cos(-tilt), s = Math.sin(-tilt), lines = [];
  for (let i = 0; i < bs.length; i++) { const b = bs[i], r = b.r ?? await readOne(m, img, b); say({ id, step: 'read', n: i + 1, all: bs.length }); if (r.t && r.c > .45) lines.push({ ...r, b, x: b.cx * c - b.cy * s - b.w / 2, y: b.cx * s + b.cy * c, w: b.w, h: b.h }); }
  return { id, step: 'done', deg, tilt, lines: lines.sort((p, q) => p.y - q.y || p.x - q.x) };
}
onmessage = async e => { const { id, img } = e.data; try { postMessage(await read(id, img, postMessage)); } catch (x) { postMessage({ id, step: 'fail', why: String(x?.message || x) }); } };
