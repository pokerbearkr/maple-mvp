// 강화 기록 탭 — 각자 넥슨 Open API 키로 잠재능력 재설정·스타포스 기록을 받아 횟수·메소·운 등급을 보여줌 (12-28, 츄츄지지 같은 화면)
// 키는 이 브라우저(localStorage)에만 두고 넥슨(open.api.nexon.com)으로만 보냄. 받은 기록도 이 브라우저(IndexedDB)에만 둠
// 랭킹에는 그 캐릭터·계정의 요약(횟수·메소·운)만 우리 서버(luck_board·luck_acct)로 보냄 — 키·원본 기록은 안 보냄
// 01-03 사용자 "키 불러와서 자기 운 조회하면 자동으로 랭킹에 등록" → 넥슨에서 다 받으면 기록이 충분한 캐릭터·월드 계정을 자동으로 올림(내린 건 다시 안 올림)
(() => {
'use strict';
const M = window.MVP;
const { esc, n0, toast, LS, api, mesoC, meso } = M;
const $ = (s, el = document) => el.querySelector(s);
const root = () => $('#histRoot');
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

// ---------- 날짜 (넥슨 기록 날짜는 한국 시간) ----------
const kstDay = (ms = Date.now()) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const addDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dayMs = (d) => Date.parse(d + 'T00:00:00+09:00');
const MIN_DAY = { starforce: '2023-12-27', potential: '2024-01-25', cube: '2022-11-25' };   // 넥슨이 주는 가장 오래된 날 (잠재 재설정·큐브는 최대 2년)
const POT_KEEP = 729;
const SF_NEW_FROM = '2025-03-20';   // 스타포스 개편(30성) 업데이트 날 — 이전 기록은 예전 확률표
const KINDS = ['potential', 'starforce', 'cube'];   // cube = 큐브 아이템 사용 기록(카르마 블랙·화이트 에디셔널·메멘토 골드·실버 등, 12-28 추가)

// ---------- 확률표 ----------
// 예전 스타포스(2025-03-20 전) [성공%, 파괴%], 스타캐치 없이
const SF_OLD = [[95, 0], [90, 0], [85, 0], [85, 0], [80, 0], [75, 0], [70, 0], [65, 0], [60, 0], [55, 0], [50, 0], [45, 0], [40, 0], [35, 0], [30, 0],
  [30, 2.1], [30, 2.1], [30, 2.1], [30, 2.8], [30, 2.8], [30, 7], [30, 7], [3, 19.4], [2, 29.4], [1, 39.6]];
const GRADE = { 레어: 1, 에픽: 2, 유니크: 3, 레전드리: 4 };
const GN = ['-', '레어', '에픽', '유니크', '레전드리'];
// 잠재능력 재설정 등급 상승 확률(%)·천장 (레어→에픽, 에픽→유니크, 유니크→레전드리) — DB toy_data에서 다시 받음
// 12-28 고침: 메소 '에디셔널 잠재능력 재설정'은 화이트 에디셔널 큐브의 절반(레어→에픽 2.3810%, 에픽→유니크 0.9804%, 천장 62/152/214) — 공식 확률 페이지 cube/addi.
// 전엔 큐브 값(4.7619/1.9608, 31/76)을 써서 에디 기대 등업이 2배로 잡혀 운이 너무 나쁘게 나왔음
const UP = { pot: { up: [15, 3.5, 1.4], ceil: [10, 42, 107] }, addi: { up: [2.381, 0.9804, 0.7], ceil: [62, 152, 214] } };
const CALC_V = 6;   // 6: 옵션운 = 아이템별 최고 옵 · 5: 옵션운(유효 2줄↑)을 종합에 합침 · 4: 요약에 운빨수치용 sk·dk, 큐브 메소 환산   // 운 계산 방식 (랭킹에 올린 요약에 같이 저장 — 예전 계산 표시용)
// 기록 종류 이름이 메소 재설정이 아니면(큐브 아이템이 섞일 때) 그 큐브의 공식 확률로 — 모르는 이름은 운 계산에서 뺌. 최고 등급 밖은 0
// 큐브 아이템: 공식 확률형 아이템 페이지(cube/black·addi·artisan·master·strange·strangeAddi). [이름, 등업 확률(레어→에픽, 에픽→유니크, 유니크→레전드리), 천장 또는 null]
// 레드 큐브·펄스 인핸서 등 확인 못 한 건 운 계산에서 뺌(횟수는 셈)
const KIND_UP = [
  [/수상한 에디셔널|브론즈 에디셔널/, '브론즈 에디셔널', [0.4, 0, 0], null],
  [/수상한 큐브|브론즈 큐브/, '브론즈', [0.9901, 0, 0], null],
  [/장인|실버/, '실버', [4.7619, 1.1858, 0], null],
  [/명장|골드/, '골드', [7.9994, 1.6959, 0.1996], null],
  [/에디셔널 큐브/, '화이트 에디셔널', [4.7619, 1.9608, 0.7], [31, 76, 214]],
  [/블랙/, '블랙', [15, 3.5, 1.4], [10, 42, 107]],
];
const kindOf = (k) => KIND_UP.find(([re]) => re.test(k)) || null;
const upRate = (t, k, g) => { if (!k) return UP[t].up[g - 1]; const m = kindOf(k); return m ? m[2][g - 1] : null; };
const ceilOf = (t, k) => { if (!k) return UP[t].ceil; const m = kindOf(k); return m ? m[3] : null; };
const kindName = (k) => !k ? '메소 재설정' : (kindOf(k) ? kindOf(k)[1] + ' 큐브' : k);
const shortKind = (y) => y.kn === '메소 재설정' ? (y.t === 'pot' ? '메소 윗잠' : '메소 에디') : y.kn.replace(' 큐브', '').replace('화이트 에디셔널', '화이트 에디').replace('브론즈 에디셔널', '브론즈 에디');

// ---------- 옵션운 (01-01 사용자 "큐브 옵션운도 — 한 번에 완성까지 하고 종합에 합치자") ----------
// optp.json = 공식 큐브 확률 검색(maplestory.nexon.com 확률형 아이템 > 큐브) 옵션표: 큐브 7종 × 부위 20 × 레벨 구간 4 × 등급 × 줄 1·2·3 (2·3번째 줄은 이탈 포함).
// 01-01 사용자 "좋은 옵인데 운이 안 좋게 보여" → 아이템별 '최고 옵' 운으로: 아이템(윗잠/에디)마다 가장 높은 등급에서 돌린 것만 보고,
// 그중 최고 결과(유효 줄 점수)가 그 횟수 안에 나올 확률 = 1 − Π(1 − 그 한 번에 그 점수 이상이 나올 확률) → 작을수록 운 좋음. 아이템들을 Stouffer로 합침
const OPTP_V = 1;
const OPT_CUBE = [[/수상한 에디셔널|브론즈 에디셔널/, '2730002'], [/수상한|브론즈/, '2711000'], [/장인|실버/, '2711003'], [/명장|골드/, '2711004'], [/에디셔널/, '5062500'], [/블랙/, '5062010'], [/레드/, '5062009']];
const optCube = (r) => !r.k ? (r.a ? '5062500' : '5062010') : ((OPT_CUBE.find(([re]) => re.test(r.k)) || [])[1] || null);   // 메소 재설정 = 블랙·에디셔널 큐브 표
const PART_NO = { 무기: 1, 엠블렘: 2, 보조무기: 3, 포스실드: 4, 소울링: 4, 방패: 5, 모자: 6, 상의: 7, 한벌옷: 8, 하의: 9, 신발: 10, 장갑: 11, 망토: 12, 벨트: 13, 어깨장식: 14, 얼굴장식: 15, 눈장식: 16, 귀고리: 17, 귀걸이: 17, 반지: 18, 펜던트: 19, 기계심장: 20 };
const NO_CUBE_PART = /뱃지|훈장|포켓|칭호|안드로이드|하트$|토템/;
function partNo(r) {
  const p = String(r.p || '').replace(/\s/g, '');
  if (!p) return 0;
  if (p === '보조무기' && /포스실드|소울링/.test(r.i || '')) return 4;
  return PART_NO[p] || (NO_CUBE_PART.test(p) ? 0 : 1);   // 그 밖의 이름은 무기 종류(두손검 등)로 봄
}
let OPTP = null, optWait = null;
function optLoad() {
  if (OPTP) return Promise.resolve(OPTP);
  if (!optWait) optWait = fetch('optp.json?v=' + OPTP_V).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((j) => { OPTP = j && j.cubes ? j : null; optWait = null; OPT_V.clear(); if (OPTP && started) paint(); return OPTP; });
  return optWait;
}
const CS = new Map();
function csOf(c) {   // 캐릭터 주스탯 (직업을 모르면 넉넉하게 전부)
  const info = S.chars[c], cls = (info && info.cls) || '';
  if (CS.has(cls)) return CS.get(cls);
  let x = null;
  if (cls && M.clsStats) {
    const z = { STR: 0, DEX: 0, INT: 0, LUK: 0 }, a = M.clsStats(cls, { ...z, STR: 1 }), b = M.clsStats(cls, { ...z, LUK: 1 });
    if (a.main === b.main) {
      const st = a.kind === 'xenon' ? ['STR', 'DEX', 'LUK'] : a.main === 'HP' ? [] : [a.main];
      x = { key: st.join('') + (a.main === 'HP' ? 'H' : '') + (a.mag ? 'm' : 'a'), stats: new Set(st), atk: new Set([a.mag ? '마력' : '공격력']), hp: a.main === 'HP' };
    }
  }
  if (!x) x = { key: 'any', stats: new Set(['STR', 'DEX', 'INT', 'LUK']), atk: new Set(['공격력', '마력']), hp: false };
  CS.set(cls, x); return x;
}
// 유효 줄: 주스탯%·올스탯%·9렙당 주스탯·공/마% · 무기·보조·엠블렘은 공/마%·보공·방무만 · 에디(무기류 빼고)는 공/마 +n · 장갑 크뎀 · 모자 쿨감 · 장신구 드롭·메획
function optGood(raw, P, addi, cs) {
  const s = String(raw || '').replace(/\s*:\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const wep = P >= 1 && P <= 5;
  let m;
  if (wep) return (!!(m = s.match(/^(공격력|마력) \+\d+%$/)) && cs.atk.has(m[1])) || /^(보스 몬스터 데미지|몬스터 방어율 무시) \+\d+%$/.test(s);   // 무기·보조·엠블렘은 공(마)%·보공·방무만
  if ((m = s.match(/^(STR|DEX|INT|LUK) \+\d+%$/))) return cs.stats.has(m[1]);
  if (/^최대 HP \+\d+%$/.test(s)) return cs.hp;
  if (/^올스탯 \+\d+%$/.test(s)) return !cs.hp;
  if ((m = s.match(/^캐릭터 기준 9레벨 당 (STR|DEX|INT|LUK) \+\d+/))) return cs.stats.has(m[1]);   // 뒤에 '(최대 300레벨)'이 붙음
  if ((m = s.match(/^(공격력|마력) \+\d+%$/))) return cs.atk.has(m[1]);
  if (addi && (m = s.match(/^(공격력|마력) \+\d+$/))) return cs.atk.has(m[1]);
  if (P === 11) return /^크리티컬 데미지 \+\d+%$/.test(s);
  if (P === 6) return /재사용 대기\s?시간 -\d+초/.test(s);
  if (P >= 15 && P <= 19) return /^(아이템 드롭률|메소 획득량) \+\d+%$/.test(s);
  return false;
}
const optNum = (n) => { const m = String(n).match(/[+-](\d+(?:\.\d+)?)/); return m ? +m[1] : 0; };
const optFam = (n) => String(n).replace(/\s*:\s*/g, ' ').replace(/([+-])\d+(\.\d+)?/, '$1#');
const FMAX = new Map();
function famMax(P, lk) {   // 옵션 종류별로 그 부위·레벨 구간에서 나올 수 있는 가장 큰 값 (모든 큐브·등급)
  const key = P + '|' + lk; if (FMAX.has(key)) return FMAX.get(key);
  const m = {};
  for (const C of Object.keys(OPTP.cubes)) for (let g = 1; g <= 4; g++) {
    const T = OPTP.cubes[C][`${P}|${lk}|${g}`]; if (!T) continue;
    for (const ti of T) for (const [ni] of OPTP.tables[ti]) { const n = OPTP.names[ni], f = optFam(n); m[f] = Math.max(m[f] || 0, optNum(n)); }
  }
  FMAX.set(key, m); return m;
}
// 한 줄 점수 = 유효 줄이면 값 ÷ 그 종류 최대값 (레전드리 최고 줄 = 1), 아니면 0 → 한 번 결과 점수 = 세 줄 합 (0 ~ 3)
const lineScore = (n, P, addi, cs, fm) => optGood(n, P, addi, cs) ? Math.min(1, optNum(n) / (fm[optFam(n)] || optNum(n) || 1)) : 0;
const r4s = (x) => Math.round(x * 1e4) / 1e4;
const OPT_V = new Map();
function optDist(C, P, L, g, addi, cs) {   // 한 번 돌렸을 때 점수 분포 [[점수, 확률]] (줄 1·2·3 공식 확률, 줄끼리는 따로)
  const lk = M.cube.lvKey(L), key = [C, P, lk, g, addi, cs.key].join('|');
  if (OPT_V.has(key)) return OPT_V.get(key);
  const T = OPTP && OPTP.cubes[C] && OPTP.cubes[C][`${P}|${lk}|${g}`];
  let d = null;
  if (T) {
    const fm = famMax(P, lk); let acc = new Map([[0, 1]]);
    for (const ti of T) {
      const ld = new Map();
      for (const [ni, pct] of OPTP.tables[ti]) { const x = r4s(lineScore(OPTP.names[ni], P, addi, cs, fm)); ld.set(x, (ld.get(x) || 0) + pct / 100); }
      const nd = new Map();
      for (const [x, px] of acc) for (const [y, py] of ld) { const z = r4s(x + y); nd.set(z, (nd.get(z) || 0) + px * py); }
      acc = nd;
    }
    d = [...acc.entries()].sort((u, v) => u[0] - v[0]);
  }
  OPT_V.set(key, d); return d;
}
const distGe = (d, x) => d.reduce((a, [s, p]) => a + (s >= x - 1e-9 ? p : 0), 0);
const distGt = (d, x) => d.reduce((a, [s, p]) => a + (s > x + 1e-9 ? p : 0), 0);
function optScore(r, lvOf) {   // → { s: 결과 점수, d: 그 한 번의 점수 분포 } 또는 null(옵션운에서 뺌)
  if (!OPTP || !r.o || r.o.length < 3 || !(r.g1 >= 2)) return null;
  const C = optCube(r), P = partNo(r), L = r.l || lvOf.get(r.i) || 0;
  if (!C || !P || !L) return null;
  const cs = csOf(r.c), d = optDist(C, P, L, r.g1, r.a, cs);
  if (!d) return null;
  const fm = famMax(P, M.cube.lvKey(L));
  return { s: r4s(r.o.slice(0, 3).reduce((a, x) => a + lineScore(x, P, r.a, cs, fm), 0)), d };
}
function optSeg(rolls) {   // 한 아이템(윗잠/에디)의 가장 높은 등급 구간 → 최고 옵 운
  const g = Math.max(...rolls.map((x) => x.r.g1)), R = rolls.filter((x) => x.r.g1 === g);
  const best = R.reduce((a, x) => (x.s > a.s ? x : a), R[0]);
  let noGe = 1, noGt = 1, sumGe = 0;
  for (const x of R) { const ge = distGe(x.d, best.s); noGe *= 1 - ge; noGt *= 1 - distGt(x.d, best.s); sumGe += ge; }
  const top = Math.min(1 - 1e-9, Math.max(1e-9, ((1 - noGe) + (1 - noGt)) / 2));
  return { g, n: R.length, best: best.r, s: best.s, p1: sumGe / R.length, top, z: PhiInv(1 - top) };
}
const optMarks = (r) => { if (!r.o) return null; const P = partNo(r); if (!P) return null; const cs = csOf(r.c); return r.o.map((x) => optGood(x, P, r.a, cs)); };

// ---------- 상태 ----------
const S = {
  key: LS.get('nxKey', ''), acct: '', period: 'all', ch: LS.get('histChar', ''),   // 12-28 사용자 "항상 전체를 기본으로" — 열 때마다 전체 (칩은 그때만 좁혀 보기)
  opt: Object.assign({ cat: true, mvp: 0, pc: false }, LS.get('histOpt', {})),
  chars: LS.get('histChars', {}), lvs: LS.get('histLv', {}),
  recs: { potential: [], starforce: [] }, range: null, got: 0, want: 0,
  busy: false, stop: false, prog: '', err: '', calls: 0, editKey: false, more: {}, openIt: new Set(),
  board: null, boardErr: '', mine: new Set(LS.get('luckMine', [])), off: new Set(LS.get('luckOff', [])), world: LS.get('histWorld', ''),
  boardA: null, boardAErr: '', acctMine: LS.get('luckAcctMine', {}), bView: LS.get('luckView', 'char'), bWorld: LS.get('luckWorld', ''), bSort: LS.get('luckSort', 'luck'),
  hv: 'pot', hItem: '', hKind: '', hRes: '', hPage: 0, noOpt: 0,
};
const callsToday = () => { const c = LS.get('nxCalls', {}); return c.d === kstDay() ? c.n : 0; };
const callAdd = () => { const d = kstDay(), c = LS.get('nxCalls', {}); LS.set('nxCalls', { d, n: (c.d === d ? c.n : 0) + 1 }); };

// ---------- 넥슨 Open API (사용자 키, 브라우저에서 바로) ----------
const NX = 'https://open.api.nexon.com/maplestory/v1/';
class NxErr extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const NX_MSG = {
  OPENAPI00002: '이 키로는 메이플스토리 API를 쓸 수 없어요 (애플리케이션 만들 때 게임을 메이플스토리로 골랐는지 확인해 주세요)',
  OPENAPI00005: 'API 키가 맞지 않아요 — 키를 다시 확인해 주세요',
  OPENAPI00007: '넥슨 호출 한도를 넘었어요 (개발 단계 키는 하루 1,000번). 받은 날짜는 저장돼 있으니 내일 다시 누르면 이어서 받아요',
  OPENAPI00009: '넥슨이 아직 데이터를 준비 중이에요. 잠시 뒤에 다시 해 주세요',
  OPENAPI00010: '게임 점검 중이라 넥슨 API가 쉬고 있어요',
  OPENAPI00011: '넥슨 API 점검 중이에요',
};
// 동시에 여러 개 + 1초 한도 맞추기. 개발 단계 키(test_…)는 1초 5번, 그 밖(서비스 단계 live_… 등)은 한도가 훨씬 커서 한꺼번에 (429가 오면 알아서 줄임)
const LIM = { conc: 3, gap: 205 };
const isDev = (key) => /^test_/i.test(key);
const limFor = (key) => isDev(key) ? { conc: 3, gap: 205 } : { conc: 16, gap: 0 };
let active = 0, nextAt = 0; const waiters = [];
async function slot() {
  while (active >= LIM.conc) await new Promise((ok) => waiters.push(ok));
  active++;
  const now = Date.now(), at = Math.max(now, nextAt); nextAt = at + LIM.gap;
  if (at > now) await sleep(at - now);
}
function release() { active--; const w = waiters.shift(); if (w) w(); }
async function nx(path, params) {
  for (let t = 0; ; t++) {
    await slot();
    S.calls++; callAdd();
    let res, j = null, netErr = false;
    try {
      res = await fetch(NX + path + '?' + new URLSearchParams(params), { headers: { 'x-nxopen-api-key': S.key } });
      j = await res.json().catch(() => null);
    } catch { netErr = true; } finally { release(); }
    if (netErr) {
      if (t < 2) { await sleep(1500); continue; }
      throw new NxErr('net', '넥슨 서버에 연결이 안 돼요 (인터넷, 또는 광고 차단 확장이 막고 있는지 확인해 주세요)');
    }
    if (res.ok) return j || {};
    const code = (j && j.error && j.error.name) || 'HTTP' + res.status;
    if (code === 'OPENAPI00007' && t < 3) {   // 1초 한도면 천천히 하고 다시 (하루 한도면 계속 이러다 멈춤)
      LIM.conc = Math.max(1, Math.floor(LIM.conc / 2)); LIM.gap = Math.min(1000, Math.max(250, LIM.gap * 1.5));
      await sleep(1000 * (t + 1)); continue;
    }
    if ((code === 'OPENAPI00001' || res.status >= 500) && t < 2) { await sleep(1500); continue; }
    throw new NxErr(code, NX_MSG[code] || `넥슨 API 오류 (${code})`);
  }
}

// ---------- 받은 기록 저장 (IndexedDB, 안 되면 이 창에서만) ----------
const DB = (() => {
  let p = null; const mem = new Map();
  const open = () => p || (p = new Promise((ok, no) => {
    if (!window.indexedDB) return no(new Error('no idb'));
    const r = indexedDB.open('mvp-hist', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('days');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  }).catch(() => null));
  async function run(mode, fn) {
    const db = await open(); if (!db) return null;
    return new Promise((ok, no) => { const t = db.transaction('days', mode); const q = fn(t.objectStore('days')); t.oncomplete = () => ok(q && q.result); t.onerror = () => no(t.error); });
  }
  return {
    async put(k, v) { mem.set(k, v); try { await run('readwrite', (s) => s.put(v, k)); } catch { /* 이 창에서만 */ } },
    async range(lo, hi) {   // → Map(key → value)
      const out = new Map([...mem].filter(([k]) => k >= lo && k <= hi));
      try {
        const db = await open(); if (!db) return out;
        await new Promise((ok, no) => {
          const t = db.transaction('days', 'readonly'), q = t.objectStore('days').openCursor(IDBKeyRange.bound(lo, hi));
          q.onsuccess = () => { const c = q.result; if (c) { out.set(c.key, c.value); c.continue(); } };
          t.oncomplete = ok; t.onerror = () => no(t.error);
        });
      } catch { /* mem만 */ }
      return out;
    },
    async clear(prefix) {
      for (const k of [...mem.keys()]) if (k.startsWith(prefix)) mem.delete(k);
      try { await run('readwrite', (s) => s.delete(IDBKeyRange.bound(prefix, prefix + '\uffff'))); } catch { /* */ }
    },
  };
})();
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

// 넥슨 기록 → 짧은 모양 (필요한 것만)
const flag = (v) => (v && !/미적용|미해당|않음/.test(v)) ? 1 : 0;
function packPot(x) {
  const addi = /에디셔널/.test(x.potential_type || '');
  const g1 = GRADE[addi ? x.additional_potential_option_grade : x.potential_option_grade] || 0;
  const bf = (addi ? x.before_additional_potential_option : x.before_potential_option) || [];
  const up = x.item_upgrade_result === '성공' ? 1 : 0;
  const g0 = Math.max(0, ...bf.map((o) => GRADE[o && o.grade] || 0)) || (g1 ? g1 - up : 0);   // 첫 줄 = 장비 등급 (가장 높은 줄)
  const kd = /^(에디셔널 )?잠재능력 재설정$/.test(x.potential_type || '') ? undefined : String(x.potential_type || '').slice(0, 20);   // 다른 종류(큐브 등)가 섞이는지 보려고
  const af = (addi ? x.after_additional_potential_option : x.after_potential_option) || [];
  const o = af.slice(0, 3).map((q) => String((q && q.value) || '').slice(0, 30));   // 바뀐 뒤 옵션 줄 (기록 목록용)
  return { k: kd, o: o.length ? o : undefined, t: x.date_create, c: x.character_name, i: x.target_item, p: x.item_equipment_part, l: x.item_level || 0, a: addi ? 1 : 0, g0, g1, up,
    m: /적용중|적용 중/.test(x.miracle_time_flag || '') && !/않음/.test(x.miracle_time_flag || '') ? 1 : 0, q: x.upgrade_guarantee ? 1 : 0, s: x.upgrade_guarantee_count || 0 };
}
function packSf(x) {
  const r = x.item_upgrade_result || '';
  const sc = x.starcatch_result == null ? null : /성공/.test(String(x.starcatch_result)) ? 1 : 0;
  const ev = (x.starforce_event_list || []).map((e) => ({ sr: e.success_rate, dr: e.destroy_decrease_rate, cr: e.cost_discount_rate, pv: e.plus_value, rg: e.starforce_event_range || '' }));
  return { t: x.date_create, c: x.character_name, w: x.world_name, i: x.target_item, b: x.before_starforce_count, a: x.after_starforce_count,
    r: r === '성공' ? 's' : r === '파괴' ? 'd' : /하락/.test(r) ? 'k' : 'f', sc, dd: flag(x.destroy_defence), ct: flag(x.chance_time), sup: flag(x.superior_item_flag),
    ef: flag(x.event_field_flag), ps: /미적용/.test(x.protect_shield || '미적용') ? 0 : 1, ui: x.upgrade_item || '', ev: ev.length ? ev : undefined };
}
function packCube(x) {   // 큐브 아이템 기록 — 모양은 잠재 재설정과 같고 potential_type 대신 cube_type
  const r = packPot({ ...x, potential_type: /에디셔널/.test(x.cube_type || '') ? '에디셔널 잠재능력 재설정' : '잠재능력 재설정' });
  r.k = String(x.cube_type || '큐브').slice(0, 30);
  return r;
}
const PACK = { potential: packPot, starforce: packSf, cube: packCube };

async function fetchDay(kind, day) {
  const out = [];
  let j = await nx('history/' + kind, { count: 1000, date: day });
  for (let pg = 0; pg < 50; pg++) {
    for (const x of j[kind + '_history'] || []) out.push(PACK[kind](x));
    if (!j.next_cursor) break;
    j = await nx('history/' + kind, { count: 1000, cursor: j.next_cursor });
  }
  return out;
}

// ---------- 기간 ----------
function daysFor(kind, period = S.period) {
  const to = kstDay();
  let from = period === 'all' ? MIN_DAY[kind] : addDay(to, -(Number(period) - 1));
  if (from < MIN_DAY[kind]) from = MIN_DAY[kind];
  if (kind !== 'starforce' && from < addDay(to, -POT_KEEP)) from = addDay(to, -POT_KEEP);
  const out = []; for (let d = to; d >= from; d = addDay(d, -1)) out.push(d);
  return out;   // 최근 날부터
}
const isFinal = (day, at) => at >= dayMs(day) + 30 * 3600e3;   // 다음 날 오전 6시 뒤에 받은 날은 다시 안 받음
const pkey = (kind, day) => `${S.acct}|${kind}|${day}`;

async function recsFor(period) {   // 저장해 둔 것만 읽음 (넥슨 호출 없음)
  S.acct = S.acct || (await sha(S.key)).slice(0, 12);
  let got = 0, want = 0, noOpt = 0; const recs = { potential: [], starforce: [] };
  for (const kind of KINDS) {
    const days = daysFor(kind, period); want += days.length;
    const m = await DB.range(pkey(kind, days[days.length - 1]), pkey(kind, days[0]));
    const into = kind === 'starforce' ? recs.starforce : recs.potential;   // 큐브 기록은 잠재 기록과 같이 셈 (k = 큐브 이름)
    for (const [, v] of m) { got++; if (kind !== 'starforce' && !v.ov && v.recs.length) noOpt++; for (const r of v.recs) into.push(r); }
  }
  for (const k of ['potential', 'starforce']) recs[k].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));
  return { recs, got, want, noOpt };
}
async function loadCached() {
  if (!S.key) return;
  const x = await recsFor(S.period);
  S.recs = x.recs; S.got = x.got; S.want = x.want; S.noOpt = x.noOpt;
}

async function fetchAll(opt = {}) {
  if (S.busy) return;
  if (!S.key) { toast('넥슨 API 키를 먼저 넣어 주세요'); return; }
  S.busy = true; S.stop = false; S.err = ''; S.calls = 0; S.prog = '받을 날짜 확인하는 중…'; paint();
  try {
    S.acct = (await sha(S.key)).slice(0, 12);
    const todo = [];
    const lists = KINDS.map((k) => daysFor(k, 'all'));   // 받기는 늘 전체(받은 날은 건너뜀) — 기간 칩은 보는 범위만
    const have = await Promise.all(KINDS.map((k, i) => DB.range(pkey(k, lists[i][lists[i].length - 1]), pkey(k, lists[i][0]))));
    const n = Math.max(...lists.map((l) => l.length));
    for (let i = 0; i < n; i++) for (let k = 0; k < KINDS.length; k++) {   // 최근 날부터, 두 기록을 번갈아
      const day = lists[k][i]; if (!day) continue;
      const v = have[k].get(pkey(KINDS[k], day));
      if (!v || !isFinal(day, v.at) || (opt.opts !== false && KINDS[k] !== 'starforce' && !v.ov && v.recs.length)) todo.push([KINDS[k], day]);   // 옵션 줄 없이 받은 날도 다시 (옵션운, 01-01부터 기본)
    }
    let done = 0, recsN = 0, next = 0, lastPaint = Date.now();
    Object.assign(LIM, limFor(S.key));
    const t0 = Date.now();
    const status = () => {
      const left = todo.length - done, rate = done / Math.max(1, (Date.now() - t0) / 1000);
      S.prog = `${n0(done)} / ${n0(todo.length)} 받는 중 · 기록 ${n0(recsN)}건${done > 6 && left ? ` · 약 ${Math.ceil(left / rate)}초 남음` : ''}`;
      progPaint(done / Math.max(1, todo.length));
    };
    status();
    const worker = async () => {
      while (!S.err && !S.stop && next < todo.length) {
        const [kind, day] = todo[next++];
        try {
          const recs = await fetchDay(kind, day);
          recsN += recs.length;
          await DB.put(pkey(kind, day), { recs, at: Date.now(), ov: 1 });   // ov: 옵션 줄까지 담은 날
        } catch (e) {
          if (e.code === 'OPENAPI00004') await DB.put(pkey(kind, day), { recs: [], at: Date.now() });   // 그 날은 못 받는 날(너무 오래됨 등)
          else if (e.code === 'OPENAPI00009' && day === kstDay()) { /* 오늘 것은 아직 준비 중 — 넘어감 */ }
          else { S.err = S.err || e.message; break; }
        }
        done++; status();
        if (Date.now() - lastPaint > 2000) { lastPaint = Date.now(); await loadCached(); paint(); }   // 받는 동안에도 결과가 보이게
      }
    };
    await Promise.all(Array.from({ length: LIM.conc + 1 }, worker));
    if (S.stop && !S.err) S.err = '멈췄어요. 받은 날짜까지는 저장돼 있어요';
    await loadCached();
    if (!S.err) await charsFetch();
    if (!S.err && !S.server) { autoDone = true; setTimeout(() => autoRegister(), 0); }   // 다 받았으면 자동으로 랭킹에 (이미 올린 건 새 기록으로 갱신)
    else if (!S.err) setTimeout(() => autoRefreshMine(), 0);
    if (!S.err && todo.length) toast(`넥슨에서 ${n0(done)}일치를 새로 받았어요 (호출 ${S.calls}번)`);
    else if (!S.err) toast('이미 다 받아 둔 기간이에요');
  } catch (e) { S.err = e.message || String(e); }
  S.busy = false; S.prog = '';
  paint();
}

// 캐릭터 그림·레벨·직업 + 장비 레벨(스타포스 메소 계산용) — 캐릭터당 넥슨 호출 3번, 3일마다
async function charsFetch() {
  const names = new Set([...S.recs.starforce, ...S.recs.potential].map((r) => r.c).filter(Boolean));
  const need = [...names].filter((n) => !S.chars[n] || Date.now() - S.chars[n].at > 3 * 864e5).slice(0, 25);
  let i = 0;
  await Promise.all(need.map(async (name) => {
    if (S.stop || S.err) return;
    try {
      const { ocid } = await nx('id', { character_name: name });
      const [b, e] = await Promise.all([nx('character/basic', { ocid }), nx('character/item-equipment', { ocid })]);
      for (const key of ['item_equipment', 'item_equipment_preset_1', 'item_equipment_preset_2', 'item_equipment_preset_3', 'dragon_equipment', 'mechanic_equipment']) {
        for (const it of e[key] || []) { const lv = Number(it.item_base_option && it.item_base_option.base_equipment_level) || 0; if (it.item_name && lv) S.lvs[it.item_name] = lv; }
      }
      S.chars[name] = { at: Date.now(), world: b.world_name || '', cls: b.character_class || '', lv: b.character_level || 0, img: b.character_image || '' };
    } catch (e) {
      if (['OPENAPI00007', 'OPENAPI00005', 'OPENAPI00002', 'net'].includes(e.code)) { S.err = S.err || e.message; return; }
      S.chars[name] = { at: Date.now(), missing: true };   // 지운 캐릭터 등
    }
    S.prog = `캐릭터 정보 받는 중… ${++i}/${need.length}`; progPaint(i / need.length);
  }));
  const lk = Object.keys(S.lvs); if (lk.length > 3000) for (const k of lk.slice(0, lk.length - 3000)) delete S.lvs[k];
  LS.set('histChars', S.chars); LS.set('histLv', S.lvs);
}

// ---------- 통계 ----------
function erfc(x) {   // Numerical Recipes erfcc (오차 1.2e-7)
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}
const Phi = (z) => 0.5 * erfc(-z / Math.SQRT2);
function PhiInv(p) {   // Acklam
  p = Math.min(1 - 1e-12, Math.max(1e-12, p));
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const q0 = p < 0.02425 ? Math.sqrt(-2 * Math.log(p)) : p > 1 - 0.02425 ? Math.sqrt(-2 * Math.log(1 - p)) : null;
  if (q0 != null) { const x = (((((c[0] * q0 + c[1]) * q0 + c[2]) * q0 + c[3]) * q0 + c[4]) * q0 + c[5]) / ((((d[0] * q0 + d[1]) * q0 + d[2]) * q0 + d[3]) * q0 + 1); return p < 0.5 ? x : -x; }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}
// 확률이 제각각인 시도들(포아송-이항)에서 실제 k번 → '상위 몇 %' (작을수록 운 좋음, 같은 값은 반씩)
function luck(ps, k, more = true) {
  const n = ps.length; if (!n) return null;
  let mu = 0, v = 0; for (const p of ps) { mu += p; v += p * (1 - p); }
  if (v < 1e-9) return null;
  const sd = Math.sqrt(v);
  const cap = Math.min(n, Math.ceil(Math.max(k, mu) + 12 * sd + 12));
  let top;
  if (n * cap <= 3e7) {
    const f = new Float64Array(cap + 2); f[0] = 1; let hi = 0;   // f[cap+1] = cap+1번 이상
    for (const p of ps) {
      if (p <= 0) continue;
      const tp = Math.min(hi + 1, cap + 1);
      for (let j = tp; j >= 1; j--) f[j] = j === cap + 1 ? f[j] + f[j - 1] * p : f[j] * (1 - p) + f[j - 1] * p;
      f[0] *= 1 - p; hi = tp;
    }
    let lt = 0; for (let j = 0; j < k; j++) lt += f[j];
    const eq = f[k] || 0;
    top = more ? Math.max(0, 1 - lt - eq) + eq / 2 : lt + eq / 2;
  } else { const z = (k - mu) / sd; top = more ? 1 - Phi(z) : Phi(z); }
  top = Math.min(1 - 1e-9, Math.max(1e-9, top));
  return { mu, sd, k, n, top, z: PhiInv(1 - top) };
}
function combine(list) {   // 여러 운을 하나로 (정보량 = 표준편차로 가중한 Stouffer)
  const L = list.filter((x) => x && x.sd > 0);
  if (!L.length) return null;
  const w2 = L.reduce((a, x) => a + x.sd * x.sd, 0);
  const z = L.reduce((a, x) => a + x.sd * x.z, 0) / Math.sqrt(w2);
  return { z, top: 1 - Phi(z), info: Math.sqrt(w2) };
}
// 츄츄식 '운빨수치': 기대보다 몇 % 더(덜) — 성공·등업은 실제/기대 − 1, 파괴는 1 − 실제/기대 (+가 운 좋음)
const ratePct = (act, exp, fewerBetter = false) => exp > 0 ? (fewerBetter ? 1 - act / exp : act / exp - 1) * 100 : null;
const pctTxt = (v) => v == null ? '-' : `<b class="${v >= 0.05 ? 'good' : v <= -0.05 ? 'bad' : ''}">${v >= 0 ? '+' : ''}${Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1)}%</b>`;
const wonOf = (m) => { const w = M.wonPer100m && M.wonPer100m(); return w && m ? m / 1e8 * w : null; };
const wonTxt = (m) => { const w = wonOf(m); return w == null ? '' : `≈ ${w >= 1e4 ? (w / 1e4).toFixed(w >= 1e6 ? 0 : 1) + '만원' : n0(Math.round(w)) + '원'}`; };
const GRADES = [[0.01, 'SS', '신의 손'], [0.05, 'S', '금손'], [0.2, 'A', '운 좋음'], [0.4, 'B+', '조금 좋음'], [0.6, 'B', '평범'], [0.8, 'C', '조금 아쉬움'], [0.95, 'D', '운 나쁨'], [1.01, 'F', '똥손']];
const gradeOf = (top) => { const g = GRADES.find(([t]) => top <= t); return { g: g[1], label: g[2], cls: 'hg-' + g[1].replace('+', 'p').toLowerCase() }; };
function topTxt(top) {
  if (top == null) return '-';
  const x = top <= 0.5 ? top : 1 - top, pre = top <= 0.5 ? '상위' : '하위';
  const v = x * 100;
  return `${pre} ${v < 0.1 ? '0.1% 미만' : (v < 10 ? v.toFixed(1) : v.toFixed(0)) + '%'}`;
}

// ---------- 계산 ----------
function inRange(rg, s) {
  if (!rg) return true;
  return String(rg).split(',').some((p) => { const m = p.trim().match(/^(\d+)\s*~\s*(\d+)$/); return m ? s >= +m[1] && s <= +m[2] : Number(p) === s; });
}
function sfOdds(r) {   // → { ps, pd, okS, okD } 또는 null(운 계산에서 뺌)
  if (r.ui || r.sup || r.ct) return null;   // 강화권·슈페리얼·찬스타임
  const tbl = r.t.slice(0, 10) >= SF_NEW_FROM ? M.sf.SF_P : SF_OLD, row = tbl[r.b];
  if (!row) return null;
  let ps = row[0] / 100, pd = row[1] / 100, okS = true, okD = true;
  for (const e of r.ev || []) {
    if (!inRange(e.rg, r.b)) continue;
    if (e.sr != null && e.sr !== '') { if (Number(e.sr) >= 100) return null; okS = false; }
    if (e.dr) pd *= 1 - Number(e.dr) / 100;
  }
  if (r.dd) pd = 0;
  if (r.ef || r.ps) okD = false;
  if (r.sc === 1 || (r.sc == null && S.opt.cat)) { const ns = Math.min(1, ps * 1.05); pd = ps < 1 ? pd * (1 - ns) / (1 - ps) : 0; ps = ns; }
  return { ps, pd, okS, okD };
}
const SF_DIV_OLD = { 10: 571, 11: 314, 12: 214, 13: 157, 14: 107 };
function sfMeso(r, L) {   // 지금 기준 대략 (MVP·PC방은 옵션, 이벤트 할인·파괴 방지는 기록대로). 복구 비용은 빠짐
  if (r.ui || r.sup) return 0;
  const old = r.t.slice(0, 10) < SF_NEW_FROM, s = r.b, l = Math.floor(L / 10) * 10;
  const base = old ? Math.round((s < 10 ? 1000 + l ** 3 * (s + 1) / 36 : 1000 + l ** 3 * Math.pow(s + 1, 2.7) / (SF_DIV_OLD[s] || 200)) / 100) * 100 : M.sf.sfBaseCost(L, s);
  let disc = 0; for (const e of r.ev || []) if (e.cr && inRange(e.rg, s)) disc = Math.max(disc, Number(e.cr) / 100);
  const mvp = s < 17 ? (Number(S.opt.mvp) || 0) + (S.opt.pc ? 0.05 : 0) : 0;
  return Math.round((base * (1 - mvp) * (1 - disc) + (r.dd ? base * (old ? 1 : 2) : 0)) / 100) * 100;
}
const potMeso = (r) => { const g = r.g0 || r.g1; return !r.k && g >= 1 && g <= 4 && r.l ? M.cube.cubeMeso(!r.a, r.l, g) : 0; };   // 큐브 아이템은 메소 0

function analyze(ch, names, R = S.recs) {   // ch: 한 캐릭터, 아니면 names(그 월드 캐릭터들). R: 기록 (기본은 지금 기간)
  const ok = (r) => ch ? r.c === ch : !names || names.has(r.c);
  const P = R.potential.filter(ok), F = R.starforce.filter(ok);
  const lvOf = new Map(Object.entries(S.lvs)); for (const r of R.potential) if (r.l) lvOf.set(r.i, r.l);
  // 잠재능력 재설정
  const pot = { n: P.length, a: 0, cubes: 0, cubeVal: 0, meso: 0, up: 0, ps: [], mir: 0, guar: 0, byG: {}, kinds: {}, items: new Map() };
  const opt = { n: 0, noO: 0, segs: [], ready: !!OPTP }, optBy = new Map();
  for (const r of P) {
    const t = r.a ? 'addi' : 'pot';
    if (r.a) pot.a++;
    if (r.k) {
      pot.cubes++; pot.kinds[r.k] = (pot.kinds[r.k] || 0) + 1;
      const kd = kindOf(r.k), g = r.g0 || r.g1;   // 블랙 = 메소 윗잠 재설정, 화이트·에디셔널 큐브 = 메소 에디 재설정 1번 값으로 침
      if (kd && (kd[1] === '블랙' || kd[1] === '화이트 에디셔널') && g >= 1 && g <= 4 && r.l) pot.cubeVal += M.cube.cubeMeso(!r.a, r.l, g);
    }
    if (r.m) pot.mir++;
    const ms = potMeso(r); pot.meso += ms;
    const it = pot.items.get(r.c + '|' + r.i) || { c: r.c, i: r.i, p: r.p, l: r.l, pot: { n: 0, up: 0, ps: [], meso: 0 }, addi: { n: 0, up: 0, ps: [], meso: 0 }, byK: {} };
    const x = it[t]; x.n++; x.meso += ms; x.g = r.g1; x.s = r.s; x.k = r.k; x.last = r.t; it.last = r.t;
    pot.items.set(r.c + '|' + r.i, it);
    const kn0 = kindName(r.k), yk = kn0 + '|' + t;   // 아이템마다 어떤 큐브(재설정)를 몇 번
    const y = it.byK[yk] || (it.byK[yk] = { kn: kn0, raw: r.k || '', t, n: 0, upAll: 0, up: 0, gUp: 0, exp: 0, cnt: 0, meso: 0, from: r.g0, to: r.g1, first: r.t, last: r.t });
    y.n++; y.meso += ms; y.to = r.g1; y.last = r.t; if (r.up) y.upAll++;
    const os = optScore(r, lvOf);   // 옵션운 (천장 확정 등업이어도 옵션은 운)
    if (os) { opt.n++; const k2 = r.c + '|' + r.i + '|' + t; if (!optBy.has(k2)) optBy.set(k2, { it, t, rolls: [] }); optBy.get(k2).rolls.push({ r, ...os }); }
    else if (r.g1 >= 2 && !r.o) opt.noO++;
    if (r.q) { pot.guar++; if (r.up) y.gUp++; continue; }   // 천장 확정 등업은 운 계산에서 뺌
    if (r.g0 >= 1 && r.g0 < 4) {
      const rate = upRate(t, r.k, r.g0);
      if (!rate) continue;   // 모르는 큐브·최고 등급이라 못 오르는 것
      const p = Math.min(1, rate / 100 * (r.m ? 2 : 1));
      pot.ps.push(p); x.ps.push(p); if (r.up) { pot.up++; x.up++; }
      y.cnt++; y.exp += p; if (r.up) y.up++;
      const kn = kindName(r.k), gk = [kn, t, r.g0, r.m].join('|');
      const bg = pot.byG[gk] || (pot.byG[gk] = { kn, t, g: r.g0, m: r.m, rate, n: 0, up: 0, exp: 0 });
      bg.n++; bg.exp += p; if (r.up) bg.up++;
    }
  }
  pot.luck = luck(pot.ps, pot.up, true);
  for (const it of pot.items.values()) for (const t of ['pot', 'addi']) it[t].luck = luck(it[t].ps, it[t].up, true);
  for (const { it, t, rolls } of optBy.values()) { const sg = optSeg(rolls); sg.it = it; sg.t = t; it[t].opt = sg; opt.segs.push(sg); }
  opt.segs.sort((a, b) => a.top - b.top);
  if (opt.segs.length) { const m = opt.segs.length, z = opt.segs.reduce((a, x) => a + x.z, 0) / Math.sqrt(m); opt.luck = { z, top: 1 - Phi(z), sd: 0.5 * Math.sqrt(m), m }; }
  // 스타포스
  const sf = { n: F.length, s: 0, f: 0, d: 0, k: 0, meso: 0, noLv: 0, tickets: 0, ps: [], pd: [], sk: 0, dk: 0, byS: {}, items: new Map(), best: 0 };
  for (const r of F) {
    sf[r.r]++;
    if (r.ui) sf.tickets++;
    const L = lvOf.get(r.i);
    let ms = 0; if (L) ms = sfMeso(r, L); else if (!r.ui && !r.sup) sf.noLv++;
    sf.meso += ms;
    const it = sf.items.get(r.c + '|' + r.i) || { c: r.c, i: r.i, n: 0, s: 0, f: 0, d: 0, meso: 0, ps: [], pd: [], sk: 0, dk: 0, first: r.b, best: 0, noLv: !L };
    it.n++; it[r.r] = (it[r.r] || 0) + 1; it.meso += ms; it.now = r.a; it.best = Math.max(it.best, r.a); it.last = r.t;
    sf.best = Math.max(sf.best, r.a);
    sf.items.set(r.c + '|' + r.i, it);
    const o = sfOdds(r); if (!o) continue;
    const bs = sf.byS[r.b] || (sf.byS[r.b] = { s: r.b, n: 0, ok: 0, sexp: 0, d: 0, dexp: 0 });
    bs.n++;
    if (o.okS) { sf.ps.push(o.ps); it.ps.push(o.ps); bs.sexp += o.ps; if (r.r === 's') { sf.sk++; it.sk++; bs.ok++; } }
    if (o.okD && o.pd > 0) { sf.pd.push(o.pd); it.pd.push(o.pd); bs.dexp += o.pd; if (r.r === 'd') { sf.dk++; it.dk++; bs.d++; } }
  }
  sf.luckS = luck(sf.ps, sf.sk, true); sf.luckD = luck(sf.pd, sf.dk, false);
  for (const it of sf.items.values()) { it.luckS = luck(it.ps, it.sk, true); it.luckD = luck(it.pd, it.dk, false); it.luck = combine([it.luckS, it.luckD]); }
  const all = combine([pot.luck, opt.luck, sf.luckS, sf.luckD]);
  return { pot, opt, sf, all, meso: pot.meso + sf.meso, P, F };
}

// ---------- 그리기 ----------
const css = document.createElement('style');
css.textContent = `
  .hs-key { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .hs-key input { flex: 1; min-width: 220px; font-family: var(--mono); }
  .hs-keep { margin-top: 10px; padding: 8px 10px; border: 1px dashed var(--line); border-radius: 10px; display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .hs-keep.on { border-style: solid; border-color: var(--accent); background: color-mix(in srgb, var(--accent-soft) 50%, transparent); }
  .hs-steps { margin: 8px 0 0; padding-left: 20px; line-height: 1.7; }
  .hs-steps li { margin: 2px 0; }
  .hs-bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 10px; }
  .hs-chips { display: flex; gap: 6px; flex-wrap: wrap; }
  .hs-chips button { font-size: 12px; padding: 4px 11px; border-radius: 99px; border: 1px solid var(--line); background: var(--card); color: var(--ink); cursor: pointer; }
  .hs-chips button.on { border-color: var(--accent); color: var(--accent-ink); background: var(--accent-soft); font-weight: 700; }
  .hs-prog { height: 6px; border-radius: 99px; background: var(--line); overflow: hidden; margin-top: 10px; }
  .hs-prog i { display: block; height: 100%; width: 0; background: var(--accent); transition: width .2s; }
  .hs-hero { display: grid; grid-template-columns: 132px 1fr; gap: 18px; align-items: center; background: var(--hero); color: #fff; border-radius: 14px; padding: 16px 18px; border: 1px solid var(--hero-line); }
  .hs-grade { width: 132px; height: 132px; border-radius: 50%; display: grid; place-items: center; text-align: center; background: rgba(255,255,255,.07); box-shadow: inset 0 0 0 4px var(--gc, #888); }
  .hs-grade b { display: block; font-size: 46px; font-weight: 900; line-height: 1; color: var(--gc, #fff); letter-spacing: -1px; }
  .hs-grade span { display: block; font-size: 12px; color: #e8e2d8; margin-top: 4px; }
  .hs-who { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
  .hs-who .im { width: 56px; height: 56px; border-radius: 12px; background: rgba(255,255,255,.08); overflow: hidden; position: relative; flex: none; }
  .hs-who .im img { position: absolute; left: 50%; top: 50%; width: 168px; height: 168px; transform: translate(-50%, -58%); image-rendering: pixelated; max-width: none; }
  .hs-who b { font-size: 20px; } .hs-who .s { color: #cfc8be; font-size: 12px; }
  .hs-kp { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; }
  .hs-kp > div { background: rgba(255,255,255,.06); border-radius: 10px; padding: 8px 10px; }
  .hs-kp .k { font-size: 11px; color: #f6c29a; font-weight: 700; } .hs-kp .v { font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
  .hs-kp .s { font-size: 11px; color: #cfc8be; }
  .hs-act { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; align-items: center; }
  .hs-act .btn { font-size: 13px; }
  .hs-hero .btn { background: rgba(255,255,255,.1); color: #fff; border-color: rgba(255,255,255,.25); }
  .hs-hero .btn.primary { background: var(--accent); border-color: var(--accent); }
  .hg-ss { --gc: #ff5fd2; } .hg-s { --gc: #ffc83d; } .hg-a { --gc: #5fd07a; } .hg-bp { --gc: #6fc3ff; } .hg-b { --gc: #d0d0d0; } .hg-c { --gc: #f0a35a; } .hg-d { --gc: #f0745a; } .hg-f { --gc: #b07a5a; }
  .hs-gt { display: inline-block; min-width: 30px; text-align: center; padding: 1px 6px; border-radius: 6px; font-weight: 800; font-size: 12px; color: #1f1d1a; background: var(--gc, #ccc); }
  .pg1 { color: #3d8be0; } .pg2 { color: #8e54d6; } .pg3 { color: #c99700; } .pg4 { color: #2f9e44; }
  [data-theme="dark"] .pg1 { color: #6aa9f0; } [data-theme="dark"] .pg2 { color: #b48af0; } [data-theme="dark"] .pg3 { color: #f0c43a; } [data-theme="dark"] .pg4 { color: #62d07a; }
  .hs-tbl table { min-width: 640px; }
  .hs-tbl td .s { color: var(--sub); font-size: 11px; }
  .hs-tbl tr.hs-det > td { background: color-mix(in srgb, var(--accent-soft) 40%, transparent); padding: 6px 10px 10px; }
  .hs-mini { min-width: 0 !important; width: 100%; font-size: 12px; }
  .hs-mini th, .hs-mini td { padding: 4px 6px; }
  .hs-more { margin-top: 8px; }
  .hs-opt { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; font-size: 13px; margin-bottom: 10px; }
  .hs-opt label { display: inline-flex; align-items: center; gap: 5px; }
  .hs-note { font-size: 12px; color: var(--sub); line-height: 1.7; margin: 8px 0 0; padding-left: 18px; }
  @media (max-width: 720px) {
    .hs-hero { grid-template-columns: 1fr; justify-items: center; text-align: center; }
    .hs-who { justify-content: center; }
    .hs-kp { width: 100%; text-align: left; }
    .hs-act { justify-content: center; }
  }
  [data-theme="maple"] .hs-hero { box-shadow: inset 0 3px 0 #8c5a2b, 0 3px 0 #4a2a0c; }
  [data-theme="maple"] .hs-grade b { font-family: var(--mfont); font-weight: 400; }
  [data-theme="maple"] .hs-chips button { background: #fff3d6; border-color: #c9a266; color: #5a3a16; }
  [data-theme="maple"] .hs-chips button.on { background: #ffe2b0; border: 2px solid #b86a12; color: #3a2106; }
`;
document.head.appendChild(css);

const PERIODS = [[7, '7일'], [30, '30일'], [90, '90일'], [365, '1년'], ['all', '전체']];
const ex = (k, m) => k == null ? '' : `<span class="s">기대 ${m(k)}</span>`;
const f1 = (v) => v >= 100 ? n0(v) : v.toFixed(1);
const gtag = (l) => { if (!l) return '<span class="muted">-</span>'; const g = gradeOf(l.top); return `<span class="hs-gt ${g.cls}" title="${topTxt(l.top)}">${g.g}</span>`; };
const pgName = (g) => g ? `<b class="pg${g}">${GN[g]}</b>` : '-';

// ---------- 서버에 키 맡기기 (켠 사람만, 12-29 사용자 "모아두자" — 화면엔 자동 갱신 약속 문구 빼기) ----------
function keepHtml() {
  const k = S.keep;
  if (!k) return '';
  const tail = S.key.slice(-4);
  if (!k.saved) return `<div class="hs-keep"><b>서버에 키 맡기기</b> <span class="small muted">— 키는 암호화해서 보관하고, 언제든 지울 수 있어요.</span>
    <button class="btn" id="hsKeepOn" style="font-size:12px;padding:2px 10px">맡기기</button></div>`;
  const when = k.last_ok ? ' · ' + M.ago(k.last_ok) + ' 갱신' : '';
  return `<div class="hs-keep on"><b>✓ 서버에 키 맡김</b> <span class="small muted">키 …${esc(k.tail || '')}${esc(when)}${k.last_ok && k.msg ? ' · ' + esc(k.msg) : ''}</span>
    ${k.tail && k.tail !== tail ? '<span class="small bad">지금 키와 달라요</span> <button class="btn" id="hsKeepOn" style="font-size:12px;padding:2px 10px">지금 키로 다시 맡기기</button>' : ''}
    <button class="btn" id="hsKeepOff" style="font-size:12px;padding:2px 10px">맡긴 키 지우기</button></div>`;
}
async function keepLoad() {
  if (!S.key) { S.keep = null; return; }
  try { S.keep = await api.rpc('nx_key_status', { p_token: token() }); } catch { S.keep = null; }
}
async function keepOn() {
  if (!S.key) return;
  if (!window.confirm('넥슨 API 키를 서버에 맡길까요?\n\n키는 암호화해서 보관하고 \'맡긴 키 지우기\'로 언제든 지울 수 있어요.')) return;
  try { await api.rpc('nx_key_put', { p_token: token(), p_key: S.key }); toast('서버에 키를 맡겼어요'); }
  catch (e) { toast(e.message || '못 맡겼어요'); }
  await keepLoad(); paint();
}
async function keepOff() {
  if (!window.confirm('서버에 맡긴 키를 지울까요? (이 브라우저의 키는 그대로)')) return;
  try { await api.rpc('nx_key_del', { p_token: token() }); toast('서버에서 키를 지웠어요'); } catch (e) { toast(e.message || '못 지웠어요'); }
  await keepLoad(); paint();
}

function keyCard() {
  const has = !!S.key && !S.editKey;
  const tail = S.key ? '…' + esc(S.key.slice(-4)) : '';
  const SITE_URL = 'https://pokerbearkr.github.io/maple-mvp/';
  const help = `<details ${S.key ? '' : 'open'}><summary class="small">API 키 받는 법 (서비스 단계 키, 2분)</summary>
    <ol class="hs-steps small">
      <li><a href="https://openapi.nexon.com/" target="_blank" rel="noopener">openapi.nexon.com</a>에 넥슨 아이디로 로그인</li>
      <li>위쪽 <b>애플리케이션</b> → <b>애플리케이션 등록</b> → 게임 <b>메이플스토리</b></li>
      <li>단계는 <b>서비스</b>로 고르고 아래처럼 적기
        <ul>
          <li>서비스 URL: <code>${SITE_URL}</code> <button class="btn" data-copy="${SITE_URL}" style="font-size:11px;padding:1px 7px">복사</button></li>
          <li>서비스 설명·사용 목적: 예) <code>내 잠재능력 재설정·스타포스 기록과 운 보기</code></li>
          <li>이름은 아무거나 (예: 내 강화 기록)</li>
        </ul></li>
      <li>만들어진 애플리케이션의 <b>API Key</b>를 복사해서 여기에 붙여 넣기</li>
    </ol>
    </details>`;
  if (!has) return `<div class="card"><h2>강화 기록 · 내 운 등급</h2>
    <p class="small muted" style="margin:0 0 10px">잠재능력 재설정(큐브)·스타포스를 몇 번 했는지, 메소를 얼마나 썼는지, 확률보다 운이 좋았는지를 보여줘요. 넥슨 Open API 키가 필요해요.</p>
    <div class="hs-key"><input id="hsKey" type="password" autocomplete="off" spellcheck="false" placeholder="넥슨 Open API 키 붙여 넣기 (서비스 단계 키 추천)" value="">
      <button class="btn primary" id="hsKeySave">저장하고 불러오기</button>${S.key ? '<button class="btn" id="hsKeyCancel">취소</button>' : ''}</div>${help}</div>`;
  const calls = callsToday(), live = !isDev(S.key);
  return `<div class="card"><div class="hs-key" style="justify-content:space-between">
      <div><b>강화 기록</b> <span class="muted small">${live ? '서비스 단계' : '개발 단계'} 키 ${tail} · 오늘 이 브라우저에서 넥슨 호출 ${n0(calls)}번${live ? '' : ' / 1,000'}</span></div>
      <div><button class="btn" id="hsKeyEdit">키 바꾸기</button> <button class="btn" id="hsKeyDel">키 지우기</button></div></div>
    <div class="hs-bar"><span class="small muted">기간</span><div class="hs-chips" id="hsPer">${PERIODS.map(([v, l]) => `<button data-v="${v}" class="${String(S.period) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>
      <span class="spacer"></span>
      ${S.busy ? '<button class="btn" id="hsStop">멈추기</button>' : `<button class="btn primary" id="hsGo" title="늘 전체 기간을 받아요 (이미 받은 날은 건너뜀)">${S.got && S.got >= S.want && S.period === 'all' ? '오늘 것 다시 받기' : '넥슨에서 불러오기 (전체)'}</button>`}</div>
    ${S.busy ? `<div class="hs-prog"><i id="hsProgBar"></i></div><div class="small muted" id="hsProg" style="margin-top:6px">${esc(S.prog)}</div>` : ''}
    ${!S.busy && S.want && S.got ? `<div class="small muted" style="margin-top:8px">${S.got >= S.want ? '이 기간은 다 받아 뒀어요' : `이 기간의 ${Math.floor(Math.min(S.got, S.want) / S.want * 100)}%를 받아 뒀어요 — '넥슨에서 불러오기'를 누르면 나머지를 받아요`}</div>` : ''}
    ${keepHtml()}
    ${live ? '' : '<div class="small" style="margin-top:8px">⚡ 지금은 <b>개발 단계 키</b>라 느려요(1초 5번·하루 1,000번). 아래 방법으로 <b>서비스 단계 키</b>를 만들어 \'키 바꾸기\'에 넣으면 전체를 한 번에 받아요.</div>'}
    ${S.err ? `<div class="small err" style="margin-top:8px"><b class="bad">${esc(S.err)}</b></div>` : ''}${help}</div>`;
}

function optKpi(o) {
  const b = o.segs && o.segs[0];
  const sub = !o.ready ? '옵션표 불러오는 중…' : o.luck ? `아이템 ${n0(o.luck.m)}개 · 가장 잘 뜬 템 ${esc(b.it.i)} ${b.t === 'pot' ? '윗잠' : '에디'} (${topTxt(b.top)})`
    : o.noO ? `옵션 줄이 없는 기록 ${n0(o.noO)}회 — 넥슨에서 다시 불러오면 생겨요` : '에픽 이상으로 돌린 기록 없음';
  return `<div><div class="k">옵션운 (아이템별 최고 옵)</div><div class="v">${o.luck ? `${gtag(o.luck)} ${topTxt(o.luck.top)}` : '-'}</div><div class="s">${sub}</div></div>`;
}
function heroCard(A, chars, sel, world) {
  const info = sel ? S.chars[sel] : null, rp = repOf(chars);
  const g = A.all && A.all.info > 0.8 ? gradeOf(A.all.top) : null;
  const who = sel ? `<div class="hs-who">${info && info.img ? `<span class="im"><img src="${esc(info.img)}" alt=""></span>` : ''}<div><b>${esc(sel)}</b><div class="s">${info && !info.missing ? `${esc(info.world)} · Lv.${n0(info.lv)} ${esc(info.cls)}` : ''}</div></div></div>`
    : `<div class="hs-who">${rp && S.chars[rp] && S.chars[rp].img ? `<span class="im"><img src="${esc(S.chars[rp].img)}" alt=""></span>` : ''}<div><b>${esc(world || '월드 모름')} 전체</b><div class="s">캐릭터 ${chars.length}명${rp ? ` · 대표 ${esc(rp)}` : ''}</div></div></div>`;
  const p = A.pot, f = A.sf;
  const mine = sel && info && info.world && S.mine.has(info.world + '|' + sel), amine = !sel && world && S.acctMine[world];
  const oldRow = (rows, w, n) => (rows || []).some((r) => r.world === w && r.name === n && ((r.data && r.data.v) || 1) < CALC_V);
  const stale = (mine && oldRow(S.board, info.world, sel)) || (amine && oldRow(S.boardA, world, S.acctMine[world]));
  return `<div class="hs-hero" style="margin-bottom:14px">
    <div class="hs-grade ${g ? g.cls : ''}"><div><b>${g ? g.g : '-'}</b><span>${g ? `${g.label}<br>${topTxt(A.all.top)}` : '기록이 적어요'}</span></div></div>
    <div>${who}
      <div class="hs-kp">
        <div><div class="k">잠재능력 재설정·큐브</div><div class="v">${n0(p.n)}회</div><div class="s">윗잠 ${n0(p.n - p.a)} · 에디 ${n0(p.a)}${p.cubes ? ` · 그중 큐브 ${n0(p.cubes)}개` : ''}${p.mir ? ` · 미라클 ${n0(p.mir)}` : ''}</div></div>
        <div><div class="k">등급 상승 · 운빨수치</div><div class="v">${n0(p.up)}번 ${gtag(p.luck)} ${p.luck ? pctTxt(ratePct(p.up, p.luck.mu)) : ''}</div><div class="s">${p.luck ? `기대 ${f1(p.luck.mu)}번 · ${topTxt(p.luck.top)}` : '레전드리 아래에서 돌린 기록 없음'}${p.guar ? ` · 천장 ${p.guar}번` : ''}</div></div>
        ${optKpi(A.opt)}
        <div><div class="k">스타포스</div><div class="v">${n0(f.n)}회</div><div class="s">성공 ${n0(f.s)} · 실패 ${n0(f.f + f.k)} · 파괴 ${n0(f.d)}${f.tickets ? ` · 강화권 ${n0(f.tickets)}` : ''}</div></div>
        <div><div class="k">스타포스 성공 운 · 운빨수치</div><div class="v">${gtag(f.luckS)} ${f.luckS ? pctTxt(ratePct(f.sk, f.luckS.mu)) : ''}</div><div class="s">${f.luckS ? `성공 ${n0(f.sk)} / 기대 ${f1(f.luckS.mu)} · ${topTxt(f.luckS.top)}` : '-'}</div></div>
        <div><div class="k">파괴 운 · 운빨수치</div><div class="v">${gtag(f.luckD)} ${f.luckD ? pctTxt(ratePct(f.dk, f.luckD.mu, true)) : ''}</div><div class="s">${f.luckD ? `파괴 ${n0(f.dk)} / 기대 ${f1(f.luckD.mu)} · ${topTxt(f.luckD.top)}` : '파괴될 수 있는 강화 없음'}</div></div>
        <div><div class="k">쓴 메소 (대략)</div><div class="v" title="${meso(A.meso)}">${mesoC(A.meso)} <span class="s">${wonTxt(A.meso)}</span></div><div class="s">잠재 ${mesoC(p.meso)} · 스타포스 ${mesoC(f.meso)}</div></div>
        ${p.cubes ? `<div><div class="k">쓴 큐브 (메소로 치면)</div><div class="v" title="${meso(p.cubeVal)}">${n0(p.cubes)}개 <span class="s">${p.cubeVal ? mesoC(p.cubeVal) + ' ' + wonTxt(p.cubeVal) : ''}</span></div><div class="s">블랙 = 메소 윗잠, 화이트 에디 = 메소 에디 재설정 1번 값</div></div>` : ''}
      </div>
      <div class="hs-act">${sel ? `<button class="btn primary" id="hsUp">${mine ? '랭킹 기록 고치기' : '랭킹에 올리기'}</button>${mine ? '<button class="btn" id="hsDown">랭킹에서 내리기</button>' : ''}`
        : world ? `<button class="btn primary" id="hsUpA">${amine ? '계정 랭킹 기록 고치기' : '계정 랭킹에 올리기'}</button>${amine ? '<button class="btn" id="hsDownA">계정 랭킹에서 내리기</button>' : ''}` : '<span class="s small" style="color:#cfc8be">월드를 모르는 캐릭터라 랭킹에 못 올려요</span>'}
        ${stale ? '<span class="s small" style="color:#ffd08a">계산 방식이 고쳐졌어요 — 다시 올리면 랭킹도 바뀌어요</span>' : ''}
        <span class="s small" style="color:#cfc8be">${S.range ? esc(S.range) : ''}</span></div>
    </div></div>`;
}

function optTable(o) {
  if (!o.segs || !o.segs.length) return '';
  const lim = S.more.opt ? o.segs.length : 12;
  const mk = (r) => { const gd = optMarks(r); return r.o.map((x, j) => gd && gd[j] ? `<b>${esc(x)}</b>` : `<span class="s">${esc(x)}</span>`).join(' / '); };
  return `<h2 style="margin-top:14px">옵션운 <span class="muted small">아이템마다 가장 높은 등급에서 돌린 것 중 최고 옵이 그 횟수 안에 나올 확률</span></h2>
    <div class="tablewrap hs-tbl"><table style="min-width:680px"><thead><tr><th class="l">아이템</th><th class="l">윗잠/에디</th><th class="l">등급</th><th>그 등급에서 돌린 횟수</th><th class="l">최고 옵 (굵은 줄 = 유효)</th><th>보통 걸리는 횟수</th><th>운</th></tr></thead><tbody>
    ${o.segs.slice(0, lim).map((g) => `<tr><td class="l">${esc(g.it.i)}${S.ch ? '' : ` <span class="s">${esc(g.it.c)}</span>`}</td><td class="l">${g.t === 'pot' ? '윗잠' : '에디'}</td><td class="l">${pgName(g.g)}</td><td class="num">${n0(g.n)}</td>
      <td class="l small">${mk(g.best)} <span class="s">· ${esc(g.best.k ? shortKind({ kn: kindName(g.best.k), t: g.t }) : (g.t === 'pot' ? '메소 윗잠' : '메소 에디'))}</span></td>
      <td class="num">${g.p1 > 0 ? (1 / g.p1 >= 1e4 ? '1만+' : n0(Math.round(1 / g.p1))) + '번' : '-'}</td><td class="num">${gtag(g)} <span class="s">${topTxt(g.top)}</span></td></tr>`).join('')}
    </tbody></table></div>
    ${o.segs.length > lim ? `<button class="btn hs-more" data-more="opt">${n0(o.segs.length - lim)}개 더 보기</button>` : ''}
    <div class="small muted" style="margin-top:4px">유효 줄 점수 = 유효 줄마다 (그 옵션 값 ÷ 그 부위에서 나올 수 있는 가장 큰 값)을 더한 것(레전드리 유효 3줄이면 3점 가까이). '보통 걸리는 횟수' = 그 등급에서 이 점수 이상이 나오려면 평균 몇 번. 유효 줄 = 주스탯%·올스탯%·9렙당 주스탯·공(마)% (무기·보조·엠블렘은 공(마)%·보공·방무만), 에디(무기류 빼고)는 공(마) +n도, 장갑 크뎀·모자 쿨감·장신구 드롭·메획.${o.noO ? ` 옵션 줄 없이 받은 ${n0(o.noO)}회는 빠졌어요.` : ''}</div>`;
}
function potCard(A, ch) {
  const p = A.pot;
  if (!p.n) return `<div class="card"><h2>잠재능력 재설정·큐브</h2><div class="muted small">이 기간에 잠재능력 재설정·큐브 기록이 없어요.</div></div>`;
  const items = [...p.items.values()].sort((a, b) => (b.pot.n + b.addi.n) - (a.pot.n + a.addi.n));
  const lim = S.more.pot ? items.length : 20;
  const cell = (it, t) => {
    const x = it[t]; if (!x.n) return '<td class="muted">-</td><td></td><td></td>';
    const cl = ceilOf(t, x.k), ceil = cl && x.g >= 1 && x.g < 4 ? cl[x.g - 1] : 0;
    return `<td class="num">${n0(x.n)}</td><td class="num">${x.up}${x.luck ? ` <span class="s">/ ${f1(x.luck.mu)}</span> ${gtag(x.luck)}` : ''}</td><td class="l">${pgName(x.g)}${ceil ? ` <span class="s">천장 ${x.s}/${ceil}</span>` : ''}</td>`;
  };
  const korder = (kn) => kn === '메소 재설정' ? 0 : 1;
  const grows = Object.values(p.byG).sort((a, b) => korder(a.kn) - korder(b.kn) || (a.kn < b.kn ? -1 : a.kn > b.kn ? 1 : 0) || (a.t !== b.t ? (a.t === 'pot' ? -1 : 1) : a.g !== b.g ? a.g - b.g : a.m - b.m));
  const others = Object.entries(p.kinds).filter(([k]) => !kindOf(k));
  return `<div class="card"><h2>잠재능력 재설정·큐브 <span class="muted small">아이템별${p.cubes ? ` · 큐브 ${n0(p.cubes)}개 포함 (큐브는 메소 0)` : ''}</span></h2>
    <div class="small muted" style="margin-bottom:6px">줄을 누르면 그 아이템에 어떤 큐브·재설정을 몇 번 썼는지 자세히 나와요.</div>
    <div class="tablewrap hs-tbl"><table><thead><tr><th class="l">아이템</th>${ch ? '' : '<th class="l">캐릭터</th>'}<th class="l">쓴 것</th><th>윗잠</th><th>등업 (실제 / 기대)</th><th class="l">지금 윗잠</th><th>에디</th><th>등업 (실제 / 기대)</th><th class="l">지금 에디</th><th title="가장 높은 등급에서 돌린 것 중 최고 옵이 그 횟수 안에 나올 확률로 매긴 등급">옵션운</th><th>메소</th></tr></thead><tbody>
    ${items.slice(0, lim).map((it) => { const key = it.c + '|' + it.i, open = S.openIt.has(key), ks = Object.values(it.byK).sort((a, b) => b.n - a.n);
      return `<tr class="row" data-it="${esc(key)}"><td class="l">${open ? '▾' : '▸'} ${esc(it.i)} <span class="s">${esc(it.p || '')}${it.l ? ' · ' + it.l + '제' : ''}</span></td>${ch ? '' : `<td class="l">${esc(it.c)}</td>`}
      <td class="l small">${ks.slice(0, 3).map((y) => `${esc(shortKind(y))} <b>${n0(y.n)}</b>`).join(' · ')}${ks.length > 3 ? ` <span class="s">외 ${ks.length - 3}</span>` : ''}</td>${cell(it, 'pot')}${cell(it, 'addi')}<td class="num">${['pot', 'addi'].filter((t) => it[t].opt).map((t) => `<span class="s">${t === 'pot' ? '윗' : '에'}</span> ${gtag(it[t].opt)}`).join(' ') || '<span class="s">-</span>'}</td><td class="num">${mesoC(it.pot.meso + it.addi.meso)}</td></tr>`
      + (open ? `<tr class="hs-det"><td colspan="${ch ? 10 : 11}"><table class="hs-mini"><thead><tr><th class="l">종류</th><th class="l">윗잠/에디</th><th>쓴 횟수</th><th>등업</th><th>기대 등업</th><th class="l">등급</th><th class="l">기간</th><th>메소</th></tr></thead><tbody>
        ${ks.map((y) => `<tr><td class="l">${esc(y.raw || y.kn)}</td><td class="l">${y.t === 'pot' ? '윗잠' : '에디'}</td><td class="num">${n0(y.n)}</td><td class="num">${n0(y.upAll)}${y.gUp ? ` <span class="s">(천장 ${y.gUp})</span>` : ''}</td>
          <td class="num">${y.cnt ? f1(y.exp) : '<span class="s">-</span>'}</td><td class="l">${pgName(y.from)} → ${pgName(y.to)}</td><td class="l small">${esc(String(y.first).slice(0, 10))}${y.last.slice(0, 10) !== y.first.slice(0, 10) ? ' ~ ' + esc(y.last.slice(5, 10)) : ''}</td><td class="num">${y.meso ? mesoC(y.meso) : '<span class="s">큐브</span>'}</td></tr>`).join('')}
        </tbody></table></td></tr>` : ''); }).join('')}
    </tbody></table></div>
    ${items.length > lim ? `<button class="btn hs-more" data-more="pot">${n0(items.length - lim)}개 더 보기</button>` : ''}
    ${grows.length ? `<h2 style="margin-top:14px">종류·등급별 등업 <span class="muted small">큐브마다 공식 확률, 천장으로 확정 오른 건 빼고, 미라클 타임은 2배</span></h2>
    <div class="tablewrap hs-tbl"><table style="min-width:520px"><thead><tr><th class="l">종류</th><th class="l">구간</th><th>돌린 횟수</th><th>등업</th><th>기대</th><th>확률</th></tr></thead><tbody>
    ${grows.map((g) => `<tr><td class="l">${esc(g.kn)}</td><td class="l">${g.t === 'pot' ? '윗잠' : '에디'} ${pgName(g.g)} → ${pgName(g.g + 1)}${g.m ? ' <span class="s">미라클</span>' : ''}</td><td class="num">${n0(g.n)}</td><td class="num">${n0(g.up)}</td><td class="num">${f1(g.exp)}</td><td class="num">${(g.rate * (g.m ? 2 : 1)).toFixed(4).replace(/\.?0+$/, '')}%</td></tr>`).join('')}
    </tbody></table></div>` : ''}
    ${optTable(A.opt)}
    ${others.length ? `<div class="small muted" style="margin-top:6px">확률을 확인 못 한 종류는 운 계산에서 뺐어요: ${others.map(([k, n]) => `${esc(k)} ${n0(n)}개`).join(', ')}</div>` : ''}</div>`;
}

function sfCard(A, ch) {
  const f = A.sf;
  const opt = `<div class="hs-opt"><label><input type="checkbox" id="hsCat" ${S.opt.cat ? 'checked' : ''}> 스타캐치 했다고 치기 <span class="muted small">(넥슨 기록에 스타캐치 결과가 안 나와요)</span></label>
    <label>MVP <select id="hsMvp">${[['0', '없음'], ['0.03', '실버 3%'], ['0.05', '골드 5%'], ['0.1', '다이아·레드 10%']].map(([v, l]) => `<option value="${v}" ${String(S.opt.mvp) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label><input type="checkbox" id="hsPc" ${S.opt.pc ? 'checked' : ''}> PC방 5%</label></div>`;
  if (!f.n) return `<div class="card"><h2>스타포스</h2><div class="muted small">이 기간에 스타포스 기록이 없어요.</div></div>`;
  const items = [...f.items.values()].sort((a, b) => b.n - a.n);
  const lim = S.more.sf ? items.length : 20;
  const stars = Object.values(f.byS).sort((a, b) => a.s - b.s);
  return `<div class="card"><h2>스타포스 <span class="muted small">아이템별</span></h2>${opt}
    <div class="tablewrap hs-tbl"><table><thead><tr><th class="l">아이템</th>${ch ? '' : '<th class="l">캐릭터</th>'}<th>시도</th><th>성공</th><th>실패</th><th>파괴</th><th>성급</th><th>메소</th><th>성공 운</th><th>파괴 운</th></tr></thead><tbody>
    ${items.slice(0, lim).map((it) => `<tr><td class="l">${esc(it.i)}</td>${ch ? '' : `<td class="l">${esc(it.c)}</td>`}<td class="num">${n0(it.n)}</td>
      <td class="num">${n0(it.s || 0)}${it.luckS ? ` <span class="s">/ ${f1(it.luckS.mu)}</span>` : ''}</td><td class="num">${n0((it.f || 0) + (it.k || 0))}</td>
      <td class="num">${it.d ? `<b class="bad">${it.d}</b>` : 0}${it.luckD ? ` <span class="s">/ ${f1(it.luckD.mu)}</span>` : ''}</td>
      <td class="num">${it.first}→${it.now}${it.best > it.now ? ` <span class="s">최고 ${it.best}</span>` : ''}</td>
      <td class="num">${it.noLv ? '<span class="s" title="장비 레벨을 못 찾아서 메소를 못 셌어요">?</span>' : mesoC(it.meso)}</td><td>${gtag(it.luckS)}</td><td>${gtag(it.luckD)}</td></tr>`).join('')}
    </tbody></table></div>
    ${items.length > lim ? `<button class="btn hs-more" data-more="sf">${n0(items.length - lim)}개 더 보기</button>` : ''}
    ${f.noLv ? `<div class="small muted" style="margin-top:6px">장비 레벨을 못 찾은 ${n0(f.noLv)}회는 메소에서 빠졌어요 (지금 낀 장비·프리셋에서 레벨을 찾아요).</div>` : ''}
    ${stars.length ? `<h2 style="margin-top:14px">성급별 <span class="muted small">강화권·슈페리얼·100% 이벤트는 빼고</span></h2>
    <div class="tablewrap hs-tbl"><table style="min-width:520px"><thead><tr><th class="l">성급</th><th>시도</th><th>성공 (실제 / 기대)</th><th>성공률</th><th>파괴 (실제 / 기대)</th></tr></thead><tbody>
    ${stars.map((s) => `<tr><td class="l">${s.s} → ${s.s + 1}성</td><td class="num">${n0(s.n)}</td><td class="num">${n0(s.ok)} <span class="s">/ ${f1(s.sexp)}</span></td>
      <td class="num">${s.n ? (s.ok / s.n * 100).toFixed(1) + '%' : '-'} <span class="s">(${s.n ? (s.sexp / s.n * 100).toFixed(1) : '-'}%)</span></td>
      <td class="num">${s.dexp > 0 || s.d ? `${s.d ? `<b class="bad">${s.d}</b>` : 0} <span class="s">/ ${f1(s.dexp)}</span>` : '-'}</td></tr>`).join('')}
    </tbody></table></div>` : ''}</div>`;
}

// 랭킹 정렬: 운 / 쓴 메소 / 잠재·큐브 횟수 / 스타포스 횟수 / 운빨수치(츄츄식)
const B_SORT = [['luck', '종합 운'], ['meso', '쓴 메소'], ['pot', '잠재·큐브 횟수'], ['sf', '스타포스 횟수'], ['opt', '옵션운'], ['pct', '스타포스 운빨수치']];
function rowPct(d) {   // 올린 요약에서 운빨수치 (예전 줄은 sk 대신 s)
  const p = d.pot || {}, f = d.sf || {}, o = d.opt || {};
  return { opt: o.top != null && o.m ? o.top : null, pot: p.exp ? ratePct(p.up || 0, p.exp) : null, sf: f.sexp ? ratePct(f.sk != null ? f.sk : (f.s || 0), f.sexp) : null, d: f.dexp ? ratePct(f.dk != null ? f.dk : (f.d || 0), f.dexp, true) : null };
}
function boardCard() {
  const acct = S.bView === 'acct', rows = acct ? S.boardA : S.board, err = acct ? S.boardAErr : S.boardErr;
  const worlds = [...new Set((rows || []).map((r) => r.world))].sort();
  const bw = worlds.includes(S.bWorld) ? S.bWorld : '';
  const sk = B_SORT.some(([k]) => k === S.bSort) ? S.bSort : 'luck';
  const key = { luck: (r) => -(Number(r.top) || 0), meso: (r) => Number(r.meso) || 0, pot: (r) => Number(r.pot_n) || 0, sf: (r) => Number(r.sf_n) || 0,
    pct: (r) => { const v = rowPct(r.data || {}).sf; return v == null ? -1e9 : v; }, opt: (r) => { const v = rowPct(r.data || {}).opt; return v == null ? -1e9 : -v; } }[sk];
  const list = (rows || []).filter((r) => !bw || r.world === bw).slice().sort((x, y) => key(y) - key(x));
  const isMine = (r) => acct ? S.acctMine[r.world] === r.name : S.mine.has(r.world + '|' + r.name);
  let body;
  if (err) body = `<div class="small muted">${esc(err)}</div>`;
  else if (!rows) body = '<div class="small muted">불러오는 중…</div>';
  else if (!list.length) body = `<div class="small muted">아직 아무도 안 올렸어요. 넥슨에서 기록을 다 불러오면 자동으로 올라가요.</div>`;
  else body = `<div class="tablewrap hs-tbl"><table><thead><tr><th class="l">#</th><th class="l">${acct ? '계정 (대표 캐릭터)' : '캐릭터'}</th><th class="l">등급</th><th>종합</th><th>쓴 메소</th><th>잠재·큐브</th><th>등업 운빨수치</th><th>옵션운</th><th>스타포스</th><th>강화 / 파괴</th><th>스타포스 운빨수치</th><th class="l">기간</th><th class="l">올린 날</th></tr></thead><tbody>
    ${list.map((r, i) => { const d = r.data || {}, p = d.pot || {}, f = d.sf || {}, g = gradeOf(Number(r.top) / 100), rp = rowPct(d);
      const cs = acct && Array.isArray(d.chars) ? d.chars : [];
      const who = acct ? `${esc(r.name)}${r.n_chars > 1 ? ` <span class="s">외 ${r.n_chars - 1}명</span>` : ''} <span class="s">${esc(r.world)}</span>` : `${esc(r.name)} <span class="s">${esc(r.world)}${r.level ? ' · Lv.' + r.level : ''} ${esc(r.cls || '')}</span>`;
      const w = d.won || wonOf(Number(r.meso));
      return `<tr class="${isMine(r) ? 'base' : ''}"${cs.length ? ` title="${esc(cs.map((c) => c.n + (c.lv ? ' Lv.' + c.lv : '')).join(', '))}"` : ''}>
      <td class="l num">${i + 1}</td><td class="l">${who}</td>
      <td class="l"><span class="hs-gt ${g.cls}">${g.g}</span> <span class="s">${g.label}</span>${(d.v || 1) < CALC_V ? ' <span class="s" title="예전 계산 — 올린 사람이 탭을 열면 자동으로 새 계산으로 바뀌어요">예전 계산</span>' : ''}</td><td class="num">${topTxt(Number(r.top) / 100)}</td>
      <td class="num">${mesoC(Number(r.meso))}${w ? `<br><span class="s">${n0(Math.round(w / 1e4))}만원</span>` : ''}</td>
      <td class="num">${n0(p.n)}${p.cubes ? `<br><span class="s">큐브 ${n0(p.cubes)}</span>` : ''}</td><td class="num">${pctTxt(rp.pot)}${p.top != null ? `<br><span class="s">${topTxt(p.top)}</span>` : ''}</td><td class="num">${rp.opt != null ? `${gtag({ top: rp.opt })}<br><span class="s">${topTxt(rp.opt)}</span>` : '-'}</td>
      <td class="num">${n0(f.n)}</td><td class="num">${n0(f.s)} / ${f.d ? `<b class="bad">${n0(f.d)}</b>` : 0}</td><td class="num">${pctTxt(rp.sf)}${f.top != null ? `<br><span class="s">${topTxt(f.top)}</span>` : ''}</td>
      <td class="l small">${esc(d.from || '')}${d.to ? ' ~ ' + esc(d.to) : ''}</td><td class="l small">${M.ago(r.updated_at)}</td></tr>`; }).join('')}
    </tbody></table></div>`;
  const tabs = `<div class="hs-chips" id="hsBv" style="margin-bottom:8px"><button data-v="char" class="${acct ? '' : 'on'}">캐릭터</button><button data-v="acct" class="${acct ? 'on' : ''}">계정 전체</button></div>`;
  const wchips = worlds.length > 1 ? `<div class="hs-chips" id="hsBw" style="margin-bottom:8px"><button data-w="" class="${bw ? '' : 'on'}">모든 월드</button>${worlds.map((w) => `<button data-w="${esc(w)}" class="${bw === w ? 'on' : ''}">${esc(w)}</button>`).join('')}</div>` : '';
  const schips = `<div class="hs-chips" id="hsBs" style="margin-bottom:10px"><span class="small muted" style="align-self:center">정렬</span>${B_SORT.map(([k, l]) => `<button data-s="${k}" class="${sk === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  return `<div class="card"><h2>운 랭킹 <span class="muted small">친구들이 직접 올린 기록</span></h2>${tabs}${wchips}${schips}${body}
    <div class="small muted" style="margin-top:6px">운빨수치 = 기대보다 몇 % 더 성공(등업)했는지(츄츄지지처럼 숫자 하나로, 계산식은 똑같지 않을 수 있어요). 원은 지금 메소마켓 시세로 바꾼 값. 각자 브라우저에서 계산한 요약만 올라와요(키·원본 기록은 안 올라감). 직접 올린 거라 검증은 안 돼요.${acct ? ' 계정 전체 = 한 월드의 내 캐릭터 기록을 모두 합친 것, 이름은 그 월드에서 레벨이 가장 높은 캐릭터.' : ''}</div></div>`;
}

// ---------- 기록 하나씩 보기 ----------
const H_PAGE = 50;
function histCard(A, ch) {
  const sv = S.hv === 'sf' ? 'sf' : 'pot';
  const src = sv === 'pot' ? A.P : A.F;
  const items = [...new Set(src.map((r) => r.i))].sort();
  const kinds = sv === 'pot' ? [...new Set(A.P.map((r) => kindName(r.k)))] : [];
  const it = items.includes(S.hItem) ? S.hItem : '', kd = kinds.includes(S.hKind) ? S.hKind : '';
  const RES = sv === 'pot' ? [['', '전체'], ['up', '등업만'], ['q', '천장'], ['m', '미라클']] : [['', '전체'], ['s', '성공'], ['d', '파괴'], ['f', '실패']];
  const rs = RES.some(([k]) => k === S.hRes) ? S.hRes : '';
  const ok = (r) => (!it || r.i === it) && (sv !== 'pot' || !kd || kindName(r.k) === kd) && (!rs || (sv === 'pot' ? (rs === 'up' ? r.up : rs === 'q' ? r.q : r.m) : rs === 'f' ? (r.r === 'f' || r.r === 'k') : r.r === rs));
  const list = src.filter(ok).reverse();   // 최근 것부터
  const pages = Math.max(1, Math.ceil(list.length / H_PAGE)), pg = Math.min(S.hPage || 0, pages - 1);
  const rows = list.slice(pg * H_PAGE, pg * H_PAGE + H_PAGE);
  const tm = (t) => esc(String(t).slice(2, 16).replace('T', ' '));
  const lvm = new Map(Object.entries(S.lvs)); for (const r of S.recs.potential) if (r.l) lvm.set(r.i, r.l);
  const lvOf = (r) => lvm.get(r.i) || 0;
  const body = !rows.length ? '<div class="small muted">조건에 맞는 기록이 없어요.</div>' : sv === 'pot'
    ? `<div class="tablewrap hs-tbl"><table><thead><tr><th class="l">시간</th>${ch ? '' : '<th class="l">캐릭터</th>'}<th class="l">아이템</th><th class="l">종류</th><th class="l">윗잠/에디</th><th class="l">등급</th><th class="l">결과</th><th class="l">바뀐 옵션</th><th>메소</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td class="l small">${tm(r.t)}</td>${ch ? '' : `<td class="l">${esc(r.c)}</td>`}<td class="l">${esc(r.i)}</td><td class="l small">${esc(r.k || '메소 재설정')}</td><td class="l">${r.a ? '에디' : '윗잠'}</td>
        <td class="l">${r.up ? `${pgName(r.g0)} → ${pgName(r.g1)}` : pgName(r.g1)}</td><td class="l">${r.up ? `<b class="good">등업</b>${r.q ? ' <span class="s">천장</span>' : ''}` : '<span class="s">그대로</span>'}${r.m ? ' <span class="s">미라클</span>' : ''}</td>
        <td class="l small">${r.o ? (() => { const gd = optMarks(r); return r.o.map((x, j) => gd && gd[j] ? `<b>${esc(x)}</b>` : esc(x)).join('<br>'); })() : '<span class="s">-</span>'}</td><td class="num">${r.k ? '<span class="s">큐브</span>' : mesoC(potMeso(r))}</td></tr>`).join('')}
      </tbody></table></div>`
    : `<div class="tablewrap hs-tbl"><table><thead><tr><th class="l">시간</th>${ch ? '' : '<th class="l">캐릭터</th>'}<th class="l">아이템</th><th class="l">성급</th><th class="l">결과</th><th>성공·파괴 확률</th><th class="l">적용</th><th>메소</th></tr></thead><tbody>
      ${rows.map((r) => { const o = sfOdds(r), L = lvOf(r), fl = [r.ui && '강화권 ' + r.ui, r.dd && '파괴 방지', r.sup && '슈페리얼', r.ct && '찬스타임', ...(r.ev || []).filter((e) => inRange(e.rg, r.b)).map((e) => e.sr ? `성공 ${e.sr}%` : e.dr ? `파괴 -${e.dr}%` : e.cr ? `할인 ${e.cr}%` : e.pv ? `+${e.pv}` : '').filter(Boolean)].filter(Boolean);
        return `<tr><td class="l small">${tm(r.t)}</td>${ch ? '' : `<td class="l">${esc(r.c)}</td>`}<td class="l">${esc(r.i)}</td><td class="l">${r.b} → ${r.a}성</td>
        <td class="l">${r.r === 's' ? '<b class="good">성공</b>' : r.r === 'd' ? '<b class="bad">파괴</b>' : r.r === 'k' ? '실패(하락)' : '<span class="s">실패</span>'}</td>
        <td class="num small">${o ? `${(o.ps * 100).toFixed(1)}% · ${(o.pd * 100).toFixed(1)}%` : '<span class="s">-</span>'}</td><td class="l small">${fl.map(esc).join(', ') || '<span class="s">-</span>'}</td><td class="num">${L && !r.ui && !r.sup ? mesoC(sfMeso(r, L)) : '<span class="s">-</span>'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
  const sel = (id, arr, v, all) => `<select id="${id}"><option value="">${all}</option>${arr.map((x) => `<option value="${esc(x)}" ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  const noOpt = sv === 'pot' && S.noOpt ? `<div class="small muted" style="margin-bottom:6px">예전에 받은 ${n0(S.noOpt)}일치는 옵션 줄이 없어요. <button class="btn" id="hsOptRe" style="font-size:12px;padding:2px 8px">옵션 줄까지 다시 받기</button> <span class="s">(그날들을 넥슨에서 한 번 더 불러요)</span></div>` : '';
  return `<div class="card"><h2>기록 하나씩 보기 <span class="muted small">최근 것부터 · ${n0(list.length)}건</span></h2>
    <div class="hs-opt"><div class="hs-chips" id="hsHv"><button data-v="pot" class="${sv === 'pot' ? 'on' : ''}">잠재·큐브</button><button data-v="sf" class="${sv === 'sf' ? 'on' : ''}">스타포스</button></div>
      ${sel('hsHItem', items, it, '아이템 전체')}${sv === 'pot' ? sel('hsHKind', kinds, kd, '종류 전체') : ''}
      <div class="hs-chips" id="hsHRes">${RES.map(([k, l]) => `<button data-r="${k}" class="${rs === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    ${noOpt}${body}
    ${pages > 1 ? `<div class="hs-bar" id="hsHPg"><button class="btn" data-p="${pg - 1}" ${pg ? '' : 'disabled'}>◀ 최근</button><span class="small muted">${pg + 1} / ${pages}쪽</span><button class="btn" data-p="${pg + 1}" ${pg < pages - 1 ? '' : 'disabled'}>예전 ▶</button></div>` : ''}</div>`;
}

function notes() {
  return `<div class="card"><h2>이렇게 계산해요</h2><ul class="hs-note" style="margin:0">
    <li><b>등업 운</b>: 레전드리 아래 등급에서 돌릴 때마다 공식 등급 상승 확률(메소 재설정 기준 윗잠 ${UP.pot.up.join(' / ')}%, 에디 ${UP.addi.up.join(' / ')}% — 레어→에픽 / 에픽→유니크 / 유니크→레전드리)로 기대 횟수를 세고, 실제로 오른 횟수와 비교해요. 미라클 타임은 2배, 천장으로 확정 오른 건 빼요.</li>
    <li><b>옵션운</b>: 아이템(윗잠·에디 따로)마다 가장 높은 등급에서 돌린 것만 보고, 그중 최고 옵(유효 줄 점수)이 그 횟수 안에 나올 확률을 공식 큐브 확률표(큐브 종류·부위·레벨 구간·등급별, 2·3번째 줄 이탈 포함)로 계산해요. 아래 등급에서 돌린 건 등업 운에만 들어가요. 아이템들의 운을 하나로 합쳐 옵션운이 돼요.</li>
    <li><b>스타포스 운</b>: 성급마다 성공·파괴 확률(2025-03-20 개편 전 기록은 예전 확률표)로 기대값을 세요. 파괴 방지·파괴 확률 감소 이벤트는 기록대로 넣고, 강화권·슈페리얼·찬스타임·100% 이벤트는 빼요.</li>
    <li><b>운빨수치</b>: 기대보다 몇 % 더 성공(등업)했는지예요. +10%면 기대보다 10% 더, 파괴는 기대보다 덜 터질수록 +. 횟수가 적으면 크게 흔들려서, 등급(상위 %)이 더 믿을 만해요.</li>
    <li><b>상위 몇 %</b>: 같은 횟수를 똑같이 돌린 사람 중에 나보다 운이 좋은 사람의 비율이에요. 종합은 네 가지(등업·옵션·스타포스 성공·파괴)를 시도 수만큼 무게를 줘서 합쳐요.</li>
    <li><b>메소</b>: 지금 가격 기준 대략이에요. 잠재는 레벨·등급별 재설정 비용, 스타포스는 장비 레벨이 필요해서 캐릭터가 지금 낀 장비(프리셋 포함)에서 레벨을 찾아요. 파괴 뒤 복구 비용은 빠져요.</li>
    <li>넥슨은 잠재능력 재설정·큐브 기록을 최근 2년, 스타포스 기록을 2023-12-27부터 줘요. 큐브는 블랙·화이트 에디셔널·골드(명장)·실버(장인)·브론즈(수상한) 각각 공식 확률로 세고(옵션운은 레드 큐브도), 확인 못 한 종류(펄스 인핸서 등)는 운 계산에서 빼요. 받은 기록은 이 브라우저에만 저장돼요. <button class="btn" id="hsWipe" style="font-size:12px;padding:2px 8px">이 브라우저의 받은 기록 지우기</button></li>
  </ul></div>`;
}

// 대표 캐릭터 = 레벨이 가장 높은 캐릭터(같으면 기록 많은 쪽)
function repOf(chars) {
  let best = null, bl = -1, bc = -1;
  for (const [n, c] of chars) { const lv = (S.chars[n] && S.chars[n].lv) || 0; if (lv > bl || (lv === bl && c > bc)) { best = n; bl = lv; bc = c; } }
  return best;
}
let lastA = null;
function groups(R = S.recs) {   // 월드별 캐릭터 묶음 (월드는 캐릭터 정보, 없으면 스타포스 기록의 월드)
  const cnt = new Map();
  for (const r of R.potential) if (r.c) cnt.set(r.c, (cnt.get(r.c) || 0) + 1);
  for (const r of R.starforce) if (r.c) cnt.set(r.c, (cnt.get(r.c) || 0) + 1);
  const sfW = new Map(); for (const r of R.starforce) if (r.w && !sfW.has(r.c)) sfW.set(r.c, r.w);
  const byW = new Map();
  for (const [n, c] of cnt) {
    const w = (S.chars[n] && S.chars[n].world) || sfW.get(n) || '';
    const g = byW.get(w) || { w, n: 0, chars: [] }; g.n += c; g.chars.push([n, c]); byW.set(w, g);
  }
  for (const g of byW.values()) g.chars.sort((a, b) => b[1] - a[1]);
  const worlds = [...byW.values()].sort((a, b) => (a.w === '' ? 1 : b.w === '' ? -1 : b.n - a.n));
  return { byW, worlds };
}
function paint() {
  const el = root(); if (!el) return;
  if (!S.key || S.editKey) { el.innerHTML = keyCard() + boardCard(); return; }
  const { byW, worlds } = groups();
  const wsel = byW.has(S.world) ? S.world : worlds.length ? worlds[0].w : ''; S.wsel = wsel;
  const W = byW.get(wsel) || { chars: [] };
  const ch = W.chars.some(([n]) => n === S.ch) ? S.ch : '';   // 고른 캐릭터가 이 월드·기간에 없으면 월드 전체로 (고른 건 기억)
  const A = analyze(ch, new Set(W.chars.map(([n]) => n))); lastA = A;
  const days = (k) => { const L = daysFor(k); return `${L[L.length - 1]} ~ ${L[0]}`; };
  S.range = `잠재 ${days('potential')} · 스타포스 ${days('starforce')}`;
  const wchips = worlds.length ? `<div class="hs-chips" id="hsW" style="margin-bottom:8px"><span class="small muted" style="align-self:center">월드</span>${worlds.map((g) => `<button data-w="${esc(g.w)}" class="${wsel === g.w ? 'on' : ''}">${esc(g.w || '월드 모름')} <span class="muted">${g.chars.length}명</span></button>`).join('')}</div>` : '';
  const chipsHtml = W.chars.length ? `<div class="hs-chips" id="hsCh" style="margin-bottom:12px"><button data-c="" class="${ch ? '' : 'on'}">${esc(wsel || '월드 모름')} 전체</button>${W.chars.map(([n, c]) => `<button data-c="${esc(n)}" class="${ch === n ? 'on' : ''}">${esc(n)} <span class="muted">${n0(c)}</span></button>`).join('')}</div>` : '';
  const empty = !A.P.length && !A.F.length;
  el.innerHTML = keyCard() + wchips + chipsHtml +
    (empty ? `<div class="card muted small">${S.got ? '이 기간에는 잠재능력 재설정·스타포스 기록이 없어요. 기간을 늘려 보세요.' : "아직 받은 기록이 없어요. 위의 '넥슨에서 불러오기'를 눌러 주세요."}</div>`
      : heroCard(A, W.chars, ch, wsel) + potCard(A, ch) + sfCard(A, ch) + histCard(A, ch)) + boardCard() + notes();
}
function progPaint(r) { const b = $('#hsProgBar'), t = $('#hsProg'); if (!b) { paint(); return; } b.style.width = Math.round(r * 100) + '%'; if (t) t.textContent = S.prog; }

// ---------- 랭킹 ----------
async function boardLoad() {
  const miss = (e) => /luck_|relation|schema cache|404/.test((e && e.message) || '');
  const [c, a] = await Promise.allSettled([
    api.select('luck_board', 'select=world,name,cls,level,data,top,pot_n,sf_n,meso,updated_at&order=top.asc&limit=300'),
    api.select('luck_acct', 'select=world,name,data,top,n_chars,pot_n,sf_n,meso,updated_at&order=top.asc&limit=200'),
  ]);
  if (c.status === 'fulfilled') { S.board = c.value; S.boardErr = ''; } else { S.board = null; S.boardErr = miss(c.reason) ? '운 랭킹은 준비 중이에요.' : '운 랭킹을 못 불러왔어요: ' + (c.reason && c.reason.message || c.reason); }
  if (a.status === 'fulfilled') { S.boardA = a.value; S.boardAErr = ''; } else { S.boardA = null; S.boardAErr = miss(a.reason) ? '계정 전체 랭킹은 준비 중이에요.' : '계정 랭킹을 못 불러왔어요: ' + (a.reason && a.reason.message || a.reason); }
  paint();
  if (S.key && S.recsReady) autoRefreshMine();
}
// 계산 방식이 바뀌면(CALC_V) 이 브라우저가 올린 내 기록을 그때 기간 그대로 다시 계산해서 고침 (한 번)
let autoDone = false;
async function autoRefreshMine() {
  if (autoDone || S.busy || !S.key || !S.board || !S.boardA) return;
  autoDone = true;
  const r = await refreshOwned(false);
  if (r.wait) autoDone = false;   // 아직 다 안 받은 기간이면 다 받은 뒤에
  if (r.ok) { toast(`운 계산이 고쳐져서 내가 올린 랭킹 기록 ${r.ok}개를 새로 계산해 올렸어요`); boardLoad(); }
}
// 이 브라우저가 올린 내 랭킹 줄을 다시 계산해 올림. force면 계산 방식이 같아도 (서버 자동 갱신용)
async function refreshOwned(force) {
  if (!(await optLoad())) return { ok: 0, wait: 1, fail: 0, total: 0 };   // 옵션표 없이 올리면 옵션운이 빠져서
  const old = (r) => force || ((r.data && r.data.v) || 1) < CALC_V;
  const todo = [...(S.board || []).filter((r) => S.mine.has(r.world + '|' + r.name) && old(r)).map((r) => ['c', r]),
    ...(S.boardA || []).filter((r) => S.acctMine[r.world] === r.name && old(r)).map((r) => ['a', r])];
  let ok = 0, wait = 0, fail = 0;
  for (const [k, r] of todo) {
    const per = r.data && r.data.period != null ? (r.data.period === 'all' ? 'all' : Number(r.data.period) || S.period) : S.period;
    try {
      const { recs, got, want } = await recsFor(per);
      if (got < want) { wait++; continue; }
      if (k === 'c') {
        const A = analyze(r.name, null, recs); if (!A.all) continue;
        const info = S.chars[r.name] || {};
        await api.rpc('luck_put', { p_token: token(), p_world: r.world, p_name: r.name, p_cls: info.cls || r.cls || null, p_level: info.lv || r.level || null, p_data: summary(A, per) });
      } else {
        const W = groups(recs).byW.get(r.world); if (!W) continue;
        const rp = repOf(W.chars), A = analyze('', new Set(W.chars.map(([n]) => n)), recs); if (!A.all) continue;
        const data = { ...summary(A, per), chars: W.chars.slice(0, 40).map(([n]) => ({ n, lv: (S.chars[n] && S.chars[n].lv) || 0, cls: (S.chars[n] && S.chars[n].cls) || '' })) };
        if (rp !== r.name) await api.rpc('luck_acct_del', { p_token: token(), p_world: r.world, p_name: r.name }).catch(() => {});
        await api.rpc('luck_acct_put', { p_token: token(), p_world: r.world, p_name: rp, p_data: data });
        S.acctMine[r.world] = rp; LS.set('luckAcctMine', S.acctMine);
      }
      ok++;
      if (force) await sleep(300);
    } catch { fail++; }
  }
  return { ok, wait, fail, total: todo.length };
}
function token() {
  let t = LS.get('luckTok', '');
  if (!t) { const a = new Uint8Array(24); crypto.getRandomValues(a); t = [...a].map((x) => x.toString(16).padStart(2, '0')).join(''); LS.set('luckTok', t); }
  return t;
}
function summary(A, period = S.period) {
  const p = A.pot, f = A.sf, r4 = (x) => x == null ? null : Math.round(x * 1e4) / 1e4;
  const pd = daysFor('potential', period), fd = daysFor('starforce', period);
  return {
    v: CALC_V, top: r4(A.all.top * 100), grade: gradeOf(A.all.top).g, meso: Math.round(A.meso),
    from: [pd[pd.length - 1], fd[fd.length - 1]].sort()[0], to: kstDay(), period,
    pot: { n: p.n, a: p.a, cubes: p.cubes, cubeVal: Math.round(p.cubeVal), up: p.up, exp: r4(p.luck && p.luck.mu), top: r4(p.luck && p.luck.top), meso: Math.round(p.meso) },
    won: Math.round(wonOf(A.meso) || 0),
    opt: A.opt && A.opt.luck ? { n: A.opt.n, m: A.opt.luck.m, top: r4(A.opt.luck.top), best: A.opt.segs[0] ? { i: String(A.opt.segs[0].it.i).slice(0, 30), t: A.opt.segs[0].t, top: r4(A.opt.segs[0].top) } : undefined } : undefined,
    sf: { n: f.n, s: f.s, d: f.d, sk: f.sk, dk: f.dk, sexp: r4(f.luckS && f.luckS.mu), dexp: r4(f.luckD && f.luckD.mu), top: r4(f.luckS && f.luckS.top), dtop: r4(f.luckD && f.luckD.top), meso: Math.round(f.meso), best: f.best },
    // 계산 점검용: 등급·미라클별 돌린 횟수/등업/기대, 다른 종류 이름, 천장 횟수
    diag: { seg: Object.values(p.byG).map((g) => [g.t, g.g, g.m, g.n, g.up, r4(g.exp), g.kn]), kinds: p.kinds, guar: p.guar, mir: p.mir, cat: S.opt.cat ? 1 : 0 },
  };
}
const notReady = (e, fn) => new RegExp(fn + '|function|404|schema cache').test((e && e.message) || '');
async function putChar(name, quiet) {   // 그 캐릭터 운 요약을 랭킹에 올림 → true/false
  const info = S.chars[name] || {};
  const world = info.world || (S.recs.starforce.find((r) => r.c === name) || {}).w || '';
  if (!world) { if (!quiet) toast('캐릭터 월드를 몰라서 못 올려요 — 넥슨에서 다시 불러와 주세요'); return false; }
  const A = analyze(name);
  if (!A.all) { if (!quiet) toast('기록이 너무 적어서 운을 못 매겨요'); return false; }
  try {
    await api.rpc('luck_put', { p_token: token(), p_world: world, p_name: name, p_cls: info.cls || null, p_level: info.lv || null, p_data: summary(A) });
    S.mine.add(world + '|' + name); LS.set('luckMine', [...S.mine]);
    if (S.off.delete(world + '|' + name)) LS.set('luckOff', [...S.off]);
    return true;
  } catch (e) { if (!quiet) toast(notReady(e, 'luck_put') ? '운 랭킹은 아직 준비 중이에요' : (e.message || '못 올렸어요')); return false; }
}
async function upload() {
  if (!(await optLoad())) { toast('옵션 확률표를 못 불러왔어요 — 잠시 뒤 다시 눌러 주세요'); return; }
  const name = S.ch;
  if (await putChar(name, false)) { S.bView = 'char'; LS.set('luckView', 'char'); toast(`${name} 운 기록을 랭킹에 올렸어요`); boardLoad(); }
}
async function unload() {
  const name = S.ch, info = S.chars[name] || {};
  if (!confirmBox(`${name} 기록을 운 랭킹에서 내릴까요?`)) return;
  try {
    await api.rpc('luck_del', { p_token: token(), p_world: info.world, p_name: name });
    S.mine.delete(info.world + '|' + name); LS.set('luckMine', [...S.mine]);
    S.off.add(info.world + '|' + name); LS.set('luckOff', [...S.off]);   // 내린 건 자동으로 다시 안 올림 (버튼으로는 다시 올릴 수 있음)
    toast('랭킹에서 내렸어요'); boardLoad();
  } catch (e) { toast(e.message || '못 내렸어요'); }
}
async function putAcct(world, quiet) {   // 그 월드의 내 캐릭터 전부 합쳐서 계정 랭킹에 → true/false
  const W = groups().byW.get(world);
  if (!world || !W) { if (!quiet) toast('월드를 먼저 골라 주세요'); return false; }
  const rp = repOf(W.chars), A = analyze('', new Set(W.chars.map(([n]) => n)));
  if (!A.all) { if (!quiet) toast('기록이 너무 적어서 운을 못 매겨요'); return false; }
  const data = { ...summary(A), chars: W.chars.slice(0, 40).map(([n]) => ({ n, lv: (S.chars[n] && S.chars[n].lv) || 0, cls: (S.chars[n] && S.chars[n].cls) || '' })) };
  try {
    const prev = S.acctMine[world];
    if (prev && prev !== rp) await api.rpc('luck_acct_del', { p_token: token(), p_world: world, p_name: prev }).catch(() => {});   // 대표 캐릭터가 바뀌면 예전 줄 내림
    await api.rpc('luck_acct_put', { p_token: token(), p_world: world, p_name: rp, p_data: data });
    S.acctMine[world] = rp; LS.set('luckAcctMine', S.acctMine);
    if (S.off.delete('acct|' + world)) LS.set('luckOff', [...S.off]);
    return rp;
  } catch (e) { if (!quiet) toast(notReady(e, 'luck_acct') ? '계정 전체 랭킹은 아직 준비 중이에요' : (e.message || '못 올렸어요')); return false; }
}
async function uploadAcct() {   // 고른 월드의 내 캐릭터 전부 합쳐서
  if (!(await optLoad())) { toast('옵션 확률표를 못 불러왔어요 — 잠시 뒤 다시 눌러 주세요'); return; }
  const world = S.wsel, rp = await putAcct(world, false);
  if (rp) { S.bView = 'acct'; LS.set('luckView', 'acct'); toast(`${world} 계정 전체(대표 ${rp})를 랭킹에 올렸어요`); boardLoad(); }
}
// 넥슨에서 다 받은 뒤: 기록이 충분한 캐릭터·월드 계정을 자동으로 랭킹에 (새로 올리기 + 이미 올린 건 새 기록으로 갱신). 내린 건 빼고, 남이 먼저 올린 캐릭터는 건너뜀
const AUTO_MIN = 20;   // 잠재·큐브 + 스타포스 기록이 이만큼은 있어야 자동으로 올림
async function autoRegister() {
  if (S.server || !S.key || !(await optLoad())) return;
  const taken = new Set((S.board || []).map((r) => r.world + '|' + r.name).filter((k) => !S.mine.has(k)));
  const takenA = new Set((S.boardA || []).filter((r) => S.acctMine[r.world] !== r.name).map((r) => r.world + '|' + r.name));
  let nc = 0, up = 0, na = 0, fail = 0;
  for (const W of groups().worlds) {
    if (!W.w) continue;
    for (const [n, c] of W.chars) {
      const k = W.w + '|' + n;
      if (!S.mine.has(k) && (c < AUTO_MIN || S.off.has(k) || taken.has(k))) continue;
      const had = S.mine.has(k);
      if (await putChar(n, true)) { if (had) up++; else nc++; } else fail++;
      await sleep(350);
    }
    if (S.acctMine[W.w] || (W.n >= AUTO_MIN && !S.off.has('acct|' + W.w) && !takenA.has(W.w + '|' + repOf(W.chars)))) { if (await putAcct(W.w, true)) na++; else fail++; await sleep(350); }
  }
  if (nc || up || na) { toast(`운 랭킹에 자동으로 반영했어요 — ${nc ? `새 캐릭터 ${nc}명 · ` : ''}${up ? `갱신 ${up}명 · ` : ''}계정 ${na}개`); boardLoad(); }
  return { nc, up, na, fail };
}
async function unloadAcct() {
  const world = S.wsel, rp = S.acctMine[world]; if (!rp) return;
  if (!confirmBox(`${world} 계정 전체 기록을 랭킹에서 내릴까요?`)) return;
  try {
    await api.rpc('luck_acct_del', { p_token: token(), p_world: world, p_name: rp });
    delete S.acctMine[world]; LS.set('luckAcctMine', S.acctMine);
    S.off.add('acct|' + world); LS.set('luckOff', [...S.off]);
    toast('계정 랭킹에서 내렸어요'); boardLoad();
  } catch (e) { toast(e.message || '못 내렸어요'); }
}
const confirmBox = (msg) => window.confirm(msg);

// ---------- 이벤트 ----------
document.addEventListener('click', async (e) => {
  const el = root(); if (!el || !el.contains(e.target)) return;
  const row = e.target.closest('tr[data-it]');
  if (row && !e.target.closest('button')) { const k = row.dataset.it; if (S.openIt.has(k)) S.openIt.delete(k); else S.openIt.add(k); paint(); return; }
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.copy) { e.preventDefault(); navigator.clipboard.writeText(t.dataset.copy).then(() => toast('복사했어요'), () => toast(t.dataset.copy)); return; }
  if (t.id === 'hsKeySave') {
    const v = ($('#hsKey').value || '').trim();
    if (v.length < 20) { toast('API 키가 너무 짧아요 — 다시 확인해 주세요'); return; }
    const changed = v !== S.key;
    S.key = v; LS.set('nxKey', v); S.editKey = false; S.err = '';
    if (changed) { S.acct = ''; S.recs = { potential: [], starforce: [] }; S.got = 0; }
    if (changed && S.keep && S.keep.saved) { try { await api.rpc('nx_key_put', { p_token: token(), p_key: v }); } catch { /* 화면에 '지금 키와 달라요'로 보임 */ } }
    await keepLoad();
    await loadCached(); paint(); fetchAll();
  } else if (t.id === 'hsKeyCancel') { S.editKey = false; paint(); }
  else if (t.id === 'hsKeyEdit') { S.editKey = true; paint(); }
  else if (t.id === 'hsKeyDel') {
    if (!window.confirm('이 브라우저에서 넥슨 API 키를 지울까요? (받아 둔 기록은 남아요)')) return;
    if (S.keep && S.keep.saved && window.confirm('서버에 맡긴 키도 지울까요?')) { try { await api.rpc('nx_key_del', { p_token: token() }); } catch { /* */ } }
    S.key = ''; S.acct = ''; LS.set('nxKey', ''); S.recs = { potential: [], starforce: [] }; S.got = S.want = 0; S.keep = null; paint();
  } else if (t.id === 'hsKeepOn') keepOn();
  else if (t.id === 'hsKeepOff') keepOff();
  else if (t.id === 'hsGo') fetchAll();
  else if (t.id === 'hsStop') { S.stop = true; t.disabled = true; t.textContent = '멈추는 중…'; }
  else if (t.id === 'hsUp') upload();
  else if (t.id === 'hsDown') unload();
  else if (t.id === 'hsUpA') uploadAcct();
  else if (t.id === 'hsDownA') unloadAcct();
  else if (t.id === 'hsWipe') {
    if (!S.acct || !window.confirm('이 브라우저에 받아 둔 강화 기록을 지울까요? 다시 보려면 넥슨에서 새로 받아야 해요.')) return;
    await DB.clear(S.acct + '|'); await loadCached(); toast('받은 기록을 지웠어요'); paint();
  } else if (t.dataset.more) { S.more[t.dataset.more] = true; paint(); }
  else if (t.closest('#hsPer')) {
    S.period = t.dataset.v === 'all' ? 'all' : Number(t.dataset.v); LS.set('histPeriod', S.period);
    await loadCached(); paint();
    if (S.got < S.want && !S.busy) toast("이 기간에 아직 안 받은 날이 있어요 — '넥슨에서 불러오기'를 눌러 주세요");
  } else if (t.closest('#hsCh')) { S.ch = t.dataset.c || ''; LS.set('histChar', S.ch); paint(); }
  else if (t.closest('#hsW')) { S.world = t.dataset.w || ''; S.ch = ''; LS.set('histWorld', S.world); LS.set('histChar', ''); paint(); }
  else if (t.closest('#hsBv')) { S.bView = t.dataset.v === 'acct' ? 'acct' : 'char'; LS.set('luckView', S.bView); paint(); }
  else if (t.closest('#hsBw')) { S.bWorld = t.dataset.w || ''; LS.set('luckWorld', S.bWorld); paint(); }
  else if (t.closest('#hsBs')) { S.bSort = t.dataset.s || 'luck'; LS.set('luckSort', S.bSort); paint(); }
  else if (t.closest('#hsHv')) { S.hv = t.dataset.v; S.hItem = ''; S.hRes = ''; S.hPage = 0; paint(); }
  else if (t.closest('#hsHRes')) { S.hRes = t.dataset.r || ''; S.hPage = 0; paint(); }
  else if (t.closest('#hsHPg')) { S.hPage = Math.max(0, Number(t.dataset.p) || 0); paint(); }
  else if (t.id === 'hsOptRe') fetchAll({ opts: true });
});
document.addEventListener('change', (e) => {
  const el = root(); if (!el || !el.contains(e.target)) return;
  if (e.target.id === 'hsHItem' || e.target.id === 'hsHKind') { if (e.target.id === 'hsHItem') S.hItem = e.target.value; else S.hKind = e.target.value; S.hPage = 0; paint(); return; }
  if (e.target.id === 'hsCat') S.opt.cat = e.target.checked;
  else if (e.target.id === 'hsMvp') S.opt.mvp = Number(e.target.value) || 0;
  else if (e.target.id === 'hsPc') S.opt.pc = e.target.checked;
  else return;
  LS.set('histOpt', S.opt); paint();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'hsKey') $('#hsKeySave').click(); });

// 등급 상승 확률·천장은 DB(toy_data, 공식 확률 페이지에서 모은 값)를 따라감
api.select('toy_data', 'select=key,up:data->up,ceil:data->ceil&key=eq.black').then((rows) => {   // 윗잠만 (toy_data 'addi'는 큐브 값이라 메소 재설정과 다름)
  for (const r of rows || []) { if (r.key !== 'black') continue; const t = 'pot'; if (Array.isArray(r.up) && r.up.length === 3) UP[t].up = r.up.map((x) => Math.round(Number(x) * 1e4) / 1e4); if (Array.isArray(r.ceil) && r.ceil.length === 3) UP[t].ceil = r.ceil.map(Number); }
  if (lastA) paint();
}).catch(() => { /* 기본값 */ });

let started = false;
window.MVPHist = {
  async render() {
    paint();
    if (!started) { started = true; optLoad(); boardLoad(); if (S.key) { keepLoad().then(paint); await loadCached(); S.recsReady = true; paint(); autoRefreshMine(); } }
  },
  _S: S, _analyze: analyze, _luck: luck,
  // 서버 자동 갱신(GitHub Actions가 맡긴 키로 사이트를 열어 부름): 새 날 받기 → 내 랭킹 줄 다시 올리기
  async serverRefresh() {
    autoDone = true; S.server = true;   // 아래에서 직접 다시 올림 (겹치지 않게) · 서버 자동 갱신에선 새 캐릭터를 자동 등록하지 않음
    if (!started) await this.render();
    await loadCached(); S.recsReady = true;
    const c0 = callsToday();
    await fetchAll();
    await boardLoad();
    const r = await refreshOwned(true);
    return { err: S.err || '', got: S.got, want: S.want, calls: callsToday() - c0, ...r };
  },
};
})();
