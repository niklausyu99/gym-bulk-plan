const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('iOS icon, header and manifest resolve to packaged full-size PNGs with distinct paths',()=>{
 const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),files=JSON.parse(sw.match(/^const FILES=(.+);$/m)[1]);
 const touch=html.match(/rel="apple-touch-icon" sizes="180x180" href="([^"]+)"/)[1];
 const paths=[new URL(touch).pathname.replace('/gym-bulk-plan/',''),'apple-touch-icon.png','assets/icons/bulkplan-glass-192.png',...JSON.parse(fs.readFileSync('manifest.webmanifest')).icons.map(i=>i.src)];
 for(const p of paths){assert(files.includes(p),p);const b=fs.readFileSync('dist/'+p);assert.equal(b.toString('ascii',1,4),'PNG');const size=p.includes('512')?512:p.includes('192')?192:180;assert.equal(b.readUInt32BE(16),size);assert.equal(b.readUInt32BE(20),size);}
 assert.deepEqual(fs.readFileSync('apple-touch-icon.png'),fs.readFileSync('assets/icons/bulkplan-glass-180.png'));assert.deepEqual(fs.readFileSync('assets/icons/apple-touch-icon.png'),fs.readFileSync('assets/icons/bulkplan-glass-180.png'));
 assert(fs.readFileSync('app/main.js','utf8').includes('src="assets/icons/bulkplan-glass-mark.png"'));
});
test('foreground update checks are throttled and tolerate offline failures',async()=>{
 const events={},docEvents={};let time=100000,checks=0;
 const reg={waiting:null,addEventListener(){},async update(){checks++},};
 const win={addEventListener:(n,f)=>events[n]=f};const doc={visibilityState:'visible',addEventListener:(n,f)=>docEvents[n]=f,querySelectorAll:()=>[]};
 const nav={onLine:true,serviceWorker:{controller:null,addEventListener(){},register:async()=>reg,ready:Promise.resolve(reg)}};
 vm.runInNewContext(fs.readFileSync('app/pwa.js','utf8'),{window:win,document:doc,navigator:nav,location:{hostname:'example.com'},matchMedia:()=>({matches:false}),Date:{now:()=>time},URLSearchParams,});
 // Secure context required for registration.
 assert.equal(checks,0);
 win.isSecureContext=true;
 vm.runInNewContext(fs.readFileSync('app/pwa.js','utf8'),{window:win,document:doc,navigator:nav,location:{hostname:'example.com'},matchMedia:()=>({matches:false}),Date:{now:()=>time},URLSearchParams});
 await new Promise(r=>setImmediate(r));assert.equal(checks,1);events.pageshow();await new Promise(r=>setImmediate(r));assert.equal(checks,1);
 time+=61000;doc.visibilityState='hidden';docEvents.visibilitychange();assert.equal(checks,1);
 doc.visibilityState='visible';docEvents.visibilitychange();await new Promise(r=>setImmediate(r));assert.equal(checks,2);
 time+=61000;nav.onLine=false;events.pageshow();assert.equal(checks,2);
 nav.onLine=true;reg.update=async()=>{checks++;throw Error('offline')};events.pageshow();await new Promise(r=>setImmediate(r));assert.equal(checks,3);assert.equal(win.BulkOffline.ready,true);
});

test('the shell keeps the iPhone layout and clear header separation at every screen width',()=>{
 const source=fs.readFileSync('app/liquid-glass.css','utf8');
 const main=fs.readFileSync('app/main.js','utf8');
 assert.match(source, /--app-max-width: 440px/);
 assert.match(source, /max-width: var\(--app-max-width\)/);
 assert.match(source, /#sidebar \{\s*display: grid[\s\S]*?border-bottom:/);
 assert.match(source, /#main \{\s*grid-area: 1 \/ 1[\s\S]*?padding-top: calc\(var\(--header-height\)/);
 assert.match(source, /#mobile-nav \{[\s\S]*?position: fixed/);
 assert.match(source, /--dock-tabs: 5/);
 assert.match(source, /grid-template-columns: repeat\(var\(--dock-tabs\),minmax\(0,1fr\)\)/);
 assert(!main.includes('class="sidebar-bottom"'));
});
