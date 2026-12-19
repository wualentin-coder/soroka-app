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
    @media (prefers-reduced-motion: reduce) {
      #env :is(.blob, .bgf i, .bge i, .bgc i), #env .bgc::before { animation: none; }
    }
    html[data-glow-release] .phone {
      --glow-grain-tile: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='128' height='128'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.86' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 .17 0 0 0 -.065'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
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
      background-size: 128px 128px, 100% 100%, 100% 100%, 100% 100%;
    }
    html[data-glow-release] .phone[data-glow-grain-png] :is(.screen, #sheet) :is(.tk, .tkt, .plate):not(.glass)::before {
      background-size: 128px 128px;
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

    .phone:has(#env[data-bg="caustic"]) .screen.on :is(.cal, .near, .cat, .search) {
      background: linear-gradient(152deg, rgba(255,255,255,.115), rgba(12,10,19,.11) 58%, rgba(12,10,19,.24));
    }
    .phone:has(#env[data-bg="caustic"]) ${causticScreen} .glass:not(.glass .glass) {
      backdrop-filter: blur(13px) saturate(1.32);
      -webkit-backdrop-filter: blur(13px) saturate(1.32);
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
  const mediaRoot = new URL('./assets/ambient/', document.currentScript.src);
  const backgroundSelectModule = new URL('./planner/practice/flow-ui/flow-select.js', document.currentScript.src);
  void import(backgroundSelectModule.href).catch(() => {});
  const phone = document.getElementById('phone');
  const env = document.getElementById('env');
  const group = document.getElementById('bg');
  for (const [id, option] of backgrounds) {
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
  if (release && isAndroid) {
    try {
      const grainSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='128' height='128' viewBox='0 0 128 128'%3E%3Cfilter id='n' x='0' y='0' width='100%25' height='100%25'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.86' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 .17 0 0 0 -.065'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E";
      const grainImg = new Image();
      grainImg.onload = () => {
        try {
          const grainCanvas = document.createElement('canvas');
          grainCanvas.width = 256;
          grainCanvas.height = 256;
          const gctx = grainCanvas.getContext('2d');
          if (!gctx) return;
          gctx.drawImage(grainImg, 0, 0, 256, 256);
          const data = gctx.getImageData(0, 0, 256, 256).data;
          let maxAlpha = 0;
          for (let i = 3; i < data.length; i += 4) {
            if (data[i] > maxAlpha) maxAlpha = data[i];
          }
          if (maxAlpha < 2 || maxAlpha > 60) return;
          const pngUrl = grainCanvas.toDataURL('image/png');
          if (!pngUrl.startsWith('data:image/png;base64,')) return;
          phone.style.setProperty('--glow-grain-tile', `url("${pngUrl}")`);
          phone.dataset.glowGrainPng = 'true';
        } catch {}
      };
      grainImg.src = grainSvg;
    } catch {}
  }
  const hasVideoCallback = typeof video.requestVideoFrameCallback === 'function';
  const motionAllowed = () => !document.hidden && !suspended && !phone.classList.contains('calm')
    && !phone.classList.contains('kbon') && !phone.classList.contains('assisting')
    && (document.documentElement.dataset.motion === 'on' || !reducedMotion.matches);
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
      option.dataset.thumbnail = new URL(`${id}-thumb.webp`, mediaRoot).href;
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
