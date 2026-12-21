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
      position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center;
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
      left: -11px; transform: translateX(var(--x)); transition: transform .55s var(--ease), opacity .3s;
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
    }
    html[data-flow-web] #phone {
      --flow-top: max(env(safe-area-inset-top, 0px), var(--flow-inset-top, 0px), var(--flow-min-top, 0px));
      --flow-bottom: max(env(safe-area-inset-bottom, 0px), var(--flow-inset-bottom, 0px));
      --flow-left: max(env(safe-area-inset-left, 0px), var(--flow-inset-left, 0px));
      --flow-right: max(env(safe-area-inset-right, 0px), var(--flow-inset-right, 0px));
      --flow-row: 8px;
      margin: var(--flow-top) var(--flow-right) var(--flow-bottom) var(--flow-left);
      height: calc(100dvh - var(--flow-top) - var(--flow-bottom));
      width: calc(100% - var(--flow-left) - var(--flow-right));
    }
    html[data-flow-web][data-flow-fullscreen] #phone { --flow-min-top: 48px; }
    html[data-flow-web] #phone > #env { position: fixed; }
    html[data-flow-web] #phone:has(> #isl:not([data-st="idle"])) { --flow-row: 50px; }
    html[data-flow-web] #phone > #isl[data-st="idle"]:not(.open) { pointer-events: none; visibility: hidden; }
    html[data-flow-web] #phone > #isl:not(.open) { top: 8px; }
    html[data-flow-web] #phone:not(.land) > main.screens { top: var(--flow-row); }
    html[data-flow-web] #phone:not(.land) > #head { top: calc(var(--flow-row) + 2px); }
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
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.15),
        inset 0 0 0 1px rgba(255,255,255,.06),
        0 18px 44px rgba(0,0,0,.28);
    }
    html[data-glow-android][data-glow-release] #phone :is(.cal, .near, .list:not(.agc .list), .mlst, .alst, .ingc, .rsteps, .card) {
      background:
        radial-gradient(96% 62% at 14% 0%, rgba(255, 255, 255, .13) 0%, rgba(255, 255, 255, .035) 46%, transparent 76%),
        linear-gradient(168deg, rgba(255, 255, 255, .06) 0%, rgba(12, 15, 24, .44) 48%, rgba(8, 10, 18, .56) 100%);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .28),
        inset 0 -1px 0 rgba(255, 255, 255, .06),
        inset 0 0 0 1px rgba(255, 255, 255, .10),
        0 10px 20px rgba(0, 0, 0, .36);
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
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.15),
        inset 0 0 0 1px rgba(255,255,255,.06),
        0 18px 44px rgba(0,0,0,.28);
    }
    html[data-glow-android][data-glow-release] #phone .agc {
      background:
        var(--glow-grain-tile, none) repeat,
        radial-gradient(96% 62% at 14% 0%, rgba(255, 255, 255, .13) 0%, rgba(255, 255, 255, .035) 46%, transparent 76%),
        linear-gradient(168deg, rgba(255, 255, 255, .06) 0%, rgba(12, 15, 24, .44) 48%, rgba(8, 10, 18, .56) 100%);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .28),
        inset 0 -1px 0 rgba(255, 255, 255, .06),
        inset 0 0 0 1px rgba(255, 255, 255, .10),
        0 10px 20px rgba(0, 0, 0, .36);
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
    html[data-glow-release] #phone #prac .pr:not(.on) .plate {
      background: rgba(16, 17, 24, .88);
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.10),
        inset 0 0 0 1px rgba(255,255,255,.05);
    }
    html[data-glow-release] #phone #prac .pr.on .plate {
      background:
        radial-gradient(92% 68% at 16% 2%, color-mix(in srgb, var(--a4) 72%, #ffe6c8) 0%, color-mix(in srgb, var(--a3) 38%, transparent) 44%, transparent 74%),
        radial-gradient(88% 66% at 88% 12%, color-mix(in srgb, var(--a2) 66%, #e69eb3) 0%, transparent 66%),
        radial-gradient(125% 74% at 48% 54%, color-mix(in srgb, var(--a1) 62%, #1f4888) 0%, #0d1c3d 56%, transparent 86%),
        linear-gradient(180deg, #1b2238 0%, #0a1020 62%, #05060c 100%);
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.32),
        0 14px 36px rgba(0,0,0,.38);
    }
    html[data-glow-release] #phone #prac .pr.on .fill { display: none; }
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
      box-shadow: inset 0 1px 0 rgba(255,255,255,.16);
    }
    html[data-glow-release] #phone :is(.search, .seg, .seg .lamp, .seg button, .chip, .pill, .btn, .btn.sm, .toast, .kseg, .kseg button) {
      border-radius: 999px;
    }
    html[data-glow-release] #phone .search {
      background: rgba(14, 15, 22, .42);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.13), inset 0 0 0 1px rgba(255,255,255,.06);
    }
    html[data-glow-android][data-glow-release] #phone .search {
      background: linear-gradient(170deg, rgba(255, 255, 255, .09), rgba(14, 17, 26, .48) 55%, rgba(10, 12, 20, .58));
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, .22), inset 0 0 0 1px rgba(255, 255, 255, .09);
    }
    html[data-glow-release] #phone .btn.main {
      background: linear-gradient(150deg, color-mix(in srgb, var(--a4) 90%, #fff), var(--a3) 54%, var(--a2));
      box-shadow: inset 0 1px 0 rgba(255,255,255,.72), 0 8px 22px color-mix(in srgb, var(--a3) 30%, transparent);
    }
    html[data-glow-release] #phone .btn.glass {
      background: rgba(255,255,255,.08);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.16);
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
      box-shadow: inset 0 1px 0 rgba(255,255,255,.18);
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
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .50),
        inset 0 0 0 1px rgba(255, 255, 255, .20),
        0 8px 20px rgba(0, 0, 0, .26);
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
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.16),
        inset 0 0 0 1px rgba(255,255,255,.07),
        0 16px 40px rgba(0,0,0,.38);
    }
    html[data-glow-android][data-glow-release] #phone .dock,
    html[data-glow-android][data-glow-release] #phone #ntool {
      background: linear-gradient(172deg, rgba(255, 255, 255, .13) 0%, rgba(13, 16, 25, .82) 38%, rgba(8, 10, 17, .90) 100%);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .28),
        inset 0 -1px 0 rgba(255, 255, 255, .06),
        inset 0 0 0 1px rgba(255, 255, 255, .11),
        0 10px 22px rgba(0, 0, 0, .46);
    }
    html[data-glow-android][data-glow-release] #phone .glass.addsheet {
      background: linear-gradient(170deg, rgba(255, 255, 255, .09), rgba(14, 16, 24, .82) 38%, rgba(10, 12, 19, .88) 100%);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .24),
        inset 0 0 0 1px rgba(255, 255, 255, .09),
        0 12px 24px rgba(0, 0, 0, .48);
    }
    html[data-glow-release] #phone .tab {
      height: 62px;
      z-index: 1;
      color: rgba(244,241,236,.44);
    }
    html[data-glow-release] #phone .tab.on { color: #fff; }
    html[data-glow-release] #phone .tab.on svg {
      transform: translateY(-2px);
      filter: none;
    }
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
      transform: translateX(var(--x));
      transition: transform .5s var(--ease), opacity .25s;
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
      box-shadow:
        inset 0 1px 0 rgba(255,255,255,.16),
        inset 0 0 0 1px rgba(255,255,255,.06),
        0 14px 34px rgba(0,0,0,.26);
    }
    html[data-glow-android][data-glow-release] #phone .cat {
      background:
        radial-gradient(96% 64% at 18% 0%, rgba(255, 255, 255, .14) 0%, rgba(255, 255, 255, .04) 46%, transparent 76%),
        linear-gradient(168deg, rgba(255, 255, 255, .06) 0%, rgba(13, 16, 26, .46) 52%, rgba(9, 11, 19, .60) 100%);
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .24),
        inset 0 0 0 1px rgba(255, 255, 255, .09),
        0 14px 34px rgba(0, 0, 0, .30);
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
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .16),
        inset 0 0 0 1px rgba(255, 255, 255, .07),
        0 16px 40px rgba(0, 0, 0, .38);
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
    html[data-glow-release] #phone > :is(#sheet, #addSheet, #sySheet, #fnSheet, #imenu, #asx, #fsheet):not(.on) *,
    html[data-glow-release] #phone:not(.noting) #ntool,
    html[data-glow-release] #phone:not(.noting) #ntool *,
    html[data-glow-release] #phone:not(.listing) #lbar,
    html[data-glow-release] #phone:not(.egchatting) #egBar,
    html[data-glow-release] #phone:not(.egchatting) #egBar *,
    html[data-glow-release] #phone:not(.marnewing) #mnbar,
    html[data-glow-release] #phone:not(.recipeing) #rcbar,
    html[data-glow-release] #phone:not(.kbon) #kbd,
    html[data-glow-release] #phone .head:not(.sub) #hAct {
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    html[data-glow-release] #phone:not(.egchatting) #egBar,
    html[data-glow-release] #phone:not(.egchatting) #egBar *,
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
  `;
  document.head.append(appearance);

  const backgrounds = new Map([
    ['prism', { name: 'Призма', phase: -1.8, margin: 22 }],
    ['fluted', { name: 'Рифлёное стекло', phase: -3.8, margin: 16 }],
    ['amber', { name: 'Янтарные дуги', phase: -2.3, margin: 17 }],
    ['upward', { name: 'Дуги вверх', clip: true }],
    ['sliding', { name: 'Боковое стекло', clip: true }],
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
      image.src = new URL(`${id}.${option.clip ? 'png' : 'webp'}`, mediaRoot);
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
