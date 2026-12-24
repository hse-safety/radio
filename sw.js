// A radio-only scope; never controls Safety Walk. Login is always verified online.
const CACHE='meirum-radio-1.0';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('meirum-radio-')&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
