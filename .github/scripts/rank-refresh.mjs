// 캐릭터 가치 랭킹 갱신: 사이트의 '내 캐릭터 가치' 화면을 캐릭터마다 열어서, 사용자가 연 것과 똑같이 계산 → 랭킹에 올라가게 함
// - 랭킹에 올렸던 월드 그룹·비용 기준·프리셋을 그대로 씀
// - 방문자 수(record_visit)는 세지 않게 막음
import { chromium } from 'playwright';

const SITE = process.env.SITE || 'https://pokerbearkr.github.io/maple-mvp/';
const MAX = Number(process.env.MAX || 100);                // 한 번에 최대 몇 명 (서비스 키라 넥슨 한도 걱정 없음, 한 명 30초쯤)
const SKIP_H = Number(process.env.SKIP_HOURS || 18);        // 최근 이 시간 안에 갱신된 캐릭터는 건너뜀
const ONLY = (process.env.NAMES || '').split(',').map((s) => s.trim()).filter(Boolean);
const eok = (v) => (Number(v || 0) / 1e8).toFixed(0) + '억';

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const newCtx = async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'ko-KR', timezoneId: 'Asia/Seoul' });
  await ctx.route('**/rest/v1/rpc/record_visit', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  return ctx;
};
const ranking = async () => {
  const ctx = await newCtx(), p = await ctx.newPage();
  await p.goto(SITE); await p.waitForFunction(() => window.MVP && window.MVP.api, null, { timeout: 60000 });
  const rows = await p.evaluate(() => window.MVP.api.select('char_rank', 'select=name,level,world_group,cost_mode,preset,equip,symbol,frag,updated_at&hidden=eq.false&order=updated_at.asc&limit=1000'));
  await ctx.close(); return rows || [];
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
  const ctx = await newCtx();
  await ctx.addInitScript((r) => {
    localStorage.setItem('mvp.ui', JSON.stringify({ tab: 'toy', toySub: 'worth', group: String(r.world_group || 1) }));
    if (r.cost_mode) localStorage.setItem('mvp.fgCostMode', JSON.stringify(r.cost_mode));
    if (r.preset) localStorage.setItem('mvp.presetSel', JSON.stringify({ [r.name]: Number(r.preset) }));
  }, r);
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  try {
    await page.goto(SITE); await page.waitForSelector('#cvName', { timeout: 60000 });
    const sub = page.waitForResponse((res) => res.url().includes('/rest/v1/rpc/submit_char_rank'), { timeout: 180000 });
    await page.fill('#cvName', r.name); await page.press('#cvName', 'Enter');
    const res = await sub; result[r.name] = (await res.text()).replace(/"/g, '');
  } catch (e) {
    const box = await page.$eval('#cvBox', (e) => e.innerText.slice(0, 120)).catch(() => '');
    result[r.name] = '실패: ' + (e && e.message || e).split('\n')[0] + (box ? ` / ${box.replace(/\s+/g, ' ')}` : '');
  }
  console.log(`${r.name}: ${result[r.name]}${errs.length ? ' · 페이지 오류 ' + errs.join(' | ') : ''}`);
  await ctx.close();
  await new Promise((ok) => setTimeout(ok, 3000));
}

const after = new Map((await ranking()).map((r) => [r.name, r]));
for (const r of todo) {
  const a = after.get(r.name); if (!a) { console.log(`  ${r.name}: 랭킹에 없음`); continue; }
  console.log(`  ${r.name} Lv${r.level}→${a.level} 장비 ${eok(r.equip)}→${eok(a.equip)} 심볼 ${eok(r.symbol)}→${eok(a.symbol)} HEXA조각 ${r.frag}→${a.frag} (${a.updated_at})`);
}
await browser.close();
const bad = todo.filter((r) => !/^(ok|too_soon)$/.test(result[r.name] || ''));
if (bad.length && bad.length === todo.length) process.exit(1);   // 전부 실패했을 때만 빨간불
