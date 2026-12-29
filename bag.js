// 약봉투나 처방전에서 읽은 줄을 약과 먹는 법으로 바꾼다. 화면과 상관없는 셈이라 브라우저와 검사.mjs가 함께 쓴다
// 원칙: 함량 숫자가 다르면 다른 약이다. 이름이 글자 하나까지 같고 함량도 같을 때만 「맞음(sure)」이고, 나머지는 사람이 고른다
import { norm, splitName, SLOTS } from './logic.js';

const lev = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };
const nums = s => (String(s).match(/\d+(?:[.,]\d+)*/g) || []).map(x => x.replace(/,(?=\d{3})/g, '').replace(/\.0+$/, '')).join('/');
// 「밀리그램」은 멸리그램, 멜리그램으로 잘못 읽히기도 한다
const UNIT = '(?:m\\s?g|㎎|mcg|㎍|ug|g(?![a-z])|m\\s?l|㎖|%|iu|[가-힣]?리그[가-힣]|[가-힣]{1,2}로그[가-힣]|그[램람]|[가-힣]?리리터|단위|만단위)', WITH = new RegExp('^\\s*(\\d[\\d.,/]*)\\s*' + UNIT, 'i');
// 이름 바로 뒤에서만 함량을 찾는다. 숫자 앞뒤에 낯선 글자가 끼면(S5mg, 1Omg) 숫자를 잘못 읽은 것일 수 있으니 믿지 않는다(clean: false)
function doseAfter(raw, len) {
  let i = 0; for (let n = 0; i < raw.length && n < len; i++) if (!/[\s·,\-_()（）[\]]/.test(raw[i])) n++;
  const tail = raw.slice(i), m = WITH.exec(tail); if (m) return { dose: nums(m[1]), clean: true };
  const g = /^(\d[\d.,/]*)(.?)/.exec(tail); if (g) return { dose: nums(g[1]), clean: !/[a-zA-Z|!]/.test(g[2]) };
  return { dose: '', clean: !/^\s?[a-zA-Z|!]/.test(tail) };
}
export function indexOf(list) {
  const items = [], grams = new Map();
  for (const it of list) { const n = splitName(it[1]), title = norm(n.title); if (title.length < 2) continue; const s = new Set(); for (let k = 0; k < title.length - 1; k++) s.add(title.slice(k, k + 2)); const i = items.push({ it, title, dose: nums(n.dose), n: s.size }) - 1; for (const g of s) { let a = grams.get(g); if (!a) grams.set(g, a = []); a.push(i); } }
  return { items, grams };
}
// 줄의 또렷함이 이보다 낮으면 숫자를 믿지 않는다. 본뜬 사진 48장에서 숫자 줄이 이 아래에서는 셋에 하나꼴로 틀렸고, 위에서는 점을 놓친 「05」를 빼면 156줄 가운데 하나 틀렸다
export const SHARP = .85;
// 한 줄 → { cand: 후보 자료 줄들, sure, sim }. 약 이름 같지 않으면 null
export function findDrug(ix, line, sharp = 1) {
  // 「캡슐」은 캡술, 캡슬, 앱슬로 자주 잘못 읽힌다. 다른 낱말이 될 수 없는 꼴이라 바로잡는다
  const raw = String(line).replace(/[캡캅앱갭][슐술슬셀습쉴]/g, '캡슐').replace(/^[^가-힣a-zA-Z]+/, '').replace(/^\(?(?:급여|비급여|내복|외용|일반|전문)\)?\s*/, ''), s = norm(raw); if (s.length < 3 || !/[가-힣]{2}/.test(s.slice(0, 12))) return null;
  const hit = new Map(); for (let k = 0; k < Math.min(s.length - 1, 24); k++) for (const i of ix.grams.get(s.slice(k, k + 2)) || []) hit.set(i, (hit.get(i) || 0) + 1);
  const near = []; for (const [i, c] of hit) { const x = ix.items[i]; if (c / x.n < .5 || x.title.length < 3) continue; const sim = 1 - lev(s.slice(0, x.title.length), x.title) / x.title.length; if (sim >= .72) near.push([sim, x]); }
  if (!near.length) return null; near.sort((a, b) => b[0] - a[0] || b[1].title.length - a[1].title.length);
  const [sim, x0] = near[0], tail = doseAfter(raw, x0.title.length), dose = tail.dose, clean = tail.clean && sharp >= SHARP;
  const same = near.filter(n => n[0] === sim && n[1].title === x0.title).map(n => n[1]), exact = same.filter(n => n.dose === dose);
  // 이름이 비슷할 뿐이면 가까운 다른 이름도 함께 내놓는다
  const cand = sim === 1 ? (exact.length && clean ? exact : [...exact, ...same.filter(n => !exact.includes(n))]) : [...new Map(near.filter(n => n[0] >= sim - .12).slice(0, 40).filter(n => !dose || n[1].dose === dose).concat(near.slice(0, 1)).map(n => [n[1].it[0], n[1]])).values()];
  const kinds = new Map(); for (const c of cand) { const k = c.title + '|' + c.dose; if (!kinds.has(k)) kinds.set(k, c.it); } // 이름과 함량이 같으면 하나로
  return { sim, dose, sure: sim === 1 && clean && exact.length > 0 && kinds.size === 1, cand: [...kinds.values()].slice(0, 6) };
}

// ---- 먹는 법 ----
const COUNT = { 한: 1, 두: 2, 세: 3, 네: 4 }, day = s => { const m = /(\d{1,3})\s*일\s*(?:분|치|간)/.exec(s) || /(?:회|번)\s*[,x×]?\s*(\d{1,3})\s*일/.exec(s); return m && +m[1] > 0 && +m[1] <= 365 ? +m[1] : 0; };
export function howTo(text) {
  const s = String(text).replace(/\s+/g, ' '), o = {}; let m;
  if ((m = /(?:1\s*일|하루|일일)\s*(?:에\s*)?([1-4]|한|두|세|네)\s*(?:회|번)/.exec(s)) || (m = /(?:씩|(?:정|알|캡슐|포|m[lL])\s?[가-힣])\s*(?:1\s*일\s*)?([1-4])\s*(?:회|번)/.exec(s))) o.times = COUNT[m[1]] || +m[1];
  if ((m = /(?:1\s*회|한\s*번에|회당)\s*(\d+(?:\.\d+)?|반)\s*(정|알|캡슐|포|m[lL])/.exec(s)) || (m = /(\d+(?:\.\d+)?|반)\s*(정|알|캡슐|포|m[lL])\s*씩/.exec(s))) o.qty = amount(m[1], m[2]);
  const d = day(s); if (d) o.days = d; const w = [/아침/, /점심/, /저녁/, /취침|자기\s*전|잠들기/].map(r => r.test(s)); if (w.some(Boolean)) o.slots = SLOTS.filter((_, i) => w[i]); return o;
}
// 「05」는 「0.5」의 점을 놓친 것이다. 반 알이 다섯 알이 되지 않게 버린다
const num = t => /^0\d/.test(t) ? 0 : +t;
function amount(n, unit) { const v = n === '반' ? .5 : num(n); if (!(v > 0) || v > 50) return ''; const u = /정|알|캡슐/.test(unit) ? '알' : unit === '포' ? '포' : 'mL'; return u === '알' && v === .5 ? '반 알' : u === '알' && v % 1 === .5 ? `${v - .5}알 반` : v + u; }
// 하루 몇 번 → 때. 한 번이면 아침인지 저녁인지 모르니 비워 두고 사람이 고른다
export const slotsFor = h => h.slots?.length && (!h.times || h.slots.length === h.times) ? h.slots : h.times === 2 ? ['am', 'pm'] : h.times === 3 ? ['am', 'noon', 'pm'] : h.times === 4 ? [...SLOTS] : [];

// 읽은 줄 모두 → { drugs: [{ line, cand, sure, slots, qty, days }], lost: 약 같은데 못 찾은 줄 }
// 사진의 또렷함(줄마다의 또렷함을 평균한 것)이 이 아래면 흐리다고 알린다. 본뜬 사진 72장에서 잘 읽힌 38장은 하나도 걸리지 않고, 못 읽힌 34장 가운데 32장이 걸렸다
export const CLEAR = .88;
// 약 이름처럼 생긴 줄. 자료에서 못 찾았으면 사람에게 알리고, 그 아래 적힌 먹는 법을 윗약의 것으로 가져오지 않는다
const looks = l => /(?:정|캡슐|캅셀|시럽|과립|연고|크림|산|액)\s*(?:\d|\(|$)|\d\s*(?:mg|밀리그)/i.test(l.t) && /^[^가-힣a-zA-Z]*[가-힣]{3}/.test(l.t) && !/\(주\)|제약|^\[|씩|회|번|보관|복용|하세요|십시오|습니다|약사|의사|조제/.test(l.t);
export function readBag(ix, lines) {
  const crisp = lines.filter(l => l.c >= SHARP); // 먹는 법은 또렷한 줄에서만 가져온다. 나머지는 비워 두고 사람이 적는다
  const found = [], used = new Set(); for (const l of lines) { const f = findDrug(ix, l.t, l.c); if (f && !(f.sim < 1 && (f.cand[0][1].length < 5 || /제약|약품|\(주\)|입니다|약국|병원|의원|^\[/.test(l.t)))) { found.push({ line: l, ...f }); used.add(l); } }
  // 같은 약이 두 번 읽히면(이름과 설명에 거듭 나옴) 확실한 쪽, 먼저 나온 쪽 하나만
  const uniq = []; for (const f of found.sort((a, b) => b.sure - a.sure || a.line.y - b.line.y)) if (!uniq.some(u => u.cand.some(c => f.cand.some(d => d[0] === c[0])))) uniq.push(f); uniq.sort((a, b) => a.line.y - b.line.y);
  const all = howTo(crisp.filter(l => !used.has(l)).map(l => l.t).filter(t => /하루|1\s*일/.test(t) && /회|번/.test(t) && !/정씩|캡슐씩|포씩/.test(t)).join(' ')); if (!all.days) { const d = [...new Set(crisp.map(l => day(l.t)).filter(Boolean))]; if (d.length === 1) all.days = d[0]; }
  const drugs = uniq.map(f => {
    const { y, h, x } = f.line, floor = Math.min(y + h * 4.5, ...lines.filter(l => l.y > y + h * .6 && (used.has(l) || looks(l))).map(l => l.y - l.h * .4)), side = lines.filter(l => l !== f.line && Math.abs(l.y - y) < h * .7), below = lines.filter(l => l.y > y + h * .5 && l.y < floor && !used.has(l));
    let how = howTo([f.line, ...side, ...below].filter(l => l.c >= SHARP).map(l => l.t).join(' '));
    const cells = side.filter(l => l.x > x && /^[\d.]+$/.test(l.t.trim())).sort((a, b) => a.x - b.x).map(l => l.c >= SHARP ? num(l.t.trim()) : 0); // 처방전의 표: 1회 투약량, 하루 횟수, 총 날수
    if (!how.times && cells.length === 3 && cells[1] <= 4 && cells[2] <= 365) how = { ...how, times: cells[1] | 0, days: cells[2] | 0, qty: amount(String(cells[0]), /시럽|현탁|액/.test(f.cand[0][1]) ? 'mL' : /산$|과립|건조시럽/.test(f.cand[0][1].split('(')[0]) ? '포' : '정') };
    // 사진에서 오려 보여 줄 자리: 이름과 그 아랫줄, 그리고 표라면 옆 칸. 한 장으로 오리면 폭이 넓어 글자가 깨알만 해진다
    const box = a => ({ x0: Math.min(...a.map(l => l.x)), x1: Math.max(...a.map(l => l.x + l.w)), y0: y - h * .8, y1: Math.max(...a.map(l => l.y + l.h * .7)) }), right = side.filter(l => l.x > x), spans = [box([f.line, ...below.filter(l => l.y < y + h * 3.2 && l.x < x + f.line.w)]), ...(right.length ? [box(right)] : [])];
    // 봉투 머리에 적힌 먹는 법은 제 줄에 먹는 법이 따로 없는 약에만 준다. 제 줄에 날수가 있거나 흐려서 못 읽은 숫자가 있으면 메우지 않고 비워 둔다
    how = (how.days && !how.times) || [...side, ...below].some(l => l.c < SHARP && /\d/.test(l.t)) ? how : { ...all, ...how }; return { spans, line: f.line, cand: f.cand, sure: f.sure, sim: f.sim, slots: slotsFor(how), times: how.times || 0, qty: how.qty || '', days: how.days || 0 };
  });
  const lost = lines.filter(l => !used.has(l) && looks(l)).slice(0, 8);
  const long = lines.filter(l => l.t.length > 3); return { drugs, lost, clear: long.length ? long.reduce((a, l) => a + l.c, 0) / long.length : 0 };
}
