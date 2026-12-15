// 캐릭터 정보 탭 — 넥슨 오픈API로 볼 수 있는 캐릭터 정보를 한 화면에 (서버 maple-info, 경험치는 index.html의 경험치 그래프를 그대로 넣음)
(() => {
'use strict';
const M = window.MVP;
const { esc, n0, toast, LS } = M;
const $ = (s, el = document) => el.querySelector(s);
const num = (v) => { const x = Number(String(v ?? '').replace(/,/g, '')); return isFinite(x) ? x : 0; };
const root = () => $('#infoRoot');

const css = document.createElement('style');
css.textContent = `
  .if-bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .if-bar input { flex: 1; min-width: 160px; }
  .if-recent { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
  .if-recent button { font-size: 12px; padding: 3px 10px; border-radius: 99px; border: 1px solid var(--line); background: var(--card); color: var(--ink); cursor: pointer; }
  .if-prof { display: grid; grid-template-columns: 150px 1fr; gap: 16px; align-items: center; }
  .if-img { position: relative; width: 150px; height: 150px; border-radius: 14px; background: radial-gradient(circle at 50% 60%, var(--accent-soft), transparent 70%); overflow: hidden; }
  /* 넥슨 캐릭터 그림은 300×300 안에 캐릭터가 작게 있어서 가운데만 잘라 크게 보여줌 */
  .if-img img, .if-lkc .im img { position: absolute; left: 50%; top: 50%; max-width: none; max-height: none; image-rendering: pixelated; }
  .if-img img { width: 450px; height: 450px; transform: translate(-50%, -56%); }
  .if-name { font-size: 24px; font-weight: 800; letter-spacing: -.02em; }
  .if-sub { color: var(--sub); margin-top: 2px; }
  .if-lv { margin-top: 10px; display: flex; align-items: center; gap: 10px; }
  .if-lv b { font-size: 18px; }
  .if-exp { flex: 1; max-width: 360px; height: 8px; border-radius: 99px; background: var(--line); overflow: hidden; }
  .if-exp i { display: block; height: 100%; background: var(--accent); }
  .if-facts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
  .if-facts span { font-size: 12px; padding: 4px 10px; border: 1px solid var(--line); border-radius: 99px; font-variant-numeric: tabular-nums; }
  .if-facts span b { font-weight: 700; }
  .if-tabs { display: flex; gap: 6px; flex-wrap: wrap; margin: 2px 0 12px; }
  .if-tabs button { padding: 6px 13px; border-radius: 99px; border: 1px solid var(--line); background: var(--card); color: var(--ink); cursor: pointer; font-weight: 600; }
  .if-tabs button.on { background: var(--ink); color: var(--card); border-color: var(--ink); }
  .if-chips { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 10px; }
  .if-chips button { font-size: 12px; padding: 4px 11px; border-radius: 99px; border: 1px solid var(--line); background: var(--card); color: var(--ink); cursor: pointer; }
  .if-chips button.on { border-color: var(--accent); color: var(--accent-ink); background: var(--accent-soft); font-weight: 700; }
  .if-eq { display: grid; grid-template-columns: minmax(0, 330px) minmax(0, 1fr); gap: 16px; align-items: start; }
  .if-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .if-slot { position: relative; aspect-ratio: 1; border: 1px solid var(--line); border-radius: 10px; background: var(--bg); display: grid; place-items: center; cursor: pointer; padding: 0; }
  .if-slot.empty { cursor: default; opacity: .45; }
  .if-slot img { max-width: 70%; max-height: 70%; image-rendering: pixelated; }
  .if-slot .st { position: absolute; left: 3px; top: 2px; font-size: 10px; font-weight: 800; color: #e0a100; text-shadow: 0 0 2px var(--card); }
  .if-slot .nm { position: absolute; bottom: 2px; left: 0; right: 0; font-size: 9px; color: var(--sub); text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: 0 2px; }
  .if-slot.on { outline: 2px solid var(--accent); outline-offset: 1px; }
  .if-slot.g-레어 { border-color: #3b8fd9; } .if-slot.g-에픽 { border-color: #9b59d0; } .if-slot.g-유니크 { border-color: #e8a317; } .if-slot.g-레전드리 { border-color: #2fb15a; border-width: 2px; }
  .gc-레어 { color: #3b8fd9; } .gc-에픽 { color: #9b59d0; } .gc-유니크 { color: #d9940f; } .gc-레전드리 { color: #23a04d; }
  .if-det { border: 1px solid var(--line); border-radius: 12px; padding: 14px; min-height: 200px; }
  .if-det h4 { margin: 0; font-size: 16px; display: flex; align-items: center; gap: 8px; }
  .if-det h4 img { width: 36px; height: 36px; image-rendering: pixelated; }
  .if-det .stars { color: #e0a100; font-size: 12px; letter-spacing: 1px; margin-top: 6px; word-break: break-all; }
  .if-det .sec { margin-top: 12px; padding-top: 10px; border-top: 1px dashed var(--line); font-size: 13px; }
  .if-det .sec .t { font-size: 11px; font-weight: 700; color: var(--sub); margin-bottom: 4px; }
  .if-det .ln { line-height: 1.65; }
  .if-op { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; font-variant-numeric: tabular-nums; }
  .if-op .v b { font-weight: 700; } .if-op .v .a { color: #2e9e5b; } .if-op .v .e { color: #e8741c; } .if-op .v .x { color: #9b59d0; }
  .if-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 8px; }
  .if-card { border: 1px solid var(--line); border-radius: 10px; padding: 10px; display: flex; gap: 10px; align-items: center; }
  .if-card img { width: 34px; height: 34px; image-rendering: pixelated; flex: none; }
  .if-card .if-t { font-weight: 700; font-size: 13px; }
  .if-card .if-s { font-size: 12px; color: var(--sub); }
  .if-bar2 { height: 6px; border-radius: 99px; background: var(--line); overflow: hidden; margin-top: 5px; }
  .if-bar2 i { display: block; height: 100%; background: var(--accent); }
  .if-kv { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 0 18px; }
  .if-kv div { display: flex; justify-content: space-between; gap: 8px; padding: 5px 0; border-bottom: 1px solid var(--line); font-size: 13px; }
  .if-kv div span:first-child { color: var(--sub); white-space: nowrap; }
  .if-kv div span:last-child { font-variant-numeric: tabular-nums; font-weight: 600; text-align: right; }
  .if-h { font-size: 14px; font-weight: 800; margin: 16px 0 8px; }
  .if-h:first-child { margin-top: 0; }
  .if-list { display: grid; gap: 4px; font-size: 13px; }
  .if-note { font-size: 12px; color: var(--sub); margin-top: 10px; }
  .if-lk { display: grid; gap: 8px; }
  .if-lkc { display: grid; grid-template-columns: 132px 1fr; gap: 12px; border: 1px solid var(--line); border-radius: 12px; padding: 10px; cursor: pointer; text-align: left; background: var(--card); color: var(--ink); font: inherit; width: 100%; }
  .if-lkc:hover { border-color: var(--accent); }
  .if-lkc .im { position: relative; width: 132px; height: 132px; border-radius: 10px; background: var(--bg); overflow: hidden; }
  .if-lkc .im img { width: 375px; height: 375px; transform: translate(-50%, -56%); }
  .if-lkc .dt { font-weight: 700; font-size: 13px; }
  .if-lkc .dt span { font-weight: 400; color: var(--sub); }
  .if-chg { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
  .if-chg span { font-size: 11px; padding: 2px 8px; border-radius: 99px; background: var(--accent-soft); color: var(--accent-ink); }
  .if-chg span.off { background: var(--bg); color: var(--sub); }
  .if-icons { display: flex; flex-wrap: wrap; gap: 2px; margin-top: 6px; }
  .if-icons img { width: 24px; height: 24px; image-rendering: pixelated; }
  .if-lkd { margin-top: 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 2px 14px; font-size: 12px; }
  .if-lkd div { display: flex; gap: 6px; align-items: center; padding: 2px 0; }
  .if-lkd img { width: 22px; height: 22px; image-rendering: pixelated; flex: none; }
  @media (max-width: 760px) { .if-lkc { grid-template-columns: 100px 1fr; gap: 10px; } .if-lkc .im { width: 100px; height: 100px; } .if-lkc .im img { width: 300px; height: 300px; } }
  @media (max-width: 760px) {
    .if-prof { grid-template-columns: 110px 1fr; gap: 12px; } .if-img { width: 110px; height: 110px; } .if-img img { width: 330px; height: 330px; }
    .if-name { font-size: 20px; } .if-eq { grid-template-columns: 1fr; }
  }`;
document.head.appendChild(css);

// ---------------- 상태 ----------------
const S = { data: null, busy: false, err: '', tab: LS.get('infoTab', 'equip'), eqP: 'cur', cashP: 'cur', sel: null, hyP: null, abP: null };
const recent = () => LS.get('infoRecent', []);
const pushRecent = (n) => LS.set('infoRecent', [n, ...recent().filter((x) => x !== n)].slice(0, 8));
const defName = () => {
  const r = recent(); if (r[0]) return r[0];
  try { const t = JSON.parse(localStorage.getItem('mvp.toolsChar') || 'null'); if (t?.name) return t.name; } catch { /* 없음 */ }
  return LS.get('cvChar', null)?.name || '';
};

async function load(name, fresh) {
  name = String(name || '').trim();
  if (!name) return toast('캐릭터 이름을 넣어주세요');
  S.busy = true; S.err = ''; render();
  try {
    const r = await fetch(M.fnUrl('maple-info') + '?name=' + encodeURIComponent(name) + (fresh ? '&fresh=1' : ''));
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || '못 불러왔어요');
    if (!S.data || S.data.name !== j.name) Object.assign(S, { eqP: 'cur', cashP: 'cur', sel: null, hyP: null, abP: null });
    S.data = j; pushRecent(j.name); LS.set('infoName', j.name);
    if (j.note) toast(j.note);
  } catch (e) { S.err = e.message; }
  S.busy = false; render();
}

// ---------------- 장비 ----------------
const LAYOUT = [
  ['반지1', null, '모자', null, '엠블렘'],
  ['반지2', '펜던트', '얼굴장식', null, '뱃지'],
  ['반지3', '펜던트2', '눈장식', '귀고리', '훈장'],
  ['반지4', '무기', '상의', '어깨장식', '보조무기'],
  ['포켓 아이템', '벨트', '하의', '장갑', '망토'],
  [null, null, '신발', null, '기계 심장'],
];
const OPT = [['str', 'STR'], ['dex', 'DEX'], ['int', 'INT'], ['luk', 'LUK'], ['max_hp', '최대 HP'], ['max_mp', '최대 MP'], ['max_hp_rate', '최대 HP', '%'], ['max_mp_rate', '최대 MP', '%'],
  ['attack_power', '공격력'], ['magic_power', '마력'], ['armor', '방어력'], ['speed', '이동속도'], ['jump', '점프력'],
  ['boss_damage', '보스 몬스터 공격 시 데미지', '%'], ['ignore_monster_armor', '몬스터 방어율 무시', '%'], ['damage', '데미지', '%'], ['all_stat', '올스탯', '%'],
  ['equipment_level_decrease', '착용 레벨 감소']];
const eqList = () => {
  const e = S.data?.equip; if (!e) return [];
  return S.eqP === 'cur' ? e.items : (e.presets?.[S.eqP] || []);
};
function itemDetail(x) {
  if (!x) return `<div class="if-det muted">장비를 누르면 옵션이 여기에 나와요</div>`;
  const star = num(x.starforce), max = star > 25 ? 30 : 25;
  const stars = star ? `<div class="stars">${'★'.repeat(star)}<span style="opacity:.25">${'★'.repeat(Math.max(0, max - star))}</span> ${star}성</div>` : '';
  const T = x.item_total_option || {}, B = x.item_base_option || {}, A = x.item_add_option || {}, E = x.item_etc_option || {}, F = x.item_starforce_option || {}, X = x.item_exceptional_option || {};
  const rows = OPT.filter(([k]) => num(T[k])).map(([k, l, u = '']) => {
    const parts = [[B[k], ''], [A[k], 'a'], [num(E[k]) + num(F[k]), 'e'], [X[k], 'x']].filter(([v]) => num(v));
    const brk = parts.length > 1 || (parts[0] && parts[0][1]) ? ` <span class="muted">(${parts.map(([v, c]) => `<span class="${c}">${num(v)}${u}</span>`).join(' + ')})</span>` : '';
    return `<span>${l}</span><span class="v"><b>+${num(T[k])}${u}</b>${brk}</span>`;
  }).join('');
  const pot = (g, lines, t) => g ? `<div class="sec"><div class="t">${t} <span class="gc-${esc(g)}">${esc(g)}</span></div>${lines.filter(Boolean).map((l) => `<div class="ln">${esc(l)}</div>`).join('')}</div>` : '';
  const misc = [
    x.scroll_upgrade ? `주문서 ${x.scroll_upgrade}번` : '', x.scroll_upgradeable_count ? `업그레이드 가능 ${x.scroll_upgradeable_count}번` : '',
    x.cuttable_count && x.cuttable_count !== '255' ? `가위 ${x.cuttable_count}번` : '', x.golden_hammer_flag === '적용' ? '황금망치 적용' : '',
    x.special_ring_level ? `특수 반지 ${x.special_ring_level}레벨` : '', x.date_expire ? `기간 ${esc(String(x.date_expire).slice(0, 10))}까지` : '',
  ].filter(Boolean);
  return `<div class="if-det">
    <h4>${x.item_icon ? `<img src="${esc(x.item_icon)}" alt="">` : ''}<span>${esc(x.item_name || '')}${x.item_shape_name && x.item_shape_name !== x.item_name ? `<div class="small muted">외형: ${esc(x.item_shape_name)}</div>` : ''}</span></h4>
    <div class="small muted" style="margin-top:4px">${esc(x.item_equipment_slot || x.item_equipment_part || '')}${B.base_equipment_level ? ` · 착용 레벨 ${B.base_equipment_level}` : ''}</div>
    ${stars}
    ${rows ? `<div class="sec"><div class="t">옵션 <span class="muted" style="font-weight:400">(기본 + <span style="color:#2e9e5b">추옵</span> + <span style="color:#e8741c">강화</span> + <span style="color:#9b59d0">익셉셔널</span>)</span></div><div class="if-op">${rows}</div></div>` : ''}
    ${pot(x.potential_option_grade, [x.potential_option_1, x.potential_option_2, x.potential_option_3], '잠재능력')}
    ${pot(x.additional_potential_option_grade, [x.additional_potential_option_1, x.additional_potential_option_2, x.additional_potential_option_3], '에디셔널 잠재능력')}
    ${x.soul_name ? `<div class="sec"><div class="t">소울</div><div class="ln">${esc(x.soul_name)}</div><div class="ln muted">${esc(x.soul_option || '')}</div></div>` : ''}
    ${misc.length ? `<div class="sec small muted">${misc.join(' · ')}</div>` : ''}
  </div>`;
}
function equipHtml() {
  const e = S.data.equip;
  if (!e) return '<p class="muted">장비 정보를 못 받았어요</p>';
  const list = eqList(), bySlot = new Map(list.map((x) => [x.item_equipment_slot, x]));
  const sel = S.sel && bySlot.get(S.sel);
  const chips = [['cur', `지금 낀 장비${e.preset ? ` (${e.preset}번)` : ''}`], ...[1, 2, 3].filter((i) => (e.presets?.[i] || []).length).map((i) => [String(i), `프리셋 ${i}`])];
  const grid = LAYOUT.flat().map((slot) => {
    if (!slot) return '<div></div>';
    const x = bySlot.get(slot);
    if (!x) return `<div class="if-slot empty" title="${esc(slot)}"><span class="nm">${esc(slot)}</span></div>`;
    return `<button class="if-slot g-${esc(x.potential_option_grade || '')}${S.sel === slot ? ' on' : ''}" data-ifslot="${esc(slot)}" title="${esc(x.item_name)}">
      ${num(x.starforce) ? `<span class="st">★${num(x.starforce)}</span>` : ''}${x.item_icon ? `<img src="${esc(x.item_icon)}" alt="" loading="lazy">` : ''}<span class="nm">${esc(slot)}</span></button>`;
  }).join('');
  const extra = list.filter((x) => !LAYOUT.flat().includes(x.item_equipment_slot));
  const sumStar = list.reduce((a, x) => a + num(x.starforce), 0);
  const sets = (S.data.sets || []).filter((s) => num(s.count) > 0);
  return `<div class="if-chips">${chips.map(([k, l]) => `<button data-ifeqp="${k}" class="${S.eqP === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div class="if-eq"><div><div class="if-grid">${grid}</div>
      ${extra.length ? `<div class="if-grid" style="margin-top:6px">${extra.map((x) => `<button class="if-slot g-${esc(x.potential_option_grade || '')}${S.sel === x.item_equipment_slot ? ' on' : ''}" data-ifslot="${esc(x.item_equipment_slot)}" title="${esc(x.item_name)}">${x.item_icon ? `<img src="${esc(x.item_icon)}" alt="">` : ''}<span class="nm">${esc(x.item_equipment_slot)}</span></button>`).join('')}</div>` : ''}
      <div class="if-note">스타포스 합계 ${sumStar}성 · 테두리 색 = 잠재능력 등급</div></div>
      <div>${itemDetail(sel)}</div></div>
    ${e.title ? `<div class="if-h">칭호</div><div class="if-card" style="max-width:520px">${e.title.icon ? `<img src="${esc(e.title.icon)}" alt="">` : ''}<div><div class="if-t">${esc(e.title.name || '')}</div><div class="if-s" style="white-space:pre-line">${esc(e.title.desc || '')}</div></div></div>` : ''}
    ${sets.length ? `<div class="if-h">세트 효과</div><div class="if-cards">${sets.map((s) => `<div class="if-card" style="display:block"><div class="if-t">${esc(s.name)} <span class="muted">${num(s.count)}세트</span></div>${(s.effects || []).map((f) => `<div class="if-s" style="margin-top:3px"><b>${num(f.n)}세트</b> ${esc(f.opt || '')}</div>`).join('')}</div>`).join('')}</div>` : ''}`;
}

// ---------------- 코디 ----------------
const BEAUTY = (o, k) => {
  if (!o) return '';
  if (typeof o === 'string') return esc(o);
  const nm = o[`${k}_name`] || o.name || '';
  const mix = o.mix_color ? ` (${esc(o.base_color || '')} ${100 - num(o.mix_rate)}% + ${esc(o.mix_color)} ${num(o.mix_rate)}%)` : o.base_color ? ` (${esc(o.base_color)})` : '';
  const skin = k === 'skin' && (o.color_style || o.hue != null) ? ` <span class="muted">${esc(o.color_style || '')}${o.hue != null ? ` 색조 ${o.hue}·채도 ${o.saturation}·명도 ${o.brightness}` : ''}</span>` : '';
  return `${esc(nm)}${mix}${skin}`;
};
function cashHtml() {
  const c = S.data.cash, b = S.data.beauty;
  const list = !c ? [] : S.cashP === 'cur' ? (c.base || []) : (c.presets?.[S.cashP] || []);
  const chips = c ? [['cur', `지금 코디${c.preset ? ` (${c.preset}번)` : ''}`], ...[1, 2, 3].filter((i) => (c.presets?.[i] || []).length).map((i) => [String(i), `프리셋 ${i}`])] : [];
  return `${chips.length ? `<div class="if-chips">${chips.map(([k, l]) => `<button data-ifcashp="${k}" class="${S.cashP === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
    ${list.length ? `<div class="if-cards">${list.map((x) => `<div class="if-card">${x.icon ? `<img src="${esc(x.icon)}" alt="" loading="lazy">` : ''}<div><div class="if-t">${esc(x.name || '')}</div>
      <div class="if-s">${esc(x.slot || x.part || '')}${x.label ? ` · ${esc(x.label)}` : ''}${x.expire ? ` · ${esc(String(x.expire).slice(0, 10))}까지` : ''}</div>
      ${(x.opts || []).length ? `<div class="if-s">${x.opts.map((o) => `${esc(o.option_type)} +${esc(o.option_value)}`).join(', ')}</div>` : ''}
      ${x.coloring ? `<div class="if-s">컬러링 프리즘 적용</div>` : ''}</div></div>`).join('')}</div>` : '<p class="muted">코디 정보가 없어요</p>'}
    ${c && (c.addBase || []).length ? `<div class="if-h">추가 코디 (제로·엔젤릭버스터 등)</div><div class="if-cards">${c.addBase.map((x) => `<div class="if-card">${x.icon ? `<img src="${esc(x.icon)}" alt="">` : ''}<div><div class="if-t">${esc(x.name || '')}</div><div class="if-s">${esc(x.slot || '')}</div></div></div>`).join('')}</div>` : ''}
    ${b ? `<div class="if-h">헤어 · 성형 · 피부</div><div class="if-kv"><div><span>헤어</span><span>${BEAUTY(b.hair, 'hair') || '-'}</span></div><div><span>성형</span><span>${BEAUTY(b.face, 'face') || '-'}</span></div><div><span>피부</span><span>${BEAUTY(b.skin, 'skin') || '-'}</span></div></div>` : ''}
    <div id="ifLook">${lookHtml()}</div>`;
}

// ---------------- 코디 기록 (maple-look: 날마다 코디를 받아 바뀐 날만) ----------------
const LK = { name: '', periods: [], left: 0, first: '', busy: false, err: '', open: new Set(), all: false, at: 0 };
const bStr = (v) => { const [n, b, m, r] = String(v || '').split('|'); return n ? `${n}${m ? ` (${b} ${100 - Number(r || 0)}% + ${m} ${r}%)` : ''}` : '-'; };
const lkDay = (d) => { const t = new Date(d + 'T00:00:00+09:00'); return `${t.getFullYear()}.${t.getMonth() + 1}.${t.getDate()}`; };
function lkChanges(p, old) {
  if (!old) return [['기록 처음', 1]];
  const om = new Map(old.c.map((x) => [x[0], x])), nm = new Map(p.c.map((x) => [x[0], x])), out = [];
  for (const [slot, x] of nm) { const o = om.get(slot); if (!o) out.push([`${slot}: ${x[1]}`]); else if (o[1] !== x[1]) out.push([`${slot}: ${x[1]}`]); else if (o[3] !== x[3]) out.push([`${slot} 컬러링 변경`]); }
  for (const [slot] of om) if (!nm.has(slot)) out.push([`${slot} 벗음`, 1]);
  if (p.h !== old.h) out.push([`헤어: ${bStr(p.h)}`]);
  if (p.f !== old.f) out.push([`성형: ${bStr(p.f)}`]);
  if (p.s !== old.s) out.push([`피부: ${p.s || '-'}`]);
  return out;
}
function lookHtml() {
  const ps = LK.periods, list = ps.map((p, i) => ({ p, chg: lkChanges(p, ps[i - 1]), i })).reverse();
  const shown = LK.all ? list : list.slice(0, 20);
  const status = LK.busy ? `넥슨에서 날짜별 코디를 받는 중…${LK.left ? ` (남은 날짜 ${n0(LK.left)}일)` : ''}` : LK.err ? LK.err : LK.left ? `아직 ${n0(LK.left)}일 못 받았어요 — 다시 열면 이어서 받아요` : '';
  return `<div class="if-h">코디 기록 <span class="muted" style="font-weight:600">${ps.length ? `모습 ${ps.length}가지${LK.first ? ` · ${lkDay(LK.first)}부터` : ''}` : ''}</span></div>
    ${status ? `<p class="small ${LK.err && !LK.busy ? 'bad' : 'muted'}" style="margin:0 0 8px">${esc(status)}</p>` : ''}
    ${!ps.length && !LK.busy ? '<p class="muted">코디 기록이 없어요</p>' : ''}
    <div class="if-lk">${shown.map(({ p, chg, i }) => `<button class="if-lkc" data-iflk="${i}">
      <div class="im">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : ''}</div>
      <div style="min-width:0"><div class="dt">${p.from === p.to ? lkDay(p.from) : `${lkDay(p.from)} ~ ${lkDay(p.to)}`} <span>· ${n0(p.n)}일${i === ps.length - 1 ? ' · 최근 모습' : ''}</span></div>
        <div class="if-chg">${chg.slice(0, 8).map(([t, off]) => `<span class="${off ? 'off' : ''}">${esc(t)}</span>`).join('')}${chg.length > 8 ? `<span class="off">+${chg.length - 8}</span>` : ''}</div>
        ${LK.open.has(i) ? `<div class="if-lkd">${p.c.map((x) => `<div>${x[2] ? `<img src="${esc(x[2])}" alt="">` : ''}<span><span class="muted">${esc(x[0])}</span> ${esc(x[1])}${x[3] ? ` <span class="muted">(컬러링)</span>` : ''}</span></div>`).join('')}
          <div><span><span class="muted">헤어</span> ${esc(bStr(p.h))}</span></div><div><span><span class="muted">성형</span> ${esc(bStr(p.f))}</span></div><div><span><span class="muted">피부</span> ${esc(p.s || '-')}</span></div></div>`
        : `<div class="if-icons">${p.c.filter((x) => x[2]).map((x) => `<img src="${esc(x[2])}" alt="" title="${esc(x[0] + ' · ' + x[1])}" loading="lazy">`).join('')}</div>`}
      </div></button>`).join('')}</div>
    ${list.length > shown.length ? `<div style="text-align:center;margin-top:8px"><button class="btn" data-iflkall="1">전부 보기 (${list.length}개)</button></div>` : ''}`;
}
const lkPaint = () => { const el = $('#ifLook'); if (el) el.innerHTML = lookHtml(); };
async function lookLoad(name) {
  if (LK.busy) return;
  if (LK.name !== name) Object.assign(LK, { periods: [], open: new Set(), all: false, left: 0, first: '' });
  Object.assign(LK, { name, busy: true, err: '', at: Date.now() });
  lkPaint();
  let prevLeft = Infinity;
  for (let k = 0; k < 12; k++) {
    if (LK.name !== name || S.data?.name !== name) break;
    try {
      const r = await fetch(M.fnUrl('maple-look') + '?name=' + encodeURIComponent(name));
      const j = await r.json().catch(() => ({}));
      if (!r.ok || j.error) throw new Error(j.error || '코디 기록을 못 불러왔어요');
      LK.periods = j.periods || []; LK.left = j.left || 0; LK.first = j.first || '';
      if (j.note) LK.err = j.note;
      lkPaint();
      if (!LK.left || j.note || !j.used || LK.left >= prevLeft) break;
      prevLeft = LK.left;
    } catch (e) { LK.err = e.message; break; }
  }
  LK.busy = false; lkPaint();
}

// ---------------- 심볼 ----------------
function symbolHtml() {
  const list = S.data.symbols || [];
  if (!list.length) return '<p class="muted">심볼이 없어요</p>';
  const groups = [['아케인심볼', (n) => /아케인/.test(n)], ['어센틱심볼', (n) => /어센틱/.test(n) && !/그랜드/.test(n)], ['그랜드 어센틱심볼', (n) => /그랜드/.test(n)]];
  return groups.map(([g, f]) => {
    const xs = list.filter((x) => f(x.name || '')); if (!xs.length) return '';
    const force = xs.reduce((a, x) => a + num(x.force), 0);
    return `<div class="if-h">${g} <span class="muted" style="font-weight:600">${g.startsWith('아케인') ? '아케인포스' : '어센틱포스'} ${n0(force)}</span></div>
      <div class="if-cards">${xs.map((x) => { const full = !x.need || num(x.level) >= (/아케인/.test(x.name) ? 20 : 11); const p = full ? 100 : Math.min(100, x.growth / x.need * 100);
        return `<div class="if-card">${x.icon ? `<img src="${esc(x.icon)}" alt="">` : ''}<div style="flex:1;min-width:0"><div class="if-t">${esc(String(x.name).replace(/^(아케인심볼|어센틱심볼|그랜드 어센틱심볼) ?: ?/, ''))} <span class="muted">Lv.${x.level}</span></div>
          <div class="if-s">포스 ${n0(x.force)}${x.stat ? ' · ' + Object.entries(x.stat).filter(([k]) => !/HP/.test(k) || Object.keys(x.stat).length === 1).map(([k, v]) => `${k} ${esc(String(v))}`).join(' · ') : ''}</div>
          <div class="if-bar2"><i style="width:${p.toFixed(0)}%"></i></div><div class="if-s">${full ? '최대 레벨' : `성장 ${n0(x.growth)} / ${n0(x.need)}`}</div></div></div>`; }).join('')}</div>`;
  }).join('');
}

// ---------------- 스탯 ----------------
function statHtml() {
  const d = S.data, hy = d.hyper, ab = d.ability, pr = d.propensity;
  const hyP = S.hyP ?? (hy ? hy.preset : 1), abP = S.abP ?? 'cur';
  const hyList = hy ? (hy.presets?.[hyP - 1]?.stats || []) : [];
  const abInfo = !ab ? [] : abP === 'cur' ? ab.info : (ab.presets?.[abP - 1]?.info || []);
  const abGrade = !ab ? '' : abP === 'cur' ? ab.grade : (ab.presets?.[abP - 1]?.grade || '');
  return `<div class="if-h">캐릭터 스탯</div>
    <div class="if-kv">${(d.stat || []).filter((x) => x.v != null && x.v !== '').map((x) => `<div><span>${esc(x.n)}</span><span>${esc(/^\d+$/.test(String(x.v)) ? n0(num(x.v)) : String(x.v))}</span></div>`).join('')}${d.ap != null ? `<div><span>남은 AP</span><span>${esc(String(d.ap))}</span></div>` : ''}</div>
    ${hy ? `<div class="if-h">하이퍼 스탯 <span class="muted" style="font-weight:600">지금 ${hy.preset}번${hy.remain != null ? ` · 남은 포인트 ${esc(String(hy.remain))}` : ''}</span></div>
      <div class="if-chips">${[1, 2, 3].map((i) => `<button data-ifhy="${i}" class="${hyP === i ? 'on' : ''}">프리셋 ${i}${hy.preset === i ? ' (지금)' : ''}</button>`).join('')}</div>
      <div class="if-kv">${hyList.map((x) => `<div><span>${esc(x.type)} <span class="muted">Lv.${x.level}</span></span><span>${esc(x.inc || '')}</span></div>`).join('') || '<div><span class="muted">찍은 하이퍼 스탯이 없어요</span><span></span></div>'}</div>` : ''}
    ${ab ? `<div class="if-h">어빌리티 <span class="muted" style="font-weight:600">${ab.fame != null ? `명성치 ${n0(num(ab.fame))}` : ''}</span></div>
      <div class="if-chips"><button data-ifab="cur" class="${abP === 'cur' ? 'on' : ''}">지금${ab.preset ? ` (${ab.preset}번)` : ''}</button>${[1, 2, 3].filter((i) => ab.presets?.[i - 1]).map((i) => `<button data-ifab="${i}" class="${abP === i ? 'on' : ''}">프리셋 ${i}</button>`).join('')}</div>
      <div class="if-list">${abGrade ? `<div class="gc-${esc(abGrade)}" style="font-weight:700">${esc(abGrade)}</div>` : ''}${abInfo.map((x) => `<div><span class="gc-${esc(x.grade)}">●</span> ${esc(x.value)}</div>`).join('')}</div>` : ''}
    ${pr ? `<div class="if-h">성향</div><div class="if-cards">${Object.entries(pr).map(([k, v]) => `<div class="if-card" style="display:block"><div class="if-t">${esc(k)} <span class="muted">Lv.${num(v)}</span></div><div class="if-bar2"><i style="width:${Math.min(100, num(v))}%"></i></div></div>`).join('')}</div>` : ''}`;
}

// ---------------- 스킬 (HEXA·V·링크) ----------------
function skillHtml() {
  const d = S.data;
  const hx = (d.hexa || []).filter((x) => x.level > 0);
  const hs = (d.hexaStat || []).map((a) => a?.[0]).filter(Boolean);
  const vm = d.vmatrix?.cores || [];
  const lk = d.link;
  return `${hx.length ? `<div class="if-h">HEXA 코어</div><div class="if-cards">${hx.map((x) => `<div class="if-card" style="display:block"><div class="if-t">${esc(x.name)} <span class="muted">Lv.${x.level}</span></div><div class="if-s">${esc(x.type || '')}</div><div class="if-bar2"><i style="width:${(x.level / 30 * 100).toFixed(0)}%"></i></div></div>`).join('')}</div>` : ''}
    ${hs.length ? `<div class="if-h">HEXA 스탯</div><div class="if-cards">${hs.map((x, i) => `<div class="if-card" style="display:block"><div class="if-t">HEXA 스탯 ${['I', 'II', 'III'][i] || i + 1} <span class="muted">${x.grade ? `${x.grade}등급` : ''}</span></div>
      <div class="if-s">${esc(x.main || '')} Lv.${x.lv[0]}</div><div class="if-s">${esc(x.s1 || '')} Lv.${x.lv[1]} · ${esc(x.s2 || '')} Lv.${x.lv[2]}</div></div>`).join('')}</div>` : ''}
    ${vm.length ? `<div class="if-h">V 매트릭스 <span class="muted" style="font-weight:600">코어 ${vm.length}개${d.vmatrix.point != null ? ` · 남은 강화 포인트 ${esc(String(d.vmatrix.point))}` : ''}</span></div>
      <div class="if-cards">${vm.slice().sort((a, b) => b.level + b.slotLv - (a.level + a.slotLv)).map((x) => `<div class="if-card" style="display:block"><div class="if-t">${esc(x.name)} <span class="muted">Lv.${x.level}${x.slotLv ? ` +${x.slotLv}` : ''}</span></div><div class="if-s">${esc(x.type || '')}${x.skills.length > 1 ? ' · ' + x.skills.map(esc).join(' / ') : ''}</div></div>`).join('')}</div>` : ''}
    ${lk ? `<div class="if-h">링크 스킬</div><div class="if-cards">${[...(lk.mine ? [{ ...lk.mine, mine: true }] : []), ...(lk.cur || [])].map((x) => `<div class="if-card">${x.icon ? `<img src="${esc(x.icon)}" alt="">` : ''}<div><div class="if-t">${esc(x.name)} <span class="muted">Lv.${esc(String(x.level ?? ''))}${x.mine ? ' · 내 링크' : ''}</span></div><div class="if-s" style="white-space:pre-line">${esc(x.eff || '')}</div></div></div>`).join('')}</div>` : ''}
    ${!hx.length && !vm.length && !lk ? '<p class="muted">스킬 정보가 없어요</p>' : ''}`;
}

// ---------------- 펫·안드로이드 ----------------
function petHtml() {
  const d = S.data, pets = d.pets || [], an = d.android;
  return `${pets.length ? `<div class="if-h">펫</div><div class="if-cards">${pets.map((p) => `<div class="if-card" style="align-items:flex-start">${p.icon ? `<img src="${esc(p.icon)}" alt="">` : ''}<div><div class="if-t">${esc(p.nick || p.name)} <span class="muted">${p.nick && p.nick !== p.name ? esc(p.name) : ''}</span></div>
      <div class="if-s">${esc(p.type || '')}${p.expire ? ` · ${esc(String(p.expire).slice(0, 10))}까지` : ''}</div>
      ${p.equip ? `<div class="if-s">장비: ${esc(p.equip.name || '')}${p.equip.upgrade ? ` (+${esc(String(p.equip.upgrade))})` : ''}${(p.equip.opts || []).length ? ' · ' + p.equip.opts.map((o) => `${esc(o.option_type)} +${esc(o.option_value)}`).join(', ') : ''}</div>` : ''}
      ${(p.skills || []).length ? `<div class="if-s">스킬: ${p.skills.map(esc).join(', ')}</div>` : ''}
      ${p.auto ? `<div class="if-s">자동 스킬: ${[p.auto.skill_1, p.auto.skill_2].filter(Boolean).map(esc).join(', ') || '-'}</div>` : ''}</div></div>`).join('')}</div>` : '<p class="muted">펫이 없어요</p>'}
    ${an ? `<div class="if-h">안드로이드</div><div class="if-card" style="max-width:560px;align-items:flex-start">${an.icon ? `<img src="${esc(an.icon)}" alt="">` : ''}<div><div class="if-t">${esc(an.nick || an.name)} <span class="muted">${an.nick && an.nick !== an.name ? esc(an.name) : ''}${an.grade ? ' · ' + esc(an.grade) : ''}</span></div>
      <div class="if-s" style="white-space:pre-line">${esc(an.desc || '')}</div>
      ${an.hair || an.face ? `<div class="if-s">헤어 ${BEAUTY(an.hair, 'hair') || '-'} · 성형 ${BEAUTY(an.face, 'face') || '-'}</div>` : ''}
      ${(an.cash || []).length ? `<div class="if-s">코디: ${an.cash.map((x) => esc(x.name)).join(', ')}</div>` : ''}</div></div>` : ''}`;
}

// ---------------- 화면 ----------------
const TABS = [['equip', '장비'], ['cash', '코디'], ['symbol', '심볼'], ['stat', '스탯'], ['skill', 'HEXA·V·링크'], ['exp', '경험치'], ['pet', '펫·안드로이드']];
function profileHtml() {
  const d = S.data, b = d.basic || {};
  const pw = (d.stat || []).find((x) => x.n === '전투력');
  const fmtPow = (v) => { const x = num(v); return x >= 1e8 ? `${Math.floor(x / 1e8)}억 ${n0(Math.floor((x % 1e8) / 1e4))}만` : n0(x); };
  const facts = [
    pw ? ['전투력', fmtPow(pw.v)] : null, d.pop != null ? ['인기도', n0(num(d.pop))] : null,
    d.union?.level ? ['유니온', `Lv.${n0(num(d.union.level))}${d.union.grade ? ` (${d.union.grade})` : ''}`] : null,
    d.union?.artifact ? ['아티팩트', `Lv.${d.union.artifact}`] : null,
    d.dojang ? ['무릉도장', `${d.dojang.floor}층${d.dojang.time ? ` · ${Math.floor(d.dojang.time / 60)}분 ${d.dojang.time % 60}초` : ''}`] : null,
    b.created ? ['생성일', String(b.created).slice(0, 10)] : null,
    ['최근 7일 접속', b.access ? '했어요' : '안 했어요'],
  ].filter(Boolean);
  return `<div class="card if-prof"><div class="if-img">${b.image ? `<img src="${esc(b.image)}" alt="">` : ''}</div>
    <div><div class="if-name">${esc(d.name)}</div><div class="if-sub">${esc(b.world || '')} · ${esc(b.cls || '')}${b.guild ? ` · 길드 ${esc(b.guild)}` : ''}</div>
      <div class="if-lv"><b>Lv.${b.level}</b><div class="if-exp"><i style="width:${Math.min(100, num(b.expRate)).toFixed(2)}%"></i></div><span>${num(b.expRate).toFixed(3)}%</span></div>
      <div class="if-facts">${facts.map(([k, v]) => `<span>${k} <b>${esc(String(v))}</b></span>`).join('')}</div>
      <div class="if-note">${d.cached ? '저장된 정보' : '방금 넥슨에서 받은 정보'} · ${esc(new Date(d.fetched_at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }))}</div></div></div>`;
}
function render() {
  const el = root(); if (!el) return;
  const d = S.data;
  const bar = `<div class="card"><div class="if-bar"><input id="ifName" placeholder="캐릭터 이름" value="${esc(d?.name || LS.get('infoName', '') || defName())}" autocomplete="off">
      <button class="btn primary" data-ifact="load"${S.busy ? ' disabled' : ''}>${S.busy ? '불러오는 중…' : '불러오기'}</button>
      <button class="btn" data-ifact="fresh"${S.busy || !d ? ' disabled' : ''} title="넥슨에서 새로 불러오기 (30초에 한 번)">새로고침</button></div>
      ${recent().length ? `<div class="if-recent">${recent().map((n) => `<button data-ifname="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
      ${S.err ? `<p class="bad" style="margin:8px 0 0">${esc(S.err)}</p>` : ''}</div>`;
  if (!d) { el.innerHTML = bar + `<div class="card muted">캐릭터 이름을 넣고 불러오면 장비·코디·심볼·스탯·HEXA·경험치 그래프를 한 화면에서 볼 수 있어요.</div>`; return; }
  const body = { equip: equipHtml, cash: cashHtml, symbol: symbolHtml, stat: statHtml, skill: skillHtml, pet: petHtml }[S.tab];
  el.innerHTML = bar + profileHtml() + `<div class="card"><div class="if-tabs">${TABS.map(([k, l]) => `<button data-iftab="${k}" class="${S.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
    <div id="ifBody">${S.tab === 'exp' ? '' : body ? body() : ''}</div></div>`;
  if (S.tab === 'exp') M.lvhEmbed($('#ifBody'), { name: d.name, world: d.basic?.world, cls: d.basic?.cls, level: d.basic?.level });
  if (S.tab === 'cash' && (LK.name !== d.name || (!LK.busy && LK.left > 0 && Date.now() - LK.at > 20000))) lookLoad(d.name);
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('#infoRoot')) return;
  const t = (a) => e.target.closest(`[${a}]`);
  let b;
  if ((b = t('data-ifact'))) return load($('#ifName').value, b.dataset.ifact === 'fresh');
  if ((b = t('data-ifname'))) { $('#ifName').value = b.dataset.ifname; return load(b.dataset.ifname, false); }
  if ((b = t('data-iftab'))) { S.tab = b.dataset.iftab; LS.set('infoTab', S.tab); return render(); }
  if ((b = t('data-ifeqp'))) { S.eqP = b.dataset.ifeqp; return render(); }
  if ((b = t('data-ifslot'))) { S.sel = S.sel === b.dataset.ifslot ? null : b.dataset.ifslot; return render(); }
  if ((b = t('data-ifcashp'))) { S.cashP = b.dataset.ifcashp; return render(); }
  if ((b = t('data-iflk'))) { const i = Number(b.dataset.iflk); LK.open.has(i) ? LK.open.delete(i) : LK.open.add(i); return lkPaint(); }
  if ((b = t('data-iflkall'))) { LK.all = true; return lkPaint(); }
  if ((b = t('data-ifhy'))) { S.hyP = Number(b.dataset.ifhy); return render(); }
  if ((b = t('data-ifab'))) { S.abP = b.dataset.ifab === 'cur' ? 'cur' : Number(b.dataset.ifab); return render(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ifName') load(e.target.value, false); });

let first = true;
window.MVPInfo = {
  render() {
    render();
    if (first) { first = false; const n = (new URLSearchParams(location.search).get('char')) || LS.get('infoName', '') || defName(); if (n && !S.data) load(n, false); }
  },
  open(name) { first = false; S.tab = S.tab || 'equip'; load(name, false); },
};
})();
