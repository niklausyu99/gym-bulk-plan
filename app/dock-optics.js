import {getGlassEngine, SPRINGS, lerp, stepSpring} from './vendor/onemorethink-glass.js';

const liveViews = new WeakMap();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const reducedTransparency = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)');

function loadIcon(svg, color, onload) {
  const copy = svg.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', '25');
  copy.setAttribute('height', '25');
  copy.style.color = color;
  const image = new Image();
  image.onload = onload;
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  return image;
}

// The stock OneMoreThink renderer bends the dock's own painted icons.
// The scrolling page underneath the dock stays on the browser's backdrop-filter layer.
window.BulkDockOptics = function create(dock, links, offset) {
  if (reducedMotion.matches || reducedTransparency.matches) return null;
  const engine = getGlassEngine();
  if (!engine) return null;
  liveViews.get(dock)?.();

  const canvas = document.createElement('canvas');
  canvas.className = 'bulk-dock-optics';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  dock.append(canvas);

  const viewPosition = {x: offset, v: 0};
  const open = {x: .12, v: 0};
  let destination = offset, stretch = 0, held = true;
  const neutral = getComputedStyle(dock).getPropertyValue('--ink').trim() || '#f5f5f2';
  const accent = getComputedStyle(dock).getPropertyValue('--accent').trim() || '#affa01';
  const padX = 14, padY = 14;
  const relight = () => {
    view.dirty = true;
    engine.wake();
  };
  const icons = links.map(link => ({
    back: loadIcon(link.querySelector('svg'), neutral, relight),
    front: loadIcon(link.querySelector('svg'), accent, relight)
  }));
  function cleanup() {
    if (liveViews.get(dock) !== cleanup) return;
    liveViews.delete(dock);
    delete dock.dataset.opticalLens;
    engine.remove(view);
    canvas.remove();
  }

  const view = {
    canvas, ctx, visible: true, dirty: true,
    step(dt, still) {
      if (still || !dock.isConnected) {
        cleanup();
        return false;
      }
      const moving = stepSpring(viewPosition, destination, held ? SPRINGS.drag : SPRINGS.slide, dt);
      const growing = stepSpring(open, held ? 1 : 0, SPRINGS.press, dt);
      if (!held && !moving && !growing && !engine.lit(view)) cleanup();
      return moving || growing;
    },
    lens() {
      const bounds = dock.getBoundingClientRect();
      const width = dock.clientWidth, height = dock.clientHeight;
      const track = (width - 10) / links.length;
      const tall = height - 10;
      if (track < 10 || tall < 10) return null;
      const expansion = Math.max(0, Math.min(1, open.x));
      const x = padX + 5 + track * (viewPosition.x + .5);
      const y = padY + height / 2;
      return {
        left: -padX, top: -padY, width: width + 2 * padX, height: height + 2 * padY,
        unit: tall / 80, cx: x, cy: y, hx: track / 2 * (1 + expansion * .13 + stretch),
        hy: tall / 2 * (1 + expansion * .34), radius: 999, bodyX: 0,
        color: [.16, .20, .12], surface: [.08, .09, .08], edgeClear: 0,
        bevel: 42, shadow: .12, shadowSoftness: 18, shadowOffset: 7, strength: expansion,
        screenX: bounds.left + (x - padX) * bounds.width / width,
        screenY: bounds.top + (y - padY) * bounds.height / height,
        scale: bounds.width / width,
        cursorLight: true,
        refraction: {
          paint(back, front) {
            const shade = back.createLinearGradient(0, padY, 0, padY + height);
            shade.addColorStop(0, '#252922');
            shade.addColorStop(1, '#101210');
            back.fillStyle = shade;
            back.fillRect(0, 0, width + 2 * padX, height + 2 * padY);
            icons.forEach((pair, index) => {
              const left = padX + 5 + (index + .5) * track - 12.5;
              if (pair.back.complete && pair.back.naturalWidth) back.drawImage(pair.back, left, y - 12.5, 25, 25);
              if (pair.front.complete && pair.front.naturalWidth) front.drawImage(pair.front, left, y - 12.5, 25, 25);
            });
          },
          refract: lerp(5, 28, expansion), magnify: .10 * expansion, dispersion: .15 * expansion,
          blurCenter: lerp(.35, 0, expansion), blurEdge: lerp(1.4, .8, expansion), frost: lerp(.6, .025, expansion)
        }
      };
    },
    drawn() { dock.dataset.opticalLens = ''; },
    lost: cleanup
  };

  liveViews.set(dock, cleanup);
  engine.add(view);
  engine.wake();
  return {
    move(next, velocityStretch) {
      destination = next;
      stretch = velocityStretch * .5;
      engine.wake();
    },
    settle(next, flash) {
      held = false;
      destination = next;
      stretch = 0;
      if (flash) engine.light(view, {brief: true});
      engine.wake();
    }
  };
};

let activeRange;
document.addEventListener('pointerdown', event => {
  const input = event.target.closest?.('input.glass-range');
  if (!input || input.disabled || event.button !== 0 || activeRange
    || reducedMotion.matches || reducedTransparency.matches) return;

  const engine = getGlassEngine();
  const host = input.parentElement;
  if (!engine || !host) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'bulk-range-optics';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  host.append(canvas);

  const pad = 13, open = {x: .10, v: 0};
  const ink = getComputedStyle(input).getPropertyValue('--accent').trim() || '#affa01';
  const track = getComputedStyle(input).getPropertyValue('--line').trim() || '#3b3b3b';
  let held = true;
  const wake = () => {
    view.repaint = true;
    engine.wake();
  };
  function cleanup() {
    if (activeRange?.view !== view) return;
    activeRange = undefined;
    delete input.dataset.opticalThumb;
    input.removeEventListener('input', wake);
    engine.remove(view);
    canvas.remove();
  }
  const view = {
    canvas, ctx, visible: true, dirty: true,
    step(dt, still) {
      if (still || !input.isConnected) {
        cleanup();
        return false;
      }
      const moving = stepSpring(open, held ? 1 : 0, SPRINGS.press, dt);
      if (!held && !moving) cleanup();
      return moving;
    },
    lens() {
      const bounds = input.getBoundingClientRect();
      const parent = host.getBoundingClientRect();
      const width = bounds.width, height = bounds.height;
      const min = Number(input.min || 0), max = Number(input.max || 100);
      if (width <= 26 || height <= 0 || max <= min) return null;
      const portion = Math.max(0, Math.min(1, (input.valueAsNumber - min) / (max - min)));
      const x = pad + 13 + (width - 26) * portion;
      const y = pad + height / 2;
      const expansion = Math.max(0, Math.min(1, open.x));
      return {
        left: bounds.left - parent.left - pad, top: bounds.top - parent.top - pad,
        width: width + 2 * pad, height: height + 2 * pad, unit: .38,
        cx: x, cy: y, hx: lerp(13, 21, expansion), hy: lerp(13, 15, expansion),
        radius: 999, bodyX: 0, bevel: 34, shadow: .14, shadowSoftness: 12, shadowOffset: 4,
        strength: expansion, surface: [.11, .11, .11], color: [.21, .24, .17], edgeClear: 0,
        screenX: bounds.left + x - pad, screenY: bounds.top + y - pad, cursorLight: true,
        refraction: {
          paint(back) {
            back.fillStyle = '#1c1c1c';
            back.fillRect(0, 0, width + 2 * pad, height + 2 * pad);
            back.fillStyle = track;
            back.fillRect(pad, y - 3, width, 6);
            back.fillStyle = ink;
            back.fillRect(pad, y - 3, x - pad, 6);
          },
          refract: lerp(5, 24, expansion), magnify: .10, dispersion: .14 * expansion,
          blurCenter: .15, blurEdge: .8, frost: lerp(.5, .025, expansion)
        }
      };
    },
    drawn() { input.dataset.opticalThumb = ''; },
    lost: cleanup
  };
  activeRange = {view, pointer: event.pointerId, release() { held = false; engine.wake(); }};
  input.addEventListener('input', wake);
  engine.add(view);
  engine.wake();
}, {passive: true});

function releaseRange(event) {
  if (activeRange && event.pointerId === activeRange.pointer) activeRange.release();
}
document.addEventListener('pointerup', releaseRange, true);
document.addEventListener('pointercancel', releaseRange, true);
