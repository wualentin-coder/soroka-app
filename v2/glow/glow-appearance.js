(() => {
  'use strict';

  const appearance = document.createElement('style');
  const release = document.documentElement.dataset.glowRelease === 'true';
  if (release) document.querySelector('#star animateTransform')?.remove();
  const prototypePractice = document.documentElement.dataset.glowPractice === 'prototype';
  const practiceScreens = prototypePractice ? ['practice', ...Object.keys(SUBS).filter(id => SUBS[id] === 'practice')] : [];
  const causticScreen = practiceScreens.length
    ? `.screen.on:not(${practiceScreens.map(id => `[data-s="${id}"]`).join(',')})`
    : '.screen.on';
  // Страница внутри приложения Android: ни Telegram, ни браузера, экран целиком наш.
  const nativeApp = 'html[data-glow-release][data-glow-android]:not([data-flow-web])';
  // Экраны, у которых середина верхнего ряда свободна: место рядом с камерой достаётся им.
  const highScreens = ['more', 'note', 'film', 'recipe', 'mat', 'prod', 'marathon'];
  // Занятия во весь экран считают высоту сами, их рамка не меняется.
  const runScreens = ['pnrun', 'sprun', 'enrun', 'endeck', 'ensong', 'enread'];
  // Обложка этих экранов сама доходит до верха.
  const coverScreens = ['recipe', 'prod'];
  const webPhone = 'html[data-flow-web] #phone:not(.land) > main.screens';
  // Мягкая тень над прокрученным содержимым: оно видно до самого края, часы и кнопки читаются.
  const lightTop = (root, edge) => `
    ${root} > #head ~ .lg-top {
      height: calc(${edge} + 72px);
      background: linear-gradient(180deg, rgba(6, 6, 10, .74), rgba(6, 6, 10, .62) calc(${edge} + 6px), rgba(6, 6, 10, .32) calc(${edge} + 34px), rgba(6, 6, 10, .08) calc(${edge} + 58px), transparent);
    }
    ${root} > #head:not(.sub, .more-head) ~ .lg-top {
      height: calc(${edge} + 28px);
      background: linear-gradient(180deg, rgba(6, 6, 10, .74), rgba(6, 6, 10, .46) ${edge}, rgba(6, 6, 10, .14) calc(${edge} + 16px), transparent);
    }`;
  const of = ids => ids.map(id => `[data-s="${id}"]`).join(', ');
  appearance.textContent = `
    .glow-tilt-background { position: absolute; inset: 0; pointer-events: none; }
    #env[data-optical-background] > :not(.glow-background-media),
    #env[data-optical-background]::after { visibility: hidden; }
    .glow-background-media, .glow-background-art { position: absolute; inset: 0; pointer-events: none; }
    .glow-background-media { overflow: hidden; background: var(--ink); }
    .glow-background-art {
      translate: var(--glow-tilt-x, 0px) var(--glow-tilt-y, 0px);
    }
    /* The shared tilt is capped at 8.64px. Keep the video covering the viewport at either extreme. */
    #env[data-glow-tilt-active] .glow-background-media:not([data-drift]) .glow-background-art { inset: -10px; }
    .glow-background-media[data-drift] .glow-background-art {
      inset: calc(-1 * var(--background-margin));
      animation: var(--background-drift) 14s linear var(--background-phase) infinite;
    }
    .glow-background-media[data-paused] .glow-background-art { animation-play-state: paused; }
    .glow-background-art > :is(img, video, canvas) {
      position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: 50% var(--background-top, 50%);
    }
    .glow-background-art > :is(video, canvas) { visibility: hidden; }
    .glow-background-media[data-frame="video"] video,
    .glow-background-media[data-frame="blur"] canvas { visibility: visible; }
    .glow-background-media[data-frame="blur"] video { visibility: visible; width: 4px; height: 4px; opacity: 0.01; }
    .glow-background-media::after {
      content: ''; position: absolute; inset: 0;
      background: linear-gradient(180deg, rgb(6 6 11 / .27), rgb(6 6 11 / .38) 56%, rgb(6 6 11 / .54));
    }
    .glow-background-media:not([data-drift])::after {
      background: linear-gradient(180deg, rgb(6 6 11 / .25), rgb(6 6 11 / .53) 57%, rgb(6 6 11 / .71));
    }
    html:not([data-glow-android]) #env[data-background-soft]:not([data-optical-background]) {
      filter: blur(var(--background-radius));
    }
    /* Android keeps the canvas for media and softens the native gradient edges
       directly, leaving the WebView compositor guard in place. */
    html[data-glow-android] #env[data-background-soft] .blob {
      background: radial-gradient(closest-side, color-mix(in srgb,var(--c) calc(85% - 30% * var(--background-softness)),transparent),
        color-mix(in srgb,var(--c) 32%,transparent) calc(55% + 16% * var(--background-softness)), transparent);
    }
    html[data-glow-android] #env[data-background-soft] .fq {
      background: radial-gradient(110% 110% at var(--hx) var(--hy),#2c2535,#141019 calc(42% + 12% * var(--background-softness)),transparent 92%);
      box-shadow: inset var(--sx) var(--sy) 70px -16px color-mix(in srgb,var(--a3) 23%,transparent);
    }
    html[data-glow-android] #env[data-background-soft] .bge i {
      background: radial-gradient(50% 50% at 50% 50%,transparent calc(36% - 16% * var(--background-softness)),
        color-mix(in srgb,var(--a1) 55%,transparent) 51%,color-mix(in srgb,var(--a2) 52%,transparent) 72%,transparent);
    }
    html[data-glow-android] #env[data-background-soft] .bgc i {
      border-color: color-mix(in srgb,var(--c) calc(100% - 84% * var(--background-softness)),transparent);
      box-shadow: 0 0 calc(22px + var(--background-radius)) var(--c),
        inset 0 0 calc(30px + var(--background-radius)) color-mix(in srgb,var(--c) 35%,transparent);
    }
    .glow-background-choice {
      display: block; width: min(60%, 208px); min-width: 0; min-height: 46px;
      --fu-text: var(--text); --fu-muted: var(--muted); --fu-accent: var(--a3);
      --fu-line: rgb(255 255 255 / .15); --fu-bg: #181320; --fu-surface: #1b1525;
      --fu-time: .2s; --fu-ease: var(--ease); --fu-popover-height: 450px;
    }
    .glow-background-choice > option { display: none; }
    .glow-background-choice::part(trigger) {
      border-radius: 15px; padding-inline: 12px; font-size: 13px; font-weight: 650;
      background: linear-gradient(155deg,rgb(255 255 255 / .09),rgb(17 12 24 / .65));
      box-shadow: inset 0 1px 0 rgb(255 255 255 / .07);
    }
    .glow-background-choice::part(menu) {
      padding: 6px; border-radius: 19px; border-color: color-mix(in srgb,var(--a3) 22%,var(--fu-line));
      background: linear-gradient(155deg,#241a30,#15101d 78%); backdrop-filter: none;
      box-shadow: 0 12px 26px rgb(0 0 0 / .46), inset 0 1px 0 rgb(255 255 255 / .06);
    }
    .glow-background-choice::part(option) {
      gap: 9px; padding: 7px 10px; border-radius: 12px; font-size: 13px; font-weight: 600;
    }
    .glow-background-choice::part(selected) {
      box-shadow: inset 0 0 0 1px color-mix(in srgb,var(--a3) 24%,transparent);
    }
    .glow-background-choice::part(thumbnail) {
      flex: 0 0 29px; width: 29px; height: 32px; object-fit: cover; border-radius: 7px;
    }
    .glow-background-strength { display: grid; grid-template-columns: 1fr auto; column-gap: 8px; }
    .glow-background-strength input { grid-column: 1 / -1; min-height: 44px; margin: 0; }
    .glow-background-strength output { color: var(--muted); font-variant-numeric: tabular-nums; }
    .glow-background-strength input:focus-visible {
      outline: 2px solid var(--a3); outline-offset: 2px;
    }
    #env[data-bg="light"] { --tilt-travel: 1.8; }
    .glow-tilt-background > .bge { inset-inline: -32px; padding-inline: 32px; }
    #env:not([data-bg="light"]) .blob, #env:not([data-bg="forms"]) .bgf i,
    #env:not([data-bg="ellipse"]) .bge i, #env:not([data-bg="caustic"]) .bgc i,
    #env:not([data-bg="caustic"]) .bgc::before { animation-play-state: paused; }
    html[data-motion="off"] #env :is(.blob, .bgf i, .bge i, .bgc i),
    html[data-motion="off"] #env .bgc::before { animation: none; }
    html[data-glow-release] .phone {
      --glow-grain-tile: none;
    }
    html[data-glow-release] .phone .grain { display: none; }
    html[data-glow-release] :is(.screen, #sheet) .glass::after { --glow-surface-grain: var(--glow-grain-tile); }
    html[data-glow-release] :is(.screen, #sheet) .glass .glass::after { --glow-surface-grain: none; }
    html[data-glow-release] :is(.screen, #sheet) :is(.tk, .tkt, .plate):not(.glass)::before {
      content: ''; position: absolute; inset: 0; z-index: 1; border-radius: inherit;
      pointer-events: none; background-image: var(--glow-grain-tile);
    }
    html[data-glow-release] .phone[data-glow-grain-png] :is(.screen, #sheet) .glass::after,
    html[data-glow-release] .phone[data-glow-grain-png] .agc {
      background-size: 86px 86px, 100% 100%, 100% 100%, 100% 100%;
    }
    html[data-glow-release] .phone[data-glow-grain-png] :is(.screen, #sheet) :is(.tk, .tkt, .plate):not(.glass)::before {
      background-size: 86px 86px;
    }
    html[data-glow-release] .screen .in { animation-name: none; }
    /* Tab marker moves on the compositor: a left transition re-laid out the whole app every frame. */
    html[data-glow-release] .dock .glow {
      left: -11px; translate: var(--x); transition: translate .55s var(--ease), opacity .3s;
    }
    html[data-glow-release] #days.glow-cal-moving { overflow: clip; }
    html[data-glow-release] #cal { --pa: 0; }
    html[data-glow-release] #cal :is(.day.pop b, .daylamp.mv) { animation: none; filter: none; }
    ${release ? '.phone .star svg, .phone .star .rays { animation: none; }' : ''}
    html[data-glow-release] body { min-height: 100dvh; padding: 0; gap: 0; }
    html[data-glow-release] #phone {
      width: 100%; height: 100dvh; max-height: none;
      border-radius: 0; box-shadow: none; transition: none;
    }
    /* Telegram draws its own controls above the WebView. Only the background
       extends behind them. A live timer still gets its own row. */
    html[data-flow-web], html[data-flow-web] body {
      overscroll-behavior-x: none;
      touch-action: pan-x pan-y;
      background-color: #060608;
    }
    html[data-flow-web] {
      --flow-top: max(var(--flow-min-top, 0px), calc(max(env(safe-area-inset-top, 0px), var(--flow-safe-top, 0px)) + max(var(--flow-content-top, 0px), var(--flow-controls, 0px))));
      --flow-bottom: max(env(safe-area-inset-bottom, 0px), calc(var(--flow-safe-bottom, 0px) + var(--flow-content-bottom, 0px)));
      --flow-left: max(env(safe-area-inset-left, 0px), calc(var(--flow-safe-left, 0px) + var(--flow-content-left, 0px)));
      --flow-right: max(env(safe-area-inset-right, 0px), calc(var(--flow-safe-right, 0px) + var(--flow-content-right, 0px)));
    }
    html[data-flow-web][data-flow-fullscreen] { --flow-controls: 48px; }
    @media (orientation: portrait) {
      html[data-flow-web][data-flow-fullscreen][data-flow-notch] { --flow-min-top: 98px; }
    }
    html[data-flow-web] #phone {
      --flow-row: 8px;
      margin: var(--flow-top) var(--flow-right) var(--flow-bottom) var(--flow-left);
      height: calc(100dvh - var(--flow-top) - var(--flow-bottom));
      width: calc(100% - var(--flow-left) - var(--flow-right));
    }
    html[data-flow-web] #phone > #env { position: fixed; }
    html[data-flow-web] #phone[data-isl-busy] { --flow-row: 50px; }
    html[data-flow-web] #phone > #isl[data-st="idle"]:not(.open) { pointer-events: none; visibility: hidden; }
    html[data-flow-web] #phone > #isl:not(.open) { top: 8px; }
    html[data-flow-web] #phone:not(.land) > main.screens { top: var(--flow-row); }
    /* Приложение Android идёт на весь экран без строки состояния: сверху занята только камера посередине,
       её же обнимает островок. Ряд с вкладками, поиском или длинным заголовком встаёт сразу под камеру.
       Где середина ряда свободна, экран начинается от самого верха, а кнопки стоят по бокам от камеры.
       Прокручивается всё до края экрана, поэтому отступ лежит внутри экрана, а не над ним. */
    ${nativeApp} #phone { --flow-row: max(8px, env(safe-area-inset-top, 37px)); }
    ${nativeApp} #phone:not(.land) > main.screens { top: var(--flow-row); }
    ${nativeApp} #phone:not(.land) > main.screens > .screen:not(${of(runScreens)}) { top: calc(-1 * var(--flow-row)); }
    ${nativeApp} #phone:not(.land) > main.screens > .screen:not(${of([...runScreens, ...highScreens])})::before { content: ''; display: block; height: var(--flow-row); }
    ${nativeApp} #phone:not(.land) > #head { top: calc(var(--flow-row) + 2px); }
    ${nativeApp} #phone[data-head-high]:not(.land) > #head { top: 6px; }
    html[data-flow-web] #phone:not(.land) > #head { top: calc(var(--flow-row) + 2px); }
    /* Нарисованная клавиатура макета. В готовом приложении печатают на настоящей, а её верх
       выглядывал серой полосой под рамкой #phone на iPhone. */
    html[data-glow-release] #phone > #kbd { display: none; }
    html[data-glow-release] :is(.screen, #sheet) :is(button.chip, .btn.sm, .seg button, .ib.add, .spx, .sptsrc) { min-height: 44px; min-width: 44px; }
    html[data-glow-release] #phone .screen .kseg:not(.film-kinds) { overflow: hidden; }
    html[data-glow-release] #phone .screen .kseg:not(.film-kinds) > button { flex: 0 1 40px; min-height: 40px; min-width: 26px; padding-inline: 2px; }
    html[data-glow-release] #phone .screen .kseg:not(.film-kinds) > button.on { flex: 1 0 auto; min-width: max-content; padding-inline: 10px 12px; }
    @media (max-width: 360px) {
      html[data-glow-release] #phone .screen .kseg:not(.film-kinds) > button { min-width: 22px; padding-inline: 1px; }
      html[data-glow-release] #phone .screen .kseg:not(.film-kinds) > button.on { padding-inline: 6px 8px; font-size: 12.5px; }
      html[data-glow-release] #phone .screen .kseg:not(.film-kinds) > button.on .kl { margin-left: 4px; }
    }
    html[data-glow-release] .screen :is(.st-i, .st-add, .st-in, .search input) { min-height: 44px; }
    html[data-glow-release] .screen .sbox::before { inset: -15px; }
    html[data-glow-release] #phone :is(#nsecBtn, #lclear, .fnlc, .dp .nav) { position: relative; }
    html[data-glow-release] #phone :is(#nsecBtn, #lclear, .fnlc, .dp .nav, .bmk)::before { content: ''; position: absolute; inset: -6px; border-radius: inherit; }
    html[data-glow-release] .days.month { --h: 44px; }
    @media (min-width: 320px) and (max-width: 375px) {
      html[data-glow-release] .spweek { margin-inline: 0; padding-inline: 2px; column-gap: 0; grid-template-columns: repeat(7, minmax(0, 1fr)); }
    }
    #agc > .hd { padding-bottom: 0; }
    #agenda > .rail + .ev { padding-top: 8px; }
    #agc:has(> #agenda > .nowl:last-child) { padding-bottom: 16px; }
    #agenda > .nowl:last-child b { right: 16px; }
    #agenda > .nowl:has(.nowl-marker) { --now-travel: 12px; height: calc(14px + var(--now-travel)); }
    .nowl-marker {
      position: absolute; inset: 0 0 auto; height: 14px;
      transform: translateY(calc(var(--now-progress, 0) * var(--now-travel)));
      transition-property: none;
    }
    #agenda .ev[data-overdue]:not(.done) .chk {
      box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--a2) 68%, var(--text)),
        0 0 15px color-mix(in srgb, var(--a2) 68%, transparent);
    }

    #phone > main.screens[data-glow-caustic] .screen.on :is(.cal, .near, .cat, .search) {
      background: linear-gradient(152deg, rgba(255,255,255,.115), rgba(12,10,19,.11) 58%, rgba(12,10,19,.24));
    }
    #phone > main.screens[data-glow-caustic] ${causticScreen} .glass:not(.glass .glass) {
      backdrop-filter: blur(13px) saturate(1.32);
      -webkit-backdrop-filter: blur(13px) saturate(1.32);
    }

    /* ── 2 новых 120Hz CSS-фона по референсам: Затмение и Лучи ── */
    .bgecl, .bgray {
      position: absolute; inset: 0; pointer-events: none; opacity: 0;
      transition: opacity 1s var(--ease); overflow: hidden;
    }
    #env[data-bg="eclipse"] .bgecl { opacity: 1; }
    #env[data-bg="rays"] .bgray { opacity: 1; }
    #env:is([data-bg="eclipse"], [data-bg="rays"]) { background: #040407; }
    #env:not([data-bg="eclipse"]) .bgecl i,
    #env:not([data-bg="rays"]) .bgray i { animation-play-state: paused; }
    .bgecl i, .bgray i { position: absolute; pointer-events: none; display: block; }
    .bgecl .eh {
      left: 50%; top: 52%; width: 620px; height: 620px; margin: -310px 0 0 -310px; border-radius: 50%;
      background:
        radial-gradient(closest-side at 50% 48%,
          color-mix(in srgb, var(--a4) 52%, transparent) 0%,
          color-mix(in srgb, var(--a3) 42%, transparent) 22%,
          color-mix(in srgb, var(--a2) 26%, transparent) 44%,
          color-mix(in srgb, var(--a1) 14%, transparent) 66%,
          transparent 90%);
      opacity: .9;
      animation: glow-eclipse-drift 22s ease-in-out infinite alternate;
    }
    .bgecl .ec {
      left: 50%; top: 52%; width: 320px; height: 320px; margin: -160px 0 0 -160px; border-radius: 50%;
      background:
        radial-gradient(closest-side at 50% 44%,
          rgba(4,4,7,.92) 0%,
          rgba(4,4,7,.84) 38%,
          rgba(4,4,7,.46) 66%,
          rgba(4,4,7,0) 100%);
      transform: translate3d(0, 10px, 0);
      animation: glow-eclipse-core 22s ease-in-out infinite alternate;
    }
    .bgecl .er {
      left: 50%; top: 68%; width: 420px; height: 220px; margin: 0 0 0 -210px; border-radius: 50%;
      background:
        radial-gradient(ellipse 64% 72% at 50% 18%,
          color-mix(in srgb, var(--a3) 46%, transparent) 0%,
          color-mix(in srgb, var(--a2) 24%, transparent) 38%,
          color-mix(in srgb, var(--a1) 12%, transparent) 66%,
          transparent 88%);
      opacity: .76;
      animation: glow-eclipse-reflect 22s ease-in-out infinite alternate;
    }
    @keyframes glow-eclipse-drift {
      0% { transform: translate3d(-14px, -10px, 0) scale(.96); }
      50% { transform: translate3d(12px, 6px, 0) scale(1.06); }
      100% { transform: translate3d(-8px, 14px, 0) scale(1.02); }
    }
    @keyframes glow-eclipse-core {
      0% { transform: translate3d(-10px, 12px, 0) scale(.99); }
      50% { transform: translate3d(10px, 18px, 0) scale(1.02); }
      100% { transform: translate3d(-6px, 14px, 0) scale(1); }
    }
    @keyframes glow-eclipse-reflect {
      0% { transform: translate3d(-12px, 0, 0) scaleX(.95); opacity: .68; }
      50% { transform: translate3d(10px, 6px, 0) scaleX(1.08); opacity: .88; }
      100% { transform: translate3d(-6px, -4px, 0) scaleX(1.02); opacity: .76; }
    }
    .bgray .rf {
      left: -35%; top: -25%; right: -35%; bottom: -25%;
      transform-origin: 50% 82%;
      background:
        repeating-conic-gradient(from -12deg at 50% 82%,
          color-mix(in srgb, var(--a4) 30%, #090912) 0deg 6deg,
          color-mix(in srgb, var(--a3) 56%, transparent) 10deg 14deg,
          rgba(4, 4, 9, .92) 17deg 20deg,
          color-mix(in srgb, var(--a2) 48%, transparent) 24deg 29deg,
          color-mix(in srgb, var(--a1) 42%, transparent) 33deg 39deg,
          rgba(4, 4, 9, .86) 40deg 43deg);
      opacity: .92;
      animation: glow-rays-drift 28s ease-in-out infinite alternate;
    }
    .bgray .rv {
      inset: 0;
      background:
        radial-gradient(ellipse 85% 48% at 50% 86%, color-mix(in srgb, var(--a4) 38%, transparent), transparent 68%),
        linear-gradient(180deg, rgba(4,4,8,.68) 0%, rgba(4,4,8,.18) 38%, rgba(4,4,8,.28) 68%, rgba(4,4,8,.76) 100%);
    }
    @keyframes glow-rays-drift {
      0% { transform: rotate(-6deg) scale(1.02); }
      50% { transform: rotate(5deg) scale(1.08); }
      100% { transform: rotate(-2deg) scale(1.04); }
    }
    html[data-glow-android] #env[data-background-soft] :is(.bgecl .eh, .bgecl .er) { opacity: calc(.88 - .28 * var(--background-softness)); }
    html[data-glow-android] #env[data-background-soft] .bgray .rf { opacity: calc(.92 - .34 * var(--background-softness)); }
    html[data-motion="off"] #env :is(.bgecl i, .bgray i) { animation: none; }

    /* ── Ref Polish v4 (Ultra-Clean Minimalist Frosted Glass) ── */
    html[data-glow-release] #phone[data-glow-grain-png] .glass::after {
      mix-blend-mode: normal;
    }
    html[data-glow-release] #phone :is(.glass, .agc)::before {
      opacity: 0;
    }
    html[data-glow-release] #phone [data-glow-rim]::before {
      opacity: .28;
    }
    html[data-glow-release] #phone :is(.cal, .near, .list:not(.agc .list), .card)::after {
      opacity: .7;
    }
    html[data-glow-release] #phone :is(.glass, .agc) {
      --glass-fill: rgba(14, 15, 22, .38);
    }

    /* Pure Crystal Frosted Glass for content cards */
    html[data-glow-release] #phone :is(.cal, .near, .list:not(.agc .list), .mlst, .alst, .ingc, .rsteps, .card) {
      border-radius: 32px;
      backdrop-filter: blur(22px) saturate(150%);
      -webkit-backdrop-filter: blur(22px) saturate(150%);
      background: rgba(14, 15, 22, .38);
    }
    html[data-glow-android][data-glow-release] #phone :is(.cal, .near, .list:not(.agc .list), .mlst, .alst, .ingc, .rsteps, .card) {
      background:
        radial-gradient(96% 62% at 14% 0%, rgba(255, 255, 255, .13) 0%, rgba(255, 255, 255, .035) 46%, transparent 76%),
        linear-gradient(168deg, rgba(255, 255, 255, .06) 0%, rgba(12, 15, 24, .44) 48%, rgba(8, 10, 18, .56) 100%);
    }
    html[data-glow-release] #phone .card { border-radius: 28px; }
    html[data-glow-release] #phone .agc {
      border-radius: 32px;
      backdrop-filter: blur(22px) saturate(150%);
      -webkit-backdrop-filter: blur(22px) saturate(150%);
      background:
        var(--glow-grain-tile, none) repeat,
        linear-gradient(180deg, rgba(255,255,255,.035), transparent 32%),
        linear-gradient(180deg, transparent, transparent),
        rgba(14, 15, 22, .38);
    }
    html[data-glow-android][data-glow-release] #phone .agc {
      background:
        var(--glow-grain-tile, none) repeat,
        radial-gradient(96% 62% at 14% 0%, rgba(255, 255, 255, .13) 0%, rgba(255, 255, 255, .035) 46%, transparent 76%),
        linear-gradient(168deg, rgba(255, 255, 255, .06) 0%, rgba(12, 15, 24, .44) 48%, rgba(8, 10, 18, .56) 100%);
    }
    html[data-glow-release] #phone[data-glow-grain-png] .agc {
      background-size: 86px 86px, 100% 100%, 100% 100%, 100% 100%;
    }
    html[data-glow-android][data-glow-release] #phone[data-glow-grain-png] .agc {
      background-size: 86px 86px, 100% 100%, 100% 100%;
    }

    /* Focal satin hero plate (reserved for .plate & single active #prac .pr.on .plate) */
    html[data-glow-release] #phone .plate {
      border-radius: 32px;
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.32),
        inset 0 0 0 1px rgba(255,255,255,.08);
    }
    html[data-glow-release] #phone #prac .pr .plate { border-radius: 28px; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr:not(.on) .plate { background: none; box-shadow: none; }
    /* Прежнее стекло: плотные плитки, цвет только у выбранной. */
    html[data-glow-release] #phone[data-glass="old"] #prac .pr:not(.on) .plate {
      background: rgba(16, 17, 24, .88);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.10), inset 0 0 0 1px rgba(255,255,255,.05);
    }
    html[data-glow-release] #phone[data-glass="old"] #prac .pr.on .plate {
      background: var(--pr-color);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.32), 0 14px 36px rgba(0,0,0,.38);
    }
    html[data-glow-release] #phone[data-glass="old"] #prac .pr.on .fill { display: none; }
    html[data-glow-release] #phone :is(#prac, .plgrid, .plhero) {
      --pr-color:
        radial-gradient(92% 68% at 16% 2%, color-mix(in srgb, var(--a4) 72%, #ffe6c8) 0%, color-mix(in srgb, var(--a3) 38%, transparent) 44%, transparent 74%),
        radial-gradient(88% 66% at 88% 12%, color-mix(in srgb, var(--a2) 66%, #e69eb3) 0%, transparent 66%),
        radial-gradient(125% 74% at 48% 54%, color-mix(in srgb, var(--a1) 62%, #1f4888) 0%, #0d1c3d 56%, transparent 86%),
        linear-gradient(180deg, #1b2238 0%, #0a1020 62%, #05060c 100%);
    }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr.on .plate { box-shadow: 0 14px 36px rgba(0,0,0,.38); }
    html[data-glow-release] #phone #prac .pr.on .glyph {
      color: #fff;
      filter: none;
    }
    html[data-glow-release] #phone #prac .pr.on b {
      text-shadow: 0 1px 10px rgba(0,0,0,.38);
    }
    html[data-glow-release] #phone :is(.mhot, .pay, .tx, .ex) { border-radius: 26px; }
    html[data-glow-release] #phone :is(#sheet, .addsheet, .sysheet, .fnsheet) { border-radius: 34px; }
    html[data-glow-release] #phone .grab {
      width: 36px; height: 4px; border-radius: 999px; background: rgba(255,255,255,.20);
    }
    html[data-glow-release] #phone .rw + .rw {
      box-shadow: none;
      border-top: 1px dotted rgba(255,255,255,.08);
    }

    /* Borderless ultra-clean controls */
    html[data-glow-release] #phone :is(.head .ib, .cal .nav, .agc .add, .srow .ib, .dacts .ib, .cnav .ib, .ctop .ib, .rport .ib, .ame) {
      border-radius: 999px;
      background: rgba(255,255,255,.07);
    }
    html[data-glow-release] #phone :is(.search, .seg, .seg .lamp, .seg button, .chip, .pill, .btn, .btn.sm, .toast, .kseg, .kseg button) {
      border-radius: 999px;
    }
    html[data-glow-release] #phone .search {
      background: rgba(14, 15, 22, .42);
    }
    html[data-glow-android][data-glow-release] #phone .search {
      background: linear-gradient(170deg, rgba(255, 255, 255, .09), rgba(14, 17, 26, .48) 55%, rgba(10, 12, 20, .58));
    }
    html[data-glow-release] #phone .btn.main {
      background: linear-gradient(150deg, color-mix(in srgb, var(--a4) 90%, #fff), var(--a3) 54%, var(--a2));
      box-shadow: inset 0 1px 0 rgba(255,255,255,.72), 0 8px 22px color-mix(in srgb, var(--a3) 30%, transparent);
    }
    html[data-glow-release] #phone .btn.glass {
      background: rgba(255,255,255,.08);
    }

    /* Editorial airy typography */
    html[data-glow-release] #phone .head h1 { font-weight: 400; font-size: 24px; letter-spacing: -.03em; }
    html[data-glow-release] #phone .cal .ttl { font-weight: 400; font-size: 18px; letter-spacing: -.025em; padding-left: 4px; }
    html[data-glow-release] #phone .sect h2 { font-weight: 500; font-size: 13.5px; letter-spacing: .01em; color: rgba(244,241,236,.52); }
    html[data-glow-release] #phone :is(.ev b, .nb b, .rw b, .tx b, .mrb b, .ab b, .cat b, #prac .pr b) {
      font-weight: 500; letter-spacing: -.01em;
    }
    html[data-glow-release] #phone :is(.ev small, .nb small, .rw small, .tx small, .mrb small, .ab small) {
      color: rgba(244,241,236,.44);
    }
    html[data-glow-release] #phone :is(.bal .sum b, .focus .big b, .job .pct b, .pfocus .big b, .ctm .big b) {
      font-weight: 300; letter-spacing: -.055em;
      text-shadow: 0 0 24px color-mix(in srgb, var(--a3) 26%, transparent);
    }

    /* Clean Calendar card & crisp white active day capsule */
    html[data-glow-release] #phone .cal { padding: 16px 14px 18px; }
    html[data-glow-release] #phone .cal .top { padding: 0 2px 14px; gap: 6px; }
    html[data-glow-release] #phone .seg {
      background: rgba(255,255,255,.055);
      box-shadow: none;
    }
    html[data-glow-release] #phone .seg .lamp {
      background: rgba(255,255,255,.13);
    }
    html[data-glow-release] #phone .westrip {
      background: transparent;
      box-shadow: none;
    }
    html[data-glow-release] #phone .day b { font-weight: 400; }
    html[data-glow-release] #phone .day span { font-weight: 500; letter-spacing: .06em; }
    html[data-glow-release] #phone .day.today:not(.sel) {
      border-radius: 18px;
      box-shadow: inset 0 0 0 1px rgba(255,255,255,.22);
    }
    html[data-glow-release] #phone .days.month .day.today:not(.sel) { border-radius: 14px; }
    html[data-glow-release] #phone .day {
      transition: transform .18s cubic-bezier(.22, 1.24, .36, 1);
    }
    html[data-glow-release] #phone .day:active {
      transform: scale(.92);
    }
    html[data-glow-release] #phone .daylamp {
      border-radius: 18px;
      background:
        var(--glow-grain-tile, none) repeat,
        radial-gradient(110% 78% at 24% 0%, rgba(255, 255, 255, .30) 0%, rgba(255, 255, 255, .08) 48%, transparent 78%),
        linear-gradient(170deg, rgba(255, 255, 255, .20) 0%, rgba(255, 255, 255, .09) 54%, rgba(255, 255, 255, .04) 100%);
      background-size: 86px 86px, 100% 100%, 100% 100%;
    }
    html[data-glow-release] #phone .days.month .daylamp { border-radius: 14px; }
    html[data-glow-release] #phone .day.sel b {
      color: #fff;
      font-weight: 600;
      text-shadow: none;
    }
    html[data-glow-release] #phone .day.sel span {
      color: rgba(255, 255, 255, .74);
      font-weight: 600;
    }
    html[data-glow-release] #phone .day.sel .dot {
      background: #fff;
      box-shadow: none;
    }

    /* Clean Agenda — pixel-centered rail + tactile press & completion animations */
    html[data-glow-release] #phone .agc .hd { padding: 12px 12px 6px 20px; }
    html[data-glow-release] #phone .agc .prog { height: 2px; background: rgba(255,255,255,.07); }
    html[data-glow-release] #phone .agc .rail {
      width: 2px;
      left: 28px;
      background: linear-gradient(180deg, rgba(255,255,255,.12), rgba(255,255,255,.07) 75%, rgba(255,255,255,.02));
      opacity: 1;
    }
    html[data-glow-release] #phone .ev .more > div::before {
      width: 2px;
      left: 20px;
    }
    html[data-glow-release] #phone .chk {
      width: 22px; height: 22px;
      background: rgba(10,11,16,.85);
      box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--c, var(--a3)) 68%, rgba(255,255,255,.22));
      transition: transform .22s cubic-bezier(.22, 1.3, .36, 1), background .24s ease, box-shadow .28s ease;
    }
    html[data-glow-release] #phone .chk:active {
      transform: scale(.82);
    }
    @keyframes glow-chk-pop {
      0% { transform: scale(.80); }
      48% { transform: scale(1.22); }
      100% { transform: scale(1); }
    }
    html[data-glow-release] #phone :is(.ev.done, .trow.done, .mrow2.done, .lrow.done, .ingr.have) .chk {
      background: var(--c, var(--a3));
      box-shadow: 0 0 12px color-mix(in srgb, var(--c, var(--a3)) 48%, transparent);
      animation: glow-chk-pop .38s cubic-bezier(.22, 1.35, .36, 1);
    }
    html[data-glow-release] #phone .nowl i {
      width: 6px; height: 6px; left: 18px; top: 4px; box-shadow: none;
    }
    html[data-glow-release] #phone .nowl span { text-shadow: none; font-weight: 600; }
    html[data-glow-release] #phone .nowl b { box-shadow: none; opacity: .55; }
    html[data-glow-release] #phone #agenda .ev {
      transition: transform .22s cubic-bezier(.22, 1.18, .36, 1), opacity .35s ease, background .25s ease;
    }
    html[data-glow-release] #phone #agenda .ev:active {
      transform: scale(.982);
    }
    html[data-glow-release] #phone .ev::before {
      background: linear-gradient(90deg,
        color-mix(in srgb, var(--c, var(--a2)) 16%, rgba(255,255,255,.06)) 0%,
        rgba(255,255,255,.03) 68%,
        transparent 100%);
    }
    html[data-glow-release] #phone #agenda .ev:active::before {
      opacity: 1;
    }
    html[data-motion="off"][data-glow-release] #phone :is(.ev.done, .trow.done, .mrow2.done, .lrow.done, .ingr.have) .chk {
      animation: none;
    }

    /* Ultra-clean Dock & sculpted Star */
    html[data-glow-release] #phone .dock {
      border-radius: 999px;
      height: 62px;
      left: 16px;
      right: 16px;
      bottom: max(18px, env(safe-area-inset-bottom, 18px));
      background: rgba(14, 15, 22, .52);
      backdrop-filter: blur(24px) saturate(155%);
      -webkit-backdrop-filter: blur(24px) saturate(155%);
    }
    html[data-glow-android][data-glow-release] #phone .dock,
    html[data-glow-android][data-glow-release] #phone #ntool {
      background: linear-gradient(172deg, rgba(58, 60, 70, .88) 0%, rgba(17, 19, 28, .93) 38%, rgba(9, 11, 18, .95) 100%);
    }
    html[data-glow-android][data-glow-release] #phone .glass.addsheet {
      background: linear-gradient(170deg, rgba(255, 255, 255, .09), rgba(14, 16, 24, .82) 38%, rgba(10, 12, 19, .88) 100%);
    }
    html[data-glow-release] #phone .tab {
      height: 62px;
      z-index: 1;
      color: #fff;
    }
    /* Плавная смена цвета пересчитывала стили приложения каждый кадр перехода (две трети его работы).
       Прозрачность ведёт композитор, вид тот же. */
    html[data-glow-release] #phone .tab :is(svg, .tab-label) {
      opacity: .46;
      transition: opacity .3s, transform .4s var(--ease);
    }
    html[data-glow-release] #phone .tab.on :is(svg, .tab-label) { opacity: 1; }
    html[data-glow-release] #phone .tab.on svg {
      transform: translateY(-2px);
      filter: none;
    }
    html[data-glow-release] #phone .tab-label { display: none; }
    html[data-glow-release] #phone .dock .glow {
      width: 22px;
      height: 3px;
      left: -11px;
      top: auto;
      bottom: 10px;
      margin-top: 0;
      border-radius: 3px;
      z-index: 2;
      will-change: transform;
      contain: layout style;
      /* Именно translate: scale из lg-drop умножал бы сдвиг в transform, и полоска улетала за край. */
      translate: var(--x);
      transition: translate .5s var(--ease), opacity .25s;
      background: var(--a3);
      box-shadow: 0 0 8px var(--a3), 0 0 16px color-mix(in srgb, var(--a2) 70%, transparent);
    }
    html[data-glow-release] #phone .star { margin-top: -24px; z-index: 2; }
    html[data-glow-release] #phone .star .rays {
      inset: -16px;
      background: radial-gradient(closest-side,
        rgba(255,255,255,.38),
        color-mix(in srgb, var(--a4) 14%, transparent) 46%,
        transparent 72%);
      opacity: .34;
    }
    html[data-glow-release] #phone .star .orb { border-color: rgba(255,255,255,.14); opacity: .35; }
    html[data-glow-release] #phone .star svg { filter: drop-shadow(0 2px 12px rgba(0,0,0,.35)); }

    /* Calm uniform frosted-glass Saved tiles */
    html[data-glow-release] #phone .cat {
      border-radius: 28px;
      overflow: hidden;
      backdrop-filter: blur(22px) saturate(150%);
      -webkit-backdrop-filter: blur(22px) saturate(150%);
      background: linear-gradient(170deg, rgba(255,255,255,.075) 0%, rgba(14,15,22,.42) 55%, rgba(10,11,17,.54) 100%);
    }
    html[data-glow-android][data-glow-release] #phone .cat {
      background:
        radial-gradient(96% 64% at 18% 0%, rgba(255, 255, 255, .14) 0%, rgba(255, 255, 255, .04) 46%, transparent 76%),
        linear-gradient(168deg, rgba(255, 255, 255, .06) 0%, rgba(13, 16, 26, .46) 52%, rgba(9, 11, 19, .60) 100%);
    }
    html[data-glow-release] #phone .cat::before { opacity: 0; }
    html[data-glow-release] #phone .cat .cg { display: none; }
    html[data-glow-release] #phone .cat .glyph {
      color: rgba(255,255,255,.92);
      filter: none;
    }
    html[data-glow-release] #phone .cat b {
      font-size: 13.5px;
      font-weight: 500;
      color: rgba(255,255,255,.90);
      text-shadow: none;
    }

    /* Frosted glass backdrop for Note reading & editing */
    html[data-glow-release] #phone::before {
      content: "";
      position: absolute;
      inset: 0;
      z-index: 2;
      pointer-events: none;
      opacity: 0;
      transition: opacity .34s var(--ease);
    }
    html[data-glow-release] #phone.noting::before {
      opacity: 1;
      background:
        var(--glow-grain-tile, none) repeat,
        linear-gradient(180deg, rgba(11, 12, 20, .60) 0%, rgba(10, 11, 18, .54) 48%, rgba(8, 9, 15, .68) 100%);
      background-size: 86px 86px, 100% 100%;
      backdrop-filter: blur(28px) saturate(140%);
      -webkit-backdrop-filter: blur(28px) saturate(140%);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, .10);
    }
    html[data-glow-android][data-glow-release] #phone.noting::before {
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
      background:
        var(--glow-grain-tile, none) repeat,
        radial-gradient(95% 50% at 50% 0%, rgba(255, 255, 255, .07), transparent 60%),
        linear-gradient(180deg, rgba(11, 13, 22, .68) 0%, rgba(9, 11, 19, .62) 48%, rgba(7, 9, 16, .74) 100%);
      background-size: 86px 86px, 100% 100%, 100% 100%;
    }
    html[data-glow-release] #phone .screen[data-s="note"] .ntitle {
      font-weight: 700;
      color: #fff;
      letter-spacing: -.03em;
    }
    html[data-glow-release] #phone .screen[data-s="note"] .nmeta {
      color: rgba(244, 241, 236, .54);
    }
    html[data-glow-release] #phone .screen[data-s="note"] .nbody {
      color: rgba(248, 246, 242, .93);
      line-height: 1.65;
    }
    html[data-glow-release] #phone #ntool {
      border-radius: 999px;
      height: 62px;
      left: 16px;
      right: 16px;
      background: rgba(14, 15, 22, .56);
      backdrop-filter: blur(24px) saturate(155%);
      -webkit-backdrop-filter: blur(24px) saturate(155%);
    }
    html[data-glow-release] #phone .nstar .rays {
      inset: -16px;
      background: radial-gradient(closest-side,
        rgba(255, 255, 255, .36),
        color-mix(in srgb, var(--a4) 14%, transparent) 46%,
        transparent 72%);
      opacity: .34;
    }
    html[data-glow-release] #phone .nstar svg {
      filter: drop-shadow(0 2px 12px rgba(0, 0, 0, .35));
    }

    /* ── Perf: CSS containment & skipping style/layout on hidden screens ── */
    html[data-glow-release] #phone main.screens > .screen { contain: layout style; }
    html[data-glow-release] #phone main.screens > .screen:not(.on):not(.glow-leaving):not(.glow-painting) { content-visibility: hidden; }
    html[data-glow-release] #phone > #env { contain: strict; }
    html[data-glow-release] #phone > #dock { contain: layout style; }

    /* ── Perf: isolate Android compositor layers above 60fps video background ── */
    html[data-glow-android][data-glow-release] #env .glow-background-art > video {
      transform: translateZ(0);
      will-change: transform;
    }
    html[data-glow-android][data-glow-release] #phone > #dock {
      transform: translateZ(0);
      will-change: transform;
    }
    html[data-glow-android] #wallet .wcard {
      box-shadow: inset 0 1px 0 rgba(255,255,255,.38), inset 0 0 0 1px rgba(255,255,255,.14), 0 -2px 8px rgba(0,0,0,.22), 0 8px 16px rgba(0,0,0,.32);
    }
    html[data-glow-android] #wallet .wcard.open {
      box-shadow: inset 0 1px 0 rgba(255,255,255,.48), inset 0 0 0 1px rgba(255,255,255,.22), 0 10px 22px rgba(0,0,0,.38);
    }
    html[data-glow-android] #wallet .wcard .lcode {
      box-shadow: none;
    }
    html[data-glow-android] #codev {
      background: rgba(8,7,11,.90);
    }
    html[data-glow-android] #codev .cvp {
      box-shadow: 0 0 0 1px rgba(255,255,255,.42), 0 14px 28px rgba(0,0,0,.44);
    }

    /* ── Perf: hide inactive CSS backgrounds so their blur/mask layers and animations stop completely ── */
    html[data-glow-release] #env:not([data-bg="light"]) .blob,
    html[data-glow-release] #env:not([data-bg="forms"]) .bgf,
    html[data-glow-release] #env:not([data-bg="ellipse"]) .bge,
    html[data-glow-release] #env:not([data-bg="caustic"]) .bgc,
    html[data-glow-release] #env:not([data-bg="eclipse"]) .bgecl,
    html[data-glow-release] #env:not([data-bg="rays"]) .bgray { display: none; visibility: hidden; animation-play-state: paused; }

    /* Replace heavy filter:blur(24px/40px) on giant radial-gradient circles with smooth stops */
    html[data-glow-release] #env[data-bg="light"] .blob {
      filter: none;
      will-change: transform;
      background: radial-gradient(closest-side,
        color-mix(in srgb, var(--c) 76%, transparent) 0%,
        color-mix(in srgb, var(--c) 46%, transparent) 32%,
        color-mix(in srgb, var(--c) 18%, transparent) 62%,
        color-mix(in srgb, var(--c) 4%, transparent) 84%,
        transparent 100%);
    }
    html[data-glow-release] #env[data-bg="forms"] .bgf .fl {
      filter: none;
      background: radial-gradient(closest-side,
        color-mix(in srgb, var(--a3) 60%, transparent) 0%,
        color-mix(in srgb, var(--a2) 40%, transparent) 32%,
        color-mix(in srgb, var(--a1) 20%, transparent) 64%,
        transparent 100%);
    }

    /* ── Perf: zero GPU backdrop-filter on closed overlays, inactive toolbars, and nested glass ── */
    html[data-glow-release] #phone > :is(#sheet, #addSheet, #sySheet, #fnSheet, #imenu, #toast, #fsheet):not(.on),
    html[data-glow-release] #phone > :is(#sheet, #addSheet, #sySheet, #fnSheet, #imenu, #asx, #fsheet):not(.on) .glass,
    html[data-glow-release] #phone:not(.noting) #ntool,
    html[data-glow-release] #phone:not(.noting) #ntool .glass,
    html[data-glow-release] #phone:not(.listing) #lbar,
    html[data-glow-release] #phone:not(.egchatting) #egBar,
    html[data-glow-release] #phone:not(.egchatting) #egBar .glass,
    html[data-glow-release] #phone:not(.marnewing) #mnbar,
    html[data-glow-release] #phone:not(.recipeing) #rcbar,
    html[data-glow-release] #phone:not(.kbon) #kbd,
    html[data-glow-release] #phone .head:not(.sub) #hAct {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    html[data-glow-release] #phone:not(.egchatting) #egBar,
    html[data-glow-release] #phone:not(.egchatting) #egBar :is(.glass, .ib, .btn, input),
    html[data-glow-release] #phone .head:not(.sub) :is(#back, #hAct) {
      box-shadow: none !important;
    }
    html[data-glow-release] #phone :is(.glass, .agc) :is(.glass, .ib, .btn) {
      backdrop-filter: none;
      -webkit-backdrop-filter: none;
    }

    /* ── Perf: strip hidden filters, blur(3px) on radial rays, and SVG #mbx filter on dock glow ── */
    html[data-glow-release] #phone #isl:not(.open) #islX,
    html[data-glow-release] #phone #imenu:not(.on) :is(button, svg),
    html[data-glow-release] #phone #sheet:not(.on) #wave,
    html[data-glow-release] #phone #cook:not(.on) #cbg,
    html[data-glow-release] #phone :is(.star, .nstar) .rays,
    html[data-glow-release] #phone .dock .glow.mv {
      filter: none;
    }

    /* ── Жидкое стекло ──
       Свет падает слева сверху. Грань яркая у источника, в противоположном углу лежит отражение
       в цвете палитры, а по бокам кромка гаснет. Всё это статичные внутренние тени: без масок,
       размытия и анимации, поэтому на телефоне прокрутка и переходы не дорожают. */
    html[data-glow-release] #phone {
      --lg-spring: cubic-bezier(.22, 1.3, .36, 1);
      --lg-bounce: color-mix(in srgb, var(--a3) 34%, rgba(255, 255, 255, .26));
      --lg-edge:
        inset 1px 1px 0 -.4px rgba(255, 255, 255, .40),
        inset -1px -1px 0 -.4px var(--lg-bounce),
        inset 0 0 0 .75px rgba(255, 255, 255, .055);
      --lg-depth:
        inset 0 18px 22px -20px rgba(255, 255, 255, .30),
        inset 0 -20px 26px -22px color-mix(in srgb, var(--a3) 34%, transparent);
      --lg-small:
        inset 1px 1px 0 -.4px rgba(255, 255, 255, .42),
        inset -1px -1px 0 -.4px rgba(255, 255, 255, .16),
        inset 0 -8px 12px -10px color-mix(in srgb, var(--a3) 40%, transparent);
    }
    @supports (transition-timing-function: linear(0, 1)) {
      html[data-glow-release] #phone {
        --lg-spring: linear(0, .012 1.2%, .05 2.6%, .21 6.2%, .62 14.4%, .81 19.2%, .945 24.2%, .99 26.8%, 1.021 29.6%, 1.043 33.6%, 1.047 38.4%, 1.012 53.6%, 1 64%, .998 78%, 1);
      }
    }
    html[data-glow-release] #phone.rim-off { --lg-bounce: rgba(255, 255, 255, .13); }
    html[data-glow-release] #phone :is(.cal, .near, .list:not(.agc .list), .mlst, .alst, .ingc, .rsteps, .card, .agc) {
      box-shadow: var(--lg-edge), var(--lg-depth), 0 16px 36px rgba(0, 0, 0, .28);
    }
    /* Плитки «Сохранённого» спокойные: та же грань, без цветного отсвета. */
    html[data-glow-release] #phone .cat {
      --lg-bounce: rgba(255, 255, 255, .17);
      box-shadow:
        inset 1px 1px 0 -.4px rgba(255, 255, 255, .36), inset -1px -1px 0 -.4px var(--lg-bounce),
        inset 0 0 0 .75px rgba(255, 255, 255, .05), inset 0 18px 22px -20px rgba(255, 255, 255, .26),
        0 12px 26px rgba(0, 0, 0, .24);
    }
    html[data-glow-release] #phone :is(.dock, #ntool) {
      box-shadow:
        inset 1px 1.2px 0 -.4px rgba(255, 255, 255, .52),
        inset -1px -1.2px 0 -.4px var(--lg-bounce),
        inset 0 0 0 .75px rgba(255, 255, 255, .07),
        inset 0 14px 16px -13px rgba(255, 255, 255, .30),
        inset 0 -12px 16px -13px color-mix(in srgb, var(--a3) 34%, transparent),
        0 14px 30px rgba(0, 0, 0, .42);
    }
    html[data-glow-release] #phone :is(.addsheet, .sheet, .fsheet) {
      box-shadow: var(--lg-edge), inset 0 22px 30px -26px rgba(255, 255, 255, .30), 0 18px 48px rgba(0, 0, 0, .52);
    }
    html[data-glow-release] #phone .search { box-shadow: var(--lg-edge), inset 0 12px 16px -14px rgba(255, 255, 255, .22); }
    html[data-glow-release] #phone :is(.head .ib, .cal .nav, .agc .add, .srow .ib, .dacts .ib, .cnav .ib, .ctop .ib, .rport .ib, .ame, .btn.glass) {
      box-shadow: var(--lg-small);
    }
    html[data-glow-release] #phone .seg .lamp {
      box-shadow: var(--lg-small), 0 3px 10px rgba(0, 0, 0, .20);
      transition: transform .62s var(--lg-spring);
    }
    html[data-glow-release] #phone .daylamp {
      box-shadow:
        inset 1px 1px 0 -.3px rgba(255, 255, 255, .62),
        inset -1px -1px 0 -.3px var(--lg-bounce),
        inset 0 0 0 .75px rgba(255, 255, 255, .12),
        inset 0 -14px 16px -13px color-mix(in srgb, var(--a3) 46%, transparent),
        0 8px 18px rgba(0, 0, 0, .26);
    }
    /* Ровная обводка поверх грани давала вторую рамку. */
    html[data-glow-android][data-glow-release] #phone [data-glow-rim]::before { opacity: 0; }

    /* Ореол под плашками занятий без размытия превращался в красную черту. */
    html[data-glow-android][data-glow-release] #phone #prac .halo { display: none; }
    html[data-glow-android][data-glow-release] #phone #prac .pr.on .plate {
      box-shadow: 0 12px 26px -10px color-mix(in srgb, var(--a2) 52%, transparent);
    }

    /* Meadow, по рефу пользователя: небо сверху, зелёная дуга света внутри, светящаяся кромка.
       Подпись стоит на зелёной дуге, где белый текст читается. */
    html[data-glow-release] #phone[data-pal="meadow"] {
      --lg-small:
        inset 1px 1px 0 -.4px rgba(244, 226, 190, .50),
        inset -1px -1px 0 -.4px rgba(126, 226, 196, .42),
        inset 0 -8px 12px -10px rgba(168, 208, 62, .34);
    }
    html[data-glow-release] #phone .stpal [data-stpal="meadow"] { background: linear-gradient(180deg, #4fabbd 12%, #a8d03e 62%, #3a9a42); }
    html[data-glow-release] #phone[data-pal="meadow"] :is(#prac, .plgrid, .plhero) {
      --pr-color:
        radial-gradient(26% 19% at 21% 81%, #349b74 0%, rgba(62, 158, 84, .80) 46%, transparent 100%),
        radial-gradient(26% 19% at 79% 81%, #349b74 0%, rgba(62, 158, 84, .80) 46%, transparent 100%),
        radial-gradient(58% 25% at 50% 75%, #3b9840 0%, rgba(62, 154, 64, .97) 48%, transparent 100%),
        radial-gradient(74% 50% at 50% 14%, #5cb1ba 0%, rgba(96, 178, 184, .90) 46%, transparent 100%),
        linear-gradient(180deg, #9dbfb0 0%, #9fc0a0 40%, #a3bd62 62%, #a9bf4c 80%, #a2b465 100%);
    }
    html[data-glow-release] #phone[data-pal="meadow"] #prac .pr.on .plate {
      box-shadow: 0 14px 32px -12px rgba(58, 154, 66, .55);
    }

    /* Плитки «Занятий» — прозрачное стекло по рефу пользователя. Рисунок внутри даёт только живой фон Flow:
       его уменьшенную копию рисует refraction() и пропускает через карту линзы. backdrop-filter не нужен:
       в Samsung WebView он мерцает, а изгибать фон Safari не умеет. */
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate,
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr.on .plate { background: none; border-radius: 27px; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .fill {
      display: block; inset: 0; opacity: 1; background: none; animation: none; transition: none;
    }
    #phone:not([data-glass="old"]) #prac .pr .fill::before, #phone:not([data-glass="old"]) #prac .pr .fill::after {
      content: ""; position: absolute; pointer-events: none; filter: none; animation: none;
    }
    #phone:not([data-glass="old"]) #prac .pr .fill > canvas { position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%; pointer-events: none; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .fill::before { content: none; }
    /* Стекло растворяется поверх цвета, поэтому цвет включается сразу, а гаснет, когда стекло уже собралось. */
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .fill::after { inset: 0; opacity: 0; background: var(--pr-color); transition: opacity 0s .45s; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr.on .fill::after { opacity: 1; transition-delay: 0s; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate::before { background-image: var(--lg-grain, var(--glow-grain-tile)); background-size: 64px 64px; opacity: .55; z-index: 2; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr.on .plate::before { opacity: .85; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr:not(.on) .glyph { opacity: .92; }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr:not(.on) b { color: #fff; text-shadow: 0 1px 8px rgba(0, 0, 0, .7); }
    /* Точка состояния стала линзой: стрелка — на сегодня есть занятие, галочка — сделано. */
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate > .st {
      top: 8px; right: 8px; width: 27px; height: 27px; border-radius: 50%;
      background: none;
      box-shadow:
        inset 1.1px .5px .5px -.2px rgba(248, 214, 172, .92), inset -1.1px -.5px .5px -.2px rgba(158, 232, 212, .88),
        inset 0 0 0 .7px rgba(255, 255, 255, .34), inset 0 0 6px rgba(20, 26, 24, .30), 0 3px 8px rgba(0, 0, 0, .24);
    }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate > .st::before {
      content: ""; position: absolute; inset: 8.5px;
      background: center / contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%23fff' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.6 9.4 9.2 2.8M4 2.6h5.4V8'/%3E%3C/svg%3E");
    }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate > .st.ok::before {
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%239dffc4' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 6.4 4.9 9.2 10 3.2'/%3E%3C/svg%3E");
    }
    @media (max-width: 370px) {
      html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate > .st { top: 6px; right: 6px; width: 23px; height: 23px; }
      html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate > .st::before { inset: 7px; }
      html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .glyph { width: 28px; height: 28px; }
    }
    /* Форма снята с рефа: суперэллипс степени 4.65 (2^2.217). Где corner-shape нет, цвет обрезает тот же контур. */
    @supports (corner-shape: superellipse(2)) {
      html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate,
      html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr.on .plate { border-radius: 56px; corner-shape: superellipse(2.217); }
    }
    @supports not (corner-shape: superellipse(2)) {
      html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate::before,
      html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .fill::after { clip-path: var(--pr-shape); }
    }
    html[data-glow-release] #phone:not([data-glass="old"]) #prac .pr .plate { padding-top: 22px; }
    html[data-motion="off"] #phone:not([data-glass="old"]) #prac .pr .fill::after { transition: none; }

    /* Новое стекло: та же линза на карточках, плитках, полях и кнопках. Картинку рисует optics() на canvas внутри плашки,
       поэтому размытие подложки, внутренние тени и блик поверх больше не нужны. */
    #phone .lg-pane { position: absolute; inset: 0; z-index: -1; width: 100%; height: 100%; margin: 0; border-radius: 0; pointer-events: none; }
    /* :not(#lens) поднимает вес правил над старыми материалами, у которых в :is() длинные селекторы. */
    html[data-glow-release] #phone:not(#lens) [data-lens] { isolation: isolate; box-shadow: 0 14px 30px -6px rgba(0, 0, 0, .30); }
    html[data-glow-release] #phone:not(#lens) [data-lens="full"] { background: none; backdrop-filter: none; -webkit-backdrop-filter: none; }
    html[data-glow-release] #phone:not(#lens) [data-lens="bar"] { box-shadow: 0 14px 30px rgba(0, 0, 0, .42); }
    html[data-glow-release] #phone:not(#lens) [data-lens]::before { opacity: 0; }
    html[data-glow-release] #phone:not(#lens) [data-lens]::after {
      opacity: 1; background: radial-gradient(140px circle at var(--px, 50%) var(--py, 50%), rgba(255, 255, 255, calc(.13 * var(--pa))), transparent 70%);
    }
    html[data-glow-release] #phone:not(#lens) .cat[data-lens] { overflow: visible; }
    #phone .cat[data-lens] .cg { display: none; }
    html[data-glow-release] #phone:not(#lens) .search[data-lens]:focus-within {
      box-shadow: 0 0 0 1px color-mix(in srgb, var(--a3) 45%, transparent), 0 0 24px color-mix(in srgb, var(--a3) 22%, transparent);
    }
    html[data-glow-release] #phone:not(#lens) .btn.arm[data-lens] { box-shadow: 0 0 0 1px rgba(255, 107, 107, .5), 0 0 16px rgba(255, 107, 107, .2); }
    html[data-glow-release] #phone:not(#lens) .fnacc.on[data-lens] {
      outline: 1px solid color-mix(in srgb, var(--c) 70%, transparent); outline-offset: -1px;
      box-shadow: 0 0 22px color-mix(in srgb, var(--c) 30%, transparent), 0 18px 40px rgba(0, 0, 0, .35);
    }

    /* Содержимое растворяется под нижней панелью, а не просвечивает сквозь неё текстом.
       Положение прокрутки ведёт композитор: у конца страницы затемнение уходит само. */
    #phone > .lg-fade {
      position: absolute; left: 0; right: 0; bottom: 0; z-index: 29; height: 164px;
      pointer-events: none; opacity: 0;
      background: linear-gradient(180deg, transparent 0%, rgba(6, 6, 10, .13) 18%, rgba(6, 6, 10, .48) 38%, rgba(6, 6, 10, .80) 54%, rgba(6, 6, 10, .95) 72%, rgba(6, 6, 10, .99) 100%);
    }
    /* Так же содержимое уходит вверх, под островок, «Назад» и заголовок. Пока экран не прокручен, затемнения нет. */
    #phone > .lg-top {
      --edge: calc(var(--flow-top, 0px) + var(--flow-row, 50px));
      position: absolute; left: 0; right: 0; top: 0; z-index: 7; height: calc(var(--edge) + 104px);
      pointer-events: none; opacity: 0;
      background: linear-gradient(180deg, rgba(6, 6, 10, .97) calc(var(--edge) + 44px), rgba(6, 6, 10, .88) calc(var(--edge) + 54px), rgba(6, 6, 10, .46) calc(var(--edge) + 74px), rgba(6, 6, 10, .13) calc(var(--edge) + 92px), transparent);
    }
    html[data-flow-web] #phone > .lg-top, html[data-flow-web] #phone.noting::before { position: fixed; }
    /* В приложении Android над содержимым нет часов, сплошная тень смотрелась бы чёрной полосой. */
    ${lightTop(`${nativeApp} #phone`, 'var(--flow-row)')}
    /* На главных вкладках кнопок сверху нет: хватает короткого растворения у края. */
    #phone > .head:not(.sub) ~ .lg-top {
      height: calc(var(--edge) + 52px);
      background: linear-gradient(180deg, rgba(6, 6, 10, .97) var(--edge), rgba(6, 6, 10, .80) calc(var(--edge) + 10px), rgba(6, 6, 10, .40) calc(var(--edge) + 26px), rgba(6, 6, 10, .12) calc(var(--edge) + 40px), transparent);
    }
    @supports not (animation-timeline: --lg-scroll) {
      #phone > .lg-top { transition: opacity .2s; }
      #phone[data-lg-scrolled] > .lg-top { opacity: 1; }
      :is(html[data-flow-web], ${nativeApp}) #phone:not(.land) > .head .tt { transition: opacity .2s; }
      :is(html[data-flow-web], ${nativeApp}) #phone[data-lg-scrolled]:not(.land) > .head .tt { opacity: 0; }
    }
    @supports (animation-timeline: --lg-scroll) {
      html[data-glow-release] #phone { timeline-scope: --lg-scroll; }
      html[data-glow-release] #phone main.screens > .screen.on { scroll-timeline: --lg-scroll block; }
      @keyframes lg-fade { from { opacity: 1; } to { opacity: 0; } }
      #phone > .lg-fade {
        animation: lg-fade linear both; animation-timeline: --lg-scroll; animation-range: calc(100% - 96px) 100%;
      }
      @keyframes lg-top { from { opacity: 0; } to { opacity: 1; } }
      #phone > .lg-top { animation: lg-top linear both; animation-timeline: --lg-scroll; animation-range: 0 40px; }
      /* Заголовок «Ещё» уходит, когда под него заезжает список. */
      html[data-glow-release] #phone > .head.more-head:not(.sub) .tt, ${nativeApp} #phone > .head .tt, html[data-flow-web] #phone:not(.land) > .head .tt {
        animation: lg-fade linear both; animation-timeline: --lg-scroll; animation-range: 0 36px;
      }
    }
    #phone:is(.kbon, .cooking, .coding, .egfocus, .song-on, .enrun-on, .land, .assisting, .star-fan-open) > .lg-fade,
    #phone:is(.cooking, .coding, .egfocus, .song-on, .enrun-on, .land, .assisting, .star-fan-open) > .lg-top { display: none; }

    /* iPhone и Telegram: рамка #phone уже поднята над полоской «домой», и панель прибавляла тот же отступ ещё раз.
       Нижние панели считаются от края экрана: 20 px на iPhone с полоской, 18 px без неё, над клавиатурой 16 px. */
    html[data-flow-web] #phone {
      --flow-bar: calc(var(--flow-content-bottom, 0px) + max(18px, max(env(safe-area-inset-bottom, 0px), var(--flow-safe-bottom, 0px)) - 14px));
    }
    /* iOS 27 отдаёт ярлыку страницу короче экрана и красит остаток снизу сама, цветом страницы. Полоска «домой»
       лежит уже там, второй отступ под неё не нужен. Фон уходит в тот же цвет, и граница не видна. */
    html[data-flow-short] { --flow-bottom: 0px; }
    html[data-flow-short] #phone { --flow-bar: 6px; }
    #phone > .lg-short { display: none; }
    html[data-flow-short] #phone:not(.land) > .lg-short {
      display: block; position: fixed; left: 0; right: 0; bottom: 0; z-index: 29; height: 120px; pointer-events: none;
      background: linear-gradient(180deg, rgba(6, 6, 8, 0), rgba(6, 6, 8, .14) 22%, rgba(6, 6, 8, .5) 52%, rgba(6, 6, 8, .86) 80%, #060608);
    }
    html[data-flow-web] #phone.kbon { --flow-bar: 16px; }
    html[data-flow-web] #phone > :is(.dock, .lg-fade, #ntool, .lbar, .mnbar) { position: fixed; }
    html[data-flow-web] #phone > .lg-fade { bottom: 0; }
    /* Затемнение тоже идёт до краёв экрана, иначе на светлом фоне под вырезом видна граница. */
    html[data-flow-web] #phone > :is(#starFanScrim, .scrim) { position: fixed; }
    html[data-flow-web] #phone > .dock {
      bottom: var(--flow-bar); left: calc(var(--flow-left) + 16px); right: calc(var(--flow-right) + 16px);
    }
    html[data-flow-web] #phone > :is(#ntool, .lbar, .mnbar) {
      bottom: calc(var(--flow-bar) + var(--kb, 0px)); left: calc(var(--flow-left) + 16px); right: calc(var(--flow-right) + 16px);
    }

    /* Обложка товара и рецепта начинается от самого верха экрана, за островком. */
    @media (max-width: 699px) {
      /* Лишнее обрезает страница, а не #phone: он начинается ниже часов и срезал бы обложке верх.
         overflow-clip-margin не подходит, его понимают не все Safari. */
      html[data-flow-web], html[data-flow-web] body { overflow: clip; }
      html[data-flow-web] #phone:not(.land) { overflow: visible; }
      /* iPhone и Telegram: содержимое прокручивается до верхнего и нижнего края экрана, отступы лежат внутри него.
         Иначе под часами и у полоски «домой» оно обрывалось прямой линией. */
      ${webPhone} > .screen:not(${of(runScreens)}) { --up: calc(var(--flow-top) + var(--flow-row)); top: calc(-1 * var(--up)); bottom: calc(-1 * var(--flow-bottom)); }
      ${webPhone} > .screen:not(${of([...runScreens, ...coverScreens])})::before { content: ''; display: block; height: var(--up); }
      ${webPhone} > .screen:not(${of(runScreens)})::after { content: ''; display: block; height: var(--flow-bottom); }
      ${lightTop('html[data-flow-web] #phone:not(.land)', 'var(--edge)')}
      ${webPhone} > .screen:is(${of(coverScreens)}) { padding-top: calc(64px + var(--up)); }
      html[data-flow-web] #phone:not(.land) > main.screens > .screen > .rhero { margin-top: calc(-64px - var(--up)); height: calc(330px + var(--up)); }
      html[data-flow-web] #phone:not(.land) > main.screens > .screen > .phero { margin-top: calc(-64px - var(--up)); height: calc(320px + var(--up)); }
    }
    @media (min-width: 700px) {
      html[data-flow-web] #phone > main.screens > .screen > :is(.rhero, .phero) { border-radius: 30px; }
    }
    /* Карандаш билета лежит на самом билете. */
    #phone .tkwrap { position: relative; }
    #phone .tked {
      position: absolute; z-index: 6; top: 4px; right: 82px; width: 44px; height: 44px;
      display: grid; place-items: center; color: var(--muted);
    }
    #phone .tkfirst > .tked { top: 38px; right: 2px; }
    #phone .tked svg { width: 18px; height: 18px; }
    #phone .tkwrap .tkk { padding-right: 34px; }
    #phone .tkfirst .tkhb > b { padding-right: 28px; }

    #phone .rqhd { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 14px 0 10px; }
    #phone .rqhd .fsl { margin: 0 8px; }
    #phone .rqhd .btn { flex: none; height: 44px; padding-inline: 14px; gap: 8px; border-radius: 16px; font-size: 13.5px; }
    #phone .rqhd .btn svg { width: 15px; height: 15px; }

    /* Полоска вкладки тянется к цели и собирается каплей, под значком едет мягкий свет. */
    @keyframes lg-drop {
      0% { scale: 1 1; }
      34% { scale: 2.5 .72; }
      70% { scale: .86 1.16; }
      100% { scale: 1 1; }
    }
    html[data-glow-release] #phone .dock .glow.mv { animation: lg-drop .52s cubic-bezier(.3, .7, .3, 1); }
    html[data-glow-release] #phone .dock .glow::before {
      content: ""; position: absolute; left: 50%; bottom: -8px; width: 66px; height: 40px; margin-left: -33px;
      pointer-events: none; opacity: .9;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--a3) 30%, transparent), color-mix(in srgb, var(--a3) 10%, transparent) 52%, transparent);
    }
    /* Свет за значком открытого раздела едет вместе с полоской и вспыхивает, когда она приезжает. */
    html[data-glow-release] #phone .dock .glow::after {
      content: ""; position: absolute; left: 50%; bottom: -14px; width: 76px; height: 72px; margin-left: -38px;
      pointer-events: none; opacity: .85;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--a4) 34%, transparent), color-mix(in srgb, var(--a3) 19%, transparent) 44%, transparent);
    }
    html[data-glow-release] #phone .dock .glow.mv::after { animation: lg-flare .7s cubic-bezier(.2, .7, .3, 1); }
    html[data-glow-release] #phone .tab.on svg { color: color-mix(in srgb, var(--a4) 14%, #fff); animation: lg-hop .56s cubic-bezier(.22, 1, .36, 1); }
    @keyframes lg-flare { 0% { opacity: .2; } 52% { opacity: 1; scale: 1.22; } 100% { opacity: .85; scale: 1; } }
    @keyframes lg-hop { 0% { scale: .8; } 42% { scale: 1.16; translate: 0 -3px; } 72% { scale: .97; translate: 0 0; } 100% { scale: 1; } }

    /* ПК в Chromium: край панели преломляет фон, как толстая линза. Карта смещений строится скриптом. */
    html[data-glow-release] #phone[data-lg-lens] > .dock {
      background: linear-gradient(172deg, rgba(255, 255, 255, .10), rgba(12, 13, 20, .40) 40%, rgba(10, 11, 18, .48));
      backdrop-filter: blur(5px) url(#lg-lens) saturate(170%) brightness(1.06);
    }
    #phone[data-lg-lens] > .lg-fade {
      background: linear-gradient(180deg, transparent 0%, rgba(6, 6, 10, .10) 24%, rgba(6, 6, 10, .34) 54%, rgba(6, 6, 10, .62) 100%);
    }

    /* Под верхним рядом светлый фон: серые значки переключателя держит тёмная подложка. */
    html[data-glow-release] #phone[data-bright-background] .seg { background: rgba(12, 13, 18, .46); }
    html[data-glow-release] #phone[data-bright-background] .kseg button:not(.on) { color: rgba(244, 241, 236, .62); }

    /* Нажатие пружинит. */
    html[data-glow-release] #phone :is(.tab, .cat, .ib, .btn, .card, .ncard, .pr) { transition: scale .5s var(--lg-spring), translate .32s var(--ease), transform .3s var(--ease), opacity .3s; }
    html[data-glow-release] #phone :is(.cat, .card, .ncard, .pr):active { scale: .965; }
    html[data-glow-release] #phone :is(.ib, .btn):active { scale: .95; }
    html[data-glow-release] #phone .tab:active { scale: .9; }

    /* Свет под пальцем и скользящий блик: один общий слой, живёт только во время эффекта. */
    #phone > .lg-light {
      position: absolute; left: 0; top: 0; z-index: 6; overflow: hidden; pointer-events: none;
      contain: strict; display: none;
    }
    #phone > .lg-light > i { position: absolute; will-change: transform, opacity; opacity: 0; }
    #phone > .lg-light > .lg-spot {
      width: 240px; height: 240px; margin: -120px 0 0 -120px; border-radius: 50%;
      background: radial-gradient(closest-side, rgba(255, 255, 255, .26), rgba(255, 255, 255, .09) 46%, transparent);
    }
    #phone > .lg-light > .lg-sweep {
      top: -20%; bottom: -20%; left: 0; width: 150px;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .05) 26%, rgba(255, 255, 255, .17) 50%, color-mix(in srgb, var(--a4) 12%, transparent) 68%, transparent);
    }
    html[data-motion="off"] #phone :is(.dock .glow.mv, .tab.on svg) { animation: none; }
    html[data-motion="off"] #phone .dock .glow.mv::after { animation: none; }
    html[data-motion="off"] #phone :is(.seg .lamp, .tab, .cat, .ib, .btn, .card, .ncard, .pr) { transition-duration: .01ms; }

    /* ── ПК и планшет ──
       Телефонная вёрстка на 1900 px превращается в полосы. Экран прокручивается целиком,
       содержимое стоит колонкой --dk-w по центру, главные разделы раскладываются в две колонки. */
    @media (min-width: 700px) and (min-height: 560px) {
      html[data-glow-release] #phone {
        --dk-w: 720px;
        --dk-side: max(24px, calc((100% - var(--dk-w)) / 2));
        --dk-sheet: 560px;
        --dk-bar: max(16px, calc((100% - var(--dk-sheet)) / 2));
      }
      html[data-glow-release] #phone main.screens > .screen { padding-left: var(--dk-side); padding-right: var(--dk-side); }
      html[data-glow-release] #phone > .head { left: var(--dk-side); right: var(--dk-side); }
      html[data-glow-release] #phone > :is(.dock, #ntool, .lbar, .mnbar, .egcomp, .glow-run-mini) { left: var(--dk-bar); right: var(--dk-bar); }
      html[data-glow-release] #phone > :is(.sheet, .addsheet, .fsheet) { left: var(--dk-bar); right: var(--dk-bar); }
      html[data-glow-release] #phone > .fsheet { --dk-sheet: 720px; }
      html[data-glow-release] #phone .cook { padding-left: var(--dk-side); padding-right: var(--dk-side); }
    }
    @media (min-width: 1000px) and (min-height: 560px) {
      html[data-glow-release] #phone .screen:is([data-s="plan"], [data-s="saved"], [data-s="finance"]),
      html[data-glow-release] #phone > #env[data-tab="finance"] ~ .head { --dk-w: 1080px; --dk-side: max(24px, calc((100% - var(--dk-w)) / 2)); }
      html[data-glow-release] #phone .screen:is([data-s="more"], [data-s="savedCat"]),
      html[data-glow-release] #phone > #env:is([data-tab="more"], [data-tab="savedCat"]) ~ .head { --dk-w: 960px; --dk-side: max(24px, calc((100% - var(--dk-w)) / 2)); }

      /* План: календарь слева, день справа. */
      html[data-glow-release] #phone .screen[data-s="plan"] {
        display: grid; grid-template-columns: 400px minmax(0, 1fr); gap: 0 18px; align-items: start; align-content: start;
      }
      html[data-glow-release] #phone .screen[data-s="plan"] > * { grid-column: 1 / -1; }
      html[data-glow-release] #phone .screen[data-s="plan"] > #cal { grid-column: 1; position: sticky; top: 0; }
      html[data-glow-release] #phone .screen[data-s="plan"] > #planBody { grid-column: 2; }
      html[data-glow-release] #phone #planBody > :first-child { margin-top: 0; }

      /* Сохранённое: разделы одной строкой, недавнее в четыре колонки. */
      html[data-glow-release] #phone .screen[data-s="saved"] .cats { grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); }
      html[data-glow-release] #phone #recent.grid { grid-template-columns: repeat(4, minmax(0, 1fr)); grid-auto-flow: dense; }
      html[data-glow-release] #phone #recent .card.wide { grid-column: span 2; min-height: 150px; }

      /* Ещё: две колонки списков. */
      html[data-glow-release] #phone .screen[data-s="more"] {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 18px; align-items: start; align-content: start;
      }
      html[data-glow-release] #phone .screen[data-s="more"] > .gap { display: none; }
      html[data-glow-release] #phone .screen[data-s="more"] > .list { margin-top: 0; }
      html[data-glow-release] #phone .screen[data-s="more"] > .list:first-child { grid-row: 1 / span 4; }

      /* Финансы: счета слева, операции справа. */
      html[data-glow-release] #phone .screen[data-s="finance"]:has(> #fnBody) {
        display: grid; grid-template-columns: 400px minmax(0, 1fr); grid-template-rows: repeat(7, auto) 1fr;
        gap: 0 18px; align-items: start; align-content: start;
      }
      html[data-glow-release] #phone .screen[data-s="finance"]:has(> #fnBody) > * { grid-column: 1; }
      html[data-glow-release] #phone .screen[data-s="finance"] > .srow { grid-column: 1 / -1; }
      html[data-glow-release] #phone .screen[data-s="finance"] > #fnBody { grid-column: 2; grid-row: 2 / -1; margin-top: 0; }

      html[data-glow-release] #phone .ngrid { columns: 3; }
      html[data-glow-release] #phone #wallet { max-width: 460px; margin-inline: auto; }

      /* Нижняя панель собрана в капсулу, у значков есть подписи. */
      html[data-glow-release] #phone > .dock {
        --dk-sheet: 648px; grid-template-columns: 1fr 1fr 84px 1fr 1fr;
      }
      html[data-glow-release] #phone .dock .tab { flex-direction: row; gap: 9px; }
      html[data-glow-release] #phone .tab-label { display: block; font-size: 13.5px; font-weight: 550; letter-spacing: -.01em; }
      html[data-glow-release] #phone .dock .tab svg { width: 21px; height: 21px; flex: none; }

      /* Окна появляются по центру, а не выезжают снизу. */
      html[data-glow-release] #phone > .addsheet {
        top: 50%; bottom: auto; translate: 0 -50%; max-height: min(780px, calc(100% - 64px));
        transform: translateY(26px) scale(.97); opacity: 0;
      }
      html[data-glow-release] #phone > .addsheet.on { transform: none; opacity: 1; }
      html[data-glow-release] #phone > .addsheet .grab { visibility: hidden; height: 6px; margin-block: 2px; }
      html[data-glow-release] #phone > .fsheet { top: 40px; bottom: 40px; }
    }
    @media (min-width: 1600px) and (min-height: 760px) {
      html[data-glow-release] #phone { --dk-w: 800px; }
      html[data-glow-release] #phone .screen:is([data-s="plan"], [data-s="saved"], [data-s="finance"]),
      html[data-glow-release] #phone > #env[data-tab="finance"] ~ .head { --dk-w: 1240px; }
      html[data-glow-release] #phone .screen:is([data-s="more"], [data-s="savedCat"]),
      html[data-glow-release] #phone > #env:is([data-tab="more"], [data-tab="savedCat"]) ~ .head { --dk-w: 1080px; }
      html[data-glow-release] #phone .screen:is([data-s="plan"], [data-s="finance"]) { grid-template-columns: 440px minmax(0, 1fr); }
      html[data-glow-release] #phone .screen[data-s="finance"]:has(> #fnBody) { grid-template-columns: 440px minmax(0, 1fr); }
    }
    @media (hover: hover) and (pointer: fine) {
      html[data-glow-release] #phone :is(.cat, #recent .card, .ncard):hover { translate: 0 -2px; }
      html[data-glow-release] #phone .dock .tab:not(.on):hover :is(svg, .tab-label) { opacity: .82; }
      html[data-glow-release] #phone .rw:hover { background: rgba(255, 255, 255, .035); }
    }
  `;
  document.head.append(appearance);

  const backgrounds = new Map([
    ['prism', { name: 'Призма', phase: -1.8, margin: 22 }],
    ['fluted', { name: 'Рифлёное стекло', phase: -3.8, margin: 16 }],
    ['amber', { name: 'Янтарные дуги', phase: -2.3, margin: 17 }],
    ['upward', { name: 'Дуги вверх', clip: true }],
    ['sliding', { name: 'Боковое стекло', clip: true }],
    ['haze', { name: 'Молочный свет', clip: true, still: 'webp', bright: true, top: .06 }],
  ]);
  const cssBackgrounds = new Map([
    ['eclipse', {
      name: 'Затмение',
      thumb: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 66'%3E%3Cdefs%3E%3CradialGradient id='g' cx='50%25' cy='48%25' r='44%25'%3E%3Cstop offset='0%25' stop-color='%23ffd36b'/%3E%3Cstop offset='38%25' stop-color='%23ff8a1f' stop-opacity='.9'/%3E%3Cstop offset='72%25' stop-color='%23ff3d6e' stop-opacity='.4'/%3E%3Cstop offset='100%25' stop-color='%23040407' stop-opacity='0'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='60' height='66' fill='%23040407'/%3E%3Ccircle cx='30' cy='31' r='26' fill='url(%23g)'/%3E%3Ccircle cx='30' cy='34' r='11' fill='%23040407'/%3E%3Cellipse cx='30' cy='50' rx='14' ry='6' fill='%23ff8a1f' opacity='.45'/%3E%3C/svg%3E",
    }],
    ['rays', {
      name: 'Лучи',
      thumb: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 66'%3E%3Cdefs%3E%3ClinearGradient id='r1' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%237b2cff'/%3E%3Cstop offset='50%25' stop-color='%23ff3d6e'/%3E%3Cstop offset='100%25' stop-color='%23ffd36b'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='60' height='66' fill='%23040407'/%3E%3Cg opacity='.85'%3E%3Cpolygon points='30,58 0,0 16,0' fill='url(%23r1)'/%3E%3Cpolygon points='30,58 22,0 38,0' fill='%23ff8a1f' opacity='.75'/%3E%3Cpolygon points='30,58 44,0 60,0' fill='%237b2cff' opacity='.85'/%3E%3C/g%3E%3Crect width='60' height='66' fill='%23040407' opacity='.28'/%3E%3C/svg%3E",
    }],
  ]);
  const mediaRoot = new URL('./assets/ambient/', document.currentScript.src);
  const backgroundSelectModule = new URL('./planner/practice/flow-ui/flow-select.js', document.currentScript.src);
  void import(backgroundSelectModule.href).catch(() => {});
  const phone = document.getElementById('phone');
  const dockEl = document.getElementById('dock');
  const dockGlow = document.getElementById('dock-indicator');
  if (dockEl && dockGlow && typeof ResizeObserver === 'function') {
    const syncDockLens = () => {
      const activeTab = dockEl.querySelector('.tab.on');
      if (activeTab) dockGlow.style.setProperty('--x', `${activeTab.offsetLeft + activeTab.offsetWidth / 2}px`);
    };
    new ResizeObserver(syncDockLens).observe(dockEl);
    requestAnimationFrame(syncDockLens);
  }
  const env = document.getElementById('env');
  if (release) {
    const layer = (parent, name) => {
      const node = document.createElement('i');
      node.className = name;
      node.setAttribute('aria-hidden', 'true');
      parent.append(node);
      return node;
    };
    layer(phone, 'lg-fade');
    layer(phone, 'lg-top');
    layer(phone, 'lg-short');
    if (!CSS.supports('animation-timeline', '--lg-scroll')) {
      const mark = () => phone.toggleAttribute('data-lg-scrolled', phone.querySelector('main > .screen.on')?.scrollTop > 12);
      phone.addEventListener('scroll', mark, { capture: true, passive: true });
      new MutationObserver(mark).observe(phone.querySelector('#env'), { attributes: true, attributeFilter: ['data-tab'] });
    }

    // Glass is a lens over the live background. Every surface shows a small copy of that background through bent rays:
    // the practice tiles are sampled here, all other cards, tiles and buttons are drawn on the GPU by optics() below.
    const refraction = () => {
      const screen = phone.querySelector('main > .screen[data-s="practice"]');
      const scene = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      if (!screen || !scene) return;
      const POWER = 4.65, GRID = 4, TEXEL = 1.4, MARGIN = 52, FADE = 450;
      const android = document.documentElement.hasAttribute('data-glow-android');
      const limit = (value, from, to) => Math.min(to, Math.max(from, value));

      // ── Computed CSS gradients on a canvas ──
      const split = text => {
        const parts = [];
        let depth = 0, from = 0;
        for (let at = 0; at < text.length; at++) {
          if (text[at] === '(') depth++;
          else if (text[at] === ')') depth--;
          else if (text[at] === ',' && !depth) { parts.push(text.slice(from, at).trim()); from = at + 1; }
        }
        return [...parts, text.slice(from).trim()];
      };
      const color = text => {
        const [r = 0, g = 0, b = 0, a = 1] = (text.match(/-?[\d.]+(?:e-?\d+)?/g) ?? []).map(Number);
        return text.startsWith('color(') ? [r * 255, g * 255, b * 255, a] : [r, g, b, a];
      };
      const paint = ([r, g, b], a) => `rgba(${r.toFixed(1)},${g.toFixed(1)},${b.toFixed(1)},${a})`;
      const parsed = new Map();
      const gradients = text => {
        if (parsed.has(text)) return parsed.get(text);
        const list = split(text).map(part => {
          const [, repeat, kind, body] = part.match(/^(repeating-)?(radial|linear|conic)-gradient\((.*)\)$/s) ?? [];
          if (!kind) return null;
          const items = split(body), head = /^(rgba?|color)\(/.test(items[0]) ? '' : items.shift();
          const stops = items.flatMap(item => {
            const tone = item.match(/^[a-z]+\([^)]*\)/)?.[0] ?? 'rgba(0,0,0,0)';
            const places = item.slice(tone.length).trim().split(/\s+/).filter(Boolean);
            return (places.length ? places : [null]).map(place => ({
              tone: color(tone), at: place === null ? null : parseFloat(place) / (place.endsWith('deg') ? 360 : 100),
            }));
          });
          stops[0].at ??= 0;
          stops.at(-1).at ??= 1;
          stops.forEach((stop, index) => {
            if (stop.at !== null) return;
            const next = stops.findIndex((item, at) => at > index && item.at !== null), last = stops[index - 1].at;
            stop.at = last + (stops[next].at - last) / (next - index + 1);
          });
          return { repeat, kind, head, stops };
        }).filter(Boolean).reverse();
        if (parsed.size > 160) parsed.clear();
        parsed.set(text, list);
        return list;
      };
      // Canvas mixes colours without premultiplying, so a transparent stop borrows the tone of its neighbour.
      const addStops = (gradient, stops, scale = 1, shift = 0) => stops.forEach((stop, index) => {
        const place = limit(stop.at * scale + shift, 0, 1);
        if (stop.tone[3]) return gradient.addColorStop(place, paint(stop.tone, stop.tone[3]));
        if (index) gradient.addColorStop(place, paint(stops[index - 1].tone, 0));
        if (stops[index + 1]) gradient.addColorStop(place, paint(stops[index + 1].tone, 0));
      });
      const length = (text, whole) => text === 'center' ? whole / 2 : text?.endsWith('px') ? parseFloat(text) : parseFloat(text) / 100 * whole;
      const fill = (context, text, w, h) => {
        for (const { repeat, kind, head, stops } of gradients(text)) {
          const [form, place = 'center center'] = head.includes('at ') ? head.split(/\s*at /) : [head];
          const [px, py = 'center'] = place.split(' '), x = length(px, w), y = length(py, h);
          context.save();
          if (kind === 'radial') {
            const sizes = form.match(/[\d.]+(?:%|px)/g) ?? [];
            const rx = sizes.length ? length(sizes[0], w) : Math.min(x, w - x), ry = sizes.length ? length(sizes[1] ?? sizes[0], h) : Math.min(y, h - y);
            context.translate(x, y);
            context.scale(rx || 1, ry || 1);
            context.fillStyle = context.createRadialGradient(0, 0, 0, 0, 0, 1);
            addStops(context.fillStyle, stops);
            context.fillRect(-x / rx, -y / ry, w / rx, h / ry);
          } else if (kind === 'linear') {
            const angle = (form.endsWith('deg') ? parseFloat(form) : 180) * Math.PI / 180, sin = Math.sin(angle), cos = Math.cos(angle);
            const reach = (Math.abs(w * sin) + Math.abs(h * cos)) / 2;
            context.fillStyle = context.createLinearGradient(w / 2 - sin * reach, h / 2 + cos * reach, w / 2 + sin * reach, h / 2 - cos * reach);
            addStops(context.fillStyle, stops);
            context.fillRect(0, 0, w, h);
          } else {
            context.fillStyle = context.createConicGradient(((parseFloat(form.replace('from', '')) || 0) - 90) * Math.PI / 180, x, y);
            const period = repeat ? stops.at(-1).at - stops[0].at : 1;
            for (let turn = 0; turn < 1; turn += period) addStops(context.fillStyle, stops, 1, turn);
            context.fillRect(0, 0, w, h);
          }
          context.restore();
        }
      };

      // ── The live background, GRID times smaller ──
      const outline = (context, style, w, h) => {
        const pick = (value, at) => { const parts = value.split(' '); return parts[at] ?? parts[0]; };
        const corner = name => { const value = style[name]; return [length(pick(value, 0), w), length(pick(value, 1), h)]; };
        const [a, b, c, d] = ['borderTopLeftRadius', 'borderTopRightRadius', 'borderBottomRightRadius', 'borderBottomLeftRadius'].map(corner);
        context.beginPath();
        context.ellipse(a[0], a[1], a[0], a[1], 0, Math.PI, Math.PI * 1.5);
        context.ellipse(w - b[0], b[1], b[0], b[1], 0, Math.PI * 1.5, Math.PI * 2);
        context.ellipse(w - c[0], h - c[1], c[0], c[1], 0, 0, Math.PI / 2);
        context.ellipse(d[0], h - d[1], d[0], d[1], 0, Math.PI / 2, Math.PI);
        context.closePath();
      };
      const area = { x: 0, y: 0, w: 0, h: 0 };
      const soften = style => {
        const radius = parseFloat(style.filter.match(/blur\(([\d.]+)px/)?.[1]) || 0;
        if (radius) scene.filter = `blur(${radius / GRID}px)`;
        return radius;
      };
      const draw = (element, options, body) => {
        const { pseudo, grow = 0, opacity = 1, blend = 'source-over', frame } = options;
        const style = getComputedStyle(element, pseudo), box = element.getBoundingClientRect();
        const alpha = Number(style.opacity) * opacity;
        if (!alpha) return;
        const own = new DOMMatrix(style.transform === 'none' ? '' : style.transform);
        const [sx, sy = sx] = style.scale === 'none' ? [1] : style.scale.split(' ').map(Number);
        const turn = new DOMMatrix().rotate(parseFloat(style.rotate) || 0).scale(sx, sy).multiply(own);
        const w = element.offsetWidth * (1 + grow * 2), h = element.offsetHeight * (1 + grow * 2);
        const x = box.left + box.width / 2 - frame.left - area.x + (pseudo ? own.e : 0), y = box.top + box.height / 2 - frame.top - area.y + (pseudo ? own.f : 0);
        scene.save();
        scene.globalAlpha = alpha;
        scene.globalCompositeOperation = blend;
        scene.setTransform(1 / GRID, 0, 0, 1 / GRID, x / GRID, y / GRID);
        scene.transform(turn.a, turn.b, turn.c, turn.d, 0, 0);
        scene.translate(-w / 2, -h / 2);
        soften(style);
        body(style, w, h);
        scene.restore();
      };
      const small = document.createElement('canvas').getContext('2d');
      let smallOf = '';
      const picture = art => {
        const kind = art.parentElement.dataset.frame, source = art.querySelector(kind === 'video' ? 'video' : kind === 'blur' ? 'canvas' : 'img');
        const w = source.videoWidth ?? source.naturalWidth ?? source.width, h = source.videoHeight ?? source.naturalHeight ?? source.height;
        if (!w || !h || kind === 'blur') return w && h ? source : null;
        // A reduced copy keeps large stills and hardware video frames out of the readback.
        const stamp = kind === 'video' ? '' : source.src;
        const width = Math.min(w, kind === 'video' ? 160 : 420);
        if (small.canvas.width !== width || small.canvas.height !== Math.round(width * h / w)) {
          small.canvas.width = width;
          small.canvas.height = Math.round(width * h / w);
          smallOf = '';
        }
        if (!stamp || smallOf !== stamp) {
          small.imageSmoothingQuality = 'high';
          small.drawImage(source, 0, 0, small.canvas.width, small.canvas.height);
          smallOf = stamp;
        }
        return small.canvas;
      };
      // The part of the scene the practice tiles look through, in scene pixels.
      const band = { x: 0, y: 0, cols: 0, rows: 0 };
      let light = null;
      const drawScene = frame => {
        const cols = Math.ceil(area.w / GRID), rows = Math.ceil(area.h / GRID);
        if (scene.canvas.width !== cols || scene.canvas.height !== rows) {
          scene.canvas.width = cols;
          scene.canvas.height = rows;
        }
        const kind = env.dataset.bg, optical = env.hasAttribute('data-optical-background');
        const ink = getComputedStyle(phone).backgroundColor, ground = getComputedStyle(env).backgroundColor;
        scene.setTransform(1, 0, 0, 1, 0, 0);
        for (const tone of [ink, ground]) { scene.fillStyle = tone; scene.fillRect(0, 0, cols, rows); }
        const each = (selector, options, body) => { for (const element of env.querySelectorAll(selector)) draw(element, { frame, ...options }, body); };
        const gradient = (style, w, h) => fill(scene, style.backgroundImage, w, h);
        const group = selector => Number(getComputedStyle(env.querySelector(selector)).opacity);
        if (optical) {
          each('.glow-background-art', {}, (style, w, h) => {
            const source = picture(env.querySelector('.glow-background-art'));
            if (!source) return;
            const cover = Math.max(w / source.width, h / source.height), dw = source.width * cover, dh = source.height * cover;
            scene.imageSmoothingQuality = 'medium';
            scene.drawImage(source, (w - dw) / 2, (h - dh) * (backgrounds.get(kind)?.top ?? .5), dw, dh);
          });
          each('.glow-background-media', { pseudo: '::after' }, gradient);
        } else {
          if (kind === 'light') each('.blob', { blend: 'screen' }, gradient);
          else if (kind === 'forms') {
            each('.bgf .fl', { opacity: group('.bgf') }, gradient);
            each('.bgf .fq', { opacity: group('.bgf') }, (style, w, h) => { outline(scene, style, w, h); scene.clip(); gradient(style, w, h); });
          } else if (kind === 'ellipse') {
            each('.bge i', { opacity: group('.bge'), blend: 'screen' }, gradient);
            // The layer is masked towards the top and bottom of the screen; over a flat ground that equals veiling it.
            const veil = scene.createLinearGradient(0, -area.y / GRID, 0, (frame.height - area.y) / GRID);
            const tone = color(ink);
            for (const [place, alpha] of [[0, 1], [.22, 0], [.78, 0], [1, 1]]) veil.addColorStop(place, paint(tone, alpha));
            scene.fillStyle = veil;
            scene.fillRect(0, 0, cols, rows);
          } else if (kind === 'caustic') {
            each('.bgc', { pseudo: '::before', grow: .2 }, gradient);
            each('.bgc i', { blend: 'screen' }, (style, w, h) => {
              outline(scene, style, w, h);
              const tone = color(style.borderTopColor);
              for (const [width, alpha] of [[34, .08], [14, .16], [4, .42]]) { scene.lineWidth = width; scene.strokeStyle = paint(tone, alpha); scene.stroke(); }
            });
          } else each(`${kind === 'eclipse' ? '.bgecl' : '.bgray'} i`, {}, gradient);
          draw(env, { frame, pseudo: '::after' }, gradient);
          scene.save();
          if (soften(getComputedStyle(env))) scene.drawImage(scene.canvas, 0, 0);
          scene.restore();
        }
      };
      // A soft binomial blur. The glass lifts dark scenes and holds bright ones back, so a white label stays readable.
      const readScene = () => {
        const { cols, rows } = band;
        const { data } = scene.getImageData(band.x, band.y, cols, rows);
        if (light?.length !== cols * rows * 3) light = new Float32Array(cols * rows * 3);
        const across = new Float32Array(cols * 3);
        for (let y = 0; y < rows; y++) {
          const up = (y ? y - 1 : 0) * cols * 4, mid = y * cols * 4, down = (y < rows - 1 ? y + 1 : y) * cols * 4;
          for (let x = 0; x < cols; x++) for (let c = 0; c < 3; c++) across[x * 3 + c] = (data[up + x * 4 + c] + data[mid + x * 4 + c] * 2 + data[down + x * 4 + c]) / 4;
          for (let x = 0; x < cols; x++) {
            const left = (x ? x - 1 : 0) * 3, here = x * 3, right = (x < cols - 1 ? x + 1 : x) * 3, at = (y * cols + x) * 3;
            const r = (across[left] + across[here] * 2 + across[right]) / 4, g = (across[left + 1] + across[here + 1] * 2 + across[right + 1]) / 4, b = (across[left + 2] + across[here + 2] * 2 + across[right + 2]) / 4;
            const grey = r * .3 + g * .59 + b * .11;
            const gain = 1.2 - grey / 480;
            light[at] = (grey + (r - grey) * 1.3) * gain;
            light[at + 1] = (grey + (g - grey) * 1.3) * gain;
            light[at + 2] = (grey + (b - grey) * 1.3) * gain;
          }
        }
      };

      // ── Lens maps ──
      const shapes = new Map();
      const shapeOf = (w, h) => {
        const key = w + 'x' + h;
        if (shapes.has(key)) return shapes.get(key);
        const r = Math.min(w, h) / 2, ax = w / 2 - r, ay = h / 2 - r;
        const cols = Math.ceil(w / TEXEL), rows = Math.ceil(h / TEXEL), map = new Float32Array(cols * rows * 5);
        for (let row = 0; row < rows; row++) for (let column = 0; column < cols; column++) {
          const x = (column + .5) * w / cols, y = (row + .5) * h / rows, px = x - w / 2, py = y - h / 2;
          const qx = Math.max(Math.abs(px) - ax, 0) / r, qy = Math.max(Math.abs(py) - ay, 0) / r;
          const level = Math.max((qx ** POWER + qy ** POWER) ** (1 / POWER), .001);
          const gx = (qx / level) ** (POWER - 1), gy = (qy / level) ** (POWER - 1), slope = Math.hypot(gx, gy) || 1;
          const depth = Math.max(0, (1 - level) * r / slope), edge = Math.max(0, 1 - depth / 26);
          const bend = edge ** 2.4 * 40, at = (row * cols + column) * 5;
          map[at] = x;
          map[at + 1] = y;
          map[at + 2] = Math.sign(px) * gx / slope * bend;
          map[at + 3] = Math.sign(py) * gy / slope * bend;
          map[at + 4] = 1 - .20 * Math.max(0, 1 - depth / 9) ** 1.5;
        }
        const points = [];
        for (let step = 0; step < 128; step++) {
          const angle = (step + .5) / 128 * Math.PI * 2, cos = Math.cos(angle), sin = Math.sin(angle);
          points.push([w / 2 + Math.sign(cos) * (ax + r * Math.abs(cos) ** (2 / POWER)), h / 2 + Math.sign(sin) * (ay + r * Math.abs(sin) ** (2 / POWER))].map(value => value.toFixed(2)).join(' '));
        }
        const shape = { cols, rows, map, path: `M${points.join('L')}Z` };
        shape.line = new Path2D(shape.path);
        shapes.set(key, shape);
        return shape;
      };
      const lenses = new Map();
      const lensOf = size => {
        if (lenses.has(size)) return lenses.get(size);
        const cols = Math.ceil(size * 1.5), map = new Float32Array(cols * cols * 5);
        for (let row = 0; row < cols; row++) for (let column = 0; column < cols; column++) {
          const x = (column + .5) * size / cols, y = (row + .5) * size / cols, px = x - size / 2, py = y - size / 2;
          const reach = Math.min(1, Math.hypot(px, py) / (size / 2)), at = (row * cols + column) * 5;
          // A ball lens: true to life in the middle, upside down towards the rim.
          const bend = -3.4 * reach ** 2;
          map[at] = x;
          map[at + 1] = y;
          map[at + 2] = px * bend;
          map[at + 3] = py * bend;
          map[at + 4] = 1.06 - .34 * reach ** 5;
        }
        const lens = { cols, rows: cols, map };
        lenses.set(size, lens);
        return lens;
      };
      const sample = (target, { cols, rows, map }, from, x, y, tint) => {
        const { data } = target.image;
        const { light: field, cols: width, rows: height, grid } = from;
        for (let index = 0, cell = 0; cell < cols * rows; cell++, index += 5) {
          for (let c = 0; c < 3; c++) {
            // Blue bends more than red, which leaves the thin coloured fringe of real glass.
            const spread = .9 + c * .1;
            const u = limit((x + map[index] + map[index + 2] * spread) / grid - .5, 0, width - 1.001), v = limit((y + map[index + 1] + map[index + 3] * spread) / grid - .5, 0, height - 1.001);
            const left = u | 0, top = v | 0, fx = u - left, fy = v - top, at = (top * width + left) * 3 + c, below = at + width * 3;
            const value = (field[at] * (1 - fx) + field[at + 3] * fx) * (1 - fy) + (field[below] * (1 - fx) + field[below + 3] * fx) * fy;
            data[cell * 4 + c] = value * map[index + 4] * (1 - tint[3]) + tint[c] * tint[3];
          }
          data[cell * 4 + 3] = 255;
        }
        target.context.putImageData(target.image, 0, 0);
      };
      const surface = (cols, rows) => {
        const context = Object.assign(document.createElement('canvas'), { width: cols, height: rows }).getContext('2d');
        return { context, image: context.createImageData(cols, rows) };
      };

      // ── The same lens on the GPU, for everything that is not a practice tile ──
      const optics = () => {
        const settings = { antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true };
        // An older Safari has OffscreenCanvas without WebGL in it.
        let sheet = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(64, 64) : null, gl = sheet?.getContext('webgl', settings);
        if (!gl) {
          sheet = document.createElement('canvas');
          gl = sheet.getContext('webgl', settings);
        }
        if (!gl?.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision) return null;
        const wide = `attribute vec2 corner; varying vec2 uv;
          void main() { uv = corner * .5 + .5; gl_Position = vec4(corner, 0., 1.); }`;
        // Two soft passes. The second one lifts dark scenes and holds bright ones back, like readScene() does for the tiles.
        const soft = `precision mediump float; varying vec2 uv; uniform sampler2D scene; uniform vec2 reach; uniform float grade;
          void main() {
            vec3 c = (texture2D(scene, uv + reach * vec2(-1., -1.)).rgb + texture2D(scene, uv + reach * vec2(1., -1.)).rgb
              + texture2D(scene, uv + reach * vec2(-1., 1.)).rgb + texture2D(scene, uv + reach).rgb) * .25;
            float grey = dot(c, vec3(.3, .59, .11));
            gl_FragColor = vec4(mix(c, (grey + (c - grey) * 1.3) * (1.2 - grey * .53), grade), 1.);
          }`;
        const place = `attribute vec2 corner; attribute vec2 inside; attribute vec4 frame; attribute vec3 shape; attribute vec4 matter;
          varying vec2 spot; varying vec4 box; varying vec3 form; varying vec4 look;
          void main() { spot = inside; box = frame; form = shape; look = matter; gl_Position = vec4(corner, 0., 1.); }`;
        const lens = `precision highp float;
          uniform sampler2D scene; uniform vec2 view; uniform vec3 accent; uniform float shine;
          varying vec2 spot; varying vec4 box; varying vec3 form; varying vec4 look;
          float dust(vec2 at) { vec3 k = fract(at.xyx * .1031); k += dot(k, k.yzx + 33.33); return fract((k.x + k.y) * k.z); }
          vec3 seen(vec2 at) { return texture2D(scene, at / view).rgb; }
          void main() {
            // Distance to the edge and its outward direction, for corners of any superellipse power.
            vec2 middle = box.zw * .5, at = spot - middle;
            vec2 q = max(abs(at) - middle + form.x, 0.) / form.x;
            float level = max(pow(pow(q.x, form.y) + pow(q.y, form.y), 1. / form.y), .001);
            vec2 slope = pow(q / level, vec2(form.y - 1.));
            float steep = length(slope);
            if (steep < .0001) steep = 1.;
            vec2 away = sign(at) * slope / steep;
            float depth = (1. - level) * form.x / steep, near = max(depth, 0.);
            float edge = max(0., 1. - near / look.y);
            // Blue bends more than red, which leaves the thin coloured fringe of real glass.
            vec2 ray = away * pow(edge, 2.4) * look.y * 1.54, from = box.xy + spot;
            vec3 c = vec3(seen(from + ray * .9).r, seen(from + ray).g, seen(from + ray * 1.1).b);
            c *= 1. - .2 * pow(max(0., 1. - near / 9.), 1.5);
            // Smoke sits in the middle, under the text, and leaves the bent edge clear.
            float smoke = look.x * (1. - .6 * edge);
            c *= 1. - smoke * 1.25 * dot(c, vec3(.3, .59, .11));
            c = mix(c, vec3(.035, .04, .06), smoke * .5);
            c = mix(c, vec3(1.), .045);
            // Light comes from the upper left, the opposite edge gives back the colour of the palette.
            float lit = dot(away, vec2(-.5, -.866)), fall = edge * edge * edge;
            c += fall * (.10 * max(lit, 0.) + accent * .13 * max(-lit, 0.));
            vec2 speck = floor(spot * form.z);
            float grain = (dust(speck) + dust(speck + 71.7) - 1.) * .5;
            c = mix(c, vec3(step(0., grain)), abs(grain) * look.w);
            vec2 way = vec2(box.z * .8, box.w);
            float along = clamp(dot(spot - vec2(box.z * .1, 0.), way) / dot(way, way), 0., 1.) * 2.;
            float rim = mix(.16, along < 1. ? mix(.62, .14, along) : mix(.14, .46, along - 1.), shine);
            c = mix(c, vec3(1.), rim * clamp((.85 - depth) * form.z + .5, 0., 1.));
            float cover = clamp(depth * form.z + .5, 0., 1.) * mix(look.z, 1., smoothstep(0., .7, edge));
            gl_FragColor = vec4(clamp(c, 0., 1.) * cover, cover);
          }`;
        const program = (vertex, fragment) => {
          const made = gl.createProgram();
          for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(made, shader);
          }
          gl.linkProgram(made);
          return made;
        };
        const texture = () => {
          const made = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, made);
          for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
            [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
          return made;
        };
        const FIELDS = [['corner', 2], ['inside', 2], ['frame', 4], ['shape', 3], ['matter', 4]], STRIDE = 15;
        let kit = null;
        const build = () => {
          const made = {
            soft: program(wide, soft), lens: program(place, lens), source: texture(), size: '',
            layers: [0, 1].map(() => ({ picture: texture(), target: gl.createFramebuffer() })),
            quad: gl.createBuffer(), items: gl.createBuffer(),
          };
          if (![made.soft, made.lens].every(item => gl.getProgramParameter(item, gl.LINK_STATUS))) return null;
          gl.bindBuffer(gl.ARRAY_BUFFER, made.quad);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          made.set = Object.fromEntries([['soft', ['reach', 'grade']], ['lens', ['view', 'accent', 'shine']]]
            .flatMap(([name, list]) => list.map(item => [item, gl.getUniformLocation(made[name], item)])));
          return made;
        };
        kit = build();
        if (!kit) return null;
        // A phone may take the context away in the background. The canvases keep their pictures until it returns.
        sheet.addEventListener('webglcontextlost', event => { event.preventDefault(); kit = null; });
        sheet.addEventListener('webglcontextrestored', () => { kit = build(); wake(); });
        const attributes = (owner, fields, stride) => {
          let offset = 0;
          for (let index = 0; index < 5; index++) gl.disableVertexAttribArray(index);
          for (const [name, count] of fields) {
            const index = gl.getAttribLocation(owner, name);
            if (index >= 0) {
              gl.enableVertexAttribArray(index);
              gl.vertexAttribPointer(index, count, gl.FLOAT, false, stride * 4, offset * 4);
            }
            offset += count;
          }
        };
        return {
          feed(picture) {
            if (!kit) return;
            const { width, height } = picture;
            gl.bindTexture(gl.TEXTURE_2D, kit.source);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
            if (kit.size !== width + 'x' + height) {
              kit.size = width + 'x' + height;
              for (const { picture: layer, target } of kit.layers) {
                gl.bindTexture(gl.TEXTURE_2D, layer);
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
                gl.bindFramebuffer(gl.FRAMEBUFFER, target);
                gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, layer, 0);
              }
            }
            gl.useProgram(kit.soft);
            gl.bindBuffer(gl.ARRAY_BUFFER, kit.quad);
            attributes(kit.soft, [['corner', 2]], 2);
            gl.disable(gl.BLEND);
            gl.viewport(0, 0, width, height);
            kit.layers.forEach(({ target }, pass) => {
              gl.bindFramebuffer(gl.FRAMEBUFFER, target);
              gl.bindTexture(gl.TEXTURE_2D, pass ? kit.layers[0].picture : kit.source);
              gl.uniform2f(kit.set.reach, (.5 + pass * .5) / width, (.5 + pass * .5) / height);
              gl.uniform1f(kit.set.grade, pass);
              gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            });
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          },
          // Draws all panes side by side in one pass and hands every canvas its part.
          paint(list, { accent, shine }) {
            if (!kit?.size || !list.length) return false;
            const limit = Math.max(...list.map(pane => pane.canvas.width), Math.round(innerWidth * density));
            let x = 0, y = 0, line = 0;
            for (const pane of list) {
              if (x + pane.canvas.width > limit) { x = 0; y += line + 2; line = 0; }
              pane.at = [x, y];
              x += pane.canvas.width + 2;
              line = Math.max(line, pane.canvas.height);
            }
            const width = Math.ceil(limit / 64) * 64, height = Math.ceil((y + line) / 64) * 64;
            if (sheet.width !== width || sheet.height < height || sheet.height > height * 3) { sheet.width = width; sheet.height = height; }
            const data = new Float32Array(list.length * 6 * STRIDE);
            list.forEach((pane, index) => {
              const { canvas: { width: cw, height: ch }, at: [left, top], w, h, from, to } = pane;
              [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(([u, v], point) => data.set([
                (left + u * cw) / sheet.width * 2 - 1, 1 - (top + v * ch) / sheet.height * 2, u * w, from + v * (to - from),
                pane.x - area.x, pane.y - area.y, w, h, pane.reach, pane.power, pane.scale, pane.smoke, pane.bezel, pane.core, pane.grain,
              ], (index * 6 + point) * STRIDE));
            });
            gl.viewport(0, 0, sheet.width, sheet.height);
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.useProgram(kit.lens);
            gl.bindTexture(gl.TEXTURE_2D, kit.layers[1].picture);
            gl.uniform2f(kit.set.view, scene.canvas.width * GRID, scene.canvas.height * GRID);
            gl.uniform3f(kit.set.accent, ...accent);
            gl.uniform1f(kit.set.shine, shine);
            gl.bindBuffer(gl.ARRAY_BUFFER, kit.items);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
            attributes(kit.lens, FIELDS, STRIDE);
            gl.drawArrays(gl.TRIANGLES, 0, list.length * 6);
            let picture;
            // A busy phone may refuse the bitmap. The canvases keep their pictures and the next beat tries again.
            try { picture = sheet.transferToImageBitmap?.() ?? sheet; } catch { return false; }
            for (const { context, canvas, at } of list) {
              context.drawImage(picture, at[0], at[1], canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
            }
            picture.close?.();
            return true;
          },
        };
      };
      const gpu = optics();

      // ── Cards, tiles and buttons ──
      const GLASS = '.glass, .agc, .tk, .grocery-panel, .seg, .sf-box', BARS = '.dock, #ntool, .lbar, .mnbar, .egcomp', HIDDEN_PANES = 24;
      const HOMES = '.screen.on, #head, #starFan, ' + BARS;
      const panes = new Map();
      const modern = () => phone.dataset.glass !== 'old';
      const bareGlass = pane => {
        pane.canvas?.remove();
        pane.canvas = null;
        pane.node.removeAttribute('data-lens');
      };
      const release = (node, pane) => {
        resized.unobserve(node);
        bareGlass(pane);
        panes.delete(node);
      };
      const describe = (node, pane) => {
        const style = getComputedStyle(node), kind = node.classList;
        pane.bar = node.matches(BARS);
        pane.quick = kind.contains('sf-box');
        pane.tile = kind.contains('cat') || pane.quick;
        pane.radius = parseFloat(style.borderTopLeftRadius) || 0;
        // A card that clips its content, or draws an outline of its own, keeps the plain round corner.
        pane.round = pane.bar || (style.overflowX !== 'visible' || style.contain.includes('paint')) && !pane.tile || kind.contains('fnacc') || kind.contains('tk');
      };
      const form = pane => {
        const { w, h } = pane, half = Math.min(w, h) / 2, radius = Math.min(pane.radius, half);
        // The corner keeps its depth and becomes a smooth superellipse, like the practice tiles. A pill stays round.
        pane.reach = pane.round ? Math.max(radius, 1) : Math.min(radius * 2.11, half) || 1;
        pane.power = pane.round ? 2 : limit(Math.LN2 / -Math.log(1 - .2929 * radius / pane.reach), 2, 8);
        pane.bezel = Math.min(26, half * .84, Math.max(pane.reach, 12));
        // Tiles are the clearest, small controls and cards with text carry more smoke and a quieter grain.
        [pane.smoke, pane.grain] = pane.bar ? [.5, .12] : pane.quick ? [.34, .15] : pane.tile ? [.16, .17] : half > 34 ? [.62, .10] : [.4, .13];
        pane.core = pane.bar ? 0 : 1;
      };
      const measure = (pane, frame) => {
        const { node } = pane, box = node.getBoundingClientRect();
        const w = node.offsetWidth, h = node.offsetHeight;
        pane.x = box.left + box.width / 2 - frame.left - w / 2;
        pane.y = box.top + box.height / 2 - frame.top - h / 2;
        // A card much taller than the window gets a canvas for the part around the window only.
        const tall = h > innerHeight * 1.6, top = -box.top;
        const from = tall ? limit(Math.floor((top - 320) / 128) * 128, 0, h) : 0;
        const to = tall ? limit(Math.ceil((top + innerHeight + 320) / 128) * 128, from, h) : h;
        pane.changed = pane.w !== w || pane.h !== h || pane.from !== from || pane.to !== to;
        // Chromium keeps a canvas of up to 128 × 129 pixels on the processor and then reads the whole sheet back for it,
        // which stalls a phone for a tenth of a second. A small button gets enough pixels to stay on the GPU.
        const sharp = w && h ? limit(Math.sqrt(ON_GPU / (w * h)), density, 8) : density;
        Object.assign(pane, { w, h, from, to, scale: tall ? Math.min(density, 2) : sharp });
      };
      const density = Math.min(devicePixelRatio || 1, android ? 2 : 3), ON_GPU = 130 * 131;
      const paintPanes = (frame, only, still) => {
        if (!gpu || !modern() || !scene.canvas.dataset.ready) return;
        const list = [], tall = innerHeight;
        for (const [node, pane] of panes) {
          if (only && !only(pane)) continue;
          if (!node.isConnected || !node.closest(HOMES)) continue;
          if (pane.quick && !phone.classList.contains('star-fan-open')) continue;
          if (pane.bar && node.checkVisibility && !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
          measure(pane, frame);
          const top = pane.y + frame.top;
          if (!pane.w || !pane.h || top > tall + 160 || top + pane.h < -160) {
            // Far away cards of a long list give their canvas back.
            if (pane.canvas && (top > tall * 2.5 || top + pane.h < -tall * 1.5)) bareGlass(pane);
            continue;
          }
          const fresh = !pane.canvas;
          // Behind a bar or a card that has not moved the picture is still the same one.
          if (still && !fresh && !pane.changed && Math.abs(pane.x - pane.seen?.[0]) < 1 && Math.abs(pane.y - pane.seen?.[1]) < 1) continue;
          if (fresh) {
            pane.canvas = document.createElement('canvas');
            pane.canvas.className = 'lg-pane';
            pane.canvas.setAttribute('aria-hidden', 'true');
            pane.context = pane.canvas.getContext('2d');
            pane.context.globalCompositeOperation = 'copy';
          }
          pane.blank = fresh || pane.changed;
          if (pane.blank) {
            const part = pane.to - pane.from;
            pane.canvas.width = Math.round(pane.w * pane.scale);
            pane.canvas.height = Math.max(1, Math.round(part * pane.scale));
            pane.canvas.style.cssText = part === pane.h ? '' : `top:${pane.from}px;height:${part}px`;
            pane.context.globalCompositeOperation = 'copy';
            form(pane);
          }
          list.push(pane);
        }
        if (!list.length) return;
        const accent = getComputedStyle(phone).getPropertyValue('--a3').trim();
        const tone = [1, 3, 5].map(at => (parseInt(accent.slice(at, at + 2), 16) || 128) / 255);
        if (!gpu.paint(list, { accent: tone, shine: phone.classList.contains('rim-off') ? 0 : 1 })) {
          // No picture came back, so a new or resized card returns to the plain glass until the next try.
          for (const pane of list) if (pane.blank) bareGlass(pane);
          return;
        }
        for (const pane of list) {
          const { node, canvas } = pane;
          pane.seen = [pane.x, pane.y];
          if (canvas.parentNode !== node) node.append(canvas);
          if (!node.hasAttribute('data-lens')) node.dataset.lens = pane.bar ? 'bar' : 'full';
        }
      };
      const gather = () => {
        if (!gpu || !modern()) return false;
        let added = false;
        // Over the cover of a film or a recipe the buttons keep the plain glass: the picture shows through it.
        const cover = phone.querySelector('main > .screen.on > :is(.fhero, .rhero, .phero)');
        for (const root of phone.querySelectorAll('main > .screen.on, #head, #starFan, ' + BARS)) {
          if (cover && root.id === 'head') continue;
          for (const node of root.matches(GLASS) ? [root] : root.querySelectorAll(GLASS)) {
            if (panes.has(node) || node.parentElement.closest(GLASS + ', .plate')) continue;
            // Where the dock already bends the page itself, it keeps that lens.
            if (node.matches('.dock') && phone.hasAttribute('data-lg-lens')) continue;
            const pane = { node };
            describe(node, pane);
            panes.set(node, pane);
            resized.observe(node);
            added = true;
          }
        }
        // Panes of the sections left behind stay ready for a return, up to a limit.
        const left = [...panes.values()].filter(pane => !pane.node.closest(HOMES));
        for (const [index, pane] of left.entries()) if (!pane.node.isConnected || index < left.length - HIDDEN_PANES) release(pane.node, pane);
        if (cover) for (const [node, pane] of panes) if (node.closest('#head')) release(node, pane);
        return added;
      };
      const resized = new ResizeObserver(entries => {
        const changed = new Set(entries.map(entry => entry.target).filter(node => {
          const pane = panes.get(node);
          return pane && (!pane.canvas || pane.w !== node.offsetWidth || pane.h !== node.offsetHeight);
        }));
        if (changed.size) paintPanes(phone.getBoundingClientRect(), pane => changed.has(pane.node));
      });

      // ── Practice tiles ──
      const tiles = new Map();
      let row = null, timer = 0, fading = 0, scrolling = 0, scrolled = 0, colourful = null, cost = 0;
      const collect = () => {
        const found = modern() ? [...screen.querySelectorAll('#prac .pr')] : [];
        for (const node of found) {
          const kind = node.dataset.prac, holder = node.querySelector('.fill');
          if (!holder) continue;
          const on = node.classList.contains('on');
          let tile = tiles.get(kind);
          if (!tile) {
            const canvas = document.createElement('canvas');
            canvas.setAttribute('aria-hidden', 'true');
            tiles.set(kind, tile = { canvas, context: canvas.getContext('2d'), on, glass: on ? 0 : 1 });
          }
          Object.assign(tile, { node, plate: node.querySelector('.plate'), badge: node.querySelector('.st'), on });
          if (tile.canvas.parentNode !== holder) {
            holder.append(tile.canvas);
            if (tile.path) node.style.setProperty('--pr-shape', tile.path);
          }
        }
        return found.length > 0;
      };
      const place = frame => {
        const home = screen.getBoundingClientRect();
        for (const tile of tiles.values()) {
          const box = tile.plate.getBoundingClientRect();
          tile.w = tile.plate.offsetWidth;
          tile.h = tile.plate.offsetHeight;
          // Measured from the screen, so a sliding or pressed tile keeps the picture of its resting place.
          tile.x = box.left + box.width / 2 - home.left - tile.w / 2;
          tile.y = box.top + box.height / 2 - home.top - tile.h / 2;
          tile.rest = tile.y + screen.scrollTop;
          tile.y += home.top - frame.top;
        }
      };
      // The active tile is opaque, so its own colours feed its badge and the edges of the glass next to it.
      const readColour = tile => {
        const text = getComputedStyle(tile.node.querySelector('.fill'), '::after').backgroundImage;
        const key = `${text}|${tile.w}x${tile.h}`;
        if (colourful?.key === key) return;
        const cols = Math.ceil(tile.w / 2), rows = Math.ceil(tile.h / 2);
        const context = Object.assign(document.createElement('canvas'), { width: cols, height: rows }).getContext('2d', { willReadFrequently: true });
        context.scale(.5, .5);
        fill(context, text, tile.w, tile.h);
        const { data } = context.getImageData(0, 0, cols, rows), field = new Float32Array(cols * rows * 3);
        for (let at = 0; at < cols * rows; at++) for (let c = 0; c < 3; c++) field[at * 3 + c] = data[at * 4 + c];
        colourful = { key, canvas: context.canvas, field: { light: field, cols, rows, grid: 2 } };
      };
      const paintTiles = (frame, fresh) => {
        const all = [...tiles.values()], [first] = all;
        if (!first.w || !first.h) return;
        const active = all.find(tile => tile.on);
        if (active) readColour(active);
        if (fresh || !light) {
          // Tall enough for the whole way the tiles travel while the page scrolls.
          // Rays that leave the screen take the colour of its edge.
          const top = first.rest + screen.getBoundingClientRect().top - frame.top - area.y;
          band.cols = scene.canvas.width;
          band.y = limit(Math.floor((top - first.h - MARGIN) / GRID), 0, scene.canvas.height - 1);
          band.rows = limit(Math.ceil((top + first.h + MARGIN) / GRID), band.y + 1, scene.canvas.height) - band.y;
          // The glass stands next to the coloured tile, so its edge picks that colour up.
          if (active && 'filter' in scene) {
            scene.save();
            scene.setTransform(1 / GRID, 0, 0, 1 / GRID, (active.x - area.x) / GRID, (active.y - area.y) / GRID);
            scene.globalAlpha = (1 - active.glass) * .34;
            scene.filter = 'blur(3px)';
            scene.drawImage(colourful.canvas, 6, 6, active.w - 12, active.h - 12);
            scene.restore();
          }
          readScene();
        }
        const field = { light, cols: band.cols, rows: band.rows, grid: GRID }, shift = area.y + band.y * GRID;
        const accent = getComputedStyle(phone).getPropertyValue('--a4').trim();
        const glow = [1, 3, 5].map(at => 255 - (255 - (parseInt(accent.slice(at, at + 2), 16) || 255)) * .6);
        const sharp = Math.min(devicePixelRatio || 1, 3), plain = phone.classList.contains('rim-off');
        for (const tile of all) {
          const { context, canvas, w, h } = tile, shape = shapeOf(w, h);
          const width = Math.round(w * sharp), height = Math.round(h * sharp);
          if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            tile.pane = surface(shape.cols, shape.rows);
            tile.path = `path("${shape.path}")`;
            tile.node.style.setProperty('--pr-shape', tile.path);
          }
          context.setTransform(width / w, 0, 0, height / h, 0, 0);
          context.clearRect(0, 0, w, h);
          context.save();
          context.clip(shape.line);
          if (tile.glass) {
            sample(tile.pane, shape, field, tile.x - area.x, tile.y - shift, [255, 255, 255, .045]);
            context.globalAlpha = tile.glass;
            context.imageSmoothingQuality = 'high';
            context.drawImage(tile.pane.context.canvas, 0, 0, w, h);
            context.globalAlpha = 1;
          }
          // The rim catches light from the upper left and lets it out at the lower right.
          const rim = context.createLinearGradient(w * .1, 0, w * .9, h);
          const shine = tile.on ? [.85, .5, .7] : plain ? [.16, .16, .16] : [.62, .14, .46];
          const tone = tile.on ? glow : [255, 255, 255];
          shine.forEach((alpha, at) => rim.addColorStop(at / 2, paint(tone, alpha)));
          context.strokeStyle = rim;
          context.lineWidth = 1.7;
          context.stroke(shape.line);
          context.restore();
          if (tile.badge) {
            const size = tile.badge.offsetWidth, x = tile.badge.offsetLeft, y = tile.badge.offsetTop, lens = lensOf(size);
            if (tile.lens?.image.width !== lens.cols) tile.lens = surface(lens.cols, lens.rows);
            const inside = tile.on && colourful;
            sample(tile.lens, lens, inside ? colourful.field : field, inside ? x : tile.x + x - area.x, inside ? y : tile.y + y - shift, [168, 186, 176, .20]);
            context.save();
            context.beginPath();
            context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
            context.clip();
            context.imageSmoothingQuality = 'high';
            context.drawImage(tile.lens.context.canvas, x, y, size, size);
            context.restore();
          }
        }
      };
      const tilesOn = () => {
        const [tile] = tiles.values();
        return screen.classList.contains('on') && tile?.node.isConnected && !(tile.rest + tile.h < screen.scrollTop);
      };
      const render = fresh => {
        const frame = phone.getBoundingClientRect(), practice = tilesOn();
        if (practice) place(frame);
        if (fresh || !scene.canvas.dataset.ready) {
          // The scene covers the window: on a phone the dock stands below the frame of the app.
          area.x = -frame.left;
          area.y = -frame.top;
          area.w = innerWidth;
          area.h = gpu ? innerHeight : Math.min(innerHeight, 480);
          drawScene(frame);
          scene.canvas.dataset.ready = '1';
          gpu?.feed(scene.canvas);
          fresh = true;
        }
        if (practice) paintTiles(frame, fresh);
        paintPanes(frame, null, !fresh);
      };

      // ── When to repaint ──
      const shown = () => !document.hidden && modern() && (gpu ? panes.size > 0 : tilesOn());
      const beat = () => {
        const video = env.hasAttribute('data-optical-background');
        const pace = tilesOn() ? video ? android ? 90 : 50 : 120 : video ? android ? 120 : 66 : 160;
        // Never more than a twelfth of the main thread.
        return Math.max(pace, cost * 12);
      };
      const tick = () => {
        timer = 0;
        if (!shown()) return;
        // The light of a still picture can wait: while a section slides, cards fly or a finger scrolls, the frames belong to them.
        if (performance.now() - scrolled < 160 || phone.querySelector('.glow-sliding, .deck:is(.shuf, .flying, .held)')) { timer = setTimeout(tick, 160); return; }
        const start = performance.now();
        render(true);
        cost += (performance.now() - start - cost) * .2;
        if (motionAllowed()) timer = setTimeout(tick, beat());
      };
      const wake = (delay = 0) => { clearTimeout(timer); timer = setTimeout(tick, delay); };
      // Without motion the loop is off, so follow a changed background until its fade ends.
      const settle = () => { wake(); for (const delay of [500, 1500]) setTimeout(() => { if (!timer) wake(); }, delay); };
      // The canvases hold their picture while a section slides in; the main thread is busiest then.
      const arrive = () => { wake(400); setTimeout(() => { if (!timer) wake(); }, 2300); };
      const fades = () => {
        let last = performance.now();
        const step = now => {
          let busy = false;
          for (const tile of tiles.values()) {
            const goal = tile.on ? 0 : 1, share = document.documentElement.dataset.motion === 'off' ? 1 : Math.min(1, (now - last) / FADE);
            if (tile.glass === goal) continue;
            tile.glass = limit(tile.glass + (goal ? share : -share), 0, 1);
            busy ||= tile.glass !== goal;
          }
          last = now;
          render(false);
          fading = busy ? requestAnimationFrame(step) : 0;
        };
        if (!fading) fading = requestAnimationFrame(step);
      };
      const watch = new MutationObserver(records => {
        if (records.every(record => !record.target.matches('.pr, #prac'))) return;
        const states = [...tiles.values()].map(tile => tile.on).join();
        if (!collect()) return;
        if ([...tiles.values()].map(tile => tile.on).join() !== states && states) fades();
        else render(false);
      });
      const attach = () => {
        const next = screen.querySelector('#prac');
        if (!next || next === row) return;
        row = next;
        watch.disconnect();
        watch.observe(row, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        // A reopened section reuses the painted canvases, so its slide starts without extra work.
        if (collect()) {
          const settled = [...tiles.values()].every(tile => tile.pane && tile.glass === (tile.on ? 0 : 1));
          for (const tile of tiles.values()) tile.glass = tile.on ? 0 : 1;
          if (!settled) render(true);
        }
        arrive();
      };
      // Runs before the browser paints, so a new or repainted card appears with its glass at once.
      const sync = () => {
        if (!gather() && [...panes.values()].every(pane => !pane.canvas || pane.canvas.isConnected)) return;
        if (scene.canvas.dataset.ready) paintPanes(phone.getBoundingClientRect(), pane => !pane.canvas?.isConnected);
        else render(true);
        if (!timer) wake(160);
      };
      new MutationObserver(attach).observe(screen, { childList: true });
      new MutationObserver(records => {
        if (records.some(record => record.type === 'childList' ? !record.target.closest?.('.deck') : record.target.matches('.screen, .head, ' + GLASS))) sync();
        // The quick icons leave the Star with the light of this very moment.
        if (records.some(record => record.target.id === 'starFan') && phone.classList.contains('star-fan-open')) paintPanes(phone.getBoundingClientRect(), pane => pane.quick);
      }).observe(phone, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
      new MutationObserver(records => (records.some(record => record.attributeName !== 'data-tab') ? settle : arrive)())
        .observe(env, { attributes: true, attributeFilter: ['data-tab', 'data-bg', 'data-background-soft'] });
      new MutationObserver(records => {
        if (records.some(record => record.attributeName === 'data-glass')) {
          if (modern()) { row = null; attach(); sync(); }
          else {
            for (const [node, pane] of panes) release(node, pane);
            for (const tile of tiles.values()) tile.canvas.remove();
            tiles.clear();
          }
        }
        settle();
      }).observe(phone, { attributes: true, attributeFilter: ['data-pal', 'data-glass'] });
      phone.addEventListener('scroll', () => {
        if (scrolling || fading || !shown()) return;
        // The picture moves with its card, and the light behind it is soft: a phone catches up about a dozen times a second.
        const follow = now => {
          if (now - scrolled < (android ? 80 : 15)) { scrolling = requestAnimationFrame(follow); return; }
          scrolling = 0;
          scrolled = now;
          render(false);
          if (!timer) wake();
        };
        scrolling = requestAnimationFrame(follow);
      }, { capture: true, passive: true });
      new ResizeObserver(() => { if (shown()) { render(true); wake(); } }).observe(phone);
      env.addEventListener('load', settle, true);
      document.addEventListener('visibilitychange', () => wake());
      window.addEventListener('flow:resume', () => wake());
      attach();
      sync();
    };
    setTimeout(refraction);
    for (const tab of dockEl?.querySelectorAll('.tab') ?? []) {
      const label = document.createElement('span');
      label.className = 'tab-label';
      label.setAttribute('aria-hidden', 'true');
      label.textContent = tab.getAttribute('aria-label');
      tab.append(label);
    }
    // SVG backdrop filters exist only in Chromium. Phones keep the plain glass: their WebView drops frames on backdrops.
    const chromium = navigator.userAgentData?.brands?.some(item => item.brand === 'Chromium');
    if (chromium && dockEl && !document.documentElement.hasAttribute('data-glow-android') && matchMedia('(pointer: fine)').matches) {
      const defs = document.createElement('div');
      defs.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="lg-lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage x="0" y="0" preserveAspectRatio="none" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" xChannelSelector="R" yChannelSelector="G"/></filter></svg>';
      phone.append(defs.firstChild);
      const [map, bend] = document.getElementById('lg-lens').children;
      const drawLens = () => {
        const w = dockEl.offsetWidth, h = dockEl.offsetHeight;
        if (!w || !h || map.dataset.size === w + 'x' + h) return;
        map.dataset.size = w + 'x' + h;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const context = canvas.getContext('2d'), image = context.createImageData(w, h);
        const radius = Math.min(h / 2, parseFloat(getComputedStyle(dockEl).borderTopLeftRadius) || 0), bezel = Math.min(24, h / 2);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          // Distance and outward normal of the rounded rectangle.
          const px = x + .5 - w / 2, py = y + .5 - h / 2;
          const qx = Math.abs(px) - (w / 2 - radius), qy = Math.abs(py) - (h / 2 - radius);
          const cx = Math.max(qx, 0), cy = Math.max(qy, 0), corner = Math.hypot(cx, cy);
          const depth = radius - corner - Math.min(Math.max(qx, qy), 0);
          const pull = Math.max(0, 1 - depth / bezel) ** 2;
          const nx = corner ? cx / corner : qx > qy ? 1 : 0, ny = corner ? cy / corner : qx > qy ? 0 : 1;
          const at = (y * w + x) * 4;
          image.data[at] = 128 - Math.sign(px) * nx * pull * 127;
          image.data[at + 1] = 128 - Math.sign(py) * ny * pull * 127;
          image.data[at + 2] = 128;
          image.data[at + 3] = 255;
        }
        context.putImageData(image, 0, 0);
        map.setAttribute('width', w);
        map.setAttribute('height', h);
        map.setAttribute('href', canvas.toDataURL());
        bend.setAttribute('scale', '46');
        phone.dataset.lgLens = '';
      };
      new ResizeObserver(() => requestAnimationFrame(drawLens)).observe(dockEl);
    }
    const light = layer(phone, 'lg-light');
    const spot = layer(light, 'lg-spot');
    const sweep = layer(light, 'lg-sweep');
    const still = () => document.documentElement.dataset.motion === 'off' || phone.matches('.calm, .kbon, .assisting');
    let running = null;
    const stop = () => {
      const last = running;
      running = null;
      last?.cancel();
      light.style.display = 'none';
    };
    // The overlay copies the box of the surface, so nothing is inserted into cards that repaint themselves.
    const cover = target => {
      stop();
      const box = target.getBoundingClientRect(), frame = phone.getBoundingClientRect();
      if (box.width < 24 || box.height < 24 || box.top >= frame.bottom || box.bottom <= frame.top) return null;
      light.style.cssText = `display:block;width:${box.width}px;height:${box.height}px;` +
        `transform:translate(${box.left - frame.left}px,${box.top - frame.top}px);` +
        `border-radius:${getComputedStyle(target).borderRadius};corner-shape:${getComputedStyle(target).cornerShape ?? 'round'};z-index:${target.closest('.dock') ? 31 : 6}`;
      return box;
    };
    const play = (node, frames, options) => {
      const animation = node.animate(frames, options);
      running = animation;
      animation.finished.then(() => { if (running === animation) stop(); }, () => {});
    };
    const surfaces = '.tab, .cat, .card, .ncard, .ib, .btn, .chip, .tk, #prac .pr .plate, .rw, .day';
    phone.addEventListener('pointerdown', event => {
      if (event.button || still()) return;
      const target = event.target.closest?.(surfaces);
      if (!target || !target.closest('.screen.on, .dock, #head')) return;
      const box = cover(target.classList.contains('tab') ? target.closest('.dock') : target);
      if (!box) return;
      const at = scale => `translate(${event.clientX - box.left}px,${event.clientY - box.top}px) scale(${scale})`;
      play(spot, [
        { transform: at(.25), opacity: 0 },
        { transform: at(.8), opacity: 1, offset: .28 },
        { transform: at(1.25), opacity: 0 },
      ], { duration: 560, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }, { capture: true, passive: true });
    phone.addEventListener('scroll', () => { if (running) stop(); }, { capture: true, passive: true });

    // Блик проходит по главной карточке после перехода, не чаще раза в 20 секунд на раздел.
    const seen = new Map();
    let queued = 0;
    const glint = () => {
      const screen = phone.querySelector('main > .screen.on');
      const now = performance.now();
      if (!screen || running || document.hidden || still() || phone.classList.contains('rim-off') ||
        now - (seen.get(screen.dataset.s) ?? -Infinity) < 20000) return;
      if (phone.querySelector('.glow-sliding, .glow-leaving')) return queueGlint();
      const target = screen.querySelector('.cal, #prac .pr.on .plate, .plate, .list, .glass');
      const box = target && cover(target);
      if (!box) return;
      seen.set(screen.dataset.s, now);
      // A repaint can move or replace the card under the light.
      const follow = () => {
        if (!running || light.style.zIndex !== '6') return;
        const next = target.getBoundingClientRect();
        if (Math.abs(next.left - box.left) + Math.abs(next.top - box.top) + Math.abs(next.width - box.width) + Math.abs(next.height - box.height) > 1) stop();
        else requestAnimationFrame(follow);
      };
      requestAnimationFrame(follow);
      play(sweep, [
        { transform: 'translateX(-170px) skewX(-16deg)', opacity: 1 },
        { transform: `translateX(${box.width + 60}px) skewX(-16deg)`, opacity: 1 },
      ], { duration: 780 + Math.min(420, box.width * .5), easing: 'cubic-bezier(.45,.05,.35,1)' });
    };
    const queueGlint = () => {
      clearTimeout(queued);
      queued = setTimeout(() => (window.requestIdleCallback ?? setTimeout)(glint), 420);
    };
    new MutationObserver(() => {
      if (running && light.style.zIndex === '6') stop();
      queueGlint();
    }).observe(env, { attributes: true, attributeFilter: ['data-tab'] });
    window.addEventListener('flow:booted', queueGlint, { once: true });
  }
  const island = document.getElementById('isl');
  if (island) {
    const syncIslandRow = () => phone.toggleAttribute('data-isl-busy', island.dataset.st !== 'idle');
    new MutationObserver(syncIslandRow).observe(island, { attributes: true, attributeFilter: ['data-st'] });
    syncIslandRow();
  }
  const syncHead = () => phone.toggleAttribute('data-head-high', highScreens.includes(env.dataset.tab));
  new MutationObserver(syncHead).observe(env, { attributes: true, attributeFilter: ['data-tab'] });
  syncHead();
  const group = document.getElementById('bg');
  for (const [id, option] of [...backgrounds, ...cssBackgrounds]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.v = id;
    button.textContent = option.name;
    button.addEventListener('click', () => {
      for (const peer of group.querySelectorAll('button')) peer.classList.toggle('on', peer === button);
      env.dataset.bg = id;
    });
    group.append(button);
  }
  const eclipseLayer = document.createElement('div');
  eclipseLayer.className = 'bgecl';
  eclipseLayer.setAttribute('aria-hidden', 'true');
  eclipseLayer.innerHTML = '<i class="eh"></i><i class="ec"></i><i class="er"></i>';
  const raysLayer = document.createElement('div');
  raysLayer.className = 'bgray';
  raysLayer.setAttribute('aria-hidden', 'true');
  raysLayer.innerHTML = '<i class="rf"></i><i class="rv"></i>';
  env.append(eclipseLayer, raysLayer);

  const blurKey = 'flow-glow-background-blur-v1';
  const speedKey = 'flow-glow-background-speed-v1';
  const blurValue = value => Math.min(100, Math.max(0, Math.round(Number(value) || 0)));
  const speedValue = value => Math.min(150, Math.max(50, Math.round(Number(value) || 100)));
  let blur = 0;
  let speed = 100;
  try {
    blur = blurValue(localStorage.getItem(blurKey));
    speed = speedValue(localStorage.getItem(speedKey));
  } catch {}

  const layer = document.createElement('div');
  layer.className = 'glow-background-media';
  layer.hidden = true;
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = '<div class="glow-background-art"><img alt=""><video muted loop playsinline></video><canvas></canvas></div>';
  const [image, video, canvas] = layer.firstElementChild.children;
  video.muted = true;
  const context = canvas.getContext('2d', { alpha: false });
  env.append(layer);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let selected;
  let clipUrl;
  let clipRequest;
  let clipBlob;
  let clipFailed = false;
  let motionSheet;
  let frame = 0;
  let lastBlurDraw = 0;
  let suspended = false;
  const isAndroid = document.documentElement.hasAttribute('data-glow-android');
  if (release) {
    try {
      const grainCanvas = document.createElement('canvas');
      grainCanvas.width = 256;
      grainCanvas.height = 256;
      const gctx = grainCanvas.getContext('2d');
      if (gctx) {
        const imgData = gctx.createImageData(256, 256);
        const d = imgData.data;
        let a = 0x6d2b79f5, b = 0x9e3779b9, c = 0x243f6a88, e = 0xb7e15162;
        const next = () => {
          a |= 0; b |= 0; c |= 0; e |= 0;
          const t = (((a + b) | 0) + e) | 0;
          e = (e + 1) | 0;
          a = b ^ (b >>> 9);
          b = (c + (c << 3)) | 0;
          c = (c << 21) | (c >>> 11);
          c = (c + t) | 0;
          return (t >>> 0) / 4294967296;
        };
        for (let i = 0; i < d.length; i += 4) {
          const g = (next() + next() + next()) / 3 - 0.5;
          if (g > 0) {
            d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
            d[i + 3] = Math.min(10, Math.round(g * 26));
          } else {
            d[i + 3] = 0;
          }
        }
        gctx.putImageData(imgData, 0, 0);
        // Coloured glass carries a visible two-tone grain, plain cards keep the faint one.
        const film = document.createElement('canvas');
        film.width = film.height = 192;
        const filmContext = film.getContext('2d'), filmData = filmContext.createImageData(192, 192);
        for (let i = 0; i < filmData.data.length; i += 4) {
          const g = (next() + next()) / 2 - .5;
          filmData.data.fill(g > 0 ? 255 : 0, i, i + 3);
          filmData.data[i + 3] = Math.round(Math.abs(g) * 78);
        }
        filmContext.putImageData(filmData, 0, 0);
        film.toBlob?.(blob => blob && phone.style.setProperty('--lg-grain', `url("${URL.createObjectURL(blob)}")`), 'image/png');
        const applyGrainUrl = url => {
          phone.style.setProperty('--glow-grain-tile', `url("${url}")`);
          phone.dataset.glowGrainPng = 'true';
        };
        if (typeof grainCanvas.toBlob === 'function') {
          grainCanvas.toBlob(blob => {
            if (!blob) return;
            applyGrainUrl(URL.createObjectURL(blob));
          }, 'image/png');
        } else {
          const pngUrl = grainCanvas.toDataURL('image/png');
          if (pngUrl.startsWith('data:image/png;base64,')) applyGrainUrl(pngUrl);
        }
      }
    } catch {}
  }
  const hasVideoCallback = typeof video.requestVideoFrameCallback === 'function';
  const motionAllowed = () => !document.hidden && !suspended && !phone.classList.contains('calm')
    && !phone.classList.contains('kbon') && !phone.classList.contains('assisting')
    && document.documentElement.dataset.motion !== 'off';
  const videoCanvasWidth = isAndroid ? 128 : 280;

  function displayFrame(next) {
    if (layer.dataset.frame !== next) layer.dataset.frame = next;
  }

  function paintBackground() {
    const fromVideo = clipUrl && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA;
    const source = fromVideo ? video : image;
    const width = fromVideo ? video.videoWidth : image.naturalWidth;
    const height = fromVideo ? video.videoHeight : image.naturalHeight;
    if (!blur || !width || !context) {
      displayFrame(fromVideo ? 'video' : 'image');
      return;
    }
    const widthLimit = fromVideo ? videoCanvasWidth : 280;
    const quality = 'filter' in context ? Math.min(1, widthLimit / width) : 1 / (1 + blur * .055);
    const drawWidth = Math.max(1, Math.round(width * quality));
    const drawHeight = Math.max(1, Math.round(height * quality));
    if (canvas.width !== drawWidth || canvas.height !== drawHeight) {
      canvas.width = drawWidth;
      canvas.height = drawHeight;
    }
    // Keep the original image geometry, including at the highest blur setting.
    context.filter = 'none';
    context.fillStyle = '#090910';
    context.fillRect(0, 0, drawWidth, drawHeight);
    context.filter = `blur(${(blur * .0006 * drawWidth).toFixed(2)}px)`;
    context.drawImage(source, 0, 0, drawWidth, drawHeight);
    displayFrame('blur');
  }

  function followVideo() {
    const shouldDraw = blur > 0 && !video.paused && motionAllowed();
    if (!shouldDraw && frame) {
      if (hasVideoCallback) video.cancelVideoFrameCallback(frame);
      else cancelAnimationFrame(frame);
      frame = 0;
    }
    if (shouldDraw && !frame) {
      const draw = now => {
        frame = 0;
        const ts = typeof now === 'number' ? now : performance.now();
        if (!isAndroid || ts - lastBlurDraw >= 80) {
          lastBlurDraw = ts;
          paintBackground();
        }
        followVideo();
      };
      frame = hasVideoCallback ? video.requestVideoFrameCallback(draw) : requestAnimationFrame(draw);
    }
  }

  function syncBackgroundMotion() {
    const playing = motionAllowed();
    layer.toggleAttribute('data-paused', !playing);
    if (!playing || !clipUrl) {
      video.pause();
    } else if (!video.getAttribute('src') && !clipRequest && !clipFailed) {
      if (clipUrl.protocol === 'file:') {
        video.src = clipUrl.href;
        video.play().catch(() => {});
      } else {
        // Fetch only the selected clip, as a complete cacheable response.
        const controller = new AbortController();
        clipRequest = controller;
        fetch(clipUrl, { signal: controller.signal }).then(response => {
          if (!response.ok) throw Error('Background clip unavailable');
          return response.blob();
        }).then(blob => {
          if (clipRequest !== controller) return;
          clipRequest = undefined;
          clipBlob = URL.createObjectURL(blob);
          video.src = clipBlob;
          if (motionAllowed()) video.play().catch(() => {});
        }).catch(() => {
          if (clipRequest !== controller) return;
          clipRequest = undefined;
          clipFailed = true;
        });
      }
    } else if (video.getAttribute('src') && video.paused) {
      video.play().catch(() => {});
    }
    followVideo();
  }

  function applyBlur(value) {
    blur = blurValue(value);
    env.toggleAttribute('data-background-soft', blur > 0);
    env.style.setProperty('--background-radius', `${blur * .24}px`);
    env.style.setProperty('--background-softness', String(blur / 100));
    if (!layer.hidden) paintBackground();
    followVideo();
  }

  function applySpeed(value) {
    speed = speedValue(value);
    const rate = speed / 100;
    env.glowRate = rate;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    for (const animation of env.getAnimations({ subtree: true })) {
      if (animation instanceof CSSAnimation && animation.playbackRate !== rate) animation.updatePlaybackRate(rate);
    }
  }

  function setBackground() {
    const id = env.dataset.bg;
    if (selected === id) return;
    selected = id;
    const option = backgrounds.get(id);
    env.toggleAttribute('data-optical-background', !!option);
    phone.querySelector(':scope > main.screens')?.toggleAttribute('data-glow-caustic', id === 'caustic');
    layer.hidden = !option;
    phone.toggleAttribute('data-bright-background', !!option?.bright);
    layer.style.setProperty('--background-top', `${(option?.top ?? .5) * 100}%`);
    if (clipRequest) clipRequest.abort();
    clipRequest = undefined;
    clipUrl = undefined;
    clipFailed = false;
    video.pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    if (clipBlob) URL.revokeObjectURL(clipBlob);
    clipBlob = undefined;
    displayFrame('image');
    if (option) {
      layer.toggleAttribute('data-drift', !option.clip);
      image.src = new URL(`${id}.${option.still ?? (option.clip ? 'png' : 'webp')}`, mediaRoot);
      if (option.clip) {
        clipUrl = new URL(`${id}.mp4`, mediaRoot);
      } else {
        if (!motionSheet) {
          motionSheet = document.createElement('link');
          motionSheet.rel = 'stylesheet';
          motionSheet.href = new URL('motion.css', mediaRoot);
          document.head.append(motionSheet);
        }
        layer.style.setProperty('--background-margin', `${option.margin}%`);
        layer.style.setProperty('--background-phase', `${option.phase}s`);
        layer.style.setProperty('--background-drift', `glow-${id}-drift`);
      }
    } else image.removeAttribute('src');
    document.querySelectorAll('[data-glow-background-choice]').forEach(field => {
      if (field.getAttribute('value') !== id) field.setAttribute('value', id);
    });
    syncBackgroundMotion();
  }

  const renderAppearance = STP.look.h;
  STP.look.h = () => {
    const template = document.createElement('template');
    template.innerHTML = renderAppearance();
    const control = template.content.querySelector('[data-sseg="bg"]');
    const select = document.createElement('flow-select');
    select.className = 'glow-background-choice';
    select.dataset.glowBackgroundChoice = '';
    select.setAttribute('aria-label', 'Фон');
    select.setAttribute('value', env.dataset.bg);
    for (const button of group.querySelectorAll('button[data-v]')) {
      const id = button.dataset.v;
      const option = new Option(button.textContent, id);
      option.dataset.thumbnail = cssBackgrounds.get(id)?.thumb ?? new URL(`${id}-thumb.webp`, mediaRoot).href;
      select.append(option);
    }
    const row = control.closest('.syrow');
    control.replaceWith(select);
    row.insertAdjacentHTML('afterend', `<label class="syrow in glow-background-strength">
      <span>Размытие фона</span><output aria-hidden="true">${blur}%</output>
      <input data-glow-background-blur type="range" min="0" max="100" value="${blur}" aria-label="Размытие фона" aria-valuetext="${blur}%">
    </label><label class="syrow in glow-background-strength">
      <span>Скорость фона</span><output aria-hidden="true">${speed}%</output>
      <input data-glow-background-speed type="range" min="50" max="150" step="5" value="${speed}" aria-label="Скорость фона" aria-valuetext="${speed}%">
    </label>`);
    return template.innerHTML;
  };
  document.addEventListener('input', event => {
    const field = event.target;
    if (field.matches('[data-glow-background-blur]')) applyBlur(field.value);
    else if (field.matches('[data-glow-background-speed]')) applySpeed(field.value);
    else return;
    const label = `${field.value}%`;
    field.setAttribute('aria-valuetext', label);
    field.previousElementSibling.value = label;
  });
  document.addEventListener('change', event => {
    const field = event.target;
    if (field.matches('[data-glow-background-choice]')) {
      [...group.querySelectorAll('button')].find(button => button.dataset.v === field.value)?.click();
    } else if (field.matches('[data-glow-background-blur]')) {
      applyBlur(field.value);
      try { localStorage.setItem(blurKey, String(blur)); } catch {}
    } else if (field.matches('[data-glow-background-speed]')) {
      applySpeed(field.value);
      try { localStorage.setItem(speedKey, String(speed)); } catch {}
    }
  });
  image.addEventListener('load', paintBackground);
  video.addEventListener('loadeddata', paintBackground);
  video.addEventListener('playing', followVideo);
  env.addEventListener('animationstart', () => { if (speed !== 100) applySpeed(speed); });
  new MutationObserver(setBackground).observe(env, { attributes: true, attributeFilter: ['data-bg'] });
  const motionObserver = new MutationObserver(syncBackgroundMotion);
  motionObserver.observe(phone, { attributes: true, attributeFilter: ['class'] });
  motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
  reducedMotion.addEventListener('change', syncBackgroundMotion);
  document.addEventListener('visibilitychange', syncBackgroundMotion);
  window.addEventListener('online', () => { clipFailed = false; syncBackgroundMotion(); });
  window.addEventListener('flow:suspend', () => { suspended = true; syncBackgroundMotion(); });
  window.addEventListener('flow:resume', () => { suspended = false; syncBackgroundMotion(); });
  applyBlur(blur);
  applySpeed(speed);
  setBackground();

  // The existing Glow view uses the same device preference keys in glow-shell.js.
  const preferences = [
    ['pal', 'flow-glow-palette-v1'],
    ['bg', 'flow-glow-background-v1'],
    ['crt', 'flow-glow-crt-v1'],
    ['mb', 'flow-glow-motion-blur-v1'],
    ['glass', 'flow-glow-glass-v1'],
    ['rim', 'flow-glow-glass-rim-v1'],
    ['motion', 'flow-glow-motion-v1'],
    ['snd', 'flow-glow-sound-v1'],
  ];

  for (const [id, key] of preferences) {
    const group = document.getElementById(id);
    if (!group) continue;

    const buttons = Array.from(group.querySelectorAll('button[data-v]'));
    const applyMotion = button => {
      if (id === 'motion') {
        // An explicit Flow setting takes precedence over the system fallback.
        document.documentElement.dataset.motion = button.dataset.v === 'calm' ? 'off' : 'on';
      }
    };
    try {
      const stored = localStorage.getItem(key);
      const selected = buttons.find(button => button.dataset.v === stored);
      if (selected) {
        selected.click();
        applyMotion(selected);
      }
    } catch {
      // The prototype's controls also work when device storage is unavailable.
    }

    group.addEventListener('click', event => {
      const button = event.target.closest('button[data-v]');
      if (!buttons.includes(button)) return;
      applyMotion(button);
      try {
        localStorage.setItem(key, button.dataset.v);
      } catch {
        // Keep the selection active for this page.
      }
    });
  }
})();
