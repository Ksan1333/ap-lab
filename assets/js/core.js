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

  /* ---------- ステップ操作（前へ／次へ／自動再生） ---------- */
  /**
   * opts.total(): ステップ数
   * opts.onStep(i, dir): 描画（dir=1 進む, -1 戻る, 0 ジャンプ）
   * opts.title(i): 現在ステップの見出し
   * opts.delay(i): 自動再生の待ち時間(ms)
   */
  APL.stepper = function (opts) {
    const h = APL.h;
    let i = 0, timer = null;
    const status = h('span', { class: 'st-status', 'aria-live': 'polite' });
    const bFirst = h('button', { class: 'btn', type: 'button', onclick: () => go(0, 0) }, '最初から');
    const bPrev = h('button', { class: 'btn', type: 'button', onclick: () => go(i - 1, -1) }, '前へ');
    const bNext = h('button', { class: 'btn primary', type: 'button', onclick: () => go(i + 1, 1) }, '次へ');
    const bPlay = h('button', { class: 'btn', type: 'button', 'aria-pressed': 'false', onclick: () => (timer ? stop() : play()) }, '自動再生');
    const el = h('div', { class: 'stepper' }, h('div', { class: 'st-buttons' }, bFirst, bPrev, bNext, bPlay), status);

    function refresh() {
      const n = opts.total();
      bPrev.disabled = i <= 0;
      bFirst.disabled = i <= 0;
      bNext.disabled = i >= n - 1;
      status.textContent = (i + 1) + ' / ' + n + '　' + (opts.title ? opts.title(i) : '');
    }
    function go(j, dir) {
      const n = opts.total();
      j = APL.clamp(j, 0, n - 1);
      if (dir !== 0 && j === i) { if (j >= n - 1) stop(); return; }
      i = j;
      refresh();
      opts.onStep(i, dir);
      if (i >= n - 1) stop();
    }
    function play() {
      if (i >= opts.total() - 1) go(0, 0);
      bPlay.textContent = '停止';
      bPlay.setAttribute('aria-pressed', 'true');
      const tick = () => {
        timer = setTimeout(() => {
          if (i >= opts.total() - 1) { stop(); return; }
          go(i + 1, 1);
          if (timer) tick();
        }, opts.delay ? opts.delay(i) : 1600);
      };
      tick();
    }
    function stop() {
      clearTimeout(timer);
      timer = null;
      bPlay.textContent = '自動再生';
      bPlay.setAttribute('aria-pressed', 'false');
    }
    function onKey(e) {
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1, 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1, -1); }
    }
    return {
      el,
      get index() { return i; },
      go,
      next: () => go(i + 1, 1),
      prev: () => go(i - 1, -1),
      reset() { stop(); i = 0; refresh(); opts.onStep(0, 0); },
      stop,
      refresh,
      bindKeys(root) { root.addEventListener('keydown', onKey); },
    };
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
