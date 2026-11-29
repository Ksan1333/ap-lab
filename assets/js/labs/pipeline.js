/* 命令パイプライン */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const ST = ['IF', 'ID', 'EX', 'MEM', 'WB'];
  const STN = { IF: '命令フェッチ', ID: '命令デコード・レジスタ読出し', EX: '実行', MEM: 'メモリアクセス', WB: '書き戻し' };

  // 各命令の各サイクルの状態を作る
  function schedule(mode, n, fwd) {
    const rows = [];
    if (mode === 'ideal') {
      for (let i = 0; i < n; i++) rows.push({ name: 'I' + (i + 1), cells: ST.map((st, k) => ({ c: i + 1 + k, st })) });
      return { rows, note: '1クロックごとに次の命令が入り、5クロック目以降は毎クロック1命令ずつ完了します。' };
    }
    if (mode === 'data') {
      const ins = ['ADD R1, R2, R3', 'SUB R4, R1, R5', 'AND R6, R7, R8', 'OR R9, R7, R2', 'ADD R2, R2, R3'];
      // I2 は I1 の結果 R1 を使う。転送なし：I2 の ID は I1 の WB と同じクロックまで待つ（WB前半書込み・ID後半読出し）
      const stall = fwd ? 0 : 2;
      let start = 1;
      ins.forEach((name, i) => {
        const cells = [];
        if (i === 1 && stall) {
          cells.push({ c: start, st: 'IF' });
          for (let k = 0; k < stall; k++) cells.push({ c: start + 1 + k, st: 'stall' });
          ST.slice(1).forEach((st, k) => cells.push({ c: start + 1 + stall + k, st }));
        } else if (i > 1 && stall) {
          // 後続はIFの後、前の命令のIDが空くまで待つ
          cells.push({ c: start, st: 'IF' });
          for (let k = 0; k < stall; k++) cells.push({ c: start + 1 + k, st: 'stall' });
          ST.slice(1).forEach((st, k) => cells.push({ c: start + 1 + stall + k, st }));
        } else {
          ST.forEach((st, k) => cells.push({ c: start + k, st }));
        }
        rows.push({ name: 'I' + (i + 1) + '　' + name, cells, dep: i === 1 });
        start += 1;
      });
      return { rows, note: fwd ? '演算結果をEXの出口から次の命令のEXの入口へ直接渡す（フォワーディング）ので、待ちが発生しません。' : 'I2はI1が書き込むR1を読むので、I1のWB（5クロック目）までIDを待ちます。2クロックの空き（バブル）が後続の命令にも波及します。' };
    }
    // 分岐
    const ins = ['ADD R1, R2, R3', 'SUB R4, R5, R6', 'BEQ R1, R4, L1（分岐成立）', 'AND …（破棄）', 'OR …（破棄）', 'L1: ADD R7, R8, R9', 'SUB …'];
    ins.forEach((name, i) => {
      let cells;
      if (i <= 2) cells = ST.map((st, k) => ({ c: i + 1 + k, st }));
      else if (i <= 4) cells = ST.slice(0, i === 3 ? 2 : 1).map((st, k) => ({ c: i + 1 + k, st: 'x' + st }));
      else cells = ST.map((st, k) => ({ c: i + 1 + k, st }));
      rows.push({ name: 'I' + (i + 1) + '　' + name, cells, flush: i === 3 || i === 4, branch: i === 2 });
    });
    return { rows, note: '分岐命令（I3）の行き先はEX（5クロック目）で確定します。それまでに読み込んだI4・I5は無駄になって破棄され、2クロック分の損失（分岐ペナルティ）が出ます。分岐予測や遅延分岐で損失を減らします。' };
  }

  APL.registerLab('pipeline', {
    mount(root) {
      let mode = 'ideal', n = 6, fwd = false, cyc = 1, total = 10, data = null;
      const note = h('p', { class: 'small' });
      const canvas = h('div', { class: 'canvas scroll' });
      const now = h('div', { class: 'panel' });
      const formula = h('div', { class: 'panel' });
      const nSl = APL.slider({ label: '命令数 n', min: 1, max: 12, value: n, onInput: (v) => { n = v; rebuild(); } });
      const fwdBox = h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { fwd = e.target.checked; rebuild(); } }), 'フォワーディングあり');
      const stepper = APL.stepper({ total: () => total, title: (i) => (i + 1) + 'クロック目', onStep: (i) => { cyc = i + 1; draw(); }, delay: () => 900 });

      root.appendChild(h('div', { class: 'toolbar' },
        APL.segmented({ label: '場面', value: 'ideal', items: [{ value: 'ideal', label: 'ハザードなし' }, { value: 'data', label: 'データハザード' }, { value: 'ctrl', label: '制御ハザード（分岐）' }], onChange: (v) => { mode = v; rebuild(); } }),
        fwdBox));
      root.appendChild(h('div', { style: { maxWidth: '520px' } }, nSl));
      root.appendChild(note);
      root.appendChild(stepper.el);
      root.appendChild(canvas);
      root.appendChild(h('div', { class: 'grid2', style: { marginTop: '14px' } }, now, formula));
      stepper.bindKeys(root);

      function rebuild() {
        nSl.style.display = mode === 'ideal' ? '' : 'none';
        fwdBox.style.display = mode === 'data' ? '' : 'none';
        data = schedule(mode, n, fwd);
        total = Math.max(...data.rows.map((r) => Math.max(...r.cells.map((c) => c.c))));
        note.textContent = data.note;
        stepper.reset();
        drawFormula();
      }
      function color(st) {
        const k = ST.indexOf(st.replace(/^x/, ''));
        return k >= 0 ? APL.C[k] : '#ddd';
      }
      function draw() {
        const rows = data.rows;
        const cw = 50, rh = 34, lx = mode === 'ideal' ? 50 : 250, top = 30;
        const W = lx + total * cw + 10, H = top + rows.length * rh + 10;
        const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, style: `min-width:${Math.min(W, 900)}px;max-width:${Math.round(W * 1.35)}px`, role: 'img', 'aria-label': 'パイプラインの図' });
        for (let c = 1; c <= total; c++) {
          const x = lx + (c - 1) * cw;
          if (c === cyc) svg.appendChild(s('rect', { x, y: 4, width: cw, height: H - 8, fill: 'var(--marker)' }));
          svg.appendChild(s('text', { class: 'ax-tick', x: x + cw / 2, y: 20, 'text-anchor': 'middle' }, c));
        }
        rows.forEach((r, i) => {
          const y = top + i * rh;
          svg.appendChild(s('text', { class: 'svg-text' + (r.flush ? ' sub' : ''), x: 6, y: y + 21 }, r.name));
          r.cells.forEach((cell) => {
            const x = lx + (cell.c - 1) * cw;
            const future = cell.c > cyc;
            if (cell.st === 'stall') {
              svg.appendChild(s('rect', { x: x + 3, y: y + 4, width: cw - 6, height: rh - 8, fill: '#fff', stroke: '#9a9a9a', 'stroke-dasharray': '3 3', opacity: future ? 0.25 : 1 }));
              svg.appendChild(s('text', { class: 'svg-text sub', x: x + cw / 2, y: y + 21, 'text-anchor': 'middle', opacity: future ? 0.25 : 1 }, '待ち'));
              return;
            }
            const flushed = cell.st[0] === 'x';
            const name = cell.st.replace(/^x/, '');
            const fill = color(cell.st);
            svg.appendChild(s('rect', { x: x + 3, y: y + 4, width: cw - 6, height: rh - 8, rx: 3, fill: flushed ? '#fff' : fill, stroke: flushed ? '#9a9a9a' : 'none', opacity: future ? 0.18 : 1 }));
            svg.appendChild(s('text', { x: x + cw / 2, y: y + 21, 'text-anchor': 'middle', class: 'pkt-text', fill: flushed ? '#8c8c8c' : APL.onColor(fill), opacity: future ? 0.3 : 1, 'text-decoration': flushed ? 'line-through' : null }, name));
          });
        });
        APL.clear(canvas).appendChild(svg);
        // 現在のクロック
        APL.clear(now);
        now.appendChild(h('h3', null, cyc + 'クロック目に各ステージにいる命令'));
        const at = {};
        data.rows.forEach((r) => r.cells.forEach((c) => { if (c.c === cyc) at[c.st.replace(/^x/, '')] = (at[c.st.replace(/^x/, '')] || []).concat([r.name.split('　')[0] + (c.st[0] === 'x' ? '（破棄）' : '')]); }));
        now.appendChild(APL.table(['ステージ', '命令'], ST.map((st) => ['<b>' + st + '</b> ' + STN[st], (at[st] || ['—']).join('、')])));
        const stalls = data.rows.flatMap((r) => r.cells).filter((c) => c.st === 'stall' && c.c === cyc).length;
        if (stalls) now.appendChild(h('p', { class: 'small', style: { color: 'var(--shu)', margin: '6px 0 0' } }, 'このクロックは待ち（ストール）が発生しています。'));
      }
      function drawFormula() {
        APL.clear(formula);
        formula.appendChild(h('h3', null, '実行に必要なクロック数'));
        const k = 5;
        const done = data.rows.filter((r) => !r.flush).length;
        if (mode === 'ideal') {
          formula.appendChild(h('p', { html: 'パイプラインあり：<span class="formula">段数 + 命令数 − 1</span> = ' + k + ' + ' + n + ' − 1 = <b>' + (k + n - 1) + 'クロック</b>' }));
          formula.appendChild(h('p', { html: 'パイプラインなし：<span class="formula">段数 × 命令数</span> = ' + k + ' × ' + n + ' = ' + k * n + 'クロック' }));
          formula.appendChild(h('p', { class: 'small muted' }, '命令数が多いほど、1命令あたりほぼ1クロック（CPI≒1）に近づきます。'));
        } else {
          formula.appendChild(h('p', { html: '完了する命令 ' + done + '個に <b>' + total + 'クロック</b>。ハザードがなければ ' + (k + done - 1) + 'クロックで済みます（損失 ' + (total - (k + done - 1)) + 'クロック）。' }));
        }
      }
      rebuild();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li><b class="key">パイプライン</b>は命令の処理をステージに分け、複数の命令を少しずつずらして同時に処理する。</li>' +
      '<li>段数 k、命令数 n、1ステージ t のとき、所要時間は <span class="formula">(k + n − 1) × t</span>。</li>' +
      '<li><b class="key">データハザード</b>：前の命令の結果を使う命令が待たされる。フォワーディングで緩和。</li>' +
      '<li><b class="key">制御ハザード</b>：分岐先が決まるまで後続の命令が確定しない。<b class="key">分岐予測</b>・投機実行・遅延分岐で緩和。</li>' +
      '<li>構造ハザード：同じ資源（メモリなど）を同時に使おうとして競合する。</li>' +
      '<li><b class="key">スーパスカラ</b>は複数のパイプラインで同時に複数命令を実行、スーパパイプラインは段数を細かくしてクロックを上げる。VLIWはコンパイラが並列実行できる命令を1語にまとめる。</li>' +
      '</ul>',
  });
})();
