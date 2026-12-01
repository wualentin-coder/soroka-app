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
      /* Запуск. Тихий экран: тёмный фон, одно мягкое свечение и звезда Flow. Первый кадр совпадает с системной
         заставкой Android (та же звезда и фиолетовый круг — круг сразу растворяется). Пока идёт загрузка,
         звезда спокойно дышит и по ней раз в 2,4 с проходит блик. Без зерна, смешивания и полноэкранных анимаций. */
      .glow-release-status:has(.glow-boot-mark) {
        inset: 0; transform: none; width: auto; display: grid; place-items: center;
        overflow: hidden; z-index: 100; background: var(--ink);
      }
      .glow-boot-glow, .glow-boot-disk { position: absolute; pointer-events: none; border-radius: 50%; }
      .glow-boot-glow {
        width: min(92vw, 440px); aspect-ratio: 1; opacity: 0;
        background: radial-gradient(closest-side, color-mix(in srgb, var(--a3) 16%, transparent), color-mix(in srgb, var(--a1) 7%, transparent) 55%, transparent);
        animation: glow-boot-in 900ms 80ms var(--ease) forwards;
      }
      .glow-boot-disk {
        width: 43vw; aspect-ratio: 1;
        background: radial-gradient(closest-side, rgb(40 22 74 / .9), rgb(30 16 56 / .6) 62%, transparent);
        animation: glow-boot-out 620ms 60ms var(--ein) forwards;
      }
      .glow-boot-mark { position: relative; width: min(176px, 52vw); aspect-ratio: 1; overflow: visible; }
      .glow-boot-star { transform-origin: 80px 80px; animation: glow-boot-breathe 2.4s 700ms ease-in-out infinite alternate; }
      .glow-boot-satellites { fill: var(--a4); opacity: .45; }
      .glow-boot-glint { transform: translateX(-70px); animation: glow-boot-glint 2.4s 900ms cubic-bezier(.45,0,.25,1) infinite; }
      @keyframes glow-boot-in { to { opacity: 1; } }
      @keyframes glow-boot-out { to { opacity: 0; transform: scale(1.2); } }
      @keyframes glow-boot-breathe { to { transform: scale(1.035); } }
      @keyframes glow-boot-glint { 0% { transform: translateX(-70px); } 55%, 100% { transform: translateX(110px); } }
      .glow-release-status.leaving :is(.glow-boot-star, .glow-boot-glint) { animation: none; }
      .glow-release-status.leaving .glow-boot-satellites { opacity: 0; transition: opacity .2s; }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-glow, .glow-boot-disk, .glow-boot-star, .glow-boot-glint) { animation: none; }
      .glow-release-status[data-motion="calm"] .glow-boot-glow { opacity: 1; }
      .glow-release-status[data-motion="calm"] .glow-boot-disk { opacity: 0; }
      @media (prefers-reduced-motion: reduce) {
        .glow-release-status :is(.glow-boot-glow, .glow-boot-disk, .glow-boot-star, .glow-boot-glint) { animation: none; }
        .glow-release-status .glow-boot-glow { opacity: 1; }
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
    status.innerHTML = `<i class="glow-boot-glow" aria-hidden="true"></i><i class="glow-boot-disk" aria-hidden="true"></i>
      <svg class="glow-boot-mark" viewBox="0 0 160 160" aria-hidden="true">
      <defs>
        <path id="glow-boot-shape" d="M50 2C53 36 64 47 98 50C64 53 53 64 50 98C47 64 36 53 2 50C36 47 47 36 50 2Z"/>
        <linearGradient id="glow-boot-light" x1="14%" y1="1%" x2="76%" y2="100%">
          <stop offset="29%" stop-color="var(--text)"/><stop offset="76%" stop-color="var(--a4)"/><stop offset="100%" stop-color="var(--a3)"/>
        </linearGradient>
        <linearGradient id="glow-boot-sheen" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <clipPath id="glow-boot-clip"><use href="#glow-boot-shape" transform="translate(45 45) scale(.70)"/></clipPath>
      </defs>
      <g class="glow-boot-satellites">
        <use href="#glow-boot-shape" transform="translate(113 38) scale(.16)"/>
        <use href="#glow-boot-shape" transform="translate(36 108) scale(.092)"/>
      </g>
      <g class="glow-boot-star"><use href="#glow-boot-shape" transform="translate(45 45) scale(.70)" fill="url(#glow-boot-light)"/>
        <g clip-path="url(#glow-boot-clip)"><g class="glow-boot-glint"><rect x="30" y="30" width="34" height="100" fill="url(#glow-boot-sheen)" transform="skewX(-18)"/></g></g></g>
    </svg>`;
    if (document.body) document.body.append(status);
    else document.addEventListener('DOMContentLoaded', () => document.body.append(status), { once: true });
  }
  /* Приложение впервые рисует весь экран под ещё непрозрачной заставкой. Улёт звезды начинается после двух кадров,
     но не позже чем через 250 мс по обычному таймеру — заставка не зависит от того, приходят ли кадры. */
  function steady() {
    return new Promise(resolve => {
      setTimeout(resolve, 250);
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 60)));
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
    for (const layer of status.querySelectorAll('.glow-boot-glow, .glow-boot-disk')) {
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
        else {
          steady().then(reveal);
          // Страховка: заставка ни при каких условиях не закрывает готовое приложение дольше 2,5 с.
          setTimeout(() => status.remove(), 2500);
        }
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
