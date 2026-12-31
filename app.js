import * as L from './logic.js';
import { face, mini, art, icon, sign } from './art.js';
import { signsOf, lineSigns, rxSigns, rxSigns1, rxWho } from './signs.js';
import { indexOf, readBag, CLEAR } from './bag.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KEY = 'haru-yaktong-1', TIMES = { am: '08:00', noon: '12:30', pm: '18:30', night: '22:00' }, WD = '일월화수목금토';
const SHAPE_NAME = { round: '둥근 알약', oval: '긴 알약', capsule: '캡슐', bottle: '물약', sachet: '봉지약', tube: '연고', patch: '붙이는 약', drop: '안약', pack: '그 밖', tri: '세모 알약', square: '네모 알약', diamond: '마름모 알약', penta: '오각 알약', hexa: '육각 알약', octa: '팔각 알약', soft: '말랑한 캡슐' };
const pic = m => art(m.shape, m.color, m.color2);

// ---- 저장 ----
let broken = '', dirty = false; // dirty: 약을 적다가 아직 저장하지 않았다
const read = () => { const raw = localStorage.getItem(KEY); if (!raw) return {}; try { return JSON.parse(raw); } catch { broken = raw; return {}; } };
let conf = {}, S = { meds: [], log: {} }, canSave = true;
try { const j = read(); S = L.cleanState(j); conf = j.conf && typeof j.conf === 'object' ? j.conf : {}; if (broken) localStorage.setItem(KEY + '-망가진것', broken); } catch { canSave = false; }
const cal0 = conf.cal === 'no' || (Array.isArray(conf.cal) && conf.cal.every(x => typeof x === 'string')) ? conf.cal : null;
conf = { cal: cal0, size: [0, 1, 2].includes(conf.size) ? conf.size : 0, times: Object.fromEntries(L.SLOTS.map(s => [s, /^\d\d:\d\d$/.test(conf.times?.[s]) ? conf.times[s] : TIMES[s]])) };
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ ...S, conf })); dirty = false; return true; }
  catch { toast('이 휴대폰에 저장하지 못했어요. 비공개 창이면 보통 창에서 열어 주세요.'); return false; }
}
// 다른 창에서 고쳤으면 그 내용을 따라간다
addEventListener('storage', e => { if (e.key === KEY || e.key === null) { S = L.cleanState(read()); render(); } });

let now = L.today(), day = now;
const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`, mdw = d => `${md(d)} ${WD[L.weekday(d)]}요일`, ymd = d => `${d.slice(0, 4)}년 ${md(d)}`;
const nice = t => { const [h, m] = t.split(':').map(Number); return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`; };
const short = t => { const [h, m] = t.split(':'); return `${+h < 12 ? '오전' : '오후'} ${+h % 12 || 12}:${m}`; };
const nameHtml = m => { const n = L.splitName(m.name); return `<b>${esc(n.title)}${n.dose ? ` ${esc(n.dose)}` : ''}</b>`; };
const plainName = m => { const n = L.splitName(m.name); return n.title + (n.dose ? ' ' + n.dose : ''); };
const repText = m => { const r = m.rep; return r.k === 'week' ? [...r.d].sort().map(x => WD[x]).join(', ') + '요일마다' : r.k === 'n' ? (r.n === 2 ? '이틀에 한 번' : `${r.n}일에 한 번`) : r.k === 'month' ? `매달 ${r.d}일` : '날마다'; };
const whenText = m => m.slots.length ? `${repText(m)} ${m.slots.map(s => L.SLOT_NAME[s]).join(', ')}` : '필요할 때 먹는 상비약';
const expText = m => { const e = L.expiry(m.exp, now); return e.k === 'over' ? '기한 지났어요' : e.k === 'soon' ? (e.n ? `${e.n}일 남았어요` : '오늘까지예요') : e.k === 'ok' ? `${m.exp.slice(0, 4)}년 ${+m.exp.slice(5, 7)}월까지` : ''; };
const ended = m => m.slots.length > 0 && !!m.end && m.end < now;

let toastT;
function toast(text, act, fn) {
  const host = $('#dlg').open ? $('#dlg') : document.body; host.append($('#toast')); // 열린 창 위에 보이게
  $('#toast').innerHTML = `<div><span>${esc(text)}</span>${act ? `<button type="button">${esc(act)}</button>` : ''}</div>`;
  if (act) $('#toast button').onclick = () => { $('#toast').innerHTML = ''; fn(); };
  clearTimeout(toastT); toastT = setTimeout(() => $('#toast').innerHTML = '', act ? 12000 : 7000);
}

// ---- 오늘 ----
const nowSlot = () => L.SLOTS.indexOf(L.slotNow(new Date().getHours()));
// 때가 지났는데 뚜껑이 열린 칸. 오늘 막 넣은 약뿐이면 지나친 것이 아니다
const isLate = b => day === now && b.left.some(m => m.start < now) && L.SLOTS.indexOf(b.slot) < nowSlot();
// 아직 때가 안 된 칸은 단추를 옅게 한다. 아침에 저녁 단추를 잘못 누르지 않게
const early = b => day === now && L.SLOTS.indexOf(b.slot) > nowSlot();
const cell = (b, canEat) => `<article class="cell" data-slot="${b.slot}"${b.done ? ' data-done' : ''}><div class="lip"></div><div class="well"><div class="in"><div class="pad">
  <header><h2>${L.SLOT_NAME[b.slot]}</h2>${canEat && day === now && b.slot === L.slotNow(new Date().getHours()) ? '<span class="now">지금</span>' : isLate(b) ? '<span class="tag" data-k="soon">지났어요</span>' : ''}<span class="muted">${b.left.length || b.list.length}가지</span></header>
  ${b.list.map(m => { const took = !b.left.includes(m); return `<button type="button" class="pill${took ? ' took' : ''}" data-med="${m.id}" data-in="${b.slot}"><span class="pc" data-ph="${m.id}">${mini(m) || pic(m)}</span><span>${nameHtml(m)}<span class="muted">${took ? '먹었어요' : [m.kind && esc(m.kind), m.qty && `<span class="nw">한 번에 ${esc(m.qty)}</span>`].filter(Boolean).join(', ')}</span></span>${icon('go')}</button>`; }).join('')}
  <button type="button" class="btn eat${early(b) ? ' early' : ''}">${early(b) ? '미리 먹었으면 누르세요' : b.left.length > 1 ? `${b.left.length}가지 다 먹고 누르세요` : '먹고 나서 누르세요'}</button></div></div></div>${lid(b)}</article>`;
// 뚜껑에서는 「되돌리기」만 눌린다. 스치기만 해도 열리면 먹은 약이 안 먹은 것으로 보여 두 번 먹을 수 있다
const lid = b => `<div class="lid"><span><b>${L.SLOT_NAME[b.slot]}</b><small>${b.time ? short(b.time) + '에 먹음' : '먹음'}</small></span><button type="button" class="re" aria-label="${L.SLOT_NAME[b.slot]} 약 되돌리기">되돌리기</button>${icon('check')}</div>`;

const dayBtn = (d, top) => {
  const bx = L.dayBox(S.meds, S.log, d), has = bx.filter(b => b.has), n = has.filter(b => b.done).length;
  return `<button type="button" class="day" data-day="${d}" aria-pressed="${d === day}" aria-label="${mdw(d)}, ${has.length ? `${has.length}번 중 ${n}번 먹음` : '먹을 약 없음'}">${top ? `<span>${d === now ? '오늘' : WD[L.weekday(d)]}</span>` : ''}<b>${+d.slice(8)}</b><span class="dots">${bx.map(b => `<i data-slot="${b.slot}" data-k="${b.done ? 'done' : b.has ? 'left' : ''}"></i>`).join('')}</span></button>`;
};
// 고른 날이 든 이레를 보여 준다
const week = () => { const to = L.addDays(now, -7 * Math.floor(L.daysTo(day, now) / 7)); return `<div class="week">${Array.from({ length: 7 }, (_, i) => dayBtn(L.addDays(to, i - 6), true)).join('')}</div>`; };
// 한 달 기록
function month(ym = day.slice(0, 7)) {
  const first = [now, ...S.meds.map(m => m.was?.[0]?.start || m.start), ...Object.keys(S.log)].sort()[0].slice(0, 7), [y, mo] = ym.split('-').map(Number), n = L.lastDay(y, mo), d1 = ym + '-01', t = L.tally(S.meds, S.log, d1, `${ym}-${n}`, now), go = k => new Date(Date.UTC(y, mo - 1 + k, 1)).toISOString().slice(0, 7);
  const el = sheet('한 달 기록', `<div class="mnav"><button type="button" class="mini" aria-label="앞 달"${ym <= first ? ' disabled' : ''}>${icon('back')}</button><h3>${y}년 ${mo}월</h3><button type="button" class="mini" aria-label="다음 달"${ym >= now.slice(0, 7) ? ' disabled' : ''}>${icon('go')}</button></div>
    <div><div class="week head" aria-hidden="true">${[...WD].map(w => `<span>${w}</span>`).join('')}</div><div class="week month">${'<span></span>'.repeat(L.weekday(d1))}${Array.from({ length: n }, (_, i) => L.addDays(d1, i)).map(d => d > now ? `<span class="day muted"><b>${+d.slice(8)}</b></span>` : dayBtn(d)).join('')}</div></div>
    <p>${t.all ? `먹을 때 ${t.all}번 가운데 <b>${t.done}번</b> 뚜껑을 닫았어요.` : '이 달에는 기록이 없어요.'}</p><p class="muted small">날짜를 누르면 그날 약통이 열려요. 깜빡하고 닫지 않은 뚜껑도 닫을 수 있어요.</p>`);
  const [a, , z] = $('.mnav', el).children; a.onclick = () => month(go(-1)); z.onclick = () => month(go(1));
}
// 끝나 가는 약과 달력 알림. 한 번에 하나만 보여 준다
function card() {
  if (day !== now) return '';
  const out = S.meds.find(m => m.slots.length && m.end && L.daysTo(now, m.end) >= 0 && L.daysTo(now, m.end) <= 2 && L.daysTo(m.start, m.end) >= 13); // 며칠분만 받은 감기약까지 알리면 시끄럽다
  if (out) return `<div class="card"><p><b>${esc(plainName(out))}</b><br>${['오늘까지예요.', '내일까지예요.', '모레까지예요.'][L.daysTo(now, out.end)]} 더 드셔야 하면 미리 받아 두세요.</p><button type="button" class="btn line" data-med="${out.id}">약 살펴보기</button></div>`;
  const cur = L.calKeys(S.meds, conf.times, now); if (inApp || !cur.length || conf.cal === 'no') return '';
  if (!conf.cal) return `<div class="card"><p class="note">${icon('bell')}<span><b>먹을 시간에 알림을 받을까요?</b><br>휴대폰 달력에 넣어 두면 달력이 알려 줘요.</span></p><div class="row"><button type="button" class="btn line" data-go="cal">알림 받기</button><button type="button" class="btn line" data-go="nocal">괜찮아요</button></div></div>`;
  return L.calStale(conf.cal, cur, now) ? `<div class="card"><p class="note">${icon('bell')}<span><b>먹는 때가 달력 알림과 달라졌어요.</b><br>달력에서 옛 「약 먹을 시간」을 지우고 다시 넣어 주세요.</span></p><div class="row"><button type="button" class="btn line" data-go="cal">달력 고치기</button><button type="button" class="btn line" data-go="nocal">달력 안 써요</button></div></div>` : '';
}
// 먹은 것을 가족에게 글로 알린다. 약 이름은 적지 않는다
const tellBtn = bx => day === now && bx.some(b => b.done) ? `<button type="button" class="btn line tell" data-go="tell">${icon('send')}${bx.some(b => b.has && !b.done) ? '먹은 것 가족에게 알리기' : '다 먹었다고 가족에게 알리기'}</button>` : '';
async function tell() {
  const bx = L.dayBox(S.meds, S.log, now).filter(b => b.has), text = `[하루약통] ${mdw(now)} 약\n${bx.map(b => `${L.SLOT_NAME[b.slot]}: ${b.done ? (b.time ? nice(b.time) + '에 ' : '') + '먹었어요' : '아직이에요'}`).join('\n')}`;
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(text); toast('글을 복사했어요. 메신저에 붙여 넣어 보내세요.'); } catch { toast('보내지 못했어요. 다른 브라우저에서 해 보세요.'); }
}
function headline(bx) {
  const has = bx.filter(b => b.has), open = has.filter(b => !b.done), left = open.length, name = b => L.SLOT_NAME[b.slot], at = b => L.SLOTS.indexOf(b.slot);
  if (!has.length) return day === now ? '오늘은 먹을 약이 없어요' : '이날은 먹을 약이 없었어요';
  if (!left) return day === now ? '오늘 약은 다 먹었어요' : '이날 약은 다 먹었어요';
  if (day !== now) return `${left}번은 표시가 없어요`;
  // 몇 번 남았는지보다 지금 무엇을 할지를 먼저 말한다
  const cur = open.find(b => at(b) === nowSlot()), late = open.find(isLate), next = open.find(b => at(b) > nowSlot());
  return cur ? `${name(cur)} 약 먹을 시간이에요` : late ? `${name(late)} 약이 아직이에요` : next ? '지금은 먹을 약이 없어요' : `${name(open[0])} 약이 남았어요`;
}
const count = bx => { const has = bx.filter(b => b.has), n = has.filter(b => b.done).length, next = has.find(b => !b.done); return !has.length ? '' : `${headline(bx).startsWith('지금은') && next ? `다음은 ${L.SLOT_NAME[next.slot]} 약이에요. ` : ''}${day === now ? '오늘 ' : ''}${has.length}번 가운데 ${n}번 먹었어요`; };
function renderToday() {
  const el = $('#today');
  if (!S.meds.length) {
    el.innerHTML = `<div class="hero"><h1>약, 먹었는지 헷갈릴 때</h1><p>먹고 나서 뚜껑을 닫으세요.<br><b>닫힌 뚜껑이 먹은 약이에요.</b></p></div>
      <div class="try"><div class="box">${L.SLOTS.map((s, i) => `<div class="cell" data-slot="${s}"${i ? '' : ' data-done'}><div class="lip"></div><div class="well"><div class="in"><button type="button">${art(['round', 'capsule', 'oval', 'sachet'][i], [0, 2, 6, 5][i])}<span>${L.SLOT_NAME[s]}</span></button></div></div><button type="button" class="lid"><span><b>${L.SLOT_NAME[s]}</b></span>${icon('check')}</button></div>`).join('')}</div></div>
      <p class="muted small empty">연습용이에요. 칸을 눌러 닫고, 한 번 더 눌러 열어 보세요.</p>
      <div class="stack"><h2>어떤 약을 드세요?</h2>${ways()}
      <p class="note muted small">${icon('lock')}<span>가입이 없어요. 넣은 약은 이 휴대폰에만 남아요.</span></p><p class="note muted small">${icon('send')}<span>부모님 약을 대신 넣어 링크로 보내 드릴 수도 있어요.</span></p></div>`;
    return;
  }
  const bx = L.dayBox(S.meds, S.log, day), has = bx.filter(b => b.has);
  el.innerHTML = `<p class="muted" id="t-date">${mdw(day)}</p><h1 id="t-head">${headline(bx)}</h1><p class="muted" id="t-sub">${count(bx)}</p>
    ${has.some(isLate) ? '<p class="alert soft late"><b>지나친 약이 있어요.</b> 두 번 몫을 한꺼번에 먹지 말고, 약 봉투를 보거나 약사에게 물어보세요.</p>' : ''}
    ${has.length ? `<div class="box">${has.map(b => cell(b, true)).join('')}</div>` : `<div class="box empty"><p>${S.meds.some(m => m.slots.length) ? '비어 있는 날이에요.' : '넣어 둔 약은 모두 상비약이에요. 때맞춰 먹는 약을 넣으면 여기에 칸이 생겨요.'}</p></div>`}
    <div id="t-foot" class="stack">${day !== now ? `<button type="button" class="btn line" data-day="${now}">오늘로 돌아가기</button>` : tellBtn(bx) + card() + `<button type="button" class="btn line tell" data-go="paper">${icon('paper')}병원에 먹는 약 보여 주기</button>`}</div>
    ${S.meds.some(m => m.slots.length && m.start < now) || Object.keys(S.log).some(d => d < now) ? `<section class="past"><h2>지난 7일</h2><p class="muted small">색이 찬 칸이 먹은 때예요. 날짜를 누르면 그날 약통이 열려요.</p><div id="t-week">${week()}</div><button type="button" class="more" data-go="month">${icon('cal')}한 달 보기</button></section>` : ''}`;
  photos($('#today'));
}
const refreshHead = () => { const bx = L.dayBox(S.meds, S.log, day); $('#t-head').textContent = headline(bx); $('#t-sub').textContent = count(bx); if ($('#t-week')) $('#t-week').innerHTML = week(); if (day === now) { const p = $('#t-foot [data-go=paper]'); $('#t-foot').innerHTML = tellBtn(bx) + card(); $('#t-foot').append(p); } if (!bx.some(isLate)) $('#today .late')?.remove(); return bx; };
// 한 약만 먹었다고 적거나 되돌린다. 나머지는 칸에 남는다
function eatOne(id, slot, on) {
  const was = S.log[day]?.[slot], ids = new Set(was?.ids || []); on ? ids.add(id) : ids.delete(id);
  if (ids.size) (S.log[day] ??= {})[slot] = { t: day === now ? L.clock() : was?.t || '', ids: [...ids] }; else delete S.log[day][slot];
  if (!save()) { was ? S.log[day][slot] = was : delete S.log[day][slot]; return; }
  close(); renderToday(); toast(`${plainName(S.meds.find(m => m.id === id))}, ${on ? '먹은 것으로 적었어요.' : '안 먹은 것으로 되돌렸어요.'}`);
}
function eat(c) {
  const slot = c.dataset.slot, b = L.dayBox(S.meds, S.log, day).find(x => x.slot === slot), was = S.log[day]?.[slot];
  (S.log[day] ??= {})[slot] = { t: day === now ? L.clock() : was?.t || '', ids: b.list.map(m => m.id) };
  for (const d of Object.keys(S.log)) if (d < L.addDays(now, -370)) delete S.log[d];
  if (!save()) { was ? S.log[day][slot] = was : delete S.log[day][slot]; return; }
  const all = refreshHead(), nb = all.find(x => x.slot === slot), end = day === now && all.every(x => !x.has || x.done);
  navigator.vibrate?.(end ? [15, 60, 15, 60, 30] : 15); if (end) $('#today .box').dataset.all = '';
  $('.lid', c).outerHTML = lid(nb); c.offsetWidth; c.dataset.done = ''; $('.re', c).focus({ preventScroll: true });
}
function reopen(c) {
  const slot = c.dataset.slot, d = day, old = S.log[d]?.[slot]; if (!old) return;
  delete S.log[d][slot]; if (!save()) { S.log[d][slot] = old; return; }
  renderToday(); $(`#today .cell[data-slot=${slot}] .eat`)?.focus({ preventScroll: true });
  toast(`${L.SLOT_NAME[slot]} 뚜껑을 다시 열었어요.`, '되돌리기', () => { (S.log[d] ??= {})[slot] = old; save(); renderToday(); });
}

// ---- 약장 ----
function renderShelf() {
  const el = $('#shelf'), sorted = [...S.meds].sort((a, b) => (a.exp || '9') < (b.exp || '9') ? -1 : 1), use = sorted.filter(m => m.slots.length && !ended(m)), rest = sorted.filter(m => !m.slots.length), old = sorted.filter(ended);
  const over = S.meds.filter(m => L.expiry(m.exp, now).k === 'over'), soon = S.meds.filter(m => L.expiry(m.exp, now).k === 'soon');
  const list = (h, a) => a.length ? `<h2>${h}</h2><div class="cab"><ul>${a.map(m => { const k = L.expiry(m.exp, now).k; return `<li><button type="button" class="item" data-med="${m.id}"><span class="pc" data-ph="${m.id}">${mini(m) || pic(m)}</span><i></i><span>${nameHtml(m)}${m.kind ? `<small>${esc(m.kind)}</small>` : ''}${m.mark ? `<small class="mk">${esc(L.markText(m.mark))}</small>` : ''}${k === 'none' ? '' : `<span class="tag" data-k="${k}">${expText(m)}</span>`}<small class="see">설명 보기</small></span></button></li>`; }).join('')}</ul></div>` : '';
  el.innerHTML = `<h1>우리 집 약장</h1>${S.meds.length ? `<div class="two"><button type="button" class="btn line" data-go="paper">${icon('paper')}병원에 보여 주기</button><button type="button" class="btn line" data-go="give">${icon('send')}가족에게 보내기</button></div>` : ''}${over.length ? `<p class="alert"><b>기한이 지난 약이 ${over.length}개 있어요.</b> 버리는 곳은 동네마다 달라요. 약국이나 주민센터에 물어보세요.</p>` : ''}${soon.length ? `<p class="alert soft">기한이 ${L.SOON}일 안으로 남은 약이 ${soon.length}개 있어요.</p>` : ''}
    ${S.meds.length ? list('먹고 있는 약', use) + list('상비약', rest) + list('다 먹은 약', old) : `<div class="cab empty"><p>아직 비어 있어요. 집에 있는 약을 넣어 두면 유효기간이 다 된 약을 알려 드려요.</p></div>`}<button type="button" class="btn line ask" data-go="look">${icon('find')}약 설명과 조심할 점 찾기</button>`;
  photos($('#shelf'));
}

const inApp = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.exec(navigator.userAgent);
const outText = () => /KAKAO/i.test(inApp[0]) ? '인터넷 앱으로 열기' : '주소 복사하기';
function render() {
  const tab = location.hash === '#shelf' ? 'shelf' : 'today';
  document.documentElement.dataset.size = conf.size;
  $('#size').innerHTML = conf.size < 2 ? '<b>가</b> 크게' : '<b>가</b> 보통'; $('#size').setAttribute('aria-label', conf.size < 2 ? '글자 크게' : '글자 보통 크기로');
  for (const t of ['today', 'shelf']) { $('#' + t).hidden = t !== tab; $('#t-' + t).toggleAttribute('aria-current', t === tab); if (t === tab) $('#t-' + t).setAttribute('aria-current', 'page'); }
  $('#t-today').innerHTML = icon('box') + '오늘'; $('#t-shelf').innerHTML = icon('shelf') + '약장'; $('#add').innerHTML = icon('plus') + '약 넣기';
  $('#warn').innerHTML = !canSave ? '이 창에서는 약을 저장할 수 없어요. 비공개 창이면 보통 창에서 열어 주세요.' : inApp ? `다른 앱 안에서 열린 화면이에요. 여기에 넣은 약은 나중에 안 보일 수 있어요. <button type="button" class="btn line" data-out>${outText()}</button>` : '';
  renderToday(); renderShelf();
}

// ---- 창 ----
const dlg = $('#dlg'); let onClose = null, trail = [], stay = false; // stay: 다음 창에서 「뒤로」로 돌아올 수 있는 창
const inside = () => [...dlg.childNodes].filter(n => n.id !== 'toast');
function sheet(title, body, keep = false) {
  onClose?.(); onClose = null; dirty = false; document.body.append($('#toast'));
  if (!dlg.open) trail = []; else if (stay) trail.push([inside(), dlg.scrollTop]);
  stay = keep;
  dlg.innerHTML = `<div class="dh"><h2 id="dlg-h">${esc(title)}</h2><button type="button" data-x>닫기</button></div><div class="db">${trail.length ? `<button type="button" class="back" data-back>${icon('back')}뒤로</button>` : ''}${body}</div>`;
  if ($('#toast').firstChild) dlg.append($('#toast')); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; return $('.db', dlg);
}
function goBack() { const p = trail.pop(); if (!p) return close(); onClose?.(); onClose = null; dirty = false; stay = true; document.body.append($('#toast')); dlg.replaceChildren(...p[0]); dlg.scrollTop = p[1]; $('[data-x]', dlg).focus({ preventScroll: true }); }
// 되돌리기 어려운 일은 한 번 묻는다. 그대로 두는 쪽이 크고 먼저다
function ask(title, html, no, yes, fn) { const el = sheet(title, `<p>${html}</p><div class="stack"><button type="button" class="btn" data-x>${no}</button><button type="button" class="btn line" id="yes">${yes}</button></div>`); $('#yes', el).onclick = () => { close(); fn(); }; }
const close = () => dlg.open && dlg.close();
dlg.addEventListener('input', e => { if (e.target.closest('#f, #bf')) dirty = true; });
dlg.addEventListener('close', () => {
  if (dlg.open) return; onClose?.(); onClose = null; document.body.append($('#toast'));
  const old = dirty && [inside(), trail]; dirty = false; dlg.replaceChildren();
  if (old) toast('저장하지 않고 닫았어요.', '다시 열기', () => { if (dlg.open) return; dlg.replaceChildren(...old[0]); trail = old[1]; stay = false; dirty = true; dlg.showModal(); });
});
dlg.addEventListener('click', e => { const r = dlg.getBoundingClientRect(), out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; if (e.target === dlg && out && !$('#f, #bf, .prog', dlg)) close(); if (e.target.closest('[data-x]')) close(); if (e.target.closest('[data-back]')) goBack(); });

// ---- 약 목록(심평원 표준코드) ----
let namesP, ready = false;
const names = () => namesP ??= fetch('data/names.json').then(r => { if (!r.ok) throw 0; return r.json(); }).catch(e => { namesP = null; throw e; });
async function byCode(code) {
  const [r, all] = await Promise.all([fetch(`data/codes/${code.slice(0, 7)}.json`), names()]);
  if (r.status === 404) return null; if (!r.ok) throw 0;
  const id = (await r.json())[code.slice(7)]; return id ? all.list.find(x => x[0] === id) || null : null;
}
const NET = '약 목록을 받지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.';
async function openCode(code, exp, look) {
  let it; try { it = await byCode(code); } catch { finder({ exp, msg: NET }); return; }
  it ? look ? peek(it) : form(fresh(it, exp)) : finder({ exp, look, msg: '목록에 없는 바코드예요. 약 이름으로 찾아 주세요.' });
}
// 낱알식별 자료가 없는 알약은 색을 모른다. 아무 색이나 칠하면 다른 약으로 알 수 있어 하양으로 두고 사람이 고르게 한다
const KIND_COLOR = { bottle: 5, sachet: 1, tube: 6, patch: 2, drop: 5, pack: 3 };
const fresh = (it, exp = '') => L.cleanMed({ item: it[0], name: it[1], maker: it[2], shape: it[3], rx: it[4], exp, ...lookFrom(it), start: now });
function lookFrom(it) { const real = it.length > 5; return { shape: it[3], color: real ? it[5] : KIND_COLOR[it[3]] || 0, color2: real ? it[6] : -1, look: real ? 2 : 1, kind: it[7] || '', mark: it[8] || '' }; }
// 「갈색과 하양, 캡슐, 앞 VTRS PGN 75」. 낱알식별 자료가 있는 약만
const seenText = o => o.look !== 2 ? '' : [L.colorText(L.COLOR_NAME[o.color], L.COLOR_NAME[o.color2]), SHAPE_NAME[o.shape], L.markText(o.mark)].filter(Boolean).join(', ');
// 낱알식별 자료가 들어오기 전에 넣은 약: 그림을 손대지 않은 것만 진짜 모양과 색으로 바꾼다
async function freshen() {
  if (!S.meds.some(m => !m.look || m.kind === null || m.mark === null)) return;
  let all; try { all = await names(); } catch { return; }
  const by = new Map(all.list.map(x => [x[0], x]));
  S.meds = S.meds.map(m => { if (m.look) return m.kind === null ? { ...m, kind: by.get(m.item)?.[7] || '' } : m; const it = by.get(m.item), plain = m.color === 0 && ['round', 'capsule', 'pack', 'oval'].includes(m.shape); return it?.length > 5 && plain ? { ...m, ...lookFrom(it) } : { ...m, look: 1, kind: it?.[7] || '' }; });
  S.meds = S.meds.map(m => m.mark === null ? { ...m, mark: by.get(m.item)?.[8] || '' } : m);
  if (save()) { renderToday(); renderShelf(); }
}
// 약 이야기(생김새와 쉬운 설명)는 번호 끝 두 자리로 나눈 묶음에서 그때 받는다
const story = async id => { const r = await fetch(`data/info/${id.slice(-2)}.json`); if (r.status === 404) return {}; if (!r.ok) throw 0; const s = (await r.json())[id] || {}; if (s.r === undefined) return s;
  const q = await fetch(`data/text/${s.r}.json`); if (!q.ok) throw 0; const { t, i } = await q.json(), a = i[id] || []; return { ...s, x: Object.fromEntries(['u', 'n', 'c', 'm', 'w', 'k'].map((k, n) => [k, t[a[n]] || ''])) }; };

// 처방약은 거의 봉지에 담겨 오고 이름을 모르는 분이 많다. 그래서 봉지약을 맨 앞에 둔다
function ways() { const w = (go, pic, t, s) => `<button type="button" data-go="${go}">${pic}<span><b>${t}</b><small>${s}</small></span>${icon('go')}</button>`; return `<div class="ways">${w('photo', `<span class="find">${icon('cam')}</span>`, '약봉투나 처방전 찍기', '여러 약을 한 번에 넣어요')}${w('pouch', art('sachet', 5), '약국에서 받은 봉지약', '약 이름을 몰라도 돼요')}${w('scan', art('pack', 3), '상자에 든 약', '바코드를 찍으면 이름이 들어가요')}${w('find', `<span class="find">${icon('find')}</span>`, '이름을 아는 약', '몇 글자만 적으면 찾아 드려요')}</div>`; }
function adder() { sheet('어떤 약을 넣을까요?', ways() + `<button type="button" class="btn line" data-go="look">${icon('find')}넣지 않고 약 설명만 보기</button>`, true); }
// 약통에 넣지 않고 먹어도 되는지, 무엇을 조심하는지만 본다
const look = () => finder({ look: true });
function peek(it) {
  const m = fresh(it), n = L.splitName(m.name), el = sheet('약 설명', `<div class="who">${pic(m)}<div><h3>${esc(n.title)} ${esc(n.dose)}</h3>${m.kind ? `<p><b>${esc(m.kind)}</b></p>` : ''}<p class="muted small">${esc(m.name)}</p></div></div>${looksAt(m)}<div id="story" class="easy"></div>
    <a class="btn line" target="_blank" rel="noopener noreferrer" href="https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=${m.item}">${icon('out')}식약처에서 전체 설명서 보기</a><button type="button" class="btn" id="put">내 약통에 넣기</button>`, true);
  $('#put', el).onclick = () => form(m); tellStory(m, $('#story', el));
}
const pouch = () => form(L.cleanMed({ name: '봉지약', shape: 'sachet', color: 5, look: 1, qty: '한 봉지', start: now }), false, true);

function finder({ exp = '', msg = '', look = false } = {}) {
  const el = sheet(look ? '어떤 약이 궁금해요?' : '약 이름으로 찾기', `<p class="err">${esc(msg)}</p><input type="search" id="q" aria-label="약 이름이나 바코드 숫자" placeholder="예: 타이레놀" autocomplete="off" enterkeyhint="search"><p class="muted small" id="fs" role="status">이름 몇 글자만 적어도 돼요.</p><ul class="found" id="fr"></ul><div id="fb"></div>`, true);
  const q = $('#q', el), as = () => { const n = q.value.trim(); $('#fb', el).innerHTML = n && !look && !/^[\d\s-]+$/.test(n) ? '<p class="muted small or">찾는 약이 없나요?</p><button type="button" class="btn line" id="raw">적은 이름 그대로 넣기</button>' : ''; const b = $('#raw', el); if (b) b.onclick = () => form(fresh(['', n, '', L.shapeOf(n), 2], exp)); };
  names().catch(() => 0); let turn = 0, found = [];
  q.oninput = async () => {
    const my = ++turn, v = q.value; as(); $('.err', el).textContent = '';
    if (!v.trim()) { $('#fr', el).innerHTML = ''; $('#fs', el).textContent = '이름 몇 글자만 적어도 돼요.'; return; }
    const digits = v.replace(/[\s-]/g, ''); if (L.eanOk(digits)) { openCode(digits, exp, look); return; }
    if (/^\d+$/.test(digits)) { found = []; $('#fr', el).innerHTML = ''; $('#fs', el).textContent = digits.length < 13 ? `바코드 숫자 ${digits.length}자리를 적었어요. 13자리까지 적어 주세요.` : '바코드 숫자가 맞지 않아요. 다시 봐 주세요.'; return; }
    let all; if (!ready) $('#fs', el).textContent = '약 목록을 받는 중이에요. 처음 한 번만 걸려요.'; try { all = await names(); ready = true; } catch { if (my === turn) $('#fs', el).textContent = NET; return; }
    if (my !== turn) return;
    found = L.search(all.list, v);
    $('#fs', el).textContent = (found.length ? found.length >= 40 ? '많이 나왔어요. 이름을 더 적으면 줄어요.' : `${found.length}개를 찾았어요.${new Set(found.map(x => L.splitName(x[1]).title)).size < found.length ? ' 숫자(mg)까지 약 봉투와 같은 것을 누르세요.' : ''}` : '찾지 못했어요. 띄어쓰기 없이 앞 글자만 적어 보세요.') ;
    $('#fr', el).innerHTML = found.map((it, i) => `<li><button type="button" data-i="${i}">${spot(it)}<span>${nameHtml({ name: it[1] })}${it[7] ? `<small class="what">${esc(it[7])}</small>` : ''}${it.length > 5 ? `<small>${esc(seenText(lookFrom(it)))}</small>` : ''}<small>${esc(it[2])}</small></span></button></li>`).join('');
    photos($('#fr', el), found);
  };
  $('#fr', el).onclick = e => { const b = e.target.closest('[data-i]'); if (b) look ? peek(found[+b.dataset.i]) : form(fresh(found[+b.dataset.i], exp)); };
  q.focus();
}

// ---- 바코드 ----
let zx;
const reader = () => zx ??= import('./vendor/zxing/reader/index.js').then(async m => { await m.prepareZXingModule({ overrides: { locateFile: p => new URL('./vendor/zxing/' + p, import.meta.url).href }, fireImmediately: true }); return m.readBarcodes; }).catch(e => { zx = null; throw e; });
async function decode(img) {
  const out = (await (await reader())(img, { formats: ['EAN13', 'DataMatrix', 'Code128', 'QRCode'], maxNumberOfSymbols: 8 })).filter(r => r.isValid).map(r => L.parseCode(r.text)).filter(Boolean);
  return out.find(r => r.exp) || out[0] || null;
}
function draw(src, w, h, max, crop = 1) { const k = Math.min(1, max / Math.max(w, h * crop)), c = document.createElement('canvas'), sh = h * crop; c.width = Math.round(w * k); c.height = Math.round(sh * k); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, (h - sh) / 2, w, sh, 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height); }
async function scanner() {
  const el = sheet('약 상자 바코드 찍기', `<div class="cam"><video playsinline muted></video><p>카메라를 켜는 중이에요</p></div><p>약 상자의 바코드를 네모 안에 비춰 주세요. 저절로 읽어요.</p><p class="err" role="alert"></p><div class="stack"><button type="button" class="btn line" id="torch" hidden>${icon('bulb')}불 켜기</button><label class="btn line file">바코드 사진 고르기<input type="file" accept="image/*"></label><button type="button" class="btn line" data-go="find">${icon('find')}이름이나 숫자로 찾기</button></div>`);
  let on = true, stream; const v = $('video', el), err = t => { const e = $('.err', el); if (e) e.textContent = t; }, off = t => { $('.cam', el).hidden = $('.cam + p', el).hidden = true; err(t); };
  onClose = () => { on = false; stream?.getTracks().forEach(t => t.stop()); };
  const got = r => { if (!on) return; onClose(); onClose = null; navigator.vibrate?.(60); openCode(r.code, r.exp); };
  $('input', el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return; err('');
    try { const b = await createImageBitmap(f), r = await decode(draw(b, b.width, b.height, 2000)); r ? got(r) : err('사진에서 약 바코드를 찾지 못했어요. 바코드를 크고 또렷하게 찍어 주세요.'); }
    catch { err('사진을 읽지 못했어요. 다른 사진으로 해 보세요.'); }
    e.target.value = '';
  };
  if (!navigator.mediaDevices?.getUserMedia) return off('이 화면에서는 카메라를 켤 수 없어요. 사진을 고르거나 이름으로 찾아 주세요.');
  reader().catch(() => err('바코드 읽는 기능을 받지 못했어요. 인터넷 연결을 확인해 주세요.'));
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
  catch (e) { if (on) off(e.name === 'NotAllowedError' ? '카메라가 막혀 있어요. 브라우저 설정에서 카메라를 허용하거나, 이름으로 찾아 주세요.' : e.name === 'NotReadableError' ? '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 열어 주세요.' : '카메라를 켤 수 없어요. 사진을 고르거나 이름으로 찾아 주세요.'); return; }
  if (!on) { stream.getTracks().forEach(t => t.stop()); return; }
  v.srcObject = stream; await v.play().catch(() => 0); $('.cam p', el)?.remove();
  const tr = stream.getVideoTracks()[0], tb = $('#torch', el);
  if (tr.getCapabilities?.().torch) { let lit = false; tb.hidden = false; tb.onclick = () => tr.applyConstraints({ advanced: [{ torch: lit = !lit }] }).then(() => tb.lastChild.textContent = lit ? '불 끄기' : '불 켜기', () => tb.hidden = true); }
  while (on) { if (v.videoWidth) try { const r = await decode(draw(v, v.videoWidth, v.videoHeight, 1280, .7)); if (r) { got(r); return; } } catch { } await new Promise(r => setTimeout(r, 160)); }
}

// ---- 약봉투나 처방전 찍기 ----
// 사진은 일꾼(ocr-worker.js)이 휴대폰 안에서 읽는다. 창을 닫으면 일꾼도 사진도 함께 버린다
let nameIx;
function photo(msg) {
  const el = sheet('약봉투나 처방전 찍기', `<p>약 이름이 모두 나오게, 밝은 곳에서 찍어 주세요. <b>휴대폰을 두 손으로 잡으면</b> 덜 흔들려 잘 읽혀요.</p><p class="err" role="alert">${typeof msg === 'string' ? esc(msg) : ''}</p>
    <div class="stack"><label class="btn file">${icon('cam')}사진 찍기<input type="file" accept="image/*" capture="environment"></label><label class="btn line file">찍어 둔 사진 고르기<input type="file" accept="image/*" id="pick"></label></div>
    <p class="note muted small">${icon('lock')}<span>사진은 이 휴대폰 안에서만 읽어요. 어디로 보내거나 저장하지 않아요.</span></p><p class="muted small">처음 한 번은 글자 읽는 도구를 받아요(35MB쯤). 와이파이에서 하면 좋아요.</p>`);
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') { el.innerHTML = '<p>이 휴대폰에서는 사진 속 글자를 읽을 수 없어요. 약 이름으로 찾거나 봉지약으로 넣어 주세요.</p>' + ways(); $('[data-go=photo]', el).remove(); return; }
  $$('input', el).forEach(i => i.onchange = () => i.files[0] && readPhoto(i.files[0]));
}
async function readPhoto(file) {
  const el = sheet('사진을 읽고 있어요', `<div class="dim" hidden><p role="alert"></p><ul><li>밝은 곳에서, 두 손으로 잡아 주세요.</li><li>너무 가까우면 흐려져요. <b>한 뼘 반쯤 떨어져서</b> 찍어 주세요.</li><li>화면 속 약 이름을 손가락으로 한 번 눌러, 글자가 또렷해진 뒤에 찍어 주세요.</li></ul><div class="stack"><label class="btn file">${icon('cam')}다시 찍기<input type="file" accept="image/*" capture="environment"></label><button type="button" class="btn line">이대로 읽기</button></div></div>
    <div class="stack" id="pw"><div class="prog"><progress max="1" aria-label="얼마나 됐는지"></progress></div><p role="status" id="ps">사진을 여는 중이에요.</p><p class="muted small">길면 1분쯤 걸려요. 창을 닫으면 멈춰요.</p></div>`), dim = $('.dim', el), bar = $('progress', el), say = t => { const p = $('#ps', el); if (p.textContent !== t) p.textContent = t; };
  // 흐리면 다 읽기를 기다리지 않고 바로 묻는다. 그동안에도 뒤에서는 계속 읽어, 이대로 읽기를 고르면 기다린 만큼 빨라진다
  let asked = null; const ask = () => { asked = new Promise(ok => { $('button', dim).onclick = () => { dim.hidden = true; $('#pw', el).hidden = false; $('#dlg-h').textContent = '사진을 읽고 있어요'; ok(); }; }); $('input', dim).onchange = e => e.target.files[0] && readPhoto(e.target.files[0]); $('#pw', el).hidden = true; dim.hidden = false; $('#dlg-h').textContent = '글자가 흐려요'; $('p', dim).textContent = '이대로 읽으면 빠지는 약이 생길 수 있어요. 다시 찍는 것이 좋아요.'; dlg.scrollTop = 0; };
  let wk = null, alive = true; onClose = () => { alive = false; wk?.terminate(); };
  try {
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('사진을 열지 못했어요. 다른 사진으로 해 주세요.'); }
    const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height)), pic0 = document.createElement('canvas'); pic0.width = Math.round(bmp.width * k); pic0.height = Math.round(bmp.height * k); const g = pic0.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, pic0.width, pic0.height); bmp.close(); const all = await names().catch(() => { throw new Error(NET); }); if (!alive) return; const { data, width, height } = g.getImageData(0, 0, pic0.width, pic0.height);
    const r = await new Promise((ok, no) => {
      wk = new Worker('./ocr-worker.js', { type: 'module' }); wk.onerror = () => no(new Error('이 휴대폰에서는 사진 속 글자를 읽지 못했어요. 약 이름으로 찾아 주세요.'));
      wk.onmessage = ({ data: m }) => { if (m.step === 'done') ok(m); else if (m.step === 'fail') no(new Error(/받지|덜 받음|fetch|network|load failed/i.test(m.why) ? '글자 읽는 도구를 받지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.' : '이 휴대폰에서는 사진 속 글자를 읽지 못했어요. 약 이름으로 찾아 주세요.')); else if (m.step === 'load') { bar.value = m.p; say(m.p < 1 ? `글자 읽는 도구를 받는 중이에요. ${Math.round(m.p * 100)}%` : '글자 읽을 준비를 하고 있어요.'); } else if (m.step === 'find') { bar.removeAttribute('value'); say('사진에서 글자를 찾는 중이에요.'); } else if (m.step === 'seen') { if (m.c && m.c < CLEAR) ask(); } else { bar.value = m.n / m.all; say(`${m.all}줄 가운데 ${m.n}줄을 읽었어요.`); } };
      wk.postMessage({ id: 1, img: { data, width, height } }, [data.buffer]);
    });
    if (!alive) return; wk.terminate(); wk = null; await asked; if (!alive) return; nameIx ??= indexOf(all.list); review(readBag(nameIx, r.lines), cutter(pic0, r.deg, r.tilt));
  } catch (e) { if (alive) { onClose = null; wk?.terminate(); photo(e.message); } }
}
// 읽은 자리를 사진에서 오려 낸다. 줄의 자리는 사진을 deg만큼 세우고 기울기(tilt)를 편 좌표다
function cutter(src, deg, tilt) {
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }; let im = src;
  if (deg % 360) { const q = deg % 180 !== 0, [c, g] = cv(q ? src.height : src.width, q ? src.width : src.height); g.translate(c.width / 2, c.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(src, -src.width / 2, -src.height / 2); im = c; }
  const c = Math.cos(tilt), s = Math.sin(tilt); return b => { const p = 10, u = (b.x0 + b.x1) / 2, v = (b.y0 + b.y1) / 2, w = b.x1 - b.x0 + p * 2, h = b.y1 - b.y0 + p, k = Math.min(1, 1000 / w), [o, g] = cv(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); g.scale(k, k); g.translate(w / 2, h / 2); g.rotate(-tilt); g.translate(-(u * c - v * s), -(u * s + v * c)); g.drawImage(im, 0, 0); return o.toDataURL('image/jpeg', .82); };
}
// 읽은 것을 사진과 나란히 보여 주고, 사람이 확인한 것만 넣는다
function review({ drugs, lost, clear }, cut) {
  const again = `<button type="button" class="btn line" data-go="photo">${icon('cam')}다시 찍기</button>`, blur = clear < CLEAR;
  if (!drugs.length) { sheet('약을 찾지 못했어요', `<p>${blur ? '글자가 흐려서 읽지 못했어요. 밝은 곳에서 두 손으로 잡고 다시 찍어 주세요.' : '사진에서 약 이름을 찾지 못했어요. 약 이름이 적힌 쪽을 찍어 주세요.'}</p><div class="stack">${again}</div><p class="or">사진 대신 이렇게 넣을 수도 있어요.</p>${ways()}`); $('#dlg .ways [data-go=photo]').remove(); return; }
  const have = it => S.meds.some(m => m.item === it[0] && !ended(m)), label = it => `<b>${nameHtml({ name: it[1] }).slice(3, -4)}</b><small>${esc([it[7], it[2]].filter(Boolean).join(', '))}</small>${it.length > 5 ? `<small>${esc(seenText(lookFrom(it)))}</small>` : ''}`;
  const el = sheet('사진과 같은지 봐 주세요', `<form id="bf" class="db" novalidate>${blur ? `<div class="alert soft stack"><p><b>글자가 흐려요.</b> 다시 찍으면 더 잘 읽혀요. 빠진 약이 있을 수 있어요.</p>${again}</div>` : ''}
    <p>약 <b>${drugs.length}가지</b>를 찾았어요. 봉투에 적힌 가짓수와 같은지 세어 보고, 이름과 <b>숫자(mg)</b>가 사진과 같은지 하나씩 봐 주세요.</p>
    <ul class="bag">${drugs.map((d, i) => `<li data-i="${i}"${d.sure ? '' : ' data-ask data-off'}><div class="shots">${d.spans.map((s, k) => `<img class="shot" src="${cut(s)}" alt="${k ? '사진에서 이름 옆에 적힌 것' : `사진에서 읽은 글자: ${esc(d.line.t)}`}">`).join('')}</div>
      ${d.sure ? `<label class="chk"><input type="checkbox" name="on${i}" checked>${spot(d.cand[0])}<span>${label(d.cand[0])}</span></label>` : `<fieldset class="field"><legend>글자가 또렷하지 않아요. 사진과 같은 약을 골라 주세요.</legend>${d.cand.map((c, j) => `<label class="opt"><input type="radio" name="on${i}" value="${j}">${spot(c)}<span>${label(c)}</span></label>`).join('')}<label class="opt"><input type="radio" name="on${i}" value="no"><span>이 가운데 없어요</span></label></fieldset>`}
      ${d.cand.some(have) ? '<p class="alert soft">이미 넣어 둔 약이에요. 넣으면 이 내용으로 바뀌어요.</p>' : ''}
      <div class="how2 stack"><fieldset class="field"><legend>언제 먹어요?${d.times === 1 && !d.slots.length ? ' (하루 한 번)' : ''}</legend><div class="pick">${L.SLOTS.map(s => `<label data-slot="${s}"><input type="checkbox" name="s${i}" value="${s}"${d.slots.includes(s) ? ' checked' : ''}><span>${L.SLOT_NAME[s]}</span></label>`).join('')}</div></fieldset>
      <div class="two2"><label>한 번에<input type="text" name="q${i}" maxlength="20" placeholder="예: 1알" value="${esc(d.qty)}"></label><label>오늘부터 며칠<input type="number" name="d${i}" min="1" max="365" inputmode="numeric" placeholder="계속" value="${d.days || ''}"></label></div></div></li>`).join('')}</ul>
    ${lost.length ? `<div class="alert soft"><p><b>약 같은데 이름을 못 찾은 글자가 있어요.</b> 저장한 뒤 「약 넣기」에서 이름으로 찾아 넣어 주세요.</p>${lost.map(l => `<img class="shot" src="${cut({ x0: l.x, x1: l.x + l.w, y0: l.y - l.h * .7, y1: l.y + l.h * .7 })}" alt="${esc(l.t)}">`).join('')}</div>` : ''}
    <div class="save"><p class="err" role="alert"></p><button class="btn"></button></div></form>`);
  const f = $('#bf', el), li = i => $(`[data-i="${i}"]`, f), pickOf = i => { const d = drugs[i], x = f.elements['on' + i]; return d.sure ? (x.checked ? d.cand[0] : null) : x.value === 'no' ? null : x.value ? d.cand[+x.value] : undefined; }, slotsOf = i => [...f.elements['s' + i]].filter(x => x.checked).map(x => x.value);
  const show = () => { drugs.forEach((d, i) => li(i).toggleAttribute('data-off', !pickOf(i))); const n = drugs.filter((d, i) => pickOf(i)).length; $('.save .btn', f).textContent = n ? `맞아요, ${n}가지 넣기` : '고른 약이 없어요'; };
  f.onchange = () => { $('.err', f).textContent = ''; show(); };
  f.onsubmit = e => {
    e.preventDefault(); const bad = (t, i) => { $('.err', f).textContent = t; if (i !== undefined) { li(i).scrollIntoView({ block: 'start' }); $('input', li(i)).focus({ preventScroll: true }); } }, got = [];
    for (let i = 0; i < drugs.length; i++) {
      const it = pickOf(i); if (it === undefined) return bad('사진과 같은 약을 고르거나 「이 가운데 없어요」를 눌러 주세요.', i); if (!it) continue;
      const slots = slotsOf(i), v = f.elements['d' + i].value.trim(), n = +v; if (!slots.length) return bad(`${plainName({ name: it[1] })}, 언제 먹는지 눌러 주세요.`, i); if (v && !(Number.isInteger(n) && n > 0 && n <= 365)) return bad('며칠인지 1에서 365 사이로 적어 주세요. 계속 먹으면 비워 두세요.', i);
      got.push(L.cleanMed({ item: it[0], name: it[1], maker: it[2], rx: it[4], ...lookFrom(it), slots, qty: f.elements['q' + i].value, start: now, end: v ? L.addDays(now, n - 1) : '' }));
    }
    if (!got.length) return bad('넣을 약을 하나는 골라 주세요.');
    const old = S.meds, plan = L.planGift(old.filter(m => !ended(m)), got), ch = new Map(plan.filter(p => p.k === 'change').map(p => [p.old.id, p.m])), add = plan.filter(p => p.k === 'new').map(p => p.m); if (old.length + add.length > 200) return bad('약이 200개를 넘어요. 다 먹은 약을 지워 주세요.');
    S.meds = [...old.map(m => ch.has(m.id) ? L.revise(m, { ...ch.get(m.id), start: m.start }, now) : m), ...add]; if (!save()) { S.meds = old; return; }
    navigator.storage?.persist?.().catch(() => 0); close(); day = now; if (location.hash !== '#today') location.hash = '#today'; render(); scrollTo(0, 0); toast(`약 ${got.length}가지를 넣었어요.`, '되돌리기', () => { S.meds = old; save(); render(); });
  };
  show(); photos(f, drugs.flatMap(d => d.cand));
}

// ---- 약 적기 ----
const PILLS = ['round', 'oval', 'capsule', 'tri', 'square', 'diamond', 'penta', 'hexa', 'octa', 'soft'], QTY = ['1알', '2알', '3알', '반 알'];
const NAMES = ['혈압약', '당뇨약', '감기약', '위장약', '진통제', '여러 약 한 봉지'];
function form(m, edit = false, bag = false) {
  const same = !edit && !bag && S.meds.find(x => x.item ? x.item === m.item : x.name === m.name), home = edit && !m.slots.length, r = m.rep, n = L.splitName(m.name), own = !m.item, solid = !own && PILLS.includes(m.shape);
  const qty = `<div class="field"><label for="fq">한 번에 얼마나 먹어요?</label>${solid ? `<div class="pick w">${[...QTY.map(t => [t, t]), ['x', '직접 적기']].map(([v, t]) => `<label><input type="radio" name="qn" value="${v}"${v === (QTY.includes(m.qty) ? m.qty : m.qty ? 'x' : '') ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>` : ''}<input type="text" id="fq" name="qty" maxlength="20" placeholder="예: ${solid ? '1알 반' : '5mL'}" value="${esc(m.qty)}"></div>`;
  const el = sheet(edit ? '약 고치기' : bag ? '약국에서 받은 봉지약' : '어떻게 먹는 약이에요?', `<form id="f" class="db" novalidate>
    <div class="who"><span id="fa" class="pc">${pic(m)}</span><div>${own ? '<p>봉지 하나에 여러 약이 들었어도 하나로 넣으면 돼요.</p>' : `<h3>${esc(n.title)} ${esc(n.dose)}</h3><p class="muted small">${esc([m.kind, n.sub, m.maker].filter(Boolean).join(', '))}</p>`}</div></div>
    ${same ? '<div class="alert stack"><p><b>이미 넣어 둔 약이에요.</b> 하나 더 넣으면 두 번 먹을 수 있어요.</p><button type="button" class="btn line" id="fixit">넣어 둔 약 고치기</button></div>' : ''}
    ${own ? `<div class="field" id="fw"><label for="fnm">무슨 약이에요?</label>${bag ? `<div class="pick w">${NAMES.map(t => `<label><input type="radio" name="pn" value="${t}"><span>${t}</span></label>`).join('')}</div>` : ''}<input type="text" id="fnm" name="nm" maxlength="40" placeholder="예: 정형외과 약" value="${bag ? '' : esc(m.name)}"></div>` : ''}
    <fieldset class="field" id="fs1"><legend>언제 먹어요?</legend><div class="pick">${L.SLOTS.map(s => `<label data-slot="${s}"><input type="checkbox" name="slot" value="${s}"${m.slots.includes(s) ? ' checked' : ''}><span>${L.SLOT_NAME[s]}</span></label>`).join('')}</div>
      <p class="or">또는</p><div class="pick w"><label><input type="checkbox" name="home"${home ? ' checked' : ''}><span>필요할 때만 먹는 상비약</span></label></div></fieldset>
    ${solid ? qty : ''}
    <fieldset class="field" id="fl" data-time><legend>오늘부터 며칠 먹어요?</legend><div class="pick w">${[['on', '계속 먹어요'], ['3', '3일'], ['5', '5일'], ['7', '7일'], ['30', '30일'], ['x', '끝나는 날 고르기']].map(([v, t]) => `<label><input type="radio" name="len" value="${v}"${v === (m.end ? 'x' : bag ? '' : 'on') ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div><input type="date" id="fend" name="end" aria-label="끝나는 날" value="${m.end}"><p class="muted" id="ftil" role="status"></p></fieldset>
    <div id="fx1"></div>
    <details id="fd"${edit && m.slots.length && (r.k !== 'day' || m.qty) ? ' open' : ''}><summary><span>더 적기<small>${solid ? '' : '한 번에 먹는 양, '}먹는 요일, 그림</small></span></summary><div>
      ${solid ? '' : qty}
      <fieldset class="field" data-time><legend>날마다 먹어요?</legend><div class="pick w">${[['day', '날마다'], ['week', '요일마다'], ['n', '며칠에 한 번'], ['month', '한 달에 한 번']].map(([k, t]) => `<label><input type="radio" name="rep" value="${k}"${r.k === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>
        <div class="pick w" data-r="week">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label><input type="checkbox" name="wd" value="${d}"${r.k === 'week' && r.d.includes(d) ? ' checked' : ''}><span>${WD[d]}</span></label>`).join('')}</div>
        <label data-r="n">며칠에 한 번인지 숫자로 <input type="number" name="n" min="2" max="90" inputmode="numeric" value="${r.k === 'n' ? r.n : 2}"></label>
        <label data-r="month">매달 며칠인지 숫자로 <input type="number" name="md" min="1" max="31" inputmode="numeric" value="${r.k === 'month' ? r.d : +now.slice(8)}"></label></fieldset>
      <div class="field" data-time><label for="fst">먹기 시작한 날</label><input type="date" id="fst" name="start" value="${m.start}"></div>
      <div id="fx2"><div class="field" id="fx"><label for="fe">유효기간</label><input type="date" id="fe" name="exp" value="${m.exp}">${!edit && m.exp ? '<p class="muted small">바코드에서 읽었어요. 상자에 적힌 날짜와 같은지 봐 주세요.</p>' : '<p class="muted small">상자나 병에 적혀 있어요. 몰라도 돼요.</p>'}</div></div>
      <details><summary>그림을 내 약과 비슷하게</summary><div><p class="muted small">${m.look === 2 ? '식약처 자료에 적힌 모양과 색이에요. 실제 약과 조금 다를 수 있어요. 다른 것을 고르면 사진 대신 고른 그림이 나와요.' : '그림은 실제 약 모양이 아니에요. 비슷하게 바꿔 두면 알아보기 쉬워요.'}</p>
      <fieldset class="field"><legend>모양</legend><div class="pick art9">${L.SHAPES.map(s => `<label><input type="radio" name="shape" value="${s}" aria-label="${SHAPE_NAME[s]}"${m.shape === s ? ' checked' : ''}><span>${art(s, m.color, m.color2)}</span></label>`).join('')}</div></fieldset>
      <fieldset class="field"><legend>색</legend><div class="pick art9">${L.COLOR_NAME.map((c, i) => `<label><input type="radio" name="color" value="${i}" aria-label="${c}"${m.color === i ? ' checked' : ''}><span>${art('round', i)}</span></label>`).join('')}</div></fieldset></div></details></div></details>
    <div class="save"><p class="err" role="alert"></p><button class="btn">저장하기</button></div></form>`);
  if (same) $('#fixit', el).onclick = () => form(same, true);
  const until = () => { const l = f.len.value; return l === 'x' ? f.end.value : +l ? L.addDays(f.start.value > now ? f.start.value : now, l - 1) : ''; };
  const f = $('#f', el), look = () => { const l = { shape: f.shape.value, color: +f.color.value }; return l.shape === m.shape && l.color === m.color ? { ...l, color2: m.color2, look: m.look || 1 } : { ...l, color2: l.color === m.color ? m.color2 : -1, look: 1 }; }, show = () => { const k = f.rep.value; $$('[data-r]', f).forEach(x => x.hidden = x.dataset.r !== k); $$('[data-time]', f).forEach(x => x.hidden = f.home.checked); f.end.hidden = f.len.value !== 'x'; if (solid) f.qty.hidden = f.qn.value !== 'x'; const e = until(); $('#ftil', f).textContent = e && f.len.value !== 'x' ? `${mdw(e)}까지 먹어요.` : ''; $(f.home.checked || f.exp.value ? '#fx1' : '#fx2', f).append($('#fx', f)); const at = $('#fa', f), l = look(), o = shots.get(m.item); at.innerHTML = pic(l); if (m.item && l.look !== 1) o ? crop(at, o, m) : shot(m.item).then(o => { if (o && look().look !== 1) crop(at, o, m); }); };
  f.onchange = e => {
    const t = e.target; $('.err', f).textContent = '';
    if (t.name === 'home' && t.checked) f.slot.forEach(x => x.checked = false); if (t.name === 'slot' && t.checked) f.home.checked = false;
    if (t.name === 'color') $$('[name=shape] + span .art', f).forEach(x => { x.dataset.c = t.value; +t.value === m.color && m.color2 >= 0 ? x.dataset.c2 = m.color2 : delete x.dataset.c2; });
    if (t.name === 'pn') f.nm.value = t.value;
    show();
  };
  f.onsubmit = e => {
    e.preventDefault(); const bad = (t, at) => { $('.err', f).textContent = t; const x = at && $(at, f); if (x) { x.closest('details')?.setAttribute('open', ''); x.scrollIntoView({ block: 'center' }); (x.matches('input') ? x : $('input', x)).focus({ preventScroll: true }); } };
    const nm = own ? f.nm.value.trim() : m.name; if (!nm) return bad('무슨 약인지 적어 주세요. 「혈압약」처럼 적어도 돼요.', '#fw');
    const slots = [...f.slot].filter(x => x.checked).map(x => x.value), k = f.rep.value, wd = [...f.wd].filter(x => x.checked).map(x => +x.value), num = +f.n.value, dm = +f.md.value;
    if (!slots.length && !f.home.checked) return bad('언제 먹는지 눌러 주세요.', '#fs1');
    if (slots.length) {
      if (!L.isDate(f.start.value)) return bad('먹기 시작한 날을 골라 주세요.', '#fst');
      if (!f.len.value) return bad('오늘부터 며칠 먹는지 눌러 주세요. 남은 봉지를 세면 돼요.', '#fl');
      if (f.len.value === 'x' && !L.isDate(f.end.value)) return bad('끝나는 날을 골라 주세요.', '#fend');
      if (until() && until() < f.start.value) return bad('끝나는 날이 시작한 날보다 앞이에요.', '#fend');
      if (k === 'week' && !wd.length) return bad('무슨 요일에 먹는지 눌러 주세요.', '[data-r=week]');
      if (k === 'n' && !(Number.isInteger(num) && num > 1 && num <= 90)) return bad('며칠에 한 번인지 2에서 90 사이로 적어 주세요.', '[name=n]');
      if (k === 'month' && !(Number.isInteger(dm) && dm > 0 && dm < 32)) return bad('매달 며칠인지 1에서 31 사이로 적어 주세요.', '[name=md]');
    }
    if (!edit && S.meds.length >= 200) return bad('약은 200개까지 넣을 수 있어요. 다 먹은 약을 빼 주세요.');
    const next = L.cleanMed({ ...m, name: nm, slots, qty: solid && f.qn.value !== 'x' ? f.qn.value : f.qty.value, start: f.start.value || m.start, end: slots.length ? until() : '', exp: f.exp.value, ...look(), rep: slots.length ? { k, n: num, d: k === 'week' ? wd : dm } : { k: 'day' } });
    const old = S.meds; S.meds = edit ? old.map(x => x.id === m.id ? L.revise(x, next, now) : x) : [...old, next];
    if (!save()) { S.meds = old; return; }
    navigator.storage?.persist?.().catch(() => 0);
    close(); day = now; const to = slots.length ? '#today' : '#shelf'; if (location.hash !== to) location.hash = to; render(); scrollTo(0, 0);
    toast(edit ? '고쳤어요.' : `${plainName(next)}, 넣었어요.`, edit ? '' : '더 넣기', adder);
  };
  show();
}

function detail(id, slot) {
  const m = S.meds.find(x => x.id === id); if (!m) return; const b = slot && L.dayBox(S.meds, S.log, day).find(x => x.slot === slot), took = b && !b.left.includes(m); const n = L.splitName(m.name), x = expText(m);
  const el = sheet('약 살펴보기', `<div class="who">${pic(m)}<div><h3>${esc(n.title)} ${esc(n.dose)}</h3>${m.kind ? `<p><b>${esc(m.kind)}</b></p>` : ''}${m.item ? `<p class="muted small">${esc(m.name)}</p>` : ''}</div></div>
    ${b && b.list.length > 1 ? `<button type="button" class="btn line" id="one">${took ? '안 먹은 것으로 되돌리기' : '이 약만 먹었어요'}</button>` : ''}
    <ul class="card"><li><b>먹는 때</b><br>${esc(whenText(m))}${m.qty ? `, 한 번에 ${esc(m.qty)}` : ''}${m.end ? `<br>${ymd(m.end)}까지` : ''}</li>${m.exp || !m.slots.length ? `<li><b>유효기간</b><br>${m.exp ? `${ymd(m.exp)} <span class="tag" data-k="${L.expiry(m.exp, now).k}">${x}</span>` : '아직 안 적었어요. 「고치기」에서 적어 두면 지나기 전에 알려 드려요.'}</li>` : ''}</ul>
    ${looksAt(m)}
    <div id="story" class="easy"></div>
    <div class="stack">${m.item ? `<a class="btn line" target="_blank" rel="noopener noreferrer" href="https://nedrug.mfds.go.kr/pbp/CCBBB01/getItemDetail?itemSeq=${m.item}">${icon('out')}식약처에서 전체 설명서 보기</a>` : ''}<div class="row"><button type="button" class="btn line" id="ed">고치기</button><button type="button" class="btn bad" id="rm">이 약 지우기</button></div></div>
    <p class="muted small">약을 바꾸거나 끊기 전에는 의사나 약사와 이야기하세요.</p>`, true);
  $('#ed', el).onclick = () => form(m, true); if ($('#one', el)) $('#one', el).onclick = () => eatOne(id, slot, !took);
  if (m.item) tellStory(m, $('#story', el));
  else $('#story', el).innerHTML = '<p class="muted small">이름만 적어 둔 약이라 설명과 주의 그림이 없어요. <b>조심할 것이 없다는 뜻이 아니에요.</b> 약 봉투에 적힌 글을 꼭 읽어 주세요.</p>';
  $('#rm', el).onclick = () => ask('이 약을 지울까요?', `<b>${esc(plainName(m))}</b> 약이 약통에서 사라져요.`, '그대로 두기', '지우기', () => { const old = S.meds; S.meds = old.filter(y => y.id !== id); if (!save()) { S.meds = old; return; } close(); render(); toast(`${plainName(m)}, 지웠어요.`, '되돌리기', () => { S.meds = [...S.meds, m]; save(); render(); }); });
}

// ---- 가족에게 보내기 ----
const rows = (ms, more) => `<ul class="found flat">${ms.map(m => `<li>${mine(m)}<span>${nameHtml(m)}<small>${esc(whenText(m))}${m.qty ? `, 한 번에 ${esc(m.qty)}` : ''}</small>${more?.(m) || ''}</span></li>`).join('')}</ul>`;
function giver() {
  const ms = S.meds.filter(m => !ended(m)), can = !!navigator.share;
  const el = sheet('가족에게 약통 보내기', `<p>고른 약과 먹는 때를 링크에 담아 보내요. 받은 분이 링크를 누르면 약통이 채워져요. 먹은 기록은 담지 않아요.</p>
    <fieldset class="field"><legend>보낼 약</legend>${ms.map(m => `<label class="chk"><input type="checkbox" name="g" value="${m.id}" checked>${mine(m)}<span>${nameHtml(m)}<small>${esc(whenText(m))}</small></span></label>`).join('') || '<p class="muted">보낼 약이 없어요.</p>'}</fieldset>
    <p class="alert soft">링크를 가진 사람은 누구나 이 약 목록을 볼 수 있어요. 받을 분에게만 보내세요.</p><p class="err" role="alert"></p>
    <div class="stack">${can ? `<button type="button" class="btn" id="gs">${icon('send')}링크 보내기</button>` : ''}<button type="button" class="btn${can ? ' line' : ''}" id="gc">링크 복사하기</button></div>
    <div class="stack" id="gd" hidden><p>부모님 약을 대신 넣은 것이라면, 내 약통에서는 지워 두세요.</p><button type="button" class="btn line">보낸 약을 내 약통에서 지우기</button></div>`);
  photos(el);
  const pick = () => { const id = $$('[name=g]:checked', el).map(x => x.value), a = ms.filter(m => id.includes(m.id)); $('.err', el).textContent = a.length ? '' : '보낼 약을 하나는 골라 주세요.'; return a; };
  const link = a => location.origin + location.pathname + '#give=' + L.packGift(a);
  let sent = []; const done = a => { sent = a; $('#gd', el).hidden = false; $('#gd', el).scrollIntoView({ block: 'nearest' }); };
  if (can) $('#gs', el).onclick = async () => { const a = pick(); if (!a.length) return; try { await navigator.share({ title: '하루약통', text: '약통을 채워 두었어요. 눌러서 받으세요.', url: link(a) }); done(a); } catch (e) { if (e.name !== 'AbortError') $('.err', el).textContent = '보내기를 열지 못했어요. 아래에서 링크를 복사해 주세요.'; } };
  $('#gc', el).onclick = async () => { const a = pick(); if (!a.length) return; try { await navigator.clipboard.writeText(link(a)); toast('링크를 복사했어요. 메신저에 붙여 넣어 보내세요.'); done(a); } catch { $('.err', el).textContent = '링크를 복사하지 못했어요. 다른 브라우저에서 해 보세요.'; } };
  $('#gd button', el).onclick = () => { const old = S.meds, id = new Set(sent.map(m => m.id)); S.meds = old.filter(m => !id.has(m.id)); if (!save()) { S.meds = old; return; } close(); render(); toast(`보낸 약 ${id.size}개를 지웠어요.`, '되돌리기', () => { S.meds = old; save(); render(); }); };
}
// 링크로 온 약통. 받는 사람이 보고 눌러야만 들어간다
async function gift() {
  const t = /^#give=([\w-]+)/.exec(location.hash)?.[1]; if (!t) return;
  const tidy = () => history.replaceState(null, '', location.pathname + '#today'); if (!inApp) tidy(); // 주소에 약 목록을 남겨 두지 않는다. 다른 앱 안이면 인터넷 앱으로 넘길 때 써야 해서 둔다
  const el = sheet('약통을 받았어요', '<p role="status">약을 불러오는 중이에요.</p>');
  let all; try { all = await names(); } catch { if (el.isConnected) { el.innerHTML = `<p class="err">${NET}</p><button type="button" class="btn">다시 하기</button>`; $('button', el).onclick = () => { history.replaceState(null, '', location.pathname + '#give=' + t); gift(); }; } return; }
  if (!el.isConnected) return;
  const by = new Map(all.list.map(x => [x[0], x])), g = L.unpackGift(t, id => by.get(id));
  if (!g) { el.innerHTML = '<p class="err">링크가 잘렸거나 망가졌어요. 보낸 분께 다시 보내 달라고 해 주세요.</p>'; return; }
  const plan = L.planGift(S.meds, g.meds), todo = plan.filter(p => p.k !== 'same'), of = new Map(plan.map(p => [p.m, p]));
  el.innerHTML = `${inApp ? `<div class="alert soft stack"><p><b>먼저 인터넷 앱으로 열어 주세요.</b> 여기에 넣으면 나중에 약이 안 보일 수 있어요.</p><button type="button" class="btn" data-out>${outText()}</button></div>` : ''}
    <p>약 봉투에 적힌 것과 같은지 봐 주세요. 모르는 사람이 보낸 링크라면 넣지 마세요.</p>
    ${rows(plan.map(p => p.m), m => { const p = of.get(m); return p.k === 'same' ? '<span class="tag">이미 있어요</span>' : p.k === 'change' ? `<span class="tag" data-k="soon">바뀌어요. 지금은 ${esc(whenText(p.old))}${p.old.qty ? `, 한 번에 ${esc(p.old.qty)}` : ''}</span>` : ''; })}
    ${g.miss ? `<p class="alert soft">읽지 못한 약이 ${g.miss}개 있어요. 보낸 분께 물어보세요.</p>` : ''}<p class="err" role="alert"></p>
    <div class="stack">${todo.length ? `<button type="button" class="btn${inApp ? ' line' : ''}" id="ok">내 약통에 넣기</button>` : '<p>이미 모두 들어 있는 약이에요.</p>'}<button type="button" class="btn line" data-x>넣지 않기</button></div>`;
  photos(el, null, plan.map(p => p.m));
  const ok = $('#ok', el); if (ok) ok.onclick = () => {
    const old = S.meds, ch = new Map(todo.filter(p => p.old).map(p => [p.old.id, p.m])), add = todo.filter(p => !p.old).map(p => p.m);
    if (old.length + add.length > 200) { $('.err', el).textContent = '약이 200개를 넘어요. 다 먹은 약을 빼 주세요.'; return; }
    S.meds = [...old.map(m => ch.has(m.id) ? L.revise(m, { ...ch.get(m.id), ...(ch.get(m.id).rep.k === 'n' ? {} : { start: m.start }) }, now) : m), ...add]; if (!save()) { S.meds = old; return; }
    navigator.storage?.persist?.().catch(() => 0); tidy(); day = now; close(); if (!S.meds.some(m => m.slots.length)) location.hash = '#shelf'; render(); scrollTo(0, 0); freshen();
    toast(`약 ${todo.length}개를 넣었어요.`, '되돌리기', () => { S.meds = old; save(); render(); });
  };
}

// ---- 병원에 보여 줄 한 장 ----
function paper() {
  const t = L.tally(S.meds, S.log, L.addDays(now, -29), now, now);
  const use = S.meds.filter(m => m.slots.length && !ended(m)), home = S.meds.filter(m => !m.slots.length), past = S.meds.filter(m => ended(m) && L.daysTo(m.end, now) <= 30);
  const part = (h, a) => a.length ? `<section><h3>${h}</h3><ol class="rx">${a.map(m => `<li><b>${esc(m.name)}</b><span>${esc(whenText(m))}${m.qty ? `, 한 번에 ${esc(m.qty)}` : ''}${m.end ? `, ${ymd(m.end)}까지` : ''}</span>${m.maker ? `<small>${esc(m.maker)}</small>` : ''}</li>`).join('')}</ol></section>` : '';
  const el = sheet('먹는 약 목록', `<p class="muted">${ymd(now)} ${WD[L.weekday(now)]}요일에 연 목록</p>${part('먹고 있는 약', use) || '<p>때맞춰 먹는 약은 없어요.</p>'}${S.meds.some(m => !m.item && m.slots.length && !ended(m)) ? '<p class="alert soft">봉지약처럼 이름만 적은 약이 있어요. 약 봉투도 함께 보여 주세요.</p>' : ''}${part('필요할 때 먹는 약', home)}${part('한 달 안에 다 먹은 약', past)}${t.all >= 7 ? `<p>지난 30일 동안 먹을 때 ${t.all}번 가운데 ${t.done}번 먹었다고 표시했어요.</p>` : ''}
    <p class="muted small">본인이나 가족이 직접 적은 목록이에요. 처방 기록이 아니니, 빠진 약이 있는지 말로도 알려 주세요.</p>${inApp ? '' : `<button type="button" class="btn line noprint" id="pr">${icon('paper')}종이로 뽑기</button>`}`);
  const pr = $('#pr', el); if (pr) pr.onclick = () => print();
}

// 주의 그림 모음. 글에 나온 것만 골라 붙이니, 그림이 없다고 괜찮다는 뜻은 아니다
function signBox(g, rx) {
  const ul = (h, a, c) => a.length ? `<div><h4>${h}</h4><ul class="${c}">${a.map(x => `<li>${sign(x.k, x.lv)}<span>${c === 'big' ? esc(x.t).replaceAll(', ', '<br>') : esc(x.t)}</span></li>`).join('')}</ul></div>` : '';
  const mix = g.mix.length ? `<div class="mix"><h4>같이 먹으면 안 되는 약</h4>${g.mix.map(s => `<p>${esc(s)}</p>`).join('')}</div>` : '';
  const body = ul('하지 마세요', g.dont, 'big') + mix + ul(rx ? '해당되면 의사에게 꼭 말하세요' : '이런 분은 쓰면 안 돼요', g.never, 'row2') + (rx && g.never.length ? '<p class="alert soft">쓰지 말라고 적힌 경우예요. 의사가 알고 처방했을 수도 있으니, <b>쓰던 약을 혼자 끊지 말고</b> 먼저 물어보세요.</p>' : '') + (g.cut ? '<p class="small">이 약이 고치는 병이 있어도, 상태에 따라 쓰면 안 될 때가 있어요. 아래 「의사에게 꼭 말해야 하는 분」을 읽어 주세요.</p>' : '') + ul(rx ? '이럴 때는 조심해서 써야 해요' : '쓰기 전에 의사나 약사에게 물어보세요', g.ask, 'row2') + ul('이렇게 두세요', g.keep, 'row2');
  return body ? `<section class="signs" aria-label="한눈에 보는 주의">${body}<p class="muted small">식약처 글에 나온 것만 골라 그림으로 붙였어요. 그림에 없는 주의도 있으니 아래 글을 꼭 읽어 주세요.</p></section>` : '';
}
// 글 한 줄 앞에 그 줄의 그림을 붙인다. 한 줄에 여럿이면 앞의 넷까지
const lined = (t, f) => t.split('\n').filter(Boolean).map(l => { const a = lineSigns(l, f), one = a.filter((x, i) => a.findIndex(y => y.k === x.k && y.lv === x.lv) === i).slice(0, 4); return `<div class="ln"><span class="ic">${one.map(x => sign(x.k, x.lv)).join('') || '<i class="dot"></i>'}</span><p>${esc(l)}</p></div>`; }).join('');
// 허가 글의 한 줄. pick은 그 줄의 그림을 고르는 셈
const rxLined = (t, pick) => t.split('\n').filter(Boolean).map(l => `<div class="ln"><span class="ic">${pick(l).filter((x, i, a) => a.findIndex(y => y.k === x.k) === i).slice(0, 4).map(x => sign(x.k, x.lv)).join('') || '<i class="dot"></i>'}</span><p>${esc(l)}</p></div>`).join('');
// 쉬운 설명이 없는 약: 의사와 약사가 보는 허가 글과 DUR. 그림을 먼저, 글은 접어서
function rxStory(x, d, m) {
  const g = rxSigns({ ...x, d }), more = (h, b) => b ? `<details><summary>${h}</summary><div><div>${b}</div></div></details>` : '', eat = !['tube', 'patch', 'drop', 'pack'].includes(m.shape);
  const why = !x.u ? '' : x.u.length > 140 ? more(EASY[0], `<p>${esc(x.u)}</p>`) : `<div><h3>${EASY[0]}</h3><p>${esc(x.u)}</p></div>`;
  const mix = [x.m && rxLined(x.m, () => [{ k: 'meds', lv: 'no' }]), d?.x && `<p>${esc(d.x.join(', '))}</p>`].filter(Boolean).join('');
  const none = g.dont.length + g.never.length + g.ask.length ? '' : '<p class="alert soft">이 약의 글에서는 주의 그림으로 붙일 말을 찾지 못했어요. <b>조심할 것이 없다는 뜻이 아니에요.</b> 아래에서 식약처의 전체 설명서를 보거나 약국에 물어보세요.</p>';
  return none + signBox(g, 1) + `<div><h3>어떻게 ${eat ? '먹어요' : '써요'}?</h3><p>약 봉투에 적힌 대로 ${eat ? '드세요' : '쓰세요'}. 같은 약도 사람과 병에 따라 ${eat ? '먹는' : '쓰는'} 양이 달라요.</p></div>` + why
    + more('의사에게 꼭 말해야 하는 분', x.n && rxLined(x.n, l => [...rxWho(l, 'no'), ...rxSigns1(l)])) + more('조심해서 써야 하는 분', x.c && rxLined(x.c, l => [...rxWho(l, 'ask'), ...rxSigns1(l)])) + more('같이 쓰면 안 되는 약 성분', mix) + more('생활에서 조심할 것', x.w && rxLined(x.w, rxSigns1)) + more(EASY[6], x.k && rxLined(x.k, l => lineSigns(l, 6)))
    + '<p class="muted small">식약처 허가 글과 DUR(의약품안전사용서비스) 분류예요. 의사와 약사가 보는 글이라 어려워요. 약국에 이 화면을 보여 주고 물어보세요.</p>';
}
// 식약처가 쓴 글을 고치지 않고 그대로 보여 준다
const EASY = ['어디에 쓰는 약이에요?', '어떻게 먹어요?', '먹기 전에 꼭 알아 두세요', '조심할 점', '같이 먹을 때 조심할 약과 음식', '이런 증상이 생길 수 있어요', '어떻게 두어요?'];
// 진짜 알약 사진(식약처, 약학정보원). 두 곳 모두 출처를 적으면 써도 된다고 했다(2026-12-30 사용자가 확인). 출처는 index.html 맨 아래에 한 번 적는다. 약 번호 끝 세 자리로 묶어 받는다. 한 장씩 부르면 어떤 약을 보는지가 서버 기록에 남는다
const packs = new Map(), shots = new Map();
const pack = k => { if (!packs.has(k)) packs.set(k, fetch(`data/photo/${k}.bin`).then(async r => { if (!r.ok) throw 0; const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true); return { h: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), b, at: 4 + n }; }).catch(() => { packs.delete(k); return null; })); return packs.get(k); };
async function shot(id) { if (shots.has(id)) return shots.get(id); const p = await pack(id.slice(-3)), x = p?.h[id]; if (!x) return null; const two = [0, 2].map(i => URL.createObjectURL(new Blob([new Uint8Array(p.b, p.at + x[i], x[i + 1])], { type: 'image/webp' }))); try { await Promise.all(two.map(u => { const im = new Image(); im.src = u; return im.decode(); })); shots.set(id, two); return two; } catch { two.forEach(URL.revokeObjectURL); return null; } }
// 목록의 그림 자리(data-ph)를 사진으로 바꾼다. 글자가 있는 면을 고른다. 사진이 없거나 못 받으면 그림을 그대로 둔다
function crop(el, two, m) { const [f, b] = String(m.mark || '').split('\t'), has = t => /[^|╋\s]/.test((t || '').replace(/마크/g, '')), im = new Image(); im.className = 'ph'; im.alt = '알약 사진'; im.src = two[has(f) || !has(b) ? 0 : 1]; el.replaceChildren(im); }
// its: 아직 넣지 않은 약의 목록(찾기, 약봉투). 길 수 있어, 글자를 다 적을 틈(.4초)을 두고 화면에 보이는 것만 받는다
// ms: 약통 말고 다른 데서 온 약(링크로 받은 것)
function photos(root, its, ms = S.meds) {
  const get = el => { const m = its ? fresh(its.find(x => x[0] === el.dataset.ph)) : ms.find(x => x.id === el.dataset.ph); if (!m?.item || m.look === 1) return; /* 그림을 직접 고른 약은 고른 대로 */ const o = shots.get(m.item); if (o) crop(el, o, m); else return () => shot(m.item).then(o => { if (o) crop(el, o, m); }); };
  const all = $$('[data-ph]', root).map(el => [el, get(el)]).filter(x => x[1]); if (!its) return all.forEach(x => x[1]());
  const todo = new Map(all), eye = new IntersectionObserver(a => { for (const x of a) if (x.isIntersecting) { eye.unobserve(x.target); todo.get(x.target)(); } }, { root: dlg, rootMargin: '150px' });
  setTimeout(() => todo.forEach((_, el) => eye.observe(el)), 400);
}
const mine = m => `<span class="pc" data-ph="${m.id}">${pic(m)}</span>`;
const spot = it => `<span class="pc" data-ph="${it[0]}">${pic(lookFrom(it))}</span>`;
// 앞뒤 그림이 들어설 자리. 자료가 있는 약이면 미리 비워 두어, 뒤늦게 들어오며 단추를 밀어내지 않게 한다
const looksAt = m => m.item ? `<section class="looks" id="looks" aria-label="이렇게 생겼어요"${m.look === 2 ? ' data-wait' : ''}></section>` : '';
function showLooks(root, p, m) {
  const box = $('#looks', root); if (!box) return; box.removeAttribute('data-wait'); if (!p) { box.innerHTML = ''; return; }
  const [shape, c1, c2, len, f, b, lf, lb] = p, tone = c => { const [a, clear] = String(c || '').split(',').map(x => x.trim()); return a === '투명' ? '투명' : clear === '투명' ? `투명한 ${a}` : clear ? L.colorText(a, clear) : a; }, no = c => Math.max(0, L.COLOR_NAME.indexOf(String(c || '').split(',')[0].trim())), cap = m.shape === 'capsule', word = { 원형: '둥근 모양', 타원형: '타원 모양', 장방형: '길쭉한 모양', 삼각형: '세모 모양', 사각형: '네모 모양' }[shape] || (shape && shape !== '기타' ? shape.replace(/형$/, '') + ' 모양' : '');
  const side = (t, name, like) => { const w = L.markWords(t, like); return `<figure>${face(shape, cap, no(c1), cap ? no(c2 || c1) : -1, t, `${name}면, ${w || '글자 없음'}`)}<figcaption><b>${name}</b> ${esc(w || '글자 없음')}</figcaption></figure>`; };
  box.innerHTML = `<h3>이렇게 생겼어요</h3><div class="sides">${f || b ? side(f, '앞', lf) + side(b, '뒤', lb) : side('', '앞뒤', '')}</div><p><b>${esc([L.colorText(tone(c1), tone(c2)), word, len && `긴\u00a0쪽\u00a0${len}mm`].filter(Boolean).join(', '))}</b></p><p class="muted small">식약처 자료로 그린 그림이라 글자 자리는 조금 다를 수 있어요. 가진 약과 다르게 생겼으면 먹기 전에 약국에 물어보세요.</p>`;
  shot(m.item).then(two => { const at = $$('.sides figure', box); if (!two || !at.length) return; if (at.length === 1) at[0].after(at[0].cloneNode(true)); $$('.sides figure', box).forEach((g, i) => { const im = new Image(); im.className = 'ph'; im.alt = `알약 ${i ? '뒷' : '앞'}면 사진`; im.src = two[i]; $('svg', g)?.remove(); g.prepend(im); if (at.length === 1) $('figcaption', g).innerHTML = `<b>${i ? '뒤' : '앞'}</b> 글자 없음`; }); const top = $('.who .art', root); if (top && m.look !== 1) { const c = document.createElement('span'); c.className = 'pc'; top.replaceWith(c); crop(c, two, m); } $('p.muted', box).textContent = '가진 약과 다르게 생겼으면 먹기 전에 약국에 물어보세요.'; });
}
async function tellStory(m, box) {
  const root = box.parentNode;
  box.innerHTML = '<p class="muted small" role="status">약 설명을 불러오는 중이에요.</p>';
  let s; try { s = await story(m.item); } catch { showLooks(root); box.innerHTML = '<p class="muted small">약 설명을 받지 못했어요. 인터넷 연결을 확인해 주세요.</p>'; return; }
  showLooks(root, s.p, m);
  const parts = s.x || s.d ? rxStory(s.x || {}, s.d, m) : s.e ? signBox(signsOf(s.e)) + s.e.map((t, i) => t ? (i === 0 ? `<div><h3>${EASY[0]}</h3><p>${esc(t)}</p></div>` : `<details><summary>${EASY[i]}</summary><div><div>${i === 1 ? `<p>${esc(t)}</p>` : lined(t, i)}</div></div></details>`) : '').join('') + '<p class="muted small">식약처 e약은요의 글이에요. 약 봉투에 적힌 것과 다르면 봉투를 따르세요.</p>'
    : `<p class="muted small">이 약은 쉬운 설명과 주의 그림이 없어요. <b>조심할 것이 없다는 뜻이 아니에요.</b> 아래에서 식약처의 전체 설명서를 볼 수 있어요.</p>`;
  box.innerHTML = parts + (m.maker ? `<div><h3>만든 곳</h3><p>${esc(m.maker)}${m.rx < 2 ? `, ${m.rx ? '전문의약품' : '일반의약품'}` : ''}</p></div>` : '');
}

// ---- 설정 ----
const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let install; addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
function settings(openCal) {
  const timed = S.meds.some(m => m.slots.length && !ended(m));
  const el = sheet('설정', `
    <fieldset class="field"><legend>글자 크기</legend><div class="pick w">${['보통', '크게', '아주 크게'].map((t, i) => `<label><input type="radio" name="size" value="${i}"${conf.size === i ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
    <details${openCal === true ? ' open' : ''}><summary>먹을 시간 알림</summary><div><p>휴대폰 달력이 먹을 시간을 알려 줘요.</p><ol class="how"><li>먹는 시각을 맞추고 「달력에 넣기」를 눌러요.</li><li>${ios ? '달력이 열리면 「추가」를 눌러요.' : '받은 파일을 누르면 달력이 열려요. 「저장」을 눌러요.'}</li></ol>
      ${L.SLOTS.filter(s => S.meds.some(m => m.slots.includes(s) && !ended(m))).map(tm).join('')}<button type="button" class="btn" id="cal"${timed ? '' : ' disabled'}>달력에 넣기</button><p class="muted small">${timed ? '며칠만 먹는 약은 알림도 그날 끝나요. 약 이름은 달력에 적지 않아요. 약이 바뀌면 여기서 알려 드려요.' : '때맞춰 먹는 약을 먼저 넣어 주세요.'}</p></div></details>
    <details><summary>홈 화면에 두기</summary><div>${install ? '<button type="button" class="btn" id="ins">홈 화면에 추가하기</button>' : `<ol class="how">${(ios ? ['사파리로 이 페이지를 열어요.', '공유 단추(네모에 위쪽 화살표)를 눌러요.', '「홈 화면에 추가」를 눌러요.', '먼저 넣은 약이 있으면 「다른 휴대폰으로 옮기기」로 옮겨 주세요. 아이폰은 홈 화면 아이콘과 사파리가 약을 따로 보관해요.'] : ['브라우저 메뉴(점 세 개)를 눌러요.', '「홈 화면에 추가」나 「앱 설치」를 눌러요.']).map(t => `<li>${t}</li>`).join('')}</ol>`}</div></details>
    <details><summary>다른 휴대폰으로 옮기기</summary><div><p>약통에 든 것을 글로 바꿔 드려요. 메신저의 「나와의 채팅」으로 보낸 뒤, 새 휴대폰에서 아래 칸에 붙여 넣으세요. 이 글에는 약 이름이 들어 있으니 다른 사람에게 보내지 마세요.</p><button type="button" class="btn line" id="exp"${S.meds.length ? '' : ' disabled'}>옮길 글 복사하기</button>
      <div class="field"><label for="im">옮겨 온 글</label><textarea id="im" placeholder="하루약통1:..."></textarea><p class="err" id="ime" role="alert"></p></div><button type="button" class="btn" id="imp">약통에 넣기</button></div></details>
    <details><summary>모두 지우기</summary><div><p>넣은 약과 먹은 기록이 모두 사라져요. 되돌릴 수 없어요.</p><button type="button" class="btn bad" id="wipe">모두 지우기</button></div></details>
    <details><summary>이 사이트에 대하여</summary><div class="small"><p>하루약통은 약 먹은 것을 스스로 표시해 두는 도구예요. 진료나 복약지도를 대신하지 않아요. 먹는 방법은 약 봉투와 약사의 설명을 따르세요.</p><p>넣은 약과 기록은 이 휴대폰의 브라우저에만 있어요. 인터넷 기록을 지우거나 휴대폰을 바꾸면 사라져요. 약 이름은 휴대폰 안에서 찾고, 바코드를 찍으면 그 업체의 바코드 묶음만 이 사이트에서 받아요.</p><p id="src"></p><p>글꼴 주아(SIL OFL 1.1), 바코드 읽기 zxing-wasm(MIT), 사진 속 글자 읽기 PP-OCRv5(PaddleOCR, Apache 2.0), Qota-OCR(atonlee, Apache 2.0, AI-Hub 자료로 학습), onnxruntime-web(MIT).</p></div></details>`);
  names().then(a => { const s = $('#src', el); if (s) s.textContent = `약 이름과 바코드: ${a.source}. ${ymd(a.date)} 기준이라 그 뒤에 나온 약은 없을 수 있어요. 알약의 모양과 색, 쉬운 설명: 식품의약품안전처 의약품 낱알식별 정보와 의약품개요정보(e약은요), 처방약의 주의와 설명: 의약품 제품 허가정보와 의약품안전사용서비스(DUR) 품목정보, 공공데이터포털, ${ymd(a.mfds)}에 받음. 알약 사진: 식품의약품안전처, 약학정보원.`; }, () => 0);
  $$('[name=size]', el).forEach(x => x.onchange = () => { conf.size = +x.value; save(); render(); });
  $$('[data-tm]', el).forEach(x => x.onchange = () => { if (/^\d\d:\d\d$/.test(x.value)) { conf.times[x.dataset.tm] = x.value; save(); } });
  $('#cal', el).onclick = async () => {
    const kept = () => { conf.cal = L.calKeys(S.meds, conf.times, now); save(); renderToday(); };
    const f = new File([L.ics(S.meds.filter(m => !ended(m)), conf.times, now)], '하루약통.ics', { type: 'text/calendar' });
    if (ios && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); kept(); } catch { } return; }
    kept(); const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); toast('받은 파일을 열면 달력에 들어가요.');
  };
  const ins = $('#ins', el); if (ins) ins.onclick = async () => { const p = install; install = null; close(); await p.prompt(); };
  $('#exp', el).onclick = async () => { const t = L.pack(S); try { await navigator.clipboard.writeText(t); toast('복사했어요. 새 휴대폰에 붙여 넣으세요.'); } catch { const i = $('#im', el); i.value = t; i.select(); toast('아래 칸의 글을 길게 눌러 복사해 주세요.'); } };
  $('#imp', el).onclick = () => {
    const g = L.unpack($('#im', el).value); if (!g) { $('#ime', el).textContent = '옮긴 글이 아니거나 일부가 빠졌어요. 처음부터 끝까지 다시 복사해 주세요.'; return; }
    const add = g.meds.filter(m => !S.meds.some(x => x.id === m.id)), old = S; if (S.meds.length + add.length > 200) { $('#ime', el).textContent = '약이 200개를 넘어요. 다 먹은 약을 빼 주세요.'; return; }
    const log = { ...S.log }; for (const [d, v] of Object.entries(g.log)) { log[d] = { ...log[d] }; for (const [k, r] of Object.entries(v)) { const h = log[d][k]; log[d][k] = h ? { t: h.t || r.t, ids: [...new Set([...h.ids, ...r.ids])] } : r; } }
    S = { meds: [...S.meds, ...add], log }; if (!save()) { S = old; return; } close(); render(); toast(add.length ? `약 ${add.length}개를 넣었어요.` : '이미 모두 들어 있는 약이에요.');
  };
  let sure = false; $('#wipe', el).onclick = e => { if (!sure) { sure = true; e.target.textContent = '한 번 더 누르면 지워요'; return; } const old = S; S = { meds: [], log: {} }; if (!save()) { S = old; return; } localStorage.removeItem(KEY + '-망가진것'); day = now; close(); render(); toast('모두 지웠어요.'); };
}
const tm = s => `<div class="field tm"><label for="tm-${s}">${L.SLOT_NAME[s]}</label><input type="time" id="tm-${s}" data-tm="${s}" value="${conf.times[s]}"></div>`;

// ---- 누름 ----
document.addEventListener('click', e => {
  const t = e.target, at = s => t.closest(s), go = at('[data-go]'), c = at('#today .cell'), d = at('[data-day]'), m = at('[data-med]');
  if (go) return { photo, pouch, look, scan: scanner, find: () => finder(), give: giver, paper, tell, month: () => month(), cal: () => settings(true), nocal: () => { conf.cal = 'no'; save(); renderToday(); toast('알림은 설정에서 언제든 켤 수 있어요.'); } }[go.dataset.go]();
  if (d) { day = d.dataset.day; close(); renderToday(); scrollTo(0, 0); $('#today h1').tabIndex = -1; $('#today h1').focus({ preventScroll: true }); return; }
  if (m) return detail(m.dataset.med, m.dataset.in);
  if (c && at('.try')) return c.toggleAttribute('data-done');
  if (c && at('.eat')) return at('.early') ? ask(`${L.SLOT_NAME[c.dataset.slot]} 약을 벌써 드셨어요?`, '아직 먹을 때가 아니에요. 정말 먹었을 때만 뚜껑을 닫아 주세요.', '아직 안 먹었어요', '네, 먹었어요', () => eat(c)) : eat(c);
  if (c && at('.re')) { const r = S.log[day]?.[c.dataset.slot]; return ask(`${L.SLOT_NAME[c.dataset.slot]} 약을 안 드셨어요?`, `${r?.t ? `${nice(r.t)}에 먹었다고 적혀 있어요. ` : ''}뚜껑을 열면 안 먹은 것으로 바뀌어요. <b>먹었는지 헷갈리면 더 먹기 전에 약사에게 물어보세요.</b>`, '먹었어요, 그대로 두기', '안 먹었어요, 뚜껑 열기', () => reopen(c)); }
  if (at('#add')) return adder(); if (at('#more')) return settings();
  if (at('#size')) { conf.size = (conf.size + 1) % 3; save(); render(); return; }
  if (at('[data-out]')) { if (/KAKAO/i.test(inApp[0])) location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); else navigator.clipboard.writeText(location.href).then(() => toast('주소를 복사했어요. 크롬이나 사파리에 붙여 넣어 주세요.'), () => 0); }
});
addEventListener('hashchange', () => { render(); scrollTo(0, 0); gift(); });
// 켜 둔 채 날이 바뀌면 오늘로 넘어간다
const tick = () => { const t = L.today(); if (t !== now) { if (day === now) day = t; now = t; render(); } else if (!document.hidden && !dlg.open && S.meds.length) { const b = $('.cell .now')?.closest('.cell')?.dataset.slot, k = L.slotNow(new Date().getHours()); if (b !== k && $(`#today .cell[data-slot=${k}]`)) renderToday(); } };
setInterval(tick, 3e4); document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); renew(); } });
// 켜 둔 화면도 새 판이 나오면 스스로 다시 연다. 창을 열어 무엇을 적는 동안에는 기다린다. 같은 판으로는 한 번만 다시 연다
async function renew() {
  if (document.hidden || dlg.open) return;
  try { const at = Date.parse((await fetch('./', { method: 'HEAD', cache: 'no-store' })).headers.get('last-modified')), mine = Date.parse(document.lastModified); if (!(at - mine > 1500) || dlg.open || sessionStorage.fresh === String(at)) return; sessionStorage.fresh = at; location.reload(); } catch { }
}
setTimeout(renew, 4e3); setInterval(renew, 6e5);
render(); gift(); freshen();
if ('serviceWorker' in navigator && !/^(localhost|127\.)/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => 0);
