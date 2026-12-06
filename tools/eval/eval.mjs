// 사이트 계산식 정확도 점검: 실제 사이트 코드를 띄워서 DB 거래로 맞혀 봄 (결과 JSON을 stdout으로)
import { chromium } from 'playwright';
import fs from 'fs';
const boot = fs.readFileSync(new URL('./boot.js', import.meta.url), 'utf8');
const sim = fs.readFileSync(new URL('./sim.js', import.meta.url), 'utf8');
const b = await chromium.launch();
const pg = await b.newPage();
pg.on('console', (m) => { if (m.type() === 'error') console.error('[page]', m.text().slice(0, 200)); });
await pg.route(/rpc\/(record_visit|submit_char_rank)/, (r) => r.abort());   // 방문자 수·랭킹은 건드리지 않음
await pg.goto('https://pokerbearkr.github.io/maple-mvp/?eval=1', { waitUntil: 'load' });
await pg.waitForTimeout(2000);
const candPath = new URL('./candidate.html', import.meta.url);
const cand = fs.existsSync(candPath) ? fs.readFileSync(candPath, 'utf8') : null;
try {
  if (cand) console.error('boot cand', await pg.evaluate((src) => {
    for (let i = 1; i < 20000; i++) { clearInterval(i); clearTimeout(i); }
    const mem = new Map();
    const fake = { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); }, key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear() };
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fake });
    const tail = 'recordVisit();\nloadSnippets();\nsetInterval(() => { refresh(); recordVisit(); }, 5 * 60 * 1000);\n})();\n</script>';
    if (!src.includes(tail)) return 'tail not found';
    document.open(); document.write(src.replace(tail, 'window.__E = (s) => eval(s);\n})();\n</script>')); document.close(); return 'ok';
  }, cand));
  else console.error('boot', await pg.evaluate(boot));
} catch (e) { console.error('boot err', e.message); }
await pg.waitForFunction(() => typeof window.__E === 'function', null, { timeout: 60000 });
await pg.waitForTimeout(1500);
await pg.evaluate(sim);
const t0 = Date.now();
const cfgsPath = new URL('./cfgs.json', import.meta.url);
const res = fs.existsSync(cfgsPath) ? await pg.evaluate(async (c) => await window.__sim.variants(c), JSON.parse(fs.readFileSync(cfgsPath, 'utf8')))
  : await pg.evaluate(async () => await window.__sim.all());
res.sec = (Date.now() - t0) / 1000;
process.stdout.write(JSON.stringify(res));
await b.close();
