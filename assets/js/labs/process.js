/* 開発プロセス */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  const MODELS = {
    wf: { label: 'ウォーターフォール', text: '工程を順番に1回ずつ進め、前の工程に戻らないことを前提にする。各工程の終わりに成果物をレビューして承認する。要件が固まっている大規模開発向き。後の工程で要件の誤りが見つかると手戻りが大きい。' },
    v: { label: 'V字モデル', text: '設計の各段階と、それを確認するテストの段階を対応させる。上流の設計を検証するテストは、下流のテストより後に行う。テストの計画を設計と同時に立てられる。' },
    spiral: { label: 'スパイラル', text: 'システムを部分に分け、計画・リスク分析・開発・評価を何周も繰り返して徐々に大きくする。周回ごとにリスクを分析するのが特徴。' },
    proto: { label: 'プロトタイピング', text: '早い段階で試作品を作り、利用者に触ってもらって要求を確認する。要求があいまいな場合に向く。試作を繰り返すと費用と期間が膨らみやすい。' },
    agile: { label: 'アジャイル', text: '短い期間（イテレーション、スクラムではスプリント）で、設計・実装・テストを繰り返し、動くソフトウェアを少しずつリリースする。変化への対応を重視する。' },
  };

  APL.registerLab('process', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'models', label: '開発モデルの比較', render: modelTab },
        { id: 'scrum', label: 'スクラムの1スプリント', render: scrumTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">V字モデル</b>：要件定義↔システムテスト、基本設計↔結合テスト、詳細設計↔単体テスト のように設計とテストを対応させる。</li>' +
      '<li><b class="key">スクラム</b>の役割：プロダクトオーナー（何を作るかと優先順位）、スクラムマスター（進め方の支援・障害の除去）、開発者。</li>' +
      '<li>スクラムのイベント：スプリントプランニング、<b class="key">デイリースクラム</b>（15分以内）、スプリントレビュー（成果物の確認）、<b class="key">レトロスペクティブ</b>（進め方の振り返り）。</li>' +
      '<li>XP（エクストリームプログラミング）のプラクティス：<b class="key">ペアプログラミング</b>、テスト駆動開発（先にテストを書く）、リファクタリング（外部の振る舞いを変えずに内部を改善）、継続的インテグレーション。</li>' +
      '<li>DevOps：開発と運用が協力し、CI/CDで頻繁に安全にリリースする。</li>' +
      '<li>リバースエンジニアリング：既存のプログラムから仕様や設計を導き出す。フォワードエンジニアリングと組み合わせて作り直すのがリエンジニアリング。</li>' +
      '</ul>',
  });

  function arrowDefs(svg) {
    svg.appendChild(s('defs', null, s('marker', { id: 'arw3', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ink)' }))));
  }
  function box(svg, x, y, w, t, fill) {
    svg.appendChild(s('rect', { x, y, width: w, height: 34, rx: 4, fill: fill || '#fff', stroke: 'var(--ink)', 'stroke-width': 1.4 }));
    svg.appendChild(s('text', { x: x + w / 2, y: y + 22, 'text-anchor': 'middle', class: 'svg-text' }, t));
  }
  const arrow = (svg, d, dash) => svg.appendChild(s('path', { d, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.4, 'marker-end': 'url(#arw3)', 'stroke-dasharray': dash ? '4 4' : null }));

  function modelTab(el) {
    let m = 'wf';
    const fig = h('div', { class: 'canvas scroll' });
    const txt = h('p', { class: 'prose' });
    el.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: 'モデル', value: m, items: Object.keys(MODELS).map((k) => ({ value: k, label: MODELS[k].label })), onChange: (v) => { m = v; draw(); } })));
    el.appendChild(fig);
    el.appendChild(txt);
    function draw() {
      const svg = s('svg', { viewBox: '0 0 720 320', style: 'min-width:560px', role: 'img', 'aria-label': MODELS[m].label + 'の図' });
      arrowDefs(svg);
      if (m === 'wf') {
        ['要件定義', '外部設計', '内部設計', 'プログラミング', 'テスト', '運用・保守'].forEach((t, k) => {
          box(svg, 20 + k * 112, 20 + k * 46, 120, t);
          if (k < 5) arrow(svg, `M${140 + k * 112} ${37 + k * 46} H${150 + k * 112} V${66 + k * 46}`);
        });
      } else if (m === 'v') {
        const L = ['要件定義', '基本設計', '詳細設計'], R = ['システムテスト', '結合テスト', '単体テスト'];
        L.forEach((t, k) => box(svg, 30 + k * 70, 20 + k * 80, 150, t));
        R.forEach((t, k) => box(svg, 540 - k * 70, 20 + k * 80, 150, t));
        box(svg, 285, 260, 150, 'プログラミング', 'var(--wash)');
        L.forEach((_, k) => arrow(svg, `M${180 + k * 70} ${37 + k * 80} H${540 - k * 70}`, true));
        svg.appendChild(s('text', { x: 360, y: 30, 'text-anchor': 'middle', class: 'svg-text sub' }, '点線：設計した内容をテストで確かめる対応'));
        arrow(svg, 'M240 214 L300 258'); arrow(svg, 'M420 258 L480 214');
      } else if (m === 'spiral') {
        const pts = [];
        for (let a = 0; a < Math.PI * 6; a += 0.05) { const r = 12 + a * 7; pts.push([360 + r * Math.cos(a), 160 + r * Math.sin(a)]); }
        svg.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: 'var(--ai)', 'stroke-width': 2 }));
        svg.appendChild(s('line', { x1: 160, x2: 560, y1: 160, y2: 160, stroke: '#ccc' }));
        svg.appendChild(s('line', { x1: 360, x2: 360, y1: 20, y2: 300, stroke: '#ccc' }));
        [['目標・計画', 200, 60], ['リスク分析', 520, 60], ['開発・テスト', 520, 290], ['評価・次の計画', 200, 290]].forEach(([t, x, y]) => svg.appendChild(s('text', { x, y, 'text-anchor': 'middle', class: 'svg-text b' }, t)));
      } else if (m === 'proto') {
        box(svg, 40, 140, 120, '要求の聞取り');
        box(svg, 230, 60, 120, '試作品を作る');
        box(svg, 420, 140, 120, '利用者が評価');
        box(svg, 230, 220, 120, '要求を修正');
        box(svg, 580, 140, 120, '本開発へ', 'var(--ai-2)');
        arrow(svg, 'M160 150 L230 90'); arrow(svg, 'M350 80 L420 145'); arrow(svg, 'M420 170 L350 230'); arrow(svg, 'M230 235 L180 235 L180 100 L228 82'); arrow(svg, 'M540 157 H578');
        svg.appendChild(s('text', { x: 560, y: 132, 'text-anchor': 'middle', class: 'svg-text sub' }, '合意できたら'));
      } else {
        for (let k = 0; k < 3; k++) {
          const x = 20 + k * 235;
          svg.appendChild(s('rect', { x, y: 40, width: 215, height: 230, rx: 6, fill: 'var(--wash)', stroke: 'none' }));
          svg.appendChild(s('text', { x: x + 12, y: 64, class: 'svg-text b' }, 'イテレーション' + (k + 1)));
          ['計画', '設計・実装', 'テスト', 'リリース'].forEach((t, j) => box(svg, x + 30, 80 + j * 46, 155, t, j === 3 ? 'var(--ai-2)' : '#fff'));
          if (k < 2) arrow(svg, `M${x + 215} 155 H${x + 233}`);
        }
      }
      APL.clear(fig).appendChild(svg);
      txt.textContent = MODELS[m].text;
    }
    draw();
  }

  function scrumTab(el) {
    const items = ['ログイン', '商品検索', 'カート', '決済', 'レビュー投稿', '通知設定'];
    const STEPS = [
      { t: 'プロダクトバックログ', who: 'プロダクトオーナー', d: '作りたい機能（プロダクトバックログアイテム）を、価値の高い順に並べます。並べる責任はプロダクトオーナーにあります。', cols: { pb: [0, 1, 2, 3, 4, 5], sb: [], doing: [], done: [] } },
      { t: 'スプリントプランニング', who: 'スクラムチーム全員', d: '今回のスプリント（1〜4週間）で何を完成させるかを決め、作業に分解します。上から3つを選びました。', cols: { pb: [3, 4, 5], sb: [0, 1, 2], doing: [], done: [] } },
      { t: 'デイリースクラム（1日目）', who: '開発者', d: '毎日同じ時刻に15分以内で、ゴールに向けた進み具合と今日の計画を確認します。', cols: { pb: [3, 4, 5], sb: [1, 2], doing: [0], done: [] } },
      { t: 'デイリースクラム（5日目）', who: '開発者', d: '問題があれば、スクラムマスターが障害を取り除く手助けをします。', cols: { pb: [3, 4, 5], sb: [2], doing: [1], done: [0] } },
      { t: 'スプリントレビュー', who: 'チームと利害関係者', d: '完成した動くソフトウェアを利害関係者に見せ、意見を受けてプロダクトバックログを見直します。「カート」は完成の定義を満たさなかったので戻し、新しい要望を追加しました。', cols: { pb: [2, 3, 6, 4, 5], sb: [], doing: [], done: [0, 1] } },
      { t: 'スプリントレトロスペクティブ', who: 'スクラムチーム', d: '作ったものではなく、進め方（人・やり取り・プロセス・道具）を振り返り、次のスプリントの改善点を決めます。', cols: { pb: [2, 3, 6, 4, 5], sb: [], doing: [], done: [0, 1] }, retro: true },
    ];
    const names = items.concat(['お気に入り（新しい要望）']);
    const board = h('div', { class: 'grid3', style: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' } });
    const note = h('div', { class: 'explain' });
    const stepper = APL.stepper({ total: () => STEPS.length, title: (i) => STEPS[i].t, onStep: draw, delay: () => 2400 });
    el.appendChild(stepper.el);
    el.appendChild(note);
    el.appendChild(h('div', { style: { marginTop: '12px', overflowX: 'auto' } }, board));
    function draw(i) {
      const st = STEPS[i];
      APL.clear(note).appendChild(h('h4', null, st.t, h('span', { class: 'small muted', style: { fontWeight: 400, marginLeft: '10px' } }, '担当：' + st.who)));
      note.appendChild(h('p', null, st.d));
      if (st.retro) note.appendChild(h('ul', { class: 'small' }, h('li', null, '良かった：毎日の確認で詰まりを早く共有できた'), h('li', null, '改善：「完成の定義」にテストの自動化を加える')));
      APL.clear(board);
      [['pb', 'プロダクトバックログ'], ['sb', 'スプリントバックログ'], ['doing', '作業中'], ['done', '完成']].forEach(([k, t]) => {
        board.appendChild(h('div', { class: 'panel', style: { minHeight: '220px', minWidth: '140px' } }, h('h3', null, t),
          st.cols[k].map((n) => h('div', { style: { border: '1px solid var(--rule)', borderLeft: '3px solid ' + (k === 'done' ? 'var(--ok)' : n === 6 ? 'var(--shu)' : 'var(--ai)'), padding: '4px 8px', marginBottom: '6px', fontSize: '14px', background: '#fff' } }, names[n]))));
      });
    }
    stepper.reset();
    return { destroy() { stepper.stop(); } };
  }
})();
