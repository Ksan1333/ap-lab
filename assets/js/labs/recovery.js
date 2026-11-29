/* 障害回復（ロールフォワード・ロールバック） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const ACT = { none: '何もしない', fwd: 'ロールフォワード', back: 'ロールバック' };

  const TX = [
    { name: 'T1', start: 6, end: 30 },
    { name: 'T2', start: 22, end: 62 },
    { name: 'T3', start: 46, end: 70 },
    { name: 'T4', start: 30, end: null },
    { name: 'T5', start: 64, end: null },
  ];
  const CP = 40, FAIL = 82;

  function answer(mode, t) {
    if (mode === 'system') {
      if (t.end != null && t.end < CP) return ['none', 'チェックポイントより前にコミット済み。更新はチェックポイントで書き出されているので、何もしなくてよい。'];
      if (t.end != null) return ['fwd', 'コミット済みだが、チェックポイント後の更新がデータベースに書き出されていない。更新後ログでやり直す。'];
      if (t.start < CP) return ['back', '障害時点で未コミット。チェックポイントで途中までの更新が書き出されているので、更新前ログで取り消す。'];
      return ['none', '障害時点で未コミットだが、チェックポイント後に開始したので更新はまだデータベースに書き出されていない。'];
    }
    if (t.end != null) return ['fwd', 'バックアップ取得後にコミットされた更新を、更新後ログで反映し直す。'];
    return ['none', '未コミットなので反映しない（バックアップには含まれていない）。'];
  }

  APL.registerLab('recovery', {
    mount(root) {
      let mode = 'system';
      const picks = {};
      const fig = h('div', { class: 'canvas scroll' });
      const quiz = h('div');
      const premise = h('p', { class: 'small' });
      root.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: '障害の種類', value: mode, items: [{ value: 'system', label: 'システム障害（電源断など）' }, { value: 'media', label: '媒体障害（ディスク故障）' }], onChange: (v) => { mode = v; Object.keys(picks).forEach((k) => delete picks[k]); draw(); } })));
      root.appendChild(premise);
      root.appendChild(fig);
      root.appendChild(quiz);
      function draw() {
        premise.textContent = mode === 'system'
          ? '前提：データベースへの更新は、チェックポイントのときにまとめて書き出される。障害後はチェックポイント時点の状態から回復する。'
          : '前提：時刻0でバックアップを取得している。ディスクが壊れたので、バックアップを別のディスクに復元してから回復する。';
        const W = 700, x0 = 60, w = 600, sx = (t) => x0 + (t / 100) * w;
        const svg = s('svg', { viewBox: `0 0 ${W} 260`, style: 'min-width:560px', role: 'img', 'aria-label': 'トランザクションの時間図' });
        svg.appendChild(s('line', { x1: x0, x2: x0 + w, y1: 226, y2: 226, stroke: '#b9b9b9' }));
        svg.appendChild(s('text', { class: 'ax-label', x: x0 + w, y: 246, 'text-anchor': 'end' }, '時間'));
        const vline = (t, label, color, dash) => {
          svg.appendChild(s('line', { x1: sx(t), x2: sx(t), y1: 14, y2: 226, stroke: color, 'stroke-width': 2, 'stroke-dasharray': dash || null }));
          svg.appendChild(s('text', { x: sx(t), y: 244, 'text-anchor': 'middle', class: 'svg-text b', style: 'fill:' + color }, label));
        };
        if (mode === 'system') vline(CP, 'チェックポイント', 'var(--ai)', '5 4');
        else vline(0.5, 'バックアップ', 'var(--ai)', '5 4');
        vline(FAIL, '障害発生', 'var(--ng)');
        TX.forEach((t, i) => {
          const y = 30 + i * 38;
          svg.appendChild(s('text', { x: 20, y: y + 5, class: 'svg-text b' }, t.name));
          const end = t.end == null ? FAIL : t.end;
          svg.appendChild(s('line', { x1: sx(t.start), x2: sx(end), y1: y, y2: y, stroke: 'var(--ink)', 'stroke-width': 3 }));
          svg.appendChild(s('circle', { cx: sx(t.start), cy: y, r: 4, fill: 'var(--ink)' }));
          if (t.end != null) {
            svg.appendChild(s('rect', { x: sx(t.end) - 4, y: y - 9, width: 8, height: 18, fill: 'var(--ink)' }));
            svg.appendChild(s('text', { x: sx(t.end) + 8, y: y + 4, class: 'svg-text sub' }, 'コミット'));
          } else {
            svg.appendChild(s('text', { x: sx(FAIL) + 8, y: y + 4, class: 'svg-text sub', style: 'fill:var(--ng)' }, '未コミット'));
          }
        });
        APL.clear(fig).appendChild(svg);
        APL.clear(quiz);
        quiz.appendChild(h('p', { class: 'small muted', style: { marginTop: '10px' } }, '各トランザクションに必要な回復処理を選んでください。'));
        const rows = TX.map((t) => {
          const [ans, why] = answer(mode, t);
          const fb = h('div', { class: 'small', style: { minHeight: '1.4em' } });
          const btns = Object.keys(ACT).map((k) => h('button', { type: 'button', class: 'btn small' + (picks[t.name] === k ? ' quiet' : ''), 'aria-pressed': picks[t.name] === k ? 'true' : 'false', onclick: () => { picks[t.name] = k; draw(); } }, ACT[k]));
          if (picks[t.name]) fb.innerHTML = (picks[t.name] === ans ? '<b style="color:var(--ok)">正解</b>　' : '<b style="color:var(--ng)">不正解（正しくは' + ACT[ans] + '）</b>　') + why;
          return [h('b', null, t.name), h('div', null, h('div', { class: 'row' }, btns), fb)];
        });
        quiz.appendChild(APL.table(['', '回復処理'], rows));
        quiz.appendChild(h('div', { class: 'row', style: { marginTop: '8px' } }, h('button', { class: 'btn small', type: 'button', onclick: () => { TX.forEach((t) => { picks[t.name] = answer(mode, t)[0]; }); draw(); } }, 'すべての答えを見る')));
      }
      draw();
    },
    points: '<ul>' +
      '<li><b class="key">ロールフォワード</b>：更新後ログ（後イメージ）を使って、コミット済みの更新をやり直す。</li>' +
      '<li><b class="key">ロールバック</b>：更新前ログ（前イメージ）を使って、未コミットの更新を取り消す。</li>' +
      '<li>システム障害では、チェックポイント後にコミットしたものをロールフォワード、障害時に未コミットのものをロールバックする。チェックポイント前にコミット済みのものは何もしない。</li>' +
      '<li><b class="key">媒体障害</b>では、バックアップを復元し、その後にコミットされたトランザクションを更新後ログでロールフォワードする。</li>' +
      '<li>トランザクションの性質 <b class="key">ACID</b>：原子性（全部か無か）、一貫性、独立性（同時実行しても互いに影響しない）、耐久性（コミットした結果は失われない）。</li>' +
      '<li>2相コミット：分散DBで全サイトに「コミットできるか」を確認（第1相）してから一斉にコミット（第2相）する。</li>' +
      '</ul>',
  });
})();
