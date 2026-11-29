/* MRP（資材所要量計画） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('mrp', {
    mount(root) {
      const st = { need: 10, week: 6, inv: { X: 0, A: 4, B: 2, C: 10 }, lt: { X: 1, A: 2, B: 1, C: 1 } };
      const BOM = { X: [['A', 2], ['B', 1]], A: [['C', 3]], B: [], C: [] };
      const fig = h('div', { class: 'canvas' });
      const out = h('div');
      const grid = h('div', { class: 'tbl-wrap' });
      const ctl = h('div', { class: 'stack' });
      ctl.appendChild(APL.num({ label: '製品Xの必要数', value: st.need, min: 0, max: 200, unit: '個', onInput: (v) => { st.need = Math.max(0, Math.round(v)); draw(); } }));
      ctl.appendChild(APL.num({ label: '必要な週', value: st.week, min: 4, max: 10, unit: '週目', onInput: (v) => { st.week = APL.clamp(Math.round(v), 4, 10); draw(); } }));
      ['X', 'A', 'B', 'C'].forEach((k) => ctl.appendChild(h('div', { class: 'row' },
        APL.num({ label: k + 'の在庫', value: st.inv[k], min: 0, max: 500, unit: '個', onInput: (v) => { st.inv[k] = Math.max(0, Math.round(v)); draw(); } }),
        APL.num({ label: '調達期間', value: st.lt[k], min: 0, max: 3, unit: '週', onInput: (v) => { st.lt[k] = APL.clamp(Math.round(v), 0, 3); draw(); } }))));
      root.appendChild(h('div', { class: 'grid2' }, h('div', { class: 'stack' }, fig, h('div', { class: 'panel' }, h('h3', null, '条件'), ctl)), h('div', { class: 'stack' }, out, grid)));

      function draw() {
        // 計算（親から子へ）
        const rows = [];
        const calc = (item, gross, when, parent) => {
          const net = Math.max(0, gross - st.inv[item]);
          const order = when - st.lt[item];
          rows.push({ item, gross, inv: st.inv[item], net, when, order, parent });
          BOM[item].forEach(([c, q]) => { if (net > 0) calc(c, net * q, order, item + '×' + q); else calc(c, 0, order, item + '×' + q); });
        };
        calc('X', st.need, st.week, '');
        // 部品構成表
        const svg = s('svg', { viewBox: '0 0 360 240', role: 'img', 'aria-label': '部品構成表' });
        const P = { X: [180, 40], A: [100, 130], B: [260, 130], C: [100, 210] };
        [['X', 'A', '2個'], ['X', 'B', '1個'], ['A', 'C', '3個']].forEach(([a, b, q]) => {
          svg.appendChild(s('line', { x1: P[a][0], y1: P[a][1] + 16, x2: P[b][0], y2: P[b][1] - 16, stroke: 'var(--ink-2)', 'stroke-width': 1.6 }));
          svg.appendChild(s('text', { x: (P[a][0] + P[b][0]) / 2 + 8, y: (P[a][1] + P[b][1]) / 2 + 4, class: 'svg-text sub' }, q));
        });
        Object.keys(P).forEach((k) => {
          svg.appendChild(s('rect', { x: P[k][0] - 34, y: P[k][1] - 16, width: 68, height: 32, rx: 4, fill: k === 'X' ? 'var(--ai-2)' : '#fff', stroke: 'var(--ink)', 'stroke-width': 1.4 }));
          svg.appendChild(s('text', { x: P[k][0], y: P[k][1] + 5, 'text-anchor': 'middle', class: 'svg-text b' }, k === 'X' ? '製品X' : '部品' + k));
        });
        APL.clear(fig).appendChild(svg);
        APL.clear(out).appendChild(h('div', { class: 'tbl-wrap' }, APL.table(['品目', '総所要量', '在庫', '正味所要量', '必要な週', '発注する週'], rows.map((r) => ({
          cells: [r.item === 'X' ? '製品X' : '部品' + r.item + '<span class="muted small">（' + r.parent + '）</span>', r.gross, r.inv, '<b>' + r.net + '</b>', r.when, r.net > 0 ? (r.order < 1 ? '<span style="color:var(--ng)">' + r.order + '（間に合わない）</span>' : '<b>' + r.order + '</b>') : '—'],
          cls: r.order < 1 && r.net > 0 ? 'hl' : '',
        })))));
        out.appendChild(h('p', { class: 'small muted', html: '正味所要量 = 総所要量 − 在庫。子部品の総所要量 = 親の正味所要量 × 1個あたりの使用数。発注は必要な週から調達期間だけ前倒しします。' }));
        // 時間展開
        const weeks = Array.from({ length: st.week }, (_, k) => k + 1);
        APL.clear(grid).appendChild(h('div', { class: 'panel' }, h('h3', null, '週ごとの計画'), APL.table(['品目'].concat(weeks.map((w) => w + '週')), rows.map((r) => [r.item === 'X' ? '製品X' : '部品' + r.item].concat(weeks.map((w) => {
          if (r.net > 0 && w === r.order) return '<b style="color:var(--ai)">発注 ' + r.net + '</b>';
          if (w === r.when) return '<span class="muted">必要 ' + r.gross + '</span>';
          return '';
        }))), { cls: 'compact' })));
      }
      draw();
    },
    points: '<ul>' +
      '<li><b class="key">MRP</b>（資材所要量計画）：生産計画（基準生産計画）と<b class="key">部品構成表</b>から、部品ごとに「いつ・いくつ」必要かを計算し、発注を計画する。</li>' +
      '<li><b class="key">正味所要量</b> = 総所要量 − 在庫（引当可能な在庫） − 発注残。</li>' +
      '<li>子部品の総所要量は、親の正味所要量に使用数を掛けて求める。発注時期は必要時期から<b class="key">リードタイム</b>（調達期間）を引く。</li>' +
      '<li>関連：かんばん方式（後工程が必要な分だけ前工程から引き取る、ジャストインタイム）、SCM（供給連鎖全体の最適化）、ERP（基幹業務の統合）。</li>' +
      '<li>生産方式：見込生産、受注生産、セル生産（少人数で多品種に対応）、BTO（受注してから組み立てる）。</li>' +
      '</ul>',
  });
})();
