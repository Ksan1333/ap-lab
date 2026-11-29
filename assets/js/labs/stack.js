/* スタックと逆ポーランド記法 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const PREC = { '+': 1, '-': 1, '*': 2, '/': 2 };
  const SYM = { '*': '×', '/': '÷', '+': '+', '-': '−' };

  function tokenize(src) {
    const t = [];
    const re = /\s*(\d+|[()+\-*/])/y;
    let m, pos = 0;
    while (pos < src.length) {
      re.lastIndex = pos;
      m = re.exec(src);
      if (!m) { if (/^\s*$/.test(src.slice(pos))) break; throw new Error('使えない文字があります：' + src.slice(pos, pos + 3)); }
      t.push(m[1]);
      pos = re.lastIndex;
    }
    return t;
  }

  function build(src) {
    const tokens = tokenize(src);
    const steps = [];
    const ops = [], out = [];
    const sym = (x) => SYM[x] || x;
    steps.push({ ph: 1, ops: [], out: [], note: '中置記法を、スタックを使って後置記法（逆ポーランド記法）に変換します。数は出力へ、演算子はスタックへ。' });
    tokens.forEach((tk) => {
      if (/^\d+$/.test(tk)) { out.push(tk); steps.push({ ph: 1, tk, ops: ops.slice(), out: out.slice(), note: '数 ' + tk + ' はそのまま出力' }); }
      else if (tk === '(') { ops.push(tk); steps.push({ ph: 1, tk, ops: ops.slice(), out: out.slice(), note: '「(」はスタックに積む' }); }
      else if (tk === ')') {
        while (ops.length && ops[ops.length - 1] !== '(') { out.push(ops.pop()); steps.push({ ph: 1, tk, ops: ops.slice(), out: out.slice(), note: '「)」まで：演算子 ' + sym(out[out.length - 1]) + ' を取り出して出力' }); }
        if (!ops.length) throw new Error('かっこの対応が取れていません');
        ops.pop();
        steps.push({ ph: 1, tk, ops: ops.slice(), out: out.slice(), note: '対応する「(」を捨てる' });
      } else {
        while (ops.length && ops[ops.length - 1] !== '(' && PREC[ops[ops.length - 1]] >= PREC[tk]) {
          out.push(ops.pop());
          steps.push({ ph: 1, tk, ops: ops.slice(), out: out.slice(), note: 'スタックの上の ' + sym(out[out.length - 1]) + ' は ' + sym(tk) + ' 以上の優先順位なので先に出力' });
        }
        ops.push(tk);
        steps.push({ ph: 1, tk, ops: ops.slice(), out: out.slice(), note: '演算子 ' + sym(tk) + ' をスタックに積む' });
      }
    });
    while (ops.length) {
      const o = ops.pop();
      if (o === '(') throw new Error('かっこの対応が取れていません');
      out.push(o);
      steps.push({ ph: 1, ops: ops.slice(), out: out.slice(), note: '最後に、スタックに残った ' + sym(o) + ' を出力' });
    }
    const rpn = out.slice();
    // 計算
    const st = [];
    steps.push({ ph: 2, rpn, idx: -1, st: [], note: '後置記法を左から読み、数は積み、演算子が来たら上の2つを取り出して計算し、結果を積みます。' });
    rpn.forEach((tk, idx) => {
      if (/^\d+$/.test(tk)) { st.push(Number(tk)); steps.push({ ph: 2, rpn, idx, st: st.slice(), note: tk + ' を積む（push）' }); }
      else {
        if (st.length < 2) throw new Error('式が正しくありません');
        const b = st.pop(), a = st.pop();
        let v;
        if (tk === '+') v = a + b; else if (tk === '-') v = a - b; else if (tk === '*') v = a * b; else { if (b === 0) throw new Error('0で割っています'); v = a / b; }
        v = Math.round(v * 1e6) / 1e6;
        st.push(v);
        steps.push({ ph: 2, rpn, idx, st: st.slice(), note: a + ' と ' + b + ' を取り出し（pop）、' + a + ' ' + sym(tk) + ' ' + b + ' = ' + v + ' を積む' });
      }
    });
    if (st.length !== 1) throw new Error('式が正しくありません');
    steps.push({ ph: 2, rpn, idx: rpn.length, st: st.slice(), note: '答え：' + st[0], done: true });
    return { steps, rpn };
  }

  APL.registerLab('stack', {
    mount(root) {
      let data = { steps: [], rpn: [] };
      const inp = h('input', { type: 'text', value: '(2+3)*(7-4)', style: { width: '14em' }, 'aria-label': '式' });
      const err = h('p', { class: 'err', 'aria-live': 'polite' });
      const view = h('div', { class: 'grid2' });
      const note = h('div', { class: 'explain' });
      const stepper = APL.stepper({ total: () => data.steps.length, title: (i) => (data.steps[i].ph === 1 ? '変換' : '計算'), onStep: draw, delay: () => 1100 });
      function load() {
        try { data = build(inp.value); err.textContent = ''; stepper.reset(); }
        catch (e) { err.textContent = e.message; }
      }
      inp.addEventListener('change', load);
      root.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, '式', inp), h('button', { class: 'btn small primary', type: 'button', onclick: load }, '読み込む'),
        ['(2+3)*(7-4)', '2+3*4-8/2', '(1+2)*3-4/(5-3)', '8-(3-1)*2'].map((x) => h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = x; load(); } }, x))));
      root.appendChild(h('p', { class: 'note' }, '整数と + − × ÷（* と /）、かっこが使えます。'));
      root.appendChild(err);
      root.appendChild(stepper.el);
      root.appendChild(note);
      root.appendChild(view);
      stepper.bindKeys(root);

      function stackSvg(items, label) {
        const H = 230, bh = 30;
        const svg = s('svg', { viewBox: `0 0 220 ${H + 26}`, role: 'img', 'aria-label': label + '：' + (items.length ? items.join(', ') : '空') });
        svg.appendChild(s('path', { d: `M50 20 V${H} H170 V20`, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2 }));
        items.forEach((v, k) => {
          const y = H - (k + 1) * bh - 2;
          const top = k === items.length - 1;
          svg.appendChild(s('rect', { x: 56, y, width: 108, height: bh - 4, rx: 3, fill: top ? 'var(--ai-2)' : '#fff', stroke: top ? 'var(--ai)' : 'var(--ink)', 'stroke-width': top ? 2 : 1.2 }));
          svg.appendChild(s('text', { x: 110, y: y + 19, 'text-anchor': 'middle', class: 'svg-text b' }, SYM[v] || v));
        });
        if (items.length) svg.appendChild(s('text', { x: 176, y: H - items.length * bh + 14, class: 'svg-text sub' }, '← 先頭'));
        svg.appendChild(s('text', { x: 110, y: H + 20, 'text-anchor': 'middle', class: 'svg-text sub' }, label));
        return svg;
      }
      function draw(i) {
        const st = data.steps[i];
        APL.clear(note).appendChild(h('h4', null, st.ph === 1 ? '手順1：後置記法に変換' : '手順2：スタックで計算'));
        note.appendChild(h('p', null, st.note));
        APL.clear(view);
        if (st.ph === 1) {
          view.appendChild(h('div', { class: 'canvas' }, stackSvg(st.ops, '演算子のスタック')));
          view.appendChild(h('div', { class: 'panel' }, h('h3', null, '出力（後置記法）'),
            h('p', { class: 'bigout' }, st.out.length ? st.out.map((x) => SYM[x] || x).join(' ') : '（まだなし）'),
            st.tk ? h('p', { class: 'small muted' }, '読んだ記号：' + (SYM[st.tk] || st.tk)) : null));
        } else {
          view.appendChild(h('div', { class: 'canvas' }, stackSvg(st.st, '計算用のスタック')));
          const line = h('p', { class: 'bigout' });
          st.rpn.forEach((x, k) => line.appendChild(h('span', { style: { padding: '0 4px', background: k === st.idx ? 'var(--marker)' : '', color: k < st.idx || st.done ? 'var(--ink-3)' : '' } }, SYM[x] || x)));
          view.appendChild(h('div', { class: 'panel' }, h('h3', null, '後置記法を左から読む'), line, st.done ? h('div', { class: 'okmsg' }, '答え：' + st.st[0]) : null));
        }
      }
      load();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li><b class="key">スタック</b>は後入れ先出し（LIFO）。積む操作がプッシュ、取り出す操作がポップ。関数呼出しの戻り先や式の計算に使う。</li>' +
      '<li><b class="key">キュー</b>は先入れ先出し（FIFO）。印刷待ちやプロセスの実行待ちに使う。</li>' +
      '<li>逆ポーランド記法（<b class="key">後置記法</b>）は演算子を後ろに書く：(A+B)×(C−D) → AB+CD−×。かっこが不要で、スタック1本で左から計算できる。</li>' +
      '<li>変換では、数は出力へ、演算子はスタックへ。スタック上に<b class="key">優先順位が同じか高い演算子</b>があれば先に出力する。「)」が来たら「(」まで出力する。</li>' +
      '<li>2分木で表した式を<b class="key">後行順（帰りがけ順）</b>でたどると後置記法、先行順だと前置記法、中間順だと中置記法になる。</li>' +
      '</ul>',
  });
})();
