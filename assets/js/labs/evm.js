/* EVM（アーンドバリューマネジメント） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('evm', {
    mount(root) {
      const st = { bac: 1000, weeks: 10, now: 5, prog: 40, ac: 450 };
      const chart = h('div', { class: 'canvas' });
      const out = h('div');
      root.appendChild(h('div', { class: 'grid2' },
        h('div', { class: 'panel stack' },
          APL.slider({ label: '総予算 BAC', min: 200, max: 3000, step: 50, value: st.bac, fmt: (v) => v + '万円', onInput: (v) => { st.bac = v; draw(); } }),
          APL.slider({ label: '計画期間', min: 4, max: 20, value: st.weeks, fmt: (v) => v + '週', onInput: (v) => { st.weeks = v; st.now = Math.min(st.now, v); draw(); } }),
          APL.slider({ label: '現在', min: 1, max: 20, value: st.now, fmt: (v) => v + '週目の終わり', onInput: (v) => { st.now = Math.min(v, st.weeks); draw(); } }),
          APL.slider({ label: '出来高（完成した割合）', min: 0, max: 100, value: st.prog, fmt: (v) => v + '%', onInput: (v) => { st.prog = v; draw(); } }),
          APL.slider({ label: '実コスト AC', min: 0, max: 3000, step: 10, value: st.ac, fmt: (v) => v + '万円', onInput: (v) => { st.ac = v; draw(); } }),
          h('p', { class: 'note', style: { margin: 0 } }, '計画は毎週同じ金額ずつ使う（直線）とします。')),
        out));
      root.appendChild(h('div', { style: { marginTop: '14px' } }, chart));
      root.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } },
        h('span', null, h('i', { style: { background: APL.C[0] } }), 'PV（計画価値）'),
        h('span', null, h('i', { style: { background: APL.C[2] } }), 'EV（出来高）'),
        h('span', null, h('i', { style: { background: APL.C[1] } }), 'AC（実コスト）'),
        h('span', null, h('i', { style: { background: 'var(--ink-3)' } }), '点線：完成時総コストの見積り（EAC）')));

      function draw() {
        const pv = (st.bac * st.now) / st.weeks;
        const ev = (st.bac * st.prog) / 100;
        const ac = st.ac;
        const sv = ev - pv, cv = ev - ac;
        const spi = pv ? ev / pv : NaN, cpi = ac ? ev / ac : NaN;
        const eac = cpi ? st.bac / cpi : NaN;
        const eac2 = ac + (st.bac - ev);
        const r2 = (v) => '<span class="nowrap">' + (Number.isFinite(v) ? APL.round(v, 2) : '—') + '</span>';
        const judge = (v, good, bad) => (v > 0 ? good : v < 0 ? bad : '計画どおり');
        APL.clear(out).appendChild(h('div', { class: 'stack' },
          APL.table(['指標', '計算', '値', '読み方'], [
            ['PV', 'BAC × 経過/期間', r2(pv), 'ここまでに使う予定だった予算'],
            ['EV', 'BAC × 完成した割合', r2(ev), '完成した作業の予算上の価値'],
            ['AC', '実際に使った額', r2(ac), ''],
            ['<b>SV</b>', 'EV − PV', '<b>' + r2(sv) + '</b>', judge(sv, '前倒し', '<span style="color:var(--ng)">遅れ</span>')],
            ['<b>CV</b>', 'EV − AC', '<b>' + r2(cv) + '</b>', judge(cv, '予算内', '<span style="color:var(--ng)">予算超過</span>')],
            ['SPI', 'EV ÷ PV', r2(spi), spi < 1 ? '1未満＝遅れ' : spi > 1 ? '1超＝前倒し' : '1＝計画どおり'],
            ['CPI', 'EV ÷ AC', r2(cpi), cpi < 1 ? '1未満＝超過' : cpi > 1 ? '1超＝効率が良い' : '1＝計画どおり'],
            ['EAC', 'BAC ÷ CPI', '<b>' + r2(eac) + '</b>', '今の効率が続くときの完成時総コスト'],
            ['EAC（別の見方）', 'AC + (BAC − EV)', r2(eac2), '残りは計画どおりの効率で進むとき'],
            ['完了の見込み', '期間 ÷ SPI', Number.isFinite(spi) && spi > 0 ? r2(st.weeks / spi) + '週' : '—', '今の進み方が続くとき'],
          ]),
          h('p', { class: 'small muted', style: { margin: 0 } }, '単位：万円')));
        // グラフ
        const xmax = Math.max(st.weeks, Number.isFinite(spi) && spi > 0 ? Math.min(st.weeks / spi, st.weeks * 2) : st.weeks);
        const ymax = Math.max(st.bac, Number.isFinite(eac) ? Math.min(eac, st.bac * 2.5) : st.bac, ac) * 1.1;
        const svg = s('svg', { viewBox: '0 0 720 320', role: 'img', 'aria-label': 'PV・EV・ACのグラフ' });
        const g = s('g');
        svg.appendChild(g);
        const A = APL.axes(g, { x: 66, y: 20, w: 560, h: 250, xmin: 0, xmax, ymin: 0, ymax, fx: (v) => v + '週', xlabel: '時間', ylabel: '金額（万円）' });
        const line = (pts, color, dash, w) => g.appendChild(s('path', { d: APL.linePath(pts.map((p) => [A.sx(p[0]), A.sy(p[1])])), fill: 'none', stroke: color, 'stroke-width': w || 2, 'stroke-dasharray': dash || null }));
        line([[0, 0], [st.weeks, st.bac]], APL.C[0]);
        line([[0, 0], [st.now, ev]], APL.C[2], null, 2.4);
        line([[0, 0], [st.now, ac]], APL.C[1], null, 2.4);
        if (Number.isFinite(eac) && Number.isFinite(spi) && spi > 0) line([[st.now, ac], [Math.min(st.weeks / spi, xmax), Math.min(eac, ymax)]], 'var(--ink-3)', '5 4', 1.5);
        g.appendChild(s('line', { x1: A.sx(st.now), x2: A.sx(st.now), y1: A.sy(0), y2: A.sy(ymax), stroke: '#c9c9c9', 'stroke-width': 1 }));
        g.appendChild(s('text', { class: 'ax-tick', x: A.sx(st.now) + 4, y: A.sy(ymax) + 12 }, '現在'));
        const lab = (x, y, t) => g.appendChild(s('text', { x: A.sx(x) + 6, y: A.sy(y) + 4, class: 'svg-text b', style: 'font-size:12px' }, t));
        lab(st.weeks, st.bac, 'BAC ' + st.bac);
        lab(st.now, ev, 'EV ' + APL.round(ev, 0));
        lab(st.now, ac, 'AC ' + APL.round(ac, 0));
        // SV, CV の幅
        g.appendChild(s('line', { x1: A.sx(st.now) - 10, x2: A.sx(st.now) - 10, y1: A.sy(pv), y2: A.sy(ev), stroke: 'var(--ink)', 'stroke-width': 1.5 }));
        g.appendChild(s('circle', { cx: A.sx(st.now), cy: A.sy(pv), r: 4, fill: APL.C[0] }));
        g.appendChild(s('text', { x: A.sx(st.now) - 14, y: (A.sy(pv) + A.sy(ev)) / 2 + 4, 'text-anchor': 'end', class: 'svg-text sub' }, 'SV'));
        APL.clear(chart).appendChild(svg);
      }
      draw();
    },
    points: '<ul>' +
      '<li><b class="key">PV</b>（計画価値）：現時点までに予定していた作業の予算。<b class="key">EV</b>（出来高）：完了した作業の予算上の価値。<b class="key">AC</b>（実コスト）：実際にかかった費用。</li>' +
      '<li>スケジュール差異 <span class="formula">SV = EV − PV</span>（負なら遅れ）、コスト差異 <span class="formula">CV = EV − AC</span>（負なら予算超過）。</li>' +
      '<li><span class="formula">SPI = EV ÷ PV</span>、<span class="formula">CPI = EV ÷ AC</span>。どちらも1未満が悪い状態。</li>' +
      '<li>完成時総コスト見積り <b class="key">EAC = BAC ÷ CPI</b>（今の効率が続く場合）。残作業見積り ETC = EAC − AC。</li>' +
      '<li>比べる相手に注意：<b class="key">進捗はEVとPV、コストはEVとAC</b>を比べる。PVとACを直接比べても判断できない。</li>' +
      '</ul>',
  });
})();
