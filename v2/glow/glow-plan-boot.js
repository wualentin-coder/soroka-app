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
  const bootStartedAt = performance.now();
  const status = release ? document.createElement('section') : null;
  if (status) {
    const releaseStyle = document.createElement('style');
    releaseStyle.textContent = `
      html[data-glow-release] body > .panel { display: none; }
      html[data-glow-release] .phone .grain { display: none !important; }
      html[data-glow-release]:not([data-glow-plan="ready"]) #phone { visibility: hidden; }
      .glow-release-status { position: fixed; inset: 50% auto auto 50%; transform: translate(-50%, -50%); width: min(320px, 90vw); text-align: center; }
      .glow-release-status a { color: inherit; }
      .glow-release-status .btn { display: inline-flex; margin: 12px auto; }
      /* Запуск Glow. Чистый оптический свет без зерна, масок, фильтров и смешивания.
         Только transform и opacity на отдельных GPU-слоях. По готовности звезда плавно
         перелетает в нижнюю панель без остановки и рывков. */
      .glow-release-status:has(.glow-boot-mark) {
        inset: 0; transform: none; width: auto; display: grid; place-items: center;
        overflow: hidden; z-index: 100; background: transparent;
      }
      .glow-boot-veil {
        position: absolute; inset: 0; background: #050508;
        pointer-events: none; will-change: opacity;
      }
      .glow-boot-stage {
        position: absolute; inset: 0; display: grid; place-items: center;
        pointer-events: none; will-change: transform, opacity;
      }
      .glow-boot-aura, .glow-boot-core-glow, .glow-boot-orbit {
        position: absolute; pointer-events: none;
      }
      .glow-boot-aura {
        width: min(112vw, 460px); aspect-ratio: 1; border-radius: 50%;
        background: radial-gradient(closest-side,
          rgba(255, 255, 255, .075) 0%,
          color-mix(in srgb, var(--a4) 9%, rgba(255, 255, 255, .04)) 18%,
          color-mix(in srgb, var(--a1) 9%, transparent) 40%,
          color-mix(in srgb, var(--a1) 3.5%, transparent) 62%,
          color-mix(in srgb, var(--a1) 1%, transparent) 80%,
          transparent 100%);
        opacity: .72; transform: scale(.94);
        will-change: transform, opacity;
        animation: glow-boot-aura 3.2s ease-in-out infinite alternate;
      }
      .glow-boot-core-glow {
        width: 128px; height: 128px; border-radius: 50%;
        background: radial-gradient(closest-side,
          rgba(255, 255, 255, .16) 0%,
          rgba(255, 255, 255, .065) 28%,
          rgba(255, 255, 255, .018) 56%,
          transparent 82%);
        opacity: .75; transform: scale(.92);
        will-change: transform, opacity;
        animation: glow-boot-core-glow 2.6s ease-in-out infinite alternate;
      }
      .glow-boot-orbit {
        width: 180px; height: 180px; opacity: 0; transform: scale(.86);
        will-change: transform, opacity;
        animation: glow-boot-orbit-in 520ms 40ms cubic-bezier(.16, 1, .3, 1) forwards;
      }
      .glow-boot-orbit-spin {
        transform-origin: 90px 90px; transform-box: view-box;
        animation: glow-boot-spin 10s linear infinite;
      }
      .glow-boot-flight {
        position: relative; z-index: 2; width: 78px; height: 78px;
        pointer-events: none; will-change: transform, opacity;
      }
      .glow-boot-mark { display: block; width: 100%; height: 100%; overflow: visible; }
      .glow-boot-star {
        transform-origin: 50px 50px; transform-box: view-box;
        opacity: .85; transform: scale(.88);
        will-change: transform, opacity;
        animation: glow-boot-star-in 380ms cubic-bezier(.16, 1, .3, 1) forwards, glow-boot-breathe 2.6s 380ms ease-in-out infinite alternate;
      }
      .glow-boot-word {
        position: absolute; top: calc(50% + 78px); left: 0; right: 0; text-align: center;
        font: 400 12.5px/1 Manrope, system-ui, sans-serif; letter-spacing: .52em; text-indent: .52em;
        color: rgba(244, 241, 236, .52);
        opacity: 0; transform: translate3d(0, 6px, 0);
        will-change: transform, opacity;
        animation: glow-boot-word-in 440ms 90ms cubic-bezier(.16, 1, .3, 1) forwards;
      }
      @keyframes glow-boot-aura {
        from { opacity: .72; transform: scale(.94); }
        to { opacity: 1; transform: scale(1.06); }
      }
      @keyframes glow-boot-core-glow {
        from { opacity: .75; transform: scale(.92); }
        to { opacity: 1; transform: scale(1.08); }
      }
      @keyframes glow-boot-orbit-in {
        from { opacity: 0; transform: scale(.86); }
        to { opacity: .78; transform: scale(1); }
      }
      @keyframes glow-boot-spin { to { transform: rotate(360deg); } }
      @keyframes glow-boot-star-in {
        from { opacity: .85; transform: scale(.88); }
        to { opacity: 1; transform: scale(1); }
      }
      @keyframes glow-boot-breathe {
        from { transform: scale(1); }
        to { transform: scale(1.045); }
      }
      @keyframes glow-boot-word-in {
        from { opacity: 0; transform: translate3d(0, 6px, 0); }
        to { opacity: 1; transform: translate3d(0, 0, 0); }
      }
      .glow-release-status[data-motion="calm"] :is(.glow-boot-aura, .glow-boot-core-glow, .glow-boot-orbit, .glow-boot-orbit-spin, .glow-boot-star, .glow-boot-word) {
        animation: none;
      }
      .glow-release-status[data-motion="calm"] .glow-boot-aura { opacity: .85; transform: scale(1); }
      .glow-release-status[data-motion="calm"] .glow-boot-core-glow { opacity: .88; transform: scale(1); }
      .glow-release-status[data-motion="calm"] .glow-boot-orbit { opacity: .72; transform: scale(1); }
      .glow-release-status[data-motion="calm"] .glow-boot-star { opacity: 1; transform: scale(1); }
      .glow-release-status[data-motion="calm"] .glow-boot-word { opacity: 1; transform: none; }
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
    status.innerHTML = `<i class="glow-boot-veil" aria-hidden="true"></i>
      <div class="glow-boot-stage" aria-hidden="true">
        <i class="glow-boot-aura"></i>
        <i class="glow-boot-core-glow"></i>
        <svg class="glow-boot-orbit" viewBox="0 0 180 180">
          <defs>
            <linearGradient id="glow-boot-ring-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
              <stop offset="38%" stop-color="#ffffff" stop-opacity=".42"/>
              <stop offset="68%" stop-color="var(--a4)" stop-opacity=".48"/>
              <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <g class="glow-boot-orbit-spin">
            <circle cx="90" cy="90" r="64" fill="none" stroke="url(#glow-boot-ring-g)" stroke-width="1"/>
          </g>
        </svg>
        <span class="glow-boot-word">FLOW</span>
      </div>
      <div class="glow-boot-flight" aria-hidden="true">
        <svg class="glow-boot-mark" viewBox="0 0 100 100">
          <defs>
            <radialGradient id="glow-boot-sg">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="55%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="var(--a4)"/>
            </radialGradient>
          </defs>
          <g class="glow-boot-star">
            <path fill="url(#glow-boot-sg)" d="M50 2C53 36 64 47 98 50C64 53 53 64 50 98C47 64 36 53 2 50C36 47 47 36 50 2Z"/>
          </g>
        </svg>
      </div>`;
    if (document.body) document.body.append(status);
    else document.addEventListener('DOMContentLoaded', () => document.body.append(status), { once: true });
  }
  // Keep the first interactive frame stationary, including the dock hit targets.
  function reveal() {
    if (!status.isConnected) return;
    if (document.hidden) { status.remove(); return; }
    status.inert = true;
    status.style.pointerEvents = 'none';
    const veil = status.querySelector('.glow-boot-veil');
    const stage = status.querySelector('.glow-boot-stage');
    const flight = status.querySelector('.glow-boot-flight');
    const target = document.querySelector('#dock #star svg');
    const from = flight?.getBoundingClientRect(), to = target?.getBoundingClientRect();
    const parts = [];
    if (veil) {
      parts.push(veil.animate([{ opacity: 1 }, { opacity: 0 }],
        { delay: 90, duration: 380, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' }));
    }
    if (stage) {
      parts.push(stage.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.04)' }],
        { duration: 150, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' }));
    }
    if (flight && from?.width && to?.width) {
      const scale = to.width / from.width;
      const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
      const flightMs = 520;
      parts.push(flight.animate([
        { transform: 'translate3d(0, 0, 0) scale(1)', offset: 0, easing: 'cubic-bezier(.2, .8, .2, 1)' },
        { transform: 'translate3d(0, -10px, 0) scale(1.05)', offset: 0.16, easing: 'cubic-bezier(.32, 0, .18, 1)' },
        { transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`, offset: 1 }
      ], { duration: flightMs, easing: 'linear', fill: 'forwards' }));
      parts.push(flight.animate([
        { opacity: 1, offset: 0 },
        { opacity: 1, offset: 0.90 },
        { opacity: 0, offset: 1 }
      ], { duration: flightMs, easing: 'linear', fill: 'forwards' }));
      target.animate([
        { opacity: 0, transform: 'scale(.95)', offset: 0 },
        { opacity: 0, transform: 'scale(.95)', offset: 0.88, easing: 'cubic-bezier(.22, 1, .36, 1)' },
        { opacity: 1, transform: 'scale(1.03)', offset: 0.96, easing: 'cubic-bezier(.22, 1, .36, 1)' },
        { opacity: 1, transform: 'scale(1)', offset: 1 }
      ], { duration: flightMs + 40, easing: 'linear' });
      for (const glow of document.querySelectorAll('#dock #star .rays, #dock #star .orb')) {
        glow.animate([
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.84 },
          { opacity: 1, offset: 1 }
        ], { duration: flightMs + 20, easing: 'linear' });
      }
    } else if (flight) {
      parts.push(flight.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.86)' }],
        { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' }));
    }
    Promise.allSettled(parts.map(animation => animation.finished)).then(() => status.remove());
  }
  document.addEventListener('DOMContentLoaded', () => {
    import(moduleURL.href).catch(() => {
      root.dataset.glowPlan = 'error';
      window.toast?.('Не удалось открыть План');
    }).then(() => {
      window.dispatchEvent(new Event('flow:booted'));
      if (!status || root.dataset.flowRedirect === 'personal') return;
      if (root.dataset.glowPlan === 'ready') {
        if (document.hidden) { status.remove(); return; }
        // Страховка: заставка ни при каких условиях не закрывает готовое приложение дольше 2,5 с.
        setTimeout(() => status.remove(), 2500);
        if (status.dataset.motion === 'calm') {
          status.inert = true;
          status.style.pointerEvents = 'none';
          const fade = status.animate([{ opacity: 1 }, { opacity: 0 }],
            { duration: 200, easing: 'ease-out', fill: 'forwards' });
          fade.finished.then(() => status.remove(), () => status.remove());
          return;
        }
        const hold = Math.max(0, 380 - (performance.now() - bootStartedAt));
        if (hold > 16) setTimeout(reveal, hold);
        else requestAnimationFrame(reveal);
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
