(() => {
  'use strict';

  if (!/\bAndroid\b/i.test(navigator.userAgent)) return;
  document.documentElement.dataset.glowAndroid = 'true';

  // Keep Android controls stable while the selected background animates independently.
  const style = document.createElement('style');
  style.textContent = `
    .phone :is(.glass, .tk) {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    .phone .dock {
      background: linear-gradient(155deg, rgba(47,39,51,.74), rgba(18,15,24,.81) 63%, rgba(29,23,37,.76));
      -webkit-backdrop-filter: blur(15px) saturate(1.08) !important;
      backdrop-filter: blur(15px) saturate(1.08) !important;
    }
    .phone #sySheet:has([data-sport-finish]) {
      background: color-mix(in srgb, var(--page) 81%, transparent);
      -webkit-backdrop-filter: blur(20px) saturate(1.12) !important;
      backdrop-filter: blur(20px) saturate(1.12) !important;
    }
    .phone #sySheet:has([data-sport-finish]) :is(.list, .sygo) {
      background: linear-gradient(148deg, rgba(255,255,255,.10), rgba(255,255,255,.05));
    }
    .phone :is(.grain, .plate-w .halo, .plate-w .fill,
      .crt .scan, .nowl i, .ev.now .chk, .chk.ready, .cat .cg, .star svg, .star .rays),
    .phone .glass::before, .phone .glass::after, .phone .isl::before, .phone .isl::after,
    .phone #asLock:not(.on) .aarr,
    .phone:not([data-as="listen"]) .wave i {
      animation-name: none;
    }
    .phone .grain { inset: 0; }
    .phone .blob { will-change: auto; }
    .phone .screen .in { animation-name: none; }
    .phone .screen:not(.on) { visibility: hidden; }
    .phone .glass::after { mix-blend-mode: normal; }
    /* Fading the row highlight during height changes can blank agenda rows in WebView. */
    .phone #agenda .ev::before { transition: none; }
    .phone :is(.screen.mb, .daylamp.mv, .dock .glow.mv, #pracBody) {
      filter: none !important;
    }
  `;
  document.head.append(style);

  document.addEventListener('DOMContentLoaded', () => {
    const grain = document.querySelector('#phone > .grain');
    if (grain) document.querySelector('#env').append(grain);
    document.querySelector('#star animateTransform')?.remove();
  }, { once: true });
})();
