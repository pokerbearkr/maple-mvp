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

// ---------------- 도구 목록 ----------------
const TOOLS = [
  { id: 'price', g: '시세·메소', name: '장비 시세 그래프', sub: '판매완료 거래로 날짜별 가격' },
  { id: 'dmset', g: '시세·메소', name: '풀드메 최저가', sub: '드롭·메획 목표를 가장 싸게' },
  { id: 'payback', g: '시세·메소', name: '드메 본전', sub: '몇 시간 사냥하면 회수' },
  { id: 'ability', g: '강화', name: '어빌리티 기대값', sub: '드메 어빌 평균 명성치' },
  { id: 'buylog', g: '기록', name: '드메템 구매 기록', sub: '산 템과 쓴 돈' },
  { id: 'hunt', g: '기록', name: '사냥 기록·타이머', sub: '30분 타이머, 메소·조각' },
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
@media (max-width: 760px) {
  .tl-wrap { grid-template-columns: 1fr; }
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
    root.innerHTML = `<div class="tl-wrap"><nav class="tl-nav" aria-label="도구">${nav}</nav><div class="tl-main card" id="tlMain"></div></div>`;
    root.querySelector('.tl-nav').onclick = (e) => { const b = e.target.closest('[data-tl]'); if (b) { T.tab = b.dataset.tl; LS.set('toolsTab', T.tab); draw(); } };
  }
}
function draw() {
  for (const b of $$('.tl-nav [data-tl]')) b.classList.toggle('on', b.dataset.tl === T.tab);
  const el = $('#tlMain');
  stopTicker();
  el.onclick = el.oninput = el.onchange = null;
  const fn = { price: drawPrice, dmset: drawDmset, payback: drawPayback, ability: drawAbility, buylog: drawBuylog, hunt: drawHunt, boss: drawBoss }[T.tab];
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
    <div id="prOut"></div>`;
  favChips();
  rpc('equip_names', { p_group: group(), p_days: 365 }).then((rows) => {
    $('#prNames').innerHTML = (rows || []).map((r) => `<option value="${esc(r.name)}">${esc(r.cat || '')} · ${n0(r.n)}건</option>`).join('');
  }).catch(() => {});
  const read = () => Object.assign(PR, { name: $('#prName').value.trim(), days: Number($('#prDays').value), grade: $('#prGrade').value, lines: $('#prLines').value, smin: $('#prSmin').value, smax: $('#prSmax').value });
  $('#prGo').onclick = () => { read(); LS.set('toolsPrice', PR); loadPrice(); };
  $('#prName').onkeydown = (e) => { if (e.key === 'Enter') $('#prGo').click(); };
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
    <h3 style="font-size:14px;margin:14px 0 4px">이미 가진 템 <span class="muted small">(그 칸은 빼고 남은 줄만 계산)</span></h3>
    <div id="dsOwned"></div>
    <div class="tl-btns"><button class="tl-btn sm" id="dsAddOwn">+ 가진 템 추가</button><button class="tl-btn sm" id="dsFromLog">구매 기록에서 불러오기</button></div>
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
    <div class="tl-btns">${hl ? `<button class="tl-btn sm" id="pbFromHunt">내 사냥 기록 평균 넣기 (${hl.n}번)</button>` : ''}<button class="tl-btn sm" id="pbFromLog">구매 기록 합계 넣기</button></div>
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
    $('#pbOut').innerHTML = `<div class="tl-res"><h3>${PB.resell ? '되팔 때 손해만 회수' : '산 값 전부 회수'}: 회수할 금액 ${eok(need)}</h3>
      <div class="kpis">
        <div class="kpi"><div class="k">시간당 더 버는 메소 (한도 전)</div><div class="v">${mesoC(mesoH)}</div></div>
        <div class="kpi"><div class="k">시간당 조각 (판매가)</div><div class="v">${fragH.toFixed(1)}개 · ${fragP ? mesoC(fragWonH) : '조각 값을 넣어 주세요'}</div></div>
        <div class="kpi"><div class="k">하루 기본 메소 한도</div><div class="v">${mesoC(cap)} · ${isFinite(capH) ? capH.toFixed(1) + '시간' : '-'}</div></div>
        <div class="kpi"><div class="k">하루 ${PB.hours}시간이면 하루에</div><div class="v">${mesoC(perDay(PB.hours))}</div></div>
      </div>
      <p>하루 ${PB.hours}시간씩 하면 <b class="tl-big">${r ? Math.ceil(r.days) + '일' : '-'}</b> <span class="muted">(총 ${r ? Math.round(r.hours) : '-'}시간)</span></p>
      <p class="small muted">하루 메소 한도를 안 넘게 짧게 나눠서 하면 총 ${f ? Math.round(f) + '시간' : '-'}. 한도(${isFinite(capH) ? capH.toFixed(1) : '-'}시간)를 넘기면 그 뒤로는 조각 몫만 남아요.${PB.resell ? ` 되팔 때 손해 = 교환 불가 ${eok(PB.sunk * 1e8)} + 나머지 수수료 ${eok((cost - PB.sunk * 1e8) * fee)}.` : ''}</p></div>`;
  };
  el.oninput = calc; el.onchange = calc;
  el.onclick = (e) => {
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
    <div class="tl-btns"><button class="tl-btn pri" id="abGo">계산</button></div>
    <div id="abOut"></div>
    <details style="margin-top:12px"><summary class="small muted">쓴 확률과 비용</summary><div class="note">
      레전드리 어빌: 첫 줄 레전드리 100%, 2·3번째 줄 유니크 15% / 에픽 85% (고급 재설정은 레전드리 2% / 유니크 15% / 에픽 83%).<br>
      드롭·메획이 뜰 확률(각각): 레전드리 1.8501%, 유니크 1.8779%, 에픽 2.7804%. 같은 옵션은 두 줄에 동시에 안 떠요.<br>
      명성치 재설정: 잠금 없이 8,000, 1개 잠금 11,000. 고급 재설정: 잠금 없이 명성치 20,000 + 200만 메소, 1개 잠금 30,000 + 600만 메소.<br>출처: 메이플스토리 공식 홈페이지 확률 안내, 나무위키 어빌리티 문서.</div></details>`;
  $('#abGo').onclick = () => {
    Object.assign(AB, { goal: $('#abGoal').value, start: $('#abStart').value, have: $('#abHave').value }); LS.set('toolsAb', AB);
    const out = $('#abOut'); out.innerHTML = '<p class="muted">시뮬레이션 중…</p>';
    setTimeout(() => {
      const trials = AB.goal === 'L' ? 1500 : 6000;
      const r = abSim(AB.goal, AB.start, trials);
      const have = num(AB.have, 0);
      out.innerHTML = `<div class="tl-res"><h3>평균 <span class="tl-big">${n0(r.fame)}</span> 명성치 <span class="muted small">(${n0(r.n)}회${r.meso ? ' · 메소 ' + mesoC(r.meso) : ''})</span></h3>
        <div class="kpis"><div class="kpi"><div class="k">절반은 이 안에 끝남</div><div class="v">${n0(r.med)}</div></div><div class="kpi"><div class="k">운 나쁜 10%는</div><div class="v">${n0(r.p90)} 넘게</div></div>
        ${have ? `<div class="kpi"><div class="k">지금 명성치로</div><div class="v">${have >= r.fame ? '평균보다 넉넉' : have >= r.med ? '절반 확률로 됨' : '부족할 가능성 높음'}</div></div>` : ''}</div>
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
  const log = LS.get('toolsHunt', []).filter((r) => r.min > 0);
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
      <label>그때 메획 (%)<input data-f="mesoPct" type="number" placeholder="예: 40"></label>
      <label>솔 에르다 조각 (개)<input data-f="frag" type="number" placeholder="예: 7"></label>
      <label>그때 드롭률 (%)<input data-f="dropPct" type="number" placeholder="예: 119"></label>
    </div>
    <div class="tl-btns"><button class="tl-btn pri" id="hfSave">기록</button></div>
    ${avg ? `<div class="kpis"><div class="kpi"><div class="k">30분 기본 메소 (메획 0% 환산)</div><div class="v">${mesoC(avg.base30)}</div></div>
      <div class="kpi"><div class="k">30분 조각</div><div class="v">${avg.frag30 == null ? '-' : avg.frag30.toFixed(1) + '개'}</div></div>
      <div class="kpi"><div class="k">기록</div><div class="v">${avg.n}번</div></div></div>` : ''}
    <div class="tl-scroll"><table class="tl-tbl"><thead><tr><th>날짜</th><th>사냥터</th><th class="n">분</th><th class="n">메소</th><th class="n">메획</th><th class="n">조각</th><th class="n">드롭률</th><th></th></tr></thead>
    <tbody>${log.slice().reverse().map((r, k) => { const i = log.length - 1 - k; return `<tr><td>${esc(r.date)}</td><td>${esc(r.map || '')}</td><td class="n">${r.min}</td><td class="n">${mesoC(r.meso * 1e4)}</td><td class="n">${r.mesoPct || 0}%</td><td class="n">${r.frag ?? '-'}</td><td class="n">${r.dropPct ?? '-'}%</td><td><button class="tl-x" data-hdel="${i}">×</button></td></tr>`; }).join('') || '<tr><td colspan="8" class="muted">아직 없어요</td></tr>'}</tbody></table></div>
    <p class="note">기록이 쌓이면 드메 본전 계산기에서 "내 사냥 기록 평균 넣기"로 쓸 수 있어요.</p>`;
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
    if (!num(f.min) || !num(f.meso)) return toast('사냥 시간과 번 메소를 넣어 주세요');
    log.push({ date: f.date, map: f.map.trim(), min: num(f.min), meso: num(f.meso), mesoPct: num(f.mesoPct), frag: f.frag === '' ? null : num(f.frag), dropPct: f.dropPct === '' ? null : num(f.dropPct) });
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
    <div class="tl-btns"><input id="bcName" placeholder="캐릭터 이름" style="font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)"><button class="tl-btn pri" id="bcAdd">캐릭터 추가</button></div>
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

// ---------------- 시작 ----------------
window.MVPTools = { render() { shell(); draw(); } };
})();
