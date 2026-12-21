window.__sim = (() => {
  const E = (s) => window.__E(s);
  const md = (a) => { a = a.slice().sort((x, y) => x - y); const h = a.length >> 1; return a.length ? (a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2) : NaN; };
  const hash = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; };
  const CUT = '2026-12-04T07:12:00Z';   // 지난 수정 반영 시각
  const S = { rows: null };
  async function ensureFG() {
    const FG = E('FG'); if (FG.data.black && FG.data.addi) return true;
    const rows = await E('api').select('toy_data', 'select=key,data&key=in.(addi,black)'); for (const r of rows || []) FG.data[r.key] = r.data;
    return !!FG.data.black;
  }
  async function rows() {
    if (S.rows) return S.rows;
    const api = E('api'), since = new Date(Date.now() - 60 * 864e5).toISOString(), out = [];
    for (let off = 0; off < 60000; off += 1000) {
      let r; for (let t = 0; ; t++) { try { r = await api.select('equip_trades', `select=trade_key,name,price,star,pot_grade,pot,add_grade,add,st,traded_at,collected_at&world_group=eq.1&collected_at=gte.${since}&order=trade_key&offset=${off}&limit=1000`); break; } catch (e) { if (t >= 4) throw e; await new Promise((ok) => setTimeout(ok, 3000 * (t + 1))); } }   // DB가 가끔 시간 초과
      out.push(...(r || [])); if (!r || r.length < 1000) break;
    }
    return S.rows = out;
  }
  async function build(tr) {
    const CAL = E('CAL'), ui = E('ui');
    ui.group = '1';
    let clean = tr; try { clean = E('tradeClean')(tr); } catch (e) { /* 지금 사이트엔 없음 */ }
    CAL.rows = clean; CAL.rowsKey = ui.group; CAL.key = null; CAL.data = null;
    localStorage.removeItem('mvp.mkCal');
    E('MK').cache.clear();
    return await E('calBuild')();
  }
  const dk = (pot) => { let d = 0, m = 0; for (const l of pot || []) { if (/^아이템 드롭률 \+\d+%$/.test(l)) d++; else if (/^메소 획득량 \+\d+%$/.test(l)) m++; } return d || m ? 'D'.repeat(d) + 'M'.repeat(m) : ''; };
  function evaluate(te) {
    const calTradeX = E('calTradeX'), mkEst = E('mkEst'), calGroup = E('calGroup'), calCs = E('calCs'), fgJob = E('fgJob'), NT = E('CAL_NOTRADE');
    const out = [];
    for (const r of te) {
      if (NT.test(r.name)) continue;
      const x = calTradeX(r); if (!x) continue;
      const e = mkEst(x); if (!e || e.noTrade || !(e.est > 0)) continue;
      const p = Number(r.price); if (!(p > 0)) continue;
      const cs = calCs(x);
      out.push({ r, x, n: r.name, g: calGroup(x), pg: r.pot_grade || 0, p, est: e.est, lr: Math.log(p / e.est), once: r.st ? r.st.once : null, star: r.star || 0,
        main: cs ? (cs.mains && cs.mains.length === 1 ? cs.mains[0] : cs.mains ? 'MULTI' : cs.main) : null, job: fgJob(r.name) || '', dc: dk(r.pot) });
    }
    return out;
  }
  function sum(recs, keyFn, min = 1, estKey = 'est') {
    const by = {};
    for (const o of recs) { const k = keyFn(o); if (k == null) continue; (by[k] = by[k] || []).push(o); }
    const out = {};
    for (const [k, a] of Object.entries(by).sort()) {
      if (a.length < min) continue;
      const P = a.reduce((t, o) => t + o.p, 0), AE = a.reduce((t, o) => t + Math.abs(o.p - o[estKey]), 0);
      out[k] = { n: a.length, w30: +(a.filter((o) => Math.abs(o.p / o[estKey] - 1) <= 0.3).length / a.length * 100).toFixed(1),
        w50: +(a.filter((o) => Math.abs(o.p / o[estKey] - 1) <= 0.5).length / a.length * 100).toFixed(1),
        bias: +md(a.map((o) => Math.log(o.p / o[estKey]))).toFixed(3), wape: +(AE / P * 100).toFixed(1),
        pMed: +(md(a.map((o) => o.p)) / 1e8).toFixed(2), eMed: +(md(a.map((o) => o[estKey])) / 1e8).toFixed(2) };
    }
    return out;
  }
  const starB = (s) => !s ? '0' : s < 17 ? '1-16' : s < 22 ? '17-21' : '22+';
  const priceB = (p) => p < 1e8 ? 'a <1억' : p < 1e9 ? 'b 1~10억' : p < 1e10 ? 'c 10~100억' : 'd 100억+';
  function report(R) {
    const names = sum(R, (o) => o.n, 15);
    const worst = Object.entries(names).sort((a, b) => Math.abs(b[1].bias) - Math.abs(a[1].bias)).slice(0, 15);
    const worstVal = Object.entries(names).map(([k, v]) => [k, v, R.filter((o) => o.n === k).reduce((t, o) => t + Math.abs(o.p - o.est), 0)]).sort((a, b) => b[2] - a[2]).slice(0, 12).map(([k, v, ae]) => [k, v, Math.round(ae / 1e8)]);
    return { heart: sum(R.filter((o) => /언더컨트롤/.test(o.n)), (o) => o.star >= 17 ? 'heart17+' : 'heart<17'), all: sum(R, () => 'all'), grp: sum(R, (o) => o.g), star: sum(R, (o) => starB(o.star)), price: sum(R, (o) => priceB(o.p)), priceE: sum(R, (o) => priceB(o.est)),
      drop: sum(R.filter((o) => o.dc), (o) => o.dc, 3), once: sum(R, (o) => o.once == null ? null : starB(o.star) + '|' + o.once, 5),
      stat: sum(R.filter((o) => !o.job && o.g !== '드메' && o.main), (o) => o.g + '|' + o.main, 15), worstBias: worst, worstValue: worstVal };
  }
  // 경매장 칸 방식(간이): 같은 이름 · 잠재/에디 등급 · 메인 잠재 ±20%(드메는 조합 같음) · 스타포스 ±1 → 최근 9건 중앙값 (실제 사이트는 스타포스 대신 '데미지 차이'로 고름)
  function auctionSim(train, test) {
    const potGoal = E('potGoal'), famOf = E('famOf'), numOf = E('numOf'), calCs = E('calCs'), tradePrem = E('tradePrem'), calTradeX = E('calTradeX');
    const byName = new Map();
    for (const r of train) { if (!byName.has(r.name)) byName.set(r.name, []); byName.get(r.name).push(r); }
    for (const a of byName.values()) a.sort((x, y) => String(y.traded_at).localeCompare(String(x.traded_at)));
    const out = [];
    for (const o of test) {
      const pool = byName.get(o.n); if (!pool) { out.push({ ...o, an: 0 }); continue; }
      const x = o.x, cs = calCs(x), gP = potGoal(x.pot || [], cs), myD = gP && gP.drop ? dk(x.pot) : '';
      const myP = o.pg, myA = o.r.add_grade || 0;
      const scP = (lines) => gP ? (lines || []).reduce((t, l) => t + (gP.w[famOf(l)] || 0) * numOf(l), 0) : 0;
      const near = [];
      for (const r of pool) {
        if ((myP <= 2 ? (r.pot_grade || 0) <= 2 : r.pot_grade === myP) && (myA <= 2 ? (r.add_grade || 0) <= 2 : r.add_grade === myA)
          && (!gP || (myD ? dk(r.pot) === myD : Math.abs(scP(r.pot) - gP.sum) <= gP.sum * 0.2 + 1e-9)) && Math.abs((r.star || 0) - o.star) <= 1) near.push(r);
        if (near.length >= 9) break;
      }
      if (!near.length) { out.push({ ...o, an: 0 }); continue; }
      const ps = near.map((r) => Number(r.price) / tradePrem(r)).sort((a, b) => a - b), h = ps.length >> 1;
      const med = ps.length % 2 ? ps[h] : (ps[h - 1] + ps[h]) / 2;
      out.push({ ...o, an: near.length, auc: med * tradePrem(o.r) });
    }
    return out;
  }
  async function all() {
    if (!(await ensureFG())) return { err: 'no FG' };
    const all = await rows(), res = { rows: all.length, names: new Set(all.map((r) => r.name)).size };
    // A. 반씩 나눠 검증 (지금 쌓인 거래 전부)
    const A = [], B = [];
    for (const r of all) (hash(r.trade_key) & 1 ? A : B).push(r);
    let RA = [];
    for (const [tr, te] of [[A, B], [B, A]]) { if (!(await build(tr))) return { err: 'build failed' }; RA.push(...evaluate(te)); }
    res.half = report(RA);
    // B. 앞으로 맞히기: 12-04 수정 때까지 모인 거래로만 계산 → 그 뒤에 팔린 거래를 맞혀 봄
    const tr = all.filter((r) => r.collected_at < CUT), te = all.filter((r) => r.traded_at >= CUT && r.collected_at >= CUT);
    if (!(await build(tr))) return { err: 'build failed (fwd)' };
    const RF = evaluate(te);
    res.fwd = { train: tr.length, test: te.length, ...report(RF) };
    const trN = new Set(tr.map((r) => r.name)); res.fwdNewNames = sum(RF.filter((o) => !trN.has(o.n)), () => 'new names');
    const AU = auctionSim(tr, RF), cov = AU.filter((o) => o.an > 0), cov3 = AU.filter((o) => o.an >= 3);
    res.auction = { test: AU.length, covered: cov.length, covered3: cov3.length,
      est_on_covered: sum(cov, () => 'est'), auc_on_covered: sum(cov, () => 'auc', 1, 'auc'),
      est_on_covered3: sum(cov3, () => 'est'), auc_on_covered3: sum(cov3, () => 'auc', 1, 'auc'),
      auc_by_price: sum(cov3, (o) => priceB(o.est), 1, 'auc'), est_by_price: sum(cov3, (o) => priceB(o.est)) };
    res.fwdOld = report(RF.filter((o) => trN.has(o.n)));
    res.blend = {};
    for (const k of [1, 3, 6, 12]) {   // 경매장 n건이면 경매장 n/(n+k), 추정 k/(n+k)
      const B = cov.map((o) => ({ ...o, bl: (o.an * o.auc + k * o.est) / (o.an + k) }));
      res.blend['k' + k] = { all: sum(B, () => 'all', 1, 'bl'), byPrice: sum(B, (o) => priceB(o.est), 1, 'bl') };
    }
    res.blend.auc = { all: sum(cov, () => 'all', 1, 'auc'), byPrice: sum(cov, (o) => priceB(o.est), 1, 'auc') };
    res.blend.est = { all: sum(cov, () => 'all'), byPrice: sum(cov, (o) => priceB(o.est)) };
    res.blendN = {};
    for (const nb of [[1, 2], [3, 5], [6, 9]]) { const C = cov.filter((o) => o.an >= nb[0] && o.an <= nb[1] && o.est >= 1e9); res.blendN[nb.join('-')] = { auc: sum(C, () => 'x', 1, 'auc').x, est: sum(C, () => 'x').x }; }
    // C. 전체로 다시 계산한 보정값 (12-04 값과 비교용)
    if (!(await build(all))) return { err: 'build failed (all)' };
    const d = E('CAL').data;
    res.cal = { prem: d.prem, stat: d.stat, drop: Object.fromEntries(Object.entries(d.drop.tab).map(([k, v]) => [k, [Math.round(v / 1e6) / 100, d.drop.n[k]]])), adjN: Object.keys(d.adj).length,
      adj: Object.fromEntries(Object.entries(d.adj).sort((a, b) => Math.abs(Math.log(b[1])) - Math.abs(Math.log(a[1]))).slice(0, 15)) };
    return res;
  }
  // 설정 여러 개 비교: window.__CALCFG를 바꿔 가며 반 나눠 검증 + 앞으로 맞히기 + 경매장 섞기
  async function variants(cfgs) {
    if (!(await ensureFG())) return { err: 'no FG' };
    const all = await rows(), A = [], B = [];
    for (const r of all) (hash(r.trade_key) & 1 ? A : B).push(r);
    const tr = all.filter((r) => r.collected_at < CUT), te = all.filter((r) => r.traded_at >= CUT && r.collected_at >= CUT);
    const pick = (o) => o && { n: o.n, w30: o.w30, w50: o.w50, wape: o.wape, bias: o.bias };
    const slim = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, pick(v)]));
    const out = {};
    for (const [name, cfg] of Object.entries(cfgs)) {
      window.__CALCFG = cfg;
      const RA = [];
      for (const [t1, t2] of [[A, B], [B, A]]) { if (!(await build(t1))) return { err: 'build ' + name }; RA.push(...evaluate(t2)); }
      if (!(await build(tr))) return { err: 'build fwd ' + name };
      const RF = evaluate(te), AU = auctionSim(tr, RF).filter((o) => o.an > 0), k = cfg.blendK || 4;
      const BL = AU.map((o) => ({ ...o, bl: (o.an * o.auc + k * o.est) / (o.an + k) }));
      out[name] = { half: pick(sum(RA, () => 'a').a), halfG: slim(sum(RA, (o) => o.g)), halfP: slim(sum(RA, (o) => priceB(o.est))),
        fwd: pick(sum(RF, () => 'a').a), fwdG: slim(sum(RF, (o) => o.g)), fwdP: slim(sum(RF, (o) => priceB(o.est))),
        blend: pick(sum(BL, () => 'a', 1, 'bl').a), blendP: slim(sum(BL, (o) => priceB(o.est), 1, 'bl')), estCov: pick(sum(AU, () => 'a').a), aucCov: pick(sum(AU, () => 'a', 1, 'auc').a) };
    }
    window.__CALCFG = null;
    return { rows: all.length, out };
  }
  async function chars(names) {
    if (!(await ensureFG())) return { err: 'no FG' };
    if (!(await build(await rows()))) return { err: 'build' };
    const out = {}, charFetch = E('charFetch'), charView = E('charView'), mkLoad = E('mkLoad'), vsWorth = E('vsWorth'), mkMatch = E('mkMatch'), mkEst = E('mkEst'), withExtra = E('withExtra');
    let iw = null; try { iw = E('itemWorth'); } catch (e) { iw = null; }
    for (const n of names) {
      try {
        const C = charView(await charFetch(n));
        await mkLoad(C.items.map((x) => x.name));
        const w = vsWorth(C);
        out[n] = { t: w && Math.round(w.t / 1e8), a: w && w.a, b: w && w.b, items: C.items.filter((x) => x.slot !== '예비 특수 반지').map((x) => {
          const m = mkMatch(x, withExtra(C, x)), e = mkEst(x), v = E('nxValue')(x, C), raw = v ? E('rawCost')(x, v) : null, r = iw ? iw(m, e, raw, x) : null;
          const fin = r ? r.w : m && m.med ? m.med : e ? e.est : 0;
          const q = (v) => Math.round((v || 0) / 1e7) / 10;
          return [x.slot, x.name, x.star, r ? r.src : null, e ? !!e.noTrade : null, v ? [q(v.sf), q(v.pot), q(v.add), q(v.fl)] : null, m && m.med ? m.n : 0, m && m.med ? q(m.med) : null, e ? q(e.est) : null, q(fin), e ? [q(e.nj), q(e.sf), q(e.potM), e.adj, e.statF] : null, m && m.list ? m.list.map((t) => [q(t.p), t.star, (t.pot || []).join('/'), t.addG || t.ag]).slice(0, 9) : null, q(raw), e && e.noTrade ? 1 : 0, r ? r.src : null, v ? [q(v.sf), q(v.pot), q(v.add), q(v.fl)] : null, e && e.noTrade ? [q(e.sf), q(e.potM), q(e.alt)] : null];
        }) };
      } catch (e) { out[n] = { err: String(e && e.message || e) }; }
    }
    return out;
  }
  // 실제 경매장 칸(mkMatch, 데미지 차이로 고름)으로 앞으로 맞히기: 12-04까지 거래만 MK에 넣고, 그 뒤 팔린 10억↑ 템을 주스탯이 맞는 랭킹 캐릭터에 끼워 봄
  async function realMatch(names, maxN = 700, budgetMs = 9 * 60e3) {
    if (!(await ensureFG())) return { err: 'no FG' };
    const all = await rows(), tr = all.filter((r) => r.collected_at < CUT), te = all.filter((r) => r.traded_at >= CUT && r.collected_at >= CUT);
    const chars = []; for (const n of names) { try { chars.push(E('charView')(await E('charFetch')(n))); } catch (e) { /* 건너뜀 */ } }
    if (!(await build(tr))) return { err: 'build' };
    const MK = E('MK'), ui = E('ui'), mkMatch = E('mkMatch'), clsStats = E('clsStats'), calCs = E('calCs');
    MK.g = ui.group; MK.data.clear(); MK.cache.clear();
    const byName = new Map(); for (const r of tr) { if (!byName.has(r.name)) byName.set(r.name, []); byName.get(r.name).push(r); }
    for (const [n, a] of byName) MK.data.set(n, a);
    const RF = evaluate(te).filter((o) => o.est >= 1e9).sort((a, b) => hash(a.r.trade_key) - hash(b.r.trade_key));
    const out = [], t0 = Date.now(); let tried = 0;
    for (const o of RF) {
      if (out.length >= maxN || Date.now() - t0 > budgetMs) break;
      if (!MK.data.has(o.n)) MK.data.set(o.n, []);
      const cs = calCs(o.x); if (!cs || (cs.mains && cs.mains.length !== 1)) continue;
      const mn = cs.mains ? cs.mains[0] : cs.main;
      const C = chars.find((c) => { const k = clsStats(c.cls, c.stat); return k && k.main === mn && !k.kind; }); if (!C) continue;
      tried++;
      const C2 = { ...C, items: C.items.map((y) => y.slot === o.x.slot ? o.x : y), viewPreset: 'eval' };   // 그 거래 템을 낀 캐릭터로 (사이트에선 내 템이 끼워져 있으니까)
      if (!C2.items.includes(o.x)) continue;
      let m = null; try { m = mkMatch(o.x, C2); } catch (e) { m = null; }
      out.push({ ...o, an: m && m.med ? m.n : 0, auc: m && m.med ? m.med * (o.x.once === 0 && o.x.star > 0 ? (E('CAL').data.prem[E('calStarB')(o.x.star)] || 1) : 1) : null });
    }
    const cov = out.filter((o) => o.an > 0), res = { chars: chars.map((c) => c.name + ':' + c.cls), cand: RF.length, tried, done: out.length, covered: cov.length, sec: (Date.now() - t0) / 1000 };
    const pick = (o) => o && { n: o.n, w30: o.w30, w50: o.w50, wape: o.wape, bias: o.bias };
    res.est = pick(sum(cov, () => 'a').a); res.auc = pick(sum(cov, () => 'a', 1, 'auc').a);
    res.estG = sum(cov, (o) => o.g); res.aucG = sum(cov, (o) => o.g, 1, 'auc');
    res.estP = sum(cov, (o) => priceB(o.est)); res.aucP = sum(cov, (o) => priceB(o.est), 1, 'auc');
    res.byN = {}; for (const nb of [[1, 2], [3, 5], [6, 9]]) { const C = cov.filter((o) => o.an >= nb[0] && o.an <= nb[1]); res.byN[nb.join('-')] = { auc: pick(sum(C, () => 'a', 1, 'auc').a), est: pick(sum(C, () => 'a').a) }; }
    res.blend = {};
    for (const k of [0.5, 1, 2, 4, 8]) {
      const B = cov.map((o) => ({ ...o, bl: (o.an * o.auc + k * o.est) / (o.an + k) }));
      res.blend['k' + k] = { all: pick(sum(B, () => 'a', 1, 'bl').a), g: Object.fromEntries(Object.entries(sum(B, (o) => o.g, 1, 'bl')).map(([g, v]) => [g, pick(v)])), p: Object.fromEntries(Object.entries(sum(B, (o) => priceB(o.est), 1, 'bl')).map(([g, v]) => [g, pick(v)])) };
    }
    return res;
  }
  return { all, variants, chars, realMatch, S };
})();
'sim ready'
