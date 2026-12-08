(() => {
  'use strict';

  let status = '检查中', ready = false, registration;
  let checking = false, lastCheck = 0, applying = false, updating = false, reloadAvailable = false;
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

  const paint = () => {
    for (const element of document.querySelectorAll('[data-offline-detail]')) element.textContent = status;
  };
  const announce = () => {
    window.BulkOffline = {ready, status, standalone};
    paint();
  };
  const showUpdate = () => {
    const notice = document.querySelector('#update-notice');
    if (!notice.hidden) return;
    notice.hidden = false;
    notice.innerHTML = '<span>有新版本，记录会保留</span><button type="button" id="apply-app-update">更新</button>';
    const button = notice.querySelector('button');
    const label = notice.querySelector('span');
    button.addEventListener('click', async () => {
      if (applying || (!registration?.waiting && !reloadAvailable)) return;
      const draftFields = '#food-name, #food-k, #food-p, #food-c, #food-f, #food-fi, #weight-value';
      const unfinished = [...document.querySelectorAll(draftFields)].some(input => input.value.trim());
      if (unfinished || document.querySelector('dialog[open]') || window.BulkPlan?.hasUnsavedSettings?.()) {
        label.textContent = '先完成当前输入，再更新';
        return;
      }
      applying = true;
      if (window.BulkPlan?.flush && !await window.BulkPlan.flush()) {
        applying = false;
        label.textContent = '记录尚未保存，请先导出备份';
        return;
      }
      if (reloadAvailable) location.reload();
      else if (registration?.waiting) {
        updating = true;
        registration.waiting.postMessage({type: 'ACTIVATE_UPDATE'});
      } else applying = false;
    });
  };

  async function checkUpdate(force = false) {
    if (!registration || !navigator.onLine || document.visibilityState === 'hidden' || checking
      || (!force && Date.now() - lastCheck < 60000)) return;
    checking = true;
    lastCheck = Date.now();
    try {
      await registration.update();
      if (registration.waiting) showUpdate();
    } catch {
      // The installed shell stays available if the connection drops.
    } finally {
      checking = false;
    }
  }

  window.addEventListener('bulkplan-render', paint);
  window.addEventListener('online', paint);
  window.addEventListener('offline', paint);

  if (!('serviceWorker' in navigator) || !window.isSecureContext) {
    status = '离线暂不可用，请保持联网';
    announce();
    return;
  }

  if (local && !new URLSearchParams(location.search).has('offline')) {
    status = '尚未准备离线内容，请保持联网';
    announce();
    return;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkUpdate();
  });
  window.addEventListener('pageshow', () => void checkUpdate());
  window.addEventListener('online', () => void checkUpdate());
  window.addEventListener('bulkplan-check-update', () => void checkUpdate(true));

  let controller = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const next = navigator.serviceWorker.controller;
    if (next && controller && next !== controller) {
      reloadAvailable = true;
      if (updating) location.reload();
      else showUpdate();
    }
    controller = next;
  });

  navigator.serviceWorker.register('sw.js', {scope: './', updateViaCache: 'none'}).then(async registered => {
    registration = registered;
    if (registered.waiting) showUpdate();
    registered.addEventListener('updatefound', () => {
      const worker = registered.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && registered.waiting && navigator.serviceWorker.controller) showUpdate();
      });
    });
    await navigator.serviceWorker.ready;
    ready = true;
    status = '内容已保存，可离线打开';
    announce();
    void checkUpdate();
  }).catch(() => {
    status = '离线准备未完成，联网后重新打开再试';
    announce();
  });

  announce();
})();
