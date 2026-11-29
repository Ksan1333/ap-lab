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

  /* ---------- 配置 ---------- */
  const POS = {
    pc: [86, 345], home: [262, 352], isp: [440, 352], ta: [620, 352], tb: [800, 352], dc: [980, 352], web: [1118, 338],
    res: [440, 150], root: [620, 150], tld: [800, 150], auth: [980, 150],
  };
  const LINKS = [
    ['pc', 'home', '無線LAN', true], ['home', 'isp', '203.0.113.0/26'], ['isp', 'res', '203.0.113.48/28'],
    ['isp', 'ta', '198.51.100.0/30'], ['ta', 'root', '192.0.2.0/28'], ['ta', 'tb', '198.51.100.4/30'], ['tb', 'tld', '192.0.2.16/28'],
    ['tb', 'dc', '198.51.100.8/30'], ['dc', 'auth', '192.0.2.64/26'], ['dc', 'web', ''],
  ];
  const PH = [
    { id: 'dhcp', name: 'DHCP', c: 0 }, { id: 'arp', name: 'ARP', c: 1 }, { id: 'dns', name: 'DNS', c: 2 },
    { id: 'route', name: '経路判断', c: 3 }, { id: 'nat', name: 'NAT', c: 3 }, { id: 'hop', name: 'ルータの中継', c: 3 },
    { id: 'tcp', name: 'TCP', c: 4 }, { id: 'tls', name: 'TLS', c: 5 }, { id: 'http', name: 'HTTP', c: 6 },
  ];
  const LIFT = { pc: 54, home: 58, isp: 32, ta: 32, tb: 32, dc: 32, web: 56, res: 46, root: 46, tld: 46, auth: 46 };
  const PHC = { dhcp: 0, arp: 1, dns: 2, route: 3, nat: 3, hop: 3, tcp: 4, tls: 5, http: 6, icmp: 7 };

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
      d: '<p>ノートPCが自宅のWi-Fi（アクセスポイントを兼ねたルータ）に接続しました。電波はつながっていますが、<b>IPアドレスはまだありません</b>。ブラウザに example.com と入力して開くまでに、どんなパケットが流れるかを順に見ていきます。</p><p class="note">右の「PC」「自宅ルータ」の表が、各ステップでどう書き換わるかに注目してください。</p>' });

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
      d: '<p>ブラウザがHTMLを解釈して、ページが表示されました。ここまでに使った仕組みを並べると、<b>DHCP</b>（自分の設定）→ <b>ARP</b>（隣の機器のMAC）→ <b>DNS</b>（名前からIP）→ <b>経路判断とNAT</b>（どこへ渡すか、どの番号で出るか）→ <b>ルータの中継</b>（TTLを減らしながらバケツリレー）→ <b>TCP</b>（接続）→ <b>TLS</b>（認証と暗号化）→ <b>HTTP</b>（ページの取得）です。</p><p class="note">上の「わざと止める」で機能を止めると、どこで止まるかを確かめられます。</p>' });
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
      let raf = 0;

      /* 障害 */
      const fdefs = [
        ['dhcp', 'DHCPを止める'], ['dns', 'DNSを止める'], ['gw', 'デフォルトゲートウェイを止める'], ['nat', 'NATを止める'], ['ttl3', 'TTLを3にする'],
      ];
      const fbox = h('div', { class: 'faults', role: 'group', 'aria-label': 'わざと止める' },
        h('span', { class: 'small muted', style: { fontWeight: 700 } }, 'わざと止める：'),
        fdefs.map(([k, label]) => {
          const cb = h('input', { type: 'checkbox' });
          cb.addEventListener('change', () => { faults[k] = cb.checked; steps = build(faults); drawFaultTags(); stepper.reset(); });
          return h('label', { class: 'check' }, cb, label);
        }));

      /* フェーズ表示 */
      const chips = h('div', { class: 'chips', 'aria-label': '進行中の段階' });
      const chipEls = {};
      PH.forEach((p) => { chipEls[p.id] = h('span', { class: 'chip' }, h('i', { style: { background: APL.C[p.c] } }), p.name); chips.appendChild(chipEls[p.id]); });

      /* SVG */
      const svg = s('svg', { viewBox: '0 0 1200 470', class: 'net-svg wide-svg on-wash', role: 'img', 'aria-label': 'ネットワーク構成図。ノートPC、自宅ルータ、ISPルータ、中継ルータA・B、データセンターのルータ、Webサーバ、DNSサーバ群' });
      const gZone = s('g'), gLink = s('g'), gDev = s('g'), gTag = s('g'), gPkt = s('g');
      svg.append(gZone, gLink, gDev, gTag, gPkt);
      [['自宅（192.168.1.0/24）', 16, 240, 338, 218], ['ISP', 362, 24, 158, 434], ['インターネット', 530, 24, 360, 434], ['データセンター', 900, 24, 284, 434]].forEach(([t, x, y, w, hh]) => {
        gZone.appendChild(s('rect', { class: 'zone', x, y, width: w, height: hh, rx: 4 }));
        gZone.appendChild(s('text', { class: 'zone-label', x: x + 10, y: y + 20 }, t));
      });
      const linkEls = {};
      LINKS.forEach(([a, b, label, wifi]) => {
        const [x1, y1] = POS[a], [x2, y2] = POS[b];
        const l = s('line', { class: 'link' + (wifi ? ' wifi' : ''), x1, y1, x2, y2 });
        linkEls[a + '-' + b] = linkEls[b + '-' + a] = l;
        gLink.appendChild(l);
        if (label) {
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          const vertical = Math.abs(x1 - x2) < 5;
          gLink.appendChild(s('text', { class: 'svg-text sub mono link-label', x: vertical ? mx + 8 : mx, y: vertical ? my : my - 16, 'text-anchor': vertical ? 'start' : 'middle' }, label));
        }
      });
      const devs = {
        pc: D.laptop(POS.pc[0], POS.pc[1], { name: 'ノートPC', sub: 'wlan0 ' + MAC.pc.slice(-5) }),
        home: D.wifiRouter(POS.home[0], POS.home[1], { name: '自宅ルータ', sub: ['LAN 192.168.1.1', 'WAN 203.0.113.10'] }),
        isp: D.router(POS.isp[0], POS.isp[1], { name: 'ISPルータ', sub: '203.0.113.1' }),
        ta: D.router(POS.ta[0], POS.ta[1], { name: '中継ルータA', sub: '198.51.100.2' }),
        tb: D.router(POS.tb[0], POS.tb[1], { name: '中継ルータB', sub: '198.51.100.6' }),
        dc: D.router(POS.dc[0], POS.dc[1], { name: 'DCルータ', sub: '198.51.100.10' }),
        web: D.rackServer(POS.web[0], POS.web[1], { name: 'Webサーバ', sub: ['example.com', IP.web], units: 4 }),
        res: D.rackServer(POS.res[0], POS.res[1], { name: 'フルサービスリゾルバ', sub: IP.res, units: 3 }),
        root: D.rackServer(POS.root[0], POS.root[1], { name: 'ルートサーバ', sub: IP.root, units: 3 }),
        tld: D.rackServer(POS.tld[0], POS.tld[1], { name: '.com TLDサーバ', sub: IP.tld, units: 3 }),
        auth: D.rackServer(POS.auth[0], POS.auth[1], { name: 'example.com 権威DNS', sub: IP.auth, units: 3 }),
      };
      Object.values(devs).forEach((g) => gDev.appendChild(g));

      function drawFaultTags() {
        APL.clear(gTag);
        const tags = [];
        if (faults.dhcp) tags.push(['home', 'DHCP停止', -48]);
        if (faults.gw) tags.push(['home', '転送停止', -64]);
        if (faults.nat) tags.push(['home', 'NAT停止', -80]);
        if (faults.dns) tags.push(['res', 'DNS停止', -62]);
        if (faults.ttl3) tags.push(['pc', 'TTL=3', 76]);
        tags.forEach(([id, t, dy]) => {
          const [x, y] = POS[id];
          const w = t.length * 12 + 10;
          gTag.appendChild(s('rect', { x: x + 24, y: y + dy - 12, width: w, height: 18, rx: 2, fill: '#fff', stroke: 'var(--ng)', 'stroke-width': 1.2 }));
          gTag.appendChild(s('text', { x: x + 29, y: y + dy + 1.5, class: 'svg-text', style: 'fill:var(--ng);font-size:12px;font-weight:700' }, t));
        });
        devs.res.classList.toggle('down', !!faults.dns);
      }

      /* 画面（ノートPCのディスプレイ） */
      function drawScreen(kind) {
        const g = devs.pc.screen;
        APL.clear(g);
        const txt = (x, y, t, o = {}) => g.appendChild(s('text', Object.assign({ x, y, style: 'font-size:' + (o.size || 7) + 'px;fill:' + (o.fill || '#1c1c1c') + ';font-weight:' + (o.bold ? 700 : 400) }), t));
        if (kind === 'desk' || !kind) return;
        g.appendChild(s('rect', { x: -35, y: -31, width: 70, height: 9, fill: '#fff', stroke: '#9a9a9a', 'stroke-width': 0.6 }));
        if (kind === 'nonet') { txt(-31, -24.5, '（ネットワークなし）', { size: 5.5 }); txt(-31, -8, '接続できません', { size: 7, fill: '#b3202a', bold: true }); txt(-31, 2, '169.254.x.x', { size: 6 }); return; }
        txt(-32, -24.5, 'example.com', { size: 6 });
        if (kind === 'typing') return;
        if (kind === 'loading') { txt(-31, -6, '読み込み中…', { size: 7 }); return; }
        if (kind === 'dnserr') { txt(-31, -10, 'サーバのIPアドレスが', { size: 6, fill: '#b3202a', bold: true }); txt(-31, -1, '見つかりません', { size: 6, fill: '#b3202a', bold: true }); return; }
        if (kind === 'timeout') { txt(-31, -10, '接続がタイムアウト', { size: 6, fill: '#b3202a', bold: true }); txt(-31, -1, 'しました', { size: 6, fill: '#b3202a', bold: true }); return; }
        if (kind === 'page') {
          txt(-31, -12, 'Example Domain', { size: 8, bold: true });
          [-5, 0, 5].forEach((yy, k) => g.appendChild(s('rect', { x: -31, y: yy, width: k === 2 ? 34 : 58, height: 2.4, fill: '#9a9a9a' })));
        }
      }

      /* パネル */
      const pktPanel = h('div', { class: 'panel' });
      const explain = h('div', { class: 'explain' });
      const pcPanel = h('div', { class: 'panel' });
      const homePanel = h('div', { class: 'panel' });
      const canvas = h('div', { class: 'canvas scroll' }, svg);

      const stepper = APL.stepper({
        total: () => steps.length,
        title: (i) => steps[i].t,
        onStep: (i, dir) => renderStep(i, dir),
        delay: (i) => {
          const n = steps[i + 1] && steps[i + 1].path ? steps[i + 1].path.length - 1 : 0;
          return 1500 + n * 320;
        },
      });

      const pktList = h('div', { class: 'pk-list' });
      const player = APL.player({
        stepper, head: chips, stage: canvas, side: explain,
        mark: (k) => (steps[k] ? APL.C[PHC[steps[k].ph]] : null),
      });
      root.appendChild(h('div', { class: 'toolbar' }, fbox));
      root.appendChild(player.el);
      root.appendChild(h('div', { class: 'grid2 pk-area' },
        h('div', { class: 'panel' }, h('h3', null, 'パケットの一覧', h('small', null, 'ここまでに流れたもの。行を押すと右に中身が出ます')), pktList),
        pktPanel));
      root.appendChild(h('h2', { class: 'lab-h2' }, '機器の表', h('small', null, 'ステップごとに書き換わる行が黄色になります')));
      root.appendChild(h('div', { class: 'grid2' }, pcPanel, homePanel));
      root.appendChild(h('p', { class: 'note', style: { marginTop: '10px' } }, 'IPアドレスは説明用に予約された番号（RFC 5737）、MACアドレスも説明用の範囲（RFC 7042）です。無線LAN区間のフレームには実際には宛先・送信元以外のアドレス欄もありますが、ここでは宛先MAC・送信元MACだけを示します。'));
      stepper.bindKeys(root);

      let lastPkt = null;
      let selPk = null;

      /* ここまでに流れたパケットの一覧（行を押すと中身を表示） */
      function drawPktList(i) {
        const ks = [];
        for (let k = 0; k <= i; k++) if (steps[k].pkt) ks.push(k);
        APL.clear(pktList);
        if (!ks.length) { pktList.appendChild(h('p', { class: 'small muted', style: { margin: 0 } }, 'まだパケットは流れていません。「次へ」で進めてください。')); return; }
        const cur = selPk != null ? selPk : (steps[i].pkt ? i : ks[ks.length - 1]);
        let curTr = null;
        const ep = (ip, pt) => ip + (pt != null ? ':' + pt : '');
        const t = h('table', { class: 't compact pk-table' },
          h('thead', h('tr', h('th', 'No.'), h('th', '段階'), h('th', 'パケット'), h('th', '送信元 → 宛先'), h('th', 'TTL'))),
          h('tbody', ks.map((k) => {
            const p = steps[k].pkt;
            const ph = PH.find((x) => x.id === steps[k].ph) || PH[0];
            const tr = h('tr', { class: (k === cur ? 'sel' : '') + (k === i ? ' now' : ''), tabindex: '0', 'aria-selected': k === cur ? 'true' : 'false',
              onclick: () => pick(k), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(k); } } },
            h('td', { class: 'num' }, String(k + 1)),
            h('td', null, h('span', { class: 'chip' }, h('i', { style: { background: APL.C[steps[k].icmp ? 7 : ph.c] } }), ph.name)),
            h('td', null, p.name),
            h('td', { class: 'mono' }, ep(p.sip, p.sport) + ' → ' + ep(p.dip, p.dport)),
            h('td', { class: 'mono num' }, p.ttl != null ? String(p.ttl) : '—'));
            if (k === cur) curTr = tr;
            return tr;
          })));
        pktList.appendChild(t);
        if (curTr) {
          const top = curTr.offsetTop;
          if (top < pktList.scrollTop + 30 || top > pktList.scrollTop + pktList.clientHeight - 30) pktList.scrollTop = Math.max(0, top - pktList.clientHeight / 2);
        }
      }
      function pick(k) {
        selPk = k;
        renderPacket(steps[k].pkt, lastPktFor(k), k);
        drawPktList(stepper.index);
      }

      function renderStep(i, dir) {
        selPk = null;
        const st = steps[i];
        const cur = stateAt(steps, i);
        const prev = i > 0 ? stateAt(steps, i - 1) : initState();
        // フェーズ
        const order = PH.map((p) => p.id);
        const pi = order.indexOf(st.ph);
        PH.forEach((p, k) => {
          const el = chipEls[p.id];
          el.classList.toggle('on', p.id === st.ph);
          el.classList.toggle('done', pi > k || (st.done && true));
          el.classList.toggle('stop', !!st.stop && p.id === st.ph);
        });
        // 説明
        APL.clear(explain);
        explain.appendChild(h('h4', null, st.t));
        explain.appendChild(h('div', { html: st.d || '' }));
        if (st.stop) explain.appendChild(h('div', { class: 'stopmsg' }, st.stop));
        if (st.done) explain.appendChild(h('div', { class: 'okmsg' }, 'example.com が表示されました（全' + steps.length + 'ステップ）'));
        // パケット
        renderPacket(st.pkt, lastPktFor(i), i);
        drawPktList(i);
        // 表
        renderPC(cur, prev, st.hl || {});
        renderHome(cur, prev, st.hl || {});
        // 図
        drawScreen(screenAt(i));
        Object.keys(devs).forEach((k) => devs[k].classList.remove('active', 'focus'));
        Object.values(linkEls).forEach((l) => l.classList.remove('lit'));
        APL.clear(gPkt);
        if (st.path) {
          st.path.forEach((n) => devs[n].classList.add('active'));
          for (let k = 0; k < st.path.length - 1; k++) { const l = linkEls[st.path[k] + '-' + st.path[k + 1]]; if (l) l.classList.add('lit'); }
        }
        if (st.dropAt && !st.pkt) drawDrop(st.dropAt);
        if (st.pkt) {
          const color = APL.C[st.icmp ? 7 : PHC[st.ph]];
          const pel = D.packet(st.pkt.label || '', color);
          gPkt.appendChild(pel);
          const ids = st.path || [pkHold(st)];
          const pts = ids.map((n) => POS[n]);
          const lift = LIFT[ids[ids.length - 1]] || 40;
          if (dir === 1 && st.path && !APL.reduceMotion()) animate(pel, pts, lift);
          else place(pel, pts[pts.length - 1], lift);
          if (st.dropAt) drawDrop(st.dropAt);
        } else if (dir !== 0) {
          follow(POS[st.dropAt || 'pc'][0]);
        }
        if (dir === 0) canvas.scrollLeft = 0;
      }
      function pkHold(st) { return st.dropAt || (st.ph === 'route' ? 'home' : 'pc'); }
      function lastPktFor(i) { for (let k = i - 1; k >= 0; k--) if (steps[k].pkt) return steps[k].pkt; return null; }
      function screenAt(i) { for (let k = i; k >= 0; k--) if (steps[k].screen) return steps[k].screen; return 'desk'; }

      function drawDrop(at) {
        const [x, y0] = POS[at];
        const y = y0 - (LIFT[at] || 40);
        gPkt.appendChild(s('path', { d: `M${x - 16} ${y - 14} L${x + 16} ${y + 14} M${x + 16} ${y - 14} L${x - 16} ${y + 14}`, stroke: 'var(--ng)', 'stroke-width': 4, 'stroke-linecap': 'round' }));
        gPkt.appendChild(s('text', { x, y: y - 20, 'text-anchor': 'middle', class: 'svg-text b', style: 'fill:var(--ng)' }, '破棄'));
      }
      function place(el, p, lift) {
        el.setAttribute('transform', `translate(${p[0]},${p[1] - lift})`);
        follow(p[0]);
      }
      function follow(x) {
        const W = canvas.clientWidth, SW = svg.getBoundingClientRect().width;
        if (SW <= W + 2) return;
        const scale = SW / 1200;
        canvas.scrollLeft = Math.max(0, x * scale - W / 2);
      }
      function animate(el, pts, endLift) {
        cancelAnimationFrame(raf);
        const lens = [];
        let total = 0;
        for (let k = 0; k < pts.length - 1; k++) { const l = Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]); lens.push(l); total += l; }
        const dur = APL.clamp(total * 2.1, 500, 2800);
        const t0 = performance.now();
        const frame = (now) => {
          let t = Math.min(1, (now - t0) / dur);
          let d = t * total, k = 0;
          while (k < lens.length - 1 && d > lens[k]) { d -= lens[k]; k++; }
          const r = lens[k] ? d / lens[k] : 1;
          const x = pts[k][0] + (pts[k + 1][0] - pts[k][0]) * r;
          const y = pts[k][1] + (pts[k + 1][1] - pts[k][1]) * r;
          const lift = t <= 0.85 ? 0 : ((t - 0.85) / 0.15) * endLift;
          el.setAttribute('transform', `translate(${x},${y - lift})`);
          follow(x);
          if (t < 1) raf = requestAnimationFrame(frame);
        };
        raf = requestAnimationFrame(frame);
      }

      /* パケットの表 */
      function renderPacket(p, prevP, k) {
        APL.clear(pktPanel);
        const now = k === stepper.index;
        pktPanel.appendChild(h('h3', null, 'パケットの中身', h('small', null, p ? (now ? 'いま流れているパケット（No.' + (k + 1) + '）' : 'No.' + (k + 1) + ' のパケット') : '')));
        if (!p) { pktPanel.appendChild(h('p', { class: 'muted small', style: { margin: 0 } }, 'このステップでは機器の中で処理しているだけで、パケットは流れていません。左の一覧から、前に流れたパケットを選べます。')); return; }
        const port = (ip, pt) => ip + (pt != null ? '<span class="muted">:' + pt + '</span>' : '');
        const chg = (k) => prevP && String(prevP[k]) !== String(p[k]) ? 'hl' : '';
        const rows = [
          { k: 'dmac', label: '宛先MAC', v: p.dmac, note: p.macNote },
          { k: 'sip', label: '送信元IP', v: port(p.sip, p.sport), note: p.natNote },
          { k: 'dip', label: '宛先IP', v: port(p.dip, p.dport) },
          { k: 'ttl', label: 'TTL', v: p.ttl, note: p.ttlNote },
        ];
        const t = h('table', { class: 't' }, h('tbody', null,
          h('tr', null, h('th', null, '種類'), h('td', null, h('span', { class: 'chip', style: { borderColor: '#999' } }, h('i', { style: { background: APL.C[PHC[p.proto === 'ICMP' ? 'icmp' : stepPh(p)]] } }), p.name))),
          rows.map((r) => h('tr', { class: chg(r.k) || (r.k === 'sip' && chg('sport')) || (r.k === 'dip' && chg('dport')) || '' },
            h('th', null, r.label),
            h('td', null, h('span', { class: 'mono', style: { fontSize: '15px', fontWeight: 700 }, html: String(r.v) }), r.note ? h('div', { class: 'small muted' }, r.note) : null))),
          h('tr', { class: chg('smac') }, h('th', null, '送信元MAC'), h('td', { class: 'mono' }, p.smac)),
          h('tr', null, h('th', null, 'プロトコル'), h('td', null, p.proto + (p.sport != null ? '（' + p.sport + ' → ' + p.dport + '）' : ''))),
          h('tr', null, h('th', null, '中身'), h('td', null, p.info || ''))));
        pktPanel.appendChild(t);
        pktPanel.appendChild(h('p', { class: 'note', style: { margin: '6px 0 0' } }, '黄色の行は、1つ前のパケットから変わった値です。'));
      }
      function stepPh(p) {
        const st = steps.find((x) => x.pkt === p);
        return st ? st.ph : 'dhcp';
      }

      /* PC・ルータの表 */
      function rowsDiff(curRows, prevRows, cols, matchIdx) {
        const prevSet = new Set((prevRows || []).map((r) => JSON.stringify(r)));
        return curRows.map((r, k) => ({ cells: cols.map((c) => '<span class="mono">' + APL.esc(r[c]) + '</span>'), cls: !prevSet.has(JSON.stringify(r)) ? 'hl' : k === matchIdx ? 'match' : '' }));
      }
      function tbl(title, head, rows, empty) {
        return h('div', { style: { marginTop: '10px' } },
          h('div', { class: 'small', style: { fontWeight: 700, marginBottom: '2px' } }, title),
          rows.length ? APL.table(head, rows) : h('p', { class: 'small empty-cell', style: { margin: 0 } }, empty || '（空）'));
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
        homePanel.appendChild(h('p', { class: 'note', style: { margin: '8px 0 0' } }, '黄色：このステップで増えた・変わった行　青：このステップで参照した行'));
      }

      drawFaultTags();
      stepper.reset();
      return { destroy() { cancelAnimationFrame(raf); stepper.stop(); } };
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
