/* 音と画像のデジタル化 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('pcm', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'pcm', label: '標本化と量子化', render: pcmTab },
        { id: 'size', label: 'データ量の計算', render: sizeTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li>PCMは<b class="key">標本化</b>（一定間隔で値を取る）→<b class="key">量子化</b>（段階の値に丸める）→<b class="key">符号化</b>（2進数にする）の順。</li>' +
      '<li>音声のデータ量（ビット/秒）= <span class="formula">標本化周波数 × 量子化ビット数 × チャネル数</span>。音楽CDは 44.1kHz × 16ビット × 2 = 1,411.2kビット/秒。</li>' +
      '<li><b class="key">標本化定理</b>：元の信号の最高周波数の2倍より高い周波数で標本化すれば、元の波形を再現できる。足りないと別の低い周波数に化ける（エイリアシング）。</li>' +
      '<li>量子化ビット数がnなら <b class="key">2<sup>n</sup>段階</b>。ビット数が少ないほど量子化誤差（雑音）が大きい。</li>' +
      '<li>画像のデータ量 = 横の画素数 × 縦の画素数 × 1画素のビット数。フルカラーは24ビット（RGB各8ビット）で約1,677万色。動画はこれにフレーム数を掛ける。</li>' +
      '<li>圧縮方式：可逆（PNG・ZIPなど）と<b class="key">非可逆</b>（JPEG・MP3・MPEGなど）。</li>' +
      '</ul>',
  });

  function pcmTab(el) {
    let n = 12, bits = 3, cyc = 1;
    const fig = h('div', { class: 'canvas' });
    const info = h('div');
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'panel stack' },
        APL.slider({ label: '標本化の回数', min: 2, max: 40, value: n, fmt: (v) => v + '回', onInput: (v) => { n = v; draw(); } }),
        APL.slider({ label: '量子化ビット数', min: 1, max: 6, value: bits, fmt: (v) => v + 'ビット', onInput: (v) => { bits = v; draw(); } }),
        APL.slider({ label: '信号の山の数', min: 1, max: 6, value: cyc, fmt: (v) => v + '周期', onInput: (v) => { cyc = v; draw(); } }),
        h('p', { class: 'note', style: { margin: 0 } }, '横幅いっぱいの時間（例えば1秒）に何回標本を取るか＝標本化周波数です。')),
      info));
    el.appendChild(h('div', { style: { marginTop: '12px' } }, fig));
    el.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } },
      h('span', null, h('i', { style: { background: '#9a9a9a' } }), '元の信号'),
      h('span', null, h('i', { class: 'sq', style: { background: 'var(--shu)' } }), '標本（量子化後）'),
      h('span', null, h('i', { style: { background: 'var(--ai)', height: '3px' } }), '再現した信号（標本を保持してつないだもの）')));
    function draw() {
      const W = 640, H = 260, x0 = 40, y0 = 20, w = 580, hh = 220;
      const svg = s('svg', { viewBox: `0 0 ${W} ${H + 10}`, role: 'img', 'aria-label': '標本化と量子化の図' });
      const L = 2 ** bits;
      const sx = (t) => x0 + t * w;
      const sy = (v) => y0 + hh / 2 - v * (hh / 2 - 6);
      for (let k = 0; k < L; k++) {
        const v = -1 + (2 * k) / (L - 1);
        svg.appendChild(s('line', { x1: x0, x2: x0 + w, y1: sy(v), y2: sy(v), stroke: '#ececec' }));
        if (L <= 16) svg.appendChild(s('text', { class: 'ax-tick', x: x0 - 6, y: sy(v) + 4, 'text-anchor': 'end' }, k));
      }
      const f = (t) => Math.sin(2 * Math.PI * cyc * t);
      const orig = [];
      for (let i = 0; i <= 400; i++) orig.push([sx(i / 400), sy(f(i / 400))]);
      svg.appendChild(s('path', { d: APL.linePath(orig), fill: 'none', stroke: '#9a9a9a', 'stroke-width': 1.5 }));
      const q = (v) => { const k = Math.round(((v + 1) / 2) * (L - 1)); return { k, v: -1 + (2 * k) / (L - 1) }; };
      const pts = [];
      for (let i = 0; i < n; i++) { const t = i / n; pts.push({ t, ...q(f(t)) }); }
      // 再現（サンプルホールド）
      const hold = [];
      pts.forEach((p, i) => { const t2 = i + 1 < n ? pts[i + 1].t : 1; hold.push([sx(p.t), sy(p.v)], [sx(t2), sy(p.v)]); });
      svg.appendChild(s('path', { d: APL.linePath(hold), fill: 'none', stroke: 'var(--ai)', 'stroke-width': 2.4 }));
      pts.forEach((p) => {
        svg.appendChild(s('line', { x1: sx(p.t), x2: sx(p.t), y1: sy(0), y2: sy(p.v), stroke: 'var(--shu)', 'stroke-width': 1, opacity: 0.5 }));
        svg.appendChild(s('circle', { cx: sx(p.t), cy: sy(p.v), r: 4, fill: 'var(--shu)', stroke: '#fff', 'stroke-width': 1.5 }));
      });
      svg.appendChild(s('line', { x1: x0, x2: x0 + w, y1: sy(0), y2: sy(0), stroke: '#c2c2c2' }));
      APL.clear(fig).appendChild(svg);
      const enough = n > 2 * cyc;
      const codes = pts.slice(0, 8).map((p) => p.k.toString(2).padStart(bits, '0')).join(' ');
      APL.clear(info).appendChild(h('div', { class: 'panel' },
        h('p', { html: '量子化の段階：<b>2<sup>' + bits + '</sup> = ' + L + '段階</b>' }),
        h('p', { html: '1区間のデータ量：' + n + '回 × ' + bits + 'ビット = <b>' + n * bits + 'ビット</b>' }),
        h('p', { html: '符号化（先頭8標本）：<span class="mono">' + codes + (n > 8 ? ' …' : '') + '</span>' }),
        h('div', { class: enough ? 'okmsg' : 'stopmsg' }, enough ? '標本化の回数（' + n + '回）が信号の周期（' + cyc + '）の2倍より多いので、波の形を再現できます。' : '標本化の回数が信号の周期の2倍以下です。山と谷を拾えず、元より低い周波数の波に化けます（エイリアシング）。')));
    }
    draw();
  }

  function sizeTab(el) {
    const st = { fs: 44.1, bit: 16, ch: 2, sec: 60, w: 1920, hgt: 1080, cbit: 24, fps: 30, vsec: 10, ratio: 1 };
    const aOut = h('div'), iOut = h('div');
    const fmtB = (bitsN) => {
      const B = bitsN / 8;
      const u = B >= 1e9 ? [1e9, 'GB'] : B >= 1e6 ? [1e6, 'MB'] : B >= 1e3 ? [1e3, 'kB'] : [1, 'バイト'];
      return APL.round(B / u[0], 2).toLocaleString() + u[1] + '（' + Math.round(B).toLocaleString() + 'バイト）';
    };
    const num = (k, label, unit, step) => APL.num({ label, value: st[k], min: 0, step: step || 1, unit, onInput: (v) => { st[k] = v; draw(); } });
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'panel' }, h('h3', null, '音声（PCM）'),
        h('div', { class: 'stack' }, num('fs', '標本化周波数', 'kHz', 0.1), num('bit', '量子化ビット数', 'ビット'), num('ch', 'チャネル数', 'ch'), num('sec', '時間', '秒')),
        h('div', { class: 'row', style: { marginTop: '8px' } },
          h('button', { class: 'btn small', type: 'button', onclick: () => preset({ fs: 44.1, bit: 16, ch: 2 }) }, '音楽CD'),
          h('button', { class: 'btn small', type: 'button', onclick: () => preset({ fs: 8, bit: 8, ch: 1 }) }, '電話（64kビット/秒）')),
        aOut),
      h('div', { class: 'panel' }, h('h3', null, '画像・動画'),
        h('div', { class: 'stack' }, num('w', '横', '画素'), num('hgt', '縦', '画素'), num('cbit', '1画素', 'ビット'), num('fps', 'フレームレート', 'fps'), num('vsec', '時間', '秒'), num('ratio', '圧縮率（1/x）', '分の1', 1)),
        iOut)));
    function preset(p) { Object.assign(st, p); APL.clear(el); sizeTab(el); }
    function draw() {
      const ab = st.fs * 1000 * st.bit * st.ch;
      APL.clear(aOut).appendChild(h('div', { style: { marginTop: '10px' } },
        h('p', { html: '<span class="formula">' + st.fs + 'k × ' + st.bit + ' × ' + st.ch + '</span> = <b>' + (ab / 1000).toLocaleString() + 'kビット/秒</b>' }),
        h('p', { html: st.sec + '秒で <b>' + fmtB(ab * st.sec) + '</b>' })));
      const frame = st.w * st.hgt * st.cbit;
      const video = (frame * st.fps * st.vsec) / Math.max(1, st.ratio);
      APL.clear(iOut).appendChild(h('div', { style: { marginTop: '10px' } },
        h('p', { html: '1枚：<span class="formula">' + st.w + ' × ' + st.hgt + ' × ' + st.cbit + '</span> = <b>' + fmtB(frame) + '</b>' }),
        h('p', { html: '色数：2<sup>' + st.cbit + '</sup> = ' + (2 ** st.cbit).toLocaleString() + '色' }),
        h('p', { html: '動画 ' + st.vsec + '秒（' + st.fps + 'fps' + (st.ratio > 1 ? '、1/' + st.ratio + 'に圧縮' : '') + '）：<b>' + fmtB(video) + '</b>' })));
    }
    draw();
  }
})();
