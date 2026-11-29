/* 技術とイノベーション */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('techcurve', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 's', label: '技術のSカーブ', render: sTab },
        { id: 'chasm', label: '普及とキャズム', render: chasmTab },
        { id: 'hype', label: 'ハイプ・サイクル', render: hypeTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">技術のSカーブ</b>：技術の性能は、初めはゆっくり、やがて急速に伸び、限界に近づくと伸びが鈍る。限界の近い技術から新しい技術へ乗り換える時期を見極める。</li>' +
      '<li><b class="key">イノベーションのジレンマ</b>：優良企業が既存顧客の要求に応えて既存技術を改良し続けるうちに、破壊的イノベーションに市場を奪われる。</li>' +
      '<li>普及の5つの層：イノベータ2.5%、アーリーアダプタ13.5%、アーリーマジョリティ34%、レイトマジョリティ34%、ラガード16%。アーリーアダプタとアーリーマジョリティの間の深い溝が<b class="key">キャズム</b>。</li>' +
      '<li><b class="key">ハイプ・サイクル</b>（ガートナー）：黎明期 → 「過度な期待」のピーク期 → 幻滅期 → 啓発期 → 生産性の安定期。</li>' +
      '<li>研究開発から事業化までの障壁：<b class="key">魔の川</b>（研究→開発）、<b class="key">死の谷</b>（開発→事業化）、<b class="key">ダーウィンの海</b>（事業化→産業化）。</li>' +
      '<li>オープンイノベーション：社外の技術やアイデアを取り入れ、自社の技術も外に出して価値を生む。</li>' +
      '</ul>',
  });

  function sTab(el) {
    let t = 50;
    const fig = h('div', { class: 'canvas' });
    const txt = h('p', { class: 'prose' });
    el.appendChild(APL.slider({ label: '投入した努力（時間・費用）', min: 0, max: 100, value: t, onInput: (v) => { t = v; draw(); } }));
    el.appendChild(h('div', { style: { marginTop: '10px' } }, fig));
    el.appendChild(txt);
    const oldT = (x) => 60 / (1 + Math.exp(-(x - 25) / 7));
    const newT = (x) => 95 / (1 + Math.exp(-(x - 62) / 8));
    function draw() {
      const svg = s('svg', { viewBox: '0 0 640 300', role: 'img', 'aria-label': '技術のSカーブ' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 50, y: 20, w: 560, h: 240, xmin: 0, xmax: 100, ymin: 0, ymax: 100, xticks: [0, 25, 50, 75, 100], yticks: [0, 50, 100], xlabel: '投入した努力', ylabel: '性能' });
      const curve = (f, c) => { const pts = []; for (let x = 0; x <= 100; x += 1) pts.push([A.sx(x), A.sy(f(x))]); g.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: c, 'stroke-width': 2.2 })); };
      curve(oldT, APL.C[0]);
      curve(newT, APL.C[1]);
      g.appendChild(s('text', { x: A.sx(100) - 4, y: A.sy(oldT(100)) - 8, 'text-anchor': 'end', class: 'svg-text b' }, '既存技術'));
      g.appendChild(s('text', { x: A.sx(100) - 4, y: A.sy(newT(100)) + 18, 'text-anchor': 'end', class: 'svg-text b' }, '新技術'));
      g.appendChild(s('line', { x1: A.sx(t), x2: A.sx(t), y1: A.sy(0), y2: A.sy(100), stroke: '#c9c9c9' }));
      [[oldT, APL.C[0]], [newT, APL.C[1]]].forEach(([f, c]) => g.appendChild(s('circle', { cx: A.sx(t), cy: A.sy(f(t)), r: 5, fill: c, stroke: '#fff', 'stroke-width': 2 })));
      APL.clear(fig).appendChild(svg);
      const o = oldT(t), n = newT(t);
      const slopeO = oldT(t + 1) - o;
      txt.textContent = n > o ? '新技術の性能が既存技術を追い越しました。既存技術に努力を注ぎ続けても伸びは小さく、乗り換えが必要な段階です。'
        : slopeO < 0.5 && t > 40 ? '既存技術は限界に近づき、努力しても性能がほとんど伸びません。まだ性能の低い新技術が、これから急速に伸びます。'
          : '既存技術が急速に伸びている時期です。新技術はまだ性能が低く、多くの企業は見向きもしません。';
    }
    draw();
  }

  function chasmTab(el) {
    let p = 10;
    const SEG = [['イノベータ', 2.5], ['アーリーアダプタ', 13.5], ['アーリーマジョリティ', 34], ['レイトマジョリティ', 34], ['ラガード', 16]];
    const fig = h('div', { class: 'canvas' });
    const txt = h('p', { class: 'prose' });
    el.appendChild(APL.slider({ label: '普及率', min: 0, max: 100, value: p, fmt: (v) => v + '%', onInput: (v) => { p = v; draw(); } }));
    el.appendChild(h('div', { style: { marginTop: '10px' } }, fig));
    el.appendChild(txt);
    const phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
    function erf(x) { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }
    function zOf(q) { let lo = -4, hi = 4; for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (phi(m) < q) lo = m; else hi = m; } return (lo + hi) / 2; }
    function draw() {
      const svg = s('svg', { viewBox: '0 0 640 280', role: 'img', 'aria-label': '普及曲線とキャズム' });
      const x0 = 30, W = 580, base = 230, H = 190;
      const sx = (z) => x0 + ((z + 3) / 6) * W;
      const pdf = (z) => Math.exp(-z * z / 2);
      let cum = 0;
      SEG.forEach(([n, w], k) => {
        const z1 = k === 0 ? -3 : zOf(cum / 100), z2 = k === SEG.length - 1 ? 3 : zOf((cum + w) / 100);
        const pts = [[sx(z1), base]];
        for (let z = z1; z <= z2 + 1e-9; z += 0.02) pts.push([sx(z), base - pdf(z) * H]);
        pts.push([sx(z2), base]);
        const reached = p > cum;
        svg.appendChild(s('path', { d: APL.linePath(pts) + ' Z', fill: reached ? 'var(--ai)' : '#e4e4e4', 'fill-opacity': reached ? 0.85 : 1, stroke: '#fff', 'stroke-width': 2 }));
        svg.appendChild(s('text', { x: sx((z1 + z2) / 2), y: base + 18, 'text-anchor': 'middle', class: 'svg-text', style: 'font-size:11.5px' }, n));
        svg.appendChild(s('text', { x: sx((z1 + z2) / 2), y: base + 34, 'text-anchor': 'middle', class: 'ax-tick' }, w + '%'));
        cum += w;
      });
      const zc = zOf(0.16);
      svg.appendChild(s('rect', { x: sx(zc) - 5, y: 30, width: 10, height: base - 30, fill: '#fff' }));
      svg.appendChild(s('text', { x: sx(zc), y: 24, 'text-anchor': 'middle', class: 'svg-text b', style: 'fill:var(--shu)' }, 'キャズム'));
      const zp = zOf(Math.min(0.999, Math.max(0.001, p / 100)));
      svg.appendChild(s('line', { x1: sx(zp), x2: sx(zp), y1: 40, y2: base, stroke: 'var(--ink)', 'stroke-width': 1.5 }));
      APL.clear(fig).appendChild(svg);
      let c2 = 0, seg = SEG[0][0];
      for (const [n, w] of SEG) { if (p <= c2 + w) { seg = n; break; } c2 += w; seg = n; }
      txt.textContent = '普及率' + p + '%：いま新たに採用しているのは「' + seg + '」です。' + (p >= 12 && p <= 20 ? '新しさを好む層から、実用性と安心を求める多数派へ移るところに深い溝（キャズム）があり、ここで止まる製品が多くあります。' : '');
    }
    draw();
  }

  function hypeTab(el) {
    let t = 20;
    const fig = h('div', { class: 'canvas' });
    const txt = h('p', { class: 'prose' });
    el.appendChild(APL.slider({ label: '時間の経過', min: 0, max: 100, value: t, onInput: (v) => { t = v; draw(); } }));
    el.appendChild(h('div', { style: { marginTop: '10px' } }, fig));
    el.appendChild(txt);
    const f = (x) => 70 * Math.exp(-Math.pow((x - 22) / 9, 2)) + 45 / (1 + Math.exp(-(x - 62) / 8)) + 5;
    const PH = [[0, 14, '黎明期', '新しい技術が注目され始める。実用例はまだ少ない。'], [14, 30, '「過度な期待」のピーク期', '成功例が話題になり、期待が実力以上に膨らむ。'], [30, 50, '幻滅期', '期待どおりの成果が出ず、関心が急速に冷める。'], [50, 75, '啓発期', '利点と使い方が理解され、実用的な事例が増える。'], [75, 101, '生産性の安定期', '主流として広く使われ、成果が安定する。']];
    function draw() {
      const svg = s('svg', { viewBox: '0 0 640 280', role: 'img', 'aria-label': 'ハイプ・サイクル' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 40, y: 20, w: 570, h: 200, xmin: 0, xmax: 100, ymin: 0, ymax: 85, xticks: [], yticks: [], xlabel: '時間', ylabel: '期待度' });
      PH.forEach(([a, b, n], k) => {
        g.appendChild(s('rect', { x: A.sx(a), y: 20, width: A.sx(Math.min(b, 100)) - A.sx(a), height: 200, fill: k % 2 ? '#f6f6f6' : '#fff' }));
        g.appendChild(s('text', { x: (A.sx(a) + A.sx(Math.min(b, 100))) / 2, y: 248, 'text-anchor': 'middle', class: 'svg-text', style: 'font-size:11px' }, n));
      });
      const pts = [];
      for (let x = 0; x <= 100; x += 0.5) pts.push([A.sx(x), A.sy(f(x))]);
      g.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: 'var(--ai)', 'stroke-width': 2.4 }));
      g.appendChild(s('circle', { cx: A.sx(t), cy: A.sy(f(t)), r: 6, fill: 'var(--shu)', stroke: '#fff', 'stroke-width': 2 }));
      APL.clear(fig).appendChild(svg);
      const ph = PH.find(([a, b]) => t >= a && t < b);
      txt.innerHTML = '<b>' + ph[2] + '</b>：' + ph[3];
    }
    draw();
  }
})();
