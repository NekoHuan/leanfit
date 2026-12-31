const CACHE='leanfit-v11',ASSETS=['./','index.html','version.txt','manifest.json','js/data.js?v=11','js/app.js?v=11','icons/icon.svg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const ks=await caches.keys(),old=ks.filter(k=>k!==CACHE);
 await Promise.all(old.map(k=>caches.delete(k)));
 await self.clients.claim();
 /* 從舊版升級：強制已開啟頁面換新版，避免舊程式卡在畫面 */
 if(old.length){const cs=await self.clients.matchAll({type:'window'});
  await Promise.all(cs.map(c=>c.navigate(c.url).catch(()=>{})))}
})()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
 const fresh=e.request.mode==='navigate'||e.request.url.indexOf('version.txt')>-1;
 e.respondWith(fetch(e.request,fresh?{cache:'no-store'}:undefined).then(r=>{
  const cp=r.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));return r})
 .catch(()=>caches.match(e.request,{ignoreSearch:true})))});
