/* 数値表現：基数変換・2の補数・シフト・浮動小数点 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;

  APL.registerLab('number', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'int', label: '整数と2の補数', render: intTab },
        { id: 'float', label: '浮動小数点（IEEE 754）', render: floatTab },
        { id: 'frac', label: '小数の2進変換', render: fracTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li>nビットの<b class="key">2の補数</b>で表せる範囲は −2<sup>n−1</sup> 〜 2<sup>n−1</sup>−1（8ビットなら −128〜127）。最上位ビットが1なら負。</li>' +
      '<li>符号を反転するには「全ビットを反転して<b class="key">1を足す</b>」。全ビット反転だけなら1の補数。</li>' +
      '<li><b class="key">論理シフト</b>は空いたビットに0を入れる。<b class="key">算術右シフト</b>は符号ビットを保つ（負の数を2で割った結果になる）。左に1ビットシフトで×2、右に1ビットで÷2。</li>' +
      '<li>IEEE 754 単精度は 符号1ビット・<b class="key">指数部8ビット（バイアス127）</b>・仮数部23ビット。値は (−1)<sup>符号</sup> × 1.仮数 × 2<sup>指数−127</sup>（けち表現で先頭の1を省略）。</li>' +
      '<li>10進の0.1のように、2進では<b class="key">循環小数</b>になり正確に表せない数がある（丸め誤差）。0.5・0.25・0.125 の和で表せる数は正確に表せる。</li>' +
      '<li>誤差の種類：桁あふれ（オーバーフロー）、<b class="key">情報落ち</b>（大きい数と小さい数の加算で小さい方が無視される）、<b class="key">桁落ち</b>（近い値どうしの減算で有効桁が減る）、打切り誤差。</li>' +
      '</ul>',
  });

  /* ---------- 整数 ---------- */
  function intTab(el) {
    let n = 8, v = 0b01101001, signed = true;
    const msg = h('p', { class: 'small', 'aria-live': 'polite', style: { minHeight: '1.6em', margin: '6px 0' } });
    const bitsEl = h('div', { class: 'bits' });
    const out = h('div', { class: 'tbl-wrap' });
    const dec = h('input', { type: 'text', inputmode: 'numeric', style: { width: '8em' }, 'aria-label': '10進数で入力' });
    dec.addEventListener('change', () => {
      const x = parseInt(dec.value, 10);
      const lo = signed ? -(2 ** (n - 1)) : 0, hi = signed ? 2 ** (n - 1) - 1 : 2 ** n - 1;
      if (Number.isNaN(x) || x < lo || x > hi) { msg.textContent = n + 'ビットの' + (signed ? '符号付き' : '符号なし') + 'で表せるのは ' + lo + '〜' + hi + ' です。'; return; }
      v = ((x % 2 ** n) + 2 ** n) % 2 ** n;
      msg.textContent = '';
      draw();
    });
    const mask = () => 2 ** n - 1;
    const sval = (x) => (x >= 2 ** (n - 1) ? x - 2 ** n : x);
    const op = (label, fn) => h('button', { class: 'btn small', type: 'button', onclick: () => { msg.textContent = fn(); draw(); } }, label);

    el.appendChild(h('div', { class: 'toolbar' },
      APL.segmented({ label: 'ビット数', value: '8', items: [{ value: '8', label: '8ビット' }, { value: '16', label: '16ビット' }], onChange: (x) => { const sv = sval(v); n = Number(x); v = ((sv % 2 ** n) + 2 ** n) % 2 ** n; draw(); } }),
      APL.segmented({ label: '解釈', value: 'signed', items: [{ value: 'signed', label: '符号付き（2の補数）' }, { value: 'unsigned', label: '符号なし' }], onChange: (x) => { signed = x === 'signed'; draw(); } }),
      h('label', { class: 'numfield' }, '10進で入力', dec)));
    el.appendChild(h('p', { class: 'small muted', style: { margin: '0 0 6px' } }, 'ビットを押すと0と1が切り替わります。上の数字はそのビットの重みです。'));
    el.appendChild(bitsEl);
    el.appendChild(h('div', { class: 'row', style: { margin: '10px 0' } },
      op('左シフト（論理）', () => { const lost = (v >> (n - 1)) & 1; const before = sval(v); v = (v << 1) & mask(); return '左に1ビット：' + (lost ? 'はみ出したビットは1。' : '') + (signed && Math.sign(sval(v)) !== Math.sign(before) && before !== 0 ? '符号が変わった＝オーバーフロー' : '値は2倍（あふれなければ）'); }),
      op('右シフト（論理）', () => { v = v >>> 1; return '右に1ビット・論理：左端に0が入る。符号なしなら÷2（切り捨て）'; }),
      op('右シフト（算術）', () => { const sb = v & (1 << (n - 1)); v = (v >>> 1) | sb; return '右に1ビット・算術：符号ビットを保つので、負の数も÷2（−∞方向に丸め）'; }),
      op('全ビット反転', () => { v = ~v & mask(); return '全ビット反転（1の補数）。符号付きでは −x−1 になる'; }),
      op('符号反転（2の補数）', () => { v = (~v + 1) & mask(); return '反転して1を足した。符号付きの値の符号が逆になる（最小値だけは元に戻る）'; }),
      op('+1', () => { v = (v + 1) & mask(); return '+1（最大値の次は0、符号付きなら最小値へ一周）'; })));
    el.appendChild(msg);
    el.appendChild(out);

    function draw() {
      APL.clear(bitsEl);
      for (let k = n - 1; k >= 0; k--) {
        const on = (v >> k) & 1;
        const w = signed && k === n - 1 ? '−' + 2 ** k : String(2 ** k);
        const b = h('button', { type: 'button', class: 'bitbox' + (on ? ' on' : '') + (signed && k === n - 1 ? ' sign' : ''), 'aria-label': 'ビット' + k + '（重み' + w + '）：' + on, 'aria-pressed': on ? 'true' : 'false',
          onclick: () => { v ^= 1 << k; v &= mask(); msg.textContent = ''; draw(); } }, String(on));
        bitsEl.appendChild(h('div', { class: 'bitcol' }, h('span', { style: { color: signed && k === n - 1 ? 'var(--shu)' : '' } }, w), b, h('span', null, 'b' + k)));
        if (k % 4 === 0 && k) bitsEl.appendChild(h('span', { class: 'bitgap' }));
      }
      const bin = v.toString(2).padStart(n, '0').replace(/(.{4})(?=.)/g, '$1 ');
      const inv = (~v & mask());
      const neg = ((~v + 1) & mask());
      APL.clear(out).appendChild(APL.table(['表現', '値'], [
        ['2進数', '<span class="bigout">' + bin + '</span>'],
        ['16進数', '<span class="bigout">' + v.toString(16).toUpperCase().padStart(n / 4, '0') + '</span>　（4ビットずつ1桁）'],
        ['8進数', '<span class="mono">' + v.toString(8) + '</span>　（3ビットずつ1桁）'],
        ['符号なし10進', '<span class="bigout">' + v + '</span>'],
        ['符号付き10進（2の補数）', '<span class="bigout">' + sval(v) + '</span>'],
        ['全ビット反転（1の補数）', '<span class="mono">' + inv.toString(2).padStart(n, '0') + '</span>　= ' + (signed ? sval(inv) : inv)],
        ['2の補数（反転＋1）', '<span class="mono">' + neg.toString(2).padStart(n, '0') + '</span>　= ' + (signed ? sval(neg) : neg)],
      ]));
      dec.value = String(signed ? sval(v) : v);
    }
    draw();
  }

  /* ---------- 浮動小数点 ---------- */
  function floatTab(el) {
    const dv = new DataView(new ArrayBuffer(4));
    let bits = 0;
    const inp = h('input', { type: 'text', value: '-6.25', style: { width: '10em' }, 'aria-label': '10進数' });
    const bitsEl = h('div', { class: 'bits' });
    const out = h('div');
    const setFrom = (x) => { dv.setFloat32(0, x); bits = dv.getUint32(0); draw(); };
    inp.addEventListener('change', () => { const x = Number(inp.value); if (!Number.isNaN(x)) setFrom(x); });
    el.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, '10進数', inp),
      ['0.1', '0.5', '-6.25', '1', '100.75', '0.000001'].map((x) => h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = x; setFrom(Number(x)); } }, x))));
    el.appendChild(h('p', { class: 'small muted', style: { margin: '0 0 6px' } }, '朱：符号　青：指数部（8ビット）　黒：仮数部（23ビット）。ビットを押して直接変えることもできます。'));
    el.appendChild(h('div', { style: { overflowX: 'auto' } }, bitsEl));
    el.appendChild(out);
    function draw() {
      APL.clear(bitsEl);
      for (let k = 31; k >= 0; k--) {
        const on = (bits >>> k) & 1;
        const cls = k === 31 ? ' sign' : k >= 23 ? ' exp' : '';
        const b = h('button', { type: 'button', class: 'bitbox' + cls + (on ? ' on' : ''), style: { width: '22px', height: '30px', fontSize: '13px' }, 'aria-label': 'ビット' + k + '：' + on,
          onclick: () => { bits = (bits ^ (1 << k)) >>> 0; dv.setUint32(0, bits); inp.value = String(dv.getFloat32(0)); draw(); } }, String(on));
        bitsEl.appendChild(b);
        if (k === 31 || k === 23) bitsEl.appendChild(h('span', { class: 'bitgap' }));
      }
      dv.setUint32(0, bits);
      const f = dv.getFloat32(0);
      const sign = bits >>> 31, exp = (bits >>> 23) & 255, frac = bits & 0x7fffff;
      const fracBin = frac.toString(2).padStart(23, '0');
      let meaning;
      if (exp === 255) meaning = frac ? 'NaN（非数）' : (sign ? '−' : '+') + '∞';
      else if (exp === 0) meaning = '非正規化数：(−1)^' + sign + ' × 0.' + fracBin.replace(/0+$/, '') + '(2) × 2^(−126)';
      else meaning = '(−1)^' + sign + ' × 1.' + (fracBin.replace(/0+$/, '') || '0') + '(2) × 2^(' + exp + '−127) = ' + (sign ? '−' : '') + '1.' + (fracBin.replace(/0+$/, '') || '0') + '(2) × 2^' + (exp - 127);
      const want = Number(inp.value);
      const err = Number.isFinite(want) ? f - want : NaN;
      APL.clear(out).appendChild(APL.table(['項目', '値'], [
        ['符号', sign + '（' + (sign ? '負' : '正') + '）'],
        ['指数部', '<span class="mono">' + exp.toString(2).padStart(8, '0') + '</span> = ' + exp + '　→ 実際の指数 ' + exp + ' − 127 = <b>' + (exp - 127) + '</b>'],
        ['仮数部', '<span class="mono">' + fracBin + '</span>'],
        ['意味', '<span class="mono">' + meaning + '</span>'],
        ['実際に記録された値', '<span class="bigout">' + f.toPrecision(17).replace(/\.?0+$/, '') + '</span>'],
        ['入力との差', Number.isNaN(err) ? '—' : (err === 0 ? '0（正確に表せる）' : '<span class="mono">' + err.toExponential(3) + '</span>（丸め誤差）')],
        ['16進表記', '<span class="mono">' + bits.toString(16).toUpperCase().padStart(8, '0') + '</span>'],
      ]));
    }
    setFrom(-6.25);
  }

  /* ---------- 小数の2進変換 ---------- */
  function fracTab(el) {
    const inp = h('input', { type: 'text', value: '0.1', style: { width: '8em' }, 'aria-label': '0以上1未満の10進小数' });
    const out = h('div');
    inp.addEventListener('change', run);
    el.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, '10進小数', inp),
      ['0.1', '0.625', '0.2', '0.375', '0.3'].map((x) => h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = x; run(); } }, x))));
    el.appendChild(h('p', { class: 'small muted' }, '小数部に2を掛けて、整数部（0か1）を上から順に取り出します。小数部が0になれば有限、同じ値が再び現れたら循環します。'));
    el.appendChild(out);
    function run() {
      // 誤差を避けるため、10進文字列を分数（分子/10^k）として扱う
      const m = /^0?\.(\d{1,6})$/.exec(inp.value.trim());
      APL.clear(out);
      if (!m) { out.appendChild(h('p', { class: 'err' }, '0.1 のように、0以上1未満の小数（小数点以下6桁まで）を入力してください。')); return; }
      const den = 10 ** m[1].length;
      let num = Number(m[1]);
      const seen = new Map();
      const rows = [];
      let digits = '', rep = -1;
      for (let k = 0; k < 24 && num !== 0; k++) {
        if (seen.has(num)) { rep = seen.get(num); break; }
        seen.set(num, k);
        const x2 = num * 2;
        const bit = x2 >= den ? 1 : 0;
        rows.push(['0.' + String(num).padStart(m[1].length, '0') + ' × 2', (x2 / den).toFixed(m[1].length), '<b>' + bit + '</b>']);
        digits += bit;
        num = x2 - bit * den;
      }
      out.appendChild(APL.table(['計算', '結果', '取り出すビット'], rows));
      let res;
      if (num === 0) res = '0.' + digits + '（2進で有限の小数。正確に表せる）';
      else if (rep >= 0) res = '0.' + digits.slice(0, rep) + '<span style="text-decoration:overline">' + digits.slice(rep) + '</span>…（上線部分を繰り返す循環小数。有限のビットでは正確に表せない）';
      else res = '0.' + digits + '…（24ビットで打ち切り）';
      out.appendChild(h('p', { class: 'result', style: { marginTop: '10px' }, html: '2進数：<span class="bigout">' + res + '</span>' }));
    }
    run();
  }
})();
