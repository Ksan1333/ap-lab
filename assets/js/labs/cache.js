/* キャッシュメモリ */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('cache', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'eat', label: '実効アクセス時間', render: eatTab },
        { id: 'map', label: '割り当て方式とヒット', render: mapTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">実効アクセス時間</b> = ヒット率 × キャッシュのアクセス時間 + (1 − ヒット率) × 主記憶のアクセス時間。</li>' +
      '<li>割り当て方式：<b class="key">ダイレクトマップ</b>（ブロックごとに置ける場所が1つ。番号 mod ライン数）、<b class="key">セットアソシアティブ</b>（決まったセットの中ならどこでも）、<b class="key">フルアソシアティブ</b>（どこでも）。</li>' +
      '<li>ダイレクトマップは仕組みが単純だが、同じ場所を取り合うブロックが交互に使われるとミスが続く（競合ミス）。</li>' +
      '<li>書込み方式：<b class="key">ライトスルー</b>はキャッシュと主記憶に同時に書く（一致が保たれる）。<b class="key">ライトバック</b>はキャッシュだけに書き、追い出すときに主記憶へ書き戻す（速いが一致の管理が必要）。</li>' +
      '<li>キャッシュが効くのは<b class="key">参照の局所性</b>があるから：最近使ったものはまた使う（時間的局所性）、近くの番地も使う（空間的局所性）。</li>' +
      '</ul>',
  });

  function eatTab(el) {
    let tc = 10, tm = 70, hit = 0.9;
    const out = h('div');
    const chart = h('div', { class: 'canvas' });
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'stack' },
        h('div', { class: 'panel stack' },
          APL.slider({ label: 'キャッシュ', min: 1, max: 30, value: tc, fmt: (v) => v + 'ns', onInput: (v) => { tc = v; draw(); } }),
          APL.slider({ label: '主記憶', min: 20, max: 200, step: 5, value: tm, fmt: (v) => v + 'ns', onInput: (v) => { tm = v; draw(); } }),
          APL.slider({ label: 'ヒット率', min: 0, max: 1, step: 0.01, value: hit, fmt: (v) => APL.round(v * 100, 0) + '%', onInput: (v) => { hit = v; draw(); } })),
        out),
      chart));
    function draw() {
      const eat = hit * tc + (1 - hit) * tm;
      APL.clear(out).appendChild(h('div', { class: 'panel' },
        h('p', { html: '<span class="formula">' + hit.toFixed(2) + ' × ' + tc + ' + ' + (1 - hit).toFixed(2) + ' × ' + tm + '</span>' }),
        h('p', { class: 'result', html: '実効アクセス時間 <b class="bigval">' + APL.round(eat, 2) + 'ns</b>' }),
        h('p', { class: 'small muted', style: { margin: 0 } }, 'キャッシュがない場合（' + tm + 'ns）の ' + APL.round((eat / tm) * 100, 1) + '%')));
      APL.clear(chart);
      const svg = s('svg', { viewBox: '0 0 520 300', role: 'img', 'aria-label': 'ヒット率と実効アクセス時間のグラフ' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 54, y: 24, w: 440, h: 226, xmin: 0, xmax: 1, ymin: 0, ymax: Math.max(tm, tc) * 1.05, xticks: [0, 0.25, 0.5, 0.75, 1], fx: (v) => v * 100 + '%', xlabel: 'ヒット率', ylabel: '実効アクセス時間（ns）' });
      g.appendChild(s('line', { x1: A.sx(0), y1: A.sy(tm), x2: A.sx(1), y2: A.sy(tc), stroke: 'var(--ai)', 'stroke-width': 2 }));
      g.appendChild(s('circle', { cx: A.sx(hit), cy: A.sy(eat), r: 6, fill: 'var(--shu)', stroke: '#fff', 'stroke-width': 2 }));
      g.appendChild(s('text', { class: 'svg-text b', x: A.sx(hit) + (hit > 0.7 ? -10 : 10), y: A.sy(eat) - 10, 'text-anchor': hit > 0.7 ? 'end' : 'start' }, APL.round(eat, 1) + 'ns'));
      chart.appendChild(svg);
    }
    draw();
  }

  function mapTab(el) {
    let mode = 'dm', seq = [];
    let steps = [];
    const inp = h('input', { type: 'text', value: '0 4 0 4 1 5 1 5', style: { width: '16em' }, 'aria-label': '参照するブロック番号の列' });
    const view = h('div');
    const note = h('p', { class: 'small', 'aria-live': 'polite', style: { minHeight: '1.5em' } });
    const stepper = APL.stepper({ total: () => steps.length, title: (i) => (i === 0 ? '開始前' : (i) + '回目の参照'), onStep: draw, delay: () => 900 });
    inp.addEventListener('change', run);
    el.appendChild(h('div', { class: 'toolbar' },
      APL.segmented({ label: '方式', value: 'dm', items: [{ value: 'dm', label: 'ダイレクトマップ' }, { value: 'sa', label: '2ウェイ セットアソシアティブ' }, { value: 'fa', label: 'フルアソシアティブ' }], onChange: (v) => { mode = v; run(); } })));
    el.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, '参照列', inp),
      h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '0 4 0 4 1 5 1 5'; run(); } }, '取り合い'),
      h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '0 1 2 3 0 1 2 3 4 0'; run(); } }, '繰り返し'),
      h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '0 1 2 3 4 5 6 7'; run(); } }, '一度ずつ')));
    el.appendChild(h('p', { class: 'note' }, 'キャッシュは4ライン（1ラインに1ブロック）。セットアソシアティブは2セット×2ウェイ。置換はLRU（最後に使われたのが最も古いものを追い出す）。'));
    el.appendChild(stepper.el);
    el.appendChild(note);
    el.appendChild(view);
    stepper.bindKeys(el);

    function run() {
      seq = inp.value.trim().split(/[\s,]+/).map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x < 100);
      const lines = [null, null, null, null];
      const used = [0, 0, 0, 0];
      steps = [{ lines: lines.slice(), res: [], note: '最初はキャッシュが空です。' }];
      const res = [];
      seq.forEach((b, t) => {
        let cand;
        if (mode === 'dm') cand = [b % 4];
        else if (mode === 'sa') { const set = b % 2; cand = [set * 2, set * 2 + 1]; }
        else cand = [0, 1, 2, 3];
        const hitAt = cand.find((k) => lines[k] === b);
        let msg, line;
        if (hitAt != null) { line = hitAt; res.push('H'); msg = 'ブロック' + b + '：ライン' + hitAt + 'にある → ヒット'; }
        else {
          const empty = cand.find((k) => lines[k] === null);
          if (empty != null) { line = empty; msg = 'ブロック' + b + '：ミス。空いているライン' + empty + 'に読み込む'; }
          else { line = cand.reduce((a, k) => (used[k] < used[a] ? k : a), cand[0]); msg = 'ブロック' + b + '：ミス。ライン' + line + 'のブロック' + lines[line] + 'を追い出して読み込む' + (cand.length > 1 ? '（LRU）' : ''); }
          lines[line] = b;
          res.push('M');
        }
        used[line] = t + 1;
        const where = mode === 'dm' ? '（' + b + ' mod 4 = ' + (b % 4) + ' → ライン' + (b % 4) + 'にしか置けない）' : mode === 'sa' ? '（' + b + ' mod 2 = セット' + (b % 2) + '）' : '';
        steps.push({ lines: lines.slice(), res: res.slice(), line, note: msg + where });
      });
      stepper.reset();
    }
    function draw(i) {
      const st = steps[i];
      note.textContent = st.note;
      APL.clear(view);
      const hits = st.res.filter((x) => x === 'H').length;
      const rows = st.lines.map((b, k) => ({ cells: ['ライン' + k + (mode === 'sa' ? '（セット' + (k >> 1) + '）' : ''), b === null ? '<span class="empty-cell">空</span>' : '<span class="mono">ブロック' + b + '</span>'], cls: k === st.line ? (st.res[st.res.length - 1] === 'H' ? 'match' : 'hl') : '' }));
      const seqLine = h('p', { class: 'bigout', style: { margin: '8px 0' } });
      seq.forEach((b, k) => {
        const r = st.res[k];
        seqLine.appendChild(h('span', { style: { display: 'inline-block', minWidth: '2.2em', textAlign: 'center', border: '1px solid var(--rule)', marginRight: '3px', background: r === 'H' ? 'var(--ok-2)' : r === 'M' ? 'var(--ng-2)' : '#fff' } }, String(b), h('br'), h('small', { style: { fontSize: '11px' } }, r === 'H' ? 'ヒット' : r === 'M' ? 'ミス' : '')));
      });
      view.appendChild(h('div', { class: 'grid2' },
        h('div', { class: 'panel' }, h('h3', null, 'キャッシュの中身'), APL.table(['場所', '入っているブロック'], rows)),
        h('div', { class: 'panel' }, h('h3', null, '参照列とヒット／ミス'), seqLine,
          h('p', { class: 'result', html: 'ヒット率 <b>' + hits + ' / ' + st.res.length + '</b>' + (st.res.length ? '（' + APL.pct(hits, st.res.length) + '）' : '') }))));
    }
    run();
    return { destroy() { stepper.stop(); } };
  }
})();
