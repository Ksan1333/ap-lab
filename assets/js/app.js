/* 画面の切り替え（ハッシュ方式）・目次・実験室ページ・データ管理 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;
  const main = document.getElementById('main');
  let current = null; // 現在の実験室インスタンス（destroy 用）

  /* ---------- ルーティング ---------- */
  function parseHash() {
    const raw = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [path, qs] = raw.split('?');
    const query = {};
    (qs || '').split('&').filter(Boolean).forEach((p) => {
      const [k, v] = p.split('=');
      query[k] = v == null ? '' : v;
    });
    return { parts: path ? path.split('/').filter(Boolean) : [], query };
  }
  APL.go = (hash) => { location.hash = hash; };

  function setNav(name) {
    APL.$$('.site-nav a').forEach((a) => {
      if (a.dataset.nav === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }
  function setTitle(t) { document.title = (t ? t + '｜' : '') + '応用情報 実験室'; }

  async function render() {
    if (current && current.destroy) { try { current.destroy(); } catch (e) { /* noop */ } }
    current = null;
    APL.tip.hide();
    const { parts, query } = parseHash();
    APL.clear(main);
    main.classList.remove('lab-page');
    if (APL.labFrame) APL.labFrame.active = false;
    APL.labFrame = null;
    window.scrollTo(0, 0);
    const page = parts[0] || '';
    try {
      if (page === '') { setNav('home'); setTitle(''); renderHome(); }
      else if (page === 'lab') { setNav('home'); await renderLab(parts[1], query); }
      else if (page === 'text') { setNav('text'); setTitle('教科書'); APL.pages.text(main, parts[1], query); }
      else if (page === 'drill') { setNav('drill'); setTitle('演習'); APL.pages.drill(main, query); }
      else if (page === 'bm') { setNav('bm'); setTitle('見直し'); APL.pages.bm(main, query); }
      else if (page === 'hot') { setNav('text'); setTitle('頻出の論点'); APL.pages.hot(main, query); }
      else if (page === 'exams') { setNav('exams'); setTitle('過去問'); APL.pages.exams(main, parts[1], query); }
      else if (page === 'log') { setNav('log'); setTitle('記録'); APL.pages.log(main, parts[1], query); }
      else if (page === 'data') { setNav(''); setTitle('オフライン・記録・出典'); renderData(); }
      else { setNav(''); main.appendChild(h('p', 'ページが見つかりません。')); main.appendChild(h('a', { href: '#/' }, '目次へ戻る')); }
    } catch (e) {
      console.error(e);
      main.appendChild(h('p', { class: 'err' }, '表示中にエラーが起きました：' + e.message));
    }
    if (document.activeElement && document.activeElement !== document.body && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }
  APL.registerPage = APL.registerPage || function () {};
  APL.pages = APL.pages || {};

  /* ---------- 実験室の並びと進み具合 ---------- */
  /** 出題範囲（分野）の順に並べた実験室の id */
  APL.labOrder = function () {
    const out = [];
    APL.SYL.forEach((sec) => sec.dai.forEach((d) => d.chu.forEach((c) => APL.CHU[c].labs.forEach((x) => out.push(x)))));
    return out;
  };
  /** none（まだ）・seen（途中）・done（最後まで。手順のない実験室は開いたら） */
  APL.labStatus = function (id) {
    if (APL.store.get('labDone', {})[id]) return 'done';
    if (APL.store.get('labSeen', {})[id]) return 'seen';
    return 'none';
  };
  const ST_LABEL = { none: 'まだ開いていない', seen: '途中', done: '最後まで進めた' };
  function stIcon(id) {
    const st = APL.labStatus(id);
    return h('span', { class: 'ls-st ' + st, role: 'img', 'aria-label': ST_LABEL[st], title: ST_LABEL[st] });
  }

  /* ---------- 目次（ホーム） ---------- */
  function heroArt() {
    const s = APL.s, I = APL.iso, K = I.K, U = 128;
    const at = (X, Y) => [(X - Y) * K * U, (X + Y) * 0.5 * U];
    const W = { pc: [0, 0], home: [0, -1], isp: [0, -2], web: [0, -3.15], res: [-1.35, -2.1] };
    const P = {};
    Object.keys(W).forEach((k) => { P[k] = at(W[k][0], W[k][1]); });
    const svg = s('svg', { role: 'img', 'aria-label': 'ノートPCから自宅ルータ、ISPのルータを経てWebサーバへパケットが届く図。DNSサーバも描いている' });
    const zones = [['自宅', -0.9, 0.5, -1.5, 0.52], ['インターネット', -2.4, 0.5, -3.7, -1.58]];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    zones.forEach(([t, a, b, c, d]) => {
      svg.appendChild(I.plate(a * U, b * U, c * U, d * U, null));
      const [ex, ey] = I.p((a + 0.13) * U, (d - 0.12) * U, 0);
      svg.appendChild(s('text', { class: 'iso-zone', transform: `matrix(${K} -0.5 ${K} 0.5 ${APL.round(ex, 2)} ${APL.round(ey, 2)})` }, t));
      [[a, c], [b, c], [a, d], [b, d]].forEach(([X, Y]) => { const q = at(X, Y); grow(q[0], q[1] + 6); });
    });
    [['pc', 'home', true], ['home', 'isp'], ['isp', 'res'], ['isp', 'web']].forEach(([a, b, wifi]) => {
      svg.appendChild(s('line', { class: 'link' + (wifi ? ' wifi' : ''), x1: P[a][0], y1: P[a][1], x2: P[b][0], y2: P[b][1] }));
    });
    const c = APL.C[4];
    svg.appendChild(s('path', { class: 'net-route', style: 'stroke:' + c, d: 'M' + ['pc', 'home', 'isp', 'web'].map((k) => APL.round(P[k][0], 1) + ' ' + APL.round(P[k][1], 1)).join(' L') }));
    svg.appendChild(I.server(P.res[0], P.res[1], { name: 'DNSサーバ', sub: '203.0.113.53', tag: 'DNS', label: 'right' }));
    svg.appendChild(I.server(P.web[0], P.web[1], { name: 'Webサーバ', sub: '192.0.2.80', units: 4, h: 70, tag: 'WEB' }));
    svg.appendChild(I.router(P.isp[0], P.isp[1], { name: 'ISPルータ', sub: '203.0.113.1' }));
    svg.appendChild(I.wifi(P.home[0], P.home[1], { name: '自宅ルータ', sub: '192.168.1.1' }));
    svg.appendChild(I.laptop(P.pc[0], P.pc[1], { name: 'ノートPC', sub: '192.168.1.10' }));
    Object.keys(P).forEach((k) => { grow(P[k][0] - 70, P[k][1] - 100); grow(P[k][0] + (k === 'res' ? 160 : 70), P[k][1] + 72); });
    const b = I.badge('SYN', c);
    const m = [(P.home[0] + P.isp[0]) / 2, (P.home[1] + P.isp[1]) / 2 - 58];
    b.setAttribute('transform', `translate(${APL.round(m[0], 1)},${APL.round(m[1], 1)})`);
    svg.appendChild(b);
    const url = s('g', { class: 'url-bubble', transform: `translate(${APL.round(P.pc[0] - 6, 1)},${APL.round(P.pc[1] - 150, 1)})` });
    url.appendChild(s('path', { class: 'url-bg', d: 'M-104 -32 H104 a8 8 0 0 1 8 8 V22 a8 8 0 0 1 -8 8 H-6 L-18 46 L-24 30 H-104 a8 8 0 0 1 -8 -8 V-24 a8 8 0 0 1 8 -8 Z' }));
    url.appendChild(s('rect', { class: 'url-bar', x: -102, y: -26, width: 204, height: 26, rx: 13 }));
    url.appendChild(s('circle', { class: 'url-dot', cx: -88, cy: -13, r: 4.5 }));
    url.appendChild(s('text', { class: 'url-t', x: -77, y: -7.5 }, 'example.com'));
    url.appendChild(s('text', { class: 'url-s', x: -102, y: 21 }, '接続しています…'));
    svg.appendChild(url);
    grow(P.pc[0] - 118, P.pc[1] - 186);
    const vb = [x0 - 14, y0 - 14, x1 - x0 + 28, y1 - y0 + 28].map((v) => Math.round(v));
    svg.setAttribute('viewBox', vb.join(' '));
    return svg;
  }

  function renderHome() {
    const st = APL.db.statsByChu();
    const td = APL.db.daySummary(APL.today());
    const L = APL.LABS.network;
    const nLab = Object.keys(APL.LABS).length;
    const done = APL.labOrder().filter((x) => APL.labStatus(x) === 'done').length;

    const hero = h('section', { class: 'hero' },
      h('div', { class: 'hero-l' },
        h('h1', { class: 'hero-title' }, '応用情報技術者試験の', h('br'), '全範囲を、動かして確かめる'),
        h('p', { class: 'lead' }, '出題範囲の23分野・96の小分類を教科書で読み、' + nLab + 'の実験室で図を動かして確かめます。演習と過去問（7回・560問）の結果は、日ごとにこのブラウザに記録されます。'),
        h('div', { class: 'row hero-acts' },
          h('a', { class: 'btn primary', href: '#/lab/network' }, L.title + 'を開く'),
          h('a', { class: 'btn', href: '#/text' }, '教科書を読む'),
          h('a', { class: 'btn', href: '#/drill' }, '演習する'),
          h('a', { class: 'btn', href: '#/exams' }, '過去問を解く'),
          h('a', { class: 'btn', href: '#/hot' }, '頻出の論点')),
        h('dl', { class: 'hero-stats' },
          h('div', null, h('dt', null, '今日の記録'), h('dd', null, td.n ? [h('b', null, td.n), '問　正答率 ', h('b', null, APL.pct(td.ok, td.n)), '　', h('a', { href: '#/log' }, '結果を見る')] : ['まだ解いていません　', h('a', { href: '#/drill' }, '演習へ')])),
          h('div', null, h('dt', null, '実験室'), h('dd', null, h('b', null, done), ' / ' + nLab + '　最後まで進めた')),
          h('div', null, h('dt', null, 'オフライン'), h('dd', null, h('a', { href: '#/data' }, 'Wi-Fiでダウンロードしておく'))))),
      h('div', { class: 'hero-art gridbg' }, heroArt()));
    main.appendChild(hero);

    main.appendChild(h('p', { class: 'note hero-note' },
      '2026年度から試験はCBT方式です（科目A＝旧午前：多肢選択80問・150分、科目B＝旧午後：記述式・150分）。出題範囲・出題形式・問題数・試験時間は変わりません。なお、IPAは現行の試験制度を2026年度で終了し、2027年度から新しい制度に移る予定としています。'));

    function chuItem(n) {
      const c = APL.CHU[n];
      const s = st[n] || { ok: 0, n: 0 };
      const rate = s.n ? s.ok / s.n : 0;
      return h('div', { class: 'toc-item' },
        h('div', { class: 'toc-head' },
          h('span', { class: 'toc-no' }, n),
          h('a', { class: 'toc-name', href: '#/text/' + n }, c.name),
          h('span', { class: 'toc-leader', 'aria-hidden': 'true' }),
          h('span', { class: 'toc-stat' },
            s.n ? [h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: { width: Math.round(rate * 100) + '%' } })), APL.pct(s.ok, s.n) + '（' + s.n + '問）'] : '未回答')),
        h('div', { class: 'toc-labs' },
          c.labs.map((id) => h('a', { href: '#/lab/' + id, class: 'toc-lab' }, stIcon(id), APL.LABS[id].title)),
          h('a', { href: '#/drill?chu=' + n, class: 'toc-q' }, '問題を解く')));
    }
    function keiBlock(k) {
      const sec = APL.SYL.find((x) => x.kei === k);
      return h('section', { class: 'toc-kei' },
        h('h2', null, APL.KEI[k].name, h('small', null, APL.KEI[k].range)),
        sec.dai.map((d) => h('div', { class: 'toc-dai' },
          h('h3', null, '大分類' + d.no + '　' + d.name),
          d.chu.map(chuItem))));
    }
    main.appendChild(h('div', { class: 'toc' },
      h('div', null, keiBlock('T')),
      h('div', null, keiBlock('M'), keiBlock('S'),
        h('p', { class: 'toc-legend' }, h('span', { class: 'ls-st none' }), 'まだ　', h('span', { class: 'ls-st seen' }), '途中　', h('span', { class: 'ls-st done' }), '最後まで進めた（手順のない実験室は開いたら）'))));
  }

  /* ---------- 実験室ページ（左の一覧・図・ステップの詳細） ---------- */
  const KEI_TABS = [['all', 'すべて'], ['T', 'テクノロジ'], ['M', 'マネジメント'], ['S', 'ストラテジ']];
  const chevron = () => APL.s('svg', { class: 'ls-chev', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, APL.s('path', { d: 'M9 6l6 6-6 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  const check = () => APL.s('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true', focusable: 'false' }, APL.s('path', { d: 'M3.5 8.5l3 3 6-7', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));

  function labSide(id, shell, stepsHost) {
    const order = APL.labOrder();
    const count = (k) => (k === 'all' ? order.length : order.filter((x) => APL.CHU[APL.LABS[x].chu].kei === k).length);
    let tab = APL.store.get('labTab', 'all');
    if (!KEI_TABS.some((t) => t[0] === tab)) tab = 'all';
    const list = h('nav', { class: 'ls-list', 'aria-label': '実験室の一覧' });
    const tabBtns = KEI_TABS.map(([k, name]) => h('button', { type: 'button', role: 'tab', class: 'ls-tab', 'aria-selected': k === tab ? 'true' : 'false', onclick: () => { tab = k; APL.store.set('labTab', k); tabBtns.forEach((b, j) => b.setAttribute('aria-selected', KEI_TABS[j][0] === k ? 'true' : 'false')); draw(); } },
      h('span', null, name), h('b', null, count(k))));
    function item(x) {
      const L = APL.LABS[x], on = x === id;
      const a = h('a', { class: 'ls-a', href: '#/lab/' + x, 'aria-current': on ? 'page' : null, title: L.chu + ' ' + APL.CHU[L.chu].name },
        stIcon(x), h('span', { class: 'ls-t' }, L.title), chevron());
      return h('div', { class: 'ls-item' + (on ? ' on' : ''), dataset: { id: x } }, a, on ? stepsHost : null);
    }
    function draw() {
      APL.clear(list);
      APL.SYL.forEach((sec) => {
        if (tab !== 'all' && sec.kei !== tab) return;
        sec.dai.forEach((d) => {
          const ids = [];
          d.chu.forEach((c) => APL.CHU[c].labs.forEach((x) => ids.push(x)));
          if (!ids.length) return;
          list.appendChild(h('div', { class: 'ls-dai' }, h('span', null, d.no), d.name));
          ids.forEach((x) => list.appendChild(item(x)));
        });
      });
      if (!list.querySelector('.ls-item.on')) {
        list.insertBefore(h('div', { class: 'ls-dai' }, 'いま開いている実験室'), list.firstChild);
        list.insertBefore(item(id), list.children[1]);
      }
    }
    draw();
    const fold = h('button', { class: 'ls-fold', type: 'button', title: '一覧をたたんで図を広くする', onclick: () => { shell.classList.add('side-hidden'); APL.store.set('labSide', 'hide'); } }, 'たたむ');
    const close = h('button', { class: 'ls-close', type: 'button', onclick: () => shell.classList.remove('drawer-open') }, '閉じる');
    const side = h('aside', { class: 'lab-side', id: 'lab-side', 'aria-label': '実験室の一覧' },
      h('div', { class: 'ls-head' }, h('h2', null, '実験室', h('span', { class: 'ls-count' }, order.length)), fold, close),
      h('div', { class: 'ls-tabs', role: 'tablist', 'aria-label': '系で絞り込む' }, tabBtns),
      list,
      h('p', { class: 'ls-legend' }, h('span', { class: 'ls-st none' }), 'まだ', h('span', { class: 'ls-st seen' }), '途中', h('span', { class: 'ls-st done' }), '最後まで'));
    side.addEventListener('click', (e) => { if (e.target.closest('a.ls-a')) shell.classList.remove('drawer-open'); });
    side.refreshStatus = () => APL.$$('.ls-item', list).forEach((it) => { const old = it.querySelector('.ls-st'); if (old) old.replaceWith(stIcon(it.dataset.id)); });
    side.focusActive = () => {
      const on = list.querySelector('.ls-item.on');
      if (on && side.scrollHeight > side.clientHeight) side.scrollTop = Math.max(0, on.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop - side.clientHeight / 3);
    };
    return side;
  }

  /** 実験室の枠：手順の一覧（左）・概要（右の「概要」）・進み具合の記録 */
  function makeFrame(id, meta, stepsHost, side) {
    const f = {
      active: true, id, meta, points: '', owner: null,
      overview() {
        return h('div', { class: 'ov' },
          h('p', { class: 'ov-lead' }, meta.lead),
          f.points ? h('div', { class: 'ov-points' }, h('h3', null, '要点'), h('div', { html: f.points })) : null,
          h('div', { class: 'row' },
            h('a', { class: 'btn small', href: '#/text/' + meta.chu }, '教科書を読む'),
            h('a', { class: 'btn small primary', href: '#/drill?chu=' + meta.chu }, 'この分野の問題を解く')));
      },
      attach(api) { f.owner = api; },
      update(api, i, n) {
        if (api !== f.owner) return;
        drawSteps(api, i, n);
        if (api.complete ? api.complete(i, n) : n > 1 && i === n - 1) markDone();
      },
      sync() { if (f.owner && !f.owner.el.isConnected) { f.owner = null; APL.clear(stepsHost); } },
      markDone,
    };
    function markDone() {
      const d = APL.store.get('labDone', {});
      if (d[id]) return;
      d[id] = APL.today();
      APL.store.set('labDone', d);
      side.refreshStatus();
    }
    function drawSteps(api, i, n) {
      const st = api.stepper;
      let items = null;
      if (api.group) {
        items = [];
        let cur = null;
        for (let k = 0; k < n; k++) {
          const g = api.group(k);
          if (!cur || cur.key !== g.key) { cur = { key: g.key, title: g.title, color: g.color, from: k, to: k }; items.push(cur); } else cur.to = k;
        }
      } else if (api.list !== false) {
        const titles = Array.from({ length: n }, (_, k) => String(st.titleOf(k) || ''));
        const distinct = new Set(titles.filter(Boolean)).size;
        if (n > 1 && n <= 40 && distinct >= Math.max(2, Math.ceil(n * 0.6))) items = titles.map((t, k) => ({ title: t, from: k, to: k }));
      }
      APL.clear(stepsHost);
      if (!items) {
        stepsHost.appendChild(h('div', { class: 'ls-prog' }, h('span', null, 'ステップ ' + (i + 1) + ' / ' + n),
          h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: { width: Math.round(((i + 1) / n) * 100) + '%' } }))));
        return;
      }
      const ol = h('ol', { class: 'ls-steps-ol', 'aria-label': '手順' });
      items.forEach((it, k) => {
        const state = i > it.to ? 'done' : i >= it.from ? 'cur' : 'todo';
        const span = it.to > it.from ? h('small', null, state === 'cur' ? (i - it.from + 1) + ' / ' + (it.to - it.from + 1) : (it.to - it.from + 1) + 'ステップ') : null;
        ol.appendChild(h('li', { class: state },
          h('button', { type: 'button', 'aria-current': state === 'cur' ? 'step' : null, onclick: () => { st.stop(); st.go(it.from, 0); } },
            h('span', { class: 'ls-n' }, state === 'done' ? check() : String(k + 1)),
            h('span', { class: 'ls-stt' }, it.title, span))));
      });
      stepsHost.appendChild(ol);
      const cur = ol.querySelector('li.cur');
      if (cur && side.scrollHeight > side.clientHeight) {
        const top = cur.getBoundingClientRect().top - side.getBoundingClientRect().top + side.scrollTop, sh = side.clientHeight;
        if (top < side.scrollTop + 110 || top > side.scrollTop + sh - 60) side.scrollTop = Math.max(0, top - sh / 2);
      }
    }
    return f;
  }

  async function renderLab(id, query) {
    const meta = APL.LABS[id];
    if (!meta) { main.appendChild(h('p', '実験室が見つかりません。')); return; }
    const chu = APL.CHU[meta.chu];
    setTitle(meta.title);
    main.classList.add('lab-page');
    const shell = h('div', { class: 'lab-shell' + (APL.store.get('labSide', 'show') === 'hide' ? ' side-hidden' : '') });
    const stepsHost = h('div', { class: 'ls-steps' });
    const side = labSide(id, shell, stepsHost);
    const openBtn = h('button', { class: 'btn small ls-open', type: 'button', 'aria-controls': 'lab-side', onclick: () => {
      if (window.matchMedia('(min-width: 1240px)').matches) { shell.classList.remove('side-hidden'); APL.store.set('labSide', 'show'); }
      else { shell.classList.add('drawer-open'); setTimeout(() => { side.focusActive(); const a = side.querySelector('.ls-item.on a'); if (a) a.focus({ preventScroll: true }); }, 30); }
    } }, APL.s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, APL.s('path', { d: 'M4 6h16M4 12h16M4 18h16', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round' })), '実験室の一覧');
    const back = h('div', { class: 'ls-back', onclick: () => shell.classList.remove('drawer-open') });
    const col = h('div', { class: 'lab-main' });
    shell.append(side, back, col);
    main.appendChild(shell);
    shell.addEventListener('keydown', (e) => { if (e.key === 'Escape' && shell.classList.contains('drawer-open')) { shell.classList.remove('drawer-open'); openBtn.focus(); } });

    col.appendChild(h('div', { class: 'lab-top' }, openBtn,
      h('p', { class: 'crumb' }, h('a', { href: '#/' }, '目次'), ' / ', APL.KEI[chu.kei].name, ' / ', h('a', { href: '#/text/' + meta.chu }, meta.chu + ' ' + chu.name))));
    col.appendChild(h('div', { class: 'lab-title' },
      h('h1', { class: 'page-title' }, meta.title),
      h('div', { class: 'acts' },
        h('a', { class: 'btn', href: '#/text/' + meta.chu }, '教科書を読む'),
        h('a', { class: 'btn primary', href: '#/drill?chu=' + meta.chu }, 'この分野の問題を解く'))));
    col.appendChild(h('p', { class: 'lead lab-lead' }, meta.lead));
    const box = h('div', { class: 'lab', tabindex: '-1' }, h('p', { class: 'muted' }, '読み込み中…'));
    col.appendChild(box);
    requestAnimationFrame(() => side.focusActive());

    const seen = APL.store.get('labSeen', {});
    seen[id] = APL.today();
    APL.store.set('labSeen', seen);
    side.refreshStatus();

    try {
      await APL.loadScript(APL.labFile(id));
    } catch (e) {
      APL.clear(box).appendChild(h('p', { class: 'err' }, e.message));
      return;
    }
    const def = APL.labs[id];
    APL.clear(box);
    if (!def) { box.appendChild(h('p', { class: 'err' }, '実験室の定義がありません。')); return; }
    const frame = makeFrame(id, meta, stepsHost, side);
    frame.points = def.points || '';
    APL.labFrame = frame;
    current = def.mount(box, query) || null;
    if (!frame.owner) frame.markDone();
    shell.classList.toggle('has-steps', !!frame.owner);

    if (def.points) {
      col.appendChild(h('section', { class: 'points' },
        h('h2', null, '要点', h('small', null, '朱色の語句は「赤シート」で隠せます')),
        h('div', { html: def.points })));
    }
    const ids = APL.labOrder();
    const k = ids.indexOf(id);
    const prevId = ids[k - 1], nextId = ids[k + 1];
    col.appendChild(h('nav', { class: 'lab-pn', 'aria-label': '前後の実験室' },
      prevId ? h('a', { class: 'prev', href: '#/lab/' + prevId }, h('span', null, '前の実験室'), APL.LABS[prevId].title) : null,
      nextId ? h('a', { class: 'next', href: '#/lab/' + nextId }, h('span', null, '次の実験室'), APL.LABS[nextId].title) : null));
  }

  /* ---------- 検索（Ctrl+K） ---------- */
  const norm = (t) => String(t || '').normalize('NFKC').toLowerCase();
  let palIndex = null, palEl = null;
  function buildIndex() {
    const items = [];
    const add = (type, t, sub, href, extra) => items.push({ type, t, sub: sub || '', href, k: norm(t + ' ' + (sub || '') + ' ' + (extra || '')) });
    [['目次', '出題範囲の全体と実験室', '#/'], ['教科書', '23分野・96の小分類', '#/text'], ['演習', 'オリジナル問題と過去問を分野ごとに', '#/drill'],
      ['過去問', '7回・560問（科目A・旧午前）', '#/exams'], ['見直し', 'ブックマークと間違えた問題', '#/bm'], ['頻出の論点', '過去7回で何度も出た論点', '#/hot'],
      ['記録', '日ごとの結果', '#/log'], ['オフライン・記録・出典', 'ダウンロード・バックアップ・出典', '#/data']].forEach(([t, sub, href]) => add('ページ', t, sub, href));
    APL.labOrder().forEach((x) => { const L = APL.LABS[x]; add('実験室', L.title, L.chu + ' ' + APL.CHU[L.chu].name, '#/lab/' + x, L.lead); });
    Object.keys(APL.CHU).forEach((c) => {
      add('教科書', c + ' ' + APL.CHU[c].name, APL.CHU[c].topics, '#/text/' + c);
      (APL.SHO[c] || []).forEach((name, i) => {
        add('教科書', name, c + ' ' + APL.CHU[c].name, '#/text/' + c + '?s=' + (i + 1));
        if (APL.freq) APL.freq.topicsOf(Number(c), i + 1).forEach((tp) => add('論点', tp.t, c + ' ' + APL.CHU[c].name + '・' + name + '（過去7回で' + tp.n + '問）', '#/text/' + c + '?s=' + (i + 1)));
      });
    });
    (APL.EXAMS || []).forEach((e) => add('過去問', e.era + ' ' + e.season, '科目A（旧午前）80問　' + e.short, '#/exams/' + e.id + '?q=1'));
    return items;
  }
  const TYPE_ORDER = ['実験室', '教科書', '論点', 'ページ', '過去問'];
  function openPalette() {
    if (!palIndex) palIndex = buildIndex();
    if (!palEl) palEl = makePalette();
    palEl.open();
  }
  function makePalette() {
    const input = h('input', { type: 'search', class: 'pal-input', placeholder: '実験室・教科書・ページを検索', 'aria-label': '検索することば', role: 'combobox', 'aria-expanded': 'true', 'aria-controls': 'pal-list', 'aria-autocomplete': 'list', autocomplete: 'off', spellcheck: 'false' });
    const list = h('div', { class: 'pal-list', id: 'pal-list', role: 'listbox', 'aria-label': '検索結果' });
    const count = h('span', { class: 'pal-count', 'aria-live': 'polite' });
    const box = h('div', { class: 'pal', role: 'dialog', 'aria-modal': 'true', 'aria-label': '実験室・教科書を検索' },
      h('div', { class: 'pal-top' },
        APL.s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, APL.s('circle', { cx: 10.5, cy: 10.5, r: 6.5, fill: 'none', stroke: 'currentColor', 'stroke-width': 2 }), APL.s('path', { d: 'M15.5 15.5 L21 21', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round' })),
        input, h('button', { class: 'pal-esc', type: 'button', onclick: () => close() }, '閉じる')),
      list,
      h('div', { class: 'pal-foot' }, count, h('span', { class: 'pal-keys' }, h('kbd', null, '↑'), h('kbd', null, '↓'), ' 選ぶ　', h('kbd', null, 'Enter'), ' 開く　', h('kbd', null, 'Esc'), ' 閉じる')));
    const back = h('div', { class: 'pal-back', hidden: true, onclick: (e) => { if (e.target === back) close(); } }, box);
    document.body.appendChild(back);
    let opts = [], sel = 0, opener = null;
    function search() {
      const q = norm(input.value).trim();
      const terms = q.split(/\s+/).filter(Boolean);
      let hits;
      if (!terms.length) hits = palIndex.filter((x) => x.type === 'ページ' || (x.type === '実験室' && /^#\/lab\/(network|subnet|sql|crypto|cpm|evm|breakeven)$/.test(x.href)));
      else {
        hits = palIndex.filter((x) => terms.every((t) => x.k.indexOf(t) >= 0)).map((x) => {
          const t = norm(x.t);
          return { x, r: t.indexOf(terms[0]) === 0 ? 0 : t.indexOf(terms[0]) > 0 ? 1 : 2 };
        }).sort((a, b) => a.r - b.r || TYPE_ORDER.indexOf(a.x.type) - TYPE_ORDER.indexOf(b.x.type)).map((o) => o.x);
      }
      hits = hits.slice(0, 60);
      APL.clear(list);
      opts = [];
      const groups = {};
      hits.forEach((x) => (groups[x.type] || (groups[x.type] = [])).push(x));
      TYPE_ORDER.forEach((tp) => {
        if (!groups[tp]) return;
        list.appendChild(h('div', { class: 'pal-g', role: 'presentation' }, tp));
        groups[tp].forEach((x) => {
          const k = opts.length;
          const a = h('a', { class: 'pal-o', href: x.href, role: 'option', id: 'pal-o-' + k, 'aria-selected': 'false', onmousemove: () => mark(k, false), onclick: () => close(true) },
            h('span', { class: 'pal-ic t-' + TYPE_ORDER.indexOf(tp) }, tp.slice(0, 1)),
            h('span', { class: 'pal-t' }, h('b', null, x.t), x.sub ? h('small', null, x.sub) : null));
          opts.push(a);
          list.appendChild(a);
        });
      });
      if (!opts.length) list.appendChild(h('p', { class: 'pal-empty' }, '見つかりませんでした。ことばを短くするか、別のことばで探してください。'));
      count.textContent = terms.length ? opts.length + '件' : 'よく使うページと実験室';
      mark(0, true);
    }
    function mark(k, scroll) {
      if (!opts.length) { input.removeAttribute('aria-activedescendant'); return; }
      sel = APL.clamp(k, 0, opts.length - 1);
      opts.forEach((o, j) => o.setAttribute('aria-selected', j === sel ? 'true' : 'false'));
      input.setAttribute('aria-activedescendant', opts[sel].id);
      if (scroll) opts[sel].scrollIntoView({ block: 'nearest' });
    }
    input.addEventListener('input', search);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); mark(sel + 1, true); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); mark(sel - 1, true); }
      else if (e.key === 'Enter') { e.preventDefault(); if (opts[sel]) { const href = opts[sel].getAttribute('href'); close(true); if (href === location.hash) render(); else location.hash = href; } }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') { e.preventDefault(); input.focus(); }
    });
    function close(nav) {
      back.hidden = true;
      document.documentElement.classList.remove('pal-on');
      if (!nav && opener && opener.focus) opener.focus();
    }
    return {
      open() {
        opener = document.activeElement;
        back.hidden = false;
        document.documentElement.classList.add('pal-on');
        input.value = '';
        search();
        input.focus();
      },
    };
  }
  function initSearch() {
    const btn = document.getElementById('search-open');
    if (btn) btn.addEventListener('click', openPalette);
    if (/Mac|iPhone|iPad/.test(navigator.platform || '')) APL.$$('.kbd-mod').forEach((k) => { k.textContent = '⌘'; });
    document.addEventListener('keydown', (e) => {
      const tag = e.target && e.target.tagName;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); openPalette(); }
      else if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/INPUT|SELECT|TEXTAREA/.test(tag) && !(e.target && e.target.isContentEditable)) { e.preventDefault(); openPalette(); }
    });
  }

  /* ---------- データと出典 ---------- */
  function renderData() {
    main.appendChild(h('h1', { class: 'page-title' }, 'オフライン・記録・出典'));
    if (APL.offline) main.appendChild(APL.offline.section());
    const sec1 = h('section', { class: 'sec' },
      h('h2', null, '記録のバックアップ'),
      h('p', { class: 'prose' }, '回答の記録は、このブラウザの中（localStorage）だけに保存されます。別の端末やブラウザとは共有されません。ブラウザのデータを消すと記録も消えるため、ときどき書き出して保存してください。'));
    const msg = h('p', { class: 'note', 'aria-live': 'polite' });
    const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files[0];
      if (!f) return;
      try {
        const text = await f.text();
        const n = APL.db.importJSON(text);
        msg.textContent = '読み込みました（回答 ' + n + ' 件）。';
      } catch (e) {
        msg.textContent = '読み込めませんでした：' + e.message;
      }
      file.value = '';
    });
    sec1.appendChild(h('div', { class: 'row' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => {
        const blob = new Blob([APL.db.exportJSON()], { type: 'application/json' });
        const a = h('a', { href: URL.createObjectURL(blob), download: 'ap-lab-' + APL.today() + '.json' });
        document.body.appendChild(a); a.click(); a.remove();
        msg.textContent = '書き出しました。';
      } }, '記録を書き出す（JSON）'),
      h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, '書き出したファイルを読み込む'),
      h('button', { class: 'btn quiet', type: 'button', onclick: () => {
        if (window.confirm('このブラウザに保存された回答の記録をすべて消します。元に戻せません。よろしいですか？')) {
          APL.db.reset();
          msg.textContent = '記録を消しました。';
        }
      } }, '記録をすべて消す'),
      file));
    sec1.appendChild(msg);
    main.appendChild(sec1);

    main.appendChild(h('section', { class: 'sec prose' },
      h('h2', null, '過去問題の出典'),
      h('p', { html: '過去問題は、独立行政法人情報処理推進機構（IPA）が公表している問題冊子と解答例を利用しています。各問題には「出典：令和7年度 秋期 応用情報技術者試験 午前 問1」の形式で出典を表示しています。問題は公表されたPDFを印刷と同じ方法で画像にし、問題ごとに切り出したものです。余白の除去・縮小・濃淡の調整だけを行い、内容は改変していません。解説と各問の分野（中分類）の分類は本サイトが独自に作成したもので、IPAによるものではありません。' }),
      h('p', null, h('a', { href: 'https://www.ipa.go.jp/shiken/mondai-kaiotu/index.html', target: '_blank', rel: 'noopener' }, 'IPA 過去問題'), '　',
        h('a', { href: 'https://www.ipa.go.jp/shiken/faq.html', target: '_blank', rel: 'noopener' }, 'IPA 試験に関するよくある質問（過去問題の使用）'))));

    main.appendChild(h('section', { class: 'sec prose' },
      h('h2', null, 'このサイトの表記について'),
      h('ul', null,
        h('li', null, 'IPアドレスは説明用に予約された番号（RFC 5737：192.0.2.0/24・198.51.100.0/24・203.0.113.0/24）と、プライベートアドレス（RFC 1918）を使っています。'),
        h('li', null, 'MACアドレスは説明用に予約された 00:00:5e:00:53:00〜ff（RFC 7042）を使っています。'),
        h('li', null, 'ドメイン名 example.com は説明用に予約された名前です（RFC 2606）。'),
        h('li', null, 'オリジナル問題は本サイトが作成したもので、実際の試験問題ではありません。'))));
  }

  /* ---------- 赤シート ---------- */
  function initRedSheet() {
    const box = document.getElementById('redsheet');
    const on = APL.store.get('redsheet', false);
    box.checked = !!on;
    document.body.classList.toggle('redsheet', !!on);
    box.addEventListener('change', () => {
      document.body.classList.toggle('redsheet', box.checked);
      APL.store.set('redsheet', box.checked);
      APL.$$('.key.show').forEach((k) => k.classList.remove('show'));
    });
    document.addEventListener('click', (e) => {
      const k = e.target.closest && e.target.closest('.key');
      if (k && document.body.classList.contains('redsheet')) k.classList.toggle('show');
    });
  }

  window.addEventListener('hashchange', render);
  /* 今のページと同じリンク（例：見直しから始めた演習の「見直し」）でも表示し直す */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); render(); }
  });
  initRedSheet();
  initSearch();
  render();
  if (APL.offline) setTimeout(() => APL.offline.autoCheck(), 1500);
})();
