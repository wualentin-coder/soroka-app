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
  function focusScreen(id) {
    for (const screen of screens()) screen.inert = screen.dataset.s !== id;
  }
  focusScreen(curId());

  const sheet = document.querySelector('#sheet');
  const floatingBars = [
    ['#egBar', 'egchatting'], ['#ntool', 'noting'], ['#lbar', 'listing'],
    ['#mnbar', 'marnewing'], ['#rcbar', 'recipeing'],
  ].map(([selector, mode]) => [document.querySelector(selector), mode]);
  const dock = document.querySelector('#dock');
  function syncFloatingFocus() {
    sheet.inert = !sheet.classList.contains('on');
    for (const [bar, mode] of floatingBars) bar.inert = !phone.classList.contains(mode);
    dock.inert = phone.matches('.coding, .cooking, .recipeing, .marnewing, .listing, .noting, .kbon, .egchatting, .egfocus');
  }
  const focusObserver = new MutationObserver(syncFloatingFocus);
  for (const element of [phone, sheet]) focusObserver.observe(element, { attributes: true, attributeFilter: ['class'] });
  syncFloatingFocus();

  const style = document.createElement('style');
  style.textContent = `
    .phone.glow-transitioning:not(.calm) .screen.on { filter: url(#mbx); }
    .phone:not(.calm) .glow-slide-blur { filter: url(#mbx); }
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

  // Keep the content fully drawn. A document-sized animated SVG filter forces
  // the WebView to raster the active scroll surface again on every frame.
  function slideContent(surface, direction) {
    contentSlide?.cancel();
    if (calm() || !direction) return null;
    const animation = surface.animate(
      [{ transform: `translateX(${14 * direction}px)` }, { transform: 'none' }],
      { duration: 230, easing: 'cubic-bezier(.2,.8,.2,1)' });
    contentSlide = animation;
    const clear = () => { if (contentSlide === animation) contentSlide = null; };
    animation.finished.then(clear, clear);
    return animation;
  }

  if (stableMotion) {
    window.glowSlide = slideContent;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) contentSlide?.cancel();
    });
  }

  swap = (fromId, id, direction) => {
    const from = document.querySelector(`.screen[data-s="${fromId}"]`);
    const target = document.querySelector(`.screen[data-s="${id}"]`);
    focusScreen(id);
    if (stableMotion) {
      contentSlide?.cancel();
      const to = paint(id);
      to.scrollTop = 0;
      setHead(id, 0);
      for (const screen of screens()) if (screen !== to) screen.classList.remove('on');
      to.classList.add('on');
      if (from !== to) slideContent(to, direction);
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
    to.scrollTop = 0;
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
