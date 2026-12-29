// 식약처 e약은요의 글에서 주의 그림을 고른다. 글은 고치지 않고, 그림은 글에 나온 낱말로만 붙인다.
// lv: no 하지 말라는 것, ask 먼저 묻거나 조심하라는 것, stop 멈추라는 것, keep 두는 법
const NO = /하지 ?마|마십시|마시십|마세요|금지|금기|금하|피하십|피하여야|피해야|삼가|(?:권장|복용|사용|투여|섭취)하지 ?않(?:습니다|도록|고|아야|는 것)/, ASK = /상의|상담|주의(?!사항)|조의하|조심|신중히|유의|지시 ?하에|지시에 따|아님을 확인|영향을 줄 수/, STOP = /(중지|중단)하/;
// 「(예: 발열, 천식 …)」은 보기로 든 증상이지 그런 분을 말하는 것이 아니다
const bare = s => s.replace(/[(（]\s*예\s*[:：)]?[^()（）]*[)）]/g, ' ');
const age = s => [...new Set([...s.matchAll(/(?:만 ?)?\d+ ?(?:세|개월|주) ?(?:미만|이하)/g)].map(m => m[0].replace(/ +/g, ' ').replace(/^만 ?/, '').replace(/(\d) (세|개월|주)/, '$1$2').replace(/(세|개월|주)(미만|이하)/, '$1 $2')))];
const heavy = (s, w) => new RegExp(`(?:심한|중증|중등도 ?이상)[^,]{0,12}(?:${w})`).test(s) ? '심한 ' : '';
// [그림, 찾는 낱말, 붙일 말(문장, 세기)]. 사람을 가리키는 것(who)은 「먹지 마세요」가 그 사람에게 하는 말이다
const WHO = [
  ['drinker', /음주자|정기적으로 (?:음주|술)|술을 (?:자주|많이|매일|마시는 (?:사람|환자))/, () => '술을 자주 드시는 분'],
  ['preg', /임부|임신|수유/, s => { if (/상대방이 ?임신/.test(s)) return '상대방이 임신 중인 분'; const when = (s.match(/임신 ?(?:말기|후기|후반기?|초기|(?:최종 ?|마지막 ?)?\d+ ?(?:개월|주) ?(?:이내|이상|미만|이후)?)/) || [])[0]; return [/임부|임신/.test(s) && (when && !/임부/.test(s) ? when : '임신부'), /수유/.test(s) && '수유부'].filter(Boolean).join(', '); }],
  ['child', /젖먹이|신생아|영아|유아|소아|어린이|미숙아|\d ?(?:세|개월) ?(?:미만|이하)/, s => { const a = age(s); return a.length ? a.join(', ') : ['신생아', '젖먹이', '영아', '유아', '소아', '어린이'].filter(w => s.includes(w)).slice(0, 2).join(', ') || '어린이'; }],
  ['elder', /고령|노인/, () => '어르신'],
  ['allergy', /과민증|과민성 ?(?:환자|체질)|과민반응 ?(?:환자|병력|경험|이 있|을 보인)|과민한|과민 ?(?:환자|체질)|알레르기 ?(?:체질|환자|증상|병력|반응 ?(?:경험|병력|이 있))|알러지/, () => '이 약 성분에 알레르기'],
  ['liver', /간 ?[‧·ㆍ・,] ?신|간장애|간장 ?(?:질환|장애)|간질환|간 ?기능|간장병|간염|간경|간부전/, s => heavy(s, '간') + '간 질환'],
  ['kidney', /간 ?[‧·ㆍ・,] ?신|신장(?!제)|콩팥|신질환|신부전|투석|신 ?기능/, s => heavy(s, '신|콩팥') + '콩팥 질환'],
  ['heart', /심장|심부전|고혈압|혈압이 높|협심증|심근|심혈관계 ?질환/, s => [/심장|심부전|협심증|심근|심혈관/.test(s) && heavy(s, '심') + '심장 질환', /고혈압|혈압이 높/.test(s) && heavy(s, '고혈압') + '고혈압'].filter(Boolean).join(', ')],
  ['sugar', /당뇨/, () => '당뇨'],
  ['stomach', /소화성 ?궤양|위 ?[·,]? ?십이지장|위궤양|위장 ?(?:장애|질환|출혈)|위염/, s => heavy(s, '소화|위') + '위장 질환'],
  ['lung', /천식/, s => /아스피린 ?천식|(?:복용|사용|투여) ?(?:시|후|에 의한|으로 인한)[^,]{0,6} ?천식|천식 ?(?:발작)?[^,]{0,8}(?:경험|병력|유발)/.test(s) ? '약 먹고 천식이 났던 분' : '천식'],
  ['eye', /녹내장/, () => '녹내장'],
  ['toilet', /배뇨|전립선/, () => '소변 보기 힘든 분'],
  ['milk', /유당|갈락토/, () => '유당이 안 맞는 분'],
];
const DO = [
  ['alcohol', /음주(?!자)|(?<![가-힣])술(?=[을은이과,\s])|알코올(?:성 ?음료|을 ?(?:섭취|복용|마시|투여)|(?:과|이나|, )[^.]*(?:함께|병용|동시))/, (s, lv) => lv !== 'no' ? '술 마실 때 조심' : /(?:알코올|술)[^.,]{0,8}(?:복용|투여|섭취|마신)[^.,]{0,6}(?:사람|환자)/.test(s) ? '술 마셨으면 먹지 않기' : '술 마시지 않기'],
  ['drive', /운전|기계 ?(?:조작|류)/, (s, lv) => lv === 'no' ? '운전하지 않기' : '운전할 때 조심'],
  ['tea', /녹차|홍차|커피|탄닌/, (s, lv) => [/녹차|홍차|탄닌/.test(s) && '녹차, 홍차', /커피/.test(s) && '커피'].filter(Boolean).join(', ') + (lv === 'no' ? ' 피하기' : ' 조심')],
  ['dairy', /^(?!.*(?:먹었을|삼켰을) 경우).*(?:우유(?! ?알칼|[ -]?알카)|유제품)/, (s, lv) => lv === 'no' ? '우유와 함께 먹지 않기' : '우유 조심'],
  ['juice', /자몽/, (s, lv) => lv === 'no' ? '자몽 피하기' : '자몽 조심'],
  ['sun', /(?:햇빛|햇볕|자외선|일광|직사광선)[^,.]{0,20}(?:피하|노출|쬐)/, (s, lv) => lv === 'no' ? '햇빛 피하기' : '햇빛 조심'],
  ['long', /장기간|장기 ?(?:복용|사용|투여|연용)|계속(?:하여|해서)? ?(?:복용|사용|투여)하지|일 ?이상 ?(?:계속 ?)?(?:복용|사용)하지|연용/, () => '오래 이어서 쓰지 않기'],
];
const part = t => String(t || '').split('\n').filter(Boolean);
const split = l => l.split(/(?<=[오요다]\.)\s*(?=[가-힣(\d])/);
// 한 줄에 붙일 그림들. f는 e의 자리(1 먹는 법 2 경고 3 주의 4 같이 먹을 때 5 증상 6 두는 법)
export function lineSigns(line, f) {
  const out = [], put = (k, lv, t) => { if (t && !out.some(x => x.k === k && x.lv === lv && x.t === t)) out.push({ k, lv, t }); };
  if (f === 6) {
    if (/냉장|2 ?~ ?8 ?℃/.test(line)) put('cold', 'keep', '냉장고에 두기'); else if (/실온|15 ?~|30 ?[º°℃]|25 ?[º°℃]/.test(line)) put('room', 'keep', '실온에 두기');
    if (/얼리지|냉동하지/.test(line)) put('ice', 'no', '얼리지 않기'); if (/빛|햇|광선|차광/.test(line)) put('sun', 'no', '빛 피하기'); if (/습기|습한|건조한/.test(line)) put('wet', 'no', '습기 피하기');
    if (/어린이.{0,12}손/.test(line)) put('reach', 'no', '어린이 손 닿지 않게'); if (/화기|불 ?근처|인화/.test(line)) put('fire', 'no', '불 가까이 두지 않기'); return out;
  }
  for (const raw of split(line)) {
    const s = bare(raw);
    if (/어린이.{0,12}손이 ?닿/.test(s)) { put('reach', 'no', '어린이 손 닿지 않게'); continue; }
    if (/보호자.{0,8}(?:지도|감독)/.test(s)) { put('guard', 'ask', '어린이는 보호자가 지켜보며'); continue; }
    if (/외용으로만|점안용으로만|(?:먹|복용하|마시|내복하)지 ?(?:마|않)[^.]*외용|외용[^.]*(?:먹|복용하|내복하)지/.test(s)) { put('mouth', 'no', '먹는 약이 아니에요'); continue; }
    if (/수유[^,.]{0,6}(?:중단|중지)/.test(s)) { put('preg', 'ask', '수유부'); continue; }
    if (STOP.test(s) && !/하지 ?마/.test(s) && !(f === 4 && /함께|병용/.test(s))) { put('stop', 'stop', /개선이 없|호전되지|호전이 없|효과가 없|나아지지|개선되지|좋아지지/.test(s) ? '나아지지 않으면 멈추고 상의하기' : '이런 증상이면 멈추고 상의하기'); continue; }
    const drink = f === 4 && /알코올|음주/.test(s) && !/변성 ?알코올/.test(s), lv = NO.test(s) ? 'no' : ASK.test(s) || drink ? 'ask' : ''; if (!lv || f === 5) continue;
    const drinker = WHO[0][1].test(s); for (const [k, re, t] of DO) if ((re.test(s) || (k === 'alcohol' && drink)) && !(k === 'long' && lv !== 'no') && !(k === 'alcohol' && drinker)) put(k, lv, t(s, lv));
    if (f === 4) { if (/수유하지/.test(s)) put('preg', 'no', '수유부'); if (/함께|병용|동시|투여(?:받|한)|복용 ?(?:중|하고)/.test(s) && !/^[^,]{0,12}(?:음주|녹차|홍차|우유|커피)/.test(s)) put('meds', lv, lv === 'no' ? '같이 먹으면 안 되는 약이 있어요' : '다른 약을 먹고 있는 분'); continue; }
    if (/다른 ?(?:제품|약|해열|진통|감기|의약품)[^.]*(?:함께|병용)[^.]*하지 ?마/.test(s)) put('meds', 'no', '같이 먹으면 안 되는 약이 있어요');
    // 「…환자는 복용하지 마십시오」, 「…은 상의하십시오」처럼 사람에게 하는 말일 때만
    for (const [k, re, t] of WHO) if (re.test(s)) put(k, lv, t(s, lv));
  }
  return out;
}
const PEOPLE = new Set(WHO.map(x => x[0]));
// 약 하나의 그림 모음: 하지 않기, 먹으면 안 되는 분, 먼저 물어볼 분, 두는 법
export function signsOf(e) {
  const all = []; for (const f of [2, 3, 4, 6]) for (const l of part(e[f])) for (const x of lineSigns(l, f)) if (!all.some(y => y.k === x.k && y.lv === x.lv && y.t === x.t)) all.push(x);
  // 같은 그림에 붙은 말은 한 칸에 모은다
  const join = a => { const m = new Map(); for (const x of a) { const o = m.get(x.k); if (!o) m.set(x.k, { ...x, ts: [x.t] }); else o.ts.push(x.t); } return [...m.values()].map(o => ({ k: o.k, lv: o.lv, t: [...new Set(o.ts.flatMap(t => t.split(', ')))].join(', ') })); };
  const who = lv => join(all.filter(x => x.lv === lv && PEOPLE.has(x.k))), never = who('no'), dont = join(all.filter(x => x.lv === 'no' && !PEOPLE.has(x.k) && (x.k === 'sun' ? x.t === '햇빛 피하기' : !['wet', 'reach', 'ice', 'fire'].includes(x.k))));
  // 「하지 마세요」에 이미 있는 말은 「먼저 물어보세요」에 다시 적지 않는다. 나이나 「심한」처럼 조건이 다르면 둘 다 남긴다
  const said = new Set(never.flatMap(x => x.t.split(', ').map(t => x.k + t))), rest = who('ask').map(x => ({ ...x, t: x.t.split(', ').filter(t => !said.has(x.k + t)).join(', ') })).filter(x => x.t);
  const doing = join(all.filter(x => x.lv === 'ask' && !PEOPLE.has(x.k))).filter(x => !dont.some(y => y.k === x.k));
  // 술은 맨 앞에. 「술 마시지 않기」가 있으면 「자주 드시는 분은 물어보세요」는 빼서, 가끔 마시니 괜찮다고 읽지 않게 한다(글에는 그대로 있다)
  dont.sort((a, b) => (b.k === 'alcohol') - (a.k === 'alcohol')); const dry = dont.some(x => x.k === 'alcohol');
  // 같이 먹으면 안 되는 약이 무엇인지는 식약처 문장을 그대로 보여 준다
  const mix = [2, 4].flatMap(f => part(e[f]).flatMap(split)).filter(s => lineSigns(s, 2).concat(lineSigns(s, 4)).some(x => x.k === 'meds' && x.lv === 'no')).slice(0, 3);
  return { mix, dont, never, ask: [...doing, ...rest].filter(x => !(dry && x.k === 'drinker')), keep: join(all.filter(x => x.lv === 'keep' || ['wet', 'reach', 'ice', 'fire'].includes(x.k) || x.t === '빛 피하기')) };
}
