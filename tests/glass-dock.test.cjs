const test = require('node:test');
const assert = require('node:assert/strict');
const bind = require('../app/glass-dock.js');

function fixture(t) {
  const handlers = {};
  const styles = new Map();
  const opened = [];
  const frames = new Map();
  let frame = 0;
  const previousRequest = globalThis.requestAnimationFrame;
  const previousCancel = globalThis.cancelAnimationFrame;
  globalThis.requestAnimationFrame = fn => { frames.set(++frame, fn); return frame; };
  globalThis.cancelAnimationFrame = id => frames.delete(id);
  t.after(() => {
    if (previousRequest) globalThis.requestAnimationFrame = previousRequest;
    else delete globalThis.requestAnimationFrame;
    if (previousCancel) globalThis.cancelAnimationFrame = previousCancel;
    else delete globalThis.cancelAnimationFrame;
  });

  function send(type, target, options = {}) {
    const event = {
      target, pointerId: 1, button: 0, isTrusted: true, detail: 1,
      clientX: 55, clientY: 126, timeStamp: 0,
      preventDefault() { this.prevented = true; },
      stopImmediatePropagation() { this.stopped = true; },
      ...options
    };
    handlers[type](event);
    return event;
  }

  const links = Array.from({length: 4}, (_, index) => {
    const link = {
      closest: () => link,
      getBoundingClientRect: () => ({left: 20 + index * 70, width: 70}),
      classList: {toggle: (_, active) => { link.active = active; }},
      setAttribute: (_, value) => { link.current = value; },
      removeAttribute: () => { delete link.current; },
      click: () => {
        send('click', link, {isTrusted: false, detail: 0});
        opened.push(index);
      }
    };
    return link;
  });
  const dock = {
    querySelectorAll: () => links,
    getBoundingClientRect: () => ({left: 14, top: 100, width: 292, height: 62, bottom: 162}),
    addEventListener: (type, handler) => { handlers[type] = handler; },
    setPointerCapture: () => send('lostpointercapture', links[0]),
    style: {setProperty: (key, value) => styles.set(key, value), removeProperty: key => styles.delete(key)},
    dataset: {}
  };
  const scroller={scrollTop:0,addEventListener:(type,fn)=>{handlers[type]=fn;}};
  bind(dock,scroller);
  return {send, links, dock, scroller, styles, opened, tick: () => {
    for (const [id, fn] of frames) { frames.delete(id); fn(); }
  }};
}

test('press lights the dock, horizontal drag follows the pointer and release activates only the destination', t => {
  const {send, links, dock, styles, opened, tick} = fixture(t);
  assert(send('dragstart', links[0]).prevented);
  send('pointerdown', links[0]);
  assert(Object.hasOwn(dock.dataset, 'glassHeld'));
  assert.equal(styles.get('--glass-pointer-tab'), '0.000');
  send('pointermove', links[0], {clientX: 200, timeStamp: 32});
  tick();
  assert(Object.hasOwn(dock.dataset, 'glassDragging'));
  assert.equal(styles.get('--glass-pointer-tab'), '2.071');
  assert(Number(styles.get('--glass-stretch')) > 0);
  send('pointerup', dock, {clientX: 200, timeStamp: 64});
  assert.deepEqual(opened, [2]);
  assert.equal(links[2].current, 'page');
  assert.equal(styles.has('--glass-pointer-tab'),false);
  assert.equal(Object.hasOwn(dock.dataset,'glassHeld'),false);
  assert(Object.hasOwn(dock.dataset,'glassLanding'));
  assert(send('click', links[0]).prevented);
});

test('a cancelled drag leaves the active page alone and ordinary clicks remain usable', t => {
  const {send, links, dock, styles, opened} = fixture(t);
  send('pointerdown', links[0]);
  send('pointermove', links[0], {clientX: 180});
  send('pointercancel', dock);
  assert.deepEqual(opened, []);
  assert.equal(styles.size, 0);
  assert.deepEqual(dock.dataset, {});
  assert(!send('click', links[3], {detail: 0}).prevented);
  assert.equal(links[3].current, 'page');
  send('pointerdown', links[1], {clientX: 125});
  send('pointerup', links[1], {clientX: 125});
  assert(!send('click', links[1]).prevented);
  assert.equal(links[1].current, 'page');
});

test('the dock compacts on a sustained down-scroll and opens on reversal or returning to the top',t=>{
 const {send,dock,scroller,tick}=fixture(t);
 const scroll=value=>{scroller.scrollTop=value;send('scroll',scroller);tick();};
 scroll(14);assert(!Object.hasOwn(dock.dataset,'dockCompact'));
 scroll(27);assert(Object.hasOwn(dock.dataset,'dockCompact'));
 scroll(24);assert(Object.hasOwn(dock.dataset,'dockCompact'));
 scroll(12);assert(!Object.hasOwn(dock.dataset,'dockCompact'));
 scroll(65);assert(Object.hasOwn(dock.dataset,'dockCompact'));
 scroll(0);assert(!Object.hasOwn(dock.dataset,'dockCompact'));
});
