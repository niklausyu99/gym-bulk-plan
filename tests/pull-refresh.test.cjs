const test = require('node:test');
const assert = require('node:assert/strict');
const bind = require('../app/pull-refresh.js');

function fixture() {
  const handlers = {};
  const calls = [];
  const node = {scrollTop: 0, addEventListener: (type, handler) => { handlers[type] = handler; }};
  const indicator = {
    hidden: true, dataset: {}, setAttribute() {},
    style: {setProperty() {}, removeProperty() {}}
  };
  let finish;
  const run = bind(node, indicator, {
    enabled: () => true,
    refresh: () => {
      calls.push('refresh');
      return new Promise(resolve => { finish = resolve; });
    }
  });
  function gesture(type, x = 0, y = 0) {
    const event = {
      touches: [{clientX: x, clientY: y}],
      target: {closest: () => null}, cancelable: true,
      preventDefault() { this.prevented = true; }
    };
    handlers[type](event);
    return event;
  }
  return {node, indicator, calls, run, gesture, finish: () => finish()};
}

test('only a released downward pull at the top refreshes, and concurrent requests are coalesced', async () => {
  const {node, indicator, calls, gesture, run, finish} = fixture();
  node.scrollTop = 30;
  gesture('touchstart');
  assert(!gesture('touchmove', 0, 90).prevented);
  gesture('touchend');
  assert.equal(calls.length, 0);

  node.scrollTop = 0;
  gesture('touchstart');
  assert(gesture('touchmove', 0, 70).prevented);
  assert.equal(indicator.dataset.state, 'ready');
  assert.equal(calls.length, 0);
  gesture('touchend');
  assert.equal(indicator.dataset.state, 'working');
  await run();
  assert.equal(calls.length, 1);
  finish();
  await Promise.resolve();
  assert(indicator.hidden);
});

test('short pulls, horizontal swipes and interrupted gestures leave data alone', () => {
  const {indicator, calls, gesture} = fixture();
  gesture('touchstart');
  gesture('touchmove', 0, 22);
  gesture('touchend');
  gesture('touchstart');
  assert(!gesture('touchmove', 55, 10).prevented);
  gesture('touchend');
  gesture('touchstart');
  gesture('touchmove', 0, 80);
  gesture('touchcancel');
  assert(indicator.hidden);
  assert.equal(calls.length, 0);
});
