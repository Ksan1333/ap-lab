/* 契約形態と知的財産 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('law', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'contract', label: '指揮命令の関係', render: contractTab },
        { id: 'copy', label: '著作権は誰のもの？', render: copyTab },
        { id: 'ip', label: '知的財産権の一覧', render: ipTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">労働者派遣</b>：派遣元が雇用し、<b class="key">派遣先が指揮命令</b>する。派遣先が派遣労働者を事前に面接して選ぶこと（特定）や、受け入れた労働者をさらに別会社へ派遣すること（二重派遣）は禁止。</li>' +
      '<li><b class="key">請負</b>・準委任：作業者への指揮命令は<b class="key">受注者</b>が行う。発注者が直接指示すると<b class="key">偽装請負</b>（違法）。</li>' +
      '<li><b class="key">職務著作</b>：法人の発意に基づき、従業者が職務上作成し、法人の名義で公表するものは、契約や就業規則に別段の定めがなければ<b class="key">法人が著作者</b>。</li>' +
      '<li>請負で作られたプログラムの著作権は、契約で定めなければ<b class="key">受注者（作成者側）</b>に帰属する。発注者が必要なら契約で譲渡を定める。</li>' +
      '<li>プログラムの著作物でも、<b class="key">アルゴリズム（解法）・プログラム言語・規約</b>は保護されない。</li>' +
      '<li>不正競争防止法の<b class="key">営業秘密</b>：秘密として管理され（秘密管理性）、有用で（有用性）、公然と知られていない（非公知性）情報。</li>' +
      '<li>個人情報保護法：要配慮個人情報（病歴・犯罪歴など）は取得に本人の同意が必要。匿名加工情報・仮名加工情報の区別も押さえる。不正アクセス禁止法は、他人のID・パスワードの無断使用や、その助長行為も処罰する。</li>' +
      '</ul>',
  });

  function contractTab(el) {
    let mode = 'haken', direct = false;
    const fig = h('div', { class: 'canvas scroll' });
    const txt = h('div');
    const dBox = h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { direct = e.target.checked; draw(); } }), '発注者が作業者に直接指示する');
    el.appendChild(h('div', { class: 'toolbar' },
      APL.segmented({ label: '契約', value: mode, items: [{ value: 'haken', label: '労働者派遣' }, { value: 'ukeoi', label: '請負' }, { value: 'junin', label: '準委任' }], onChange: (v) => { mode = v; draw(); } }), dBox));
    el.appendChild(fig);
    el.appendChild(txt);
    function draw() {
      dBox.style.display = mode === 'haken' ? 'none' : '';
      const svg = s('svg', { viewBox: '0 0 680 330', style: 'min-width:540px', role: 'img', 'aria-label': '契約と指揮命令の関係図' });
      svg.appendChild(s('defs', null,
        s('marker', { id: 'law1', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ink)' })),
        s('marker', { id: 'law2', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ng)' }))));
      const L = mode === 'haken' ? ['派遣先', '派遣元'] : ['発注者', '受注者'];
      svg.appendChild(APL.dev.building(130, 80, { name: L[0] }));
      svg.appendChild(APL.dev.building(550, 80, { name: L[1] }));
      svg.appendChild(APL.dev.person(340, 250, { name: mode === 'haken' ? '派遣労働者' : '受注者の社員' }));
      const line = (d, label, lx, ly, o = {}) => {
        svg.appendChild(s('path', Object.assign({ d, fill: 'none', stroke: o.bad ? 'var(--ng)' : 'var(--ink)', 'stroke-width': o.bold ? 2.6 : 1.6, 'stroke-dasharray': o.dash ? '6 4' : null, 'marker-end': o.bad ? 'url(#law2)' : 'url(#law1)', 'marker-start': o.both ? 'url(#law1)' : null })));
        svg.appendChild(s('text', { x: lx, y: ly, 'text-anchor': 'middle', class: 'svg-text b', style: o.bad ? 'fill:var(--ng)' : '' }, label));
      };
      const cname = { haken: '労働者派遣契約', ukeoi: '請負契約', junin: '準委任契約' }[mode];
      line('M172 66 H506', cname, 340, 56, { both: true });
      line('M520 130 L372 228', '雇用関係', 480, 196);
      if (mode === 'haken') line('M160 130 L306 228', '指揮命令', 200, 196, { bold: true });
      else {
        line('M545 132 L385 240', '指揮命令', 520, 236, { bold: true });
        if (direct) line('M160 130 L306 228', '直接の指示（偽装請負）', 190, 196, { bad: true, dash: true });
      }
      APL.clear(fig).appendChild(svg);
      const T = {
        haken: '派遣元が労働者を雇用し、<b>派遣先が仕事の指示（指揮命令）を出します</b>。派遣先は、派遣労働者を受け入れて自分の指示で働かせることが認められています。',
        ukeoi: '受注者は<b>仕事の完成</b>を約束します。作業者への指示は、雇用している<b>受注者が出します</b>。発注者は成果物に対して要望を伝えられますが、作業者に直接指示はできません。',
        junin: '受注者は<b>作業の遂行</b>を約束し、完成の義務は負いません（善管注意義務を負う）。指揮命令は請負と同じく<b>受注者</b>が行います。',
      };
      APL.clear(txt).appendChild(h('div', { class: 'explain', style: { marginTop: '10px' } }, h('p', { html: T[mode] })));
      if (direct && mode !== 'haken') txt.appendChild(h('div', { class: 'stopmsg', style: { marginTop: '8px' } }, '請負・準委任の契約で発注者が作業者に直接指示すると、実態は派遣なのに派遣法の規制を逃れている「偽装請負」となり、違法です。'));
    }
    draw();
  }

  function copyTab(el) {
    const Q = [
      { q: '社員が業務として作成し、会社の名義で公表するプログラム（就業規則などに別段の定めなし）', o: ['作成した社員', '会社'], a: 1, why: '職務著作の要件を満たすので、会社が著作者になります。' },
      { q: '請負契約でベンダが開発したプログラム（契約に権利の定めなし）', o: ['発注者', 'ベンダ（受注者）'], a: 1, why: '契約で譲渡を定めていなければ、作成したベンダ側に帰属します。' },
      { q: '派遣労働者が、派遣先の指揮命令のもとで職務として作成し、派遣先の名義で公表するプログラム', o: ['派遣元', '派遣先'], a: 1, why: '派遣先の指揮監督下での職務上の作成なので、派遣先の職務著作と考えられます。' },
      { q: 'プログラムで使っている、データを並べ替えるアルゴリズムそのもの', o: ['作成者に著作権がある', '著作権では保護されない'], a: 1, why: 'アルゴリズム（解法）、プログラム言語、規約は著作権法の保護対象外です。特許で保護される場合はあります。' },
      { q: '社員が休日に自宅で、趣味として作ったスマホアプリ', o: ['作成した社員', '会社'], a: 0, why: '職務上の作成ではないので、作成した個人が著作者です。' },
    ];
    Q.forEach((x) => {
      const fb = h('p', { class: 'small', style: { margin: '6px 0 0', minHeight: '1.4em' }, 'aria-live': 'polite' });
      el.appendChild(h('div', { class: 'panel', style: { marginBottom: '8px' } }, h('p', { style: { margin: '0 0 6px' } }, x.q),
        h('div', { class: 'row' }, x.o.map((o, k) => h('button', { class: 'btn small', type: 'button', onclick: () => { fb.innerHTML = (k === x.a ? '<b style="color:var(--ok)">正解</b>　' : '<b style="color:var(--ng)">不正解</b>　') + x.why; } }, o))), fb));
    });
  }

  function ipTab(el) {
    el.appendChild(APL.table(['権利', '守るもの', '権利の発生', '保護期間'], [
      ['著作権', '思想・感情の創作的な表現（プログラムを含む）', '<b>創作した時点で自動的に発生</b>（登録不要）', '原則、著作者の死後70年（法人名義は公表後70年）'],
      ['特許権', '発明（高度な技術的アイデア）', '出願・審査を経て登録', '出願から20年'],
      ['実用新案権', '考案（物の形状・構造の工夫）', '出願して登録（実体審査なし）', '出願から10年'],
      ['意匠権', '物や画像などのデザイン', '出願・審査を経て登録', '出願から25年'],
      ['商標権', '商品・サービスのマーク', '出願・審査を経て登録', '登録から10年（更新できる）'],
      ['営業秘密', '秘密として管理された有用な情報（不正競争防止法）', '要件を満たせば保護', '期間の定めなし'],
    ]));
    el.appendChild(h('p', { class: 'note' }, '特許権・実用新案権・意匠権・商標権をまとめて産業財産権といい、特許庁に出願します。'));
  }
})();
