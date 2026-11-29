/* 入力画面とコード設計 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;

  const WIDGETS = {
    radio: 'ラジオボタン', check: 'チェックボックス', select: 'プルダウンメニュー', text: 'テキストボックス', area: 'テキストエリア（複数行）', slider: 'スライダー',
  };
  const CASES = [
    { q: '支払方法を「クレジットカード・銀行振込・代金引換」から1つ選ぶ', a: 'radio', why: '選択肢が少なく（数個）、1つだけ選ぶ。全部が見えているので比べやすい。' },
    { q: '興味のある分野を、当てはまるだけ選ぶ', a: 'check', why: '複数選べる・1つも選ばないこともある項目にはチェックボックス。' },
    { q: '47都道府県から居住地を1つ選ぶ', a: 'select', why: '選択肢が多いので、画面を取らないプルダウンにまとめる。' },
    { q: '問い合わせ内容を自由に書いてもらう', a: 'area', why: '長さの決まらない文章は、複数行入力できるテキストエリア。' },
    { q: '利用規約に同意する', a: 'check', why: 'する／しないの2択を1つの項目でオン・オフするならチェックボックス（単独）。' },
    { q: '郵便番号（7桁）を入力する', a: 'text', why: '自由な値だが短い。桁数や形式をチェックし、半角・全角を自動で統一すると誤りが減る。' },
    { q: '画面の明るさを大まかに調整する', a: 'slider', why: '連続した値を感覚的に変えるならスライダー。正確な値が必要なら数値入力と併用する。' },
  ];

  APL.registerLab('ui', {
    mount(root) {
      const tabs = APL.tabs([
        { id: 'widget', label: '入力部品の選び方', render: widgetTab },
        { id: 'cd', label: 'チェックディジット', render: cdTab },
      ]);
      root.appendChild(tabs);
      return tabs;
    },
    points: '<ul>' +
      '<li>1つだけ選ぶ少数の選択肢は<b class="key">ラジオボタン</b>、複数選ぶなら<b class="key">チェックボックス</b>、選択肢が多ければプルダウン（リストボックス）。</li>' +
      '<li><b class="key">ユーザビリティ</b>（JIS Z 8521）は、有効さ・効率・満足度で表す。</li>' +
      '<li>評価方法：専門家がガイドラインに照らす<b class="key">ヒューリスティック評価</b>、利用者に操作してもらい考えを声に出してもらう<b class="key">思考発話法</b>、設計者が利用者の操作手順をたどる認知的ウォークスルー。</li>' +
      '<li><b class="key">チェックディジット</b>は、コードの各桁から計算した検査用の数字。入力ミスや読み取りミスを検出する（訂正はしない）。</li>' +
      '<li>アクセシビリティ：高齢者・障害者を含め誰もが使えること（JIS X 8341、WCAG）。色だけで情報を伝えない、画像に代替テキストを付ける、など。</li>' +
      '<li>ユニバーサルデザインは、はじめから多様な人が使える設計にする考え方。</li>' +
      '</ul>',
  });

  function mock(kind) {
    const box = { border: '1px solid #8c8c8c', background: '#fff', borderRadius: '3px', display: 'inline-block' };
    if (kind === 'radio') return h('span', { class: 'small' }, '◉ A　○ B　○ C');
    if (kind === 'check') return h('span', { class: 'small' }, '☑ A　☐ B　☑ C');
    if (kind === 'select') return h('span', { class: 'small', style: Object.assign({ padding: '0 6px' }, box) }, '選んでください ▾');
    if (kind === 'text') return h('span', { class: 'small', style: Object.assign({ width: '7em', height: '1.6em' }, box) });
    if (kind === 'area') return h('span', { class: 'small', style: Object.assign({ width: '8em', height: '3em' }, box) });
    return h('span', { class: 'small' }, '─────●───');
  }

  function widgetTab(el) {
    el.appendChild(h('p', { class: 'small muted' }, 'それぞれの入力項目に向く部品を選んでください。'));
    CASES.forEach((c, i) => {
      const fb = h('p', { class: 'small', 'aria-live': 'polite', style: { margin: '6px 0 0', minHeight: '1.4em' } });
      const btns = Object.keys(WIDGETS).map((k) => h('button', { type: 'button', class: 'btn small', onclick: () => {
        btns.forEach((b) => b.classList.remove('pick'));
        const ok = k === c.a;
        fb.innerHTML = (ok ? '<b style="color:var(--ok)">正解</b>　' : '<b style="color:var(--ng)">もう一度</b>　') + (ok ? c.why : WIDGETS[k] + 'は向いていません。');
        if (ok) fb.appendChild(h('span', { style: { marginLeft: '8px' } }, mock(k)));
      } }, WIDGETS[k]));
      el.appendChild(h('div', { class: 'panel', style: { marginBottom: '8px' } }, h('p', { style: { margin: '0 0 6px', fontWeight: 700 } }, (i + 1) + '. ' + c.q), h('div', { class: 'row' }, btns), fb));
    });
  }

  function cdTab(el) {
    const base = h('input', { type: 'text', inputmode: 'numeric', value: '490123456789', maxlength: 12, style: { width: '12em' }, 'aria-label': '12桁の数字' });
    const out = h('div');
    const check = h('input', { type: 'text', inputmode: 'numeric', maxlength: 13, style: { width: '13em' }, 'aria-label': '13桁のコード' });
    const vr = h('div');
    base.addEventListener('input', calc);
    check.addEventListener('input', verify);
    el.appendChild(h('p', { class: 'small muted' }, '商品のJANコード（13桁）と同じ方式：モジュラス10・ウェイト3-1。左から奇数桁に1、偶数桁に3を掛けて合計し、10から「合計の1の位」を引いた値がチェックディジット（1の位が0なら0）。'));
    el.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, 'はじめの12桁', base)));
    el.appendChild(out);
    el.appendChild(h('div', { class: 'panel', style: { marginTop: '14px' } }, h('h3', null, '入力されたコードを検査する'),
      h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, '13桁', check),
        h('button', { class: 'btn small', type: 'button', onclick: () => mutate('one') }, '1桁を打ち間違える'),
        h('button', { class: 'btn small', type: 'button', onclick: () => mutate('swap') }, '隣の2桁を入れ替える'),
        h('button', { class: 'btn small', type: 'button', onclick: () => { check.value = full(); verify(); } }, '正しいコードに戻す')),
      vr));
    const digits = (str) => str.replace(/\D/g, '').split('').map(Number);
    function cdOf(d) { const sum = d.reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0); return { sum, cd: (10 - (sum % 10)) % 10 }; }
    function full() { const d = digits(base.value).slice(0, 12); return d.length === 12 ? d.join('') + cdOf(d).cd : ''; }
    function calc() {
      const d = digits(base.value).slice(0, 12);
      APL.clear(out);
      if (d.length !== 12) { out.appendChild(h('p', { class: 'err' }, '数字を12桁入力してください（いま' + d.length + '桁）。')); return; }
      const { sum, cd } = cdOf(d);
      out.appendChild(h('div', { class: 'tbl-wrap' }, APL.table(['桁'].concat(d.map((_, i) => String(i + 1))), [
        ['数字'].concat(d.map(String)),
        ['ウェイト'].concat(d.map((_, i) => (i % 2 ? '3' : '1'))),
        ['積'].concat(d.map((x, i) => String(x * (i % 2 ? 3 : 1)))),
      ], { cls: 'compact mono' })));
      out.appendChild(h('p', { class: 'result', html: '合計 ' + sum + '　→ 10 − ' + (sum % 10) + ' = ' + (10 - (sum % 10)) + (sum % 10 === 0 ? '（1の位が0なので0）' : '') + '　チェックディジット <b class="bigval">' + cd + '</b>　→ コード <span class="bigout">' + d.join('') + '<b style="color:var(--shu)">' + cd + '</b></span>' }));
      check.value = d.join('') + cd;
      verify();
    }
    function verify() {
      const d = digits(check.value);
      APL.clear(vr);
      if (d.length !== 13) { vr.appendChild(h('p', { class: 'small muted' }, '13桁の数字を入れてください。')); return; }
      const { cd } = cdOf(d.slice(0, 12));
      const ok = cd === d[12];
      vr.appendChild(h('div', { class: ok ? 'okmsg' : 'stopmsg' }, ok ? '検査OK：チェックディジットが一致しました' : '誤りを検出：計算した値 ' + cd + ' と13桁目 ' + d[12] + ' が一致しません'));
      if (ok && check.value !== full() && full()) vr.appendChild(h('p', { class: 'small', style: { color: 'var(--shu)' } }, '元のコードとは違うのに検査を通りました。入れ替えた2桁の差が5の場合などは、この方式では検出できません。'));
    }
    function mutate(kind) {
      const d = digits(full());
      if (d.length !== 13) return;
      if (kind === 'one') { const i = Math.floor(Math.random() * 12); d[i] = (d[i] + 1 + Math.floor(Math.random() * 9)) % 10; }
      else { const i = Math.floor(Math.random() * 11); [d[i], d[i + 1]] = [d[i + 1], d[i]]; }
      check.value = d.join('');
      verify();
    }
    calc();
  }
})();
