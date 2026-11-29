/* 意思決定・在庫管理・線形計画法 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('decision', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'payoff', label: '意思決定（利得表）', render: payoffTab },
        { id: 'eoq', label: '経済的発注量', render: eoqTab },
        { id: 'lp', label: '線形計画法', render: lpTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">期待値原理</b>：確率で重み付けした利得の合計（期待値）が最大の案を選ぶ。</li>' +
      '<li><b class="key">マクシミン原理</b>：各案の最悪の利得を比べ、それが最大の案を選ぶ（悲観的）。<b class="key">マクシマックス原理</b>：各案の最良の利得が最大の案（楽観的）。</li>' +
      '<li><b class="key">ミニマックスリグレット</b>：各状況で最善の案との差（機会損失）を求め、その最大値が最小の案を選ぶ。</li>' +
      '<li><b class="key">経済的発注量</b> = √(2 × 年間需要量 × 1回の発注費 ÷ 単位当たり年間保管費)。発注費と保管費の合計が最小になる。</li>' +
      '<li>定量発注方式は在庫が<b class="key">発注点</b>まで減ったら一定量を発注（発注点 = 1日の使用量 × 調達期間 + 安全在庫）。定期発注方式は決まった間隔で必要量を計算して発注。</li>' +
      '<li>線形計画法：制約条件（不等式）を満たす範囲（実行可能領域）の<b class="key">頂点</b>のどれかで、目的関数が最大（最小）になる。</li>' +
      '</ul>',
  });

  function payoffTab(el) {
    const states = [{ n: '好況', p: 0.3 }, { n: '普通', p: 0.5 }, { n: '不況', p: 0.2 }];
    const acts = [{ n: '大規模投資', v: [120, 50, -40] }, { n: '中規模投資', v: [80, 60, 10] }, { n: '現状維持', v: [40, 40, 30] }];
    const tbl = h('div', { class: 'tbl-wrap' });
    const res = h('div');
    el.appendChild(h('p', { class: 'small muted' }, '数字を変えると結果が変わります（利益、万円）。確率の合計は1にしてください。'));
    el.appendChild(tbl);
    el.appendChild(res);
    function inp(obj, key, idx, step) {
      const e = h('input', { type: 'number', value: idx == null ? obj[key] : obj[key][idx], step: step || 1, style: { width: '5.5em' } });
      e.addEventListener('input', () => { const v = Number(e.value); if (Number.isFinite(v)) { if (idx == null) obj[key] = v; else obj[key][idx] = v; calc(); } });
      return e;
    }
    APL.clear(tbl).appendChild(h('table', { class: 't' },
      h('thead', null, h('tr', null, h('th', null, '案＼状況'), states.map((st) => h('th', null, st.n, h('br'), h('span', { class: 'small' }, '確率 '), inp(st, 'p', null, 0.1))))),
      h('tbody', null, acts.map((a) => h('tr', null, h('td', null, a.n), a.v.map((_, k) => h('td', null, inp(a, 'v', k))))))));
    function calc() {
      const sumP = states.reduce((x, st) => x + st.p, 0);
      const ev = acts.map((a) => a.v.reduce((x, v, k) => x + v * states[k].p, 0));
      const mins = acts.map((a) => Math.min(...a.v));
      const maxs = acts.map((a) => Math.max(...a.v));
      const best = states.map((_, k) => Math.max(...acts.map((a) => a.v[k])));
      const regret = acts.map((a) => Math.max(...a.v.map((v, k) => best[k] - v)));
      const pick = (arr, f) => arr.indexOf(f(...arr));
      const rows = [
        ['期待値原理', ev.map((v) => APL.round(v, 2)), pick(ev, Math.max), '期待値が最大'],
        ['マクシミン', mins, pick(mins, Math.max), '最悪の場合の利益が最大'],
        ['マクシマックス', maxs, pick(maxs, Math.max), '最良の場合の利益が最大'],
        ['ミニマックスリグレット', regret, pick(regret, Math.min), '機会損失の最大値が最小'],
      ];
      APL.clear(res).appendChild(APL.table(['基準', ...acts.map((a) => a.n), '選ぶ案'], rows.map(([n, vals, i, why]) => [n + '<br><span class="small muted">' + why + '</span>', ...vals.map((v, k) => (k === i ? '<b style="color:var(--ai)">' + v + '</b>' : String(v))), '<b>' + acts[i].n + '</b>'])));
      if (Math.abs(sumP - 1) > 1e-9) res.appendChild(h('p', { class: 'err' }, '確率の合計が ' + APL.round(sumP, 3) + ' です。'));
      res.appendChild(h('p', { class: 'note' }, '機会損失：その状況で最善の案（' + states.map((st, k) => st.n + ' ' + best[k]).join('、') + '）との差。'));
    }
    calc();
  }

  function eoqTab(el) {
    const st = { D: 12000, S: 5000, H: 300 };
    const fig = h('div', { class: 'canvas' });
    const out = h('div');
    el.appendChild(h('div', { class: 'row' },
      APL.num({ label: '年間需要量', value: st.D, min: 1, unit: '個', onInput: (v) => { st.D = Math.max(1, v); draw(); } }),
      APL.num({ label: '1回の発注費', value: st.S, min: 1, unit: '円', onInput: (v) => { st.S = Math.max(1, v); draw(); } }),
      APL.num({ label: '1個の年間保管費', value: st.H, min: 1, unit: '円', onInput: (v) => { st.H = Math.max(1, v); draw(); } })));
    el.appendChild(out);
    el.appendChild(fig);
    el.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } },
      h('span', null, h('i', { style: { background: APL.C[0] } }), '発注費（年間需要量 ÷ 発注量 × 1回の発注費）'),
      h('span', null, h('i', { style: { background: APL.C[1] } }), '保管費（発注量 ÷ 2 × 保管費）'),
      h('span', null, h('i', { style: { background: 'var(--ink)' } }), '合計')));
    function draw() {
      const q = Math.sqrt((2 * st.D * st.S) / st.H);
      const cost = (Q) => (st.D / Q) * st.S + (Q / 2) * st.H;
      APL.clear(out).appendChild(h('p', { class: 'result', html: '<span class="formula">√(2 × ' + st.D + ' × ' + st.S + ' ÷ ' + st.H + ')</span> = <b class="bigval">' + APL.round(q, 1) + '個</b>　年間の発注回数 ' + APL.round(st.D / q, 1) + '回、費用合計 ' + Math.round(cost(q)).toLocaleString() + '円' }));
      const xmax = q * 3, ymax = cost(q) * 2.2;
      const svg = s('svg', { viewBox: '0 0 640 300', role: 'img', 'aria-label': '発注量と費用のグラフ' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 70, y: 16, w: 530, h: 240, xmin: 0, xmax, ymin: 0, ymax, fx: (v) => Math.round(v), fy: (v) => (v >= 10000 ? APL.round(v / 10000, 1) + '万' : v), xlabel: '1回の発注量（個）', ylabel: '年間の費用（円）' });
      const curve = (f, c, w) => { const pts = []; for (let x = xmax / 60; x <= xmax; x += xmax / 200) { const y = f(x); if (y <= ymax) pts.push([A.sx(x), A.sy(y)]); } g.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: c, 'stroke-width': w || 2 })); };
      curve((Q) => (st.D / Q) * st.S, APL.C[0]);
      curve((Q) => (Q / 2) * st.H, APL.C[1]);
      curve(cost, 'var(--ink)', 2.6);
      g.appendChild(s('line', { x1: A.sx(q), x2: A.sx(q), y1: A.sy(0), y2: A.sy(cost(q)), stroke: '#bbb', 'stroke-dasharray': '4 3' }));
      g.appendChild(s('circle', { cx: A.sx(q), cy: A.sy(cost(q)), r: 6, fill: 'var(--shu)', stroke: '#fff', 'stroke-width': 2 }));
      g.appendChild(s('text', { x: A.sx(q) + 10, y: A.sy(cost(q)) - 10, class: 'svg-text b' }, '経済的発注量 ' + Math.round(q)));
      APL.clear(fig).appendChild(svg);
    }
    draw();
  }

  function lpTab(el) {
    const st = { px: 3, py: 4 };
    const fig = h('div', { class: 'canvas' });
    const out = h('div');
    el.appendChild(h('p', null, '製品X・Yを作る。機械の時間は X 1個に2時間・Y 1個に1時間で上限100時間、人手の時間は X 1時間・Y 3時間で上限150時間。利益を最大にする生産量は？'));
    el.appendChild(h('div', { class: 'row' },
      APL.num({ label: 'Xの利益', value: st.px, min: 0, max: 20, unit: '万円/個', onInput: (v) => { st.px = Math.max(0, v); draw(); } }),
      APL.num({ label: 'Yの利益', value: st.py, min: 0, max: 20, unit: '万円/個', onInput: (v) => { st.py = Math.max(0, v); draw(); } })));
    el.appendChild(h('div', { class: 'grid2', style: { marginTop: '10px' } }, fig, out));
    const V = [[0, 0], [50, 0], [30, 40], [0, 50]];
    function draw() {
      const val = V.map(([x, y]) => st.px * x + st.py * y);
      const bi = val.indexOf(Math.max(...val));
      const svg = s('svg', { viewBox: '0 0 420 360', role: 'img', 'aria-label': '実行可能領域の図' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 50, y: 16, w: 340, h: 290, xmin: 0, xmax: 80, ymin: 0, ymax: 110, xticks: [0, 20, 40, 60, 80], yticks: [0, 25, 50, 75, 100], xlabel: 'Xの生産量', ylabel: 'Yの生産量' });
      g.appendChild(s('path', { d: APL.linePath(V.map(([x, y]) => [A.sx(x), A.sy(y)])) + ' Z', fill: 'var(--ai)', 'fill-opacity': 0.15, stroke: 'none' }));
      g.appendChild(s('line', { x1: A.sx(0), y1: A.sy(100), x2: A.sx(50), y2: A.sy(0), stroke: APL.C[0], 'stroke-width': 2 }));
      g.appendChild(s('line', { x1: A.sx(0), y1: A.sy(50), x2: A.sx(80), y2: A.sy(50 - 80 / 3), stroke: APL.C[1], 'stroke-width': 2 }));
      g.appendChild(s('text', { x: A.sx(4), y: A.sy(96), class: 'svg-text sub' }, '機械 2X + Y ≦ 100'));
      g.appendChild(s('text', { x: A.sx(52), y: A.sy(36), class: 'svg-text sub' }, '人手 X + 3Y ≦ 150'));
      const best = V[bi];
      const z = val[bi];
      if (st.py > 0) {
        const y0 = z / st.py, x1 = st.px > 0 ? z / st.px : 80;
        g.appendChild(s('line', { x1: A.sx(0), y1: A.sy(Math.min(y0, 110)), x2: A.sx(Math.min(x1, 80)), y2: A.sy(st.px > 0 ? Math.max(0, (z - st.px * Math.min(x1, 80)) / st.py) : y0), stroke: 'var(--shu)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
      }
      V.forEach(([x, y], k) => g.appendChild(s('circle', { cx: A.sx(x), cy: A.sy(y), r: k === bi ? 7 : 4, fill: k === bi ? 'var(--shu)' : '#fff', stroke: 'var(--ink)', 'stroke-width': 1.4 })));
      APL.clear(fig).appendChild(svg);
      APL.clear(out).appendChild(APL.table(['頂点 (X, Y)', '利益'], V.map(([x, y], k) => ({ cells: ['(' + x + ', ' + y + ')', st.px + '×' + x + ' + ' + st.py + '×' + y + ' = <b>' + val[k] + '</b>'], cls: k === bi ? 'match' : '' }))));
      out.appendChild(h('p', { class: 'result', html: '最大の利益は <b>' + z + '万円</b>（X ' + best[0] + '個、Y ' + best[1] + '個）' }));
      out.appendChild(h('p', { class: 'note' }, '点線は利益が等しくなる線。利益の比率を変えると、最適な頂点が移ります。'));
    }
    draw();
  }
})();
