import { quantityLabel, turnWeight } from './glow-grocery-quantity.mjs';

const wheel = '<div class="gq-wheel" aria-hidden="true"><i></i><i></i><strong></strong><i></i><i></i></div>';
const weightNumber = (value, kilos) => String(kilos ? Math.floor(value / 1000) : value % 1000);

// A swipe before the hold belongs to the scrolling list. After the hold,
// only the floating readout changes until the finger is released.
export function bindQuantityGesture(body, describe, commit, details) {
  const life = new AbortController();
  const options = { signal: life.signal };
  const tileAt = node => node.closest?.('[data-gi],[data-gc]');
  let contact, suppress;
  function finish(save = false) {
    const c = contact;
    if (!c) return;
    contact = null;
    clearTimeout(c.timer);
    c.watch.abort();
    if (!c.hud) return;
    c.hud.remove();
    if (c.pointer != null && c.tile.hasPointerCapture(c.pointer)) c.tile.releasePointerCapture(c.pointer);
    suppress = c.tile;
    if (save && c.item.valid()) {
      if (c.value !== c.item.value) commit(c.item, c.value);
      else if (!c.moved && c.tile.dataset.gi) details(c.tile.dataset.gi);
    }
  }
  function resetWheel(c, y) {
    c.anchorY = y;
    c.anchorValue = c.value;
    if (c.weight) {
      const kg = Math.floor(c.value / 1000);
      c.lower = c.coarse ? -Math.min(kg, 101) : -Infinity;
      c.upper = c.coarse ? Math.max(0, 100 - kg) : Infinity;
      c.hud.dataset.column = c.coarse ? 'kg' : 'g';
      c.rows = c.coarse ? c.kgRows : c.gramRows;
      paintRows(c.coarse ? c.gramRows : c.kgRows, 0, c.calm, i => {
        if (!c.coarse && (i < -Math.min(kg, 101) || i > Math.max(0, 100 - kg))) return '';
        return weightNumber(turnWeight(c.value, !c.coarse, i), !c.coarse);
      });
    } else {
      c.stride = c.coarse ? c.item.coarseStep : 1;
      c.lower = Math.ceil((1 - c.value) / c.stride);
      c.upper = Math.floor((9999999 - c.value) / c.stride);
      c.hud.dataset.mode = c.coarse ? 'coarse' : 'fine';
      c.stepLabel.textContent = 'Шаг ' + quantityLabel(c.stride, c.item.base);
    }
    drawWheel(c, 0);
  }
  function paintRows(rows, position, calm, labelAt) {
    const selected = Math.round(position);
    const phase = calm ? selected : position;
    for (let i = 0; i < rows.length; i++) {
      const index = selected + i - 2;
      const row = rows[i];
      const text = labelAt(index);
      if (row.textContent !== text) row.textContent = text;
      // Sample five faces of one cylinder. The fractional turn follows the finger between detents.
      const angle = Math.max(-90, Math.min(90, (index - phase) * 37));
      const radians = angle * Math.PI / 180;
      row.style.transform = 'translateY(' + (Math.sin(radians) * 43) + 'px) rotateX(' + (-angle) + 'deg) scale(' + (.80 + .20 * Math.cos(radians)) + ')';
      row.style.opacity = Math.pow(Math.max(0, Math.cos(radians)), 3);
    }
  }
  function drawWheel(c, position) {
    const selected = Math.round(position);
    if (c.weight && !c.coarse && selected && c.anchorValue % 100) {
      // After leaving a legacy value between detents, reversing also follows the 100 g grid.
      c.anchorValue = turnWeight(turnWeight(c.anchorValue, false, selected), false, -selected);
    }
    const valueAt = i => c.weight ? turnWeight(c.anchorValue, c.coarse, i) : c.anchorValue + i * c.stride;
    c.value = valueAt(selected);
    paintRows(c.rows, position, c.calm, i => {
      if (i < c.lower || i > c.upper) return '';
      return c.weight ? weightNumber(valueAt(i), c.coarse) : quantityLabel(valueAt(i), c.item.base);
    });
    const spoken = c.weight ? Math.floor(c.value / 1000) + ' кг ' + c.value % 1000 + ' г, ' + (c.coarse ? 'килограммы' : 'граммы')
      : quantityLabel(c.value, c.item.base) + ', ' + c.stepLabel.textContent;
    if (c.status.textContent !== spoken) c.status.textContent = spoken;
  }
  function start(tile, x, y, pointer) {
    finish();
    suppress = null;
    if (!tile) return;
    const frame = tile.closest('#phone') || document.documentElement;
    const bounds = frame.getBoundingClientRect();
    const centerX = bounds.left + bounds.width / 2;
    const c = contact = { tile, x, y, centerX, sign: x <= centerX ? 1 : -1,
      coarse: false, moved: false, pointer, watch: new AbortController() };
    const cancel = () => finish();
    const watch = { signal: c.watch.signal };
    window.addEventListener('blur', cancel, watch);
    window.addEventListener('resize', cancel, watch);
    window.addEventListener('pagehide', cancel, watch);
    document.addEventListener('visibilitychange', cancel, watch);
    window.addEventListener('keydown', e => { if (e.key === 'Escape') cancel(); }, watch);
    c.timer = setTimeout(() => {
      const item = describe(tile);
      if (!item || !tile.isConnected || !item.valid()) return finish();
      const screen = tile.closest('.screen');
      const observer = new MutationObserver(() => { if (!item.valid()) finish(); });
      if (screen) observer.observe(screen, { attributes: true, attributeFilter: ['class'] });
      observer.observe(body, { childList: true, subtree: true });
      c.watch.signal.addEventListener('abort', () => observer.disconnect(), { once: true });
      c.item = item;
      c.value = item.value;
      c.weight = item.base === 'г';
      if (pointer != null && tile.isConnected) tile.setPointerCapture(pointer);
      const hud = c.hud = document.createElement('div');
      hud.className = 'glass grocery-quantity';
      const controls = c.weight
        ? '<div class="gq-weight"><div class="gq-kg"><b>кг</b>' + wheel + '</div><div class="gq-grams"><b>г</b>' + wheel + '</div></div>'
        : wheel + '<div class="gq-gears" aria-hidden="true"><b></b><b></b></div><small></small>';
      hud.innerHTML = '<div class="gq-name"></div>' + controls + '<div class="gq-status" role="status"></div>';
      hud.firstChild.textContent = item.name;
      if (c.weight) {
        c.coarse = x < centerX;
        c.kgRows = hud.querySelector('.gq-kg .gq-wheel').children;
        c.gramRows = hud.querySelector('.gq-grams .gq-wheel').children;
      } else {
        const gears = hud.querySelector('.gq-gears');
        gears.firstElementChild.textContent = quantityLabel(1, item.base);
        gears.lastElementChild.textContent = quantityLabel(item.coarseStep, item.base);
        hud.dataset.side = c.sign > 0 ? 'left' : 'right';
        c.rows = hud.querySelector('.gq-wheel').children;
        c.stepLabel = hud.querySelector('small');
      }
      c.status = hud.querySelector('.gq-status');
      c.calm = reduce || matchMedia('(prefers-reduced-motion: reduce)').matches;
      hud.classList.toggle('gq-calm', c.calm);
      frame.append(hud);
      resetWheel(c, y);
      buzz(9);
      const center = hud.querySelector(c.weight ? '.gq-wheel' : '.gq-gears').getBoundingClientRect();
      const offset = center.top - hud.getBoundingClientRect().top + center.height / 2;
      hud.style.top = 'calc(50% - ' + offset + 'px)';
    }, 400);
  }
  function move(x, y) {
    const c = contact;
    if (!c) return;
    if (!c.hud) {
      if (Math.hypot(x - c.x, y - c.y) > 8) finish();
      return;
    }
    if (!c.item.valid()) return finish();
    const across = (x - c.centerX) * c.sign;
    const coarse = c.weight ? x < c.centerX : across > 0 || (across === 0 && (c.x !== c.centerX || c.coarse));
    if (coarse !== c.coarse) {
      c.coarse = coarse;
      c.moved = true;
      resetWheel(c, y);
      buzz([12, 26, 16]);
      c.nextTick = performance.now() + 65;
      return;
    }
    const raw = (c.anchorY - y) / 16;
    const position = Math.max(c.lower, Math.min(c.upper, raw));
    if (position !== raw) c.anchorY = y + position * 16;
    const previous = c.value;
    drawWheel(c, position);
    if (Math.abs(raw) >= .5) c.moved = true;
    if (previous !== c.value && performance.now() >= (c.nextTick || 0)) {
      buzz(6);
      c.nextTick = performance.now() + 38;
    }
  }
  body.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return finish();
    const t = e.touches[0];
    start(tileAt(e.target), t.clientX, t.clientY, null);
  }, { ...options, passive: true });
  body.addEventListener('touchmove', e => {
    if (!contact || e.touches.length !== 1) return finish();
    if (contact.hud && e.cancelable) e.preventDefault();
    move(e.touches[0].clientX, e.touches[0].clientY);
  }, { ...options, passive: false });
  body.addEventListener('touchend', e => {
    if (contact?.hud && e.cancelable) e.preventDefault();
    finish(true);
  }, { ...options, passive: false });
  body.addEventListener('touchcancel', () => finish(), options);
  body.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' || e.button !== 0) return;
    start(tileAt(e.target), e.clientX, e.clientY, e.pointerId);
    if (!contact) return;
    const watch = { signal: contact.watch.signal };
    window.addEventListener('pointermove', m => { if (m.pointerId === e.pointerId) move(m.clientX, m.clientY); }, watch);
    window.addEventListener('pointerup', m => { if (m.pointerId === e.pointerId) finish(true); }, watch);
    window.addEventListener('pointercancel', m => { if (m.pointerId === e.pointerId) finish(); }, watch);
  }, options);
  body.addEventListener('contextmenu', e => {
    const tile = tileAt(e.target);
    if (!tile) return;
    e.preventDefault();
    if (!contact && tile.dataset.gi) details(tile.dataset.gi);
  }, options);
  body.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const tile = tileAt(e.target);
    const item = tile && describe(tile);
    if (!item?.valid()) return;
    e.preventDefault();
    const direction = e.key === 'ArrowUp' ? 1 : -1;
    if (item.base === 'г') {
      const next = turnWeight(item.value, e.shiftKey, direction);
      if (next !== item.value) commit(item, next);
      return;
    }
    const delta = (e.shiftKey ? item.coarseStep : 1) * direction;
    const next = item.value + delta;
    if (next >= 1 && next <= 9999999) commit(item, next);
  }, options);
  body.addEventListener('click', e => {
    if (e.detail && suppress && tileAt(e.target) === suppress) {
      e.stopImmediatePropagation();
      e.preventDefault();
      suppress = null;
    }
  }, { ...options, capture: true });
  return () => { finish(); life.abort(); };
}
