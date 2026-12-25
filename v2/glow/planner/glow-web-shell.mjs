// Telegram launches the main Web App for every account. The personal origin
// validates initData again before loading its own shell, APIs and local storage.
const ownerOrigin = 'https://wualentin-coder.github.io';
const personalEntry = 'https://flow.woosport.ru/personal/';

export function personalLaunch(location, tg) {
  if (location.origin !== ownerOrigin || !location.pathname.startsWith('/soroka-app/v2/') || !tg?.initData) return null;
  const source = new URLSearchParams(location.hash.slice(1));
  const params = new URLSearchParams({ tgWebAppData: tg.initData });
  for (const key of ['tgWebAppVersion', 'tgWebAppPlatform', 'tgWebAppThemeParams', 'tgWebAppFullscreen']) {
    if (source.has(key)) params.set(key, source.get(key));
  }
  if (!params.has('tgWebAppVersion') && tg.version) params.set('tgWebAppVersion', tg.version);
  if (!params.has('tgWebAppPlatform') && tg.platform) params.set('tgWebAppPlatform', tg.platform);
  // Only the fixed HTTPS destination is allowed. Never put credentials in a query string.
  return personalEntry + '#' + params;
}

function preventZoom() {
  const capture = { capture: true, passive: false };
  const cancel = event => { if (event.cancelable) event.preventDefault(); };
  document.addEventListener('gesturestart', cancel, capture);
  document.addEventListener('gesturechange', cancel, capture);
  document.addEventListener('touchmove', event => {
    if (event.touches.length > 1) cancel(event);
  }, capture);
  document.addEventListener('wheel', event => { if (event.ctrlKey) cancel(event); }, capture);
}

function connectTelegram(tg, root) {
  const supported = version => typeof tg.isVersionAtLeast !== 'function' || tg.isVersionAtLeast(version);
  const pixels = value => Math.max(0, Number(value) || 0) + 'px';
  // The device cutout and Telegram's own buttons are two separate rows. Clients can
  // report either one late or as zero, so CSS adds them up and keeps a floor for each.
  const syncInsets = () => {
    const safe = tg.safeAreaInset || {};
    const content = tg.contentSafeAreaInset || {};
    for (const side of ['top', 'bottom', 'left', 'right']) {
      root.style.setProperty('--flow-safe-' + side, pixels(safe[side]));
      root.style.setProperty('--flow-content-' + side, pixels(content[side]));
    }
    root.toggleAttribute('data-flow-fullscreen', !!tg.isFullscreen);
  };
  const { width = 0, height = 0 } = window.screen || {};
  root.toggleAttribute('data-flow-notch', tg.platform === 'ios' && Math.min(width, height) < 500 && Math.max(width, height) >= 812);
  tg.onEvent?.('fullscreenChanged', () => {
    for (const name of ['web_app_request_safe_area', 'web_app_request_content_safe_area']) {
      try { window.Telegram.WebView?.postEvent?.(name); } catch { /* optional */ }
    }
  });
  for (const name of ['safeAreaChanged', 'contentSafeAreaChanged', 'fullscreenChanged', 'fullscreenFailed', 'viewportChanged']) {
    tg.onEvent?.(name, syncInsets);
  }
  syncInsets();
  try { tg.ready?.(); } catch { /* optional */ }
  try { if (supported('6.1')) tg.setHeaderColor?.('#0a0811'); } catch { /* old client */ }
  // Вокруг страницы Telegram красит сам, по умолчанию в серый своей темы.
  try { if (supported('6.1')) tg.setBackgroundColor?.('#060608'); } catch { /* old client */ }
  try { if (supported('7.10')) tg.setBottomBarColor?.('#060608'); } catch { /* old client */ }
  try { if (supported('7.7')) tg.disableVerticalSwipes?.(); } catch { /* optional */ }
  try { if (!tg.isFullscreen) tg.expand?.(); } catch { /* optional */ }
  try {
    if (supported('8.0') && !tg.isFullscreen && tg.requestFullscreen) tg.requestFullscreen();
  } catch { /* Already expanded for clients that cannot enter fullscreen. */ }
  return supported('6.1') ? tg.BackButton : null;
}

export function edgeIntent(start, end) {
  const dx = (end.clientX - start.x) * start.direction;
  const dy = Math.abs(end.clientY - start.y);
  if (dx < -8 || (dy > 10 && dy >= Math.abs(dx))) return 'cancel';
  if (dx > 10 && dx > dy * 1.6) return dx >= 58 ? 'back' : 'drag';
  return 'pending';
}

function edgeSwipe(canBack, back) {
  let start;
  const cancel = () => { start = null; };
  const opts = { capture: true, passive: false };
  const skip = 'input, textarea, select, [contenteditable="true"], [role="slider"], canvas, video, iframe, .leaflet-container, [data-no-back-swipe]';
  document.addEventListener('touchstart', event => {
    cancel();
    if (event.touches.length !== 1 || !canBack() || event.target.closest?.(skip)) return;
    const { clientX: x, clientY: y, identifier } = event.touches[0];
    const direction = x <= 24 ? 1 : x >= innerWidth - 24 ? -1 : 0;
    if (!direction) return;
    for (let node = event.target; node && node !== document.body; node = node.parentElement) {
      if (node.scrollWidth > node.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(node).overflowX)) return;
    }
    start = { x, y, direction, identifier };
  }, { capture: true, passive: true });
  document.addEventListener('touchmove', event => {
    if (!start) return;
    if (event.touches.length !== 1 || event.touches[0].identifier !== start.identifier) return cancel();
    const intent = edgeIntent(start, event.touches[0]);
    if (intent === 'cancel') return cancel();
    if (intent === 'drag' || intent === 'back') {
      if (event.cancelable) event.preventDefault();
    }
  }, opts);
  document.addEventListener('touchend', event => {
    const swipe = start;
    cancel();
    if (!swipe || event.touches.length) return;
    const last = event.changedTouches[0];
    if (last?.identifier !== swipe.identifier || edgeIntent(swipe, last) !== 'back') return;
    if (event.cancelable) event.preventDefault();
    back();
  }, opts);
  document.addEventListener('touchcancel', cancel, true);
  window.addEventListener('blur', cancel);
  return cancel;
}

// iOS 26.3–27 gives a home screen app with a translucent status bar a page shorter than the screen by the
// height of that bar, and paints the rest at the bottom itself (WebKit bugs 313800, 301994).
// Returns null while the answer is unclear, for example when the keyboard is open.
export function shortPage({ standalone, screen, width, height, top }) {
  if (!standalone || width > height) return false;
  const lost = Math.max(screen.width, screen.height) - height;
  if (Math.abs(lost) <= 2) return false;
  return top >= 40 ? (Math.abs(lost - top) <= 6 ? true : null) : false;
}

function watchPageHeight(root) {
  const probe = document.createElement('i');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top,0px)';
  document.body.append(probe);
  const sync = () => {
    const short = shortPage({ standalone: navigator.standalone === true, screen: window.screen, width: innerWidth, height: innerHeight,
      top: parseFloat(getComputedStyle(probe).paddingTop) || 0 });
    if (short !== null) root.toggleAttribute('data-flow-short', short);
  };
  window.addEventListener('resize', sync);
  window.addEventListener('pageshow', sync);
  sync();
}

export function connectGlowWeb({state, openTab}) {
  const root = document.documentElement;
  // Some launch buttons carry no initData. Telegram still draws its controls over the page.
  const host = window.Telegram?.WebApp;
  const tg = host && (host.initData || (host.platform && host.platform !== 'unknown')) ? host : null;
  if (!tg && window.SorokaAndroid) return; // The native app dispatches its own Back.
  root.dataset.flowWeb = 'true';
  if (navigator.standalone === true) watchPageHeight(root);
  preventZoom();
  if (tg && location.origin === ownerOrigin) {
    window.addEventListener('flow:telegram-denied', () => {
      if (root.dataset.glowPlan !== 'loading') return;
      const url = personalLaunch(location, tg);
      if (url) {
        location.replace(url);
        root.dataset.flowRedirect = 'personal';
      }
    }, { once: true });
  }
  const button = tg && connectTelegram(tg, root);
  const phone = document.querySelector('#phone');
  const tabs = ['plan'];
  const layer = () => phone.matches('.assisting, .star-fan-stay') ||
    phone.querySelector('[role="dialog"].on, #imenu.on, #isl.open, dialog[open]');
  const canBack = () => !!(state().sub || state().tab !== 'plan' || layer());
  let shown = false;
  const sync = () => {
    const { tab, sub } = state();
    if (!sub && tab && tab !== tabs.at(-1)) {
      const seen = tabs.indexOf(tab);
      if (seen >= 0) tabs.length = seen + 1;
      else tabs.push(tab);
    }
    const active = canBack();
    if (button && shown !== active) {
      shown = active;
      if (active) button.show(); else button.hide();
    }
    if (!button && active && !history.state?.flowBack) {
      try { history.pushState({ ...history.state, flowBack: true }, ''); } catch { /* restricted webview */ }
    }
  };
  function back() {
    cancelSwipe();
    // Dispatch through the same sheet, editor, workout and screen handlers as Android.
    const event = new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true });
    if (document.dispatchEvent(event) && !state().sub && !layer() && state().tab !== 'plan') {
      openTab(tabs.at(-2) || 'plan');
    }
    sync();
  }
  const cancelSwipe = edgeSwipe(canBack, back);
  if (button) button.onClick(back);
  else window.addEventListener('popstate', () => { if (canBack()) back(); });
  const watch = new MutationObserver(sync);
  watch.observe(phone, { attributes: true, attributeFilter: ['class'] });
  for (const el of phone.querySelectorAll('#env, #head, [role="dialog"], #imenu, #isl')) {
    watch.observe(el, { attributes: true, attributeFilter: ['data-tab', 'class', 'open'] });
  }
  window.addEventListener('flow:booted', sync);
  sync();
}
