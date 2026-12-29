const cacheName = 'xiaozhangben-shell-v12';
const art = ['fortune','budget','piggy','coins','wallet','coin','calendar','backup','ledger','tag','transfer',
  'food','transit','shopping','home','daily','health','fun','work','gift','invest','redpacket','note',
  'coffee','taxi','school','pet','plane','phone'];
const fontFiles = ['./fonts/text-0.woff2','./fonts/text-1.woff2','./fonts/text-10.woff2','./fonts/text-11.woff2','./fonts/text-12.woff2','./fonts/text-13.woff2','./fonts/text-14.woff2','./fonts/text-15.woff2','./fonts/text-16.woff2','./fonts/text-2.woff2','./fonts/text-3.woff2','./fonts/text-4.woff2','./fonts/text-5.woff2','./fonts/text-6.woff2','./fonts/text-7.woff2','./fonts/text-8.woff2','./fonts/text-9.woff2'];
const files = ['./fonts.css?v=12',...fontFiles,'./','./index.html','./style.css?v=12','./icons.js?v=12','./app.js?v=12','./features.js?v=12','./insights.js?v=12','./excel.js?v=12','./pet.js?v=12','./enhancements.js?v=12','./manifest.webmanifest','./icon-192.png','./icon-512.png',...art.map(n=>'./illustrations/'+n+'.png')];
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
