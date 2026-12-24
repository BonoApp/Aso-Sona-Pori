// সার্ভিস ওয়ার্কার: প্রথমবার খোলার পর অ্যাপ ইন্টারনেট ছাড়াই চলে (cache-first)।
// কণ্ঠের mp3 আলাদা ভাণ্ডারে (VOICE) থাকে: অ্যাপ খুললেই index.html পেছনে সব নামায়; নতুন সংস্করণে আবার নামাতে হয় না।
// ছবি (pic/*.bin) আর গানও (song/*.bin) একই ভাণ্ডারে থাকে। কোনো mp3 বা ছবির ফাইলের ভেতর বদলালে তার নামও বদলাতে হবে।
const CACHE = 'asp-v0.22.0';
const VOICE = 'asp-voice';
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/aso-192.png', './icons/aso-512-maskable.png', './icons/aso-512.png', './icons/aso-apple-180.png', './icons/kid-1.png', './icons/kid-2.png', './icons/kid-3.png', './icons/tab-1.png', './icons/tab-2.png', './icons/tab-3.png'];
const isVoice = (u) => /\/(voice\/.+\.mp3|(pic|song)\/.+\.bin)$/.test(new URL(u).pathname);
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
// আগের সংস্করণে নামানো কণ্ঠ রেখে দিয়ে পুরোনো ভাণ্ডার মোছা
async function tidy() {
  const v = await caches.open(VOICE);
  for (const k of await caches.keys()) {
    if (k === CACHE || k === VOICE || !k.startsWith('asp-')) continue;
    try {
      const c = await caches.open(k);
      for (const q of await c.keys()) if (isVoice(q.url) && !(await v.match(q))) await v.put(q, await c.match(q));
    } catch (err) {}
    await caches.delete(k);
  }
  await self.clients.claim();
}
self.addEventListener('activate', (e) => e.waitUntil(tidy()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(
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
