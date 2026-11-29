/* 調達と契約 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  const STEPS = [
    { t: '情報提供依頼（RFI）', dir: 1, doc: 'RFI', d: '発注者が、候補となるベンダに、技術動向や製品・サービスの情報の提供を依頼します。調達の範囲や実現方法を検討する材料にします。' },
    { t: '情報の提供', dir: -1, doc: '資料', d: 'ベンダが自社の製品・事例などの情報を提供します。' },
    { t: '提案依頼書（RFP）の提示', dir: 1, doc: 'RFP', d: '発注者が、システムの目的・概要、要件、調達条件（納期・契約形態など）をまとめた<b>提案依頼書</b>を示し、提案を求めます。評価の基準は、提案を受ける前に決めておきます。' },
    { t: '提案書・見積書の提出', dir: -1, doc: '提案書', d: 'ベンダが、RFPに沿って提案書と見積書を提出します。' },
    { t: '提案の評価とベンダの選定', dir: 0, score: true, d: 'あらかじめ決めた評価項目と重みで、提案を公平に比較します。重みを変えると結果が変わることを確かめてください。' },
    { t: '契約の締結', dir: 0, contract: true, d: '選定したベンダと契約します。作業の性質に合わせて契約形態を選びます。' },
    { t: '受入れ（検収）', dir: -1, doc: '成果物', d: '納品された成果物を、発注者が受入れテストで確認し、合格なら検収します。' },
  ];

  APL.registerLab('procure', {
    mount(root) {
      const fig = h('div', { class: 'canvas scroll' });
      const note = h('div', { class: 'explain' });
      const extra = h('div');
      const w = { func: 40, price: 30, exp: 20, sup: 10 };
      const stepper = APL.stepper({ total: () => STEPS.length, title: (i) => STEPS[i].t, onStep: draw, delay: () => 2400 });
      root.appendChild(stepper.el);
      root.appendChild(fig);
      root.appendChild(h('div', { style: { marginTop: '12px' } }, note));
      root.appendChild(extra);
      stepper.bindKeys(root);
      function draw(i) {
        const st = STEPS[i];
        const svg = s('svg', { viewBox: '0 0 720 170', style: 'min-width:520px', role: 'img', 'aria-label': st.t });
        svg.appendChild(APL.dev.building(110, 80, { name: '発注者' }));
        ['ベンダA', 'ベンダB', 'ベンダC'].forEach((n, k) => svg.appendChild(APL.dev.building(470 + k * 90, 80, { name: n })));
        if (st.dir) {
          const y = 70;
          const x1 = st.dir > 0 ? 160 : 420, x2 = st.dir > 0 ? 420 : 160;
          svg.appendChild(s('defs', null, s('marker', { id: 'arw5', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ink)' }))));
          svg.appendChild(s('line', { x1, x2, y1: y, y2: y, stroke: 'var(--ink)', 'stroke-width': 2, 'marker-end': 'url(#arw5)' }));
          svg.appendChild(s('rect', { x: 255, y: y - 34, width: 70, height: 26, rx: 3, fill: 'var(--ai-2)', stroke: 'var(--ai)' }));
          svg.appendChild(s('text', { x: 290, y: y - 16, 'text-anchor': 'middle', class: 'svg-text b' }, st.doc));
        }
        APL.clear(fig).appendChild(svg);
        APL.clear(note).appendChild(h('h4', null, st.t));
        note.appendChild(h('p', { html: st.d }));
        APL.clear(extra);
        if (st.score) extra.appendChild(scoring(w));
        if (st.contract) extra.appendChild(contracts());
      }
      stepper.reset();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li>調達の流れ：<b class="key">RFI</b>（情報提供依頼）→ <b class="key">RFP</b>（提案依頼書）→ 提案書・見積書 → 評価・選定 → 契約 → 受入れ。</li>' +
      '<li>評価基準（評価項目と重み）は<b class="key">提案を受け取る前に</b>決めておく。</li>' +
      '<li><b class="key">請負契約</b>：仕事の<b class="key">完成</b>を約束する。成果物が契約に適合しなければ受注者が責任を負う（契約不適合責任）。指揮命令は受注者が行う。</li>' +
      '<li><b class="key">準委任契約</b>：事務の処理（作業の遂行）を約束し、完成の義務はない。<b class="key">善管注意義務</b>を負う。成果に対して報酬を払う「成果完成型」もある。</li>' +
      '<li>要件定義のように内容が固まっていない工程は準委任、内容が確定した設計・製造は請負、と工程ごとに契約を分ける（多段階契約）。</li>' +
      '<li>グリーン調達：環境負荷の小さい製品やサービスを優先して調達する。</li>' +
      '</ul>',
  });

  function scoring(w) {
    const V = [
      { n: 'ベンダA', func: 9, price: 5, exp: 8, sup: 7 },
      { n: 'ベンダB', func: 7, price: 9, exp: 6, sup: 6 },
      { n: 'ベンダC', func: 8, price: 7, exp: 7, sup: 9 },
    ];
    const C = [['func', '機能'], ['price', '価格'], ['exp', '実績'], ['sup', '保守体制']];
    const out = h('div');
    const el = h('div', { class: 'panel', style: { marginTop: '12px' } }, h('h3', null, '重み付け評価', h('small', null, '各項目10点満点 × 重み（%）')),
      h('div', { class: 'row' }, C.map(([k, n]) => APL.num({ label: n, value: w[k], min: 0, max: 100, unit: '%', onInput: (v) => { w[k] = v; upd(); } }))), out);
    function upd() {
      const sumW = C.reduce((a, [k]) => a + w[k], 0) || 1;
      const scores = V.map((v) => C.reduce((a, [k]) => a + v[k] * w[k], 0) / sumW);
      const best = scores.indexOf(Math.max(...scores));
      APL.clear(out).appendChild(APL.table(['ベンダ'].concat(C.map(([, n]) => n)).concat(['合計（10点満点）']), V.map((v, i) => ({ cells: [v.n].concat(C.map(([k]) => v[k])).concat(['<b>' + APL.round(scores[i], 2) + '</b>']), cls: i === best ? 'match' : '' }))));
      out.appendChild(h('p', { class: 'small', style: { margin: '6px 0 0' } }, '選定：' + V[best].n + (sumW !== 100 ? '（重みの合計が' + sumW + '%なので、合計で割って計算）' : '')));
    }
    upd();
    return el;
  }
  function contracts() {
    return h('div', { class: 'panel', style: { marginTop: '12px' } }, h('h3', null, '契約形態の比較'),
      APL.table(['', '請負', '準委任', '労働者派遣'], [
        ['約束するもの', '仕事の完成', '事務処理の遂行', '労働者の派遣'],
        ['作業者への指揮命令', '受注者', '受注者', '<b>派遣先（発注者）</b>'],
        ['完成の義務', 'あり', 'なし（善管注意義務）', '—'],
        ['成果物の不具合', '契約不適合責任', '原則負わない', '—'],
      ]),
      h('p', { class: 'note', style: { margin: '6px 0 0' } }, '請負・準委任なのに発注者が作業者へ直接指示すると「偽装請負」になります（法務の実験室で確認できます）。'));
  }
})();
