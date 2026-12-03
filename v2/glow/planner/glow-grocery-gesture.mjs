import { quantityLabel } from './glow-grocery-quantity.mjs';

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
  function draw(c) {
    c.hud.querySelector('strong').textContent = quantityLabel(c.value, c.item.base);
    c.hud.querySelector('small').textContent = 'Шаг ' + quantityLabel(c.item.step * (c.coarse ? 10 : 1), c.item.base)
      + (c.coarse ? ' · ×10' : c.sign > 0 ? ' · → ×10' : ' · ← ×10');
  }
  function start(tile, x, y, pointer) {
    finish();
    suppress = null;
    if (!tile) return;
    const frame = tile.closest('#phone') || document.documentElement;
    const bounds = frame.getBoundingClientRect();
    const c = contact = { tile, x, y, lastY: y, sign: x < bounds.left + bounds.width / 2 ? 1 : -1,
      coarse: false, moved: false, pointer, watch: new AbortController() };
    const cancel = () => finish();
    const watch = { signal: c.watch.signal };
    window.addEventListener('blur', cancel, watch);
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
      if (pointer != null && tile.isConnected) tile.setPointerCapture(pointer);
      const hud = c.hud = document.createElement('div');
      hud.className = 'glass grocery-quantity';
      hud.setAttribute('role', 'status');
      hud.innerHTML = '<span></span><strong></strong><small></small>';
      hud.firstChild.textContent = item.name;
      frame.append(hud);
      draw(c);
      const rect = hud.getBoundingClientRect();
      // Absolute positioning is in the phone frame, which also hosts the native overlays.
      hud.style.left = Math.max(6, Math.min(bounds.width - rect.width - 6, x - bounds.left - rect.width / 2 + 26 * c.sign)) + 'px';
      let top = y - bounds.top - rect.height - 35;
      if (top < 8) top = y - bounds.top + 30;
      hud.style.top = Math.max(6, Math.min(bounds.height - rect.height - 6, top)) + 'px';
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
    const inward = (x - c.x) * c.sign;
    const coarse = inward >= (c.coarse ? 34 : 46);
    if (coarse !== c.coarse) {
      c.coarse = coarse;
      c.moved = true;
      c.lastY = y;
      draw(c);
      return;
    }
    const steps = Math.trunc((c.lastY - y) / 16);
    if (!steps) return;
    c.moved = true;
    c.lastY -= steps * 16;
    c.value = Math.max(1, Math.min(9999999, c.value + steps * c.item.step * (coarse ? 10 : 1)));
    draw(c);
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
    const delta = item.step * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
    const next = Math.max(1, Math.min(9999999, item.value + delta));
    if (next !== item.value) commit(item, next);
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
