(()=>{'use strict';
const icon=id=>window.BulkFoodIcons.html(id,'blend');
function render({ingredients,plan,blend,esc,num,isToday=true}){const day=isToday?'今天':'当天',locked=plan.eaten.includes('blend'),snapshot=locked&&plan.blendSnapshot,total=snapshot?Object.fromEntries(blend.KEYS.map(k=>[k,snapshot.nutrition[k]/snapshot.amount])):blend.nutrition(ingredients,plan.blendRecipe,1),config=snapshot?.recipe||plan.blendRecipe||blend.defaultRecipe(ingredients),selected=blend.selectedItems(ingredients,config),energy=Math.round(total.k/10)*10;
const summary=`<section class="blend-summary" aria-live="polite" aria-atomic="true"><div class="blend-energy"><span>当前整杯</span><strong>约 ${num(energy)} <small>kcal</small></strong><p>${snapshot?.legacy?'已喝下的配方':`已加入 ${selected.length} 种食材`}</p></div><dl class="blend-macros">${[['p','蛋白'],['c','碳水'],['f','脂肪'],['fi','纤维']].map(([k,n])=>`<div><dt>${n}</dt><dd>约${num(total[k])}<small> g</small></dd></div>`).join('')}</dl><div class="blend-link-state"><span>${locked?'这杯已记为已喝':plan.blend?'已联动'+day+'的饮食安排':'还未加入'+day+'的饮食'}</span>${!plan.blend?`<button class="btn secondary" data-action="blend-mode" data-param="yes">${day}喝 Blend</button>`:`<button class="btn text" data-action="nutrition-tab" data-param="today">查看${isToday?'今日':'当天'}饮食</button>`}</div></section>`;
const groups=[['core','基础食材'],['recommended','建议保留'],['optional','按'+day+'的库存搭配']];
const body=snapshot?.legacy
 ? `<section class="blend-group"><h2>已喝下的食材</h2><ul class="recipe">${snapshot.items.map(i=>`<li><span>${esc(i.name)}</span><span>${esc(i.portion)}</span></li>`).join('')}</ul></section>`
 : groups.map(([group,title])=>`<section class="blend-group"><div class="blend-group-heading"><h2>${title}</h2></div>
   <div class="blend-ingredients">${ingredients.filter(i=>i.group===group).map(i=>{
    const on=config.included.includes(i.id);
    const row=blend.selectedItems([i],{included:[i.id],portions:config.portions})[0];
    const choices=i.id==='honey'?[[3,'3 g'],[4,'4 g'],[5,'5 g']]:i.id==='yogurt'?[[15,'1 tbsp'],[30,'2 tbsp']]:[];
    return `<div class="blend-ingredient ${on?'selected':'omitted'}" data-blend-id="${i.id}">
     <label class="ingredient-main">${icon(i.id)}<span><strong>${esc(i.name)}</strong><small>${esc(row.portion)}</small></span>
     <span class="ingredient-kcal">${on?'约 '+num(Math.round(row.k))+' kcal':day+'跳过'}</span>
     <input type="checkbox" role="switch" data-blend-ingredient="${i.id}" aria-label="加入${esc(i.name)}" ${on?'checked':''} ${locked?'disabled':''}>
     <span class="ingredient-switch" aria-hidden="true"></span></label>
     ${on&&choices.length?`<div class="yogurt-portion" role="group" aria-label="${esc(i.name)}份量">
     ${choices.map(([grams,label])=>`<button type="button" data-action="blend-${i.id}" data-param="${grams}" aria-pressed="${row.grams===grams}" ${locked?'disabled':''}>${label}</button>`).join('')}</div>`:''}</div>`;
   }).join('')}</div></section>`).join('');
return `<div class="blend-recipe-page"><figure class="blend-recipe-figure"><button class="blend-art-button" type="button" data-action="zoom-blend" aria-label="放大查看分层食材"><img class="blend-recipe-art" src="assets/blend-layered-jar.webp" width="1024" height="1536" alt="透明料理机杯内分层放着牛奶、香蕉、菠萝、青葡萄、蓝莓、燕麦、杏仁、乳清、酸奶、花生酱、MILO、黑巧克力和冰块，尚未搅打"></button><figcaption>食材示意 · 搅打前<span>点图放大</span></figcaption></figure>${summary}<div class="blend-recipe-toolbar"><p>${locked?'先取消“已喝”，再调整这杯的食材。':'点选实际加入的食材，营养会同步更新。'}</p>${locked?'<button class="btn secondary" data-action="blend-unrecord">取消已喝，调整食材</button>':'<button class="btn text" data-action="blend-reset">恢复默认配方</button>'}</div>${body}<details class="blend-data-notes"><summary>营养依据与份量</summary><p>总量按食材逐项估算。水果大小、量勺和品牌会影响结果；Whey采用MMX巧克力味标签作为参照。</p>${ingredients.map(i=>`<div><strong>${esc(i.name)} <span>${esc(i.source.label)}</span></strong><p>${esc(i.assumption)}</p>${i.source.url?`<a href="${esc(i.source.url)}" target="_blank" rel="noopener">${i.source.kind==='label'?'查看厂家资料':'查看食物数据'}</a>`:''}</div>`).join('')}<p>Glutamine不在日常配方中。冰块按纯水计，不增加热量。</p></details><p class="small">${isToday?'今日选择会保留':'当天选择会保留'}；新一天从默认配方开始。分两次喝可在${isToday?'今日':'当天'}饮食中选择半杯。</p></div>`;
}
window.BulkRecipeView={render};
})();
