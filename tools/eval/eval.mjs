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
try { console.error('boot', await pg.evaluate(boot)); } catch (e) { console.error('boot err', e.message); }
await pg.waitForFunction(() => typeof window.__E === 'function', null, { timeout: 60000 });
await pg.waitForTimeout(1500);
await pg.evaluate(sim);
const t0 = Date.now();
const res = await pg.evaluate(async () => await window.__sim.all());
res.sec = (Date.now() - t0) / 1000;
process.stdout.write(JSON.stringify(res));
await b.close();
