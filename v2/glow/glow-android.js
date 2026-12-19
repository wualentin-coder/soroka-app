(() => {
  'use strict';

  if (!/\bAndroid\b/i.test(navigator.userAgent)) return;
  document.documentElement.dataset.glowAndroid = 'true';

  // WebView can drop the content layer when effects are composited during a layout change.
  const style = document.createElement('style');
  style.textContent = `
    #phone, #phone *, #phone *::before, #phone *::after {
      filter: none !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      mask: none !important;
      -webkit-mask: none !important;
      mix-blend-mode: normal !important;
    }
    #phone :is(.glass, .isl, .agc[data-glow-rim])::before {
      background: none;
      padding: 0;
      border: 1px solid rgba(255,255,255,.08);
      border-top-color: rgba(255,255,255,.16);
      border-right-color: color-mix(in srgb, var(--a3) 22%, transparent);
    }
    #phone .isl:is(:not([data-st="idle"]), .open)::before {
      border-color: color-mix(in srgb, var(--a3) 48%, rgba(255,255,255,.16));
      border-top-color: rgba(255,255,255,.32);
    }
    @media (prefers-reduced-motion: no-preference) {
      #phone:not(.calm, .rim-off, .kbon, .assisting) .isl:is(:not([data-st="idle"]), .open)::before {
        border: 0;
        padding: 1px;
        background: conic-gradient(from var(--ang), rgba(255,255,255,.6), transparent 22%, color-mix(in srgb, var(--a3) 82%, transparent) 52%, transparent 78%, rgba(255,255,255,.48));
        -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0) !important;
        mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0) !important;
        mask-composite: exclude !important;
        animation: rim 6s steps(144) infinite;
      }
    }
    /* Экран с колодой (Фильмы) едет по частям. Когда анимация заканчивается, WebView
       пересобирает их слои и на один кадр теряет «Смотреть», «+» и марафоны. Слои постоянные. */
    #phone main > .screen:has(#deck) > * { will-change: transform, opacity; }
    .phone .dock {
      background: linear-gradient(155deg, rgba(47,39,51,.92), rgba(18,15,24,.96) 63%, rgba(29,23,37,.94));
    }
    .phone :is(#imenu, #lbar, #ntool, #egBar, #fsheet, .glow-a-form) {
      background: linear-gradient(155deg, rgba(44,36,49,.94), rgba(18,15,24,.97) 63%, rgba(28,22,36,.95));
    }
    .phone #asx::before {
      background-color: rgba(5,4,9,.86);
    }
    .phone #sySheet:has([data-sport-finish]) {
      background: color-mix(in srgb, var(--page) 93%, transparent);
    }
    .phone #sySheet:has([data-sport-finish]) :is(.list, .sygo) {
      background: linear-gradient(148deg, rgba(255,255,255,.10), rgba(255,255,255,.05));
    }
    .phone :is(.grain, .plate-w .halo, .plate-w .fill,
      .crt .scan, .nowl i, .ev.now .chk, .chk.ready, .cat .cg, .star svg, .star .rays),
    .phone .glass::before, .phone .glass::after, .phone .agc[data-glow-rim]::before, .phone .isl::before, .phone .isl::after,
    .phone #asLock:not(.on) .aarr,
    .phone:not([data-as="listen"]) .wave i {
      animation-name: none;
    }
    .phone .grain { inset: 0; }
    .phone .blob { will-change: auto; }
    .phone .screen .in { animation-name: none; }
    .phone .screen:not(.on) { visibility: hidden; }
    /* Fading the row highlight during height changes can blank agenda rows in WebView. */
    .phone #agenda .ev::before { transition: none; }

    /* Restore the prototype rim on visible panels, using the static border during navigation. */
    @media (prefers-reduced-motion: no-preference) {
      #phone:not(.calm, .rim-off, .glow-rim-paused, .glow-transitioning, .glow-scrolling, .glow-interacting, .star-fan-open, .kbon, .assisting) .screen.on:not(.glow-sliding) [data-glow-rim]::before {
        border: 0;
        padding: 1px;
        background: var(--glass-rim);
        -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0) !important;
        mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0) !important;
        mask-composite: exclude !important;
        animation: rim 18s steps(90) infinite;
        animation-delay: var(--glow-rim-phase);
        animation-play-state: var(--glow-rim-play, running);
      }
      #phone .screen[data-glow-rim-settling] { --glow-rim-play: paused; }
    }
  `;
  document.head.append(style);

  function bindGlassRims() {
    const phone = document.querySelector('#phone');
    const screens = phone.querySelector('main.screens');
    if (!screens) return;

    const maxRims = 2;
    const visible = new Set();
    const rims = new Set();
    const measured = new WeakSet();
    const settleTimers = new WeakMap();
    let cards = new Set();

    function pauseRims(screen, duration) {
      if (!screen.hasAttribute('data-glow-rim-settling')) screen.setAttribute('data-glow-rim-settling', '');
      clearTimeout(settleTimers.get(screen));
      settleTimers.set(screen, setTimeout(() => screen.removeAttribute('data-glow-rim-settling'), duration));
    }

    const resize = new ResizeObserver(entries => {
      for (const { target } of entries) {
        const screen = target.closest('.screen.on');
        if (measured.has(target) && screen) pauseRims(screen, 320);
        measured.add(target);
      }
    });
    const visibility = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!cards.has(entry.target)) continue;
        const { width, height } = entry.boundingClientRect;
        if (entry.isIntersecting && entry.intersectionRect.height >= 24 && width >= 120 && height >= 48) {
          visible.add(entry.target);
        } else {
          visible.delete(entry.target);
        }
      }
      updateRims();
    }, { threshold: [0, .05, .2, .6] });

    function updateRims() {
      for (const card of rims) {
        if (visible.has(card)) continue;
        card.removeAttribute('data-glow-rim');
        resize.unobserve(card);
        measured.delete(card);
        rims.delete(card);
      }
      for (const [index, card] of [...cards].entries()) {
        if (rims.size >= maxRims) break;
        if (!visible.has(card) || rims.has(card)) continue;
        // An ordinary data refresh can replace a card, but should not reset the light.
        const phase = ((document.timeline.currentTime ?? 0) + index * 3700) % 18000;
        card.style.setProperty('--glow-rim-phase', `-${phase}ms`);
        card.setAttribute('data-glow-rim', '');
        resize.observe(card);
        rims.add(card);
      }
    }

    function syncCards() {
      const previous = cards;
      cards = new Set(screens.querySelectorAll('.screen.on :is(.glass:not(.glass .glass), #agc)'));
      for (const card of previous) {
        if (cards.has(card)) continue;
        visibility.unobserve(card);
        visible.delete(card);
      }
      for (const card of cards) if (!previous.has(card)) visibility.observe(card);
      updateRims();
    }

    new MutationObserver(records => {
      const screenChanged = records.some(record => record.type === 'attributes'
        ? record.target.classList.contains('screen')
        : [...record.addedNodes, ...record.removedNodes]
          .some(node => node.nodeType === 1));
      if (screenChanged) syncCards();
    }).observe(screens, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

    let scrollTimer = 0;
    let interactTimer = 0;
    const clearMotionFlags = () => {
      clearTimeout(scrollTimer); scrollTimer = 0;
      clearTimeout(interactTimer); interactTimer = 0;
      phone.classList.remove('glow-scrolling', 'glow-interacting');
    };
    phone.addEventListener('scroll', event => {
      phone.classList.add('glow-scrolling');
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrollTimer = 0; phone.classList.remove('glow-scrolling'); }, 480);
      const screen = event.target.classList?.contains('screen') ? event.target : event.target.closest?.('.screen.on');
      if (screen) pauseRims(screen, 480);
    }, { capture: true, passive: true });
    phone.addEventListener('pointerdown', () => {
      clearTimeout(interactTimer); interactTimer = 0;
      phone.classList.add('glow-interacting');
    }, { passive: true });
    const endInteraction = () => {
      clearTimeout(interactTimer);
      interactTimer = setTimeout(() => { interactTimer = 0; phone.classList.remove('glow-interacting'); }, 900);
    };
    phone.addEventListener('pointerup', endInteraction, { passive: true });
    phone.addEventListener('pointercancel', endInteraction, { passive: true });

    let suspended = false;
    const pause = () => {
      const hidden = suspended || document.hidden;
      if (hidden) clearMotionFlags();
      phone.classList.toggle('glow-rim-paused', hidden);
    };
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('flow:suspend', () => { suspended = true; pause(); });
    window.addEventListener('flow:resume', () => { suspended = false; pause(); });
    pause();
    syncCards();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const grain = document.querySelector('#phone > .grain');
    if (grain) document.querySelector('#env').append(grain);
    document.querySelector('#star animateTransform')?.remove();
    bindGlassRims();
  }, { once: true });
})();
