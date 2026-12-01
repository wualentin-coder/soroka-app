(() => {
  'use strict';

  const root = document.documentElement;
  const release = root.dataset.glowRelease === 'true';
  if (!release && new URLSearchParams(location.search).get('runtime') !== 'server') return;
  const bootURL = new URL(document.currentScript.src);
  const moduleURL = new URL('./planner/glow-plan.mjs', bootURL);
  moduleURL.search = bootURL.search;
  const legacyURL = new URL('../classic.html', bootURL);
  root.dataset.glowPlan = 'loading';
  const style = document.createElement('style');
  style.textContent = `html:is([data-glow-plan='loading'], [data-glow-plan='error']) .screen:is([data-s='plan'], [data-s='tasks'], [data-s='finance'], [data-s='render'], [data-s='saved'], [data-s='savedCat'], [data-s='note'], [data-s='list'], [data-s='recipe'], [data-s='mat'], [data-s='prod'], [data-s='film'], [data-s='reco'], [data-s='marathon'], [data-s='marnew'], [data-s='more'], [data-s='projects'], [data-s='project'], [data-s='docs'], [data-s='vault'], [data-s='archive'], [data-s='pc'], [data-s='server'], [data-s='vpn'], [data-s='settings'], [data-s='setp']) { visibility: hidden; }
    html:is([data-glow-plan='loading'], [data-glow-plan='error']):not([data-glow-practice='prototype']) .screen[data-s='practice'] { visibility: hidden; }
    html[data-glow-plan='loading'] #isl[data-st='render'] #islC { visibility: hidden; }`;
  document.head.append(style);
  const status = release ? document.createElement('section') : null;
  if (status) {
    const releaseStyle = document.createElement('style');
    releaseStyle.textContent = `
      html[data-glow-release] body > .panel { display: none; }
      html[data-glow-release]:not([data-glow-plan="ready"]) #phone { visibility: hidden; }
      .glow-release-status { position: fixed; inset: 50% auto auto 50%; transform: translate(-50%, -50%); width: min(320px, 90vw); text-align: center; }
      .glow-release-status a { color: inherit; }
      /* Запуск. Первый кадр повторяет системную заставку Android (звезда на тёмном и фиолетовый круг),
         дальше круг растворяется в фоне Glow, звезда дышит, а по готовности улетает на своё место в нижней панели. */
      .glow-release-status:has(.glow-boot-mark) {
        inset: 0; transform: none; width: auto; display: grid; place-items: center;
        overflow: hidden; isolation: isolate; z-index: 100; background: var(--ink);
      }
      .glow-boot-bg, .glow-boot-disk, .glow-boot-aura, .glow-boot-halo { position: absolute; pointer-events: none; }
      .glow-boot-bg {
        inset: 0; opacity: 0; animation: glow-boot-fade 900ms 60ms var(--ease) forwards;
        background:
          radial-gradient(ellipse 65% 35% at 26% 37%, color-mix(in srgb, var(--a1) 26%, transparent), transparent 100%),
          radial-gradient(ellipse 55% 35% at 68% 65%, color-mix(in srgb, var(--a2) 13%, transparent), transparent 100%);
      }
      .glow-boot-bg::before {
        content: ''; position: absolute; inset: 0;
        opacity: var(--grain); mix-blend-mode: soft-light;
        background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");
      }
      .glow-boot-disk {
        width: 43vw; aspect-ratio: 1; border-radius: 50%;
        background: radial-gradient(closest-side, rgb(40 22 74 / .92), rgb(30 16 56 / .7) 62%, transparent);
        animation: glow-boot-out 760ms 80ms var(--ein) forwards;
      }
      .glow-boot-aura {
        width: min(74vw, 360px); aspect-ratio: 1; border-radius: 50%; opacity: 0;
        background: radial-gradient(closest-side, color-mix(in srgb, var(--a3) 27%, transparent), transparent);
        animation: glow-boot-fade 900ms 120ms var(--ease) forwards;
      }
      .glow-boot-halo {
        width: min(30vw, 140px); aspect-ratio: 1; border-radius: 50%; opacity: 0;
        background: radial-gradient(closest-side, color-mix(in srgb, var(--a4) 55%, transparent), color-mix(in srgb, var(--a3) 22%, transparent) 55%, transparent);
        animation: glow-boot-fade 700ms 200ms var(--ease) forwards, glow-boot-pulse 2.6s 900ms ease-in-out infinite alternate;
      }
      .glow-boot-mark { position: relative; width: min(176px, 52vw); aspect-ratio: 1; overflow: visible; }
      .glow-boot-star { transform-origin: 80px 80px; animation: glow-boot-breathe 2.6s 900ms ease-in-out infinite alternate; }
      .glow-boot-satellites { transform-origin: 80px 80px; fill: var(--a4); opacity: .58; animation: glow-boot-twinkle 3.2s 600ms ease-in-out infinite alternate; }
      .glow-boot-orbit {
        transform-origin: 80px 80px; opacity: 0; fill: none; stroke: var(--a4); stroke-width: 1.3; stroke-linecap: round;
        stroke-dasharray: 34 210; animation: glow-boot-fade 600ms 1300ms ease forwards, glow-boot-spin 1.5s 1300ms linear infinite;
      }
      @keyframes glow-boot-fade { to { opacity: 1; } }
      @keyframes glow-boot-out { to { opacity: 0; transform: scale(1.35); } }
      @keyframes glow-boot-pulse { from { transform: scale(.94); } to { transform: scale(1.08); } }
      @keyframes glow-boot-breathe { to { transform: scale(1.045); } }
      @keyframes glow-boot-twinkle { to { opacity: .9; transform: scale(1.05); } }
      @keyframes glow-boot-spin { to { transform: rotate(360deg); } }
      .glow-release-status.leaving :is(.glow-boot-orbit, .glow-boot-satellites) { animation: none; opacity: 0; transition: opacity .2s; }
      .glow-release-status.leaving .glow-boot-star { animation: none; }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-bg, .glow-boot-disk, .glow-boot-aura, .glow-boot-halo, .glow-boot-star, .glow-boot-satellites, .glow-boot-orbit) {
        animation: none;
      }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-bg, .glow-boot-aura, .glow-boot-halo) { opacity: 1; }
      .glow-release-status[data-motion="calm"] .glow-boot-disk { opacity: 0; }
      @media (prefers-reduced-motion: reduce) {
        .glow-release-status :is(.glow-boot-bg, .glow-boot-disk, .glow-boot-aura, .glow-boot-halo, .glow-boot-star, .glow-boot-satellites, .glow-boot-orbit) { animation: none; }
        .glow-release-status :is(.glow-boot-bg, .glow-boot-aura, .glow-boot-halo) { opacity: 1; }
        .glow-release-status .glow-boot-disk { opacity: 0; }
      }
    `;
    document.head.append(releaseStyle);
    status.className = 'glow-release-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-label', 'Загружаем Flow');
    status.dataset.pal = 'ember';
    try {
      status.dataset.pal = localStorage.getItem('flow-glow-palette-v1') || 'ember';
      if (localStorage.getItem('flow-glow-motion-v1') === 'calm') status.dataset.motion = 'calm';
    } catch {}
    status.innerHTML = `<i class="glow-boot-bg" aria-hidden="true"></i><i class="glow-boot-disk" aria-hidden="true"></i>
      <i class="glow-boot-aura" aria-hidden="true"></i><i class="glow-boot-halo" aria-hidden="true"></i>
      <svg class="glow-boot-mark" viewBox="0 0 160 160" aria-hidden="true">
      <defs>
        <path id="glow-boot-shape" d="M50 2C53 36 64 47 98 50C64 53 53 64 50 98C47 64 36 53 2 50C36 47 47 36 50 2Z"/>
        <linearGradient id="glow-boot-light" x1="14%" y1="1%" x2="76%" y2="100%">
          <stop offset="29%" stop-color="var(--text)"/><stop offset="76%" stop-color="var(--a4)"/><stop offset="100%" stop-color="var(--a3)"/>
        </linearGradient>
      </defs>
      <circle class="glow-boot-orbit" cx="80" cy="80" r="39"/>
      <g class="glow-boot-satellites">
        <use href="#glow-boot-shape" transform="translate(113 38) scale(.16)"/>
        <use href="#glow-boot-shape" transform="translate(36 108) scale(.092)"/>
      </g>
      <g class="glow-boot-star"><use href="#glow-boot-shape" transform="translate(45 45) scale(.70)" fill="url(#glow-boot-light)"/></g>
    </svg>`;
    if (document.body) document.body.append(status);
    else document.addEventListener('DOMContentLoaded', () => document.body.append(status), { once: true });
  }
  /* Приложение впервые рисует весь экран под ещё непрозрачной заставкой. Улёт звезды начинается,
     когда кадры снова идут ровно (два подряд быстрее 34 мс), иначе анимация «проскочила» бы за пару кадров. */
  function steady() {
    return new Promise(resolve => {
      const started = performance.now();
      let last = started, calm = 0;
      const tick = now => {
        calm = now - last < 34 ? calm + 1 : 0;
        last = now;
        if (calm >= 2 && now - started > 60 || now - started > 900) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  /* Звезда заставки улетает в звезду нижней панели, фон растворяется, экран поднимается, панель выезжает снизу. */
  function reveal() {
    status.classList.add('leaving');
    const mark = status.querySelector('.glow-boot-mark');
    const target = document.querySelector('#dock #star svg');
    const from = mark?.getBoundingClientRect(), to = target?.getBoundingClientRect();
    const fly = 'cubic-bezier(.55,0,.18,1)', rise = 'cubic-bezier(.19,1,.22,1)';
    const flight = 680;
    const parts = [];
    if (from?.width && to?.width) {
      const scale = (to.width * .96) / (from.width * .42);
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      parts.push(mark.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})` }],
        { duration: flight, easing: fly, fill: 'forwards' }));
      parts.push(mark.animate([{ opacity: 1 }, { opacity: 1, offset: .86 }, { opacity: 0 }], { duration: flight, fill: 'forwards' }));
      target.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: flight });
    } else if (mark) parts.push(mark.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }));
    for (const layer of status.querySelectorAll('.glow-boot-bg, .glow-boot-disk, .glow-boot-aura, .glow-boot-halo')) {
      const opacity = getComputedStyle(layer).opacity;
      layer.getAnimations().forEach(animation => animation.cancel());
      // Фон гаснет с небольшой задержкой: первый кадр приложения успевает отрисоваться, тёмного провала нет.
      parts.push(layer.animate([{ opacity }, { opacity: 0 }], { duration: 460, delay: 150, easing: 'ease-out', fill: 'both' }));
    }
    parts.push(status.animate([{ backgroundColor: getComputedStyle(status).backgroundColor }, { backgroundColor: 'transparent' }],
      { duration: 520, delay: 170, easing: 'ease-out', fill: 'both' }));
    const screen = document.querySelector('#phone main > .screen.on');
    screen?.animate([{ opacity: 0, transform: 'translateY(28px) scale(.985)' }, { opacity: 1, transform: 'none' }],
      { duration: 760, delay: 150, easing: rise, fill: 'backwards' });
    document.querySelector('#dock')?.animate([{ opacity: 0, transform: 'translateY(46px)' }, { opacity: 1, transform: 'none' }],
      { duration: 720, delay: 110, easing: rise, fill: 'backwards' });
    Promise.allSettled(parts.map(animation => animation.finished)).then(() => status.remove());
  }
  document.addEventListener('DOMContentLoaded', () => {
    import(moduleURL.href).catch(() => {
      root.dataset.glowPlan = 'error';
      window.toast?.('Не удалось открыть План');
    }).then(() => {
      if (!status) return;
      if (root.dataset.glowPlan === 'ready') {
        status.inert = true;
        status.style.pointerEvents = 'none';
        const calm = status.dataset.motion === 'calm' || matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (calm || document.hidden) status.remove();
        else steady().then(reveal);
        return;
      }
      const authenticated = window.Telegram?.WebApp?.initData || window.SorokaAndroid;
      status.removeAttribute('aria-label');
      status.textContent = authenticated ? 'Не удалось загрузить Flow. Обнови страницу.' : 'Открой Glow из приложения Flow или Telegram.';
      const fallback = document.createElement('a');
      legacyURL.search = location.search;
      legacyURL.hash = location.hash;
      fallback.href = legacyURL.href;
      fallback.textContent = 'Открыть прежнюю версию';
      status.append(document.createElement('br'), fallback);
    });
  }, { once: true });
})();
