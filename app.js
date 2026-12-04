/* مرتّبي: حاسبة صافي المرتب في مصر 2026. كل الحسابات محلية. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const DEF = { gross: 20000, allow: 0, ins: true, targetNet: 25000, gA: 18000, gB: 24000,
    rate: 11, min: 2700, max: 16700, exempt: 20000, mart: 0.05, fx: 53.9 };
  const state = { ...DEF };

  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const fmt2 = (n) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const num = (id, d = 0) => { const v = parseFloat($(id).value); return Number.isFinite(v) && v >= 0 ? v : d; };

  /* ---------- tax (Law 7/2024, article 8) ---------- */
  const INF = Infinity;
  function bracketsFor(x) {
    if (x <= 600000) return [[40000, 0], [55000, .10], [70000, .15], [200000, .20], [400000, .225], [INF, .25]];
    if (x <= 700000) return [[55000, .10], [70000, .15], [200000, .20], [400000, .225], [INF, .25]];
    if (x <= 800000) return [[70000, .15], [200000, .20], [400000, .225], [INF, .25]];
    if (x <= 900000) return [[200000, .20], [400000, .225], [INF, .25]];
    if (x <= 1200000) return [[400000, .225], [INF, .25]];
    return [[1200000, .25], [INF, .275]];
  }
  function taxBands(annualTaxable) {
    const x = Math.floor(annualTaxable / 10) * 10; // rounded down to nearest 10
    let prev = 0, total = 0; const rows = [];
    for (const [upTo, rate] of bracketsFor(x)) {
      if (x <= prev) break;
      const slice = Math.min(x, upTo) - prev;
      const amt = slice * rate;
      rows.push({ from: prev, to: Math.min(x, upTo), rate, slice, amt });
      total += amt; prev = upTo;
    }
    return { taxable: x, total, rows };
  }

  /* ---------- salary ---------- */
  function calc(gross, allow, insured, s) {
    const insurableRaw = Math.max(gross - allow, 0);
    const insurable = insured && gross > 0 ? Math.min(Math.max(insurableRaw, s.min), s.max) : 0;
    const ins = insurable * s.rate / 100;
    const empIns = insurable * 0.1875;
    const mart = gross * s.mart / 100;
    const annualTaxable = Math.max(0, gross * 12 - ins * 12 - s.exempt);
    const tb = taxBands(annualTaxable);
    const taxM = tb.total / 12;
    const net = gross - ins - mart - taxM;
    return { gross, insurable, ins, empIns, mart, taxM, net, tb, annualTaxable, empCost: gross + empIns };
  }
  function grossForNet(target, insured, s) {
    if (target <= 0) return 0;
    let lo = target, hi = 3000000;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (calc(mid, 0, insured, s).net < target) lo = mid; else hi = mid;
    }
    return hi;
  }
  const settings = () => ({ rate: num('sRate', DEF.rate), min: num('sMin', DEF.min), max: num('sMax', DEF.max),
    exempt: num('sExempt', DEF.exempt), mart: num('sMart', DEF.mart), fx: num('sFx', DEF.fx) || DEF.fx });

  /* ---------- render: net tab ---------- */
  function renderNet() {
    const s = settings();
    const r = calc(num('gross'), num('allow'), state.ins, s);
    $('fxChipVal').textContent = fmt2(s.fx);
    $('netMonth').textContent = fmt(r.net);
    $('netUsd').textContent = r.net > 0 ? `≈ ${fmt(r.net / s.fx)} دولار في الشهر` : '';
    $('netYear').textContent = fmt(r.net * 12);
    $('netPct').textContent = r.gross > 0 ? (r.net / r.gross * 100).toFixed(1) + '%' : '0%';
    $('empCost').textContent = fmt(r.empCost);
    const rows = [
      ['المرتب الإجمالي', r.gross, ''],
      ['تأمينات اجتماعية (حصتك)', -r.ins, 'minus'],
      ['صندوق الشهداء', -r.mart, 'minus'],
      ['ضريبة المرتبات (شهرية)', -r.taxM, 'minus'],
      ['صافي في إيدك', r.net, 'total'],
    ];
    $('deduct').innerHTML = rows.map(([l, v, c]) =>
      `<div class="${c}"><span>${l}</span><b>${v < 0 ? '−' : ''}${fmt2(Math.abs(v))}</b></div>`).join('');
    const maxAmt = Math.max(...r.tb.rows.map((x) => x.amt), 1);
    $('bands').innerHTML = r.tb.rows.map((b) => {
      const lbl = (b.rate * 100).toString().replace(/\.0+$/, '') + '%';
      return `<div class="band-row${b.rate >= .2 ? ' hot' : ''}"><span class="band-lbl">شريحة ${lbl}</span>` +
        `<span class="band-track"><span class="band-fill" style="width:${Math.max(b.amt / maxAmt * 100, b.amt > 0 ? 4 : 0)}%"></span></span>` +
        `<span class="band-val">${fmt(b.amt)}</span></div>`;
    }).join('');
    $('insNote').textContent = state.ins ? `على ${fmt(r.insurable)} ج.م` : 'غير مؤمَّن';
    $('taxNote').textContent = `الوعاء الضريبي السنوي ${fmt(r.tb.taxable)} ج.م = (الإجمالي − التأمينات) × 12 − الإعفاء الشخصي ${fmt(s.exempt)}. ` +
      (r.annualTaxable <= 40000 ? 'وعاءك داخل شريحة 0% فمفيش ضريبة.' : `الضريبة السنوية ${fmt(r.tb.total)} ج.م.`);
    $('howBody').innerHTML =
      `<p>1) أجر الاشتراك = الإجمالي − البدلات المستبعدة، بحد أدنى ${fmt(s.min)} وحد أقصى ${fmt(s.max)} ج.م. على مرتبك: <b>${fmt(r.insurable)}</b>.</p>` +
      `<p>2) تأمينات حصتك ${s.rate}% = ${fmt2(r.ins)} ج.م. وحصة الشركة 18.75% = ${fmt2(r.empIns)} ج.م فوق مرتبك.</p>` +
      `<p>3) صندوق الشهداء ${s.mart}% من الإجمالي = ${fmt2(r.mart)} ج.م.</p>` +
      `<p>4) الوعاء الضريبي السنوي = الإجمالي × 12 − التأمينات × 12 − ${fmt(s.exempt)}، ويتقرّب لأقرب 10 جنيه لتحت = ${fmt(r.tb.taxable)}.</p>` +
      `<table><tr><th>الشريحة</th><th>المبلغ فيها</th><th>النسبة</th><th>الضريبة</th></tr>` +
      r.tb.rows.map((b) => `<tr><td>${fmt(b.from)} – ${fmt(b.to)}</td><td>${fmt(b.slice)}</td><td>${(b.rate * 100).toFixed(1).replace(/\.0$/, '')}%</td><td>${fmt(b.amt)}</td></tr>`).join('') +
      `</table><p>الضريبة السنوية ${fmt(r.tb.total)} ÷ 12 = ${fmt2(r.taxM)} ج.م في الشهر.</p>` +
      `<p>فوق 600,000 ج.م وعاء سنوي بتتشال الشرائح الصغيرة تدريجياً حسب المادة 8، والحاسبة بتطبق ده.</p>`;
  }

  /* ---------- render: gross tab ---------- */
  function renderGross() {
    const s = settings();
    const t = num('targetNet');
    const g = grossForNet(t, state.ins, s);
    const r = calc(g, 0, state.ins, s);
    $('needGross').textContent = fmt(Math.ceil(g / 10) * 10);
    $('needUsd').textContent = g > 0 ? `≈ ${fmt(g / s.fx)} دولار في الشهر` : '';
    $('needNet').textContent = fmt(r.net);
    $('needTax').textContent = fmt(r.taxM);
    $('needIns').textContent = fmt(r.ins + r.mart);
    $('needYear').textContent = fmt(Math.ceil(g / 10) * 10 * 12);
  }

  /* ---------- render: compare ---------- */
  function renderCmp() {
    const s = settings();
    const A = calc(num('gA'), 0, state.ins, s), B = calc(num('gB'), 0, state.ins, s);
    $('nA').textContent = fmt(A.net);
    $('nAsub').textContent = A.gross ? `${(A.net / A.gross * 100).toFixed(1)}% من إجمالي ${fmt(A.gross)}` : '';
    $('nB').textContent = fmt(B.net);
    $('nBsub').textContent = B.gross ? `${(B.net / B.gross * 100).toFixed(1)}% من إجمالي ${fmt(B.gross)}` : '';
    const d = B.net - A.net, dg = B.gross - A.gross;
    $('nDiff').textContent = (d >= 0 ? '+' : '−') + fmt(Math.abs(d));
    $('nDiffSub').textContent = `${fmt(Math.abs(d) * 12)} ج.م في السنة`;
    const keep = dg !== 0 ? d / dg * 100 : 0;
    $('cmpVerdict').textContent = dg === 0 ? 'الإجماليين متساويين.' :
      `الزيادة في الإجمالي ${fmt(Math.abs(dg))} ج.م، اللي بيوصلك منها ${fmt(Math.abs(d))} ج.م بس، يعني ${keep.toFixed(0)}%.`;
    const flags = [];
    flags.push(`<li>الفرق السنوي في إيدك: ${fmt(Math.abs(d) * 12)} ج.م (≈ ${fmt(Math.abs(d) * 12 / s.fx)} دولار).</li>`);
    if (A.insurable >= s.max && B.insurable >= s.max) flags.push('<li>الاتنين فوق سقف التأمينات، فالتأمينات ثابتة والفرق كله بيتأثر بالضريبة بس.</li>');
    const mA = A.tb.rows.length ? A.tb.rows[A.tb.rows.length - 1].rate : 0, mB = B.tb.rows.length ? B.tb.rows[B.tb.rows.length - 1].rate : 0;
    flags.push(`<li>آخر شريحة ضريبة: ${(mA * 100).toFixed(1).replace(/\.0$/, '')}% في الحالي و${(mB * 100).toFixed(1).replace(/\.0$/, '')}% في العرض.</li>`);
    flags.push(`<li>تكلفة العرض على الشركة ${fmt(B.empCost)} ج.م في الشهر مقابل ${fmt(A.empCost)} حالياً.</li>`);
    flags.push('<li>قبل ما توافق، قارن كمان التأمين الطبي والبونص والإجازات، مش الرقم بس.</li>');
    $('cmpFlags').innerHTML = flags.join('');
  }

  const renderAll = () => { renderNet(); renderGross(); renderCmp(); };

  /* ---------- UI wiring ---------- */
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-selected', x === b); });
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('is-on', p.id === 'panel-' + b.dataset.tab));
  }));
  const setIns = (v) => {
    state.ins = v;
    document.querySelectorAll('#insSeg .seg-btn,#insSeg2 .seg-btn').forEach((x) => x.classList.toggle('is-on', (x.dataset.ins === 'yes') === v));
    renderAll();
  };
  document.querySelectorAll('#insSeg .seg-btn,#insSeg2 .seg-btn').forEach((b) => b.addEventListener('click', () => setIns(b.dataset.ins === 'yes')));
  ['gross', 'allow', 'targetNet', 'gA', 'gB', 'sRate', 'sMin', 'sMax', 'sExempt', 'sMart', 'sFx'].forEach((id) => $(id).addEventListener('input', renderAll));
  $('resetBtn').addEventListener('click', () => {
    const map = { gross: 'gross', allow: 'allow', targetNet: 'targetNet', gA: 'gA', gB: 'gB', sRate: 'rate', sMin: 'min', sMax: 'max', sExempt: 'exempt', sMart: 'mart', sFx: 'fx' };
    for (const [id, k] of Object.entries(map)) $(id).value = DEF[k];
    setIns(true);
    const t = $('toast'); t.textContent = 'رجعنا للأرقام الافتراضية'; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1600);
  });
  renderAll();
  window.__murattabi = { calc, grossForNet, taxBands };
})();

if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) { navigator.serviceWorker.register('sw.js').catch(function () {}); }
