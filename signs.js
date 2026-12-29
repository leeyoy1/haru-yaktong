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
  ['liver', /간 ?[‧·ㆍ・,] ?신|간장애|간장 ?(?:질환|장애)|간질환(?!자)|간 ?기능|간장병|간염|간경|간부전|간 ?손상/, s => heavy(s, '간') + '간 질환'],
  ['kidney', /간 ?[‧·ㆍ・,] ?신(?!경)|(?<![부전정임])신장(?!제)|콩팥|(?<![정임])신질환|신부전|투석|(?<![부정])신 ?기능/, s => heavy(s, '신|콩팥') + '콩팥 질환'],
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
const PEOPLE = new Set([...WHO.map(x => x[0]), 'blood']);

// ---- 처방약: 식약처 허가 글과 DUR ----
// 의사와 약사가 보는 글이라 말투가 다르다. 「영향이 없었다」는 문장과 첨가제 이름(벤질알코올)에 그림이 붙지 않게 먼저 거른다
const NONE = /영향을? ?(?:미치|주|끼치)지 ?(?:않|아니|못)|(?:변화|차이|영향|상호작용)[^.]{0,14}(?:없|않)|않았다|관찰되지|보고되지|보고(?:는|된 ?바)?[^.]{0,6}없|필요(?:는|가)? ?없/, BUT = /주의|피하|피해|않도록|금(?:하|지)|삼가|말 ?것/;
const BAN = '[^.]{0,70}?(?:(?:하|마시|시키|먹|쓰)지 ?(?:말|않(?!았)|마)|(?:노출|권장|권고)되지 ?(?:말|않(?!았))|종사하지|피하|피해|피할|피한|금하|금지|금주|금한다|삼가|삼갈|자제|안 ?된다|안 ?되며|최소화)', WORRY = /증가|증강|강화|상승|증대|악화|위험|주의|억제|저하|감소|항진|심해|촉진|유발|영향|졸음|어지러|신중|가능성|나타날|일으킬|손상|방해|보호|차단|과민/;
const RXDO = [
  ['alcohol', /음주|알코올|알콜|에탄올|주류|금주|(?<![가-힣])술(?=[을은이과,\s])/, /벤질|페닐에틸|폴리비닐|변성|세틸|세토|스테아릴|라놀린|라우릴|지방 ?알|이소프로필|소독|솜|첨가|함유|용매|희석|용해|알코올성|알콜성|금단|중독|의존|남용|탈수소|대사|무수|추출|수술|시술|주입|경화|색전|고정|투석/, ['술 마시지 않기', '술 마실 때 조심']],
  ['drive', /운전|기계(?:를|의|류|류의)? ?(?:조작|작동|사용|취급)|위험(?:한|을 ?수반하는) ?(?:기계|작업)/, /영향\.?$/, ['운전하지 않기', '운전할 때 조심']],
  ['juice', /자몽|그레이프 ?(?:후르츠|프루트|프룻)/, null, ['자몽 피하기', '자몽 조심']],
  ['sun', /햇빛|햇볕|자외선|일광|태양(?:광|빛)|직사광선|썬탠|선탠/, /보관|저장|보존|차광|용기|개봉|유출|일광 ?화상|재시험|치료(?:를|와|법)|조사(?:장치|량)/, ['햇빛 피하기', '햇빛 조심']],
  ['dairy', /우유|(?<!함)유제품/, /우유 ?단백|알레르기|과민|모유|우유병|현탁|백신|우유와 ?같은/, ['우유와 함께 먹지 않기', '우유 조심']],
];
const QUIT = /(?:갑자기|급격(?:히|한|하게)|급작스런|급작스럽게|급히|돌연|갑작스(?:런|럽게|러운))\s*(?:(?:이|본) ?약(?:물)?(?:의|을)?|투여(?:량)?(?:를|을|의)?|용량(?:을|의)?|복용(?:량)?(?:을|의)?|사용(?:을|의)?|투약(?:을|의)?|약물(?:을|의)?|치료(?:를|의)?|감소|감량|내지|또는|혹은|및|이나|하거나|[,\s])*(?:중단|중지|끊|감량|휴약|감소)/, CRUSH = /(?:씹|부수|부숴|분쇄|쪼개|으깨|깨뜨|가루로|(?:정제|정을|캡슐)[^.]{0,8}(?<!충)분할(?! ?투여))[^.]{0,30}(?:말고|말 ?것|말아|않|안 ?된|안 ?되|금지|피)/, CHEW = /(?:완전히|충분히|반드시|꼭|잘|천천히) ?씹|씹어 ?(?:먹는|서 ?(?:복용하고|먹고|삼)|삼)|통째로[^.]{0,6}(?:삼키지|복용하지)|씹어서 ?(?:복용하(?:여야|도록|며)|먹(?:어야|도록))/;
// 「씹어서 먹고 통째로 삼키지 말 것」은 정반대 말이다
// 문장 하나 → 그 문장이 말하는 생활 속 주의
export function rxSigns1(s) {
  const out = [], b = bare(s); if (QUIT.test(b) && !(/스테로이드(?:제|제제)?(?:의|를|요법을?)? ?(?:투여를? ?)?(?:갑자기|갑작|급격|급히)/.test(b) && !/이 약/.test(b))) out.push({ k: 'quit', lv: 'no', t: '혼자 갑자기 끊지 않기' }); if ((CRUSH.test(b) || /(?:씹|부수|부숴|가루로|으깨|쪼개)[^.]{0,60}(?:위험|치명|치사|방출이 ?빨라|이루어 ?지지 ?않)/.test(b)) && !CHEW.test(b) && !/남용된|소아나 ?애완/.test(b) && /정|캡슐|캅셀|이 약|그대로|통째|삼|복용|먹/.test(b)) out.push({ k: 'split', lv: 'no', t: '쪼개거나 씹지 않기' });
  if (/(?:매일|정기적으로|상습|만성|다량|지속적|과다|과도|상당량|많은 양)[^.]{0,16}(?:술|(?:알코올|알콜)(?!성)|음주)|(?:알코올|알콜|음주)(?:을|를)? ?(?:과다|과량|중독|의존|남용|상습)/.test(b) && !/벤질|함유|첨가|금단|치료/.test(b)) out.push({ k: 'drinker', lv: 'ask', t: '술을 자주 드시는 분' });
  if (NONE.test(b) && !BUT.test(b)) return out;
  for (const [k, re, not, t] of RXDO) { if (!re.test(b) || (not && not.test(b)) || (k === 'alcohol' && out.some(x => x.k === 'drinker'))) continue; const no = new RegExp(`(?:${re.source})${BAN}`).test(b); if (no || WORRY.test(b)) out.push({ k, lv: no ? 'no' : 'ask', t: t[no ? 0 : 1] }); }
  return out;
}
// 「…환자」 한 줄 → 어떤 분인지. 다른 약을 먹고 있는 사람 이야기면 병이 아니라 약의 문제다
const TAKING = /병용|투여 ?(?:중|받)|복용 ?(?:중|하고)|사용 ?중|투약 ?중|치료 ?(?:중|받)|동시 ?(?:투여|복용)|함께 ?(?:투여|복용)|함유 ?제제를/;
const OTHER = /항고혈압\S*|고혈압 ?(?:치료)?[제약]|(?:폐(?:동맥)?|문맥|두개내|안구) ?고혈압\S*|고혈압성? ?(?:망막|뇌)\S*|당뇨병? ?(?:치료)?[제약]|당뇨병?성? ?(?:케톤|케토|전?혼수|산증|망막|신경|신증|족)\S*|제 ?[1I] ?형[^,.]{0,4}당뇨병?|간질 ?환자|항?녹내장 ?(?:치료)?[제약]|투석액?막|전립선 ?암|위장 ?(?:장애|질환)|알레르기성? ?(?:비염|결막염|피부염|천식)/g;
const HEART = /심장|심부전|협심증|심근|심혈관계? ?질환|대동맥판|판막|방실 ?(?:블록|차단|전도)|부정맥|서맥|빈맥/, BREATH = /폐 ?질환|폐쇄성 ?폐|호흡 ?(?:억제|부전|저하|기능)/, MORE = {
  allergy: [/(?<!광)과민(?!성 ?(?:대장|방광|장))|알레르기|알러지|아나필락/, () => '이 약이나 비슷한 약에 알레르기'],
  heart: [new RegExp(HEART.source + '|고혈압|혈압이 높|저혈압(?=\\s*(?:환자|이 ?있는|및|또는|[,(（]|$))'), s => [HEART.test(s) && heavy(s, '심') + '심장 질환', /고혈압|혈압이 높/.test(s) && heavy(s, '고혈압') + '고혈압', /저혈압(?=\s*(?:환자|이 ?있는|및|또는|[,(（]|$))/.test(s) && heavy(s, '저혈압') + '저혈압'].filter(Boolean).join(', ')],
  stomach: [/소화성 ?궤양|위 ?(?:[·,]|또는|및)? ?십이지장|위궤양|위장관? ?(?:궤양|출혈)|위염/, s => heavy(s, '소화|위') + '위장 질환'],
};
const RXWHO = [...WHO.map(w => MORE[w[0]] ? [w[0], ...MORE[w[0]]] : w[0] === 'lung' ? ['lung', new RegExp(w[1].source + '|' + BREATH.source), s => [w[1].test(s) && w[2](s), BREATH.test(s) && '숨쉬기 힘든 분'].filter(Boolean).join(', ')] : w), ['blood', /출혈|혈우병|혈액 ?응고/, () => '피가 나거나 잘 멎지 않는 분']];
export function rxWho(l, lv) {
  // 괄호 속 까닭과 「임부 : 쥐 실험에서…」의 뒤쪽은 그 분이 누구인지가 아니라 설명이다
  let b = bare(l).replace(/[(（][^()（）]*(?:다|음|때문|경우|병용[^()（）]*)\.?\s*[)）]/g, ' '); const head = b.split(/\s?[:：]\s/)[0]; if (head.length > 5 && head.length < b.length && WHO.some(([, re]) => re.test(head))) b = head;
  // 「…인 환자에게 쓰면 저혈압이 나타날 수 있다」 같은 긴 풀이는 누구 이야기인지까지만 본다
  if (b.length > 90 && /[다오]\.?\s*$/.test(b)) { const i = b.search(/환자|사람|경우/); if (i > 4) b = b.slice(0, i + 2); } b = b.replace(OTHER, ' ');
  if (TAKING.test(b) && !/수유|임신 ?중/.test(b)) return [{ k: 'meds', lv, t: lv === 'no' ? '같이 먹으면 안 되는 약이 있어요' : '다른 약을 먹고 있는 분' }];
  return RXWHO.filter(([k, re]) => re.test(b) && !(k === 'child' && /절제|수술/.test(b))).map(([k, , t]) => ({ k, lv, t: String(t(b, lv)).split(', ').map(x => when(x, b)).join(', ') })).filter(x => x.t);
}
// 「급성 심근경색」, 「조절되지 않는 고혈압」처럼 조건이 붙은 것을 그냥 「심장 질환」이라고 하면 끊지 말아야 할 약을 끊게 한다. 조건을 말에 함께 넣는다
const PART = { '심장 질환': '심장|심부전|협심증|심근|심혈관|대동맥판|판막|방실|부정맥|서맥|빈맥', 고혈압: '고혈압|혈압이 높', 저혈압: '저혈압', '간 질환': '간', '콩팥 질환': '신|콩팥', '위장 질환': '소화|위|궤양', 녹내장: '녹내장|우각|협각' }, WHEN = [['급성 ', /급성/], ['최근에 앓은 ', /최근|이내/], ['불안정한 ', /불안정/], ['조절 안 되는 ', /조절(?:되지|이)|비대상성/], ['활동성 ', /활동성/]];
const when = (t, b) => { const w = PART[t]; if (!w) return t; const m = new RegExp(`([^,·、]{0,16})(?:${w})`).exec(b), q = m && WHEN.find(([, r]) => r.test(m[1])); return q ? q[0] + t : t; };
const lines = t => String(t || '').split('\n').filter(Boolean), uniq = a => a.filter((x, i) => a.findIndex(y => y.k === x.k && y.lv === x.lv && y.t === x.t) === i);
// 같은 그림에 붙은 말은 한 칸에 모은다
const gather = a => { const m = new Map(); for (const x of a) { const o = m.get(x.k); if (!o) m.set(x.k, { ...x, ts: [x.t] }); else o.ts.push(x.t); } return [...m.values()].map(o => { let t = [...new Set(o.ts.flatMap(t => t.split(', ')))]; const plain = x => x.replace(/^(?:심한|급성|최근에 앓은|불안정한|조절 안 되는|활동성) /, ''); t = t.filter(x => plain(x) === x || !t.includes(plain(x))); if (t.includes('임신부')) t = t.filter(x => !/^임신(?!부)/.test(x)).sort((p, q) => (q === '임신부') - (p === '임신부')); if (t.includes('천식')) t = t.filter(x => !/천식이 났던/.test(x)); const ages = t.filter(x => /\d/.test(x)); if (o.k === 'child' && ages.length) t = ages; return { k: o.k, lv: o.lv, t: t.join(', ') }; }); };
// 효능에 이런 말이 있으면 그 병을 고치는 약이다
export const MINE = { liver: /간염|간성|간경|간질환|간 ?기능/, kidney: /신장(?!제)|신성|신증|콩팥|신부전|신질환/, heart: /심장|심부전|고혈압|협심증|심근|부정맥|심혈관|심성|심방/, sugar: /당뇨/, stomach: /위 ?[·.ㆍ,]? ?십이지장 ?궤양|소화성 ?궤양|위궤양|(?<!주)위염|역류/, lung: /천식|폐쇄성 ?폐/, blood: /지혈|혈우병|출혈성? ?(?:의 ?)?(?:치료|예방|경향|질환)|출혈의/, eye: /녹내장|안압/, toilet: /배뇨|전립선|방광/ };
// DUR 효능군 이름은 어려워 사이트가 쓰는 말로 부른다
const GROUP = { 해열진통소염제: '진통제', 호흡기관용약: '기침이나 천식약', 정신신경용제: '신경정신과 약', 혈압강하작용의약품: '혈압약', 소화성궤양용제: '위장약', 지질저하제: '콜레스테롤약', 당뇨병용제: '당뇨약', '마약류 아편유사제': '마약성 진통제', 최면진정제: '수면제' };
const LAST = ['allergy', 'milk'], back = a => [...a.filter(x => !LAST.includes(x.k)), ...a.filter(x => LAST.includes(x.k))];
// 허가 글의 약 하나 → signsOf와 같은 꼴. r: u 효능, n 쓰면 안 되는 분, c 조심할 분, m 같이 먹으면 안 되는 약, w 생활 속 주의 문장, k 두는 법, d DUR 분류
export function rxSigns(r) {
  const d = r.d || {}, u = lines(r.u).filter(l => !/배제|제외|이차적|이차성|원인|유발|아닌|없는/.test(l)).join('\n'), HEARTS = { 고혈압: /고혈압/, 저혈압: /저혈압/ }, mine = (k, t) => !!(k === 'heart' ? HEARTS[t.replace(/^.* /, '')] || /심장|심부전|협심증|심근|부정맥|심혈관|심성|심방|빈맥/ : MINE[k])?.test(u); let cut = false;
  const from = (t, lv) => lines(t).flatMap(l => rxWho(l, lv)), life = lines([r.w, r.n, r.c].join('\n')).flatMap(rxSigns1);
  // 그 약이 고치는 병은 「쓰면 안 되는 분」 그림으로 내지 않는다. 당뇨약에 「당뇨인 분은 안 돼요」가 붙는다. 어떤 때가 안 되는지는 글로 읽게 한다
  const never0 = from(r.n, 'no'), ask0 = from(r.c, 'ask'), who = a => a.filter(x => PEOPLE.has(x.k)).map(x => { const all = x.t.split(', '), left = all.filter(t => !mine(x.k, t)); if (left.length < all.length && x.lv === 'no') cut = true; return { ...x, t: left.join(', ') }; }).filter(x => x.t);
  if (d.p) never0.push({ k: 'preg', lv: 'no', t: '임신부' }); if (d.a && !never0.some(x => x.k === 'child')) never0.push({ k: 'child', lv: 'no', t: '나이 제한이 있어요' }); if (d.o) ask0.push({ k: 'elder', lv: 'ask', t: '어르신' });
  const never = back(gather(uniq(who(never0)))), said = new Set(never.flatMap(x => x.t.split(', ').map(t => x.k + t)));
  const dont = life.filter(x => x.lv === 'no'); if (d.s) dont.push({ k: 'split', lv: 'no', t: '쪼개거나 씹지 않기' }); if (d.x || r.m || never0.some(x => x.k === 'meds')) dont.push({ k: 'meds', lv: 'no', t: '같이 먹으면 안 되는 약이 있어요' });
  const D = gather(uniq(dont)), has = k => D.some(x => x.k === k); D.sort((a, b) => ['alcohol', 'drive', 'quit', 'split', 'meds'].indexOf(a.k) - ['alcohol', 'drive', 'quit', 'split', 'meds'].indexOf(b.k));
  const doing = gather(uniq(life.filter(x => x.lv === 'ask' && !PEOPLE.has(x.k)))).filter(x => !has(x.k)); if (d.l) doing.push({ k: 'long', lv: 'ask', t: '정해진 날수만 먹기' }); if (d.e) doing.push({ k: 'meds', lv: 'ask', t: `다른 ${d.e.map(x => GROUP[x] || x).join('이나 ')}을 먹고 있는 분`.replace(/제을 먹/, '제를 먹') }); else if (!has('meds') && ask0.some(x => x.k === 'meds')) doing.push({ k: 'meds', lv: 'ask', t: '다른 약을 먹고 있는 분' });
  const people = gather(uniq(who([...life.filter(x => PEOPLE.has(x.k)), ...ask0]))).map(x => ({ ...x, t: x.t.split(', ').filter(t => !said.has(x.k + t)).join(', ') })).filter(x => x.t && !(has('alcohol') && x.k === 'drinker'));
  const keep = gather(uniq(lines(r.k).flatMap(l => lineSigns(l, 6))));
  return { mix: d.x ? [`식약처가 함께 쓰지 말라고 정한 성분: ${d.x.slice(0, 8).join(', ')}${d.x.length > 8 ? ` 밖에 ${d.x.length - 8}가지` : ''}`] : lines(r.m).slice(0, 3), dont: D, never, ask: [...doing, ...back(people)], keep, cut };
}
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
