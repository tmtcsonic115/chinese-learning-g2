/* 讓 Chrome 可以把學習樂園「安裝」成平板桌面上的 App；不做離線快取，資料都從網路拿最新的 */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
