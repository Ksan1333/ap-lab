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

  /* ---------- 目次（ホーム） ---------- */
  function heroArt() {
    const s = APL.s, D = APL.dev;
    const svg = s('svg', { viewBox: '0 0 640 190', role: 'img', 'aria-label': 'ノートPCからWi-Fiルータ、インターネットのルータを経てWebサーバへ届くパケットの図' });
    const pts = [[70, 80], [200, 92], [330, 92], [450, 92], [575, 80]];
    svg.appendChild(s('path', { class: 'link wifi', d: `M${pts[0][0] + 50} ${pts[0][1] + 6} L${pts[1][0] - 42} ${pts[1][1]}` }));
    svg.appendChild(s('path', { class: 'link', d: `M${pts[1][0] + 40} ${pts[1][1]} L${pts[2][0] - 52} ${pts[2][1]}` }));
    svg.appendChild(s('path', { class: 'link', d: `M${pts[2][0] + 52} ${pts[2][1]} L${pts[3][0] - 52} ${pts[3][1]}` }));
    svg.appendChild(s('path', { class: 'link', d: `M${pts[3][0] + 52} ${pts[3][1]} L${pts[4][0] - 28} ${pts[4][1]}` }));
    svg.appendChild(D.laptop(pts[0][0], pts[0][1], { name: 'ノートPC', sub: '192.168.1.10' }));
    svg.appendChild(D.wifiRouter(pts[1][0], pts[1][1], { name: '自宅ルータ', sub: '203.0.113.10' }));
    svg.appendChild(D.router(pts[2][0], pts[2][1], { name: 'ISPルータ' }));
    svg.appendChild(D.router(pts[3][0], pts[3][1], { name: '中継ルータ' }));
    svg.appendChild(D.rackServer(pts[4][0], pts[4][1] - 4, { name: 'example.com', sub: '192.0.2.80', units: 4 }));
    const p = D.packet('SYN', APL.C[4]);
    p.setAttribute('transform', 'translate(390,70)');
    svg.appendChild(p);
    return svg;
  }

  function renderHome() {
    const st = APL.db.statsByChu();
    const td = APL.db.daySummary(APL.today());
    const seen = APL.store.get('labSeen', {});
    const L = APL.LABS.network;

    const hero = h('section', { class: 'hero' },
      h('div', null,
        h('h1', { class: 'page-title' }, '応用情報 実験室'),
        h('p', { class: 'lead' }, '応用情報技術者試験の出題範囲（23分野・96の小分類）を、教科書で読み、実験室で動かして確かめる学習サイトです。演習と過去問の結果は日ごとに記録されます。'),
        h('div', { class: 'row' },
          h('a', { class: 'btn primary', href: '#/text' }, '教科書を読む'),
          h('a', { class: 'btn', href: '#/lab/network' }, L.title),
          h('a', { class: 'btn', href: '#/drill' }, '演習する'),
          h('a', { class: 'btn', href: '#/exams' }, '過去問を解く'),
          h('a', { class: 'btn', href: '#/hot' }, '頻出の論点')),
        h('p', { class: 'small' }, h('a', { href: '#/data' }, 'Wi-Fiでダウンロードしておき、外ではデータ通信なしで使う')),
        h('p', { class: 'today-line' },
          '今日の記録：',
          td.n ? [h('b', null, td.n + '問'), '　正答率 ', h('b', null, APL.pct(td.ok, td.n)), '　', h('a', { href: '#/log' }, '今日の結果')]
            : ['まだ解いていません。', h('a', { href: '#/drill' }, '演習'), 'か', h('a', { href: '#/exams' }, '過去問'), 'から始められます。'])),
      h('div', { class: 'hero-art', 'aria-hidden': 'false' }, heroArt()));
    main.appendChild(hero);

    main.appendChild(h('p', { class: 'note', style: { marginTop: '14px' } },
      '2026年度から試験はCBT方式です（科目A＝旧午前：多肢選択80問・150分、科目B＝旧午後：記述式・150分）。出題範囲・出題形式・問題数・試験時間は変わりません。なお、IPAは現行の試験制度を2026年度で終了し、2027年度から新しい制度に移る予定としています。'));

    function chuItem(n) {
      const c = APL.CHU[n];
      const s = st[n] || { ok: 0, n: 0 };
      const rate = s.n ? s.ok / s.n : 0;
      return h('div', { class: 'toc-item' },
        h('div', { class: 'toc-head' },
          h('span', { class: 'toc-no' }, n),
          h('span', { class: 'toc-name' }, c.name),
          h('span', { class: 'toc-leader', 'aria-hidden': 'true' }),
          h('span', { class: 'toc-stat' },
            s.n ? [h('span', { class: 'meter', 'aria-hidden': 'true' }, h('i', { style: { width: Math.round(rate * 100) + '%' } })), APL.pct(s.ok, s.n) + '（' + s.n + '問）'] : '未回答')),
        h('div', { class: 'toc-labs' },
          h('a', { href: '#/text/' + n, class: 'toc-text' }, '教科書'),
          c.labs.map((id) => h('a', { href: '#/lab/' + id, class: seen[id] ? 'seen' : null }, APL.LABS[id].title)),
          h('a', { href: '#/drill?chu=' + n, class: 'muted' }, '問題')));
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
      h('div', null, keiBlock('M'), keiBlock('S'))));
  }

  /* ---------- 実験室ページ ---------- */
  /** 「実験室を選ぶ」：全部の実験室を系・分野ごとに並べ、名前や説明で絞り込む */
  function labPicker(id) {
    const ico = APL.s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
      APL.s('path', { d: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linejoin': 'round' }));
    const q = h('input', { type: 'search', placeholder: '実験室を探す（例：DNS、ソート、EVM）', 'aria-label': '実験室を探す' });
    const list = h('div');
    function draw() {
      const t = q.value.trim().toLowerCase();
      APL.clear(list);
      let n = 0;
      ['T', 'M', 'S'].forEach((kei) => {
        const rows = [];
        Object.keys(APL.CHU).forEach((c) => {
          const ch = APL.CHU[c];
          if (ch.kei !== kei) return;
          const labs = ch.labs.filter((x) => !t || (APL.LABS[x].title + ' ' + APL.LABS[x].lead + ' ' + ch.name).toLowerCase().indexOf(t) >= 0);
          if (!labs.length) return;
          n += labs.length;
          rows.push(h('div', { class: 'chu-row' }, h('span', null, c + ' ' + ch.name),
            h('div', null, labs.map((x) => h('a', { href: '#/lab/' + x, class: x === id ? 'on' : null, 'aria-current': x === id ? 'page' : null }, APL.LABS[x].title)))));
        });
        if (rows.length) { list.appendChild(h('div', { class: 'kei-h' }, APL.KEI[kei].name)); rows.forEach((r) => list.appendChild(r)); }
      });
      if (!n) list.appendChild(h('p', { class: 'empty' }, '見つかりませんでした。別のことばで探してください。'));
    }
    q.addEventListener('input', draw);
    draw();
    const closeBtn = h('button', { class: 'btn small quiet lab-pop-close', type: 'button', onclick: () => { det.open = false; det.querySelector('summary').focus(); } }, '閉じる');
    const det = h('details', { class: 'lab-pick' },
      h('summary', { title: '全部の実験室から選ぶ' }, ico, '実験室を選ぶ', h('span', { class: 'muted', style: { fontWeight: 400 } }, Object.keys(APL.LABS).length + '種類')),
      h('div', { class: 'lab-pop' }, h('div', { class: 'lab-pop-top' }, q, closeBtn), list));
    det.addEventListener('toggle', () => { if (det.open && window.matchMedia('(hover: hover)').matches) setTimeout(() => q.focus(), 0); });
    det.addEventListener('keydown', (e) => { if (e.key === 'Escape' && det.open) { det.open = false; det.querySelector('summary').focus(); } });
    return det;
  }

  async function renderLab(id, query) {
    const meta = APL.LABS[id];
    if (!meta) { main.appendChild(h('p', '実験室が見つかりません。')); return; }
    const chu = APL.CHU[meta.chu];
    setTitle(meta.title);
    main.classList.add('lab-page');
    main.appendChild(h('div', { class: 'labbar' },
      labPicker(id),
      h('p', { class: 'crumb' }, h('a', { href: '#/' }, '目次'), '　/　', APL.KEI[chu.kei].name, '　/　', h('a', { href: '#/text/' + meta.chu }, meta.chu + ' ' + chu.name)),
      chu.labs.length > 1 ? h('div', { class: 'lab-sibs', role: 'navigation', 'aria-label': 'この分野の実験室' },
        chu.labs.map((x) => h('a', { class: 'lab-sib' + (x === id ? ' on' : ''), href: '#/lab/' + x, 'aria-current': x === id ? 'page' : null }, APL.LABS[x].title))) : null));
    main.appendChild(h('div', { class: 'lab-title' },
      h('h1', { class: 'page-title' }, meta.title),
      h('div', { class: 'acts' },
        h('a', { class: 'btn', href: '#/text/' + meta.chu }, '教科書を読む'),
        h('a', { class: 'btn primary', href: '#/drill?chu=' + meta.chu }, 'この分野の問題を解く'))));
    main.appendChild(h('p', { class: 'lead' }, meta.lead));
    const box = h('div', { class: 'lab', tabindex: '-1' }, h('p', { class: 'muted' }, '読み込み中…'));
    main.appendChild(box);
    try {
      await APL.loadScript(APL.labFile(id));
    } catch (e) {
      APL.clear(box).appendChild(h('p', { class: 'err' }, e.message));
      return;
    }
    const def = APL.labs[id];
    APL.clear(box);
    if (!def) { box.appendChild(h('p', { class: 'err' }, '実験室の定義がありません。')); return; }
    current = def.mount(box, query) || null;

    if (def.points) {
      main.appendChild(h('section', { class: 'points' },
        h('h2', null, '要点', h('small', null, '朱色の語句は「赤シート」で隠せます')),
        h('div', { html: def.points })));
    }
    const ids = Object.keys(APL.LABS);
    const k = ids.indexOf(id);
    const prevId = ids[k - 1], nextId = ids[k + 1];
    main.appendChild(h('nav', { class: 'lab-pn', 'aria-label': '前後の実験室' },
      prevId ? h('a', { class: 'prev', href: '#/lab/' + prevId }, h('span', null, '前の実験室'), APL.LABS[prevId].title) : null,
      nextId ? h('a', { class: 'next', href: '#/lab/' + nextId }, h('span', null, '次の実験室'), APL.LABS[nextId].title) : null));

    const seen = APL.store.get('labSeen', {});
    seen[id] = APL.today();
    APL.store.set('labSeen', seen);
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
  /* 「実験室を選ぶ」の外を押したら閉じる */
  document.addEventListener('click', (e) => {
    document.querySelectorAll('details.lab-pick[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
  });
  /* 今のページと同じリンク（例：見直しから始めた演習の「見直し」）でも表示し直す */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href^="#/"]');
    if (a && a.getAttribute('href') === location.hash) { e.preventDefault(); render(); }
  });
  initRedSheet();
  render();
  if (APL.offline) setTimeout(() => APL.offline.autoCheck(), 1500);
})();
