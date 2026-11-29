/* クラウドの責任分界 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  const LAYERS = ['アプリケーション', 'データ', 'ランタイム・ミドルウェア', 'OS', '仮想化', 'サーバ（ハードウェア）', 'ストレージ', 'ネットワーク', '施設（データセンター）'];
  // 利用者が管理する層の数（上から）
  const MODELS = [
    { id: 'onp', name: 'オンプレミス', user: 9, ex: '自社のサーバ室に機器を置き、すべてを自分で管理する。' },
    { id: 'iaas', name: 'IaaS', user: 4, ex: '仮想サーバやストレージを借りる。OSから上は利用者が管理する（例：仮想マシンのサービス）。' },
    { id: 'paas', name: 'PaaS', user: 2, ex: 'アプリを動かす環境（OS・ミドルウェア・DBなど）を借りる。利用者は自分のアプリとデータを管理する。' },
    { id: 'saas', name: 'SaaS', user: 0, ex: 'アプリケーションそのものを借りる（例：Webメール、グループウェア）。利用者は設定とデータの扱い、アカウント管理に責任を持つ。' },
  ];
  const QUIZ = [
    { q: '仮想マシンを借り、OSのパッチ適用から自分で行う', a: 'iaas' },
    { q: '作ったプログラムを置くだけで、実行環境とDBが用意される', a: 'paas' },
    { q: 'Webブラウザから使う勤怠管理サービスを契約する', a: 'saas' },
    { q: '購入したサーバを自社のマシン室で運用する', a: 'onp' },
  ];

  APL.registerLab('cloud', {
    mount(root) {
      let sel = 'iaas';
      const fig = h('div', { class: 'canvas scroll' });
      const txt = h('p', { class: 'prose' });
      root.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: '形態', value: sel, items: MODELS.map((m) => ({ value: m.id, label: m.name })), onChange: (v) => { sel = v; draw(); } })));
      root.appendChild(fig);
      root.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } }, h('span', null, h('i', { class: 'sq', style: { background: 'var(--ai)' } }), '利用者が管理'), h('span', null, h('i', { class: 'sq', style: { background: '#e2e2e2' } }), '事業者が管理')));
      root.appendChild(txt);
      const qz = h('div', { class: 'sec' }, h('h2', null, 'どの形態か'));
      QUIZ.forEach((q) => {
        const fb = h('span', { class: 'small', style: { marginLeft: '8px' }, 'aria-live': 'polite' });
        qz.appendChild(h('div', { class: 'panel', style: { marginBottom: '8px' } }, h('p', { style: { margin: '0 0 6px' } }, q.q),
          h('div', { class: 'row' }, MODELS.map((m) => h('button', { class: 'btn small', type: 'button', onclick: () => { fb.innerHTML = m.id === q.a ? '<b style="color:var(--ok)">正解</b>' : '<b style="color:var(--ng)">不正解（' + MODELS.find((x) => x.id === q.a).name + '）</b>'; } }, m.name)), fb)));
      });
      root.appendChild(qz);
      function draw() {
        const W = 760, colW = 160, x0 = 170, rh = 30;
        const svg = s('svg', { viewBox: `0 0 ${W} ${40 + LAYERS.length * rh + 10}`, style: 'min-width:640px', role: 'img', 'aria-label': '形態ごとの管理責任の図' });
        MODELS.forEach((m, c) => {
          const x = x0 + c * (colW + 6);
          const on = m.id === sel;
          svg.appendChild(s('text', { x: x + colW / 2, y: 24, 'text-anchor': 'middle', class: 'svg-text b', style: on ? 'font-size:15px' : 'fill:#8c8c8c' }, m.name));
          LAYERS.forEach((L, r) => {
            const user = r < m.user;
            svg.appendChild(s('rect', { x, y: 36 + r * rh, width: colW, height: rh - 4, rx: 2, fill: user ? 'var(--ai)' : '#e2e2e2', opacity: on ? 1 : 0.35 }));
            if (on) svg.appendChild(s('text', { x: x + colW / 2, y: 36 + r * rh + 18, 'text-anchor': 'middle', class: 'svg-text', style: 'font-size:11.5px;fill:' + (user ? '#fff' : '#333') }, user ? '利用者' : '事業者'));
          });
          if (on) svg.appendChild(s('rect', { x: x - 3, y: 33, width: colW + 6, height: LAYERS.length * rh + 2, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2 }));
        });
        LAYERS.forEach((L, r) => svg.appendChild(s('text', { x: x0 - 10, y: 36 + r * rh + 18, 'text-anchor': 'end', class: 'svg-text' }, L)));
        APL.clear(fig).appendChild(svg);
        txt.textContent = MODELS.find((m) => m.id === sel).ex;
      }
      draw();
    },
    points: '<ul>' +
      '<li><b class="key">IaaS</b>：サーバ・ストレージ・ネットワークなどの基盤を提供。<b class="key">PaaS</b>：アプリを動かす実行環境まで提供。<b class="key">SaaS</b>：アプリケーションの機能そのものを提供。</li>' +
      '<li>どの形態でも、<b class="key">データとアカウントの管理</b>は利用者側の責任として残る（責任共有モデル）。</li>' +
      '<li>配置モデル：パブリック、プライベート、コミュニティ、ハイブリッドクラウド。</li>' +
      '<li><b class="key">ハウジング</b>は自社の機器を事業者の施設に置く。<b class="key">ホスティング</b>は事業者の機器を借りる。</li>' +
      '<li>クラウドの特徴：オンデマンド・セルフサービス、幅広いネットワークアクセス、リソースの共用、スピーディな拡張性（スケールアウト・スケールアップ）、サービスが計測可能（従量課金）。</li>' +
      '</ul>',
  });
})();
