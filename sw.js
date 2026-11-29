/* 応用情報 実験室：オフライン用のサービスワーカー
   - 「データと出典」でダウンロードした一式（キャッシュ apl-pack）があれば、ネットに出ずにそこから返す
   - ダウンロード前に見た過去問の画像は apl-rt に残し、次からは通信しない（画像は内容が変わらないため）
   - それ以外はふつうにネットから読む（ダウンロードしていない人の動作は変わらない）
   - URL に apl-net が付いた要求（ダウンロード・更新の確認）は、必ずネットから読む */
const PACK = 'apl-pack';
const RT = 'apl-rt';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('apl-net')) return;
  e.respondWith(serve(req, url));
});

async function serve(req, url) {
  const scope = self.registration.scope;
  let key = url.origin + url.pathname;
  if (req.mode === 'navigate' && (key === scope || key === scope + 'index.html')) key = scope + 'index.html';
  const pack = await caches.open(PACK);
  const hit = await pack.match(key);
  if (hit) return hit;

  if (/\/exams\/[^/]+\/q\d+\.webp$/.test(url.pathname)) {
    const rt = await caches.open(RT);
    const old = await rt.match(key);
    if (old) return old;
    const res = await fetch(req);
    if (res.ok) rt.put(key, res.clone());
    return res;
  }
  try {
    return await fetch(req);
  } catch (err) {
    if (req.mode === 'navigate') {
      return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>オフライン</title>'
        + '<body style="font-family:sans-serif;padding:24px;line-height:1.8"><h1 style="font-size:20px">オフラインです</h1>'
        + '<p>このページはまだダウンロードされていません。Wi-Fiにつないでいるときに、サイトの「データと出典」→「オフラインで使う」でダウンロードしておくと、外ではデータ通信なしで使えます。</p></body>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    return Response.error();
  }
}
