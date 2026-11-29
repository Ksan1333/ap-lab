/* 排他制御とデッドロック */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('deadlock', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'race', label: '更新の消失（排他制御）', render: raceTab },
        { id: 'dead', label: 'デッドロック', render: deadTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li>2つのプロセスが同じデータを「読む → 計算する → 書く」と、間に割り込まれたとき、後から書いた値で先の更新が消える（<b class="key">更新の消失</b>）。</li>' +
      '<li><b class="key">排他制御</b>：ロック（セマフォ）を取ったプロセスだけが共有データを使い、他のプロセスはロックが外れるまで待つ。</li>' +
      '<li>セマフォは資源の残り数を表す変数で、<b class="key">P操作</b>で1減らして資源を取り（0なら待つ）、<b class="key">V操作</b>で1増やして返す。</li>' +
      '<li><b class="key">デッドロック</b>：複数のプロセスが、互いに相手の持つ資源を待ち続けて、どれも進めなくなる状態。資源割当てグラフに閉路（輪）ができる。</li>' +
      '<li>防ぎ方：全プロセスで<b class="key">資源を取る順番をそろえる</b>、必要な資源をまとめて確保する、待ち時間に上限を設ける。起きたら、どれかのプロセスを取り消して資源を放させる。</li>' +
      '</ul>',
  });

  const btnRow = (...kids) => h('div', { class: 'toolbar' }, kids);

  /* ---------- 更新の消失 ---------- */
  function raceTab(el) {
    const START = 100;
    const DEF = { P1: { d: +10, name: '入金 ＋10' }, P2: { d: -30, name: '出金 −30' } };
    let lockOn = false, st;
    const prog = () => (lockOn ? ['lock', 'read', 'calc', 'write', 'unlock'] : ['read', 'calc', 'write']);
    const TEXT = { lock: 'ロックを取る（P操作）', read: '残高を読む', calc: '手元で計算する', write: '残高に書き込む', unlock: 'ロックを外す（V操作）' };
    const box = h('div');
    const reset = () => { st = { X: START, owner: null, log: [], P: { P1: { pc: 0, v: null, wait: false }, P2: { pc: 0, v: null, wait: false } } }; draw(); };
    function step(id) {
      const p = st.P[id], code = prog();
      if (p.pc >= code.length) return;
      const op = code[p.pc];
      let note = '';
      if (op === 'lock') {
        if (st.owner && st.owner !== id) { p.wait = true; st.log.push([id, TEXT.lock, '— ' + st.owner + 'がロック中なので待つ', st.X]); draw(); return; }
        st.owner = id; p.wait = false; note = 'ロックを取った';
      } else if (op === 'read') { p.v = st.X; note = '手元の値 ＝ ' + p.v; }
      else if (op === 'calc') { p.v += DEF[id].d; note = '手元の値 ＝ ' + p.v; }
      else if (op === 'write') { st.X = p.v; note = '残高 ＝ ' + st.X; }
      else if (op === 'unlock') { st.owner = null; note = 'ロックを外した'; }
      p.pc++;
      st.log.push([id, TEXT[op], note, st.X]);
      draw();
    }
    function run(seq) { reset(); seq.forEach(step); }
    el.appendChild(h('p', { class: 'small muted' }, '口座の残高（共有データ）100円に、P1が10円を入金し、P2が30円を出金します。正しい結果は 80円です。'));
    el.appendChild(btnRow(
      APL.segmented({ label: '排他制御', value: 'off', items: [{ value: 'off', label: '排他制御なし' }, { value: 'on', label: 'ロックを使う' }], onChange: (v) => { lockOn = v === 'on'; reset(); } }),
      h('button', { class: 'btn small', type: 'button', onclick: () => reset() }, '最初から')));
    el.appendChild(btnRow(
      h('button', { class: 'btn primary', type: 'button', onclick: () => step('P1') }, 'P1を1手進める'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => step('P2') }, 'P2を1手進める'),
      h('button', { class: 'btn', type: 'button', onclick: () => run(lockOn ? ['P1', 'P1', 'P2', 'P1', 'P2', 'P1', 'P2', 'P1', 'P2', 'P2', 'P2', 'P2', 'P2'] : ['P1', 'P2', 'P1', 'P2', 'P1', 'P2']) }, '交互に進める'),
      h('button', { class: 'btn', type: 'button', onclick: () => run(['P1', 'P1', 'P1', 'P1', 'P1', 'P2', 'P2', 'P2', 'P2', 'P2']) }, 'P1を終えてからP2')));
    el.appendChild(box);
    function draw() {
      const code = prog();
      const col = (id) => {
        const p = st.P[id];
        const done = p.pc >= code.length;
        return h('div', { class: 'panel' },
          h('h3', null, id + '：' + DEF[id].name, h('small', null, done ? '終了' : p.wait ? '待ち' : '実行できる')),
          h('ol', { class: 'prog' }, code.map((op, k) => h('li', { class: k === p.pc ? (p.wait ? 'cur wait' : 'cur') : k < p.pc ? 'done' : '' }, TEXT[op]))),
          h('p', { class: 'small' }, '手元の値：' + (p.v == null ? '—' : p.v)));
      };
      const fin = st.P.P1.pc >= code.length && st.P.P2.pc >= code.length;
      APL.clear(box).append(
        h('div', { class: 'grid3' }, col('P1'),
          h('div', { class: 'panel', style: { textAlign: 'center' } }, h('h3', { style: { justifyContent: 'center' } }, '共有データ'),
            h('p', null, '残高'), h('p', { class: 'bigval' }, st.X + '円'),
            lockOn ? h('p', { class: 'small' }, 'ロック：' + (st.owner ? st.owner + 'が持っている' : '空き')) : null),
          col('P2')),
        fin ? (st.X === 80 ? h('p', { class: 'verdict ok' }, '残高 80円：正しい結果') : h('p', { class: 'verdict ng' }, '残高 ' + st.X + '円：' + (st.X === 70 ? 'P1の入金（＋10）' : 'P2の出金（−30）') + 'が消えた。先に読んだ古い値をもとに、後から書き込んで上書きしたため'))
          : h('p', { class: 'small muted' }, lockOn ? 'ロックを使うと、相手がロック中の間は待つので、読んでから書くまでの間に割り込まれません。' : '両方が書き込む前に、両方が「残高を読む」と、どちらかの更新が消えます。'),
        st.log.length ? h('div', { class: 'tbl-wrap' }, APL.table(['順', 'プロセス', '操作', '結果', '残高'], st.log.map((r, k) => [k + 1, r[0], r[1], r[2], r[3]]), { cls: 'compact' })) : null);
    }
    reset();
  }

  /* ---------- デッドロック ---------- */
  function deadTab(el) {
    let same = false, st;
    const progs = () => ({ P1: ['A', 'B', 'work', '-B', '-A'], P2: same ? ['A', 'B', 'work', '-B', '-A'] : ['B', 'A', 'work', '-A', '-B'] });
    const text = (op) => (op === 'work' ? '処理する' : op[0] === '-' ? '資源' + op[1] + 'を放す' : '資源' + op + 'を取る');
    const box = h('div');
    const fig = h('div', { class: 'canvas', style: { maxWidth: '760px' } });
    const reset = () => { st = { owner: { A: null, B: null }, P: { P1: { pc: 0, wait: null }, P2: { pc: 0, wait: null } }, log: [] }; draw(); };
    function step(id) {
      const p = st.P[id], code = progs()[id];
      if (p.pc >= code.length) return;
      const op = code[p.pc];
      if (op === 'A' || op === 'B') {
        const o = st.owner[op];
        if (o && o !== id) { p.wait = op; st.log.push([id, text(op), op + 'は' + o + 'が持っているので待つ']); draw(); return; }
        st.owner[op] = id; p.wait = null; st.log.push([id, text(op), '取った']);
      } else if (op[0] === '-') { st.owner[op[1]] = null; st.log.push([id, text(op), '放した']); }
      else st.log.push([id, text(op), '']);
      p.pc++;
      draw();
    }
    function run(seq) { reset(); seq.forEach(step); }
    el.appendChild(h('p', { class: 'small muted' }, 'P1とP2が、資源A（例：顧客表）と資源B（例：在庫表）の両方を使う処理をします。資源は一度に1つのプロセスしか持てません。'));
    el.appendChild(btnRow(
      APL.segmented({ label: 'P2が資源を取る順番', value: 'rev', items: [{ value: 'rev', label: 'P2はB→Aの順（P1と逆）' }, { value: 'same', label: 'P2もA→Bの順（そろえる）' }], onChange: (v) => { same = v === 'same'; reset(); } }),
      h('button', { class: 'btn small', type: 'button', onclick: () => reset() }, '最初から')));
    el.appendChild(btnRow(
      h('button', { class: 'btn primary', type: 'button', onclick: () => step('P1') }, 'P1を1手進める'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => step('P2') }, 'P2を1手進める'),
      h('button', { class: 'btn', type: 'button', onclick: () => run(['P1', 'P2', 'P1', 'P2']) }, '交互に進める')));
    el.appendChild(fig);
    el.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } },
      h('span', null, h('i', { style: { background: 'var(--ink)' } }), '資源 → プロセス：持っている'),
      h('span', null, h('i', { style: { background: 'var(--ng)' } }), 'プロセス → 資源：待っている（点線）')));
    el.appendChild(box);

    function draw() {
      const code = progs();
      const w1 = st.P.P1.wait, w2 = st.P.P2.wait;
      const dead = !!(w1 && w2 && st.owner[w1] === 'P2' && st.owner[w2] === 'P1');
      const fin = st.P.P1.pc >= code.P1.length && st.P.P2.pc >= code.P2.length;
      // 資源割当てグラフ
      const svg = s('svg', { viewBox: '0 0 640 230', role: 'img', 'aria-label': '資源割当てグラフ' });
      svg.appendChild(s('defs', null,
        s('marker', { id: 'dlk1', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ink)' })),
        s('marker', { id: 'dlk2', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ng)' }))));
      const POS = { P1: [120, 115], P2: [520, 115], A: [320, 45], B: [320, 185] };
      const edge = (from, to, wait) => {
        const [x1, y1] = POS[from], [x2, y2] = POS[to];
        const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len;
        const r1 = from[0] === 'P' ? 40 : 30, r2 = to[0] === 'P' ? 42 : 32;
        svg.appendChild(s('line', { x1: x1 + ux * r1, y1: y1 + uy * r1, x2: x2 - ux * r2, y2: y2 - uy * r2, stroke: wait || dead ? 'var(--ng)' : 'var(--ink)', 'stroke-width': dead ? 3.4 : 2.2, 'stroke-dasharray': wait ? '7 5' : null, 'marker-end': wait || dead ? 'url(#dlk2)' : 'url(#dlk1)' }));
      };
      ['A', 'B'].forEach((r) => { if (st.owner[r]) edge(r, st.owner[r], false); });
      if (w1) edge('P1', w1, true);
      if (w2) edge('P2', w2, true);
      ['P1', 'P2'].forEach((id) => {
        const [x, y] = POS[id];
        const p = st.P[id];
        const done = p.pc >= code[id].length;
        svg.appendChild(s('circle', { cx: x, cy: y, r: 38, fill: done ? 'var(--ok-2)' : p.wait ? 'var(--ng-2)' : '#fff', stroke: 'var(--ink)', 'stroke-width': 2 }));
        svg.appendChild(s('text', { x, y: y + 6, 'text-anchor': 'middle', class: 'svg-text b', style: 'font-size:18px' }, id));
        svg.appendChild(s('text', { x, y: y + 60, 'text-anchor': 'middle', class: 'svg-text sub' }, done ? '終了' : p.wait ? p.wait + 'を待っている' : '実行できる'));
      });
      ['A', 'B'].forEach((r) => {
        const [x, y] = POS[r];
        svg.appendChild(s('rect', { x: x - 30, y: y - 24, width: 60, height: 48, rx: 4, fill: 'var(--wash)', stroke: 'var(--ink)', 'stroke-width': 2 }));
        svg.appendChild(s('text', { x, y: y + 6, 'text-anchor': 'middle', class: 'svg-text b', style: 'font-size:18px' }, '資源' + r));
      });
      APL.clear(fig).appendChild(svg);

      const col = (id) => {
        const p = st.P[id];
        return h('div', { class: 'panel' }, h('h3', null, id),
          h('ol', { class: 'prog' }, code[id].map((op, k) => h('li', { class: k === p.pc ? (p.wait ? 'cur wait' : 'cur') : k < p.pc ? 'done' : '' }, text(op)))));
      };
      APL.clear(box).append(
        dead ? h('p', { class: 'verdict ng' }, 'デッドロック：P1は' + w1 + 'を、P2は' + w2 + 'を待っている。待っている資源を相手が持ったまま放さないので、どちらも永遠に進めない（グラフに輪ができた）')
          : fin ? h('p', { class: 'verdict ok' }, '両方とも終了した' + (same ? '。取る順番がそろっていると、後から来た方が待つだけで、輪はできない' : ''))
            : h('p', { class: 'small muted', style: { minHeight: '1.6em' } }, same ? '取る順番をそろえると、先にAを取った方がBも取れるので、デッドロックは起きません。' : '「交互に進める」で、P1がA、P2がBを先に取ると……'),
        h('div', { class: 'grid2' }, col('P1'), col('P2')),
        st.log.length ? h('div', { class: 'tbl-wrap' }, APL.table(['順', 'プロセス', '操作', '結果'], st.log.map((r, k) => [k + 1, r[0], r[1], r[2]]), { cls: 'compact' })) : null);
    }
    reset();
  }
})();
