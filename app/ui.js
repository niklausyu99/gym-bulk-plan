(()=>{'use strict';
let errorId=0;
function captureFocus(scope){
 const el=document.activeElement;
 if(!scope?.contains?.(el)||!el.matches('button,a,input,select,textarea,summary'))return null;
 if(!el.id&&!Object.keys(el.dataset).length)return null;
 return {element:el,tag:el.tagName,id:el.id,key:el.dataset.focusKey,data:{...el.dataset},start:el.selectionStart,end:el.selectionEnd};
}
function restoreFocus(saved,scope){
 if(!saved||saved.element.isConnected)return;
 const el=[...scope.querySelectorAll(saved.tag)].find(e=>saved.key?e.dataset.focusKey===saved.key:saved.id?e.id===saved.id:Object.entries(saved.data).every(([k,v])=>e.dataset[k]===v));
 if(!el||el.disabled)return;
 el.focus({preventScroll:true});
 if(saved.start!=null)try{el.setSelectionRange(saved.start,saved.end);}catch{}
}
function error(field,message){
 if(!field)return;
 if(!field.id)field.id='bulk-field-'+(++errorId);
 const id=field.id+'-error';let text=document.getElementById(id);
 if(!text&&message){text=document.createElement('span');text.id=id;text.className='field-error';text.setAttribute('role','status');(field.closest('.field,.food-portion')||field.parentElement).append(text);}
 if(text)text.textContent=message;
 const ids=new Set((field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
 if(message)ids.add(id);else ids.delete(id);
 if(ids.size)field.setAttribute('aria-describedby',[...ids].join(' '));else field.removeAttribute('aria-describedby');
 field.setAttribute('aria-invalid',String(!!message));
}
function clearErrors(scope){for(const field of scope.querySelectorAll('[aria-invalid="true"]'))error(field,'');}
document.addEventListener('input',e=>{const field=e.target;if(field.getAttribute?.('aria-invalid')==='true'&&field.validity?.valid)error(field,'');});
function paintRange(input) {
 const min=Number(input.min||0),max=Number(input.max||100);
 const progress=max>min?Math.max(0,Math.min(1,(input.valueAsNumber-min)/(max-min))):0;
 input.style.setProperty('--range-fill', (Number.isFinite(progress)?progress*100:0)+'%');
}
function relativeLevel(value){return value<=0?'见底':value<30?'偏少':value<65?'大约一半':value<90?'还有不少':'充足';}
function selectMode(track, value){
 const options=[...track.querySelectorAll('[data-glass-option]')];
 const next=options.find(option=>option.dataset.param===value);
 const marker=track.querySelector('[data-glass-highlight]');
 if(!next||!marker)return false;
 if(marker.parentElement===next)return true;
 for(const option of options)option.setAttribute('aria-pressed',String(option===next));
 next.prepend(marker);
 track.style.setProperty('--mode-index',options.indexOf(next));
 track.dispatchEvent(new Event('bulkplan-mode-change'));
 return true;
}
function replaceMain(main, markup){
 const tracks=[...main.querySelectorAll('[data-mode-track]')];
 if(!tracks.length){main.innerHTML=markup;return;}
 const template=document.createElement('template');
 template.innerHTML=markup;
 for(const track of tracks){
  const incoming=template.content.querySelector(`[data-mode-track="${track.dataset.modeTrack}"]`);
  if(!incoming)continue;
  const selected=incoming.querySelector('[aria-pressed=true]')?.dataset.param;
  if(selectMode(track,selected))incoming.replaceWith(track);
 }
 main.replaceChildren(template.content);
}
function replaceResults(key,markup){
 const selector=`[data-search-results="${key}"]`;
 const current=document.querySelector(selector);
 if(!current)return false;
 const template=document.createElement('template');
 template.innerHTML=markup;
 const next=template.content.querySelector(selector);
 if(!next)return false;
 current.replaceWith(next);
 window.dispatchEvent(new Event('bulkplan-render'));
 return true;
}
window.BulkUI={captureFocus,restoreFocus,error,clearErrors,paintRange,relativeLevel,selectMode,replaceMain,replaceResults};
})();
