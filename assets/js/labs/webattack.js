/* Webアプリへの攻撃と対策（実行はしない。文字列の解釈だけを見せる） */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s;
  const USERS = [{ id: 'admin', pw: 's3cret!' }, { id: 'sato', pw: 'pass1234' }];

  /* ---- ごく小さなWHERE句の評価器（=, AND, OR, かっこ, 文字列, 列名 id/pw, -- コメント） ---- */
  function tokenize(src) {
    const out = [];
    let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (src.startsWith('--', i)) break;
      if (c === "'") {
        let j = i + 1, v = '';
        for (;;) {
          if (j >= src.length) throw new Error('文字列が閉じていない');
          if (src[j] === "'") { if (src[j + 1] === "'") { v += "'"; j += 2; continue; } break; }
          v += src[j++];
        }
        out.push({ t: 'str', v }); i = j + 1; continue;
      }
      if (c === '=' || c === '(' || c === ')') { out.push({ t: c }); i++; continue; }
      const m = /^[A-Za-z_]\w*/.exec(src.slice(i));
      if (m) { const w = m[0].toUpperCase(); out.push(w === 'AND' || w === 'OR' ? { t: w } : { t: 'id', v: m[0].toLowerCase() }); i += m[0].length; continue; }
      const n = /^\d+/.exec(src.slice(i));
      if (n) { out.push({ t: 'str', v: n[0] }); i += n[0].length; continue; }
      throw new Error('解釈できない記号 ' + c);
    }
    return out;
  }
  function evalWhere(src, row) {
    const tk = tokenize(src);
    let p = 0;
    const peek = () => tk[p], eat = (t) => { if (!tk[p] || tk[p].t !== t) throw new Error('構文エラー'); return tk[p++]; };
    const operand = () => { const x = tk[p++]; if (!x) throw new Error('構文エラー'); if (x.t === 'str') return x.v; if (x.t === 'id') { if (!(x.v in row)) throw new Error('列 ' + x.v + ' はない'); return row[x.v]; } throw new Error('構文エラー'); };
    function factor() { if (peek() && peek().t === '(') { p++; const v = expr(); eat(')'); return v; } const a = operand(); eat('='); const b = operand(); return a === b; }
    function term() { let v = factor(); while (peek() && peek().t === 'AND') { p++; const r = factor(); v = v && r; } return v; }
    function expr() { let v = term(); while (peek() && peek().t === 'OR') { p++; const r = term(); v = v || r; } return v; }
    const v = expr();
    if (p !== tk.length) throw new Error('構文エラー');
    return v;
  }

  APL.registerLab('webattack', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'sqli', label: 'SQLインジェクション', render: sqliTab },
        { id: 'xss', label: 'クロスサイトスクリプティング', render: xssTab },
        { id: 'csrf', label: 'CSRF', render: csrfTab },
      ]);
      root.appendChild(tabs);
      root.appendChild(h('p', { class: 'note', style: { marginTop: '12px' } }, 'このページでは入力を実行せず、サーバやブラウザがどう解釈するかを文字で示すだけです。'));
      return tabs;
    },
    points: '<ul>' +
      '<li><b class="key">SQLインジェクション</b>：入力値を文字列連結でSQLに埋め込むと、入力がSQLの命令として解釈される。対策は<b class="key">プレースホルダ</b>（バインド機構）。</li>' +
      '<li><b class="key">クロスサイトスクリプティング（XSS）</b>：利用者の入力をそのままHTMLに出力すると、スクリプトが他の利用者のブラウザで動く。対策は出力時の<b class="key">エスケープ</b>（&lt; → &amp;lt; など）、Cookie の HttpOnly 属性、CSP。</li>' +
      '<li><b class="key">CSRF</b>：ログイン中の利用者に、罠のページから意図しない要求（送金・書込み）を送らせる。対策は<b class="key">推測できないトークン</b>の照合、SameSite 属性、重要な操作での再認証。</li>' +
      '<li>OSコマンドインジェクション（入力がシェルで実行される）、ディレクトリトラバーサル（../ でファイルを読まれる）も入力値の検証不足が原因。</li>' +
      '<li>WAF は通信内容を検査して攻撃を遮断する。アプリケーションの脆弱性そのものを直すわけではない。</li>' +
      '</ul>',
  });

  function sqliTab(el) {
    let safe = false;
    const id = h('input', { type: 'text', value: "admin' --", style: { width: '14em' }, 'aria-label': 'ユーザID' });
    const pw = h('input', { type: 'text', value: '', style: { width: '14em' }, 'aria-label': 'パスワード' });
    const out = h('div');
    [id, pw].forEach((x) => x.addEventListener('input', draw));
    el.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: '作り方', value: 'concat', items: [{ value: 'concat', label: '文字列連結（脆弱）' }, { value: 'bind', label: 'プレースホルダ（対策）' }], onChange: (v) => { safe = v === 'bind'; draw(); } })));
    el.appendChild(h('div', { class: 'grid2' },
      h('div', { class: 'panel stack' }, h('h3', null, 'ログイン画面'),
        h('label', { class: 'numfield' }, 'ユーザID', id), h('label', { class: 'numfield' }, 'パスワード', pw),
        h('div', { class: 'row' },
          h('button', { class: 'btn small', type: 'button', onclick: () => { id.value = "admin' --"; pw.value = ''; draw(); } }, '例1：以降をコメントにする'),
          h('button', { class: 'btn small', type: 'button', onclick: () => { id.value = 'x'; pw.value = "' OR '1'='1"; draw(); } }, "例2：' OR '1'='1"),
          h('button', { class: 'btn small', type: 'button', onclick: () => { id.value = 'sato'; pw.value = 'pass1234'; draw(); } }, '正しい入力'))),
      out));
    function draw() {
      APL.clear(out);
      const box = h('div', { class: 'panel' }, h('h3', null, 'サーバが作るSQL'));
      out.appendChild(box);
      if (!safe) {
        const sql = "SELECT * FROM users WHERE id = '" + id.value + "' AND pw = '" + pw.value + "'";
        const where = sql.slice(sql.indexOf('WHERE') + 6);
        const pre = h('pre', { class: 'md', style: { whiteSpace: 'pre-wrap' } });
        pre.appendChild(document.createTextNode("SELECT * FROM users WHERE id = '"));
        pre.appendChild(h('mark', { style: { background: id.value.includes("'") ? 'var(--ng-2)' : 'var(--marker)' } }, id.value));
        pre.appendChild(document.createTextNode("' AND pw = '"));
        pre.appendChild(h('mark', { style: { background: pw.value.includes("'") ? 'var(--ng-2)' : 'var(--marker)' } }, pw.value));
        pre.appendChild(document.createTextNode("'"));
        box.appendChild(pre);
        box.appendChild(h('p', { class: 'small muted' }, '色付き部分が入力値。赤は、入力に含まれる「\'」で文字列が閉じられ、残りがSQLの命令として解釈されている部分です。'));
        let result;
        try {
          const hit = USERS.find((u) => evalWhere(where, u));
          result = hit ? h('div', { class: 'stopmsg' }, (hit.id === id.value && hit.pw === pw.value) ? 'ログイン成功：' + hit.id : 'パスワードを知らないのに ' + hit.id + ' としてログインできてしまった（攻撃成立）') : h('div', { class: 'okmsg' }, 'ログイン失敗（該当する利用者なし）');
          if (hit && hit.id === id.value && hit.pw === pw.value) result.className = 'okmsg';
        } catch (e) {
          result = h('div', { class: 'stopmsg' }, 'SQLの構文エラー：' + e.message + '。エラー文が画面に出ると、攻撃者に手がかりを与えます。');
        }
        box.appendChild(result);
      } else {
        box.appendChild(h('pre', { class: 'md' }, 'SELECT * FROM users WHERE id = ? AND pw = ?'));
        box.appendChild(APL.table(['?', '割り当てる値（ただの文字列として扱う）'], [['1つ目', APL.esc(id.value)], ['2つ目', APL.esc(pw.value)]]));
        const hit = USERS.find((u) => u.id === id.value && u.pw === pw.value);
        box.appendChild(h('div', { class: hit ? 'okmsg' : 'okmsg' }, hit ? 'ログイン成功：' + hit.id : 'ログイン失敗：「\'」も含めて、入力全体がIDやパスワードの文字として比較されるので、命令にはなりません'));
      }
    }
    draw();
  }

  function xssTab(el) {
    let esc = false;
    const inp = h('input', { type: 'text', value: '<script>送信(document.cookie)</script>', style: { width: '100%' }, 'aria-label': 'コメント' });
    const out = h('div');
    inp.addEventListener('input', draw);
    el.appendChild(h('div', { class: 'toolbar' }, APL.segmented({ label: '出力', value: 'raw', items: [{ value: 'raw', label: 'そのまま出力（脆弱）' }, { value: 'esc', label: 'エスケープして出力（対策）' }], onChange: (v) => { esc = v === 'esc'; draw(); } })));
    el.appendChild(h('div', { class: 'panel' }, h('h3', null, '掲示板への書込み'), inp,
      h('div', { class: 'row', style: { marginTop: '8px' } },
        h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '<script>送信(document.cookie)</script>'; draw(); } }, 'scriptタグ'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '<img src="x" onerror="送信(document.cookie)">'; draw(); } }, 'イベント属性'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { inp.value = '明日の勉強会は10時からです'; draw(); } }, '普通の文'))));
    el.appendChild(out);
    function draw() {
      const v = inp.value;
      const outHtml = esc ? APL.esc(v) : v;
      const danger = !esc && /<\s*script|on\w+\s*=|javascript:/i.test(v);
      APL.clear(out).appendChild(h('div', { class: 'grid2', style: { marginTop: '12px' } },
        h('div', { class: 'panel' }, h('h3', null, 'サーバが返すHTML'), h('pre', { class: 'md' }, '<p>' + outHtml + '</p>')),
        h('div', { class: 'panel' }, h('h3', null, '閲覧した人のブラウザでは'),
          danger ? h('div', { class: 'stopmsg' }, 'タグとして解釈され、スクリプトが実行される。閲覧者のCookie（セッションID）が攻撃者に送られ、なりすましに使われる') :
            h('div', { class: 'okmsg' }, esc && /[<>&"']/.test(v) ? '「<」が「&lt;」に置き換わっているので、タグではなく文字として表示される' : 'ただの文字として表示される'),
          h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, '書き込んだ人ではなく、ページを見た別の人が被害を受けるのがXSSの特徴です（格納型）。'))));
    }
    draw();
  }

  function csrfTab(el) {
    let token = false;
    const fig = h('div', { class: 'canvas scroll' });
    const note = h('div', { class: 'explain' });
    const STEPS = [
      { t: '銀行サイトにログイン', a: [[0, 1, 'ログイン'], [1, 0, 'セッションCookie']], d: '利用者が銀行サイトにログインし、ブラウザにセッションCookieが保存されます。' },
      { t: 'ログインしたまま罠サイトを見る', a: [[0, 2, 'ページを表示'], [2, 0, '罠のページ']], d: '別のタブで、攻撃者の用意した罠サイトを開いてしまいます。' },
      { t: '罠のページが送金フォームを自動送信', a: [[0, 1, '送金リクエスト（攻撃者の口座へ）＋Cookie']], d: '罠のページには、銀行の送金フォームを自動で送信する仕組みが仕込まれています。ブラウザは銀行宛ての要求に<b>Cookieを自動で付けて</b>送ります。' },
      { t: '銀行の判断', a: [], verdict: true, d: '' },
    ];
    const stepper = APL.stepper({ total: () => STEPS.length, title: (i) => STEPS[i].t, onStep: draw, delay: () => 2200 });
    el.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', onchange: (e) => { token = e.target.checked; stepper.reset(); } }), '対策：送金フォームにトークンを埋め込み、照合する')));
    el.appendChild(stepper.el);
    el.appendChild(fig);
    el.appendChild(h('div', { style: { marginTop: '10px' } }, note));
    function draw(i) {
      const lanes = [['利用者のブラウザ', 110], ['銀行サイト', 400], ['罠サイト', 650]];
      const svg = s('svg', { viewBox: '0 0 760 320', style: 'min-width:600px', role: 'img', 'aria-label': 'CSRFの流れ' });
      svg.appendChild(s('defs', null, s('marker', { id: 'arw2', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, s('path', { d: 'M0 0 L10 5 L0 10 Z', fill: 'var(--ink)' }))));
      lanes.forEach(([n, x], k) => {
        svg.appendChild(s('text', { x, y: 22, 'text-anchor': 'middle', class: 'svg-text b' }, n));
        svg.appendChild(s('line', { x1: x, x2: x, y1: 32, y2: 310, stroke: k === 2 ? 'var(--ng)' : '#9a9a9a', 'stroke-dasharray': '4 4' }));
      });
      let y = 60;
      for (let k = 0; k <= i; k++) {
        STEPS[k].a.forEach(([from, to, label]) => {
          const x1 = lanes[from][1], x2 = lanes[to][1];
          const cur = k === i;
          svg.appendChild(s('line', { x1, x2: x2 + (x2 > x1 ? -4 : 4), y1: y, y2: y, stroke: cur ? 'var(--ink)' : '#b5b5b5', 'stroke-width': cur ? 2.4 : 1.5, 'marker-end': 'url(#arw2)' }));
          svg.appendChild(s('text', { x: (x1 + x2) / 2, y: y - 7, 'text-anchor': 'middle', class: 'svg-text', style: cur ? 'font-weight:700' : 'fill:#8c8c8c' }, label));
          y += 46;
        });
        if (STEPS[k].verdict) {
          svg.appendChild(s('text', { x: 400, y: y + 6, 'text-anchor': 'middle', class: 'svg-text b', style: 'fill:' + (token ? 'var(--ok)' : 'var(--ng)') + ';font-size:15px' }, token ? 'トークンがない → 拒否' : '正しいCookie → 送金を実行してしまう'));
        }
      }
      APL.clear(fig).appendChild(svg);
      const st = STEPS[i];
      APL.clear(note).appendChild(h('h4', null, st.t));
      note.appendChild(h('p', { html: st.verdict ? (token
        ? '銀行は、正規の送金画面に埋め込んだ推測できないトークンが要求に含まれているかを確認します。罠サイトはトークンを知らないので、要求は拒否されます。Cookie の SameSite 属性で、他サイトからの要求にCookieを付けない方法もあります。'
        : 'Cookieは正しいので、銀行は本人の操作と区別できません。利用者が意図しない送金が実行されてしまいます。') : st.d }));
    }
    el.appendChild(h('p', { class: 'note' }, 'XSSは「スクリプトを実行させる」、CSRFは「意図しない要求を送らせる」攻撃です。'));
    stepper.reset();
    return { destroy() { stepper.stop(); } };
  }
})();
