(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BulkPantry=api;})(typeof globalThis!=='undefined'?globalThis:this,()=>{
'use strict';
const validId=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/.test(x),finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1000000,copy=x=>structuredClone(x),round=n=>Math.round(n*100)/100;
function get(s,item){const r=s.pantry?.items?.[item.id];return r?copy(r):{amount:item.id==='chicken-box'&&s.inventory>0?s.inventory:null,threshold:item.threshold,target:item.target,pack:item.pack,regular:!!item.regular,queued:false,updated:0,revision:''};}
function status(s,item){
 const r=get(s,item),low=r.amount!==null&&r.amount<=r.threshold;
 const pending=Object.values(s.pantry?.receipts||{}).some(entry=>entry.itemId===item.id&&entry.receivedAt==null);
 return {...r,low,pending,unknown:r.amount===null,need:!pending&&(r.queued||r.regular&&low&&!r.shoppingDismissed),suggest:!pending&&!r.regular&&low&&!r.queued,ratio:r.amount===null?0:Math.min(1,r.amount/Math.max(1,r.target))};
}
function all(s,items){return items.map(item=>({...item,...status(s,item)}));}
function transaction(s,item,type,patch,{now=Date.now(),id=globalThis.crypto?.randomUUID?.()||String(now)+'-'+Math.random().toString(36).slice(2)}={}){
 if(!validId(item.id))throw Error('找不到这项食物。');
 const before=get(s,item),after={...(type==='undo'?{}:before),...patch,updated:now,revision:id};
 if(!after.regular||after.amount===null||after.amount>after.threshold||after.queued)delete after.shoppingDismissed;
 if(!validRow(after))throw Error('请输入有效的库存和提醒数量。');
 if(item.id==='chicken-box'&&after.amount!==null&&(!Number.isInteger(after.amount)||after.amount>10000))throw Error('餐盒数量请输入0至10000的整数。');
 s.pantry??={items:{},history:{}};s.pantry.items??={};s.pantry.history??={};s.pantry.items[item.id]=after;
 if(item.id==='chicken-box')s.inventory=after.amount??0;
 s.pantry.history[id]={id,itemId:item.id,type,when:now,before,after:copy(after),undone:false};
 const old=Object.values(s.pantry.history).sort((a,b)=>b.when-a.when).slice(100);for(const row of old)delete s.pantry.history[row.id];
 return id;
}
function record(s,item,amount,options){if(!finite(amount))throw Error('剩余数量不能小于0。');return transaction(s,item,'count',{amount:round(amount)},options);}
function use(s,item,amount,options){const r=get(s,item);if(r.amount===null)throw Error('先记一次剩余量，再登记用量。');if(!finite(amount)||amount<=0)throw Error('请输入大于0的用量。');if(amount>r.amount)throw Error('用量超过已记库存，请先重新盘点。');return transaction(s,item,'use',{amount:round(r.amount-amount)},options);}
function purchase(s,item,amount,options){const r=get(s,item),baseline=r.amount??options?.previousAmount;if(!finite(amount)||amount<=0)throw Error('请输入这次实际买到的数量。');if(!finite(baseline))throw Error('先确认原有剩余量；没有库存可填0。');return transaction(s,item,'purchase',{amount:round(baseline+amount),queued:false},options);}
function queue(s,item,queued,options){return transaction(s,item,'queue',{queued:!!queued,shoppingDismissed:!queued},options);}
const customId=id=>validId(id)&&id.startsWith('shopping-');
const validShoppingItem=item=>item&&typeof item.name==='string'&&item.name.trim().length>0&&item.name.length<=80&&typeof item.quantity==='string'&&item.quantity.length<=40;
function saveShoppingItem(s,id,name,quantity=''){
 const item={name:name.trim(),quantity:quantity.trim()};
 if(!validShoppingItem(item))throw Error('请填写商品名称，名称最多 80 字，数量最多 40 字。');
 s.pantry??={items:{},history:{}};
 const list=s.pantry.shopping??={};
 if(id){
  if(!customId(id)||!Object.hasOwn(list,id))throw Error('这项商品已移除。');
 }else{
  if(Object.keys(list).length>=100)throw Error('待购清单已满，请先移除一些自订商品。');
  id='shopping-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));
 }
 list[id]=item;
 return id;
}
function removeShoppingItem(s,id){
 const list=s.pantry?.shopping;
 if(!customId(id)||!list||!Object.hasOwn(list,id))throw Error('这项商品已移除。');
 delete list[id];
}
const receiptId=id=>validId(id)&&id.startsWith('receipt-');
const newReceiptId=()=> 'receipt-'+(globalThis.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));
function receiptUnits(item){
 if(!item)return [['件',1],['份',1],['包',1],['g',1],['kg',1],['ml',1],['L',1]];
 const units=[[item.unit,1]];
 if(item.unit==='g')units.push(['kg',1000]);
 if(item.unit==='ml')units.push(['L',1000]);
 if(item.pack>1)units.push(['份包装',item.pack]);
 return units;
}
function markBought(s,id,item,{now=Date.now(),key=newReceiptId()}={}){
 if(!receiptId(key)||!(item?.id===id||customId(id)))throw Error('找不到这项商品。');
 const custom=item?null:s.pantry?.shopping?.[id];
 if(!item&&!custom)throw Error('这项商品已移除。');
 s.pantry??={items:{},history:{}};
 const rows=s.pantry.receipts??={};
 const duplicate=Object.values(rows).find(row=>row.receivedAt==null&&(row.itemId===id||row.shoppingId===id));
 if(duplicate)return duplicate.id;
 if(Object.keys(rows).length>=100){
  const oldest=Object.values(rows).filter(row=>row.receivedAt!=null).sort((a,b)=>a.receivedAt-b.receivedAt)[0];
  if(!oldest)throw Error('已买待入库清单已满，请先录入数量。');
  delete rows[oldest.id];
 }
 rows[key]={id:key,itemId:item?.id??null,shoppingId:custom?id:null,name:item?.name??custom.name,hint:custom?.quantity??'',markedAt:now};
 return key;
}
function cancelReceipt(s,id){
 const row=s.pantry?.receipts?.[id];
 if(!row||row.receivedAt!=null)throw Error('这笔采购已处理。');
 delete s.pantry.receipts[id];
}
function receive(s,id,item,quantity,unit,{now=Date.now()}={}){
 const row=s.pantry?.receipts?.[id];
 if(!row||row.receivedAt!=null||row.itemId!==(item?.id??null))throw Error('这笔采购已处理，请刷新后再试。');
 const stockItem=item?{...item,pack:get(s,item).pack}:null;
 const option=receiptUnits(stockItem).find(([name])=>name===unit);
 if(!option||!finite(quantity)||quantity<=0)throw Error('请输入有效的购买数量。');
 if(item){
  const amount=round(quantity*option[1]);
  if(amount<=0)throw Error('购买数量太小。');
  row.transaction=purchase(s,item,amount,{previousAmount:0,now});
 }else removeShoppingItem(s,row.shoppingId);
 row.quantity=quantity;
 row.unit=unit;
 row.receivedAt=now;
}
function validReceipt(row,id){
 if(!row||row.id!==id||!receiptId(id)||!(validId(row.itemId)&&row.shoppingId===null||row.itemId===null&&customId(row.shoppingId))
  ||typeof row.name!=='string'||!row.name.trim()||row.name.length>100||typeof row.hint!=='string'||row.hint.length>40
  ||!Number.isFinite(row.markedAt)||row.markedAt<0||row.markedAt>Date.now()+86400000)return false;
 if(row.receivedAt==null)return row.quantity==null&&row.unit==null&&row.transaction==null;
 return Number.isFinite(row.receivedAt)&&row.receivedAt>=0&&row.receivedAt<=Date.now()+86400000
  &&finite(row.quantity)&&row.quantity>0&&typeof row.unit==='string'&&row.unit.length>0&&row.unit.length<=16
  &&(row.itemId?typeof row.transaction==='string'&&row.transaction.length>0&&row.transaction.length<=100:row.transaction==null);
}
function configure(s,item,settings,options){return transaction(s,item,'settings',settings,options);}
function undo(s,id,options={}){const h=s.pantry?.history?.[id];if(!h||h.undone)throw Error('这条操作已经撤销。');const r=s.pantry.items[h.itemId];if(r?.revision!==h.after.revision)throw Error('这项库存已有新记录，不能撤回旧数量。请重新盘点。');const item={id:h.itemId},inverse=transaction(s,item,'undo',copy(h.before),options);if(s.pantry.history[id])s.pantry.history[id].undone=true;
 const receipt=Object.values(s.pantry.receipts||{}).find(row=>row.transaction===id);
 if(receipt){delete receipt.receivedAt;delete receipt.quantity;delete receipt.unit;delete receipt.transaction;}
 return inverse;}
function validRow(r){return r&&typeof r==='object'&&(r.amount===null||finite(r.amount))&&finite(r.threshold)&&finite(r.target)&&r.target>0&&finite(r.pack)&&r.pack>0&&typeof r.regular==='boolean'&&typeof r.queued==='boolean'&&(!Object.hasOwn(r,'shoppingDismissed')||typeof r.shoppingDismissed==='boolean')&&Number.isFinite(r.updated)&&r.updated>=0&&r.updated<=Date.now()+86400000&&typeof r.revision==='string'&&r.revision.length<=100;}
function valid(p){if(p==null)return true;if(!p||typeof p!=='object'||Array.isArray(p)||!p.items||typeof p.items!=='object'||Array.isArray(p.items)||Object.keys(p.items).length>150||!p.history||typeof p.history!=='object'||Array.isArray(p.history)||Object.keys(p.history).length>100)return false;if(Object.hasOwn(p,'shopping')&&(!p.shopping||typeof p.shopping!=='object'||Array.isArray(p.shopping)||Object.keys(p.shopping).length>100||!Object.entries(p.shopping).every(([id,item])=>customId(id)&&validShoppingItem(item))))return false;if(Object.hasOwn(p,'receipts')&&(!p.receipts||typeof p.receipts!=='object'||Array.isArray(p.receipts)||Object.keys(p.receipts).length>100||!Object.entries(p.receipts).every(([id,row])=>validReceipt(row,id))))return false;return Object.entries(p.items).every(([id,r])=>validId(id)&&validRow(r))&&Object.entries(p.history).every(([id,h])=>h&&h.id===id&&typeof id==='string'&&id.length<=100&&validId(h.itemId)&&['count','use','purchase','queue','settings','undo'].includes(h.type)&&Number.isFinite(h.when)&&h.when>=0&&h.when<=Date.now()+86400000&&typeof h.undone==='boolean'&&validRow(h.before)&&validRow(h.after));}
return {get,status,all,record,use,purchase,queue,configure,undo,valid,round,saveShoppingItem,removeShoppingItem,receiptUnits,markBought,cancelReceipt,receive};
});
