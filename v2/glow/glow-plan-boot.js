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
      .glow-release-status .btn { display: inline-flex; margin: 12px auto; }
      /* Запуск Glow. Звезда собирается из света, вокруг неё медленно вращается тонкое кольцо (индикатор загрузки),
         фон — два больших мягких свечения палитры, которые медленно плывут. Искры мерцают по очереди, ниже — «Flow».
         Только transform и opacity (слои на видеокарте), без зерна, смешивания и фильтров. Первый кадр совпадает
         с системной заставкой Android (та же звезда и фиолетовый круг). По готовности звезда улетает в нижнюю панель. */
      .glow-release-status:has(.glow-boot-mark) {
        inset: 0; transform: none; width: auto; display: grid; place-items: center;
        overflow: hidden; z-index: 100; background: var(--ink);
      }
      .glow-boot-blob, .glow-boot-disk, .glow-boot-halo, .glow-boot-ring { position: absolute; pointer-events: none; border-radius: 50%; }
      .glow-boot-blob { width: 120vw; aspect-ratio: 1; opacity: 0; will-change: transform, opacity; }
      .glow-boot-blob.b1 { left: -55vw; top: 4%; background: radial-gradient(closest-side, color-mix(in srgb, var(--a1) 30%, transparent), transparent);
        animation: glow-boot-in 1.2s 100ms var(--ease) forwards, glow-boot-drift1 9s 100ms ease-in-out infinite alternate; }
      .glow-boot-blob.b2 { right: -60vw; bottom: 0; background: radial-gradient(closest-side, color-mix(in srgb, var(--a2) 22%, transparent), transparent);
        animation: glow-boot-in 1.4s 250ms var(--ease) forwards, glow-boot-drift2 11s 250ms ease-in-out infinite alternate; }
      .glow-boot-disk {
        width: 43vw; aspect-ratio: 1;
        background: radial-gradient(closest-side, rgb(40 22 74 / .9), rgb(30 16 56 / .6) 62%, transparent);
        animation: glow-boot-out 700ms 60ms var(--ein) forwards;
      }
      .glow-boot-halo {
        width: min(64vw, 300px); aspect-ratio: 1; opacity: 0;
        background: radial-gradient(closest-side, color-mix(in srgb, var(--a4) 34%, transparent), color-mix(in srgb, var(--a3) 16%, transparent) 50%, transparent);
        animation: glow-boot-flash 900ms 120ms var(--ease) forwards, glow-boot-pulse 3s 1100ms ease-in-out infinite alternate;
      }
      .glow-boot-ring {
        width: min(46vw, 210px); aspect-ratio: 1; opacity: 0;
        background: conic-gradient(from 0deg, transparent 0 62%, color-mix(in srgb, var(--a3) 70%, transparent) 82%, var(--a4) 92%, transparent 93%);
        -webkit-mask: radial-gradient(closest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px));
        mask: radial-gradient(closest-side, transparent calc(100% - 2px), #000 calc(100% - 1.5px));
        animation: glow-boot-in 700ms 900ms ease forwards, glow-boot-spin 1.8s 900ms linear infinite;
      }
      .glow-boot-mark { position: relative; width: min(176px, 52vw); aspect-ratio: 1; overflow: visible; }
      .glow-boot-ray { transform-origin: 80px 80px; transform-box: view-box; }
      .glow-boot-ray.v { animation: glow-boot-rayv 760ms 80ms cubic-bezier(.2,.9,.2,1) both; }
      .glow-boot-ray.h { animation: glow-boot-rayh 760ms 200ms cubic-bezier(.2,.9,.2,1) both; }
      .glow-boot-star { transform-origin: 80px 80px; transform-box: view-box; animation: glow-boot-breathe 3s 1100ms ease-in-out infinite alternate; }
      .glow-boot-sat { fill: var(--a4); transform-box: fill-box; transform-origin: center; opacity: 0; }
      .glow-boot-sat.s1 { animation: glow-boot-twinkle 2.6s 900ms ease-in-out infinite; }
      .glow-boot-sat.s2 { animation: glow-boot-twinkle 2.6s 2200ms ease-in-out infinite; }
      .glow-boot-word {
        position: absolute; top: calc(50% + min(30vw, 130px)); left: 0; right: 0; text-align: center;
        font: 300 15px/1 Manrope, system-ui, sans-serif; letter-spacing: .5em; text-indent: .5em; color: var(--text);
        opacity: 0; animation: glow-boot-word 900ms 700ms var(--ease) forwards;
      }
      @keyframes glow-boot-in { to { opacity: 1; } }
      @keyframes glow-boot-out { to { opacity: 0; transform: scale(1.25); } }
      @keyframes glow-boot-flash { 0% { opacity: 0; transform: scale(.4); } 45% { opacity: 1; transform: scale(1.08); } 100% { opacity: .8; transform: none; } }
      @keyframes glow-boot-pulse { from { opacity: .8; transform: scale(.96); } to { opacity: 1; transform: scale(1.06); } }
      @keyframes glow-boot-spin { to { transform: rotate(360deg); } }
      @keyframes glow-boot-rayv { 0% { transform: scaleY(0); opacity: 0; } 40% { opacity: 1; } 100% { transform: none; opacity: .55; } }
      @keyframes glow-boot-rayh { 0% { transform: scaleX(0); opacity: 0; } 40% { opacity: 1; } 100% { transform: none; opacity: .55; } }
      @keyframes glow-boot-breathe { to { transform: scale(1.04); } }
      @keyframes glow-boot-twinkle { 0%, 100% { opacity: .25; transform: scale(.7); } 50% { opacity: .95; transform: scale(1.15); } }
      @keyframes glow-boot-word { from { opacity: 0; transform: translateY(6px); } to { opacity: .42; transform: none; } }
      @keyframes glow-boot-drift1 { to { transform: translate(14vw, 6vh) scale(1.08); } }
      @keyframes glow-boot-drift2 { to { transform: translate(-12vw, -7vh) scale(1.1); } }
      .glow-release-status.leaving :is(.glow-boot-star, .glow-boot-ring, .glow-boot-sat) { animation: none; }
      .glow-release-status.leaving :is(.glow-boot-ring, .glow-boot-sat, .glow-boot-word) { opacity: 0; transition: opacity .2s; }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-blob, .glow-boot-disk, .glow-boot-halo, .glow-boot-ring, .glow-boot-ray, .glow-boot-star, .glow-boot-sat, .glow-boot-word) { animation: none; }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-blob, .glow-boot-halo) { opacity: 1; }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-disk, .glow-boot-ring) { opacity: 0; }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-sat, .glow-boot-word) { opacity: .45; }
      @media (prefers-reduced-motion: reduce) {
        .glow-release-status :is(.glow-boot-blob, .glow-boot-disk, .glow-boot-halo, .glow-boot-ring, .glow-boot-ray, .glow-boot-star, .glow-boot-sat, .glow-boot-word) { animation: none; }
        .glow-release-status :is(.glow-boot-blob, .glow-boot-halo) { opacity: 1; }
        .glow-release-status :is(.glow-boot-disk, .glow-boot-ring) { opacity: 0; }
        .glow-release-status :is(.glow-boot-sat, .glow-boot-word) { opacity: .45; }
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
    status.innerHTML = `<i class="glow-boot-blob b1" aria-hidden="true"></i><i class="glow-boot-blob b2" aria-hidden="true"></i>
      <i class="glow-boot-disk" aria-hidden="true"></i><i class="glow-boot-halo" aria-hidden="true"></i><i class="glow-boot-ring" aria-hidden="true"></i>
      <svg class="glow-boot-mark" viewBox="0 0 160 160" aria-hidden="true">
      <defs>
        <path id="glow-boot-shape" d="M50 2C53 36 64 47 98 50C64 53 53 64 50 98C47 64 36 53 2 50C36 47 47 36 50 2Z"/>
        <linearGradient id="glow-boot-light" gradientUnits="userSpaceOnUse" x1="55" y1="45" x2="105" y2="115">
          <stop offset="29%" stop-color="var(--text)"/><stop offset="76%" stop-color="var(--a4)"/><stop offset="100%" stop-color="var(--a3)"/>
        </linearGradient>
        <linearGradient id="glow-boot-rv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--a4)" stop-opacity="0"/><stop offset=".5" stop-color="var(--text)" stop-opacity=".9"/><stop offset="1" stop-color="var(--a4)" stop-opacity="0"/></linearGradient>
        <linearGradient id="glow-boot-rh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--a4)" stop-opacity="0"/><stop offset=".5" stop-color="var(--text)" stop-opacity=".9"/><stop offset="1" stop-color="var(--a4)" stop-opacity="0"/></linearGradient>
      </defs>
      <g class="glow-boot-sat s1"><use href="#glow-boot-shape" transform="translate(113 38) scale(.16)"/></g>
      <g class="glow-boot-sat s2"><use href="#glow-boot-shape" transform="translate(36 108) scale(.092)"/></g>
      <rect class="glow-boot-ray v" x="79.3" y="-40" width="1.4" height="240" fill="url(#glow-boot-rv)"/>
      <rect class="glow-boot-ray h" x="-40" y="79.3" width="240" height="1.4" fill="url(#glow-boot-rh)"/>
      <g class="glow-boot-star">
        <use href="#glow-boot-shape" transform="translate(45 45) scale(.70)" fill="url(#glow-boot-light)" class="glow-boot-core"/>
      </g>
    </svg><span class="glow-boot-word" aria-hidden="true">FLOW</span>`;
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
    for (const layer of status.querySelectorAll('.glow-boot-blob, .glow-boot-disk, .glow-boot-halo, .glow-boot-ring, .glow-boot-word')) {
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
      status.textContent = authenticated ? 'Не удалось загрузить Flow.' : 'Открой Glow из приложения Flow или Telegram.';
      if (authenticated) {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'btn glass';
        retry.textContent = 'Повторить';
        retry.onclick = () => location.reload();
        status.append(document.createElement('br'), retry);
      }
      const fallback = document.createElement('a');
      legacyURL.search = location.search;
      legacyURL.hash = location.hash;
      fallback.href = legacyURL.href;
      fallback.textContent = 'Открыть прежнюю версию';
      status.append(document.createElement('br'), fallback);
    });
  }, { once: true });
})();
