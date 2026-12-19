export const STAR_SHORTCUTS_KEY = 'flow.starShortcuts.v1';
export const DEFAULT_STAR_SHORTCUTS = ['new-note', 'cards', 'movies'];
export const STAR_SLOT_LABELS = ['Слева', 'По центру', 'Справа'];

export const STAR_SHORTCUT_CATALOG = [
  { id: 'new-note', label: 'Заметка', title: 'Новая заметка', icon: 'note', action: 'new-note' },
  { id: 'cards', label: 'Карты', title: 'Карты', icon: 'card', cat: 'cards' },
  { id: 'movies', label: 'Фильмы', title: 'Фильмы', icon: 'film', cat: 'movies' },
  { id: 'notes', label: 'Заметки', title: 'Все заметки', icon: 'file', cat: 'notes' },
  { id: 'new-task', label: 'Дело', title: 'Новое дело', icon: 'plus', action: 'new-task' },
  { id: 'new-expense', label: 'Расход', title: 'Новый расход', icon: 'wallet', action: 'new-expense' },
  { id: 'tasks', label: 'Дела', title: 'Все дела', icon: 'list', screen: 'tasks' },
  { id: 'finance', label: 'Финансы', title: 'Финансы', icon: 'wallet', screen: 'finance' },
  { id: 'lists', label: 'Списки', title: 'Списки', icon: 'check2', cat: 'lists' },
  { id: 'recipes', label: 'Рецепты', title: 'Рецепты', icon: 'bowl', cat: 'recipes' },
  { id: 'products', label: 'Товары', title: 'Товары', icon: 'cart', cat: 'products' },
  { id: 'addresses', label: 'Адреса', title: 'Адреса', icon: 'pin', cat: 'addresses' },
  { id: 'tickets', label: 'Билеты', title: 'Билеты', icon: 'ticket', cat: 'tickets' },
  { id: 'links', label: 'Материалы', title: 'Материалы', icon: 'folder', cat: 'links' },
  { id: 'sport', label: 'Спорт', title: 'Спорт', icon: 'dumbbell', screen: 'sport' },
  { id: 'english', label: 'Английский', title: 'Английский', icon: 'book', screen: 'english' },
  { id: 'piano', label: 'Пианино', title: 'Пианино', icon: 'piano', screen: 'piano' },
  { id: 'render', label: 'Рендер', title: 'Рендер', icon: 'film', screen: 'render' },
  { id: 'docs', label: 'Документы', title: 'Документы', icon: 'file', screen: 'docs' },
  { id: 'vault', label: 'Пароли', title: 'Пароли', icon: 'key', screen: 'vault' },
];

const catalogMap = new Map(STAR_SHORTCUT_CATALOG.map(entry => [entry.id, entry]));

export function shortcutById(id) {
  return catalogMap.get(id) || catalogMap.get(DEFAULT_STAR_SHORTCUTS[0]);
}

const readIcons = () => typeof ic !== 'undefined' ? ic : globalThis.ic;
const readEsc = value => (typeof esc2 === 'function' ? esc2 : globalThis.esc2 || (v => String(v)))(value);
const readAS = () => typeof AS !== 'undefined' ? AS : globalThis.AS;
const readISL = () => typeof ISL !== 'undefined' ? ISL : globalThis.ISL;
const readS = () => typeof S !== 'undefined' ? S : globalThis.S;
const readPhone = () => typeof phone !== 'undefined' ? phone : (globalThis.phone || globalThis.document?.getElementById?.('phone'));
const callGlobal = (fnName, direct, ...args) => {
  const fn = direct ?? globalThis[fnName];
  return typeof fn === 'function' ? fn(...args) : undefined;
};

export function shortcutIcon(id) {
  const entry = shortcutById(id);
  return readIcons()?.[entry.icon] || '';
}

export function normalizeStarShortcuts(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return DEFAULT_STAR_SHORTCUTS.map((fallback, index) => {
    const candidate = typeof list[index] === 'string' ? list[index] : '';
    return catalogMap.has(candidate) ? candidate : fallback;
  });
}

export function loadStarShortcuts(storage = globalThis.localStorage) {
  try {
    const saved = storage?.getItem?.(STAR_SHORTCUTS_KEY);
    if (!saved) return [...DEFAULT_STAR_SHORTCUTS];
    return normalizeStarShortcuts(JSON.parse(saved));
  } catch {
    return [...DEFAULT_STAR_SHORTCUTS];
  }
}

export function saveStarShortcuts(ids, storage = globalThis.localStorage) {
  const normalized = normalizeStarShortcuts(ids);
  try {
    storage?.setItem?.(STAR_SHORTCUTS_KEY, JSON.stringify(normalized));
  } catch {}
  try {
    globalThis.window?.dispatchEvent?.(new CustomEvent('flow:starshortcuts', { detail: normalized }));
  } catch {}
  return normalized;
}

export function pickStarFanSlot({ clientX, clientY, originY, tileRects }) {
  if (!Array.isArray(tileRects) || !tileRects.length) return -1;
  if (clientY - originY > -46) return -1;

  const pad = 16;
  for (let i = 0; i < tileRects.length; i++) {
    const r = tileRects[i];
    if (!r) continue;
    if (clientX >= r.left - pad && clientX <= r.right + pad && clientY >= r.top - pad && clientY <= r.bottom + pad) {
      return i;
    }
  }

  let best = -1;
  let bestDist = 68;
  for (let i = 0; i < tileRects.length; i++) {
    const r = tileRects[i];
    if (!r) continue;
    const cx = (r.left + r.right) / 2;
    const cy = (r.top + r.bottom) / 2;
    const dist = Math.hypot(clientX - cx, clientY - cy);
    if (dist <= bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

export function runStarShortcut(id, { openNote, navigationReady = () => true } = {}) {
  if (!navigationReady()) return false;
  const entry = catalogMap.get(id);
  if (!entry) return false;

  const isl = readISL();
  if (isl?.open) {
    callGlobal('islClose', typeof islClose === 'function' ? islClose : undefined);
  }
  const phoneEl = readPhone();
  if (phoneEl?.classList?.contains('homing')) {
    callGlobal('homeSet', typeof homeSet === 'function' ? homeSet : undefined, false);
  }

  const currentId = () => callGlobal('curId', typeof curId === 'function' ? curId : undefined);
  const navigate = target => callGlobal('go', typeof go === 'function' ? go : undefined, target);

  if (entry.action === 'new-note') {
    openNote?.();
    return true;
  }
  if (entry.action === 'new-task') {
    const triggerAdd = () => callGlobal('openAdd', typeof openAdd === 'function' ? openAdd : undefined);
    if (currentId() === 'plan') triggerAdd();
    else {
      navigate('plan');
      setTimeout(triggerAdd, 320);
    }
    return true;
  }
  if (entry.action === 'new-expense') {
    const triggerFn = () => callGlobal('openFn', typeof openFn === 'function' ? openFn : undefined);
    if (currentId() === 'finance') triggerFn();
    else {
      navigate('finance');
      setTimeout(triggerFn, 320);
    }
    return true;
  }
  if (entry.cat) {
    const state = readS();
    if (state) state.cat = entry.cat;
    if (currentId() === 'savedCat') {
      const screen = callGlobal('paint', typeof paint === 'function' ? paint : undefined, 'savedCat');
      if (screen) screen.scrollTop = 0;
      callGlobal('setHead', typeof setHead === 'function' ? setHead : undefined, 'savedCat', 0);
    } else {
      navigate('savedCat');
    }
    return true;
  }
  if (entry.screen) {
    navigate(entry.screen);
    return true;
  }
  return false;
}

const FAN_OFFSETS = [
  [-90, -116],
  [0, -148],
  [90, -116],
];

const FAN_STYLE_ID = 'flow-star-fan-style';

function injectFanStyle() {
  if (document.getElementById(FAN_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FAN_STYLE_ID;
  style.textContent = `
    #star {
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    #starFan {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 0;
      height: 0;
      z-index: 48;
      pointer-events: none;
    }
    #starFan .sf-tile {
      position: absolute;
      left: -34px;
      top: -34px;
      width: 68px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      opacity: 0;
      transform: translate3d(0, 0, 0) scale(.35);
      transition:
        transform .28s cubic-bezier(.22, 1.24, .36, 1) var(--sf-delay, 0ms),
        opacity .18s ease var(--sf-delay, 0ms);
      will-change: transform, opacity;
      pointer-events: none;
    }
    #starFan.on .sf-tile {
      opacity: 1;
      transform: translate3d(var(--sf-x, 0px), var(--sf-y, 0px), 0) scale(1);
    }
    #starFan.on .sf-tile.on {
      transform: translate3d(var(--sf-x, 0px), calc(var(--sf-y, 0px) - 8px), 0) scale(1.16);
      transition:
        transform .18s cubic-bezier(.22, 1.28, .36, 1),
        opacity .14s ease;
    }
    #starFan .sf-box {
      width: 68px;
      height: 68px;
      border-radius: 22px;
      display: grid;
      place-items: center;
      color: var(--a4);
      background: linear-gradient(155deg, rgba(46, 38, 54, .95), rgba(16, 13, 22, .98) 68%, rgba(28, 22, 38, .96));
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .18),
        inset 0 0 0 1px rgba(255, 255, 255, .12),
        0 10px 28px rgba(0, 0, 0, .52);
      transition: background .16s ease, box-shadow .16s ease, color .16s ease;
    }
    #starFan .sf-tile.on .sf-box {
      color: #fff;
      background: color-mix(in srgb, var(--a2) 48%, rgba(28, 22, 38, .96));
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .32),
        inset 0 0 0 1.5px var(--a4),
        0 0 26px color-mix(in srgb, var(--a3) 58%, transparent),
        0 12px 30px rgba(0, 0, 0, .56);
    }
    #starFan .sf-box svg {
      width: 26px;
      height: 26px;
    }
    #starFan .sf-lbl {
      max-width: 78px;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.15;
      color: rgba(255, 255, 255, .82);
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-shadow: 0 2px 10px rgba(0, 0, 0, .82);
      transition: color .14s ease;
    }
    #starFan .sf-tile.on .sf-lbl {
      color: #fff;
    }
    #phone.star-fan-open :is(.screens, .head) {
      opacity: .42;
      transition: opacity .22s;
    }
    #phone.star-fan-open .dock .tab {
      opacity: .24;
      transition: opacity .2s;
    }
    #phone.star-fan-open .star svg {
      transform: scale(1.12) rotate(45deg);
    }
    @media (prefers-reduced-motion: reduce) {
      #starFan .sf-tile,
      #starFan.on .sf-tile,
      #starFan.on .sf-tile.on {
        transition: opacity .12s ease;
        transition-delay: 0ms;
      }
      #starFan .sf-tile {
        transform: translate3d(var(--sf-x, 0px), var(--sf-y, 0px), 0) scale(1);
      }
    }
  `;
  document.head.appendChild(style);
}

export function connectStarFan({
  star,
  phone,
  openNote,
  navigationReady = () => true,
  canHandoffFromVoice = () => false,
  cancelVoice = () => {},
} = {}) {
  if (!star || !phone) return () => {};
  injectFanStyle();

  let slots = loadStarShortcuts();
  let fan = document.getElementById('starFan');
  if (!fan) {
    fan = document.createElement('div');
    fan.id = 'starFan';
    fan.setAttribute('aria-hidden', 'true');
    phone.appendChild(fan);
  }

  let tiles = [];
  let gesture = null;
  let blockClick = false;
  let tileRects = [];

  function renderTiles() {
    fan.innerHTML = slots.map((id, index) => {
      const entry = shortcutById(id);
      const [ox, oy] = FAN_OFFSETS[index];
      const delay = index * 28;
      return `<div class="sf-tile" data-sf-index="${index}" data-sf-id="${readEsc(entry.id)}" style="--sf-x:${ox}px;--sf-y:${oy}px;--sf-delay:${delay}ms">
        <div class="sf-box">${shortcutIcon(entry.id)}</div>
        <span class="sf-lbl">${readEsc(entry.label)}</span>
      </div>`;
    }).join('');
    tiles = [...fan.querySelectorAll('.sf-tile')];
  }

  renderTiles();

  function positionFan() {
    const pRect = phone.getBoundingClientRect();
    const sRect = star.getBoundingClientRect();
    const cx = sRect.left - pRect.left + sRect.width / 2;
    const cy = sRect.top - pRect.top + sRect.height / 2;
    fan.style.left = `${cx}px`;
    fan.style.top = `${cy}px`;
    return { pRect, sRect, cx, cy };
  }

  function computeTargetRects() {
    const pRect = phone.getBoundingClientRect();
    const left = parseFloat(fan.style.left) || 0;
    const top = parseFloat(fan.style.top) || 0;
    const centerX = pRect.left + left;
    const centerY = pRect.top + top;
    return FAN_OFFSETS.map(([ox, oy]) => ({
      left: centerX + ox - 34,
      right: centerX + ox + 34,
      top: centerY + oy - 34,
      bottom: centerY + oy + 34,
    }));
  }

  function setHovered(index) {
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].classList.toggle('on', i === index);
    }
  }

  function closeFan() {
    phone.classList.remove('star-fan-open');
    fan.classList.remove('on');
    fan.setAttribute('aria-hidden', 'true');
    setHovered(-1);
    tileRects = [];
  }

  function openFan() {
    slots = loadStarShortcuts();
    renderTiles();
    positionFan();
    tileRects = computeTargetRects();
    phone.classList.add('star-fan-open');
    fan.classList.add('on');
    fan.setAttribute('aria-hidden', 'false');
    callGlobal('buzz', typeof buzz === 'function' ? buzz : undefined, 8);
    callGlobal('sfx', typeof sfx === 'function' ? sfx : undefined, 'tick');
  }

  function cancelGesture() {
    if (!gesture) return;
    const wasOpen = gesture.opened;
    gesture = null;
    if (wasOpen) closeFan();
  }

  const onPointerDown = event => {
    if (gesture || event.isPrimary === false || event.button) return;
    if (document.querySelector('.sheet.on')) return;
    if (document.getElementById('asx')?.classList.contains('on')) return;
    if (readISL()?.open) return;
    blockClick = false;
    gesture = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      opened: false,
      hovered: -1,
    };
  };

  const onPointerMove = event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;

    if (!gesture.opened) {
      const as = readAS();
      const assistantOff = !as || as.state === 'off';
      const immediateDragUp = assistantOff && dy <= -20 && Math.abs(dy) >= Math.abs(dx) * 0.75;
      const handoffDragUp = !assistantOff && canHandoffFromVoice() && dy <= -34 && Math.abs(dy) >= Math.abs(dx) * 0.9;
      if (!immediateDragUp && !handoffDragUp) return;

      if (handoffDragUp) cancelVoice();
      gesture.opened = true;
      blockClick = true;
      try { star.setPointerCapture?.(event.pointerId); } catch {}
      openFan();
    }

    event.preventDefault();
    event.stopPropagation();

    const next = pickStarFanSlot({
      clientX: event.clientX,
      clientY: event.clientY,
      originY: gesture.y,
      tileRects,
    });
    if (next !== gesture.hovered) {
      gesture.hovered = next;
      setHovered(next);
      if (next >= 0) {
        callGlobal('buzz', typeof buzz === 'function' ? buzz : undefined, 6);
        callGlobal('sfx', typeof sfx === 'function' ? sfx : undefined, 'tick');
      }
    }
  };

  const onPointerUp = event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const wasOpen = gesture.opened;
    const chosen = gesture.hovered;
    gesture = null;
    if (!wasOpen) return;

    event.preventDefault();
    event.stopPropagation();
    blockClick = true;
    closeFan();
    if (chosen >= 0 && slots[chosen]) {
      callGlobal('buzz', typeof buzz === 'function' ? buzz : undefined, 10);
      callGlobal('sfx', typeof sfx === 'function' ? sfx : undefined, 'tick');
      runStarShortcut(slots[chosen], { openNote, navigationReady });
    }
  };

  const onPointerCancel = event => {
    if (!gesture || (event && event.pointerId !== gesture.id)) return;
    cancelGesture();
  };

  const onClick = event => {
    if (!blockClick || event.detail === 0) return;
    blockClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const onVisibilityChange = () => {
    if (document.hidden) cancelGesture();
  };

  const onKeyDown = event => {
    if (event.key === 'Escape' && gesture?.opened) {
      event.preventDefault();
      event.stopPropagation();
      cancelGesture();
    }
  };

  const onShortcutsChange = event => {
    slots = normalizeStarShortcuts(event.detail);
    renderTiles();
  };

  star.addEventListener('pointerdown', onPointerDown, true);
  star.addEventListener('pointermove', onPointerMove, true);
  star.addEventListener('pointerup', onPointerUp, true);
  star.addEventListener('pointercancel', onPointerCancel, true);
  star.addEventListener('lostpointercapture', onPointerCancel, true);
  star.addEventListener('click', onClick, true);
  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('flow:starshortcuts', onShortcutsChange);

  return () => {
    cancelGesture();
    star.removeEventListener('pointerdown', onPointerDown, true);
    star.removeEventListener('pointermove', onPointerMove, true);
    star.removeEventListener('pointerup', onPointerUp, true);
    star.removeEventListener('pointercancel', onPointerCancel, true);
    star.removeEventListener('lostpointercapture', onPointerCancel, true);
    star.removeEventListener('click', onClick, true);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('flow:starshortcuts', onShortcutsChange);
  };
}
