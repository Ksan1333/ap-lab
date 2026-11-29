/* オフラインで使う：ダウンロード・更新・削除（ページ側）
   一覧は offline.json（ファイルごとの大きさとハッシュ）と version.json（グループごとの版）。
   どちらも tools/build_offline.py で作る。キャッシュの読み出しは sw.js が行う。 */
(function () {
  'use strict';
  const h = APL.h;
  const PACK = 'apl-pack', RT = 'apl-rt', STAGE = 'apl-stage';
  const base = new URL('./', location.href).href;
  const supported = /^https?:$/.test(location.protocol) && 'serviceWorker' in navigator && 'caches' in window;
  const conn = navigator.connection || null;
  const MB = (b) => (b >= 1048576 ? APL.round(b / 1048576, 1) + 'MB' : Math.max(1, Math.round(b / 1024)) + 'KB');

  const blank = () => ({ groups: {}, auto: true, lastCheck: 0 });
  const state = () => { const s = APL.store.get('offline', null); return s && s.groups ? s : blank(); };
  const save = (s) => APL.store.set('offline', s);
  const has = (s, id) => !!(s.groups[id] && s.groups[id].ver);
  const onCellular = () => !!(conn && (conn.type === 'cellular' || conn.saveData));

  function net(path) {
    return fetch(path + (path.indexOf('?') < 0 ? '?' : '&') + 'apl-net=' + Date.now(), { cache: 'no-store' });
  }
  const getVersion = () => net('version.json').then((r) => { if (!r.ok) throw new Error('version.json ' + r.status); return r.json(); });
  const getManifest = () => net('offline.json').then((r) => { if (!r.ok) throw new Error('offline.json ' + r.status); return r.json(); });

  function register() {
    if (!supported) return;
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  /* ダウンロード（差分だけ）。ids は 'core' や回のID。途中で失敗しても、それまでの一式は壊さない */
  async function download(ids, onProgress) {
    const man = await getManifest();
    const st = state();
    const want = man.groups.filter((g) => ids.indexOf(g.id) >= 0);
    const todo = [];
    want.forEach((g) => {
      const old = (st.groups[g.id] || {}).files || {};
      g.files.forEach((f) => { if (old[f[0]] !== f[2]) todo.push({ p: f[0], size: f[1] }); });
    });
    const total = todo.reduce((n, f) => n + f.size, 0);
    let done = 0, bytes = 0;
    onProgress && onProgress({ done, n: todo.length, bytes, total });
    await caches.delete(STAGE);
    const stage = await caches.open(STAGE);
    const queue = todo.slice();
    const worker = async () => {
      while (queue.length) {
        const f = queue.shift();
        const res = await net(f.p);
        if (!res.ok) throw new Error(f.p + ' を読み込めませんでした（' + res.status + '）');
        await stage.put(base + f.p, res);
        done++; bytes += f.size;
        onProgress && onProgress({ done, n: todo.length, bytes, total });
      }
    };
    await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
    const pack = await caches.open(PACK);
    for (const f of todo) await pack.put(base + f.p, await stage.match(base + f.p));
    for (const g of want) {
      const now = new Set(g.files.map((f) => f[0]));
      for (const p of Object.keys((st.groups[g.id] || {}).files || {})) if (!now.has(p)) await pack.delete(base + p);
    }
    await caches.delete(STAGE);
    want.forEach((g) => {
      const files = {};
      g.files.forEach((f) => { files[f[0]] = f[2]; });
      st.groups[g.id] = { ver: g.ver, files, size: g.files.reduce((n, f) => n + f[1], 0) };
    });
    st.date = man.date; st.at = Date.now(); st.lastCheck = Date.now();
    delete st.lost;
    save(st);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return { n: todo.length, bytes };
  }

  async function removeAll() {
    await Promise.all([PACK, RT, STAGE].map((c) => caches.delete(c)));
    const st = state();
    save(Object.assign(blank(), { auto: st.auto }));
  }

  /* 更新があるグループ（ダウンロード済みのものだけ） */
  async function checkUpdate() {
    const v = await getVersion();
    const st = state();
    st.lastCheck = Date.now();
    save(st);
    const ids = Object.keys(st.groups).filter((id) => has(st, id) && v.groups[id] && v.groups[id].ver !== st.groups[id].ver);
    return { ids, date: v.date, v };
  }

  /* 保存したはずのキャッシュが消えていないか（ブラウザの容量不足などで消えることがある） */
  async function verify() {
    if (!supported) return true;
    const st = state();
    if (!has(st, 'core')) return true;
    const pack = await caches.open(PACK);
    const ok = !!(await pack.match(base + 'index.html'));
    if (!ok) { save(Object.assign(blank(), { auto: st.auto, lost: Date.now() })); }
    return ok;
  }

  /* ---------- 起動時：1日1回だけ更新を確認し、あればお知らせを出す ---------- */
  async function autoCheck() {
    if (!supported) return;
    if (!(await verify())) { showBar('ダウンロードしたデータが、ブラウザによって消されていました。「データと出典」からもう一度ダウンロードしてください。', null); return; }
    const st = state();
    if (!has(st, 'core') || st.auto === false || !navigator.onLine || onCellular()) return;
    if (Date.now() - (st.lastCheck || 0) < 20 * 3600 * 1000) return;
    try {
      const r = await checkUpdate();
      if (r.ids.length) showBar('サイトが更新されています（ダウンロードしたデータは前の版です）。', r.ids);
    } catch (e) { /* オフラインなど。何もしない */ }
  }

  function showBar(text, ids) {
    const old = document.querySelector('.update-bar');
    if (old) old.remove();
    const msg = h('span', null, text);
    const bar = h('div', { class: 'update-bar', role: 'status' }, msg);
    const close = h('button', { class: 'btn small quiet', type: 'button', onclick: () => bar.remove() }, 'あとで');
    if (ids) {
      const go = h('button', { class: 'btn small primary', type: 'button', onclick: async () => {
        if (onCellular() && !window.confirm('今はモバイル回線のようです。データ通信を使って更新しますか？')) return;
        go.disabled = true; close.disabled = true;
        try {
          await download(ids, (p) => { msg.textContent = '更新しています… ' + MB(p.bytes) + ' / ' + MB(p.total); });
          msg.textContent = '更新しました。再読み込みすると新しい版になります。';
          go.remove(); close.remove();
          bar.appendChild(h('button', { class: 'btn small primary', type: 'button', onclick: () => location.reload() }, '再読み込み'));
        } catch (e) {
          msg.textContent = '更新できませんでした：' + e.message;
          go.disabled = false; close.disabled = false;
        }
      } }, '更新する');
      bar.appendChild(go);
    }
    bar.appendChild(close);
    const header = document.querySelector('header');
    if (header && header.parentNode) header.parentNode.insertBefore(bar, header.nextSibling);
    else document.body.insertBefore(bar, document.body.firstChild);
  }

  /* ---------- ホーム画面に追加 ---------- */
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; document.querySelectorAll('.install-btn').forEach((b) => { b.hidden = false; }); });
  const standalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  /* ---------- 「データと出典」の節 ---------- */
  function section() {
    const sec = h('section', { class: 'sec', id: 'offline' }, h('h2', null, 'オフラインで使う（データ通信なし）'),
      h('p', { class: 'prose' }, 'Wi-Fiにつないでいるときにダウンロードしておくと、外ではデータ通信を使わずに、教科書・実験室・演習・過去問・記録のすべてが使えます。ダウンロードしたものは、この端末のこのブラウザの中に保存されます。'));
    if (!supported) {
      sec.appendChild(h('p', { class: 'note' }, 'この開き方ではオフライン機能を使えません（ファイルを直接開いている場合や、古いブラウザの場合）。GitHub Pages の https:// のURLで開いてください。'));
      return sec;
    }
    const st0 = state();
    if (st0.lost) sec.appendChild(h('p', { class: 'err' }, 'ダウンロードしたデータが、ブラウザによって消されていました（容量不足のときなどに起こります）。もう一度ダウンロードしてください。'));
    const list = h('div', { class: 'off-list' }, h('p', { class: 'muted small' }, '一覧を読み込んでいます…'));
    const bar = h('progress', { class: 'off-prog', max: 1, value: 0, hidden: true });
    const msg = h('p', { class: 'note', 'aria-live': 'polite' });
    const dlBtn = h('button', { class: 'btn primary', type: 'button', disabled: true }, 'ダウンロード');
    const upBtn = h('button', { class: 'btn', type: 'button' }, '更新を確認');
    const rmBtn = h('button', { class: 'btn quiet', type: 'button' }, 'ダウンロードしたデータを削除');
    const storage = h('p', { class: 'small muted' });
    const auto = h('input', { type: 'checkbox', checked: st0.auto !== false });
    auto.addEventListener('change', () => { const s = state(); s.auto = auto.checked; save(s); });
    const inst = h('button', { class: 'btn install-btn', type: 'button', hidden: !installEvt, onclick: async () => {
      if (!installEvt) return;
      installEvt.prompt();
      try { await installEvt.userChoice; } catch (e) { /* noop */ }
      installEvt = null;
      inst.hidden = true;
    } }, 'ホーム画面に追加');
    sec.appendChild(list);
    sec.appendChild(h('div', { class: 'row' }, dlBtn, upBtn, rmBtn));
    sec.appendChild(bar);
    sec.appendChild(msg);
    sec.appendChild(storage);
    sec.appendChild(h('label', { class: 'check small', style: { marginTop: '6px' } }, auto, '1日1回、更新があるかを自動で確認する（数KBの通信です。モバイル回線と分かるときは確認しません）'));
    sec.appendChild(h('div', { class: 'row', style: { marginTop: '10px' } }, inst,
      h('span', { class: 'small muted' }, standalone() ? 'いまホーム画面から開いています。' : 'ホーム画面に追加すると、アプリのように開けて、データも消されにくくなります。')));
    sec.appendChild(h('ul', { class: 'small prose' },
      h('li', null, 'Androidの Chrome：右上のメニュー →「ホーム画面に追加」（上のボタンが出ていればそれでも追加できます）。'),
      h('li', null, 'iPhone・iPadの Safari：共有ボタン →「ホーム画面に追加」。Safariは、しばらく開かないとダウンロードしたデータを消すことがあるので、ホーム画面に追加して使ってください。'),
      h('li', null, '回答の記録とブックマークは、ダウンロードとは別に保存されています。ダウンロードしたデータを削除しても消えません。')));

    let vers = null;
    const boxes = {};
    function draw() {
      const st = state();
      APL.clear(list);
      const groups = vers ? Object.keys(vers.groups) : Object.keys(st.groups);
      if (!groups.length) { list.appendChild(h('p', { class: 'muted small' }, 'オンラインのときに一覧を表示します。')); return; }
      const rows = groups.map((id) => {
        const g = vers ? vers.groups[id] : st.groups[id];
        const mine = st.groups[id];
        const done = has(st, id);
        const stale = done && vers && vers.groups[id] && vers.groups[id].ver !== mine.ver;
        const cb = h('input', { type: 'checkbox', checked: id === 'core' || !done || !!stale, disabled: id === 'core' });
        boxes[id] = cb;
        cb.addEventListener('change', total);
        const label = id === 'core' ? '本体（ページ・教科書・実験室・演習・解説・フォント）' : '過去問の画像 ' + APL.freq.examShort(id);
        return h('label', { class: 'off-row' + (done ? ' done' : '') }, cb,
          h('span', { class: 'off-name' }, label),
          h('span', { class: 'off-size' }, MB(g.size)),
          h('span', { class: 'off-st' + (stale ? ' stale' : done ? ' ok' : '') }, stale ? '更新あり' : done ? 'ダウンロード済み' : '未ダウンロード'));
      });
      list.appendChild(h('div', { class: 'off-rows' }, rows));
      list.appendChild(h('p', { class: 'row small', style: { margin: '10px 0 14px' } },
        h('button', { class: 'btn small', type: 'button', onclick: () => { Object.values(boxes).forEach((b) => { b.checked = true; }); total(); } }, 'すべて選ぶ'),
        h('button', { class: 'btn small quiet', type: 'button', onclick: () => { Object.keys(boxes).forEach((k) => { if (k !== 'core') boxes[k].checked = false; }); total(); } }, '画像を外す'),
        st.date ? h('span', { class: 'muted' }, 'ダウンロードした版：' + st.date + (vers && vers.date !== st.date ? '（最新：' + vers.date + '）' : '')) : null));
      total();
    }
    function total() {
      const st = state();
      const ids = Object.keys(boxes).filter((k) => boxes[k].checked);
      let sz = 0, need = 0;
      ids.forEach((id) => {
        const g = vers ? vers.groups[id] : st.groups[id];
        const fresh = has(st, id) && (!vers || vers.groups[id].ver === st.groups[id].ver);
        if (g && !fresh) { sz += g.size; need++; }
      });
      dlBtn.disabled = !vers || !need;
      rmBtn.disabled = !Object.keys(st.groups).some((id) => has(st, id));
      dlBtn.textContent = need ? 'ダウンロード（最大 ' + MB(sz) + '）' : 'ダウンロード済み';
    }
    async function showStorage() {
      const st = state();
      const parts = [];
      if (navigator.storage && navigator.storage.estimate) {
        try { const e = await navigator.storage.estimate(); parts.push('このサイトの保存量：' + MB(e.usage || 0) + '（ブラウザが使える上限の目安：' + MB(e.quota || 0) + '）'); } catch (e) { /* noop */ }
      }
      if (has(st, 'core') && navigator.storage && navigator.storage.persisted) {
        try { parts.push((await navigator.storage.persisted()) ? '容量不足でも自動では消されない設定です。' : '容量不足のときに消される可能性があります（ホーム画面に追加すると保護されやすくなります）。'); } catch (e) { /* noop */ }
      }
      storage.textContent = parts.join('　');
    }
    async function load() {
      try { vers = await getVersion(); } catch (e) { vers = null; }
      draw();
      showStorage();
    }
    dlBtn.addEventListener('click', async () => {
      const ids = Object.keys(boxes).filter((k) => boxes[k].checked);
      if (onCellular() && !window.confirm('今はモバイル回線のようです。データ通信を使ってダウンロードしますか？（Wi-Fiでのダウンロードをおすすめします）')) return;
      [dlBtn, upBtn, rmBtn].forEach((b) => { b.disabled = true; });
      bar.hidden = false;
      try {
        const r = await download(ids, (p) => {
          bar.max = p.total || 1; bar.value = p.bytes;
          msg.textContent = 'ダウンロードしています… ' + MB(p.bytes) + ' / ' + MB(p.total) + '（' + p.done + ' / ' + p.n + 'ファイル）';
        });
        msg.textContent = r.n ? 'ダウンロードしました（' + r.n + 'ファイル・' + MB(r.bytes) + '）。これで、外でもデータ通信なしで使えます。' : '変更はありませんでした。';
      } catch (e) {
        msg.textContent = 'ダウンロードできませんでした：' + e.message + '。通信の良いところで、もう一度押してください（済んだ分は保存されません）。';
      }
      [upBtn, rmBtn].forEach((b) => { b.disabled = false; });
      bar.hidden = true;
      await load();
    });
    upBtn.addEventListener('click', async () => {
      msg.textContent = '確認しています…';
      try {
        const st = state();
        if (!has(st, 'core')) { await load(); msg.textContent = 'まだダウンロードしていません。'; return; }
        const r = await checkUpdate();
        await load();
        msg.textContent = r.ids.length ? '更新があります（' + r.date + '版）。「ダウンロード」を押すと、変わったファイルだけを取り込みます。' : '最新の版です（' + r.date + '版）。';
      } catch (e) { msg.textContent = '確認できませんでした（オフラインの可能性があります）。'; }
    });
    rmBtn.addEventListener('click', async () => {
      if (!window.confirm('ダウンロードしたデータ（ページ・画像）を削除します。回答の記録とブックマークは消えません。よろしいですか？')) return;
      await removeAll();
      msg.textContent = '削除しました。';
      await load();
    });
    load();
    return sec;
  }

  APL.offline = { supported, register, download, removeAll, checkUpdate, autoCheck, section, state };
  register();
})();
