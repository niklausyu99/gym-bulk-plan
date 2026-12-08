const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function runtime(){const handlers={},deleted=[],requested=[];let activated=0,claimed=0;const cache={addAll:async req=>requested.push(...req.map(r=>r.url)),match:async req=>String(req.url||req).endsWith('index.html')?{body:'offline shell'}:String(req.url||req).includes('rdl-v1.webp')?{body:'cached muscle map'}:undefined};const context={URL,Request,self:{registration:{scope:'https://example.com/gym-bulk-plan/'},addEventListener:(name,cb)=>handlers[name]=cb,clients:{claim:async()=>claimed++},skipWaiting:()=>activated++},caches:{open:async()=>cache,keys:async()=>['bulkplan-shell-%2Fgym-bulk-plan%2F-old','another-app-cache','bulkplan-shell-%2Fother%2F-old'],delete:async key=>deleted.push(key)},fetch:async()=>{throw Error('network unavailable')}};vm.runInNewContext(fs.readFileSync('sw.js','utf8'),context);return {handlers,deleted,requested,get activated(){return activated},get claimed(){return claimed}};}
test('离线安装包含Blend计算与插画，排除开发原文，路径适用于仓库子目录',async()=>{const r=runtime();let promise;r.handlers.install({waitUntil:p=>promise=p});await promise;assert(r.requested.some(x=>x.endsWith('/gym-bulk-plan/app/main.js')));assert(r.requested.some(x=>x.endsWith('/gym-bulk-plan/app/blend.js')));assert(r.requested.some(x=>x.endsWith('/gym-bulk-plan/assets/blend-layered-jar.webp')));assert.equal(r.requested.filter(x=>x.includes('/docs/sources/')).length,0);assert(!r.requested.some(x=>x.endsWith('/app/muscle-maps.js')));assert.equal(r.requested.filter(x=>x.includes('/assets/muscle-maps/')).length,0);assert(!r.requested.some(x=>x.includes('/assets/movements/')));assert(!r.requested.some(x=>/rdl-(side|45|v4)-/.test(x)));assert(!r.requested.some(x=>x.endsWith('/food-journal.webp')));});
test('网络不可用时仍返回已缓存的页面与肌群图',async()=>{const r=runtime();let promise;r.handlers.fetch({request:{method:'GET',url:'https://example.com/gym-bulk-plan/?offline=1',mode:'navigate'},respondWith:p=>promise=p});assert.equal((await promise).body,'offline shell');r.handlers.fetch({request:{method:'GET',url:'https://example.com/gym-bulk-plan/assets/muscle-maps/rdl-v1.webp',mode:'cors'},respondWith:p=>promise=p});assert.equal((await promise).body,'cached muscle map');});
test('激活仅清理本应用作用域的旧缓存',async()=>{const r=runtime();let promise;r.handlers.activate({waitUntil:p=>promise=p});await promise;assert.deepEqual(r.deleted,['bulkplan-shell-%2Fgym-bulk-plan%2F-old']);assert.equal(r.claimed,1);});
test('完成整套离线资源缓存才启用新 worker，旧更新按钮仍可使用',async()=>{
 const r=runtime();
 let installation;
 assert.equal(r.activated,0);
 r.handlers.install({waitUntil:promise=>installation=promise});
 assert.equal(r.activated,0);
 await installation;
 assert(r.requested.some(url=>url.endsWith('/app/glass-dock.js')));
 assert(r.requested.some(url=>url.endsWith('/app/glass-runtime.js')));
 assert(r.requested.some(url=>url.endsWith('/assets/icons/bulkplan-glass-mark.png')));
 assert.equal(r.activated,1);
 r.handlers.message({data:{type:'ACTIVATE_UPDATE'}});
 assert.equal(r.activated,2);
});
test('直接打开资源不会被替换成缓存的首页',async()=>{
 const r=runtime();
 let promise;
 r.handlers.fetch({request:{method:'GET',url:'https://example.com/gym-bulk-plan/assets/muscle-maps/rdl-v1.webp',mode:'navigate'},respondWith:p=>promise=p});
 assert.equal((await promise).body,'cached muscle map');
});
test('不拦截外站请求和写入请求',()=>{const r=runtime();let count=0;for(const request of [{method:'GET',url:'https://another.example.com/'},{method:'POST',url:'https://example.com/gym-bulk-plan/data'}])r.handlers.fetch({request,respondWith:()=>count++});assert.equal(count,0);});
test('缓存视频按Safari字节范围读取，离线请求不重新联网',async()=>{const handlers={},cache=new Map(),url='https://example.com/gym-bulk-plan/assets/animations/demo.mp4';let requests=0;const context={URL,Request,Response,self:{registration:{scope:'https://example.com/gym-bulk-plan/'},addEventListener:(n,f)=>handlers[n]=f},caches:{open:async()=>({match:async key=>cache.get(String(key.url||key))?.clone(),put:async(key,r)=>cache.set(String(key),r)})},fetch:async()=>{requests++;return new Response(Uint8Array.from([0,1,2,3,4,5]),{headers:{'Content-Type':'video/mp4'}})}};vm.runInNewContext(fs.readFileSync('sw.js','utf8'),context);async function get(range){let promise;handlers.fetch({request:new Request(url,{headers:{Range:range}}),respondWith:p=>promise=p});return promise;}const a=await get('bytes=1-3');assert.equal(a.status,206);assert.equal(a.headers.get('Content-Range'),'bytes 1-3/6');assert.deepEqual([...new Uint8Array(await a.arrayBuffer())],[1,2,3]);const b=await get('bytes=-2');assert.deepEqual([...new Uint8Array(await b.arrayBuffer())],[4,5]);assert.equal((await get('bytes=20-')).status,416);assert.equal(requests,1);});
