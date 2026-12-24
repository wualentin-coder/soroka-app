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
