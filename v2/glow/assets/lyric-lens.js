(() => {
  window.bindGlowLyricLens = (reading, { signal, reduced = () => false, canFollow = () => true, respectSystemMotion = true }) => {
    const scroller = reading.querySelector('[data-song-scroll]');
    const lyrics = reading.querySelector('[data-song-lyrics]');
    const lens = reading.querySelector('.eg-song-lens');
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const clipped = new Set();
    const browsingEffects = new Set();
    let rows = [], height = 0, half = 0, active, leaving, frame = 0;
    let browsing = false, followedTop = scroller.scrollTop, direction = 1;

    function setScroll(top) {
      scroller.scrollTop = top;
      followedTop = scroller.scrollTop;
    }

    const allowMotion = () => {
      const data = document.documentElement.dataset;
      return !document.hidden && !reduced() && data.motion !== 'off' && data.reduce !== 'true' &&
        (data.motion === 'on' || !respectSystemMotion || !preference.matches);
    };

    function measure() {
      height = scroller.clientHeight;
      half = lens.offsetHeight / 2;
      const copy = active?.querySelector('.eg-lyric-copy');
      if (copy && height) {
        reading.toggleAttribute('data-lyric-motion', allowMotion());
        const aperture = Math.min(height, Math.max(96, copy.offsetHeight + 44));
        reading.style.setProperty('--lyric-lens-height', aperture + 'px');
      }
      const spacer = row => Math.max(0, (height - (row?.offsetHeight || 0)) / 2 + 10) + 'px';
      scroller.style.setProperty('--eg-lyric-head', spacer(lyrics.firstElementChild));
      scroller.style.setProperty('--eg-lyric-tail', spacer(lyrics.lastElementChild));
      const start = lyrics.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
      const availableWidth = scroller.clientWidth - 24;
      rows = Array.from(lyrics.children).filter(row => row.classList.contains('egl')).map(row => ({
        row, top: start + row.offsetTop, height: row.offsetHeight,
        zoom: browsing ? Math.min(.16, Math.max(0, availableWidth / (row.firstElementChild?.offsetWidth || 1) - 1)) : 0,
      }));
    }

    const centered = row => {
      const bounds = rows.find(entry => entry.row === row);
      return bounds ? bounds.top + bounds.height / 2 - height / 2 : scroller.scrollTop;
    };

    function setOptics(row, warp, size, side) {
      row.style.setProperty('--lyric-warp', warp.toFixed(4));
      row.style.setProperty('--lyric-bend', (warp * side).toFixed(4));
      row.style.setProperty('--lyric-size', size.toFixed(4));
    }

    const smoothStep = value => {
      const t = Math.max(0, Math.min(1, value));
      return t * t * (3 - 2 * t);
    };

    function paintBrowsing(middle) {
      const next = new Set();
      if (browsing && half && allowMotion() && canFollow()) {
        const shoulder = Math.min(42, half * .84);
        for (const { row, top, height, zoom } of rows) {
          const distance = top + height / 2 - middle;
          const warp = 1 - smoothStep(Math.abs(Math.abs(distance) - half) / shoulder);
          const focus = row === active ? 0 : zoom * (1 - smoothStep(Math.abs(distance) / half));
          if (!warp && !focus) continue;
          setOptics(row, warp, 1 + focus, Math.sign(distance));
          row.setAttribute('data-lyric-browsed', '');
          next.add(row);
        }
      }
      for (const row of browsingEffects) if (!next.has(row)) row.removeAttribute('data-lyric-browsed');
      browsingEffects.clear();
      for (const row of next) browsingEffects.add(row);
    }

    function paint() {
      const middle = scroller.scrollTop + height / 2;
      const top = middle - half, end = middle + half;
      const nextClipped = new Set();
      for (const bounds of rows) {
        const row = bounds.row;
        if (browsing || !half || row === active || row === leaving || bounds.top >= end || bounds.top + bounds.height <= top) continue;
        row.style.setProperty('--lyric-cut-start', Math.max(0, top - bounds.top) + 'px');
        row.style.setProperty('--lyric-cut-end', Math.min(bounds.height, end - bounds.top) + 'px');
        row.setAttribute('data-lyric-clipped', '');
        nextClipped.add(row);
      }
      for (const row of clipped) if (!nextClipped.has(row)) row.removeAttribute('data-lyric-clipped');
      clipped.clear();
      for (const row of nextClipped) clipped.add(row);
      paintBrowsing(middle);
      if (active?.hasAttribute('data-lyric-arriving')) {
        const distance = (centered(active) - scroller.scrollTop) * direction;
        const approach = 1 - Math.max(0, Math.min(1, distance / Math.max(64, half * 2)));
        setOptics(active, Math.sin(Math.PI * approach), .83 + .17 * smoothStep(approach), direction);
      }
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      leaving?.removeAttribute('data-lyric-leaving');
      leaving = null;
      active?.removeAttribute('data-lyric-arriving');
    }

    function follow(row, animate = true) {
      if (frame && row === active && animate) return;
      stop();
      const previous = active;
      if (row !== previous) {
        previous?.classList.remove('cur');
        previous?.removeAttribute('aria-current');
        row?.classList.add('cur');
        row?.setAttribute('aria-current', 'true');
        active = row;
      }
      measure();
      if (!active || !canFollow()) { paint(); return; }
      if (row !== previous || animate) browsing = false;
      if (browsing) { paint(); return; }
      const target = centered(active);
      const distance = target - scroller.scrollTop;
      if (!animate || !previous || !allowMotion() || Math.abs(distance) < 1) {
        setScroll(target);
        paint();
        return;
      }
      if (previous !== active) {
        leaving = previous;
        leaving.setAttribute('data-lyric-leaving', '');
      }
      direction = Math.sign(distance);
      active.setAttribute('data-lyric-arriving', '');
      const travel = direction * Math.min(Math.abs(distance), Math.max(150, height * .76));
      const from = target - travel;
      const overshoot = Math.sign(travel) * Math.min(9, Math.abs(travel) * .105);
      const start = performance.now();
      setScroll(from);
      paint();
      const jump = now => {
        if (!reading.isConnected || !canFollow()) { stop(); paint(); return; }
        const t = Math.max(0, Math.min(1, (now - start) / 530));
        const rise = Math.min(1, t / .73);
        const settle = Math.max(0, (t - .73) / .27);
        setScroll(from + (travel + overshoot) * rise * rise * (3 - 2 * rise) -
          overshoot * (1 - Math.cos(settle * Math.PI)) / 2);
        if (t === 1) {
          stop();
          measure();
          setScroll(centered(active));
        } else frame = requestAnimationFrame(jump);
        paint();
      };
      frame = requestAnimationFrame(jump);
    }

    scroller.addEventListener('scroll', () => {
      if (!browsing && Math.abs(scroller.scrollTop - followedTop) > .5) {
        browsing = true;
        stop();
        measure();
      }
      paint();
    }, { signal, passive: true });
    for (const event of ['pointerdown', 'wheel', 'keydown']) {
      scroller.addEventListener(event, () => { stop(); measure(); paint(); }, { signal, passive: true });
    }
    const fit = new ResizeObserver(() => {
      measure();
      if (!browsing && !frame && active && canFollow()) setScroll(centered(active));
      paint();
    });
    fit.observe(scroller);
    fit.observe(lyrics);
    const aperture = new ResizeObserver(([entry]) => { half = entry.contentRect.height / 2; paint(); });
    aperture.observe(lens);
    signal.addEventListener('abort', () => {
      stop();
      browsing = false;
      paintBrowsing(0);
      fit.disconnect();
      aperture.disconnect();
    }, { once: true });
    return follow;
  };
})();
