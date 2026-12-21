// 사이트 계산식 정확도 점검: 실제 사이트 코드를 띄워서 DB 거래로 맞혀 봄 (결과 JSON을 stdout으로)
// tools/eval/chars.json 있으면: 지금 사이트 vs candidate.html 로 캐릭터 장비 가치 비교
// cfgs.json 있으면: candidate.html로 설정 여러 개 비교, 둘 다 없으면 지금 사이트(또는 candidate) 정확도 점검
import { chromium } from 'playwright';
import fs from 'fs';
const here = (f) => new URL('./' + f, import.meta.url);
const read = (f) => fs.existsSync(here(f)) ? fs.readFileSync(here(f), 'utf8') : null;
const boot = read('boot.js'), sim = read('sim.js'), cand = read('candidate.html');
const b = await chromium.launch();
async function open(useCand) {
  const pg = await b.newPage();
  pg.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text().slice(0, 200)); });
  await pg.route(/rpc\/(record_visit|submit_char_rank)/, (r) => r.abort());   // 방문자 수·랭킹은 건드리지 않음
  await pg.goto('https://pokerbearkr.github.io/maple-mvp/?eval=1', { waitUntil: 'load' });
  await pg.waitForTimeout(2000);
  try {
    if (useCand) console.error('boot cand', await pg.evaluate((src) => {
      for (let i = 1; i < 20000; i++) { clearInterval(i); clearTimeout(i); }
      const mem = new Map();
      const fake = { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); }, key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear() };
      Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fake });
      const tail = 'setInterval(() => { refresh(); recordVisit(); }, 5 * 60 * 1000);\n})();\n</script>';   // 사이트 끝부분(12-15에 앞쪽 줄이 바뀌어서 마지막 줄만)
      if (!src.includes(tail)) return 'tail not found';
      document.open(); document.write(src.replace(tail, 'window.__E = (s) => eval(s);\n})();\n</script>')); document.close(); return 'ok';
    }, cand));
    else console.error('boot live', await pg.evaluate(boot));
  } catch (e) { console.error('boot err', e.message); }
  await pg.waitForFunction(() => typeof window.__E === 'function', null, { timeout: 60000 });
  await pg.waitForTimeout(1500);
  await pg.evaluate(sim);
  return pg;
}
const t0 = Date.now(); let res;
const names = read('chars.json'), cfgs = read('cfgs.json'), real = read('real.json'), rerank = read('rerank.json');
if (rerank) {   // 지금 사이트에서 캐릭터를 차례로 '내 캐릭터 가치'로 열어 랭킹 값을 새 계산으로 올림 (사람이 여는 것과 같음)
  const pg = await b.newPage(); res = {};
  await pg.route(/rpc\/record_visit/, (r) => r.abort());
  await pg.goto('https://pokerbearkr.github.io/maple-mvp/?v=' + Date.now(), { waitUntil: 'load' });
  await pg.waitForTimeout(2000);
  for (const n of JSON.parse(rerank)) {
    await pg.evaluate((nm) => { document.querySelector('[data-tab="toy"]')?.click(); document.querySelector('#toySub [data-sub="worth"]')?.click();
      const i = document.querySelector('#cvName'); i.value = nm; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, n);
    const ok = await pg.waitForFunction((nm) => { const t = document.querySelector('#cvBox')?.innerText || ''; return t.startsWith(nm) && /랭킹에 올라가 있어요|랭킹 등록됨/.test(t); }, n, { timeout: 120000 }).then(() => true).catch(() => false);
    res[n] = { ok, head: ((await pg.evaluate(() => document.querySelector('#cvBox')?.innerText || '')) || '').replace(/\s+/g, ' ').slice(0, 260) };
    await pg.waitForTimeout(1500);
  }
} else if (real) {
  const pg = await open(!!cand); res = await pg.evaluate(async (n) => await window.__sim.realMatch(n), JSON.parse(real));
} else if (names && cand) {
  const N = JSON.parse(names); res = {};
  for (const [k, useCand] of [['live', false], ['cand', true]]) { const pg = await open(useCand); res[k] = await pg.evaluate(async (n) => await window.__sim.chars(n), N); await pg.close(); }
} else if (names) {   // 12-22: candidate 없이 지금 사이트 계산 그대로 캐릭터 템별 가치
  const pg = await open(false); res = await pg.evaluate(async (n) => await window.__sim.chars(n), JSON.parse(names));
} else if (cfgs && cand) {
  const pg = await open(true); res = await pg.evaluate(async (c) => await window.__sim.variants(c), JSON.parse(cfgs));
} else {
  const pg = await open(!!cand); res = await pg.evaluate(async () => await window.__sim.all());
}
res.sec = (Date.now() - t0) / 1000;
process.stdout.write(JSON.stringify(res));
await b.close();
