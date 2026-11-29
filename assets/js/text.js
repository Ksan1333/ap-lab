/* 教科書ページ（#/text、#/text/<中分類>）と軽量マークアップの描画 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;
  APL.TEXT = APL.TEXT || {};
  APL.pages = APL.pages || {};

  /* ---------- 軽量マークアップ ----------
     ## 見出し / ### 小見出し / - 箇条書き / 1. 番号付き / | 表 | / => A → B（流れ図）
     > ポイント / ! 式 / **重要語句**（赤シート対象） / `コード` / [文字](#/lab/xxx) */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function inline(s) {
    let t = esc(s);
    t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
    t = t.replace(/\*\*([^*]+)\*\*/g, '<b class="key">$1</b>');
    t = t.replace(/\[([^\]]+)\]\((#\/[^)\s]+|https:\/\/[^)\s]+)\)/g, (m, a, u) =>
      '<a href="' + u + '"' + (u[0] === 'h' ? ' target="_blank" rel="noopener"' : '') + '>' + a + '</a>');
    return t;
  }
  APL.md = function (src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    const out = [];
    let para = [], list = null, table = null;
    const flushPara = () => { if (para.length) { out.push('<p>' + inline(para.join('')) + '</p>'); para = []; } };
    const flushList = () => {
      if (!list) return;
      out.push('<' + list.tag + '>' + list.items.map((x) => '<li>' + inline(x) + '</li>').join('') + '</' + list.tag + '>');
      list = null;
    };
    const flushTable = () => {
      if (!table) return;
      const rows = table.rows;
      let head = null;
      if (rows.length > 1 && /^:?-{2,}/.test(rows[1][0])) { head = rows[0]; rows.splice(0, 2); }
      let html = '<div class="tbl-wrap"><table class="tbl tx-tbl">';
      if (head) html += '<thead><tr>' + head.map((c) => '<th>' + inline(c) + '</th>').join('') + '</tr></thead>';
      html += '<tbody>' + rows.map((r) => '<tr>' + r.map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
      out.push(html);
      table = null;
    };
    const flushAll = () => { flushPara(); flushList(); flushTable(); };
    lines.forEach((raw) => {
      const line = raw.trim();
      let m;
      if (!line) { flushAll(); return; }
      if ((m = /^(#{2,3})\s+(.*)$/.exec(line))) { flushAll(); out.push(m[1].length === 2 ? '<h3>' + inline(m[2]) + '</h3>' : '<h4>' + inline(m[2]) + '</h4>'); return; }
      if (line[0] === '|') {
        flushPara(); flushList();
        const cells = line.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
        (table || (table = { rows: [] })).rows.push(cells);
        return;
      }
      flushTable();
      if ((m = /^-\s+(.*)$/.exec(line))) { flushPara(); if (!list || list.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; } list.items.push(m[1]); return; }
      if ((m = /^\d+[.)]\s+(.*)$/.exec(line))) { flushPara(); if (!list || list.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; } list.items.push(m[1]); return; }
      flushList();
      if ((m = /^=>\s*(.*)$/.exec(line))) {
        flushPara();
        out.push('<div class="tx-flow">' + m[1].split(/\s*→\s*/).map((x) => '<span class="node">' + inline(x) + '</span>').join('<span class="arr" aria-hidden="true">→</span>') + '</div>');
        return;
      }
      if ((m = /^>\s*(.*)$/.exec(line))) { flushPara(); out.push('<p class="tx-tip">' + inline(m[1]) + '</p>'); return; }
      if ((m = /^!\s*(.*)$/.exec(line))) { flushPara(); out.push('<p class="tx-formula">' + inline(m[1]) + '</p>'); return; }
      para.push(line);
    });
    flushAll();
    return out.join('');
  };

  /* 教科書データの登録：APL.text(中分類, { lead, s: { 小分類番号: '本文' } }) */
  APL.text = function (n, def) { APL.TEXT[n] = def; };

  /* ---------- 頻出度の表示 ---------- */
  function freqBadge(n) {
    const st = APL.freq.stars(n);
    return h('span', { class: 'freq' + (n >= 14 ? ' hot' : ''), title: '過去7回（560問）のうち、この小分類から出た問題の数' },
      st ? h('b', { 'aria-hidden': 'true' }, st) : null,
      n ? '過去7回で' + n + '問' : '過去7回で出題なし');
  }
  APL.freqBadge = freqBadge;

  function pastList(c, s) {
    const f = APL.freq.sec(c, s);
    if (!f.n) return null;
    const topics = APL.freq.topicsOf(c, s);
    const det = h('details', { class: 'tx-past' },
      h('summary', null, 'この小分類の過去問（' + f.n + '問）とよく出る論点'),
      h('div', { class: 'chips', style: { margin: '8px 0' } }, topics.slice(0, 16).map((t) =>
        h('span', { class: 'chip' + (t.n >= 3 ? ' on' : '') }, t.t + '　' + t.n + '問'))),
      h('ul', { class: 'tx-past-list' }, f.list.map((x) => h('li', null,
        h('a', { href: '#/exams/' + x.eid + '?q=' + x.q }, APL.freq.examShort(x.eid) + ' 問' + x.q),
        '　' + x.t))),
      h('p', { class: 'row', style: { marginTop: '8px' } },
        h('a', { class: 'btn small primary', href: '#/drill?sec=' + c + '-' + s }, 'この小分類の過去問を解く（' + f.n + '問）')));
    return det;
  }

  /* ---------- 教科書の目次（#/text） ---------- */
  function textIndex(main) {
    main.appendChild(h('h1', { class: 'page-title' }, '教科書'));
    main.appendChild(h('p', { class: 'lead' }, '応用情報技術者試験のシラバス（Ver.7.2）の23分野・96の小分類をすべて説明しています。★は過去7回（R4秋〜R7秋・560問）での出題数の目安です（★★★：1回あたり2問以上、★★：1問以上、★：それ未満）。'));
    main.appendChild(h('p', { class: 'row' }, h('a', { class: 'btn', href: '#/hot' }, '頻出の論点を見る'), h('a', { class: 'btn quiet', href: '#/bm' }, 'ブックマークを見直す')));
    APL.SYL.forEach((sec) => {
      const box = h('section', { class: 'sec' }, h('h2', null, APL.KEI[sec.kei].name, ' ', h('small', { class: 'muted' }, APL.KEI[sec.kei].range)));
      sec.dai.forEach((d) => d.chu.forEach((c) => {
        const total = APL.freq.chu(c);
        box.appendChild(h('div', { class: 'tx-idx' },
          h('h3', null, h('a', { href: '#/text/' + c }, c + ' ' + APL.CHU[c].name), h('span', { class: 'muted small' }, '　過去問 ' + total + '問')),
          h('ol', { class: 'tx-idx-list' }, APL.SHO[c].map((name, i) => {
            const n = APL.freq.sec(c, i + 1).n;
            return h('li', null, h('a', { href: '#/text/' + c + '?s=' + (i + 1) }, name), ' ', freqBadge(n));
          }))));
      }));
      main.appendChild(box);
    });
  }

  /* ---------- 中分類ページ（#/text/<n>） ---------- */
  APL.pages.text = function (main, nRaw, query) {
    const n = Number(nRaw);
    if (!APL.CHU[n]) { textIndex(main); return; }
    const c = APL.CHU[n];
    document.title = n + ' ' + c.name + '（教科書）｜応用情報 実験室';
    main.appendChild(h('p', { class: 'crumb' },
      h('a', { href: '#/' }, '目次'), '　/　', h('a', { href: '#/text' }, '教科書'), '　/　', APL.KEI[c.kei].name));
    main.appendChild(h('h1', { class: 'page-title' }, n + ' ' + c.name));
    const box = h('div', null, h('p', { class: 'muted' }, '読み込み中…'));
    main.appendChild(box);
    APL.loadScript(APL.textFile(n)).then(draw, () => {
      APL.clear(box).appendChild(h('p', { class: 'err' }, 'この分野の教科書を読み込めませんでした。'));
    });

    function draw() {
      const T = APL.TEXT[n] || { s: {} };
      APL.clear(box);
      if (T.lead) box.appendChild(h('p', { class: 'lead' }, T.lead));
      box.appendChild(h('p', { class: 'note' },
        '過去問 ' + APL.freq.chu(n) + '問（7回）　実験室：',
        c.labs.map((id, i) => [i ? '、' : '', h('a', { href: '#/lab/' + id }, APL.LABS[id].title)])));
      box.appendChild(h('nav', { class: 'tx-toc', 'aria-label': 'この分野の目次' },
        h('ol', null, APL.SHO[n].map((name, i) => h('li', null,
          h('a', { href: '#/text/' + n + '?s=' + (i + 1), onclick: (e) => { e.preventDefault(); jump(i + 1); } }, name), ' ',
          freqBadge(APL.freq.sec(n, i + 1).n))))));
      APL.SHO[n].forEach((name, i) => {
        const s = i + 1;
        const key = 't:' + n + '-' + s;
        const sec = h('section', { class: 'tx-sec', id: 'tx-' + s },
          h('div', { class: 'tx-head' },
            h('h2', null, h('span', { class: 'tx-no' }, s), name),
            freqBadge(APL.freq.sec(n, s).n),
            APL.bmButton(key)),
          h('div', { class: 'tx-body', html: APL.md((T.s || {})[s] || '（準備中）') }),
          pastList(n, s));
        box.appendChild(sec);
      });
      const prev = n > 1 ? n - 1 : null, next = n < 23 ? n + 1 : null;
      box.appendChild(h('div', { class: 'next-links' },
        h('a', { class: 'btn primary', href: '#/drill?chu=' + n }, n + ' ' + c.name + ' の問題を解く'),
        prev ? h('a', { class: 'btn', href: '#/text/' + prev }, '← ' + prev + ' ' + APL.CHU[prev].name) : null,
        next ? h('a', { class: 'btn', href: '#/text/' + next }, next + ' ' + APL.CHU[next].name + ' →') : null));
      const s0 = Number(query.s);
      if (s0) jump(s0, true);
    }
    function jump(s, instant) {
      const el = document.getElementById('tx-' + s);
      if (!el) return;
      history.replaceState(null, '', '#/text/' + n + '?s=' + s);
      el.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'start' });
    }
  };
})();
