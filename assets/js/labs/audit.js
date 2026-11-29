/* システム監査の流れ */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;

  const STEPS = [
    { n: '監査計画', t: '監査計画を立てる', d: 'リスクの大きさに応じて、中長期計画・年度計画・個別計画を作ります。何を（監査対象）、何のために（監査目的）、いつ、誰が、どの手続で監査するかを決めます。', do: ['リスクに応じて重点を決める（リスクアプローチ）'], dont: [] },
    { n: '予備調査', t: '予備調査で全体をつかむ', d: '関係する文書を集め、担当者に話を聞くなどして、監査対象の業務とシステムの概要、問題がありそうな点を把握します。必要なら監査計画を見直します。', do: ['規程・マニュアル・管理資料の入手', '概要の聞取り'], dont: [] },
    { n: '本調査', t: '本調査で監査証拠を集める', d: '監査手続を実施して、結論の裏付けとなる<b>監査証拠</b>を入手し、<b>監査調書</b>に記録します。', do: ['インタビュー（質問）、ドキュメントレビュー', '突合・照合（記録どうしを突き合わせる）、現地調査・観察', 'コンピュータ支援監査技法（CAAT）による検証'], dont: ['被監査部門の代わりに業務を行う'] },
    { n: '評価・結論', t: '監査証拠から結論を出す', d: '監査調書にまとめた監査証拠に基づいて、コントロール（管理の仕組み）が適切に整備・運用されているかを評価し、結論を出します。結論は<b>十分かつ適切な監査証拠</b>に基づく必要があります。', do: ['監査調書に基づいて評価する'], dont: ['証拠のない推測で結論を出す'] },
    { n: '監査報告', t: '監査報告書を出す', d: '監査の結果を監査報告書にまとめ、監査の依頼者（経営者など）に報告します。指摘事項と<b>改善勧告</b>を含めます。', do: ['指摘事項と改善勧告を報告する'], dont: ['改善策を自ら実施する'] },
    { n: 'フォローアップ', t: '改善の状況を確かめる', d: '改善勧告に対して、被監査部門が改善計画を立てて実施します。監査人は、<b>改善が実施されているかを確認</b>します（改善を実施する責任は被監査部門にある）。', do: ['改善状況の確認・評価'], dont: ['改善作業を代わりに行う'] },
  ];
  const QUIZ = [
    { q: '監査報告書で、改善が必要な事項について改善勧告をする。', a: true, why: '改善勧告は監査人の役割です。' },
    { q: '見つけた不備を、監査人がその場で修正する。', a: false, why: '修正は被監査部門が行います。監査人が行うと独立性を損ないます。' },
    { q: '監査証拠を入手し、監査調書に記録する。', a: true, why: '結論の根拠となる監査証拠を集め、監査調書に残します。' },
    { q: 'システム開発部門の担当者が、自部門の開発したシステムを監査する。', a: false, why: '監査対象から独立した立場（外観上・精神上の独立性）が必要です。' },
    { q: '改善勧告に対する改善状況を、フォローアップで確認する。', a: true, why: 'フォローアップは改善の実施状況を確かめる手続です。' },
  ];

  APL.registerLab('audit', {
    mount(root) {
      const flow = h('div', { class: 'flow' });
      const note = h('div', { class: 'explain' });
      const dd = h('div', { class: 'grid2' });
      const stepper = APL.stepper({ total: () => STEPS.length, title: (i) => STEPS[i].n, onStep: draw, delay: () => 2600 });
      root.appendChild(stepper.el);
      root.appendChild(flow);
      root.appendChild(h('div', { style: { marginTop: '12px' } }, note));
      root.appendChild(h('div', { style: { marginTop: '10px' } }, dd));
      root.appendChild(quiz());
      stepper.bindKeys(root);
      function draw(i) {
        APL.clear(flow);
        STEPS.forEach((st, k) => {
          flow.appendChild(h('span', { class: 'node' + (k === i ? ' on' : k < i ? ' done' : '') }, st.n));
          if (k < STEPS.length - 1) flow.appendChild(h('span', { class: 'arr', 'aria-hidden': 'true' }, '›'));
        });
        const st = STEPS[i];
        APL.clear(note).appendChild(h('h4', null, st.t));
        note.appendChild(h('p', { html: st.d }));
        APL.clear(dd);
        dd.appendChild(h('div', { class: 'panel' }, h('h3', null, '監査人がすること'), st.do.length ? h('ul', { style: { margin: 0, paddingLeft: '1.2em' } }, st.do.map((x) => h('li', null, x))) : h('p', { class: 'muted small', style: { margin: 0 } }, '—')));
        dd.appendChild(h('div', { class: 'panel' }, h('h3', null, '監査人がしないこと'), st.dont.length ? h('ul', { style: { margin: 0, paddingLeft: '1.2em' } }, st.dont.map((x) => h('li', null, x))) : h('p', { class: 'muted small', style: { margin: 0 } }, '—')));
      }
      stepper.reset();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li>システム監査は、独立かつ専門的な立場の<b class="key">システム監査人</b>が、情報システムに関するリスクへの対応（コントロール）が適切かを点検・評価し、助言・勧告する。</li>' +
      '<li>手順：監査計画 → 予備調査 → 本調査 → 評価・結論 → <b class="key">監査報告</b> → <b class="key">フォローアップ</b>。</li>' +
      '<li>結論は<b class="key">監査証拠</b>に基づき、その過程を<b class="key">監査調書</b>に記録する。</li>' +
      '<li>監査人は<b class="key">独立性</b>（外観上・精神上）を保つ。改善の実施は被監査部門の責任で、監査人は確認する立場。</li>' +
      '<li>内部統制の基本的要素：統制環境、リスクの評価と対応、統制活動、情報と伝達、モニタリング、ITへの対応。</li>' +
      '<li>職務の分離（承認者と実行者を分ける）は、不正や誤りを防ぐ代表的な統制活動。</li>' +
      '</ul>',
  });

  function quiz() {
    const el = h('div', { class: 'sec' }, h('h2', null, '監査人の行為として適切か'));
    QUIZ.forEach((q) => {
      const fb = h('p', { class: 'small', style: { margin: '6px 0 0', minHeight: '1.4em' }, 'aria-live': 'polite' });
      const ans = (v) => { fb.innerHTML = (v === q.a ? '<b style="color:var(--ok)">正解</b>　' : '<b style="color:var(--ng)">不正解</b>　') + q.why; };
      el.appendChild(h('div', { class: 'panel', style: { marginBottom: '8px' } }, h('p', { style: { margin: '0 0 6px' } }, q.q),
        h('div', { class: 'row' }, h('button', { class: 'btn small', type: 'button', onclick: () => ans(true) }, '適切'), h('button', { class: 'btn small', type: 'button', onclick: () => ans(false) }, '不適切')), fb));
    });
    return el;
  }
})();
