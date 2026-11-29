/* 減価償却と財務諸表（損益計算書の段階利益） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const yen = (v) => { const r = APL.round(v, 1); return (r < 0 ? '−' : '') + Math.abs(r).toLocaleString('ja-JP') + '万円'; };

  APL.registerLab('account', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'dep', label: '減価償却', render: depTab },
        { id: 'pl', label: '損益計算書', render: plTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">減価償却</b>：設備などの取得原価を、使う年数（耐用年数）にわたって費用に配分する。</li>' +
      '<li><b class="key">定額法</b>：毎年同じ額。償却費 ＝（取得原価 − 残存価額）÷ 耐用年数。</li>' +
      '<li><b class="key">定率法</b>：償却費 ＝ 期首の帳簿価額（未償却残高）× 償却率。初めの年ほど多く、だんだん少なくなる。</li>' +
      '<li>帳簿価額 ＝ 取得原価 − 減価償却累計額。廃棄したときは、そのときの帳簿価額と廃棄費用の合計が<b class="key">固定資産除却損</b>（特別損失）になる。</li>' +
      '<li>損益計算書の利益の順：売上総利益 → <b class="key">営業利益</b>（本業のもうけ）→ <b class="key">経常利益</b>（＋営業外収益 − 営業外費用）→ 税引前当期純利益（＋特別利益 − 特別損失）→ 当期純利益。</li>' +
      '<li>支払利息は営業外費用、受取利息・受取配当金は営業外収益。災害の損失や固定資産の売却損益・除却損は特別損益。</li>' +
      '</ul>',
  });

  /* ---------- 減価償却 ---------- */
  function schedule(cost, n, res, rate) {
    // 定額法と定率法（定率法は、残りを均等に償却した方が多くなったら切り替える）
    const sl = [], db = [];
    let b1 = cost, b2 = cost;
    for (let y = 1; y <= n; y++) {
      const d1 = (cost - res) / n;
      b1 -= d1;
      sl.push({ d: d1, b: b1 });
      let d2 = b2 * rate;
      let sw = false;
      const even = (b2 - res) / (n - y + 1);
      if (d2 < even) { d2 = even; sw = true; }
      if (b2 - d2 < res) d2 = b2 - res;
      b2 -= d2;
      db.push({ d: d2, b: b2, sw });
    }
    return { sl, db };
  }
  function depTab(el) {
    const st = { cost: 1000, n: 5, old: false, when: 3, fee: 20 };
    const out = h('div');
    const fig = h('div', { class: 'canvas', style: { maxWidth: '820px' } });
    let whenSl = null;
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'panel stack' },
        APL.slider({ label: '取得原価', min: 100, max: 3000, step: 10, value: st.cost, fmt: (v) => v + '万円', onInput: (v) => { st.cost = v; draw(); } }),
        APL.slider({ label: '耐用年数', min: 2, max: 10, step: 1, value: st.n, fmt: (v) => v + '年', onInput: (v) => { st.n = v; st.when = Math.min(st.when, v); whenSl.input.max = v; whenSl.set(st.when); draw(); } }),
        APL.segmented({ label: '残存価額', value: 'zero', items: [{ value: 'zero', label: '残存価額0（今のルール）' }, { value: 'old', label: '取得原価の10％（以前のルール）' }], onChange: (v) => { st.old = v === 'old'; draw(); } })),
      h('div', { class: 'panel stack' }, h('h3', null, '途中で廃棄する'),
        (whenSl = APL.slider({ label: '廃棄する時期', min: 1, max: st.n, step: 1, value: st.when, fmt: (v) => v + '年目の終わり', onInput: (v) => { st.when = v; draw(); } })),
        APL.slider({ label: '廃棄費用', min: 0, max: 200, step: 5, value: st.fee, fmt: (v) => v + '万円', onInput: (v) => { st.fee = v; draw(); } }))));
    el.appendChild(out);
    el.appendChild(h('div', { style: { marginTop: '12px' } }, fig));
    el.appendChild(h('div', { class: 'legend', style: { marginTop: '6px' } },
      h('span', null, h('i', { style: { background: APL.C[0] } }), '定額法の帳簿価額'),
      h('span', null, h('i', { style: { background: APL.C[1] } }), '定率法の帳簿価額')));
    function draw() {
      const res = st.old ? st.cost * 0.1 : 0;
      const rate = st.old ? 1 - Math.pow(0.1, 1 / st.n) : APL.round(2 / st.n, 3);
      const sc = schedule(st.cost, st.n, res, rate);
      const rows = sc.sl.map((a, k) => {
        const b = sc.db[k];
        return { cls: k + 1 === st.when ? 'hl' : null, cells: [(k + 1) + '年目', yen(a.d), yen(a.b), yen(b.d) + (b.sw ? ' <span class="muted small">均等に切替</span>' : ''), yen(b.b)] };
      });
      const lossSl = sc.sl[st.when - 1].b + st.fee, lossDb = sc.db[st.when - 1].b + st.fee;
      APL.clear(out).append(
        h('p', { class: 'small' }, '定額法の償却費 ＝（' + st.cost + ' − ' + APL.round(res, 1) + '）÷ ' + st.n + ' ＝ ' + yen((st.cost - res) / st.n) + '／年。定率法の償却率 ＝ ' + APL.round(rate, 3)
          + (st.old ? '（1 − 0.1 の ' + st.n + '乗根。' + st.n + '年後にちょうど10％が残る率）' : '（200％定率法：2 ÷ 耐用年数。残りを均等に償却した方が多くなる年から切り替えて、0まで償却する）')),
        h('div', { class: 'tbl-wrap' }, APL.table(['年', '定額法の償却費', '定額法の期末帳簿価額', '定率法の償却費', '定率法の期末帳簿価額'], rows, { cls: 'compact' })),
        h('div', { class: 'grid2', style: { marginTop: '10px' } },
          h('div', { class: 'panel' }, h('h3', null, '定額法で' + st.when + '年目の終わりに廃棄'), h('p', { class: 'small' }, '除却損 ＝ 帳簿価額 ' + yen(sc.sl[st.when - 1].b) + ' ＋ 廃棄費用 ' + yen(st.fee)), h('p', { class: 'bigval' }, yen(lossSl))),
          h('div', { class: 'panel' }, h('h3', null, '定率法で' + st.when + '年目の終わりに廃棄'), h('p', { class: 'small' }, '除却損 ＝ 帳簿価額 ' + yen(sc.db[st.when - 1].b) + ' ＋ 廃棄費用 ' + yen(st.fee)), h('p', { class: 'bigval' }, yen(lossDb)))),
        h('p', { class: 'note' }, '実際の税法の200％定率法は、保証率と改定償却率の表で切り替える年を決めます。ここでは考え方を見るため、残りを均等に償却した方が多くなる年で切り替えています。今のルールでも、帳簿には1円（備忘価額）を残します。'));
      const svg = s('svg', { viewBox: '0 0 640 292', role: 'img', 'aria-label': '帳簿価額の推移' });
      const g = s('g');
      svg.appendChild(g);
      const A = APL.axes(g, { x: 70, y: 28, w: 540, h: 220, xmin: 0, xmax: st.n, ymin: 0, ymax: st.cost, xticks: Array.from({ length: st.n + 1 }, (_, k) => k), fx: (v) => v + '年', xlabel: '経過年数', ylabel: '帳簿価額（万円）' });
      [[sc.sl, 0], [sc.db, 1]].forEach(([arr, c]) => {
        const pts = [[A.sx(0), A.sy(st.cost)]].concat(arr.map((r, k) => [A.sx(k + 1), A.sy(r.b)]));
        g.appendChild(s('path', { d: APL.linePath(pts), fill: 'none', stroke: APL.C[c], 'stroke-width': 2.4 }));
        pts.forEach((p) => g.appendChild(s('circle', { cx: p[0], cy: p[1], r: 4, fill: APL.C[c], stroke: '#fff', 'stroke-width': 1.5 })));
      });
      g.appendChild(s('line', { x1: A.sx(st.when), x2: A.sx(st.when), y1: A.sy(0), y2: A.sy(st.cost), stroke: 'var(--shu)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }));
      g.appendChild(s('text', { x: A.sx(st.when) + 6, y: A.sy(st.cost) + 14, class: 'svg-text sub' }, '廃棄'));
      APL.clear(fig).appendChild(svg);
    }
    draw();
  }

  /* ---------- 損益計算書（段階利益） ---------- */
  const KIND = {
    cogs: '売上原価', sga: '販売費及び一般管理費', noi: '営業外収益', noe: '営業外費用', exg: '特別利益', exl: '特別損失',
  };
  const ITEMS = [
    ['工場で使う材料の費用', 'cogs'], ['広告宣伝費', 'sga'], ['営業部門の給料', 'sga'], ['本社の建物の減価償却費', 'sga'],
    ['受取利息・受取配当金', 'noi'], ['為替差益', 'noi'], ['借入金の支払利息', 'noe'], ['固定資産の売却益', 'exg'],
    ['火災による損失', 'exl'], ['固定資産除却損', 'exl'],
  ];
  function plTab(el) {
    const st = { sales: 1000, cogs: 600, sga: 250, noi: 20, noe: 30, exg: 0, exl: 40, tax: 0.3 };
    const added = [];
    const out = h('div');
    const fig = h('div', { class: 'canvas', style: { maxWidth: '820px' } });
    const sel = h('select', { 'aria-label': '加える項目' }, ITEMS.map((it, k) => h('option', { value: k }, it[0])));
    const amt = APL.num({ label: '金額', value: 50, step: 10, unit: '万円' });
    const F = [['sales', '売上高'], ['cogs', '売上原価'], ['sga', '販売費及び一般管理費'], ['noi', '営業外収益'], ['noe', '営業外費用'], ['exg', '特別利益'], ['exl', '特別損失']];
    const fields = {};
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'panel' }, h('h3', null, '金額（万円）'), h('div', { class: 'stack' }, F.map(([k, n]) => (fields[k] = APL.num({ label: n, value: st[k], step: 10, onInput: (v) => { st[k] = v; draw(); } }))),
        APL.slider({ label: '法人税等の税率', min: 0, max: 0.5, step: 0.01, value: st.tax, fmt: (v) => APL.round(v * 100, 0) + '%', onInput: (v) => { st.tax = v; draw(); } }))),
      h('div', { class: 'panel' }, h('h3', null, 'この項目はどこに入る？'),
        h('p', { class: 'small muted' }, '項目を選んで加えると、入る区分の金額が増え、どの利益から下が変わるかが分かります。'),
        h('div', { class: 'stack' }, h('label', { class: 'numfield' }, h('span', null, '項目'), sel), amt,
          h('button', { class: 'btn primary', type: 'button', onclick: () => {
            const it = ITEMS[Number(sel.value)], v = amt.get();
            if (!(v > 0)) return;
            st[it[1]] += v; fields[it[1]].input.value = st[it[1]];
            added.unshift(it[0] + '（' + v + '万円）→ ' + KIND[it[1]]);
            draw();
          } }, '加える')),
        h('div', { class: 'added' }))));
    el.appendChild(out);
    el.appendChild(h('div', { style: { marginTop: '12px' } }, fig));
    function draw() {
      const gross = st.sales - st.cogs;
      const op = gross - st.sga;
      const ord = op + st.noi - st.noe;
      const pre = ord + st.exg - st.exl;
      const tax = Math.max(0, pre * st.tax);
      const net = pre - tax;
      const R = [
        ['売上高', st.sales, ''], ['売上原価', -st.cogs, ''], ['<b>売上総利益</b>', gross, 'p'],
        ['販売費及び一般管理費', -st.sga, ''], ['<b>営業利益</b>', op, 'p'],
        ['営業外収益', st.noi, ''], ['営業外費用', -st.noe, ''], ['<b>経常利益</b>', ord, 'p'],
        ['特別利益', st.exg, ''], ['特別損失', -st.exl, ''], ['<b>税引前当期純利益</b>', pre, 'p'],
        ['法人税等', -tax, ''], ['<b>当期純利益</b>', net, 'p'],
      ];
      APL.clear(out).appendChild(h('div', { class: 'tbl-wrap', style: { marginTop: '12px' } }, APL.table(['損益計算書', '金額'], R.map((r) => ({
        cls: r[2] === 'p' ? 'hl' : null,
        cells: [r[0], '<span style="color:' + (r[2] === 'p' ? (r[1] >= 0 ? 'var(--ok)' : 'var(--ng)') : 'var(--ink)') + '">' + (r[2] !== 'p' && r[1] > 0 && r[0] !== '売上高' ? '＋' : '') + yen(r[1]) + '</span>'],
      })), { cls: 'compact' })));
      const box = el.querySelector('.added');
      if (box) { APL.clear(box); if (added.length) box.appendChild(h('ul', { class: 'small' }, added.slice(0, 6).map((t) => h('li', null, t)))); }
      // 段階利益の棒
      const P = [['売上総利益', gross], ['営業利益', op], ['経常利益', ord], ['税引前当期純利益', pre], ['当期純利益', net]];
      const pos = Math.max(0, ...P.map((p) => p[1])), neg = Math.max(0, ...P.map((p) => -p[1]));
      const span = Math.max(1, pos + neg), L = 170, W = 370;
      const x0 = L + (W * neg) / span;
      const svg = s('svg', { viewBox: '0 0 640 ' + (P.length * 40 + 20), role: 'img', 'aria-label': '段階利益' });
      svg.appendChild(s('line', { x1: x0, x2: x0, y1: 6, y2: P.length * 40 + 10, stroke: 'var(--ink)', 'stroke-width': 1.2 }));
      P.forEach((p, k) => {
        const y = 14 + k * 40, w = (Math.abs(p[1]) / span) * W;
        svg.appendChild(s('text', { x: 155, y: y + 17, 'text-anchor': 'end', class: 'svg-text b' }, p[0]));
        svg.appendChild(s('rect', { x: p[1] >= 0 ? x0 : x0 - w, y, width: Math.max(1, w), height: 24, rx: 4, fill: p[1] >= 0 ? APL.C[2] : APL.C[7] }));
        svg.appendChild(s('text', { x: 634, y: y + 17, 'text-anchor': 'end', class: 'svg-text', style: 'fill:' + (p[1] >= 0 ? 'var(--ink)' : 'var(--ng)') }, yen(p[1])));
      });
      APL.clear(fig).appendChild(svg);
    }
    draw();
  }
})();
