// সার্ভিস ওয়ার্কার: প্রথমবার খোলার পর অ্যাপ ইন্টারনেট ছাড়াই চলে (cache-first)।
// কণ্ঠের mp3 আলাদা ভাণ্ডারে (VOICE) থাকে: অ্যাপ খুললেই index.html পেছনে সব নামায়; নতুন সংস্করণে আবার নামাতে হয় না।
// ছবি (pic/*.bin) আর গানও (song/*.bin) একই ভাণ্ডারে থাকে। কোনো mp3 বা ছবির ফাইলের ভেতর বদলালে তার নামও বদলাতে হবে।
const VER = '0.28.0'; // index.html-এর সংস্করণের সঙ্গে একই হতে হবে
const CACHE = 'asp-v' + VER;
const VOICE = 'asp-voice';
const FILES = ['./manifest.webmanifest', './icons/icon-192.png', './icons/icon-512-maskable.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/kid-1.png', './icons/kid-2.png', './icons/kid-3.png'].concat('admin arabic bangla english gamecat games gk home la-arabic la-bangla la-english la-games la-math la-write lh-arabic lh-bangla lh-english lh-games lh-math lh-write math ngame parent songform songs t-arabic t-bangla t-english t-gk t-math t-toddler tballoon toddler who writecat writing'.split(' ').map((n) => './bg/' + n + '.svg')).concat('cube fl0 fl1 fl2 fl3 fl4 fl5 fl6 fl7 fl8 fl9 fl10 fl11'.split(' ').map((n) => './bg/' + n + '.webp')); // প্রতি পাতার দৃশ্য
const isVoice = (u) => /\/(voice\/.+\.mp3|(pic|song)\/.+\.bin)$/.test(new URL(u).pathname);
// index.html সত্যিই এই সংস্করণের কি না মিলিয়ে তবেই জমা; না মিললে (আপলোড অর্ধেক হলে) আগেরটাই চলে, পরের বার আবার চেষ্টা।
async function setup() {
  const c = await caches.open(CACHE);
  const r = await fetch('./index.html?v=' + VER, { cache: 'reload' });
  const t = r.ok ? await r.text() : '';
  if (!t.includes('"' + VER + '"')) throw new Error('index.html ' + VER + ' নয়');
  const page = () => new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  await c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })));
  await c.put('./index.html', page());
  await c.put('./', page());
  await self.skipWaiting();
}
self.addEventListener('install', (e) => e.waitUntil(setup()));
// আগের সংস্করণে নামানো কণ্ঠ রেখে দিয়ে পুরোনো ভাণ্ডার মোছা
async function tidy() {
  let old = false;
  const v = await caches.open(VOICE);
  for (const k of await caches.keys()) {
    if (k === CACHE || k === VOICE || !k.startsWith('asp-')) continue;
    old = true;
    try {
      const c = await caches.open(k);
      for (const q of await c.keys()) if (isVoice(q.url) && !(await v.match(q))) await v.put(q, await c.match(q));
    } catch (err) {}
    await caches.delete(k);
  }
  await self.clients.claim();
  return old;
}
// খোলা পাতাকে জানানো। ০.২৫.০ থেকে পাতা নিজে সুবিধামতো রিলোড হয়; তার আগের পাতা উত্তর দেয় না, তাই এখান থেকেই নতুন করে খোলা।
async function tell(old) {
  const all = await self.clients.matchAll({ type: 'window' });
  await Promise.all(all.map(async (w) => {
    const ok = await new Promise((done) => {
      const m = new MessageChannel();
      m.port1.onmessage = () => done(true);
      setTimeout(() => done(false), 1200);
      w.postMessage({ asp: 'ver', v: VER }, [m.port2]);
    });
    if (!ok && old && w.navigate) w.navigate(w.url).catch(() => {}); // অপেক্ষা নয়: নইলে সক্রিয় হওয়া আটকে যায়
  }));
}
self.addEventListener('message', (e) => {
  if (e.data && e.data.asp === 'ver?' && e.source) e.source.postMessage({ asp: 'ver', v: VER });
});
self.addEventListener('activate', (e) => e.waitUntil(tidy().then(tell)));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true, cacheName: isVoice(e.request.url) ? VOICE : CACHE }).then(
      (hit) =>
        hit ||
        fetch(e.request).then((r) => {
          if (r && r.status === 200 && isVoice(e.request.url)) {
            const copy = r.clone();
            e.waitUntil(caches.open(VOICE).then((c) => c.put(e.request, copy)).catch(() => {}));
          }
          return r;
        })
    )
  );
});
