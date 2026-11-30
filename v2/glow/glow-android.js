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
    #phone :is(.glass, .isl)::before {
      background: none;
      padding: 0;
      border: 1px solid rgba(255,255,255,.08);
      border-top-color: rgba(255,255,255,.16);
      border-right-color: color-mix(in srgb, var(--a3) 22%, transparent);
    }
    .phone .dock {
      background: linear-gradient(155deg, rgba(47,39,51,.92), rgba(18,15,24,.96) 63%, rgba(29,23,37,.94));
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
    .phone .glass::before, .phone .glass::after, .phone .isl::before, .phone .isl::after,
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
  `;
  document.head.append(style);

  document.addEventListener('DOMContentLoaded', () => {
    const grain = document.querySelector('#phone > .grain');
    if (grain) document.querySelector('#env').append(grain);
    document.querySelector('#star animateTransform')?.remove();
  }, { once: true });
})();
