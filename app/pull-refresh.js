(function (root, factory) {
  const bind = factory();
  if (typeof module === 'object' && module.exports) module.exports = bind;
  else root.bindBulkPullRefresh = bind;
})(globalThis, () => {
  'use strict';

  return function bind(scroller, indicator, {refresh, enabled}) {
    const threshold = 64;
    let start;
    let ready = false;
    let running = false;

    function reset() {
      start = undefined;
      ready = false;
      if (running) return;
      indicator.hidden = true;
      delete indicator.dataset.state;
      indicator.style.removeProperty('--pull-distance');
    }

    async function run() {
      if (running) return;
      running = true;
      indicator.hidden = false;
      indicator.style.setProperty('--pull-distance', '24px');
      indicator.dataset.state = 'working';
      indicator.setAttribute('aria-label', '正在刷新');
      try {
        await refresh();
      } finally {
        running = false;
        reset();
      }
    }

    scroller.addEventListener('touchstart', event => {
      reset();
      if (running || !enabled() || scroller.scrollTop > 1 || event.touches.length !== 1
        || event.target.closest('input, textarea, select, [data-scroll-key]')) return;
      const touch = event.touches[0];
      start = {x: touch.clientX, y: touch.clientY};
    }, {passive: true});

    scroller.addEventListener('touchmove', event => {
      if (!start) return;
      if (event.touches.length !== 1 || scroller.scrollTop > 1) return reset();
      const touch = event.touches[0];
      const dx = Math.abs(touch.clientX - start.x);
      const dy = touch.clientY - start.y;
      if (dy < -5 || (dx > 9 && dx > dy)) return reset();
      if (dy < 6 && indicator.hidden) return;
      if (!event.cancelable) return reset();
      event.preventDefault();
      ready = dy >= threshold;
      indicator.hidden = false;
      indicator.dataset.state = ready ? 'ready' : 'pulling';
      indicator.setAttribute('aria-label', ready ? '松开刷新' : '下拉刷新');
      indicator.style.setProperty('--pull-distance', Math.min(34, Math.max(0, dy) * .42) + 'px');
    }, {passive: false});

    scroller.addEventListener('touchend', () => {
      const shouldRefresh = start && ready;
      reset();
      if (shouldRefresh) void run();
    }, {passive: true});
    scroller.addEventListener('touchcancel', reset, {passive: true});
    return run;
  };
});
