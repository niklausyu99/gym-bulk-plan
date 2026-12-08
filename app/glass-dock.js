(function (root, factory) {
  const bind = factory();
  if (typeof module === 'object' && module.exports) module.exports = bind;
  else root.bindBulkGlassDock = bind;
})(globalThis, () => {
  'use strict';

  return function bind(dock) {
    let gesture;
    let frame;
    let ignoreClick = false;
    const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
    const modified = event => event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
    const links = () => [...dock.querySelectorAll('a[href]')];
    const set = (property, value) => dock.style.setProperty('--glass-' + property, value);

    function paint(event) {
      const {bounds, first, width, links, startIndex, dragging, stretch} = gesture;
      const offset = dragging ? clamp((event.clientX - first) / width, 0, links.length - 1) : startIndex;
      set('pointer-tab', offset.toFixed(3));
      set('stretch', stretch.toFixed(3));
      set('contact-x', clamp((event.clientX - bounds.left) / bounds.width * 100, 0, 100) + '%');
      set('contact-y', clamp((event.clientY - bounds.top) / bounds.height * 100, 0, 100) + '%');
    }

    function finish(event, cancelled = false) {
      if (!gesture || event.pointerId !== gesture.id) return;
      const held = gesture;
      gesture = undefined;
      if (frame != null) cancelAnimationFrame(frame);
      frame = undefined;
      delete dock.dataset.glassHeld;
      delete dock.dataset.glassDragging;
      for (const property of ['pointer-tab', 'stretch', 'contact-x', 'contact-y']) {
        dock.style.removeProperty('--glass-' + property);
      }
      if (!held.dragging) return;

      ignoreClick = true;
      const inside = event.clientY >= held.bounds.top - 24 && event.clientY <= held.bounds.bottom + 24;
      if (cancelled || !inside) return;
      const index = clamp(Math.round((event.clientX - held.first) / held.width), 0, held.links.length - 1);
      held.links[index].click();
    }

    dock.addEventListener('dragstart', event => event.preventDefault());
    dock.addEventListener('pointerdown', event => {
      if (gesture || event.button !== 0 || modified(event)) return;
      ignoreClick = false;
      const items = links();
      const index = items.indexOf(event.target.closest('a[href]'));
      if (index < 0) return;
      const rect = items[0].getBoundingClientRect();
      const bounds = dock.getBoundingClientRect();
      if (!rect.width || !bounds.width) return;
      gesture = {
        id: event.pointerId, x: event.clientX, y: event.clientY, startIndex: index,
        lastX: event.clientX, lastTime: event.timeStamp, stretch: 0, dragging: false,
        first: rect.left + rect.width / 2, width: rect.width, bounds, links: items
      };
      dock.dataset.glassHeld = '';
      paint(event);
    });

    dock.addEventListener('pointermove', event => {
      const held = gesture;
      if (event.pointerId !== held?.id) return;
      if (!held.dragging) {
        const dx = Math.abs(event.clientX - held.x);
        const dy = Math.abs(event.clientY - held.y);
        if (dx < 8 || dx <= dy) return;
        held.dragging = true;
        dock.dataset.glassDragging = '';
        dock.setPointerCapture(event.pointerId);
      }
      const speed = Math.abs(event.clientX - held.lastX) / Math.max(16, event.timeStamp - held.lastTime);
      held.lastX = event.clientX;
      held.lastTime = event.timeStamp;
      held.stretch = Math.min(speed * .065, .13);
      if (frame != null) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = undefined;
        if (gesture === held) paint(event);
      });
    });

    dock.addEventListener('pointerup', event => finish(event));
    dock.addEventListener('pointercancel', event => finish(event, true));
    dock.addEventListener('lostpointercapture', event => {
      if (event.target === dock) finish(event, true);
    });
    dock.addEventListener('pointerleave', event => {
      if (!gesture?.dragging) finish(event, true);
    });
    dock.addEventListener('click', event => {
      if (ignoreClick && event.isTrusted && event.detail > 0) {
        ignoreClick = false;
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (modified(event)) return;
      const item = event.target.closest('a[href]');
      const items = links();
      if (!items.includes(item)) return;
      for (const candidate of items) {
        candidate.classList.toggle('active', candidate === item);
        if (candidate === item) candidate.setAttribute('aria-current', 'page');
        else candidate.removeAttribute('aria-current');
      }
    }, true);
  };
});
