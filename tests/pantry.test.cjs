const test=require('node:test'),assert=require('node:assert/strict'),P=require('../app/pantry.js'),C=require('../app/core.js'),Store=require('../app/storage.js');
const item={id:'peanut',regular:true,threshold:50,target:350,pack:350},optional={...item,id:'bun',regular:false};
test('未盘点不当缺货；常备低库存提醒，可选用完只给建议',()=>{const s=C.emptyState();assert(P.status(s,item).unknown);assert(!P.status(s,item).need);P.record(s,item,40);P.record(s,optional,0);assert(P.status(s,item).need);assert(!P.status(s,optional).need);assert(P.status(s,optional).suggest);P.queue(s,optional,true);assert(P.status(s,optional).need);assert(C.validateState(s));});
test('入库必须明确原有量；仅确认买到的数量加库存，撤销恢复待购',()=>{const s=C.emptyState();assert.throws(()=>P.purchase(s,item,350),/剩余/);P.record(s,item,20);const id=P.purchase(s,item,350);assert.equal(P.get(s,item).amount,370);assert(!P.status(s,item).need);P.undo(s,id);assert.equal(P.get(s,item).amount,20);assert(P.status(s,item).need);assert(C.validateState(s));});
test('同项有后续记录不撤旧账，其他食材更新不影响撤销',()=>{const s=C.emptyState();P.record(s,item,30);let id=P.purchase(s,item,350);P.record(s,optional,3);P.undo(s,id);assert.equal(P.get(s,optional).amount,3);id=P.record(s,item,100);P.use(s,item,16);assert.throws(()=>P.undo(s,id),/新记录/);assert.equal(P.get(s,item).amount,84);assert.throws(()=>P.use(s,item,90),/超过/);});
test('可选购买后不自动进入回购；常备模式可以主动调整',()=>{const s=C.emptyState();P.record(s,optional,0);P.queue(s,optional,true);P.purchase(s,optional,5);P.use(s,optional,5);assert(!P.status(s,optional).need);P.configure(s,optional,{regular:true,threshold:1});assert(P.status(s,optional).need);assert(C.validateState(s));});
test('旧备份兼容，库存与操作可恢复；餐盒复用原库存数量',()=>{const s=C.emptyState(),box={...item,id:'chicken-box',target:23,threshold:7,pack:11};s.inventory=9;assert.equal(P.get(s,box).amount,9);P.use(s,box,2);assert.equal(s.inventory,7);P.purchase(s,box,11);assert.equal(s.inventory,18);assert(C.validateState(JSON.parse(JSON.stringify(s))));assert(C.validateState(C.emptyState()));s.pantry.items['bad id']=P.get(s,item);assert(!C.validateState(s));});
test('不同页面盘点不同食材可合并，同一食材并发修改不会静默互盖',()=>{const base=C.emptyState(),a=structuredClone(base),b=structuredClone(base);P.record(a,item,100);P.record(b,optional,3);let m=Store.merge(base,a,b);assert.equal(P.get(m,item).amount,100);assert.equal(P.get(m,optional).amount,3);const c=structuredClone(a),d=structuredClone(a);P.record(c,item,20);P.record(d,item,50);assert.throws(()=>Store.merge(a,c,d),Store.Conflict);});

test('餐盒未知库存撤销恢复未知；拒绝小数与超限数量且不改变状态',()=>{const s=C.emptyState(),box={...item,id:'chicken-box'};const id=P.purchase(s,box,11,{previousAmount:0});assert.equal(s.inventory,11);P.undo(s,id);assert.equal(s.inventory,0);assert.equal(P.get(s,box).amount,null);const before=structuredClone(s);for(const n of [1.5,10001])assert.throws(()=>P.record(s,box,n),/整数/);assert.deepEqual(s,before);assert(C.validateState(s));});

test('操作历史满100条时撤销仍可用，不因裁剪旧记录中断入库回退',()=>{const s=C.emptyState();let when=Date.now()-10000;const id=P.purchase(s,item,350,{previousAmount:0,now:when++});for(let i=0;i<99;i++)P.record(s,optional,i,{now:when++});assert.equal(Object.keys(s.pantry.history).length,100);P.undo(s,id,{now:when++});assert.equal(P.get(s,item).amount,null);assert.equal(Object.keys(s.pantry.history).length,100);assert(C.validateState(s));});

test('自制冰块只保留在Blend配方，不属于采购；旧冰块记录不破坏备份',()=>{const items=require('../content/pantry.json').items,B=require('../content/blend-ingredients.json').ingredients,s=C.emptyState();assert(!items.some(i=>i.id==='ice'));assert(B.some(i=>i.id==='ice'));P.queue(s,{id:'ice',pack:10,target:10,threshold:2,regular:false},true);assert(C.validateState(s));assert(!P.all(s,items).some(i=>i.id==='ice'||i.need));});

test('移除常备待补保留原库存和提醒设置，可撤销、手动加回或重新触发',()=>{
 const state=C.emptyState();
 P.record(state,item,40);
 const removal=P.queue(state,item,false);
 assert(!P.status(state,item).need);
 assert.equal(P.get(state,item).amount,40);
 assert.equal(P.get(state,item).threshold,50);
 P.undo(state,removal);
 assert(P.status(state,item).need);
 P.queue(state,item,false);
 P.record(state,item,30);
 assert(!P.status(state,item).need);
 P.queue(state,item,true);
 assert(P.status(state,item).need);
 P.queue(state,item,false);
 P.record(state,item,80);
 P.use(state,item,40);
 assert(P.status(state,item).need);
 assert(C.validateState(state));
});

test('自订商品可编辑及移除，备份保留名称与数量但没有库存记录',()=>{
 const state=C.emptyState();
 const id=P.saveShoppingItem(state,'',' 牛油果 ',' 2 个 ');
 assert.deepEqual(state.pantry.shopping[id],{name:'牛油果',quantity:'2 个'});
 const restored=JSON.parse(JSON.stringify(state));
 assert(C.validateState(restored));
 assert(require('../app/sync.js').meaningful(restored));
 P.saveShoppingItem(restored,id,'牛油果','1 袋');
 assert.equal(restored.pantry.shopping[id].quantity,'1 袋');
 assert.deepEqual(restored.pantry.items,{});
 P.removeShoppingItem(restored,id);
 assert.deepEqual(restored.pantry.shopping,{});
 assert.throws(()=>P.saveShoppingItem(restored,id,'牛油果'),/已移除/);
 assert.throws(()=>P.saveShoppingItem(restored,'',' '),/名称/);
 restored.pantry.shopping[id]={name:'',quantity:''};
 assert(!C.validateState(restored));
});

test('已买待录、单位换算、撤销和自订商品往返备份',()=>{
 const s=C.emptyState(),milk=require('../content/pantry.json').items.find(i=>i.id==='milk');
 P.queue(s,milk,true);const id=P.markBought(s,milk.id,milk);
 assert.equal(P.get(s,milk).amount,null);assert.equal(P.status(s,milk).need,false);
 assert.equal(P.markBought(s,milk.id,milk),id);
 P.receive(s,id,milk,1.5,'L');
 assert.equal(P.get(s,milk).amount,1500);assert(C.validateState(JSON.parse(JSON.stringify(s))));
 assert.throws(()=>P.receive(s,id,milk,1.5,'L'));
 P.undo(s,s.pantry.receipts[id].transaction);assert.equal(P.get(s,milk).amount,null);
 assert.equal(s.pantry.receipts[id].receivedAt,undefined);
 P.cancelReceipt(s,id);assert(P.status(s,milk).need);
 const custom=P.saveShoppingItem(s,null,'鸡腿','两包'),entry=P.markBought(s,custom);
 P.receive(s,entry,null,2,'包');assert(!s.pantry.shopping[custom]);
 assert.equal(s.pantry.receipts[entry].unit,'包');assert(C.validateState(s));
});
