// 캐릭터 가치 랭킹 갱신: 사이트의 '내 캐릭터 가치' 화면을 캐릭터마다 열어서, 사용자가 연 것과 똑같이 계산 → 랭킹에 올라가게 함
// - 랭킹에 올렸던 월드 그룹·비용 기준·프리셋을 그대로 씀
// - 방문자 수(record_visit)는 세지 않게 막음
// 12-28 Supabase 전송량(egress) 초과 메일(무료 5.5GB 중 12.49GB): 전엔 캐릭터마다 새 브라우저라 매번 경매장 거래 4만 줄(약 15MB)을 다시 받음
//   → 하루 약 460번 = 거의 전부가 이것. 이제 브라우저 하나로 돌리고(보정 mkCal은 localStorage에 남음),
//     경매장 거래는 12시간·기준 자료 6시간·시세 30분 동안 .rank-cache에 남겨 두고 회차 사이엔 actions/cache로 이어 씀
import { chromium } from 'playwright';
import fs from 'fs';

const SITE = process.env.SITE || 'https://pokerbearkr.github.io/maple-mvp/';
const MAX = Number(process.env.MAX || 100);                // 한 번에 최대 몇 명 (서비스 키라 넥슨 한도 걱정 없음, 한 명 30초쯤)
const SKIP_H = Number(process.env.SKIP_HOURS || 18);        // 최근 이 시간 안에 갱신된 캐릭터는 건너뜀
const ONLY = (process.env.NAMES || '').split(',').map((s) => s.trim()).filter(Boolean);
const eok = (v) => (Number(v || 0) / 1e8).toFixed(0) + '억';

// ── 요청 캐시 (회차 사이에도) ──
const DIR = process.env.RANK_CACHE || '.rank-cache', REST_F = DIR + '/rest.json', LS_F = DIR + '/ls.json';
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const RC = readJ(REST_F, {}), KEEP = readJ(LS_F, {});
const CACHEABLE = /\/rest\/v1\/(equip_trades|toy_data|latest_prices|products|market_items|item_stats|meso_market|product_log|job_ied|equip_targets)\?/;
const ttl = (u) => (/\/equip_trades\?/.test(u) ? 12 * 3600e3 : /\/(toy_data|job_ied|equip_targets)\?/.test(u) ? 6 * 3600e3 : 30 * 60e3);   // 경험치·HEXA는 매시간, 템 시세는 12시간 전 거래까지 씀
const keyOf = (u) => { const x = new URL(u); x.searchParams.delete('collected_at'); return x.pathname + '?' + x.searchParams.toString(); };   // collected_at = 지금 − 60일이라 매번 바뀜
const stat = { hit: 0, miss: 0, bytes: 0 };
const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'Content-Range' };

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
await ctx.route('**/rest/v1/rpc/record_visit', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: CORS, body: '{}' }));
await ctx.route('**/rest/v1/**', async (route) => {
  const req = route.request(), u = req.url();
  if (req.method() !== 'GET' || !CACHEABLE.test(u) || (u.includes('/equip_trades?') && !u.includes('select=name,price'))) return route.fallback();   // 새 거래 확인(select=collected_at)·랭킹·제출은 그대로
  const k = keyOf(u), c = RC[k];
  if (c && Date.now() - c.at < ttl(u)) {
    stat.hit++;
    return route.fulfill({ status: 200, contentType: 'application/json; charset=utf-8', headers: { ...CORS, ...(c.cr ? { 'content-range': c.cr } : {}) }, body: c.body });
  }
  try {
    const res = await route.fetch(), body = await res.text();
    stat.miss++; stat.bytes += body.length;
    if (res.status() === 200) RC[k] = { at: Date.now(), body, cr: res.headers()['content-range'] || '' };
    return route.fulfill({ response: res, body });
  } catch { return route.fallback(); }
});
if (KEEP.mkCal) await ctx.addInitScript((v) => { try { if (!localStorage.getItem('mvp.mkCal')) localStorage.setItem('mvp.mkCal', v); } catch { /* */ } }, KEEP.mkCal);
const page = await ctx.newPage(), errs = [];
page.on('pageerror', (e) => errs.push(e.message));

const ranking = async () => {
  await page.goto(SITE); await page.waitForFunction(() => window.MVP && window.MVP.api, null, { timeout: 60000 });
  return (await page.evaluate(() => window.MVP.api.select('char_rank', 'select=name,level,world_group,cost_mode,preset,equip,symbol,frag,updated_at&hidden=eq.false&order=updated_at.asc&limit=1000'))) || [];
};

const before = await ranking();
// names에 랭킹에 없는 이름이 있으면 새로 등록(사이트에서 처음 여는 것과 같게: 일반 월드 그룹·기본 비용 기준·프리셋 자동) — 12-20 사용자 "이 캐릭터들 사이트에 등록해줘"
const known = new Map(before.map((r) => [r.name, r]));
let todo = ONLY.length ? ONLY.map((n) => known.get(n) || { name: n, world_group: 1, cost_mode: null, preset: null, level: null, equip: 0, symbol: 0, frag: 0, isNew: true })
  : before.filter((r) => Date.now() - Date.parse(r.updated_at) > SKIP_H * 3600e3);
todo = todo.slice(0, MAX);
console.log(`랭킹 ${before.length}명 중 ${todo.length}명 갱신: ${todo.map((r) => r.name + (r.isNew ? '(새로)' : '')).join(', ')}`);

const result = {};
for (const r of todo) {
  errs.length = 0;
  try {
    // 새 브라우저와 같게: 보정(mkCal)만 남기고 지움 — 특히 cvChar(마지막 캐릭터)가 남으면 그 캐릭터를 다시 올려 버림
    await page.evaluate((r) => {
      const cal = localStorage.getItem('mvp.mkCal'); localStorage.clear(); if (cal) localStorage.setItem('mvp.mkCal', cal);
      localStorage.setItem('mvp.ui', JSON.stringify({ tab: 'toy', toySub: 'worth', group: String(r.world_group || 1) }));
      if (r.cost_mode) localStorage.setItem('mvp.fgCostMode', JSON.stringify(r.cost_mode));
      if (r.preset) localStorage.setItem('mvp.presetSel', JSON.stringify({ [r.name]: Number(r.preset) }));
    }, r);
    await page.goto(SITE); await page.waitForSelector('#cvName', { timeout: 60000 });
    const sub = page.waitForResponse((res) => res.url().includes('/rest/v1/rpc/submit_char_rank'), { timeout: 180000 });
    await page.fill('#cvName', r.name); await page.press('#cvName', 'Enter');
    const res = await sub; result[r.name] = (await res.text()).replace(/"/g, '');
  } catch (e) {
    const box = await page.$eval('#cvBox', (e) => e.innerText.slice(0, 120)).catch(() => '');
    result[r.name] = '실패: ' + (e && e.message || e).split('\n')[0] + (box ? ` / ${box.replace(/\s+/g, ' ')}` : '');
  }
  console.log(`${r.name}: ${result[r.name]}${errs.length ? ' · 페이지 오류 ' + errs.join(' | ') : ''}`);
  await new Promise((ok) => setTimeout(ok, 3000));
}

const after = new Map((await ranking()).map((r) => [r.name, r]));
for (const r of todo) {
  const a = after.get(r.name); if (!a) { console.log(`  ${r.name}: 랭킹에 없음`); continue; }
  console.log(`  ${r.name} Lv${r.level}→${a.level} 장비 ${eok(r.equip)}→${eok(a.equip)} 심볼 ${eok(r.symbol)}→${eok(a.symbol)} HEXA조각 ${r.frag}→${a.frag} (${a.updated_at})`);
}

// 다음 회차용으로 남김 (오래된 건 버림)
try {
  const cal = await page.evaluate(() => localStorage.getItem('mvp.mkCal')).catch(() => null);
  fs.mkdirSync(DIR, { recursive: true });
  for (const [k, c] of Object.entries(RC)) if (Date.now() - c.at > ttl('https://x' + k)) delete RC[k];
  fs.writeFileSync(REST_F, JSON.stringify(RC));
  fs.writeFileSync(LS_F, JSON.stringify({ mkCal: cal || KEEP.mkCal || null }));
} catch (e) { console.log('캐시 저장 실패', e.message); }
console.log(`Supabase 요청 캐시: 그대로 씀 ${stat.hit}번 · 새로 받음 ${stat.miss}번 (${(stat.bytes / 1e6).toFixed(1)}MB)`);
await browser.close();
const bad = todo.filter((r) => !/^(ok|too_soon)$/.test(result[r.name] || ''));
if (bad.length && bad.length === todo.length) process.exit(1);   // 전부 실패했을 때만 빨간불
