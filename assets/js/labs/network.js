/* インターネット実験室：自宅のWi-FiにつないだPCが example.com を開くまで */
(function () {
  'use strict';
  const APL = window.APL;
  const h = APL.h, s = APL.s, D = APL.dev;

  /* ---------- アドレス（説明用の予約番号） ---------- */
  const BC = 'ff:ff:ff:ff:ff:ff';
  const MAC = {
    pc: '00:00:5e:00:53:0a', homeL: '00:00:5e:00:53:01', homeW: '00:00:5e:00:53:02',
    ispS: '00:00:5e:00:53:11', ispV: '00:00:5e:00:53:12', ispB: '00:00:5e:00:53:13', res: '00:00:5e:00:53:14',
    taI: '00:00:5e:00:53:21', taB: '00:00:5e:00:53:22', taS: '00:00:5e:00:53:23', root: '00:00:5e:00:53:24',
    tbA: '00:00:5e:00:53:31', tbD: '00:00:5e:00:53:32', tbS: '00:00:5e:00:53:33', tld: '00:00:5e:00:53:34',
    dcB: '00:00:5e:00:53:41', dcS: '00:00:5e:00:53:42', auth: '00:00:5e:00:53:43', web: '00:00:5e:00:53:44',
  };
  const IP = {
    pc: '192.168.1.10', homeL: '192.168.1.1', homeW: '203.0.113.10', ispS: '203.0.113.1', res: '203.0.113.53',
    root: '192.0.2.4', tld: '192.0.2.20', auth: '192.0.2.70', web: '192.0.2.80',
  };
  // 区間ごとのMAC（送信側, 受信側）
  const SEG = {
    'pc>home': [MAC.pc, MAC.homeL], 'home>pc': [MAC.homeL, MAC.pc],
    'home>isp': [MAC.homeW, MAC.ispS], 'isp>home': [MAC.ispS, MAC.homeW],
    'isp>res': [MAC.ispV, MAC.res], 'res>isp': [MAC.res, MAC.ispV],
    'isp>ta': [MAC.ispB, MAC.taI], 'ta>isp': [MAC.taI, MAC.ispB],
    'ta>root': [MAC.taS, MAC.root], 'root>ta': [MAC.root, MAC.taS],
    'ta>tb': [MAC.taB, MAC.tbA], 'tb>ta': [MAC.tbA, MAC.taB],
    'tb>tld': [MAC.tbS, MAC.tld], 'tld>tb': [MAC.tld, MAC.tbS],
    'tb>dc': [MAC.tbD, MAC.dcB], 'dc>tb': [MAC.dcB, MAC.tbD],
    'dc>auth': [MAC.dcS, MAC.auth], 'auth>dc': [MAC.auth, MAC.dcS],
    'dc>web': [MAC.dcS, MAC.web], 'web>dc': [MAC.web, MAC.dcS],
  };
  const ROUTERS = new Set(['home', 'isp', 'ta', 'tb', 'dc']);

  /* ---------- 配置（斜め上から見た図。世界座標 X は右下・Y は左下へ） ---------- */
  const U = 124;
  const K = APL.iso.K;
  const O = [150, 540];
  const W = {
    pc: [0, 0], home: [0, -1], isp: [0, -2], ta: [0, -3], tb: [0, -4], dc: [0, -5], web: [0, -6],
    res: [-1.3, -2], root: [-1.3, -3], tld: [-1.3, -4], auth: [-1.3, -5],
  };
  const at = (X, Y) => [O[0] + (X - Y) * K * U, O[1] + (X + Y) * 0.5 * U];
  const POS = {};
  Object.keys(W).forEach((k) => { POS[k] = at(W[k][0], W[k][1]); });
  const LINKS = [
    ['pc', 'home', '無線LAN', true], ['home', 'isp', '203.0.113.0/26'], ['isp', 'res', '203.0.113.48/28'],
    ['isp', 'ta', '198.51.100.0/30'], ['ta', 'root', '192.0.2.0/28'], ['ta', 'tb', '198.51.100.4/30'], ['tb', 'tld', '192.0.2.16/28'],
    ['tb', 'dc', '198.51.100.8/30'], ['dc', 'auth', '192.0.2.64/26'], ['dc', 'web', ''],
  ];
  // 区域（世界座標の範囲。単位は U）
  const ZONES = [
    ['自宅 192.168.1.0/24', -0.9, 0.52, -1.5, 0.55],
    ['ISP', -2.3, 0.52, -2.5, -1.58],
    ['インターネット', -2.3, 0.52, -4.5, -2.58],
    ['データセンター', -2.3, 0.52, -6.62, -4.58],
  ];
  const PH = [
    { id: 'dhcp', name: 'DHCP', c: 0 }, { id: 'arp', name: 'ARP', c: 1 }, { id: 'dns', name: 'DNS', c: 2 },
    { id: 'route', name: '経路判断', c: 3 }, { id: 'nat', name: 'NAT', c: 3 }, { id: 'hop', name: 'ルータの中継', c: 3 },
    { id: 'tcp', name: 'TCP', c: 4 }, { id: 'tls', name: 'TLS', c: 5 }, { id: 'http', name: 'HTTP', c: 6 },
  ];
  const PHN = { start: 'はじまり', dhcp: 'DHCP', arp: 'ARP', dns: 'DNS', route: '経路判断', nat: 'NAT', hop: 'ルータの中継', tcp: 'TCP', tls: 'TLS', http: 'HTTP' };
  const PHC = { dhcp: 0, arp: 1, dns: 2, route: 3, nat: 3, hop: 3, tcp: 4, tls: 5, http: 6, icmp: 7 };
  const LEGEND = [['DHCP', 0], ['ARP', 1], ['DNS', 2], ['経路・NAT・中継', 3], ['TCP', 4], ['TLS', 5], ['HTTP', 6], ['ICMP', 7]];
  // 名札を浮かべる高さ（機器の床からの高さ）
  const LIFT = { pc: 92, home: 84, isp: 54, ta: 54, tb: 54, dc: 54, web: 104, res: 96, root: 96, tld: 96, auth: 96 };
  // シーケンス図の列（ルータ群は1本にまとめる）
  const COLS = [
    { id: 'pc', t: ['ノートPC'] }, { id: 'home', t: ['自宅ルータ'] }, { id: 'net', t: ['ルータ群', '（中継）'] },
    { id: 'res', t: ['フルサービス', 'リゾルバ'] }, { id: 'root', t: ['ルート', 'サーバ'] }, { id: 'tld', t: ['.com', 'TLDサーバ'] },
    { id: 'auth', t: ['権威DNS', 'サーバ'] }, { id: 'web', t: ['Webサーバ'] },
  ];
  const colOf = (dev) => (['isp', 'ta', 'tb', 'dc'].indexOf(dev) >= 0 ? 'net' : dev);
  const color = (st) => APL.C[st.icmp ? 7 : PHC[st.ph] != null ? PHC[st.ph] : 0];

  /* ---------- 初期状態 ---------- */
  function initState() {
    return {
      pc: { ip: '（未設定）', mask: '', gw: '', dns: '', routes: [], arp: [], dnsc: [], tcp: '—' },
      home: {
        routes: [
          { dst: '192.168.1.0/24', nh: '直接接続', ifc: 'LAN' },
          { dst: '203.0.113.0/26', nh: '直接接続', ifc: 'WAN' },
          { dst: '0.0.0.0/0', nh: '203.0.113.1', ifc: 'WAN' },
        ],
        arp: [{ ip: '203.0.113.1', mac: MAC.ispS, ifc: 'WAN' }],
        nat: [], dhcp: [], dnsc: [],
      },
    };
  }

  /* 経路表（中継ルータ）: 説明用 */
  const RT = {
    isp: [['203.0.113.0/26', '直接接続'], ['203.0.113.48/28', '直接接続'], ['198.51.100.0/30', '直接接続'], ['192.0.2.0/24', '198.51.100.2'], ['0.0.0.0/0', '198.51.100.2']],
    ta: [['198.51.100.0/30', '直接接続'], ['198.51.100.4/30', '直接接続'], ['192.0.2.0/28', '直接接続'], ['192.0.2.0/24', '198.51.100.6'], ['203.0.113.0/24', '198.51.100.1']],
    tb: [['198.51.100.4/30', '直接接続'], ['198.51.100.8/30', '直接接続'], ['192.0.2.16/28', '直接接続'], ['192.0.2.64/26', '198.51.100.10'], ['192.0.2.0/24', '198.51.100.5'], ['203.0.113.0/24', '198.51.100.5']],
    dc: [['198.51.100.8/30', '直接接続'], ['192.0.2.64/26', '直接接続'], ['0.0.0.0/0', '198.51.100.9']],
  };
  function rtTable(id, dest, matchIdx) {
    const ip2n = (ip) => ip.split('.').reduce((a, b) => a * 256 + Number(b), 0);
    const d = ip2n(dest);
    const rows = RT[id].map((r, k) => {
      const [net, len] = r[0].split('/');
      const L = Number(len);
      const mask = L === 0 ? 0 : (0xffffffff << (32 - L)) >>> 0;
      const hit = ((d & mask) >>> 0) === ((ip2n(net) & mask) >>> 0);
      const cls = k === matchIdx ? 'match' : hit ? '' : 'dim';
      return { cells: ['<span class="mono">' + r[0] + '</span>', hit ? '一致（/' + L + '）' : '不一致', '<span class="mono">' + r[1] + '</span>'], cls };
    });
    return APL.table(['宛先ネットワーク', dest + ' と比較', '次の転送先'], rows, { cls: 'compact' }).outerHTML;
  }

  /* ---------- ステップ定義 ---------- */
  function build(f) {
    const S = [];
    const ttl0 = f.ttl3 ? 3 : 64;
    const add = (o) => { S.push(o); return o; };
    const seg = (a, b) => SEG[a + '>' + b];
    // 1区間のパケット
    function pk(from, to, o) {
      const m = seg(from, to);
      return Object.assign({ smac: m[0], dmac: m[1] }, o);
    }
    // 複数区間（最後の区間のヘッダを表示）
    function multi(path, o, ttlStart) {
      const last = seg(path[path.length - 2], path[path.length - 1]);
      const routers = path.slice(1, -1).filter((x) => ROUTERS.has(x)).length;
      return Object.assign({ smac: last[0], dmac: last[1], ttl: String(ttlStart - routers), ttlNote: '送信時' + ttlStart + '、ルータ' + routers + '台で−' + routers, macNote: 'MACは区間ごとに付け替わる。表示は最後の区間' }, o);
    }

    add({ ph: 'start', t: 'はじまり：PCがWi-Fiにつながった', screen: 'desk',
      d: '<p>ノートPCが自宅のWi-Fi（アクセスポイントを兼ねたルータ）に接続しました。電波はつながっていますが、<b>IPアドレスはまだありません</b>。ブラウザに example.com と入力して開くまでに、どんなパケットが流れるかを順に見ていきます。</p><p class="note">ステップごとに、ここ（ステップの詳細）にパケットの中身と、そのステップで変わったPC・自宅ルータの表が出ます。表の全体は下の「機器の表」で見られます。</p>' });

    /* --- DHCP --- */
    const discover = { label: 'DISCOVER', name: 'DHCP Discover', sip: '0.0.0.0', dip: '255.255.255.255', ttl: '64', proto: 'UDP', sport: 68, dport: 67, info: '「DHCPサーバはいますか。IPアドレスをください」' };
    add({ ph: 'dhcp', t: 'DHCP Discover：IPアドレスを探す', path: ['pc', 'home'], pkt: Object.assign({ smac: MAC.pc, dmac: BC }, discover),
      d: '<p>自分のIPアドレスもDHCPサーバの場所も分からないので、送信元は <span class="mono">0.0.0.0</span>、宛先はLAN全体（ブロードキャスト <span class="mono">255.255.255.255</span>、宛先MAC <span class="mono">ff:ff:ff:ff:ff:ff</span>）で送ります。</p><p class="note">TTLの初期値はOSによって違います（64や128など）。ここでは64とします。</p>' });
    if (f.dhcp) {
      add({ ph: 'dhcp', t: '応答がない：DHCPサーバが止まっている', path: ['pc', 'home'], pkt: Object.assign({ smac: MAC.pc, dmac: BC }, discover, { info: '再送（時間をおいて何度か送る）' }),
        d: '<p>ルータのDHCPサーバ機能が止まっているので、Offerが返ってきません。PCは間隔を空けて何度か再送します。</p>' });
      add({ ph: 'dhcp', t: '停止：IPアドレスを取得できない', stop: '止まった場所：DHCP（IPアドレスを取得できない）', screen: 'nonet',
        ap: (st) => { st.pc.ip = '169.254.83.17'; st.pc.mask = '255.255.0.0'; st.pc.gw = '（なし）'; st.pc.dns = '（なし）'; st.pc.routes = [{ dst: '169.254.0.0/16', nh: '直接接続', ifc: 'wlan0' }]; },
        d: '<p>Windows や macOS は、DHCPで取得できないと <span class="mono">169.254.0.0/16</span> のリンクローカルアドレス（自動プライベートIPアドレス）を自分で設定します。デフォルトゲートウェイもDNSサーバも分からないため、<b>LANの外とは通信できません</b>。この後のARP・DNS・TCPには進めません。</p><p>IPアドレスが <span class="mono">169.254.x.x</span> になっていたら「DHCPで取得できていない」と判断できます。</p>' });
      return S;
    }
    add({ ph: 'dhcp', t: 'DHCP Offer：ルータが候補を提示', path: ['home', 'pc'],
      pkt: pk('home', 'pc', { label: 'OFFER', name: 'DHCP Offer', sip: IP.homeL, dip: IP.pc, ttl: '64', proto: 'UDP', sport: 67, dport: 68, info: '「192.168.1.10 はどうですか」' }),
      ap: (st) => { st.home.dhcp = [{ ip: IP.pc, mac: MAC.pc, exp: '提示中' }]; },
      d: '<p>ルータ内のDHCPサーバが、空いているアドレス <span class="mono">192.168.1.10</span> を提示します。宛先MACはDiscoverに入っていたPCのMACです。</p><p class="note">クライアントの設定によっては、Offer もブロードキャストで返ります。</p>' });
    add({ ph: 'dhcp', t: 'DHCP Request：そのアドレスを使いたい', path: ['pc', 'home'],
      pkt: Object.assign({ smac: MAC.pc, dmac: BC }, discover, { label: 'REQUEST', name: 'DHCP Request', info: '「192.168.1.10 を使います（サーバ 192.168.1.1 へ）」' }),
      d: '<p>PCはまだ正式にアドレスを持っていないので、送信元は引き続き <span class="mono">0.0.0.0</span>、宛先はブロードキャストです。複数のDHCPサーバがいても、どれを選んだかが全員に伝わります。</p>' });
    add({ ph: 'dhcp', t: 'DHCP Ack：設定が確定', path: ['home', 'pc'], screen: 'desk',
      pkt: pk('home', 'pc', { label: 'ACK', name: 'DHCP Ack', sip: IP.homeL, dip: IP.pc, ttl: '64', proto: 'UDP', sport: 67, dport: 68, info: 'IP 192.168.1.10／マスク 255.255.255.0／ルータ 192.168.1.1／DNS 192.168.1.1／リース 24時間' }),
      ap: (st) => {
        st.pc.ip = IP.pc; st.pc.mask = '255.255.255.0';
        st.pc.gw = '192.168.1.1'; st.pc.dns = '192.168.1.1';
        st.pc.routes = [{ dst: '192.168.1.0/24', nh: '直接接続', ifc: 'wlan0' }, { dst: '0.0.0.0/0', nh: '192.168.1.1', ifc: 'wlan0' }];
        st.home.dhcp = [{ ip: IP.pc, mac: MAC.pc, exp: '24時間' }];
      },
      d: '<p>Ackを受け取ってPCの設定が確定しました。<b>IPアドレス・サブネットマスク・デフォルトゲートウェイ・DNSサーバ</b>がまとめて配られ、PCの経路表に「同じLAN（192.168.1.0/24）は直接」「それ以外（0.0.0.0/0）は 192.168.1.1 へ」の2行ができます。</p><p>DHCPは Discover → Offer → Request → Ack の4つで、まとめて DORA と覚えます。</p>' });

    /* --- ARP --- */
    add({ ph: 'arp', t: 'ARP要求：192.168.1.1 のMACは？', path: ['pc', 'home'],
      pkt: { label: 'ARP?', name: 'ARP Request', smac: MAC.pc, dmac: BC, sip: IP.pc, dip: IP.homeL, ttl: '—', ttlNote: 'ARPはIPパケットではないのでTTLはない', proto: 'ARP', info: '「192.168.1.1 を持っている機器は、MACアドレスを教えて」' },
      ap: (st) => { st.home.arp = st.home.arp.concat([{ ip: IP.pc, mac: MAC.pc, ifc: 'LAN' }]); },
      hl: { pcRoute: 0 },
      d: '<p>まずDNSサーバ（192.168.1.1）に問い合わせたいのですが、Ethernet/Wi-Fiでフレームを送るには相手の<b>MACアドレス</b>が必要です。宛先は経路表の「192.168.1.0/24 直接接続」に一致するので、相手に直接届けられます。そこでLAN全体にARP要求をブロードキャストします。</p><p>要求には送信元のIPとMACが入っているので、受け取ったルータは<b>PCの対応もARPテーブルに覚えます</b>。</p>' });
    add({ ph: 'arp', t: 'ARP応答：MACアドレスが分かった', path: ['home', 'pc'],
      pkt: { label: 'ARP', name: 'ARP Reply', smac: MAC.homeL, dmac: MAC.pc, sip: IP.homeL, dip: IP.pc, ttl: '—', ttlNote: 'ARPはIPパケットではないのでTTLはない', proto: 'ARP', info: '「192.168.1.1 は 00:00:5e:00:53:01 です」' },
      ap: (st) => { st.pc.arp = [{ ip: IP.homeL, mac: MAC.homeL }]; },
      d: '<p>ルータだけが、自分宛てのユニキャストで応答します。PCのARPテーブルに <span class="mono">192.168.1.1 → 00:00:5e:00:53:01</span> が入りました。しばらくはこの表を使うので、毎回ARPする必要はありません。</p>' });

    /* --- DNS --- */
    add({ ph: 'dns', t: 'DNS問い合わせ：example.com のIPアドレスは？', path: ['pc', 'home'], screen: 'typing',
      pkt: pk('pc', 'home', { label: 'DNS?', name: 'DNS Query', sip: IP.pc, dip: IP.homeL, ttl: '64', proto: 'UDP', sport: 53001, dport: 53, info: 'example.com の A レコード（IPv4アドレス）は？' }),
      hl: { pcArp: 0 },
      d: '<p>ブラウザに example.com と入力しました。PCは名前のままでは接続できないので、DHCPで教わったDNSサーバ（ルータ 192.168.1.1）に問い合わせます。PCのDNSキャッシュは空です。</p><p>このように「答えをまとめて返して」と頼む問い合わせを<b>再帰問い合わせ</b>といいます。</p>' });
    add({ ph: 'dns', t: 'ルータが ISP のDNSサーバへ転送', path: ['home', 'isp', 'res'],
      pkt: multi(['home', 'isp', 'res'], { label: 'DNS?', name: 'DNS Query', sip: IP.homeW, dip: IP.res, proto: 'UDP', sport: 40001, dport: 53, info: 'example.com の A レコードは？' }, 64),
      d: '<p>ルータのDNS機能（DNSプロキシ）は答えを知らないので、契約しているISPの<b>フルサービスリゾルバ</b>（キャッシュDNSサーバ）に転送します。ルータ自身が送るパケットなので、送信元はルータのWAN側アドレスです。</p>' });
    if (f.dns) {
      add({ ph: 'dns', t: '応答がない：DNSサーバが止まっている', path: ['home', 'isp', 'res'],
        pkt: multi(['home', 'isp', 'res'], { label: 'DNS?', name: 'DNS Query（再送）', sip: IP.homeW, dip: IP.res, proto: 'UDP', sport: 40001, dport: 53, info: '再送しても応答がない' }, 64),
        d: '<p>フルサービスリゾルバが止まっているので応答がありません。ルータは時間をおいて再送しますが、やはり返ってきません。</p>' });
      add({ ph: 'dns', t: '停止：名前解決できない', path: ['home', 'pc'], screen: 'dnserr', stop: '止まった場所：DNS（IPアドレスが分からない）',
        pkt: pk('home', 'pc', { label: 'DNS!', name: 'DNS Response（SERVFAIL）', sip: IP.homeL, dip: IP.pc, ttl: '64', proto: 'UDP', sport: 53, dport: 53001, info: '「解決できませんでした」' }),
        d: '<p>ルータはPCに失敗（SERVFAIL）を返し、ブラウザは「サーバのIPアドレスが見つかりません」と表示します。<b>相手のIPアドレスが分からないので、TCPの接続を始められません。</b></p><p>IPアドレス（192.0.2.80）を直接入力すれば接続自体はできます。ただしHTTPSでは、証明書の名前と一致しないため警告が出ます。</p>' });
      return S;
    }
    add({ ph: 'dns', t: 'ルートサーバに問い合わせ', path: ['res', 'isp', 'ta', 'root'],
      pkt: multi(['res', 'isp', 'ta', 'root'], { label: 'DNS?', name: 'DNS Query（反復）', sip: IP.res, dip: IP.root, proto: 'UDP', sport: 41234, dport: 53, info: 'example.com の A レコードは？' }, 64),
      d: '<p>フルサービスリゾルバのキャッシュにも答えがないので、名前の木の根元＝<b>ルートサーバ</b>から順にたどります。ルートサーバのアドレスは、リゾルバに最初から設定されています。</p>' });
    add({ ph: 'dns', t: 'ルートの応答：.com を担当するサーバを紹介', path: ['root', 'ta', 'isp', 'res'],
      pkt: multi(['root', 'ta', 'isp', 'res'], { label: 'NS', name: 'DNS Response（委任）', sip: IP.root, dip: IP.res, proto: 'UDP', sport: 53, dport: 41234, info: '「.com は a.gtld-servers.net（192.0.2.20）に聞いて」' }, 64),
      d: '<p>ルートサーバは example.com の答えを知りませんが、「.com のことは .com のTLDサーバに聞いて」という<b>委任（紹介）</b>を返します。</p>' });
    add({ ph: 'dns', t: '.com のTLDサーバに問い合わせ', path: ['res', 'isp', 'ta', 'tb', 'tld'],
      pkt: multi(['res', 'isp', 'ta', 'tb', 'tld'], { label: 'DNS?', name: 'DNS Query（反復）', sip: IP.res, dip: IP.tld, proto: 'UDP', sport: 41235, dport: 53, info: 'example.com の A レコードは？' }, 64),
      d: '<p>紹介されたTLDサーバに、同じ質問をします。このように、答えを持つサーバを順にたどる問い合わせを<b>反復問い合わせ</b>といいます。</p>' });
    add({ ph: 'dns', t: 'TLDの応答：example.com の権威サーバを紹介', path: ['tld', 'tb', 'ta', 'isp', 'res'],
      pkt: multi(['tld', 'tb', 'ta', 'isp', 'res'], { label: 'NS', name: 'DNS Response（委任）', sip: IP.tld, dip: IP.res, proto: 'UDP', sport: 53, dport: 41235, info: '「example.com は ns1.example.com（192.0.2.70）に聞いて」' }, 64),
      d: '<p>.com のTLDサーバは、example.com を管理している<b>権威DNSサーバ</b>を紹介します。</p>' });
    add({ ph: 'dns', t: '権威DNSサーバに問い合わせ', path: ['res', 'isp', 'ta', 'tb', 'dc', 'auth'],
      pkt: multi(['res', 'isp', 'ta', 'tb', 'dc', 'auth'], { label: 'DNS?', name: 'DNS Query（反復）', sip: IP.res, dip: IP.auth, proto: 'UDP', sport: 41236, dport: 53, info: 'example.com の A レコードは？' }, 64),
      d: '<p>最後に、example.com の情報を持つ権威DNSサーバに問い合わせます。</p>' });
    add({ ph: 'dns', t: '権威サーバの応答：192.0.2.80', path: ['auth', 'dc', 'tb', 'ta', 'isp', 'res'],
      pkt: multi(['auth', 'dc', 'tb', 'ta', 'isp', 'res'], { label: 'A', name: 'DNS Response（権威ある回答）', sip: IP.auth, dip: IP.res, proto: 'UDP', sport: 53, dport: 41236, info: 'example.com.  3600  IN  A  192.0.2.80' }, 64),
      d: '<p>答えが見つかりました。<span class="mono">3600</span> はこの答えをキャッシュしてよい秒数（DNSのTTL）です。IPヘッダのTTLとは別物です。フルサービスリゾルバはこの答えをキャッシュし、次に同じ名前を聞かれたらすぐに返します。</p>' });
    add({ ph: 'dns', t: 'リゾルバからルータへ回答', path: ['res', 'isp', 'home'],
      pkt: multi(['res', 'isp', 'home'], { label: 'A', name: 'DNS Response', sip: IP.res, dip: IP.homeW, proto: 'UDP', sport: 53, dport: 40001, info: 'example.com → 192.0.2.80' }, 64),
      ap: (st) => { st.home.dnsc = [{ name: 'example.com', ip: IP.web, ttl: '3600秒' }]; },
      d: '<p>ルータのDNSプロキシに答えが届き、ルータもキャッシュします。</p>' });
    add({ ph: 'dns', t: 'PCが答えを受け取る', path: ['home', 'pc'],
      pkt: pk('home', 'pc', { label: 'A', name: 'DNS Response', sip: IP.homeL, dip: IP.pc, ttl: '64', proto: 'UDP', sport: 53, dport: 53001, info: 'example.com → 192.0.2.80' }),
      ap: (st) => { st.pc.dnsc = [{ name: 'example.com', ip: IP.web, ttl: '3600秒' }]; },
      d: '<p>PCは example.com のIPアドレスが <span class="mono">192.0.2.80</span> だと分かりました。ここからは、このアドレスに向けて接続します。</p>' });

    /* --- 経路判断 --- */
    const sport = 50123;
    const syn = { label: 'SYN', name: 'TCP SYN', proto: 'TCP', sport, dport: 443, info: 'SYN（seq=100）：接続したい' };
    add({ ph: 'route', t: 'PCの経路判断：宛先はLANの外', path: ['pc', 'home'], screen: 'loading',
      pkt: pk('pc', 'home', Object.assign({}, syn, { sip: IP.pc, dip: IP.web, ttl: String(ttl0) })),
      ap: (st) => { st.pc.tcp = 'SYN_SENT（' + IP.web + ':443 へ接続中）'; },
      hl: { pcRoute: 1, pcArp: 0 },
      d: '<p>宛先 <span class="mono">192.0.2.80</span> を経路表と比べます。<span class="mono">192.168.1.0/24</span> には含まれず、<span class="mono">0.0.0.0/0</span>（デフォルトルート）に一致するので、<b>デフォルトゲートウェイ 192.168.1.1 に渡します</b>。</p><p>宛先IPは最後まで <span class="mono">192.0.2.80</span> のまま、宛先MACだけが次に渡す機器（ルータ）のものになります。MACはARPテーブルにあるので、ARPは不要です。</p>' + (f.ttl3 ? '<p><b>TTLを3にしています。</b>ルータを3台通過すると0になります。</p>' : '') });
    if (f.gw) {
      add({ ph: 'route', t: '停止：ゲートウェイが転送しない', stop: '止まった場所：経路判断（デフォルトゲートウェイで止まる）', screen: 'timeout', dropAt: 'home',
        hl: { pcRoute: 1 },
        pkt: pk('pc', 'home', Object.assign({}, syn, { sip: IP.pc, dip: IP.web, ttl: String(ttl0), info: 'ルータが転送せずに破棄' })),
        d: '<p>PCは正しく「LANの外はゲートウェイへ」と判断して渡しましたが、ルータの転送機能が止まっているため、パケットは<b>LANの外に出られずに捨てられます</b>。PCはSYNを再送しますが、いずれタイムアウトします。</p><p>DHCP・ARP・DNS（相手はLAN内のルータ自身）は成功しているのがポイントです。「名前は解決できるのにWebにつながらない」ときの切り分けになります。PCにデフォルトゲートウェイが設定されていない場合も、経路表に 0.0.0.0/0 がないため同じくここで止まります。</p>' });
      return S;
    }
    add({ ph: 'route', t: 'ルータの経路判断：インターネット側へ', hl: { homeRoute: 2 },
      pkt: pk('pc', 'home', Object.assign({}, syn, { sip: IP.pc, dip: IP.web, ttl: String(ttl0) })),
      d: '<p>ルータも経路表を引きます。<span class="mono">192.168.1.0/24</span>・<span class="mono">203.0.113.0/26</span> には含まれないので、<span class="mono">0.0.0.0/0</span> に従ってISPのルータ（203.0.113.1）へ送ります。複数の行に一致するときは、プレフィックスが最も長い行を選びます（<b>ロンゲストマッチ</b>）。</p>' });

    /* --- NAT --- */
    if (f.nat) {
      add({ ph: 'nat', t: 'NATせずに送り出す', path: ['home', 'isp'],
        pkt: pk('home', 'isp', Object.assign({}, syn, { sip: IP.pc, dip: IP.web, ttl: String(ttl0 - 1) })),
        d: '<p>NAT機能が止まっているので、送信元がプライベートアドレス <span class="mono">192.168.1.10</span> のままインターネット側に出ていきます。</p>' });
      add({ ph: 'nat', t: '停止：プライベートアドレスは通れない', stop: '止まった場所：NAT（送信元がプライベートアドレス）', screen: 'timeout', dropAt: 'isp',
        pkt: pk('home', 'isp', Object.assign({}, syn, { sip: IP.pc, dip: IP.web, ttl: String(ttl0 - 1), info: 'ISPルータが破棄（送信元がプライベートアドレス）' })),
        d: '<p>ISPのルータは、送信元がプライベートアドレスのパケットを捨てます。仮にサーバまで届いても、返事の宛先 <span class="mono">192.168.1.10</span> はインターネット上に経路がないため戻ってこられません。</p><p>プライベートアドレスは家庭や会社の中だけで使う番号なので、外に出るときはNAT（NAPT）でグローバルアドレスに付け替える必要があります。</p>' });
      return S;
    }
    add({ ph: 'nat', t: 'NAPT：送信元を付け替える', path: ['home', 'isp'],
      pkt: pk('home', 'isp', Object.assign({}, syn, { sip: IP.homeW, sport: 61001, dip: IP.web, ttl: String(ttl0 - 1) })),
      ap: (st) => { st.home.nat = [{ proto: 'TCP', inside: IP.pc + ':' + sport, outside: IP.homeW + ':61001', peer: IP.web + ':443' }]; },
      hl: { homeArp: 0 },
      d: '<p>ルータが送信元を <span class="mono">192.168.1.10:50123</span> から <span class="mono">203.0.113.10:61001</span> に書き換え、対応をNATテーブルに記録します。ポート番号まで変えて1つのグローバルアドレスを複数の機器で共有する方式を<b>NAPT</b>（IPマスカレード）といいます。</p><p>ルータを通過したのでTTLが1減りました。送信元MACはルータのWAN側、宛先MACはISPルータです。</p>' });

    /* --- 中継 --- */
    const synW = (o) => Object.assign({}, syn, { sip: IP.homeW, sport: 61001, dip: IP.web }, o);
    function hop(at, next, ttlIn, rtIdx, title, extra) {
      const ttlOut = ttlIn - 1;
      add({ ph: 'hop', t: title, path: [at, next],
        pkt: pk(at, next, synW({ ttl: String(ttlOut) })),
        d: '<p>' + extra + '</p>' + rtTable(at, IP.web, rtIdx) + '<p class="note">宛先IP・送信元IPは変わらず、TTLが1減り、MACアドレスは次の区間のものに付け替わります。</p>' });
      return true;
    }
    let ttl = ttl0 - 1; // ISPルータに届いた時点
    // ISPルータ
    if (ttl - 1 <= 0) { ttlDrop('isp'); return S; }
    hop('isp', 'ta', ttl, 3, 'ISPルータ：192.0.2.0/24 は中継ルータAへ', 'ISPのルータが経路表を引きます。<span class="mono">192.0.2.80</span> は <span class="mono">192.0.2.0/24</span> と <span class="mono">0.0.0.0/0</span> に一致し、長い方の /24 を選びます。');
    ttl -= 1;
    if (ttl - 1 <= 0) { ttlDrop('ta'); return S; }
    hop('ta', 'tb', ttl, 3, '中継ルータA：ロンゲストマッチ', '<span class="mono">192.0.2.0/28</span>（192.0.2.0〜15）には含まれないので、<span class="mono">192.0.2.0/24</span> の行に従って中継ルータBへ送ります。');
    ttl -= 1;
    if (ttl - 1 <= 0) { ttlDrop('tb'); return S; }
    hop('tb', 'dc', ttl, 3, '中継ルータB：データセンターへ', '<span class="mono">192.0.2.64/26</span>（192.0.2.64〜127）と <span class="mono">192.0.2.0/24</span> の両方に一致し、より長い /26 を選んでデータセンターのルータへ送ります。');
    ttl -= 1;
    if (ttl - 1 <= 0) { ttlDrop('dc'); return S; }
    hop('dc', 'web', ttl, 1, 'データセンターのルータ：サーバへ届ける', '<span class="mono">192.0.2.64/26</span> は直接つながっているネットワークなので、ARPテーブルからサーバのMACアドレスを引いて直接届けます。');
    ttl -= 1;

    function ttlDrop(at) {
      const names = { isp: 'ISPルータ', ta: '中継ルータA', tb: '中継ルータB', dc: 'データセンターのルータ' };
      add({ ph: 'hop', t: names[at] + '：TTLが0になり破棄', dropAt: at,
        pkt: Object.assign({}, synW({ ttl: '1' }), { info: 'このルータで TTL が 1 → 0 になる' }),
        d: '<p>' + names[at] + 'に届いたときTTLは1でした。転送するには1減らす必要があり、0になるのでパケットは捨てられます。ルータは送信元に<b>ICMP時間超過</b>（Time Exceeded）を返します。</p>' });
      const back = { isp: ['isp', 'home'], ta: ['ta', 'isp', 'home'], tb: ['tb', 'ta', 'isp', 'home'], dc: ['dc', 'tb', 'ta', 'isp', 'home'] }[at];
      add({ ph: 'hop', t: '停止：ICMP時間超過が戻ってくる', path: back.concat(['pc']), stop: '止まった場所：ルータの中継（TTL切れ）', screen: 'timeout', icmp: true,
        pkt: pk('home', 'pc', { label: 'ICMP', name: 'ICMP Time Exceeded', sip: '（' + names[at] + 'のアドレス）', dip: IP.pc, ttl: '—', ttlNote: 'このICMP自体のTTLは送信ルータが決める', proto: 'ICMP', info: 'タイプ11：TTLが0になりました' }),
        hl: { homeNat: 0 },
        d: '<p>ICMPはNATテーブルを使ってPCまで戻ってきます。<b>traceroute（tracert）</b>は、TTLを1, 2, 3…と増やしながら送ってこのICMPを集め、途中のルータを1台ずつ調べるコマンドです。</p><p>TTLは、経路がループしたときにパケットが永遠に回り続けないようにする仕組みです。</p>' });
    }

    /* --- TCP --- */
    const tArrive = ttl; // サーバ到着時のTTL
    add({ ph: 'tcp', t: 'SYN到着 → サーバがSYN/ACKを返す', path: ['web', 'dc', 'tb', 'ta', 'isp', 'home'],
      pkt: multi(['web', 'dc', 'tb', 'ta', 'isp', 'home'], { label: 'SYN/ACK', name: 'TCP SYN/ACK', sip: IP.web, dip: IP.homeW, proto: 'TCP', sport: 443, dport: 61001, info: 'SYN/ACK（seq=300, ack=101）：了解、こちらも接続したい' }, 64),
      d: '<p>SYNはTTL ' + tArrive + ' でサーバに届きました。443番ポートで待ち受けている（LISTEN）サーバは、<b>SYN/ACK</b> を返します。ack=101 は「seq=100 まで受け取った。次は101番から」という意味です。</p><p>返事の宛先は、サーバから見た相手＝ルータのグローバルアドレス <span class="mono">203.0.113.10:61001</span> です。</p>' });
    add({ ph: 'tcp', t: 'NATテーブルで宛先を戻す', path: ['home', 'pc'],
      pkt: pk('home', 'pc', { label: 'SYN/ACK', name: 'TCP SYN/ACK', sip: IP.web, dip: IP.pc, ttl: '59', ttlNote: 'サーバ送信時64、ルータ5台で−5', proto: 'TCP', sport: 443, dport: sport, info: 'SYN/ACK（seq=300, ack=101）' }),
      hl: { homeNat: 0, homeArp: 1 },
      d: '<p>ルータはNATテーブルを見て、宛先 <span class="mono">203.0.113.10:61001</span> を <span class="mono">192.168.1.10:50123</span> に戻してPCへ渡します。NATテーブルに対応がない通信は、外から入ってこられません。</p>' });
    add({ ph: 'tcp', t: 'ACK：接続が確立', path: ['pc', 'home', 'isp', 'ta', 'tb', 'dc', 'web'], screen: 'loading',
      pkt: multi(['pc', 'home', 'isp', 'ta', 'tb', 'dc', 'web'], { label: 'ACK', name: 'TCP ACK', sip: IP.homeW, dip: IP.web, proto: 'TCP', sport: 61001, dport: 443, info: 'ACK（seq=101, ack=301）', natNote: 'PCが送ったときの送信元は 192.168.1.10:50123' }, 64),
      ap: (st) => { st.pc.tcp = 'ESTABLISHED（' + IP.web + ':443）'; },
      d: '<p>PCがACKを返し、<b>3ウェイハンドシェイク</b>（SYN → SYN/ACK → ACK）が完了しました。お互いの通し番号（シーケンス番号）の初期値を確認し合ったので、ここから順序と再送を管理しながらデータを送れます。</p>' });

    /* --- TLS --- */
    const tlsPath = ['pc', 'home', 'isp', 'ta', 'tb', 'dc', 'web'];
    const tlsBack = tlsPath.slice().reverse();
    add({ ph: 'tls', t: 'ClientHello', path: tlsPath,
      pkt: multi(tlsPath, { label: 'Hello', name: 'TLS ClientHello', sip: IP.homeW, dip: IP.web, proto: 'TCP', sport: 61001, dport: 443, info: '使える暗号方式の一覧、鍵交換用の値（ECDHE）、接続先名 example.com（SNI）' }, 64),
      d: '<p>HTTPSでは、TCPの上で<b>TLS</b>のハンドシェイクを行います（ここではTLS 1.3）。PCは使える暗号方式と、鍵交換に使う一時的な公開値を送ります。</p>' });
    add({ ph: 'tls', t: 'ServerHello・証明書・Finished', path: tlsBack,
      pkt: multi(tlsBack, { label: 'Hello', name: 'TLS ServerHello ほか', sip: IP.web, dip: IP.homeW, proto: 'TCP', sport: 443, dport: 61001, info: '選んだ暗号方式と鍵交換用の値／証明書（example.com）／証明書の秘密鍵による署名／Finished。ServerHello より後は暗号化' }, 64),
      d: '<p>サーバは鍵交換用の値と、<b>サーバ証明書</b>、証明書に対応する秘密鍵で作った署名を送ります。双方の鍵交換用の値から、同じ<b>共通鍵</b>（セッション鍵）が計算できます。共通鍵そのものは通信路を流れません。</p>' });
    add({ ph: 'tls', t: 'PCが証明書を検証', screen: 'loading',
      d: '<p>PCは次を確かめます。</p><ul><li>証明書の発行者（中間CA）の署名を、さらに上位の認証局で検証し、<b>OSやブラウザに組み込まれたルート証明書</b>までたどれるか（証明書チェーン）</li><li>証明書の名前が example.com と一致し、有効期限内か。失効していないか</li><li>サーバが証明書の秘密鍵を持っていること（署名の検証）</li></ul><p>これで「本物の example.com と、盗聴されない共通鍵で話している」ことが保証されます。公開鍵暗号は鍵交換と認証に使い、データは処理の速い共通鍵暗号で暗号化します。</p>' });
    add({ ph: 'tls', t: 'Finished：暗号化通信の開始', path: tlsPath,
      pkt: multi(tlsPath, { label: 'Fin', name: 'TLS Finished', sip: IP.homeW, dip: IP.web, proto: 'TCP', sport: 61001, dport: 443, info: 'ここまでのやり取りが改ざんされていないことの確認（暗号化済み）' }, 64),
      d: '<p>PCもFinishedを送り、TLSのハンドシェイクが終わりました。ここから先のデータはすべて共通鍵で暗号化されます。</p>' });

    /* --- HTTP --- */
    add({ ph: 'http', t: 'HTTPリクエスト：GET /', path: tlsPath,
      pkt: multi(tlsPath, { label: 'GET', name: 'HTTP Request（TLSで暗号化）', sip: IP.homeW, dip: IP.web, proto: 'TCP', sport: 61001, dport: 443, info: 'GET / HTTP/1.1　Host: example.com（経路上からは暗号文にしか見えない）' }, 64),
      d: '<p>ようやくHTTPのリクエストです。中身は「トップページ（/）をください」。途中のルータから見えるのはIPアドレスやポート番号までで、<b>URLのパスや中身はTLSで暗号化</b>されています。</p>' });
    add({ ph: 'http', t: 'HTTPレスポンス：200 OK', path: tlsBack,
      pkt: multi(tlsBack, { label: '200', name: 'HTTP Response（TLSで暗号化）', sip: IP.web, dip: IP.homeW, proto: 'TCP', sport: 443, dport: 61001, info: 'HTTP/1.1 200 OK　Content-Type: text/html　本文：HTML' }, 64),
      d: '<p>サーバはステータスコード <b>200 OK</b> とHTMLを返します。大きなデータはTCPで複数のセグメントに分けて送られ、受信側が順番に並べ直します。</p>' });
    add({ ph: 'http', t: '表示完了', screen: 'page', done: true,
      d: '<p>ブラウザがHTMLを解釈して、ページが表示されました。ここまでに使った仕組みを並べると、<b>DHCP</b>（自分の設定）→ <b>ARP</b>（隣の機器のMAC）→ <b>DNS</b>（名前からIP）→ <b>経路判断とNAT</b>（どこへ渡すか、どの番号で出るか）→ <b>ルータの中継</b>（TTLを減らしながらバケツリレー）→ <b>TCP</b>（接続）→ <b>TLS</b>（認証と暗号化）→ <b>HTTP</b>（ページの取得）です。</p><p class="note">図の右上の「わざと止める」で機能を止めると、どこで止まるかを確かめられます。「シーケンス」に切り替えると、ここまでのやり取りを時間の順に見直せます。</p>' });
    return S;
  }

  /* ---------- 状態の計算 ---------- */
  function stateAt(steps, i) {
    const st = initState();
    for (let k = 0; k <= i; k++) if (steps[k].ap) steps[k].ap(st);
    return st;
  }

  /* ---------- 描画 ---------- */
  APL.registerLab('network', {
    mount(root) {
      let faults = { dhcp: false, dns: false, gw: false, nat: false, ttl3: false };
      let steps = build(faults);
      let raf = 0, animating = false, wide = false;
      let view = APL.store.get('netView', 'map') === 'seq' ? 'seq' : 'map';
      const I = APL.iso;

      /* ---- わざと止める ---- */
      const fdefs = [
        ['dhcp', 'DHCPを止める'], ['dns', 'DNSを止める'], ['gw', 'デフォルトゲートウェイを止める'], ['nat', 'NATを止める'], ['ttl3', 'TTLを3にする'],
      ];
      const fcount = h('b', { class: 'nf-n' });
      const fbox = h('details', { class: 'net-faults' },
        h('summary', { title: '機能を止めて、どこで止まるかを確かめる' }, 'わざと止める', fcount),
        h('div', { class: 'nf-pop' },
          h('p', { class: 'nf-note' }, '止めた機能があると、そこで通信が止まります。選ぶと最初からやり直します。'),
          fdefs.map(([k, label]) => {
            const cb = h('input', { type: 'checkbox' });
            cb.addEventListener('change', () => { faults[k] = cb.checked; steps = build(faults); drawFaultTags(); drawFaultCount(); stepper.reset(); });
            return h('label', { class: 'check' }, cb, label);
          })));
      function drawFaultCount() {
        const n = Object.values(faults).filter(Boolean).length;
        fcount.textContent = n ? String(n) : '';
        fbox.classList.toggle('on', n > 0);
      }
      const closeFaults = (e) => { if (fbox.open && !fbox.contains(e.target)) fbox.open = false; };
      document.addEventListener('click', closeFaults);
      fbox.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fbox.open) { fbox.open = false; fbox.querySelector('summary').focus(); } });

      /* ---- 表示の切り替え（ネットワーク／シーケンス）と全体表示 ---- */
      const vMap = h('button', { type: 'button', class: 'vt', onclick: () => setView('map') }, 'ネットワーク');
      const vSeq = h('button', { type: 'button', class: 'vt', onclick: () => setView('seq') }, 'シーケンス');
      const vtog = h('div', { class: 'vtog', role: 'group', 'aria-label': '図の表示' }, vMap, vSeq);
      const camBtn = h('button', { type: 'button', class: 'cam-btn', 'aria-pressed': 'false', title: '押すと全体を表示します。もう一度押すとパケットを追います', onclick: () => {
        wide = !wide;
        camBtn.setAttribute('aria-pressed', wide ? 'true' : 'false');
        aimCam(false);
      } }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, s('path', { d: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })), h('span', { class: 'cam-t' }, '全体を表示'));
      camBtn.setAttribute('aria-label', '全体を表示');

      /* ---- 図（斜め上から見たネットワーク） ---- */
      const svg = s('svg', { class: 'net-map', role: 'img', 'aria-label': 'ネットワーク構成図。ノートPC、自宅ルータ、ISPルータ、中継ルータA・B、データセンターのルータ、Webサーバ、DNSサーバ群' });
      const gZone = s('g', { transform: `translate(${O[0]},${O[1]})` }), gLink = s('g'), gRoute = s('g'), gDev = s('g'), gTag = s('g'), gUrl = s('g'), gPkt = s('g');
      svg.append(gZone, gLink, gRoute, gDev, gTag, gUrl, gPkt);
      ZONES.forEach(([t, x0, x1, y0, y1]) => {
        gZone.appendChild(I.plate(x0 * U, x1 * U, y0 * U, y1 * U, null));
        const [ex, ey] = I.p((x0 + 0.13) * U, (y1 - 0.12) * U, 0);
        gZone.appendChild(s('text', { class: 'iso-zone', transform: `matrix(${K} -0.5 ${K} 0.5 ${APL.round(ex, 2)} ${APL.round(ey, 2)})` }, t));
      });
      const linkEls = {};
      LINKS.forEach(([a, b, label, wifi]) => {
        const [x1, y1] = POS[a], [x2, y2] = POS[b];
        const l = s('line', { class: 'link' + (wifi ? ' wifi' : ''), x1, y1, x2, y2 });
        linkEls[a + '-' + b] = linkEls[b + '-' + a] = l;
        gLink.appendChild(l);
        l.appendChild(s('title', null, label ? label : ''));
      });
      const devs = {
        pc: I.laptop(POS.pc[0], POS.pc[1], { name: 'ノートPC', sub: 'IP 未設定' }),
        home: I.wifi(POS.home[0], POS.home[1], { name: '自宅ルータ', sub: ['LAN 192.168.1.1', 'WAN 203.0.113.10'] }),
        isp: I.router(POS.isp[0], POS.isp[1], { name: 'ISPルータ', sub: '203.0.113.1' }),
        ta: I.router(POS.ta[0], POS.ta[1], { name: '中継ルータA', sub: '198.51.100.2' }),
        tb: I.router(POS.tb[0], POS.tb[1], { name: '中継ルータB', sub: '198.51.100.6' }),
        dc: I.router(POS.dc[0], POS.dc[1], { name: 'DCルータ', sub: '198.51.100.10' }),
        web: I.server(POS.web[0], POS.web[1], { name: 'Webサーバ', sub: ['example.com', IP.web], units: 4, h: 72, tag: 'WEB' }),
        res: I.server(POS.res[0], POS.res[1], { name: 'フルサービスリゾルバ', sub: IP.res, tag: 'DNS', label: 'right' }),
        root: I.server(POS.root[0], POS.root[1], { name: 'ルートサーバ', sub: IP.root, tag: 'DNS', label: 'right' }),
        tld: I.server(POS.tld[0], POS.tld[1], { name: '.com TLDサーバ', sub: IP.tld, tag: 'DNS', label: 'right' }),
        auth: I.server(POS.auth[0], POS.auth[1], { name: '権威DNSサーバ', sub: IP.auth, tag: 'DNS', label: 'right' }),
      };
      Object.keys(devs).sort((a, b) => (W[a][0] + W[a][1]) - (W[b][0] + W[b][1])).forEach((k) => gDev.appendChild(devs[k]));
      const pcSub = devs.pc.querySelector('.iso-sub');

      /* 全体の範囲（区域・機器・吹き出しを囲む） */
      const FULL = (() => {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        const add = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
        ZONES.forEach(([, a, b, c, d]) => [[a, c], [b, c], [a, d], [b, d]].forEach(([X, Y]) => { const p = at(X, Y); add(p[0], p[1] + 6); }));
        Object.keys(POS).forEach((k) => { add(POS[k][0] - 84, POS[k][1] - LIFT[k] - 18); add(POS[k][0] + (W[k][0] < -1 ? 190 : 84), POS[k][1] + (W[k][0] < -1 ? 20 : 76)); });
        add(POS.pc[0] - 108, POS.pc[1] - 200);
        return { x: Math.floor(x0 - 10), y: Math.floor(y0 - 10), w: Math.ceil(x1 - x0 + 20), h: Math.ceil(y1 - y0 + 20) };
      })();
      svg.setAttribute('viewBox', [FULL.x, FULL.y, FULL.w, FULL.h].join(' '));
      svg.style.aspectRatio = FULL.w + ' / ' + FULL.h;

      /* ---- カメラ（いま動いているところへ寄る） ---- */
      let cam = Object.assign({}, FULL), camT = Object.assign({}, FULL), camRaf = 0;
      const setVB = (r) => svg.setAttribute('viewBox', [r.x, r.y, r.w, r.h].map((v) => APL.round(v, 1)).join(' '));
      function camTo(r, instant) {
        camT = r;
        if (instant || APL.reduceMotion()) { cancelAnimationFrame(camRaf); camRaf = 0; cam = Object.assign({}, r); setVB(cam); return; }
        if (!camRaf) camRaf = requestAnimationFrame(camLoop);
      }
      function camLoop() {
        camRaf = 0;
        let done = true;
        ['x', 'y', 'w', 'h'].forEach((p) => {
          const d = camT[p] - cam[p];
          if (Math.abs(d) > 0.4) { cam[p] += d * 0.13; done = false; } else cam[p] = camT[p];
        });
        setVB(cam);
        if (!done) camRaf = requestAnimationFrame(camLoop);
      }
      const narrow = () => mapBox.clientWidth > 0 && mapBox.clientWidth < 520;
      function clampRect(x0, y0, w, h0) {
        const ar = FULL.w / FULL.h;
        let w2 = w, h2 = h0;
        if (w2 / h2 > ar) { const nh = w2 / ar; y0 -= (nh - h2) / 2; h2 = nh; } else { const nw = h2 * ar; x0 -= (nw - w2) / 2; w2 = nw; }
        if (w2 >= FULL.w) return Object.assign({}, FULL);
        x0 = APL.clamp(x0, FULL.x, FULL.x + FULL.w - w2);
        y0 = APL.clamp(y0, FULL.y, FULL.y + FULL.h - h2);
        return { x: x0, y: y0, w: w2, h: h2 };
      }
      function fitRect(ids, withUrl) {
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        ids.forEach((id) => {
          const [x, y] = POS[id], dns = W[id][0] < -1;
          x0 = Math.min(x0, x - 112); x1 = Math.max(x1, x + (dns ? 200 : 112));
          y0 = Math.min(y0, y - LIFT[id] - 30); y1 = Math.max(y1, y + (dns ? 40 : 84));
        });
        if (withUrl) { y0 = Math.min(y0, POS.pc[1] - 200); x0 = Math.min(x0, POS.pc[0] - 112); }
        // 寄りすぎない（画面上で1.4倍まで）
        const r = svg.getBoundingClientRect();
        const minW = Math.max(FULL.w * 0.5, r.width ? Math.min(r.width, r.height * FULL.w / FULL.h) / 1.4 : 0);
        if (x1 - x0 < minW) { const c = (x0 + x1) / 2; x0 = c - minW / 2; x1 = c + minW / 2; }
        return clampRect(x0, y0, x1 - x0, y1 - y0);
      }
      function trackRect(x, y) {
        const w = FULL.w * 0.46, h0 = w * FULL.h / FULL.w;
        return clampRect(x - w / 2, y - h0 / 2, w, h0);
      }
      const idsOf = (st) => (st.path ? st.path : [pkHold(st)]);
      const showsUrl = (st) => idsOf(st).indexOf('pc') >= 0 && screenAt(steps.indexOf(st)) !== 'desk';
      function aimCam(instant) {
        if (wide) { camTo(Object.assign({}, FULL), instant); return; }
        const st = steps[stepper.index];
        if (!st) return;
        if (stepper.index === 0 || st.done) { camTo(Object.assign({}, FULL), instant); return; }
        const ids = idsOf(st);
        if (narrow()) { const p = POS[ids[ids.length - 1]]; camTo(trackRect(p[0], p[1] - 50), instant); }
        else camTo(fitRect(ids, showsUrl(st)), instant);
      }

      /* ---- ノートPCの画面と吹き出し（ブラウザの様子） ---- */
      const URLS = {
        nonet: ['（ネットワークなし）', 'ネットワークに接続できません', true],
        typing: ['example.com', '名前（ドメイン名）からIPアドレスを調べる', false],
        loading: ['example.com', '接続しています…', false],
        dnserr: ['example.com', 'サーバのIPアドレスが見つかりません', true],
        timeout: ['example.com', '接続がタイムアウトしました', true],
        page: ['example.com', 'Example Domain を表示しました', false],
      };
      function drawUrl(kind) {
        APL.clear(gUrl);
        const u = URLS[kind];
        if (!u) return;
        const [x, y] = POS.pc;
        const g = s('g', { class: 'url-bubble', transform: `translate(${x - 6},${y - 150})` });
        g.appendChild(s('path', { class: 'url-bg', d: 'M-104 -32 H104 a8 8 0 0 1 8 8 V22 a8 8 0 0 1 -8 8 H-6 L-18 46 L-24 30 H-104 a8 8 0 0 1 -8 -8 V-24 a8 8 0 0 1 8 -8 Z' }));
        g.appendChild(s('rect', { class: 'url-bar', x: -102, y: -26, width: 204, height: 26, rx: 13 }));
        g.appendChild(s('circle', { class: 'url-dot' + (u[2] ? ' err' : ''), cx: -88, cy: -13, r: 4.5 }));
        g.appendChild(s('text', { class: 'url-t', x: -77, y: -7.5 }, u[0]));
        g.appendChild(s('text', { class: 'url-s' + (u[2] ? ' err' : ''), x: -102, y: 21 }, u[1]));
        gUrl.appendChild(g);
      }
      function drawScreen(kind) {
        const g = devs.pc.screen;
        APL.clear(g);
        if (!kind || kind === 'desk') return;
        if (kind === 'nonet') { g.appendChild(s('path', { class: 'scr-x', d: 'M-8 -35 L8 -19 M8 -35 L-8 -19' })); return; }
        g.appendChild(s('rect', { class: 'scr-bar', x: -25, y: -43, width: 50, height: 7, rx: 3.5 }));
        if (kind === 'typing') { g.appendChild(s('path', { class: 'scr-ln', d: 'M-20 -39.5 H2 M6 -42 V-37' })); return; }
        if (kind === 'loading') { [-8, 0, 8].forEach((xx) => g.appendChild(s('circle', { class: 'scr-dot', cx: xx, cy: -24, r: 2.2 }))); return; }
        if (kind === 'dnserr' || kind === 'timeout') { g.appendChild(s('path', { class: 'scr-x', d: 'M-7 -31 L7 -17 M7 -31 L-7 -17' })); return; }
        if (kind === 'page') {
          g.appendChild(s('rect', { class: 'scr-h', x: -24, y: -32, width: 30, height: 5, rx: 1 }));
          [-23, -18, -13].forEach((yy, k) => g.appendChild(s('rect', { class: 'scr-p', x: -24, y: yy, width: k === 2 ? 26 : 46, height: 2.6, rx: 1 })));
        }
      }

      /* ---- わざと止めた機能の札・破棄の印 ---- */
      function drawFaultTags() {
        APL.clear(gTag);
        const tags = [];
        if (faults.dhcp) tags.push(['home', 'DHCP停止']);
        if (faults.gw) tags.push(['home', '転送停止']);
        if (faults.nat) tags.push(['home', 'NAT停止']);
        if (faults.dns) tags.push(['res', 'DNS停止']);
        if (faults.ttl3) tags.push(['pc', 'TTL=3']);
        const n = {};
        tags.forEach(([id, t]) => {
          const k = n[id] = (n[id] || 0) + 1;
          const [x, y] = POS[id];
          const w = APL.measure(t, 13) + 14;
          const tx = x + 40, ty = y - LIFT[id] + 18 + (k - 1) * 24;
          gTag.appendChild(s('rect', { class: 'fault-tag', x: tx, y: ty - 13, width: w, height: 20, rx: 4 }));
          gTag.appendChild(s('text', { class: 'fault-tag-t', x: tx + 7, y: ty + 1.5 }, t));
        });
        devs.res.classList.toggle('down', !!faults.dns);
      }
      function drawDrop(at2) {
        const [x, y0] = POS[at2];
        const y = y0 - LIFT[at2] + 10;
        gPkt.appendChild(s('circle', { class: 'drop-bg', cx: x, cy: y, r: 19 }));
        gPkt.appendChild(s('path', { class: 'drop-x', d: `M${x - 9} ${y - 9} L${x + 9} ${y + 9} M${x + 9} ${y - 9} L${x - 9} ${y + 9}` }));
        gPkt.appendChild(s('text', { class: 'drop-t', x, y: y - 27, 'text-anchor': 'middle' }, '破棄'));
      }

      /* ---- 通り道（点線の矢印）とパケットの名札 ---- */
      function drawRoute(st) {
        APL.clear(gRoute);
        if (!st.path || st.path.length < 2) return;
        const pts = st.path.map((n) => POS[n]);
        const c = color(st);
        gRoute.appendChild(s('path', { class: 'net-route', style: 'stroke:' + c, d: 'M' + pts.map((p) => APL.round(p[0], 1) + ' ' + APL.round(p[1], 1)).join(' L') }));
        // 矢じり（最後の区間の6割の位置）
        const a = pts[pts.length - 2], b = pts[pts.length - 1];
        const mx = a[0] + (b[0] - a[0]) * 0.62, my = a[1] + (b[1] - a[1]) * 0.62;
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
        gRoute.appendChild(s('path', { class: 'net-arrow', style: 'fill:' + c, d: 'M8 0 L-7 -7 L-3 0 L-7 7 Z', transform: `translate(${APL.round(mx, 1)},${APL.round(my, 1)}) rotate(${APL.round(ang, 1)})` }));
      }
      function drawPkt(st, dir) {
        cancelAnimationFrame(raf);
        animating = false;
        APL.clear(gPkt);
        if (!st.pkt) { if (st.dropAt) drawDrop(st.dropAt); return; }
        const b = I.badge(st.pkt.label || '', color(st));
        gPkt.appendChild(b);
        const ids = idsOf(st);
        const pts = ids.map((n) => POS[n]);
        const end = ids[ids.length - 1];
        if (dir === 1 && st.path && !APL.reduceMotion()) animate(b, pts, LIFT[end]);
        else { const p = pts[pts.length - 1]; b.setAttribute('transform', `translate(${p[0]},${p[1] - LIFT[end]})`); }
        if (st.dropAt) drawDrop(st.dropAt);
      }
      function animate(el, pts, endLift) {
        const lens = [];
        let total = 0;
        for (let k = 0; k < pts.length - 1; k++) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); lens.push(l); total += l; }
        const dur = APL.clamp(total * 2.4, 650, 3000);
        const startLift = LIFT[steps[stepper.index].path[0]] || 40, travel = 34;
        const t0 = performance.now();
        animating = true;
        const track = narrow() && !wide;
        const frame = (now) => {
          const t = Math.min(1, (now - t0) / dur);
          const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          let d = e * total, k = 0;
          while (k < lens.length - 1 && d > lens[k]) { d -= lens[k]; k++; }
          const r = lens[k] ? d / lens[k] : 1;
          const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * r;
          const y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * r;
          const lift = t < 0.12 ? startLift + (travel - startLift) * (t / 0.12) : t > 0.85 ? travel + (endLift - travel) * ((t - 0.85) / 0.15) : travel;
          el.setAttribute('transform', `translate(${APL.round(x, 1)},${APL.round(y - lift, 1)})`);
          if (track) camTo(trackRect(x, y - 50));
          if (t < 1) raf = requestAnimationFrame(frame); else animating = false;
        };
        raf = requestAnimationFrame(frame);
      }
      function pkHold(st) { return st.dropAt || (st.ph === 'route' ? 'home' : 'pc'); }
      function lastPktFor(i) { for (let k = i - 1; k >= 0; k--) if (steps[k].pkt) return steps[k].pkt; return null; }
      function screenAt(i) { for (let k = i; k >= 0; k--) if (steps[k] && steps[k].screen) return steps[k].screen; return 'desk'; }

      /* ---- シーケンス図 ---- */
      const seqHead = s('svg', { class: 'seq-head', 'aria-hidden': 'true' });
      const seqBody = s('svg', { class: 'seq-body', role: 'img', 'aria-label': 'ここまでのやり取りを時間の順に並べた図（シーケンス図）' });
      const seqScroll = h('div', { class: 'seq-scroll' }, seqBody);
      const seqBox = h('div', { class: 'seq' }, h('div', { class: 'seq-hwrap' }, seqHead), seqScroll);
      seqScroll.addEventListener('scroll', () => { seqHead.parentNode.scrollLeft = seqScroll.scrollLeft; });
      const cut = (p) => (p.length > 13 ? p.slice(0, 12) + '…' : p);
      const shortT = (t) => cut(String(t).split('：')[0]);
      const noteT = (st) => { const p = String(st.t).split('：'); return cut((st.stop || st.dropAt) && p[1] ? p[1] : p[0]); };
      function drawSeq(i) {
        if (view !== 'seq') return;
        const Wd = Math.max(seqBox.clientWidth - 2, 620);
        const GUT = 48, colW = (Wd - GUT - 6) / COLS.length;
        const cx = (id) => GUT + (COLS.findIndex((c) => c.id === id) + 0.5) * colW;
        APL.clear(seqHead);
        seqHead.setAttribute('viewBox', `0 0 ${Wd} 50`);
        seqHead.setAttribute('width', Wd); seqHead.setAttribute('height', 50);
        seqHead.appendChild(s('text', { class: 'seq-col sub', x: 24, y: 30, 'text-anchor': 'middle' }, '番号'));
        COLS.forEach((c) => {
          const x = cx(c.id);
          c.t.forEach((t, k) => seqHead.appendChild(s('text', { class: 'seq-col', x, y: c.t.length === 1 ? 30 : 21 + k * 17, 'text-anchor': 'middle' }, t)));
        });
        const rows = [];
        let prevPh = null;
        for (let k = 0; k <= i; k++) {
          const st = steps[k];
          if (st.ph !== prevPh) { rows.push({ g: st.ph, st }); prevPh = st.ph; }
          rows.push({ k, st });
        }
        const RH = 40, GH = 30;
        let y = 6;
        rows.forEach((r) => { r.y = y; y += r.g ? GH : RH; });
        const H = y + 14;
        APL.clear(seqBody);
        seqBody.setAttribute('viewBox', `0 0 ${Wd} ${H}`);
        seqBody.setAttribute('width', Wd); seqBody.setAttribute('height', H);
        COLS.forEach((c) => seqBody.appendChild(s('line', { class: 'seq-life', x1: cx(c.id), x2: cx(c.id), y1: 0, y2: H })));
        let curY = 0;
        rows.forEach((r) => {
          if (r.g) {
            const c = color(r.st), t = PHN[r.g] || '';
            seqBody.appendChild(s('rect', { class: 'seq-gbg', x: 4, y: r.y + 6, width: Wd - 8, height: GH - 10, rx: 5 }));
            seqBody.appendChild(s('circle', { cx: 16, cy: r.y + GH / 2 + 1, r: 4.5, fill: c }));
            seqBody.appendChild(s('text', { class: 'seq-g', x: 27, y: r.y + GH / 2 + 5.5 }, t));
            return;
          }
          const st = r.st, k = r.k, cur = k === i, c = color(st);
          const g = s('g', { class: 'seq-row' + (cur ? ' cur' : ''), role: 'button', tabindex: '-1', 'aria-label': 'ステップ' + (k + 1) + '：' + st.t });
          g.addEventListener('click', () => { stepper.stop(); stepper.go(k, 0); });
          g.appendChild(s('rect', { class: 'seq-hit', x: 2, y: r.y + 2, width: Wd - 4, height: RH - 4, rx: 6 }));
          g.appendChild(s('circle', { cx: 24, cy: r.y + RH / 2, r: 11.5, fill: c }));
          g.appendChild(s('text', { class: 'seq-no', x: 24, y: r.y + RH / 2 + 4.5, 'text-anchor': 'middle', fill: APL.onColor(c) }, String(k + 1)));
          const p = st.path, pk = st.pkt;
          const ym = r.y + RH / 2 + 7;
          if (pk && p && p.length > 1 && colOf(p[0]) !== colOf(p[p.length - 1])) {
            const x1 = cx(colOf(p[0])), x2 = cx(colOf(p[p.length - 1]));
            const dir2 = x2 > x1 ? 1 : -1;
            g.appendChild(s('line', { class: 'seq-arr', x1, x2: x2 - dir2 * 7, y1: ym, y2: ym, style: 'stroke:' + c }));
            g.appendChild(s('path', { d: `M${x2} ${ym} L${x2 - dir2 * 10} ${ym - 5.5} L${x2 - dir2 * 10} ${ym + 5.5} Z`, fill: c }));
            g.appendChild(s('text', { class: 'seq-lbl', x: (x1 + x2) / 2, y: ym - 7, 'text-anchor': 'middle' }, pk.name));
            if (st.dropAt) { const xd = cx(colOf(st.dropAt)); g.appendChild(s('path', { class: 'seq-drop', d: `M${xd - 7} ${ym - 7} L${xd + 7} ${ym + 7} M${xd + 7} ${ym - 7} L${xd - 7} ${ym + 7}` })); }
          } else if (pk && p && p.length > 1) {
            const x = cx(colOf(p[0]));
            g.appendChild(s('path', { class: 'seq-arr', d: `M${x} ${ym - 9} H${x + 26} V${ym + 3} H${x + 8}`, style: 'stroke:' + c, fill: 'none' }));
            g.appendChild(s('path', { d: `M${x + 1} ${ym + 3} L${x + 10} ${ym - 2} L${x + 10} ${ym + 8} Z`, fill: c }));
            g.appendChild(s('text', { class: 'seq-lbl', x: x + 32, y: ym - 1 }, pk.name + '（' + shortT(st.t) + '）'));
          } else {
            const at2 = colOf(st.dropAt ? st.dropAt : pkHold(st));
            const x = cx(at2), t = noteT(st);
            const w = APL.measure(t, 13) + 18;
            const bx = APL.clamp(x - w / 2, GUT, Wd - w - 4);
            g.appendChild(s('rect', { class: 'seq-note' + (st.stop ? ' stop' : st.done ? ' done' : ''), x: bx, y: r.y + 8, width: w, height: RH - 16, rx: 5 }));
            g.appendChild(s('text', { class: 'seq-nt', x: bx + w / 2, y: r.y + RH / 2 + 4.5, 'text-anchor': 'middle' }, t));
            if (st.dropAt) g.appendChild(s('path', { class: 'seq-drop', d: `M${bx - 18} ${r.y + RH / 2 - 7} l14 14 m0 -14 l-14 14` }));
          }
          if (cur) curY = r.y;
          seqBody.appendChild(g);
        });
        const top = curY, vh = seqScroll.clientHeight;
        if (top < seqScroll.scrollTop + 10 || top + RH > seqScroll.scrollTop + vh - 10) seqScroll.scrollTop = Math.max(0, top - vh * 0.6);
        seqHead.parentNode.scrollLeft = seqScroll.scrollLeft;
      }

      /* ---- 右：ステップの詳細 ---- */
      const sideBox = h('div', { class: 'net-side' });
      const ep = (ip, pt) => ip + (pt != null ? ':' + pt : '');
      function card(p, prevP, k) {
        const c = color(steps[k]);
        const chg = (...keys) => !!prevP && keys.some((x) => String(prevP[x]) !== String(p[x]));
        const row = (label, v, ch, note) => [h('dt', null, label), h('dd', { class: ch ? 'chg' : null }, h('span', { class: 'mono' }, v), note ? h('small', null, note) : null)];
        return h('div', { class: 'pk-card', style: '--c:' + c },
          h('div', { class: 'pk-card-h' },
            h('span', { class: 'pk-badge' }, h('i'), p.label),
            h('b', null, p.name),
            h('span', { class: 'pk-no' }, 'パケット No.' + (k + 1))),
          h('div', { class: 'pk-route' },
            h('span', { class: 'mono' + (chg('sip', 'sport') ? ' chg' : '') }, ep(p.sip, p.sport)), h('span', { class: 'pk-arr', 'aria-label': 'から' }, '→'),
            h('span', { class: 'mono' + (chg('dip', 'dport') ? ' chg' : '') }, ep(p.dip, p.dport))),
          h('dl', { class: 'pk-f' },
            row('宛先MAC', p.dmac, chg('dmac'), p.macNote),
            row('送信元MAC', p.smac, chg('smac')),
            row('送信元IP', ep(p.sip, p.sport), chg('sip', 'sport'), p.natNote),
            row('宛先IP', ep(p.dip, p.dport), chg('dip', 'dport')),
            row('TTL', p.ttl != null ? String(p.ttl) : '—', chg('ttl'), p.ttlNote),
            row('プロトコル', p.proto + (p.sport != null ? '（' + p.sport + ' → ' + p.dport + '）' : ''), chg('proto')),
            [h('dt', null, '中身'), h('dd', { class: 'pk-info' }, p.info || '')]),
          prevP ? h('p', { class: 'pk-note' }, h('span', { class: 'chg-sw' }), '1つ前のパケットから変わった値') : null);
      }
      function changed(cur, prev, hl) {
        const out = [];
        const c = cur.pc, p = prev.pc;
        const kv = [['ip', 'IPアドレス'], ['mask', 'サブネットマスク'], ['gw', 'デフォルトゲートウェイ'], ['dns', 'DNSサーバ'], ['tcp', 'TCP接続']].filter(([k2]) => c[k2] !== p[k2]);
        if (kv.length) out.push(h('div', { class: 'chg-box' }, h('div', { class: 'chg-h' }, 'ノートPCの設定'),
          h('dl', { class: 'kv' }, kv.map(([k2, label]) => [h('dt', null, label), h('dd', { class: 'marker' }, c[k2] || '—')]))));
        const T = (who, key, title, head, cols, hk) => {
          const a = cur[who][key], b = prev[who][key];
          const ch = JSON.stringify(a) !== JSON.stringify(b);
          if (!ch && (hk == null || hl[hk] == null)) return;
          out.push(h('div', { class: 'chg-box' }, h('div', { class: 'chg-h' }, (who === 'pc' ? 'ノートPC' : '自宅ルータ') + 'の' + title),
            a.length ? APL.table(head, rowsDiff(a, b, cols, hk != null ? hl[hk] : null), { cls: 'compact' }) : h('p', { class: 'small empty-cell', style: { margin: 0 } }, '（空）')));
        };
        T('pc', 'routes', '経路表', ['宛先', '次の転送先', 'IF'], ['dst', 'nh', 'ifc'], 'pcRoute');
        T('pc', 'arp', 'ARPテーブル', ['IPアドレス', 'MACアドレス'], ['ip', 'mac'], 'pcArp');
        T('pc', 'dnsc', 'DNSキャッシュ', ['名前', 'IPアドレス', '有効期間'], ['name', 'ip', 'ttl']);
        T('home', 'routes', '経路表', ['宛先', '次の転送先', 'IF'], ['dst', 'nh', 'ifc'], 'homeRoute');
        T('home', 'arp', 'ARPテーブル', ['IPアドレス', 'MACアドレス', 'IF'], ['ip', 'mac', 'ifc'], 'homeArp');
        T('home', 'nat', 'NATテーブル（NAPT）', ['種類', '内側', '外側', '相手'], ['proto', 'inside', 'outside', 'peer'], 'homeNat');
        T('home', 'dhcp', 'DHCPの払い出し', ['IPアドレス', 'MACアドレス', '期限'], ['ip', 'mac', 'exp']);
        T('home', 'dnsc', 'DNSキャッシュ', ['名前', 'IPアドレス', '有効期間'], ['name', 'ip', 'ttl']);
        return out;
      }
      function renderSide(i, cur, prev) {
        const st = steps[i];
        APL.clear(sideBox);
        sideBox.appendChild(h('h3', { class: 'pl-title' }, st.t));
        sideBox.appendChild(h('div', { class: 'net-desc', html: st.d || '' }));
        if (st.stop) sideBox.appendChild(h('div', { class: 'stopmsg' }, st.stop));
        if (st.done) {
          const nPk = steps.filter((x) => x.pkt).length;
          sideBox.appendChild(h('div', { class: 'okmsg' }, 'example.com が表示されました'));
          sideBox.appendChild(h('dl', { class: 'net-sum' },
            h('div', null, h('dt', null, 'ステップ'), h('dd', null, String(steps.length))),
            h('div', null, h('dt', null, '流れたパケット'), h('dd', null, String(nPk))),
            h('div', null, h('dt', null, '通った機器'), h('dd', null, '11台')),
            h('div', null, h('dt', null, '使った仕組み'), h('dd', { class: 'wide' }, 'DHCP・ARP・DNS・経路判断・NAPT・ルータの中継・TCP・TLS・HTTP'))));
        }
        if (st.pkt) sideBox.appendChild(card(st.pkt, lastPktFor(i), i));
        const ch = changed(cur, prev, st.hl || {});
        if (ch.length) sideBox.appendChild(h('section', { class: 'chg-sec' },
          h('h4', null, 'このステップで変わった・参照した表'),
          h('p', { class: 'pk-note' }, h('span', { class: 'chg-sw' }), '増えた・変わった行　', h('span', { class: 'chg-sw ref' }), '参照した行'),
          ch));
      }

      /* ---- 下：パケットの流れ・機器の表 ---- */
      const flowWrap = h('div', { class: 'flow-wrap' });
      function drawFlow(i) {
        const ks = [];
        for (let k = 0; k <= i; k++) if (steps[k].pkt) ks.push(k);
        APL.clear(flowWrap);
        if (!ks.length) { flowWrap.appendChild(h('p', { class: 'small muted', style: { margin: '6px 2px' } }, 'まだパケットは流れていません。「次へ」で進めてください。')); return; }
        let curTr = null;
        const t = h('table', { class: 't compact flow-t' },
          h('thead', h('tr', h('th', '番号'), h('th', '段階'), h('th', '送信元'), h('th', '宛先'), h('th', 'プロトコル'), h('th', '情報'), h('th', { class: 'num' }, 'TTL'))),
          h('tbody', ks.map((k) => {
            const st = steps[k], p = st.pkt, c = color(st);
            const tr = h('tr', { class: k === i ? 'now' : null, tabindex: '0', title: 'このステップへ移る',
              onclick: () => { stepper.stop(); stepper.go(k, 0); },
              onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); stepper.stop(); stepper.go(k, 0); } } },
            h('td', null, h('span', { class: 'flow-no', style: { background: c, color: APL.onColor(c) } }, String(k + 1))),
            h('td', null, h('span', { class: 'ph-chip', style: '--c:' + c }, h('i'), st.icmp ? 'ICMP' : PHN[st.ph])),
            h('td', { class: 'mono' }, ep(p.sip, p.sport)),
            h('td', { class: 'mono' }, ep(p.dip, p.dport)),
            h('td', { class: 'mono' }, p.proto),
            h('td', { class: 'flow-info' }, h('b', null, p.name), '　', p.info || ''),
            h('td', { class: 'mono num' }, p.ttl != null ? String(p.ttl) : '—'));
            if (k === i) curTr = tr;
            return tr;
          })));
        flowWrap.appendChild(t);
        const tr = curTr || t.tBodies[0].lastChild;
        const top = tr.offsetTop;
        if (top < flowWrap.scrollTop + 34 || top > flowWrap.scrollTop + flowWrap.clientHeight - 34) flowWrap.scrollTop = Math.max(0, top - flowWrap.clientHeight + 70);
      }
      const pcPanel = h('div', { class: 'panel' });
      const homePanel = h('div', { class: 'panel' });
      const legend = h('div', { class: 'net-legend', 'aria-label': '色の意味' }, LEGEND.map(([t, c]) => h('span', null, h('i', { style: { background: APL.C[c] } }), t)));
      const flowPane = h('div', { class: 'dock-pane' }, h('p', { class: 'small muted', style: { margin: '0 0 6px' } }, 'ここまでに流れたパケット。行を押すと、そのステップへ移ります。'), flowWrap);
      const devPane = h('div', { class: 'dock-pane', hidden: true },
        h('p', { class: 'small muted', style: { margin: '0 0 8px' } }, 'ステップごとに書き換わる表です。黄色：このステップで増えた・変わった行　青：このステップで参照した行'),
        h('div', { class: 'grid2' }, pcPanel, homePanel));
      const tFlow = h('button', { type: 'button', role: 'tab', class: 'dock-tab', 'aria-selected': 'true', onclick: () => setDock('flow') }, 'パケットの流れ');
      const tDev = h('button', { type: 'button', role: 'tab', class: 'dock-tab', 'aria-selected': 'false', onclick: () => setDock('dev') }, '機器の表');
      const dockTabs = h('div', { class: 'dock-tabs', role: 'tablist', 'aria-label': '下の表' }, tFlow, tDev);
      function setDock(t) {
        tFlow.setAttribute('aria-selected', t === 'flow' ? 'true' : 'false');
        tDev.setAttribute('aria-selected', t === 'dev' ? 'true' : 'false');
        flowPane.hidden = t !== 'flow';
        devPane.hidden = t !== 'dev';
        legend.hidden = t !== 'flow';
        if (t === 'flow') drawFlow(stepper.index);
      }

      /* ---- 組み立て ---- */
      const mapBox = h('div', { class: 'net-mapbox' }, svg);
      const figBox = h('div', { class: 'net-fig' }, mapBox, seqBox);
      const stepper = APL.stepper({
        total: () => steps.length,
        title: (i) => steps[i].t,
        onStep: (i, dir) => renderStep(i, dir),
        delay: (i) => {
          const n = steps[i + 1] && steps[i + 1].path ? steps[i + 1].path.length - 1 : 0;
          return 1700 + n * 380;
        },
      });
      const player = APL.player({
        stepper,
        head: vtog,
        headRight: [camBtn, fbox],
        stage: figBox,
        side: sideBox,
        badge: (i) => { const st = steps[i]; const c = color(st); return h('span', { class: 'ph-chip', style: '--c:' + c }, h('i'), st.icmp ? 'ICMP' : PHN[st.ph] || ''); },
        sideTitle: (i) => (steps[i].done ? 'まとめ' : steps[i].stop ? '止まった場所' : 'ステップの詳細'),
        group: (k) => ({ key: steps[k].ph, title: PHN[steps[k].ph] || steps[k].ph }),
        complete: (i) => !!steps[i].done,
        sideState: (i) => (steps[i].done ? 'ok' : steps[i].stop ? 'stop' : ''),
        dock: h('div', null, h('div', { class: 'dock-head' }, dockTabs, legend), flowPane, devPane),
      });
      root.appendChild(player.el);
      root.appendChild(h('p', { class: 'note', style: { marginTop: '10px' } }, 'IPアドレスは説明用に予約された番号（RFC 5737）とプライベートアドレス（RFC 1918）、MACアドレスも説明用の範囲（RFC 7042）です。無線LAN区間のフレームには実際には宛先・送信元以外のアドレス欄もありますが、ここでは宛先MAC・送信元MACだけを示します。'));
      stepper.bindKeys(root);

      function setView(v) {
        view = v;
        APL.store.set('netView', v);
        vMap.setAttribute('aria-pressed', v === 'map' ? 'true' : 'false');
        vSeq.setAttribute('aria-pressed', v === 'seq' ? 'true' : 'false');
        mapBox.hidden = v !== 'map';
        seqBox.hidden = v !== 'seq';
        camBtn.hidden = v !== 'map';
        if (v === 'seq') drawSeq(stepper.index); else aimCam(true);
      }

      function renderStep(i, dir) {
        const st = steps[i];
        const cur = stateAt(steps, i);
        const prev = i > 0 ? stateAt(steps, i - 1) : initState();
        renderSide(i, cur, prev);
        renderPC(cur, prev, st.hl || {});
        renderHome(cur, prev, st.hl || {});
        if (!flowPane.hidden) drawFlow(i);
        // 図
        pcSub.textContent = cur.pc.ip && cur.pc.ip.indexOf('（') !== 0 ? cur.pc.ip : 'IP 未設定';
        const scr = screenAt(i);
        drawUrl(idsOf(st).indexOf('pc') >= 0 || st.done || i === 0 ? scr : null);
        drawScreen(scr);
        Object.keys(devs).forEach((k) => devs[k].classList.remove('active'));
        Object.values(linkEls).forEach((l) => l.classList.remove('lit'));
        if (st.path) {
          st.path.forEach((n) => devs[n].classList.add('active'));
          for (let k = 0; k < st.path.length - 1; k++) { const l = linkEls[st.path[k] + '-' + st.path[k + 1]]; if (l) l.classList.add('lit'); }
        } else devs[pkHold(st)].classList.add('active');
        drawRoute(st);
        drawPkt(st, dir);
        if (!(animating && narrow() && !wide)) aimCam(dir === 0 && i === 0);
        drawSeq(i);
      }

      /* PC・ルータの表 */
      function rowsDiff(curRows, prevRows, cols, matchIdx) {
        const prevSet = new Set((prevRows || []).map((r) => JSON.stringify(r)));
        return curRows.map((r, k) => ({ cells: cols.map((c) => '<span class="mono">' + APL.esc(r[c]) + '</span>'), cls: !prevSet.has(JSON.stringify(r)) ? 'hl' : k === matchIdx ? 'match' : '' }));
      }
      function tbl(title, head, rows, empty) {
        return h('div', { class: 'dev-tbl' },
          h('div', { class: 'dev-tbl-h' }, title),
          rows.length ? h('div', { class: 'tbl-wrap' }, APL.table(head, rows, { cls: 'compact' })) : h('p', { class: 'small empty-cell', style: { margin: 0 } }, empty || '（空）'));
      }
      function kvRow(label, v, pv) {
        return [h('dt', null, label), h('dd', { class: v !== pv ? 'marker' : '' }, v || '—')];
      }
      function renderPC(cur, prev, hl) {
        APL.clear(pcPanel);
        const c = cur.pc, p = prev.pc;
        pcPanel.appendChild(h('h3', null, 'ノートPC', h('small', null, 'MAC ' + MAC.pc)));
        pcPanel.appendChild(h('dl', { class: 'kv' },
          kvRow('IPアドレス', c.ip, p.ip), kvRow('サブネットマスク', c.mask, p.mask),
          kvRow('デフォルトゲートウェイ', c.gw, p.gw), kvRow('DNSサーバ', c.dns, p.dns),
          kvRow('TCP接続', c.tcp, p.tcp)));
        pcPanel.appendChild(tbl('経路表', ['宛先', '次の転送先', 'IF'], rowsDiff(c.routes, p.routes, ['dst', 'nh', 'ifc'], hl.pcRoute)));
        pcPanel.appendChild(tbl('ARPテーブル', ['IPアドレス', 'MACアドレス'], rowsDiff(c.arp, p.arp, ['ip', 'mac'], hl.pcArp)));
        pcPanel.appendChild(tbl('DNSキャッシュ', ['名前', 'IPアドレス', '有効期間'], rowsDiff(c.dnsc, p.dnsc, ['name', 'ip', 'ttl'])));
      }
      function renderHome(cur, prev, hl) {
        APL.clear(homePanel);
        const c = cur.home, p = prev.home;
        homePanel.appendChild(h('h3', null, '自宅ルータ', h('small', null, 'LAN 192.168.1.1/24　WAN 203.0.113.10/26')));
        homePanel.appendChild(tbl('経路表', ['宛先', '次の転送先', 'IF'], rowsDiff(c.routes, p.routes, ['dst', 'nh', 'ifc'], hl.homeRoute)));
        homePanel.appendChild(tbl('ARPテーブル', ['IPアドレス', 'MACアドレス', 'IF'], rowsDiff(c.arp, p.arp, ['ip', 'mac', 'ifc'], hl.homeArp)));
        homePanel.appendChild(tbl('NATテーブル（NAPT）', ['種類', '内側', '外側', '相手'], rowsDiff(c.nat, p.nat, ['proto', 'inside', 'outside', 'peer'], hl.homeNat)));
        homePanel.appendChild(tbl('DHCPの払い出し', ['IPアドレス', 'MACアドレス', '期限'], rowsDiff(c.dhcp, p.dhcp, ['ip', 'mac', 'exp'])));
        homePanel.appendChild(tbl('DNSキャッシュ', ['名前', 'IPアドレス', '有効期間'], rowsDiff(c.dnsc, p.dnsc, ['name', 'ip', 'ttl'])));
      }

      /* 幅が変わったら、カメラとシーケンス図を合わせ直す */
      let lastW = 0;
      const ro = window.ResizeObserver ? new ResizeObserver(() => {
        const w = figBox.clientWidth;
        if (!w || Math.abs(w - lastW) < 2) return;
        lastW = w;
        aimCam(true);
        drawSeq(stepper.index);
      }) : null;
      if (ro) ro.observe(figBox);

      drawFaultTags();
      drawFaultCount();
      setView(view);
      stepper.reset();
      return {
        destroy() {
          cancelAnimationFrame(raf); cancelAnimationFrame(camRaf); stepper.stop();
          document.removeEventListener('click', closeFaults);
          if (ro) ro.disconnect();
        },
      };
    },
    points: '<ul>' +
      '<li><b class="key">DHCP</b>は Discover → Offer → Request → Ack（DORA）。最初はIPアドレスがないので、送信元 0.0.0.0・宛先ブロードキャストで探す。使うポートは UDP 67（サーバ）/68（クライアント）。</li>' +
      '<li><b class="key">ARP</b>はIPアドレスからMACアドレスを調べる。要求はブロードキャスト、応答はユニキャスト。逆にMACからIPを求めるのはRARP。</li>' +
      '<li>宛先が自分と同じネットワークなら相手に直接、違えば<b class="key">デフォルトゲートウェイ</b>に渡す。判断はサブネットマスクで行う。</li>' +
      '<li>DNSでは、PC（スタブリゾルバ）→フルサービスリゾルバが<b class="key">再帰問い合わせ</b>、フルサービスリゾルバ→ルート→TLD→権威DNSサーバが<b class="key">反復問い合わせ</b>。DNSは主に UDP 53。</li>' +
      '<li>ルータは経路表で最もプレフィックスが長く一致する行を選ぶ（<b class="key">ロンゲストマッチ</b>）。どれにも一致しなければ 0.0.0.0/0（デフォルトルート）。</li>' +
      '<li>ルータを通るたびに<b class="key">TTL</b>が1減り、0になると破棄してICMP時間超過を返す。tracerouteはこれを利用する。</li>' +
      '<li>IPアドレスは端から端まで変わらない（NATを除く）が、<b class="key">MACアドレスは区間ごとに付け替わる</b>。</li>' +
      '<li><b class="key">NAPT</b>（IPマスカレード）は、プライベートIPとポート番号の組を、グローバルIPと別のポート番号の組に変換する。外から始まる通信は、対応がないので通さない。</li>' +
      '<li>TCPは <b class="key">3ウェイハンドシェイク</b>（SYN → SYN/ACK → ACK）で接続を確立する。</li>' +
      '<li>TLSはサーバ証明書で相手を<b class="key">認証</b>し、鍵交換で共有した共通鍵でデータを暗号化する。HTTPSは TCP 443、HTTPは TCP 80。</li>' +
      '</ul>',
  });
})();
