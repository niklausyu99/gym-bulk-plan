/* Isolated DOM adapter: exercises real module boot and delegated events without a browser
   or any access to the user's localStorage. This does not verify CSS or iPhone behavior. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
function boot(initial){const elements=new Map(),handlers={},events={},storage=new Map(initial?[['bulkplan-v2',JSON.stringify(initial)]]:[]);function el(key){if(!elements.has(key))elements.set(key,{innerHTML:'',style:{},dataset:{},value:'',open:false,scrollTop:0,addEventListener:(n,fn)=>{elements.get(key).listeners[n]=fn;},listeners:{},focus(){},scrollIntoView(){},scrollTo(){},showModal(){this.open=true;},close(){this.open=false;},querySelector:()=>null,querySelectorAll:()=>[]});return elements.get(key);}
 const context={console,Date,crypto,structuredClone,URL,Blob,location:{hash:'#training'},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},document:{visibilityState:'visible',querySelector:el,querySelectorAll:()=>[],addEventListener:(n,fn)=>handlers[n]=fn},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,scrollTo(){},Event:class{constructor(type){this.type=type;}}};context.window=context;context.addEventListener=(n,fn)=>events[n]=fn;context.dispatchEvent=e=>events[e.type]?.(e);context.scrollY=0;
 for(const [,file] of fs.readFileSync('index.html','utf8').matchAll(/<script src="(app\/[^"]+)"/g)){if(['app/pwa.js','app/zoom.js'].includes(file))continue;vm.runInNewContext(fs.readFileSync(file,'utf8'),context,{filename:file});}
 const click=(action,param='')=>handlers.click({target:{closest:()=>({dataset:{action,param}})}}),read=()=>JSON.parse(storage.get('bulkplan-v2'));return {context,el,handlers,events,storage,click,read};}

test('记录与备份页提供私有连接和统一恢复入口',()=>{const app=boot();app.context.location.hash='#settings';app.events.hashchange();const html=app.el('#main').innerHTML;assert(html.includes('私有云端记录'));assert(html.includes('type="password"'));assert(html.includes('bulkplan-private-data'));assert(html.includes('恢复备份'));assert(!/sync-now|sync-local|sync-remote|导出线上版本/.test(html));});

test('首页切换复用同一条轨道和选中标记，并立即更新营养摘要',async()=>{
 const app=boot(),main=app.el('#main');
 app.context.location.hash='#home';app.events.hashchange();
 const original=main.innerHTML,marker={};
 const option=(param)=>({dataset:{param},setAttribute(k,v){this[k]=v;},prepend(node){node.parentElement=this;}});
 const gym=option('gym'),rest=option('rest'),result={},summary={};
 marker.parentElement=gym;
 let transitions=0;
 const track={querySelectorAll:()=>[gym,rest],querySelector:()=>marker,style:{setProperty(k,v){this[k]=v;}},dispatchEvent(e){assert.equal(e.type,'bulkplan-mode-change');transitions++;}};
 main.querySelector=selector=>({'[data-mode-track="day-mode"]':track,'.home-nutrition-open':summary,'.mode-result':result})[selector]||null;
 await app.click('day-mode','rest');
 assert.equal(main.innerHTML,original);
 assert.equal(marker.parentElement,rest);
 assert.equal(rest['aria-pressed'],'true');
 assert.equal(track.style['--mode-index'],1);
 assert.equal(transitions,1);
 assert.match(result.innerHTML,/2,350–2,450/);
 assert.match(summary.innerHTML,/2,350 kcal/);
 assert.equal(Object.values(app.read().plans)[0].gym,false);
});

test('日期滚轮提交选中日期，浏览过去不会建立空记录',async()=>{
 const app=boot(),C=app.context.BulkCore;
 const today=C.iso(new Date()),past=C.shift(today,-3);
 app.context.location.hash='#nutrition';app.events.hashchange();
 await app.handlers.change({target:{dataset:{dietDate:''},value:past}});
 assert(app.el('#main').innerHTML.includes(`data-diet-date value="${past}"`));
 await app.handlers.change({target:{dataset:{dietDate:''},value:C.shift(today,1)}});
 assert(app.el('#main').innerHTML.includes(`data-diet-date value="${past}"`));
 assert(!app.storage.has('bulkplan-v2'));
 app.context.location.hash='#history';app.events.hashchange();
 await app.handlers.change({target:{dataset:{},id:'history-date',value:past}});
 assert(app.el('#main').innerHTML.includes(`id="history-date" value="${past}"`));
 await app.handlers.change({target:{dataset:{},id:'history-date',value:''}});
 assert.match(app.el('#main').innerHTML,/id="history-date" value=""/);
});

test('未连接云端时，刷新按钮和通知只报告本机刷新',async()=>{
 const app=boot();
 app.context.location.hash='#settings';app.events.hashchange();
 await app.click('refresh-backup');
 assert.equal(app.el('#toast-message').textContent,'已刷新本机记录');
 assert(Object.hasOwn(app.el('#toast').dataset,'visible'));
});

test('鸡胸核心选项独立勾选两份，Side不勾时仅计鸡胸；加份可以继续记录',async()=>{const app=boot();app.context.location.hash='#nutrition';app.events.hashchange();assert(app.el('#main').innerHTML.includes('chicken-daily'));for(const i of [0,1])await app.handlers.change({target:{dataset:{chickenPortion:String(i)},checked:true,closest:()=>null}});await app.click('chicken-add');const p=app.read().plans[app.context.BulkCore.iso(new Date())];assert.equal(p.chickenPortions.length,3);assert.deepEqual(p.eaten,['chicken-0','chicken-1']);assert.equal(app.context.BulkCore.nutrition(app.context.BulkMeals.items(p,app.context.BULK_DATA.sides).filter(x=>p.eaten.includes(x.id))).k,526);});
test('旧版三份副本数组可从正常导入入口逐一恢复，不必手工拆JSON',async()=>{const app=boot(),packs=[1,2,3].map(inventory=>({app:'BulkPlan',exportedAt:'2026-10-31T12:00:00Z',data:{...app.context.BulkCore.emptyState(),inventory}}));for(let i=0;i<3;i++){await app.el('#import-file').listeners.change({target:{files:[{size:100,text:async()=>JSON.stringify(packs)}],value:'file.json'}});assert(app.el('#dialog-content').innerHTML.includes('选择要恢复的副本'));const accepted=app.click('recovery-import',String(i));app.el('#confirm-continue').listeners.click();await accepted;assert.equal(app.read().inventory,i+1);assert(app.context.BulkCore.validateState(app.read()));}});

test('采购页首次浏览不伪造库存；补货确认前可取消；食物加入计划保留营养快照',async()=>{const app=boot();app.context.location.hash='#pantry';app.events.hashchange();assert(app.el('#main').innerHTML.includes('先盘点常备食材'));assert(!app.storage.has('bulkplan-v2'));await app.handlers.change({target:{dataset:{pantryInline:'peanut',stockRevision:'',stockScale:'100'},value:'40'}});assert.equal(app.read().pantry.items.peanut.amount,40);await app.click('pantry-purchase','peanut');assert.equal(app.el('#details').open,false);assert.equal(app.read().pantry.items.peanut.amount,40);const receipt=Object.keys(app.read().pantry.receipts)[0];await app.click('pantry-section','receipts');assert(app.el('#main').innerHTML.includes('data-pantry-receipt'));await app.click('pantry-receipt-cancel',receipt);assert(!app.read().pantry.receipts[receipt]);app.context.location.hash='#nutrition';app.events.hashchange();await app.click('food-open','milo-crackers');await app.click('food-crackers','10');await app.click('food-save');const s=app.read(),p=Object.values(s.plans)[0];assert.equal(p.addons[0].foodId,'milo-crackers');assert(p.addons[0].name.includes('10片'));assert.equal(p.eaten.length,0);assert(app.context.BulkCore.validateState(s));});


test('库存与入库只在滑杆松手时保存，页面不显示克数与数量输入',async()=>{
 const app=boot();app.context.location.hash='#pantry';app.events.hashchange();
 const body=()=>app.el('#main').innerHTML;
 assert.match(body(),/data-pantry-inline="milk"/);
 assert(!body().includes('is-low'));
 const slider={
  dataset:{pantryInline:'milk',stockRevision:'',stockScale:'1000'},value:'25',
  classList:{contains:()=>false},
  hasAttribute:name=>name==='data-relative-range',
  setAttribute(key,value){this[key]=value;}
 };
 app.handlers.input({target:slider});
 assert.equal(slider['aria-valuetext'],'偏少');
 assert(!app.storage.has('bulkplan-v2'));
 await app.handlers.change({target:slider});
 assert.equal(app.read().pantry.items.milk.amount,250);
 assert.equal(app.el('#details').open,false);
 await app.click('pantry-purchase','milk');
 await app.click('pantry-section','receipts');
 const entry=Object.values(app.read().pantry.receipts)[0];
 assert.match(body(),/data-pantry-receipt=/);
 assert.doesNotMatch(body(),/type="number"|<select|name="quantity"/);
 const purchase={dataset:{pantryReceipt:entry.id},value:'0',hasAttribute:slider.hasAttribute,setAttribute:slider.setAttribute,classList:slider.classList};
 await app.handlers.change({target:purchase});
 assert.equal(app.read().pantry.receipts[entry.id].receivedAt,undefined);
 purchase.value='50';
 app.handlers.input({target:purchase});
 assert.equal(app.read().pantry.items.milk.amount,250);
 const s=app.read(),data=app.context.BULK_DATA.pantryItems.find(item=>item.id==='milk');
 const stock=app.context.BulkPantry.get(s,data);
 const addition=app.context.BulkPantry.round(Math.max(stock.target,stock.pack)/2);
 await app.handlers.change({target:purchase});
 assert.equal(app.read().pantry.items.milk.amount,250+addition);
 assert.equal(app.read().pantry.receipts[entry.id].quantity,addition);
 await app.handlers.change({target:purchase});
 assert.equal(app.read().pantry.items.milk.amount,250+addition);
 const transaction=app.read().pantry.receipts[entry.id].transaction;
 await app.click('pantry-undo',transaction);
 assert.equal(app.read().pantry.items.milk.amount,250);
 assert.equal(app.read().pantry.receipts[entry.id].receivedAt,undefined);
 await app.click('pantry-section','stock');
 const item=app.read().pantry.items.milk;
 await app.handlers.change({target:{dataset:{pantryInline:'milk',stockRevision:item.revision,stockScale:'1000'},value:'0'}});
 assert.equal(app.read().pantry.items.milk.amount,0);
 assert.doesNotMatch(body(),/is-low|data-inline-stock-value/);
});
test('更多选择和搭配入口实际可用，不会自动添加摄入或回购；组合分项加入计划',async()=>{const app=boot();app.context.location.hash='#nutrition';app.events.hashchange();await app.click('food-jump');assert(app.el('#main').innerHTML.includes('搭配灵感'));await app.click('food-scope','more');assert(app.el('#main').innerHTML.includes('NESTUM 原味谷物粉'));assert(!app.storage.has('bulkplan-v2'));await app.click('pantry-queue','wrap');assert(app.read().pantry.items.wrap.queued);assert.equal(app.read().pantry.items.wrap.amount,null);assert.deepEqual(app.read().plans,{});await app.click('food-scope','pairings');assert(app.el('#main').innerHTML.includes('白切片面包＋芝士'));await app.click('pairing-open','bread-cheese');assert(app.el('#dialog-content').innerHTML.includes('分别加入今日计划'));await app.click('pairing-save');const s=app.read(),p=Object.values(s.plans)[0];assert.equal(p.addons.length,2);assert.deepEqual(p.addons.map(a=>a.foodId),['bread','cheese']);assert.equal(p.eaten.length,0);assert(app.context.BulkCore.validateState(s));});

test('补充剂从饮食进入、部分记录、取消、历史修改均使用实际日期和有效状态',async()=>{const C=require('../app/core.js'),app=boot(),date=C.iso(new Date()),past=C.shift(date,-1);await app.click('supplement-open',date);assert(app.el('#main').innerHTML.includes('每日补充剂'));assert(app.el('#main').innerHTML.includes('已服用 0 / '+app.context.BulkSupplements.forDay(date).length+' 项'));await app.click('supplement-count',date+'|omega3|1');assert.equal(app.read().plans[date].supplements.omega3.count,1);await app.click('supplement-count',date+'|omega3|2');assert.equal(app.read().plans[date].supplements.omega3.count,2);await app.click('supplement-count',date+'|multi|1');assert(C.validateState(app.read()));await app.click('supplement-open',past);assert(app.el('#main').innerHTML.includes('已服用 0 / '+app.context.BulkSupplements.forDay(past).length+' 项'));await app.click('supplement-count',past+'|magnesium|1');assert.equal(app.read().plans[past].supplements.magnesium.snapshot.perUnit.magnesium,100);assert.equal(app.read().plans[date].supplements.omega3.count,2);await app.click('supplement-count',past+'|magnesium|0');assert.equal(app.read().plans[past].supplements,undefined);await app.click('history-diet',date);assert(app.el('#dialog-content').innerHTML.includes('NOW Ultra Omega-3'));assert(app.el('#dialog-content').innerHTML.includes('查看与调整补充剂'));assert(C.validateState(app.read()));});
test('饮食清单点名称编辑：原位更新、保留已吃和其他食物；取消无副作用；外食可修改',async()=>{const C=require('../app/core.js'),F=require('../app/foods.js'),date=C.iso(new Date()),s=C.emptyState();s.plans[date]={...C.defaultPlan(),addons:[F.serving('rice',{amount:237}),{name:'蒸鱼饭',k:400,p:25,c:50,f:10,fi:null}],eaten:['add-0','add-1']};const app=boot(s);app.context.location.hash='#nutrition';app.events.hashchange();assert(app.el('#main').innerHTML.includes('data-action="food-edit" data-param="0"'));await app.click('food-edit','0');assert(app.el('#dialog-content').innerHTML.includes('value="237"'));app.handlers.input({target:{dataset:{foodField:'amount'},value:'300'}});await app.click('food-save');let q=app.read().plans[date];assert.equal(q.addons.length,2);assert.equal(q.addons[0].k,390);assert.deepEqual(q.eaten,['add-0','add-1']);assert.equal(q.addons[1].k,400);const before=JSON.stringify(app.read());await app.click('food-edit','0');app.handlers.input({target:{dataset:{foodField:'amount'},value:'400'}});await app.click('food-cancel');assert.equal(JSON.stringify(app.read()),before);await app.click('food-edit','1');app.handlers.input({target:{dataset:{foodManual:'k'},value:'450'}});await app.click('food-save');q=app.read().plans[date];assert.equal(q.addons[1].k,450);assert.deepEqual(q.eaten,['add-0','add-1']);assert(C.validateState(app.read()));});
test('旧自定义记录可原位修改小数份量，已吃状态和单份营养可继续复用',async()=>{
 const C=require('../app/core.js'),date=C.iso(new Date()),s=C.emptyState();
 s.plans[date]={...C.defaultPlan(),addons:[{name:'自制便当',k:900,p:45,c:90,f:30,fi:9,servings:1.5},{name:'外食',k:320,p:18,c:40,f:10,fi:null}],eaten:['add-0']};
 const app=boot(s),field=(value)=>app.handlers.input({target:{dataset:{foodManual:'servings'},value}});
 app.context.location.hash='#nutrition';app.events.hashchange();
 await app.click('food-edit','0');
 assert.match(app.el('#dialog-content').innerHTML,/data-food-manual="servings"[^>]*value="1.5"/);
 assert.match(app.el('#dialog-content').innerHTML,/data-food-manual="k"[^>]*value="600"/);
 field('0');await app.click('food-save');
 assert(app.el('#details').open);
 assert.deepEqual(app.read().plans[date].addons,s.plans[date].addons);
 await app.click('food-custom-quantity','2');await app.click('food-save');
 assert.deepEqual(app.read().plans[date].addons[0],{name:'自制便当',k:1200,p:60,c:120,f:40,fi:12,servings:2});
 assert.deepEqual(app.read().plans[date].eaten,['add-0']);
 await app.click('food-edit','0');field('0.5');await app.click('food-save');
 assert.equal(app.read().plans[date].addons[0].k,300);
 await app.click('food-edit','1');field('2.5');await app.click('food-save');
 assert.deepEqual(app.read().plans[date].addons[1],{name:'外食',k:800,p:45,c:100,f:25,fi:null,servings:2.5});
 assert.deepEqual(app.read().plans[date].eaten,['add-0']);
 assert(C.validateState(app.read()));
});
test('我的食物可保存、复用份量、编辑并删除，历史摄入独立保存',async()=>{
 const app=boot();app.context.location.hash='#nutrition/foods';app.events.hashchange();
 const field=(key,value)=>app.handlers.input({target:{dataset:{foodManual:key},value}});
 await app.click('food-scope','custom');await app.click('food-custom-new');
 for(const [key,value]of Object.entries({name:'蒸鱼饭',k:'400',p:'25',c:'50',f:'10',fi:''}))field(key,value);
 await app.click('food-custom-save-plan');
 const id=Object.keys(app.read().customFoods)[0],date=app.context.BulkCore.iso(new Date());
 assert.equal(app.read().plans[date].addons[0].k,400);
 const reloaded=boot(app.read());reloaded.context.location.hash='#nutrition/foods';reloaded.events.hashchange();await reloaded.click('food-scope','custom');
 assert(reloaded.el('#main').innerHTML.includes('蒸鱼饭'));
 const change=(key,value)=>reloaded.handlers.input({target:{dataset:{foodManual:key},value}});
 await reloaded.click('food-custom-add',id);change('servings','1.5');await reloaded.click('food-save-eaten');
 assert.deepEqual(reloaded.read().plans[date].eaten,['add-1']);
 assert.equal(reloaded.read().plans[date].addons[1].k,600);
 assert.equal(reloaded.read().plans[date].addons[1].fi,null);
 await reloaded.click('food-custom-edit',id);change('k','420');change('servings','2.5');await reloaded.click('food-save');
 assert.equal(reloaded.read().customFoods[id].k,420);
 const fresh=boot(reloaded.read());fresh.context.location.hash='#nutrition/foods';fresh.events.hashchange();
 await fresh.click('food-custom-add',id);
 assert.match(fresh.el('#dialog-content').innerHTML,/data-food-manual="servings"[^>]*value="2.5"/);
 await fresh.click('food-save');
 const remove=fresh.click('food-custom-remove',id);fresh.el('#confirm-continue').listeners.click();await remove;
 assert.deepEqual(fresh.read().customFoods,{});
 assert.deepEqual(fresh.read().plans[date].addons.map(a=>a.k),[400,600,1050]);
 assert.deepEqual(fresh.read().plans[date].eaten,['add-1']);
});
test('我的食物按添加时间排序，重新编辑不置顶，快捷份量和手填份量可混用',async()=>{
 const app=boot();app.context.location.hash='#nutrition/foods';app.events.hashchange();
 const field=(key,value)=>app.handlers.input({target:{dataset:{foodManual:key},value}});
 const add=async(name,action)=>{
  await app.click('food-custom-new');field('name',name);field('k','100');
  await app.click('food-custom-quantity','2');await app.click(action);
 };
 await app.click('food-scope','custom');
 await add('第一份','food-save');await add('第二份','food-custom-save-plan');
 const initial=app.read();
 const [first,second]=Object.keys(initial.customFoods);
 const date=app.context.BulkCore.iso(new Date());
 assert.equal(initial.plans[date].addons[0].k,200);
 assert.equal(initial.plans[date].addons[0].servings,2);
 assert.equal(initial.customFoods[second].k,100);
 await app.click('food-jump','custom');
 await app.click('food-custom-edit',first);field('k','120');await app.click('food-save');
 const html=app.el('#main').innerHTML;
 assert(html.indexOf('第二份')<html.indexOf('第一份'));
 assert.equal(app.read().customFoods[first].createdAt,initial.customFoods[first].createdAt);
 await app.click('food-custom-add',first);await app.click('food-custom-quantity','.5');
 field('servings','1.25');await app.click('food-save-eaten');
 assert.equal(app.read().plans[date].addons[1].k,150);
 assert.equal(app.read().plans[date].addons[1].servings,1.25);
});
test('Blend基础食材和炼奶从实际配方入口切换并保留已喝快照',async()=>{
 const app=boot(),date=app.context.BulkCore.iso(new Date());
 app.context.location.hash='#nutrition/recipe';app.events.hashchange();
 const select=(id,checked)=>app.handlers.change({target:{dataset:{blendIngredient:id},checked}});
 const html=app.el('#main').innerHTML;
 for(const id of ['milk','banana','whey','condensed-milk'])assert(html.includes(`data-blend-ingredient="${id}"`));
 assert(html.includes('assets/food-icons-natural/condensed-milk.webp'));
 await select('milk',false);await select('condensed-milk',true);
 await app.click('blend-mode','yes');
 await app.handlers.change({target:{dataset:{eaten:'blend'},checked:true}});
 const q=app.read().plans[date];
 assert(!q.blendRecipe.included.includes('milk'));
 assert(q.blendSnapshot.items.some(i=>i.id==='condensed-milk'&&i.portion==='10 g'));
 assert(app.context.BulkCore.validateState(app.read()));
 await select('banana',false);assert(app.read().plans[date].blendRecipe.included.includes('banana'));
});
test('旧外食恢复为最近常用份量，旧饮食数据保持原值',async()=>{
 const C=require('../app/core.js'),s=C.emptyState(),date=C.iso(new Date()),before=C.shift(date,-1);
 const meal={name:'面食',k:320,p:18,c:40,f:10,fi:null};
 s.plans[before]={...C.defaultPlan(),addons:[meal],eaten:['add-0']};
 s.plans[date]={...C.defaultPlan(),addons:[{...meal,k:390}],eaten:['add-0']};
 const app=boot(s);await app.context.BulkPlan.flush();
 assert.equal(Object.values(app.read().customFoods)[0].k,390);
 assert.equal(app.read().plans[before].addons[0].k,320);
 assert.deepEqual(app.read().plans[date].eaten,['add-0']);
});
test('鸡胸单份可修改克重并保留已吃状态，旧安排入口回到清单',async()=>{
 const app=boot();app.context.location.hash='#nutrition/arrange';app.events.hashchange();
 assert(!app.el('#main').innerHTML.includes('调整今天的安排'));
 assert(app.el('#main').innerHTML.includes('data-side="0"'));
 await app.click('chicken-edit','0');app.el('#chicken-grams').value='80';await app.click('chicken-edit-save');
 await app.handlers.change({target:{dataset:{chickenPortion:'0'},checked:true,closest:()=>null}});
 const plan=Object.values(app.read().plans)[0];
 assert.equal(plan.chickenPortions[0].nutrition.k,131.5);
 assert.equal(plan.chickenPortions[1].nutrition.k,263);
 assert.deepEqual(plan.eaten,['chicken-0']);
});


test('鸡胸计划份数与已吃分离，零份可保存同步，切换Blend不覆盖用户选择',async()=>{const app=boot(),date=app.context.BulkCore.iso(new Date()),M=app.context.BulkMeals;app.context.location.hash='#nutrition';app.events.hashchange();await app.click('chicken-count','1');let p=app.read().plans[date];assert.equal(M.items(p,app.context.BULK_DATA.sides).filter(x=>x.id.startsWith('chicken-')).length,1);assert.deepEqual(p.eaten,[]);await app.handlers.change({target:{dataset:{chickenPortion:'0'},checked:true,closest:()=>null}});await app.click('chicken-count','0');assert.equal(app.read().plans[date].chickenPortions.length,1);await app.handlers.change({target:{dataset:{chickenPortion:'0'},checked:false,closest:()=>null}});await app.click('chicken-count','0');await app.click('blend-mode','yes');p=app.read().plans[date];assert.equal(p.chickenPortions.length,0);assert.equal(p.sides.length,1);assert(app.context.BulkCore.validateState(app.read()));assert(app.context.BulkSync.meaningful(app.read()));await app.click('chicken-add');assert.equal(app.read().plans[date].chickenPortions.length,1);assert.deepEqual(app.read().plans[date].eaten,[]);});
test('配菜可添加重复份、移除至零，切换日型和Blend保留手动安排，已吃快照不受索引变化影响',async()=>{const app=boot(),date=app.context.BulkCore.iso(new Date());app.context.location.hash='#nutrition';app.events.hashchange();const page=app.el('#main').innerHTML,trigger=page.indexOf('data-action="side-add-open"');
assert(trigger>page.indexOf('chicken-daily')&&trigger<page.indexOf('data-side="0"'));
assert(!page.includes('side-add-choice'));
await app.click('side-add-open');
assert(app.el('#details').open);
assert(app.el('#dialog-content').innerHTML.includes('data-param="aglio|'+date+'"'));
app.el('#details').close();
assert(!app.storage.has('bulkplan-v2'));
for(let i=0;i<2;i++){
 await app.click('side-add-open');await app.click('side-add','aglio|'+date);
 assert(!app.el('#details').open);
}
assert.equal(app.read().plans[date].sides.length,4);
assert.deepEqual(app.read().plans[date].eaten,[]);
await app.handlers.change({target:{dataset:{eaten:'meal-2'},checked:true,closest:()=>null}});let p=app.read().plans[date],snap=JSON.stringify(p.mealSnapshots[2]);await app.click('side-remove','0');p=app.read().plans[date];assert(p.eaten.includes('meal-1'));assert.equal(JSON.stringify(p.mealSnapshots[1]),snap);await app.click('side-remove','1');assert.equal(app.read().plans[date].sides.length,3);await app.click('blend-mode','yes');await app.click('day-mode','rest');assert.equal(app.read().plans[date].sides.length,3);await app.handlers.change({target:{dataset:{eaten:'meal-1'},checked:false,closest:()=>null}});for(let i=0;i<3;i++)await app.click('side-remove','0');await app.click('blend-mode','no');p=app.read().plans[date];assert.deepEqual(p.sides,[]);assert.deepEqual(p.eaten,[]);assert(app.context.BulkCore.validateState(app.read()));});

test('今日饮食清单与食物库分开，直接记录已吃与撤销只影响该份',async()=>{const app=boot(),date=app.context.BulkCore.iso(new Date());app.context.location.hash='#nutrition';app.events.hashchange();assert(!app.el('#main').innerHTML.includes('food-choice-grid'));assert(!app.el('#main').innerHTML.includes('调整安排'));await app.click('food-jump');assert(app.el('#main').innerHTML.includes('food-choice-grid'));await app.click('food-open','rice');await app.click('food-save-eaten');let q=app.read().plans[date];assert.equal(q.addons.length,1);assert.deepEqual(q.eaten,['add-0']);assert(app.el('#main').innerHTML.includes('撤销这次新增'));await app.click('food-undo');q=app.read().plans[date];assert.equal(q.addons.length,0);assert.deepEqual(q.eaten,[]);assert(app.context.BulkCore.validateState(app.read()));await app.click('food-open','rice');await app.click('food-save');assert.deepEqual(app.read().plans[date].eaten,[]);});

test('页面退出和更新保存忽略事件参数，仍写入有效状态',async()=>{const app=boot();await app.click('day-mode','rest');assert.equal(await app.events.pagehide({type:'pagehide'}),true);assert.equal(await app.events['bulkplan-before-update']({type:'bulkplan-before-update'}),true);assert.equal(await app.context.BulkPlan.flush(),true);assert(app.context.BulkCore.validateState(app.read()));});

test('手机悬浮底栏只有图标，并保留可访问名称和当前页标记',()=>{
 const app=boot();app.context.location.hash='#more';app.events.hashchange();
 const nav=app.el('#mobile-nav').innerHTML;
 assert.deepEqual([...nav.matchAll(/aria-label="([^"]+)"/g)].map(match=>match[1]),['今天','饮食','今日营养','进度','食物与采购']);
 assert(!/<span|>今天<|>饮食<|>进度<|>更多</.test(nav));
 assert(!nav.includes('#more'));
 const header=app.el('#sidebar').innerHTML;
 assert.match(header,/class="header-menu" data-glass-skip href="#more" aria-label="更多" aria-current="page"/);
 assert.match(header,/class="header-settings" data-glass-skip href="#settings" aria-label="设置与备份"/);
 assert(!header.includes('data-sync-indicator'));
 app.context.location.hash='#progress';app.events.hashchange();
 assert.match(app.el('#mobile-nav').innerHTML,/#progress" draggable="false" class="active" aria-label="进度" aria-current="page"/);
});
test('今日营养进入主导航，首页摘要与历史营养使用正确日期',async()=>{
 const app=boot(),C=app.context.BulkCore,date=C.iso(new Date()),past=C.shift(date,-2);
 const html=()=>app.el('#main').innerHTML;
 assert.match(html(),/class="home-nutrition-open" href="#summary"/);
 assert.match(html(),/蛋白质[\s\S]*碳水[\s\S]*脂肪/);
 assert(!fs.readFileSync('index.html','utf8').includes('nutrition-fab'));
 app.context.location.hash='#summary';app.events.hashchange();
 assert.match(html(),/<h1>今日营养<\/h1>/);
 assert.match(html(),/已记录摄入/);
 await app.click('summary-mode','planned');
 assert.match(html(),/按当前计划/);
 await app.click('summary-tab','micros');
 assert.match(html(),/维生素与矿物质/);
 app.context.location.hash='#summary/'+past;app.events.hashchange();
 assert.match(html(),/<h1>当天营养<\/h1>/);
 assert(html().includes(past));
 assert.match(html(),/已记录摄入/);
 await app.click('summary-foods');
 app.events.hashchange();
 assert.equal(app.context.location.hash,'#nutrition/foods');
 assert(html().includes(past));
 assert(!app.storage.has('bulkplan-v2'));
});

test('营养页按已吃和计划分别标记超标，等于上限仍为达标',async()=>{
 const C=require('../app/core.js'),date=C.iso(new Date()),s=C.emptyState();
 s.plans[date]={...C.defaultPlan(),sides:[],independentMeals:true,chickenPortions:[],addons:[
  {name:'已吃的食物',k:2550,p:111,c:320,f:65,fi:25},
  {name:'计划加餐',k:500,p:0,c:50,f:16,fi:null}
 ],eaten:['add-0']};
 const app=boot(s),above=()=>[...app.el('#main').innerHTML.matchAll(/class="nutrition-macro-item above" data-nutrient="([^"]+)"/g)].map(match=>match[1]);
 app.context.location.hash='#summary';app.events.hashchange();
 assert.deepEqual(above(),['p']);
 await app.click('summary-mode','planned');
 assert.deepEqual(above(),['k','p','c','f']);
});

test('训练入口与页面下架，旧书签回首页；历史仅显示饮食和体重',async()=>{const app=boot();for(const hash of ['#home','#training','#training/record/incline','#movement','#movement/flat','#progress','#more','#settings','#guide','#history']){app.context.location.hash=hash;app.events.hashchange();const html=app.el('#main').innerHTML;assert(!/href="#(?:training|movement)|data-action="(?:start|resume|session-edit|session-detail|log|plan-add)"|训练草稿|最近28天训练/.test(html),hash);assert(!app.el('#mobile-nav').innerHTML.includes('#training'));assert.equal((app.el('#mobile-nav').innerHTML.match(/<a /g)||[]).length,5);}assert(!app.el('#main').innerHTML.includes('训练记录'));assert(app.el('#main').innerHTML.includes('饮食记录'));await app.click('history-kind','training');assert(!app.el('#main').innerHTML.includes('训练记录'));assert(app.el('#main').innerHTML.includes('饮食记录'));});
test('下架后保留旧训练、草稿和计时数据，饮食保存与刷新不推进循环',async()=>{const C=require('../app/core.js'),E=require('../app/equipment.js'),s=C.emptyState(),e=E.create({id:'incline'}),date=C.iso(new Date());s.cursor=3;s.restEnds=Date.now()-10000;s.draft={id:'archived-draft',date,day:'push',started:Date.now()-20000,exercises:[e],checks:[false,false,false,false],note:'keep',recovery:'normal'};s.sessions=[{...structuredClone(s.draft),id:'archived-session',finished:Date.now()-15000}];s.events=[{date,phase:'push',sessionId:'archived-session'}];assert(C.validateState(s));const app=boot(s),before=structuredClone(s);await app.click('day-mode','rest');await app.context.BulkPlan.flush();const q=app.read();for(const key of ['draft','sessions','events','cursor','restEnds'])assert.deepEqual(q[key],before[key],key);assert(!app.el('#main').innerHTML.includes('继续这次训练'));assert(C.validateState(q));const reloaded=boot(q);await reloaded.context.BulkPlan.flush();for(const key of ['draft','sessions','events','cursor','restEnds'])assert.deepEqual(reloaded.read()[key],before[key],key);});
test('当天饮食日型独立于旧训练循环，新一天沿用最近一次日型而不复制已吃',async()=>{const C=require('../app/core.js'),s=C.emptyState(),date=C.iso(new Date());s.cursor=0;s.plans[C.shift(date,-1)]=C.defaultPlan(false);const app=boot(s);assert(app.el('#main').innerHTML.includes('热量目标 · 休息日'));await app.click('day-mode','gym');assert.equal(app.read().plans[date].gym,true);assert.deepEqual(app.read().plans[date].eaten,[]);assert.equal(app.read().cursor,0);});
test('发布包不加载训练界面或媒体，GitHub源码仍保留恢复资料',()=>{const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),files=JSON.parse(sw.match(/^const FILES=(.+);$/m)[1]);for(const name of ['workout','workout-view','equipment','equipment-view','muscle-maps','animation-view','shoulder','custom-exercise-view']){assert(!html.includes('src="app/'+name+'.js"'));assert(!files.includes('app/'+name+'.js'));assert(fs.existsSync('app/'+name+'.js'));}assert(!files.some(x=>x.includes('/animations/')||x.includes('/muscle-maps/')));assert(!Object.hasOwn(require('node:vm').runInNewContext(fs.readFileSync('app/handbook.js','utf8')+';window.BulkHandbook',{window:{}}),'training'));});

test('同一饮食日期贯通加餐、配菜、鸡胸肉、Blend 和补充剂；重开默认今天',async()=>{
 const C=require('../app/core.js'),today=C.iso(new Date()),past=C.shift(today,-2),other=C.shift(today,-1),s=C.emptyState();
 s.plans[today]={...C.defaultPlan(),addons:[{name:'今天的记录',k:240,p:10,c:20,f:4}],eaten:['add-0']};
 const app=boot(s);
 const go=hash=>{app.context.location.hash=hash;app.events.hashchange();};
 const pick=value=>app.handlers.change({target:{dataset:{dietDate:''},value}});
 go('#nutrition');await pick(other);await pick(past);
 assert(app.el('#main').innerHTML.includes('data-diet-date value="'+past+'"'));
 await app.context.BulkPlan.flush();
 assert.deepEqual(Object.keys(app.read().plans),[today]);
 await app.click('side-add-open');await app.click('side-add','tomato|'+past);
 await app.click('chicken-edit','0');app.el('#chicken-grams').value='100';await app.click('chicken-edit-save');
 await app.handlers.change({target:{dataset:{chickenPortion:'0'},checked:true}});
 await app.click('food-jump');await app.click('food-open','rice');
 assert(app.el('#dialog-content').innerHTML.includes(past));
 await app.click('food-save-eaten');
 await app.click('food-edit','0');
 app.handlers.input({target:{dataset:{foodField:'amount'},value:'150'}});
 await app.click('food-save');
 await app.click('nutrition-tab','recipe');
 await app.click('blend-mode','yes');
 await app.click('nutrition-tab','today');
 await app.handlers.change({target:{dataset:{eaten:'blend'},checked:true}});
 await app.click('nutrition-tab','supplements');
 assert(app.el('#main').innerHTML.includes('data-diet-date value="'+past+'"'));
 await app.click('supplement-count',past+'|multi|1');
 await app.click('supplement-count',today+'|calcium|1');
 const state=app.read(),p=state.plans[past];
 assert.equal(p.addons[0].portion.amount,150);
 assert.equal(p.sides.at(-1),'tomato');
 assert.equal(p.chickenPortions[0].grams,100);
 assert.deepEqual(p.eaten,['chicken-0','add-0','blend']);
 assert.equal(p.supplements.multi.count,1);
 assert.deepEqual(state.plans[today],s.plans[today]);
 assert(C.validateState(state));
 await pick(C.shift(today,1));
 assert(app.el('#main').innerHTML.includes('data-diet-date value="'+past+'"'));
 await app.click('diet-today');
 assert(app.el('#main').innerHTML.includes('data-diet-date value="'+today+'"'));
 const reloaded=boot(state);reloaded.context.location.hash='#nutrition/supplements';reloaded.events.hashchange();
 assert(reloaded.el('#main').innerHTML.includes('data-diet-date value="'+today+'"'));
});

test('历史入口打开正确日期，日期切换后的旧搭配弹窗不能写入别天',async()=>{
 const C=require('../app/core.js'),today=C.iso(new Date()),past=C.shift(today,-3),other=C.shift(today,-1),s=C.emptyState();
 s.plans[past]=C.defaultPlan();
 const app=boot(s);
 app.context.location.hash='#history';app.events.hashchange();
 await app.click('history-diet',past);
 assert(app.el('#dialog-content').innerHTML.includes('编辑这天的饮食'));
 await app.click('diet-edit-day',past);
 assert(app.el('#main').innerHTML.includes('data-diet-date value="'+past+'"'));
 await app.click('food-jump');await app.click('pairing-open','bread-cheese');
 await app.handlers.change({target:{dataset:{dietDate:''},value:other}});
 await app.click('pairing-save');
 assert(!app.read().plans[other]);
 await app.click('pairing-cancel');
 await app.click('pairing-open','bread-cheese');await app.click('pairing-save');
 assert.equal(app.read().plans[other].addons.length,2);
 assert.deepEqual(app.read().plans[past].addons,[]);
});

test('啤酒酵母按次记录，甜菜根粉一键记录，日期与蛋白合计正确',async()=>{
 const C=require('../app/core.js'),app=boot(),date=C.iso(new Date()),main=()=>app.el('#main').innerHTML;
 await app.click('supplement-open',date);
 assert(main().includes('aria-label="啤酒酵母实际服用量"'));assert(main().includes('3 次</button>'));
 await app.click('supplement-count',date+'|yeast|1');
 assert.equal(app.read().plans[date].supplements.yeast.count,1);assert(main().includes('已服用 1 / 3 次'));
 await app.click('supplement-count',date+'|yeast|3');await app.click('supplement-count',date+'|beetroot|1');
 const saved=app.read().plans[date].supplements;
 assert.equal(saved.yeast.snapshot.macros.p,1);assert.equal(saved.beetroot.snapshot.perUnit.beetrootPowder,5);
 assert(C.validateState(app.read()));
});

test('饮食页六个分页固定显示，不放进横向滚动区',()=>{
 const app=boot();app.context.location.hash='#nutrition';app.events.hashchange();
 const row=app.el('#main').innerHTML.match(/<div class="tabs nutrition-tabs"[^>]*>(.*?)<\/div>/)[0];
 assert.equal(row.match(/data-action="nutrition-tab"/g).length,6);assert(!row.includes('data-scroll-key'));
 const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'../app/supplements.css'),'utf8');
 assert(!/\.nutrition-tabs\{[^}]*overflow/.test(css));
});
