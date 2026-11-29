/* SQLの実行過程（論理的な評価順） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;

  const EMP = [
    { id: 101, name: '佐藤', dept: 'D1', pay: 320 },
    { id: 102, name: '鈴木', dept: 'D2', pay: 280 },
    { id: 103, name: '高橋', dept: 'D1', pay: 410 },
    { id: 104, name: '田中', dept: 'D3', pay: 300 },
    { id: 105, name: '伊藤', dept: 'D2', pay: 350 },
    { id: 106, name: '渡辺', dept: 'D1', pay: 260 },
    { id: 107, name: '山本', dept: null, pay: 300 },
  ];
  const DEPT = [{ code: 'D1', dname: '開発' }, { code: 'D2', dname: '営業' }, { code: 'D3', dname: '総務' }, { code: 'D4', dname: '企画' }];
  const N = (v) => (v == null ? '<span class="muted">NULL</span>' : String(v));

  const QUERIES = {
    group: {
      label: '結合・集約',
      sql: ['SELECT 部署名, COUNT(*) AS 人数, AVG(給与) AS 平均給与', 'FROM 社員 INNER JOIN 部署', '  ON 社員.部署コード = 部署.部署コード', 'WHERE 給与 >= 280', 'GROUP BY 部署名', 'HAVING COUNT(*) >= 2', 'ORDER BY 平均給与 DESC'],
      steps() {
        const join = [];
        EMP.forEach((e) => DEPT.forEach((d) => { if (e.dept === d.code) join.push(Object.assign({}, e, d)); }));
        const head = ['社員番号', '氏名', '部署コード', '給与', '部署名'];
        const row = (r) => [r.id, r.name, r.dept, r.pay, r.dname];
        const w = join.filter((r) => r.pay >= 280);
        const groups = {};
        w.forEach((r) => { (groups[r.dname] = groups[r.dname] || []).push(r); });
        const agg = Object.keys(groups).map((k) => ({ dname: k, n: groups[k].length, avg: groups[k].reduce((a, r) => a + r.pay, 0) / groups[k].length }));
        const hv = agg.filter((g) => g.n >= 2);
        const sorted = hv.slice().sort((a, b) => b.avg - a.avg);
        return [
          { lines: [1, 2], note: 'まず FROM で表を用意します。INNER JOIN は、結合条件に一致する組合せだけを残します。部署コードが NULL の山本さんと、社員のいない企画部（D4）は消えます。', head, rows: join.map((r) => ({ cells: row(r) })) },
          { lines: [3], note: 'WHERE は「行」を絞り込みます。給与が280未満の渡辺さん（260）が外れます。', head, rows: join.map((r) => ({ cells: row(r), cls: r.pay >= 280 ? '' : 'dim', strike: r.pay < 280 })) },
          { lines: [4], note: 'GROUP BY で部署名ごとにまとめます。ここからは1グループが1行になります。', head: ['部署名', 'グループ内の行'], rows: Object.keys(groups).map((k) => ({ cells: [k, groups[k].map((r) => r.name + '（' + r.pay + '）').join('、')] })) },
          { lines: [5], note: 'HAVING は「グループ」を絞り込みます。人数が1人の総務が外れます。集約関数の条件は WHERE ではなく HAVING に書きます。', head: ['部署名', 'COUNT(*)'], rows: agg.map((g) => ({ cells: [g.dname, g.n], cls: g.n >= 2 ? '' : 'dim', strike: g.n < 2 })) },
          { lines: [0], note: 'SELECT で出力する列を計算します。AVG は平均、COUNT(*) は行数です。', head: ['部署名', '人数', '平均給与'], rows: hv.map((g) => ({ cells: [g.dname, g.n, g.avg] })) },
          { lines: [6], note: 'ORDER BY で並べ替えて完成。DESC は降順、ASC（省略時）は昇順です。SELECT で付けた別名（平均給与）を使えます。', head: ['部署名', '人数', '平均給与'], rows: sorted.map((g) => ({ cells: [g.dname, g.n, g.avg] })), done: true },
        ];
      },
    },
    outer: {
      label: '外部結合',
      sql: ['SELECT 部署名, 氏名', 'FROM 部署 LEFT OUTER JOIN 社員', '  ON 部署.部署コード = 社員.部署コード', 'ORDER BY 部署.部署コード'],
      steps() {
        const rows = [];
        DEPT.forEach((d) => {
          const es = EMP.filter((e) => e.dept === d.code);
          if (es.length) es.forEach((e) => rows.push({ d, e })); else rows.push({ d, e: null });
        });
        return [
          { lines: [1, 2], note: 'LEFT OUTER JOIN は、左側（部署）の行を必ずすべて残します。対応する社員がいない企画部は、社員側の列が NULL になります。', head: ['部署コード', '部署名', '社員番号', '氏名'], rows: rows.map((r) => ({ cells: [r.d.code, r.d.dname, N(r.e && r.e.id), N(r.e && r.e.name)], cls: r.e ? '' : 'hl' })) },
          { lines: [0, 3], note: '列を選び、部署コード順に並べて完成。INNER JOIN なら企画部の行は出ません。また、部署に属さない山本さんは、どちらの結合でも出てきません（RIGHT/FULL OUTER JOIN なら出ます）。', head: ['部署名', '氏名'], rows: rows.map((r) => ({ cells: [r.d.dname, N(r.e && r.e.name)] })), done: true },
        ];
      },
    },
    sub: {
      label: '副問合せ',
      sql: ['SELECT 氏名, 給与 FROM 社員', 'WHERE 給与 > (SELECT AVG(給与) FROM 社員)'],
      steps() {
        const avg = EMP.reduce((a, e) => a + e.pay, 0) / EMP.length;
        return [
          { lines: [1], note: 'かっこの中の副問合せを先に評価します。社員全員の平均給与は ' + EMP.map((e) => e.pay).join('+') + ' = ' + EMP.reduce((a, e) => a + e.pay, 0) + '、÷' + EMP.length + ' ≒ ' + APL.round(avg, 2) + ' です。', head: ['氏名', '給与'], rows: EMP.map((e) => ({ cells: [e.name, e.pay] })) },
          { lines: [1], note: '外側の WHERE で、平均（' + APL.round(avg, 2) + '）より大きい行だけを残します。', head: ['氏名', '給与'], rows: EMP.map((e) => ({ cells: [e.name, e.pay], cls: e.pay > avg ? '' : 'dim', strike: e.pay <= avg })) },
          { lines: [0], note: '結果です。副問合せが1つの値を返すので、比較演算子（>）で比べられます。', head: ['氏名', '給与'], rows: EMP.filter((e) => e.pay > avg).map((e) => ({ cells: [e.name, e.pay] })), done: true },
        ];
      },
    },
    exists: {
      label: 'NOT EXISTS',
      sql: ['SELECT 部署名 FROM 部署', 'WHERE NOT EXISTS (', '  SELECT * FROM 社員', '  WHERE 社員.部署コード = 部署.部署コード)'],
      steps() {
        return DEPT.map((d, i) => {
          const es = EMP.filter((e) => e.dept === d.code);
          return { lines: [1, 2, 3], note: '部署の' + (i + 1) + '行目（' + d.dname + '）について副問合せを実行します（外側の行を参照する＝相関副問合せ）。社員が ' + es.length + '人見つかったので、NOT EXISTS は ' + (es.length ? '偽 → この部署は出力しない' : '真 → 出力する') + '。',
            head: ['部署名', '該当する社員'], rows: DEPT.map((dd, k) => ({ cells: [dd.dname, k <= i ? (EMP.filter((e) => e.dept === dd.code).map((e) => e.name).join('、') || '（なし）') : ''], cls: k === i ? 'match' : k < i && EMP.some((e) => e.dept === dd.code) ? 'dim' : '' })) };
        }).concat([{ lines: [0], note: '社員がいない部署だけが残りました。', head: ['部署名'], rows: DEPT.filter((d) => !EMP.some((e) => e.dept === d.code)).map((d) => ({ cells: [d.dname] })), done: true }]);
      },
    },
  };

  APL.registerLab('sql', {
    mount(root) {
      let key = 'group', steps = QUERIES.group.steps();
      const sqlBox = h('pre', { class: 'md', style: { maxHeight: 'none', fontSize: '14px', lineHeight: '1.7' } });
      const note = h('div', { class: 'explain' });
      const out = h('div', { class: 'tbl-wrap' });
      const stepper = APL.stepper({ total: () => steps.length, title: () => '', onStep: draw, delay: () => 1800 });
      root.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: '問合せ', value: key, items: Object.keys(QUERIES).map((k) => ({ value: k, label: QUERIES[k].label })), onChange: (v) => { key = v; steps = QUERIES[v].steps(); stepper.reset(); } })));
      const base = h('details', null, h('summary', { style: { cursor: 'pointer', fontSize: '14px' } }, '元の表（社員・部署）を見る'),
        h('div', { class: 'grid2', style: { marginTop: '8px' } },
          APL.table(['社員番号', '氏名', '部署コード', '給与'], EMP.map((e) => [e.id, e.name, N(e.dept), e.pay])),
          APL.table(['部署コード', '部署名'], DEPT.map((d) => [d.code, d.dname]))));
      root.appendChild(base);
      root.appendChild(stepper.el);
      root.appendChild(h('div', { class: 'grid2' }, h('div', { class: 'stack' }, sqlBox, note), out));
      stepper.bindKeys(root);
      function draw(i) {
        const q = QUERIES[key], st = steps[i];
        APL.clear(sqlBox);
        q.sql.forEach((line, k) => sqlBox.appendChild(h('div', { style: st.lines.includes(k) ? { background: 'var(--marker)', fontWeight: 700 } : { color: 'var(--ink-2)' } }, line)));
        APL.clear(note).appendChild(h('p', { style: { margin: 0 } }, st.note));
        if (st.done) note.appendChild(h('div', { class: 'okmsg', style: { marginTop: '8px' } }, '結果：' + st.rows.length + '行'));
        APL.clear(out).appendChild(APL.table(st.head, st.rows.map((r) => ({ cells: r.cells.map((c) => (r.strike ? '<s>' + (typeof c === 'number' ? APL.round(c, 2) : c) + '</s>' : (typeof c === 'number' ? APL.round(c, 2) : c))), cls: r.cls }))));
      }
      stepper.reset();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li>SELECT文の論理的な評価順：<b class="key">FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY</b>。</li>' +
      '<li>WHERE は行を、<b class="key">HAVING はグループを</b>絞り込む。COUNT・SUM・AVG・MAX・MIN などの集約関数の条件は HAVING に書く。</li>' +
      '<li><b class="key">内部結合</b>は両方に対応がある行だけ。<b class="key">左外部結合</b>は左の表の行をすべて残し、対応がなければ NULL を入れる。</li>' +
      '<li>COUNT(*) は NULL を含む行数、COUNT(列) は NULL でない値の数。NULL との比較（= NULL）は真にならないので IS NULL を使う。</li>' +
      '<li>EXISTS は副問合せの結果が1行でもあれば真。外側の行を参照する副問合せを<b class="key">相関副問合せ</b>という。</li>' +
      '<li>関係演算：選択（行を取り出す）、射影（列を取り出す）、結合（表をつなぐ）。</li>' +
      '</ul>',
  });
})();
