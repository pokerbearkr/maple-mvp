// 도구 탭 — index.html의 window.MVP(데이터 접근·표시 도우미)를 받아서 씀
(() => {
'use strict';
const M = window.MVP;
const { esc, meso, mesoC, n0, toast, LS } = M;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const num = (v, d = 0) => { const x = Number(String(v ?? '').replace(/,/g, '')); return isFinite(x) ? x : d; };
const eok = (v) => v == null || !isFinite(v) ? '-' : (v / 1e8).toFixed(Math.abs(v) >= 1e10 ? 0 : 1) + '억';
const wonOf = (m) => { const r = M.wonPer100m(); return r ? Math.round(m / 1e8 * r) : null; };
const wonTxt = (m) => { const w = wonOf(m); return w == null ? '' : `약 ${n0(w)}원`; };
const KST = 9 * 3600e3;
const today = () => new Date(Date.now() + KST).toISOString().slice(0, 10);
const pct = (v, d = 1) => (v * 100).toFixed(d) + '%';
const uid = () => Math.random().toString(36).slice(2, 9);

// ---------------- 공통 데이터 ----------------
const SLOTS = { 귀고리: 1, 눈장식: 1, 얼굴장식: 1, 반지: 4, 펜던트: 2 };
const SLOT_ORDER = ['얼굴장식', '눈장식', '귀고리', '반지', '펜던트'];
// 교환 방식 (커뮤니티 정리 + 2023-05-18 패치 가위 횟수)
const TRADE = {};
for (const n of ['하프 이어링', '베어스 그린 펜던트', '베어스 레드 펜던트']) TRADE[n] = '무교';
for (const n of ['미카엘라의 새 안경', '미카엘의 새 안경', '혼테일의 목걸이']) TRADE[n] = '실버 가위';
for (const n of ['레드 시프 마이스터 심볼', '샤이니 레드 시프 마이스터 심볼', '마이스터링', '마이스터 올마이티링', '버서커의 마이스터 임모탈 링', '가디언의 마이스터 임모탈 링']) TRADE[n] = '플래티넘 가위';
for (const n of ['루즈 컨트롤 머신 마크', '마력이 깃든 안대', '고통의 근원', '커맨더 포스 이어링', '거대한 공포', '몽환의 벨트']) TRADE[n] = '가위 5회';
for (const n of ['실버블라썸 링', '고귀한 이피아의 반지', '가디언 엔젤 링', '여명의 가디언 엔젤 링', '응축된 힘의 결정석', '아쿠아틱 레터 눈장식', '블랙빈 마크', '파풀라투스 마크', '지옥의 불꽃', '데아 시두스 이어링']) TRADE[n] = '가위 10회';
TRADE['그리드 펜던트'] = '교환 불가';
const RESELL = new Set(['무교', '실버 가위', '플래티넘 가위']);   // 가위 횟수 걱정 없이 되팔 수 있는 템
const tradeTag = (n) => TRADE[n] ? `<span class="tl-tag t-${{ 무교: 'a', '실버 가위': 'b', '플래티넘 가위': 'b', '가위 5회': 'c', '가위 10회': 'c', '교환 불가': 'd' }[TRADE[n]]}">${TRADE[n]}</span>` : '';
const GROUP = { '가디언 엔젤 링': 'GA', '여명의 가디언 엔젤 링': 'GA' };   // 같이 못 낌
const lineTxt = (d, m) => '드'.repeat(d) + '메'.repeat(m) || '-';

const cache = {};
async function rpc(fn, args, ttl = 10 * 60e3) {
  const k = fn + JSON.stringify(args);
  const c = cache[k];
  if (c && Date.now() - c.at < ttl) return c.v;
  const v = await M.api.rpc(fn, args);
  cache[k] = { at: Date.now(), v };
  return v;
}
const group = () => Number(M.ui.group) || 1;

// ---------------- 내 캐릭터 (넥슨 오픈API, 사이트 서버가 대신 불러줌) ----------------
// 위쪽 칸에서 한 번 불러오면 모든 도구가 레벨·경험치·드롭률·메획률·장비·어빌·심볼·HEXA를 가져다 씀
const CH = { data: LS.get('toolsChar', null) || LS.get('cvChar', null), busy: false };
const statN = (C, k) => Number(String(((C && C.stat) || {})[k] ?? '').replace(/[%,\s]/g, '')) || 0;
const potCount = (pot, word) => (pot || []).filter((l) => String(l).includes(word)).length;
function dmLines(list) {   // 드롭·메획 잠재가 있는 장신구
  return (list || []).filter((x) => SLOTS[x.part] != null).map((x) => ({
    part: x.part, slot: x.slot, name: x.name, star: x.star || 0, icon: x.icon, pot: x.pot || [], add: x.add || [],
    d: potCount(x.pot, '아이템 드롭률'), m: potCount(x.pot, '메소 획득량'),
  })).filter((x) => x.d || x.m);
}
function abilDM(info) {
  let d = 0, m = 0;
  for (const x of info || []) { const v = String(x.value || ''); let r; if ((r = v.match(/아이템 드롭률 (\d+)%/))) d += +r[1]; if ((r = v.match(/메소 획득량 (\d+)%/))) m += +r[1]; }
  return { d, m };
}
function me() {
  const C = CH.data; if (!C || !C.name) return null;
  const sets = [{ no: 0, items: C.items || [] }, ...(C.presets || []).map((a, i) => ({ no: i + 1, items: a || [] }))];
  let hunt = null;
  for (const st of sets) {
    const L = dmLines(st.items), d = L.reduce((a, x) => a + x.d, 0), m = L.reduce((a, x) => a + x.m, 0);
    if (!hunt || d + m > hunt.d + hunt.m) hunt = { label: st.no ? `프리셋 ${st.no}` : `지금 낀 장비${C.presetNo ? ` (프리셋 ${C.presetNo})` : ''}`, items: L, d, m };
  }
  const ab = C.ability || null;
  let abBest = null;
  if (ab) for (const [label, info] of [['지금', ab.info], ...(ab.presets || []).map((p, i) => [`프리셋 ${i + 1}`, p && p.info])]) {
    if (!info || !info.length) continue;
    const v = abilDM(info);
    if (!abBest || v.d + v.m > abBest.d + abBest.m) abBest = { label, info, ...v };
  }
  return {
    C, name: C.name, cls: C.cls, level: Number(C.level) || 0, exp: C.exp, expRate: C.expRate,
    drop: statN(C, '아이템 드롭률'), meso: statN(C, '메소 획득량'), power: statN(C, '전투력'),
    hunt, ab: abBest, abNow: ab ? { info: ab.info || [], ...abilDM(ab.info) } : null, fame: ab ? ab.fame : null,
    old: C.exp === undefined,   // 도구 기능 넣기 전에 불러온 기록 (경험치·어빌 없음)
  };
}
const fromMe = '<span class="tl-tag t-b">캐릭터</span>';
function meBar() {
  const box = $('#tlMe'); if (!box) return;
  const m = me();
  const t = m && m.C.fetched_at ? M.ago(m.C.fetched_at) : '';
  box.innerHTML = `<div class="tl-me-in">${m && m.C.image ? `<img src="${esc(m.C.image)}" alt="">` : ''}
    <div class="tl-me-s">${m ? `<b style="font-size:15px">${esc(m.name)}</b> <span class="muted">${esc(m.C.world || '')} · ${esc(m.cls || '')}</span><br>
      <span>Lv.${m.level}${m.expRate != null ? ` <span class="muted">(${Number(m.expRate).toFixed(3)}%)</span>` : ''}</span> · 드롭 <b>${m.drop}%</b> · 메획 <b>${m.meso}%</b>${m.power ? ` · 전투력 ${mesoC(m.power)}` : ''}${m.fame != null ? ` · 명성치 ${n0(m.fame)}` : ''}
      <span class="small muted">· ${t ? t + ' 불러옴' : ''}${m.old ? ' · 경험치·어빌 정보를 받으려면 다시 불러오세요' : ''}</span>`
      : '<b>내 캐릭터</b><br><span class="small muted">불러오면 레벨·경험치·드롭률·메획률·장비·어빌리티·심볼·HEXA가 도구마다 자동으로 들어가요.</span>'}</div>
    <div class="tl-me-f"><input id="meName" placeholder="캐릭터 이름" value="${esc(m ? m.name : '')}" autocomplete="off"><button class="tl-btn pri" id="meLoad">${m ? '다시 불러오기' : '불러오기'}</button></div></div>`;
  $('#meLoad').onclick = meLoad;
  $('#meName').onkeydown = (e) => { if (e.key === 'Enter') meLoad(); };
}
async function meLoad() {
  const name = $('#meName').value.trim();
  if (!name) return toast('캐릭터 이름을 넣어주세요');
  if (M.DEMO) return toast('데모 모드에서는 캐릭터를 불러올 수 없어요');
  if (CH.busy) return;
  CH.busy = true; const btn = $('#meLoad'); btn.disabled = true; btn.textContent = '불러오는 중…';
  try {
    const same = CH.data && CH.data.name === name;
    CH.data = await M.charFetch(name, same);
    LS.set('toolsChar', CH.data);
    applyChar(); LS.set('toolsCharApplied', CH.data.name + '|' + (CH.data.fetched_at || ''));
    toast(`${CH.data.name} 정보를 도구에 넣었어요`);
  } catch (e) { toast(e.message || '불러오지 못했어요'); }
  CH.busy = false; meBar(); draw();
}
// 캐릭터를 새로 불러오면 도구마다 저장해 둔 입력값을 캐릭터 값으로 바꿔 둠
function applyChar() {
  const m = me(); if (!m) return;
  if (m.level) { PB.lv = m.level; LS.set('toolsPay', PB); }
  if (m.fame != null) AB.have = String(m.fame);
  if (m.ab) AB.start = abFirstOk(m.ab.info) ? 'first' : 'none';
  LS.set('toolsAb', AB);
  if (m.hunt && m.hunt.items.length) { DS.owned = m.hunt.items.map((x) => ({ part: x.part, name: x.name, d: x.d, m: x.m })); DS.src = m.name; LS.set('toolsDm', DS); }
  if (m.level >= 200 && m.level < 300) { LV.lv = m.level; if (m.expRate != null) LV.pct = Number(m.expRate); if (LV.to <= m.level) LV.to = Math.min(300, m.level + 1); LS.set('toolsLv', LV); }
}

// ---------------- 도구 목록 ----------------
const TOOLS = [
  { id: 'price', g: '시세·메소', name: '장비 시세 그래프', sub: '판매완료 거래로 날짜별 가격' },
  { id: 'dmset', g: '시세·메소', name: '풀드메 최저가', sub: '드롭·메획 목표를 가장 싸게' },
  { id: 'payback', g: '시세·메소', name: '드메 본전', sub: '몇 시간 사냥하면 회수' },
  { id: 'starforce', g: '강화', name: '스타포스 기대값', sub: '평균·보통·운 나쁜 경우' },
  { id: 'cube', g: '강화', name: '큐브 기대값', sub: '원하는 옵션까지 몇 번' },
  { id: 'ability', g: '강화', name: '어빌리티 기대값', sub: '드메 어빌 평균 명성치' },
  { id: 'hexa', g: '강화', name: 'HEXA 강화 비용', sub: '남은 조각·싼 순서' },
  { id: 'levelup', g: '육성', name: '레벨업 계산기', sub: '목표 레벨까지 며칠' },
  { id: 'symbol', g: '육성', name: '심볼 계산기', sub: '만렙까지 메소·날짜' },
  { id: 'hyper', g: '육성', name: '하이퍼·HEXA 스탯', sub: '보스 데미지 최대로 배분' },
  { id: 'hist', g: '육성', name: '전투력·레벨 추이', sub: '날짜별 기록 그래프' },
  { id: 'buylog', g: '기록', name: '드메템 구매 기록', sub: '산 템과 쓴 돈' },
  { id: 'hunt', g: '기록', name: '사냥 기록·타이머', sub: '30분 타이머, 메소·조각·경험치' },
  { id: 'boss', g: '기록', name: '보스 체크리스트', sub: '주간 초기화 자동, 결정석 수익' },
];
const T = { tab: LS.get('toolsTab', 'price') };
if (!TOOLS.some((t) => t.id === T.tab)) T.tab = 'price';

const CSS = `
.tl-wrap { display: grid; grid-template-columns: 210px 1fr; gap: 14px; align-items: start; }
.tl-nav { position: sticky; top: 70px; display: flex; flex-direction: column; gap: 4px; }
.tl-nav .g { font-size: 11px; font-weight: 700; color: var(--sub); margin: 8px 4px 2px; }
.tl-nav button { text-align: left; font: inherit; font-size: 14px; font-weight: 700; color: var(--ink); background: transparent; border: 1px solid transparent; border-radius: 10px; padding: 7px 10px; cursor: pointer; }
.tl-nav button span { display: block; font-size: 11px; font-weight: 400; color: var(--sub); }
.tl-nav button:hover { background: var(--soft); }
.tl-nav button.on { background: var(--card); border-color: var(--line); box-shadow: var(--shadow); color: var(--accent-ink); }
.tl-main { min-width: 0; }
.tl-main h2 { margin-top: 0; }
.tl-form { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; margin: 10px 0; }
.tl-form label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--sub); }
.tl-form input, .tl-form select { font: inherit; font-size: 14px; color: var(--ink); background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; min-width: 0; }
.tl-form label.chk { flex-direction: row; align-items: center; gap: 6px; font-size: 13px; color: var(--ink); }
.tl-btns { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
.tl-btn { font: inherit; font-size: 13px; font-weight: 600; border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 8px; padding: 6px 12px; cursor: pointer; }
.tl-btn.pri { background: var(--accent); border-color: var(--accent); color: #fff; }
.tl-btn.sm { font-size: 12px; padding: 3px 8px; }
.tl-btn:disabled { opacity: .5; cursor: default; }
.tl-tbl { width: 100%; border-collapse: collapse; font-size: 13px; }
.tl-tbl th { text-align: left; font-size: 12px; color: var(--sub); font-weight: 600; border-bottom: 1px solid var(--line); padding: 6px; white-space: nowrap; }
.tl-tbl td { border-bottom: 1px solid var(--line); padding: 6px; vertical-align: middle; }
#toolsRoot td, #toolsRoot th { text-align: left; }
#toolsRoot .tl-tbl td.n, #toolsRoot .tl-tbl th.n, #toolsRoot td.r, #toolsRoot th.r { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.tl-tbl tfoot td { font-weight: 700; border-bottom: 0; }
.tl-scroll { overflow-x: auto; }
#toolsRoot table { min-width: 0; }
#toolsRoot .tl-tbl td { word-break: keep-all; white-space: normal; }
#toolsRoot .tl-tbl td.nw { white-space: nowrap; }
.tl-tag { display: inline-block; font-size: 11px; font-weight: 600; border-radius: 6px; padding: 1px 6px; margin-left: 4px; white-space: nowrap; }
.tl-tag.t-a { background: color-mix(in srgb, var(--good) 15%, transparent); color: var(--good); }
.tl-tag.t-b { background: color-mix(in srgb, var(--s1) 15%, transparent); color: var(--s1); }
.tl-tag.t-c { background: color-mix(in srgb, var(--warn) 18%, transparent); color: var(--warn); }
.tl-tag.t-d { background: color-mix(in srgb, var(--bad) 15%, transparent); color: var(--bad); }
.tl-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0; }
.tl-chips button { font: inherit; font-size: 12px; border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 14px; padding: 3px 10px; cursor: pointer; }
.tl-chips button.on { border-color: var(--accent); color: var(--accent-ink); background: var(--accent-soft); }
.tl-res { border: 1px solid var(--line); border-radius: 12px; padding: 12px; margin-top: 12px; }
.tl-res h3 { margin: 0 0 8px; font-size: 15px; }
.tl-big { font-size: 22px; font-weight: 800; font-variant-numeric: tabular-nums; }
.tl-x { border: 0; background: transparent; color: var(--sub); cursor: pointer; font-size: 14px; padding: 0 4px; }
.tl-x:hover { color: var(--bad); }
.tl-timer { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.tl-timer .clock { font-size: 44px; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: 1px; }
.tl-timer .clock.done { color: var(--bad); }
.tl-boss { border-collapse: collapse; font-size: 13px; }
.tl-boss th, .tl-boss td { border-bottom: 1px solid var(--line); padding: 5px 6px; white-space: nowrap; }
.tl-boss th { font-size: 12px; color: var(--sub); font-weight: 600; text-align: left; }
#toolsRoot .tl-boss td.c { text-align: center; }
.tl-boss tr.off td { color: var(--sub); }
.tl-boss input[type=checkbox] { width: 18px; height: 18px; accent-color: var(--accent); }
.tl-pbar { height: 8px; border-radius: 4px; background: var(--line); overflow: hidden; }
.tl-pbar i { display: block; height: 100%; background: var(--accent); }
.tl-me { margin-bottom: 12px; padding: 10px 14px; }
.tl-me-in { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.tl-me-in img { width: 64px; height: 64px; object-fit: contain; margin: -6px 0; }
.tl-me-s { flex: 1; min-width: 220px; font-size: 13px; line-height: 1.7; }
.tl-me-f { display: flex; gap: 6px; }
.tl-me-f .tl-btn, .tl-btns .tl-btn { white-space: nowrap; }
.tl-me-f input { font: inherit; font-size: 14px; width: 150px; color: var(--ink); background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; }
#toolsRoot .up { color: var(--good); } #toolsRoot .dn { color: var(--bad); }
#toolsRoot tr.hi td { background: color-mix(in srgb, var(--accent) 6%, transparent); }
.tl-mine { border: 1px dashed var(--line); border-radius: 10px; padding: 8px 10px; margin: 8px 0; font-size: 13px; }
@media (max-width: 760px) {
  .tl-wrap { grid-template-columns: 1fr; }
  .tl-me-f { width: 100%; } .tl-me-f input { flex: 1; width: auto; }
  .tl-nav { position: static; flex-direction: row; overflow-x: auto; scrollbar-width: none; gap: 6px; }
  .tl-nav .g { display: none; }
  .tl-nav button { flex: none; border-color: var(--line); background: var(--card); padding: 6px 10px; }
  .tl-nav button span { display: none; }
  .tl-timer .clock { font-size: 36px; }
}`;

function shell() {
  const root = $('#toolsRoot');
  if (!$('#tlCss')) { const st = document.createElement('style'); st.id = 'tlCss'; st.textContent = CSS; document.head.appendChild(st); }
  if (!root.querySelector('.tl-wrap')) {
    let g0 = '';
    const nav = TOOLS.map((t) => { const h = (t.g !== g0 ? `<div class="g">${t.g}</div>` : '') + `<button data-tl="${t.id}">${t.name}<span>${t.sub}</span></button>`; g0 = t.g; return h; }).join('');
    root.innerHTML = `<div class="tl-me card" id="tlMe"></div><div class="tl-wrap"><nav class="tl-nav" aria-label="도구">${nav}</nav><div class="tl-main card" id="tlMain"></div></div>`;
    root.querySelector('.tl-nav').onclick = (e) => { const b = e.target.closest('[data-tl]'); if (b) { T.tab = b.dataset.tl; LS.set('toolsTab', T.tab); draw(); } };
  }
  meBar();
}
function draw() {
  for (const b of $$('.tl-nav [data-tl]')) b.classList.toggle('on', b.dataset.tl === T.tab);
  const el = $('#tlMain');
  stopTicker();
  el.onclick = el.oninput = el.onchange = null;
  const fn = { price: drawPrice, dmset: drawDmset, payback: drawPayback, starforce: drawStarforce, cube: drawCube, ability: drawAbility, hexa: drawHexa,
    levelup: drawLevelup, symbol: drawSymbol, hyper: drawHyper, hist: drawHist, buylog: drawBuylog, hunt: drawHunt, boss: drawBoss }[T.tab];
  try { fn(el); } catch (e) { el.innerHTML = `<b class="err">문제가 생겼어요: ${esc(e.message)}</b>`; console.error(e); }
}
let ticker = null;
const stopTicker = () => { clearInterval(ticker); ticker = null; };

// ======================================================================
// 1. 장비 시세 그래프
// ======================================================================
const PR = Object.assign({ name: '', days: 30, grade: '', lines: '', smin: '', smax: '' }, LS.get('toolsPrice', {}));
const LINE_OPTS = [['', '드메 상관없이'], ['2,0', '드드'], ['1,1', '드메'], ['0,2', '메메'], ['1,0', '드 1줄'], ['0,1', '메 1줄'], ['0,0', '드메 없음']];
async function drawPrice(el) {
  el.innerHTML = `<h2>장비 시세 그래프</h2>
    <p class="note">사이트 수집기가 모은 경매장 판매완료 거래로 날짜별 가격을 보여줘요. 선은 그날 중앙값, 옅은 띠는 가운데 50% 거래 가격대예요. 템마다 수집 주기가 달라 날짜가 띄엄띄엄일 수 있어요.</p>
    <div class="tl-form">
      <label style="grid-column: span 2">아이템<input id="prName" list="prNames" placeholder="이름 검색 (예: 하프 이어링)" value="${esc(PR.name)}"><datalist id="prNames"></datalist></label>
      <label>기간<select id="prDays">${[[7, '7일'], [30, '30일'], [90, '90일'], [365, '전체']].map(([v, t]) => `<option value="${v}" ${PR.days == v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>잠재 등급<select id="prGrade">${[['', '전체'], ['4', '레전드리'], ['3', '유니크'], ['2', '에픽'], ['1', '레어'], ['0', '없음']].map(([v, t]) => `<option value="${v}" ${PR.grade === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>드롭·메획 줄<select id="prLines">${LINE_OPTS.map(([v, t]) => `<option value="${v}" ${PR.lines === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>스타포스 최소<input id="prSmin" type="number" min="0" max="30" value="${esc(PR.smin)}" placeholder="0"></label>
      <label>스타포스 최대<input id="prSmax" type="number" min="0" max="30" value="${esc(PR.smax)}" placeholder="30"></label>
    </div>
    <div class="tl-btns"><button class="tl-btn pri" id="prGo">보기</button><button class="tl-btn" id="prFav">☆ 즐겨찾기에 추가</button></div>
    <div class="tl-chips" id="prFavs"></div>
    ${(() => { const m = me(); if (!m) return ''; const names = [...new Set([...(m.hunt ? m.hunt.items : []), ...(m.C.items || []).filter((x) => SLOTS[x.part] != null)].map((x) => x.name))].slice(0, 14);
      return names.length ? `<div class="tl-chips"><span class="small muted" style="align-self:center">${fromMe} 내 장신구</span>${names.map((n) => `<button data-mine="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''; })()}
    <div id="prOut"></div>`;
  favChips();
  rpc('equip_names', { p_group: group(), p_days: 365 }).then((rows) => {
    $('#prNames').innerHTML = (rows || []).map((r) => `<option value="${esc(r.name)}">${esc(r.cat || '')} · ${n0(r.n)}건</option>`).join('');
  }).catch(() => {});
  const read = () => Object.assign(PR, { name: $('#prName').value.trim(), days: Number($('#prDays').value), grade: $('#prGrade').value, lines: $('#prLines').value, smin: $('#prSmin').value, smax: $('#prSmax').value });
  $('#prGo').onclick = () => { read(); LS.set('toolsPrice', PR); loadPrice(); };
  $('#prName').onkeydown = (e) => { if (e.key === 'Enter') $('#prGo').click(); };
  el.onclick = (e) => { const b = e.target.closest('[data-mine]'); if (b) { $('#prName').value = b.dataset.mine; $('#prGo').click(); } };
  $('#prFav').onclick = () => {
    read(); if (!PR.name) return toast('아이템을 먼저 고르세요');
    const favs = LS.get('toolsPriceFav', []), key = JSON.stringify(PR);
    if (!favs.some((f) => JSON.stringify(f) === key)) favs.push({ ...PR });
    LS.set('toolsPriceFav', favs.slice(-20)); favChips(); toast('즐겨찾기에 넣었어요');
  };
  if (PR.name) loadPrice();
}
function favLabel(f) {
  const ln = LINE_OPTS.find(([v]) => v === f.lines);
  return [f.name, f.lines ? ln && ln[1] : '', f.grade ? { 4: '레전', 3: '유니크', 2: '에픽', 1: '레어', 0: '잠재 없음' }[f.grade] : '', f.smin || f.smax ? `${f.smin || 0}~${f.smax || 30}성` : ''].filter(Boolean).join(' · ');
}
function favChips() {
  const box = $('#prFavs'); if (!box) return;
  const favs = LS.get('toolsPriceFav', []);
  box.innerHTML = favs.map((f, i) => `<button data-fav="${i}">${esc(favLabel(f))}<span class="tl-x" data-favx="${i}" title="빼기">×</span></button>`).join('');
  box.onclick = (e) => {
    const x = e.target.closest('[data-favx]');
    if (x) { favs.splice(Number(x.dataset.favx), 1); LS.set('toolsPriceFav', favs); favChips(); return; }
    const b = e.target.closest('[data-fav]'); if (!b) return;
    Object.assign(PR, favs[Number(b.dataset.fav)]); LS.set('toolsPrice', PR); drawPrice($('#tlMain'));
  };
}
async function loadPrice() {
  const out = $('#prOut'); if (!PR.name) { out.innerHTML = ''; return; }
  out.innerHTML = '<p class="muted">불러오는 중…</p>';
  const [d, m] = PR.lines ? PR.lines.split(',').map(Number) : [null, null];
  try {
    const rows = await rpc('equip_price_daily', {
      p_name: PR.name, p_group: group(), p_days: PR.days, p_smin: PR.smin === '' ? null : Number(PR.smin), p_smax: PR.smax === '' ? null : Number(PR.smax),
      p_grade: PR.grade === '' ? null : Number(PR.grade), p_d: d, p_m: m,
    }, 5 * 60e3);
    if (!rows || !rows.length) { out.innerHTML = `<p class="muted">이 조건으로 모인 거래가 없어요. 이름이 정확한지, 조건을 너무 좁게 잡지 않았는지 확인해 보세요.</p>`; return; }
    const pts = rows.map((r) => ({ day: r.day, n: Number(r.n), med: Number(r.med), p25: Number(r.p25), p75: Number(r.p75), mn: Number(r.mn) }));
    const tot = pts.reduce((a, p) => a + p.n, 0), last = pts[pts.length - 1], first = pts[0];
    const chg = pts.length > 1 ? last.med / first.med - 1 : null;
    out.innerHTML = `<div class="kpis" style="margin-top:12px">
        <div class="kpi"><div class="k">최근 거래일(${last.day.slice(5)}) 중앙값</div><div class="v">${mesoC(last.med)}</div></div>
        <div class="kpi"><div class="k">최근 거래일 최저</div><div class="v">${mesoC(last.mn)}</div></div>
        <div class="kpi"><div class="k">기간 변화 (${first.day.slice(5)} 대비)</div><div class="v">${chg == null ? '-' : (chg >= 0 ? '▲' : '▼') + pct(Math.abs(chg))}</div></div>
        <div class="kpi"><div class="k">거래 수</div><div class="v">${n0(tot)}건 · ${pts.length}일</div></div>
      </div>
      <div class="chartwrap" id="prChart"></div>
      <details style="margin-top:8px"><summary class="small muted">날짜별 표</summary><div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>날짜</th><th class="n">거래</th><th class="n">최저</th><th class="n">하위 25%</th><th class="n">중앙값</th><th class="n">상위 25%</th></tr></thead>
      <tbody>${pts.slice().reverse().map((p) => `<tr><td>${p.day}</td><td class="n">${p.n}</td><td class="n">${mesoC(p.mn)}</td><td class="n">${mesoC(p.p25)}</td><td class="n"><b>${mesoC(p.med)}</b></td><td class="n">${mesoC(p.p75)}</td></tr>`).join('')}</tbody></table></div></details>`;
    priceChart($('#prChart'), pts);
  } catch (e) { out.innerHTML = `<b class="err">못 불러왔어요: ${esc(e.message)}</b>`; }
}
function priceChart(box, pts) {
  const W = Math.max(320, box.clientWidth || 640), H = 220, L = 64, R = 14, Tp = 10, B = 24;
  const ts = pts.map((p) => Date.parse(p.day + 'T00:00:00+09:00'));
  const t0 = ts[0], t1 = ts[ts.length - 1];
  const vals = pts.flatMap((p) => [p.p25, p.p75, p.med]);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < hi * 0.04) { lo -= hi * 0.03; hi += hi * 0.03; }
  const yt = M.niceTicks(lo, hi);
  const x = (t) => L + (W - L - R) * (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0));
  const y = (v) => Tp + (H - Tp - B) * (1 - (v - yt.lo) / (yt.hi - yt.lo));
  const svg = [];
  for (const v of yt.ticks) svg.push(`<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--sub)">${mesoC(v)}</text>`);
  const step = Math.max(1, Math.ceil(pts.length / 7));
  pts.forEach((p, i) => { if (i % step === 0 || i === pts.length - 1) svg.push(`<text x="${x(ts[i]).toFixed(1)}" y="${H - 6}" text-anchor="${pts.length === 1 ? 'middle' : i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}" font-size="11" fill="var(--sub)">${p.day.slice(5).replace('-', '/')}</text>`); });
  if (pts.length > 1) {
    const band = pts.map((p, i) => `${x(ts[i]).toFixed(1)},${y(p.p75).toFixed(1)}`).concat(pts.slice().reverse().map((p, k) => `${x(ts[pts.length - 1 - k]).toFixed(1)},${y(p.p25).toFixed(1)}`));
    svg.push(`<polygon points="${band.join(' ')}" fill="var(--s2)" opacity=".15"/>`);
    svg.push(`<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(ts[i]).toFixed(1)},${y(p.med).toFixed(1)}`).join('')}" fill="none" stroke="var(--s2)" stroke-width="2" stroke-linejoin="round"/>`);
  }
  const maxN = Math.max(...pts.map((p) => p.n));
  pts.forEach((p, i) => svg.push(`<circle cx="${x(ts[i]).toFixed(1)}" cy="${y(p.med).toFixed(1)}" r="${(3 + 4 * Math.sqrt(p.n / maxN)).toFixed(1)}" fill="var(--s2)" stroke="var(--card)" stroke-width="2"/>`));
  svg.push(`<line class="xh" y1="${Tp}" y2="${H - B}" stroke="var(--sub)" stroke-dasharray="3 3" visibility="hidden"/><rect class="hit" x="${L - 6}" y="${Tp}" width="${W - L - R + 12}" height="${H - Tp - B}" fill="transparent"/>`);
  box.innerHTML = `<div class="chart-top"><span class="lg"><i style="background:var(--s2)"></i>그날 중앙값 (점 크기 = 거래 수)</span><span class="lg"><i style="background:var(--s2);opacity:.3;height:8px"></i>가운데 50%</span></div>
    <svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="시세 그래프">${svg.join('')}</svg><div class="chart-tip" hidden></div>`;
  const s = box.querySelector('svg'), tip = box.querySelector('.chart-tip'), xh = s.querySelector('.xh');
  s.querySelector('.hit').onmousemove = (e) => {
    const r = s.getBoundingClientRect(), mx = (e.clientX - r.left) * (W / r.width);
    let k = 0; ts.forEach((t, i) => { if (Math.abs(x(t) - mx) < Math.abs(x(ts[k]) - mx)) k = i; });
    const p = pts[k];
    xh.setAttribute('x1', x(ts[k])); xh.setAttribute('x2', x(ts[k])); xh.setAttribute('visibility', 'visible');
    tip.hidden = false;
    tip.innerHTML = `<b>${p.day}</b> · ${p.n}건<div class="r"><i style="background:var(--s2)"></i>중앙값<b>${meso(p.med)}</b></div><div class="r">가운데 50%<b>${mesoC(p.p25)} ~ ${mesoC(p.p75)}</b></div><div class="r">최저<b>${meso(p.mn)}</b></div>`;
    const px = x(ts[k]) / W * r.width;
    tip.style.left = Math.min(px + 12, r.width - tip.offsetWidth - 4) + 'px'; tip.style.top = '30px';
  };
  s.querySelector('.hit').onmouseleave = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); };
}

// ======================================================================
// 2. 풀드메 최저가
// ======================================================================
const DS = Object.assign({ needD: 10, needM: 5, key: 'med', minN: 3, scope: 'all', days: 30, owned: [], excl: [] }, LS.get('toolsDm', {}));
function dmSolve(rows, o) {
  const slots = { ...SLOTS };
  let nd = o.needD, nm = o.needM;
  for (const w of o.owned) { if (slots[w.part] > 0) slots[w.part]--; nd -= w.d; nm -= w.m; }
  nd = Math.max(0, nd); nm = Math.max(0, nm);
  const ownedNames = new Set(o.owned.map((w) => w.name).filter(Boolean));
  const CD = nd, CM = nm;
  const byCat = {};
  for (const r of rows) {
    if (r.n < o.minN || o.excl.includes(r.name) || ownedNames.has(r.name)) continue;
    if (o.scope === 'mugyo' && !RESELL.has(TRADE[r.name])) continue;
    if (o.scope === 'free' && TRADE[r.name] !== '무교') continue;
    if (!slots[r.cat]) continue;
    (byCat[r.cat] = byCat[r.cat] || []).push({ p: Number(o.key === 'p25' ? r.p25 : r.med), name: r.name, cat: r.cat, d: r.d, m: r.m, n: Number(r.n), med: Number(r.med) });
  }
  const add = (a, b) => [Math.min(CD, a[0] + b[0]), Math.min(CM, a[1] + b[1])];
  const K = 5;
  const keep = (map) => { for (const s in map) { const seen = new Set(); map[s] = map[s].sort((a, b) => a.c - b.c).filter((x) => { const k = x.it.map((i) => i.name + i.d + i.m).sort().join('|'); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, K); } return map; };
  let Tb = { '0,0': [{ c: 0, it: [] }] };
  for (const cat of Object.keys(slots)) {
    const k = slots[cat]; if (!k) continue;
    const best = {};
    for (const op of (byCat[cat] || []).sort((a, b) => a.p - b.p)) { const kk = op.d + ',' + op.m; best[kk] = best[kk] || []; if (best[kk].length < (k > 1 ? 6 : 3)) best[kk].push(op); }
    const ops = Object.values(best).flat();
    // 이 부위에서 0~k개 고르는 조합
    const gt = { '0,0': [{ c: 0, it: [] }] };
    const rec = (start, picked) => {
      if (picked.length) {
        const st = [Math.min(CD, picked.reduce((a, x) => a + x.d, 0)), Math.min(CM, picked.reduce((a, x) => a + x.m, 0))].join(',');
        (gt[st] = gt[st] || []).push({ c: picked.reduce((a, x) => a + x.p, 0), it: picked.slice() });
      }
      if (picked.length >= k) return;
      for (let i = start; i < ops.length; i++) {
        const x = ops[i];
        if (picked.some((y) => y.name === x.name)) continue;
        if (GROUP[x.name] && picked.some((y) => GROUP[y.name] === GROUP[x.name])) continue;
        picked.push(x); rec(i + 1, picked); picked.pop();
      }
    };
    rec(0, []); keep(gt);
    const nt = {};
    for (const sa in Tb) for (const sb in gt) {
      const s = add(sa.split(',').map(Number), sb.split(',').map(Number)).join(',');
      for (const a of Tb[sa]) for (const b of gt[sb]) (nt[s] = nt[s] || []).push({ c: a.c + b.c, it: a.it.concat(b.it) });
    }
    Tb = keep(nt);
  }
  return { res: Tb[CD + ',' + CM] || [], nd, nm, slots };
}
async function drawDmset(el) {
  el.innerHTML = `<h2>풀드메 최저가 계산기</h2>
    <p class="note">최근 거래된 레전드리 장신구 판매완료 가격으로, 목표 드롭·메획 줄 수를 가장 싸게 채우는 조합을 찾아요. 드롭 200% · 메획 100%는 잠재 10줄 · 5줄이에요. 반지·펜던트는 같은 템을 두 번 못 끼고, 가디언 엔젤 링과 여명의 가디언 엔젤 링도 같이 못 낀다고 계산해요.</p>
    <div class="tl-form">
      <label>목표 드롭 줄<input id="dsD" type="number" min="0" max="15" value="${DS.needD}"></label>
      <label>목표 메획 줄<input id="dsM" type="number" min="0" max="10" value="${DS.needM}"></label>
      <label>가격 기준<select id="dsKey"><option value="med" ${DS.key === 'med' ? 'selected' : ''}>중앙값</option><option value="p25" ${DS.key === 'p25' ? 'selected' : ''}>싸게 산 쪽 (하위 25%)</option></select></label>
      <label>최소 거래 수<select id="dsMin">${[1, 2, 3, 5].map((v) => `<option ${DS.minN == v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>기간<select id="dsDays">${[[14, '14일'], [30, '30일'], [60, '60일']].map(([v, t]) => `<option value="${v}" ${DS.days == v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>범위<select id="dsScope"><option value="all" ${DS.scope === 'all' ? 'selected' : ''}>전체 (가위 횟수 제한 템 포함)</option><option value="mugyo" ${DS.scope === 'mugyo' ? 'selected' : ''}>무교 위주 (계속 되팔 수 있는 템만)</option></select></label>
    </div>
    ${(() => { const m = me(); return m && m.hunt ? `<div class="tl-mine">${fromMe} <b>${esc(m.name)}</b> ${esc(m.hunt.label)}: 장비 드롭 ${m.hunt.d}줄(${m.hunt.d * 20}%) · 메획 ${m.hunt.m}줄(${m.hunt.m * 20}%)${m.ab && (m.ab.d || m.ab.m) ? ` · 어빌(${esc(m.ab.label)}) 드롭 ${m.ab.d}% · 메획 ${m.ab.m}%` : ''} · 정보창 드롭 ${m.drop}% · 메획 ${m.meso}%
      <div class="small muted">드롭 200%·메획 100%를 장비 잠재로만 채우는 기준이에요. 어빌·유니온 등으로 채운 만큼 목표 줄을 줄이면 돼요.</div></div>` : ''; })()}
    <h3 style="font-size:14px;margin:14px 0 4px">이미 가진 템 <span class="muted small">(그 칸은 빼고 남은 줄만 계산)</span></h3>
    <div id="dsOwned"></div>
    <div class="tl-btns"><button class="tl-btn sm" id="dsAddOwn">+ 가진 템 추가</button>${me() ? '<button class="tl-btn sm" id="dsFromMe">내 캐릭터 장비에서 가져오기</button>' : ''}<button class="tl-btn sm" id="dsFromLog">구매 기록에서 불러오기</button></div>
    <div id="dsExcl"></div>
    <div class="tl-btns"><button class="tl-btn pri" id="dsGo">계산</button></div>
    <div id="dsOut"></div>`;
  const ownedHtml = () => DS.owned.map((w, i) => `<div class="tl-form" style="margin:4px 0;grid-template-columns: 110px 1fr 80px 80px 30px" data-ow="${i}">
      <select data-k="part">${SLOT_ORDER.map((p) => `<option ${w.part === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
      <input data-k="name" placeholder="템 이름 (선택)" value="${esc(w.name || '')}">
      <select data-k="d">${[0, 1, 2, 3].map((v) => `<option value="${v}" ${w.d == v ? 'selected' : ''}>드롭 ${v}</option>`).join('')}</select>
      <select data-k="m">${[0, 1, 2, 3].map((v) => `<option value="${v}" ${w.m == v ? 'selected' : ''}>메획 ${v}</option>`).join('')}</select>
      <button class="tl-x" data-owx="${i}" title="빼기">×</button></div>`).join('') || '<p class="muted small">없음</p>';
  const refresh = () => {
    $('#dsOwned').innerHTML = ownedHtml();
    $('#dsExcl').innerHTML = DS.excl.length ? `<div class="small muted">뺀 템: ${DS.excl.map((n, i) => `<span class="tl-tag t-d">${esc(n)} <button class="tl-x" data-exx="${i}">×</button></span>`).join(' ')}</div>` : '';
  };
  refresh();
  el.oninput = el.onchange = (e) => {
    const row = e.target.closest('[data-ow]');
    if (row && e.target.dataset.k) { const w = DS.owned[Number(row.dataset.ow)]; const k = e.target.dataset.k; w[k] = k === 'd' || k === 'm' ? Number(e.target.value) : e.target.value; LS.set('toolsDm', DS); }
  };
  el.onclick = (e) => {
    const x = e.target.closest('[data-owx]'); if (x) { DS.owned.splice(Number(x.dataset.owx), 1); LS.set('toolsDm', DS); refresh(); return; }
    const ex = e.target.closest('[data-exx]'); if (ex) { DS.excl.splice(Number(ex.dataset.exx), 1); LS.set('toolsDm', DS); refresh(); return; }
    const ban = e.target.closest('[data-ban]'); if (ban) { DS.excl.push(ban.dataset.ban); LS.set('toolsDm', DS); refresh(); run(); }
  };
  $('#dsAddOwn').onclick = () => { DS.owned.push({ part: '반지', name: '', d: 1, m: 0 }); LS.set('toolsDm', DS); refresh(); };
  if ($('#dsFromMe')) $('#dsFromMe').onclick = () => {
    const m = me(); if (!m || !m.hunt || !m.hunt.items.length) return toast('장비에 드롭·메획 잠재가 없어요');
    DS.owned = m.hunt.items.map((x) => ({ part: x.part, name: x.name, d: x.d, m: x.m })); LS.set('toolsDm', DS); refresh();
    toast(`${m.hunt.label}에서 ${m.hunt.items.length}개를 가져왔어요`);
  };
  $('#dsFromLog').onclick = () => {
    const log = LS.get('toolsBuy', []);
    if (!log.length) return toast('구매 기록이 비어 있어요');
    DS.owned = log.map((r) => ({ part: r.part, name: r.name, d: lineCount(r.pot, '아이템 드롭률'), m: lineCount(r.pot, '메소 획득량') }));
    LS.set('toolsDm', DS); refresh(); toast(`구매 기록 ${log.length}개를 불러왔어요`);
  };
  const run = async () => {
    Object.assign(DS, { needD: num($('#dsD').value, 10), needM: num($('#dsM').value, 5), key: $('#dsKey').value, minN: num($('#dsMin').value, 3), days: num($('#dsDays').value, 30), scope: $('#dsScope').value });
    LS.set('toolsDm', DS);
    const out = $('#dsOut'); out.innerHTML = '<p class="muted">계산 중…</p>';
    try {
      const rows = (await rpc('drop_meso_prices', { p_group: group(), p_days: DS.days })).map((r) => ({ ...r, d: Number(r.d), m: Number(r.m) }));
      const t0 = performance.now();
      const { res, nd, nm, slots } = dmSolve(rows, DS);
      const freeSlots = Object.values(slots).reduce((a, b) => a + b, 0);
      if (!nd && !nm) { out.innerHTML = '<div class="tl-res">이미 목표를 다 채웠어요.</div>'; return; }
      if (!res.length) { out.innerHTML = `<div class="tl-res">남은 ${freeSlots}칸으로 드롭 ${nd}줄 · 메획 ${nm}줄을 채우는 조합이 없어요. 최소 거래 수를 낮추거나 범위를 넓혀 보세요.</div>`; return; }
      const ownedCost = 0;
      out.innerHTML = `<p class="small muted" style="margin-top:12px">남은 ${freeSlots}칸에 드롭 ${nd}줄 · 메획 ${nm}줄 · 최근 ${DS.days}일 거래 기준 · 계산 ${Math.round(performance.now() - t0)}ms</p>` +
        res.slice(0, 3).map((r, k) => {
          const it = r.it.slice().sort((a, b) => SLOT_ORDER.indexOf(a.cat) - SLOT_ORDER.indexOf(b.cat) || b.p - a.p);
          return `<div class="tl-res"><h3>${k === 0 ? '가장 싼 조합' : k + 1 + '번째'} · <span class="tl-big">${eok(r.c + ownedCost)}</span> <span class="small muted">${wonTxt(r.c)}</span></h3>
          <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>부위</th><th>템</th><th>잠재</th><th class="n">시세</th><th></th></tr></thead><tbody>
          ${it.map((x) => `<tr><td class="nw">${x.cat}</td><td>${esc(x.name)}${tradeTag(x.name)}</td><td class="nw">${lineTxt(x.d, x.m)}</td><td class="n">${eok(x.p)}<div class="small muted">${x.n}건</div></td><td><button class="tl-x" data-ban="${esc(x.name)}" title="이 템을 빼고 다시 계산">×</button></td></tr>`).join('')}
          </tbody></table></div></div>`;
        }).join('') + `<p class="note">거래 수가 적은 템(1~3건)은 매물이 없거나 값이 튈 수 있어요. 교환 표시: 무교는 가위 없이 되팔기 가능, 실버·플래티넘 가위는 되팔 때 가위가 필요, 가위 5회·10회는 되팔 수 있는 횟수가 정해져 있어요.</p>`;
    } catch (e) { out.innerHTML = `<b class="err">못 불러왔어요: ${esc(e.message)}</b>`; }
  };
  $('#dsGo').onclick = run;
}
const lineCount = (pot, word) => (pot || []).filter((l) => String(l).includes(word)).length;

// ======================================================================
// 3. 드메 본전
// ======================================================================
function mesoCap(lv) {   // 하루 기본 메소 상한 (2024-01-25 패치). 메소 획득량 증가분은 상한에 안 들어감
  lv = Math.floor(lv);
  if (lv < 100) return 2e7;
  if (lv < 200) return 4e7;
  if (lv < 260) return 8e7 + Math.floor((lv - 200) / 5) * 5e6;
  return 1.5e8 + Math.floor((Math.min(lv, 300) - 260) / 5) * 1e7;
}
const PB = Object.assign({ price: 87.3, d: 3, m: 2, lv: 285, base30: 2250, frag30: 7, fragDrop: 119, fragP: '', hours: 2, resell: false, sunk: 10 }, LS.get('toolsPay', {}));
function drawPayback(el) {
  const fp = M.cvFragPrice();
  const hl = huntAvg();
  el.innerHTML = `<h2>드메 본전 계산기</h2>
    <p class="note">드메템으로 늘어나는 메소와 솔 에르다 조각으로, 산 값을 다시 벌려면 몇 시간 사냥해야 하는지 계산해요. 캐릭터는 하루에 주울 수 있는 기본 메소에 한도가 있고(2024년 1월 패치), 메획으로 늘어난 몫은 한도에 안 들어가요.</p>
    <div class="tl-form">
      <label>산 값 (억)<input id="pbPrice" type="number" step="0.1" value="${PB.price}"></label>
      <label>늘어난 드롭 줄<input id="pbD" type="number" min="0" max="12" value="${PB.d}"></label>
      <label>늘어난 메획 줄<input id="pbM" type="number" min="0" max="8" value="${PB.m}"></label>
      <label>캐릭터 레벨<input id="pbLv" type="number" min="1" max="300" value="${PB.lv}"></label>
      <label>30분 기본 메소 (만)<input id="pbBase" type="number" value="${PB.base30}" title="메획 0% 기준으로 30분에 줍는 메소"></label>
      <label>30분 조각 수<input id="pbFrag" type="number" step="0.1" value="${PB.frag30}"></label>
      <label>그때 드롭률 (%)<input id="pbFragDrop" type="number" value="${PB.fragDrop}"></label>
      <label>조각 1개 (만)<input id="pbFragP" type="number" placeholder="${fp ? Math.round(fp.p / 1e4) : '예: 575'}" value="${PB.fragP}"></label>
      <label>하루 사냥 (시간)<input id="pbHours" type="number" step="0.5" min="0" max="24" value="${PB.hours}"></label>
      <label class="chk"><input type="checkbox" id="pbResell" ${PB.resell ? 'checked' : ''}> 나중에 되팔 거예요</label>
      <label>그중 교환 불가 템 값 (억)<input id="pbSunk" type="number" step="0.1" value="${PB.sunk}"></label>
    </div>
    <div class="tl-btns">${me() ? '<button class="tl-btn sm" id="pbFromMe">내 캐릭터 레벨·드메 줄 넣기</button>' : ''}${hl ? `<button class="tl-btn sm" id="pbFromHunt">내 사냥 기록 평균 넣기 (${hl.n}번)</button>` : ''}<button class="tl-btn sm" id="pbFromLog">구매 기록 합계 넣기</button></div>
    ${(() => { const m = me(); return m ? `<p class="small">${fromMe} ${esc(m.name)} Lv.${m.level} · 정보창 드롭 ${m.drop}% · 메획 ${m.meso}%${m.hunt ? ` · ${esc(m.hunt.label)} 장비 드롭 ${m.hunt.d}줄 · 메획 ${m.hunt.m}줄` : ''}</p>` : ''; })()}
    <p class="small muted">기본값: 30분에 9,000마리 잡는 속도에서 메획 20%당 30분 450만 메소, 드롭 119%에서 30분 조각 7개 (커뮤니티 측정). 조각 값을 비우면 ${fp ? `경매장 값 ${n0(Math.round(fp.p / 1e4))}만을 써요` : '경매장 값을 써요'}. 수수료는 설정의 ${M.settings.fee}%를 써요.</p>
    <div id="pbOut"></div>`;
  const calc = () => {
    Object.assign(PB, { price: num($('#pbPrice').value), d: num($('#pbD').value), m: num($('#pbM').value), lv: num($('#pbLv').value, 285), base30: num($('#pbBase').value), frag30: num($('#pbFrag').value), fragDrop: num($('#pbFragDrop').value), fragP: $('#pbFragP').value, hours: num($('#pbHours').value), resell: $('#pbResell').checked, sunk: num($('#pbSunk').value) });
    LS.set('toolsPay', PB);
    const fee = (Number(M.settings.fee) || 0) / 100;
    const fragP = PB.fragP !== '' ? num(PB.fragP) * 1e4 : fp ? fp.p : 0;
    const baseH = PB.base30 * 1e4 * 2, cap = mesoCap(PB.lv);
    const capH = baseH > 0 ? cap / baseH : Infinity;   // 한도까지 걸리는 시간
    const mesoAdd = PB.m * 0.2, dropAdd = PB.d * 0.2;
    const fragPerPct = PB.frag30 * 2 / (1 + PB.fragDrop / 100);   // 드롭 0% 기준 시간당 조각
    const fragH = fragPerPct * dropAdd, fragWonH = fragH * fragP * (1 - fee);
    const mesoH = baseH * mesoAdd;
    const perDay = (h) => Math.min(h, capH) * mesoH + h * fragWonH;
    const cost = PB.price * 1e8;
    const need = PB.resell ? PB.sunk * 1e8 + (cost - PB.sunk * 1e8) * fee : cost;
    const hoursTo = (target) => {   // 하루 PB.hours씩 할 때 며칠, 총 몇 시간
      const day = perDay(PB.hours); if (day <= 0) return null;
      const days = target / day; return { days, hours: days * PB.hours };
    };
    const fast = (target) => { const g = mesoH + fragWonH; return g > 0 ? target / g : null; };   // 한도 신경 안 쓸 때
    const r = hoursTo(need), f = fast(need);
    const m = me(), myFragH = m && m.drop ? fragPerPct * (1 + m.drop / 100) : null;
    $('#pbOut').innerHTML = `<div class="tl-res"><h3>${PB.resell ? '되팔 때 손해만 회수' : '산 값 전부 회수'}: 회수할 금액 ${eok(need)}</h3>
      <div class="kpis">
        <div class="kpi"><div class="k">시간당 더 버는 메소 (한도 전)</div><div class="v">${mesoC(mesoH)}</div></div>
        <div class="kpi"><div class="k">시간당 조각 (판매가)</div><div class="v">${fragH.toFixed(1)}개 · ${fragP ? mesoC(fragWonH) : '조각 값을 넣어 주세요'}</div></div>
        <div class="kpi"><div class="k">하루 기본 메소 한도</div><div class="v">${mesoC(cap)} · ${isFinite(capH) ? capH.toFixed(1) + '시간' : '-'}</div></div>
        <div class="kpi"><div class="k">하루 ${PB.hours}시간이면 하루에</div><div class="v">${mesoC(perDay(PB.hours))}</div></div>
      </div>
      <p>하루 ${PB.hours}시간씩 하면 <b class="tl-big">${r ? Math.ceil(r.days) + '일' : '-'}</b> <span class="muted">(총 ${r ? Math.round(r.hours) : '-'}시간)</span></p>
      ${myFragH ? `<p class="small">${fromMe} 지금 드롭 ${m.drop}%면 시간당 조각 약 ${myFragH.toFixed(1)}개${fragP ? ` (${mesoC(myFragH * fragP * (1 - fee))})` : ''}, 메획 ${m.meso}%면 시간당 메소 약 ${mesoC(baseH * (1 + m.meso / 100))} (기본 메소는 하루 ${mesoC(cap)}까지)</p>` : ''}
      <p class="small muted">하루 메소 한도를 안 넘게 짧게 나눠서 하면 총 ${f ? Math.round(f) + '시간' : '-'}. 한도(${isFinite(capH) ? capH.toFixed(1) : '-'}시간)를 넘기면 그 뒤로는 조각 몫만 남아요.${PB.resell ? ` 되팔 때 손해 = 교환 불가 ${eok(PB.sunk * 1e8)} + 나머지 수수료 ${eok((cost - PB.sunk * 1e8) * fee)}.` : ''}</p></div>`;
  };
  el.oninput = calc; el.onchange = calc;
  el.onclick = (e) => {
    if (e.target.id === 'pbFromMe') {
      const m = me(); if (!m) return;
      $('#pbLv').value = m.level;
      if (m.hunt) { $('#pbD').value = m.hunt.d; $('#pbM').value = m.hunt.m; }
      calc(); toast('캐릭터 레벨과 장비 드롭·메획 줄을 넣었어요 (산 값은 구매 기록에서)');
    }
    if (e.target.id === 'pbFromHunt' && hl) { $('#pbBase').value = Math.round(hl.base30 / 1e4); if (hl.frag30 != null) { $('#pbFrag').value = hl.frag30.toFixed(1); $('#pbFragDrop').value = Math.round(hl.drop); } calc(); toast('사냥 기록 평균을 넣었어요'); }
    if (e.target.id === 'pbFromLog') {
      const log = LS.get('toolsBuy', []); if (!log.length) return toast('구매 기록이 비어 있어요');
      $('#pbPrice').value = (log.reduce((a, r) => a + num(r.price), 0) / 1e8).toFixed(1);
      $('#pbD').value = log.reduce((a, r) => a + lineCount(r.pot, '아이템 드롭률'), 0);
      $('#pbM').value = log.reduce((a, r) => a + lineCount(r.pot, '메소 획득량'), 0);
      $('#pbSunk').value = (log.filter((r) => /불가/.test(r.trade || '')).reduce((a, r) => a + num(r.price), 0) / 1e8).toFixed(1);
      calc(); toast('구매 기록 합계를 넣었어요');
    }
  };
  calc();
}

// ======================================================================
// 4. 어빌리티 기대값
// ======================================================================
// 공식 확률 (명성치 재설정, 레전드리 어빌): 1번째 줄 레전드리, 2·3번째 줄 유니크 15% / 에픽 85%
// 고급 재설정: 2·3번째 줄 레전드리 2% / 유니크 15% / 에픽 83%
// 드롭·메획 등장 가중치: 레전 20/1081, 유니크 20/1065, 에픽 30/1079 (같은 옵션 중복 없음)
const AB_W = { L: [20, 1081], U: [20, 1065], E: [30, 1079] };
const AB_RANK = { L: 3, U: 2, E: 1 };
function abPick(g, taken) {
  const [a, tot] = AB_W[g], opts = ['D', 'M'].filter((o) => !taken.has(o));
  let r = Math.random() * (tot - 2 * a + a * opts.length);
  for (const o of opts) { if (r < a) return o; r -= a; }
  return 'X';
}
function abRoll(lock, cur, adv) {
  const nw = cur.slice(), taken = new Set(lock.map((i) => cur[i][1]));
  for (let i = 0; i < 3; i++) {
    if (lock.includes(i)) continue;
    let g = 'L';
    if (i) { const u = Math.random(); g = adv ? (u < 0.02 ? 'L' : u < 0.17 ? 'U' : 'E') : (u < 0.15 ? 'U' : 'E'); }
    const o = abPick(g, taken); if (o !== 'X') taken.add(o);
    nw[i] = [g, o];
  }
  return nw;
}
function abSim(goal, start, trials) {
  // goal: one | E | U | L   start: none | first
  const need2 = goal === 'one' ? null : goal;
  const adv = goal === 'L';
  const done = (c) => {
    if (!need2) return c[0][1] === 'D' || c[0][1] === 'M';
    for (const [a, b] of [['D', 'M'], ['M', 'D']]) if (c[0][1] === a && c.slice(1).some((x) => x[1] === b && AB_RANK[x[0]] >= AB_RANK[need2])) return true;
    return false;
  };
  const xs = [];
  for (let t = 0; t < trials; t++) {
    let c = start === 'first' ? [['L', 'D'], ['E', 'X'], ['E', 'X']] : [['L', 'X'], ['E', 'X'], ['E', 'X']];
    let f = 0, ms = 0, n = 0;
    while (!done(c) && n < 200000) {
      let lock = [];
      if (c[0][1] === 'D' || c[0][1] === 'M') lock = [0];
      else if (need2 && !adv) for (const i of [1, 2]) if ((c[i][1] === 'D' || c[i][1] === 'M') && AB_RANK[c[i][0]] >= AB_RANK[need2]) { lock = [i]; break; }
      // 첫 줄은 일반 재설정(8,000)으로, 20/20은 첫 줄을 잠근 뒤에만 고급 재설정(30,000 + 600만)
      const useAdv = adv && lock.length > 0;
      f += useAdv ? 30000 : lock.length ? 11000 : 8000; ms += useAdv ? 6e6 : 0; n++;
      c = abRoll(lock, c, useAdv);
    }
    xs.push([f, n, ms]);
  }
  xs.sort((a, b) => a[0] - b[0]);
  const avg = (k) => xs.reduce((a, x) => a + x[k], 0) / xs.length;
  return { fame: avg(0), n: avg(1), meso: avg(2), med: xs[xs.length >> 1][0], p90: xs[Math.floor(xs.length * 0.9)][0] };
}
const AB = Object.assign({ goal: 'U', start: 'none', have: '' }, LS.get('toolsAb', {}));
const AB_G = { 레전드리: 'L', 유니크: 'U', 에픽: 'E', 레어: 'R' };
const abIsDM = (v) => /아이템 드롭률|메소 획득량/.test(String(v || ''));
const abFirstOk = (info) => !!(info && info[0] && info[0].grade === '레전드리' && abIsDM(info[0].value));
function abReached(info) {   // 지금 어빌이 어느 목표까지 됐나: null | one | E | U | L
  if (!abFirstOk(info)) return null;
  const k1 = /드롭/.test(info[0].value) ? '메소 획득량' : '아이템 드롭률';
  const g2 = info.slice(1).filter((x) => String(x.value).includes(k1)).map((x) => AB_RANK[AB_G[x.grade]] || 0).sort((a, b) => b - a)[0] || 0;
  return g2 >= 3 ? 'L' : g2 === 2 ? 'U' : g2 === 1 ? 'E' : 'one';
}
function drawAbility(el) {
  el.innerHTML = `<h2>어빌리티 기대값 (드롭·메획)</h2>
    <p class="note">레전드리 어빌리티에서 드롭과 메획을 같이 맞추는 데 드는 평균 명성치를 시뮬레이션해요. 드롭이나 메획이 먼저 뜬 줄을 잠그고, 나머지 하나를 다른 줄에서 노리는 방식이에요. 수치는 레전드리 18~20, 유니크 13~15, 에픽 8~10 중 무작위라 최댓값까지 노리면 더 들어요.</p>
    <div class="tl-form">
      <label style="grid-column: span 2">목표<select id="abGoal">
        <option value="one" ${AB.goal === 'one' ? 'selected' : ''}>첫 줄 레전드리 드롭 또는 메획 1줄</option>
        <option value="E" ${AB.goal === 'E' ? 'selected' : ''}>레전드리 + 에픽 이상 (예: 드롭 20 / 메획 10)</option>
        <option value="U" ${AB.goal === 'U' ? 'selected' : ''}>레전드리 + 유니크 이상 (예: 드롭 20 / 메획 15)</option>
        <option value="L" ${AB.goal === 'L' ? 'selected' : ''}>레전드리 + 레전드리 (고급 재설정, 20 / 20)</option></select></label>
      <label>시작<select id="abStart"><option value="none" ${AB.start === 'none' ? 'selected' : ''}>처음부터</option><option value="first" ${AB.start === 'first' ? 'selected' : ''}>첫 줄 레전 드롭·메획은 이미 있음</option></select></label>
      <label>지금 명성치 (선택)<input id="abHave" type="number" value="${esc(AB.have)}" placeholder="예: 2000000"></label>
    </div>
    ${(() => {
      const m = me(); if (!m || !m.C.ability) return m ? '<p class="small muted">어빌리티 정보는 위에서 캐릭터를 다시 불러오면 들어가요.</p>' : '';
      const ab = m.C.ability, sets = [['지금', ab.info], ...(ab.presets || []).map((p, i) => [`프리셋 ${i + 1}`, p && p.info])].filter(([, x]) => x && x.length);
      const NAME = { one: '첫 줄 드롭·메획', E: '레전+에픽', U: '레전+유니크', L: '레전+레전' };
      return `<div class="tl-mine">${fromMe} <b>${esc(m.name)}</b> 명성치 ${n0(m.fame)} · ${esc(ab.grade || '')}
        ${sets.map(([t, info]) => { const r = abReached(info); return `<div style="margin-top:4px"><span class="muted">${t}</span> ${info.map((x) => `<span class="tl-tag ${abIsDM(x.value) ? 't-a' : ''}" style="${abIsDM(x.value) ? '' : 'background:var(--soft);color:var(--sub)'}">${esc(x.value)}</span>`).join(' ')}${r ? ` → <b>${NAME[r]} 됨</b>` : ''}</div>`; }).join('')}</div>`;
    })()}
    <div class="tl-btns"><button class="tl-btn pri" id="abGo">계산</button>${me() && me().C.ability ? '<button class="tl-btn sm" id="abMe">내 어빌·명성치 넣기</button>' : ''}</div>
    <div id="abOut"></div>
    <details style="margin-top:12px"><summary class="small muted">쓴 확률과 비용</summary><div class="note">
      레전드리 어빌: 첫 줄 레전드리 100%, 2·3번째 줄 유니크 15% / 에픽 85% (고급 재설정은 레전드리 2% / 유니크 15% / 에픽 83%).<br>
      드롭·메획이 뜰 확률(각각): 레전드리 1.8501%, 유니크 1.8779%, 에픽 2.7804%. 같은 옵션은 두 줄에 동시에 안 떠요.<br>
      명성치 재설정: 잠금 없이 8,000, 1개 잠금 11,000. 고급 재설정: 잠금 없이 명성치 20,000 + 200만 메소, 1개 잠금 30,000 + 600만 메소.<br>출처: 메이플스토리 공식 홈페이지 확률 안내, 나무위키 어빌리티 문서.</div></details>`;
  if ($('#abMe')) $('#abMe').onclick = () => {
    const m = me(); if (!m || !m.C.ability) return;
    $('#abHave').value = m.fame; $('#abStart').value = m.ab && abFirstOk(m.ab.info) ? 'first' : 'none';
    toast(m.ab && abFirstOk(m.ab.info) ? `${m.ab.label} 어빌 첫 줄이 이미 드롭·메획이라 거기서부터 계산해요` : '명성치를 넣었어요');
  };
  $('#abGo').onclick = () => {
    Object.assign(AB, { goal: $('#abGoal').value, start: $('#abStart').value, have: $('#abHave').value }); LS.set('toolsAb', AB);
    const out = $('#abOut'); out.innerHTML = '<p class="muted">시뮬레이션 중…</p>';
    setTimeout(() => {
      const trials = AB.goal === 'L' ? 1500 : 6000;
      const r = abSim(AB.goal, AB.start, trials);
      const have = num(AB.have, 0);
      out.innerHTML = `<div class="tl-res"><h3>평균 <span class="tl-big">${n0(r.fame)}</span> 명성치 <span class="muted small">(${n0(r.n)}회${r.meso ? ' · 메소 ' + mesoC(r.meso) : ''})</span></h3>
        <div class="kpis"><div class="kpi"><div class="k">절반은 이 안에 끝남</div><div class="v">${n0(r.med)}</div></div><div class="kpi"><div class="k">운 나쁜 10%는</div><div class="v">${n0(r.p90)} 넘게</div></div>
        ${have ? `<div class="kpi"><div class="k">지금 명성치 ${n0(have)}로</div><div class="v">${have >= r.p90 ? '거의 확실' : have >= r.fame ? '평균보다 넉넉' : have >= r.med ? '절반 확률로 됨' : '부족할 가능성 높음'}</div>${have < r.fame ? `<div class="small muted">평균까지 ${n0(r.fame - have)} 더</div>` : ''}</div>` : ''}</div>
        <p class="small muted">${n0(trials)}번 시뮬레이션한 결과예요. 수치 범위 안 아무 값이어도 성공으로 쳤어요.</p></div>`;
    }, 20);
  };
}

// ======================================================================
// 5. 드메템 구매 기록
// ======================================================================
const BUY_COLS = ['date', 'part', 'name', 'star', 'pot1', 'pot2', 'pot3', 'add', 'trade', 'price', 'memo'];
function drawBuylog(el) {
  const log = LS.get('toolsBuy', []);
  const tot = log.reduce((a, r) => a + num(r.price), 0);
  const dl = log.reduce((a, r) => a + lineCount(r.pot, '아이템 드롭률'), 0), ml = log.reduce((a, r) => a + lineCount(r.pot, '메소 획득량'), 0);
  el.innerHTML = `<h2>드메템 구매 기록</h2>
    <p class="note">산 드메템과 쓴 돈을 이 브라우저에 저장해요. 다른 기기에서 보려면 CSV로 내보내서 옮기세요. 풀드메 계산기와 본전 계산기에서 이 기록을 불러올 수 있어요.</p>
    <div class="kpis">
      <div class="kpi"><div class="k">쓴 돈</div><div class="v">${eok(tot)}</div></div>
      <div class="kpi"><div class="k">원화</div><div class="v">${wonOf(tot) == null ? '-' : n0(wonOf(tot)) + '원'}</div></div>
      <div class="kpi"><div class="k">드롭</div><div class="v">${dl}줄 · ${dl * 20}% / 200%</div><div class="tl-pbar"><i style="width:${Math.min(100, dl * 10)}%"></i></div></div>
      <div class="kpi"><div class="k">메획</div><div class="v">${ml}줄 · ${ml * 20}% / 100%</div><div class="tl-pbar"><i style="width:${Math.min(100, ml * 20)}%"></i></div></div>
    </div>
    <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>템</th><th>잠재</th><th class="n">값</th><th></th></tr></thead>
      <tbody>${log.map((r, i) => `<tr><td>${esc(r.name)}${tradeTag(r.name)}<div class="small muted">${esc(r.date)} · ${esc(r.part)}${r.star ? ` · ${r.star}성` : ''}${r.memo ? ` · ${esc(r.memo)}` : ''}</div></td>
        <td class="small">${(r.pot || []).filter(Boolean).map(esc).join('<br>')}</td><td class="n">${eok(num(r.price))}${r.mkt ? `<div class="small muted">시세 ${eok(r.mkt)}</div>` : ''}</td>
        <td class="nw"><button class="tl-btn sm" data-bedit="${i}">고치기</button> <button class="tl-x" data-bdel="${i}" title="지우기">×</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">아직 없어요</td></tr>'}</tbody>
      ${log.length ? `<tfoot><tr><td colspan="2">합계 ${log.length}개</td><td class="n">${eok(tot)}</td><td></td></tr></tfoot>` : ''}</table></div>
    ${(() => {
      const m = me(); if (!m || !m.hunt || !m.hunt.items.length) return '';
      const has = (x) => log.some((r) => r.name === x.name && r.part === x.part);
      return `<div class="tl-mine">${fromMe} <b>${esc(m.name)}</b> ${esc(m.hunt.label)}의 드메템 — 기록에 없는 건 눌러서 바로 채우고 값만 넣으세요
        ${m.hunt.items.map((x, i) => `<div style="margin-top:4px">${x.icon ? `<img src="${esc(x.icon)}" alt="" width="20" height="20" style="vertical-align:middle">` : ''} ${esc(x.name)} <span class="muted small">${esc(x.slot)} · ${lineTxt(x.d, x.m)}${x.star ? ` · ${x.star}성` : ''}</span> ${has(x) ? '<span class="tl-tag t-a">기록됨</span>' : `<button class="tl-btn sm" data-bme="${i}">기록에 넣기</button>`}</div>`).join('')}</div>`;
    })()}
    <h3 style="font-size:14px;margin:16px 0 4px" id="bfTitle">추가</h3>
    <div class="tl-form" id="bf">
      <label>구매일<input data-f="date" type="date" value="${today()}"></label>
      <label>부위<select data-f="part">${SLOT_ORDER.map((p) => `<option>${p}</option>`).join('')}</select></label>
      <label style="grid-column: span 2">템 이름<input data-f="name" placeholder="예: 하프 이어링"></label>
      <label>스타포스<input data-f="star" type="number" min="0" max="30" value="0"></label>
      <label>잠재 1<input data-f="pot1" list="potL" placeholder="아이템 드롭률 +20%"></label>
      <label>잠재 2<input data-f="pot2" list="potL" placeholder="메소 획득량 +20%"></label>
      <label>잠재 3<input data-f="pot3" list="potL"></label>
      <label style="grid-column: span 2">에디셔널<input data-f="add" placeholder="예: 에픽 올스탯 +1% / 마력 +8"></label>
      <label>구매가 (메소)<input data-f="price" inputmode="numeric" placeholder="예: 3399999999"></label>
      <label style="grid-column: span 2">메모<input data-f="memo"></label>
    </div><datalist id="potL"><option value="아이템 드롭률 +20%"><option value="메소 획득량 +20%"><option value="STR +9%"><option value="DEX +9%"><option value="INT +9%"><option value="LUK +9%"><option value="올스탯 +6%"></datalist>
    <div class="tl-btns"><button class="tl-btn pri" id="bfSave">저장</button><button class="tl-btn" id="bfMkt">30일 시세 채우기</button><button class="tl-btn" id="bfCsv">CSV로 내보내기</button><label class="tl-btn" style="display:inline-flex;align-items:center">CSV 불러오기<input type="file" id="bfImp" accept=".csv,text/csv" hidden></label></div>`;
  let editing = -1;
  const form = () => Object.fromEntries($$('#bf [data-f]').map((i) => [i.dataset.f, i.value]));
  const fill = (r) => { for (const i of $$('#bf [data-f]')) { const k = i.dataset.f; i.value = k.startsWith('pot') ? ((r.pot || [])[Number(k[3]) - 1] || '') : (r[k] ?? ''); } };
  el.onclick = (e) => {
    const bm = e.target.closest('[data-bme]');
    if (bm) {
      const x = me().hunt.items[Number(bm.dataset.bme)]; editing = -1;
      fill({ date: today(), part: x.part, name: x.name, star: x.star, pot: x.pot.slice(0, 3), add: x.add.join(' / '), price: '', memo: '' });
      $('#bfTitle').textContent = `추가: ${x.name} (구매가를 넣고 저장)`; $('#bf [data-f="price"]').focus(); return;
    }
    const d = e.target.closest('[data-bdel]');
    if (d) { if (!confirm('이 기록을 지울까요?')) return; log.splice(Number(d.dataset.bdel), 1); LS.set('toolsBuy', log); drawBuylog(el); return; }
    const ed = e.target.closest('[data-bedit]');
    if (ed) { editing = Number(ed.dataset.bedit); fill(log[editing]); $('#bfTitle').textContent = '고치기'; $('#bf').scrollIntoView({ block: 'center' }); }
  };
  $('#bfSave').onclick = () => {
    const f = form();
    if (!f.name.trim()) return toast('템 이름을 넣어 주세요');
    const r = { date: f.date, part: f.part, name: f.name.trim(), star: num(f.star), pot: [f.pot1, f.pot2, f.pot3].map((x) => x.trim()), add: f.add.trim(), trade: TRADE[f.name.trim()] || '', price: num(f.price), memo: f.memo.trim() };
    if (editing >= 0) { r.mkt = log[editing].mkt; log[editing] = r; } else log.push(r);
    LS.set('toolsBuy', log); toast('저장했어요'); drawBuylog(el);
  };
  $('#bfMkt').onclick = async () => {
    try {
      const rows = await rpc('drop_meso_prices', { p_group: group(), p_days: 30 });
      let k = 0;
      for (const r of log) {
        const d = lineCount(r.pot, '아이템 드롭률'), m = lineCount(r.pot, '메소 획득량');
        const hit = rows.find((x) => x.name === r.name && Number(x.d) === d && Number(x.m) === m);
        if (hit) { r.mkt = Number(hit.med); k++; }
      }
      LS.set('toolsBuy', log); toast(`${k}개 시세를 채웠어요`); drawBuylog(el);
    } catch (e) { toast('실패: ' + e.message); }
  };
  $('#bfCsv').onclick = () => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['구매일', '부위', '아이템', '스타포스', '잠재 1', '잠재 2', '잠재 3', '에디셔널', '교환', '구매가(메소)', '메모', '30일 시세(메소)'];
    const body = log.map((r) => [r.date, r.part, r.name, r.star, ...(r.pot || ['', '', '']), r.add, r.trade, r.price, r.memo, r.mkt ? Math.round(r.mkt) : ''].map(q).join(','));
    const blob = new Blob(['﻿' + [head.map(q).join(','), ...body].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `드메템_구매기록_${today()}.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  $('#bfImp').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const rows = parseCsv((await f.text()).replace(/^﻿/, '')).slice(1).filter((r) => r.length >= 10 && r[2]);
    if (!rows.length) return toast('읽을 줄이 없어요');
    if (!confirm(`${rows.length}개를 기존 기록 뒤에 붙일까요?`)) return;
    for (const r of rows) log.push({ date: r[0], part: r[1], name: r[2], star: num(r[3]), pot: [r[4], r[5], r[6]], add: r[7], trade: r[8], price: num(r[9]), memo: r[10] || '', mkt: r[11] ? num(r[11]) : undefined });
    LS.set('toolsBuy', log); drawBuylog(el); toast('불러왔어요');
  };
}
function parseCsv(t) {
  const out = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); out.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); out.push(row); }
  return out;
}

// ======================================================================
// 6. 사냥 기록 + 타이머
// ======================================================================
const HT = Object.assign({ len: 30, end: 0, left: 0, n: 0, day: '', sound: true }, LS.get('toolsTimer', {}));
function huntAvg() {
  const log = LS.get('toolsHunt', []).filter((r) => r.min > 0 && r.meso > 0);
  if (!log.length) return null;
  const min = log.reduce((a, r) => a + r.min, 0), ms = log.reduce((a, r) => a + r.meso * 1e4 / (1 + (r.mesoPct || 0) / 100), 0);
  const fr = log.filter((r) => r.frag != null && r.frag !== '');
  const fmin = fr.reduce((a, r) => a + r.min, 0);
  const frag30 = fmin ? fr.reduce((a, r) => a + num(r.frag), 0) / fmin * 30 : null;
  const drop = fmin ? fr.reduce((a, r) => a + num(r.dropPct) * r.min, 0) / fmin : 0;
  return { n: log.length, base30: ms / min * 30, frag30, drop };
}
let audioCtx = null;
function beep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    for (let k = 0; k < 3; k++) {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
      const t = audioCtx.currentTime + k * 0.35; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
      o.start(t); o.stop(t + 0.32);
    }
  } catch {}
}
// 탭을 옮겨도 타이머는 계속 (끝나면 알림)
let bgTimer = null;
function armBg() {
  clearTimeout(bgTimer);
  if (HT.end > Date.now()) bgTimer = setTimeout(timerDone, HT.end - Date.now());
}
function timerDone() {
  if (!HT.end) return;
  HT.end = 0; HT.left = 0; if (HT.day !== today()) { HT.day = today(); HT.n = 0; } HT.n++; LS.set('toolsTimer', HT);
  if (HT.sound) beep();
  toast(`${HT.len}분 끝! 비약을 다시 먹을 시간이에요`);
  try { if (window.Notification && Notification.permission === 'granted') new Notification('MVP작 효율표', { body: `${HT.len}분 사냥이 끝났어요` }); } catch {}
  if (T.tab === 'hunt' && $('#htClock')) drawHunt($('#tlMain'));
}
armBg();
function drawHunt(el) {
  const log = LS.get('toolsHunt', []), avg = huntAvg();
  el.innerHTML = `<h2>사냥 기록 · 타이머</h2>
    <div class="tl-res" style="margin-top:0"><div class="tl-timer">
      <div class="clock" id="htClock">--:--</div>
      <div><div class="tl-chips">${[15, 20, 30, 60, 120].map((m) => `<button data-len="${m}" class="${HT.len === m ? 'on' : ''}">${m}분</button>`).join('')}</div>
        <div class="tl-btns"><button class="tl-btn pri" id="htStart"></button><button class="tl-btn" id="htReset">처음으로</button>
        <label class="chk small" style="display:inline-flex;gap:4px;align-items:center"><input type="checkbox" id="htSound" ${HT.sound ? 'checked' : ''}>소리</label>
        ${window.Notification && Notification.permission === 'default' ? '<button class="tl-btn sm" id="htNoti">끝나면 알림 받기</button>' : ''}</div>
        <div class="small muted">오늘 끝낸 횟수 ${HT.day === today() ? HT.n : 0}번 · 다른 탭으로 가도 계속 돌아가요</div></div></div></div>
    <h3 style="font-size:14px;margin:16px 0 4px">사냥 기록 추가</h3>
    <div class="tl-form" id="hf">
      <label>날짜<input data-f="date" type="date" value="${today()}"></label>
      <label style="grid-column: span 2">사냥터<input data-f="map" placeholder="예: 탈라하트 …" value="${esc(LS.get('toolsHuntMap', ''))}"></label>
      <label>사냥 시간 (분)<input data-f="min" type="number" value="${HT.len}"></label>
      <label>번 메소 (만)<input data-f="meso" type="number" placeholder="예: 3200"></label>
      <label><span>그때 메획 (%) ${me() ? fromMe : ''}</span><input data-f="mesoPct" type="number" placeholder="예: 40" value="${me() ? me().meso : ''}"></label>
      <label>솔 에르다 조각 (개)<input data-f="frag" type="number" placeholder="예: 7"></label>
      <label><span>그때 드롭률 (%) ${me() ? fromMe : ''}</span><input data-f="dropPct" type="number" placeholder="예: 119" value="${me() ? me().drop : ''}"></label>
      <label><span>레벨 ${me() ? fromMe : ''}</span><input data-f="lv" type="number" min="1" max="300" value="${me() ? me().level : ''}"></label>
      <label>오른 경험치 (%)<input data-f="expPct" type="number" step="0.001" placeholder="예: 1.25"></label>
    </div>
    <div class="tl-btns"><button class="tl-btn pri" id="hfSave">기록</button></div>
    ${avg ? `<div class="kpis"><div class="kpi"><div class="k">30분 기본 메소 (메획 0% 환산)</div><div class="v">${mesoC(avg.base30)}</div></div>
      <div class="kpi"><div class="k">30분 조각</div><div class="v">${avg.frag30 == null ? '-' : avg.frag30.toFixed(1) + '개'}</div></div>
      ${huntExp() ? `<div class="kpi"><div class="k">30분 경험치</div><div class="v">${bigN(huntExp().e30)}</div></div>` : ''}
      <div class="kpi"><div class="k">기록</div><div class="v">${avg.n}번</div></div></div>` : ''}
    <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>날짜</th><th>사냥터</th><th class="n">분</th><th class="n">메소</th><th class="n">메획</th><th class="n">조각</th><th class="n">드롭률</th><th class="n">경험치</th><th></th></tr></thead>
    <tbody>${log.slice().reverse().map((r, k) => { const i = log.length - 1 - k; return `<tr><td>${esc(r.date)}</td><td>${esc(r.map || '')}</td><td class="n">${r.min}</td><td class="n">${mesoC(r.meso * 1e4)}</td><td class="n">${r.mesoPct || 0}%</td><td class="n">${r.frag ?? '-'}</td><td class="n">${r.dropPct ?? '-'}%</td><td class="n">${r.expPct ? `${r.expPct}%<div class="small muted">Lv.${r.lv}</div>` : '-'}</td><td><button class="tl-x" data-hdel="${i}">×</button></td></tr>`; }).join('') || '<tr><td colspan="9" class="muted">아직 없어요</td></tr>'}</tbody></table></div>
    <p class="note">기록이 쌓이면 드메 본전 계산기(메소·조각)와 레벨업 계산기(경험치)에서 "사냥 기록 평균 넣기"로 쓸 수 있어요. 메획·드롭률·레벨은 불러온 캐릭터 값이 미리 들어가요(정보창 기준, 사냥 때 버프가 다르면 고치세요).</p>`;
  const clock = $('#htClock'), btn = $('#htStart');
  const fmt = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const tick = () => {
    const run = HT.end > Date.now(), left = run ? HT.end - Date.now() : (HT.left || HT.len * 60e3);
    clock.textContent = fmt(left); clock.classList.toggle('done', run && left < 60e3);
    btn.textContent = run ? '멈춤' : HT.left ? '이어서' : '시작';
    document.title = run ? `${fmt(left)} · MVP작` : 'MVP작 효율표';
  };
  tick(); stopTicker(); ticker = setInterval(tick, 500);
  el.onclick = (e) => {
    const lb = e.target.closest('[data-len]');
    if (lb) { HT.len = Number(lb.dataset.len); HT.end = 0; HT.left = 0; LS.set('toolsTimer', HT); armBg(); drawHunt(el); return; }
    if (e.target.id === 'htStart') {
      if (HT.end > Date.now()) { HT.left = HT.end - Date.now(); HT.end = 0; }
      else { HT.end = Date.now() + (HT.left || HT.len * 60e3); HT.left = 0; try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); } catch {} }
      LS.set('toolsTimer', HT); armBg(); tick(); return;
    }
    if (e.target.id === 'htReset') { HT.end = 0; HT.left = 0; LS.set('toolsTimer', HT); armBg(); tick(); return; }
    if (e.target.id === 'htNoti') { Notification.requestPermission().then(() => drawHunt(el)); return; }
    const d = e.target.closest('[data-hdel]'); if (d) { log.splice(Number(d.dataset.hdel), 1); LS.set('toolsHunt', log); drawHunt(el); }
  };
  $('#htSound').onchange = (e) => { HT.sound = e.target.checked; LS.set('toolsTimer', HT); };
  $('#hfSave').onclick = () => {
    const f = Object.fromEntries($$('#hf [data-f]').map((i) => [i.dataset.f, i.value]));
    if (!num(f.min) || (!num(f.meso) && !num(f.expPct))) return toast('사냥 시간과 번 메소(또는 경험치)를 넣어 주세요');
    log.push({ date: f.date, map: f.map.trim(), min: num(f.min), meso: num(f.meso), mesoPct: num(f.mesoPct), frag: f.frag === '' ? null : num(f.frag), dropPct: f.dropPct === '' ? null : num(f.dropPct), lv: num(f.lv) || null, expPct: f.expPct === '' ? null : num(f.expPct) });
    LS.set('toolsHunt', log); LS.set('toolsHuntMap', f.map.trim()); toast('기록했어요'); drawHunt(el);
  };
}

// ======================================================================
// 7. 보스 체크리스트 + 결정석 수익
// ======================================================================
// 결정석 1인 판매가 (2026-09-17 조정 기준). ?가 붙은 건 조정값을 확인 못한 값 — 직접 고칠 수 있어요
const BOSS = [
  ['검은 마법사', '익스트림', 5.68e9, 'M', 1], ['검은 마법사', '하드', 4.65e8, 'M'],
  ['카링', '익스트림', 5.67e9, 'W', 1], ['카링', '하드', 1.56e9, 'W'], ['카링', '노멀', 5.76e8, 'W'], ['카링', '이지', 3.2e8, 'W'],
  ['유피테르', '하드', 4.845e9, 'W'], ['유피테르', '노멀', 1.56e9, 'W'],
  ['최초의 대적자', '익스트림', 4.96e9, 'W', 1], ['최초의 대적자', '하드', 1.39e9, 'W'], ['최초의 대적자', '노멀', 5.32e8, 'W'], ['최초의 대적자', '이지', 2.61e8, 'W'],
  ['감시자 칼로스', '익스트림', 4.32e9, 'W', 1], ['감시자 칼로스', '카오스', 1.23e9, 'W'], ['감시자 칼로스', '노멀', 4.79e8, 'W'], ['감시자 칼로스', '이지', 2.38e8, 'W'],
  ['발드릭스', '하드', 3.078e9, 'W'], ['발드릭스', '노멀', 1.32e9, 'W'],
  ['벨로나', '하드', 2.95e9, 'W'], ['벨로나', '노멀', 8.24e8, 'W'], ['벨로나', '이지', 3.96e8, 'W'],
  ['찬란한 흉성', '하드', 2.678e9, 'W'], ['찬란한 흉성', '노멀', 5.93e8, 'W'],
  ['림보', '하드', 2.385e9, 'W'], ['림보', '노멀', 9.95e8, 'W'],
  ['선택받은 세렌', '익스트림', 1.84e9, 'W'], ['선택받은 세렌', '하드', 3.02e8, 'W'], ['선택받은 세렌', '노멀', 1.67e8, 'W'],
  ['스우', '익스트림', 5.45e8, 'W'], ['스우', '하드', 4.89e7, 'W'], ['스우', '노멀', 8.35e6, 'W'],
  ['진 힐라', '하드', 1e8, 'W'], ['진 힐라', '노멀', 6.76e7, 'W'],
  ['듄켈', '하드', 8.96e7, 'W'], ['듄켈', '노멀', 2.37e7, 'W'],
  ['윌', '하드', 7.32e7, 'W'], ['윌', '노멀', 2.05e7, 'W'], ['윌', '이지', 1.61e7, 'W'],
  ['가디언 엔젤 슬라임', '카오스', 7.13e7, 'W'], ['가디언 엔젤 슬라임', '노멀', 1.27e7, 'W'],
  ['더스크', '카오스', 6.63e7, 'W'], ['더스크', '노멀', 2.2e7, 'W'],
  ['루시드', '하드', 5.97e7, 'W'], ['루시드', '노멀', 1.78e7, 'W'], ['루시드', '이지', 1.49e7, 'W'],
  ['데미안', '하드', 4.64e7, 'W'], ['데미안', '노멀', 8.75e6, 'W'],
  ['파풀라투스', '카오스', 6.55e6, 'W'], ['벨룸', '카오스', 4.64e6, 'W'], ['매그너스', '하드', 4.28e6, 'W'], ['피에르', '카오스', 4.08e6, 'W'],
  ['블러디퀸', '카오스', 4.07e6, 'W'], ['반반', '카오스', 4.07e6, 'W'], ['자쿰', '카오스', 4.04e6, 'W'], ['혼테일', '카오스', 7.7e5, 'W', 1],
].map(([b, d, p, cyc, unsure]) => ({ id: b + '|' + d, b, d, p, cyc, unsure: !!unsure }));
const BOSS_ID = Object.fromEntries(BOSS.map((x) => [x.id, x]));
function weekKey(t = Date.now()) {   // 목요일 0시(한국) 초기화
  const k = new Date(t + KST); const dow = k.getUTCDay();   // 0=일 … 4=목
  const back = (dow - 4 + 7) % 7;
  const th = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - back);
  return new Date(th).toISOString().slice(0, 10);
}
const monthKey = (t = Date.now()) => new Date(t + KST).toISOString().slice(0, 7);
function nextReset(cyc) {
  const now = Date.now(), k = new Date(now + KST);
  if (cyc === 'M') return Date.UTC(k.getUTCFullYear(), k.getUTCMonth() + 1, 1) - KST;
  const back = (k.getUTCDay() - 4 + 7) % 7;
  return Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - back + 7) - KST;
}
const left = (t) => { const s = Math.max(0, (t - Date.now()) / 1000); const d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); return d ? `${d}일 ${h}시간` : `${h}시간 ${m}분`; };
function bossState() {
  const st = Object.assign({ chars: [], price: {} }, LS.get('toolsBoss', {}));
  for (const c of st.chars) { c.bosses = c.bosses || {}; c.done = c.done || {}; }
  return st;
}
const bossPrice = (st, id) => st.price[id] != null ? Number(st.price[id]) : BOSS_ID[id] ? BOSS_ID[id].p : 0;
function charIncome(st, c) {   // 이번 주 주간 결정석: 비싼 12개까지, 월간은 따로
  const wk = weekKey(), mk = monthKey();
  const sel = Object.entries(c.bosses).map(([id, party]) => ({ id, party: Math.max(1, Number(party) || 1), b: BOSS_ID[id] || { cyc: 'W', b: id.split('|')[0], d: id.split('|')[1] } }));
  const val = (x) => bossPrice(st, x.id) / x.party;
  const weekly = sel.filter((x) => x.b.cyc !== 'M').sort((a, b) => val(b) - val(a));
  const top = weekly.slice(0, 12), monthly = sel.filter((x) => x.b.cyc === 'M');
  const isDone = (x) => x.b.cyc === 'M' ? c.done[x.id] === mk : c.done[x.id] === wk;
  return {
    plan: top.reduce((a, x) => a + val(x), 0), got: top.filter(isDone).reduce((a, x) => a + val(x), 0),
    planM: monthly.reduce((a, x) => a + val(x), 0), gotM: monthly.filter(isDone).reduce((a, x) => a + val(x), 0),
    over: weekly.length > 12 ? weekly.length - 12 : 0, cnt: top.length, doneCnt: top.filter(isDone).length, isDone, val, sel, top: new Set(top.map((x) => x.id)),
  };
}
function drawBoss(el) {
  const st = bossState(), save = () => LS.set('toolsBoss', st);
  const wk = weekKey(), mk = monthKey();
  const incs = st.chars.map((c) => charIncome(st, c));
  const sumW = incs.reduce((a, x) => a + x.plan, 0), gotW = incs.reduce((a, x) => a + x.got, 0), sumM = incs.reduce((a, x) => a + x.planM, 0);
  el.innerHTML = `<h2>보스 체크리스트 · 결정석 수익</h2>
    <p class="note">캐릭터마다 잡는 보스와 파티 인원을 고르면, 이번 주 체크와 결정석 수익을 보여줘요. 주간 보스는 목요일 0시, 검은 마법사는 매달 1일 0시에 체크가 자동으로 풀려요. 결정석은 캐릭터당 주 12개까지라 비싼 12개만 더해요. 메이플 ID당 주 90개 제한도 있어요(2026년 11월 업데이트).</p>
    <div class="kpis">
      <div class="kpi"><div class="k">이번 주 예상 (주간)</div><div class="v">${mesoC(sumW)}</div><div class="small muted">${wonTxt(sumW)}</div></div>
      <div class="kpi"><div class="k">이번 주 잡은 만큼</div><div class="v">${mesoC(gotW)}</div><div class="tl-pbar"><i style="width:${sumW ? Math.round(gotW / sumW * 100) : 0}%"></i></div></div>
      <div class="kpi"><div class="k">한 달 예상 (주간×4.35 + 월간)</div><div class="v">${mesoC(sumW * 4.35 + sumM)}</div></div>
      <div class="kpi"><div class="k">주간 초기화까지</div><div class="v">${left(nextReset('W'))}</div></div>
    </div>
    <div class="tl-btns"><input id="bcName" placeholder="캐릭터 이름" value="${me() && !st.chars.some((c) => c.name === me().name) ? esc(me().name) : ''}" style="font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)"><button class="tl-btn pri" id="bcAdd">캐릭터 추가</button></div>
    <div id="bcList">${st.chars.map((c, ci) => {
      const inc = incs[ci];
      const rows = inc.sel.sort((a, b) => inc.val(b) - inc.val(a)).map((x) => `<tr class="${inc.top.has(x.id) || x.b.cyc === 'M' ? '' : 'off'}">
          <td class="c"><input type="checkbox" data-done="${ci}|${esc(x.id)}" ${inc.isDone(x) ? 'checked' : ''}></td>
          <td>${esc(x.b.b)} <span class="muted small">${esc(x.b.d)}${x.b.cyc === 'M' ? ' · 월간' : ''}</span>${inc.top.has(x.id) || x.b.cyc === 'M' ? '' : ' <span class="small muted">(12개 밖)</span>'}</td>
          <td><select data-party="${ci}|${esc(x.id)}">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${Number(c.bosses[x.id]) === n ? 'selected' : ''}>${n}인</option>`).join('')}</select></td>
          <td class="r">${mesoC(inc.val(x))}</td><td><button class="tl-x" data-unsel="${ci}|${esc(x.id)}">×</button></td></tr>`).join('');
      return `<div class="tl-res"><h3>${esc(c.name)} <span class="small muted">${inc.doneCnt}/${inc.cnt} · ${mesoC(inc.got)} / ${mesoC(inc.plan)}${inc.planM ? ` · 월간 ${mesoC(inc.planM)}` : ''}</span>
        <span style="float:right"><button class="tl-btn sm" data-clear="${ci}">이번 주 체크 풀기</button> <button class="tl-x" data-cdel="${ci}" title="캐릭터 지우기">×</button></span></h3>
        <div class="tl-scroll"><table class="tl-boss"><thead><tr><th>잡음</th><th>보스</th><th>파티</th><th class="r">내 몫</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="muted">아래에서 보스를 고르세요</td></tr>'}</tbody></table></div>
        <div class="tl-btns"><select data-addb="${ci}" style="font:inherit;padding:5px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)"><option value="">+ 보스 추가</option>${BOSS.filter((b) => c.bosses[b.id] == null).map((b) => `<option value="${esc(b.id)}">${esc(b.b)} ${esc(b.d)} · ${mesoC(bossPrice(st, b.id))}</option>`).join('')}</select></div></div>`;
    }).join('') || '<p class="muted">캐릭터를 추가하세요</p>'}</div>
    <details style="margin-top:12px"><summary class="small muted">결정석 가격 고치기 (기본값: 2026-09-17 조정 기준)</summary>
      <p class="note">카링·최초의 대적자·감시자 칼로스 익스트림, 혼테일 카오스, 검은 마법사 익스트림은 9월 조정값을 확인 못해 이전 값이에요. 겨울 업데이트 신규 보스는 아직 없어요. 인게임 가격과 다르면 여기서 고치세요.</p>
      <div class="tl-scroll"><table class="tl-boss"><tbody>${BOSS.map((b) => `<tr><td>${esc(b.b)} ${esc(b.d)}${b.unsure ? ' <span class="tl-tag t-c">확인 필요</span>' : ''}</td><td><input data-bp="${esc(b.id)}" type="number" value="${bossPrice(st, b.id)}" style="width:140px;font:inherit;padding:3px 6px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink)"></td><td class="small muted">${mesoC(bossPrice(st, b.id))}</td></tr>`).join('')}</tbody></table></div>
      <div class="tl-btns"><button class="tl-btn sm" id="bpReset">기본값으로</button></div></details>`;
  el.onclick = (e) => {
    const t = e.target;
    if (t.id === 'bcAdd') { const n = $('#bcName').value.trim(); if (!n) return toast('이름을 넣어 주세요'); st.chars.push({ name: n, bosses: {}, done: {} }); save(); drawBoss(el); return; }
    if (t.id === 'bpReset') { st.price = {}; save(); drawBoss(el); return; }
    if (t.dataset.cdel != null) { if (!confirm('이 캐릭터를 지울까요?')) return; st.chars.splice(Number(t.dataset.cdel), 1); save(); drawBoss(el); return; }
    if (t.dataset.clear != null) { st.chars[Number(t.dataset.clear)].done = {}; save(); drawBoss(el); return; }
    const u = t.closest('[data-unsel]'); if (u) { const [ci, id] = splitId(u.dataset.unsel); delete st.chars[ci].bosses[id]; save(); drawBoss(el); }
  };
  el.onchange = (e) => {
    const t = e.target;
    if (t.dataset.done) { const [ci, id] = splitId(t.dataset.done); const c = st.chars[ci]; const b = BOSS_ID[id]; if (t.checked) c.done[id] = b && b.cyc === 'M' ? mk : wk; else delete c.done[id]; save(); drawBoss(el); return; }
    if (t.dataset.party) { const [ci, id] = splitId(t.dataset.party); st.chars[ci].bosses[id] = Number(t.value); save(); drawBoss(el); return; }
    if (t.dataset.addb != null && t.value) { st.chars[Number(t.dataset.addb)].bosses[t.value] = 1; save(); drawBoss(el); return; }
    if (t.dataset.bp) { const v = num(t.value); if (v >= 0) { st.price[t.dataset.bp] = v; save(); } }
  };
  el.oninput = null;
  stopTicker(); ticker = setInterval(() => { if (weekKey() !== wk || monthKey() !== mk) drawBoss(el); }, 60e3);
}
const splitId = (s) => { const i = s.indexOf('|'); return [Number(s.slice(0, i)), s.slice(i + 1)]; };

// ======================================================================
// 스타포스 기대값
// ======================================================================
const SFT = Object.assign({ lv: 200, from: 17, to: 22, sale: false, e100: false, down: false, one: false, mvp: 0, pc: false, guard: false, restore: 'keep', rsale: false, spare: '' }, LS.get('toolsSf', {}));
function gaussMulti(A0, bs) {   // 연립방정식 (부분 피벗), 오른쪽 여러 개 한꺼번에
  const n = A0.length, A = A0.map((r) => Float64Array.from(r)), B = bs.map((b) => Float64Array.from(b));
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (p !== c) { [A[c], A[p]] = [A[p], A[c]]; for (const b of B) [b[c], b[p]] = [b[p], b[c]]; }
    const d = A[c][c]; if (!d) continue;
    for (let r = 0; r < n; r++) {
      if (r === c || !A[r][c]) continue;
      const f = A[r][c] / d; for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]; for (const b of B) b[r] -= f * b[c];
    }
  }
  return B.map((b) => Array.from(b, (v, i) => v / A[i][i]));
}
const sfOptsT = () => ({ L: SFT.lv, catch: true, dest: false, restore: SFT.restore, rsale: SFT.rsale, guard: SFT.guard, pc: SFT.pc, sale: SFT.sale, down: SFT.down, e100: SFT.e100, one: SFT.one, mvp: Number(SFT.mvp) || 0 });
function sfChain(o, to) {   // 성급마다 성공·파괴 확률, 1회 비용, 파괴되면 돌아가는 성급과 복구 비용
  const S = M.sf, st = [];
  for (let s = 0; s < to; s++) {
    const { ps, pd, guard } = S.sfOdds(s, o), t = Math.min(s, 22), keep = o.restore === 'keep' && t > 12;
    st.push({ s, ps, pd, guard, next: o.one && s <= 10 ? s + 2 : s + 1, cost: S.sfCost(s, o, guard), dst: keep ? t : 12,
      rMeso: pd && keep ? S.restoreMeso(o.L, t, o) : 0, rItems: pd ? (keep ? S.restoreItems(t) : 1) : 0 });
  }
  return st;
}
function sfSolve(o, from, to) {   // 정확한 평균: 성급마다 "여기서 목표까지 평균"을 식으로 세워서 한 번에 풂 (파괴 뒤 되돌아가는 것까지)
  if (from >= to) return { meso: 0, destroys: 0, spares: 0, tries: 0 };
  const ch = sfChain(o, to), n = to, A = Array.from({ length: n }, () => new Float64Array(n));
  const bm = new Float64Array(n), bd = new Float64Array(n), bs = new Float64Array(n), bt = new Float64Array(n);
  for (const x of ch) {
    A[x.s][x.s] += x.ps + x.pd;
    if (x.next < n) A[x.s][x.next] -= x.ps;
    if (x.pd) A[x.s][x.dst] -= x.pd;
    bm[x.s] = x.cost + x.pd * x.rMeso; bd[x.s] = x.pd; bs[x.s] = x.pd * x.rItems; bt[x.s] = 1;
  }
  const [m, d, sp, t] = gaussMulti(A, [bm, bd, bs, bt]);
  return { meso: m[from], destroys: d[from], spares: sp[from], tries: t[from] };
}
function sfMC(o, from, to, spare, runs) {   // 같은 시드로 여러 번 돌려 분포 (매번 같은 결과)
  const ch = sfChain(o, to); let seed = 20261214;
  const rand = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const tot = new Float64Array(runs); let zero = 0;
  for (let r = 0; r < runs; r++) {
    let s = from, m = 0, d = 0, sp = 0;
    while (s < to) { const x = ch[s]; m += x.cost; const u = rand(); if (u < x.ps) s = x.next; else if (u < x.ps + x.pd) { d++; m += x.rMeso; sp += x.rItems; s = x.dst; } }
    tot[r] = m + sp * spare; if (!d) zero++;
  }
  const a = Array.from(tot).sort((x, y) => x - y), q = (p) => a[Math.min(runs - 1, Math.floor(p * runs))];
  return { runs, p10: q(0.1), p50: q(0.5), p90: q(0.9), p99: q(0.99), noBoom: zero / runs };
}
const SF_NO = new Set(['엠블렘', '보조무기', '포켓 아이템', '뱃지', '훈장']);
const SEED_RE = /리스트레인트|웨폰퍼프|리스크테이커|크라이시스|컨티뉴어스|레벨퍼프|얼티메이덤|듀라빌리티|링 오브 썸|실버블로섬|골든 클로버 링/;
function sfItems(C) {   // 내 장비(지금 + 프리셋)에서 스타포스 되는 것
  const seen = new Set(), out = [];
  for (const list of [C.items || [], ...(C.presets || [])]) for (const x of list || []) {
    const lv = Number((x.base || {}).base_equipment_level) || 0;
    if (!lv || SF_NO.has(x.part) || SEED_RE.test(x.name)) continue;
    const k = x.slot + '|' + x.name + '|' + x.star; if (seen.has(k)) continue; seen.add(k);
    out.push({ slot: x.slot, part: x.part, name: x.name, star: x.star || 0, lv });
  }
  return out;
}
const SF_EV = { none: {}, shine: { sale: true, e100: true, down: true }, sale: { sale: true }, e100: { e100: true } };
function drawStarforce(el) {
  const m = me(), items = m ? sfItems(m.C) : [];
  el.innerHTML = `<h2>스타포스 기대값</h2>
    <p class="note">2025년 3월 개편 확률에 2026년 3월 스타캐치 폐지(성공 확률 +5% 기본 적용)를 반영했어요. 평균은 성급마다 식을 세워 정확히 풀고, 보통값·운 나쁜 경우는 같은 조건으로 수천 번 돌려서 구해요. 파괴되면 흔적 복구(그 성급, 23성 이상은 22성) 또는 12성 복구 중에 고를 수 있어요.</p>
    ${items.length ? `<div class="tl-form"><label style="grid-column: 1 / -1"><span>내 장비에서 고르기 ${fromMe}</span><select id="sfPick"><option value="">직접 입력</option>${items.map((x, i) => `<option value="${i}">${esc(x.slot)} · ${esc(x.name)} · ${x.star}성 · ${x.lv}제</option>`).join('')}</select></label></div>` : ''}
    <div class="tl-form">
      <label>장비 레벨<input id="sfLv" type="number" min="0" max="300" list="sfLvs" value="${SFT.lv}"><datalist id="sfLvs">${[130, 140, 150, 160, 200, 250].map((v) => `<option value="${v}">`).join('')}</datalist></label>
      <label>지금 성<input id="sfFrom" type="number" min="0" max="29" value="${SFT.from}"></label>
      <label>목표 성<input id="sfTo" type="number" min="1" max="30" value="${SFT.to}"></label>
      <label style="grid-column: span 2">파괴되면<select id="sfRestore"><option value="keep" ${SFT.restore === 'keep' ? 'selected' : ''}>그 성급으로 복구 (메소 + 같은 장비)</option><option value="12" ${SFT.restore === '12' ? 'selected' : ''}>12성으로 복구 (같은 장비 1개)</option></select></label>
      <label>같은 장비 1개 값 (억)<input id="sfSpare" type="number" step="0.1" min="0" value="${esc(SFT.spare)}" placeholder="0"></label>
      <label>MVP 할인<select id="sfMvp">${[[0, '없음'], [0.03, '실버 3%'], [0.05, '골드 5%'], [0.1, '다이아·레드 10%']].map(([v, t]) => `<option value="${v}" ${Number(SFT.mvp) === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    </div>
    <div class="tl-chips" id="sfEv"><span class="small muted" style="align-self:center">이벤트 빠르게</span>${[['none', '없음'], ['shine', '샤이닝 스타포스'], ['sale', '30% 할인만'], ['e100', '5·10·15성 100%만']].map(([k, t]) => `<button data-ev="${k}">${t}</button>`).join('')}</div>
    <div class="tl-form">
      ${[['sale', '30% 할인'], ['e100', '5·10·15성 100%'], ['down', '21성 이하 파괴 30% 감소'], ['one', '10성 이하 1+1'], ['pc', 'PC방 5% (16성까지)'], ['guard', '파괴 방지 15~17성 (+200%)'], ['rsale', '흔적 복구 비용 20% 할인']].map(([k, t]) => `<label class="chk"><input type="checkbox" data-sf="${k}" ${SFT[k] ? 'checked' : ''}> ${t}</label>`).join('')}
    </div>
    <div id="sfOut"></div>`;
  let mcT = null;
  const calc = () => {
    const S = M.sf;
    SFT.lv = Math.max(0, Math.min(300, num($('#sfLv').value, 200)));
    const max = S.sfMax(SFT.lv);
    SFT.from = Math.max(0, Math.min(max - 1, Math.floor(num($('#sfFrom').value, 0))));
    SFT.to = Math.max(SFT.from + 1, Math.min(max, Math.floor(num($('#sfTo').value, SFT.from + 1))));
    SFT.restore = $('#sfRestore').value; SFT.spare = $('#sfSpare').value; SFT.mvp = Number($('#sfMvp').value) || 0;
    for (const c of $$('[data-sf]')) SFT[c.dataset.sf] = c.checked;
    LS.set('toolsSf', SFT);
    const o = sfOptsT(), spare = num(SFT.spare) * 1e8, from = SFT.from, to = SFT.to;
    const r = sfSolve(o, from, to), total = r.meso + r.spares * spare;
    const ch = sfChain(o, to);
    const rows = [];
    for (let s = from; s < to; s++) {
      const x = ch[s], step = sfSolve(o, s, s + 1), cum = sfSolve(o, from, s + 1);
      rows.push(`<tr><td class="nw">${s}→${s + 1}${x.guard ? ' <span class="tl-tag t-a">방지</span>' : ''}</td><td class="n">${mesoC(x.cost)}</td><td class="n">${pct(x.ps, x.ps >= 0.995 ? 0 : 2)}</td><td class="n">${x.pd ? pct(x.pd, 2) : '-'}</td>
        <td class="n">${mesoC(step.meso + step.spares * spare)}${step.destroys > 0.005 ? `<div class="small muted">파괴 ${step.destroys.toFixed(2)}번</div>` : ''}</td><td class="n"><b>${mesoC(cum.meso + cum.spares * spare)}</b></td></tr>`);
    }
    $('#sfOut').innerHTML = `<p class="small muted" style="margin-top:10px">${SFT.lv}제는 최대 ${max}성이에요.${SFT.restore === 'keep' && to > 15 ? ' 흔적 복구는 15~18성 같은 장비 1개, 19·20성 2개, 21성 3개, 22성 이상 4개가 들어요.' : ''}</p>
      <div class="tl-res"><h3>${from}성 → ${to}성 평균 <span class="tl-big">${mesoC(total)}</span> <span class="small muted">${wonTxt(total)}</span></h3>
      <div class="kpis">
        <div class="kpi"><div class="k">메소 (강화 + 복구)</div><div class="v">${mesoC(r.meso)}</div></div>
        <div class="kpi"><div class="k">평균 파괴</div><div class="v">${r.destroys.toFixed(2)}번</div></div>
        <div class="kpi"><div class="k">복구에 쓰는 같은 장비</div><div class="v">${r.spares.toFixed(2)}개${spare ? ` · ${mesoC(r.spares * spare)}` : ''}</div></div>
        <div class="kpi"><div class="k">평균 누르는 횟수</div><div class="v">${n0(r.tries)}번</div></div>
      </div><div id="sfDist" class="small muted">분포 계산 중…</div></div>
      <div class="tl-scroll" style="margin-top:10px"><table class="tl-tbl"><thead><tr><th>단계</th><th class="n">1회 비용</th><th class="n">성공</th><th class="n">파괴</th><th class="n">이 단계 평균</th><th class="n">누적 평균</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      <p class="note">이 단계 평균은 그 성에서 한 단계 올리는 데 드는 평균이에요(파괴 뒤 다시 올라오는 비용 포함). 12성 복구를 고르면 파괴 뒤 12성부터 다시 올라오는 비용이 들어가서 단계 평균을 더해도 누적과 달라요.</p>`;
    clearTimeout(mcT);
    mcT = setTimeout(() => {
      const box = $('#sfDist'); if (!box) return;
      const runs = Math.min(4000, Math.floor(4e6 / Math.max(1, r.tries)));
      if (runs < 300) { box.textContent = '경우의 수가 너무 커서(평균 수십만 번 이상 눌러야 함) 분포는 생략했어요. 평균만 보세요.'; return; }
      const d = sfMC(o, from, to, spare, runs);
      box.innerHTML = `<div class="kpis" style="margin-top:8px">
        <div class="kpi"><div class="k">운 좋은 10%</div><div class="v">${mesoC(d.p10)} 이하</div></div>
        <div class="kpi"><div class="k">보통 (절반은 이 안에)</div><div class="v">${mesoC(d.p50)}</div></div>
        <div class="kpi"><div class="k">운 나쁜 10%</div><div class="v">${mesoC(d.p90)} 넘게</div></div>
        <div class="kpi"><div class="k">운 아주 나쁜 1%</div><div class="v">${mesoC(d.p99)} 넘게</div></div>
        <div class="kpi"><div class="k">한 번도 안 터질 확률</div><div class="v">${pct(d.noBoom)}</div></div></div>
        <span class="small muted">${n0(d.runs)}번 돌린 결과 · 같은 장비 값 포함</span>`;
    }, 200);
  };
  el.oninput = el.onchange = (e) => {
    if (e.target.id === 'sfPick') {
      const x = items[Number(e.target.value)]; if (!x) return;
      $('#sfLv').value = x.lv; $('#sfFrom').value = x.star;
      const max = M.sf.sfMax(x.lv); $('#sfTo').value = Math.min(max, x.star < 22 ? 22 : x.star + 1);
    }
    calc();
  };
  el.onclick = (e) => {
    const b = e.target.closest('[data-ev]'); if (!b) return;
    const ev = SF_EV[b.dataset.ev];
    for (const k of ['sale', 'e100', 'down']) { const c = $(`[data-sf="${k}"]`); if (c) c.checked = !!ev[k]; }
    calc();
  };
  calc();
}

// ======================================================================
// 큐브(잠재능력 재설정) 기대값
// ======================================================================
const PART_CODE = { 무기: 1, 엠블렘: 2, 보조무기: 3, 모자: 6, 상의: 7, 한벌옷: 8, 하의: 9, 신발: 10, 장갑: 11, 망토: 12, 벨트: 13, 어깨장식: 14, 얼굴장식: 15, 눈장식: 16, 귀고리: 17, 반지: 18, 펜던트: 19, '기계 심장': 20 };
const GRADE_NO = { 레어: 1, 에픽: 2, 유니크: 3, 레전드리: 4 };
const CB = Object.assign({ pot: 'pot', part: 19, lv: 200, grade: 4, fam: '', sum: 0, pick: '' }, LS.get('toolsCube', {}));
const CUBE_D = { data: null, busy: false };
function cubeLoad() {
  if (CUBE_D.data || CUBE_D.busy || M.DEMO) return;
  CUBE_D.busy = true;
  M.api.select('toy_data', 'select=key,data&key=in.(addi,black)').then((rows) => {
    CUBE_D.data = {}; for (const r of rows || []) CUBE_D.data[r.key] = r.data;
  }).catch(() => { CUBE_D.data = {}; }).finally(() => { CUBE_D.busy = false; if (T.tab === 'cube') draw(); });
}
const geoQ = (p, q) => (p >= 1 ? 1 : Math.max(1, Math.ceil(Math.log(1 - q) / Math.log(1 - p))));   // 확률 p로 q만큼 끝나는 횟수
function famList(D, part, lv) {   // 레전드리에서 나오는 옵션 종류 (수치가 있는 것만)
  const K = M.cube, t = K.cubeTbl(D, part, lv, 4), u = K.cubeTbl(D, part, lv, 3); if (!t) return [];
  const map = new Map();
  for (const [tb, k] of [[t, 'L'], [u || [], 'U']]) for (const [ni] of tb) { const nm = D.names[ni], f = K.famOf(nm), v = K.numOf(nm); if (!v) continue; const x = map.get(f) || { f, L: 0, U: 0 }; x[k] = Math.max(x[k], v); map.set(f, x); }
  return [...map.values()].filter((x) => x.L > 0).sort((a, b) => a.f.localeCompare(b.f, 'ko'));
}
function cubeItems(C) {
  const seen = new Set(), out = [];
  for (const list of [C.items || [], ...(C.presets || [])]) for (const x of list || []) {
    const code = PART_CODE[x.part], lv = Number((x.base || {}).base_equipment_level) || 0;
    if (!code || !lv) continue;
    const k = x.slot + '|' + x.name + '|' + (x.pot || []).join('/'); if (seen.has(k)) continue; seen.add(k);
    out.push({ slot: x.slot, name: x.name, part: code, lv, potG: GRADE_NO[x.potG] || 0, addG: GRADE_NO[x.addG] || 0, pot: x.pot || [], add: x.add || [] });
  }
  return out;
}
function drawCube(el) {
  cubeLoad();
  const m = me(), items = m ? cubeItems(m.C) : [], K = M.cube;
  const D = CUBE_D.data && CUBE_D.data[CB.pot === 'pot' ? 'black' : 'addi'];
  el.innerHTML = `<h2>큐브 기대값</h2>
    <p class="note">메소로 하는 잠재능력·에디셔널 잠재능력 재설정 확률표(공식 확률)로, 원하는 옵션이 나올 확률과 평균 몇 번·몇 메소가 드는지 계산해요. 등급 올리기는 천장(정해진 횟수 안에 반드시 오름)까지 반영해요.</p>
    ${items.length ? `<div class="tl-form"><label style="grid-column: 1 / -1"><span>내 장비에서 고르기 ${fromMe}</span><select id="cbPick"><option value="">직접 입력</option>${items.map((x, i) => `<option value="${i}" ${CB.pick === x.slot + '|' + x.name ? 'selected' : ''}>${esc(x.slot)} · ${esc(x.name)} · ${x.lv}제</option>`).join('')}</select></label></div>` : ''}
    <div class="tl-form">
      <label>종류<select id="cbPot"><option value="pot" ${CB.pot === 'pot' ? 'selected' : ''}>잠재능력</option><option value="addi" ${CB.pot === 'addi' ? 'selected' : ''}>에디셔널</option></select></label>
      <label>부위<select id="cbPart">${Object.entries(PART_CODE).map(([n, c]) => `<option value="${c}" ${Number(CB.part) === c ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>장비 레벨<input id="cbLv" type="number" min="0" max="300" value="${CB.lv}"></label>
      <label>지금 등급<select id="cbGrade">${[1, 2, 3, 4].map((g) => `<option value="${g}" ${Number(CB.grade) === g ? 'selected' : ''}>${K.CUBE_GRADE[g]}</option>`).join('')}</select></label>
    </div>
    <div id="cbNow"></div><div id="cbGoal"></div><div id="cbOut"></div>`;
  if (!D) { $('#cbOut').innerHTML = `<p class="muted">${M.DEMO ? '데모 모드에서는 확률표를 못 불러와요' : '확률표 불러오는 중…'}</p>`; }
  const calc = () => {
    Object.assign(CB, { pot: $('#cbPot').value, part: Number($('#cbPart').value), lv: num($('#cbLv').value, 200), grade: Number($('#cbGrade').value) });
    const g = $('#cbFam'), s = $('#cbSum'); if (g) CB.fam = g.value; if (s) CB.sum = num(s.value);
    LS.set('toolsCube', CB);
    const Dd = CUBE_D.data && CUBE_D.data[CB.pot === 'pot' ? 'black' : 'addi']; if (!Dd) return;
    const isPot = CB.pot === 'pot', lk = K.lvKey(CB.lv);
    // 등급 올리기 (천장 포함 평균): 레어→에픽→유니크→레전드리
    let upMeso = 0, upN = 0; const ups = [];
    for (let gr = CB.grade; gr < 4; gr++) {
      const p = Dd.up[gr - 1] / 100, c = Dd.ceil[gr - 1], e = (1 - Math.pow(1 - p, c)) / p, ms = e * K.cubeMeso(isPot, CB.lv, gr);
      upN += e; upMeso += ms; ups.push(`${K.CUBE_GRADE[gr]}→${K.CUBE_GRADE[gr + 1]} ${pct(p, 2)} · 천장 ${c}번 · 평균 ${e.toFixed(1)}번 · ${mesoC(ms)}`);
    }
    const fams = famList(Dd, CB.part, lk);
    if (!$('#cbFam') || $('#cbFam').dataset.k !== CB.part + '|' + lk + '|' + CB.pot) {
      if (!fams.some((f) => f.f === CB.fam)) { CB.fam = (fams.find((f) => /보스 몬스터 데미지|STR|아이템 드롭률/.test(f.f)) || fams[0] || {}).f || ''; CB.sum = 0; }
      $('#cbGoal').innerHTML = `<div class="tl-form"><label style="grid-column: span 2">원하는 옵션 (레전드리, 3줄 합)<select id="cbFam" data-k="${CB.part}|${lk}|${CB.pot}">${fams.map((f) => `<option ${f.f === CB.fam ? 'selected' : ''}>${esc(f.f)}</option>`).join('')}</select></label>
        <label>합쳐서 이상<input id="cbSum" type="number" min="0" step="1" value="${CB.sum || ''}" placeholder="예: 30"></label></div><div class="tl-chips" id="cbQuick"></div>`;
    }
    const fam = fams.find((f) => f.f === CB.fam);
    if (fam && !(CB.sum > 0)) { CB.sum = Math.round(fam.L * 100) / 100; $('#cbSum').value = CB.sum; }
    if (fam) {   // 레전·유니크 줄 조합
      const L = fam.L, U = fam.U || 0, r2 = (v) => Math.round(v * 100) / 100;
      const combos = [['레전 1줄', L], ...(U ? [['레전+유니크', L + U], ['레전+유니크 2줄', L + 2 * U]] : []), ['레전 2줄', 2 * L], ...(U ? [['레전 2줄+유니크', 2 * L + U]] : []), ['레전 3줄', 3 * L]];
      $('#cbQuick').innerHTML = '<span class="small muted" style="align-self:center">빠르게</span>' + combos.map(([t, v]) => `<button data-sum="${r2(v)}">${t} (${r2(v)})</button>`).join('');
    }
    const p = fam && CB.sum > 0 ? K.cubeGoalChance(Dd, CB.part, lk, { mode: 'sum', fam: CB.fam, sum: CB.sum }) : null;
    const leg = K.cubeMeso(isPot, CB.lv, 4);
    $('#cbOut').innerHTML = `${CB.grade < 4 ? `<div class="tl-res"><h3>레전드리까지 평균 <span class="tl-big">${mesoC(upMeso)}</span> <span class="small muted">${upN.toFixed(0)}번 · ${wonTxt(upMeso)}</span></h3><div class="small">${ups.join('<br>')}</div></div>` : ''}
      <div class="tl-res"><h3>${fam && CB.sum > 0 ? `${esc(CB.fam.replace('#', CB.sum))} 이상` : '옵션과 목표 수치를 고르세요'}</h3>
      ${p == null ? '' : p <= 0 ? '<p>이 부위·레벨에서는 나올 수 없는 목표예요.</p>' : `<div class="kpis">
        <div class="kpi"><div class="k">1번에 나올 확률</div><div class="v">${p >= 0.0001 ? pct(p, 3) : (p * 100).toExponential(2) + '%'}</div></div>
        <div class="kpi"><div class="k">평균</div><div class="v">${n0(1 / p)}번 · ${mesoC(leg / p)}</div><div class="small muted">1번 ${mesoC(leg)} · ${wonTxt(leg / p)}</div></div>
        <div class="kpi"><div class="k">절반은 이 안에</div><div class="v">${n0(geoQ(p, 0.5))}번 · ${mesoC(geoQ(p, 0.5) * leg)}</div></div>
        <div class="kpi"><div class="k">90%는 이 안에</div><div class="v">${n0(geoQ(p, 0.9))}번 · ${mesoC(geoQ(p, 0.9) * leg)}</div></div></div>
        ${CB.grade < 4 ? `<p class="small muted">등급 올리기까지 더하면 평균 ${mesoC(upMeso + leg / p)}</p>` : ''}`}
      <p class="note">2·3번째 줄은 ${isPot ? '20% · 5%' : '일정 확률'}로만 레전드리 옵션이 나오고 나머지는 유니크 옵션이에요. 같은 옵션 개수 제한(쓸만한 스킬 등)은 무시해요.</p></div>`;
  };
  const showNow = () => {
    const x = items.find((i) => i.slot + '|' + i.name === CB.pick);
    $('#cbNow').innerHTML = x ? `<div class="small" style="margin:4px 0 8px"><b>${esc(x.name)}</b> 지금 잠재: ${x.pot.map(esc).join(' / ') || '없음'}<br><span class="muted">에디: ${x.add.map(esc).join(' / ') || '없음'}</span></div>` : '';
  };
  el.oninput = el.onchange = (e) => {
    if (e.target.id === 'cbPick') {
      const x = items[Number(e.target.value)];
      CB.pick = x ? x.slot + '|' + x.name : '';
      if (x) { $('#cbPart').value = x.part; $('#cbLv').value = x.lv; $('#cbGrade').value = Math.max(1, (CB.pot === 'pot' ? x.potG : x.addG) || 1); }
      showNow();
    }
    if (e.target.id === 'cbFam') { $('#cbSum').value = ''; }   // 옵션을 바꾸면 목표 수치는 그 옵션 레전 1줄로
    if (e.target.id === 'cbPot') { const x = items.find((i) => i.slot + '|' + i.name === CB.pick); if (x) $('#cbGrade').value = Math.max(1, (e.target.value === 'pot' ? x.potG : x.addG) || 1); }
    calc();
  };
  el.onclick = (e) => { const b = e.target.closest('[data-sum]'); if (b) { $('#cbSum').value = b.dataset.sum; calc(); } };
  showNow(); calc();
}

// ======================================================================
// HEXA 강화 비용
// ======================================================================
const HXT = Object.assign({ daily: 30 }, LS.get('toolsHexa', {}));
const HX_CLS = {};
function hexaTable(c) {   // 코어 레벨업 표 (cvHexa와 같은 규칙: 오리진·어센트는 스킬 코어 표, 세 번째 스킬 코어는 따로)
  const H = M.hexa.HEXA_COST, sum = (t) => t.reduce((a, x) => a + x[1], 0);
  if (H[c.name]) return H[c.name];
  if (c.type === '스킬 코어') {
    if (c.note === '세 번째 스킬 코어 표' || c.name === '세 번째 스킬 코어') return H['스킬 코어 3'];
    if (c.missing && c.rfr === sum(H['스킬 코어 3'])) return H['스킬 코어 3'];
    return H['스킬 코어'];
  }
  return H[c.type] || null;
}
const seg = (t, a, b) => { let se = 0, fr = 0; for (let i = a; i < Math.min(b, t.length); i++) { se += t[i][0]; fr += t[i][1]; } return [se, fr]; };
function drawHexa(el) {
  const m = me();
  el.innerHTML = `<h2>HEXA 강화 비용</h2>
    <p class="note">캐릭터의 HEXA 코어 레벨로 30레벨까지 남은 솔 에르다·솔 에르다 조각과 조각 시세 환산 메소를 계산해요. 강화 순서는 직업마다 달라서, 다음 구간(10·20·30레벨: 효과가 크게 오르는 레벨)까지 조각이 적게 드는 순으로 보여줘요.</p>`;
  if (!m) return needMe(el, '넥슨에서 가져온 HEXA 코어·HEXA 스탯으로 계산해요.');
  if (!m.C.hexa) { el.innerHTML += '<div class="tl-res">HEXA 정보를 못 받았어요 (6차 전직 전이거나 넥슨 API 오류). 다시 불러와 보세요.</div>'; return; }
  if (HX_CLS[m.cls] === undefined && !M.DEMO) {   // 같은 직업이 연 코어 이름·그림 (아직 안 연 코어 이름 알아내기)
    HX_CLS[m.cls] = null;
    rpc('hexa_class_cores', { p_cls: m.cls }, 60 * 60e3).then((r) => { HX_CLS[m.cls] = r || []; if (T.tab === 'hexa') draw(); }).catch(() => { HX_CLS[m.cls] = []; });
  }
  const H = M.hexa.cvHexa(m.C, HX_CLS[m.cls] || null);
  const fp = M.cvFragPrice(), fP = fp ? fp.p : 0;
  const cores = H.cores.map((c) => {
    const t = hexaTable(c), lv = c.level || 0, nx = lv < 10 ? 10 : lv < 20 ? 20 : 30;
    const [nse, nfr] = t && lv < 30 ? seg(t, lv, nx) : [0, 0];
    return { ...c, nx, nse, nfr };
  });
  const order = cores.filter((c) => c.level < 30 && c.nfr > 0 && (c.level > 0 || c.known !== false)).sort((a, b) => a.nfr - b.nfr).slice(0, 6);
  el.innerHTML += `<div class="kpis">
      <div class="kpi"><div class="k">쓴 솔 에르다 · 조각</div><div class="v">${n0(H.se)} · ${n0(H.fr)}</div></div>
      <div class="kpi"><div class="k">30레벨까지 남은 에르다 · 조각</div><div class="v">${n0(H.rse)} · ${n0(H.rfr)}</div></div>
      <div class="kpi"><div class="k">남은 조각 시세</div><div class="v">${fP ? mesoC(H.rfr * fP) : '-'}</div><div class="small muted">${fP ? `조각 ${n0(Math.round(fP / 1e4))}만 · ${wonTxt(H.rfr * fP)}` : '조각 시세가 없어요'}</div></div>
      <div class="kpi"><div class="k">하루 모으는 조각 (사냥·퀘스트)</div><div class="v"><input id="hxDaily" type="number" min="0" value="${HXT.daily}" style="width:70px;font:inherit;padding:2px 6px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink)">개면 <span id="hxDays"></span></div></div>
    </div>
    ${order.length ? `<div class="tl-res"><h3>다음 구간까지 싸게 올릴 수 있는 코어</h3><div class="tl-chips" style="display:block">${order.map((c, i) => `<div style="margin:3px 0">${i + 1}. <b>${esc(c.name)}</b> <span class="muted small">${c.level}→${c.nx}레벨</span> · 조각 ${n0(c.nfr)}개 · 에르다 ${n0(c.nse)}개${fP ? ` <span class="small muted">(${mesoC(c.nfr * fP)})</span>` : ''}</div>`).join('')}</div></div>` : ''}
    <div class="tl-scroll" style="margin-top:10px"><table class="tl-tbl"><thead><tr><th>코어</th><th class="n">레벨</th><th class="n">다음 구간까지</th><th class="n">30까지 에르다</th><th class="n">30까지 조각</th></tr></thead><tbody>
    ${cores.map((c) => `<tr class="${c.level >= 30 ? 'muted' : ''}"><td>${c.icon ? `<img src="${esc(c.icon)}" alt="" width="22" height="22" style="vertical-align:middle;margin-right:4px">` : ''}${esc(c.name)}<div class="small muted">${esc(c.type)}${c.note ? ' · ' + esc(c.note) : ''}${c.missing ? ' · 아직 안 염' : ''}</div></td>
      <td class="n">${c.level}</td><td class="n">${c.level >= 30 ? '완료' : `${c.nx}레벨: 조각 ${n0(c.nfr)}<div class="small muted">에르다 ${n0(c.nse)}</div>`}</td><td class="n">${n0(c.rse)}</td><td class="n">${n0(c.rfr)}</td></tr>`).join('')}
    ${H.stats.map((s) => `<tr><td>HEXA 스탯 ${s.core}${s.on ? `<div class="small muted">${esc(s.main || '-')} ${s.lv[0]} · ${esc(s.s1 || '-')} ${s.lv[1]} · ${esc(s.s2 || '-')} ${s.lv[2]}</div>` : '<div class="small muted">아직 안 염</div>'}</td><td class="n">${s.lv[0] + s.lv[1] + s.lv[2]}/20</td><td class="n">-</td><td class="n">${n0(s.rse)}</td><td class="n">${n0(s.rfr)}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="note">HEXA 스탯은 메인 스탯 레벨에 따라 강화 1번에 드는 조각이 늘어나요(10·20·30·50개). 다시 돌린 조각은 넥슨 API에 없어서 쓴 양에서 빠져요.</p>`;
  const days = () => { HXT.daily = num($('#hxDaily').value); LS.set('toolsHexa', HXT); $('#hxDays').textContent = HXT.daily ? `${n0(Math.ceil(H.rfr / HXT.daily))}일 (${dayAfter(H.rfr / HXT.daily)})` : '-'; };
  el.oninput = (e) => { if (e.target.id === 'hxDaily') days(); };
  el.onchange = el.onclick = null;
  days();
}

// ======================================================================
// 레벨업 계산기
// ======================================================================
// 200~299 레벨업 필요 경험치 (나무위키, 2026-03-19 210~259 하향 반영). 299→300은 12/17 겨울 업데이트로 줄어드는데 값이 안 나와서 지금 값
const EXPT = [2207026470, 2471869646, 2768494003, 3100713283, 3472798876, 3889534741, 4356278909, 4879032378, 5464516263, 6120258214,
  7344309856, 8152183940, 9048924173, 10044305832, 11149179473, 13379015367, 14583126750, 15895608157, 17326212891, 18885572051,
  22662686461, 24249074513, 25946509728, 27762765408, 29706158986, 35647390783, 38142708137, 40812697706, 43669586545, 46726457603,
  56071749123, 57753901596, 59486518643, 61271114202, 63109247628, 75731097153, 78003030067, 80343120969, 82753414598, 85236017035,
  102283220442, 105351717055, 108512268566, 111767636622, 115120665720, 138144798864, 142289142829, 146557817113, 150954551626, 155483188174,
  186579825808, 192177220582, 197942537199, 203880813314, 209997237713, 216297154844, 222786069489, 229469651573, 236353741120, 243444353353,
  1731919984062, 1749239183902, 1766731575741, 1784398891498, 1802242880412, 2342915744535, 2366344901980, 2390008350999, 2413908434508, 2438047518853,
  5412465491853, 5466590146771, 5521256048238, 5576468608720, 5632233294807, 11377111255510, 12514822381061, 13766304619167, 15142935081083, 16657228589191,
  33647601750165, 37012361925181, 40713598117699, 44784957929468, 49263453722414, 99512176519276, 109463394171203, 120409733588323, 132450706947155, 145695777641870,
  294305470836577, 323736017920234, 356109619712257, 391720581683482, 430892639851830, 870403132500696, 957443445750765, 1053187790325841, 1158506569358425, 1274357226294267];
const expNeed = (lv) => (lv >= 200 && lv < 300 ? EXPT[lv - 200] : null);
const expCum = (lv, e) => { let s = 0; for (let l = 200; l < lv; l++) s += EXPT[l - 200]; return s + (e || 0); };   // 200레벨 0%부터 쌓인 경험치
const LV = Object.assign({ lv: 260, pct: 0, to: 270, per30: '', hours: 3 }, LS.get('toolsLv', {}));
function huntExp() {   // 사냥 기록에서 30분 경험치 (절대량)
  const log = LS.get('toolsHunt', []).filter((r) => r.min > 0 && r.expPct > 0 && expNeed(r.lv));
  if (!log.length) return null;
  const min = log.reduce((a, r) => a + r.min, 0), e = log.reduce((a, r) => a + r.expPct / 100 * expNeed(r.lv), 0);
  return { n: log.length, e30: e / min * 30 };
}
function histGain(name) {   // 추이 기록에서 하루 평균 경험치
  const h = LS.get('toolsHist', null); if (!h || h.name !== name) return null;
  const r = (h.rows || []).filter((x) => x.level >= 200 && x.level < 300);
  if (r.length < 2) return null;
  const a = r[0], b = r[r.length - 1], days = (Date.parse(b.day) - Date.parse(a.day)) / 864e5;
  const ea = expCum(a.level, a.exp), eb = expCum(b.level, b.exp);
  return days > 0 && eb > ea ? { perDay: (eb - ea) / days, days: Math.round(days) } : null;
}
const bigN = (v) => (v == null || !isFinite(v) ? '-' : v >= 1e12 ? (v / 1e12).toFixed(v >= 1e14 ? 0 : 2) + '조' : v >= 1e8 ? (v / 1e8).toFixed(1) + '억' : n0(v));
const dayAfter = (d) => new Date(Date.now() + KST + d * 864e5).toISOString().slice(0, 10);
function drawLevelup(el) {
  const m = me(), he = huntExp(), hg = m ? histGain(m.name) : null;
  el.innerHTML = `<h2>레벨업 계산기</h2>
    <p class="note">200~299레벨 필요 경험치로 목표 레벨까지 남은 경험치와 걸리는 시간을 계산해요. 210~259는 2026년 3월에 줄어든 값이에요. 299→300은 12월 17일 겨울 업데이트에서 줄어드는데 아직 값이 안 나와서 지금 값으로 계산해요. 같은 사냥터·버프로 계속 사냥한다고 봐요.</p>
    <div class="tl-form">
      <label><span>지금 레벨 ${m && m.level === LV.lv ? fromMe : ''}</span><input id="lvLv" type="number" min="200" max="299" value="${LV.lv}"></label>
      <label><span>경험치 (%) ${m && m.expRate != null && Number(m.expRate) === Number(LV.pct) ? fromMe : ''}</span><input id="lvPct" type="number" step="0.001" min="0" max="99.999" value="${LV.pct}"></label>
      <label>목표 레벨<input id="lvTo" type="number" min="201" max="300" value="${LV.to}"></label>
      <label>30분에 오르는 % (지금 레벨 기준)<input id="lvPer" type="number" step="0.001" min="0" value="${esc(LV.per30)}" placeholder="예: 1.2"></label>
      <label>하루 사냥 (시간)<input id="lvHours" type="number" step="0.5" min="0" max="24" value="${LV.hours}"></label>
    </div>
    <div class="tl-btns">${m && m.level >= 200 && m.level < 300 ? `<button class="tl-btn sm" id="lvMe">내 캐릭터 레벨·경험치 넣기</button>` : ''}${he ? `<button class="tl-btn sm" id="lvHunt">사냥 기록 평균 넣기 (${he.n}번)</button>` : ''}</div>
    <div id="lvOut"></div>`;
  const calc = () => {
    Object.assign(LV, { lv: Math.max(200, Math.min(299, Math.floor(num($('#lvLv').value, 260)))), pct: Math.max(0, Math.min(99.999, num($('#lvPct').value))), to: Math.max(201, Math.min(300, Math.floor(num($('#lvTo').value, 270)))), per30: $('#lvPer').value, hours: num($('#lvHours').value, 3) });
    if (LV.to <= LV.lv) LV.to = LV.lv + 1;
    LS.set('toolsLv', LV);
    const need0 = expNeed(LV.lv), left0 = need0 * (1 - LV.pct / 100);
    let rem = left0; for (let l = LV.lv + 1; l < LV.to; l++) rem += expNeed(l);
    const e30 = num(LV.per30) / 100 * need0, perH = e30 * 2;
    const rows = []; let cumH = 0;
    for (let l = LV.lv; l < LV.to; l++) {
      const need = expNeed(l), part = l === LV.lv ? left0 : need, h = perH ? part / perH : null; if (h != null) cumH += h;
      rows.push(`<tr><td class="nw">${l}→${l + 1}</td><td class="n">${bigN(need)}</td><td class="n">${e30 ? (e30 / need * 100).toFixed(need / e30 > 1e4 ? 4 : 3) + '%' : '-'}</td><td class="n">${h == null ? '-' : h < 100 ? h.toFixed(1) + '시간' : n0(h) + '시간'}</td><td class="n">${h == null || !LV.hours ? '-' : dayAfter(cumH / LV.hours)}</td></tr>`);
    }
    const days = perH && LV.hours ? rem / perH / LV.hours : null;
    $('#lvOut').innerHTML = `<div class="tl-res"><h3>${LV.lv}레벨 ${LV.pct}% → ${LV.to}레벨: 남은 경험치 <span class="tl-big">${bigN(rem)}</span></h3>
      <div class="kpis">
        <div class="kpi"><div class="k">30분 몇 번</div><div class="v">${e30 ? n0(Math.ceil(rem / e30)) + '번' : '30분 %를 넣어 주세요'}</div></div>
        <div class="kpi"><div class="k">총 사냥 시간</div><div class="v">${perH ? n0(rem / perH) + '시간' : '-'}</div></div>
        <div class="kpi"><div class="k">하루 ${LV.hours}시간이면</div><div class="v">${days == null ? '-' : n0(Math.ceil(days)) + '일 · ' + dayAfter(days)}</div></div>
        ${hg ? `<div class="kpi"><div class="k">최근 ${hg.days}일 실제 속도로</div><div class="v">${n0(Math.ceil(rem / hg.perDay))}일 · ${dayAfter(rem / hg.perDay)}</div><div class="small muted">하루 ${bigN(hg.perDay)}</div></div>` : ''}
      </div>
      ${!hg && m ? '<p class="small muted">"전투력·레벨 추이" 도구에서 기록을 불러오면 최근 실제 속도로도 계산해요.</p>' : ''}</div>
      <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>레벨</th><th class="n">필요 경험치</th><th class="n">30분당</th><th class="n">걸리는 시간</th><th class="n">도달 예상일</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  };
  el.oninput = el.onchange = calc;
  el.onclick = (e) => {
    if (e.target.id === 'lvMe' && m) { $('#lvLv').value = m.level; if (m.expRate != null) $('#lvPct').value = Number(m.expRate); else toast('경험치 %는 캐릭터를 다시 불러오면 들어가요'); calc(); }
    if (e.target.id === 'lvHunt' && he) { const lv = num($('#lvLv').value, 260); $('#lvPer').value = (he.e30 / expNeed(lv) * 100).toFixed(3); calc(); toast('사냥 기록 평균을 넣었어요'); }
  };
  calc();
}

// ======================================================================
// 심볼 계산기
// ======================================================================
const SYK = ['아케인심볼', '어센틱심볼', '그랜드 어센틱심볼'];
const SYT = Object.assign({ rate: { 아케인심볼: 40, 어센틱심볼: 20, '그랜드 어센틱심볼': 15 }, over: {} }, LS.get('toolsSym', {}));
function needMe(el, what) {
  el.innerHTML += `<div class="tl-res"><b>위에서 내 캐릭터를 불러오세요.</b><p class="small muted" style="margin:4px 0 0">${what}</p></div>`;
}
function drawSymbol(el) {
  const m = me();
  el.innerHTML = `<h2>심볼 계산기</h2>
    <p class="note">캐릭터의 심볼 레벨·성장치로 만렙까지 남은 심볼 개수, 메소, 날짜를 계산해요. 아케인심볼 강화 메소는 2026년 9월 30% 인하가 반영된 값이에요. 하루에 얻는 개수는 일일 퀘스트 기준 기본값이라 주간 퀘스트·선택 심볼까지 하면 더 넣으세요.</p>`;
  if (!m) return needMe(el, '넥슨에서 가져온 심볼 레벨과 성장치로 계산해요.');
  if (!m.C.symbols) { el.innerHTML += '<div class="tl-res">심볼 정보를 못 받았어요. 다시 불러와 보세요.</div>'; return; }
  const list = M.sym.cvSymbols(m.C);
  el.innerHTML += `<div class="tl-form">${SYK.map((k) => `<label>${k} 하루<input data-rate="${esc(k)}" type="number" min="0" value="${SYT.rate[k] ?? ''}"></label>`).join('')}</div><div id="syOut"></div>`;
  const rateOf = (x) => { const o = SYT.over[x.region]; return o != null && o !== '' ? num(o) : num(SYT.rate[x.kind]); };
  const calc = () => {
    for (const i of $$('[data-rate]')) SYT.rate[i.dataset.rate] = num(i.value);
    LS.set('toolsSym', SYT);
    let html = '', totM = 0, totDays = 0;
    for (const k of SYK) {
      const xs = list.filter((x) => x.kind === k); if (!xs.length) continue;
      const own = xs.filter((x) => !x.lacking), maxed = own.filter((x) => x.level >= x.max).length;
      const sumM = xs.filter((x) => !x.lacking || x.canGet).reduce((a, x) => a + (x.left || 0), 0); totM += sumM;
      html += `<h3 style="font-size:14px;margin:14px 0 4px">${k} <span class="small muted">만렙 ${maxed}/${xs.length} · 남은 메소 ${mesoC(sumM)}</span></h3>
        <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>지역</th><th class="n">레벨</th><th class="n">성장치</th><th class="n">만렙까지 심볼</th><th class="n">만렙까지 메소</th><th class="n">하루</th><th class="n">만렙 예상</th></tr></thead><tbody>
        ${xs.map((x) => {
          const r = rateOf(x), days = x.toMax && r ? x.toMax / r : 0; if (!x.lacking || x.canGet) totDays = Math.max(totDays, days);
          const done = !x.lacking && x.level >= x.max;
          return `<tr class="${done ? 'muted' : ''}"><td>${x.icon ? `<img src="${esc(x.icon)}" alt="" width="20" height="20" style="vertical-align:middle;margin-right:4px">` : ''}${esc(x.region)}${x.lacking ? ` <span class="tl-tag ${x.canGet ? 't-c' : 't-d'}">${x.canGet ? '아직 안 받음' : `Lv.${x.req}부터`}</span>` : ''}</td>
            <td class="n">${x.lacking ? '-' : `${x.level}/${x.max}`}</td><td class="n">${done || x.lacking ? '-' : `${n0(x.growth)}/${n0(x.need)}`}</td>
            <td class="n">${done ? '만렙' : n0(x.toMax)}</td><td class="n">${done ? '-' : mesoC(x.left)}</td>
            <td class="n"><input data-over="${esc(x.region)}" type="number" min="0" value="${SYT.over[x.region] ?? ''}" placeholder="${num(SYT.rate[x.kind])}" style="width:56px;font:inherit;padding:2px 4px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink)"></td>
            <td class="n">${done ? '-' : days ? `${n0(Math.ceil(days))}일<div class="small muted">${dayAfter(days)}</div>` : '-'}</td></tr>`;
        }).join('')}</tbody></table></div>`;
    }
    $('#syOut').innerHTML = `<div class="kpis" style="margin-top:12px"><div class="kpi"><div class="k">만렙까지 남은 메소 (받을 수 있는 것)</div><div class="v">${mesoC(totM)}</div><div class="small muted">${wonTxt(totM)}</div></div>
      <div class="kpi"><div class="k">전부 만렙까지</div><div class="v">${totDays ? n0(Math.ceil(totDays)) + '일 · ' + dayAfter(totDays) : '다 했어요'}</div></div></div>${html}
      <p class="note">하루 칸을 비우면 위 기본값을 써요. 아직 안 받은 심볼은 1레벨부터 계산해요(메소 합계엔 받을 수 있는 것만).</p>`;
  };
  el.oninput = (e) => { if (e.target.dataset.rate) calc(); };
  el.onchange = (e) => { if (e.target.dataset.over != null) { SYT.over[e.target.dataset.over] = e.target.value; LS.set('toolsSym', SYT); calc(); } };   // 칸을 벗어나거나 엔터 칠 때 다시 계산
  calc();
}

// ======================================================================
// 하이퍼 스탯 · HEXA 스탯 최적화
// ======================================================================
const HY_COST = [1, 2, 4, 8, 10, 15, 20, 25, 30, 35, 50, 65, 80, 95, 110];   // 레벨 n-1→n에 드는 포인트
const hyCum = (L) => HY_COST.slice(0, L).reduce((a, b) => a + b, 0);
const HYV = {   // 레벨 → 수치
  stat: (L) => 30 * L, cr: (L) => (L <= 5 ? L : 5 + 2 * (L - 5)), cd: (L) => L, ied: (L) => 3 * L, dmg: (L) => 3 * L,
  boss: (L) => (L <= 5 ? 3 * L : 15 + 4 * (L - 5)), att: (L) => 3 * L,
};
const HY_NAME = { cr: '크리티컬 확률', cd: '크리티컬 데미지', ied: '방어율 무시', dmg: '데미지', boss: '보스 몬스터 데미지', att: '공격력/마력' };
function hyKind(type) {
  const t = String(type || '');
  if (/^(STR|DEX|INT|LUK)$/.test(t)) return 'stat:' + t;
  if (/크리티컬 확률/.test(t)) return 'cr'; if (/크리티컬 데미지/.test(t)) return 'cd';
  if (/방어율/.test(t)) return 'ied'; if (/보스/.test(t)) return 'boss';
  if (/일반 몬스터/.test(t)) return 'x:' + t; if (/^데미지/.test(t)) return 'dmg';
  if (/공격력|마력/.test(t)) return 'att';
  return 'x:' + t;
}
const hyVal = (k, L) => (k.startsWith('stat:') ? HYV.stat(L) : HYV[k] ? HYV[k](L) : 0);
function hyModel(C, B, def) {   // B: 지금 세팅의 최종 스탯(보스 세팅으로 바꾼 값) → 하이퍼 스탯을 빼고, 배분을 넣으면 보스 데미지 기댓값(상대값)
  const cs = M.clsStats(C.cls, C.stat || {}); if (!cs || cs.kind === 'da') return null;
  const cur = hyLv(C.hyper && C.hyper.stats), L = (k) => cur[k] || 0;   // 정보창에 들어 있는 건 지금 켜진 프리셋
  const mains = cs.kind === 'xenon' ? cs.mains : [cs.main], subs = cs.kind === 'xenon' ? [] : cs.sub;
  const stBase = {}; for (const s of [...mains, ...subs]) stBase[s] = (B.st[s] || 0) - HYV.stat(L('stat:' + s));   // 하이퍼 스탯은 % 미적용 → 그대로 빼면 됨
  const X = M.bossExtra(C);   // 실방무 자동 보정: 코강 방무·직업 스킬/디버프 방무는 곱으로, 보약 보공은 더함 — 환산주스탯처럼 보스전 기준
  const q = B.q + (X.q || 0), F0 = B.att / (1 + q / 100) - HYV.att(L('att'));   // q: 공·마 % (장비 잠재 + 정보창에 안 보이는 몫)
  const bd = B.dmg + B.boss - HYV.dmg(L('dmg')) - HYV.boss(L('boss')) + X.bd;
  const R0 = (1 - B.ied / 100) / (1 - HYV.ied(L('ied')) / 100) * (1 - X.ied / 100);
  const cr = B.cr - HYV.cr(L('cr')) + (X.cr || 0), cd = B.cd - L('cd');   // 크확: 정보창 + 전투 중 버프 크확(스킬 설명에서)
  const D = def / 100;
  const val = (lv, ex = {}) => {
    const g = (k) => lv[k] || 0;
    const st = (s) => stBase[s] + HYV.stat(g('stat:' + s)) + (ex.stat && s === mains[0] ? ex.stat : 0);
    const S = cs.kind === 'xenon' ? 4 * mains.reduce((a, s) => a + st(s), 0) : 4 * st(mains[0]) + subs.reduce((a, s) => a + st(s), 0);
    const Af = (F0 + HYV.att(g('att')) + (ex.att || 0)) * (1 + q / 100);
    const BD = bd + HYV.dmg(g('dmg')) + HYV.boss(g('boss')) + (ex.bd || 0);
    const R = R0 * (1 - HYV.ied(g('ied')) / 100) * (1 - (ex.ied || 0) / 100), If = Math.max(1e-9, 1 - D * R);
    const CR = Math.min(100, cr + HYV.cr(g('cr'))), CD = cd + g('cd') + (ex.cd || 0);
    return S * Af * (100 + BD) * If * (1 + CR / 100 * (0.35 + CD / 100));
  };
  const opts = [...mains.map((s) => 'stat:' + s), ...subs.map((s) => 'stat:' + s), 'cr', 'cd', 'ied', 'dmg', 'boss', 'att'];
  return { cs, cur, val, opts, mains, subs, q, X, base: { cr, cd, bd, ied: (1 - R0) * 100, F0 } };
}
const hyLv = (stats) => { const o = {}; for (const h of stats || []) if (h.level > 0) o[hyKind(h.type)] = h.level; return o; };
const huntPts = (lv) => Object.keys(lv).filter((k) => k.startsWith('x:')).reduce((a, k) => a + hyCum(lv[k]), 0);
function abVec(info, mag) {   // 어빌 줄 중 보스 데미지에 들어가는 것
  const v = { boss: 0, att: 0, cr: 0 };
  for (const x of info || []) {
    const t = String(x.value || ''); let r;
    if ((r = t.match(/보스 몬스터 공격 시 데미지 (\d+)% 증가/))) v.boss += +r[1];
    else if ((r = t.match(/크리티컬 확률 (\d+)% 증가/))) v.cr += +r[1];
    else if ((r = t.match(mag ? /^마력 (\d+) 증가/ : /^공격력 (\d+) 증가/))) v.att += +r[1];
  }
  return v;
}
function effVec(list) {   // 유니온 점령·공격대원·링크 효과 글 → 보스전에 쓰는 수치
  const v = { boss: 0, dmg: 0, ied: [], cr: 0, cd: 0, att: 0, mat: 0, st: { STR: 0, DEX: 0, INT: 0, LUK: 0 }, hunt: 0 };
  for (const raw of list || []) {
    const t = String(raw || '');
    for (const m of t.matchAll(/보스 몬스터 공격 시 데미지\s*(\d+(?:\.\d+)?)%/g)) v.boss += +m[1];
    for (const m of t.matchAll(/(?:^|,\s*)데미지\s*(\d+(?:\.\d+)?)%/g)) v.dmg += +m[1];
    for (const m of t.matchAll(/방어율 무시\s*(\d+(?:\.\d+)?)%/g)) v.ied.push(+m[1]);
    for (const m of t.matchAll(/크리티컬 확률\s*(\d+(?:\.\d+)?)%/g)) v.cr += +m[1];
    for (const m of t.matchAll(/크리티컬 데미지\s*(\d+(?:\.\d+)?)%/g)) v.cd += +m[1];
    for (const m of t.matchAll(/공격력(?:\/마력|과 마력)?\s*(\d+)\s*증가/g)) { v.att += +m[1]; if (/공격력(\/마력|과 마력)/.test(m[0])) v.mat += +m[1]; }
    for (const m of t.matchAll(/(?:^|,\s*)마력\s*(\d+)\s*증가/g)) v.mat += +m[1];
    for (const m of t.matchAll(/((?:STR|DEX|INT|LUK)(?:\s*,\s*(?:STR|DEX|INT|LUK))*)\s*(\d+)\s*증가/g)) for (const k of m[1].split(/\s*,\s*/)) v.st[k] += +m[2];
    for (const m of t.matchAll(/올스탯\s*(\d+)\s*증가/g)) for (const k of 'STR DEX INT LUK'.split(' ')) v.st[k] += +m[1];
    if (/일반 몬스터|경험치|드롭률|메소 획득/.test(t)) v.hunt++;
  }
  return v;
}
const effScore = (v, crNeed = 0) => v.boss + v.dmg + v.ied.reduce((a, x) => a + x, 0) + v.cd * 2 + v.att / 2 + Math.min(v.cr, crNeed) - v.hunt * 10;   // 보스용 프리셋 고르기 (크확은 100%까지 모자란 만큼만)
function effApply(B, a, c, mag, q) {   // 지금(c) 대신 고른 프리셋(a)으로 바꿨을 때
  B.boss += a.boss - c.boss; B.dmg += a.dmg - c.dmg; B.cr += a.cr - c.cr; B.cd += a.cd - c.cd;
  B.att += ((mag ? a.mat - c.mat : a.att - c.att)) * (1 + q / 100);
  for (const k of Object.keys(B.st)) B.st[k] += (a.st[k] || 0) - (c.st[k] || 0);   // 유니온·링크 스탯은 % 미적용
  let R = 1 - B.ied / 100; for (const x of c.ied) R /= 1 - x / 100; for (const x of a.ied) R *= 1 - x / 100; B.ied = (1 - R) * 100;
}
const sameItem = (a, b) => a && b && a.name === b.name && a.star === b.star && (a.pot || []).join() === (b.pot || []).join() && (a.add || []).join() === (b.add || []).join();
function bossSetup(C, sel, def) {   // 보스용 장비·하이퍼·어빌 프리셋을 고르고 그 세팅의 최종 스탯을 만듦 (넥슨 정보창은 로그아웃 때 세팅)
  const cs = M.clsStats(C.cls, C.stat || {}), mag = cs && cs.mag, n = (k) => statN(C, k);
  // 하이퍼 프리셋
  const H = C.hyper || {};
  const hps = H.presets && H.presets.length ? H.presets.map((p, i) => ({ no: i + 1, lv: hyLv(p.stats) })) : [{ no: H.preset || 1, lv: hyLv(H.stats) }];
  const hAuto = hps.slice().sort((a, b) => huntPts(a.lv) - huntPts(b.lv) || (a.no === H.preset ? -1 : 1))[0];
  const pick = (v) => (v === '' || v == null ? NaN : Number(v));   // 비어 있으면 자동
  const hp = hps.find((p) => p.no === pick(sel.hp)) || hAuto;
  // 장비 프리셋 (0 = 지금 낀 것)
  const eqs = [{ no: 0, items: C.items || [] }, ...(C.presets || []).map((a, i) => ({ no: i + 1, items: a || [] })).filter((p) => p.items.length)];
  const dmN = (items) => dmLines(items).reduce((a, x) => a + x.d + x.m, 0);
  const eAuto = eqs.slice().sort((a, b) => dmN(a.items) - dmN(b.items) || a.no - b.no)[0];
  const ep = eqs.find((p) => p.no === pick(sel.ep)) || eAuto;
  // 어빌 프리셋 (0 = 지금)
  const ab = C.ability || null;
  const abs = ab ? [{ no: 0, info: ab.info || [] }, ...(ab.presets || []).map((p, i) => ({ no: i + 1, info: (p && p.info) || [] })).filter((p) => p.info.length)] : [];
  const abDM = (info) => { const v = abilDM(info); return v.d + v.m; };
  const aAuto = abs.slice().sort((a, b) => abDM(a.info) - abDM(b.info) || a.no - b.no)[0];
  const ap = abs.find((p) => p.no === pick(sel.ap)) || aAuto;
  // 최종 스탯: 정보창 → 장비 바꿔 끼기(charSwap) → 어빌 차이
  let q = 0;
  for (const it of ep.items) for (const l of [...(it.pot || []), ...(it.add || [])]) { const r = String(l).match(new RegExp(`^${mag ? '마력' : '공격력'} \\+(\\d+)%$`)); if (r) q += +r[1]; }
  const B = { st: { STR: n('STR'), DEX: n('DEX'), INT: n('INT'), LUK: n('LUK') }, att: n(mag ? '마력' : '공격력'), dmg: n('데미지'), boss: n('보스 몬스터 데미지'), ied: n('방어율 무시'), cd: n('크리티컬 데미지'), cr: n('크리티컬 확률'), q };
  let swapped = 0;
  if (ep.no !== 0) {
    const cur = C.items || [], slots = new Set([...cur.map((x) => x.slot), ...ep.items.map((x) => x.slot)]), swaps = [];
    for (const sl of slots) {
      const a = cur.find((x) => x.slot === sl), b = ep.items.find((x) => x.slot === sl);
      if (sameItem(a, b) || (!a && !b)) continue;
      swaps.push({ nx: b || null, slot: sl });
    }
    if (swaps.length) {
      const r = M.charSwap(C, swaps, def);
      if (r && !r.error) {
        for (const k of Object.keys(r.fins || {})) if (B.st[k] != null) B.st[k] = r.fins[k][1];
        B.att = r.A[1]; B.boss = r.BD[1] - B.dmg; B.ied = r.IED[1]; B.cd = r.CD[1]; swapped = swaps.length;
      }
    }
  }
  if (ap && ap.no !== 0 && ab) {
    const a = abVec(ap.info, mag), c = abVec(ab.info, mag);
    B.boss += a.boss - c.boss; B.cr += a.cr - c.cr; B.att += (a.att - c.att) * (1 + q / 100);
  }
  // 링크 스킬 프리셋
  const LK = C.link, lks = LK && LK.presets ? LK.presets.map((p, i) => p && p.length ? { no: i + 1, v: effVec(p.map((x) => x.eff)), names: p.map((x) => x.name) } : null).filter(Boolean) : [];
  const curNames = LK && LK.cur ? LK.cur.map((x) => x.name).sort().join('|') : '';
  const lkCur = lks.find((p) => p.names.slice().sort().join('|') === curNames);
  const lAuto = lks.slice().sort((a, b) => effScore(b.v) - effScore(a.v) || (a === lkCur ? -1 : 1))[0];
  const lp = lks.find((p) => p.no === pick(sel.lp)) || lAuto;
  if (lp && LK.cur) effApply(B, lp.v, effVec(LK.cur.map((x) => x.eff)), mag, q);
  // 유니온 공격대 프리셋 (점령 효과 + 공격대원 효과): 사냥용(일몬·경험치)으로 로그아웃했으면 보스용으로. 크확은 100%까지 모자란 만큼만 쳐서 고름
  const UN = C.union, ups = UN && UN.presets ? UN.presets.map((p, i) => p && p.occ && p.occ.length ? { no: p.no || i + 1, v: { ...effVec([...p.occ, ...(p.raider || [])]), hunt: effVec(p.occ).hunt } } : null).filter(Boolean) : [];
  const unCur = UN && UN.cur ? effVec([...UN.cur.occ, ...UN.cur.raider]) : null;
  const hyCr = HYV.cr(hyLv(H.stats)['cr'] || 0), crNeed = Math.max(0, 100 - (B.cr - hyCr - (unCur ? unCur.cr : 0) + (M.bossExtra(C).cr || 0)));
  const uAuto = ups.slice().sort((a, b) => effScore(b.v, crNeed) - effScore(a.v, crNeed) || (a.no === UN.use ? -1 : 1))[0];
  const up = ups.find((p) => p.no === pick(sel.up)) || uAuto;
  if (up && unCur) effApply(B, up.v, unCur, mag, q);
  return { B, hp, hps, hAuto, ep, eqs, eAuto, ap, abs, aAuto, swapped, activeHy: H.preset, activeEq: C.presetNo, activeAb: ab && ab.preset, up, ups, uAuto, activeUn: UN && UN.use, lp, lks, lAuto, activeLk: lkCur && lkCur.no };
}
function iedBox(C, mod, B) {   // 실방무·전투 크확 자동 계산 근거
  const X = mod.X, p = X.p;
  return `<div class="tl-mine">${fromMe} 보스전 실방무: 보스 세팅 정보창 방무 ${B.ied.toFixed(2)}% → 약 ${(100 - (100 - B.ied) * (1 - X.ied / 100)).toFixed(2)}%
    <div class="small muted">정보창에 없는 방무 ${X.ied.toFixed(0)}%(코어 강화 20% + 스킬·디버프)를 곱으로 더해요 · 보약 보공 ${X.bd}% · 늘 켜는 버프 크확 +${X.cr}%${p && p.crit.length ? ` (${p.crit.map((k) => esc(k.name)).join(', ')})` : ''}<br>이 값으로 아란·히어로·칼리·나이트로드 네 캐릭터가 환산주스탯 최적 하이퍼와 똑같이 나와요.</div></div>`;
}
function hyOptimize(mod, budget, fixed = {}) {
  const opts = mod.opts, used = (lv) => opts.reduce((a, k) => a + hyCum(lv[k] || 0), 0);
  const fill = (lv) => {   // 남은 포인트로 포인트당 이득이 가장 큰 레벨부터
    for (;;) {
      const left = budget - used(lv), v0 = Math.log(mod.val(lv)); let best = null, bg = 0;
      for (const k of opts) {
        const L = lv[k] || 0; if (L >= 15 || HY_COST[L] > left) continue;
        const g = (Math.log(mod.val({ ...lv, [k]: L + 1 })) - v0) / HY_COST[L];
        if (g > bg) { bg = g; best = k; }
      }
      if (!best) return lv;
      lv[best] = (lv[best] || 0) + 1;
    }
  };
  let lv = fill({ ...fixed }), v = mod.val(lv);
  for (let it = 0; it < 300; it++) {   // 한두 레벨 빼서 다시 채워보기 → 나아지면 바꿈
    let better = null;
    for (const k of opts) for (const d of [1, 2, 3]) {
      if ((lv[k] || 0) < d) continue;
      const t = fill({ ...lv, [k]: lv[k] - d }), tv = mod.val(t);
      if (tv > v * (1 + 1e-9) && (!better || tv > better[1])) better = [t, tv];
    }
    if (!better) break;
    [lv, v] = better;
  }
  return lv;
}
const HYT = Object.assign({ def: 380, keep: false, hp: '', ep: '', ap: '', up: '', lp: '' }, LS.get('toolsHyper', {}));
if (LS.get('toolsHyperV', 0) < 2) { HYT.keep = false; LS.set('toolsHyperV', 2); }   // 예전 기본값(사냥용 그대로)을 끔
const HEXA_ST = [['크리티컬 데미지', { cd: 0.35 }], ['보스 데미지', { bd: 1 }], ['방어율 무시', { ied: 1 }], ['데미지', { bd: 0.75 }], ['공격력·마력', { att: 5 }], ['주력 스탯', { stat: 100 }]];
function drawHyper(el) {
  const m = me();
  el.innerHTML = `<h2>하이퍼 스탯 · HEXA 스탯 최적화</h2>
    <p class="note">보스용 세팅(장비·하이퍼·어빌 프리셋)의 스탯에서 하이퍼 스탯을 빼고, 같은 포인트로 보스 데미지가 가장 크게 나오게 다시 배분해요. 데미지 = (4×주스탯+부스탯) × 공격력 × (100 + 데미지 + 보공) × 방무 × 크리티컬로 계산해요.</p>`;
  if (!m) return needMe(el, '하이퍼 스탯 배분, 최종 스탯, HEXA 스탯을 넥슨에서 가져와요.');
  if (!m.C.hyper) { el.innerHTML += '<div class="tl-res">하이퍼 스탯 정보가 없어요. 위에서 다시 불러오세요.</div>'; return; }
  const cs = M.clsStats(m.C.cls, m.C.stat || {});
  if (!cs || cs.kind === 'da') { el.innerHTML += `<div class="tl-res">${esc(m.cls)}은(는) 아직 계산을 지원하지 않아요 (HP가 주스탯인 직업).</div>`; return; }
  const S = bossSetup(m.C, HYT, HYT.def), mod = hyModel(m.C, S.B, HYT.def);
  const H = m.C.hyper, total = H.total || 0, curLv = {};
  for (const k of mod.opts) curLv[k] = S.hp.lv[k] || 0;
  const fixedK = Object.keys(S.hp.lv).filter((k) => !mod.opts.includes(k));
  const fixedPts = HYT.keep ? fixedK.reduce((a, k) => a + hyCum(S.hp.lv[k]), 0) : 0;
  const rec = hyOptimize(mod, total - fixedPts);
  const gain = mod.val(rec) / mod.val(curLv) - 1;
  const label = (k) => k.startsWith('stat:') ? k.slice(5) : HY_NAME[k] || k.slice(2);
  const rows = mod.opts.map((k) => { const a = curLv[k] || 0, b = rec[k] || 0; return `<tr class="${a === b ? '' : 'hi'}"><td>${esc(label(k))}</td><td class="n">${a}</td><td class="n"><b>${b}</b>${a !== b ? ` <span class="small ${b > a ? 'up' : 'dn'}">${b > a ? '▲' : '▼'}${Math.abs(b - a)}</span>` : ''}</td><td class="n">${n0(hyCum(b))}</td><td class="n small muted">+${hyVal(k, b)}${k.startsWith('stat:') || k === 'att' ? '' : '%'}</td></tr>`; }).join('');
  const fixedRows = fixedK.map((k) => `<tr class="muted"><td>${esc(label(k))}</td><td class="n">${S.hp.lv[k]}</td><td class="n">${HYT.keep ? S.hp.lv[k] : 0}</td><td class="n">${HYT.keep ? n0(hyCum(S.hp.lv[k])) : 0}</td><td class="n small">${HYT.keep ? '그대로' : '뺌'}</td></tr>`).join('');
  const v0 = mod.val(curLv), base1 = mod.val(curLv, { bd: 1 }) / v0 - 1;
  const hx = HEXA_ST.map(([nm, ex]) => ({ nm, g: mod.val(curLv, ex) / v0 - 1 })).sort((a, b) => b.g - a.g);
  const cores = (m.C.hexaStat || []).map((list, i) => ({ i: i + 1, x: (list || [])[0] })).filter((c) => c.x && c.x.main);
  const sel = (id, list, cur, auto, name) => `<select id="${id}"><option value="">자동: ${name(auto)}</option>${list.map((p) => `<option value="${p.no}" ${String(cur) === String(p.no) ? 'selected' : ''}>${name(p)}</option>`).join('')}</select>`;
  const huntSaved = S.hp.no !== S.activeHy || S.ep.no !== 0 || (S.ap && S.ap.no !== 0) || (S.up && S.up.no !== S.activeUn) || (S.lp && S.lp.no !== S.activeLk);
  const B = S.B;
  el.innerHTML += `<div class="tl-form">
      <label><span>하이퍼 프리셋</span>${sel('hySelH', S.hps, HYT.hp, S.hAuto, (p) => `${p.no}번${p.no === S.activeHy ? ' (지금 켜짐)' : ''}${huntPts(p.lv) ? ' · 사냥용 ' + n0(huntPts(p.lv)) + 'P' : ''}`)}</label>
      <label><span>장비 프리셋</span>${sel('hySelE', S.eqs, HYT.ep, S.eAuto, (p) => `${p.no ? p.no + '번' : '지금 낀 장비'}${p.no && p.no === S.activeEq ? ' (지금)' : ''}${dmLines(p.items).length ? ' · 드메 ' + dmLines(p.items).length + '개' : ''}`)}</label>
      ${S.abs.length ? `<label><span>어빌 프리셋</span>${sel('hySelA', S.abs, HYT.ap, S.aAuto, (p) => `${p.no ? p.no + '번' : '지금'}${p.no && p.no === S.activeAb ? ' (지금)' : ''}${abilDM(p.info).d + abilDM(p.info).m ? ' · 드메' : ''}`)}</label>` : ''}
      ${S.ups.length ? `<label><span>유니온 프리셋</span>${sel('hySelU', S.ups, HYT.up, S.uAuto, (p) => `${p.no}번${p.no === S.activeUn ? ' (지금)' : ''}${p.v.hunt ? ' · 사냥' : ''}`)}</label>` : ''}
      ${S.lks.length ? `<label><span>링크 프리셋</span>${sel('hySelL', S.lks, HYT.lp, S.lAuto, (p) => `${p.no}번${p.no === S.activeLk ? ' (지금)' : ''}${p.v.hunt ? ' · 사냥' : ''}`)}</label>` : ''}
      <label><span>보스 방어율</span><select id="hyDef">${[[300, '300% (검밑솔급)'], [380, '380% (카링·대적자급)'], [400, '400%']].map(([v, t]) => `<option value="${v}" ${HYT.def == v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" id="hyKeep" ${HYT.keep ? 'checked' : ''}> 일반 몬스터·경험치 등 사냥용 포인트 남기기</label></div>
    ${huntSaved ? `<p class="small">${fromMe} 넥슨에는 지금 하이퍼 ${S.activeHy}번 · 장비 ${S.activeEq || '-'}번${S.activeAb ? ` · 어빌 ${S.activeAb}번` : ''}${S.activeUn ? ` · 유니온 ${S.activeUn}번` : ''}${S.activeLk ? ` · 링크 ${S.activeLk}번` : ''} 세팅으로 저장돼 있어서, 보스용으로 하이퍼 ${S.hp.no}번 · ${S.ep.no ? '장비 ' + S.ep.no + '번' : '지금 장비'}${S.ap ? ` · ${S.ap.no ? '어빌 ' + S.ap.no + '번' : '지금 어빌'}` : ''}${S.up ? ` · 유니온 ${S.up.no}번` : ''}${S.lp ? ` · 링크 ${S.lp.no}번` : ''}으로 바꿔서 계산했어요${S.swapped ? ` (장비 ${S.swapped}칸 바꿈)` : ''}.</p>` : ''}
    ${iedBox(m.C, mod, S.B)}
    <div class="tl-res"><h3>추천대로 바꾸면 보스 데미지 <span class="tl-big">${gain >= 0.0005 ? '+' + pct(gain, 2) : '거의 그대로'}</span></h3>
      <p class="small muted">포인트 ${n0(total)}${HYT.keep && fixedPts ? ` 중 사냥용 ${n0(fixedPts)} 빼고` : ''} · 추천 배분 ${n0(mod.opts.reduce((a, k) => a + hyCum(rec[k] || 0), 0))} 사용 · ${esc(cs.label || mod.mains.join('+'))} 기준 · 비교는 하이퍼 ${S.hp.no}번</p>
      <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>하이퍼 스탯</th><th class="n">${S.hp.no}번</th><th class="n">추천</th><th class="n">포인트</th><th class="n">수치</th></tr></thead><tbody>${rows}${fixedRows}</tbody></table></div>
      <details style="margin-top:8px"><summary class="small muted">계산에 쓴 스탯 (보스 세팅, 하이퍼 스탯 뺀 값)</summary><div class="small" style="margin-top:6px;line-height:1.8">
        ${[...mod.mains, ...mod.subs].map((s) => `${s} ${n0(B.st[s] - HYV.stat(mod.cur['stat:' + s] || 0))}`).join(' · ')} · 공격력 상수 ${n0(mod.base.F0)} (장비 공% ${mod.q}%) · 데미지+보공 ${mod.base.bd.toFixed(0)}% (보약 ${mod.X.bd}% 포함) · 실방무 ${mod.base.ied.toFixed(2)}% · 크뎀 ${mod.base.cd.toFixed(1)}% · 크확 ${mod.base.cr.toFixed(0)}%</div></details></div>
    <div class="tl-res"><h3>HEXA 스탯 메인으로 좋은 순서</h3>
      <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>스탯</th><th class="n">1레벨당 보스 데미지</th><th class="n">보공 1% 대비</th></tr></thead><tbody>
      ${hx.map((x, i) => `<tr><td>${i + 1}. ${esc(x.nm)}</td><td class="n">+${pct(x.g, 3)}</td><td class="n">${(x.g / base1).toFixed(2)}배</td></tr>`).join('')}</tbody></table></div>
      ${cores.length ? `<p class="small">지금 HEXA 스탯: ${cores.map((c) => `코어 ${c.i} 메인 <b>${esc(c.x.main)}</b> ${c.x.lv[0]}레벨`).join(' · ')}</p>` : ''}
      <p class="note">1레벨 기본 수치: 크뎀 0.35%, 보공 1%, 방무 1%, 데미지 0.75%, 공·마 5, 주력 스탯 100(% 미적용). 서브 스탯도 같은 순서로 좋아요.</p></div>
    <details><summary class="small muted">환산주스탯 같은 사이트와 결과가 다른 이유</summary><div class="note">
      · 넥슨 정보창은 로그아웃할 때 세팅이라, 사냥 세팅(드메 장비·사냥용 하이퍼·드메 어빌)으로 저장돼 있으면 그대로 계산하면 크게 달라져요. 그래서 위에서 보스용 프리셋을 골라 바꿔 계산해요.<br>
      · 세팅: 넥슨 정보창은 로그아웃 때 세팅이라, 장비·하이퍼·어빌·유니온 공격대·링크를 보스용 프리셋으로 바꿔서 계산해요. 유니온 사냥 프리셋(일몬·경험치)이면 보스용 방무 40%·크확이 빠져 있어서 결과가 크게 달라져요.<br>
      · 방무: 정보창 방무에는 스킬에 붙은 방무·코어 강화 방무·디버프가 없어요. 환산주스탯처럼 실방무 기준으로 계산하려고 38%를 곱으로 더하고, 보스전 보약 보공 20%를 넣어요. 끼워보기·비교도 같은 값으로 계산해요.<br>
      · 크확: 늘 켜 두는 버프(쓸만한 샤프 아이즈 등)의 크확은 더하고, 발할라처럼 극딜 때만 켜는 짧은 버프는 빼요.<br>
      · 보스 방어율: 300%와 380%에서 방무 가치가 꽤 달라요. 비교하는 사이트와 같은 값으로 맞추세요.<br>
      · 버프·스킬로 오르는 공격력%는 넥슨 정보창에 없어서 빠져요.</div></details>`;
  const set = (k, v) => { HYT[k] = v; LS.set('toolsHyper', HYT); drawHyper(el); };
  el.onchange = (e) => {
    const t = e.target;
    if (t.id === 'hyDef') set('def', Number(t.value));
    if (t.id === 'hyKeep') set('keep', t.checked);
    if (t.id === 'hySelH') set('hp', t.value);
    if (t.id === 'hySelE') set('ep', t.value);
    if (t.id === 'hySelA') set('ap', t.value);
    if (t.id === 'hySelU') set('up', t.value);
    if (t.id === 'hySelL') set('lp', t.value);
  };
  el.oninput = el.onclick = null;
}

// ======================================================================
// 전투력 · 레벨 추이
// ======================================================================
const HS = Object.assign({ days: 30 }, LS.get('toolsHistOpt', {}));
function lineChart(box, pts, fmt, color, aria) {   // pts: [{ day, v, tip }] — 한 줄짜리 추이 그래프 + 마우스 올리면 값
  const W = Math.max(320, box.clientWidth || 640), H = 190, L = 64, R = 14, Tp = 10, B = 24;
  const ts = pts.map((p) => Date.parse(p.day + 'T00:00:00+09:00')), t0 = ts[0], t1 = ts[ts.length - 1];
  let lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  if (hi - lo < Math.abs(hi) * 0.002 + 1e-9) { const d = Math.abs(hi) * 0.01 || 1; lo -= d; hi += d; }
  const yt = M.niceTicks(lo, hi);
  const x = (t) => L + (W - L - R) * (t1 === t0 ? 0.5 : (t - t0) / (t1 - t0));
  const y = (v) => Tp + (H - Tp - B) * (1 - (v - yt.lo) / (yt.hi - yt.lo));
  const s = [];
  for (const v of yt.ticks) s.push(`<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--sub)">${fmt(v)}</text>`);
  const step = Math.max(1, Math.ceil(pts.length / 6));
  pts.forEach((p, i) => { if (i % step === 0 || i === pts.length - 1) s.push(`<text x="${x(ts[i]).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}" font-size="11" fill="var(--sub)">${p.day.slice(5).replace('-', '/')}</text>`); });
  if (pts.length > 1) s.push(`<path d="${pts.map((p, i) => `${i ? 'L' : 'M'}${x(ts[i]).toFixed(1)},${y(p.v).toFixed(1)}`).join('')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`);
  pts.forEach((p, i) => s.push(`<circle cx="${x(ts[i]).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4" fill="${color}" stroke="var(--card)" stroke-width="2"/>`));
  s.push(`<line class="xh" y1="${Tp}" y2="${H - B}" stroke="var(--sub)" stroke-dasharray="3 3" visibility="hidden"/><rect class="hit" x="${L - 6}" y="${Tp}" width="${W - L - R + 12}" height="${H - Tp - B}" fill="transparent"/>`);
  box.innerHTML = `<svg class="chart" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(aria)}">${s.join('')}</svg><div class="chart-tip" hidden></div>`;
  const svg = box.querySelector('svg'), tip = box.querySelector('.chart-tip'), xh = svg.querySelector('.xh'), hit = svg.querySelector('.hit');
  hit.onmousemove = (e) => {
    const r = svg.getBoundingClientRect(), mx = (e.clientX - r.left) * (W / r.width);
    let k = 0; for (let i = 1; i < pts.length; i++) if (Math.abs(x(ts[i]) - mx) < Math.abs(x(ts[k]) - mx)) k = i;
    const px = x(ts[k]); xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
    tip.hidden = false; tip.innerHTML = `<b>${pts[k].day}</b><br>${pts[k].tip}`;
    const bx = box.getBoundingClientRect(); tip.style.left = Math.min(bx.width - 170, Math.max(0, px * r.width / W + 12)) + 'px'; tip.style.top = '8px';
  };
  hit.onmouseleave = () => { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); };
}
async function drawHist(el) {
  const m = me();
  el.innerHTML = `<h2>전투력 · 레벨 추이</h2>
    <p class="note">넥슨 오픈API의 날짜별 조회로 지난 날짜의 레벨·경험치·전투력을 가져와 그래프로 보여줘요(어제까지, 넥슨은 2023년 12월 21일부터 기록이 있어요). 한 번 가져온 날짜는 사이트에 저장돼서 다음엔 바로 나와요. 기간이 길면 며칠 간격으로 찍어요.</p>`;
  if (!m) return needMe(el, '불러온 캐릭터의 지난 기록을 가져와요.');
  el.innerHTML += `<div class="tl-chips">${[[14, '2주'], [30, '30일'], [90, '90일'], [180, '180일']].map(([v, t]) => `<button data-hd="${v}" class="${HS.days === v ? 'on' : ''}">${t}</button>`).join('')}</div><div id="hsOut"><p class="muted">불러오는 중… (처음엔 10초쯤 걸려요)</p></div>`;
  el.onclick = (e) => { const b = e.target.closest('[data-hd]'); if (b) { HS.days = Number(b.dataset.hd); LS.set('toolsHistOpt', HS); drawHist(el); } };
  el.oninput = el.onchange = null;
  if (M.DEMO) { $('#hsOut').innerHTML = '<p class="muted">데모 모드에서는 못 불러와요</p>'; return; }
  let j;
  try {
    const r = await fetch(M.fnUrl('maple-hist') + `?name=${encodeURIComponent(m.name)}&days=${HS.days}`);
    j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || '불러오지 못했어요');
  } catch (e) { if ($('#hsOut')) $('#hsOut').innerHTML = `<b class="err">${esc(e.message)}</b>`; return; }
  const out = $('#hsOut'); if (!out || T.tab !== 'hist') return;
  const rows = (j.rows || []).map((r) => ({ day: r.day, level: Number(r.level), exp: Number(r.exp) || 0, rate: Number(r.exp_rate) || 0, power: Number(r.power) || 0 }));
  // 오늘(지금 불러온 값)도 끝에 붙임
  const td = new Date(Date.parse(m.C.fetched_at || Date.now()) + KST).toISOString().slice(0, 10);   // 불러온 날 값도 붙임
  if (m.level && m.expRate != null && !rows.some((r) => r.day >= td)) rows.push({ day: td, level: m.level, exp: Number(m.exp) || 0, rate: Number(m.expRate) || 0, power: m.power, now: true });
  LS.set('toolsHist', { name: m.name, rows: rows.filter((r) => r.level) });
  if (rows.length < 2) { out.innerHTML = '<p class="muted">기록이 부족해요.</p>'; return; }
  const a = rows[0], b = rows[rows.length - 1], days = Math.max(1, (Date.parse(b.day) - Date.parse(a.day)) / 864e5);
  const lvF = (r) => r.level + r.rate / 100;
  const pw = rows.filter((r) => r.power > 0), pa = pw[0], pb = pw[pw.length - 1];
  const g = a.level >= 200 && b.level < 300 ? expCum(b.level, b.exp) - expCum(a.level, a.exp) : null;
  out.innerHTML = `<div class="kpis">
      <div class="kpi"><div class="k">레벨 (${a.day.slice(5)} → ${b.day.slice(5)})</div><div class="v">${a.level} → ${b.level}</div><div class="small muted">${a.rate.toFixed(2)}% → ${b.rate.toFixed(2)}%</div></div>
      ${g != null ? `<div class="kpi"><div class="k">하루 평균 경험치</div><div class="v">${bigN(g / days)}</div><div class="small muted">지금 레벨의 ${expNeed(b.level) ? (g / days / expNeed(b.level) * 100).toFixed(2) + '%' : '-'}</div></div>` : ''}
      ${pa && pb ? `<div class="kpi"><div class="k">전투력</div><div class="v">${mesoC(pb.power)}</div><div class="small muted">${pb.power >= pa.power ? '▲' : '▼'} ${mesoC(Math.abs(pb.power - pa.power))} (${pct(pb.power / pa.power - 1)})</div></div>` : ''}
      ${g != null && b.level < 300 ? `<div class="kpi"><div class="k">이 속도면 다음 레벨</div><div class="v">${n0(Math.ceil(expNeed(b.level) * (1 - b.rate / 100) / (g / days)))}일 뒤</div></div>` : ''}
    </div>
    ${j.note ? `<p class="small muted">${esc(j.note)}</p>` : ''}
    <h3 style="font-size:14px;margin:12px 0 4px">레벨 (경험치 % 포함)</h3><div class="chartwrap" id="hsLv"></div>
    ${pw.length > 1 ? '<h3 style="font-size:14px;margin:12px 0 4px">전투력</h3><div class="chartwrap" id="hsPw"></div>' : ''}
    <details style="margin-top:8px"><summary class="small muted">날짜별 표</summary><div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>날짜</th><th class="n">레벨</th><th class="n">경험치</th><th class="n">전투력</th></tr></thead>
    <tbody>${rows.slice().reverse().map((r) => `<tr><td>${r.day}${r.now ? ' (지금)' : ''}</td><td class="n">${r.level}</td><td class="n">${r.rate.toFixed(3)}%</td><td class="n">${r.power ? mesoC(r.power) : '-'}</td></tr>`).join('')}</tbody></table></div></details>`;
  lineChart($('#hsLv'), rows.map((r) => ({ day: r.day, v: lvF(r), tip: `Lv.${r.level} (${r.rate.toFixed(3)}%)` })), (v) => v.toFixed(v % 1 ? 1 : 0), 'var(--s1)', '레벨 추이');
  if (pw.length > 1) lineChart($('#hsPw'), pw.map((r) => ({ day: r.day, v: r.power, tip: `전투력 ${n0(r.power)}` })), mesoC, 'var(--s2)', '전투력 추이');
}

// ---------------- 시작 ----------------
window.MVPTools = { render() {
  const C = CH.data, key = C ? C.name + '|' + (C.fetched_at || '') : '';
  if (C && C.name && !C.union && !CH.auto && !M.DEMO) {   // 예전에 받은 캐릭터(유니온·링크 없음)는 한 번 알아서 새로 받음
    CH.auto = true;
    M.charFetch(C.name, false).then((d) => { CH.data = d; LS.set('toolsChar', d); meBar(); draw(); }).catch(() => {});
  }
  if (C && LS.get('toolsCharApplied', '') !== key) { try { applyChar(); } catch (e) { console.error(e); } LS.set('toolsCharApplied', key); }
  shell(); draw();
} };
})();
