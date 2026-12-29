// 화면과 상관없는 셈. 브라우저, 자료만들기.mjs, 검사.mjs가 함께 쓴다.
export const SLOTS = ['am', 'noon', 'pm', 'night'];
export const SLOT_NAME = { am: '아침', noon: '점심', pm: '저녁', night: '자기 전' };
export const SHAPES = ['round', 'oval', 'capsule', 'bottle', 'sachet', 'tube', 'patch', 'drop', 'pack', 'tri', 'square', 'diamond', 'penta', 'hexa', 'octa', 'soft']; // 보낸 링크가 차례로 가리키니 끝에만 더한다
export const COLOR_NAME = ['하양', '노랑', '주황', '분홍', '빨강', '파랑', '초록', '갈색', '연두', '청록', '남색', '자주', '보라', '회색', '검정'];
export const COLORS = COLOR_NAME.length;
export const SOON = 30; // 유효기간이 이만큼 안으로 남으면 알린다(일)
const DAY = 864e5;

const p2 = n => String(n).padStart(2, '0');
const utc = d => Date.parse(d + 'T00:00:00Z');
const iso = ms => new Date(ms).toISOString().slice(0, 10);
export const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(utc(d)) && iso(utc(d)) === d;
export const addDays = (d, n) => iso(utc(d) + n * DAY);
export const daysTo = (a, b) => Math.round((utc(b) - utc(a)) / DAY);
export const weekday = d => new Date(utc(d)).getUTCDay();
export const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
// 새벽 3시까지는 전날로 친다. 자정 넘어 먹은 「자기 전」 약이 다음 날 칸에 들어가지 않게.
export function today(now = new Date()) { const d = new Date(now.getTime() - 3 * 36e5); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
export const clock = (now = new Date()) => `${p2(now.getHours())}:${p2(now.getMinutes())}`;
export const slotNow = h => h >= 3 && h < 11 ? 'am' : h >= 11 && h < 16 ? 'noon' : h >= 16 && h < 21 ? 'pm' : 'night';

// ---- 먹는 날 ----
// 먹는 때를 고쳐도 지난 날의 기록은 그때의 때로 본다. 고치기 전의 때는 was에 「이날까지」와 함께 남는다
export const at = (m, d) => m.was?.find(w => d <= w.to) || m;
export function due(med, d) {
  const m = at(med, d);
  if (!m.slots.length || d < m.start || (m.end && d > m.end)) return false;
  const r = m.rep;
  if (r.k === 'week') return r.d.includes(weekday(d));
  if (r.k === 'n') return daysTo(m.start, d) % r.n === 0;
  if (r.k === 'month') { const [y, mo, day] = d.split('-').map(Number); return day === Math.min(r.d, lastDay(y, mo)); }
  return true;
}
// 고친 약(next)에 고치기 전의 때를 붙인다. 시작한 날까지 고쳤으면 처음부터 잘못 적은 것으로 보고 지난 날도 새로 셈한다
export function revise(old, next, d) {
  if (!old.slots.length && next.slots.length && next.start === old.start) next = { ...next, start: d }; // 상비약이던 것은 오늘부터 먹는 약이 된다
  if (next.start !== old.start) return { ...next, was: [] };
  const was = old.was || [], y = addDays(d, -1), key = m => JSON.stringify([m.slots, m.rep]);
  if (!old.slots.length || old.start >= d || key(old) === key(next) || was.at(-1)?.to === y) return { ...next, was };
  return { ...next, was: [...was, { to: y, slots: old.slots, rep: old.rep, start: old.start, end: old.end }].slice(-20) };
}
// 하루의 칸: 칸마다 먹을 약과 먹은 약. 뚜껑을 닫은 뒤 약을 더 넣으면 그 약만 남아 다시 열린다.
export function dayBox(meds, log, d) {
  return SLOTS.map(slot => {
    const list = meds.filter(m => at(m, d).slots.includes(slot) && due(m, d)), rec = log[d]?.[slot];
    const left = list.filter(m => !rec?.ids.includes(m.id)), has = list.length > 0 || !!rec?.ids.length; // 약을 뺐어도 먹은 기록은 남는다
    return { slot, list, left, has, done: has && !left.length, time: rec?.t || '' };
  });
}
// from부터 to까지 먹을 때와 표시한 때를 센다. 오늘은 아직 안 온 때가 있으니 먹은 것만 넣는다
export function tally(meds, log, from, to, now) {
  let all = 0, done = 0;
  for (let d = from; d <= to && d <= now; d = addDays(d, 1)) for (const b of dayBox(meds, log, d)) if (b.has && (d < now || b.done)) { all++; if (b.done) done++; }
  return { all, done };
}
export function expiry(exp, d) {
  if (!exp) return { k: 'none' };
  const n = daysTo(d, exp);
  return { k: n < 0 ? 'over' : n <= SOON ? 'soon' : 'ok', n };
}

// ---- 이름 ----
const short = s => s.replace(/밀리그[람램]/g, 'mg').replace(/마이크로그[람램]/g, '㎍').replace(/밀리리터/g, 'mL').replace(/(\d)그[람램]/g, '$1g').replace(/퍼센트/g, '%');
export const norm = s => short(String(s)).toLowerCase().replace(/캅셀/g, '캡슐').replace(/[\s·,\-_()（）[\]]/g, '');
// 「타이레놀정500밀리그람(아세트아미노펜)」 → 타이레놀정 / 500mg / 아세트아미노펜. 뜻이 바뀌지 않게 단위만 줄인다.
export function splitName(full) {
  const m = /^([^(（]+)(.*)$/s.exec(full.trim()) || [0, full, ''];
  const sub = [...m[2].matchAll(/[(（]([^()（）]+)[)）]/g)].map(x => x[1]).filter(x => !/수출/.test(x)).join(', ');
  const q = /^(.*?[^\d.,/])(\d[\d.,/]*\s*(?:mg|㎍|mL|g|%).*)$/i.exec(short(m[1].trim()));
  return { title: q ? q[1].trim() : m[1].trim(), dose: q ? q[2].trim() : '', sub };
}
export function shapeOf(text) {
  const t = String(text);
  return /점안|점이|점비/.test(t) ? 'drop' : /캡슐|캅셀/.test(t) ? 'capsule' : /산제|과립|세립|건조시럽|가루/.test(t) ? 'sachet'
    : /시럽|현탁|내복액|액제|내용액|엘릭서|드링크|분무|스프레이|액$/.test(t) ? 'bottle' : /연고|크림|겔|로션|안연고/.test(t) ? 'tube'
    : /패치|플라스타|카타플라|첩부|파스|패취|밴드/.test(t) ? 'patch' : /주사|수액|키트/.test(t) ? 'pack' : /장방형|타원형/.test(t) ? 'oval' : /정/.test(t) ? 'round' : 'pack';
}
// 식약처 낱알식별 한 줄 → [모양, 색, 둘째 색]. 둘째 색은 반반인 캡슐에만 쓴다(없으면 -1). 모양이 「기타」면 제형으로 짐작한 것(base)을 둔다
const LOOK = { 원형: 'round', 타원형: 'oval', 장방형: 'oval', 삼각형: 'tri', 사각형: 'square', 마름모형: 'diamond', 오각형: 'penta', 육각형: 'hexa', 팔각형: 'octa' };
const colorNo = s => Math.max(0, COLOR_NAME.indexOf(String(s || '').split(',')[0].trim()));
export function lookOf(p, base) {
  const f = p.FORM_CODE_NAME || '', shape = /연질캡슐/.test(f) ? (p.DRUG_SHAPE === '원형' ? 'round' : 'soft') : /캡슐/.test(f) ? 'capsule' : LOOK[p.DRUG_SHAPE] || base, c = colorNo(p.COLOR_CLASS1);
  return [shape, c, shape === 'capsule' ? (p.COLOR_CLASS2 ? colorNo(p.COLOR_CLASS2) : c) : -1];
}
// 식약처 분류 → 쉬운 말. 뜻이 틀릴 수 있는 분류는 뺀다: 플라빅스(혈전약)는 콜레스테롤약과 같은 「동맥경화용제」이고,
// 뇌전증약은 신경통에도 쓰며, 정신과약과 항암제는 남이 화면을 볼 수 있어 적지 않는다
const KIND = { 혈압강하제: '혈압약', 당뇨병용제: '당뇨약', 동맥경화용제: '동맥경화약', '해열.진통.소염제': '진통제', 소화성궤양용제: '위장약', 제산제: '위장약', 건위소화제: '소화제', 항히스타민제: '알레르기약', '기타의 알레르기용약': '알레르기약', 진해거담제: '기침, 가래약', 골격근이완제: '근육 푸는 약', 간장질환용제: '간약', 혈액응고저지제: '피가 굳지 않게 하는 약', 통풍치료제: '통풍약', 이뇨제: '이뇨제', '갑상선, 부갑상선호르몬제': '갑상선약', '주로 그람양성, 음성균에 작용하는 것': '항생제', '주로 그람양성균에 작용하는 것': '항생제', '주로 그람양성균, 리케치아, 비루스에 작용하는 것': '항생제', '기타의 비타민제': '비타민', '비타민 B제(비타민 B1을 제외)': '비타민', '비타민 A 및 D제': '비타민', '혼합비타민제(비타민AD 혼합제제를 제외)': '비타민', 칼슘제: '칼슘제', 구충제: '구충제', 치과구강용약: '잇몸약' };
export const kindOf = p => KIND[p.CLASS_NAME] || '';
// 「ㅌㅇㄹㄴ」으로도 찾는다. 자판이 ㄱㅅ을 ㄳ으로 묶어 넣는 것도 푼다
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', PAIR = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const cho = s => [...s].map(c => c >= '가' && c <= '힣' ? CHO[Math.floor((c.charCodeAt(0) - 0xAC00) / 588)] : c).join('');
// list: [품목기준코드, 이름, 업체, 모양, 0 일반 / 1 전문 / 2 모름, 색, 둘째 색, 무슨 약]. 색부터는 낱알식별 자료가 있는 약만
export function search(list, q, max = 40) {
  const j = String(q).replace(/\s/g, '').replace(/[ㄳ-ㅄ]/g, c => PAIR[c] || c);
  if (/^[ㄱ-ㅎ]{2,}$/.test(j)) return list.map(it => [it.c ??= cho(norm(splitName(it[1]).title)), it]).filter(x => x[0].startsWith(j)).sort((a, b) => a[0].length - b[0].length || (a[1][1] < b[1][1] ? -1 : 1)).slice(0, max).map(x => x[1]);
  // 「타이레놀 500mg」도 「타이레놀정500밀리그람」을 찾게, 띄어쓰기와 숫자 앞에서 끊어 낱말마다 본다
  const ks = String(q).split(/\s+|(?<=[^\d.,\s])(?=\d)/).map(norm).filter(Boolean), k = ks[0]; if (!k) return [];
  // 숫자는 앞이 이어지지 않아야 맞은 것이다. 「5」로 2.5mg이나 15mg이 나오면 함량을 잘못 고른다
  const has = (n, x) => { if (!/^\d/.test(x)) return n.includes(x); for (let i = n.indexOf(x); i >= 0; i = n.indexOf(x, i + 1)) if (!/[\d.,]/.test(n[i - 1] || '')) return true; return false; }, hit = [];
  for (const it of list) {
    const n = it.n ??= norm(it[1]), i = n.indexOf(k);
    if (i < 0 || !ks.every(x => has(n, x))) continue;
    const head = norm(it[1].split(/[(（]/)[0]);
    hit.push([i === 0 ? 0 : head.includes(k) ? 1 : 2, splitName(it[1]).title.length, it]); // 군더더기 없는 이름부터
  }
  return hit.sort((a, b) => a[0] - b[0] || a[1] - b[1] || (a[2][1] < b[2][1] ? -1 : 1)).slice(0, max).map(h => h[2]);
}

// ---- 바코드 ----
export function eanOk(c) { if (!/^\d{13}$/.test(c)) return false; let s = 0; for (let i = 0; i < 12; i++) s += c[i] * (i % 2 ? 3 : 1); return (10 - s % 10) % 10 === +c[12]; }
// 상자 바코드(13자리)와, 유효기간이 함께 든 GS1 바코드를 읽는다
export function parseCode(text) {
  const t = String(text).trim(), plain = t.replace(/[\s-]/g, '');
  if (eanOk(plain)) return { code: plain, exp: '' };
  const ai = {};
  if (t.startsWith('(')) for (const m of t.matchAll(/\((\d{2,4})\)([^(]*)/g)) ai[m[1]] = m[2].trim();
  else {
    let s = t.replace(/^\][a-zA-Z]\d/, '').replace(/^\x1d/, '');
    while (s) {
      const k = s.slice(0, 2), fix = { '01': 14, 11: 6, 13: 6, 15: 6, 17: 6 }[k];
      if (!fix && k !== '10' && k !== '21') break;
      const end = fix ? 2 + fix : (s.indexOf('\x1d') + 1 || s.length + 1) - 1;
      ai[k] = s.slice(2, end); s = s.slice(end).replace(/^\x1d/, '');
    }
  }
  const code = (ai['01'] || '').slice(1);
  if (!/^\d{14}$/.test(ai['01'] || '') || !eanOk(code)) return null;
  let exp = '';
  if (/^\d{6}$/.test(ai['17'] || '')) {
    const y = 2000 + +ai['17'].slice(0, 2), mo = +ai['17'].slice(2, 4), d = +ai['17'].slice(4);
    if (mo >= 1 && mo <= 12) { const e = `${y}-${p2(mo)}-${p2(d || lastDay(y, mo))}`; if (isDate(e)) exp = e; }
  }
  return { code, exp };
}

// ---- 저장된 것 다듬기 (옮겨 온 글은 믿지 않는다) ----
const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
function sched(m) {
  const r = m.rep && typeof m.rep === 'object' ? m.rep : {}, start = isDate(m.start) ? m.start : today();
  const week = Array.isArray(r.d) ? [...new Set(r.d.filter(x => Number.isInteger(x) && x >= 0 && x < 7))] : [];
  const rep = r.k === 'week' && week.length ? { k: 'week', d: week } : r.k === 'n' && Number.isInteger(r.n) && r.n > 1 && r.n <= 90 ? { k: 'n', n: r.n }
    : r.k === 'month' && Number.isInteger(r.d) && r.d > 0 && r.d < 32 ? { k: 'month', d: r.d } : { k: 'day' };
  return { slots: Array.isArray(m.slots) ? SLOTS.filter(s => m.slots.includes(s)) : [], rep, start, end: isDate(m.end) && m.end >= start ? m.end : '' };
}
// 새겨진 것을 말로. 자료의 |는 나누는 줄, ╋는 십자로 나누는 줄, 「마크」는 회사 마크다. like는 그 마크가 닮은 글자
export function markWords(t, like = '') {
  const s = String(t || ''), w = s.replace(/[|╋]/g, ' ').replace(/마크/g, ` 회사 마크${like ? `(${like} 모양)` : ''} `).replace(/\s+/g, ' ').trim();
  return [w, /╋/.test(s) ? '십자로 나누는 줄' : /\|/.test(s) ? '나누는 줄' : ''].filter(Boolean).join(', ');
}
// 목록에 적는 짧은 말. 나누는 줄은 자세한 화면에서만 말한다
export const markText = m => { const [f, b] = String(m || '').split('\t').map(x => markWords(x.replace(/[|╋]/g, ' '))); return [f && '앞 ' + f, b && '뒤 ' + b].filter(Boolean).join(', '); };
const and = (a, b) => a + ((a.charCodeAt(a.length - 1) - 44032) % 28 ? '과 ' : '와 ') + b;
export const colorText = (a, b) => a && b && a !== b ? and(a, b) : a || b || '';
export function cleanMed(m) {
  if (!m || typeof m !== 'object') return null;
  const name = str(m.name, 200).trim(); if (!name) return null;
  const was = (Array.isArray(m.was) ? m.was : []).filter(w => w && typeof w === 'object' && isDate(w.to)).slice(-20).map(w => ({ to: w.to, ...sched(w) })).sort((a, b) => a.to < b.to ? -1 : 1);
  return {
    id: typeof m.id === 'string' && /^[a-z0-9-]{1,40}$/.test(m.id) ? m.id : newId(), item: /^\d{1,12}$/.test(m.item) ? m.item : '', name, maker: str(m.maker, 80), rx: [0, 1].includes(m.rx) ? m.rx : 2,
    shape: SHAPES.includes(m.shape) ? m.shape : 'pack', color: Number.isInteger(m.color) && m.color >= 0 && m.color < COLORS ? m.color : 0, color2: Number.isInteger(m.color2) && m.color2 >= 0 && m.color2 < COLORS ? m.color2 : -1,
    mark: typeof m.mark === 'string' && (!m.mark || m.mark.split('\t').length === 3) ? str(m.mark, 120) : /^\d{1,12}$/.test(m.item) ? null : '', // 앞 글자, 뒤 글자, 모양. 탭으로 가른다. null이면 아직 안 찾아본 것(모양을 적지 않던 예전 판도)
    kind: typeof m.kind === 'string' ? str(m.kind, 20) : /^\d{1,12}$/.test(m.item) ? null : '', // null이면 아직 안 찾아본 것
    look: [1, 2].includes(m.look) ? m.look : 0, // 그림: 0 아직 안 맞춰 봄, 1 짐작이거나 사람이 고름, 2 식약처 자료
    ...sched(m), was, qty: str(m.qty, 20).trim(), exp: isDate(m.exp) ? m.exp : '',
  };
}
export const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
export function cleanState(s) {
  s = s && typeof s === 'object' ? s : {};
  const seen = new Set(), meds = (Array.isArray(s.meds) ? s.meds : []).slice(0, 200).map(cleanMed).filter(m => m && !seen.has(m.id) && seen.add(m.id)), log = {};
  for (const [d, day] of Object.entries(s.log && typeof s.log === 'object' ? s.log : {}).slice(-400)) if (isDate(d) && day && typeof day === 'object')
    for (const k of SLOTS) if (day[k] && Array.isArray(day[k].ids)) (log[d] ??= {})[k] = { t: /^\d\d:\d\d$/.test(day[k].t) ? day[k].t : '', ids: day[k].ids.filter(x => typeof x === 'string').slice(0, 200) };
  return { meds, log };
}
const enc = v => { let b = ''; for (const c of new TextEncoder().encode(JSON.stringify(v))) b += String.fromCharCode(c); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, ''); };
const dec = t => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
const HEAD = '하루약통1:';
export const pack = state => HEAD + enc({ meds: state.meds, log: state.log });
export function unpack(text) {
  const m = /하루약통1:([\w-]+)/.exec(String(text).normalize('NFC').replace(/\s/g, '')); if (!m) return null;
  try { const s = cleanState(dec(m[1])); return s.meds.length ? s : null; } catch { return null; }
}

// ---- 링크로 건네기 ----
// 링크가 메신저에서 잘리지 않게 짧게 줄인다. 자료에 있는 약은 번호만 싣고 이름은 받는 쪽이 찾는다. 먹은 기록은 싣지 않는다
const d6 = d => d ? d.slice(2).replace(/-/g, '') : 0, d10 = v => /^\d{6}$/.test(v) ? `20${v.slice(0, 2)}-${v.slice(2, 4)}-${v.slice(4)}` : '';
export const packGift = meds => '1' + enc(meds.map(m => {
  const r = m.rep, a = [m.item || '=' + m.name, SLOTS.reduce((n, s, i) => n | m.slots.includes(s) << i, 0), SHAPES.indexOf(m.shape), m.color, m.slots.length ? d6(m.start) : 0, d6(m.exp), d6(m.end), r.k === 'week' ? 'w' + r.d.join('') : r.k === 'n' ? 'n' + r.n : r.k === 'month' ? 'm' + r.d : 0, m.qty || 0, m.color2 + 1];
  while (!a[a.length - 1]) a.pop(); return a;
}));
// find(번호) → 자료의 줄. 남이 만든 링크일 수 있으니 모두 cleanMed를 거친다
export function unpackGift(t, find) {
  let list; try { if (t[0] !== '1' || t.length > 40000) return null; list = dec(t.slice(1)); } catch { return null; }
  if (!Array.isArray(list) || !list.length || list.length > 200) return null;
  const meds = []; let miss = 0;
  for (const a of list) {
    if (!Array.isArray(a) || typeof a[0] !== 'string') { miss++; continue; }
    const it = a[0][0] === '=' ? ['', a[0].slice(1), '', '', 2] : find(a[0]), r = String(a[7] || ''), n = +r.slice(1);
    const m = it && cleanMed({ item: it[0], name: it[1], maker: it[2], rx: it[4], slots: SLOTS.filter((_, i) => a[1] >> i & 1), shape: SHAPES[a[2]], color: a[3], color2: a[9] - 1, start: d10(a[4]), exp: d10(a[5]), end: d10(a[6]), qty: a[8], rep: r[0] === 'w' ? { k: 'week', d: [...r.slice(1)].map(Number) } : r[0] === 'n' ? { k: 'n', n } : r[0] === 'm' ? { k: 'month', d: n } : null });
    m ? meds.push(m) : miss++;
  }
  return meds.length ? { meds, miss } : null;
}
// 이미 있는 약은 하나 더 만들지 않고 고친다. 같은 약이 두 칸이 되면 두 번 먹을 수 있다
export function planGift(have, got) {
  const same = (a, b) => a.item ? a.item === b.item : !b.item && a.name === b.name, key = m => JSON.stringify([m.slots, m.rep.k === 'week' ? [...m.rep.d].sort() : m.rep, m.rep.k === 'n' ? m.start : '', m.end, m.exp, m.qty]), used = new Set();
  return got.map(m => {
    const olds = have.filter(x => same(x, m) && !used.has(x.id)), old = olds.find(x => key(x) === key(m)) || olds[0]; if (!old) return { k: 'new', m };
    used.add(old.id); return key(old) === key(m) ? { k: 'same', m: old, old } : { k: 'change', old, m: { ...m, id: old.id } };
  });
}

// ---- 달력 알림(.ics) ----
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
// 달력에 넣은 때와 지금의 때가 같은지 견주는 열쇠. 끝나는 날이 지난 것은 달력에서도 저절로 끝나니 어긋난 것이 아니다
export const calKeys = (meds, times, d) => [...new Set(meds.filter(m => !m.end || m.end >= d).flatMap(m => m.slots.map(s => [s, times[s], JSON.stringify(m.rep), m.end].join('|'))))].sort();
export const calStale = (saved, cur, d) => cur.some(k => !saved.includes(k)) || saved.some(k => { const e = k.split('|').pop(); return !cur.includes(k) && !(e && e < d); });
// 달력은 다른 기기와 나눠 볼 수 있으니 약 이름은 적지 않는다
export function ics(meds, times, d, now = new Date()) {
  const ev = new Map();
  for (const m of meds) {
    let first = m.start > d ? m.start : d, i = 0;
    while (i++ < 800 && !due(m, first)) first = addDays(first, 1);
    if (!due(m, first)) continue;
    const r = m.rep, md = r.k === 'month' && r.d > 28 ? Array.from({ length: r.d - 27 }, (_, j) => 28 + j).join() + ';BYSETPOS=-1' : r.d;
    const rule = r.k === 'week' ? 'WEEKLY;BYDAY=' + [...r.d].sort().map(x => BYDAY[x]).join() : r.k === 'n' ? 'DAILY;INTERVAL=' + r.n : r.k === 'month' ? 'MONTHLY;BYMONTHDAY=' + md : 'DAILY';
    for (const s of m.slots) ev.set([s, first, rule, m.end].join('|'), { s, first, rule, end: m.end });
  }
  if (!ev.size) return '';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//haru-yaktong//KO', 'CALSCALE:GREGORIAN'], stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  for (const e of ev.values()) {
    const day = e.first.replace(/-/g, ''), t = times[e.s].replace(':', '') + '00';
    L.push('BEGIN:VEVENT', `UID:${e.s}-${day}-${e.rule.replace(/[^A-Z0-9]/g, '')}-${e.end || 'on'}@haru-yaktong`, 'DTSTAMP:' + stamp, `DTSTART:${day}T${t}`, 'DURATION:PT10M',
      `RRULE:FREQ=${e.rule}${e.end ? `;UNTIL=${e.end.replace(/-/g, '')}T235959` : ''}`, `SUMMARY:${SLOT_NAME[e.s]} 약 먹을 시간`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:약 먹을 시간', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT');
  }
  return L.concat('END:VCALENDAR', '').join('\r\n');
}
