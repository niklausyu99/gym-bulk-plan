(()=>{'use strict';
const P=window.BulkPantry,groups={blend:'Blend 食材',meals:'正餐与配菜',staples:'主食',fruit:'水果与干果',dairy:'奶豆与芝士',snacks:'零食与干果',convenience:'方便食品'};let filter='all',query='',draft=null,ctx=null,section='stock';
const icon=item=>window.BulkFoodIcons.html(item.id||'pantry-jar'),n=x=>Number(x).toLocaleString('zh-CN',{maximumFractionDigits:2}),find=id=>ctx.items.find(i=>i.id===id);
function stateLabel(row){return row.unknown?'尚未盘点':row.low?row.amount===0?'用完了':'快用完':row.regular?'常备':'按需';}
const stockQuantity=(amount,unit)=>amount===null?'—':n(amount)+' '+unit;
function row(r){
 const {esc,btn}=ctx;
 const step=r.step;
 const min=r.unknown?-step:0;
 const max=Math.min(r.id==='chicken-box'?10000:1000000,Math.ceil(Math.max(r.target,r.pack,r.amount??0,step*8)/step)*step);
 const value=r.amount??min;
 const progress=(value-min)/(max-min)*100;
 return `<article class="pantry-item ${r.low?'is-low':''} ${r.unknown?'is-unknown':''}" data-pantry-item="${r.id}">
  <div class="pantry-item-main"><div class="pantry-icon">${icon(r)}</div>
   <div><h3>${esc(r.name)}</h3><span class="stock-state">${stateLabel(r)}${r.updated?' · '+new Date(r.updated).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'}):''}</span></div>
   ${btn(`<b data-inline-stock-value>${esc(stockQuantity(r.amount,r.unit))}</b>`,'pantry-open',r.id,'stock-amount',`aria-label="精确调整${esc(r.name)}库存"`)}
  </div>
  <input class="glass-range pantry-inline-range" type="range" min="${min}" max="${max}" step="${step}" value="${value}"
    style="--range-fill:${progress}%" data-pantry-inline="${r.id}" data-stock-revision="${esc(r.revision)}" data-stock-unit="${esc(r.unit)}"
    data-focus-key="pantry-inline-${r.id}" aria-label="${esc(r.name)}剩余量" aria-valuetext="${r.unknown?'尚未盘点':esc(stockQuantity(r.amount,r.unit))}">
  <div class="pantry-item-footer"><span>${r.regular?'常备 · 低于'+n(r.threshold)+esc(r.unit)+'提醒':'可选 · 用完不自动加入待购'}</span>
   ${r.pending?'<small>已买待入库</small>':btn(r.need?'买到了':'＋ 待购',r.need?'pantry-purchase':'pantry-queue',r.id,'text',`aria-label="${r.need?'确认买到':'加入待购'}${esc(r.name)}"`)}</div>
 </article>`;
}

function previewInline(input){
 const value=Number(input.value);
 const amount=value<0?null:value;
 const label=stockQuantity(amount,input.dataset.stockUnit);
 const output=input.closest('.pantry-item')?.querySelector('[data-inline-stock-value]');
 if(output)output.textContent=label;
 input.setAttribute('aria-valuetext',amount===null?'尚未盘点':label);
}

let pendingCount=Promise.resolve();
function commitInline(c,input){
 const id=input.dataset.pantryInline,revision=input.dataset.stockRevision,value=Number(input.value);
 if(!Number.isFinite(value)||value<0)return;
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
   c.refresh();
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
  ${pending.length?'<p class="small">填完数量和单位，离开这一行就会自动入库。</p>':''}
  ${pending.length?pending.map(row=>{
   const item=row.itemId&&c.items.find(i=>i.id===row.itemId);
   const stock=item?P.get(c.getState(),item):null;
   const units=P.receiptUnits(item?{...item,pack:stock.pack}:null);
   return `<form class="receipt-form" data-receipt-form="${row.id}" novalidate><h3>${esc(row.name)}</h3>
    ${stock?.amount===null?'<p class="small">尚未盘点，首次入库从 0 计。</p>':row.hint?`<p class="small">待购备注：${esc(row.hint)}</p>`:''}
    <div class="receipt-fields">
     <label class="field">买到的数量<input type="number" name="quantity" min="0.01" max="1000000" step="any" inputmode="decimal" placeholder="数量" aria-label="${esc(row.name)}买到的数量"></label>
     <label class="field">单位<select name="unit" aria-label="${esc(row.name)}单位">${units.map(([unit])=>`<option value="${esc(unit)}">${esc(unit)}</option>`).join('')}</select></label>
    </div>
    <p class="field-error" role="alert" data-receipt-error></p>
    ${btn('退回待购','pantry-receipt-cancel',row.id,'text')}
   </form>`;
  }).join(''):'<p class="small">没有待填写数量的商品。</p>'}
  ${complete.length?`<h3 class="section">已录入</h3><ul class="number-list">${complete.slice(0,15).map(row=>`<li><span class="row-name"><b>${esc(row.name)}</b></span><span class="row-value">${n(row.quantity)} ${esc(row.unit)}</span></li>`).join('')}</ul>`:''}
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
function receiveForm(c,form){
 if(form.dataset.saving)return;
 const raw=form.elements.namedItem('quantity').value;
 if(raw==='')return;
 const quantity=Number(raw),unit=form.elements.namedItem('unit').value,id=form.dataset.receiptForm;
 const errorBox=form.querySelector('[data-receipt-error]');
 form.dataset.saving='true';
 pendingCount=pendingCount.then(async()=>{
  try{
   const next=structuredClone(c.getState()),row=next.pantry?.receipts?.[id];
   const item=c.items.find(candidate=>candidate.id===row?.itemId);
   P.receive(next,id,item,quantity,unit);
   if(!await c.save(next))throw Error('暂未入库，请重试。');
   c.refresh();
   c.toast(item?'已入库，库存已更新。':'已记录购买数量。');
  }catch(error){errorBox.textContent=error.message;}
  finally{delete form.dataset.saving;}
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
   ${needs.map(r=>`<li class="shopping-row"><div><strong>${esc(r.name)}</strong><small>${r.queued?'手动加入':'常备待补'} · ${r.amount===null?'未盘点':n(r.amount)+esc(r.unit)+' 剩余'}</small></div><div class="shopping-actions">${remove(r.id,r.name)}${btn('买到了','pantry-purchase',r.id,'shopping-check',`aria-label="确认买到 ${esc(r.name)}"`)}</div></li>`).join('')}
   ${custom.map(([id,r])=>`<li class="shopping-row"><div><strong>${esc(r.name)}</strong><small>${r.quantity?esc(r.quantity):'自订商品'}</small></div><div class="shopping-actions">${btn('编辑','pantry-shopping-open',id,'shopping-secondary',`aria-label="编辑 ${esc(r.name)}" aria-haspopup="dialog"`)}${remove(id,r.name)}${btn('买到了','pantry-shopping-bought',id,'shopping-check',`aria-label="确认买到 ${esc(r.name)}"`)}</div></li>`).join('')}
  </ul>`:`<div class="pantry-first-step">${icon({icon:'jar'})}<div><strong>待购清单是空的</strong><br><span>${known===0?'先盘点常备食材，或直接添加想买的商品。':'可以从下方加入食材，或添加自订商品。'}</span></div></div>`}
  <div class="pantry-overview-bottom"><span>已盘点 ${known} / ${rows.length} 项</span><span>${unknownRegular?'未盘点不算缺货':'确认入库后可撤销'}</span></div>
 </section>`;
}
function render(c){ctx=c;const rows=P.all(c.getState(),c.items),known=rows.filter(r=>!r.unknown).length,optional=rows.filter(r=>r.suggest),unknownRegular=rows.some(r=>r.regular&&r.unknown),show=rows.filter(r=>(filter==='all'||filter==='regular'&&r.regular||filter==='unknown'&&r.unknown||r.group===filter)&&r.name.toLowerCase().includes(query.toLowerCase())),history=Object.values(c.getState().pantry?.history||{}).filter(h=>h.type!=='undo'&&!h.undone&&c.items.some(i=>i.id===h.itemId)).sort((a,b)=>b.when-a.when).slice(0,5),{btn,esc}=c;
const receipts=Object.values(c.getState().pantry?.receipts||{}),waiting=receipts.filter(row=>row.receivedAt==null).length;
const head=c.header('食物与采购','拖动食材滑杆，松手保存剩余量。',`<a class="btn secondary" href="#nutrition">今日饮食</a>${btn('每日补充剂','supplement-open','','secondary')}`);
const tabs=`<div class="tabs pantry-section-tabs" role="group" aria-label="采购页面">${[['stock','库存与待购'],['receipts',waiting?'已买待入库 · '+waiting:'已买待入库']].map(([id,label])=>btn(label,'pantry-section',id,'tab '+(section===id?'active':''),`aria-pressed="${section===id}"`)).join('')}</div>`;
if(section==='receipts')return head+tabs+receiptList(c,receipts);
return head+tabs+shoppingList(c,rows,known,unknownRegular)+`${history[0]?.type==='purchase'&&P.get(c.getState(),find(history[0].itemId)||{id:history[0].itemId}).revision===history[0].after.revision?`<div class="pantry-receipt" role="status"><span><strong>${esc(find(history[0].itemId)?.name||'食物')}已入库</strong><small>确认错了？可直接撤销这次补货。</small></span>${btn('撤销入库','pantry-undo',history[0].id,'secondary')}</div>`:''}<div class="pantry-browse"><label class="pantry-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg><input id="pantry-search" value="${esc(query)}" placeholder="找食材或食物" aria-label="搜索库存"></label><div class="pantry-filters" data-scroll-key="pantry-filters" role="group" aria-label="库存分类">${[['all','全部'],['regular','常备'],['unknown','未盘点'],...Object.entries(groups)].map(([key,name])=>btn(name,'pantry-filter',key,filter===key?'active':'',`aria-pressed="${filter===key}"`)).join('')}</div></div>${Object.entries(groups).map(([group,title])=>{const list=show.filter(r=>r.group===group);return list.length?`<section class="pantry-group"><div class="pantry-group-title"><h2>${title}</h2><small>${list.length} 项</small></div><div class="pantry-grid">${list.map(row).join('')}</div></section>`:'';}).join('')||'<p class="empty">没有匹配的食物，换个关键词试试。</p>'}${optional.length?`<details class="panel pantry-optional"><summary>按需补充 · ${optional.length} 项</summary><p class="small">这些可选食物用完了。想吃再加入待购，不计入常备提醒。</p>${optional.map(r=>`<div class="shopping-row"><span>${esc(r.name)}</span>${btn('加入待购','pantry-queue',r.id,'text')}</div>`).join('')}</details>`:''}${history.length?`<details class="panel pantry-history"><summary>最近操作 · 可撤销</summary>${history.map(h=>{const item=find(h.itemId)||{id:h.itemId,unit:'',threshold:0,target:1,pack:1},can=P.get(c.getState(),item).revision===h.after.revision;return `<div class="shopping-row"><div><strong>${esc(item?.name||h.itemId)}</strong><small>${({count:'盘点',use:'登记用量',purchase:'补货入库',queue:'调整待购',settings:'调整提醒'})[h.type]} · ${h.before.amount===null?'未盘点':n(h.before.amount)} → ${h.after.amount===null?'未盘点':n(h.after.amount)} ${esc(item.unit)}</small></div>${btn('撤销','pantry-undo',h.id,'text',can?'':'disabled')}</div>`;}).join('')}</details>`:''}<p class="small pantry-footnote">库存按你的盘点保存，不会因计划或“已吃”自动扣减。</p>`;
}
function open(id,mode='count'){const item=find(id);if(!item)return;const r=P.get(ctx.getState(),item);draft={id,mode,amount:mode==='purchase'?r.pack:r.amount??null,baseline:r.amount,threshold:r.threshold,target:r.target,pack:r.pack,regular:r.regular,baseRevision:r.revision};draw();ctx.dialog.showModal();}
function draw(){const focused=window.BulkUI.captureFocus(ctx.content);const {esc,btn}=ctx,item=find(draft.id),r=P.get(ctx.getState(),item),max=Math.min(1000000,Math.max(r.target*2,(r.amount||0)*1.5,draft.amount||0,item.step*10)),title=draft.mode==='purchase'?'确认补货':draft.mode==='use'?'这次用了多少':'还剩多少';ctx.content.innerHTML=`<header class="dialog-header"><span class="eyebrow">${esc(item.name)}</span><h2 id="dialog-title">${title}</h2></header><div class="stock-sheet" data-stock-sheet><div class="stock-mode" role="group" aria-label="库存记录方式">${[['count','记剩余'],['use','记用量'],['purchase','买到了']].map(([mode,label])=>btn(label,'pantry-mode',mode,draft.mode===mode?'active':'',`aria-pressed="${draft.mode===mode}" ${mode==='use'&&r.amount===null?'disabled':''}`)).join('')}</div>${draft.mode==='purchase'?`<p class="stock-purchase-note">填写这次实际买到的数量，确认后加入库存。</p>${r.amount===null?`<label class="field stock-baseline">原来还剩多少 ${esc(item.unit)}<input type="number" inputmode="decimal" data-pantry-field="baseline" min="0" max="1000000" value="${draft.baseline??''}" placeholder="没有库存填0"></label>`:''}`:''}<div class="stock-quantity-stage"><div class="stock-vessel" aria-hidden="true"><div class="stock-vessel-fill"></div>${icon(item)}</div><div><span>${draft.mode==='purchase'?'本次买到':draft.mode==='use'?'本次用掉':'当前剩余'}</span><div class="stock-quantity"><input aria-label="${title}，单位${esc(item.unit)}" type="number" inputmode="decimal" data-pantry-field="amount" min="0" max="1000000" step="any" value="${draft.amount??''}" placeholder="—"><b>${esc(item.unit)}</b></div><p class="stock-preview" role="status"></p></div></div><div class="stock-ruler"><input type="range" class="glass-range" data-pantry-range min="0" max="${max}" step="${item.step}" value="${draft.amount??0}" aria-label="拖动调整${esc(item.name)}数量"><div><span>0</span><span>${n(max/2)}</span><span>${n(max)} ${esc(item.unit)}</span></div></div><div class="stock-stepper">${btn('−','pantry-step',-item.step,'secondary',`aria-label="减少${item.step}${esc(item.unit)}"`)}<span>每格 ${item.step} ${esc(item.unit)}</span>${btn('＋','pantry-step',item.step,'secondary',`aria-label="增加${item.step}${esc(item.unit)}"`)}</div><div class="stock-presets" role="group" aria-label="快速数量">${(draft.mode==='purchase'?[[r.pack,'1份补货'],[r.pack*2,'2份补货'],[r.pack*3,'3份补货']]:[[0,'用完了'],[r.threshold,'快用完'],[r.target/2,'大约一半'],[r.target,'充足']]).map(([qty,label])=>btn(label,'pantry-amount',qty,'secondary')).join('')}</div><details class="stock-settings"><summary>补货习惯与包装</summary><label class="stock-regular"><span><strong>作为常备食材</strong><small>剩余不足时自动提醒；关闭后按需购买。</small></span><input type="checkbox" role="switch" data-pantry-field="regular" ${draft.regular?'checked':''}></label><div class="form-grid">${[['threshold','低于多少提醒'],['target','希望备到多少'],['pack','一份补货的数量']].map(([key,label])=>`<label class="field">${label} ${esc(item.unit)}<input type="number" inputmode="decimal" min="${key==='threshold'?0:1}" max="1000000" data-pantry-field="${key}" value="${draft[key]}"></label>`).join('')}</div></details>${item.note?`<p class="small">${esc(item.note)}</p>`:''}<p class="stock-error" role="alert"></p><div class="stock-sheet-actions">${btn('取消','pantry-cancel','','secondary')}${btn(draft.mode==='purchase'?'确认入库':draft.mode==='use'?'保存用量':'保存盘点','pantry-save','','primary')}</div></div>`;preview();window.BulkUI.restoreFocus(focused,ctx.content);}
function preview(){if(!draft)return;const r=P.get(ctx.getState(),find(draft.id)),amount=Number(draft.amount),ratio=Math.min(1,Math.max(0,(draft.mode==='count'?amount:draft.mode==='use'?(r.amount||0)-amount:(draft.baseline??0)+amount)/Math.max(1,draft.target)));const fill=ctx.content.querySelector('.stock-vessel-fill');if(fill)fill.style.transform=`scaleY(${ratio})`;const value=ctx.content.querySelector('[data-pantry-field=amount]');if(value&&value!==document.activeElement)value.value=draft.amount??'';const range=ctx.content.querySelector('[data-pantry-range]');if(range){range.value=amount;window.BulkUI.paintRange(range);}const p=ctx.content.querySelector('.stock-preview');if(p)p.textContent=draft.mode==='count'&&draft.amount===null?'拖动标尺或选下方数量':draft.mode==='count'?`目标 ${n(draft.target)} ${find(draft.id).unit}`:draft.mode==='use'?`保存后剩余 ${n(Math.max(0,(r.amount||0)-amount))} ${find(draft.id).unit}`:draft.baseline===null?'先确认原有剩余量':`入库后共 ${n(draft.baseline+amount)} ${find(draft.id).unit}`;}
function input(e){if(!draft)return false;const key=e.target.dataset.pantryField,range=e.target.hasAttribute?.('data-pantry-range');if(!key&&!range)return false;const error=ctx.content.querySelector('.stock-error');if(error)error.textContent='';if(key==='regular')draft.regular=e.target.checked;else draft[range?'amount':key]=e.target.value===''?null:Number(e.target.value);preview();return true;}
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
  <label class="field">数量（选填）<input name="quantity" maxlength="40" placeholder="例如 2 包" value="${esc(item?.quantity||'')}"></label>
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
   const savedId=P.saveShoppingItem(next,id,name.value,form.elements.namedItem('quantity').value);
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
if(a==='pantry-filter'){filter=p;c.refresh();return;}if(a==='pantry-open')return open(p);if(a==='pantry-mode'){const r=P.get(c.getState(),find(draft.id));draft.mode=p;draft.amount=p==='purchase'?draft.pack:p==='use'?find(draft.id).step:r.amount??null;draw();return;}if(a==='pantry-step'||a==='pantry-amount'){const error=c.content.querySelector('.stock-error');if(error)error.textContent='';draft.amount=a==='pantry-step'?Math.min(1000000,Math.max(0,Number(draft.amount)+Number(p))):Number(p);preview();return;}if(a==='pantry-cancel'){draft=null;c.dialog.close();return;}let tx;
try{if(a==='pantry-save'){if(draft.saving)return;draft.saving=true;if(!draft.pendingTx){const item=find(draft.id),s=c.getState(),current=P.get(s,item);if(current.revision!==draft.baseRevision)throw Error('这项库存已有新记录，请重新打开核对。');if(draft.threshold===null||draft.target===null||draft.pack===null||draft.threshold>=draft.target)throw Error('提醒量应低于备货目标，包装数量应大于0。');if(draft.amount===null)throw Error('请填写数量，没剩下可填0。');const options={previousAmount:draft.baseline};let after;if(draft.mode==='purchase'){const baseline=current.amount??draft.baseline;if(baseline===null||baseline<0)throw Error('请确认原有剩余量，没有库存可填0。');after=baseline+draft.amount;if(draft.amount<=0)throw Error('补货量应大于0。');}else if(draft.mode==='use'){if(draft.amount<=0||draft.amount>current.amount)throw Error('用量应大于0，且不能超过已记库存。');after=current.amount-draft.amount;}else after=draft.amount;
// A single transaction keeps settings, quantity and undo atomic.
const patch={amount:P.round(after),threshold:draft.threshold,target:draft.target,pack:draft.pack,regular:draft.regular,queued:draft.mode==='purchase'?false:current.queued};tx=P.configure(s,item,patch,{...options,type:draft.mode});const h=s.pantry.history[tx];h.type=draft.mode==='purchase'?'purchase':draft.mode==='use'?'use':'count';draft.pendingTx=tx;}if(!await c.save())throw Error('暂未保存成功，请先处理本机保存提示。');draft=null;c.dialog.close();c.refresh();c.toast('已保存。可在最近操作中撤销。');return;}
if(a==='pantry-queue'){const item=find(p);tx=P.queue(c.getState(),item,true);if(await c.save()){c.refresh();c.toast('已加入待购，买不买由你决定。');}return;}if(a==='pantry-undo'){P.undo(c.getState(),p);if(await c.save()){c.refresh();c.toast('已撤销，库存与待购提醒已恢复。');}return;}}
catch(e){if(draft)draft.saving=false;const el=c.content.querySelector('.stock-error');if(c.dialog.open&&el)el.textContent=e.message;else c.toast(e.message);}}
function search(e,c){if(e.target.id!=='pantry-search')return false;query=e.target.value;const pos=e.target.selectionStart;c.refresh();const input=document.querySelector('#pantry-search');input?.focus({preventScroll:true});input?.setSelectionRange(pos,pos);return true;}
window.BulkPantryView={render,handle,input,search,icon,previewInline,commitInline,receiveForm};
})();
