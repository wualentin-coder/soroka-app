// DeviceOrientation uses intrinsic Z-X-Y rotations. Compare the screen's axes
// to the holding pose so turning an upright phone still produces lateral travel.
export function attitude(alpha, beta, gamma) {
  return new DOMMatrix().rotateAxisAngle(0, 0, 1, alpha)
    .rotateAxisAngle(1, 0, 0, beta).rotateAxisAngle(0, 1, 0, gamma);
}

/** Наклон относительно исходной позы в осях экрана, в долях радиана. */
export function lean(neutral, pose, rotation = 0) {
  const relative = neutral.inverse.multiply(pose);
  // A sideways lean also rotates around the screen normal when held upright.
  const sideways = -relative.m31 + neutral.up * relative.m12;
  const vertical = -relative.m32 - neutral.right * relative.m12;
  const radians = rotation * Math.PI / 180;
  return { x: sideways * Math.cos(radians) - vertical * Math.sin(radians), y: sideways * Math.sin(radians) + vertical * Math.cos(radians) };
}

export function connectBackgroundTilt(phone, env, onChange) {
  const sensor = window.DeviceOrientationEvent;
  if (!phone || !env || !window.isSecureContext || !sensor || !navigator.maxTouchPoints) return null;
  const key = 'flow-glow-background-tilt-v1';
  const needsPermission = typeof sensor.requestPermission === 'function';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let preference = null;
  try { preference = localStorage.getItem(key); } catch {}
  let enabled = preference === null ? !needsPermission : preference === 'on';

  let active = false, suspended = false, pageHidden = false;
  // Keep ambient animation and sensor translation on different elements from startup.
  const layer = document.createElement('div');
  layer.className = 'glow-tilt-background';
  const artwork = env.querySelectorAll(':scope > :is(.blob,.bgf,.bge,.bgc)');
  env.prepend(layer);
  if (layer.moveBefore) {
    for (const element of artwork) layer.moveBefore(element, null);
  } else layer.append(...artwork);

  const isAndroid = document.documentElement.hasAttribute('data-glow-android');
  const step = isAndroid ? 0.5 : 0.25;
  const eps = isAndroid ? 0.25 : 0.08;
  let artEl = null;
  const getArt = () => {
    if (!artEl || !artEl.isConnected) artEl = env.querySelector('.glow-background-art');
    return artEl;
  };
  let neutral, angle, frame = 0, lastTime = 0, lastSample = 0;
  let x = 0, y = 0, targetX = 0, targetY = 0;
  let travel = 1;
  const limit = 32;

  function reset() {
    cancelAnimationFrame(frame);
    frame = lastTime = lastSample = x = y = targetX = targetY = 0;
    neutral = null;
    layer.style.removeProperty('transform');
    const art = getArt();
    art?.style.removeProperty('translate');
    art?.style.removeProperty('transform');
  }

  function draw(time) {
    const delta = lastTime ? time - lastTime : 16;
    const follow = 1 - Math.exp(-delta / 85);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    const settled = Math.abs(targetX - x) < eps && Math.abs(targetY - y) < eps;
    if (settled) { x = targetX; y = targetY; }
    if (env.hasAttribute('data-optical-background')) {
      const art = getArt();
      if (art) art.style.transform = `translate3d(${(x * .27).toFixed(2)}px,${(y * .27).toFixed(2)}px,0)`;
    } else {
      layer.style.transform = `translate3d(${(x * travel).toFixed(2)}px,${(y * travel).toFixed(2)}px,0)`;
    }
    lastTime = settled ? 0 : time;
    frame = settled ? 0 : requestAnimationFrame(draw);
  }

  function sample({ alpha, beta, gamma }) {
    if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;
    if (isAndroid) {
      const now = performance.now();
      if (now - lastSample < 32) return;
      lastSample = now;
    }
    const rotation = screen.orientation?.angle ?? window.orientation ?? 0;
    const heading = Number.isFinite(alpha);
    const pose = attitude(heading ? alpha : 0, beta, gamma);
    if (!neutral || rotation !== angle || neutral.heading !== heading) {
      reset();
      neutral = { inverse: pose.inverse(), up: pose.m23, right: pose.m13, heading };
      angle = rotation;
      return;
    }
    const tilt = lean(neutral, pose, rotation);
    const dx = tilt.x * 88, dy = tilt.y * 88;
    const scale = Math.max(1, Math.hypot(dx, dy) / limit);
    const nextX = Math.round(dx / scale / step) * step, nextY = Math.round(dy / scale / step) * step;
    if (nextX === targetX && nextY === targetY) return;
    targetX = nextX; targetY = nextY;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function sync() {
    const next = enabled && !reduced.matches && !phone.classList.contains('calm') &&
      !phone.classList.contains('kbon') &&
      !phone.classList.contains('assisting') && !phone.classList.contains('star-fan-open') &&
      !document.hidden && !pageHidden && !suspended && !document.documentElement.hasAttribute('data-glow-assistant-popup');
    if (next === active) return;
    active = next;
    env.toggleAttribute('data-glow-tilt-active', active);
    if (active) {
      const parsed = parseFloat(getComputedStyle(env).getPropertyValue('--tilt-travel'));
      travel = Number.isFinite(parsed) ? parsed : 1;
      window.addEventListener('deviceorientation', sample);
    }
    else { window.removeEventListener('deviceorientation', sample); reset(); }
  }
  const observer = new MutationObserver(sync);
  observer.observe(phone, { attributes: true, attributeFilter: ['class'] });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-glow-assistant-popup'] });
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { pageHidden = true; sync(); });
  window.addEventListener('pageshow', () => { pageHidden = false; sync(); });
  window.addEventListener('flow:suspend', () => { suspended = true; sync(); });
  window.addEventListener('flow:resume', () => { suspended = false; sync(); });
  sync();
  if (needsPermission && preference === null && navigator.permissions) {
    // Some browsers expose requestPermission even when both sensors are already granted.
    const permissions = ['accelerometer', 'gyroscope'].map(async name => navigator.permissions.query({ name }));
    Promise.all(permissions).then(results => {
      if (preference === null && results.every(result => result.state === 'granted')) {
        enabled = true;
        sync();
        onChange(enabled);
      }
    }).catch(() => {});
  }

  return {
    get enabled() { return enabled; },
    async setEnabled(value) {
      preference = value ? 'on' : 'off';
      if (value && needsPermission) {
        try { value = (await sensor.requestPermission()) === 'granted'; }
        catch { value = false; }
      }
      enabled = value;
      preference = enabled ? 'on' : 'off';
      try { localStorage.setItem(key, preference); } catch {}
      sync();
      onChange(enabled);
      return enabled;
    },
  };
}
