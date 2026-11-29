/* 投資評価（回収期間・NPV・IRR・ROI） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const YEARS = 5;
  const PRESET = [
    { name: '案A', inv: 600, cf: [150, 150, 150, 150, 150] },
    { name: '案B', inv: 600, cf: [50, 100, 200, 300, 300] },
    { name: '案C', inv: 600, cf: [300, 200, 100, 50, 50] },
  ];

  APL.registerLab('invest', {
    mount(root) { build(root); },
    points: '<ul>' +
      '<li><b class="key">回収期間（PBP）</b>：投資額を、毎年のキャッシュインの累計で回収し終えるまでの年数。短いほど良い。計算は簡単だが、お金の時間的価値と、回収した後のキャッシュフローを考えない。</li>' +
      '<li>現在価値 ＝ n年後の金額 ÷（1 ＋ 割引率）ⁿ。将来のお金は、今の同じ金額より価値が低い。</li>' +
      '<li><b class="key">NPV（正味現在価値）</b>：将来のキャッシュフローの現在価値の合計 − 投資額。0より大きければ投資する価値がある。大きい案ほど良い。</li>' +
      '<li><b class="key">IRR（内部収益率）</b>：NPVがちょうど0になる割引率。資本コスト（期待する利回り）より高ければ投資する。</li>' +
      '<li><b class="key">ROI（投資利益率）</b>：投資で得た利益 ÷ 投資額。ここでは（キャッシュインの合計 − 投資額）÷ 投資額で計算する。</li>' +
      '<li>指標によって良い案が変わることがある。初めに多く回収する案は回収期間が短く、後で大きく回収する案は割引率が低いとNPVが大きくなりやすい。</li>' +
      '</ul>',
  });

  const npv = (p, r) => p.cf.reduce((sum, c, k) => sum + c / Math.pow(1 + r, k + 1), 0) - p.inv;
  function payback(p) {
    let acc = 0;
    for (let k = 0; k < p.cf.length; k++) {
      if (acc + p.cf[k] >= p.inv) return p.cf[k] ? k + (p.inv - acc) / p.cf[k] : k;
      acc += p.cf[k];
    }
    return null;
  }
  function irr(p) {
    let lo = -0.99, hi = 10;
    const f = (r) => npv(p, r);
    if (f(lo) * f(hi) > 0) return null;
    for (let i = 0; i < 100; i++) {
      const mid = (lo + hi) / 2;
      if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid;
    }
    return (lo + hi) / 2;
  }
  const yen = (v) => { const r = APL.round(v, 1); return (r < 0 ? '−' : '') + Math.abs(r).toLocaleString('ja-JP') + '万円'; };
  function pbText(p, pb) {
    if (pb == null) return '5年間では投資額を回収できません。';
    if (pb === 0) return '投資額が0なので、回収期間は0年です。';
    const k = Math.ceil(pb - 1e-9) - 1;
    const before = p.cf.slice(0, k).reduce((a, b) => a + b, 0);
    return '回収期間：' + (k ? k + '年目の終わりまでの累計は ' + yen(before) + '。' : '') + '残り ' + yen(p.inv - before) + ' を ' + (k + 1) + '年目の ' + yen(p.cf[k]) + ' で回収するので、' + k + ' ＋ ' + APL.round(p.inv - before, 1) + ' ÷ ' + p.cf[k] + ' ＝ ' + APL.round(pb, 2) + '年。';
  }

  function build(root) {
    const st = { r: 0.05, sel: 0, ps: PRESET.map((p) => ({ name: p.name, inv: p.inv, cf: p.cf.slice() })) };
    const grid = h('div', { class: 'tbl-wrap' });
    const res = h('div');
    const fig = h('div', { class: 'canvas', style: { maxWidth: '820px' } });
    const detail = h('div');
    root.appendChild(h('p', { class: 'small muted' }, '3つの案は、どれも初めに600万円を投資し、5年間でキャッシュイン（売上の増加や費用の削減）を得ます。数字は書き換えられます。'));
    root.appendChild(grid);
    root.appendChild(h('div', { class: 'toolbar' },
      APL.slider({ label: '割引率', min: 0, max: 0.2, step: 0.005, value: st.r, fmt: (v) => APL.round(v * 100, 1) + '%', onInput: (v) => { st.r = v; draw(); } }),
      h('button', { class: 'btn small', type: 'button', onclick: () => { st.ps = PRESET.map((p) => ({ name: p.name, inv: p.inv, cf: p.cf.slice() })); inputs(); draw(); } }, '最初の数字に戻す')));
    root.appendChild(res);
    root.appendChild(h('h3', { style: { marginTop: '18px' } }, '累計のキャッシュフロー（割り引かない）'));
    root.appendChild(fig);
    root.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } }, PRESET.map((p, k) => h('span', null, h('i', { style: { background: APL.C[k] } }), p.name)),
      h('span', null, '0を上に横切った所が回収した時点')));
    root.appendChild(detail);

    function inputs() {
      const cell = (k, get, set) => {
        const inp = h('input', { type: 'number', value: get(), step: 10, min: 0, 'aria-label': st.ps[k].name, style: { width: '5.2em' } });
        inp.addEventListener('input', () => { const v = Number(inp.value); if (!Number.isNaN(v) && v >= 0) { set(v); draw(); } });
        return inp;
      };
      APL.clear(grid).appendChild(h('table', { class: 't compact inv-grid' },
        h('thead', h('tr', h('th', '案'), h('th', '投資額'), Array.from({ length: YEARS }, (_, y) => h('th', (y + 1) + '年目')))),
        h('tbody', st.ps.map((p, k) => h('tr', null, h('th', null, h('i', { class: 'sw', style: { background: APL.C[k] } }), p.name),
          h('td', cell(k, () => p.inv, (v) => { p.inv = v; })),
          p.cf.map((c, y) => h('td', cell(k, () => p.cf[y], (v) => { p.cf[y] = v; }))))))));
    }

    function draw() {
      const rows = st.ps.map((p) => ({ p, pb: payback(p), npv: npv(p, st.r), irr: irr(p), roi: p.inv ? (p.cf.reduce((a, b) => a + b, 0) - p.inv) / p.inv : null }));
      const best = (key, min) => {
        const vals = rows.map((r) => r[key]).filter((v) => v != null);
        if (!vals.length) return null;
        return min ? Math.min(...vals) : Math.max(...vals);
      };
      const bPb = best('pb', true), bNpv = best('npv'), bIrr = best('irr'), bRoi = best('roi');
      const mark = (v, b, txt) => (v != null && b != null && Math.abs(v - b) < 1e-9 ? '<b class="best">' + txt + '</b>' : txt);
      APL.clear(res).appendChild(h('div', { class: 'tbl-wrap' }, APL.table(['案', '回収期間', 'NPV（割引率 ' + APL.round(st.r * 100, 1) + '%）', 'IRR', 'ROI'], rows.map((r, k) => ({
        cells: [
          h('button', { class: 'btn small' + (k === st.sel ? ' primary' : ''), type: 'button', onclick: () => { st.sel = k; draw(); } }, r.p.name),
          mark(r.pb, bPb, r.pb == null ? '回収できない' : APL.round(r.pb, 2) + '年'),
          mark(r.npv, bNpv, '<span style="color:' + (r.npv >= 0 ? 'var(--ok)' : 'var(--ng)') + '">' + yen(r.npv) + '</span>'),
          mark(r.irr, bIrr, r.irr == null ? '—' : APL.round(r.irr * 100, 1) + '%'),
          mark(r.roi, bRoi, r.roi == null ? '—' : APL.round(r.roi * 100, 1) + '%'),
        ],
      })))));
      res.appendChild(h('p', { class: 'small muted' }, '太字は各指標で最も良い案。NPVが正なら投資する価値があり、IRRが割引率（資本コスト）より高いことと同じ意味です。案の名前を押すと、下に計算の内訳が出ます。'));

      // グラフ
      const maxY = Math.max(100, ...st.ps.map((p) => p.cf.reduce((a, b) => a + b, 0) - p.inv));
      const minY = Math.min(-100, ...st.ps.map((p) => -p.inv));
      const svg = s('svg', { viewBox: '0 0 640 312', role: 'img', 'aria-label': '累計キャッシュフローのグラフ' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 70, y: 30, w: 540, h: 236, xmin: 0, xmax: YEARS, ymin: minY, ymax: maxY, xticks: [0, 1, 2, 3, 4, 5], fx: (v) => v + '年', xlabel: '経過年数', ylabel: '累計（万円）' });
      g.appendChild(s('line', { x1: A.sx(0), x2: A.sx(YEARS), y1: A.sy(0), y2: A.sy(0), stroke: 'var(--ink)', 'stroke-width': 1.5 }));
      st.ps.forEach((p, k) => {
        let acc = -p.inv;
        const pts = [[A.sx(0), A.sy(acc)]];
        p.cf.forEach((c, y) => { acc += c; pts.push([A.sx(y + 1), A.sy(acc)]); });
        g.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: APL.C[k], 'stroke-width': k === st.sel ? 3.2 : 2 }));
        pts.forEach((pt) => g.appendChild(s('circle', { cx: pt[0], cy: pt[1], r: 4, fill: APL.C[k], stroke: '#fff', 'stroke-width': 1.5 })));
        const pb = payback(p);
        if (pb != null) {
          g.appendChild(s('circle', { cx: A.sx(pb), cy: A.sy(0), r: 6, fill: '#fff', stroke: APL.C[k], 'stroke-width': 2.5 }));
          g.appendChild(s('text', { x: A.sx(pb), y: A.sy(0) + 20 + k * 14, 'text-anchor': 'middle', class: 'svg-text sub' }, p.name + ' ' + APL.round(pb, 2) + '年'));
        }
      });
      APL.clear(fig).appendChild(svg);

      // 内訳
      const p = st.ps[st.sel];
      let acc = -p.inv, pv = -p.inv;
      const lines = [['0（今）', yen(-p.inv), yen(acc), '1', yen(-p.inv), yen(pv)]];
      p.cf.forEach((c, y) => {
        const f = 1 / Math.pow(1 + st.r, y + 1);
        acc += c; pv += c * f;
        lines.push([(y + 1) + '年目', yen(c), '<span style="color:' + (acc >= 0 ? 'var(--ok)' : 'var(--ng)') + '">' + yen(acc) + '</span>', APL.round(f, 4), yen(c * f), yen(pv)]);
      });
      const pb = payback(p);
      APL.clear(detail).append(
        h('h3', { style: { marginTop: '18px' } }, p.name + 'の計算'),
        h('div', { class: 'tbl-wrap' }, APL.table(['年', 'キャッシュフロー', '累計', '割引係数 1÷(1＋r)ⁿ', '現在価値', '現在価値の累計'], lines, { cls: 'compact' })),
        h('p', { class: 'small' }, pbText(p, pb)),
        h('p', { class: 'small' }, 'NPV ＝ 現在価値の合計 − 投資額 ＝ ' + yen(pv) + (pv >= 0 ? '（正なので投資する価値がある）' : '（負なので、この割引率では投資する価値がない）')));
    }
    inputs();
    draw();
  }
})();
