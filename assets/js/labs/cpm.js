/* アローダイアグラム（クリティカルパス） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  const NODES = { 1: [60, 170], 2: [230, 70], 3: [230, 270], 4: [430, 70], 5: [430, 270], 6: [620, 170] };
  const BASE = [
    { id: 'A', from: 1, to: 2, d: 3 }, { id: 'B', from: 1, to: 3, d: 4 }, { id: 'ダミー', from: 2, to: 3, d: 0, dummy: true },
    { id: 'C', from: 2, to: 4, d: 5 }, { id: 'D', from: 3, to: 4, d: 3 }, { id: 'E', from: 3, to: 5, d: 6 },
    { id: 'F', from: 4, to: 6, d: 4 }, { id: 'G', from: 5, to: 6, d: 3 },
  ];

  function calc(acts) {
    const es = { 1: 0 }, ls = {};
    [2, 3, 4, 5, 6].forEach((n) => { es[n] = Math.max(...acts.filter((a) => a.to === n).map((a) => es[a.from] + a.d)); });
    ls[6] = es[6];
    [5, 4, 3, 2, 1].forEach((n) => { ls[n] = Math.min(...acts.filter((a) => a.from === n).map((a) => ls[a.to] - a.d)); });
    const rows = acts.map((a) => ({ a, es: es[a.from], lsAct: ls[a.to] - a.d, slack: ls[a.to] - a.d - es[a.from] }));
    return { es, ls, rows, total: es[6] };
  }

  APL.registerLab('cpm', {
    mount(root) {
      const acts = BASE.map((a) => Object.assign({}, a));
      const fig = h('div', { class: 'canvas scroll' });
      const res = h('div');
      const inputs = h('div', { class: 'row' });
      acts.filter((a) => !a.dummy).forEach((a) => inputs.appendChild(APL.num({ label: a.id, value: a.d, min: 0, max: 20, unit: '日', onInput: (v) => { a.d = Math.max(0, Math.round(v)); draw(); } })));
      root.appendChild(h('div', { class: 'panel' }, h('h3', null, '作業日数', h('small', null, '数字を変えるとクリティカルパスが変わります')), inputs,
        h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn small', type: 'button', onclick: () => { acts.forEach((a, k) => { a.d = BASE[k].d; }); APL.clear(inputs); acts.filter((a) => !a.dummy).forEach((a) => inputs.appendChild(APL.num({ label: a.id, value: a.d, min: 0, max: 20, unit: '日', onInput: (v) => { a.d = Math.max(0, Math.round(v)); draw(); } }))); draw(); } }, '初期値に戻す'))));
      root.appendChild(h('div', { style: { marginTop: '12px' } }, fig));
      root.appendChild(h('p', { class: 'note' }, '結合点の上の数字：左が最早結合点時刻、右が最遅結合点時刻。朱の太線がクリティカルパス（余裕のない作業の列）。点線はダミー作業（日数0で順序だけを表す）。'));
      root.appendChild(res);
      function draw() {
        const r = calc(acts);
        const crit = (a) => r.rows.find((x) => x.a === a).slack === 0 && r.es[a.from] === r.ls[a.from] && r.es[a.to] === r.ls[a.to];
        const svg = s('svg', { viewBox: '0 0 680 330', style: 'min-width:560px', role: 'img', 'aria-label': 'アローダイアグラム' });
        svg.appendChild(s('defs', null,
          s('marker', { id: 'am1', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ink-2)' })),
          s('marker', { id: 'am2', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--shu)' }))));
        acts.forEach((a) => {
          const [x1, y1] = NODES[a.from], [x2, y2] = NODES[a.to];
          const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
          const c = crit(a);
          svg.appendChild(s('line', { x1: x1 + ux * 20, y1: y1 + uy * 20, x2: x2 - ux * 22, y2: y2 - uy * 22, stroke: c ? 'var(--shu)' : 'var(--ink-2)', 'stroke-width': c ? 3.5 : 1.8, 'stroke-dasharray': a.dummy ? '5 4' : null, 'marker-end': c ? 'url(#am2)' : 'url(#am1)' }));
          if (!a.dummy) {
            const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            let nx = -uy, ny = ux;
            if (ny > 0) { nx = -nx; ny = -ny; }
            svg.appendChild(s('text', { x: mx + nx * 16, y: my + ny * 16 + 4, class: 'svg-text b', 'text-anchor': 'middle' }, a.id + ' ' + a.d + '日'));
          }
        });
        Object.keys(NODES).forEach((n) => {
          const [x, y] = NODES[n];
          const c = r.es[n] === r.ls[n];
          svg.appendChild(s('circle', { cx: x, cy: y, r: 18, fill: '#fff', stroke: c ? 'var(--shu)' : 'var(--ink)', 'stroke-width': c ? 2.6 : 1.6 }));
          svg.appendChild(s('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'svg-text b' }, n));
          svg.appendChild(s('rect', { x: x - 30, y: y - 50, width: 60, height: 22, fill: '#fff', stroke: '#bbb' }));
          svg.appendChild(s('line', { x1: x, x2: x, y1: y - 50, y2: y - 28, stroke: '#bbb' }));
          svg.appendChild(s('text', { x: x - 15, y: y - 34, 'text-anchor': 'middle', class: 'svg-text mono' }, r.es[n]));
          svg.appendChild(s('text', { x: x + 15, y: y - 34, 'text-anchor': 'middle', class: 'svg-text mono' }, r.ls[n]));
        });
        APL.clear(fig).appendChild(svg);
        const path = [];
        let n = 1;
        while (n !== 6) {
          const next = acts.find((a) => a.from === n && crit(a));
          if (!next) break;
          path.push(next.id);
          n = next.to;
        }
        APL.clear(res).appendChild(h('div', { class: 'grid2' },
          h('div', { class: 'panel' },
            h('p', { class: 'result', html: '全体の所要日数 <b class="bigval">' + r.total + '日</b>' }),
            h('p', { html: 'クリティカルパス：<b>' + path.filter((x) => x !== 'ダミー').join(' → ') + '</b>' + (path.includes('ダミー') ? '（ダミーを経由）' : '') }),
            h('p', { class: 'small muted', style: { margin: 0 } }, 'クリティカルパス上の作業が1日遅れると全体も1日遅れます。それ以外の作業は余裕日数の分だけ遅れても全体に影響しません。')),
          APL.table(['作業', '日数', '最早開始', '最遅開始', '余裕'], r.rows.filter((x) => !x.a.dummy).map((x) => ({ cells: [x.a.id, x.a.d, x.es, x.lsAct, x.slack === 0 ? '<b style="color:var(--shu)">0</b>' : x.slack], cls: x.slack === 0 ? 'match' : '' })))));
      }
      draw();
    },
    points: '<ul>' +
      '<li><b class="key">最早結合点時刻</b>：その結合点から始まる作業を最も早く始められる時刻。前から順に「直前の結合点の最早時刻＋作業日数」の<b class="key">最大値</b>。</li>' +
      '<li><b class="key">最遅結合点時刻</b>：全体を遅らせないために、遅くともその時刻までに終わっていなければならない時刻。後ろから順に「直後の結合点の最遅時刻−作業日数」の<b class="key">最小値</b>。</li>' +
      '<li>最早と最遅が等しい結合点を結ぶ、余裕のない経路が<b class="key">クリティカルパス</b>。全体の日数を縮めるにはクリティカルパス上の作業を短縮する。</li>' +
      '<li><b class="key">ダミー作業</b>は日数0で、作業の前後関係だけを表す（点線の矢印）。</li>' +
      '<li>短縮の方法：<b class="key">クラッシング</b>（資源を追加して短縮。費用が増える）、<b class="key">ファストトラッキング</b>（順番に行う作業を並行させる。手戻りのリスクが増える）。</li>' +
      '</ul>',
  });
})();
