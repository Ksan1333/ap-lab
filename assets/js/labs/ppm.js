/* PPMと経営分析 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('ppm', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'ppm', label: 'PPM', render: ppmTab },
        { id: 'swot', label: 'SWOT分析', render: swotTab },
        { id: 'ansoff', label: '成長マトリクス', render: ansoffTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">PPM</b>：市場成長率と相対的市場シェアで事業を4つに分け、資源配分を考える。</li>' +
      '<li><b class="key">花形</b>（成長率高・シェア高）：成長のため投資も必要。<b class="key">金のなる木</b>（成長率低・シェア高）：資金を生み、他事業へ回す。<b class="key">問題児</b>（成長率高・シェア低）：投資して花形を目指すか判断。<b class="key">負け犬</b>（成長率低・シェア低）：撤退や縮小を検討。</li>' +
      '<li><b class="key">SWOT</b>：内部環境の強み（S）・弱み（W）、外部環境の機会（O）・脅威（T）。自社で変えられるかどうかで内部と外部を分ける。</li>' +
      '<li><b class="key">アンゾフの成長マトリクス</b>：既存製品×既存市場＝市場浸透、新製品×既存市場＝製品開発、既存製品×新市場＝市場開拓、新製品×新市場＝多角化。</li>' +
      '<li>その他：3C分析（顧客・競合・自社）、ファイブフォース分析（5つの競争要因）、バリューチェーン分析、コアコンピタンス、ブルーオーシャン戦略。</li>' +
      '</ul>',
  });

  function ppmTab(el) {
    const biz = [
      { n: '事業A', share: 2.5, growth: 18, sales: 30 },
      { n: '事業B', share: 0.4, growth: 20, sales: 12 },
      { n: '事業C', share: 1.8, growth: 4, sales: 45 },
      { n: '事業D', share: 0.3, growth: 2, sales: 10 },
    ];
    const Q = { star: ['花形', '成長のための投資を続け、シェアを維持する'], q: ['問題児', '投資してシェアを上げるか、撤退するかを選ぶ'], cash: ['金のなる木', '追加投資を抑え、得た資金を他の事業に回す'], dog: ['負け犬', '撤退・縮小を検討する'] };
    const quad = (b) => (b.growth >= 10 ? (b.share >= 1 ? 'star' : 'q') : (b.share >= 1 ? 'cash' : 'dog'));
    const fig = h('div', { class: 'canvas' });
    const tbl = h('div');
    const ctr = h('div', { class: 'stack' });
    biz.forEach((b, i) => {
      ctr.appendChild(h('div', { class: 'panel stack' }, h('h3', null, h('i', { style: { display: 'inline-block', width: '10px', height: '10px', background: APL.C[i], borderRadius: '50%' } }), b.n),
        APL.slider({ label: '相対的市場シェア', min: 0.1, max: 4, step: 0.1, value: b.share, fmt: (v) => v.toFixed(1) + '倍', onInput: (v) => { b.share = v; draw(); } }),
        APL.slider({ label: '市場成長率', min: -5, max: 25, value: b.growth, fmt: (v) => v + '%', onInput: (v) => { b.growth = v; draw(); } })));
    });
    el.appendChild(h('div', { class: 'grid2' }, h('div', { class: 'stack' }, fig, tbl), ctr));
    function draw() {
      const svg = s('svg', { viewBox: '0 0 460 400', role: 'img', 'aria-label': 'PPMの図' });
      const x0 = 60, y0 = 20, W = 380, H = 330;
      const lx = (v) => x0 + ((Math.log(4) - Math.log(v)) / (Math.log(4) - Math.log(0.1))) * W; // 左ほどシェア高
      const ly = (v) => y0 + H - ((v + 5) / 30) * H;
      const mx = lx(1), my = ly(10);
      [[x0, y0, mx - x0, my - y0, '花形'], [mx, y0, x0 + W - mx, my - y0, '問題児'], [x0, my, mx - x0, y0 + H - my, '金のなる木'], [mx, my, x0 + W - mx, y0 + H - my, '負け犬']].forEach(([x, y, w, hh, t]) => {
        svg.appendChild(s('rect', { x, y, width: w, height: hh, fill: '#fff', stroke: 'var(--rule)' }));
        svg.appendChild(s('text', { x: x + 8, y: y + 20, class: 'svg-text b', style: 'fill:#8c8c8c' }, t));
      });
      svg.appendChild(s('text', { class: 'ax-label', x: x0 + W / 2, y: y0 + H + 34, 'text-anchor': 'middle' }, '相対的市場シェア（左ほど高い。境目1.0倍）'));
      svg.appendChild(s('text', { class: 'ax-label', x: 14, y: y0 + H / 2, transform: `rotate(-90 14 ${y0 + H / 2})`, 'text-anchor': 'middle' }, '市場成長率（境目10%）'));
      [4, 1, 0.1].forEach((v) => svg.appendChild(s('text', { class: 'ax-tick', x: lx(v), y: y0 + H + 16, 'text-anchor': 'middle' }, v + '倍')));
      [25, 10, -5].forEach((v) => svg.appendChild(s('text', { class: 'ax-tick', x: x0 - 6, y: ly(v) + 4, 'text-anchor': 'end' }, v + '%')));
      biz.forEach((b, i) => {
        const r = 6 + Math.sqrt(b.sales) * 2.4;
        svg.appendChild(s('circle', { cx: lx(b.share), cy: ly(b.growth), r, fill: APL.C[i], 'fill-opacity': 0.85, stroke: '#fff', 'stroke-width': 2 }));
        svg.appendChild(s('text', { x: lx(b.share), y: ly(b.growth) - r - 4, 'text-anchor': 'middle', class: 'svg-text b' }, b.n));
      });
      APL.clear(fig).appendChild(svg);
      APL.clear(tbl).appendChild(APL.table(['事業', '位置', '定石'], biz.map((b) => [b.n, '<b>' + Q[quad(b)][0] + '</b>', Q[quad(b)][1]])));
      tbl.appendChild(h('p', { class: 'note' }, '円の大きさは売上高。相対的市場シェア＝自社のシェア÷最大の競合のシェア。'));
    }
    draw();
  }

  function swotTab(el) {
    const ITEMS = [
      ['焼き立てパンの品質が高く評価されている', 'S'], ['受注を電話とFAXで受けていて、IT化が遅れている', 'W'],
      ['在宅勤務の広がりで、住宅地での昼食需要が増えている', 'O'], ['大手コンビニがベーカリー商品を強化している', 'T'],
      ['熟練した職人が多い', 'S'], ['小麦などの原材料価格が上がっている', 'T'],
      ['自治体が地産地消を支援する補助金を始めた', 'O'], ['職人の高齢化で後継者が足りない', 'W'],
    ];
    const N = { S: '強み', W: '弱み', O: '機会', T: '脅威' };
    el.appendChild(h('p', { class: 'small muted' }, '地域のパン屋チェーンについての事実です。S・W・O・Tのどれに当たるか選んでください。'));
    ITEMS.forEach(([t, a]) => {
      const fb = h('span', { class: 'small', style: { marginLeft: '8px' }, 'aria-live': 'polite' });
      el.appendChild(h('div', { class: 'panel', style: { marginBottom: '6px' } }, h('p', { style: { margin: '0 0 6px' } }, t),
        h('div', { class: 'row' }, Object.keys(N).map((k) => h('button', { class: 'btn small', type: 'button', onclick: () => {
          fb.innerHTML = k === a ? '<b style="color:var(--ok)">正解</b>　' + (k === 'S' || k === 'W' ? '自社の内部の要因' : '自社の外の環境の変化') : '<b style="color:var(--ng)">不正解</b>　正しくは' + N[a] + '（' + a + '）';
        } }, k + '：' + N[k])), fb)));
    });
    el.appendChild(h('p', { class: 'note' }, 'クロスSWOT：強み×機会（積極的に攻める）、強み×脅威（差別化で守る）、弱み×機会（弱みを補って機会を生かす）、弱み×脅威（被害を最小にする）。'));
  }

  function ansoffTab(el) {
    const EX = [
      ['既存の顧客に、ポイント還元で来店回数を増やしてもらう', 'pen'],
      ['既存の店で、グルテンフリーの新商品を売り出す', 'dev'],
      ['今のパンを、オンライン通販で遠方の客にも売る', 'mkt'],
      ['新たにカフェ併設のコワーキング事業を始める', 'div'],
    ];
    const N = { pen: '市場浸透', dev: '製品開発', mkt: '市場開拓', div: '多角化' };
    const svg = s('svg', { viewBox: '0 0 420 260', role: 'img', 'aria-label': 'アンゾフの成長マトリクス' });
    [[100, 30, '市場浸透'], [260, 30, '製品開発'], [100, 130, '市場開拓'], [260, 130, '多角化']].forEach(([x, y, t]) => {
      svg.appendChild(s('rect', { x, y, width: 150, height: 90, fill: '#fff', stroke: 'var(--ink)' }));
      svg.appendChild(s('text', { x: x + 75, y: y + 50, 'text-anchor': 'middle', class: 'svg-text b' }, t));
    });
    svg.appendChild(s('text', { x: 175, y: 20, 'text-anchor': 'middle', class: 'ax-label' }, '既存製品'));
    svg.appendChild(s('text', { x: 335, y: 20, 'text-anchor': 'middle', class: 'ax-label' }, '新製品'));
    svg.appendChild(s('text', { x: 92, y: 80, 'text-anchor': 'end', class: 'ax-label' }, '既存市場'));
    svg.appendChild(s('text', { x: 92, y: 180, 'text-anchor': 'end', class: 'ax-label' }, '新市場'));
    el.appendChild(h('div', { class: 'canvas', style: { maxWidth: '520px' } }, svg));
    EX.forEach(([t, a]) => {
      const fb = h('span', { class: 'small', style: { marginLeft: '8px' } });
      el.appendChild(h('div', { class: 'panel', style: { margin: '8px 0' } }, h('p', { style: { margin: '0 0 6px' } }, t),
        h('div', { class: 'row' }, Object.keys(N).map((k) => h('button', { class: 'btn small', type: 'button', onclick: () => { fb.innerHTML = k === a ? '<b style="color:var(--ok)">正解</b>' : '<b style="color:var(--ng)">不正解（' + N[a] + '）</b>'; } }, N[k])), fb)));
    });
  }
})();
