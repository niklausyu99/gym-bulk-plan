(function (root, factory) {
  const bind = factory();
  if (typeof module === 'object' && module.exports) module.exports = bind;
  else root.bindBulkGlassDock = bind;
})(globalThis, () => {
  'use strict';

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  // Time-based critical damping keeps touch and scroll consistent across refresh rates.
  function stepSpring(axis, target, frequency, dt) {
    const offset = axis.x - target;
    const momentum = axis.v + frequency * offset;
    const decay = Math.exp(-frequency * dt);
    axis.x = target + (offset + momentum * dt) * decay;
    axis.v = (axis.v - frequency * momentum * dt) * decay;
    if (Math.abs(axis.x - target) > .001 || Math.abs(axis.v) > .018) return true;
    axis.x = target;
    axis.v = 0;
    return false;
  }

  function bindScroll(dock, scroller) {
    const motion = globalThis.matchMedia?.('(prefers-reduced-motion: no-preference)');
    const position = () => clamp(scroller.scrollTop, 0, Math.max(0, scroller.scrollHeight - scroller.clientHeight));
    let last = position();
    const fold = {x: 0, v: 0};
    let target = 0;
    let frame, previousTime, sample = false;

    function step(time) {
      frame = undefined;
      if (sample) {
        sample = false;
        const current = position();
        const delta = current - last;
        last = current;
        if (current <= 8) target = 0;
        else if (dock.dataset.dockTouch == null) {
          // Expand sooner on reversal than we compact on the way down.
          target = clamp(target + delta / (delta > 0 ? 64 : 36), 0, 1);
        }
      }

      const dt = previousTime == null ? 1 / 120 : Math.min((time - previousTime) / 1000, .05);
      previousTime = time;
      const moving = stepSpring(fold, target, 24, dt);
      if (!moving) previousTime = undefined;
      dock.style.setProperty('--dock-fold', clamp(fold.x, 0, 1).toFixed(4));
      if (moving) frame = requestAnimationFrame(step);
    }

    scroller.addEventListener('scroll', () => {
      if (motion && !motion.matches) return;
      sample = true;
      if (frame == null) frame = requestAnimationFrame(step);
    }, {passive: true});
    motion?.addEventListener?.('change', () => {
      if (frame != null) cancelAnimationFrame(frame);
      frame = previousTime = undefined;
      last = position();
      sample = false;
      target = fold.x = fold.v = 0;
      dock.style.removeProperty('--dock-fold');
    });
  }

  return function bind(dock, scroller) {
    if (scroller) bindScroll(dock, scroller);
    // The header is part of the page at the top. Scrolling down slides it away; scrolling
    // back up brings it back as glass over the content (data-scrolled / data-header-hidden).
    const page = globalThis.document?.documentElement;
    if (scroller && page?.toggleAttribute) {
      const header = globalThis.document.getElementById?.('sidebar');
      let last = scroller.scrollTop, travel = 0, hidden = false;
      const mark = () => {
        const current = Math.max(0, scroller.scrollTop);
        const delta = current - last;
        last = current;
        const tall = header?.offsetHeight || 70;
        page.toggleAttribute('data-scrolled', current > 4);
        // Keep the header while the keyboard or a focused header control needs it.
        if (current <= tall || header?.contains(globalThis.document.activeElement)) travel = 0, hidden = false;
        else {
          travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
          if (travel > 12) hidden = true;
          else if (travel < -10) hidden = false;
        }
        page.toggleAttribute('data-header-hidden', hidden);
      };
      scroller.addEventListener('scroll', mark, {passive: true});
      mark();
    }

    let tap, heldTouch;
    const prevent = event => event.preventDefault();
    for (const type of ['dragstart','selectstart','contextmenu']) dock.addEventListener(type, prevent);

    // Cancel Safari's selection and link previews at the origin. GlassLens still
    // processes pointer events and drag commits, so only replace a plain tap.
    dock.addEventListener('touchstart', event => {
      prevent(event);
      if (event.touches.length !== 1) {
        tap = null;
        return;
      }
      const touch = event.changedTouches[0];
      const link = touch.target.closest('a[href]');
      if (!link) return;
      heldTouch = touch.identifier;
      dock.dataset.dockTouch = '';
      const selection = globalThis.getSelection?.();
      if (selection && !selection.isCollapsed) selection.removeAllRanges();
      tap = {id:touch.identifier, link, x:touch.clientX, y:touch.clientY};
    }, {passive:false});
    dock.addEventListener('touchmove', event => {
      prevent(event);
      const touch = Array.from(event.changedTouches).find(item => item.identifier === tap?.id);
      if (touch && (Math.abs(touch.clientX - tap.x) >= 4 || Math.abs(touch.clientY - tap.y) >= 8)) tap = null;
    }, {passive:false});
    dock.addEventListener('touchend', event => {
      if (event.cancelable) prevent(event);
      const changed = Array.from(event.changedTouches);
      if (changed.some(item => item.identifier === heldTouch)) {
        heldTouch = undefined;
        delete dock.dataset.dockTouch;
      }
      const touch = changed.find(item => item.identifier === tap?.id);
      if (!touch) return;
      const current = tap;
      tap = null;
      heldTouch = undefined;
      if (Math.abs(touch.clientX - current.x) < 4 && Math.abs(touch.clientY - current.y) < 8) {
        setTimeout(() => { if (current.link.isConnected) current.link.click(); },0);
      }
    }, {passive:false});
    dock.addEventListener('touchcancel', () => {
      tap = null;
      heldTouch = undefined;
      delete dock.dataset.dockTouch;
    }, {passive:true});
  };
});
