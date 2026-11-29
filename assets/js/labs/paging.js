/* ページ置換アルゴリズム */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;
  const ALG = { fifo: 'FIFO', lru: 'LRU', lfu: 'LFU', opt: 'OPT（最適）' };

  function simulate(alg, refs, nf) {
    const frames = [];
    const loaded = {}, last = {}, cnt = {};
    const cols = [];
    let faults = 0;
    refs.forEach((p, t) => {
      cnt[p] = (cnt[p] || 0) + 1;
      if (frames.includes(p)) {
        last[p] = t;
        cols.push({ frames: frames.slice(), fault: false, note: 'ページ' + p + 'は主記憶にある（ヒット）' });
        return;
      }
      faults++;
      let note;
      if (frames.length < nf) { frames.push(p); note = 'ページ' + p + 'を空き枠に読み込む（ページフォールト）'; }
      else {
        let victim;
        if (alg === 'fifo') { victim = frames.reduce((a, b) => (loaded[b] < loaded[a] ? b : a)); note = '最も早く読み込んだページ' + victim + 'を追い出す'; }
        else if (alg === 'lru') { victim = frames.reduce((a, b) => (last[b] < last[a] ? b : a)); note = '最後に使われたのが最も古いページ' + victim + 'を追い出す'; }
        else if (alg === 'lfu') { victim = frames.reduce((a, b) => (cnt[b] < cnt[a] || (cnt[b] === cnt[a] && loaded[b] < loaded[a]) ? b : a)); note = '使用回数が最も少ないページ' + victim + '（' + cnt[victim] + '回。同数なら先に読み込んだ方）を追い出す'; }
        else {
          const nextUse = (q) => { const k = refs.indexOf(q, t + 1); return k < 0 ? Infinity : k; };
          victim = frames.reduce((a, b) => (nextUse(b) > nextUse(a) ? b : a));
          note = '今後いちばん長く使われないページ' + victim + 'を追い出す';
        }
        frames[frames.indexOf(victim)] = p;
        note = 'ページフォールト：' + note + '、ページ' + p + 'を読み込む';
      }
      loaded[p] = t; last[p] = t;
      cols.push({ frames: frames.slice(), fault: true, note });
    });
    return { cols, faults };
  }

  APL.registerLab('paging', {
    mount(root) {
      let alg = 'lru', nf = 3, refs = [];
      let sim = null;
      const inp = h('input', { type: 'text', value: '7 0 1 2 0 3 0 4 2 3 0 3 2', style: { width: '18em' }, 'aria-label': 'ページ参照列' });
      const grid = h('div', { class: 'tbl-wrap' });
      const note = h('p', { class: 'small', 'aria-live': 'polite', style: { minHeight: '1.5em' } });
      const cmp = h('div');
      const stepper = APL.stepper({ total: () => refs.length + 1, title: (i) => (i === 0 ? '開始前' : i + '番目の参照'), onStep: draw, delay: () => 800 });
      inp.addEventListener('change', run);
      root.appendChild(h('div', { class: 'toolbar' },
        APL.segmented({ label: '方式', value: alg, items: Object.keys(ALG).map((k) => ({ value: k, label: ALG[k] })), onChange: (v) => { alg = v; run(); } }),
        APL.segmented({ label: 'ページ枠', value: '3', items: [2, 3, 4, 5].map((x) => ({ value: String(x), label: x + '枠' })), onChange: (v) => { nf = Number(v); run(); } })));
      root.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, '参照列', inp),
        h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '7 0 1 2 0 3 0 4 2 3 0 3 2'; run(); } }, '標準の例'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '1 2 3 4 1 2 5 1 2 3 4 5'; run(); } }, 'FIFOの異常（3枠と4枠で比較）')));
      root.appendChild(stepper.el);
      root.appendChild(note);
      root.appendChild(grid);
      root.appendChild(h('div', { class: 'sec' }, h('h2', null, '方式ごとのページフォールト回数'), cmp));
      stepper.bindKeys(root);

      function run() {
        refs = inp.value.trim().split(/[\s,]+/).filter(Boolean).map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x < 100).slice(0, 24);
        sim = simulate(alg, refs, nf);
        APL.clear(cmp).appendChild(APL.table(['方式', '2枠', '3枠', '4枠', '5枠'], Object.keys(ALG).map((k) => [ALG[k], ...[2, 3, 4, 5].map((n) => {
          const f = simulate(k, refs, n).faults;
          return (k === alg && n === nf) ? '<b>' + f + '</b>' : f;
        })])));
        cmp.appendChild(h('p', { class: 'note' }, 'FIFOでは、枠を増やしたのにページフォールトが増えることがあります（ビレディの異常）。'));
        stepper.reset();
      }
      function draw(i) {
        const cols = sim.cols.slice(0, i);
        note.textContent = i === 0 ? '主記憶のページ枠は空です。' : sim.cols[i - 1].note;
        const head = ['参照'].concat(refs.map((r, k) => (k < i ? '<b>' + r + '</b>' : '<span class="muted">' + r + '</span>')));
        const rows = [];
        for (let f = 0; f < nf; f++) {
          rows.push(['枠' + (f + 1)].concat(refs.map((_, k) => {
            if (k >= i) return '';
            const v = cols[k].frames[f];
            const isNew = cols[k].fault && v === refs[k];
            return v == null ? '' : (isNew ? '<b style="color:var(--shu)">' + v + '</b>' : String(v));
          })));
        }
        const fault = ['フォールト'].concat(refs.map((_, k) => (k < i ? (cols[k].fault ? '<b style="color:var(--shu)">F</b>' : '<span class="muted">—</span>') : '')));
        rows.push(fault);
        const t = h('table', { class: 't mono', style: { width: 'auto' } },
          h('thead', null, h('tr', null, head.map((c, k) => h('th', { html: c, style: k === i ? { background: 'var(--marker)' } : null })))),
          h('tbody', null, rows.map((r) => h('tr', null, r.map((c, k) => h('td', { html: c, style: Object.assign({ textAlign: 'center', minWidth: '2.2em' }, k === i ? { background: 'var(--marker)' } : {}) }))))));
        APL.clear(grid).appendChild(t);
        const fn = cols.filter((c) => c.fault).length;
        grid.appendChild(h('p', { class: 'result' }, ALG[alg] + '・' + nf + '枠：ページフォールト ', h('b', null, fn + '回'), i === refs.length ? '（全' + refs.length + '回の参照）' : ''));
      }
      run();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li>仮想記憶で、必要なページが主記憶にないと<b class="key">ページフォールト</b>が起き、補助記憶から読み込む（ページイン）。枠が足りなければどれかを追い出す（ページアウト）。</li>' +
      '<li><b class="key">FIFO</b>：最も早く読み込んだページを追い出す。<b class="key">LRU</b>：最後に使われてから最も時間がたったページ。<b class="key">LFU</b>：使用回数が最も少ないページ。</li>' +
      '<li>OPT（最適）は「今後最も長く使われないページ」を追い出す。理論上の最小値だが、未来の参照が分からないので実装できない。</li>' +
      '<li>ページの入れ替えが多発して処理がほとんど進まない状態を<b class="key">スラッシング</b>という。</li>' +
      '<li>FIFOでは枠を増やしてもフォールトが増える場合がある（<b class="key">ビレディの異常</b>）。</li>' +
      '</ul>',
  });
})();
