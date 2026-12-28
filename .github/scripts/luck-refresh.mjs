// 강화 기록 매일 자동 갱신 (12-29 사용자 "친구들 키 모아 두자, 전부 갱신"): 강화 기록 탭에서 '서버에 키 맡기기'를 켠 사람마다
// 사이트를 헤드리스로 열어 그 사람 브라우저처럼 새 날 기록을 받고(hist.js 그대로) 그 사람이 올린 운 랭킹 줄을 다시 올림.
// - 키·토큰은 Supabase에 암호화 보관, 엣지 함수 luck-keys가 이 워크플로(rank-refresh.yml, main)의 GitHub OIDC 토큰을 확인하고만 꺼내 줌
// - 로그에 키·토큰이 안 남게 ::add-mask:: 하고, 해시 앞 12자리(id)만 찍음
// - 받은 기록(IndexedDB)은 사람마다 크롬 프로필(.luck-cache/p-<id>)에 남겨 actions/cache로 다음 날 이어 씀 → 매일 새 날만 받음
// - 시세 같은 큰 자료는 안 받음(빈 배열로 대신) — Supabase 전송량 아끼기
import { chromium } from 'playwright';
import fs from 'fs';
import os from 'os';

const SITE = process.env.SITE || 'https://pokerbearkr.github.io/maple-mvp/';
const FN = 'https://mwqkspnsvxiagmngfwqa.supabase.co/functions/v1/luck-keys';
const DIR = '.luck-cache';
const EVERY_H = Number(process.env.LUCK_EVERY_H || 20);       // 사람마다 하루 한 번쯤 (rank-refresh는 1시간마다 돎)
const PER_KEY_MIN = Number(process.env.LUCK_PER_KEY_MIN || 12);
const BUDGET_MIN = Number(process.env.LUCK_BUDGET_MIN || 40);   // 한 회차에 쓸 시간 — 넘으면 남은 사람은 다음 회차에
const FORCE = !!process.env.LUCK_FORCE;

fs.mkdirSync(DIR, { recursive: true });
try { fs.unlinkSync(`${DIR}/ran.txt`); } catch { /* */ }
const kstHour = (new Date().getUTCHours() + 9) % 24;
if (!FORCE && kstHour < 5) { console.log('강화 기록 자동 갱신: 넥슨 전날 기록이 새벽에 나와서 5시 뒤에 — 건너뜀'); process.exit(0); }
const doneAt = (id) => { try { return Number(fs.readFileSync(`${DIR}/done-${id}.txt`, 'utf8')) || 0; } catch { return 0; } };

const { ACTIONS_ID_TOKEN_REQUEST_URL: U, ACTIONS_ID_TOKEN_REQUEST_TOKEN: T } = process.env;
if (!U || !T) { console.log('GitHub OIDC 토큰을 못 받아요 (워크플로에 permissions: id-token: write 필요) — 건너뜀'); process.exit(0); }
const oidc = (await (await fetch(U + '&audience=maple-luck', { headers: { Authorization: 'Bearer ' + T } })).json()).value;
const H = { Authorization: 'Bearer ' + oidc };
const res = await fetch(FN, { headers: H });
if (!res.ok) { console.log('luck-keys 응답', res.status, (await res.text()).slice(0, 200)); process.exit(0); }
const { keys = [] } = await res.json();
for (const k of keys) { console.log(`::add-mask::${k.api_key}`); console.log(`::add-mask::${k.token}`); }
const todo = keys.filter((k) => FORCE || Date.now() - doneAt(k.id) > EVERY_H * 3600e3);
console.log(`맡긴 키 ${keys.length}개 중 오늘 아직 안 한 ${todo.length}개`);
if (!todo.length) process.exit(0);
const T0 = Date.now();
const report = (b) => fetch(FN, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).catch(() => {});

const CORS = { 'access-control-allow-origin': '*' };
const NEED = /\/rest\/v1\/(luck_board|luck_acct|toy_data|meso_market)\?/;   // 강화 기록 탭이 쓰는 것만 진짜로 받음
// 캐시(actions/cache)에 남기는 건 받은 기록(크롬 IndexedDB 폴더)뿐. 키·토큰이 들어가는 Local Storage 등 프로필 나머지는 임시 폴더에서 쓰고 버림
const TMP = fs.mkdtempSync(os.tmpdir() + '/luck-');

let done = 0;
for (const k of todo) {
  if (Date.now() - T0 > BUDGET_MIN * 60e3) { console.log(`${BUDGET_MIN}분 넘어서 남은 ${todo.length - done}개는 다음 회차에`); break; }
  const t0 = Date.now(), prof = `${TMP}/p-${k.id}`, idb = `${DIR}/idb-${k.id}`;
  fs.mkdirSync(`${prof}/Default`, { recursive: true });
  if (fs.existsSync(idb)) fs.cpSync(idb, `${prof}/Default/IndexedDB`, { recursive: true });
  const mine = k.rows.filter((r) => r.k === 'c').map((r) => `${r.world}|${r.name}`);
  const acct = Object.fromEntries(k.rows.filter((r) => r.k === 'a').map((r) => [r.world, r.name]));
  let ctx;
  try {
    const opt = { viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' };
    ctx = await chromium.launchPersistentContext(prof, { channel: 'chrome', ...opt }).catch(() => chromium.launchPersistentContext(prof, opt));
    await ctx.route('**/rest/v1/rpc/record_visit', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: '{}' }));
    await ctx.route('**/rest/v1/**', (r) => {
      const q = r.request();
      if (q.method() !== 'GET' || NEED.test(q.url())) return r.fallback();
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { ...CORS, 'content-range': '*/0' }, body: '[]' });
    });
    await ctx.route('**/functions/v1/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: '{}' }));
    await ctx.addInitScript((v) => {
      const set = (n, x) => localStorage.setItem('mvp.' + n, JSON.stringify(x));
      set('ui', { tab: 'hist', group: '1', basis: 'list', basisV: 2 });
      set('nxKey', v.key); set('luckTok', v.token); set('luckMine', v.mine); set('luckAcctMine', v.acct);
    }, { key: k.api_key, token: k.token, mine, acct });
    const page = ctx.pages()[0] || await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(SITE, { timeout: 90000 });
    await page.waitForFunction(() => window.MVPHist && window.MVPHist.serverRefresh, null, { timeout: 90000 });
    const r = await Promise.race([
      page.evaluate(() => window.MVPHist.serverRefresh()),
      new Promise((ok) => setTimeout(() => ok({ err: `${PER_KEY_MIN}분 넘어서 멈춤 (받은 날은 저장됨)` }), PER_KEY_MIN * 60e3)),
    ]);
    const msg = `받음 ${r.got ?? '?'}/${r.want ?? '?'}일 · 랭킹 ${r.ok ?? 0}/${r.total ?? 0}줄 갱신${r.wait ? ` · 덜 받아서 ${r.wait}줄 다음에` : ''}${r.fail ? ` · 실패 ${r.fail}` : ''}${r.err ? ' · ' + r.err : ''}`;
    console.log(`[${k.id}] ${msg} · 넥슨 ${r.calls ?? '?'}번 · ${Math.round((Date.now() - t0) / 1000)}초${errs.length ? ' · 페이지 오류 ' + errs.slice(0, 2).join(' / ').slice(0, 200) : ''}`);
    await report({ id: k.id, ok: !r.err && !r.fail, msg, calls: r.calls || 0 });
    if (!r.wait && !/분 넘어서/.test(r.err || '')) fs.writeFileSync(`${DIR}/done-${k.id}.txt`, String(Date.now()));   // 덜 받았으면 다음 회차에 이어서
    done++;
  } catch (e) {
    console.log(`[${k.id}] 실패: ${String(e.message || e).slice(0, 200)}`);
    await report({ id: k.id, ok: false, msg: '자동 갱신 실패: ' + String(e.message || e).slice(0, 120), calls: 0 });
    fs.writeFileSync(`${DIR}/done-${k.id}.txt`, String(Date.now()));   // 계속 실패하는 키로 매시간 돌지 않게 — 내일 다시
  } finally {
    if (ctx) await ctx.close().catch(() => {});
    const got = `${prof}/Default/IndexedDB`;
    if (fs.existsSync(got)) {
      const leak = fs.readdirSync(got, { recursive: true }).filter((f) => fs.statSync(`${got}/${f}`).isFile())
        .some((f) => { const b = fs.readFileSync(`${got}/${f}`); return b.includes(k.api_key) || b.includes(k.token); });
      fs.rmSync(idb, { recursive: true, force: true });
      if (leak) console.log(`[${k.id}] 받은 기록에 키가 섞여 있어서 안 남김 (다음엔 처음부터 받음)`);
      else fs.cpSync(got, idb, { recursive: true });
    }
    fs.rmSync(prof, { recursive: true, force: true });
  }
}
fs.writeFileSync(`${DIR}/ran.txt`, String(done));
console.log(`강화 기록 자동 갱신 끝: ${done}/${todo.length}`);
process.exit(0);   // 브라우저를 닫아도 playwright 연결이 남아 node가 안 끝나는 경우가 있어서
