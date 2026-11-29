/* 暗号とデジタル署名 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const COL = { A: APL.C[1], B: APL.C[0], K: APL.C[5], C: APL.C[6] };

  /* 部品 */
  function key(g, x, y, color, filled, label) {
    const gg = s('g', { transform: `translate(${x},${y})` });
    gg.appendChild(s('circle', { cx: -14, cy: 0, r: 7, fill: filled ? color : '#fff', stroke: color, 'stroke-width': 2.4 }));
    gg.appendChild(s('path', { d: 'M-7 0 H14 M8 0 V6 M13 0 V5', stroke: color, 'stroke-width': 2.6, fill: 'none', 'stroke-linecap': 'round' }));
    if (label) gg.appendChild(s('text', { x: 22, y: 4, class: 'svg-text', style: 'font-size:12px' }, label));
    g.appendChild(gg);
  }
  function doc(g, x, y, label, lockColor, bad) {
    const gg = s('g', { transform: `translate(${x},${y})` });
    gg.appendChild(s('path', { d: 'M-14 -18 H6 L14 -10 V18 H-14 Z', fill: bad ? 'var(--ng-2)' : '#fff', stroke: 'var(--ink)', 'stroke-width': 1.6 }));
    gg.appendChild(s('path', { d: 'M6 -18 V-10 H14', fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.2 }));
    if (lockColor) {
      gg.appendChild(s('rect', { x: -7, y: -2, width: 14, height: 11, rx: 2, fill: lockColor }));
      gg.appendChild(s('path', { d: 'M-4 -2 V-6 A4 4 0 0 1 4 -6 V-2', fill: 'none', stroke: lockColor, 'stroke-width': 2 }));
    } else {
      [-10, -5, 0, 5, 10].forEach((yy) => gg.appendChild(s('path', { d: `M-9 ${yy} H9`, stroke: '#9a9a9a', 'stroke-width': 1.2 })));
    }
    if (label) gg.appendChild(s('text', { x: 22, y: 4, class: 'svg-text', style: 'font-size:12px' }, label));
    g.appendChild(gg);
  }
  function hashBox(g, x, y, label, ok) {
    g.appendChild(s('rect', { x: x - 14, y: y - 12, width: 28, height: 24, rx: 3, fill: '#fff', stroke: ok === false ? 'var(--ng)' : 'var(--ink)', 'stroke-width': 1.6 }));
    g.appendChild(s('text', { x, y: y + 5, 'text-anchor': 'middle', class: 'svg-text b mono' }, '#'));
    if (label) g.appendChild(s('text', { x: x + 22, y: y + 4, class: 'svg-text', style: 'font-size:12px' }, label));
  }
  const ITEM = {
    K: (g, x, y) => key(g, x, y, COL.K, true, '共通鍵K'),
    Apri: (g, x, y) => key(g, x, y, COL.A, true, 'Aの秘密鍵'),
    Apub: (g, x, y) => key(g, x, y, COL.A, false, 'Aの公開鍵'),
    Bpri: (g, x, y) => key(g, x, y, COL.B, true, 'Bの秘密鍵'),
    Bpub: (g, x, y) => key(g, x, y, COL.B, false, 'Bの公開鍵'),
    Cpri: (g, x, y) => key(g, x, y, COL.C, true, 'CAの秘密鍵'),
    Cpub: (g, x, y) => key(g, x, y, COL.C, false, 'CAの公開鍵（ルート証明書）'),
    plain: (g, x, y) => doc(g, x, y, '平文'),
    encK: (g, x, y) => doc(g, x, y, '暗号文（Kで暗号化）', COL.K),
    encB: (g, x, y) => doc(g, x, y, '暗号文（Bの公開鍵で暗号化）', COL.B),
    encKB: (g, x, y) => doc(g, x, y, 'Kを暗号化したもの', COL.B),
    hash: (g, x, y) => hashBox(g, x, y, 'ハッシュ値'),
    hashA: (g, x, y) => hashBox(g, x, y, '受信文から計算したハッシュ値'),
    hashD: (g, x, y) => hashBox(g, x, y, '受信文から計算したハッシュ値（不一致）', false),
    hashS: (g, x, y) => hashBox(g, x, y, '署名を復号したハッシュ値'),
    sig: (g, x, y) => doc(g, x, y, '署名（ハッシュ値をAの秘密鍵で暗号化）', COL.A),
    tampered: (g, x, y) => doc(g, x, y, '改ざんされた本文', null, true),
    cert: (g, x, y) => doc(g, x, y, '証明書（Bの公開鍵＋CAの署名）', COL.C),
  };

  const MODES = {
    sym: { label: '共通鍵暗号', steps: [
      { t: '同じ鍵を共有する', A: ['K'], B: ['K'], d: '送信者Aと受信者Bが、同じ共通鍵Kを持ちます。この鍵を相手に<b>安全に渡す方法</b>が別に必要です（鍵配送問題）。' },
      { t: 'Kで暗号化', A: ['K', 'plain', 'encK'], B: ['K'], d: 'Aは平文を共通鍵Kで暗号化します。処理が速いので、大きなデータにも向きます（AESなど）。' },
      { t: '暗号文を送る', A: ['K'], B: ['K'], wire: 'encK', eve: '暗号文しか見えない。Kを持っていないので読めない', d: '通信路を流れるのは暗号文だけです。盗聴者には意味が分かりません。' },
      { t: 'Kで復号', A: ['K'], B: ['K', 'encK', 'plain'], d: 'Bは同じKで復号して平文に戻します。暗号化と復号に<b>同じ鍵</b>を使うのが共通鍵暗号です。' },
    ] },
    pub: { label: '公開鍵暗号', steps: [
      { t: 'Bが鍵ペアを作る', A: [], B: ['Bpub', 'Bpri'], d: '受信者Bが、公開鍵と秘密鍵のペアを作ります。秘密鍵はB本人だけが持ちます。' },
      { t: '公開鍵を公開する', A: ['Bpub'], B: ['Bpub', 'Bpri'], wire: 'Bpub', eve: '公開鍵は見られても問題ない', d: 'Bの公開鍵は誰に知られても構わないので、そのまま配れます。鍵配送の問題が解決します。' },
      { t: 'Bの公開鍵で暗号化', A: ['Bpub', 'plain', 'encB'], B: ['Bpri'], d: 'Aは<b>受信者Bの公開鍵</b>で暗号化します。' },
      { t: '暗号文を送る', A: ['Bpub'], B: ['Bpri'], wire: 'encB', eve: '暗号文と公開鍵が見えるが、秘密鍵がないので復号できない', d: '公開鍵で暗号化したものは、対になる秘密鍵でしか復号できません。' },
      { t: 'Bの秘密鍵で復号', A: ['Bpub'], B: ['Bpri', 'encB', 'plain'], d: 'Bは自分の秘密鍵で復号します。安全ですが処理が遅いので、大きなデータの暗号化には向きません（RSA、楕円曲線暗号など）。' },
    ] },
    hyb: { label: 'ハイブリッド暗号', steps: [
      { t: '共通鍵Kを作る', A: ['Bpub', 'K'], B: ['Bpri'], d: 'Aはこの通信だけで使う共通鍵K（セッション鍵）を作ります。Bの公開鍵は入手済みです。' },
      { t: '本文はKで暗号化', A: ['Bpub', 'K', 'encK'], B: ['Bpri'], d: '本文は処理の速い共通鍵暗号で暗号化します。' },
      { t: 'KはBの公開鍵で暗号化', A: ['Bpub', 'encKB', 'encK'], B: ['Bpri'], d: 'Kそのものを、Bの公開鍵で暗号化します。' },
      { t: '両方を送る', A: [], B: ['Bpri'], wire: 'encK', wire2: 'encKB', eve: 'どちらも暗号文。Bの秘密鍵がないとKを取り出せない', d: '暗号化した本文と、暗号化したKを送ります。' },
      { t: '秘密鍵でKを取り出し、Kで本文を復号', A: [], B: ['Bpri', 'K', 'plain'], d: 'Bは秘密鍵でKを復号し、そのKで本文を復号します。<b>鍵の受け渡しは公開鍵暗号、データは共通鍵暗号</b>で、両方の長所を生かします（TLSやS/MIMEの考え方）。' },
    ] },
    sig: { label: 'デジタル署名', tamper: true, steps: [
      { t: 'ハッシュ値を計算', A: ['Apri', 'plain', 'hash'], B: ['Apub'], d: '送信者Aは本文からハッシュ値（メッセージダイジェスト）を計算します。ハッシュ値からは元の文を復元できず、文が1文字でも変わると全く違う値になります。' },
      { t: 'Aの秘密鍵で署名', A: ['Apri', 'plain', 'sig'], B: ['Apub'], d: 'ハッシュ値を<b>送信者Aの秘密鍵</b>で暗号化したものが署名です。Aの秘密鍵を持つのはAだけです。' },
      { t: '本文と署名を送る', A: [], B: ['Apub'], wire: 'plain', wire2: 'sig', eve: '本文は平文のまま。署名は機密性を守るものではない', d: '本文と署名を送ります。署名だけでは本文は暗号化されません。' },
      { t: 'Aの公開鍵で署名を検証', A: [], B: ['Apub', 'hashS'], d: 'Bは<b>送信者Aの公開鍵</b>で署名を復号し、Aが計算したハッシュ値を取り出します。Aの公開鍵で復号できること自体が「Aの秘密鍵で作られた＝Aが送った」ことの確認になります。' },
      { t: 'ハッシュ値を比べる', A: [], B: ['hashS', 'hashA'], compare: true, d: 'Bも受け取った本文からハッシュ値を計算し、2つを比べます。一致すれば<b>本人が送ったこと（認証）と改ざんされていないこと（完全性）</b>を確認できます。' },
    ] },
    pki: { label: '証明書（PKI）', steps: [
      { t: '公開鍵は本物か', A: [], B: ['Bpub', 'Bpri'], d: '公開鍵暗号では、手に入れた公開鍵が本当にBのものか（なりすましの公開鍵ではないか）を確かめる必要があります。' },
      { t: '認証局が署名した証明書を発行', A: ['Cpub'], B: ['cert', 'Bpri'], ca: true, d: '信頼できる第三者の<b>認証局（CA）</b>が、Bの公開鍵とBの情報に<b>CAの秘密鍵</b>で署名し、証明書を発行します。' },
      { t: '証明書を送る', A: ['Cpub'], B: ['Bpri'], wire: 'cert', ca: true, eve: '証明書は公開情報。改ざんすると署名の検証に失敗する', d: 'BはAに証明書を送ります。' },
      { t: 'CAの公開鍵で検証', A: ['Cpub', 'cert', 'Bpub'], B: ['Bpri'], ca: true, d: 'Aは、OSやブラウザに組み込まれた<b>ルート証明書（CAの公開鍵）</b>で証明書の署名を検証します。正しければ、中のBの公開鍵を本物として使えます。有効期限と、失効していないか（CRL・OCSP）も確認します。' },
    ] },
  };

  APL.registerLab('crypto', {
    mount(root) {
      let mode = 'sym', steps = MODES.sym.steps, tamper = false;
      const fig = h('div', { class: 'canvas scroll' });
      const note = h('div', { class: 'explain' });
      const tamperBox = h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { tamper = e.target.checked; stepper.reset(); } }), '途中で本文を改ざんする');
      const stepper = APL.stepper({ total: () => steps.length, title: (i) => steps[i].t, onStep: draw, delay: () => 2200 });
      root.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: '方式', value: mode, items: Object.keys(MODES).map((k) => ({ value: k, label: MODES[k].label })), onChange: (v) => { mode = v; steps = MODES[v].steps; tamperBox.style.display = MODES[v].tamper ? '' : 'none'; stepper.reset(); } }), tamperBox));
      tamperBox.style.display = 'none';
      root.appendChild(stepper.el);
      root.appendChild(fig);
      root.appendChild(h('div', { style: { marginTop: '12px' } }, note));
      root.appendChild(h('div', { class: 'legend', style: { marginTop: '8px' } },
        h('span', null, '塗りつぶしの鍵：秘密鍵（本人だけが持つ）'), h('span', null, '白抜きの鍵：公開鍵（誰でも入手できる）'),
        h('span', null, h('i', { class: 'sq', style: { background: COL.A } }), 'Aの鍵'), h('span', null, h('i', { class: 'sq', style: { background: COL.B } }), 'Bの鍵'),
        h('span', null, h('i', { class: 'sq', style: { background: COL.K } }), '共通鍵'), h('span', null, h('i', { class: 'sq', style: { background: COL.C } }), '認証局')));
      root.appendChild(keyCount());
      stepper.bindKeys(root);

      function draw(i) {
        const st = Object.assign({}, steps[i]);
        if (mode === 'sig' && tamper) {
          if (i === 2) { st.wire = 'tampered'; st.eve = '盗聴者が途中で本文を書き換えた'; }
          if (i === 4) { st.B = ['hashS', 'hashD']; st.d = '受け取った本文から計算したハッシュ値が、署名から取り出したハッシュ値と一致しません。<b>改ざんを検出</b>できました。'; }
        }
        const svg = s('svg', { viewBox: '0 0 760 384', style: 'min-width:600px', role: 'img', 'aria-label': st.t });
        const g = s('g');
        svg.appendChild(g);
        g.appendChild(APL.dev.person(80, 60, { name: '送信者A' }));
        g.appendChild(APL.dev.person(520, 60, { name: '受信者B' }));
        g.appendChild(APL.dev.person(300, 334, { name: '盗聴者' }));
        if (st.ca || mode === 'pki') g.appendChild(APL.dev.building(300, 52, { name: '認証局（CA）' }));
        (st.A || []).forEach((it, k) => ITEM[it](g, 50, 132 + k * 50));
        (st.B || []).forEach((it, k) => ITEM[it](g, 490, 132 + k * 50));
        g.appendChild(s('path', { d: 'M120 268 H500', stroke: st.wire ? 'var(--ink)' : '#d0d0d0', 'stroke-width': st.wire ? 2.4 : 1.5, fill: 'none', 'marker-end': st.wire ? 'url(#arw)' : null }));
        const defs = s('defs', null, s('marker', { id: 'arw', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ink)' })));
        svg.insertBefore(defs, g);
        g.appendChild(s('text', { x: 310, y: 288, 'text-anchor': 'middle', class: 'svg-text sub' }, '通信路（インターネット）'));
        if (st.wire) ITEM[st.wire](g, st.wire2 ? 180 : 250, 242);
        if (st.wire2) ITEM[st.wire2](g, 340, 242);
        if (st.eve) {
          g.appendChild(s('path', { d: 'M300 304 V272', stroke: 'var(--ng)', 'stroke-dasharray': '3 3', 'stroke-width': 1.5 }));
          g.appendChild(s('text', { x: 330, y: 344, class: 'svg-text', style: 'fill:var(--ng);font-size:12px' }, st.eve));
        }
        if (st.compare) {
          const ok = !(mode === 'sig' && tamper);
          g.appendChild(s('text', { x: 640, y: 160, class: 'svg-text b', style: 'fill:' + (ok ? 'var(--ok)' : 'var(--ng)') + ';font-size:16px' }, ok ? '一致' : '不一致'));
        }
        APL.clear(fig).appendChild(svg);
        APL.clear(note).appendChild(h('h4', null, st.t));
        note.appendChild(h('p', { html: st.d }));
      }
      stepper.reset();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li><b class="key">共通鍵暗号</b>：暗号化と復号に同じ鍵。速いが鍵の受け渡しが課題。n人が互いに通信するには n(n−1)/2 個の鍵が必要（AES など）。</li>' +
      '<li><b class="key">公開鍵暗号</b>：<b class="key">受信者の公開鍵</b>で暗号化し、受信者の秘密鍵で復号する。必要な鍵は n人で 2n 個（n組）。遅い（RSA、楕円曲線暗号）。</li>' +
      '<li><b class="key">デジタル署名</b>：<b class="key">送信者の秘密鍵</b>でハッシュ値に署名し、受信者は送信者の公開鍵で検証する。認証・改ざん検知・否認防止はできるが、本文の機密性は守らない。</li>' +
      '<li>ハッシュ関数（SHA-256 など）は一方向性を持ち、同じハッシュ値になる別の文を見つけるのが困難（衝突耐性）。</li>' +
      '<li>公開鍵が本人のものであることを<b class="key">認証局（CA）</b>が証明書で保証する仕組みが PKI。証明書の失効は CRL や OCSP で確認する。</li>' +
      '<li>メッセージ認証符号（MAC）は共通鍵とハッシュで改ざんを検知する。送信者の否認防止はできない。</li>' +
      '</ul>',
  });

  function keyCount() {
    let n = 10;
    const out = h('p', { class: 'result' });
    const upd = () => { out.innerHTML = n + '人が互いに暗号通信するとき、共通鍵暗号は <b>' + (n * (n - 1)) / 2 + '個</b>、公開鍵暗号は <b>' + 2 * n + '個</b>（' + n + '組）の鍵が必要'; };
    const el = h('div', { class: 'panel', style: { marginTop: '14px' } }, h('h3', null, '必要な鍵の数'),
      APL.slider({ label: '人数', min: 2, max: 100, value: n, fmt: (v) => v + '人', onInput: (v) => { n = v; upd(); } }), out);
    upd();
    return el;
  }
})();
