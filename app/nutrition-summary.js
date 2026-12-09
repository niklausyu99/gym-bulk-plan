(() => {
  'use strict';

  const fmt = value => Number(value || 0).toLocaleString('zh-CN');
  const energy = value => Math.round(value / 10) * 10;
  const nutrients = [
    ['k', '热量', 'kcal'], ['p', '蛋白质', 'g'], ['c', '碳水', 'g'],
    ['f', '脂肪', 'g'], ['fi', '纤维', 'g']
  ];

  function progress(value, range, unit, round) {
    if (value > range[1]) return '高于目标约 ' + fmt(Math.max(1, round(value - range[1]))) + ' ' + unit;
    if (value < range[0]) return '还差约 ' + fmt(Math.max(1, round(range[0] - value))) + ' ' + unit;
    return '已达目标';
  }

  function homeContents(actual, goal) {
    const percent = Math.min(1, actual.k / goal.k[0]);
    return `<div class="panel-head"><h2>今日营养</h2><span aria-hidden="true">↗</span></div>
      <div class="home-energy"><div><small>已吃热量</small><strong>${fmt(energy(actual.k))} <small>kcal</small></strong></div>
      <span>${progress(actual.k, goal.k, 'kcal', energy)}</span></div>
      <div class="nutrition-macro-track" aria-hidden="true"><i style="transform:scaleX(${percent})"></i></div>
      <dl class="home-macros">${nutrients.slice(1, 4).map(([id,label]) =>
        `<div><dt>${label}</dt><dd>${fmt(Math.round(actual[id]))} <small>g</small></dd></div>`
      ).join('')}</dl>`;
  }

  function home(actual, goal) {
    return `<a class="home-nutrition-open" href="#summary" aria-label="查看今日营养">${homeContents(actual,goal)}</a>`;
  }

  function updateHome(element, actual, goal) {
    element.innerHTML = homeContents(actual, goal);
  }

  function render({data, tab, mode, esc, btn, renderMicros}) {
    const total = mode === 'planned' ? data.planned : data.actual;
    const tabs = [['macros', '摄入与缺口'], ['micros', '维生素与矿物质']];
    const modes = [['actual', '已吃'], ['planned', '计划']];
    const options = (choices, selected, action) => choices.map(([id,label]) =>
      btn(label, action, id, id === selected ? 'active' : '', `aria-pressed="${id === selected}"`)
    ).join('');

    return `<div class="nutrition-overview">
      <div class="nutrition-summary-tabs" role="group" aria-label="营养内容">${options(tabs, tab, 'summary-tab')}</div>
      ${tab === 'micros' ? renderMicros() : `<section class="panel nutrition-macro-summary">
       <div class="nutrition-summary-mode" role="group" aria-label="统计范围">${options(modes, mode, 'summary-mode')}</div>
       <div class="nutrition-energy">
        <span>${mode === 'actual' ? '已记录摄入' : '按当前计划'}</span>
        <strong>约 ${fmt(energy(total.k))}<small> kcal</small></strong>
        <p>${data.plan.gym ? '训练日' : '休息日'}目标 ${fmt(data.goal.k[0])}–${fmt(data.goal.k[1])} kcal</p>
       </div>
       <p class="nutrition-scope-note">${mode === 'actual' ? '食物和补充剂按实际记录计算。' : '食物包含计划份量，补充剂按实际记录计算。'}</p>
       <div class="nutrition-macro-list">${nutrients.map(([id,label,unit]) => {
         const range = data.goal[id];
         const round = id === 'k' ? energy : Math.round;
         const unknown = id === 'fi' && total.unknownFibre;
         return `<article class="nutrition-macro-item${total[id] > range[1] ? ' above' : ''}" data-nutrient="${id}">
           <div class="nutrition-macro-heading"><strong>${label}</strong><span>${unknown?'≥ ':''}约 ${fmt(round(total[id]))} <small>${unit}</small></span></div>
           <div class="nutrition-macro-track" aria-hidden="true"><i style="transform:scaleX(${Math.min(1,total[id]/range[0])})"></i></div>
           <div class="nutrition-macro-foot"><span>目标 ${fmt(range[0])}–${fmt(range[1])} ${unit}</span><b>${progress(total[id],range,unit,round)}</b></div>
           ${unknown ? '<p class="small">纤维资料未齐，仅合计已知值。</p>' : ''}
         </article>`;
       }).join('')}</div>
       <details class="nutrition-advice" data-keep-open="nutrition-advice" open>
        <summary>接下来怎么补</summary>
        <ul>${data.advice(total).map(text => '<li>'+esc(text)+'</li>').join('')}</ul>
        ${btn('去选食物','summary-foods','','secondary')}
       </details>
       <p class="small nutrition-estimate">营养数值为估算。目标为参考范围。</p>
      </section>`}
    </div>`;
  }

  window.BulkNutritionSummary = {home, updateHome, render};
})();
