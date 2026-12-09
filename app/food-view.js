(()=>{'use strict';const F=window.BulkFoods,UI=window.BulkUI;let filter='all',scope='usual',query='',draft=null,ctx=null;const groups={carbs:'主食与碳水',dairy:'奶豆与酸奶',energy:'补热量',fruit:'水果与干果',snacks:'热饮与零食',convenience:'方便食品'},num=n=>Number(n).toLocaleString('zh-CN',{maximumFractionDigits:1}),round=(n,step=5)=>Math.round(n/step)*step;
const servingPresets=[[.5,'半份'],[1,'1 份'],[2,'2 份']];
const nutritionKeys=['k','p','c','f','fi'];
const validServings=n=>window.BulkCore.finite(n,0.01,100);
const matches=text=>{const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean),hay=String(text||'').toLowerCase();return words.every(w=>hay.includes(w));};
const searchField=(esc,placeholder,label)=>`<label class="food-search"><span>找食物</span><input id="food-library-search" type="search" value="${esc(query)}" placeholder="${placeholder}" aria-label="${label}"></label>`;
function newestFoods(foods){
 const entries=Object.entries(foods||{}),isLegacy=([id])=>id.startsWith('legacy-');
 const custom=entries.filter(entry=>!isLegacy(entry)).reverse();
 custom.sort(([,a],[,b])=>(b.createdAt??0)-(a.createdAt??0));
 return [...custom,...entries.filter(isLegacy)];
}
function choices(c){
 ctx=c;
 const {btn}=c,saved=newestFoods(c.getState().customFoods);
 const usual=F.foods.filter(f=>f.library!=='more').length;
 const scopes=[['usual','常吃',usual],['more','更多选择',F.foods.length-usual],['pairings','搭配灵感',F.pairings.length],['custom','我的食物',saved.length]];
 return `<div class="food-library">
  <div class="food-library-heading"><div><h2>按缺口补一点</h2><p>选想吃的，份量按实际调整。</p></div><a class="btn text" href="#pantry">食物与采购 →</a></div>
  <div class="food-scope" data-mode-track="food-scope" role="group" aria-label="食物与搭配">${scopes.map(([id,label,count])=>{
   const selected=scope===id;
   const marker=selected?'<span class="mode-lens-marker" data-glass-highlight aria-hidden="true"></span>':'';
   return btn(marker+`<span>${label}</span><small>${count}</small>`,'food-scope',id,'',`data-glass-option aria-pressed="${selected}"`);
  }).join('')}</div>
  <div class="food-scope-content"><div>${scopeContent(c,saved)}</div></div>
 </div>`;
}
function scopeContent(c,saved){
 if(scope==='custom')return customList(c,saved);
 if(scope==='pairings')return window.BulkPairingView.render(c);
 const {esc,btn}=c;
 const pool=F.foods.filter(f=>scope==='more'?f.library==='more':f.library!=='more');
 const list=pool.filter(f=>(filter==='all'||f.group===filter)&&matches([f.name,...(f.aliases||[])].join(' ')));
 const found=query.trim()?saved.filter(([,f])=>matches(f.name)):[];
 return `${searchField(esc,'例如：面包、酸奶、苹果','搜索食物')}<div class="food-filter" data-scroll-key="food-filter" role="group" aria-label="加餐分类">${[['all','全部'],...Object.entries(groups)].map(([key,label])=>btn(label,'food-filter',key,filter===key?'active':'',`aria-pressed="${filter===key}"`)).join('')}</div><div data-search-results="foods">${found.length?`<div class="food-search-custom"><h3>我的食物</h3>${found.map(([id,f])=>customRow(c,id,f,false)).join('')}</div>`:''}<div class="food-choice-grid">${list.map(f=>{const q=F.config(f,c.getState().foodPreferences?.[f.id]),r=F.serving(f.id,q),stock=window.BulkPantry.status(c.getState(),c.items.find(i=>i.id===f.pantryId)||{id:f.pantryId,regular:false,threshold:0,target:1,pack:1});return `<article class="food-choice-wrap"><button class="food-choice" data-action="food-open" data-param="${f.id}"><span class="food-choice-art">${window.BulkFoodIcons.html(f.id,'food')}</span><span class="food-choice-top"><strong>${esc(f.name)}</strong><span aria-hidden="true">＋</span></span><span class="food-choice-portion">${esc(f.id.startsWith('milo')?r.name.split(' · ')[1]:q.amount+(q.weight?'g':f.unit)+(!q.weight&&f.gramsPerUnit?' · 约'+num(q.amount*q.unitGrams)+'g':''))}</span><span class="food-choice-macro">约${num(round(r.k,f.calorieStep))} kcal <small>蛋白 ${num(r.p)}g</small></span></button>${scope==='more'?btn(stock.need?'✓ 已在待购':'＋ 加入待购','pantry-queue',f.pantryId,'text food-wishlist',stock.need?'disabled':''):''}</article>`;}).join('')}</div>${!list.length&&!found.length?`<div class="food-no-results"><p>没找到这项食物，试试其他名称或分类。</p>${filter!=='all'?btn('看全部分类','food-filter','all','secondary'):''}${scope==='usual'?btn('在更多选择中找','food-scope','more','secondary'):''}</div>`:''}<p class="small">${scope==='more'?'按需选择，加入计划后才计算；加入待购也不会自动记成吃过。':'零食可以算进摄入；蔬果、正餐和足够蛋白照常安排。'}</p></div>`;
}
function customRow({esc,btn},id,f,manage=true){
 return `<div class="history-row custom-food-row">
  <div><strong>${esc(f.name)}</strong><small>每份 ${num(f.k)} kcal · 蛋白 ${num(f.p)} g</small></div>
  <div class="custom-food-actions">
   ${btn('添加','food-custom-add',id,'secondary',`aria-haspopup="dialog" aria-label="添加${esc(f.name)}"`)}
   ${manage?`${btn('编辑','food-custom-edit',id,'text',`aria-haspopup="dialog" aria-label="编辑${esc(f.name)}"`)}
   ${btn('删除','food-custom-remove',id,'text',`aria-label="删除${esc(f.name)}"`)}`:''}
  </div></div>`;
}
function customList(c,saved){
 const {esc,btn}=c,shown=saved.filter(([,f])=>matches(f.name));
 return `<div class="daily-group-head"><h3>我的食物</h3>${btn('＋ 新增食物','food-custom-new','','secondary','aria-haspopup="dialog"')}</div>
 ${saved.length?`${searchField(esc,'搜索我的食物','搜索我的食物')}<div data-search-results="foods">${shown.length?shown.map(([id,f])=>customRow(c,id,f)).join(''):`<div class="food-no-results"><p>没找到这项食物，试试其他名称，或新增一项。</p></div>`}</div>`:'<p class="small">把常吃的外食存成一份，下次可直接添加。</p>'}</div>`;
}
function openCustom(c,mode,id){
 const food=id&&c.getState().customFoods?.[id];
 if(id&&!food)return;
 draft={manual:true,mode,customId:id,original:food?JSON.stringify(food):undefined,date:c.date,values:food?{...food}:{name:'',k:null,p:0,c:0,f:0,fi:null},servings:food?.defaultServings??1};
 draw();
 c.dialog.showModal();
}
async function removeCustom(c,id){
 const food=c.getState().customFoods?.[id];
 if(!food||!await c.confirm('从「我的食物」删除「'+food.name+'」？之前的饮食记录会保留。'))return;
 const next=structuredClone(c.getState());
 if(JSON.stringify(next.customFoods?.[id])!==JSON.stringify(food))return c.toast('食物已有修改，请重新确认。');
 delete next.customFoods[id];
 if(await c.save(next)){c.refresh();c.toast('已删除这项食物。');}
 else c.toast('暂未删除，请重试。');
}

function search(e,c){
 if(e.target.id!=='food-library-search')return false;
 query=e.target.value;
 if(!window.BulkUI.replaceResults('foods',choices(c)))c.refresh();
 return true;
}

function changeScope(c,id){
 if(scope===id&&filter==='all')return;
 const track=document.querySelector('[data-mode-track="food-scope"]');
 const content=track?.nextElementSibling;
 const previous=content?.firstElementChild;
 const options=[...(track?.querySelectorAll('[data-glass-option]')||[])];
 const direction=Math.sign(options.findIndex(b=>b.dataset.param===id)-options.findIndex(b=>b.dataset.param===scope));
 scope=id;
 filter='all';
 if(!previous||!UI.selectMode(track,id)){c.refresh();return;}
 content.querySelector('[data-food-scope-exiting]')?.remove();
 const next=document.createElement('div');
 next.innerHTML=scopeContent(c,newestFoods(c.getState().customFoods));
 if(previous.contains(document.activeElement))options.find(b=>b.dataset.param===id)?.focus({preventScroll:true});
 if(direction&&previous.animate&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  // Keep the old panel visible during the handoff without keeping its controls live.
  previous.inert=true;
  previous.dataset.foodScopeExiting='';
  for(const field of previous.querySelectorAll('[id]'))field.removeAttribute('id');
  content.prepend(next);
  previous.animate([{opacity:1},{opacity:0,transform:`translateX(${-direction*10}px)`}],{
   duration:150,easing:'ease-out'
  }).onfinish=()=>{
   if(!previous.isConnected)return;
   previous.remove();
   window.dispatchEvent(new Event('bulkplan-render'));
  };
  next.animate([{opacity:0,transform:`translateX(${direction*14}px)`},{opacity:1,transform:'none'}],{
   duration:240,easing:'cubic-bezier(.19,.76,.24,1)'
  });
 }else previous.replaceWith(next);
 window.dispatchEvent(new Event('bulkplan-render'));
}

function open(c,id){ctx=c;const food=F.get(id);if(!food)return;draft={id,q:F.config(food,c.getState().foodPreferences?.[id]),date:c.date,submitted:false};draw();c.dialog.showModal();}
function edit(c,index){
 ctx=c;
 const entry=c.getPlan().addons[index];
 if(!entry)return c.toast('这份食物已不在清单中。');
 const q=F.configFromEntry(entry);
 draft={id:entry.foodId,q,index,original:JSON.stringify(entry),date:c.date,submitted:false,manual:!q};
 if(!q){
  draft.mode='record';
  draft.servings=entry.servings??1;
  draft.values={name:entry.name};
  for(const key of nutritionKeys){
   const value=key==='fi'&&entry.unknownFibre?null:entry[key];
   draft.values[key]=value==null?null:value/draft.servings;
  }
 }
 draw();
 c.dialog.showModal();
}
function manualDraw(){
 const {esc,btn}=ctx,{values:v,mode,servings}=draft,adding=mode==='add',catalog=mode==='new'||mode==='edit';
 const portionLabel=mode==='edit'?'默认份数':mode==='new'?'加入计划的份数':'本次份数';
 const title=adding?v.name:mode==='new'?'新增食物':catalog?'编辑我的食物':'编辑饮食记录';
 ctx.content.innerHTML=`<header class="dialog-header"><h2 id="dialog-title">${esc(title)}</h2>${(!catalog||mode==='new')&&draft.date!==ctx.today?`<p class="small">记录日期 ${esc(draft.date)}</p>`:''}</header>
 <div class="manual-portion">
   <label class="field">${portionLabel}<input data-food-manual="servings" type="number" min="0.01" max="100" step="any" inputmode="decimal" value="${servings??''}"></label>
   <div class="food-portion-presets" role="group" aria-label="快捷份数">${servingPresets.map(([amount,label])=>btn(label,'food-custom-quantity',amount,servings===amount?'active':'secondary',`aria-pressed="${servings===amount}"`)).join('')}</div>
 </div>
 <div class="form-grid">
 ${adding?'':`<label class="field" style="grid-column:1/-1">食物名称<input data-food-manual="name" maxlength="100" required value="${esc(v.name)}"></label>`}
 ${[['k','热量 kcal'],['p','蛋白 g'],['c','碳水 g'],['f','脂肪 g'],['fi','纤维 g，可不填']].map(([k,n])=>`<label class="field">${n}<input data-food-manual="${k}" type="number" min="0" ${k==='k'?'required':''} ${mode==='record'?'':`max="${k==='fi'?300:10000}"`} step="any" inputmode="decimal" value="${v[k]??''}"></label>`).join('')}
 </div>
 <p class="small">${mode==='edit'?'填写每份的营养值。下次添加时会预填默认份数。':catalog?'填写一份的营养值，供以后添加。':'营养值按一份填写，会乘以本次份数。'}</p>
 <output class="custom-food-preview" aria-live="polite"></output>
 <p class="food-error" role="alert"></p><div class="food-sheet-actions">
 ${btn('取消','food-cancel','','secondary')}
 ${adding?btn('加入计划','food-save','','secondary')+btn('已吃，直接记录','food-save-eaten','','primary'):mode==='new'?btn('保存食物','food-save','','secondary')+btn(draft.date===ctx.today?'保存并加入今天':'保存并加入当天','food-custom-save-plan','','primary'):btn(catalog?'保存食物':'保存修改','food-save','','primary')}
 </div>`;
 updateManualPreview();
}
function updateManualPreview(){
 const {servings,values,mode}=draft;
 const preview=ctx.content.querySelector('.custom-food-preview');
 if(!preview)return;
 for(const button of ctx.content.querySelectorAll('[data-action="food-custom-quantity"]')){
  const selected=Number(button.dataset.param)===servings;
  button.setAttribute('aria-pressed',String(selected));
  button.classList.toggle('active',selected);
  button.classList.toggle('secondary',!selected);
 }
 preview.textContent=validServings(servings)&&values.k>0
  ? `${mode==='edit'?'默认':'本次'} ${servings} 份 · ${num(values.k*servings)} kcal · 蛋白 ${num((values.p??0)*servings)} g`
  : '';
}
async function saveManual(c,ate,saveAndPlan=false){
 const current=draft;
 if(current.saving)return;
 const {mode,customId,index,date,original,servings}=current,adding=mode==='add',catalog=mode==='new'||mode==='edit';
 current.saving=true;
 try{
  UI.clearErrors(c.content);
  const v=current.values,entry={name:v.name.trim(),k:v.k,p:v.p??0,c:v.c??0,f:v.f??0,fi:v.fi??null};
  const editing=mode==='record',validFood=window.BulkCore.validCustomFood;
  if(!entry.name||!(entry.k>0)||(!editing&&!validFood(entry)))throw Error('请填写食物名称、正数热量和有效的营养数值。');
  const inserting=adding||saveAndPlan;
  const record={...entry};
  if((inserting||editing||mode==='edit')&&!validServings(servings)){
   const field=c.content.querySelector('[data-food-manual="servings"]');
   if(field)UI.error(field,'请输入 0.01–100 份。');
   field?.focus();
   throw Error('请输入 0.01–100 份。');
  }
  if(inserting||editing){
   const base=editing?JSON.parse(original):null,baseServings=base?.servings??1;
   for(const key of nutritionKeys){
    if(record[key]==null)continue;
    const total=base?.[key];
    record[key]=total!=null&&record[key]===total/baseServings
     ? total*(servings/baseServings)
     : record[key]*servings;
   }
   if(!validFood(record))throw Error('营养合计超出范围，请核对份数和营养数值。');
   record.servings=servings;
  }
  if((!catalog||saveAndPlan)&&date!==c.getDate())throw Error('日期已变化，请关闭后重新添加。');
  const plan=!catalog||saveAndPlan?c.getPlan():null,next=structuredClone(c.getState());
  let inserted;
  if(catalog){
   const prior=customId&&next.customFoods?.[customId];
   if(customId&&JSON.stringify(prior)!==original)throw Error('食物已有变化，请重新打开。');
   if(!customId)entry.createdAt=Date.now();
   else if(prior.createdAt!=null)entry.createdAt=prior.createdAt;
   if(mode==='edit'&&servings!==1)entry.defaultServings=servings;
   next.customFoods??={};
   next.customFoods[customId||'food-'+crypto.randomUUID()]=entry;
  }
  if(inserting){
   if(adding&&!next.customFoods?.[customId])throw Error('这项食物已删除。');
   if(plan.addons.length>=100)throw Error('这天的食物太多，请先整理已有记录。');
   inserted=plan.addons.length;
   next.plans[date].addons.push(record);
   if(ate)next.plans[date].eaten.push('add-'+inserted);
  }else if(!catalog){
   const prior=plan.addons[index];
   if(JSON.stringify(prior)!==original)throw Error('这份记录已有变化，请关闭后重新打开。');
   if(prior.pairingId)record.pairingId=prior.pairingId;
   next.plans[date].addons[index]=record;
  }
  if(!await c.save(next))throw Error('暂未保存成功，请重试。');
  if(draft===current){draft=null;c.dialog.close();}
  c.refresh();
  if(inserted!=null)c.added?.(inserted,record,date);
  if(index!=null)document.querySelector(`[data-action="food-edit"][data-param="${index}"]`)?.focus({preventScroll:true});
  c.toast(saveAndPlan?'已保存食物并加入计划。':catalog?'已保存到我的食物。':adding?(ate?'已记录为已吃。':'已加入计划。'):'已更新这份饮食记录。');
 }catch(e){
  if(draft===current){const error=c.content.querySelector('.food-error');if(error)error.textContent=e.message;}
 }finally{current.saving=false;}
}
function cookingControls(f,q,btn,esc){const fried=f.cooking.kind==='fried-rice',labels=fried?[['riceGrams','熟白饭 g'],['eggGrams','鸡蛋去壳生重 g'],['oilGrams','整锅用油 g'],['garlicGrams','蒜 g'],['lightSoyGrams','生抽 g'],['yieldGrams','出锅整锅熟重 g']]:[['oilGrams','每100g生肉的用油 g'],['garlicGrams','蒜 g'],['oysterGrams','蚝油 g'],['lightSoyGrams','生抽 g'],['darkSoyGrams','老抽 g'],['sugarGrams','糖 g']];return `<div class="food-cooking">${fried?`<div class="food-egg-preset" role="group" aria-label="整锅鸡蛋用量">${[[50,'1粒蛋'],[100,'2粒蛋']].map(([g,name])=>btn(name,'food-recipe-egg',g,q.recipe.eggGrams===g?'active':'secondary',`aria-pressed="${q.recipe.eggGrams===g}"`)).join('')}</div><p class="small">按每粒蛋去壳约50g估算，大小不同可在做法中调整。</p>`:''}<details><summary>调整用油与参考做法</summary><p class="small">${fried?'以下是整锅的用量。出锅总重暂按参考值估算，能称整锅熟重时请填实测值；每100g与食用克重会随之换算。':'以下调味用量对应每100g生肉。用油先按5g估算，可按实际修改；水不增加热量。'}</p><div class="form-grid">${labels.map(([key,label])=>`<label class="field">${esc(label)}<input type="number" inputmode="decimal" min="${['riceGrams','yieldGrams'].includes(key)?1:0}" max="${['riceGrams','yieldGrams'].includes(key)?5000:500}" step="any" data-food-recipe="${key}" value="${q.recipe[key]}"></label>`).join('')}</div></details></div>`;}
function draw(){const focused=UI.captureFocus(ctx.content);if(draft.manual)return manualDraw();const f=F.get(draft.id),{esc,btn}=ctx,q=draft.q,drink=f.id.startsWith('milo'),unit=q.weight?'g':f.unit;ctx.content.innerHTML=`<header class="dialog-header"><span class="eyebrow">${draft.index!=null?'修改这份食物':'补一点，按实际份量'}</span><h2 id="dialog-title">${esc(f.name)}</h2>${draft.date!==ctx.today?`<p class="small">记录日期 ${esc(draft.date)}</p>`:''}</header><div class="food-sheet"><div class="food-sheet-art">${window.BulkFoodIcons.html(f.id,'food')}</div>${f.variants.length>1?`<div class="food-versions" role="group" aria-label="食物版本">${f.variants.map(v=>{const ref=v.per100;return btn(`<strong>${esc(v.name)}</strong><small>每100${v.basis} · 蛋白 ${num(ref.p)}g</small>`,'food-version',v.id,q.variantId===v.id?'active':'',`aria-pressed="${q.variantId===v.id}"`);}).join('')}</div>`:''}${drink?`<div class="drink-parts"><label class="field">Milo粉 g<input type="number" inputmode="decimal" min="1" max="200" value="${q.miloGrams}" data-food-field="miloGrams"></label><label class="field">炼奶 g<input type="number" inputmode="decimal" min="0" max="100" value="${q.condensedGrams}" data-food-field="condensedGrams"></label>${f.id==='milo-crackers'?`<div class="cracker-presets"><span>Hup Seng 梳打饼</span><div role="group" aria-label="饼干片数">${[8,10,12].map(n=>btn(n+'片','food-crackers',n,q.crackers===n?'active':'',`aria-pressed="${q.crackers===n}"`)).join('')}</div><label class="field">其他片数<input type="number" inputmode="numeric" min="0" max="40" value="${q.crackers}" data-food-field="crackers"></label></div>`:''}<p class="small drink-assumption">普通平汤匙暂按每勺Milo粉10g、炼奶20g估算。热水不增加热量。</p></div>`:''}${f.cooking?cookingControls(f,q,btn,esc):''}${f.portionPresets?`<div class="food-portion-presets" role="group" aria-label="快捷份量">${f.portionPresets.map(v=>btn(esc(v.label),'food-portion',v.amount,!q.weight&&q.amount===v.amount?'active':'secondary',`aria-pressed="${!q.weight&&q.amount===v.amount}"`)).join('')}</div>`:''}<div class="food-portion"><label for="food-serving-amount">${f.weightBasis==='raw-meat'?'下锅前生肉克重':f.weightBasis==='cooked'?(f.cooking?'实际吃的蛋炒饭熟重':'实际吃的白饭熟重'):drink?'这份配方喝／吃了多少':'实际份量'}</label><div class="food-quantity-stepper">${btn('−','food-step',-1,'secondary','aria-label="减少食物份量"')}<label><input type="number" inputmode="decimal" min="0.1" max="5000" step="any" id="food-serving-amount" data-food-field="amount" required value="${q.amount}" aria-label="${f.weightBasis==='raw-meat'?'生肉克重':f.weightBasis==='cooked'?'熟饭克重':'实际份量'}"><b>${esc(unit)}</b></label>${btn('＋','food-step',1,'secondary','aria-label="增加食物份量"')}</div>${!drink&&f.unit!=='g'&&f.unit!=='ml'?`<div class="food-unit-mode" role="group" aria-label="份量单位">${btn('按'+f.unit,'food-weight','false',!q.weight?'active':'',`aria-pressed="${!q.weight}"`)}${btn('按克重','food-weight','true',q.weight?'active':'',`aria-pressed="${q.weight}"`)}</div>${!q.weight?`<label class="field unit-weight">每${f.unit}约多少克<input type="number" inputmode="decimal" min="1" max="5000" data-food-field="unitGrams" value="${q.unitGrams}"></label>`:''}`:''}</div><div class="food-per100" data-food-per100></div><div class="food-live-summary" role="status" aria-live="polite" aria-atomic="true"></div><p class="food-error" role="alert"></p><details class="food-data"><summary>份量与营养依据</summary><p>${esc(f.note)}</p><div class="food-source-content"></div></details><div class="food-sheet-actions">${btn('取消','food-cancel','','secondary')}${draft.index!=null?btn('保存修改','food-save','','primary'):btn('加入计划','food-save','','secondary')+btn('已吃，直接记录','food-save-eaten','','primary')}</div><p class="small">${draft.index!=null?'保存后保留原来的“已吃”状态。':'先加入计划，吃过后再勾选“已吃”。'}</p></div>`;preview();UI.restoreFocus(focused,ctx.content);}
function preview(){const f=F.get(draft.id),q=draft.q,box=ctx.content.querySelector('.food-live-summary'),source=ctx.content.querySelector('.food-source-content');let r;try{r=F.serving(f.id,q);}catch{if(box)box.innerHTML='<p>填写有效份量和做法后显示估算。</p>';const per=ctx.content.querySelector('[data-food-per100]');if(per)per.textContent='';return;}const per=ctx.content.querySelector('[data-food-per100]');if(per&&f.weightBasis){const base=F.serving(f.id,{...q,amount:100});per.innerHTML=`<strong>${f.weightBasis==='raw-meat'?'按100g生肉做一份':'每100g熟饭'}参考</strong><span>约${num(base.k)} kcal · 蛋白${num(base.p)}g · 碳水${num(base.c)}g · 脂肪${num(base.f)}g</span>`;}if(f.cooking?.kind==='fried-rice')ctx.content.querySelectorAll('.food-egg-preset button').forEach(button=>{const on=Number(button.dataset.param)===q.recipe.eggGrams;button.setAttribute('aria-pressed',String(on));button.classList.toggle('active',on);button.classList.toggle('secondary',!on);});if(f.portionPresets)ctx.content.querySelectorAll('[data-action="food-portion"]').forEach(button=>{const on=!q.weight&&Number(button.dataset.param)===q.amount;button.setAttribute('aria-pressed',String(on));button.classList.toggle('active',on);button.classList.toggle('secondary',!on);});if(box)box.innerHTML=`<div><span>这份约</span><strong>${num(round(r.k,f.calorieStep))}<small> kcal</small></strong></div><dl>${[['p','蛋白'],['c','碳水'],['f','脂肪'],['fi','纤维']].map(([k,label])=>`<div><dt>${label}</dt><dd>${k==='fi'&&r.unknownFibre?'≥ ':''}${num(r[k])}<small>g</small></dd></div>`).join('')}</dl><p>${ctx.esc(r.name.split(' · ')[1])} · ${r.estimated?'份量／食物估算':'按所选厂家标签'}</p>`;if(source)source.innerHTML=r.sources.filter((s,i,a)=>a.findIndex(x=>x.url===s.url)===i).map(s=>`<p><b>${ctx.esc(s.label)}</b> · ${ctx.esc(s.note||s.description||'')}<br><a href="${ctx.esc(s.url)}" target="_blank" rel="noopener">查看资料</a></p>`).join('');}
function input(e){if(draft?.manual&&e.target.dataset.foodManual){const k=e.target.dataset.foodManual;const value=e.target.value;if(k==='servings')draft.servings=value===''?null:Number(value);else draft.values[k]=k==='name'?value:value===''?null:Number(value);updateManualPreview();return true;}if(draft&&e.target.dataset.foodRecipe){const key=e.target.dataset.foodRecipe;if(Object.hasOwn(draft.q.recipe||{},key)){draft.q.recipe[key]=e.target.value===''?null:Number(e.target.value);preview();}return true;}if(!draft||!e.target.dataset.foodField)return false;draft.q[e.target.dataset.foodField]=e.target.value===''?null:Number(e.target.value);preview();return true;}
async function handle(c,a,p){ctx=c;if(a==='food-scope')return changeScope(c,p);if(a==='food-jump'){if(p)scope=p;c.refresh();document.querySelector('.food-library')?.scrollIntoView({block:'start'});return;}if(a==='food-filter'){filter=p;c.refresh();return;}if(a==='food-open')return open(c,p);if(a==='food-custom-new')return openCustom(c,'new');if(a==='food-custom-edit')return openCustom(c,'edit',p);if(a==='food-custom-add')return openCustom(c,'add',p);if(a==='food-custom-remove')return removeCustom(c,p);if(a==='food-custom-save-plan'&&draft?.mode==='new')return saveManual(c,false,true);if(a==='food-custom-quantity'&&draft?.manual){
 const amount=Number(p);
 if(!servingPresets.some(([value])=>value===amount))return;
 draft.servings=amount;
 const field=c.content.querySelector('[data-food-manual="servings"]');
 if(field)field.value=amount;
 UI.clearErrors(c.content);
 const error=c.content.querySelector('.food-error');
 if(error)error.textContent='';
 updateManualPreview();
 return;
}if(a==='food-edit')return edit(c,Number(p));if(a==='food-cancel'){draft=null;c.dialog.close();return;}const f=draft&&F.get(draft.id);if(!draft||(!f&&!draft.manual))return;if(a==='food-portion'){draft.q.amount=Number(p);draft.q.weight=false;draw();return;}if(a==='food-recipe-egg'){const old=draft.q.recipe.eggGrams;draft.q.recipe.eggGrams=Number(p);draft.q.recipe.yieldGrams+=Number(p)-old;draw();return;}if(a==='food-version'){draft.q.variantId=p;draw();return;}if(a==='food-crackers'){draft.q.crackers=Number(p);draw();return;}if(a==='food-weight'){const to=p==='true';if(to!==draft.q.weight){draft.q.amount=to?draft.q.amount*draft.q.unitGrams:Math.round(draft.q.amount/draft.q.unitGrams*10)/10;draft.q.weight=to;}draw();return;}if(a==='food-step'){const step=draft.q.weight?10:f.step;draft.q.amount=Math.max(step,Math.round((Number(draft.q.amount)+Number(p)*step)*100)/100);draw();return;}if(a==='food-save'||a==='food-save-eaten'){if(draft.manual)return saveManual(c,a==='food-save-eaten');if(draft.saving)return;draft.saving=true;let validating=false;try{UI.clearErrors(c.content);if(draft.date!==c.getDate())throw Error('日期已变化，请关闭后重新打开，避免记错日期。');if(!draft.submitted){validating=true;const entry=F.serving(f.id,draft.q);validating=false;const s=c.getState(),plan=c.getPlan();if(draft.index!=null){if(c.date!==draft.date||JSON.stringify(plan.addons[draft.index])!==draft.original)throw Error('这份记录已有变化，请关闭后重新打开。');const old=plan.addons[draft.index];if(old.pairingId)entry.pairingId=old.pairingId;plan.addons[draft.index]=entry;}else{if(plan.addons.length>=100)throw Error('这天的食物太多，请先整理已有记录。');draft.ate=a==='food-save-eaten';draft.inserted=plan.addons.length;plan.addons.push(entry);if(draft.ate)plan.eaten.push('add-'+draft.inserted);}s.foodPreferences??={};s.foodPreferences[f.id]=structuredClone(draft.q);draft.submitted=true;}if(!await c.save())throw Error('暂未保存成功，请先处理本机保存提示。');const edited=draft.index,ate=draft.ate,inserted=draft.inserted,date=draft.date,added=inserted!=null?c.getState().plans[date]?.addons[inserted]:null;draft=null;c.dialog.close();c.refresh();if(added)c.added?.(inserted,added,date);if(edited!=null)document.querySelector(`[data-action="food-edit"][data-param="${edited}"]`)?.focus({preventScroll:true});c.toast(edited!=null?'已更新这份食物的营养记录。':ate?'已记录为已吃。':'已加入计划，吃过再勾选。');}catch(e){if(draft)draft.saving=false;const error=c.content.querySelector('.food-error');if(error)error.textContent=e.message;if(validating){let fields=[...c.content.querySelectorAll('input')].filter(el=>!el.validity.valid);if(!fields.length){const field=c.content.querySelector('[data-food-field="amount"]');if(field)fields=[field];}for(const field of fields)UI.error(field,e.message);fields[0]?.focus();}}}}

window.BulkFoodView={choices,handle,input,search};
})();
