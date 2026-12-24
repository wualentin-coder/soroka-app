(() => {
  'use strict';

  if (!/\bAndroid\b/i.test(navigator.userAgent)) return;
  document.documentElement.dataset.glowAndroid = 'true';

  // WebView can drop the content layer when effects are composited during a layout change.
  const style = document.createElement('style');
  style.textContent = `
    #phone,
    #phone :is(.glass, .agc, .isl, .plate, .plate-w, .grain, .blob, .rays, .star, .nstar, .screen, .asx, .addsheet, .sheet, .dock, #imenu, #lbar, #ntool, #egBar, #fsheet, .cat, .ncard, .card, .ev, .ib, .btn, .chip, .daylamp, .sf-box, [role="dialog"], .halo, .nowl, .chk),
    #phone :is(.star, .nstar) svg,
    #phone .llogo svg,
    #phone :is(.glass, .agc, .isl, .plate-w, .asx, .dock, .cat, .card, .ncard, .ev, .sf-box)::before,
    #phone :is(.glass, .agc, .isl, .plate-w, .asx, .dock, .cat, .card, .ncard, .ev, .sf-box)::after {
      filter: none !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      mask: none !important;
      -webkit-mask: none !important;
      mix-blend-mode: normal !important;
    }
    html[data-glow-android] #phone .glass.addsheet {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    /* Живое размытие фона — самое дорогое для видеокарты телефона, на списках фильмов их набиралось два десятка.
       Вместо него подложка чуть плотнее. */
    #phone *, #phone ::before, #phone ::after {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    .phone :is(.pbell, .poff.up) { background-color: rgba(20,20,26,.76); }
    .phone :is(.psv, .pnhand > div) { background-color: rgba(10,9,14,.72); }
    .phone :is(.spperm, .pnteach) { background-color: rgba(9,9,13,.84); }
    .phone .anear { background-color: rgba(14,12,20,.88); }
    .phone .spig .spigm { background-color: rgba(0,0,0,.56); }
    /* Ряд марафонов доходит до края экрана, растворять его маской незачем. */
    .phone .mrow { -webkit-mask: none; mask: none; }
    #phone :is(.glass, .isl, .agc[data-glow-rim])::before {
      background: none;
      padding: 0;
      border: 1px solid rgba(255,255,255,.05);
      border-top-color: rgba(255,255,255,.13);
      border-bottom-color: rgba(255,255,255,.03);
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
    #phone main > .screen.has-deck > :nth-child(n) { will-change: transform, opacity; }
    .phone .dock {
      background: linear-gradient(172deg, rgba(255, 255, 255, .13) 0%, rgba(13, 16, 25, .82) 38%, rgba(8, 10, 17, .90) 100%);
    }
    .phone :is(#imenu, #lbar, #ntool, #egBar, #fsheet, .glow-a-form) {
      background: linear-gradient(155deg, rgba(44,36,49,.94), rgba(18,15,24,.97) 63%, rgba(28,22,36,.95));
    }
    /* Без размытия полупрозрачный лист показывал под собой чужой текст: у листов и уведомлений заливка плотная. */
    html[data-glow-android] #phone :is(#sheet, .glass.addsheet:not(:has([data-sport-finish])), .toast.glass) {
      background: linear-gradient(168deg, rgba(38,37,50,.97), rgba(17,18,26,.98) 42%, rgba(12,13,20,.98)) !important;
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
    /* Картинку пятна держит маленький холст, сам градиент остаётся в стиле: по нему рисуется свет в стёклах. */
    #env :is(.blob, .bge i)[data-texture] { background-size: 0 0 !important; background-repeat: no-repeat !important; }
    #env :is(.blob, .bge i) > canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    .phone .screen .in { animation-name: none; }
    .phone .screen:not(.on) { visibility: hidden; }
    /* Fading the row highlight during height changes can blank agenda rows in WebView. */
    .phone #agenda .ev::before { transition: none; }
    /* Кольца «Каустики» крутит calmLight(): без собственной анимации все пять лежат в одном слое. */
    #env .bgc i, #env .bgc::before { animation: none !important; }
  `;
  document.head.append(style);

  document.addEventListener('DOMContentLoaded', () => {
    const grain = document.querySelector('#phone > .grain');
    if (grain) document.querySelector('#env').append(grain);
    document.querySelector('#star animateTransform')?.remove();
    calmLight();
    lightTextures();
  }, { once: true });

  // Пять пятен света во весь экран (и девять колец «Эллипсов») занимали около 40 МБ графической памяти.
  // На текст открываемого экрана её не хватало: WebView показывал кадр с одними стёклами, а у пятен
  // оставались ровные обрезанные края.
  // Свет мягкий, поэтому каждому пятну хватает картинки 160 × 160, её растягивает видеочип.
  function lightTextures() {
    const SIZE = 160, env = document.getElementById('env'), blobs = env ? [...env.querySelectorAll('.blob, .bge i')] : [];
    if (!blobs.length) return;
    // color(srgb r g b / a) и rgb(r, g, b) с нулевой плотностью.
    const faded = color => {
      const [r, g, b] = color.replace(/^\w+\((?:srgb )?/, '').match(/[\d.]+/g);
      return color.startsWith('color(') ? `color(srgb ${r} ${g} ${b} / 0)` : `rgba(${r}, ${g}, ${b}, 0)`;
    };
    const paint = () => {
      for (const blob of blobs) {
        const image = getComputedStyle(blob).backgroundImage;
        if (!image.startsWith('radial-gradient(') || blob.dataset.texture === image) continue;
        const stops = [...image.matchAll(/((?:rgba?|color|oklab|oklch)\([^()]*\))\s*([\d.]+%)?/g)];
        if (stops.length < 2) continue;
        let canvas = blob.querySelector('canvas');
        if (!canvas) {
          canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
          canvas.setAttribute('aria-hidden', 'true');
        }
        const context = canvas.getContext('2d'), half = SIZE / 2;
        const light = context.createRadialGradient(half, half, 0, half, half, half);
        try {
          stops.forEach(([, color, place], index) => {
            const at = place ? parseFloat(place) / 100 : index / (stops.length - 1);
            // Прозрачный край берёт цвет соседа, иначе свет по краю темнеет.
            const clear = index === stops.length - 1 ? stops[index - 1][1] : !index && color === 'rgba(0, 0, 0, 0)' ? stops[1][1] : null;
            light.addColorStop(at, clear ? faded(clear) : color);
          });
        } catch { continue; }
        context.clearRect(0, 0, SIZE, SIZE);
        context.fillStyle = light;
        context.fillRect(0, 0, SIZE, SIZE);
        if (!canvas.isConnected) blob.append(canvas);
        blob.dataset.texture = image;
      }
    };
    let queued = 0;
    const later = () => { queued ||= requestAnimationFrame(() => { queued = 0; paint(); }); };
    new MutationObserver(later).observe(document.getElementById('phone'), { attributes: true, attributeFilter: ['data-pal', 'style'] });
    new MutationObserver(later).observe(env, { attributes: true, attributeFilter: ['data-bg', 'data-background-soft', 'style'] });
    paint();
  }

  // Свет фона движется медленно, а непрерывная анимация заставляет телефон собирать все слои 120 раз в секунду,
  // даже когда никто ничего не трогает: он греется, сбрасывает частоты и начинает дёргаться на прокрутке.
  // Те же анимации идут шагами, пятнадцать раз в секунду, и уступают кадры пальцу, листанию разделов и картам.
  function calmLight() {
    const STEP = 66, REST = 160, phone = document.getElementById('phone'), env = document.getElementById('env');
    if (!phone || !env || !env.getAnimations) return;
    const held = new Set();
    let timer = 0, last = 0, busy = 0, touching = false, suspended = false;
    const allowed = () => !document.hidden && !suspended && !phone.classList.contains('calm') && document.documentElement.dataset.motion !== 'off';
    // Индикаторы загрузки быстрее двух секунд остаются плавными, живые листья растений тоже.
    // Полоска этапа рендера идёт часами и каждый кадр перерисовывается, поэтому она шагает вместе со светом.
    const slow = animation => {
      const { iterations, duration } = animation.effect.getTiming();
      return animation instanceof CSSAnimation && iterations === Infinity && !animation.animationName.startsWith('pl-') &&
        (duration >= 2000 || animation.animationName === 'rqrun');
    };
    const paused = animation => animation.effect.target.closest('[data-paused], .screen:not(.on)');
    const step = now => {
      timer = 0;
      if (!allowed() || !held.size && env.dataset.bg !== 'caustic') return;
      const passed = Math.min(now - last, STEP * 2);
      last = now;
      if (!touching && now - busy > REST && !phone.querySelector('.glow-sliding, .deck:is(.shuf, .flying, .held)')) {
        for (const animation of held) {
          if (animation.playState === 'idle' || !animation.effect?.target?.isConnected) held.delete(animation);
          else if (!paused(animation)) animation.currentTime += passed * animation.playbackRate;
        }
        if (env.dataset.bg === 'caustic') turn(passed);
      }
      wake();
    };
    // Те же движения, что в bgcr и bgcm: круг за 26–44 секунды и дыхание формы туда и обратно.
    const rings = [...env.querySelectorAll('.bgc i')], SHAPES = [[46, 54, 42, 58, 55, 45, 55, 45], [60, 40, 56, 44, 40, 60, 44, 56]];
    let turned = 0;
    const turn = passed => {
      turned += passed * (env.glowRate ?? 1);
      for (const [index, ring] of rings.entries()) {
        const round = [30, 36, 44, 30, 26][index % 5] * 1000, share = turned % round / round;
        const mix = .5 - .5 * Math.cos(turned / round * Math.PI * 2);
        const radii = SHAPES[0].map((from, at) => (from + (SHAPES[1][at] - from) * mix).toFixed(2) + '%');
        ring.style.rotate = `${((index === 1 || index === 4 ? 1 - share : share) * 360).toFixed(2)}deg`;
        ring.style.scale = (1 + mix * .1).toFixed(4);
        ring.style.borderRadius = `${radii.slice(0, 4).join(' ')} / ${radii.slice(4).join(' ')}`;
      }
    };
    const wake = () => { if (!timer) timer = setTimeout(() => step(performance.now()), STEP); };
    const start = () => { if (!timer) last = performance.now(); if (allowed()) wake(); };
    const adopt = root => {
      for (const animation of root.getAnimations({ subtree: true })) {
        if (held.has(animation) || !slow(animation)) continue;
        animation.pause();
        held.add(animation);
      }
      start();
    };
    // Начало анимаций собирается в одну проверку: экран открывается сразу с десятком.
    const fresh = new Set();
    phone.addEventListener('animationstart', event => {
      if (!fresh.size) setTimeout(() => { for (const node of fresh) if (node.isConnected) adopt(node); fresh.clear(); });
      fresh.add(event.target);
    });
    const moved = () => { busy = performance.now(); };
    phone.addEventListener('scroll', moved, { capture: true, passive: true });
    phone.addEventListener('pointerdown', () => { touching = true; }, { capture: true, passive: true });
    for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, () => { touching = false; moved(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', start);
    window.addEventListener('flow:suspend', () => { suspended = true; });
    window.addEventListener('flow:resume', () => { suspended = false; start(); });
    new MutationObserver(start).observe(env, { attributes: true, attributeFilter: ['data-bg'] });
    new MutationObserver(start).observe(phone, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(start).observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    adopt(env);
  }
})();
