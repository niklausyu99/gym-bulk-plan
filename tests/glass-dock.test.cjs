const test = require('node:test');
const assert = require('node:assert/strict');
const bind = require('../app/glass-dock.js');

function fixture(t) {
  const handlers = {};
  const styles = new Map();
  const frames = new Map();
  let frame = 0, clock = 0, opened = 0;
  t.mock.method(globalThis,'setTimeout',fn=>{fn();return 1;});
  const oldRequest = globalThis.requestAnimationFrame;
  const oldCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = fn => {frames.set(++frame,fn);return frame;};
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  t.after(() => {
    if (oldRequest) globalThis.requestAnimationFrame=oldRequest;
    else delete globalThis.requestAnimationFrame;
    if (oldCancel) globalThis.cancelAnimationFrame=oldCancel;
    else delete globalThis.cancelAnimationFrame;
  });

  const link = {closest:()=>link,isConnected:true,click:()=>opened++};
  const dock = {
    dataset:{},
    addEventListener:(name,callback,options)=>{handlers[name]={callback,options};},
    style:{setProperty:(key,value)=>styles.set(key,value),removeProperty:key=>styles.delete(key)}
  };
  const scroller = {
    scrollTop:0,scrollHeight:1000,clientHeight:300,
    addEventListener:dock.addEventListener
  };
  bind(dock,scroller);

  const send = (type,x=55,y=125) => {
    const point={identifier:1,target:link,clientX:x,clientY:y};
    const event={
      cancelable:true,changedTouches:[point],touches:type==='touchend'?[]:[point],
      preventDefault(){this.prevented=true;}
    };
    handlers[type].callback(event);
    return event;
  };
  const tick = (elapsed=1000/60) => {
    clock+=elapsed;
    for (const [id, fn] of [...frames]){frames.delete(id);fn(clock);}
  };
  const scroll = value => {scroller.scrollTop=value;send('scroll');tick();};

  return {send,handlers,tick,scroll,fold:()=>Number(styles.get('--dock-fold')),opened:()=>opened};
}

test('dock owns iPhone long presses and supplies one tap without interfering with upstream drags', t => {
  const {send,handlers,opened}=fixture(t);
  for(const name of ['dragstart','selectstart','contextmenu'])assert(send(name).prevented);
  assert.equal(handlers.touchstart.options.passive,false);
  assert.equal(handlers.touchmove.options.passive,false);
  assert(send('touchstart').prevented);
  assert.equal(opened(),0);
  assert(send('touchend').prevented);
  assert.equal(opened(),1);

  send('touchstart');
  assert(send('touchmove',170).prevented);
  send('touchend',170);
  assert.equal(opened(),1,'GlassLens owns the drag release');
  send('touchstart');
  send('touchcancel');
  send('touchend');
  assert.equal(opened(),1);
});

test('scroll drives intermediate dock sizes and reversing retargets an in-flight spring',t=>{
  const {scroll,tick,fold}=fixture(t);
  const settle=()=>{for(let i=0;i<45;i++)tick();};
  scroll(32);
  assert(fold()>0&&fold()<.5);
  settle();
  assert.equal(fold(),.5);
  scroll(96);
  assert(fold()>.5&&fold()<1);
  scroll(60);
  assert(fold()>.1&&fold()<1);
  settle();
  assert.equal(fold(),0);
  scroll(600);
  settle();
  assert.equal(fold(),1);
  scroll(0);
  settle();
  assert.equal(fold(),0);
});

test('edge overscroll and a held dock do not change its scroll scale',t=>{
  const {send,scroll,tick,fold}=fixture(t);
  const settle=()=>{for(let i=0;i<45;i++)tick();};
  scroll(700);settle();
  assert.equal(fold(),1);
  scroll(731);scroll(706);scroll(700);settle();
  assert.equal(fold(),1);
  send('touchstart');scroll(660);settle();
  assert.equal(fold(),1);
  send('touchcancel');scroll(620);settle();
  assert.equal(fold(),0);
});
