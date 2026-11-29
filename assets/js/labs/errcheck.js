/* 誤り検出と訂正（パリティ・水平垂直パリティ・ハミング符号・CRC） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;
  const xor = (a) => a.reduce((x, y) => x ^ y, 0);

  APL.registerLab('errcheck', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'parity', label: 'パリティ', render: parityTab },
        { id: 'hamming', label: 'ハミング符号', render: hammingTab },
        { id: 'crc', label: 'CRC', render: crcTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">パリティチェック</b>：1の個数が偶数（又は奇数）になるように1ビット加える。1ビットの誤りは検出できるが、位置が分からないので訂正できない。2ビットの誤りは見逃す。</li>' +
      '<li><b class="key">水平垂直パリティ</b>：行と列の両方にパリティを付けると、合わない行と列の交点で1ビットの誤りの位置が分かり、訂正できる。</li>' +
      '<li><b class="key">ハミング符号</b>：4ビットのデータに3ビットの検査ビットを付ける（7ビット）。検査の結果を並べた2進数が、誤ったビットの位置を表す。1ビットの誤りを訂正できる。</li>' +
      '<li><b class="key">CRC</b>：データを生成多項式で割った余りを付けて送り、受信側で割り切れるかを確かめる。連続した誤り（バースト誤り）に強い。訂正はしない。</li>' +
      '<li>割り算は2を法とする計算で、引き算は繰り下がりのないXOR（排他的論理和）になる。</li>' +
      '</ul>',
  });

  /* ビットの並び（label：上の見出し、cls：各ビットの追加クラス、onClick：押したとき） */
  function bitRow(bits, o) {
    return h('div', { class: 'bits' }, bits.map((b, k) => h('div', { class: 'bitcol' },
      h('span', null, o.label ? o.label(k) : ''),
      h('button', { type: 'button', class: 'bitbox' + (b ? ' on' : '') + (o.cls ? o.cls(k) : ''), disabled: !o.onClick || (o.fixed && o.fixed(k)),
        'aria-label': (o.label ? o.label(k) : 'ビット' + k) + '：' + b, 'aria-pressed': b ? 'true' : 'false',
        onclick: o.onClick ? () => o.onClick(k) : null }, String(b)))));
  }
  const verdict = (ok, text) => h('p', { class: 'verdict ' + (ok ? 'ok' : 'ng') }, text);

  /* ---------- パリティ ---------- */
  function parityTab(el) {
    const st = { data: [1, 0, 1, 1, 0, 0, 1], even: true, flips: new Set() };
    const box = h('div');
    const grid = h('div');
    el.appendChild(h('div', { class: 'toolbar' },
      APL.segmented({ label: 'パリティの種類', value: 'even', items: [{ value: 'even', label: '偶数パリティ' }, { value: 'odd', label: '奇数パリティ' }], onChange: (v) => { st.even = v === 'even'; draw(); } }),
      h('button', { class: 'btn small', type: 'button', onclick: () => { st.flips.clear(); draw(); } }, '誤りを取り消す')));
    el.appendChild(box);
    el.appendChild(h('h3', { style: { marginTop: '22px' } }, '水平垂直パリティ（2次元）'));
    el.appendChild(grid);

    function draw() {
      const p = xor(st.data) ^ (st.even ? 0 : 1);
      const sent = st.data.concat([p]);
      const recv = sent.map((b, k) => b ^ (st.flips.has(k) ? 1 : 0));
      const ones = recv.filter(Boolean).length;
      const bad = st.even ? ones % 2 === 1 : ones % 2 === 0;
      const lab = (k) => (k === 7 ? 'P' : 'd' + (k + 1));
      APL.clear(box).append(
        h('div', { class: 'grid2' },
          h('div', { class: 'panel' }, h('h3', null, '送る側', h('small', null, 'データのビットを押して変える')),
            bitRow(sent, { label: lab, cls: (k) => (k === 7 ? ' par' : ''), fixed: (k) => k === 7, onClick: (k) => { st.data[k] ^= 1; draw(); } }),
            h('p', { class: 'small' }, 'データの1の個数は ' + st.data.filter(Boolean).length + '個 → パリティビット P ＝ ' + p + '（全体の1の個数を' + (st.even ? '偶数' : '奇数') + 'にする）')),
          h('div', { class: 'panel' }, h('h3', null, '受け取る側', h('small', null, 'ビットを押すと通信路で反転（誤り）')),
            bitRow(recv, { label: lab, cls: (k) => (k === 7 ? ' par' : '') + (st.flips.has(k) ? ' flip' : ''), onClick: (k) => { st.flips.has(k) ? st.flips.delete(k) : st.flips.add(k); draw(); } }),
            h('p', { class: 'small' }, '受け取った1の個数は ' + ones + '個（' + (ones % 2 ? '奇数' : '偶数') + '）'),
            bad ? verdict(false, '誤りを検出（でも、どのビットかは分からないので訂正できない）')
              : st.flips.size ? verdict(false, st.flips.size + 'ビットの誤りを見逃した（偶数個の誤りでは1の個数の偶奇が変わらない）')
                : verdict(true, '誤りなしと判断'))));
    }
    draw();

    /* 4×4のデータ＋行・列のパリティ（偶数） */
    const g = { d: [[1, 0, 1, 1], [0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 1, 1]], flip: null };
    function drawGrid() {
      const r = g.d.map((row, i) => row.map((b, j) => b ^ (g.flip && g.flip[0] === i && g.flip[1] === j ? 1 : 0)));
      const rowP = g.d.map((row) => xor(row));
      const colP = [0, 1, 2, 3].map((j) => xor(g.d.map((row) => row[j])));
      const badR = r.map((row, i) => xor(row) !== rowP[i]);
      const badC = [0, 1, 2, 3].map((j) => xor(r.map((row) => row[j])) !== colP[j]);
      const cell = (b, cls, on) => h('td', { class: cls }, on ? h('button', { type: 'button', class: 'bitbox small' + (b ? ' on' : '') + (cls.indexOf('flip') >= 0 ? ' flip' : ''), onclick: on, 'aria-label': 'データのビット：' + b }, String(b)) : String(b));
      const tbl = h('table', { class: 't compact pgrid' },
        h('thead', h('tr', h('th', ''), [1, 2, 3, 4].map((j) => h('th', { class: badC[j - 1] ? 'bad' : '' }, '列' + j)), h('th', '行のパリティ'))),
        h('tbody',
          r.map((row, i) => h('tr', null, h('th', { class: badR[i] ? 'bad' : '' }, '行' + (i + 1)),
            row.map((b, j) => cell(b, (g.flip && g.flip[0] === i && g.flip[1] === j ? 'flip' : '') + (badR[i] && badC[j] ? ' hit' : ''), () => { g.flip = g.flip && g.flip[0] === i && g.flip[1] === j ? null : [i, j]; drawGrid(); })),
            h('td', { class: 'par' + (badR[i] ? ' bad' : '') }, String(rowP[i])))),
          h('tr', null, h('th', '列のパリティ'), colP.map((b, j) => h('td', { class: 'par' + (badC[j] ? ' bad' : '') }, String(b))), h('td', ''))));
      const i = badR.indexOf(true), j = badC.indexOf(true);
      APL.clear(grid).append(
        h('p', { class: 'small muted' }, 'データのビットを1つ押すと、受け取ったときにそのビットが反転していたことになります。行と列のパリティ（偶数）が合わないところを見ます。'),
        h('div', { class: 'tbl-wrap' }, tbl),
        g.flip ? verdict(false, '行' + (i + 1) + 'と列' + (j + 1) + 'のパリティが合わない → 交点のビットが誤り。反転させれば訂正できる') : verdict(true, 'すべての行と列のパリティが合っている'));
    }
    drawGrid();
  }

  /* ---------- ハミング符号（7,4） ---------- */
  function hammingTab(el) {
    const st = { d: [1, 0, 1, 1], flips: new Set() };
    const out = h('div');
    el.appendChild(h('p', { class: 'small muted' }, '位置1・2・4に検査ビット（p1・p2・p3）、位置3・5・6・7にデータ（d1〜d4）を置く形です。試験では式の形が問題ごとに与えられますが、考え方は同じです。'));
    el.appendChild(h('div', { class: 'toolbar' }, h('button', { class: 'btn small', type: 'button', onclick: () => { st.flips.clear(); draw(); } }, '誤りを取り消す')));
    el.appendChild(out);
    const NAME = ['p1', 'p2', 'd1', 'p3', 'd2', 'd3', 'd4'];
    const GROUP = [[1, 3, 5, 7], [2, 3, 6, 7], [4, 5, 6, 7]];
    function draw() {
      const [d1, d2, d3, d4] = st.d;
      const p1 = d1 ^ d2 ^ d4, p2 = d1 ^ d3 ^ d4, p3 = d2 ^ d3 ^ d4;
      const code = [p1, p2, d1, p3, d2, d3, d4];
      const recv = code.map((b, k) => b ^ (st.flips.has(k) ? 1 : 0));
      const s = GROUP.map((gp) => xor(gp.map((pos) => recv[pos - 1])));
      const pos = s[2] * 4 + s[1] * 2 + s[0];
      const fixed = recv.slice();
      if (pos) fixed[pos - 1] ^= 1;
      const ok = fixed.every((b, k) => b === code[k]);
      const lab = (k) => (k + 1) + ':' + NAME[k];
      const dataIdx = [2, 4, 5, 6];
      APL.clear(out).append(
        h('div', { class: 'grid2' },
          h('div', { class: 'panel' }, h('h3', null, '送る側', h('small', null, 'データ（d1〜d4）を押して変える')),
            bitRow(code, { label: lab, cls: (k) => (dataIdx.indexOf(k) < 0 ? ' par' : ''), fixed: (k) => dataIdx.indexOf(k) < 0, onClick: (k) => { st.d[dataIdx.indexOf(k)] ^= 1; draw(); } }),
            APL.table(['検査ビット', '式', '値'], [
              ['p1（位置1）', 'd1 ⊕ d2 ⊕ d4', p1],
              ['p2（位置2）', 'd1 ⊕ d3 ⊕ d4', p2],
              ['p3（位置4）', 'd2 ⊕ d3 ⊕ d4', p3]], { cls: 'compact' })),
          h('div', { class: 'panel' }, h('h3', null, '受け取る側', h('small', null, 'ビットを押すと反転（誤り）')),
            bitRow(recv, { label: lab, cls: (k) => (dataIdx.indexOf(k) < 0 ? ' par' : '') + (st.flips.has(k) ? ' flip' : '') + (pos === k + 1 ? ' fix' : ''), onClick: (k) => { st.flips.has(k) ? st.flips.delete(k) : st.flips.add(k); draw(); } }),
            APL.table(['検査', '受け取ったビット（位置）のXOR', '結果'], [
              ['s1', '位置 1・3・5・7', s[0]],
              ['s2', '位置 2・3・6・7', s[1]],
              ['s3', '位置 4・5・6・7', s[2]]], { cls: 'compact' }),
            h('p', { class: 'result', html: 's3 s2 s1 ＝ <span class="bigout">' + s[2] + s[1] + s[0] + '</span>（2進数）＝ ' + pos + (pos ? ' → 位置' + pos + '（' + NAME[pos - 1] + '）が誤り' : ' → 誤りなし') }),
            !st.flips.size ? verdict(true, '誤りなし')
              : st.flips.size === 1 ? verdict(true, '位置' + pos + 'のビットを反転して訂正できた')
                : verdict(false, st.flips.size + 'ビットの誤り：検査結果が指す位置' + (pos || '（なし）') + 'を直しても' + (ok ? '元に戻った（偶然）' : '元に戻らない') + '。このハミング符号で訂正できるのは1ビットまで'))));
    }
    draw();
  }

  /* ---------- CRC ---------- */
  const GENS = [
    { v: '1011', label: 'x³＋x＋1（1011）' },
    { v: '10011', label: 'x⁴＋x＋1（10011）' },
    { v: '11001', label: 'x⁴＋x³＋1（11001）' },
  ];
  function divide(bits, gen) {
    const a = bits.split('').map(Number), g = gen.split('').map(Number);
    const steps = [];
    for (let i = 0; i + g.length <= a.length; i++) {
      if (!a[i]) continue;
      const before = a.join('');
      for (let j = 0; j < g.length; j++) a[i + j] ^= g[j];
      steps.push({ i, before, after: a.join('') });
    }
    return { rem: a.slice(a.length - (g.length - 1)).join(''), steps };
  }
  function divisionHtml(bits, gen, mark) {
    const r = divide(bits, gen);
    const lines = [];
    const pad = (n) => ' '.repeat(n);
    const show = (s) => (mark ? s.slice(0, mark) + '<span class="crc-pad">' + s.slice(mark) + '</span>' : s);
    lines.push(show(bits) + (mark ? '　← データの後ろに0を' + (bits.length - mark) + '個付けた' : '　← 受け取ったビット列'));
    r.steps.forEach((s) => {
      lines.push(pad(s.i) + '<b>' + gen + '</b>　（XOR）');
      lines.push(pad(s.i) + '-'.repeat(gen.length));
      lines.push(show(s.after).replace(/^0+(?=.)/, (z) => pad(z.length)));
    });
    return { html: lines.join('\n'), rem: r.rem, n: r.steps.length };
  }
  function crcTab(el) {
    const st = { data: '1101011011', gen: '10011', flips: new Set() };
    const inp = h('input', { type: 'text', value: st.data, inputmode: 'numeric', style: { width: '14em' }, 'aria-label': '送るデータ（0と1）' });
    inp.addEventListener('input', () => { const v = inp.value.replace(/[^01]/g, '').slice(0, 16); if (v.length >= 4) { st.data = v; st.flips.clear(); draw(); } });
    const out = h('div');
    el.appendChild(h('div', { class: 'toolbar' },
      h('label', { class: 'numfield' }, h('span', null, '送るデータ'), inp),
      APL.segmented({ label: '生成多項式', value: st.gen, items: GENS.map((g) => ({ value: g.v, label: g.label })), onChange: (v) => { st.gen = v; st.flips.clear(); draw(); } })));
    el.appendChild(out);
    function draw() {
      const r = st.gen.length - 1;
      const send = divisionHtml(st.data + '0'.repeat(r), st.gen, st.data.length);
      const frame = (st.data + send.rem).split('').map(Number);
      const recv = frame.map((b, k) => b ^ (st.flips.has(k) ? 1 : 0));
      const back = divisionHtml(recv.join(''), st.gen, 0);
      const zero = /^0+$/.test(back.rem);
      APL.clear(out).append(
        h('div', { class: 'grid2' },
          h('div', { class: 'panel' }, h('h3', null, '送る側：余りを求める'),
            h('pre', { class: 'md crc', html: send.html }),
            h('p', { class: 'result', html: '余り（' + r + 'ビット）＝ <span class="bigout">' + send.rem + '</span>　→ 送るのは データ＋余り' })),
          h('div', { class: 'panel' }, h('h3', null, '受け取る側：割り切れるか', h('small', null, 'ビットを押すと反転（誤り）')),
            bitRow(recv, { label: (k) => (k >= st.data.length ? 'R' : String(k + 1)), cls: (k) => ' small' + (k >= st.data.length ? ' par' : '') + (st.flips.has(k) ? ' flip' : ''), onClick: (k) => { st.flips.has(k) ? st.flips.delete(k) : st.flips.add(k); draw(); } }),
            h('pre', { class: 'md crc', html: back.html }),
            h('p', { class: 'result', html: '余り ＝ <span class="bigout">' + back.rem + '</span>' }),
            zero && st.flips.size ? verdict(false, '割り切れてしまった：この誤りは見逃される（生成多項式の倍数になる誤り）')
              : zero ? verdict(true, '割り切れた → 誤りなしと判断')
                : verdict(false, '割り切れない → 誤りを検出（どのビットかは分からないので、再送を求める）'))));
    }
    draw();
  }
})();
