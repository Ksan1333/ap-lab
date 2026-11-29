/* 損益分岐点と財務指標 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('breakeven', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'bep', label: '損益分岐点', render: bepTab },
        { id: 'fin', label: '財務指標', render: finTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">損益分岐点売上高</b> = 固定費 ÷ (1 − 変動費率)。変動費率 = 変動費 ÷ 売上高。1 − 変動費率 を<b class="key">限界利益率</b>という。</li>' +
      '<li>利益 = 売上高 × 限界利益率 − 固定費。目標利益を出す売上高 = (固定費 + 目標利益) ÷ 限界利益率。</li>' +
      '<li>安全余裕率 = (売上高 − 損益分岐点売上高) ÷ 売上高。高いほど赤字になりにくい。</li>' +
      '<li><b class="key">ROE</b>（自己資本利益率）= 当期純利益 ÷ 自己資本。<b class="key">ROA</b>（総資産利益率）= 利益 ÷ 総資産。</li>' +
      '<li><b class="key">流動比率</b> = 流動資産 ÷ 流動負債（短期の支払能力。高いほど安全）。自己資本比率 = 自己資本 ÷ 総資本（総資産）。</li>' +
      '<li>損益計算書の利益の順：売上総利益 → <b class="key">営業利益</b>（本業のもうけ）→ 経常利益 → 税引前当期純利益 → 当期純利益。</li>' +
      '</ul>',
  });

  function bepTab(el) {
    const st = { sales: 1200, fixed: 400, v: 0.6, target: 100 };
    const fig = h('div', { class: 'canvas' });
    const out = h('div');
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'panel stack' },
        APL.slider({ label: '売上高', min: 0, max: 2000, step: 10, value: st.sales, fmt: (v) => v + '万円', onInput: (v) => { st.sales = v; draw(); } }),
        APL.slider({ label: '固定費', min: 0, max: 900, step: 10, value: st.fixed, fmt: (v) => v + '万円', onInput: (v) => { st.fixed = v; draw(); } }),
        APL.slider({ label: '変動費率', min: 0.1, max: 0.95, step: 0.01, value: st.v, fmt: (v) => APL.round(v * 100, 0) + '%', onInput: (v) => { st.v = v; draw(); } }),
        APL.slider({ label: '目標利益', min: 0, max: 600, step: 10, value: st.target, fmt: (v) => v + '万円', onInput: (v) => { st.target = v; draw(); } })),
      out));
    el.appendChild(h('div', { style: { marginTop: '12px' } }, fig));
    el.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } },
      h('span', null, h('i', { style: { background: APL.C[0] } }), '売上高'),
      h('span', null, h('i', { style: { background: APL.C[1] } }), '総費用（固定費＋変動費）'),
      h('span', null, h('i', { style: { background: '#9a9a9a' } }), '固定費')));
    function draw() {
      const mr = 1 - st.v;
      const bep = st.fixed / mr;
      const profit = st.sales * mr - st.fixed;
      const need = (st.fixed + st.target) / mr;
      APL.clear(out).appendChild(h('div', { class: 'panel' },
        APL.table(['項目', '計算', '値'], [
          ['変動費', '売上高 × 変動費率', APL.round(st.sales * st.v, 1) + '万円'],
          ['限界利益率', '1 − 変動費率', APL.round(mr, 3)],
          ['<b>損益分岐点売上高</b>', '固定費 ÷ 限界利益率', '<b class="bigval">' + APL.round(bep, 1) + '万円</b>'],
          ['利益', '売上高 × 限界利益率 − 固定費', '<b style="color:' + (profit >= 0 ? 'var(--ok)' : 'var(--ng)') + '">' + APL.round(profit, 1) + '万円</b>'],
          ['安全余裕率', '(売上高 − 損益分岐点) ÷ 売上高', st.sales ? APL.round(((st.sales - bep) / st.sales) * 100, 1) + '%' : '—'],
          ['目標利益の売上高', '(固定費 + 目標利益) ÷ 限界利益率', APL.round(need, 1) + '万円'],
        ])));
      const xmax = 2000, ymax = 2000;
      const svg = s('svg', { viewBox: '0 0 640 330', role: 'img', 'aria-label': '損益分岐図表' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 60, y: 16, w: 540, h: 270, xmin: 0, xmax, ymin: 0, ymax, xlabel: '売上高（万円）', ylabel: '金額（万円）' });
      if (st.sales > 0) {
        const x = A.sx(st.sales);
        g.appendChild(s('path', { d: `M${x} ${A.sy(st.sales)} L${x} ${A.sy(st.fixed + st.v * st.sales)}`, stroke: profit >= 0 ? 'var(--ok)' : 'var(--ng)', 'stroke-width': 6, opacity: 0.35 }));
        g.appendChild(s('text', { x: x + 8, y: (A.sy(st.sales) + A.sy(st.fixed + st.v * st.sales)) / 2 + 4, class: 'svg-text b', style: 'fill:' + (profit >= 0 ? 'var(--ok)' : 'var(--ng)') }, profit >= 0 ? '利益' : '損失'));
      }
      g.appendChild(s('line', { x1: A.sx(0), y1: A.sy(st.fixed), x2: A.sx(xmax), y2: A.sy(st.fixed), stroke: '#9a9a9a', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
      g.appendChild(s('line', { x1: A.sx(0), y1: A.sy(0), x2: A.sx(xmax), y2: A.sy(ymax), stroke: APL.C[0], 'stroke-width': 2.2 }));
      const yEnd = st.fixed + st.v * xmax;
      g.appendChild(s('line', { x1: A.sx(0), y1: A.sy(st.fixed), x2: A.sx(xmax), y2: A.sy(Math.min(yEnd, ymax * 1.2)), stroke: APL.C[1], 'stroke-width': 2.2 }));
      if (bep <= xmax) {
        g.appendChild(s('circle', { cx: A.sx(bep), cy: A.sy(bep), r: 6, fill: 'var(--shu)', stroke: '#fff', 'stroke-width': 2 }));
        g.appendChild(s('text', { x: A.sx(bep) - 10, y: A.sy(bep) - 12, 'text-anchor': 'end', class: 'svg-text b' }, '損益分岐点 ' + APL.round(bep, 0)));
      } else {
        g.appendChild(s('text', { x: A.sx(xmax) - 6, y: A.sy(ymax) + 30, 'text-anchor': 'end', class: 'svg-text b', style: 'fill:var(--ng)' }, '損益分岐点は ' + APL.round(bep, 0) + '万円（グラフの外）'));
      }
      APL.clear(fig).appendChild(svg);
    }
    draw();
  }

  function finTab(el) {
    const st = { sales: 5000, op: 400, ord: 380, net: 250, assets: 4000, equity: 1600, ca: 1500, cl: 1000, fa: 2500 };
    const out = h('div');
    const F = [['sales', '売上高'], ['op', '営業利益'], ['ord', '経常利益'], ['net', '当期純利益'], ['assets', '総資産（＝総資本）'], ['equity', '自己資本'], ['ca', '流動資産'], ['cl', '流動負債'], ['fa', '固定資産']];
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'panel' }, h('h3', null, '決算の数字（万円）'), h('div', { class: 'stack' }, F.map(([k, n]) => APL.num({ label: n, value: st[k], step: 10, onInput: (v) => { st[k] = v; draw(); } })))),
      out));
    function draw() {
      const p = (a, b) => (b ? APL.round((a / b) * 100, 1) + '%' : '—');
      APL.clear(out).appendChild(APL.table(['指標', '計算', '値', '見方'], [
        ['ROE', '当期純利益 ÷ 自己資本', '<b>' + p(st.net, st.equity) + '</b>', '株主の資本で、どれだけ利益を上げたか'],
        ['ROA', '当期純利益 ÷ 総資産', '<b>' + p(st.net, st.assets) + '</b>', '会社の全資産で、どれだけ利益を上げたか（経常利益を使うこともある）'],
        ['売上高営業利益率', '営業利益 ÷ 売上高', p(st.op, st.sales), '本業の収益性'],
        ['総資産回転率', '売上高 ÷ 総資産', st.assets ? APL.round(st.sales / st.assets, 2) + '回' : '—', '資産をどれだけ効率よく売上につなげたか'],
        ['流動比率', '流動資産 ÷ 流動負債', '<b>' + p(st.ca, st.cl) + '</b>', '1年以内の支払能力。高いほど安全'],
        ['自己資本比率', '自己資本 ÷ 総資本', p(st.equity, st.assets), '高いほど返済不要な資本が多く安定'],
        ['固定比率', '固定資産 ÷ 自己資本', p(st.fa, st.equity), '低いほど安全（100%以下が望ましい）'],
      ]));
      out.appendChild(h('p', { class: 'note' }, 'ROE = 売上高純利益率 × 総資産回転率 × 財務レバレッジ（総資産 ÷ 自己資本）に分解できます。'));
    }
    draw();
  }
})();
