/* サブネット計算 */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h;

  const ip2n = (ip) => ip.split('.').reduce((a, b) => a * 256 + Number(b), 0) >>> 0;
  const n2ip = (n) => [24, 16, 8, 0].map((sh) => (n >>> sh) & 255).join('.');
  const valid = (ip) => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(ip) && ip.split('.').every((x) => Number(x) <= 255);
  const maskOf = (L) => (L === 0 ? 0 : (0xffffffff << (32 - L)) >>> 0);

  APL.registerLab('subnet', {
    mount(root) {
      let L = 26;
      const ip = h('input', { type: 'text', value: '192.168.10.77', style: { width: '11em' }, 'aria-label': 'IPアドレス' });
      const ip2 = h('input', { type: 'text', value: '192.168.10.130', style: { width: '11em' }, 'aria-label': '比べるIPアドレス' });
      const bits = h('div', { style: { overflowX: 'auto' } });
      const out = h('div');
      const same = h('div');
      const split = h('div');
      const sl = APL.slider({ label: 'プレフィックス長', min: 8, max: 30, value: L, fmt: (v) => '/' + v, onInput: (v) => { L = v; draw(); } });
      ip.addEventListener('input', draw);
      ip2.addEventListener('input', draw);
      root.appendChild(h('div', { class: 'toolbar' }, h('label', { class: 'numfield' }, 'IPアドレス', ip)));
      root.appendChild(h('div', { style: { maxWidth: '560px' } }, sl));
      root.appendChild(bits);
      root.appendChild(h('div', { class: 'grid2', style: { marginTop: '12px' } }, out, h('div', { class: 'stack' },
        h('div', { class: 'panel' }, h('h3', null, '同じネットワークか調べる'), h('label', { class: 'numfield' }, '相手のIPアドレス', ip2), same),
        split)));

      function bitRow(n, L, label) {
        const row = h('div', { class: 'bits', style: { flexWrap: 'nowrap', margin: '4px 0' } }, h('span', { class: 'small', style: { width: '9em', flex: 'none' } }, label));
        for (let k = 31; k >= 0; k--) {
          const b = (n >>> k) & 1;
          const net = 31 - k < L;
          row.appendChild(h('span', { class: 'mono', style: { width: '18px', textAlign: 'center', flex: 'none', background: net ? 'var(--ai-2)' : '#fff', borderBottom: '2px solid ' + (net ? 'var(--ai)' : 'var(--rule)'), fontWeight: b ? 700 : 400 } }, String(b)));
          if (k % 8 === 0 && k) row.appendChild(h('span', { style: { width: '8px', flex: 'none' } }));
        }
        return row;
      }
      function draw() {
        APL.clear(bits); APL.clear(out); APL.clear(same); APL.clear(split);
        if (!valid(ip.value.trim())) { out.appendChild(h('p', { class: 'err' }, 'IPアドレスを 192.168.10.77 の形で入力してください。')); return; }
        const a = ip2n(ip.value.trim()), m = maskOf(L);
        const net = (a & m) >>> 0, bc = (net | (~m >>> 0)) >>> 0;
        bits.appendChild(h('p', { class: 'small muted', style: { margin: '6px 0 0' } }, '青：ネットワーク部（先頭' + L + 'ビット）　白：ホスト部（' + (32 - L) + 'ビット）'));
        bits.appendChild(bitRow(a, L, 'IPアドレス'));
        bits.appendChild(bitRow(m, L, 'サブネットマスク'));
        bits.appendChild(bitRow(net, L, 'ネットワーク（AND）'));
        bits.appendChild(bitRow(bc, L, 'ブロードキャスト'));
        const hosts = 2 ** (32 - L) - 2;
        out.appendChild(h('div', { class: 'panel' }, APL.table(['項目', '値'], [
          ['サブネットマスク', '<span class="mono">' + n2ip(m) + '</span>（/' + L + '）'],
          ['ネットワークアドレス', '<span class="mono"><b>' + n2ip(net) + '</b></span>（ホスト部がすべて0）'],
          ['ブロードキャストアドレス', '<span class="mono"><b>' + n2ip(bc) + '</b></span>（ホスト部がすべて1）'],
          ['ホストに使える範囲', '<span class="mono">' + n2ip(net + 1) + ' 〜 ' + n2ip(bc - 1) + '</span>'],
          ['ホストに使える数', '<b class="bigval">' + hosts.toLocaleString() + '</b>　= 2<sup>' + (32 - L) + '</sup> − 2'],
        ])));
        if (valid(ip2.value.trim())) {
          const b = ip2n(ip2.value.trim());
          const ok = ((b & m) >>> 0) === net;
          same.appendChild(h('div', { class: ok ? 'okmsg' : 'stopmsg', style: { marginTop: '8px' } }, ok ? '同じネットワーク（' + n2ip(net) + '/' + L + '）です。ルータを通さずに直接通信します。' : '別のネットワーク（' + n2ip((b & m) >>> 0) + '/' + L + '）です。デフォルトゲートウェイ（ルータ）経由で通信します。'));
        }
        // 分割
        if (L <= 28) {
          const base = (a & maskOf(L)) >>> 0;
          const nL = Math.min(30, L + 2);
          const rows = [];
          for (let k = 0; k < 4; k++) {
            const sn = (base + k * 2 ** (32 - nL)) >>> 0;
            rows.push(['<span class="mono">' + n2ip(sn) + '/' + nL + '</span>', '<span class="mono">' + n2ip(sn + 1) + '〜' + n2ip(sn + 2 ** (32 - nL) - 2) + '</span>']);
          }
          split.appendChild(h('div', { class: 'panel' }, h('h3', null, 'このネットワークを4つに分けると', h('small', null, 'ネットワーク部を2ビット増やす')),
            APL.table(['サブネット', 'ホストに使える範囲'], rows)));
        }
      }
      draw();
    },
    points: '<ul>' +
      '<li>IPアドレスとサブネットマスクの<b class="key">論理積（AND）</b>でネットワークアドレスが求まる。</li>' +
      '<li>ホスト部が全部0はネットワークアドレス、全部1は<b class="key">ブロードキャストアドレス</b>。どちらもホストには割り当てられないので、使える数は <span class="formula">2<sup>ホスト部のビット数</sup> − 2</span>。</li>' +
      '<li>/24 は 255.255.255.0（254台）、/25 は 255.255.255.128（126台）、/26 は 255.255.255.192（62台）、/27 は 255.255.255.224（30台）。</li>' +
      '<li><b class="key">CIDR</b>：クラスにとらわれず、任意の長さのプレフィックスでネットワークを区切る。経路をまとめること（集約）にも使う。</li>' +
      '<li>プライベートアドレス：10.0.0.0/8、172.16.0.0/12、<b class="key">192.168.0.0/16</b>。インターネットではそのまま使えず、NATで変換する。</li>' +
      '<li>IPv6は128ビット。16ビットずつ8つを16進数で表し、0の連続は「::」で1か所だけ省略できる。</li>' +
      '</ul>',
  });
})();
