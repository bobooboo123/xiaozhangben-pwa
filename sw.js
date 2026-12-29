const cacheName = 'xiaozhangben-shell-v8';
const art = ['fortune','budget','piggy','coins','wallet','coin','calendar','backup','ledger','tag','transfer',
  'food','transit','shopping','home','daily','health','fun','work','gift','invest','redpacket','note',
  'coffee','taxi','school','pet','plane','phone'];
const files = ['./','./index.html','./style.css?v=8','./icons.js?v=8','./app.js?v=8','./features.js?v=8','./insights.js?v=8','./excel.js?v=8','./manifest.webmanifest','./icon-192.png','./icon-512.png',...art.map(n=>'./illustrations/'+n+'.png')];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('xiaozhangben-shell-') && k !== cacheName).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(()=>caches.match('./index.html')));
    return;
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request)));
});
