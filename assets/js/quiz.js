/* 演習・過去問・記録 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;
  const KANA = ['ア', 'イ', 'ウ', 'エ'];
  APL.pages = APL.pages || {};

  /* =========================================================
     記録（localStorage）
     attempt: {t, src:'d'|'x', id, chu, kei, ok:0|1, pick, sec}
     session: {t, end, exam, mode:'sheet', ans, ok, n, score}
     ========================================================= */
  function blank() { return { v: 1, attempts: [], sessions: [], tags: {} }; }
  let cache = null;
  function examChu(id) {
    const m = /^(\w+)-(\d+)$/.exec(id || '');
    if (!m || !APL.EXAM_CHU || !APL.EXAM_CHU[m[1]]) return 0;
    return APL.EXAM_CHU[m[1]][Number(m[2]) - 1] || 0;
  }
  APL.db = {
    load() {
      if (!cache) {
        cache = APL.store.get('db', null);
        if (!cache || !Array.isArray(cache.attempts)) cache = blank();
        cache.sessions = cache.sessions || [];
        cache.tags = cache.tags || {};
      }
      return cache;
    },
    save() {
      if (!APL.store.set('db', this.load())) window.alert('記録を保存できませんでした（ブラウザの保存領域がいっぱいか、保存が無効になっています）。');
    },
    addAttempt(a) { this.load().attempts.push(a); this.save(); },
    addAttempts(list) { const d = this.load(); list.forEach((a) => d.attempts.push(a)); this.save(); },
    addSession(s) { this.load().sessions.push(s); this.save(); },
    setTag(id, chu) { const d = this.load(); if (chu) d.tags[id] = chu; else delete d.tags[id]; this.save(); },
    chuOf(a) {
      if (a.chu) return a.chu;
      if (a.src === 'x') return this.load().tags[a.id] || examChu(a.id) || 0;
      return 0;
    },
    keiOf(a) {
      if (a.kei) return a.kei;
      const c = this.chuOf(a);
      return c ? APL.CHU[c].kei : '';
    },
    lastResult(id) {
      const at = this.load().attempts;
      for (let i = at.length - 1; i >= 0; i--) if (at[i].id === id) return at[i];
      return null;
    },
    statsByChu() {
      const out = {};
      this.load().attempts.forEach((a) => {
        const c = this.chuOf(a);
        if (!c) return;
        const s = out[c] || (out[c] = { n: 0, ok: 0 });
        s.n++; s.ok += a.ok ? 1 : 0;
      });
      return out;
    },
    daySummary(day) {
      const d = this.load();
      const list = d.attempts.filter((a) => APL.dateKey(a.t) === day);
      const byChu = {}, byKei = { T: { n: 0, ok: 0 }, M: { n: 0, ok: 0 }, S: { n: 0, ok: 0 } };
      let ok = 0, sec = 0;
      list.forEach((a) => {
        ok += a.ok ? 1 : 0;
        sec += Math.min(a.sec || 0, 600);
        const c = this.chuOf(a);
        const k = this.keiOf(a);
        const key = c || 0;
        const s = byChu[key] || (byChu[key] = { n: 0, ok: 0 });
        s.n++; s.ok += a.ok ? 1 : 0;
        if (byKei[k]) { byKei[k].n++; byKei[k].ok += a.ok ? 1 : 0; }
      });
      return {
        day, n: list.length, ok, sec, byChu, byKei,
        wrong: list.filter((a) => !a.ok),
        list,
        sessions: d.sessions.filter((s) => APL.dateKey(s.end || s.t) === day),
      };
    },
    dayList() {
      const m = {};
      this.load().attempts.forEach((a) => {
        const k = APL.dateKey(a.t);
        const s = m[k] || (m[k] = { day: k, n: 0, ok: 0 });
        s.n++; s.ok += a.ok ? 1 : 0;
      });
      return Object.values(m).sort((a, b) => (a.day < b.day ? 1 : -1));
    },
    exportJSON() {
      return JSON.stringify({ app: 'ap-lab', version: 1, exported: new Date().toISOString(), db: this.load(), labSeen: APL.store.get('labSeen', {}) });
    },
    importJSON(text) {
      const o = JSON.parse(text);
      const src = o.db || o;
      if (!src || !Array.isArray(src.attempts)) throw new Error('このサイトの記録ファイルではありません');
      const d = this.load();
      const seen = new Set(d.attempts.map((a) => a.t + '|' + a.id));
      src.attempts.forEach((a) => { if (a && a.t && a.id && !seen.has(a.t + '|' + a.id)) { d.attempts.push(a); seen.add(a.t + '|' + a.id); } });
      d.attempts.sort((a, b) => a.t - b.t);
      const ss = new Set(d.sessions.map((s) => s.t + '|' + s.exam));
      (src.sessions || []).forEach((s) => { if (s && !ss.has(s.t + '|' + s.exam)) d.sessions.push(s); });
      Object.assign(d.tags, src.tags || {});
      this.save();
      if (o.labSeen) APL.store.set('labSeen', Object.assign(APL.store.get('labSeen', {}), o.labSeen));
      return d.attempts.length;
    },
    reset() { cache = blank(); this.save(); APL.store.remove('labSeen'); },
  };

  /* 選択肢の並びの偏りをなくす（数値や短い記号の選択肢は並び順を保つ） */
  (function shuffleChoices() {
    const keep = (c) => c.every((x) => /^[−\-]?[\d,.]/.test(x) || x.length <= 3);
    const hash = (s) => { let h2 = 2166136261; for (let i = 0; i < s.length; i++) { h2 ^= s.charCodeAt(i); h2 = Math.imul(h2, 16777619); } return h2 >>> 0; };
    (APL.Q || []).forEach((q) => {
      q.pos = [0, 1, 2, 3];
      if (keep(q.c)) return;
      let seed = hash(q.id);
      const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const idx = [0, 1, 2, 3];
      for (let i = 3; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      q.c = idx.map((k) => q.c[k]);
      q.a = idx.indexOf(q.a);
      q.pos = [0, 1, 2, 3].map((k) => idx.indexOf(k));
    });
  })();

  /* 共通：時間計測 */
  function stopwatch() { const t0 = Date.now(); return () => Math.round((Date.now() - t0) / 1000); }

  /* =========================================================
     演習（オリジナル問題）
     ========================================================= */
  function questionsFor(chus) {
    const set = new Set(chus.map(Number));
    return (APL.Q || []).filter((q) => set.has(q.chu));
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  APL.pages.drill = function (main, query) {
    if (query.chu) {
      const chus = query.chu.split(',').map(Number).filter((n) => APL.CHU[n]);
      const qs = shuffle(questionsFor(chus));
      return runDrill(main, qs, { title: chus.map((c) => c + ' ' + APL.chuName(c)).join('、') });
    }
    return drillSetup(main);
  };

  function drillSetup(main) {
    const counts = {};
    (APL.Q || []).forEach((q) => { counts[q.chu] = (counts[q.chu] || 0) + 1; });
    const stats = APL.db.statsByChu();
    main.appendChild(h('h1', { class: 'page-title' }, '演習'));
    main.appendChild(h('p', { class: 'lead' }, '本サイトのオリジナル問題（全' + (APL.Q || []).length + '問）を分野を選んで解きます。解答するとすぐに解説と、関係する実験室へのリンクが出ます。IPAの過去問は「過去問」から解けます。'));

    const boxes = [];
    const fs = h('fieldset', null, h('legend', null, '分野'));
    APL.SYL.forEach((sec) => {
      const grp = h('div', { style: { marginBottom: '8px' } }, h('div', { class: 'small muted', style: { fontWeight: 700 } }, APL.KEI[sec.kei].name));
      const row = h('div', { class: 'filters' });
      sec.dai.forEach((d) => d.chu.forEach((n) => {
        const cb = h('input', { type: 'checkbox', value: n, checked: true });
        boxes.push(cb);
        const s = stats[n];
        row.appendChild(h('label', { class: 'check' }, cb, n + ' ' + APL.CHU[n].name, h('span', { class: 'muted small' }, '（' + (counts[n] || 0) + '問' + (s ? '・正答率' + APL.pct(s.ok, s.n) : '') + '）')));
      }));
      grp.appendChild(row);
      fs.appendChild(grp);
    });
    const selAll = (v, kei) => boxes.forEach((b) => { if (!kei || APL.CHU[b.value].kei === kei) b.checked = v; else if (kei) b.checked = false; });
    fs.appendChild(h('div', { class: 'row', style: { marginTop: '6px' } },
      h('button', { class: 'btn small', type: 'button', onclick: () => selAll(true) }, 'すべて'),
      h('button', { class: 'btn small', type: 'button', onclick: () => selAll(true, 'T') }, 'テクノロジ系だけ'),
      h('button', { class: 'btn small', type: 'button', onclick: () => selAll(true, 'M') }, 'マネジメント系だけ'),
      h('button', { class: 'btn small', type: 'button', onclick: () => selAll(true, 'S') }, 'ストラテジ系だけ'),
      h('button', { class: 'btn small quiet', type: 'button', onclick: () => selAll(false) }, '全部外す')));
    main.appendChild(fs);

    const segN = APL.segmented({ label: '出題数', value: '10', items: [{ value: '10', label: '10問' }, { value: '20', label: '20問' }, { value: 'all', label: '全問' }] });
    const segT = APL.segmented({ label: '対象', value: 'all', items: [{ value: 'all', label: 'すべて' }, { value: 'new', label: '未回答だけ' }, { value: 'miss', label: '前回まちがえた問題' }] });
    const segO = APL.segmented({ label: '順番', value: 'rand', items: [{ value: 'rand', label: 'ランダム' }, { value: 'seq', label: '分野順' }] });
    const msg = h('p', { class: 'err', 'aria-live': 'polite' });
    main.appendChild(h('div', { class: 'stack' },
      h('div', { class: 'row' }, h('span', { class: 'small muted', style: { width: '4em' } }, '出題数'), segN),
      h('div', { class: 'row' }, h('span', { class: 'small muted', style: { width: '4em' } }, '対象'), segT),
      h('div', { class: 'row' }, h('span', { class: 'small muted', style: { width: '4em' } }, '順番'), segO),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: start }, '始める')),
      msg));

    function start() {
      const chus = boxes.filter((b) => b.checked).map((b) => Number(b.value));
      let qs = questionsFor(chus);
      const t = segT.value();
      if (t === 'new') qs = qs.filter((q) => !APL.db.lastResult(q.id));
      if (t === 'miss') qs = qs.filter((q) => { const r = APL.db.lastResult(q.id); return r && !r.ok; });
      if (!qs.length) { msg.textContent = '条件に合う問題がありません。分野か対象を変えてください。'; return; }
      if (segO.value() === 'rand') shuffle(qs); else qs.sort((a, b) => a.chu - b.chu || (a.id < b.id ? -1 : 1));
      const n = segN.value();
      if (n !== 'all') qs = qs.slice(0, Number(n));
      APL.clear(main);
      runDrill(main, qs, { title: chus.length === 23 ? '全分野' : chus.length + '分野' });
    }
  }

  function runDrill(main, qs, opt) {
    let i = 0;
    const results = [];
    const head = h('div', { class: 'row' }, h('h1', { class: 'page-title', style: { margin: 0 } }, '演習'), h('span', { class: 'muted' }, opt.title));
    const bar = h('div', { class: 'progress', 'aria-hidden': 'true' }, h('i'));
    const body = h('div', { class: 'q' });
    main.appendChild(head);
    main.appendChild(bar);
    main.appendChild(body);
    if (!qs.length) { body.appendChild(h('p', null, 'この分野の問題はまだありません。')); return; }
    let keyHandler = null;
    show();

    function show() {
      APL.clear(body);
      bar.firstChild.style.width = (i / qs.length) * 100 + '%';
      const q = qs[i];
      const lap = stopwatch();
      let answered = false;
      body.appendChild(h('div', { class: 'q-meta' },
        h('span', null, (i + 1) + ' / ' + qs.length + '問'),
        h('span', null, q.chu + ' ' + APL.chuName(q.chu)),
        h('span', null, 'オリジナル問題')));
      body.appendChild(h('div', { class: 'q-text', html: q.q }));
      const btns = q.c.map((c, k) => h('button', { class: 'choice', type: 'button', onclick: () => answer(k) }, h('span', { class: 'k' }, KANA[k]), h('span', { html: c })));
      body.appendChild(h('div', { class: 'choices' }, btns));
      const after = h('div', { 'aria-live': 'polite' });
      body.appendChild(after);
      body.appendChild(h('p', { class: 'note' }, 'キーボード：1〜4で選択、Enterで次へ'));

      function answer(k) {
        if (answered) return;
        answered = true;
        const ok = k === q.a;
        btns.forEach((b, j) => {
          b.disabled = true;
          if (j === q.a) b.classList.add('correct');
          else if (j === k) b.classList.add('wrong');
        });
        const rec = { t: Date.now(), src: 'd', id: q.id, chu: q.chu, kei: APL.CHU[q.chu].kei, ok: ok ? 1 : 0, pick: KANA[k], sec: lap() };
        APL.db.addAttempt(rec);
        results.push(rec);
        const lab = q.lab && APL.LABS[q.lab];
        const nextBtn = h('button', { class: 'btn primary', type: 'button', onclick: next }, i + 1 < qs.length ? '次の問題' : '結果を見る');
        after.appendChild(h('p', { class: 'verdict ' + (ok ? 'ok' : 'ng') }, ok ? '正解' : '不正解　正解は' + KANA[q.a]));
        after.appendChild(h('div', { class: 'exp', html: q.e.replace(/\{([0-3])\}/g, (_, k) => KANA[q.pos[k]]) }));
        after.appendChild(h('div', { class: 'row' }, nextBtn, lab ? h('a', { class: 'btn', href: '#/lab/' + q.lab }, '実験室：' + lab.title) : null));
        nextBtn.focus({ preventScroll: true });
      }
      if (keyHandler) document.removeEventListener('keydown', keyHandler);
      keyHandler = (e) => {
        if (!document.body.contains(body)) { document.removeEventListener('keydown', keyHandler); return; }
        if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        if (!answered && /^[1-4]$/.test(e.key)) { e.preventDefault(); answer(Number(e.key) - 1); }
      };
      document.addEventListener('keydown', keyHandler);
    }
    function next() {
      i++;
      if (i < qs.length) { show(); window.scrollTo(0, 0); }
      else finish();
    }
    function finish() {
      if (keyHandler) document.removeEventListener('keydown', keyHandler);
      bar.firstChild.style.width = '100%';
      APL.clear(body);
      const ok = results.filter((r) => r.ok).length;
      body.appendChild(h('p', { class: 'result' }, h('b', null, results.length + '問中 ' + ok + '問正解'), '（正答率 ' + APL.pct(ok, results.length) + '）'));
      const by = {};
      results.forEach((r) => { const s = by[r.chu] || (by[r.chu] = { n: 0, ok: 0 }); s.n++; s.ok += r.ok; });
      body.appendChild(APL.table(['中分類', '正解', '正答率'], Object.keys(by).sort((a, b) => a - b).map((c) => [c + ' ' + APL.chuName(c), by[c].ok + ' / ' + by[c].n, APL.pct(by[c].ok, by[c].n)])));
      const wrongIds = results.filter((r) => !r.ok).map((r) => r.id);
      body.appendChild(h('div', { class: 'row', style: { marginTop: '14px' } },
        wrongIds.length ? h('button', { class: 'btn primary', type: 'button', onclick: () => { APL.clear(main); runDrill(main, qs.filter((q) => wrongIds.includes(q.id)), { title: 'まちがえた問題' }); } }, 'まちがえた問題をもう一度') : null,
        h('a', { class: 'btn', href: '#/log' }, '今日の結果'),
        h('a', { class: 'btn', href: '#/drill' }, '分野を選び直す')));
    }
  }

  /* =========================================================
     過去問（科目A・旧午前）
     ========================================================= */
  function exam(id) { return (APL.EXAMS || []).find((e) => e.id === id); }
  function examTitle(e) { return e.era + ' ' + e.season; }
  function source(e, q) { return '出典：' + e.era + ' ' + e.season + ' 応用情報技術者試験 午前 問' + q; }
  function imgParts(e, q) {
    const m = APL.EXAM_IMG && APL.EXAM_IMG[e.id];
    return m ? m[q - 1] || 0 : 0;
  }
  function imgSrc(e, q, part) {
    return 'exams/' + e.id + '/q' + String(q).padStart(2, '0') + (part ? '-' + (part + 1) : '') + '.webp';
  }
  function loadExp(e) {
    APL.EXP = APL.EXP || {};
    if (APL.EXP[e.id]) return Promise.resolve(APL.EXP[e.id]);
    if (!e.exp) return Promise.resolve(null);
    return APL.loadScript('data/exp/' + e.id + '.js').then(() => APL.EXP[e.id] || null, () => null);
  }
  function loadImgMeta() {
    if (APL.EXAM_IMG) return Promise.resolve();
    return APL.loadScript('data/exam-img.js').catch(() => { APL.EXAM_IMG = APL.EXAM_IMG || {}; });
  }

  APL.pages.exams = function (main, id, query) {
    loadImgMeta().then(() => {
      if (!id) return examList(main);
      const e = exam(id);
      if (!e) { main.appendChild(h('p', null, 'この回は登録されていません。')); return; }
      if (query.mode === 'sheet') return examSheet(main, e);
      return examViewer(main, e, APL.clamp(Number(query.q) || 1, 1, 80));
    });
  };

  function bestScore(e) {
    const ss = APL.db.load().sessions.filter((s) => s.exam === e.id);
    if (!ss.length) return null;
    return ss.reduce((a, b) => (b.score > a.score ? b : a));
  }
  function answeredCount(e) {
    const ids = new Set();
    let ok = 0;
    const last = {};
    APL.db.load().attempts.forEach((a) => { if (a.src === 'x' && a.id.indexOf(e.id + '-') === 0) last[a.id] = a; });
    Object.values(last).forEach((a) => { ids.add(a.id); ok += a.ok ? 1 : 0; });
    return { n: ids.size, ok };
  }

  function examList(main) {
    main.appendChild(h('h1', { class: 'page-title' }, '過去問（科目A・旧午前）'));
    main.appendChild(h('p', { class: 'lead' }, 'IPAが公表している応用情報技術者試験の午前問題です。1問ずつ解いて解説を読むか、本番と同じ80問・150分をマークシートで解いて採点できます。'));
    const rows = (APL.EXAMS || []).map((e) => {
      const b = bestScore(e);
      const c = answeredCount(e);
      const parts = APL.EXAM_IMG && APL.EXAM_IMG[e.id];
      return [
        h('span', null, h('b', null, examTitle(e)), h('br'), h('span', { class: 'small muted' }, (parts ? '問題を表示できます' : '問題は公式PDFで表示') + (e.exp ? '・解説あり' : ''))),
        h('span', null, c.n ? c.n + '/80問　正答率' + APL.pct(c.ok, c.n) : '—'),
        h('span', null, b ? APL.round(b.score, 2) + '点' : '—'),
        h('span', { class: 'row' },
          h('a', { class: 'btn small primary', href: '#/exams/' + e.id + '?q=1' }, '1問ずつ解く'),
          h('a', { class: 'btn small', href: '#/exams/' + e.id + '?mode=sheet' }, '本番形式'),
          h('a', { class: 'btn small quiet', href: e.qs, target: '_blank', rel: 'noopener' }, '公式PDF')),
      ];
    });
    main.appendChild(h('div', { class: 'tbl-wrap' }, APL.table(['回', '1問ずつの成績', '本番形式の最高点', ''], rows)));
    main.appendChild(h('div', { class: 'sec prose' },
      h('h2', null, '採点と記録について'),
      h('ul', null,
        h('li', null, '正解はIPAが公表した解答例を転記したものです。気になる場合は各回の公式PDF（解答例）で確認できます。'),
        h('li', null, '配点は1問1.25点（80問で100点）、合格基準は60点です。CBT方式になった2026年度以降も配点・合格基準は変わっていません。'),
        h('li', null, '問1〜50がテクノロジ系、問51〜60がマネジメント系、問61〜80がストラテジ系です。分野（中分類）が登録されていない問題は、解答後に自分で分野を付けると、記録の分野別集計に反映されます。'))));
  }

  /* 問題本体の表示（画像 or 公式PDFへの案内） */
  function questionView(e, q) {
    const parts = imgParts(e, q);
    const box = h('div', null);
    if (parts) {
      const zoomed = !!APL.store.get('zoom', false);
      const imgs = h('div', { class: 'q-imgs' + (zoomed ? ' zoomed' : '') });
      const label = (z) => (z ? '画面の幅に合わせる' : '問題を拡大する');
      const zbtn = h('button', { type: 'button', class: 'btn small quiet zoom-btn', 'aria-pressed': String(zoomed) }, label(zoomed));
      zbtn.addEventListener('click', () => {
        const z = !imgs.classList.contains('zoomed');
        imgs.classList.toggle('zoomed', z);
        APL.store.set('zoom', z);
        zbtn.textContent = label(z);
        zbtn.setAttribute('aria-pressed', String(z));
      });
      box.appendChild(zbtn);
      for (let p = 0; p < parts; p++) {
        imgs.appendChild(h('div', { class: 'q-img' }, h('img', { src: imgSrc(e, q, p), alt: examTitle(e) + ' 午前 問' + q + (parts > 1 ? '（' + (p + 1) + '/' + parts + '）' : ''), loading: 'eager', decoding: 'async' })));
      }
      box.appendChild(imgs);
    } else {
      box.appendChild(h('div', { class: 'box' },
        h('p', { style: { margin: 0 } }, 'この回の問題画像はまだ登録されていません。公式PDFの ', h('b', null, '問' + q), ' を開いて解いてください。'),
        h('p', { style: { margin: '6px 0 0' } }, h('a', { href: e.qs, target: '_blank', rel: 'noopener' }, examTitle(e) + ' 午前 問題冊子（PDF）'))));
    }
    box.appendChild(h('p', { class: 'note', style: { margin: '4px 0 0' } }, source(e, q)));
    return box;
  }

  function chuTagger(e, q) {
    const id = e.id + '-' + q;
    const fixed = examChu(id);
    if (fixed) return h('span', { class: 'small muted' }, '分野：' + fixed + ' ' + APL.chuName(fixed));
    const cur = APL.db.load().tags[id] || 0;
    const kei = APL.keiOfQ(q);
    const sel = h('select', { 'aria-label': '分野を付ける' },
      h('option', { value: 0 }, '分野を選ぶ（任意）'),
      Object.keys(APL.CHU).filter((n) => APL.CHU[n].kei === kei).map((n) => h('option', { value: n, selected: Number(n) === cur }, n + ' ' + APL.CHU[n].name)));
    sel.addEventListener('change', () => APL.db.setTag(id, Number(sel.value)));
    return h('label', { class: 'small row' }, '分野：', sel);
  }

  function examViewer(main, e, q) {
    let keyHandler = null;
    main.appendChild(h('p', { class: 'crumb' }, h('a', { href: '#/exams' }, '過去問'), '　/　' + examTitle(e)));
    const title = h('h1', { class: 'page-title' });
    const body = h('div', { class: 'q' });
    const grid = h('div', { class: 'sec' });
    main.appendChild(title);
    main.appendChild(body);
    main.appendChild(grid);
    let exp = null;
    loadExp(e).then((x) => { exp = x; render(); });

    function render() {
      title.textContent = examTitle(e) + ' 科目A（旧午前）問' + q;
      APL.clear(body);
      const lap = stopwatch();
      const id = e.id + '-' + q;
      const correct = e.key[q - 1];
      let answered = false;
      body.appendChild(h('div', { class: 'q-meta' },
        h('span', null, APL.KEI[APL.keiOfQ(q)].name),
        h('span', null, q + ' / 80問')));
      body.appendChild(questionView(e, q));
      const btns = KANA.map((k, j) => h('button', { class: 'choice', type: 'button', 'aria-label': k, onclick: () => answer(j) }, h('span', null, k)));
      body.appendChild(h('div', { class: 'choices compact' }, btns));
      const after = h('div', { 'aria-live': 'polite' });
      body.appendChild(after);
      const nav = h('div', { class: 'row', style: { marginTop: '12px' } },
        h('a', { class: 'btn', href: '#/exams/' + e.id + '?q=' + Math.max(1, q - 1), 'aria-disabled': q === 1 ? 'true' : null, onclick: (ev) => { ev.preventDefault(); go(q - 1); } }, '前の問題'),
        h('a', { class: 'btn', href: '#/exams/' + e.id + '?q=' + Math.min(80, q + 1), onclick: (ev) => { ev.preventDefault(); go(q + 1); } }, '次の問題'),
        h('span', { class: 'spacer' }),
        h('a', { class: 'btn quiet', href: '#/exams/' + e.id + '?mode=sheet' }, '本番形式で解く'));
      body.appendChild(nav);
      body.appendChild(h('p', { class: 'note' }, 'キーボード：1〜4で選択、←→で前後の問題'));

      function answer(j) {
        if (answered) return;
        answered = true;
        const pick = KANA[j];
        const ok = pick === correct;
        btns.forEach((b, k) => {
          b.disabled = true;
          if (KANA[k] === correct) b.classList.add('correct');
          else if (k === j) b.classList.add('wrong');
        });
        APL.db.addAttempt({ t: Date.now(), src: 'x', id, chu: examChu(id) || 0, kei: APL.keiOfQ(q), ok: ok ? 1 : 0, pick, sec: lap() });
        after.appendChild(h('p', { class: 'verdict ' + (ok ? 'ok' : 'ng') }, ok ? '正解' : '不正解　正解は' + correct));
        const ex = exp && exp[q];
        if (ex) {
          after.appendChild(h('div', { class: 'exp', html: ex.e || ex }));
          if (ex.lab && APL.LABS[ex.lab]) after.appendChild(h('p', null, h('a', { class: 'btn small', href: '#/lab/' + ex.lab }, '実験室：' + APL.LABS[ex.lab].title)));
        } else {
          after.appendChild(h('p', { class: 'note' }, 'この問題の解説はまだありません。'));
        }
        after.appendChild(chuTagger(e, q));
        drawGrid();
      }
      if (keyHandler) document.removeEventListener('keydown', keyHandler);
      keyHandler = (ev) => {
        if (!document.body.contains(body)) { document.removeEventListener('keydown', keyHandler); return; }
        if (/INPUT|SELECT|TEXTAREA/.test(ev.target.tagName)) return;
        if (!answered && /^[1-4]$/.test(ev.key)) { ev.preventDefault(); answer(Number(ev.key) - 1); }
        else if (ev.key === 'ArrowRight') { ev.preventDefault(); go(q + 1); }
        else if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(q - 1); }
      };
      document.addEventListener('keydown', keyHandler);
      drawGrid();
    }
    function go(n) {
      n = APL.clamp(n, 1, 80);
      if (n === q) return;
      q = n;
      history.replaceState(null, '', '#/exams/' + e.id + '?q=' + q);
      render();
      window.scrollTo(0, 0);
    }
    function drawGrid() {
      APL.clear(grid);
      grid.appendChild(h('h2', null, '問題一覧'));
      const wrap = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(44px, 1fr))', gap: '4px' } });
      for (let n = 1; n <= 80; n++) {
        const r = APL.db.lastResult(e.id + '-' + n);
        const st = r ? (r.ok ? 'ok' : 'ng') : '';
        wrap.appendChild(h('button', {
          type: 'button', class: 'btn small', 'aria-label': '問' + n + (st === 'ok' ? '（正解）' : st === 'ng' ? '（不正解）' : ''),
          style: { justifyContent: 'center', padding: '3px 0', borderColor: n === q ? 'var(--ink)' : 'var(--rule)', background: st === 'ok' ? 'var(--ok-2)' : st === 'ng' ? 'var(--ng-2)' : '#fff', fontWeight: n === q ? 700 : 400 },
          onclick: () => go(n),
        }, String(n)));
      }
      grid.appendChild(wrap);
      grid.appendChild(h('p', { class: 'note' }, '緑：直近の回答が正解　赤：不正解（このブラウザの記録）'));
    }
  }

  /* 本番形式（マークシート） */
  function examSheet(main, e) {
    const KEY = 'sheet.' + e.id;
    let st = APL.store.get(KEY, null);
    const fresh = () => ({ ans: Array(80).fill(''), flag: Array(80).fill(0), elapsed: 0, cur: 1, started: Date.now() });
    if (!st || !Array.isArray(st.ans)) st = fresh();
    let tickT = null, runFrom = Date.now();
    const save = () => APL.store.set(KEY, st);

    main.appendChild(h('p', { class: 'crumb' }, h('a', { href: '#/exams' }, '過去問'), '　/　' + examTitle(e) + '　/　本番形式'));
    main.appendChild(h('h1', { class: 'page-title' }, examTitle(e) + ' 科目A（旧午前）本番形式'));
    const timerEl = h('span', { class: 'timer', 'aria-live': 'off' });
    const left = h('div', null);
    const sheet = h('div', { class: 'sheet', role: 'group', 'aria-label': 'マークシート' });
    const status = h('p', { class: 'small muted', 'aria-live': 'polite' });
    const right = h('div', null,
      h('div', { class: 'row', style: { marginBottom: '8px' } }, h('span', { class: 'small muted' }, '残り'), timerEl, h('span', { class: 'spacer' }),
        h('button', { class: 'btn primary', type: 'button', onclick: grade }, '採点する')),
      status, sheet,
      h('div', { class: 'row', style: { marginTop: '10px' } },
        h('button', { class: 'btn small quiet', type: 'button', onclick: () => { if (window.confirm('マークをすべて消して最初からやり直します。よろしいですか？')) { st = fresh(); runFrom = Date.now(); save(); draw(); showQ(1); } } }, '最初からやり直す')),
      h('p', { class: 'note' }, '途中経過はこのブラウザに自動保存されます。印（★）は見直し用です。'));
    main.appendChild(h('div', { class: 'sheet-wrap' }, left, right));

    const rows = [];
    function draw() {
      APL.clear(sheet);
      rows.length = 0;
      for (let n = 1; n <= 80; n++) {
        const row = h('div', { class: 'sheet-row' + (n === st.cur ? ' cur' : '') });
        row.appendChild(h('span', { class: 'no', onclick: () => showQ(n), title: '問' + n + 'を表示' }, n));
        KANA.forEach((k) => {
          row.appendChild(h('button', {
            type: 'button', class: 'bubble' + (st.ans[n - 1] === k ? ' on' : ''), 'aria-label': '問' + n + ' ' + k, 'aria-pressed': st.ans[n - 1] === k ? 'true' : 'false',
            onclick: () => { st.ans[n - 1] = st.ans[n - 1] === k ? '' : k; save(); draw(); if (st.cur !== n) showQ(n); updateStatus(); },
          }, k));
        });
        row.appendChild(h('span', { class: 'flag', role: 'button', tabindex: 0, 'aria-label': '問' + n + 'に見直しの印', onclick: () => { st.flag[n - 1] = st.flag[n - 1] ? 0 : 1; save(); draw(); } }, st.flag[n - 1] ? '★' : '☆'));
        rows.push(row);
        sheet.appendChild(row);
      }
      updateStatus();
    }
    function updateStatus() {
      const done = st.ans.filter(Boolean).length;
      const fl = st.flag.reduce((a, b) => a + b, 0);
      status.textContent = 'マーク済み ' + done + ' / 80問' + (fl ? '　見直し ' + fl + '問' : '');
    }
    function showQ(n) {
      st.cur = n; save();
      rows.forEach((r, k) => r.classList.toggle('cur', k + 1 === n));
      APL.clear(left);
      left.appendChild(h('div', { class: 'row', style: { marginBottom: '6px' } },
        h('b', null, '問' + n), h('span', { class: 'small muted' }, APL.KEI[APL.keiOfQ(n)].name), h('span', { class: 'spacer' }),
        h('button', { class: 'btn small', type: 'button', disabled: n === 1, onclick: () => showQ(n - 1) }, '前の問題'),
        h('button', { class: 'btn small', type: 'button', disabled: n === 80, onclick: () => showQ(n + 1) }, '次の問題')));
      left.appendChild(questionView(e, n));
      const pick = h('div', { class: 'choices compact' }, KANA.map((k) => h('button', {
        type: 'button', class: 'choice' + (st.ans[n - 1] === k ? ' pick' : ''),
        onclick: () => { st.ans[n - 1] = k; save(); draw(); showQ(n < 80 ? n + 1 : n); },
      }, k)));
      left.appendChild(pick);
    }
    function remain() { return 150 * 60 - (st.elapsed + Math.round((Date.now() - runFrom) / 1000)); }
    function tick() {
      const r = remain();
      const a = Math.abs(r);
      const t = Math.floor(a / 3600) + ':' + String(Math.floor((a % 3600) / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
      timerEl.textContent = (r < 0 ? '超過 ' : '') + t;
      timerEl.style.color = r < 0 ? 'var(--ng)' : '';
    }
    function persistTime() { st.elapsed += Math.round((Date.now() - runFrom) / 1000); runFrom = Date.now(); save(); }
    function grade() {
      const blank = st.ans.filter((a) => !a).length;
      if (blank && !window.confirm('未マークが ' + blank + '問あります。採点しますか？（未マークは不正解になります）')) return;
      persistTime();
      clearInterval(tickT);
      const now = Date.now();
      let ok = 0;
      const byKei = { T: { n: 0, ok: 0 }, M: { n: 0, ok: 0 }, S: { n: 0, ok: 0 } };
      const atts = [];
      for (let n = 1; n <= 80; n++) {
        const k = APL.keiOfQ(n);
        const good = st.ans[n - 1] === e.key[n - 1];
        byKei[k].n++;
        if (good) { ok++; byKei[k].ok++; }
        if (st.ans[n - 1]) atts.push({ t: now, src: 'x', id: e.id + '-' + n, chu: examChu(e.id + '-' + n) || 0, kei: k, ok: good ? 1 : 0, pick: st.ans[n - 1], sec: 0 });
      }
      // 回答時間は合計時間を回答数で按分して記録
      if (atts.length) atts.forEach((a) => { a.sec = Math.round(st.elapsed / atts.length); });
      APL.db.addAttempts(atts);
      const session = { t: st.started, end: now, exam: e.id, mode: 'sheet', ans: st.ans.join('') , ok, n: 80, score: ok * 1.25, sec: st.elapsed, byKei };
      APL.db.addSession(session);
      APL.store.remove(KEY);
      showResult(session, st.ans.slice());
    }
    function showResult(s, ans) {
      APL.clear(main);
      main.appendChild(h('p', { class: 'crumb' }, h('a', { href: '#/exams' }, '過去問'), '　/　' + examTitle(e) + '　/　採点結果'));
      main.appendChild(h('h1', { class: 'page-title' }, examTitle(e) + ' 科目A 採点結果'));
      const pass = s.score >= 60;
      main.appendChild(h('div', { class: pass ? 'okmsg' : 'stopmsg', style: { maxWidth: '40em' } },
        APL.round(s.score, 2) + '点（' + s.ok + ' / 80問正解）　' + (pass ? '合格基準（60点）に達しています' : '合格基準（60点）まであと' + Math.ceil((60 - s.score) / 1.25) + '問')));
      main.appendChild(h('p', { class: 'small muted' }, '解答時間 ' + APL.fmtDur(s.sec)));
      main.appendChild(h('div', { class: 'sec' }, h('h2', null, '系ごとの正答率'),
        APL.table(['系', '正解', '正答率'], ['T', 'M', 'S'].map((k) => [APL.KEI[k].name, s.byKei[k].ok + ' / ' + s.byKei[k].n, APL.pct(s.byKei[k].ok, s.byKei[k].n)]))));
      const wrong = [];
      for (let n = 1; n <= 80; n++) if (ans[n - 1] !== e.key[n - 1]) wrong.push(n);
      main.appendChild(h('div', { class: 'sec' }, h('h2', null, 'まちがえた問題（' + wrong.length + '問）'),
        h('p', { class: 'small muted' }, '番号を押すと、その問題と解説を表示します。'),
        h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '6px' } },
          wrong.map((n) => h('a', { class: 'btn small', href: '#/exams/' + e.id + '?q=' + n }, '問' + n + '　' + (ans[n - 1] || '未') + '→' + e.key[n - 1])))));
      main.appendChild(h('div', { class: 'row', style: { marginTop: '18px' } },
        h('a', { class: 'btn primary', href: '#/log' }, '今日の結果'),
        h('a', { class: 'btn', href: '#/exams' }, '過去問の一覧')));
    }

    draw();
    showQ(st.cur || 1);
    tick();
    tickT = setInterval(tick, 1000);
    const onHide = () => { if (document.visibilityState === 'hidden') persistTime(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('hashchange', function stop() {
      clearInterval(tickT);
      if (APL.store.get(KEY, null)) persistTime();
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('hashchange', stop);
    });
  }

  /* =========================================================
     記録（今日の結果・履歴）
     ========================================================= */
  APL.pages.log = function (main, day) {
    const today = APL.today();
    if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) day = today;
    const sum = APL.db.daySummary(day);
    const seen = APL.store.get('labSeen', {});
    const labsToday = Object.keys(seen).filter((k) => seen[k] === day);
    const shift = (d) => { const [y, m, dd] = day.split('-').map(Number); return APL.dateKey(new Date(y, m - 1, dd + d).getTime()); };

    main.appendChild(h('div', { class: 'row' },
      h('h1', { class: 'page-title', style: { margin: 0 } }, day === today ? '今日の結果' : APL.fmtDate(day) + 'の結果'),
      h('span', { class: 'spacer' }),
      h('a', { class: 'btn small', href: '#/log/' + shift(-1) }, '前の日'),
      day < today ? h('a', { class: 'btn small', href: '#/log/' + shift(1) }, '次の日') : null,
      day !== today ? h('a', { class: 'btn small', href: '#/log' }, '今日') : null));
    main.appendChild(h('p', { class: 'muted' }, APL.fmtDate(day)));

    main.appendChild(h('dl', { class: 'stats' },
      h('div', null, h('dt', null, '解いた問題'), h('dd', null, sum.n, h('small', null, '問'))),
      h('div', null, h('dt', null, '正答率'), h('dd', null, APL.pct(sum.ok, sum.n), h('small', null, sum.n ? sum.ok + '問正解' : ''))),
      h('div', null, h('dt', null, '回答時間の合計'), h('dd', { style: { fontSize: '20px' } }, APL.fmtDur(sum.sec))),
      h('div', null, h('dt', null, '開いた実験室'), h('dd', null, labsToday.length, h('small', null, 'つ')))));

    if (!sum.n && !sum.sessions.length) {
      main.appendChild(h('p', { style: { marginTop: '18px' } }, 'この日の回答はありません。', h('a', { href: '#/drill' }, '演習'), 'か', h('a', { href: '#/exams' }, '過去問'), 'を解くと、ここに分野別の結果がまとまります。'));
    } else {
      /* 分野別 */
      const chuKeys = Object.keys(sum.byChu).map(Number).sort((a, b) => (a || 99) - (b || 99));
      const bars = h('div', { class: 'bars' });
      chuKeys.forEach((c) => {
        const s = sum.byChu[c];
        const r = s.ok / s.n;
        bars.appendChild(h('span', null, c ? c + ' ' + APL.chuName(c) : '分野未設定（過去問）'));
        bars.appendChild(h('span', { class: 'bar', title: APL.pct(s.ok, s.n) }, h('i', { style: { width: Math.max(2, r * 100) + '%', background: r >= 0.6 ? 'var(--ai)' : 'var(--shu)' } })));
        bars.appendChild(h('span', { class: 'v' }, s.ok + '/' + s.n + '　' + APL.pct(s.ok, s.n)));
      });
      main.appendChild(h('section', { class: 'sec' }, h('h2', null, '分野別の正答率'),
        h('p', { class: 'small muted' }, '藍：60%以上　朱：60%未満（合格基準の目安）'), bars));

      main.appendChild(h('section', { class: 'sec' }, h('h2', null, '系ごと'),
        APL.table(['系', '正解', '正答率'], ['T', 'M', 'S'].filter((k) => sum.byKei[k].n).map((k) => [APL.KEI[k].name, sum.byKei[k].ok + ' / ' + sum.byKei[k].n, APL.pct(sum.byKei[k].ok, sum.byKei[k].n)]))));

      if (sum.sessions.length) {
        main.appendChild(h('section', { class: 'sec' }, h('h2', null, '本番形式'),
          APL.table(['回', '得点', '正解', '時間'], sum.sessions.map((s) => { const e = exam(s.exam); return [e ? examTitle(e) : s.exam, APL.round(s.score, 2) + '点', s.ok + ' / 80', APL.fmtDur(s.sec)]; }))));
      }

      /* まちがえた問題 */
      const drillRows = [];
      const examWrong = {};
      const seenIds = new Set();
      sum.wrong.slice().reverse().forEach((a) => {
        if (seenIds.has(a.id)) return;
        seenIds.add(a.id);
        if (a.src === 'd') {
          const q = (APL.Q || []).find((x) => x.id === a.id);
          const text = q ? stripTags(q.q) : a.id;
          drillRows.push([h('span', null, APL.chuName(a.chu)), h('span', null, text.slice(0, 70) + (text.length > 70 ? '…' : ''))]);
        } else {
          const [eid, n] = a.id.split('-');
          (examWrong[eid] = examWrong[eid] || []).push(Number(n));
        }
      });
      const wrongDrillIds = sum.wrong.filter((a) => a.src === 'd').map((a) => a.id);
      const nWrong = drillRows.length + Object.values(examWrong).reduce((x, v) => x + v.length, 0);
      const wsec = h('section', { class: 'sec' }, h('h2', null, 'まちがえた問題（' + nWrong + '問）'));
      if (!nWrong) wsec.appendChild(h('p', null, 'まちがえた問題はありません。'));
      Object.keys(examWrong).forEach((eid) => {
        const e = exam(eid);
        const nums = examWrong[eid].sort((x, y) => x - y);
        wsec.appendChild(h('div', { class: 'panel', style: { marginBottom: '8px' } },
          h('h3', null, '過去問：' + (e ? examTitle(e) : eid), h('small', null, nums.length + '問。番号を押すと問題と解説を表示')),
          h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, nums.map((n) => h('a', { class: 'btn small', href: '#/exams/' + eid + '?q=' + n }, '問' + n)))));
      });
      if (drillRows.length) {
        wsec.appendChild(h('div', { class: 'panel' }, h('h3', null, 'オリジナル問題', h('small', null, drillRows.length + '問')), APL.table(['分野', '問題'], drillRows)));
        wsec.appendChild(h('p', { style: { marginTop: '10px' } }, h('button', { class: 'btn primary', type: 'button', onclick: () => { APL.clear(main); runDrill(main, (APL.Q || []).filter((q) => wrongDrillIds.includes(q.id)), { title: APL.fmtDate(day) + 'にまちがえた問題' }); } }, 'オリジナル問題のまちがいを解き直す')));
      }
      main.appendChild(wsec);

      /* Markdown */
      const md = toMarkdown(sum, labsToday);
      const pre = h('pre', { class: 'md' }, md);
      const copyMsg = h('span', { class: 'small muted', 'aria-live': 'polite' });
      main.appendChild(h('section', { class: 'sec' }, h('h2', null, 'まとめ（Markdown）'),
        h('div', { class: 'row', style: { marginBottom: '8px' } },
          h('button', { class: 'btn', type: 'button', onclick: async () => {
            try { await navigator.clipboard.writeText(md); copyMsg.textContent = 'コピーしました'; }
            catch (err) { const r = document.createRange(); r.selectNodeContents(pre); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); copyMsg.textContent = '選択しました。コピーしてください'; }
          } }, 'コピー'), copyMsg),
        pre));
    }

    /* 弱点（全期間） */
    const all = APL.db.statsByChu();
    const weak = Object.keys(all).map(Number).filter((c) => all[c].n >= 3).sort((a, b) => all[a].ok / all[a].n - all[b].ok / all[b].n).slice(0, 3);
    if (weak.length) {
      main.appendChild(h('section', { class: 'sec' }, h('h2', null, '正答率が低い分野（全期間・3問以上）'),
        h('ul', null, weak.map((c) => h('li', null, c + ' ' + APL.chuName(c) + '　' + APL.pct(all[c].ok, all[c].n) + '（' + all[c].n + '問）　',
          APL.CHU[c].labs.map((id) => h('a', { href: '#/lab/' + id, style: { marginRight: '10px' } }, APL.LABS[id].title)))))));
    }

    /* 履歴 */
    const days = APL.db.dayList();
    const sec = h('section', { class: 'sec' }, h('h2', null, '履歴'));
    const cal = h('div', { class: 'cal', role: 'list', 'aria-label': '直近5週間の回答数' });
    const m = {};
    days.forEach((d) => { m[d.day] = d; });
    const end = new Date();
    const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 34);
    for (let k = 0; k < start.getDay(); k++) cal.appendChild(h('div', { class: 'blank', 'aria-hidden': 'true' }));
    for (let k = 0; k < 35; k++) {
      const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + k);
      const key = APL.dateKey(dt.getTime());
      const d = m[key];
      const lv = !d ? '' : d.n >= 60 ? 'l4' : d.n >= 30 ? 'l3' : d.n >= 10 ? 'l2' : 'l1';
      cal.appendChild(h('div', { class: lv, role: 'listitem', title: key + '：' + (d ? d.n + '問 正答率' + APL.pct(d.ok, d.n) : '回答なし'), style: { cursor: 'pointer', outline: key === day ? '2px solid var(--ink)' : '' }, onclick: () => APL.go('#/log/' + key) }, String(dt.getDate())));
    }
    sec.appendChild(h('div', { class: 'grid2' },
      h('div', null, h('p', { class: 'small muted', style: { margin: '0 0 6px' } }, '直近5週間（色が濃いほど多く解いた日。日曜始まり）'), cal),
      h('div', { class: 'tbl-wrap' }, days.length ? APL.table(['日付', '問題数', '正答率'], days.slice(0, 30).map((d) => [h('a', { href: '#/log/' + d.day }, d.day), d.n, APL.pct(d.ok, d.n)])) : h('p', { class: 'muted' }, 'まだ記録がありません。'))));
    main.appendChild(sec);
    main.appendChild(h('p', { class: 'note', style: { marginTop: '18px' } }, '記録はこのブラウザだけに保存されています。', h('a', { href: '#/data' }, 'バックアップ')));
  };

  function stripTags(s) { return String(s).replace(/<[^>]+>/g, ''); }

  function toMarkdown(sum, labs) {
    const L = [];
    L.push('## ' + APL.fmtDate(sum.day) + 'の学習記録');
    L.push('');
    L.push('- 解いた問題：' + sum.n + '問（正解 ' + sum.ok + '問、正答率 ' + APL.pct(sum.ok, sum.n) + '）');
    L.push('- 回答時間の合計：' + APL.fmtDur(sum.sec));
    if (labs.length) L.push('- 開いた実験室：' + labs.map((id) => APL.LABS[id] ? APL.LABS[id].title : id).join('、'));
    sum.sessions.forEach((s) => { const e = exam(s.exam); L.push('- 本番形式：' + (e ? examTitle(e) : s.exam) + ' 科目A ' + APL.round(s.score, 2) + '点（' + s.ok + '/80）'); });
    L.push('');
    L.push('### 分野別');
    L.push('');
    L.push('| 分野 | 正解/回答 | 正答率 |');
    L.push('|---|---|---|');
    Object.keys(sum.byChu).map(Number).sort((a, b) => (a || 99) - (b || 99)).forEach((c) => {
      const s = sum.byChu[c];
      L.push('| ' + (c ? c + ' ' + APL.chuName(c) : '分野未設定') + ' | ' + s.ok + '/' + s.n + ' | ' + APL.pct(s.ok, s.n) + ' |');
    });
    const wrong = [];
    const seen = new Set();
    const ex = {};
    sum.wrong.forEach((a) => {
      if (seen.has(a.id)) return;
      seen.add(a.id);
      if (a.src === 'd') {
        const q = (APL.Q || []).find((x) => x.id === a.id);
        wrong.push('- オリジナル（' + APL.chuName(a.chu) + '）：' + (q ? stripTags(q.q).slice(0, 50) : a.id));
      } else {
        const [eid, n] = a.id.split('-');
        (ex[eid] = ex[eid] || []).push(Number(n));
      }
    });
    Object.keys(ex).forEach((eid) => { const e = exam(eid); wrong.unshift('- 過去問 ' + (e ? examTitle(e) : eid) + ' 午前：問' + ex[eid].sort((x, y) => x - y).join('、') + '（' + ex[eid].length + '問）'); });
    if (wrong.length) { L.push(''); L.push('### まちがえた問題'); L.push(''); wrong.forEach((w) => L.push(w)); }
    return L.join('\n');
  }
})();
