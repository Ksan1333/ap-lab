/* 正規化 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;

  const ORD = [
    { no: 'R001', date: '4/1', cust: 'C01', cname: '山田商店', items: [['P1', 'ボールペン', 100, 10], ['P2', 'ノート', 200, 5]] },
    { no: 'R002', date: '4/2', cust: 'C02', cname: '鈴木書房', items: [['P1', 'ボールペン', 100, 3]] },
    { no: 'R003', date: '4/2', cust: 'C01', cname: '山田商店', items: [['P3', '消しゴム', 80, 20], ['P2', 'ノート', 200, 2]] },
  ];
  const flat = [];
  ORD.forEach((o) => o.items.forEach((it) => flat.push({ no: o.no, date: o.date, cust: o.cust, cname: o.cname, pno: it[0], pname: it[1], price: it[2], qty: it[3] })));
  const uniq = (arr, key) => { const m = new Map(); arr.forEach((r) => m.set(key(r), r)); return Array.from(m.values()); };

  // 表を描く。cols: [{k, label, pk, fk}]
  function rel(name, cols, rows, opt = {}) {
    const head = cols.map((c) => h('th', { style: c.pk ? { textDecoration: 'underline', textUnderlineOffset: '3px', color: 'var(--ink)' } : c.fk ? { textDecoration: 'underline dashed', textUnderlineOffset: '3px' } : null }, c.label));
    return h('div', { class: 'panel', style: { marginBottom: '10px' } },
      h('h3', null, name, opt.sub ? h('small', null, opt.sub) : null),
      h('div', { class: 'tbl-wrap' }, h('table', { class: 't' }, h('thead', null, h('tr', null, head)),
        h('tbody', null, rows.map((r) => h('tr', { class: opt.hl && opt.hl(r) ? 'hl' : null }, cols.map((c) => h('td', { html: String(r[c.k]).replace(/\n/g, '<br>') }))))))));
  }

  const STEPS = [
    {
      t: '非正規形', d: '1つの受注に商品が複数あり、1つのセルに繰返し（商品の組）が入っています。このままでは表として扱えません。',
      fd: [],
      render: () => [rel('受注', [{ k: 'no', label: '受注番号', pk: 1 }, { k: 'date', label: '受注日' }, { k: 'cust', label: '顧客番号' }, { k: 'cname', label: '顧客名' }, { k: 'items', label: '商品番号／商品名／単価／数量（繰返し）' }],
        ORD.map((o) => Object.assign({}, o, { items: o.items.map((x) => x.join(' / ')).join('\n') })))],
    },
    {
      t: '第1正規形', d: '繰返しを別々の行に分け、すべてのセルを1つの値にしました（1つのセルに1つの値＝第1正規形）。主キーは「受注番号＋商品番号」です。',
      fd: ['{受注番号, 商品番号} → 数量', '受注番号 → 受注日, 顧客番号, 顧客名（キーの一部だけで決まる＝部分関数従属）', '商品番号 → 商品名, 単価（部分関数従属）'],
      anomaly: 'ノートの単価を変えるには2行を書き換える必要があり、書き忘れると矛盾します（更新時異常）。商品を登録するには受注がないといけません（挿入時異常）。',
      render: () => [rel('受注', [{ k: 'no', label: '受注番号', pk: 1 }, { k: 'pno', label: '商品番号', pk: 1 }, { k: 'date', label: '受注日' }, { k: 'cust', label: '顧客番号' }, { k: 'cname', label: '顧客名' }, { k: 'pname', label: '商品名' }, { k: 'price', label: '単価' }, { k: 'qty', label: '数量' }], flat, { hl: (r) => r.pno === 'P2' })],
    },
    {
      t: '第2正規形', d: '主キーの一部だけで決まる項目（部分関数従属）を別の表に分けました。どの表でも、主キー以外の項目は主キー全体で決まります。',
      fd: ['受注番号 → 受注日, 顧客番号', '顧客番号 → 顧客名（主キー以外の項目で決まる＝推移的関数従属が残っている）'],
      anomaly: '山田商店が名前を変えると、受注表の2行を書き換える必要があります。',
      render: () => [
        rel('受注', [{ k: 'no', label: '受注番号', pk: 1 }, { k: 'date', label: '受注日' }, { k: 'cust', label: '顧客番号' }, { k: 'cname', label: '顧客名' }], uniq(flat, (r) => r.no), { hl: (r) => r.cust === 'C01' }),
        rel('受注明細', [{ k: 'no', label: '受注番号', pk: 1, fk: 1 }, { k: 'pno', label: '商品番号', pk: 1, fk: 1 }, { k: 'qty', label: '数量' }], flat),
        rel('商品', [{ k: 'pno', label: '商品番号', pk: 1 }, { k: 'pname', label: '商品名' }, { k: 'price', label: '単価' }], uniq(flat, (r) => r.pno)),
      ],
    },
    {
      t: '第3正規形', d: '主キー以外の項目に従属する項目（推移的関数従属）を分けました。どの事実も1か所にだけ記録されるので、更新時の矛盾が起きません。',
      fd: ['受注：受注番号 → 受注日, 顧客番号', '顧客：顧客番号 → 顧客名', '受注明細：{受注番号, 商品番号} → 数量', '商品：商品番号 → 商品名, 単価'],
      render: () => [
        rel('受注', [{ k: 'no', label: '受注番号', pk: 1 }, { k: 'date', label: '受注日' }, { k: 'cust', label: '顧客番号', fk: 1 }], uniq(flat, (r) => r.no)),
        rel('顧客', [{ k: 'cust', label: '顧客番号', pk: 1 }, { k: 'cname', label: '顧客名' }], uniq(flat, (r) => r.cust)),
        rel('受注明細', [{ k: 'no', label: '受注番号', pk: 1, fk: 1 }, { k: 'pno', label: '商品番号', pk: 1, fk: 1 }, { k: 'qty', label: '数量' }], flat),
        rel('商品', [{ k: 'pno', label: '商品番号', pk: 1 }, { k: 'pname', label: '商品名' }, { k: 'price', label: '単価' }], uniq(flat, (r) => r.pno)),
      ],
    },
  ];

  APL.registerLab('normalize', {
    mount(root) {
      const note = h('div', { class: 'explain' });
      const fdBox = h('div');
      const view = h('div', { class: 'grid2' });
      const stepper = APL.stepper({ total: () => STEPS.length, title: (i) => STEPS[i].t, onStep: draw, delay: () => 3000 });
      root.appendChild(stepper.el);
      root.appendChild(h('div', { class: 'grid2' }, note, fdBox));
      root.appendChild(h('p', { class: 'note' }, '実線の下線：主キー　破線の下線：外部キー（他の表の主キーを参照）　黄色：異常の例に関係する行'));
      root.appendChild(view);
      stepper.bindKeys(root);
      function draw(i) {
        const st = STEPS[i];
        APL.clear(note).appendChild(h('h4', null, st.t));
        note.appendChild(h('p', null, st.d));
        APL.clear(fdBox);
        if (st.fd.length) fdBox.appendChild(h('div', { class: 'panel' }, h('h3', null, '関数従属（A → B：Aが決まればBが決まる）'), h('ul', { style: { margin: 0, paddingLeft: '1.2em' } }, st.fd.map((x) => h('li', { class: 'mono', style: { fontSize: '13.5px' } }, x)))));
        if (st.anomaly) fdBox.appendChild(h('p', { class: 'small', style: { color: 'var(--shu)', marginTop: '8px' } }, '残っている問題：' + st.anomaly));
        APL.clear(view);
        st.render().forEach((t) => view.appendChild(t));
      }
      stepper.reset();
      return { destroy() { stepper.stop(); } };
    },
    points: '<ul>' +
      '<li><b class="key">第1正規形</b>：繰返し項目をなくし、1つのセルに1つの値。</li>' +
      '<li><b class="key">第2正規形</b>：主キーの一部だけに従属する項目（<b class="key">部分関数従属</b>）をなくす。主キーが1列なら第1正規形で自動的に満たす。</li>' +
      '<li><b class="key">第3正規形</b>：主キー以外の項目に従属する項目（<b class="key">推移的関数従属</b>）をなくす。</li>' +
      '<li>正規化の目的は、同じ事実を1か所に記録して更新時異常（更新・挿入・削除）を防ぐこと。検索時は結合が増えるため、性能のために意図的に正規化を崩すこともある。</li>' +
      '<li>候補キー：行を一意に決められる最小の列の組。そのうち1つを主キーにする。外部キーは他の表の主キーを参照し、参照整合性を保つ。</li>' +
      '</ul>',
  });
})();
