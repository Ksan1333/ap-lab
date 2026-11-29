/* 整列アルゴリズム */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  const ALGOS = {
    bubble: { name: 'バブルソート', avg: 'O(n²)', worst: 'O(n²)', stable: '安定', note: '隣どうしを比べて、大きい方を右へ送る。1周ごとに最大値が右端に確定する。' },
    select: { name: '選択ソート', avg: 'O(n²)', worst: 'O(n²)', stable: '不安定', note: '未整列部分から最小値を探し、先頭と交換する。交換回数は最大でも n−1 回。' },
    insert: { name: '挿入ソート', avg: 'O(n²)', worst: 'O(n²)', stable: '安定', note: '整列済みの部分に、次の要素を正しい位置へ差し込む。ほぼ整列済みのデータに強い（最良 O(n)）。' },
    quick: { name: 'クイックソート', avg: 'O(n log n)', worst: 'O(n²)', stable: '不安定', note: '基準値（ピボット）より小さいものと大きいものに分け、それぞれを再帰的に整列する。ここでは範囲の右端をピボットにする。' },
    merge: { name: 'マージソート', avg: 'O(n log n)', worst: 'O(n log n)', stable: '安定', note: '半分ずつに分けて整列し、整列済みの列どうしを先頭から比べて併合する。作業領域が必要。' },
    heap: { name: 'ヒープソート', avg: 'O(n log n)', worst: 'O(n log n)', stable: '不安定', note: '配列を最大ヒープ（親 ≥ 子）にし、根（最大値）を末尾と交換して取り出すことを繰り返す。' },
  };

  function gen(kind, input) {
    const a = input.slice();
    const steps = [];
    const done = new Set();
    let cmp = 0, mov = 0;
    const snap = (o) => steps.push(Object.assign({ a: a.slice(), done: new Set(done), cmpN: cmp, movN: mov }, o));
    const swap = (i, j) => { const t = a[i]; a[i] = a[j]; a[j] = t; mov++; };
    const n = a.length;
    snap({ note: '開始' });
    if (kind === 'bubble') {
      for (let i = 0; i < n - 1; i++) {
        let swapped = false;
        for (let j = 0; j < n - 1 - i; j++) {
          cmp++;
          snap({ cmp: [j, j + 1], note: a[j] + ' と ' + a[j + 1] + ' を比較' });
          if (a[j] > a[j + 1]) { swap(j, j + 1); swapped = true; snap({ swap: [j, j + 1], note: '左が大きいので交換' }); }
        }
        done.add(n - 1 - i);
        snap({ note: (i + 1) + '周目終了：右端の ' + a[n - 1 - i] + ' が確定' });
        if (!swapped) { for (let k = 0; k < n; k++) done.add(k); snap({ note: '交換がなかったので終了' }); break; }
      }
    } else if (kind === 'select') {
      for (let i = 0; i < n - 1; i++) {
        let m = i;
        for (let j = i + 1; j < n; j++) {
          cmp++;
          snap({ cmp: [m, j], pivot: m, note: '最小候補 ' + a[m] + ' と ' + a[j] + ' を比較' });
          if (a[j] < a[m]) { m = j; snap({ pivot: m, note: '最小候補を ' + a[m] + ' に更新' }); }
        }
        if (m !== i) { swap(i, m); snap({ swap: [i, m], note: '最小値 ' + a[i] + ' を位置' + (i + 1) + 'へ' }); }
        done.add(i);
        snap({ note: '位置' + (i + 1) + 'が確定' });
      }
    } else if (kind === 'insert') {
      done.add(0);
      for (let i = 1; i < n; i++) {
        let j = i;
        while (j > 0) {
          cmp++;
          snap({ cmp: [j - 1, j], note: a[j] + ' を差し込む位置を探す：' + a[j - 1] + ' と比較' });
          if (a[j - 1] > a[j]) { swap(j - 1, j); snap({ swap: [j - 1, j], note: '左が大きいので1つずらす' }); j--; } else break;
        }
        for (let k = 0; k <= i; k++) done.add(k);
        snap({ note: '先頭から' + (i + 1) + '個が整列済み' });
      }
    } else if (kind === 'quick') {
      const qs = (lo, hi) => {
        if (lo > hi) return;
        if (lo === hi) { done.add(lo); snap({ note: '要素1つなので確定' }); return; }
        const p = a[hi];
        let i = lo;
        snap({ pivot: hi, range: [lo, hi], note: 'ピボット ' + p + '（範囲 ' + (lo + 1) + '〜' + (hi + 1) + '）' });
        for (let j = lo; j < hi; j++) {
          cmp++;
          snap({ cmp: [j, hi], pivot: hi, range: [lo, hi], note: a[j] + ' < ' + p + ' か？' });
          if (a[j] < p) { if (i !== j) { swap(i, j); snap({ swap: [i, j], pivot: hi, range: [lo, hi], note: '小さいので左側へ' }); } i++; }
        }
        if (i !== hi) swap(i, hi);
        done.add(i);
        snap({ swap: [i, hi], range: [lo, hi], note: 'ピボット ' + p + ' を境目に置いて確定' });
        qs(lo, i - 1);
        qs(i + 1, hi);
      };
      qs(0, n - 1);
    } else if (kind === 'merge') {
      const ms = (lo, hi) => {
        if (hi - lo < 1) return;
        const mid = (lo + hi) >> 1;
        ms(lo, mid);
        ms(mid + 1, hi);
        const L = a.slice(lo, mid + 1), R = a.slice(mid + 1, hi + 1);
        let i = 0, j = 0, k = lo;
        snap({ range: [lo, hi], note: '［' + L.join(',') + '］と［' + R.join(',') + '］を併合' });
        while (i < L.length && j < R.length) {
          cmp++;
          if (L[i] <= R[j]) a[k++] = L[i++]; else a[k++] = R[j++];
          mov++;
          snap({ range: [lo, hi], cmp: [k - 1, k - 1], note: '小さい方を書き込む' });
        }
        while (i < L.length) { a[k++] = L[i++]; mov++; }
        while (j < R.length) { a[k++] = R[j++]; mov++; }
        if (lo === 0 && hi === n - 1) for (let x = 0; x < n; x++) done.add(x);
        snap({ range: [lo, hi], note: '位置' + (lo + 1) + '〜' + (hi + 1) + 'が整列済み' });
      };
      ms(0, n - 1);
    } else if (kind === 'heap') {
      const sift = (i, size) => {
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < size) { cmp++; if (a[l] > a[m]) m = l; }
          if (r < size) { cmp++; if (a[r] > a[m]) m = r; }
          snap({ cmp: [i, m], range: [0, size - 1], note: '親 ' + a[i] + ' と子を比較' });
          if (m === i) return;
          swap(i, m);
          snap({ swap: [i, m], range: [0, size - 1], note: '子の方が大きいので入れ替え' });
          i = m;
        }
      };
      for (let i = (n >> 1) - 1; i >= 0; i--) sift(i, n);
      snap({ note: '最大ヒープが完成（先頭が最大値）' });
      for (let end = n - 1; end > 0; end--) {
        swap(0, end);
        done.add(end);
        snap({ swap: [0, end], note: '最大値 ' + a[end] + ' を末尾へ' });
        sift(0, end);
      }
      done.add(0);
    }
    for (let k = 0; k < n; k++) done.add(k);
    snap({ note: '整列完了：比較 ' + cmp + ' 回、交換・移動 ' + mov + ' 回' });
    return steps;
  }

  APL.registerLab('sort', {
    mount(root) {
      let kind = 'bubble';
      let data = [];
      let steps = [];
      const info = h('p', { class: 'small' });
      const counters = h('p', { class: 'result' });
      const note = h('p', { class: 'small muted', 'aria-live': 'polite', style: { minHeight: '1.5em', margin: '4px 0' } });
      const canvas = h('div', { class: 'canvas' });
      const stepper = APL.stepper({ total: () => steps.length, title: () => '', onStep: draw, delay: () => 420 });

      function newData(mode) {
        const n = 10;
        const pool = Array.from({ length: 30 }, (_, i) => i + 1);
        for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
        data = pool.slice(0, n);
        if (mode === 'near') { data.sort((x, y) => x - y); const i = 2 + Math.floor(Math.random() * 5); [data[i], data[i + 2]] = [data[i + 2], data[i]]; }
        if (mode === 'rev') data.sort((x, y) => y - x);
        rebuild();
      }
      function rebuild() {
        steps = gen(kind, data);
        const A = ALGOS[kind];
        info.innerHTML = '<b>' + A.name + '</b>：' + A.note + '　平均 ' + A.avg + '、最悪 ' + A.worst + '、' + A.stable;
        stepper.reset();
      }
      root.appendChild(h('div', { class: 'toolbar' },
        h('select', { 'aria-label': 'アルゴリズム', onchange: (e) => { kind = e.target.value; rebuild(); } },
          Object.keys(ALGOS).map((k) => h('option', { value: k }, ALGOS[k].name))),
        h('button', { class: 'btn small', type: 'button', onclick: () => newData('rand') }, 'ランダム'),
        h('button', { class: 'btn small', type: 'button', onclick: () => newData('near') }, 'ほぼ整列済み'),
        h('button', { class: 'btn small', type: 'button', onclick: () => newData('rev') }, '逆順')));
      root.appendChild(info);
      root.appendChild(stepper.el);
      root.appendChild(canvas);
      root.appendChild(note);
      root.appendChild(counters);
      root.appendChild(h('div', { class: 'legend' },
        h('span', null, h('i', { class: 'sq', style: { background: '#c8d4e8' } }), '未確定'),
        h('span', null, h('i', { class: 'sq', style: { background: APL.C[3] } }), '比較中'),
        h('span', null, h('i', { class: 'sq', style: { background: APL.C[1] } }), '交換・移動'),
        h('span', null, h('i', { class: 'sq', style: { background: APL.C[4] } }), 'ピボット・最小候補'),
        h('span', null, h('i', { class: 'sq', style: { background: 'var(--ai)' } }), '確定'),
        h('span', null, h('i', { class: 'sq', style: { background: '#fff', border: '1px solid var(--ink)' } }), '下線：処理中の範囲')));
      root.appendChild(h('div', { class: 'sec' }, h('h2', null, '計算量のまとめ'),
        APL.table(['方式', '平均', '最悪', '安定性'], Object.values(ALGOS).map((A) => [A.name, A.avg, A.worst, A.stable]))));
      stepper.bindKeys(root);

      function draw(i) {
        const st = steps[i];
        const W = 560, H = 230, n = st.a.length, bw = W / n;
        const svg = s('svg', { viewBox: `0 0 ${W} ${H + 40}`, role: 'img', 'aria-label': '配列の棒グラフ：' + st.a.join(', ') });
        st.a.forEach((v, k) => {
          let fill = '#c8d4e8';
          if (st.done.has(k)) fill = 'var(--ai)';
          if (st.pivot === k) fill = APL.C[4];
          if (st.cmp && st.cmp.includes(k)) fill = APL.C[3];
          if (st.swap && st.swap.includes(k)) fill = APL.C[1];
          const bh = (v / 30) * (H - 30);
          svg.appendChild(s('rect', { x: k * bw + 4, y: H - bh, width: bw - 8, height: bh, fill, rx: 3 }));
          svg.appendChild(s('text', { class: 'svg-text b', x: k * bw + bw / 2, y: H - bh - 6, 'text-anchor': 'middle' }, v));
          svg.appendChild(s('text', { class: 'ax-tick', x: k * bw + bw / 2, y: H + 16, 'text-anchor': 'middle' }, k + 1));
        });
        if (st.range) svg.appendChild(s('line', { x1: st.range[0] * bw + 4, x2: (st.range[1] + 1) * bw - 4, y1: H + 26, y2: H + 26, stroke: 'var(--ink)', 'stroke-width': 3 }));
        APL.clear(canvas).appendChild(svg);
        note.textContent = st.note || '';
        counters.innerHTML = '比較 <b>' + st.cmpN + '</b> 回　交換・移動 <b>' + st.movN + '</b> 回';
      }
      newData('rand');
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li>計算量 O(n²)：<b class="key">バブル・選択・挿入</b>。O(n log n)：<b class="key">クイック（平均）・マージ・ヒープ</b>。クイックソートは最悪 O(n²)。</li>' +
      '<li>同じ値の順序が保たれる<b class="key">安定</b>なソートはバブル・挿入・マージ。選択・クイック・ヒープは不安定。</li>' +
      '<li>挿入ソートは、ほぼ整列済みのデータなら速い（最良 O(n)）。シェルソートは間隔を空けた挿入ソートで改良したもの。</li>' +
      '<li>探索：線形探索は平均 n/2 回、<b class="key">2分探索</b>は整列済みデータで最大 ⌊log₂n⌋+1 回。ハッシュ探索は衝突がなければ1回。</li>' +
      '<li><b class="key">ヒープ</b>は「親が子以上（最大ヒープ）」を満たす完全2分木。配列で表すと、要素 i の子は 2i+1 と 2i+2（0始まり）。</li>' +
      '</ul>',
  });
})();
