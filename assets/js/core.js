/* 応用情報 実験室 — 共通部品
   DOM/SVG ヘルパ、保存、スクリプト読込、ステップ操作、機器の絵、簡易グラフ */
(function () {
  'use strict';
  const APL = (window.APL = window.APL || {});
  const SVGNS = 'http://www.w3.org/2000/svg';
  const PROPS = new Set(['value', 'checked', 'disabled', 'selected', 'hidden', 'indeterminate']);

  function append(el, kids) {
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false || k === true) continue;
      el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    return el;
  }
  function setAttrs(el, attrs, isSvg) {
    for (const k in attrs) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (!isSvg && PROPS.has(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  function isAttrs(a) {
    return a && typeof a === 'object' && !(a instanceof Node) && !Array.isArray(a);
  }
  /** HTML 要素を作る: h('div', {class:'x'}, '文字', child) */
  APL.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (isAttrs(attrs)) setAttrs(el, attrs, false);
    else kids.unshift(attrs);
    return append(el, kids);
  };
  /** SVG 要素を作る */
  APL.s = function (tag, attrs, ...kids) {
    const el = document.createElementNS(SVGNS, tag);
    if (isAttrs(attrs)) setAttrs(el, attrs, true);
    else kids.unshift(attrs);
    return append(el, kids);
  };
  APL.clear = function (el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  };
  APL.$ = (sel, root) => (root || document).querySelector(sel);
  APL.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  APL.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  APL.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  APL.round = (v, d = 0) => { const p = Math.pow(10, d); return Math.round(v * p) / p; };
  APL.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  APL.reduceMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 日付 ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  APL.dateKey = function (ts) {
    const d = ts == null ? new Date() : new Date(ts);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };
  APL.today = () => APL.dateKey();
  APL.fmtDate = function (key) {
    const [y, m, d] = key.split('-').map(Number);
    const wd = '日月火水木金土'[new Date(y, m - 1, d).getDay()];
    return y + '年' + m + '月' + d + '日（' + wd + '）';
  };
  APL.fmtDur = function (sec) {
    sec = Math.round(sec || 0);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h) return h + '時間' + m + '分';
    if (m) return m + '分' + (s ? s + '秒' : '');
    return s + '秒';
  };
  APL.pct = (c, n, d = 0) => (n ? APL.round((c / n) * 100, d) + '%' : '—');

  /* ---------- 保存（localStorage） ---------- */
  APL.store = {
    get(k, d) {
      try {
        const v = localStorage.getItem('apl.' + k);
        return v == null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set(k, v) {
      try { localStorage.setItem('apl.' + k, JSON.stringify(v)); return true; }
      catch (e) { return false; }
    },
    remove(k) { try { localStorage.removeItem('apl.' + k); } catch (e) { /* noop */ } },
    keys() {
      const out = [];
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('apl.') === 0) out.push(k.slice(4)); } } catch (e) { /* noop */ }
      return out;
    },
  };

  /* ---------- スクリプトの遅延読込 ---------- */
  const loaded = {};
  APL.loadScript = function (src) {
    if (!loaded[src]) {
      loaded[src] = new Promise((res, rej) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = res;
        el.onerror = () => { delete loaded[src]; rej(new Error('読み込めませんでした: ' + src)); };
        document.head.appendChild(el);
      });
    }
    return loaded[src];
  };

  /* ---------- 実験室の登録 ---------- */
  APL.labs = APL.labs || {};
  APL.registerLab = function (id, def) { APL.labs[id] = def; };

  /* ---------- ステップ操作（再生・前へ・次へ・進み具合・速さ） ---------- */
  /**
   * opts.total(): ステップ数
   * opts.onStep(i, dir): 描画（dir=1 進む, -1 戻る, 0 ジャンプ）
   * opts.title(i): そのステップの見出し（手順の一覧に使う）
   * opts.delay(i): 自動再生の待ち時間(ms)
   * transportEl（速さ・前へ・再生・次へ・最初から）、barEl（進み具合）、statusEl（ステップ i / n）を APL.player が並べる。
   */
  APL.stepper = function (opts) {
    const h = APL.h, s = APL.s;
    let i = 0, timer = null, speed = 1;
    const subs = [];
    const icon = (d, fill) => s('svg', { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': 'true', focusable: 'false' },
      s('path', { d, fill: fill ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': fill ? 0 : 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    const PLAY = 'M8 5.2v13.6L19 12z', PAUSE = 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z', AGAIN = 'M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4';
    const lbl = (t) => h('span', { class: 'st-lbl' }, t);
    const status = h('span', { class: 'st-status', 'aria-live': 'polite' });
    const bPlay = h('button', { class: 'st-play', type: 'button', onclick: () => (timer ? stop() : play()) });
    const bPrev = h('button', { class: 'st-btn st-prev', type: 'button', 'aria-label': '前へ', title: '前へ（←キー）', onclick: () => { stop(); go(i - 1, -1); } }, icon('M15 5l-7 7 7 7'), lbl('前へ'));
    const bNext = h('button', { class: 'st-btn st-next', type: 'button', 'aria-label': '次へ', title: '次へ（→キー）', onclick: () => { stop(); go(i + 1, 1); } }, lbl('次へ'), icon('M9 5l7 7-7 7'));
    const bFirst = h('button', { class: 'st-btn st-first', type: 'button', 'aria-label': '最初から', title: '最初から', onclick: () => { stop(); go(0, 0); } }, icon(AGAIN));
    const bar = h('div', { class: 'st-bar', role: 'slider', tabindex: '0', 'aria-label': '進み具合（押した位置のステップへ移る）', 'aria-valuemin': '1' });
    bar.addEventListener('click', (e) => {
      const r = bar.getBoundingClientRect(), n = opts.total();
      stop();
      go(APL.clamp(Math.floor(((e.clientX - r.left) / r.width) * n), 0, n - 1), 0);
    });
    bar.addEventListener('keydown', (e) => {
      if (e.key === 'Home') { e.preventDefault(); stop(); go(0, 0); }
      else if (e.key === 'End') { e.preventDefault(); stop(); go(opts.total() - 1, 0); }
    });
    const sel = h('select', { class: 'st-speed', 'aria-label': '自動再生の速さ', title: '自動再生の速さ' },
      [0.5, 1, 2, 4].map((v) => h('option', { value: String(v), selected: v === 1 }, v + '×')));
    sel.addEventListener('change', () => { speed = Number(sel.value) || 1; if (timer) { clearTimeout(timer); tick(); } });
    const transport = h('div', { class: 'st-transport' }, sel, bPrev, bPlay, bNext, bFirst);
    const el = h('div', { class: 'stepper' }, bar, transport, status);
    let segN = -1, segs = [];

    function drawPlay() {
      const end = i >= opts.total() - 1;
      const [d, t, tip] = timer ? [PAUSE, '一時停止', '一時停止（スペースキー）'] : end ? [AGAIN, 'もう一度', '最初からもう一度再生'] : [PLAY, '再生', '再生（スペースキー）'];
      APL.clear(bPlay).append(icon(d, d !== AGAIN), lbl(t));
      bPlay.setAttribute('aria-label', t);
      bPlay.title = tip;
      bPlay.classList.toggle('on', !!timer);
    }
    function drawBar(n) {
      if (n !== segN) {
        segN = n;
        APL.clear(bar);
        bar.classList.toggle('cont', n > 60);
        segs = n > 60 ? [bar.appendChild(h('span', { class: 'fill' }))] : Array.from({ length: n }, () => bar.appendChild(h('span')));
      }
      if (n > 60) segs[0].style.width = ((i + 1) / n) * 100 + '%';
      else segs.forEach((sg, k) => { sg.className = k < i ? 'done' : k === i ? 'cur' : ''; });
      bar.setAttribute('aria-valuemax', String(n));
      bar.setAttribute('aria-valuenow', String(i + 1));
      bar.setAttribute('aria-valuetext', 'ステップ ' + (i + 1) + ' / ' + n);
    }
    function refresh() {
      const n = opts.total();
      bPrev.disabled = i <= 0;
      bFirst.disabled = i <= 0;
      bNext.disabled = i >= n - 1;
      status.textContent = 'ステップ ' + (i + 1) + ' / ' + n;
      drawBar(n);
      drawPlay();
    }
    function notify() { const n = opts.total(); subs.forEach((f) => f(i, n)); }
    function go(j, dir) {
      const n = opts.total();
      j = APL.clamp(j, 0, n - 1);
      if (dir !== 0 && j === i) { if (j >= n - 1) stop(); return; }
      i = j;
      refresh();
      opts.onStep(i, dir);
      notify();
      if (i >= n - 1) stop();
    }
    function tick() {
      timer = setTimeout(() => {
        if (i >= opts.total() - 1) { stop(); return; }
        go(i + 1, 1);
        if (timer) tick();
      }, (opts.delay ? opts.delay(i) : 1600) / speed);
    }
    function play() {
      if (i >= opts.total() - 1) go(0, 0);
      timer = -1;
      drawPlay();
      tick();
    }
    function stop() {
      clearTimeout(timer);
      timer = null;
      drawPlay();
    }
    function onKey(e) {
      const tag = e.target && e.target.tagName;
      if (/INPUT|SELECT|TEXTAREA/.test(tag)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stop(); go(i + 1, 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stop(); go(i - 1, -1); }
      else if ((e.key === ' ' || e.key === 'Spacebar') && tag !== 'BUTTON' && tag !== 'A') { e.preventDefault(); if (timer) stop(); else play(); }
    }
    drawPlay();
    return {
      el,
      transportEl: transport,
      barEl: bar,
      statusEl: status,
      get index() { return i; },
      get playing() { return !!timer; },
      total: () => opts.total(),
      titleOf: (k) => (opts.title ? opts.title(k) : ''),
      go,
      next: () => go(i + 1, 1),
      prev: () => go(i - 1, -1),
      reset() { stop(); i = 0; refresh(); opts.onStep(0, 0); notify(); },
      stop,
      refresh,
      on(f) { subs.push(f); },
      bindKeys(root) { root.addEventListener('keydown', onKey); },
    };
  };

  /* ---------- 図と手順の再生画面（手順のある実験室で使う） ---------- */
  /**
   * 中央に図、右に「ステップの詳細」、下に再生の操作（と o.dock）。手順の一覧は左の実験室の一覧（APL.labFrame）に出す。
   * o.stepper: APL.stepper
   * o.stage: 図　o.head / o.headRight: 図の上の左・右　o.foot: 図の下（凡例など）
   * o.side: 右の説明（各実験室が書き換える）　o.sideExtra: その下に足す部品
   * o.badge(i): 「ステップ i / n」の横に出す札　o.sideTitle(i): 右の見出し（既定は「ステップの詳細」、最後は「まとめ」）
   * o.ctrl: 再生の操作の左に置く部品　o.dock: 操作の下に置く部品（表など）
   * o.list: false で手順の一覧を出さない　o.group(k): {key, title, color} を返すと、同じ key の続きを1行にまとめる
   * o.complete(i, n): 最後まで進めたとみなすか（既定は最後のステップ）　o.sideState(i, n): 'ok'・'stop' で見出しの色を変える
   */
  APL.player = function (o) {
    const h = APL.h;
    const st = o.stepper;
    const frame = APL.labFrame && APL.labFrame.active ? APL.labFrame : null;
    const hasHead = !!(o.head || o.headRight);
    const stage = h('div', { class: 'pl-stage' },
      hasHead ? h('div', { class: 'pl-head' }, h('div', { class: 'pl-head-l' }, o.head || null), o.headRight ? h('div', { class: 'pl-head-r' }, o.headRight) : null) : null,
      h('div', { class: 'pl-fig gridbg' }, o.stage),
      o.foot ? h('div', { class: 'pl-foot' }, o.foot) : null);
    const num = h('span', { class: 'pl-num' });
    const badge = h('span', { class: 'pl-badge' });
    const title = h('h2', { class: 'pl-side-t' }, 'ステップの詳細');
    const ovBtn = h('button', { class: 'pl-ov-btn', type: 'button', 'aria-pressed': 'false', title: 'この実験室のねらいと要点', onclick: () => showOv(ovBox.hidden) }, '概要');
    const ovBox = h('div', { class: 'pl-ov', hidden: true });
    const now = h('div', { class: 'pl-now' }, h('div', { class: 'pl-meta' }, num, badge), o.side, o.sideExtra || null);
    const side = h('aside', { class: 'pl-side', 'aria-label': 'ステップの詳細' },
      h('div', { class: 'pl-side-h' }, title, frame ? ovBtn : null),
      h('div', { class: 'pl-side-in' }, now, ovBox));
    const ctrl = h('div', { class: 'pl-ctrl' }, st.barEl,
      h('div', { class: 'pl-ctrl-row' }, h('div', { class: 'pl-ctrl-l' }, o.ctrl || null, st.statusEl), st.transportEl));
    const dock = o.dock ? h('div', { class: 'pl-dock' }, o.dock) : null;
    const keys = h('p', { class: 'pl-keys' }, '← → キーで1手ずつ、スペースキーで再生・一時停止できます（先に図の中を一度押します）');
    const wrap = h('div', { class: 'player' + (dock ? ' has-dock' : '') }, stage, side, ctrl, dock);
    const el = h('div', { class: 'player-wrap' }, wrap, keys);
    let last = -1;

    function showOv(on) {
      if (on && !ovBox.firstChild && frame) ovBox.appendChild(frame.overview());
      ovBox.hidden = !on;
      now.hidden = on;
      ovBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      ovBtn.textContent = on ? 'ステップへ戻る' : '概要';
      title.textContent = on ? '概要' : sideTitle(st.index, st.total());
    }
    function sideTitle(i, n) { return o.sideTitle ? o.sideTitle(i, n) : i === n - 1 && n > 1 ? 'まとめ' : 'ステップの詳細'; }
    function sync(i, n) {
      num.textContent = 'ステップ ' + (i + 1) + ' / ' + n;
      APL.clear(badge);
      const b = o.badge ? o.badge(i) : null;
      if (b) badge.appendChild(b);
      if (!ovBox.hidden && i !== last) showOv(false);
      title.textContent = ovBox.hidden ? sideTitle(i, n) : '概要';
      const state = o.sideState ? o.sideState(i, n) : i === n - 1 && n > 1 ? 'ok' : '';
      if (state) side.dataset.state = state; else delete side.dataset.state;
      last = i;
      if (frame) frame.update(api, i, n);
    }
    const api = { el, stage, side, stepper: st, group: o.group || null, list: o.list, mark: o.mark || null, complete: o.complete || null };
    if (frame) frame.attach(api);
    st.on(sync);
    return api;
  };

  /* ---------- 色 ---------- */
  // 識別用の8色（固定順）。色だけに頼らず必ず文字ラベルと併用する。
  APL.C = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
  function lum(hex) {
    const n = parseInt(hex.slice(1), 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  /** 塗りの上に置く文字色（白か黒の見やすい方） */
  APL.onColor = function (hex) {
    const L = lum(hex);
    return (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.05) ? '#ffffff' : '#111111';
  };

  /* ---------- 機器の絵（線画） ---------- */
  const s = APL.s;
  function label(g, name, sub, dy) {
    if (name) g.appendChild(s('text', { class: 'dev-name', x: 0, y: dy, 'text-anchor': 'middle' }, name));
    if (sub) {
      const lines = Array.isArray(sub) ? sub : [sub];
      lines.forEach((t, k) => g.appendChild(s('text', { class: 'dev-sub', x: 0, y: dy + 15 + k * 14, 'text-anchor': 'middle' }, t)));
    }
  }
  APL.dev = {
    /** ノートPC。g.screen に画面内容を描ける（-33..33, -30..10） */
    laptop(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-laptop', transform: `translate(${x},${y})` });
      g.appendChild(s('rect', { class: 'dv-body', x: -40, y: -36, width: 80, height: 54, rx: 4 }));
      g.appendChild(s('rect', { class: 'dv-display', x: -35, y: -31, width: 70, height: 44 }));
      const screen = s('g', { class: 'dv-screen' });
      g.appendChild(screen);
      g.appendChild(s('path', { class: 'dv-body', d: 'M-48 18 H48 L43 25 H-43 Z' }));
      g.appendChild(s('path', { class: 'dv-line', d: 'M-9 21.5 H9' }));
      label(g, o.name, o.sub, 44);
      g.screen = screen;
      return g;
    },
    /** アンテナ付きの家庭用ルータ */
    wifiRouter(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-wifi', transform: `translate(${x},${y})` });
      [[-24, -30], [0, -42], [24, -30]].forEach(([ax, ay], k) => {
        const bx = k === 0 ? -22 : k === 1 ? 0 : 22;
        const tx = k === 0 ? -30 : k === 1 ? 0 : 30;
        g.appendChild(s('path', { class: 'dv-antenna', d: `M${bx} -10 L${tx} ${ay}` }));
        g.appendChild(s('circle', { class: 'dv-body', cx: bx, cy: -10, r: 2.6 }));
      });
      g.appendChild(s('rect', { class: 'dv-body', x: -40, y: -10, width: 80, height: 22, rx: 5 }));
      for (let k = 0; k < 4; k++) g.appendChild(s('circle', { class: 'dv-led', cx: -24 + k * 9, cy: 1, r: 2.2 }));
      g.appendChild(s('path', { class: 'dv-line', d: 'M14 1 H30' }));
      label(g, o.name, o.sub, 30);
      return g;
    },
    /** ラックマウント型ルータ（ポート付き） */
    router(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-router', transform: `translate(${x},${y})` });
      g.appendChild(s('rect', { class: 'dv-body', x: -52, y: -14, width: 8, height: 28, rx: 1 }));
      g.appendChild(s('rect', { class: 'dv-body', x: 44, y: -14, width: 8, height: 28, rx: 1 }));
      g.appendChild(s('circle', { class: 'dv-hole', cx: -48, cy: -7, r: 1.6 }));
      g.appendChild(s('circle', { class: 'dv-hole', cx: -48, cy: 7, r: 1.6 }));
      g.appendChild(s('circle', { class: 'dv-hole', cx: 48, cy: -7, r: 1.6 }));
      g.appendChild(s('circle', { class: 'dv-hole', cx: 48, cy: 7, r: 1.6 }));
      g.appendChild(s('rect', { class: 'dv-body', x: -44, y: -14, width: 88, height: 28, rx: 2 }));
      g.appendChild(s('circle', { class: 'dv-led', cx: -35, cy: -3, r: 2.2 }));
      g.appendChild(s('circle', { class: 'dv-led', cx: -27, cy: -3, r: 2.2 }));
      g.appendChild(s('path', { class: 'dv-line', d: 'M-38 6 H-20' }));
      for (let k = 0; k < 6; k++) g.appendChild(s('rect', { class: 'dv-port', x: -10 + k * 8.5, y: -6, width: 6, height: 6 }));
      for (let k = 0; k < 6; k++) g.appendChild(s('rect', { class: 'dv-port', x: -10 + k * 8.5, y: 3, width: 6, height: 6 }));
      label(g, o.name, o.sub, 32);
      return g;
    },
    /** L2スイッチ */
    switch(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-switch', transform: `translate(${x},${y})` });
      g.appendChild(s('rect', { class: 'dv-body', x: -46, y: -10, width: 92, height: 20, rx: 2 }));
      for (let k = 0; k < 8; k++) g.appendChild(s('rect', { class: 'dv-port', x: -36 + k * 9, y: -4, width: 6, height: 6 }));
      g.appendChild(s('circle', { class: 'dv-led', cx: 38, cy: 0, r: 2.2 }));
      label(g, o.name, o.sub, 28);
      return g;
    },
    /** ラック型サーバ */
    rackServer(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-rack', transform: `translate(${x},${y})` });
      const units = o.units || 4;
      const H = units * 15 + 10;
      g.appendChild(s('rect', { class: 'dv-body', x: -26, y: -H / 2, width: 52, height: H, rx: 2 }));
      for (let k = 0; k < units; k++) {
        const uy = -H / 2 + 5 + k * 15;
        g.appendChild(s('rect', { class: 'dv-unit', x: -21, y: uy, width: 42, height: 12, rx: 1 }));
        g.appendChild(s('circle', { class: 'dv-led', cx: -15, cy: uy + 6, r: 1.9 }));
        g.appendChild(s('path', { class: 'dv-line thin', d: `M-6 ${uy + 3.5} V${uy + 8.5} M-1 ${uy + 3.5} V${uy + 8.5} M4 ${uy + 3.5} V${uy + 8.5}` }));
        g.appendChild(s('rect', { class: 'dv-port', x: 10, y: uy + 3.5, width: 7, height: 5 }));
      }
      g.appendChild(s('rect', { class: 'dv-body', x: -24, y: H / 2, width: 6, height: 4 }));
      g.appendChild(s('rect', { class: 'dv-body', x: 18, y: H / 2, width: 6, height: 4 }));
      label(g, o.name, o.sub, H / 2 + 18);
      return g;
    },
    /** 3.5インチHDD */
    disk(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-disk' + (o.failed ? ' failed' : ''), transform: `translate(${x},${y})` });
      g.appendChild(s('rect', { class: 'dv-body', x: -24, y: -32, width: 48, height: 64, rx: 4 }));
      g.appendChild(s('circle', { class: 'dv-line', cx: 0, cy: -6, r: 17, fill: 'none' }));
      g.appendChild(s('circle', { class: 'dv-line', cx: 0, cy: -6, r: 3.5, fill: 'none' }));
      g.appendChild(s('path', { class: 'dv-line', d: 'M16 22 L4 -2' }));
      g.appendChild(s('circle', { class: 'dv-hole', cx: 16, cy: 22, r: 2.5 }));
      if (o.failed) g.appendChild(s('path', { class: 'dv-x', d: 'M-18 -26 L18 26 M18 -26 L-18 26' }));
      label(g, o.name, o.sub, 48);
      return g;
    },
    /** 人（ピクトグラム） */
    person(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-person', transform: `translate(${x},${y})` });
      g.appendChild(s('circle', { class: 'dv-body', cx: 0, cy: -20, r: 8 }));
      g.appendChild(s('path', { class: 'dv-body', d: 'M-14 14 V0 Q-14 -9 -5 -9 H5 Q14 -9 14 0 V14 Z' }));
      label(g, o.name, o.sub, 32);
      return g;
    },
    /** 会社（建物） */
    building(x, y, o = {}) {
      const g = s('g', { class: 'dev dev-building', transform: `translate(${x},${y})` });
      g.appendChild(s('rect', { class: 'dv-body', x: -30, y: -36, width: 60, height: 62 }));
      for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) g.appendChild(s('rect', { class: 'dv-unit', x: -22 + c * 16, y: -29 + r * 12, width: 10, height: 7 }));
      g.appendChild(s('rect', { class: 'dv-unit', x: -6, y: 14, width: 12, height: 12 }));
      label(g, o.name, o.sub, 42);
      return g;
    },
    /** パケット（色付きの札） */
    packet(text, color) {
      const g = s('g', { class: 'pkt' });
      const w = Math.max(36, text.length * 7.6 + 14);
      g.appendChild(s('rect', { x: -w / 2, y: -10, width: w, height: 20, rx: 3, fill: color, stroke: '#111', 'stroke-width': 1 }));
      g.appendChild(s('text', { x: 0, y: 4.5, 'text-anchor': 'middle', fill: APL.onColor(color), class: 'pkt-text' }, text));
      return g;
    },
  };

  /* ---------- 斜め上から見た機器（等角の線画） ----------
     世界座標 (x, y, z)：x は画面の右下、y は左下、z は上へ。原点は機器の床の中心。 */
  const K = Math.cos(Math.PI / 6);
  const ip = (x, y, z) => [(x - y) * K, (x + y) * 0.5 - (z || 0)];
  const poly = (pts) => 'M' + pts.map((p) => APL.round(p[0], 2) + ' ' + APL.round(p[1], 2)).join(' L') + ' Z';
  const line = (pts) => 'M' + pts.map((p) => APL.round(p[0], 2) + ' ' + APL.round(p[1], 2)).join(' L');
  /** 直方体（床の中心が原点）。右の面・左の面・上の面を描く */
  function isoBox(g, w, d, hh, z0, cls, ox, oy) {
    const x0 = (ox || 0) - w / 2, x1 = (ox || 0) + w / 2, y0 = (oy || 0) - d / 2, y1 = (oy || 0) + d / 2, z1 = (z0 || 0) + hh;
    const c = cls ? ' ' + cls : '';
    g.appendChild(s('path', { class: 'iso-r' + c, d: poly([ip(x1, y0, z0), ip(x1, y1, z0), ip(x1, y1, z1), ip(x1, y0, z1)]) }));
    g.appendChild(s('path', { class: 'iso-l' + c, d: poly([ip(x0, y1, z0), ip(x1, y1, z0), ip(x1, y1, z1), ip(x0, y1, z1)]) }));
    g.appendChild(s('path', { class: 'iso-t' + c, d: poly([ip(x0, y0, z1), ip(x1, y0, z1), ip(x1, y1, z1), ip(x0, y1, z1)]) }));
  }
  /** 平面 y=Y（左の面）に貼る座標系：u は右、v は下（v = -z） */
  const faceL = (Y) => `matrix(${K} 0.5 0 1 ${APL.round(-Y * K, 2)} ${APL.round(Y * 0.5, 2)})`;
  /** 平面 x=X（右の面）に貼る座標系：u は右（-y）、v は下 */
  const faceR = (X) => `matrix(${K} -0.5 0 1 ${APL.round(X * K, 2)} ${APL.round(X * 0.5, 2)})`;
  /** 平面 z=Z（上の面）に貼る座標系 */
  const faceT = (Z) => `matrix(${K} 0.5 ${-K} 0.5 0 ${-Z})`;
  /** 機器の名前とアドレス。o.label が 'right' なら右横に、ほかは下に置く */
  function isoLabel(g, o, dy) {
    const right = o.label === 'right';
    const x = right ? o.lx || 32 : 0, y = right ? o.ly || -26 : dy, anchor = right ? 'start' : 'middle';
    if (o.name) g.appendChild(s('text', { class: 'iso-name', x, y, 'text-anchor': anchor }, o.name));
    const lines = o.sub ? (Array.isArray(o.sub) ? o.sub : [o.sub]) : [];
    lines.forEach((t, k) => g.appendChild(s('text', { class: 'iso-sub', x, y: y + 17 + k * 15, 'text-anchor': anchor }, t)));
  }
  APL.iso = {
    p: ip,
    K,
    box: isoBox,
    faceL, faceR, faceT,
    /** ノートPC。g.screen に画面の中身を描ける（u: -26..26, v: -40..-8） */
    laptop(x, y, o = {}) {
      const g = s('g', { class: 'iso-dev iso-laptop', transform: `translate(${x},${y})` });
      isoBox(g, 66, 46, 4, 0);
      isoBox(g, 66, 3, 46, 4, 'lid', 0, -21.5);
      const sc = s('g', { transform: faceL(-20) });
      sc.appendChild(s('rect', { class: 'iso-display', x: -29, y: -46, width: 58, height: 38, rx: 1.5 }));
      const screen = s('g', { class: 'iso-screen' });
      sc.appendChild(screen);
      g.appendChild(sc);
      const kb = s('g', { transform: faceT(4) });
      kb.appendChild(s('rect', { class: 'iso-key', x: -27, y: -15, width: 54, height: 21, rx: 1.5 }));
      [-8, -1].forEach((yy) => kb.appendChild(s('path', { class: 'iso-thin', d: `M-24 ${yy} H24` })));
      kb.appendChild(s('rect', { class: 'iso-key', x: -9, y: 10, width: 18, height: 8, rx: 1 }));
      g.appendChild(kb);
      isoLabel(g, o, 48);
      g.screen = screen;
      return g;
    },
    /** アンテナ付きの家庭用ルータ（Wi-Fiのアクセスポイントを兼ねる） */
    wifi(x, y, o = {}) {
      const g = s('g', { class: 'iso-dev iso-wifi', transform: `translate(${x},${y})` });
      isoBox(g, 60, 36, 13, 0);
      [[-20, -12], [20, -12]].forEach(([ax, ay]) => {
        g.appendChild(s('path', { class: 'iso-ant', d: line([ip(ax, ay, 13), ip(ax, ay, 44)]) }));
      });
      const fr = s('g', { transform: faceR(30) });
      for (let k = 0; k < 4; k++) fr.appendChild(s('circle', { class: 'iso-led', cx: -12 + k * 7, cy: -6.5, r: 1.8 }));
      g.appendChild(fr);
      const fl = s('g', { transform: faceL(18) });
      fl.appendChild(s('path', { class: 'iso-thin', d: 'M-22 -6.5 H6' }));
      g.appendChild(fl);
      // 電波
      const w = s('g', { class: 'iso-wave', transform: 'translate(0,-50)' });
      [9, 16, 23].forEach((r) => w.appendChild(s('path', { d: `M${-r * 0.8} ${-r * 0.35} Q0 ${-r * 0.95} ${r * 0.8} ${-r * 0.35}` })));
      g.appendChild(w);
      isoLabel(g, o, 40);
      return g;
    },
    /** ルータ（円筒に4つの矢印） */
    router(x, y, o = {}) {
      const g = s('g', { class: 'iso-dev iso-router', transform: `translate(${x},${y})` });
      const r = 25, hh = 14;
      const rx = r * Math.SQRT2 * K, ry = r * Math.SQRT1_2;
      g.appendChild(s('path', { class: 'iso-r', d: `M${-rx} ${-hh} L${-rx} 0 A${rx} ${ry} 0 0 0 ${rx} 0 L${rx} ${-hh} Z` }));
      g.appendChild(s('ellipse', { class: 'iso-t', cx: 0, cy: -hh, rx, ry }));
      const top = s('g', { transform: faceT(hh), class: 'iso-arrows' });
      // 4つの矢印（2つは中心へ、2つは外へ）
      top.appendChild(s('path', { d: 'M-17 -3 H-5 M-9 -7 L-5 -3 L-9 1  M17 3 H5 M9 -1 L5 3 L9 7  M-3 5 V17 M-7 13 L-3 17 L1 13  M3 -5 V-17 M-1 -13 L3 -17 L7 -13' }));
      g.appendChild(top);
      isoLabel(g, o, 32);
      return g;
    },
    /** サーバ（縦長の箱） */
    server(x, y, o = {}) {
      const g = s('g', { class: 'iso-dev iso-server', transform: `translate(${x},${y})` });
      const H = o.h || 62, units = o.units || 3;
      isoBox(g, 38, 38, H, 0);
      const fl = s('g', { transform: faceL(19) });
      const fr = s('g', { transform: faceR(19) });
      const uh = (H - 8) / units;
      for (let k = 0; k < units; k++) {
        const v = -H + 4 + k * uh;
        fl.appendChild(s('rect', { class: 'iso-unit', x: -15, y: v + 1.5, width: 30, height: uh - 3, rx: 1 }));
        fl.appendChild(s('circle', { class: 'iso-led', cx: -10, cy: v + uh / 2, r: 1.7 }));
        fl.appendChild(s('path', { class: 'iso-thin', d: `M-3 ${v + uh / 2} H11` }));
        fr.appendChild(s('path', { class: 'iso-thin', d: `M-14 ${v + uh} H14` }));
      }
      g.appendChild(fl); g.appendChild(fr);
      if (o.tag) {
        const tp = s('g', { transform: faceT(H) });
        tp.appendChild(s('text', { class: 'iso-tag', x: 0, y: 4, 'text-anchor': 'middle' }, o.tag));
        g.appendChild(tp);
      }
      isoLabel(g, o, 36);
      return g;
    },
    /** 床の板（区域）。x0..x1・y0..y1 は世界座標 */
    plate(x0, x1, y0, y1, label, o = {}) {
      const g = s('g', { class: 'iso-plate' + (o.cls ? ' ' + o.cls : '') });
      g.appendChild(s('path', { class: 'iso-plate-l', d: poly([ip(x0, y1, 0), ip(x1, y1, 0), ip(x1, y1, -5), ip(x0, y1, -5)]) }));
      g.appendChild(s('path', { class: 'iso-plate-r', d: poly([ip(x1, y0, 0), ip(x1, y1, 0), ip(x1, y1, -5), ip(x1, y0, -5)]) }));
      g.appendChild(s('path', { class: 'iso-plate-t', d: poly([ip(x0, y0, 0), ip(x1, y0, 0), ip(x1, y1, 0), ip(x0, y1, 0)]) }));
      if (label) {
        const [lx, ly] = ip(x0, y0, 0);
        g.appendChild(s('text', { class: 'iso-zone', x: lx, y: ly - 10, 'text-anchor': 'middle' }, label));
      }
      return g;
    },
    /** パケットの名札（色の点＋文字） */
    badge(text, color, o = {}) {
      const g = s('g', { class: 'iso-badge' + (o.cls ? ' ' + o.cls : '') });
      const w = Math.max(44, measure(text, o.size || 14) + 30), hh = o.size ? o.size + 14 : 28;
      g.appendChild(s('rect', { class: 'iso-badge-bg', x: -w / 2, y: -hh / 2, width: w, height: hh, rx: hh / 2, style: 'stroke:' + color }));
      g.appendChild(s('circle', { cx: -w / 2 + 13, cy: 0, r: 4.5, fill: color }));
      g.appendChild(s('text', { class: 'iso-badge-t', x: -w / 2 + 23, y: (o.size || 14) * 0.36, style: o.size ? 'font-size:' + o.size + 'px' : null }, text));
      g.w = w;
      return g;
    },
  };
  /** 文字の幅の目安（等幅のゴシック：半角 0.5em・全角 1em） */
  function measure(t, size) {
    let n = 0;
    for (const ch of String(t)) n += /[\u0000-ÿ]/.test(ch) ? 0.5 : 1;
    return n * size;
  }
  APL.measure = measure;

  /* ---------- 簡易グラフ ---------- */
  function niceTicks(min, max, n) {
    const span = max - min || 1;
    const step0 = span / Math.max(1, n);
    const mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const err = step0 / mag;
    const step = (err >= 7.5 ? 10 : err >= 3 ? 5 : err >= 1.5 ? 2 : 1) * mag;
    const out = [];
    for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-9; v += step) out.push(APL.round(v, 10));
    return out;
  }
  APL.niceTicks = niceTicks;
  /**
   * 軸と目盛を描き、座標変換を返す
   * o: {x, y, w, h, xmin, xmax, ymin, ymax, xticks, yticks, fx, fy, xlabel, ylabel}
   */
  APL.axes = function (g, o) {
    const sx = (v) => o.x + ((v - o.xmin) / (o.xmax - o.xmin)) * o.w;
    const sy = (v) => o.y + o.h - ((v - o.ymin) / (o.ymax - o.ymin)) * o.h;
    const yt = o.yticks || niceTicks(o.ymin, o.ymax, 4);
    const xt = o.xticks || niceTicks(o.xmin, o.xmax, 5);
    const fx = o.fx || ((v) => v);
    const fy = o.fy || ((v) => v);
    yt.forEach((v) => {
      g.appendChild(s('line', { class: 'ax-grid', x1: o.x, x2: o.x + o.w, y1: sy(v), y2: sy(v) }));
      g.appendChild(s('text', { class: 'ax-tick', x: o.x - 6, y: sy(v) + 4, 'text-anchor': 'end' }, fy(v)));
    });
    xt.forEach((v) => {
      g.appendChild(s('text', { class: 'ax-tick', x: sx(v), y: o.y + o.h + 16, 'text-anchor': 'middle' }, fx(v)));
    });
    g.appendChild(s('line', { class: 'ax-base', x1: o.x, x2: o.x + o.w, y1: o.y + o.h, y2: o.y + o.h }));
    g.appendChild(s('line', { class: 'ax-base', x1: o.x, x2: o.x, y1: o.y, y2: o.y + o.h }));
    if (o.xlabel) g.appendChild(s('text', { class: 'ax-label', x: o.x + o.w, y: o.y + o.h + 34, 'text-anchor': 'end' }, o.xlabel));
    if (o.ylabel) g.appendChild(s('text', { class: 'ax-label', x: o.x, y: o.y - 10, 'text-anchor': 'start' }, o.ylabel));
    return { sx, sy };
  };
  /** 折れ線パス */
  APL.linePath = function (pts) {
    return pts.map((p, k) => (k ? 'L' : 'M') + APL.round(p[0], 2) + ' ' + APL.round(p[1], 2)).join(' ');
  };

  /* ---------- ツールチップ ---------- */
  let tipEl = null;
  APL.tip = {
    show(evt, html) {
      if (!tipEl) {
        tipEl = APL.h('div', { class: 'tip', role: 'tooltip' });
        document.body.appendChild(tipEl);
      }
      tipEl.innerHTML = html;
      tipEl.style.display = 'block';
      const r = tipEl.getBoundingClientRect();
      let x = evt.clientX + 14, y = evt.clientY + 14;
      if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - 14;
      if (y + r.height > window.innerHeight - 8) y = evt.clientY - r.height - 14;
      tipEl.style.left = x + 'px';
      tipEl.style.top = y + 'px';
    },
    hide() { if (tipEl) tipEl.style.display = 'none'; },
  };

  /* ---------- 小さな部品 ---------- */
  /** ラベル付きスライダー */
  APL.slider = function (o) {
    const h = APL.h;
    const out = h('output', { class: 'sl-val' });
    const inp = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 1, value: o.value });
    const fmt = o.fmt || ((v) => v);
    const update = () => { out.textContent = fmt(Number(inp.value)); };
    inp.addEventListener('input', () => { update(); o.onInput && o.onInput(Number(inp.value)); });
    update();
    const el = h('label', { class: 'sl' }, h('span', { class: 'sl-name' }, o.label), inp, out);
    el.input = inp;
    el.set = (v) => { inp.value = v; update(); };
    return el;
  };
  /** 選択肢ボタン群（ラジオの見た目をボタンに） */
  APL.segmented = function (o) {
    const h = APL.h;
    const name = 'seg' + Math.random().toString(36).slice(2, 8);
    const wrap = h('div', { class: 'seg', role: 'radiogroup', 'aria-label': o.label || '' });
    o.items.forEach((it) => {
      const id = name + '_' + it.value;
      const inp = h('input', { type: 'radio', name, id, value: it.value, checked: it.value === o.value });
      inp.addEventListener('change', () => o.onChange && o.onChange(it.value));
      wrap.appendChild(inp);
      wrap.appendChild(h('label', { for: id }, it.label));
    });
    wrap.value = () => (wrap.querySelector('input:checked') || {}).value;
    return wrap;
  };
  /** 数値入力 */
  APL.num = function (o) {
    const h = APL.h;
    const inp = h('input', { type: 'number', value: o.value, min: o.min, max: o.max, step: o.step || 1, style: o.width ? { width: o.width } : null });
    inp.addEventListener('input', () => { const v = Number(inp.value); if (!Number.isNaN(v)) o.onInput && o.onInput(v); });
    const el = h('label', { class: 'numfield' }, h('span', null, o.label), inp, o.unit ? h('span', { class: 'muted small' }, o.unit) : null);
    el.input = inp;
    el.get = () => Number(inp.value);
    return el;
  };
  /** タブ（平らな切り替え） */
  APL.tabs = function (items, onChange, initial) {
    const h = APL.h;
    const bar = h('div', { class: 'tabs', role: 'tablist' });
    const body = h('div', { class: 'tab-body' });
    const btns = items.map((it) => {
      const b = h('button', { type: 'button', role: 'tab', class: 'tab', 'aria-selected': 'false', onclick: () => select(it.id) }, it.label);
      bar.appendChild(b);
      return b;
    });
    let cleanup = null;
    function select(id) {
      items.forEach((it, k) => btns[k].setAttribute('aria-selected', it.id === id ? 'true' : 'false'));
      if (cleanup && cleanup.destroy) cleanup.destroy();
      APL.clear(body);
      const it = items.find((x) => x.id === id);
      cleanup = it.render(body) || null;
      onChange && onChange(id);
      if (APL.labFrame && APL.labFrame.sync) APL.labFrame.sync();
    }
    const el = h('div', null, bar, body);
    select(initial || items[0].id);
    el.select = select;
    el.destroy = () => { if (cleanup && cleanup.destroy) cleanup.destroy(); };
    return el;
  };
  /** 表 */
  APL.table = function (head, rows, o = {}) {
    const h = APL.h;
    return h('table', { class: 't' + (o.cls ? ' ' + o.cls : '') },
      head ? h('thead', h('tr', head.map((c) => h('th', c)))) : null,
      h('tbody', rows.map((r) => {
        const cells = Array.isArray(r) ? r : r.cells;
        return h('tr', { class: r.cls || null }, cells.map((c) => (c instanceof Node ? h('td', c) : h('td', { html: c == null ? '' : String(c) }))));
      })));
  };
})();
