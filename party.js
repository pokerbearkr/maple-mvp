// 보스 파티 탭 — 링크를 아는 사람끼리 같이 보고 고치는 이번 주 보스 파티표 (12-21, 서버 party_* RPC)
// 파티표 = 주소 ?party=아이디. 파티원은 넥슨에서 불러온 캐릭터(그림·직업·레벨), 파티는 주(목~수)마다 따로 — 요일·시간은 골라도 되고 안 골라도 됨(서버 anyday)
// 12-21 사용자 "친구들끼리만 쓰는 사이트라 들어가면 바로 보이게, 코드 필요 없이" → 탭을 열면 공용 파티표(MAIN, 사용자가 만든 '빵야길드')가 바로 열림. ?party=는 다른 파티표용으로만 남김
(() => {
'use strict';
const M = window.MVP;
const { api, esc, toast, LS } = M;
const $ = (s, el = document) => el.querySelector(s);
const root = () => $('#partyRoot');

const css = document.createElement('style');
css.textContent = `
  .pt-sr, #partyRoot .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .pt-head { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .pt-head .pt-title { font-size: 18px; font-weight: 800; margin-right: 4px; }
  [data-theme="maple"] .pt-head .pt-title { font-family: var(--mfont); font-weight: 400; font-size: 20px; }
  .pt-icon { border: 1px solid var(--line); background: var(--card); color: var(--sub); border-radius: 8px; width: 32px; height: 32px; display: inline-grid; place-items: center; cursor: pointer; padding: 0; }
  .pt-seg { display: inline-flex; border: 1px solid var(--line); border-radius: 99px; overflow: hidden; }
  .pt-seg button { border: 0; background: var(--card); color: var(--ink); padding: 6px 14px; cursor: pointer; font-weight: 600; }
  .pt-seg button.on { background: var(--accent); color: #fff; }
  [data-theme="maple"] .pt-seg button.on { background: #f6a33a; color: #3a2106; }
  .pt-week { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; }
  .pt-week button { border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 8px; min-width: 34px; height: 34px; cursor: pointer; font-weight: 700; padding: 0 10px; }
  .pt-week .lbl { font-weight: 700; padding: 0 6px; font-variant-numeric: tabular-nums; }
  .pt-sub { color: var(--sub); font-size: 13px; margin-top: 6px; }
  .pt-stats { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; align-items: center; }
  .pt-stat { border: 1px solid var(--line); background: var(--soft); border-radius: 10px; padding: 6px 12px; display: inline-flex; gap: 8px; align-items: baseline; }
  .pt-stat span { font-size: 12px; color: var(--sub); }
  .pt-stat b { font-size: 20px; font-variant-numeric: tabular-nums; }
  [data-theme="maple"] .pt-stat b { font-family: var(--mfont); font-weight: 400; }
  .pt-stat.good b { color: var(--good); } .pt-stat.warn b { color: var(--accent-ink); }
  .pt-acts { margin-left: auto; display: flex; gap: 6px; flex-wrap: wrap; }
  .pt-btn { border: 1px solid var(--line); background: var(--card); color: var(--ink); border-radius: 10px; min-height: 38px; padding: 0 12px; cursor: pointer; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; }
  .pt-btn.pri { background: var(--accent); border-color: var(--accent); color: #fff; }
  [data-theme="maple"] .pt-btn.pri { background: #f6a33a; border: 2px solid #b86a12; color: #3a2106; box-shadow: inset 0 3px 0 #ffd08a; font-family: var(--mfont); font-weight: 400; font-size: 15px; }
  .pt-btn.bad { color: var(--bad); }
  .pt-btn:disabled { opacity: .5; cursor: default; }
  .pt-main { display: flex; gap: 14px; flex-wrap: wrap; align-items: flex-start; }
  .pt-side { flex: 1 1 260px; max-width: 320px; min-width: 0; }
  .pt-body { flex: 999 1 560px; min-width: 0; }
  .pt-add { display: flex; gap: 6px; }
  .pt-add input { flex: 1; min-width: 0; }
  .pt-roster { display: flex; flex-direction: column; gap: 6px; margin-top: 10px; }
  .pt-wl { font-size: 12px; font-weight: 800; color: var(--sub); margin-top: 6px; }
  .pt-mem { display: flex; gap: 10px; align-items: center; padding: 6px 8px; border: 1px solid var(--line); border-radius: 10px; background: var(--soft); }
  .pt-mem .nm { font-weight: 800; font-size: 14px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pt-mem .sb { font-size: 12px; color: var(--sub); }
  .pt-mem .cnt { margin-left: auto; font-size: 12px; color: var(--sub); white-space: nowrap; }
  .pt-mem .st { border: 0; background: none; color: var(--line); cursor: pointer; font-size: 17px; width: 28px; height: 28px; border-radius: 6px; line-height: 1; }
  .pt-mem .st.on { color: #e0a100; }
  .pt-mem .st:hover { background: var(--line); }
  .pt-favs { margin-top: 10px; padding: 8px; border: 1px dashed var(--line); border-radius: 10px; }
  .pt-favs .t { font-size: 12px; font-weight: 800; color: var(--sub); margin-bottom: 6px; display: flex; align-items: center; gap: 6px; }
  .pt-favs .t button { margin-left: auto; border: 0; background: none; color: var(--accent-ink); font-weight: 800; cursor: pointer; font-size: 12px; }
  .pt-tg .fv { color: #e0a100; font-size: 12px; margin-left: -2px; }
  .pt-mem .x { border: 0; background: none; color: var(--sub); cursor: pointer; font-size: 16px; width: 28px; height: 28px; border-radius: 6px; }
  .pt-mem .x:hover { background: var(--line); color: var(--bad); }
  .pt-av { position: relative; flex: none; width: 40px; height: 40px; border-radius: 10px; overflow: hidden; background: var(--accent-soft); display: inline-grid; place-items: center; font-weight: 800; color: var(--accent-ink); }
  .pt-av img { position: absolute; left: 50%; top: 50%; width: 120px; height: 120px; max-width: none; transform: translate(-50%, -56%); image-rendering: pixelated; }
  .pt-av.s { width: 26px; height: 26px; border-radius: 50%; font-size: 12px; }
  .pt-av.s img { width: 78px; height: 78px; }
  .pt-days { display: grid; grid-template-columns: repeat(auto-fill, minmax(310px, 1fr)); gap: 12px; align-items: start; }
  .pt-day { border: 1px solid var(--line); border-radius: 12px; background: var(--card); overflow: hidden; }
  [data-theme="maple"] .pt-day { border: 2px solid #c19a55; box-shadow: 0 3px 0 #d8be8a; }
  .pt-day.today { border-color: var(--accent); }
  [data-theme="maple"] .pt-day.today { border-color: #f6a33a; }
  .pt-dh { display: flex; align-items: baseline; gap: 8px; padding: 8px 12px; background: var(--soft); border-bottom: 1px solid var(--line); }
  .pt-dh b { font-size: 17px; }
  [data-theme="maple"] .pt-dh { background: #f3ddb0; border-bottom: 2px solid #c19a55; color: #4a2e0c; }
  [data-theme="maple"] .pt-dh b { font-family: var(--mfont); font-weight: 400; font-size: 19px; }
  .pt-day.past .pt-dh { opacity: .75; }
  .pt-day.today .pt-dh { background: var(--hero); color: #fff; }
  [data-theme="maple"] .pt-day.today .pt-dh { background: #6b3f17; color: #ffe7a8; }
  .pt-dh .td { font-size: 11px; font-weight: 800; background: var(--accent); color: #fff; border-radius: 99px; padding: 1px 8px; }
  [data-theme="maple"] .pt-dh .td { background: #f6a33a; color: #3a2106; }
  .pt-dh .n { margin-left: auto; font-size: 12px; }
  .pt-dl { padding: 10px; display: flex; flex-direction: column; gap: 10px; }
  .pt-empty { border: 2px dashed var(--line); border-radius: 10px; padding: 10px; text-align: center; color: var(--sub); background: none; cursor: pointer; font-weight: 700; }
  .pt-run { border: 1px solid var(--line); border-radius: 12px; padding: 10px 12px; background: var(--card); display: flex; flex-direction: column; gap: 8px; }
  [data-theme="maple"] .pt-run { border: 2px solid #e0c185; background: #fff; box-shadow: 0 2px 0 #ead6aa; }
  .pt-run.done { background: color-mix(in srgb, var(--good) 8%, var(--card)); border-color: color-mix(in srgb, var(--good) 45%, var(--line)); }
  .pt-run .top { display: flex; gap: 10px; align-items: center; }
  .pt-run .info { flex: 1; min-width: 0; cursor: pointer; text-align: left; background: none; border: 0; padding: 0; color: inherit; font: inherit; }
  .pt-run .bn { font-weight: 800; font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  [data-theme="maple"] .pt-run .bn { font-family: var(--mfont); font-weight: 400; font-size: 18px; }
  .pt-grps { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px; align-items: start; }
  .pt-grp { border: 1px solid var(--line); border-radius: 12px; background: var(--card); overflow: hidden; }
  [data-theme="maple"] .pt-grp { border: 2px solid #c19a55; box-shadow: 0 3px 0 #d8be8a; }
  .pt-gh { display: flex; gap: 8px; align-items: center; padding: 8px 10px; background: var(--soft); border-bottom: 1px solid var(--line); }
  [data-theme="maple"] .pt-gh { background: #f3ddb0; border-bottom: 2px solid #c19a55; }
  .pt-gh .pt-mems { flex: 1; min-width: 0; }
  .pt-gp { font-size: 12px; color: var(--sub); white-space: nowrap; font-weight: 800; }
  .pt-grp.alldone .pt-gp { color: var(--good); }
  .pt-gl { padding: 4px 10px; display: flex; flex-direction: column; }
  .pt-row { display: flex; gap: 10px; align-items: center; padding: 7px 0; border-bottom: 1px dashed var(--line); }
  .pt-row:last-child { border-bottom: 0; }
  .pt-row.done > .pt-boss, .pt-row.done .info { opacity: .55; }
  .pt-row .info { flex: 1; min-width: 0; cursor: pointer; text-align: left; background: none; border: 0; padding: 0; color: inherit; font: inherit; }
  .pt-row .bn { font-weight: 800; font-size: 15px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  [data-theme="maple"] .pt-row .bn { font-family: var(--mfont); font-weight: 400; font-size: 17px; }
  .pt-gadd { display: block; width: calc(100% - 20px); margin: 2px 10px 10px; border: 2px dashed var(--line); border-radius: 10px; background: none; color: var(--sub); font-weight: 700; cursor: pointer; min-height: 34px; }
  .pt-none { text-align: center; padding: 28px 16px; display: flex; flex-direction: column; gap: 10px; align-items: center; }
  .pt-row .meta, .pt-run .meta { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; font-size: 12px; color: var(--sub); margin-top: 3px; }
  .pt-donebtn { flex: none; border: 1px solid var(--line); background: var(--card); color: var(--sub); border-radius: 10px; min-height: 34px; padding: 0 10px; cursor: pointer; font-weight: 800; font-size: 13px; }
  .pt-donebtn.on { background: color-mix(in srgb, var(--good) 15%, var(--card)); color: var(--good); border-color: var(--good); }
  .pt-mems { display: flex; gap: 5px; flex-wrap: wrap; }
  .pt-chip { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px 2px 2px; border-radius: 99px; border: 1px solid var(--line); background: var(--soft); font-size: 13px; font-weight: 700; }
  .pt-chip.gone { opacity: .55; }
  .pt-slot { border: 2px dashed var(--line); background: none; color: var(--sub); border-radius: 99px; padding: 0 10px; min-height: 30px; font-size: 12px; font-weight: 700; cursor: pointer; }
  .pt-boss { flex: none; width: 50px; height: 50px; border-radius: 12px; display: grid; place-items: center; color: #fff; font-weight: 800; font-size: 17px;
    background: radial-gradient(circle at 30% 25%, rgba(255,255,255,.2), rgba(255,255,255,0) 45%), var(--c, #6b3f17); border: 2px solid rgba(0,0,0,.25); box-shadow: inset 0 -3px 0 rgba(0,0,0,.2); }
  [data-theme="maple"] .pt-boss { font-family: var(--mfont); font-weight: 400; font-size: 18px; }
  .pt-boss.m { width: 42px; height: 42px; font-size: 15px; border-radius: 10px; }
  .pt-boss { position: relative; overflow: hidden; }
  .pt-boss i { font-style: normal; }
  .pt-boss img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .pt-boss img + i { display: none; }
  .pt-rep { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; font-weight: 800; color: var(--accent-ink); background: var(--accent-soft); border-radius: 99px; padding: 1px 7px; }
  .pt-rep.solo { background: none; border: 1px dashed var(--line); color: var(--sub); }
  .pt-rbox { display: flex; flex-direction: column; gap: 6px; }
  .pt-rbox .pt-chips { align-items: center; }
  .pt-rbox .hint { font-size: 12px; color: var(--sub); }
  .pt-diff { display: inline-block; padding: 1px 8px; border-radius: 99px; font-size: 11px; font-weight: 800; border: 1px solid; }
  .pt-crow { display: flex; gap: 10px; align-items: center; padding: 8px 4px; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  .pt-crow:last-child { border-bottom: 0; }
  .pt-crow .who { width: 170px; min-width: 0; display: flex; gap: 8px; align-items: center; }
  .pt-crow .runs { flex: 1 1 260px; display: flex; gap: 5px; flex-wrap: wrap; }
  .pt-crow .runs span { font-size: 12px; font-weight: 700; padding: 3px 9px; border-radius: 99px; border: 1px solid var(--line); background: var(--soft); }
  .pt-crow .runs span.done { color: var(--good); border-color: var(--good); }
  .pt-crow .of { font-size: 12px; color: var(--sub); white-space: nowrap; }
  .pt-modal { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,.45); display: flex; align-items: flex-start; justify-content: center; padding: 24px 12px; overflow-y: auto; }
  .pt-sheet { background: var(--card); color: var(--ink); border-radius: 14px; width: min(920px, 100%); box-shadow: 0 10px 40px rgba(0,0,0,.3); }
  [data-theme="maple"] .pt-sheet { border: 2px solid #8e6430; }
  .pt-sheet > h2 { margin: 0; padding: 12px 16px; font-size: 18px; border-bottom: 1px solid var(--line); }
  [data-theme="maple"] .pt-sheet > h2 { font-family: var(--mfont); font-weight: 400; background: #ebc77a; color: #4a2e0c; border-bottom: 2px solid #c19a55; border-radius: 12px 12px 0 0; }
  .pt-sb { padding: 14px 16px; display: flex; flex-direction: column; gap: 16px; }
  .pt-sb h3 { margin: 0 0 8px; font-size: 14px; }
  .pt-bgrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 8px; }
  .pt-bcard { display: flex; gap: 10px; align-items: center; padding: 7px 9px; border-radius: 12px; border: 1px solid var(--line); background: var(--card); }
  .pt-bcard.on { border-color: var(--accent); background: var(--accent-soft); }
  .pt-bcard .bn { font-weight: 800; font-size: 14px; }
  .pt-bcard .bn small { font-weight: 400; color: var(--sub); font-size: 11px; }
  .pt-dps { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px; }
  .pt-dp { min-height: 28px; padding: 0 9px; border-radius: 99px; font-size: 12px; font-weight: 800; border: 2px solid; cursor: pointer; }
  .pt-dp.on { outline: 2px solid var(--accent); outline-offset: 1px; border-color: var(--ink); }
  .pt-chips { display: flex; gap: 5px; flex-wrap: wrap; }
  .pt-tg { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 11px 0 4px; border-radius: 99px; border: 1px solid var(--line); background: var(--card); color: var(--ink); cursor: pointer; font-weight: 700; font-size: 13px; }
  .pt-tg.on { background: var(--accent-soft); border-color: var(--accent); color: var(--accent-ink); }
  .pt-tg.day { padding: 0 12px; }
  .pt-foot { display: flex; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--line); align-items: center; flex-wrap: wrap; position: sticky; bottom: 0; background: var(--card); border-radius: 0 0 14px 14px; }
  .pt-foot .sum { flex: 1; min-width: 200px; font-size: 13px; color: var(--sub); }
  .pt-intro { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
  .pt-intro .row { display: flex; gap: 6px; margin-top: 8px; }
  .pt-intro .row input { flex: 1; min-width: 0; }
  .pt-recent { display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
  .pt-recent a { display: flex; justify-content: space-between; gap: 8px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; text-decoration: none; color: var(--ink); background: var(--soft); }
  @media (max-width: 640px) { .pt-week { margin-left: 0; } .pt-acts { margin-left: 0; } .pt-side { max-width: none; } .pt-crow .who { width: 100%; } }
`;
document.head.appendChild(css);

// ---------- 보스 · 난이도 (2026-06 업데이트 결정석 판매가 표의 주간 보스 + 08월 벨로나, 검은 마법사는 월 1회) ----------
const DIFF = {   // [배경, 글자, 테두리]
  '이지': ['#ECE6DA', '#4F473C', '#CFC3AE'], '노멀': ['#D5EEF3', '#0E4F5C', '#8CC9D6'], '하드': ['#FCDDE3', '#86152E', '#E99AAA'],
  '카오스': ['#3B2452', '#F6DC93', '#3B2452'], '익스트림': ['#231414', '#FF9C8C', '#231414'],
};
const DSHORT = { '이지': 'E', '노멀': 'N', '하드': 'H', '카오스': 'C', '익스트림': 'X' };
const BOSS = [
  ['스우', ['노멀', '하드', '익스트림'], '#5C6B8A'], ['데미안', ['노멀', '하드'], '#7A3B3B'], ['가디언 엔젤 슬라임', ['노멀', '카오스'], '#2C6A51'],
  ['루시드', ['이지', '노멀', '하드'], '#734796'], ['윌', ['이지', '노멀', '하드'], '#4A6FA8'], ['더스크', ['노멀', '카오스'], '#5A4A3A'],
  ['진 힐라', ['노멀', '하드'], '#9A3B6A'], ['듄켈', ['노멀', '하드'], '#3B5A4A'], ['선택받은 세렌', ['노멀', '하드', '익스트림'], '#7E5A16'],
  ['감시자 칼로스', ['이지', '노멀', '카오스', '익스트림'], '#2E6A8A'], ['최초의 대적자', ['이지', '노멀', '하드', '익스트림'], '#8A2E2E'], ['카링', ['이지', '노멀', '하드', '익스트림'], '#6A3A8A'],
  ['찬란한 흉성', ['노멀', '하드'], '#8A6414', '3인'], ['림보', ['노멀', '하드'], '#3A3A5C'], ['발드릭스', ['노멀', '하드'], '#4A6524'],
  ['유피테르', ['노멀', '하드'], '#2E5C9A'], ['벨로나', ['이지', '노멀', '하드'], '#7A1830', '3인'], ['검은 마법사', ['하드', '익스트림'], '#2A1A2E', '월 1회'],
];
// 벨로나 (12-21 사용자 "벨로나가 빠진 거 같은데"): 2026-08-20 여름 3차 업데이트 보스, 280레벨↑ · 이지/노멀/하드 · 최대 3인 파티(루리웹 넥슨 보도자료).
// 위 결정석 표(06월)보다 나중이라 빠져 있었음. 그림은 maplestory.io(KMS 389·GMS 270·JMS 444)에 아직 없어서 넥슨 업데이트 홍보 그림(루리웹 보도 기사 900×506)의 얼굴 부분(600,120 200px)을 잘라 boss/v1/bellona.webp로
const MAXP = { '벨로나': 3, '찬란한 흉성': 3 };   // 확인한 보스만(흉성은 인벤 크라운 쇼케이스 정리 '3인 파티'), 나머지는 6명
const maxOf = (b) => MAXP[b] || 6;
const eun = (w) => { const c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? w + '은' : w + '는'; };   // 윌은 · 벨로나는
const BT = Object.fromEntries(BOSS.map((b) => [b[0], b[2]]));
const mark = (n) => n.replace(/^(선택받은|감시자|최초의|찬란한|가디언 엔젤|진|검은) /, '').slice(0, 2);
// 보스 그림 (12-21): 몹 그림(maplestory.io GMS 270 — KMS 389엔 대적자·흉성·발드릭스·유피테르가 없음, 몹 번호는 같음)을 한 장씩 얼굴 위주로 잘라
// 96px webp로 만들어 Supabase 저장소 boss/v1/에 올려 둠(17장 ≈ 110KB, 1년 캐시). 몹 번호: 스우 8240098 · 데미안 8880100 · 슬라임 8880700 · 루시드 8880140 ·
// 윌 8880303 · 더스크 8644650(skill3 20번째, 몸이 맵 그림이라 눈알) · 진 힐라 8880405 · 듄켈 8645009 · 세렌 8880600 · 칼로스 8880800 · 대적자 8881820 · 카링 8880837 ·
// 흉성은 12-21 사용자 "색이 좀 다른 것 같아서" → 몹 그림(8881900)은 '환영' 모습이라 하늘색이고 실제 보스는 금색이라, 사용자 말대로 나무위키 보스 썸네일(보스 UI 그림 160×153)을
// 가운데 정사각형으로 잘라 v1/malefic3.webp (v1/malefic·malefic2는 안 씀) · 림보 8645436 · 발드릭스 8881601 · 유피테르 8882001 · 검마 8880502. 그림을 못 불러오면 원래 색 칸 + 글자 그대로
const BIMG = {
  '스우': 'lotus', '데미안': 'damien', '가디언 엔젤 슬라임': 'slime', '루시드': 'lucid', '윌': 'will', '더스크': 'gloom', '진 힐라': 'verus', '듄켈': 'darknell',
  '선택받은 세렌': 'seren', '감시자 칼로스': 'kalos', '최초의 대적자': 'adversary', '카링': 'kaling', '찬란한 흉성': 'malefic3', '림보': 'limbo', '발드릭스': 'baldrix',
  '유피테르': 'jupiter', '벨로나': 'bellona', '검은 마법사': 'blackmage',
};
const BIMG_URL = (window.MVP_CONFIG?.SUPABASE_URL || '').replace(/\/$/, '') + '/storage/v1/object/public/boss/v1/';
const bossTile = (n, cls = '') => {
  const s = BIMG[n] && BIMG_URL.startsWith('https://') ? BIMG[n] : '';
  return `<span class="pt-boss ${cls}" style="--c:${BT[n] || '#6b3f17'}" aria-hidden="true">${s ? `<img src="${BIMG_URL}${s}.webp" alt="" decoding="async">` : ''}<i>${esc(mark(n))}</i></span>`;
};
// 그림이 있으면 글자는 숨김(CSS img + i), 못 불러오면 그림을 지워서 글자가 다시 보임 (error는 거품이 안 올라와서 캡처로 받음)
document.addEventListener('error', (e) => { if (e.target.matches?.('.pt-boss img')) e.target.remove(); }, true);
const pill = (d) => { const c = DIFF[d] || DIFF['노멀']; return `<span class="pt-diff" style="background:${c[0]};color:${c[1]};border-color:${c[2]}">${esc(d)}</span>`; };
const DOW = ['목', '금', '토', '일', '월', '화', '수'];

// ---------- 날짜 (서울 시각, 주 = 목요일 0시 ~ 수요일) ----------
const kstDay = (t = Date.now()) => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
const addD = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const thuOf = (d) => addD(d, -((new Date(d + 'T00:00:00Z').getUTCDay() - 4 + 7) % 7));
const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const curWeek = () => thuOf(kstDay());
function resetLeft() {
  const next = Date.parse(addD(curWeek(), 7) + 'T00:00:00+09:00'), ms = Math.max(0, next - Date.now());
  const d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 3600e3), m = Math.floor(ms % 3600e3 / 60e3);
  return d ? `${d}일 ${h}시간` : h ? `${h}시간 ${m}분` : `${m}분`;
}

// ---------- 상태 ----------
const MAIN = 'hU6RgSwjdd';   // 공용 파티표
const P = { board: null, week: curWeek(), data: null, err: null, view: LS.get('partyView', 'week') === 'char' ? 'char' : 'week', edit: null, adding: false, loading: false, timer: null };
const okImg = (u) => typeof u === 'string' && /^https:\/\/open\.api\.nexon\.com\//.test(u);
const av = (m, s) => {
  const n = m && m.name || '?';
  return `<span class="pt-av${s ? ' s' : ''}" aria-hidden="true">${m && okImg(m.image) ? `<img src="${esc(m.image)}" alt="" loading="lazy">` : esc(n[0])}</span>`;
};
// 즐겨찾기 파티원 — 각자 브라우저(LS mvp.partyFav)에, 어느 파티표에서나 씀. 그림·직업·레벨을 같이 저장해서 이 파티표에 없어도 보여 줌 (12-21 사용자 "자주 쓰는 파티원 즐겨찾기")
const favList = () => (LS.get('partyFav', []) || []).filter((f) => f && f.name);
const isFav = (n) => favList().some((f) => f.name === n);
function toggleFav(n) {
  const L = favList();
  if (L.some((f) => f.name === n)) LS.set('partyFav', L.filter((f) => f.name !== n));
  else { const m = memOf(n) || { name: n }; LS.set('partyFav', [...L, { name: m.name, cls: m.cls || '', level: m.level || null, world: m.world || '', image: m.image || '' }].slice(-40)); }
}
const favFirst = (list) => list.slice().sort((a, b) => (isFav(b.name) ? 1 : 0) - (isFav(a.name) ? 1 : 0));
const members0 = () => (P.data && P.data.members) || [];
const memOf = (n) => (P.data && P.data.members || []).find((m) => m.name === n) || null;
function shareUrl() { return location.origin + location.pathname + (P.board === MAIN ? '' : '?party=' + encodeURIComponent(P.board)); }
function remember(d) {
  const list = (LS.get('partyBoards', []) || []).filter((b) => b && b.id !== d.id);
  list.unshift({ id: d.id, name: d.name, at: Date.now() });
  LS.set('partyBoards', list.slice(0, 8)); LS.set('partyBoard', d.id);
}
function setUrl() {
  const u = new URL(location.href);
  if (P.board && P.board !== MAIN) u.searchParams.set('party', P.board); else u.searchParams.delete('party');
  history.replaceState(null, '', u.pathname + u.search + u.hash);
}
function boardFrom(text) {   // 링크나 아이디에서 파티표 아이디
  const t = String(text || '').trim(); if (!t) return '';
  try { const u = new URL(t); const p = u.searchParams.get('party'); if (p) return p; } catch { /* 링크가 아님 */ }
  const m = t.match(/party=([A-Za-z0-9]{6,20})/); if (m) return m[1];
  return /^[A-Za-z0-9]{6,20}$/.test(t) ? t : '';
}

// 12-26 사용자 "파티표 불러오는 게 좀 걸리는데": 서버(뭄바이)까지 한 번에 0.2~0.7초 + 사이트 첫 데이터를 기다렸다가 불러서 늦었음.
// 이번 주 파티표를 이 기기에 남겨 두고(LS partyCache) 다음에 열 때 먼저 보여 준 뒤 바로 새로 불러옴(P.stale)
async function load() {
  if (!P.board) return render();
  P.loading = true;
  const b = P.board, w = P.week;
  try {
    const d = await api.rpc('party_get', { p_board: b, p_week: w });
    if (b !== P.board || w !== P.week) return;   // 기다리는 동안 다른 주·파티표로 옮김 → 그쪽 결과를 씀
    if (!d) { P.err = P.board === MAIN ? '공용 파티표를 찾을 수 없어요' : '파티표를 찾을 수 없어요 (링크가 맞는지 확인해 주세요)'; P.data = null; P.stale = false; }
    else {
      P.err = null; P.data = d; P.stale = false; P.at = Date.now(); remember(d);
      if (w === curWeek()) LS.set('partyCache', { board: b, week: w, d });
    }
  } catch (e) { if (b !== P.board || w !== P.week) return; P.err = e.message || '못 불러왔어요'; }
  P.loading = false;
  render();
}
async function call(fn, args, okMsg) {
  try { const r = await api.rpc(fn, { p_board: P.board, ...args }); if (okMsg) toast(okMsg); await load(); return r; }
  catch (e) { toast(e.message || '실패했어요'); await load(); throw e; }
}
async function revCheck() {   // 다른 사람이 고쳤으면 다시 불러옴, 그대로면 남겨 둔 것도 최신
  if (!P.board || !P.data || P.edit || P.loading) return;
  try {
    const rev = await api.rpc('party_rev', { p_board: P.board });
    if (rev == null || P.loading) return;
    if (Number(rev) !== Number(P.data.rev)) return load();
    P.at = Date.now(); if (P.stale) { P.stale = false; P.err = null; render(); }
  } catch { /* 다음에 */ }
}
function poll() {   // 다른 사람이 고친 걸 20초마다 확인 (탭을 보고 있을 때만)
  clearInterval(P.timer);
  P.timer = setInterval(() => { if (!document.hidden && M.ui.tab === 'party') revCheck(); }, 20000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && P.board && M.ui.tab === 'party' && !P.edit) load(); });

// ---------- 화면 ----------
function render() {
  const el = root(); if (!el) return;
  const ms = $('.pt-modal', el), keep = ms ? ms.scrollTop : 0;
  if (!P.board || (P.err && !P.data)) return renderIntro(el);
  if (!P.data) { el.innerHTML = '<div class="card muted">파티표를 불러오는 중…</div>'; return; }
  const d = P.data, runs = d.runs || [], members = d.members || [];
  const isCur = P.week === curWeek();
  const nDone = runs.filter((r) => r.done).length, nChars = new Set(runs.flatMap((r) => r.members || [])).size;
  const wkLbl = `${md(P.week)}(목) ~ ${md(addD(P.week, 6))}(수)`;
  const weekName = isCur ? '이번 주' : P.week < curWeek() ? (P.week === addD(curWeek(), -7) ? '지난주' : '지난 주') : (P.week === addD(curWeek(), 7) ? '다음 주' : '다음 주 이후');
  el.innerHTML = `
  <div class="card">
    <div class="pt-head">
      <span class="pt-title">${esc(d.name)}</span>
      <button class="pt-icon" data-pa="rename" title="파티표 이름 바꾸기" aria-label="파티표 이름 바꾸기"><svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 11.5V13h1.5l7.4-7.4-1.5-1.5L3 11.5zM12.7 4.8l-1.5-1.5 1-1 1.5 1.5-1 1z" fill="currentColor"></path></svg></button>
      <div class="pt-seg" role="group" aria-label="보기"><button data-pa="view" data-v="week" class="${P.view !== 'char' ? 'on' : ''}" aria-pressed="${P.view !== 'char'}">파티별</button><button data-pa="view" data-v="char" class="${P.view === 'char' ? 'on' : ''}" aria-pressed="${P.view === 'char'}">캐릭터별</button></div>
      <div class="pt-week">
        <button data-pa="wk" data-d="-7" aria-label="지난주">◀</button>
        <span class="lbl">${weekName} · ${wkLbl}</span>
        <button data-pa="wk" data-d="7" aria-label="다음 주">▶</button>
        ${isCur ? '' : '<button data-pa="wk" data-d="0">이번 주</button>'}
      </div>
    </div>
    <div class="pt-sub">${isCur ? `초기화까지 ${resetLeft()} · ` : ''}${P.board === MAIN ? '사이트에 들어오는 친구 모두가 같이 보고 고치는 파티표예요' : '링크를 아는 사람은 누구나 보고 고칠 수 있어요'} · 다른 사람이 고친 건 20초 안에 보여요${P.stale ? ` · <b>${P.err ? '최신 내용을 못 불러왔어요' : '최신 내용 불러오는 중…'}</b>` : ''}</div>
    <div class="pt-stats">
      <div class="pt-stat"><span>파티</span><b>${runs.length}</b></div>
      <div class="pt-stat good"><span>끝남</span><b>${nDone}</b></div>
      <div class="pt-stat warn"><span>남음</span><b>${runs.length - nDone}</b></div>
      <div class="pt-stat"><span>같이 가는 캐릭터</span><b>${nChars}</b></div>
      <div class="pt-acts">
        ${P.board === MAIN ? '' : '<button class="pt-btn" data-pa="share">링크 복사</button>'}
        <button class="pt-btn" data-pa="kakao" ${runs.length ? '' : 'disabled'}>카톡용 글 복사</button>
        ${d.prev ? `<button class="pt-btn" data-pa="copyprev" title="지난주 파티 ${d.prev}개를 이번 주로 (끝남 표시는 지움, 이미 있는 건 건너뜀, 매주 반복은 빼고)">지난주 파티 가져오기</button>` : ''}
        <button class="pt-btn pri" data-pa="new">+ 파티 만들기</button>
      </div>
    </div>
  </div>
  <div class="pt-main">
    <aside class="pt-side card">
      <h2 style="margin-top:0">파티원 <span class="muted" style="font-size:12px;font-family:inherit">${members.length}명</span></h2>
      <form class="pt-add" data-pa="addform"><label for="ptAdd" class="sr">캐릭터 이름</label><input id="ptAdd" placeholder="캐릭터 이름 (여러 명은 쉼표로)" autocomplete="off" ${P.adding ? 'disabled' : ''}><button class="pt-btn pri" ${P.adding ? 'disabled' : ''}>${P.adding ? '불러오는 중…' : '추가'}</button></form>
      <div class="pt-sub">넥슨에서 그림·직업·레벨을 불러와서 넣어요</div>
      ${favAddHtml(members)}
      <div class="pt-roster">${rosterHtml(members, runs)}</div>
    </aside>
    <section class="pt-body">${P.view === 'char' ? charHtml(members, runs) : weekHtml(runs)}</section>
  </div>
  ${P.edit ? editorHtml() : ''}`;
  if (P.edit) { const s = $('.pt-modal', el); if (s) { if (P.edit.fresh) { P.edit.fresh = false; s.focus(); } else s.scrollTop = keep; } }
  document.body.style.overflow = P.edit ? 'hidden' : '';
}
function favAddHtml(members) {
  const have = new Set(members.map((m) => m.name)), miss = favList().filter((f) => !have.has(f.name));
  if (!miss.length) return favList().length ? '' : '<div class="pt-sub">★을 누르면 즐겨찾기 — 다른 파티표에서도 한 번에 넣을 수 있어요</div>';
  return `<div class="pt-favs"><div class="t">★ 즐겨찾기에서 추가 ${miss.length > 1 ? `<button data-pa="favaddall" ${P.adding ? 'disabled' : ''}>모두 추가</button>` : ''}</div>`
    + `<div class="pt-chips">${miss.map((f) => `<button class="pt-tg" data-pa="favadd" data-n="${esc(f.name)}" ${P.adding ? 'disabled' : ''} title="${esc(f.cls || '')}${f.level ? ' · Lv.' + f.level : ''}">${av(f, true)}${esc(f.name)} +</button>`).join('')}</div></div>`;
}
function rosterHtml(members, runs) {
  if (!members.length) return '<div class="muted" style="font-size:13px">아직 파티원이 없어요. 위에 캐릭터 이름을 넣어 주세요.</div>';
  const cnt = (n) => runs.filter((r) => (r.members || []).includes(n)).length;
  const worlds = [...new Set(members.map((m) => m.world || '기타'))];
  return worlds.map((w) => `<div class="pt-wl">${esc(w)}</div>` + favFirst(members.filter((m) => (m.world || '기타') === w)).map((m) => `
    <div class="pt-mem">${av(m)}<div style="min-width:0"><div class="nm">${esc(m.name)}</div><div class="sb">${esc(m.cls || '')}${m.level ? ' · Lv.' + m.level : ''} · 보스 ${cnt(m.name)}</div></div>
      <button style="margin-left:auto" class="st${isFav(m.name) ? ' on' : ''}" data-pa="fav" data-n="${esc(m.name)}" aria-pressed="${isFav(m.name)}" aria-label="${esc(m.name)} 즐겨찾기" title="즐겨찾기 — 다른 파티표에서도 한 번에 추가하고, 파티 짤 때 맨 앞에 나와요">★</button><button class="x" data-pa="memdel" data-n="${esc(m.name)}" aria-label="${esc(m.name)} 빼기" title="파티원에서 빼기">×</button></div>`).join('')).join('');
}
// 12-21 사용자 "날짜 정하지 말고 러프하게 주 단위로" (party-v 8): 요일 칸 대신 '같이 가는 파티원'끼리 묶어서 그 주에 갈 보스를 보여 줌. 요일·시간은 골랐을 때만 작게
const BORD = Object.fromEntries(BOSS.map((b, i) => [b[0], i]));
const DORD = { '이지': 0, '노멀': 1, '하드': 2, '카오스': 3, '익스트림': 4 };
const runSort = (a, b) => (a.done - b.done) || (BORD[a.boss] ?? 99) - (BORD[b.boss] ?? 99) || (DORD[a.diff] ?? 9) - (DORD[b.diff] ?? 9) || a.id - b.id;
const whenTxt = (r) => (r.day == null ? '' : DOW[r.day] + (r.time ? ' ' : '')) + (r.time || '');
const chip = (n) => { const m = memOf(n); return `<span class="pt-chip${m ? '' : ' gone'}">${av(m || { name: n }, true)}${esc(n)}</span>`; };
const repBadge = (r) => r.rep ? `<span class="pt-rep${r.solo ? ' solo' : ''}" title="${r.solo ? '매주 반복 — 이번 주만 따로 고친 칸' : '매주 반복'}">↻ 매주${r.solo ? '·이번 주만' : ''}</span>` : '';
function groupsOf(runs) {   // 파티원이 똑같은 파티끼리 한 묶음 (순서 상관없이)
  const G = new Map();
  for (const r of runs) { const ms = r.members || [], key = ms.slice().sort().join('|'); if (!G.has(key)) G.set(key, { key, members: ms, runs: [] }); G.get(key).runs.push(r); }
  return [...G.values()].map((g) => ({ ...g, runs: g.runs.sort(runSort), left: g.runs.filter((r) => !r.done).length }))
    .sort((a, b) => (b.left > 0) - (a.left > 0) || b.runs.length - a.runs.length || a.key.localeCompare(b.key));
}
function rowHtml(r) {
  const w = whenTxt(r);
  return `<div class="pt-row${r.done ? ' done' : ''}">${bossTile(r.boss, 'm')}
    <button class="info" data-pa="edit" data-id="${r.id}" title="눌러서 고치기"><div class="bn">${esc(r.boss)}</div><div class="meta">${pill(r.diff)}${w ? `<span>${esc(w)}</span>` : ''}${repBadge(r)}</div></button>
    <button class="pt-donebtn${r.done ? ' on' : ''}" data-pa="done" data-id="${r.id}" aria-pressed="${!!r.done}">${r.done ? '✓ 끝남' : '끝남?'}</button></div>`;
}
function grpHtml(g) {
  const done = g.runs.length - g.left;
  return `<article class="pt-grp${g.left ? '' : ' alldone'}">
    <div class="pt-gh"><div class="pt-mems">${g.members.length ? g.members.map(chip).join('') : '<span class="muted">파티원 미정</span>'}</div><span class="pt-gp">${g.left ? `${done} / ${g.runs.length} 끝남` : '✓ 다 끝남'}</span></div>
    <div class="pt-gl">${g.runs.map(rowHtml).join('')}</div>
    <button class="pt-gadd" data-pa="new" data-m="${esc(g.members.join(','))}">+ 이 파티로 보스 추가</button></article>`;
}
function weekHtml(runs) {
  if (!runs.length) return `<div class="card pt-none"><b>이 주엔 아직 파티가 없어요</b><div class="pt-sub" style="margin:0">요일은 안 정해도 돼요 — 같이 갈 캐릭터와 보스만 고르면 돼요</div><button class="pt-btn pri" data-pa="new">+ 파티 만들기</button></div>`;
  return `<div class="pt-grps">${groupsOf(runs).map(grpHtml).join('')}</div>`;
}
function charHtml(members, runs) {
  const names = [...new Set([...members.map((m) => m.name), ...runs.flatMap((r) => r.members || [])])];
  const rows = names.map((n) => ({ n, mine: runs.filter((r) => (r.members || []).includes(n)).sort(runSort) })).sort((a, b) => b.mine.length - a.mine.length);
  if (!rows.length) return '<div class="card muted">파티원과 파티를 넣으면 캐릭터마다 이번 주 일정이 보여요.</div>';
  return `<div class="card">${rows.map(({ n, mine }) => { const m = memOf(n); return `<div class="pt-crow">
    <div class="who">${av(m || { name: n })}<div style="min-width:0"><div style="font-weight:800">${esc(n)}</div><div class="muted" style="font-size:12px">${m ? esc(m.cls || '') + (m.level ? ' · Lv.' + m.level : '') : '파티원 목록에 없음'}</div></div></div>
    <div class="runs">${mine.length ? mine.map((r) => `<span class="${r.done ? 'done' : ''}">${esc(mark(r.boss))} ${DSHORT[r.diff] || ''}${whenTxt(r) ? ' · ' + esc(whenTxt(r)) : ''}${r.done ? ' ✓' : ''}</span>`).join('') : '<span class="muted" style="border:0;background:none">이번 주 파티 없음</span>'}</div>
    <div class="of">${mine.filter((r) => r.done).length} / ${mine.length} 끝남</div></div>`; }).join('')}</div>`;
}
function repHint(E) {
  if (!E.repeat) return E.wasRep ? '저장하면 다음 주부터 안 나와요 (이번 주 파티는 남아요)' : '켜면 다음 주에도 같은 파티원·보스로 자동으로 들어가요';
  if (!E.wasRep) return '이번 주부터 매주 같은 파티원·보스로 자동으로 들어가요 · 끝남 표시는 매주 새로';
  return E.scope === 'this' ? '이 주 칸만 바뀌어요 — 그다음 주부터는 원래대로' : '이 주부터 앞으로 다 바뀌어요 (끝남 표시한 주·\'이번 주만\'으로 고친 주는 그대로)';
}
const capOf = (E) => E.picks.length ? Math.min(...E.picks.map((p) => maxOf(p.boss))) : 6;
const capBoss = (E) => (E.picks.slice().sort((a, b) => maxOf(a.boss) - maxOf(b.boss))[0] || {}).boss || '파티';
function sumText(E) {
  if (!E.picks.length) return '보스와 난이도를 골라 주세요';
  const w = E.day == null ? (E.time ? E.time : '요일 안 정함') : `${DOW[E.day]}요일${E.time ? ' ' + E.time : ''}`;
  return `${E.picks.map((p) => `${p.diff} ${p.boss}`).join(', ')} · ${E.members.length}명${E.members.length ? ' — ' + E.members.join(', ') : ''} · ${w}${E.repeat ? ' · 매주 반복' : ''}`;
}
function editorHtml() {
  const E = P.edit, members = P.data.members || [], cap = capOf(E);
  const pk = (n) => E.picks.find((p) => p.boss === n);
  const bosses = BOSS.map(([n, diffs, , note]) => `<div class="pt-bcard${pk(n) ? ' on' : ''}">${bossTile(n, 'm')}<div style="min-width:0"><div class="bn">${esc(n)}${note ? ` <small>· ${note}</small>` : ''}</div>
    <div class="pt-dps">${diffs.map((d) => { const c = DIFF[d], on = !!(pk(n) && pk(n).diff === d); return `<button class="pt-dp${on ? ' on' : ''}" data-pe="boss" data-b="${esc(n)}" data-d="${d}" aria-pressed="${on}" style="background:${c[0]};color:${c[1]};border-color:${c[2]}">${d}</button>`; }).join('')}</div></div></div>`).join('');
  const days = `<button class="pt-tg day${E.day == null ? ' on' : ''}" data-pe="day" data-i="" aria-pressed="${E.day == null}">안 정함</button>`
    + DOW.map((dw, i) => `<button class="pt-tg day${E.day === i ? ' on' : ''}" data-pe="day" data-i="${i}" aria-pressed="${E.day === i}">${dw} <span class="muted" style="font-weight:400">${md(addD(P.week, i))}</span></button>`).join('');
  const favIn = members.filter((m) => isFav(m.name) && !E.members.includes(m.name));
  const mems = members.length ? favFirst(members).map((m) => { const on = E.members.includes(m.name); return `<button class="pt-tg${on ? ' on' : ''}" data-pe="mem" data-n="${esc(m.name)}" aria-pressed="${on}">${av(m, true)}${isFav(m.name) ? '<span class="fv" aria-label="즐겨찾기">★</span>' : ''}${esc(m.name)}</button>`; }).join('')
    : '<span class="muted">먼저 왼쪽 파티원에 캐릭터를 추가해 주세요</span>';
  const gone = E.members.filter((n) => !memOf(n)), b0 = E.picks[0] || {};
  return `<div class="pt-modal" data-pe="bg" tabindex="-1" role="dialog" aria-modal="true" aria-label="${E.id ? '파티 고치기' : '파티 만들기'}">
    <div class="pt-sheet">
      <h2>${E.id ? '파티 고치기' : '파티 만들기'}</h2>
      <div class="pt-sb">
        <div><h3>1. 보스 · 난이도 ${E.id ? '' : `<span class="muted" style="font-weight:400;font-size:12px">여러 개 골라도 돼요 — 같은 파티원으로 한 번에 만들어져요${E.picks.length > 1 ? ` (${E.picks.length}개 고름)` : ''}</span>`}</h3><div class="pt-bgrid">${bosses}</div></div>
        <div><h3 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">2. 파티원 <span class="muted" style="font-weight:400;font-size:12px">${E.members.length} / ${cap} — 눌러서 넣고 빼기</span>${favIn.length && E.members.length < cap ? `<button class="pt-btn" data-pe="favall" style="min-height:30px;font-size:12px">★ 즐겨찾기 넣기 (${Math.min(favIn.length, cap - E.members.length)}명)</button>` : ''}</h3><div class="pt-chips">${mems}</div>
          ${E.members.length > cap ? `<div class="pt-sub" style="color:var(--bad);font-weight:700">${esc(eun(capBoss(E)))} ${cap}명까지예요 — ${E.members.length - cap}명을 빼 주세요</div>` : ''}
          ${gone.length ? `<div class="pt-sub">파티원 목록에서 빠진 캐릭터: ${gone.map(esc).join(', ')} — 저장하려면 다시 추가하거나 이 파티에서 빼 주세요 <button class="pt-btn" data-pe="dropgone" style="min-height:28px">빼기</button></div>` : ''}</div>
        <div style="display:flex;gap:20px;flex-wrap:wrap;align-items:flex-end">
          <div><h3>3. 요일 <span class="muted" style="font-weight:400;font-size:12px">안 정해도 돼요</span></h3><div class="pt-chips">${days}</div></div>
          <div><label for="ptTime" style="display:block;font-weight:700;font-size:14px;margin-bottom:8px">시간 <span class="muted" style="font-weight:400;font-size:12px">(선택)</span></label><input id="ptTime" type="time" value="${esc(E.time || '')}" data-pe="time"></div>
        </div>
        <div class="pt-rbox"><div class="pt-chips"><button class="pt-tg day${E.repeat ? ' on' : ''}" data-pe="repeat" aria-pressed="${!!E.repeat}">↻ 매주 반복</button>
          ${E.wasRep && E.repeat ? `<span class="hint" style="margin-left:6px">고친 내용을</span><button class="pt-tg day${E.scope !== 'this' ? ' on' : ''}" data-pe="scope" data-v="future" aria-pressed="${E.scope !== 'this'}">이번 주부터 계속</button><button class="pt-tg day${E.scope === 'this' ? ' on' : ''}" data-pe="scope" data-v="this" aria-pressed="${E.scope === 'this'}">이번 주만</button>` : ''}</div>
          <div class="hint">${repHint(E)}</div></div>
      </div>
      <div class="pt-foot"><div class="sum">${esc(sumText(E))}</div>
        ${E.id ? (E.wasRep ? '<button class="pt-btn bad" data-pe="del">이번 주만 지우기</button><button class="pt-btn bad" data-pe="repend">반복 끝내기</button>' : '<button class="pt-btn bad" data-pe="del">파티 지우기</button>') : ''}
        <button class="pt-btn" data-pe="cancel">닫기</button>
        <button class="pt-btn pri" data-pe="save" ${E.picks.length && !E.saving ? '' : 'disabled'}>${E.saving ? '저장 중…' : E.picks.length > 1 ? `${E.picks.length}개 저장` : '저장'}</button></div>
    </div></div>`;
}
function renderIntro(el) {
  const recent = (LS.get('partyBoards', []) || []).filter((b) => b && b.id);
  el.innerHTML = `<div class="card">
    <h2 style="margin-top:0">보스 파티</h2>
    <p class="muted" style="margin:0 0 12px">친구들과 같이 보고 고치는 이번 주 보스 파티표예요. 파티표를 만들고 링크를 보내면, 링크를 아는 사람은 누구나 같은 파티표를 보고 고칠 수 있어요.</p>
    ${P.err ? `<p style="color:var(--bad);margin:0 0 12px">${esc(P.err)}</p>` : ''}
    <div class="pt-intro">
      <form data-pa="newboard"><b>새 파티표 만들기</b><div class="row"><label for="ptNew" class="sr">파티표 이름</label><input id="ptNew" placeholder="이름 (예: 빵야 길드 보스)" maxlength="30"><button class="pt-btn pri">만들기</button></div></form>
      <form data-pa="openboard"><b>받은 링크로 열기</b><div class="row"><label for="ptOpen" class="sr">파티표 링크</label><input id="ptOpen" placeholder="링크나 파티표 코드 붙여넣기"><button class="pt-btn">열기</button></div></form>
    </div>
    ${recent.length ? `<div style="margin-top:16px"><b>최근 연 파티표</b><div class="pt-recent">${recent.map((b) => `<a href="?party=${encodeURIComponent(b.id)}" data-pa="recent" data-id="${esc(b.id)}"><span>${esc(b.name || b.id)}</span><span class="muted">${esc(b.id)}</span></a>`).join('')}</div></div>` : ''}
  </div>`;
}

// ---------- 동작 ----------
// 매주 반복 (12-21 사용자 "매주반복도 하나 넣어줘", party-v 6): 서버 party_repeat 틀 → party_get이 이번 주~70일 뒤 주를 열 때 칸을 만들어 넣음.
// 고칠 때 '이번 주부터 계속'(틀까지) / '이번 주만'(solo), 지우기는 '이번 주만 지우기'(그 주 건너뜀) / '반복 끝내기'(이 주부터 지우고 틀 끝), 끄고 저장하면 다음 주부터 안 나옴
function openBoard(id) { P.board = id; P.data = null; P.err = null; P.week = curWeek(); setUrl(); render(); load(); poll(); }
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* 안 됨 */ } ta.remove(); return ok; }
}
function kakaoText() {   // 파티원 묶음마다 한 줄: "a, b, c — 노멀 발드릭스, 하드 최초의 대적자 ✓"
  const d = P.data, lines = [`[${d.name}] ${md(P.week)}(목)~${md(addD(P.week, 6))}(수) 보스 파티`];
  for (const g of groupsOf(d.runs || [])) lines.push(`· ${g.members.join(', ') || '파티원 미정'} — ${g.runs.map((r) => `${r.diff} ${r.boss}${whenTxt(r) ? `(${whenTxt(r)})` : ''}${r.done ? ' ✓' : ''}`).join(', ')}`);
  if (P.board !== MAIN) lines.push('', shareUrl());   // 공용 파티표는 링크 빼기 (12-31 사용자 "복붙할 때 링크 빼 줘") — 다른 파티표는 링크가 있어야 열 수 있어서 둠
  return lines.join('\n');
}
async function addMembers(text) {
  const names = [...new Set(String(text).split(/[,\s]+/).map((s) => s.trim()).filter(Boolean))].slice(0, 20);
  if (!names.length) return;
  P.adding = true; render();
  const bad = [];
  for (const n of names) {
    try { const c = await M.charFetch(n); await api.rpc('party_member_add', { p_board: P.board, p_name: c.name || n }); }
    catch (e) { bad.push(`${n}: ${e.message || '실패'}`); }
  }
  P.adding = false;
  if (bad.length) toast(bad.join(' / ')); else toast(names.length > 1 ? `${names.length}명 추가했어요` : `${names[0]} 추가했어요`);
  await load();
}
function newEdit(members) {
  P.edit = { id: null, picks: [], day: null, time: '', members: (members || []).filter((n) => memOf(n)), repeat: false, wasRep: false, scope: 'future', fresh: true };
}
async function saveEdit() {
  const E = P.edit; if (!E || !E.picks.length) return;
  const t = $('#ptTime'); if (t) E.time = t.value;
  if (E.members.some((n) => !memOf(n))) return toast('파티원 목록에 없는 캐릭터가 있어요');
  if (E.members.length > capOf(E)) return toast(`${eun(capBoss(E))} ${capOf(E)}명까지예요`);
  E.saving = true; render();
  let n = 0;
  try {
    for (const p of E.picks) {
      await api.rpc('party_run_save', { p_board: P.board, p_run: { id: E.id, week: P.week, boss: p.boss, diff: p.diff, day: E.day, time: E.time || '', members: E.members, repeat: !!E.repeat, scope: E.scope === 'this' ? 'this' : 'future' } });
      n++;
    }
    P.edit = null; toast(n > 1 ? `파티 ${n}개 저장했어요` : '저장했어요');
  } catch (e) { E.saving = false; if (n) { E.picks = E.picks.slice(n); } toast((n ? `${n}개는 저장했어요 — ` : '') + (e.message || '저장하지 못했어요')); }
  await load();
}

document.addEventListener('click', async (e) => {
  const el = root(); if (!el || !el.contains(e.target)) return;
  const pe = e.target.closest('[data-pe]');
  if (pe && P.edit) {
    const E = P.edit, k = pe.dataset.pe;
    if (k === 'bg' && e.target === pe) { P.edit = null; return render(); }
    if (k === 'cancel') { P.edit = null; return render(); }
    const t = $('#ptTime'); if (t) E.time = t.value;
    if (k === 'boss') {   // 고칠 때는 하나만, 새로 만들 때는 여러 개(같은 보스는 난이도 하나)
      const b = pe.dataset.b, d = pe.dataset.d, cur = E.picks.find((p) => p.boss === b);
      if (E.id) E.picks = [{ boss: b, diff: d }];
      else if (cur && cur.diff === d) E.picks = E.picks.filter((p) => p !== cur);
      else if (cur) cur.diff = d;
      else E.picks.push({ boss: b, diff: d });
      return render();
    }
    if (k === 'day') { E.day = pe.dataset.i === '' ? null : Number(pe.dataset.i); return render(); }
    if (k === 'repeat') { E.repeat = !E.repeat; return render(); }
    if (k === 'scope') { E.scope = pe.dataset.v === 'this' ? 'this' : 'future'; return render(); }
    if (k === 'repend') { if (!confirm(`매주 반복을 끝낼까요?\n이번 주와 앞으로의 ${E.picks[0].boss} (${E.picks[0].diff}) 파티가 지워져요. 지난 주 기록은 남아요.`)) return; P.edit = null; return call('party_repeat_end', { p_id: E.id }, '반복을 끝냈어요').catch(() => {}); }
    if (k === 'mem') { const n = pe.dataset.n; if (E.members.includes(n)) E.members = E.members.filter((x) => x !== n); else if (E.members.length >= capOf(E)) toast(`${eun(capBoss(E))} ${capOf(E)}명까지예요`); else E.members.push(n); return render(); }
    if (k === 'favall') { for (const m of members0().filter((x) => isFav(x.name))) if (!E.members.includes(m.name) && E.members.length < capOf(E)) E.members.push(m.name); return render(); }
    if (k === 'dropgone') { E.members = E.members.filter((n) => memOf(n)); return render(); }
    if (k === 'save') return saveEdit();
    if (k === 'del') { const b = E.picks[0]; if (!confirm(E.wasRep ? `이번 주 ${b.boss} (${b.diff}) 파티만 지울까요?\n다음 주부터는 계속 반복돼요.` : `${b.boss} (${b.diff}) 파티를 지울까요?`)) return; P.edit = null; return call('party_run_del', { p_id: E.id }, '지웠어요').catch(() => {}); }
    return;
  }
  const a = e.target.closest('[data-pa]'); if (!a) return;
  const k = a.dataset.pa;
  if (k === 'recent') { e.preventDefault(); return openBoard(a.dataset.id); }
  if (k === 'fav') { toggleFav(a.dataset.n); return render(); }
  if (k === 'favadd') { if (!P.adding) addMembers(a.dataset.n); return; }
  if (k === 'favaddall') { const have = new Set(members0().map((m) => m.name)); if (!P.adding) addMembers(favList().filter((f) => !have.has(f.name)).map((f) => f.name).join(',')); return; }
  if (k === 'view') { P.view = a.dataset.v; LS.set('partyView', P.view); return render(); }
  if (k === 'wk') { const dd = Number(a.dataset.d); P.week = dd ? addD(P.week, dd) : curWeek(); P.data = { ...P.data, runs: [], prev: 0 }; render(); return load(); }
  if (k === 'new') { newEdit(a.dataset.m ? a.dataset.m.split(',').filter(Boolean) : []); return render(); }
  if (k === 'edit') { const r = (P.data.runs || []).find((x) => String(x.id) === a.dataset.id); if (!r) return; P.edit = { id: r.id, picks: [{ boss: r.boss, diff: r.diff }], day: r.day == null ? null : r.day, time: r.time || '', members: [...(r.members || [])], repeat: !!r.rep, wasRep: !!r.rep, scope: 'future', fresh: true }; return render(); }
  if (k === 'done') { const r = (P.data.runs || []).find((x) => String(x.id) === a.dataset.id); if (!r) return; r.done = !r.done; render(); return call('party_run_done', { p_id: r.id, p_done: r.done }).catch(() => {}); }
  if (k === 'memdel') { const n = a.dataset.n; if (!confirm(`${n}을(를) 파티원에서 뺄까요? (이미 짠 파티에는 이름이 남아요)`)) return; return call('party_member_del', { p_name: n }, '뺐어요').catch(() => {}); }
  if (k === 'share') { return toast(await copyText(shareUrl()) ? '링크를 복사했어요 — 친구에게 보내 주세요' : shareUrl()); }
  if (k === 'kakao') { return toast(await copyText(kakaoText()) ? '카톡에 붙여 넣을 글을 복사했어요' : '복사하지 못했어요'); }
  if (k === 'copyprev') { if (!confirm(`지난주 파티 ${P.data.prev}개를 이 주로 가져올까요? (끝남 표시는 지우고, 이미 있는 파티는 건너뛰어요. 매주 반복 파티는 알아서 들어가서 빼요)`)) return; const n = await call('party_copy_week', { p_from: addD(P.week, -7), p_to: P.week }).catch(() => null); if (n != null) toast(n ? `${n}개 가져왔어요` : '가져올 새 파티가 없어요'); return; }
  if (k === 'rename') { const nm = prompt('파티표 이름', P.data.name); if (nm == null || !nm.trim() || nm.trim() === P.data.name) return; return call('party_rename', { p_name: nm.trim() }, '이름을 바꿨어요').catch(() => {}); }
});
document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-pa]'); if (!f || !root() || !root().contains(f)) return;
  e.preventDefault();
  const k = f.dataset.pa;
  if (k === 'addform') { const v = $('#ptAdd').value; if (v.trim()) addMembers(v); return; }
  if (k === 'newboard') {
    try { const id = await api.rpc('party_board_new', { p_name: $('#ptNew').value.trim() }); toast('파티표를 만들었어요 — 위 "링크 복사"로 친구에게 보내세요'); openBoard(id); }
    catch (err) { toast(err.message || '만들지 못했어요'); }
    return;
  }
  if (k === 'openboard') { const id = boardFrom($('#ptOpen').value); if (!id) return toast('링크나 코드가 맞지 않아요'); return openBoard(id); }
});
document.addEventListener('input', (e) => {   // 시간만 바꿔도 아래 요약 줄이 따라가게
  if (!P.edit || e.target.id !== 'ptTime') return;
  P.edit.time = e.target.value;
  const s = $('.pt-foot .sum'); if (s) s.textContent = sumText(P.edit);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && P.edit && M.ui.tab === 'party') { P.edit = null; render(); } });

// 시작: 주소의 ?party= → 마지막으로 연 파티표
(() => {
  const q = boardFrom(new URLSearchParams(location.search).get('party') || '');
  P.board = q || MAIN;
  const c = LS.get('partyCache', null);   // 지난번에 본 이번 주 파티표를 먼저
  if (c && c.board === P.board && c.week === P.week && c.d && c.d.id === P.board) { P.data = c.d; P.stale = true; }
  setUrl(); render(); load(); poll();
})();

// 미리 불러 둔 뒤 다른 탭에 있다가 오면: 30초 넘게 지났으면 바뀐 게 있는지 바로 확인
window.MVPParty = { render: () => { render(); if (P.data && !P.loading && Date.now() - (P.at || 0) > 30000) revCheck(); }, open: openBoard };
})();
