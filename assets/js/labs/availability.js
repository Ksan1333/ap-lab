/* 稼働率と RAID */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;

  APL.registerLab('availability', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'avail', label: '稼働率（直列・並列）', render: availTab },
        { id: 'raid', label: 'RAID', render: raidTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">稼働率</b> = MTBF ÷ (MTBF + MTTR)。MTBFは平均故障間隔（信頼性）、MTTRは平均修復時間（保守性）。</li>' +
      '<li><b class="key">直列</b>（どれか1つ壊れたら止まる）は稼働率の積 A×B。<b class="key">並列</b>（全部壊れたら止まる）は 1 − (1−A)(1−B)。</li>' +
      '<li>RAS(IS)：信頼性（Reliability）・可用性（Availability）・保守性（Serviceability）・保全性（Integrity）・機密性（Security）。</li>' +
      '<li><b class="key">RAID0</b>はストライピング（速いが冗長性なし）、<b class="key">RAID1</b>はミラーリング、<b class="key">RAID5</b>はパリティを分散して1台の故障まで、RAID6は2台の故障まで耐える。</li>' +
      '<li>RAID5の容量効率は (n−1)/n。パリティは排他的論理和（XOR）で作り、壊れたディスクの内容を残りから計算し直せる。</li>' +
      '<li>フォールトトレランス（壊れても動き続ける）、フェールソフト（機能を落として動く）、<b class="key">フェールセーフ</b>（安全側に止める）、フールプルーフ（誤操作をさせない）。</li>' +
      '</ul>',
  });

  /* ---------- 稼働率 ---------- */
  function availTab(el) {
    let mtbf = 480, mttr = 20, a = 0.9, b = 0.9, c = 0.95, form = 'series';
    const res = h('div');
    const fig = h('div', { class: 'canvas' });
    el.appendChild(h('div', { class: 'panel', style: { marginBottom: '14px' } },
      h('h3', null, 'MTBF と MTTR から稼働率を求める'),
      h('div', { class: 'row' },
        APL.num({ label: 'MTBF', value: mtbf, min: 1, unit: '時間', onInput: (v) => { mtbf = v; mt(); } }),
        APL.num({ label: 'MTTR', value: mttr, min: 0, unit: '時間', onInput: (v) => { mttr = v; mt(); } })),
      h('p', { class: 'result', style: { margin: '8px 0 0' } })));
    const mtOut = el.lastChild.lastChild;
    function mt() {
      const A = mtbf / (mtbf + mttr);
      mtOut.innerHTML = '<span class="formula">' + mtbf + ' ÷ (' + mtbf + ' + ' + mttr + ')</span> = <b>' + APL.round(A, 4) + '</b>（' + APL.round(A * 100, 2) + '%）';
    }
    mt();
    el.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: '構成', value: form, items: [
      { value: 'series', label: '直列' }, { value: 'parallel', label: '並列' }, { value: 'mix', label: '並列＋直列' }, { value: 'two3', label: '3台中2台' }],
    onChange: (v) => { form = v; draw(); } })));
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'stack' },
        h('div', { class: 'panel stack' },
          APL.slider({ label: '装置Aの稼働率', min: 0.5, max: 0.999, step: 0.001, value: a, fmt: (v) => v.toFixed(3), onInput: (v) => { a = v; draw(); } }),
          APL.slider({ label: '装置Bの稼働率', min: 0.5, max: 0.999, step: 0.001, value: b, fmt: (v) => v.toFixed(3), onInput: (v) => { b = v; draw(); } }),
          APL.slider({ label: '装置Cの稼働率', min: 0.5, max: 0.999, step: 0.001, value: c, fmt: (v) => v.toFixed(3), onInput: (v) => { c = v; draw(); } })),
        res),
      fig));

    function box(g, x, y, label, v) {
      g.appendChild(s('rect', { x: x - 34, y: y - 20, width: 68, height: 40, rx: 4, fill: '#fff', stroke: 'var(--ink)', 'stroke-width': 1.6 }));
      g.appendChild(s('text', { x, y: y - 2, 'text-anchor': 'middle', class: 'svg-text b' }, label));
      g.appendChild(s('text', { x, y: y + 13, 'text-anchor': 'middle', class: 'svg-text sub mono' }, v.toFixed(3)));
    }
    function line(g, d) { g.appendChild(s('path', { d, fill: 'none', stroke: 'var(--ink-3)', 'stroke-width': 2 })); }
    function draw() {
      const svg = s('svg', { viewBox: '0 0 460 230', role: 'img', 'aria-label': '装置の接続図' });
      const g = s('g');
      svg.appendChild(g);
      let A, f;
      if (form === 'series') {
        line(g, 'M20 115 H440');
        box(g, 150, 115, 'A', a); box(g, 310, 115, 'B', b);
        A = a * b; f = 'A × B = ' + a.toFixed(3) + ' × ' + b.toFixed(3);
      } else if (form === 'parallel') {
        line(g, 'M20 115 H110 M110 60 V170 M110 60 H350 M110 170 H350 M350 60 V170 M350 115 H440');
        box(g, 230, 60, 'A', a); box(g, 230, 170, 'B', b);
        A = 1 - (1 - a) * (1 - b); f = '1 − (1 − A)(1 − B) = 1 − ' + (1 - a).toFixed(3) + ' × ' + (1 - b).toFixed(3);
      } else if (form === 'mix') {
        line(g, 'M20 115 H70 M70 60 V170 M70 60 H250 M70 170 H250 M250 60 V170 M250 115 H440');
        box(g, 160, 60, 'A', a); box(g, 160, 170, 'B', b); box(g, 350, 115, 'C', c);
        const p = 1 - (1 - a) * (1 - b);
        A = p * c; f = '{1 − (1 − A)(1 − B)} × C = ' + p.toFixed(4) + ' × ' + c.toFixed(3);
      } else {
        line(g, 'M20 115 H110 M110 40 V190 M110 40 H350 M110 115 H350 M110 190 H350 M350 40 V190 M350 115 H440');
        box(g, 230, 40, 'A', a); box(g, 230, 115, 'B', b); box(g, 230, 190, 'C', c);
        A = a * b * c + a * b * (1 - c) + a * (1 - b) * c + (1 - a) * b * c;
        f = '3台とも動く ＋ ちょうど2台動く確率（A=B=C=R なら R³ + 3R²(1−R)）';
        g.appendChild(s('text', { x: 390, y: 30, class: 'svg-text sub' }, '2台以上で稼働'));
      }
      APL.clear(fig).appendChild(svg);
      const down = (1 - A) * 24 * 365;
      APL.clear(res).appendChild(h('div', { class: 'panel' },
        h('p', { class: 'small', html: '<span class="formula">' + f + '</span>' }),
        h('p', { class: 'result', html: 'システム全体の稼働率 <b class="bigval">' + APL.round(A, 4) + '</b>' }),
        h('p', { class: 'small muted', style: { margin: 0 } }, '1年（8,760時間）動かすと、停止はおよそ ' + APL.round(down, 1) + '時間')));
    }
    draw();
  }

  /* ---------- RAID ---------- */
  const LAYOUT = {
    0: { disks: 4, rows: [['A1', 'A2', 'A3', 'A4'], ['B1', 'B2', 'B3', 'B4'], ['C1', 'C2', 'C3', 'C4']], tol: 0, eff: '4台分すべて（100%）', name: 'RAID0（ストライピング）' },
    1: { disks: 2, rows: [['A', 'A'], ['B', 'B'], ['C', 'C']], tol: 1, eff: '1台分（50%）', name: 'RAID1（ミラーリング）' },
    5: { disks: 4, rows: [['A1', 'A2', 'A3', 'Ap'], ['B1', 'B2', 'Bp', 'B3'], ['C1', 'Cp', 'C2', 'C3'], ['Dp', 'D1', 'D2', 'D3']], tol: 1, eff: '3台分（75%）', name: 'RAID5（分散パリティ）' },
    6: { disks: 4, rows: [['A1', 'A2', 'Ap', 'Aq'], ['B1', 'Bp', 'Bq', 'B2'], ['Cp', 'Cq', 'C1', 'C2'], ['Dq', 'D1', 'D2', 'Dp']], tol: 2, eff: '2台分（50%）', name: 'RAID6（二重パリティ）' },
    10: { disks: 4, rows: [['A1', 'A1', 'A2', 'A2'], ['B1', 'B1', 'B2', 'B2'], ['C1', 'C1', 'C2', 'C2']], tol: 'pair', eff: '2台分（50%）', name: 'RAID1+0（ミラーをストライプ）' },
  };
  function raidTab(el) {
    let lv = 5;
    let failed = new Set();
    const view = h('div');
    el.appendChild(h('div', { class: 'toolbar' },
      APL.segmented({ label: 'RAIDレベル', value: '5', items: [0, 1, 5, 6, 10].map((x) => ({ value: String(x), label: x === 10 ? 'RAID1+0' : 'RAID' + x })), onChange: (v) => { lv = Number(v); failed = new Set(); draw(); } }),
      h('span', { class: 'note' }, 'ディスクを押すと故障させられます（もう一度押すと交換）。')));
    el.appendChild(view);
    function state() {
      const L = LAYOUT[lv];
      const f = failed.size;
      if (f === 0) return ['ok', '正常'];
      let lost;
      if (L.tol === 'pair') lost = (failed.has(0) && failed.has(1)) || (failed.has(2) && failed.has(3));
      else lost = f > L.tol;
      if (lost) return ['lost', 'データ消失：残りのディスクから元のデータを復元できません'];
      return ['deg', '縮退運転：' + (lv === 1 || lv === 10 ? 'もう一方のコピー' : 'パリティ') + 'から読み出せるので、データは無事です。早く交換して再構築（リビルド）を'];
    }
    function draw() {
      const L = LAYOUT[lv];
      const [st, msg] = state();
      const W = 120 * L.disks + 20;
      const svg = s('svg', { viewBox: `0 0 ${W} ${130 + L.rows.length * 34}`, role: 'img', 'aria-label': L.name + 'の図' });
      for (let d = 0; d < L.disks; d++) {
        const x = 70 + d * 120;
        const g = APL.dev.disk(x, 50, { name: 'ディスク' + (d + 1), failed: failed.has(d) });
        g.style.cursor = 'pointer';
        g.setAttribute('tabindex', '0');
        g.setAttribute('role', 'button');
        g.setAttribute('aria-label', 'ディスク' + (d + 1) + (failed.has(d) ? '（故障中）' : ''));
        const toggle = () => { if (failed.has(d)) failed.delete(d); else failed.add(d); draw(); };
        g.addEventListener('click', toggle);
        g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
        svg.appendChild(g);
        L.rows.forEach((row, r) => {
          const y = 120 + r * 34;
          const name = row[d];
          const parity = /p$|q$/.test(name);
          const bad = failed.has(d);
          svg.appendChild(s('rect', { x: x - 40, y, width: 80, height: 28, rx: 3, fill: bad ? (st === 'lost' ? 'var(--ng-2)' : '#f1f1f1') : parity ? 'var(--ai-2)' : '#fff', stroke: bad ? '#bbb' : 'var(--ink)', 'stroke-width': 1.2, 'stroke-dasharray': bad ? '3 3' : null }));
          svg.appendChild(s('text', { x, y: y + 19, 'text-anchor': 'middle', class: 'svg-text mono' + (parity ? ' b' : ''), style: bad ? 'fill:#9a9a9a' : '' }, name + (parity ? '（パリティ）' : '')));
        });
      }
      APL.clear(view);
      view.appendChild(h('div', { class: 'canvas scroll' }, svg));
      view.appendChild(h('div', { class: st === 'lost' ? 'stopmsg' : st === 'deg' ? 'panel' : 'okmsg', style: { marginTop: '10px' } }, L.name + '：' + msg));
      view.appendChild(h('p', { class: 'small', style: { marginTop: '8px' } }, '1台1TBのとき使える容量：' + L.eff + '。耐えられる故障：' + (L.tol === 'pair' ? '各ミラーの組で1台まで' : L.tol + '台まで') + '。'));
      if (lv === 5) {
        const d1 = 0b1011, d2 = 0b0110, d3 = 0b1100, p = d1 ^ d2 ^ d3;
        const b = (x) => x.toString(2).padStart(4, '0');
        view.appendChild(h('div', { class: 'panel', style: { marginTop: '10px' } }, h('h3', null, 'パリティの計算（例：4ビット）'),
          h('p', { class: 'mono', html: 'A1 ' + b(d1) + ' XOR A2 ' + b(d2) + ' XOR A3 ' + b(d3) + ' = Ap <b>' + b(p) + '</b>' }),
          h('p', { class: 'mono', html: 'A2が読めなくなっても：A1 ' + b(d1) + ' XOR A3 ' + b(d3) + ' XOR Ap ' + b(p) + ' = <b>' + b(d1 ^ d3 ^ p) + '</b>（A2と同じ）' })));
      }
    }
    draw();
  }
})();
