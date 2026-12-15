(async () => {
  for (let i = 1; i < 20000; i++) { clearInterval(i); clearTimeout(i); }
  const mem = new Map();
  const fake = { getItem: (k) => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => { mem.set(k, String(v)); }, removeItem: (k) => { mem.delete(k); },
    key: (i) => [...mem.keys()][i] ?? null, get length() { return mem.size; }, clear: () => mem.clear() };
  Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fake });
  const src = await (await fetch('https://pokerbearkr.github.io/maple-mvp/index.html?v=' + Date.now(), { cache: 'no-store' })).text();
  const tail = 'setInterval(() => { refresh(); recordVisit(); }, 5 * 60 * 1000);\n})();\n</script>';   // 사이트 끝부분(12-15에 앞쪽 줄이 바뀌어서 마지막 줄만)
  if (!src.includes(tail)) return 'tail not found';
  const h = src.replace(tail, 'window.__E = (s) => eval(s);\n})();\n</script>');
  document.open(); document.write(h); document.close();
  return 'ok ' + h.length;
})()
