/* 待ち行列 M/M/1 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const expo = (r, mean) => -Math.log(1 - r()) * mean;

  APL.registerLab('queue', {
    mount(root) {
      let lam = 12;  // 到着率（人/時）
      let ts = 4;    // 平均サービス時間（分）
      let seed = 1;
      const res = h('div');
      const chart = h('div', { class: 'canvas' });
      const sim = h('div');
      root.appendChild(h('div', { class: 'grid2' },
        h('div', { class: 'stack' },
          h('div', { class: 'panel stack' },
            APL.slider({ label: '到着率 λ（人/時）', min: 1, max: 30, value: lam, onInput: (v) => { lam = v; update(); } }),
            APL.slider({ label: '平均サービス時間', min: 0.5, max: 10, step: 0.5, value: ts, fmt: (v) => v + '分', onInput: (v) => { ts = v; update(); } }),
            h('p', { class: 'note', style: { margin: 0 } }, '窓口1つ。客はランダム（ポアソン到着）に来て、サービス時間もランダム（指数分布）にばらつく＝M/M/1。')),
          res),
        h('div', { class: 'stack' }, chart, sim)));

      function update() {
        const rho = (lam * ts) / 60;
        APL.clear(res);
        const ta = 60 / lam;
        const rows = [
          ['平均到着間隔 Ta', APL.round(ta, 2) + '分（60 ÷ λ）'],
          ['利用率 ρ', '<b class="bigval">' + APL.round(rho, 3) + '</b>　= 平均サービス時間 ÷ 平均到着間隔 = ' + ts + ' ÷ ' + APL.round(ta, 2)],
        ];
        if (rho >= 1) {
          rows.push(['状態', '<span class="err"><b>ρ ≥ 1：処理が追いつかず、待ち行列は限りなく伸びる</b></span>']);
        } else {
          const wq = (rho / (1 - rho)) * ts;
          rows.push(['平均待ち時間 Wq', '<b class="bigval">' + APL.round(wq, 2) + '分</b>　= ρ/(1−ρ) × Ts = ' + APL.round(rho / (1 - rho), 3) + ' × ' + ts]);
          rows.push(['平均応答時間 W', APL.round(wq + ts, 2) + '分（待ち時間＋サービス時間）']);
          rows.push(['平均待ち人数 Lq', APL.round((rho * rho) / (1 - rho), 2) + '人　= ρ²/(1−ρ)']);
          rows.push(['系内の平均人数 L', APL.round(rho / (1 - rho), 2) + '人　= ρ/(1−ρ)']);
        }
        res.appendChild(APL.table(['項目', '値'], rows));
        drawChart(rho);
        runSim(rho);
      }

      function drawChart(rho) {
        APL.clear(chart);
        const svg = s('svg', { viewBox: '0 0 520 300', role: 'img', 'aria-label': '利用率と待ち時間の関係のグラフ' });
        const g = s('g');
        svg.appendChild(g);
        const A = APL.axes(g, { x: 54, y: 26, w: 440, h: 226, xmin: 0, xmax: 1, ymin: 0, ymax: 10, xticks: [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1], yticks: [0, 2, 4, 6, 8, 10], fx: (v) => v, xlabel: '利用率 ρ', ylabel: '待ち時間（サービス時間の何倍か）' });
        const pts = [];
        for (let r = 0; r <= 0.909; r += 0.005) pts.push([A.sx(r), A.sy(r / (1 - r))]);
        g.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: 'var(--ai)', 'stroke-width': 2 }));
        [[0.5, '0.5で1倍'], [0.8, '0.8で4倍']].forEach(([r, t]) => {
          const y = r / (1 - r);
          g.appendChild(s('circle', { cx: A.sx(r), cy: A.sy(y), r: 3, fill: '#fff', stroke: 'var(--ink)', 'stroke-width': 1.2 }));
          g.appendChild(s('text', { class: 'ax-tick', x: A.sx(r) - 6, y: A.sy(y) - 8, 'text-anchor': 'end' }, t));
        });
        if (rho < 0.91) {
          const y = rho / (1 - rho);
          g.appendChild(s('line', { x1: A.sx(rho), x2: A.sx(rho), y1: A.sy(0), y2: A.sy(y), stroke: 'var(--shu)', 'stroke-width': 1 }));
          g.appendChild(s('circle', { cx: A.sx(rho), cy: A.sy(y), r: 6, fill: 'var(--shu)', stroke: '#fff', 'stroke-width': 2 }));
          g.appendChild(s('text', { class: 'svg-text b', x: A.sx(rho) + 9, y: A.sy(y) + 4 }, '今の設定 ' + APL.round(y, 2) + '倍'));
        } else {
          g.appendChild(s('text', { class: 'svg-text b', x: 300, y: 60, style: 'fill:var(--shu)' }, 'ρ = ' + APL.round(rho, 2) + '（グラフの外）'));
        }
        chart.appendChild(svg);
      }

      function runSim(rho) {
        APL.clear(sim);
        const r = rng(seed);
        const N = 4000;
        let t = 0, free = 0, totalWait = 0;
        const first = [];
        for (let i = 0; i < N; i++) {
          t += expo(r, 60 / lam);
          const st = Math.max(t, free);
          const sv = expo(r, ts);
          totalWait += st - t;
          free = st + sv;
          if (i < 18) first.push({ arr: t, start: st, end: free });
        }
        const avg = totalWait / N;
        const theory = rho < 1 ? (rho / (1 - rho)) * ts : Infinity;
        // 最初の18人のタイムライン
        const T = Math.max(first[first.length - 1].end, 1);
        const svg = s('svg', { viewBox: '0 0 520 ' + (40 + first.length * 13), role: 'img', 'aria-label': '最初の18人の待ち時間とサービス時間' });
        const sx = (v) => 70 + (v / T) * 430;
        first.forEach((c, i) => {
          const y = 22 + i * 13;
          svg.appendChild(s('text', { class: 'ax-tick', x: 62, y: y + 8, 'text-anchor': 'end' }, (i + 1) + '人目'));
          if (c.start > c.arr) svg.appendChild(s('rect', { x: sx(c.arr), y, width: Math.max(1, sx(c.start) - sx(c.arr)), height: 9, fill: '#cfcfcf' }));
          svg.appendChild(s('rect', { x: sx(c.start), y, width: Math.max(1.5, sx(c.end) - sx(c.start)), height: 9, fill: 'var(--ai)' }));
        });
        svg.appendChild(s('text', { class: 'ax-label', x: 70, y: 14 }, '灰：待ち　藍：サービス中（横軸は時刻、0〜' + APL.round(T, 0) + '分）'));
        sim.appendChild(h('div', { class: 'panel' },
          h('h3', null, 'シミュレーション', h('small', null, N + '人を乱数で流した結果')),
          h('p', { style: { margin: '0 0 6px' } }, '平均待ち時間：', h('b', null, APL.round(avg, 2) + '分'), '　公式：', theory === Infinity ? '∞' : APL.round(theory, 2) + '分'),
          h('div', { class: 'canvas' }, svg),
          h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn small', type: 'button', onclick: () => { seed++; runSim(rho); } }, '乱数を変えてもう一度'),
            h('span', { class: 'note' }, 'ρが1に近いほど、試行ごとのばらつきも大きくなります。'))));
      }
      update();
    },
    points: '<ul>' +
      '<li><b class="key">利用率 ρ</b> = 平均サービス時間 ÷ 平均到着間隔 = 到着率 × 平均サービス時間。</li>' +
      '<li>M/M/1 の<b class="key">平均待ち時間</b> = ρ/(1−ρ) × 平均サービス時間。平均応答時間（系内時間）= 待ち時間 + サービス時間。</li>' +
      '<li>ρ=0.5 で待ち時間はサービス時間と同じ、ρ=0.8 で4倍、ρ=0.9 で9倍。<b class="key">ρが1に近づくと急激に悪化</b>するので、余裕を持たせる。</li>' +
      '<li>平均待ち人数 = ρ²/(1−ρ)、系内の平均人数 = ρ/(1−ρ)。</li>' +
      '<li>M/M/1：到着が<b class="key">ポアソン分布</b>（到着間隔が指数分布）、サービス時間が<b class="key">指数分布</b>、窓口1つ。</li>' +
      '</ul>',
  });
})();
