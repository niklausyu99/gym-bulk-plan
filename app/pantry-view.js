(()=>{'use strict';
const P=window.BulkPantry,groups={blend:'Blend 食材',meals:'正餐与配菜',staples:'主食',fruit:'水果与干果',dairy:'奶豆与芝士',snacks:'零食与干果',convenience:'方便食品'};let filter='all',query='',ctx=null,section='stock';
const icon=item=>window.BulkFoodIcons.html(item.id||'pantry-jar'),find=id=>ctx.items.find(i=>i.id===id);
function stateLabel(row){return row.unknown?'尚未盘点':row.low?row.amount===0?'用完了':'快用完':'有库存';}
const stockScale=row=>Math.min(row.id==='chicken-box'?10000:1000000,Math.max(row.target,Math.ceil((row.amount||0)/row.target)*row.target));
function relativeRange(value,label,attributes,{unknown=false}={}){
 return `<input class="glass-range pantry-inline-range" type="range" min="${unknown?-1:0}" max="100" step="1" value="${value}"
   style="--range-fill:${Math.max(0,value)}%" data-relative-range ${attributes} aria-label="${label}"
   aria-valuetext="${unknown?'尚未盘点':window.BulkUI.relativeLevel(value)}">`;
}
function row(r){
 const {esc,btn}=ctx,scale=stockScale(r),value=r.unknown?-1:Math.round(r.amount/scale*100);
 return `<article class="pantry-item ${r.unknown?'is-unknown':''}" data-pantry-item="${r.id}">
  <div class="pantry-item-main"><div class="pantry-icon">${icon(r)}</div>
   <div><h3>${esc(r.name)}</h3><span class="stock-state" data-stock-state>${stateLabel(r)}</span></div>
   ${btn('补货提醒','pantry-open',r.id,'text stock-settings-trigger',`aria-label="调整${esc(r.name)}补货提醒" aria-haspopup="dialog"`)}
  </div>
  ${relativeRange(value,`${esc(r.name)}剩余库存`,`data-pantry-inline="${r.id}" data-stock-scale="${scale}" data-stock-revision="${esc(r.revision)}" data-focus-key="pantry-inline-${r.id}"`,{unknown:r.unknown})}
  <div class="pantry-item-footer"><span>${r.regular?'常备':'按需购买'}</span>
   ${r.pending?'<small>已买待入库</small>':btn(r.need?'买到了':'＋ 待购',r.need?'pantry-purchase':'pantry-queue',r.id,'text',`aria-label="${r.need?'确认买到':'加入待购'}${esc(r.name)}"`)}</div>
 </article>`;
}
let pendingCount=Promise.resolve();
function commitInline(c,input){
 const id=input.dataset.pantryInline,revision=input.dataset.stockRevision,level=Number(input.value),scale=Number(input.dataset.stockScale);
 if(!Number.isFinite(level)||level<0||level>100||!Number.isFinite(scale)||scale<=0)return;
 const value=P.round(level*scale/100);
 pendingCount=pendingCount.then(async()=>{
  try{
   const item=c.items.find(i=>i.id===id);
   if(!item)return;
   const current=P.get(c.getState(),item);
   if(current.revision!==revision)throw Error('这项库存已更新，请核对剩余量。');
   if(current.amount===value)return;
   const next=structuredClone(c.getState());
   P.record(next,item,value);
   if(!await c.save(next))throw Error('库存暂未保存，请重试。');
   input.dataset.stockRevision=P.get(c.getState(),item).revision;
   if(window.BulkGlass)window.BulkGlass.refreshAfterRelease(input,c.refresh);
   else c.refresh();
  }catch(error){
   c.refresh();
   c.toast(error.message);
  }
 });
 return pendingCount;
}

function receiptList(c,receipts){
 const {esc,btn}=c;
 const pending=receipts.filter(row=>row.receivedAt==null);
 const complete=receipts.filter(row=>row.receivedAt!=null).sort((a,b)=>b.receivedAt-a.receivedAt);
 return `<section class="panel pantry-receipts"><h2>已买待入库</h2>
  ${pending.length?'<p class="small">按买到的大概多少拉滑杆，松手入库。</p>':''}
  ${pending.map(row=>`<article class="receipt-row" data-receipt-row>
   <div class="receipt-heading"><h3>${esc(row.name)}</h3>${btn('退回待购','pantry-receipt-cancel',row.id,'text')}</div>
   ${relativeRange(0,`${esc(row.name)}买到的份量`,`data-pantry-receipt="${esc(row.id)}" data-focus-key="${esc(row.id)}"`)}
  </article>`).join('')||'<p class="small">没有待入库的商品。</p>'}
  ${complete.length?`<h3 class="section">已入库</h3><ul class="number-list">${complete.slice(0,15).map(row=>{
    const item=c.items.find(candidate=>candidate.id===row.itemId);
    const history=c.getState().pantry?.history?.[row.transaction];
    const canUndo=item&&history&&P.get(c.getState(),item).revision===history.after.revision;
    return `<li><b>${esc(row.name)}</b>${canUndo?btn('撤销入库','pantry-undo',row.transaction,'text'):''}</li>`;
  }).join('')}</ul>`:''}
 </section>`;
}
async function markBought(c,id){
 try{
  const next=structuredClone(c.getState());
  P.markBought(next,id,c.items.find(item=>item.id===id));
  if(!await c.save(next))throw Error('暂未保存，请重试。');
  c.refresh();
  c.toast('已移到「已买待入库」。');
 }catch(error){c.toast(error.message);}
}
async function cancelBought(c,id){
 try{
  const next=structuredClone(c.getState());
  P.cancelReceipt(next,id);
  if(!await c.save(next))throw Error('暂未保存，请重试。');
  c.refresh();
  c.toast('已退回待购。');
 }catch(error){c.toast(error.message);}
}
function commitReceipt(c,input){
 const level=Number(input.value),id=input.dataset.pantryReceipt;
 if(!Number.isFinite(level)||level<=0||level>100||input.dataset.saving)return;
 input.dataset.saving='true';
 pendingCount=pendingCount.then(async()=>{
  try{
   const next=structuredClone(c.getState()),row=next.pantry?.receipts?.[id];
   const item=c.items.find(candidate=>candidate.id===row?.itemId);
   const scale=item?Math.min(Math.max(P.get(next,item).target,P.get(next,item).pack),1000000):1;
   P.receive(next,id,item,Math.max(0.01,P.round(level*scale/100)),item?.unit||'件');
   if(!await c.save(next))throw Error('暂未入库，请重试。');
   if(window.BulkGlass)window.BulkGlass.refreshAfterRelease(input,c.refresh);
   else c.refresh();
   c.toast(item?'已入库，库存已更新。':'已记录这次采购。');
  }catch(error){delete input.dataset.saving;c.refresh();c.toast(error.message);}
 });
 return pendingCount;
}
function shoppingList(c,rows,known,unknownRegular){
 const {btn,esc}=c;
 const needs=rows.filter(r=>r.need);
 const pantry=c.getState().pantry;
 const waiting=new Set(Object.values(pantry?.receipts||{}).filter(row=>row.receivedAt==null).map(row=>row.shoppingId));
 const custom=Object.entries(pantry?.shopping||{}).filter(([id])=>!waiting.has(id));
 const count=needs.length+custom.length;
 const remove=(id,name)=>btn('移除','pantry-shopping-remove',id,'shopping-secondary',`aria-label="移除 ${esc(name)}"`);
 return `<section class="pantry-overview">
  <div class="pantry-overview-heading"><h2>待购清单 <small>${count} 项</small></h2>${btn('＋ 自订商品','pantry-shopping-open','','shopping-check','aria-haspopup="dialog"')}</div>
  ${count?`<ul class="pantry-shopping-list">
   ${needs.map(r=>`<li class="shopping-row"><div><strong>${esc(r.name)}</strong><small>${r.queued?'手动加入':'常备待补'}</small></div><div class="shopping-actions">${remove(r.id,r.name)}${btn('买到了','pantry-purchase',r.id,'shopping-check',`aria-label="确认买到 ${esc(r.name)}"`)}</div></li>`).join('')}
   ${custom.map(([id,r])=>`<li class="shopping-row"><div><strong>${esc(r.name)}</strong><small>自订商品</small></div><div class="shopping-actions">${btn('编辑','pantry-shopping-open',id,'shopping-secondary',`aria-label="编辑 ${esc(r.name)}" aria-haspopup="dialog"`)}${remove(id,r.name)}${btn('买到了','pantry-shopping-bought',id,'shopping-check',`aria-label="确认买到 ${esc(r.name)}"`)}</div></li>`).join('')}
  </ul>`:`<div class="pantry-first-step">${icon({icon:'jar'})}<div><strong>待购清单是空的</strong><br><span>${known===0?'先盘点常备食材，或直接添加想买的商品。':'可以从下方加入食材，或添加自订商品。'}</span></div></div>`}
  <div class="pantry-overview-bottom"><span>已盘点 ${known} / ${rows.length} 项</span><span>${unknownRegular?'未盘点不算缺货':'确认入库后可撤销'}</span></div>
 </section>`;
}
function render(c){ctx=c;const rows=P.all(c.getState(),c.items),known=rows.filter(r=>!r.unknown).length,optional=rows.filter(r=>r.suggest),unknownRegular=rows.some(r=>r.regular&&r.unknown),show=rows.filter(r=>(filter==='all'||filter==='regular'&&r.regular||filter==='unknown'&&r.unknown||r.group===filter)&&r.name.toLowerCase().includes(query.toLowerCase())),history=Object.values(c.getState().pantry?.history||{}).filter(h=>h.type!=='undo'&&!h.undone&&c.items.some(i=>i.id===h.itemId)).sort((a,b)=>b.when-a.when).slice(0,5),{btn,esc}=c;
const receipts=Object.values(c.getState().pantry?.receipts||{}),waiting=receipts.filter(row=>row.receivedAt==null).length;
const head=c.header('食物与采购','拖动食材滑杆，松手保存剩余量。',`<a class="btn secondary" href="#nutrition">今日饮食</a>${btn('每日补充剂','supplement-open','','secondary')}`);
const tabs=`<div class="tabs pantry-section-tabs" role="group" aria-label="采购页面">${[['stock','库存与待购'],['receipts',waiting?'已买待入库 · '+waiting:'已买待入库']].map(([id,label])=>btn(label,'pantry-section',id,'tab '+(section===id?'active':''),`aria-pressed="${section===id}"`)).join('')}</div>`;
if(section==='receipts')return head+tabs+receiptList(c,receipts);
return head+tabs+shoppingList(c,rows,known,unknownRegular)+`${history[0]?.type==='purchase'&&P.get(c.getState(),find(history[0].itemId)||{id:history[0].itemId}).revision===history[0].after.revision?`<div class="pantry-receipt" role="status"><span><strong>${esc(find(history[0].itemId)?.name||'食物')}已入库</strong><small>确认错了？可直接撤销这次补货。</small></span>${btn('撤销入库','pantry-undo',history[0].id,'secondary')}</div>`:''}<div class="pantry-browse"><label class="pantry-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input id="pantry-search" type="search" value="${esc(query)}" placeholder="找食材或食物" aria-label="搜索库存"></label><div class="pantry-filters" role="group" aria-label="库存筛选">${[['all','全部'],['regular','常备'],['unknown','未盘点']].map(([key,name])=>btn(name,'pantry-filter',key,filter===key?'active':'',`aria-pressed="${filter===key}"`)).join('')}<label class="pantry-category"><select data-pantry-category data-focus-key="pantry-category" aria-label="食材分类"><option value="all">全部分类</option>${Object.entries(groups).map(([key,name])=>`<option value="${key}" ${filter===key?'selected':''}>${name}</option>`).join('')}</select></label></div></div><div data-search-results="pantry">${Object.entries(groups).map(([group,title])=>{const list=show.filter(r=>r.group===group);return list.length?`<section class="pantry-group"><div class="pantry-group-title"><h2>${title}</h2><small>${list.length} 项</small></div><div class="pantry-grid">${list.map(row).join('')}</div></section>`:'';}).join('')||'<p class="empty">没有匹配的食物，换个关键词试试。</p>'}${optional.length?`<details class="panel pantry-optional"><summary>按需补充 · ${optional.length} 项</summary><p class="small">这些可选食物用完了。想吃再加入待购，不计入常备提醒。</p>${optional.map(r=>`<div class="shopping-row"><span>${esc(r.name)}</span>${btn('加入待购','pantry-queue',r.id,'text')}</div>`).join('')}</details>`:''}${history.length?`<details class="panel pantry-history"><summary>最近操作 · 可撤销</summary>${history.map(h=>{const item=find(h.itemId)||{id:h.itemId,unit:'',threshold:0,target:1,pack:1},can=P.get(c.getState(),item).revision===h.after.revision;return `<div class="shopping-row"><div><strong>${esc(item?.name||h.itemId)}</strong><small>${({count:'盘点',use:'登记用量',purchase:'补货入库',queue:'调整待购',settings:'调整提醒'})[h.type]}</small></div>${btn('撤销','pantry-undo',h.id,'text',can?'':'disabled')}</div>`;}).join('')}</details>`:''}<p class="small pantry-footnote">库存根据滑杆保存。</p></div>`;
}
function openReminder(id){
 const item=find(id);
 if(!item)return;
 const row=P.get(ctx.getState(),item),{esc,btn}=ctx;
 ctx.content.innerHTML=`<h2 id="dialog-title">${esc(item.name)}补货提醒</h2>
  <p>常备食材快用完时会自动加入待购。</p>
  ${btn(row.regular?'关闭提醒':'开启提醒','pantry-reminder',id,'primary')}`;
 ctx.dialog.showModal();
}
function focusShoppingAdd(){
 document.querySelector('.pantry-overview [data-action="pantry-shopping-open"]')?.focus({preventScroll:true});
}
function openShopping(c,id){
 const item=id?c.getState().pantry?.shopping?.[id]:null;
 if(id&&!item)return c.toast('这项商品已移除。');
 const {btn,esc}=c;
 c.content.innerHTML=`<form class="shopping-form" novalidate>
  <h2 id="dialog-title">${id?'编辑待购商品':'添加自订商品'}</h2>
  <label class="field">商品名称<input id="shopping-name" name="item-name" required maxlength="80" value="${esc(item?.name||'')}"></label>
  <p class="field-error" role="alert"></p>
  <div class="stock-sheet-actions">${btn('取消','pantry-shopping-cancel','','secondary')}<button class="btn primary" type="submit">${id?'保存修改':'加入待购清单'}</button></div>
 </form>`;
 const form=c.content.querySelector('.shopping-form');
 form.addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=form.querySelector('[type=submit]');
  if(submit.disabled)return;
  const name=form.elements.namedItem('item-name');
  if(!name.value.trim()){
   window.BulkUI.error(name,'请输入商品名称。');
   name.focus();
   return;
  }
  submit.disabled=true;
  try{
   const next=structuredClone(c.getState());
   const savedId=P.saveShoppingItem(next,id,name.value,item?.quantity||'');
   if(!await c.save(next))throw Error('暂未保存，请重试。');
   const isCurrent=c.dialog.open&&form.isConnected;
   if(isCurrent)c.dialog.close();
   c.refresh();
   if(isCurrent){
    const edit=document.querySelector(`[data-action="pantry-shopping-open"][data-param="${savedId}"]`);
    if(edit&&id)edit.focus({preventScroll:true});else focusShoppingAdd();
   }
   c.toast(id?'已保存修改。':'已加入待购清单。');
  }catch(error){
   form.querySelector('p[role="alert"]').textContent=error.message;
  }finally{submit.disabled=false;}
 });
 c.dialog.showModal();
 form.elements.namedItem('item-name').focus();
}
let changingShopping=false;
async function removeShopping(c,id,bought){
 if(changingShopping)return;
 changingShopping=true;
 const focused=document.activeElement;
 try{
  const next=structuredClone(c.getState()),item=c.items.find(i=>i.id===id);
  if(item)P.queue(next,item,false);
  else P.removeShoppingItem(next,id);
  if(!await c.save(next))throw Error('暂未保存，请重试。');
  const restoreFocus=focused===document.activeElement;
  c.refresh();
  if(restoreFocus)focusShoppingAdd();
  c.toast(bought?'已标记为买到。':'已移出待购清单。');
 }catch(error){c.toast(error.message);}
 finally{changingShopping=false;}
}
async function handle(c,a,p){ctx=c;
if(a==='pantry-shopping-open')return openShopping(c,p);
if(a==='pantry-shopping-cancel')return c.dialog.close();
if(a==='pantry-shopping-remove')return removeShopping(c,p,false);
if(a==='pantry-shopping-bought'||a==='pantry-purchase')return markBought(c,p);
if(a==='pantry-receipt-cancel')return cancelBought(c,p);
if(a==='pantry-section'){section=p;c.refresh();document.querySelector('#main')?.scrollTo(0,0);return;}
if(a==='pantry-filter'){filter=p;c.refresh();return;}
if(a==='pantry-open')return openReminder(p);
let tx;
try{
if(a==='pantry-reminder'){
 const next=structuredClone(c.getState()),item=find(p);
 if(!item)return;
 P.configure(next,item,{regular:!P.get(next,item).regular});
 if(!await c.save(next))throw Error('提醒暂未保存，请重试。');
 c.dialog.close();c.refresh();return;
}
if(a==='pantry-queue'){const item=find(p);tx=P.queue(c.getState(),item,true);if(await c.save()){c.refresh();c.toast('已加入待购，买不买由你决定。');}return;}if(a==='pantry-undo'){P.undo(c.getState(),p);if(await c.save()){c.refresh();c.toast('已撤销，库存与待购提醒已恢复。');}return;}}
catch(e){c.toast(e.message);}}
function search(e,c){
 if(e.target.id!=='pantry-search')return false;
 query=e.target.value;
 if(!window.BulkUI.replaceResults('pantry',render(c)))c.refresh();
 return true;
}
window.BulkPantryView={render,handle,search,icon,commitInline,commitReceipt};
})();
