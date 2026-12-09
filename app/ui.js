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
// A button as the app wrote it, without what the glass added (its canvas, styles, data-glass-*).
function buttonSignature(el){
 const copy=el.cloneNode(true);
 for(const extra of copy.querySelectorAll('canvas,style'))extra.remove();
 for(const node of [copy,...copy.querySelectorAll('*')]){
  for(const attr of [...node.attributes])if(attr.name.startsWith('data-glass'))node.removeAttribute(attr.name);
  node.classList.remove('bulk-glass-button');
  if(node.getAttribute('class')==='')node.removeAttribute('class');
  if(node.getAttribute('style')==='')node.removeAttribute('style');
 }
 return copy.outerHTML;
}
// Cards and rows that move when content above them changes; keyed by kind, title and order.
const FLIP='.panel,.chapter,.pantry-item,.history-row,.meal-row,.shopping-row,.receipt-row,.food-choice-wrap,.supplement-card,.daily-side,.custom-food-row';
function flipKeys(root){
 const seen={},keys=new Map();
 for(const el of root.querySelectorAll(FLIP)){
  const title=(el.querySelector('h2,h3,strong')?.textContent||'').trim().slice(0,40);
  const base=el.className.split(' ').filter(c=>!c.startsWith('bulk-glass')).join('.')+'|'+title;
  seen[base]=(seen[base]||0)+1;
  keys.set(el,base+'#'+seen[base]);
 }
 return keys;
}
const calm=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
function replaceMain(main, markup){
 // Without a DOM to diff against (the test harness), redraw plainly.
 if(typeof document.createElement!=='function'||!main.querySelectorAll){main.innerHTML=markup;return;}
 const template=document.createElement('template');
 template.innerHTML=markup;
 for(const track of main.querySelectorAll('[data-mode-track]')){
  const incoming=template.content.querySelector(`[data-mode-track="${track.dataset.modeTrack}"]`);
  if(!incoming||incoming.textContent!==track.textContent)continue;
  const selected=incoming.querySelector('[aria-pressed=true]')?.dataset.param;
  if(selectMode(track,selected))incoming.replaceWith(track);
 }
 // Keep each glass button already drawn whose markup is unchanged: a rebuilt one shows a frame
 // without its glass. Event handling is delegated, so the kept element behaves as the new one.
 const drawn=new Map();
 for(const old of main.querySelectorAll('.bulk-glass-button[data-glass-ready]')){
  if(old.closest('[data-mode-track]'))continue;
  const key=buttonSignature(old);
  if(!drawn.has(key))drawn.set(key,[]);
  drawn.get(key).push(old);
 }
 if(drawn.size)for(const fresh of template.content.querySelectorAll('button,a')){
  const kept=drawn.get(buttonSignature(fresh));
  if(kept?.length)fresh.replaceWith(kept.shift());
 }
 // Same page redrawn: cards and rows glide from where they were (FLIP) and new ones fade in,
 // instead of jumping. A page change has its own entrance.
 const samePage=main.dataset.flipView===main.dataset.view&&!calm();
 main.dataset.flipView=main.dataset.view;
 const before=new Map();
 if(samePage)for(const [el,key] of flipKeys(main)){
  const r=el.getBoundingClientRect();
  if(r.bottom>-200&&r.top<innerHeight+200)before.set(key,r.top);
 }
 main.replaceChildren(template.content);
 if(!samePage||!before.size)return;
 for(const [el,key] of flipKeys(main)){
  const r=el.getBoundingClientRect();
  if(r.bottom<-200||r.top>innerHeight+200)continue;
  const top=before.get(key);
  if(top==null){el.animate?.([{opacity:0},{opacity:1}],{duration:220,easing:'ease-out'});continue;}
  const dy=top-r.top;
  if(Math.abs(dy)>1&&Math.abs(dy)<innerHeight)el.animate?.([{transform:`translateY(${dy}px)`},{transform:'none'}],{duration:420,easing:'cubic-bezier(.19,.76,.24,1)'});
 }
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
// Liquid Glass level, Clear (0) to Tinted (100): a per-device appearance setting, not part of the records.
const GLASS_KEY='bulkplan-glass-level',GLASS_DEFAULT=40;
function glassLevel(){try{const raw=localStorage.getItem(GLASS_KEY),v=Number(raw);return raw!==null&&Number.isFinite(v)?Math.max(0,Math.min(100,Math.round(v))):GLASS_DEFAULT;}catch{return GLASS_DEFAULT;}}
function glassText(v){return v<=20?'很清透':v<45?'偏清透':v<=70?'适中':v<90?'偏着色':'着色';}
function applyGlass(v){document.documentElement?.style?.setProperty('--glass-level',String(v/100));}
applyGlass(glassLevel());
globalThis.addEventListener?.('input',e=>{if(e.target.id!=='glass-level')return;const v=Number(e.target.value);applyGlass(v);e.target.setAttribute('aria-valuetext',glassText(v));});
globalThis.addEventListener?.('change',e=>{if(e.target.id!=='glass-level')return;try{localStorage.setItem(GLASS_KEY,String(Math.round(Number(e.target.value))));}catch{}});
// Animate content in when the view (page or tab) changes, not on in-place redraws.
(()=>{const main=globalThis.document?.getElementById?.('main');if(!main||!globalThis.MutationObserver)return;let timer;new MutationObserver(records=>{if(records.every(r=>r.oldValue===main.dataset.view))return;main.dataset.entering='';clearTimeout(timer);timer=setTimeout(()=>delete main.dataset.entering,420);}).observe(main,{attributes:true,attributeOldValue:true,attributeFilter:['data-view']});})();
// The app is a fixed canvas: no pinch or double-tap zoom, so no page can be dragged sideways.
// The keyboard does not cover a bottom sheet: its inset lifts open dialogs above it.
function fixViewport(){
 const root=document.documentElement,vv=window.visualViewport;
 if(!root||!vv)return;
 for(const name of ['gesturestart','gesturechange'])document.addEventListener(name,e=>e.preventDefault(),{passive:false});
 const sync=()=>{
  const inset=Math.max(0,Math.round(root.clientHeight-vv.offsetTop-vv.height));
  root.style.setProperty('--keyboard-inset',inset+'px');
  root.classList.toggle('keyboard-open',inset>120);
  const field=document.activeElement;
  if(inset>120&&field?.closest?.('dialog[open]')&&field.matches('input,textarea'))field.scrollIntoView({block:'nearest'});
 };
 vv.addEventListener('resize',sync);vv.addEventListener('scroll',sync);sync();
 const proto=window.HTMLDialogElement?.prototype;
 if(!proto?.showModal)return;
 const show=proto.showModal;
 // Opening a sheet focused its close button first, which drew a large focus ring on touch.
 proto.showModal=function(){
  show.call(this);
  const first=document.activeElement;
  if(first&&this.contains(first)&&first.matches('.close-dialog,#zoom-close')){this.tabIndex=-1;this.focus({preventScroll:true});}
 };
}
fixViewport();
window.BulkUI={captureFocus,restoreFocus,error,clearErrors,paintRange,relativeLevel,selectMode,replaceMain,replaceResults,glassLevel,glassText};
})();
