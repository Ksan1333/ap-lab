/* 論理回路 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const ON = 'var(--ai)', OFF = '#b5b5b5';

  /* ゲート記号（中心 y、左端 x）。出力端の x を返す */
  function gate(g, kind, x, y, val) {
    const st = { fill: '#fff', stroke: 'var(--ink)', 'stroke-width': 1.8 };
    let out = x + 44;
    const orPath = `M${x} ${y - 18} Q${x + 14} ${y} ${x} ${y + 18} Q${x + 30} ${y + 18} ${x + 46} ${y} Q${x + 30} ${y - 18} ${x} ${y - 18} Z`;
    if (kind === 'AND' || kind === 'NAND') { g.appendChild(s('path', Object.assign({ d: `M${x} ${y - 18} H${x + 24} A18 18 0 0 1 ${x + 24} ${y + 18} H${x} Z` }, st))); out = x + 42; }
    if (kind === 'OR' || kind === 'NOR' || kind === 'XOR') { g.appendChild(s('path', Object.assign({ d: orPath }, st))); out = x + 46; }
    if (kind === 'XOR') g.appendChild(s('path', { d: `M${x - 7} ${y - 18} Q${x + 7} ${y} ${x - 7} ${y + 18}`, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.8 }));
    if (kind === 'NOT') { g.appendChild(s('path', Object.assign({ d: `M${x} ${y - 15} L${x + 30} ${y} L${x} ${y + 15} Z` }, st))); out = x + 30; }
    if (kind === 'NAND' || kind === 'NOR' || kind === 'NOT') { g.appendChild(s('circle', Object.assign({ cx: out + 4.5, cy: y, r: 4.5 }, st))); out += 9; }
    if (val != null) g.appendChild(s('text', { x: x + 14, y: y + 4, class: 'svg-text sub', 'text-anchor': 'middle', style: 'font-size:10px' }, kind));
    return out;
  }
  function wire(g, pts, v) {
    g.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: v ? ON : OFF, 'stroke-width': v ? 3 : 2, 'stroke-linejoin': 'round' }));
  }
  function dot(g, x, y, v) { g.appendChild(s('circle', { cx: x, cy: y, r: 3.5, fill: v ? ON : OFF })); }
  function toggle(label, get, set, redraw) {
    const b = h('button', { type: 'button', class: 'bitbox', onclick: () => { set(get() ? 0 : 1); redraw(); } });
    const upd = () => { b.textContent = String(get()); b.classList.toggle('on', !!get()); b.setAttribute('aria-pressed', get() ? 'true' : 'false'); b.setAttribute('aria-label', '入力' + label + '：' + get()); };
    upd();
    return { el: h('div', { class: 'bitcol' }, h('span', { style: { fontSize: '13px', color: 'var(--ink)' } }, label), b), upd };
  }

  APL.registerLab('logic', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'gates', label: '基本ゲート', render: gatesTab },
        { id: 'adder', label: '半加算器・全加算器', render: adderTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li>AND：両方1なら1。OR：どちらか1なら1。<b class="key">XOR</b>（排他的論理和）：異なれば1。NAND・NORはそれぞれの否定。</li>' +
      '<li><b class="key">NAND</b>（またはNOR）だけで、すべての論理回路を作れる。</li>' +
      '<li><b class="key">半加算器</b>：和 S = A XOR B、桁上がり C = A AND B。下の桁からの桁上がりを考えない。</li>' +
      '<li><b class="key">全加算器</b>：半加算器2つとOR1つで作る。下位からの桁上がり Cin も足す。nビットの加算は全加算器をn個つなぐ。</li>' +
      '<li>ド・モルガンの法則：<span class="formula">NOT(A AND B) = (NOT A) OR (NOT B)</span>、<span class="formula">NOT(A OR B) = (NOT A) AND (NOT B)</span>。</li>' +
      '<li>フリップフロップは1ビットを記憶する順序回路。SRAMやレジスタに使われる。</li>' +
      '</ul>',
  });

  function gatesTab(el) {
    let A = 1, B = 0;
    const tA = toggle('A', () => A, (v) => { A = v; }, draw);
    const tB = toggle('B', () => B, (v) => { B = v; }, draw);
    const grid = h('div', { class: 'grid3' });
    el.appendChild(h('div', { class: 'row' }, h('span', { class: 'small muted' }, '入力を押して切り替え：'), tA.el, tB.el));
    el.appendChild(h('div', { style: { marginTop: '12px' } }, grid));
    const F = {
      AND: (a, b) => a & b, OR: (a, b) => a | b, XOR: (a, b) => a ^ b,
      NAND: (a, b) => 1 - (a & b), NOR: (a, b) => 1 - (a | b), NOT: (a) => 1 - a,
    };
    function draw() {
      tA.upd(); tB.upd();
      APL.clear(grid);
      Object.keys(F).forEach((k) => {
        const out = F[k](A, B);
        const svg = s('svg', { viewBox: '0 0 220 90', role: 'img', 'aria-label': k + 'ゲート、出力' + out });
        const g = s('g');
        svg.appendChild(g);
        const ox = gate(g, k, 80, 45);
        if (k === 'NOT') { wire(g, [[20, 45], [80, 45]], A); g.appendChild(s('text', { x: 8, y: 49, class: 'svg-text b' }, 'A')); }
        else {
          const ix = k === 'AND' || k === 'NAND' ? 80 : 84;
          wire(g, [[20, 36], [ix, 36]], A); wire(g, [[20, 54], [ix, 54]], B);
          g.appendChild(s('text', { x: 8, y: 40, class: 'svg-text b' }, 'A'));
          g.appendChild(s('text', { x: 8, y: 58, class: 'svg-text b' }, 'B'));
        }
        wire(g, [[ox, 45], [180, 45]], out);
        g.appendChild(s('text', { x: 186, y: 50, class: 'svg-text b', style: 'font-size:16px' }, String(out)));
        const rows = (k === 'NOT' ? [[0], [1]] : [[0, 0], [0, 1], [1, 0], [1, 1]]).map((r) => ({
          cells: r.concat([F[k](r[0], r[1])]).map(String),
          cls: (k === 'NOT' ? r[0] === A : r[0] === A && r[1] === B) ? 'match' : '',
        }));
        grid.appendChild(h('div', { class: 'panel' }, h('h3', null, k), h('div', { class: 'canvas', style: { border: 0 } }, svg),
          APL.table(k === 'NOT' ? ['A', '出力'] : ['A', 'B', '出力'], rows, { cls: 'compact mono' })));
      });
    }
    draw();
  }

  function adderTab(el) {
    let A = 1, B = 1, C = 0, full = true;
    const tA = toggle('A', () => A, (v) => { A = v; }, draw);
    const tB = toggle('B', () => B, (v) => { B = v; }, draw);
    const tC = toggle('Cin', () => C, (v) => { C = v; }, draw);
    const fig = h('div', { class: 'canvas scroll' });
    const tbl = h('div');
    const res = h('p', { class: 'result' });
    el.appendChild(h('div', { class: 'toolbar' },
      APL.segmented({ label: '回路', value: 'full', items: [{ value: 'half', label: '半加算器' }, { value: 'full', label: '全加算器' }], onChange: (v) => { full = v === 'full'; draw(); } }),
      tA.el, tB.el, tC.el));
    el.appendChild(fig);
    el.appendChild(res);
    el.appendChild(tbl);
    function draw() {
      tA.upd(); tB.upd(); tC.upd();
      tC.el.style.visibility = full ? 'visible' : 'hidden';
      const c = full ? C : 0;
      const s1 = A ^ B, c1 = A & B, S = s1 ^ c, c2 = s1 & c, Co = c1 | c2;
      const svg = s('svg', { viewBox: full ? '0 0 640 270' : '0 0 420 200', style: 'min-width:' + (full ? 560 : 380) + 'px', role: 'img', 'aria-label': (full ? '全加算器' : '半加算器') + 'の回路図' });
      const g = s('g');
      svg.appendChild(g);
      const lab = (x, y, t, v) => { g.appendChild(s('text', { x, y, class: 'svg-text b' }, t + (v != null ? ' = ' + v : ''))); };
      // 入力
      lab(8, 54, 'A', A); lab(8, 124, 'B', B);
      // 半加算器1：XOR(A,B) 上、AND(A,B) 下
      wire(g, [[60, 50], [158, 50]], A); wire(g, [[100, 50], [100, 130], [146, 130]], A); dot(g, 100, 50, A);
      wire(g, [[60, 120], [120, 120], [120, 68], [158, 68]], B); wire(g, [[120, 120], [120, 148], [146, 148]], B); dot(g, 120, 120, B);
      const xo = gate(g, 'XOR', 154, 59);
      const ao = gate(g, 'AND', 146, 139);
      g.appendChild(s('rect', { x: 90, y: 22, width: 128, height: 150, fill: 'none', stroke: '#9a9a9a', 'stroke-dasharray': '4 4' }));
      g.appendChild(s('text', { x: 94, y: 18, class: 'svg-text sub' }, '半加算器'));
      if (!full) {
        wire(g, [[xo, 59], [330, 59]], s1); lab(338, 64, 'S', s1);
        wire(g, [[ao, 139], [330, 139]], c1); lab(338, 144, 'C', c1);
      } else {
        lab(8, 224, 'Cin', C);
        // 半加算器2：XOR(s1,Cin), AND(s1,Cin)
        wire(g, [[xo, 59], [389, 59]], s1); wire(g, [[330, 59], [330, 202], [376, 202]], s1); dot(g, 330, 59, s1);
        wire(g, [[70, 220], [350, 220], [350, 77], [389, 77]], C); wire(g, [[350, 220], [376, 220]], C); dot(g, 350, 220, C);
        const xo2 = gate(g, 'XOR', 384, 68);
        const ao2 = gate(g, 'AND', 376, 211);
        g.appendChild(s('rect', { x: 318, y: 30, width: 130, height: 205, fill: 'none', stroke: '#9a9a9a', 'stroke-dasharray': '4 4' }));
        g.appendChild(s('text', { x: 322, y: 26, class: 'svg-text sub' }, '半加算器'));
        wire(g, [[xo2, 68], [600, 68]], S); lab(560, 58, 'S', S);
        // OR(c1, c2)
        wire(g, [[ao, 139], [500, 139], [500, 156], [524, 156]], c1);
        wire(g, [[ao2, 211], [500, 211], [500, 174], [524, 174]], c2);
        const oo = gate(g, 'OR', 520, 165);
        wire(g, [[oo, 165], [600, 165]], Co); lab(560, 192, 'Cout', Co);
        g.appendChild(s('text', { x: 236, y: 124, class: 'svg-text sub' }, 'c1 = ' + c1));
        g.appendChild(s('text', { x: 236, y: 52, class: 'svg-text sub' }, 's1 = ' + s1));
      }
      APL.clear(fig).appendChild(svg);
      res.innerHTML = full
        ? A + ' + ' + B + ' + ' + C + ' = <b>' + (A + B + C) + '</b>（2進で <b class="mono">' + Co + S + '</b>：Cout=' + Co + '、S=' + S + '）'
        : A + ' + ' + B + ' = <b>' + (A + B) + '</b>（2進で <b class="mono">' + c1 + s1 + '</b>：C=' + c1 + '、S=' + s1 + '）';
      const rows = [];
      if (full) {
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (let ci = 0; ci < 2; ci++) {
          const sum = a + b + ci;
          rows.push({ cells: [a, b, ci, sum >> 1, sum & 1].map(String), cls: a === A && b === B && ci === C ? 'match' : '' });
        }
        APL.clear(tbl).appendChild(APL.table(['A', 'B', 'Cin', 'Cout', 'S'], rows, { cls: 'compact mono' }));
      } else {
        for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) rows.push({ cells: [a, b, a & b, a ^ b].map(String), cls: a === A && b === B ? 'match' : '' });
        APL.clear(tbl).appendChild(APL.table(['A', 'B', 'C（桁上がり）', 'S（和）'], rows, { cls: 'compact mono' }));
      }
    }
    draw();
  }
})();
