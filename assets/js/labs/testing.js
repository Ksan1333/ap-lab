/* テスト設計と網羅率 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  const CASES = [
    { A: 1, B: 1, C: 1 }, { A: -1, B: -1, C: 0 }, { A: 1, B: -1, C: 0 },
    { A: -1, B: 1, C: 1 }, { A: 1, B: 1, C: 0 }, { A: -1, B: 1, C: 0 },
  ];
  const ev = (c) => ({ a: c.A > 0, b: c.B > 0, d1: c.A > 0 && c.B > 0, c: c.C === 1, d2: c.C === 1 });

  APL.registerLab('testing', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'cov', label: '網羅率（ホワイトボックス）', render: covTab },
        { id: 'bv', label: '同値分割・境界値（ブラックボックス）', render: bvTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">命令網羅</b>：すべての命令を1回以上実行する。<b class="key">判定条件網羅（分岐網羅）</b>：各判定の真と偽を1回以上通る。</li>' +
      '<li><b class="key">条件網羅</b>：判定の中の各条件が真・偽を1回以上とる。条件網羅を満たしても判定条件網羅を満たすとは限らない。</li>' +
      '<li><b class="key">複数条件網羅</b>：判定の中の条件の真偽の組合せをすべて試す。最も厳しい。</li>' +
      '<li><b class="key">同値分割</b>：入力を同じ扱いになるグループ（同値クラス）に分け、代表値でテストする。<b class="key">境界値分析</b>：クラスの境目とその前後の値でテストする（誤りが集まりやすい）。</li>' +
      '<li>ホワイトボックステストは内部構造に注目（主に単体テスト）、ブラックボックステストは仕様（入力と出力）に注目する。</li>' +
      '<li>トップダウンテストでは下位の代わりに<b class="key">スタブ</b>、ボトムアップテストでは上位の代わりに<b class="key">ドライバ</b>を使う。</li>' +
      '</ul>',
  });

  function covTab(el) {
    const on = new Set([0]);
    const fig = h('div', { class: 'canvas' });
    const res = h('div');
    const list = h('div', { class: 'stack' });
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'stack' },
        h('pre', { class: 'md', style: { fontSize: '14px', lineHeight: '1.7' } }, 'if (A > 0 and B > 0) then\n    X ← 1        … 命令1\nend if\nif (C = 1) then\n    Y ← 1        … 命令2\nend if'),
        h('div', { class: 'panel' }, h('h3', null, 'テストケースを選ぶ'), list)),
      h('div', { class: 'stack' }, fig, res)));
    function drawList() {
      APL.clear(list);
      CASES.forEach((c, i) => {
        const e = ev(c);
        const cb = h('input', { type: 'checkbox', checked: on.has(i), onchange: () => { if (on.has(i)) on.delete(i); else on.add(i); draw(); } });
        list.appendChild(h('label', { class: 'check small' }, cb, 'ケース' + (i + 1) + '：A=' + c.A + '、B=' + c.B + '、C=' + c.C, h('span', { class: 'muted' }, '（判定1 ' + (e.d1 ? '真' : '偽') + '、判定2 ' + (e.d2 ? '真' : '偽') + '）')));
      });
    }
    function draw() {
      const sel = Array.from(on).map((i) => ev(CASES[i]));
      const has = (f) => sel.some(f);
      const s1 = has((e) => e.d1), s2 = has((e) => e.d2);
      const d1t = has((e) => e.d1), d1f = has((e) => !e.d1), d2t = has((e) => e.d2), d2f = has((e) => !e.d2);
      const at = has((e) => e.a), af = has((e) => !e.a), bt = has((e) => e.b), bf = has((e) => !e.b);
      const combos = ['TT', 'TF', 'FT', 'FF'].filter((k) => has((e) => (e.a ? 'T' : 'F') + (e.b ? 'T' : 'F') === k));
      const crit = [
        ['命令網羅', s1 && s2, '命令1' + (s1 ? '✓' : '✗') + '　命令2' + (s2 ? '✓' : '✗')],
        ['判定条件網羅', d1t && d1f && d2t && d2f, '判定1 真' + (d1t ? '✓' : '✗') + ' 偽' + (d1f ? '✓' : '✗') + '　判定2 真' + (d2t ? '✓' : '✗') + ' 偽' + (d2f ? '✓' : '✗')],
        ['条件網羅', at && af && bt && bf && d2t && d2f, 'A>0 真' + (at ? '✓' : '✗') + ' 偽' + (af ? '✓' : '✗') + '　B>0 真' + (bt ? '✓' : '✗') + ' 偽' + (bf ? '✓' : '✗') + '　C=1 真' + (d2t ? '✓' : '✗') + ' 偽' + (d2f ? '✓' : '✗')],
        ['複数条件網羅', combos.length === 4 && d2t && d2f, '(A>0, B>0) の組合せ ' + combos.length + '/4　C=1 の真偽 ' + ((d2t ? 1 : 0) + (d2f ? 1 : 0)) + '/2'],
      ];
      APL.clear(res).appendChild(APL.table(['基準', '満たす？', '内訳'], crit.map((c) => ({ cells: [c[0], c[1] ? '<b style="color:var(--ok)">満たす</b>' : '<span style="color:var(--ng)">満たさない</span>', '<span class="small">' + c[2] + '</span>'] }))));
      res.appendChild(h('p', { class: 'note' }, '選択中：' + on.size + 'ケース'));
      // フローチャート
      const svg = s('svg', { viewBox: '0 0 420 420', role: 'img', 'aria-label': '流れ図' });
      const edge = (d, used) => svg.appendChild(s('path', { d, fill: 'none', stroke: used ? 'var(--ai)' : '#c9c9c9', 'stroke-width': used ? 3.5 : 2 }));
      const label = (x, y, t) => svg.appendChild(s('text', { x, y, class: 'svg-text sub' }, t));
      edge('M150 20 V50', on.size > 0);
      edge('M150 110 V140', d1t); label(158, 132, '真');
      edge('M150 180 V205 M150 205 V230', d1t);
      edge('M215 80 H300 V230 H150', d1f); label(222, 72, '偽');
      edge('M150 230 V250', on.size > 0);
      edge('M150 310 V340', d2t); label(158, 332, '真');
      edge('M150 380 V410', d2t);
      edge('M215 280 H300 V410 H150', d2f); label(222, 272, '偽');
      const dia = (y, t) => { svg.appendChild(s('path', { d: `M150 ${y - 30} L215 ${y} L150 ${y + 30} L85 ${y} Z`, fill: '#fff', stroke: 'var(--ink)', 'stroke-width': 1.6 })); svg.appendChild(s('text', { x: 150, y: y + 4, 'text-anchor': 'middle', class: 'svg-text', style: 'font-size:11.5px' }, t)); };
      const box = (y, t, used) => { svg.appendChild(s('rect', { x: 100, y: y - 20, width: 100, height: 40, fill: used ? 'var(--ai-2)' : '#fff', stroke: 'var(--ink)', 'stroke-width': 1.6 })); svg.appendChild(s('text', { x: 150, y: y + 4, 'text-anchor': 'middle', class: 'svg-text' }, t)); };
      dia(80, 'A>0 and B>0'); box(160, 'X ← 1', s1); dia(280, 'C = 1'); box(360, 'Y ← 1', s2);
      APL.clear(fig).appendChild(svg);
    }
    drawList();
    draw();
  }

  function bvTab(el) {
    const tested = [];
    const fig = h('div', { class: 'canvas scroll' });
    const inp = h('input', { type: 'number', value: 12, style: { width: '6em' }, 'aria-label': '年齢' });
    const tbl = h('div');
    const cls = (v) => (!Number.isInteger(v) || v < 0 ? ['エラー', 'var(--ng)'] : v <= 12 ? ['子ども料金', APL.C[0]] : v <= 64 ? ['大人料金', APL.C[2]] : ['シニア料金', APL.C[6]]);
    el.appendChild(h('p', null, '仕様：年齢（整数）が 0〜12 は子ども料金、13〜64 は大人料金、65以上はシニア料金。負の数はエラー。'));
    el.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, '年齢', inp),
      h('button', { class: 'btn small primary', type: 'button', onclick: () => add(Number(inp.value)) }, 'テストする'),
      h('button', { class: 'btn small', type: 'button', onclick: () => [-5, 6, 30, 80].forEach(add) }, '同値分割の代表値'),
      h('button', { class: 'btn small', type: 'button', onclick: () => [-1, 0, 12, 13, 64, 65].forEach(add) }, '境界値'),
      h('button', { class: 'btn small quiet', type: 'button', onclick: () => { tested.length = 0; draw(); } }, 'クリア')));
    el.appendChild(fig);
    el.appendChild(tbl);
    function add(v) { if (Number.isFinite(v) && !tested.includes(v)) tested.push(v); draw(); }
    function draw() {
      const svg = s('svg', { viewBox: '0 0 720 130', style: 'min-width:560px', role: 'img', 'aria-label': '年齢の数直線' });
      const sx = (v) => 40 + ((v + 10) / 100) * 640;
      [[-10, -0.5, 'エラー', 'var(--ng)'], [-0.5, 12.5, '子ども', APL.C[0]], [12.5, 64.5, '大人', APL.C[2]], [64.5, 90, 'シニア', APL.C[6]]].forEach(([a, b, t, c]) => {
        svg.appendChild(s('rect', { x: sx(a), y: 40, width: sx(b) - sx(a), height: 22, fill: c, opacity: 0.18 }));
        svg.appendChild(s('text', { x: (sx(a) + sx(b)) / 2, y: 30, 'text-anchor': 'middle', class: 'svg-text b' }, t));
      });
      svg.appendChild(s('line', { x1: 40, x2: 680, y1: 62, y2: 62, stroke: 'var(--ink)' }));
      [-10, 0, 12, 13, 30, 64, 65, 90].forEach((v) => { svg.appendChild(s('line', { x1: sx(v), x2: sx(v), y1: 62, y2: 68, stroke: 'var(--ink)' })); svg.appendChild(s('text', { x: sx(v), y: 82, 'text-anchor': 'middle', class: 'ax-tick' }, v)); });
      tested.forEach((v) => { const c = cls(v); svg.appendChild(s('circle', { cx: sx(APL.clamp(v, -10, 90)), cy: 51, r: 6, fill: c[1], stroke: '#fff', 'stroke-width': 2 })); svg.appendChild(s('text', { x: sx(APL.clamp(v, -10, 90)), y: 104, 'text-anchor': 'middle', class: 'svg-text b', style: 'font-size:11px' }, v)); });
      APL.clear(fig).appendChild(svg);
      APL.clear(tbl).appendChild(APL.table(['テストした値', '期待する結果'], tested.slice().sort((a, b) => a - b).map((v) => [String(v), cls(v)[0]])));
      const classes = new Set(tested.map((v) => cls(v)[0]));
      tbl.appendChild(h('p', { class: 'small' }, '同値クラスのうち ' + classes.size + '/4 を試しました。' + (['-1', '0', '12', '13', '64', '65'].every((b) => tested.includes(Number(b))) ? '境界値もすべて試しました。' : '境界（−1/0、12/13、64/65）も試すと、「<」と「≦」の書き間違いを見つけやすくなります。')));
    }
    draw();
  }
})();
