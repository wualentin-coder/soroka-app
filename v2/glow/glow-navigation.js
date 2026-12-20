(() => {
  'use strict';

  let transition = null;
  let blurFrame = 0;
  let contentSlide = null;
  const originalSwap = swap;
  const originalBlur = blurPulse;
  const android = document.documentElement.dataset.glowAndroid === 'true';
  const stableMotion = android || document.documentElement.dataset.glowRelease === 'true';
  const calm = () => reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const practiceVisual = document.documentElement.dataset.glowPractice === 'prototype';
  const practiceRoute = id => practiceVisual && (id === 'practice' || SUBS[id] === 'practice');
  let prototypeTransition = false;

  const screens = () => phone.querySelectorAll('main > .screen');
  const CACHEABLE_TABS = new Set(['plan', 'saved', 'more']);
  const dirtyTabs = new Set(CACHEABLE_TABS);
  window.glowMarkTabsDirty = ids => {
    for (const tab of ids || CACHEABLE_TABS) dirtyTabs.add(tab);
  };
  window.glowMarkTabClean = id => {
    dirtyTabs.delete(id);
  };
  function focusScreen(id) {
    if (id === 'enrun') phone.classList.add('enrun-on');
    else phone.classList.remove('enrun-on');
    for (const screen of screens()) {
      const inactive = screen.dataset.s !== id;
      if (screen.inert !== inactive) screen.inert = inactive;
    }
  }
  focusScreen(curId());

  const layers = Array.from(phone.querySelectorAll('[role="dialog"], #imenu'));
  const head = document.querySelector('#head');
  const topLayer = () => layers.filter(layer => layer.classList.contains('on'))
    .sort((a, b) => Number(getComputedStyle(b).zIndex) - Number(getComputedStyle(a).zIndex)).at(0);
  const focusLayer = () => {
    const layer = topLayer();
    return layer?.matches('#fsheet.pv') ? layer.querySelector('#fpv') : layer;
  };
  const focusTargets = layer => Array.from(layer.querySelectorAll(
    'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex]'
  )).filter(node => node.tabIndex >= 0 && !node.closest('[inert]') && node.getClientRects().length &&
    getComputedStyle(node).visibility === 'visible');

  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const layer = focusLayer();
    if (!layer) return;
    const targets = focusTargets(layer);
    const index = targets.indexOf(document.activeElement);
    if (index < 0 || (event.shiftKey ? index === 0 : index === targets.length - 1)) {
      event.preventDefault();
      (event.shiftKey ? targets.at(-1) : targets[0])?.focus({ preventScroll: true });
    }
  }, true);
  const floatingBars = [
    ['#egBar', 'egchatting'], ['#ntool', 'noting'], ['#lbar', 'listing'],
    ['#mnbar', 'marnewing'], ['#rcbar', 'recipeing'],
  ].map(([selector, mode]) => [document.querySelector(selector), mode]);
  const dock = document.querySelector('#dock');
  const backButton = document.querySelector('#back');
  const envEl = document.querySelector('#env');
  const setInert = (el, val) => { if (el && el.inert !== val) el.inert = val; };
  function syncFloatingFocus() {
    const isSub = head.classList.contains('sub');
    const moreHead = envEl?.dataset.tab === 'more';
    if (head?.classList?.remove && head.classList.contains('more-head') !== moreHead) {
      if (moreHead) head.classList.add('more-head');
      else head.classList.remove('more-head');
    }
    setInert(head, !isSub && !moreHead);
    setInert(backButton, !isSub);
    for (const [bar, mode] of floatingBars) setInert(bar, !phone.classList.contains(mode));
    setInert(dock, phone.matches('.coding, .cooking, .recipeing, .marnewing, .listing, .noting, .kbon, .egchatting, .egfocus'));
  }
  const focusObserver = new MutationObserver(syncFloatingFocus);
  for (const element of [phone, head]) focusObserver.observe(element, { attributes: true, attributeFilter: ['class'] });
  if (envEl) focusObserver.observe(envEl, { attributes: true, attributeFilter: ['data-tab'] });
  syncFloatingFocus();

  // AppActivity dispatches Escape on document and checks defaultPrevented
  // before falling back to WebView history or closing the activity.
  const closeNativeLayer = {
    fsheet() {
      const previewBack = document.querySelector('#fsheet.pv [data-pvback]');
      if (previewBack) previewBack.click(); else closeFS();
    },
    sySheet: () => document.querySelector('#syscrim').click(),
    addSheet: () => document.querySelector('#ascrim').click(),
    fnSheet: () => document.querySelector('#fnscrim').click(),
    codev: () => closeCode(), cook: () => closeCook(), sheet: () => asst(false),
    imenu: () => window.imenu(false),
  };
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const layer = topLayer();
    const dismiss = layer && closeNativeLayer[layer.id];
    if (dismiss) dismiss();
    else if (S.sub) {
      if (event.target !== document) {
        const target = event.target;
        if (target?.isContentEditable || target?.matches?.('input, textarea, select')) return;
      }
      document.querySelector('#back').click();
    }
    else return;
    event.preventDefault();
  });

  const style = document.createElement('style');
  style.textContent = `
    /* Opening a dialog and focusing its field happen in the same input event. */
    #phone > :is([role="dialog"]:not(#asx), #imenu):not(.on) {
      interactivity: inert;
      visibility: hidden;
      box-shadow: none !important;
      transition: transform .36s var(--ease), opacity .28s, visibility 0s linear .36s;
    }
    #phone > :is([role="dialog"]:not(#asx), #imenu).on {
      visibility: visible;
      transition: transform .36s var(--ease), opacity .28s, visibility 0s;
    }
    .ev:not(.open) .more { visibility: hidden; }
    .phone.glow-transitioning:not(.calm) .screen.on { filter: url(#mbx); }
    .phone:not(.calm) .glow-motion-card { filter: url(#glow-card-smear); }
    html[data-glow-android] #phone:not(.calm) .glow-motion-card { filter: url(#glow-card-smear) !important; }
    .phone .screen.glow-leaving { visibility: visible; pointer-events: none; z-index: 1; }
    .phone .screen.on.glow-sliding { z-index: 2; }
    /* Телефон: бесконечные анимации грани (--ang), блика (--sx) и ореола пересчитывали стили
       каждого стекла каждый кадр, а зерно поверх экрана (mix-blend) заставляло заново размывать
       все стёкла — в покое основной поток был занят ~60% времени, и нажатия ждали. Анимации
       стоят на паузе: у каждого стекла своя фаза (--rd), вид тот же; касание подсвечивает как раньше. */
    html:is([data-glow-android="true"], [data-glow-release="true"]) #phone :is(.glass, .agc[data-glow-rim], .plate-w)::before,
    html:is([data-glow-android="true"], [data-glow-release="true"]) #phone :is(.glass, .plate-w)::after,
    html:is([data-glow-android="true"], [data-glow-release="true"]) :is(.halo, .cat .cg),
    html:is([data-glow-android="true"], [data-glow-release="true"]) .isl::before,
    html:is([data-glow-android="true"], [data-glow-release="true"]) .grain { animation-play-state: paused !important; }
  `;
  document.head.append(style);

  // The calendar and screen transitions share the same horizontal SVG blur.
  blurPulse = (peak, duration) => {
    cancelAnimationFrame(blurFrame);
    if (stableMotion || reduce || !mbK) {
      mbB.setAttribute('stdDeviation', '0 0');
      return;
    }
    if (practiceVisual && (prototypeTransition || practiceRoute(curId()))) return originalBlur(peak, duration);
    const start = performance.now();
    const strength = peak * mbK;
    function frame(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / duration));
      const radius = strength * (1 - progress) ** 2;
      mbB.setAttribute('stdDeviation', `${radius.toFixed(2)} 0`);
      if (progress < 1) blurFrame = requestAnimationFrame(frame);
    }
    frame(start);
  };

  function currentFrame(screen) {
    const { opacity, transform } = getComputedStyle(screen);
    return { opacity, transform };
  }

  function finish(run) {
    if (transition !== run) return;
    transition = null;
    clearTimeout(run.leaveTimer);
    clearTimeout(run.finishTimer);
    run.from.classList.remove('on');
    run.outgoing.cancel();
    run.incoming.cancel();
    phone.classList.remove('glow-transitioning');
  }

  // Apply the horizontal kernel only to visible card-sized surfaces. A filter
  // on the scroll container also re-rasterizes the backdrop and the whole page.
  function movingCards(surface, limit, deck) {
    const viewport = phone.getBoundingClientRect();
    const cards = [];
    function visit(parent) {
      for (const node of parent.children) {
        if (cards.length >= limit) break;
        if (node === deck || node.matches('canvas, video, iframe, dialog, [hidden]')) continue;
        const box = node.getBoundingClientRect();
        if (!box.width || !box.height || box.bottom <= viewport.top || box.top >= viewport.bottom) continue;
        if (node.contains(deck) || box.height > Math.min(220, viewport.height * .38)) visit(node);
        else if (box.width > 14 && box.height > 12) cards.push(node);
      }
    }
    visit(surface);
    return cards;
  }

  function slideContent(surface, direction, { screen = false, outgoing = null } = {}) {
    contentSlide?.cancel();
    if (calm() || !direction) return null;
    const radius = document.getElementById('glow-card-radius');
    const deck = android ? surface.querySelector('#deck') : null;
    const outgoingDeck = android && outgoing ? outgoing.querySelector('#deck') : null;
    // Без размытия карточек: SVG-фильтр на стекле отключал его backdrop-filter, и после
    // перехода грани и блики появлялись рывком; к тому же перед переходом мерились все блоки.
    const canBlur = !stableMotion && mbK && radius && (!android || screen);
    const leavingCards = canBlur && outgoing ? movingCards(outgoing, android ? 2 : 12, outgoingDeck) : [];
    const cards = canBlur
      ? [...leavingCards, ...movingCards(surface, (android ? 4 : 24) - leavingCards.length, deck)] : [];
    const peak = android ? Math.min(9, mbK * 6) : Math.min(16, mbK * 9);
    const blurDuration = outgoing ? 520 : android ? 185 : 250;
    const distance = outgoing ? 42 : android ? 78 : 46;
    const options = outgoing ? { duration: 240, easing: 'cubic-bezier(.19,1,.22,1)' } : { duration: android ? 440 : 370,
      easing: android ? 'cubic-bezier(.22,.65,.26,1)' : 'cubic-bezier(.16,.76,.24,1)' };

    function animateScreen(region, regionDeck, from, to, startOpacity, endOpacity, timing) {
      // Move the 3D cards independently and keep their own transforms.
      const parts = regionDeck ? [...region.children].filter(child => !child.contains(regionDeck)) : [region];
      const frames = (property, start, end) => startOpacity == null
        ? [{ [property]: start }, { [property]: end }]
        : [{ [property]: start, opacity: startOpacity }, { [property]: end, opacity: endOpacity }];
      const animations = parts.map(part => part.animate(frames('transform',
        from ? `translateX(${from}px)` : 'none', to ? `translateX(${to}px)` : 'none'), timing));
      if (regionDeck) for (const card of regionDeck.children) animations.push(card.animate(frames('translate',
        `${Math.sign(from) * Math.min(Math.abs(from), 52)}px 0`,
        `${Math.sign(to) * Math.min(Math.abs(to), 52)}px 0`), timing));
      return animations;
    }

    // Keep the new screen visible if the previous 3D deck has not composited yet.
    const startOpacity = outgoing ? (android ? .55 : 0) : null;
    const incoming = animateScreen(surface, deck, direction * distance, 0, startOpacity, 1, options);
    const leaving = outgoing ? animateScreen(outgoing, outgoingDeck, 0, -70 * direction, 1, 0,
      { duration: 155, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }) : [];
    const animations = [...incoming, ...leaving];
    const slidingScreen = screen ? surface.closest('.screen') ?? surface : surface;
    let frame = 0;
    function hideOutgoing() {
      if (!outgoing) return;
      outgoing.classList.remove('glow-leaving');
      leaving.forEach(animation => animation.cancel());
    }
    function clearBlur() {
      cancelAnimationFrame(frame);
      for (const card of cards) card.classList.remove('glow-motion-card');
      radius?.setAttribute('stdDeviation', '0 0');
    }
    function finish() {
      if (contentSlide !== run) return;
      contentSlide = null;
      clearBlur();
      hideOutgoing();
      slidingScreen.classList.remove('glow-sliding');
    }
    const run = { cancel() { finish(); animations.forEach(animation => animation.cancel()); } };
    contentSlide = run;
    slidingScreen.classList.add('glow-sliding');
    if (outgoing) {
      outgoing.classList.add('glow-leaving');
      Promise.allSettled(leaving.map(animation => animation.finished)).then(() => {
        if (contentSlide === run) hideOutgoing();
      });
    }
    if (cards.length && incoming.length) {
      for (const card of cards) card.classList.add('glow-motion-card');
      const update = () => {
        const progress = Math.min(1, Number(incoming[0].currentTime) / blurDuration);
        if (progress >= 1 || calm() || !mbK) { clearBlur(); return; }
        radius.setAttribute('stdDeviation', `${(peak * (1 - progress) ** (outgoing ? 2 : 1.5)).toFixed(2)} 0`);
        frame = requestAnimationFrame(update);
      };
      update();
    }
    Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
    return run;
  }

  if (stableMotion) {
    window.glowSlide = slideContent;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) contentSlide?.cancel();
    });
  }

  // Writing scrollTop forces a synchronous style and layout pass of the whole app
  // inside the tap (about 90 ms at 4x CPU, before the first frame of the slide).
  // Scroll events report each screen's offset while layout is already clean.
  const screenTops = new WeakMap();
  phone.addEventListener('scroll', event => {
    const screen = event.target;
    if (screen.classList?.contains('screen')) screenTops.set(screen, screen.scrollTop);
  }, { capture: true, passive: true });
  const scrollToTop = screen => {
    if (screenTops.get(screen) > 0) screen.scrollTop = 0;
    screenTops.set(screen, 0);
  };
  window.glowScreenScrollTop = screen => screenTops.get(screen) ?? 0;
  // A screen always opens at the top. Reset the one just left once its slide is
  // over and the app is idle, so returning to it does not pay for that pass.
  const idle = window.requestIdleCallback ? task => requestIdleCallback(task, { timeout: 1500 }) : task => setTimeout(task, 300);
  const resetWhenHidden = screen => setTimeout(() => idle(() => {
    if (!screen.classList.contains('on') && !screen.classList.contains('glow-leaving')) scrollToTop(screen);
  }), 650);

  swap = (fromId, id, direction) => {
    const from = document.querySelector(`.screen[data-s="${fromId}"]`);
    const target = document.querySelector(`.screen[data-s="${id}"]`);
    focusScreen(id);
    if (stableMotion) {
      contentSlide?.cancel();
      const filmPage = id === 'film' || fromId === 'film' ||
        (id === 'savedCat' && S.cat === 'movies') || (fromId === 'savedCat' && from?.querySelector('#deck'));
      const cacheable = fromId !== id && CACHEABLE_TABS.has(id) &&
        target?.dataset?.glowPainted === '1' && !dirtyTabs.has(id) &&
        !(id === 'saved' && target.querySelector?.('#q')?.value);
      if (!cacheable) target?.classList.add('glow-painting');
      const to = cacheable ? target : paint(id);
      if (!cacheable && target && CACHEABLE_TABS.has(id)) {
        target.dataset.glowPainted = '1';
        dirtyTabs.delete(id);
      }
      scrollToTop(to);
      setHead(id, filmPage || calm() ? 0 : direction);
      for (const screen of screens()) if (screen !== to && screen.classList.contains('on')) screen.classList.remove('on');
      if (!to.classList.contains('on')) to.classList.add('on');
      target?.classList.remove('glow-painting');
      if (!filmPage && from !== to) slideContent(to, direction, { screen: true, outgoing: from });
      if (from && from !== to && screenTops.get(from) > 0) resetWhenHidden(from);
      return;
    }
    if (practiceRoute(fromId) || practiceRoute(id)) {
      if (transition) finish(transition);
      prototypeTransition = true;
      try { return originalSwap(fromId, id, direction); }
      finally { prototypeTransition = false; }
    }
    const outgoingStart = transition ? currentFrame(from) : { opacity: 1, transform: 'none' };
    const incomingStart = transition && target.classList.contains('on') ? currentFrame(target)
      : { opacity: 0, transform: `translateX(${90 * direction}px)` };
    const to = paint(id);
    scrollToTop(to);
    setHead(id, direction);
    if (from === to) {
      to.classList.add('on');
      return;
    }

    if (transition) finish(transition);
    phone.classList.add('glow-transitioning');

    const outgoing = from.animate([outgoingStart, { opacity: 0, transform: `translateX(${-70 * direction}px)` }],
      { duration: 360, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    const incoming = to.animate([incomingStart, { opacity: 1, transform: 'none' }],
      { duration: 620, easing: 'cubic-bezier(.19,1,.22,1)', fill: 'backwards' });
    const startTime = document.timeline.currentTime;
    outgoing.startTime = incoming.startTime = startTime;
    to.classList.add('on');
    blurPulse(14, 520);
    const run = { from, outgoing, incoming };
    transition = run;
    // A delayed compositor frame must not keep old layers interactive or blurred.
    run.leaveTimer = setTimeout(() => {
      if (transition !== run) return;
      from.classList.remove('on');
      outgoing.cancel();
    }, 360);
    run.finishTimer = setTimeout(() => finish(run), 620);
  };
})();
