/* インシデント・問題・変更管理 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;

  const PROC = ['サービスデスク', 'インシデント管理', '問題管理', '変更管理', 'リリース及び展開管理', '構成管理', 'サービスレベル管理'];
  const STEPS = [
    { p: 0, t: '利用者からの連絡を受け付ける', d: '「経費精算システムにログインできない」と連絡がありました。<b>サービスデスク</b>は利用者からの問合せの単一窓口（SPOC）です。内容を記録し、分類し、影響度と緊急度から優先度を決めます。' },
    { p: 1, t: 'まずサービスを回復する', d: '<b>インシデント管理</b>の目的は、根本原因を突き止めることではなく、<b>できるだけ早くサービスを回復する</b>ことです。既知の回避策（ブラウザの保存情報を消す）を案内して、利用者は使えるようになりました。解決できなければ、専門チームへ段階的に引き継ぎます（エスカレーション）。' },
    { p: 2, t: '根本原因を調べる', d: '同じインシデントが30件届きました。<b>問題管理</b>が根本原因を調査し、認証サーバの設定の誤りが原因だと分かりました。原因と回避策は「既知の誤り」として記録し、再発時の対応に生かします。' },
    { p: 3, t: '変更を評価して承認する', d: '恒久対策として設定を変更するため、変更要求（RFC）を出します。<b>変更管理</b>は、影響とリスクを評価し、変更の可否を判断します（変更諮問委員会 CAB が助言）。緊急の場合も、手順を省かずに迅速に評価します。' },
    { p: 4, t: '計画どおりに本番へ展開する', d: '<b>リリース及び展開管理</b>は、承認された変更を、テスト済みの手順で本番環境へ展開します。失敗したときの切り戻し（ロールバック）手順も用意しておきます。' },
    { p: 5, t: '構成情報を最新にする', d: '<b>構成管理</b>は、サーバの設定などの構成品目（CI）の情報を構成管理データベース（CMDB）に正確に記録し、変更後の状態に更新します。他のプロセスはこの情報を参照します。' },
    { p: 6, t: '合意した水準を守れたか報告する', d: '<b>サービスレベル管理</b>は、サービス提供者と顧客が合意したサービスレベル（SLA：稼働率、応答時間、復旧時間など）の達成状況を測定し、報告します。' },
  ];

  APL.registerLab('itsm', {
    mount(root) {
      const flow = h('div', { class: 'flow' });
      const note = h('div', { class: 'explain' });
      const stepper = APL.stepper({ total: () => STEPS.length, title: (i) => STEPS[i].t, onStep: draw, delay: () => 2600 });
      root.appendChild(stepper.el);
      root.appendChild(flow);
      root.appendChild(h('div', { style: { marginTop: '12px' } }, note));
      root.appendChild(sla());
      stepper.bindKeys(root);
      function draw(i) {
        APL.clear(flow);
        PROC.forEach((p, k) => {
          flow.appendChild(h('span', { class: 'node' + (k === STEPS[i].p ? ' on' : k < STEPS[i].p ? ' done' : '') }, p));
          if (k < PROC.length - 1) flow.appendChild(h('span', { class: 'arr', 'aria-hidden': 'true' }, '›'));
        });
        APL.clear(note).appendChild(h('h4', null, STEPS[i].t));
        note.appendChild(h('p', { html: STEPS[i].d }));
      }
      stepper.reset();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li><b class="key">インシデント管理</b>：サービスを<b class="key">迅速に回復</b>させる（暫定対応でもよい）。<b class="key">問題管理</b>：インシデントの<b class="key">根本原因</b>を突き止め、再発を防ぐ。</li>' +
      '<li><b class="key">変更管理</b>：変更のリスクを評価し、承認されたものだけを実施する。<b class="key">リリース及び展開管理</b>：承認された変更を本番環境へ展開する。</li>' +
      '<li><b class="key">構成管理</b>：構成品目（CI）の情報を CMDB で管理する。</li>' +
      '<li><b class="key">SLA</b>（サービスレベル合意書）：提供者と顧客の間でサービスの水準を合意した文書。OLA は組織内部の合意、UC は外部の供給者との契約。</li>' +
      '<li>サービスデスクは利用者の単一窓口（SPOC）。問合せの記録・一次対応・エスカレーションを行う。</li>' +
      '<li>JIS Q 20000（ISO/IEC 20000）はサービスマネジメントシステムの規格。ITILはその実践のベストプラクティス集。</li>' +
      '</ul>',
  });

  function sla() {
    let days = 20, hours = 12, down = 90, target = 99.5;
    const out = h('div');
    const el = h('div', { class: 'panel', style: { marginTop: '16px' } }, h('h3', null, 'SLAの稼働率を計算する'),
      h('div', { class: 'row' },
        APL.num({ label: 'サービス提供日数', value: days, min: 1, max: 31, unit: '日/月', onInput: (v) => { days = v; upd(); } }),
        APL.num({ label: '1日の提供時間', value: hours, min: 1, max: 24, unit: '時間', onInput: (v) => { hours = v; upd(); } }),
        APL.num({ label: '停止時間', value: down, min: 0, unit: '分/月', onInput: (v) => { down = v; upd(); } }),
        APL.num({ label: '目標稼働率', value: target, min: 90, max: 100, step: 0.1, unit: '%', onInput: (v) => { target = v; upd(); } })),
      out);
    function upd() {
      const total = days * hours * 60;
      const a = total ? (total - down) / total : 0;
      const allow = total * (1 - target / 100);
      APL.clear(out).appendChild(h('div', { style: { marginTop: '8px' } },
        h('p', { html: 'サービス提供時間 ' + days + '日 × ' + hours + '時間 = ' + (days * hours) + '時間（' + total.toLocaleString() + '分）' }),
        h('p', { class: 'result', html: '稼働率 = (' + total.toLocaleString() + ' − ' + down + ') ÷ ' + total.toLocaleString() + ' = <b class="bigval">' + APL.round(a * 100, 3) + '%</b>' }),
        h('p', { html: '目標 ' + target + '% を守るために許される停止時間：<b>' + APL.round(allow, 1) + '分/月</b>　→ ' + (down <= allow ? '<span style="color:var(--ok)">達成</span>' : '<span style="color:var(--ng)">未達成</span>') }),
        h('p', { class: 'note', style: { margin: 0 } }, '稼働率は「サービスを提供すると合意した時間」に対して計算します。計画停止をどう扱うかもSLAで決めておきます。')));
    }
    upd();
    return el;
  }
})();
