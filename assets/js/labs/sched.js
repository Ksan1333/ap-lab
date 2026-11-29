/* CPUスケジューリング */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const ALG = { fcfs: '到着順（FCFS）', sjf: '処理時間順（SJF）', srt: '残り時間順（SRT）', rr: 'ラウンドロビン', prio: '優先度順' };

  function run(alg, ps, q) {
    const n = ps.length;
    const rem = ps.map((p) => p.burst);
    const fin = Array(n).fill(null);
    const gantt = [];
    let t = 0, cur = -1, slice = 0;
    const ready = []; // RR 用キュー
    const arrived = new Set();
    const pushArrivals = (time) => ps.forEach((p, i) => { if (!arrived.has(i) && p.arr <= time) { arrived.add(i); ready.push(i); } });
    let guard = 0;
    while (fin.some((x) => x === null) && guard++ < 1000) {
      pushArrivals(t);
      const avail = ready.filter((i) => rem[i] > 0);
      let pick = -1;
      if (alg === 'fcfs' || alg === 'sjf' || alg === 'prio') {
        if (cur >= 0 && rem[cur] > 0) pick = cur; // ノンプリエンプティブ：終わるまで続ける
        else if (avail.length) {
          if (alg === 'fcfs') pick = avail.reduce((a, b) => (ps[b].arr < ps[a].arr ? b : a));
          else if (alg === 'sjf') pick = avail.reduce((a, b) => (ps[b].burst < ps[a].burst || (ps[b].burst === ps[a].burst && ps[b].arr < ps[a].arr) ? b : a));
          else pick = avail.reduce((a, b) => (ps[b].prio < ps[a].prio || (ps[b].prio === ps[a].prio && ps[b].arr < ps[a].arr) ? b : a));
        }
      } else if (alg === 'srt') {
        if (avail.length) pick = avail.reduce((a, b) => (rem[b] < rem[a] || (rem[b] === rem[a] && ps[b].arr < ps[a].arr) ? b : a));
      } else {
        // RR：キューの先頭を q 単位だけ実行。使い切ったら末尾へ（同時に到着した新しいプロセスを先に並べる）
        if (cur >= 0 && rem[cur] > 0 && slice < q) pick = cur;
        else {
          if (cur >= 0 && rem[cur] > 0) { const k = ready.indexOf(cur); ready.splice(k, 1); ready.push(cur); }
          const next = ready.find((i) => rem[i] > 0);
          pick = next == null ? -1 : next;
          slice = 0;
        }
      }
      if (pick !== cur) slice = 0;
      cur = pick;
      if (pick < 0) { gantt.push({ p: -1, t }); t++; continue; }
      gantt.push({ p: pick, t });
      rem[pick]--;
      slice++;
      t++;
      if (rem[pick] === 0) { fin[pick] = t; const k = ready.indexOf(pick); if (k >= 0) ready.splice(k, 1); }
      pushArrivals(t);
    }
    // 連続区間にまとめる
    const segs = [];
    gantt.forEach((g) => {
      const last = segs[segs.length - 1];
      if (last && last.p === g.p) last.end = g.t + 1; else segs.push({ p: g.p, start: g.t, end: g.t + 1 });
    });
    return { segs, fin, end: t };
  }

  APL.registerLab('sched', {
    mount(root) {
      let alg = 'fcfs', q = 2;
      const ps = [
        { name: 'P1', arr: 0, burst: 7, prio: 3 },
        { name: 'P2', arr: 2, burst: 4, prio: 1 },
        { name: 'P3', arr: 4, burst: 1, prio: 4 },
        { name: 'P4', arr: 5, burst: 4, prio: 2 },
      ];
      const chart = h('div', { class: 'canvas scroll' });
      const table = h('div', { class: 'tbl-wrap' });
      const all = h('div');
      const qSl = APL.slider({ label: 'タイムクウォンタム', min: 1, max: 5, value: q, fmt: (v) => v + 'ms', onInput: (v) => { q = v; draw(); } });
      root.appendChild(h('div', { class: 'toolbar' },
        APL.segmented({ label: '方式', value: alg, items: Object.keys(ALG).map((k) => ({ value: k, label: ALG[k] })), onChange: (v) => { alg = v; draw(); } })));
      root.appendChild(h('div', { style: { maxWidth: '520px' } }, qSl));
      const edit = h('div', { class: 'tbl-wrap' });
      root.appendChild(h('div', { class: 'panel', style: { margin: '10px 0' } }, h('h3', null, 'プロセス', h('small', null, '数字を変えると結果が変わります（優先度は数が小さいほど高い）')), edit));
      root.appendChild(chart);
      root.appendChild(table);
      root.appendChild(h('div', { class: 'sec' }, h('h2', null, '方式の比較（平均ターンアラウンド時間）'), all));

      function editor() {
        const head = ['プロセス', '到着時刻', '処理時間', '優先度'];
        const rows = ps.map((p) => [p.name,
          numIn(p, 'arr', 0, 20), numIn(p, 'burst', 1, 15), numIn(p, 'prio', 1, 9)]);
        APL.clear(edit).appendChild(APL.table(head, rows));
      }
      function numIn(p, key, min, max) {
        const el = h('input', { type: 'number', value: p[key], min, max, style: { width: '4.5em' }, 'aria-label': p.name + ' ' + key });
        el.addEventListener('input', () => { const v = Math.round(Number(el.value)); if (v >= min && v <= max) { p[key] = v; draw(); } });
        return el;
      }
      function draw() {
        qSl.style.display = alg === 'rr' ? '' : 'none';
        const r = run(alg, ps, q);
        const scale = 30, lx = 50, W = lx + r.end * scale + 20;
        const svg = s('svg', { viewBox: `0 0 ${W} 96`, style: `min-width:${Math.min(W, 860)}px`, role: 'img', 'aria-label': 'ガントチャート' });
        r.segs.forEach((g) => {
          const x = lx + g.start * scale, w = (g.end - g.start) * scale;
          const color = g.p < 0 ? '#fff' : APL.C[g.p];
          svg.appendChild(s('rect', { x: x + 1, y: 20, width: w - 2, height: 34, rx: 3, fill: color, stroke: g.p < 0 ? '#bbb' : 'none', 'stroke-dasharray': g.p < 0 ? '3 3' : null }));
          svg.appendChild(s('text', { x: x + w / 2, y: 42, 'text-anchor': 'middle', class: 'pkt-text', fill: g.p < 0 ? '#8c8c8c' : APL.onColor(color) }, g.p < 0 ? '空き' : ps[g.p].name));
        });
        for (let t = 0; t <= r.end; t++) {
          svg.appendChild(s('line', { x1: lx + t * scale, x2: lx + t * scale, y1: 56, y2: 62, stroke: '#999' }));
          svg.appendChild(s('text', { class: 'ax-tick', x: lx + t * scale, y: 76, 'text-anchor': 'middle' }, t));
        }
        ps.forEach((p, i) => { svg.appendChild(s('path', { d: `M${lx + p.arr * scale} 6 v10`, stroke: APL.C[i], 'stroke-width': 3 })); });
        svg.appendChild(s('text', { class: 'ax-label', x: 4, y: 42 }, 'CPU'));
        svg.appendChild(s('text', { class: 'ax-label', x: 4, y: 14 }, '到着'));
        svg.appendChild(s('text', { class: 'ax-label', x: lx + r.end * scale, y: 92, 'text-anchor': 'end' }, '時刻（ms）'));
        APL.clear(chart).appendChild(svg);
        let sumTA = 0, sumW = 0;
        const rows = ps.map((p, i) => {
          const ta = r.fin[i] - p.arr, w = ta - p.burst;
          sumTA += ta; sumW += w;
          return [h('span', null, h('i', { style: { display: 'inline-block', width: '10px', height: '10px', background: APL.C[i], marginRight: '6px', borderRadius: '2px' } }), p.name), p.arr, p.burst, r.fin[i], '<b>' + ta + '</b>', w];
        });
        rows.push(['<b>平均</b>', '', '', '', '<b>' + APL.round(sumTA / ps.length, 2) + '</b>', APL.round(sumW / ps.length, 2)]);
        APL.clear(table).appendChild(APL.table(['プロセス', '到着', '処理時間', '終了', 'ターンアラウンド（終了−到着）', '待ち時間'], rows));
        APL.clear(all).appendChild(APL.table(['方式', '平均ターンアラウンド', '平均待ち時間'], Object.keys(ALG).map((k) => {
          const rr = run(k, ps, q);
          const ta = ps.reduce((a, p, i) => a + rr.fin[i] - p.arr, 0) / ps.length;
          const w = ps.reduce((a, p, i) => a + rr.fin[i] - p.arr - p.burst, 0) / ps.length;
          return [k === alg ? '<b>' + ALG[k] + '</b>' : ALG[k], APL.round(ta, 2), APL.round(w, 2)];
        })));
        all.appendChild(h('p', { class: 'note' }, 'ラウンドロビンは、時間切れになったプロセスより、同じ時刻に到着したプロセスを先にキューへ並べる方式で計算しています。'));
      }
      editor();
      draw();
    },
    points: '<ul>' +
      '<li><b class="key">ターンアラウンドタイム</b> = 終了時刻 − 到着時刻。待ち時間 = ターンアラウンドタイム − 処理時間。</li>' +
      '<li><b class="key">到着順（FCFS）</b>は単純だが、長い処理の後ろで短い処理が待たされる。</li>' +
      '<li><b class="key">処理時間順（SJF）</b>は平均待ち時間が最小になるが、長い処理がいつまでも回ってこない（スタベーション）おそれがある。残り時間順（SRT）はそのプリエンプティブ版。</li>' +
      '<li><b class="key">ラウンドロビン</b>は一定時間（タイムクウォンタム）ずつ順番に実行する。対話型処理の応答時間を均等にする。</li>' +
      '<li>実行中のプロセスを途中で中断して切り替えることを<b class="key">プリエンプション</b>という。プロセスの状態は 実行可能（待ち行列）・実行・待ち の3つ。</li>' +
      '</ul>',
  });
})();
