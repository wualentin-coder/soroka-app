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
  { id: 'home', label: 'Домой', title: 'Домой', icon: 'home', action: 'home' },
];

const HOME_ICON_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11 12 4.5l8 6.5"/><path d="M6.5 9.5v10h11v-10"/><path d="M10 19.5v-5h4v5"/></svg>';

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
  return readIcons()?.[entry.icon] || (entry.icon === 'home' ? HOME_ICON_SVG : '');
}

export function noteStarSlots(raw) {
  const base = normalizeStarShortcuts(raw);
  const removeId = base.includes('new-note')
    ? 'new-note'
    : base.includes('notes')
      ? 'notes'
      : null;
  if (removeId) {
    const rest = base.filter(id => id !== removeId);
    return [rest[0], 'home', rest[1]];
  }
  const rest = base.filter(id => id !== 'home');
  return [rest[0], 'home', rest[2] || rest[1]];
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
  if (globalThis.document?.getElementById?.('imenu')?.classList?.contains('on')) {
    callGlobal('imenu', typeof imenu === 'function' ? imenu : undefined, false);
  }
  const activeEl = globalThis.document?.activeElement;
  if (activeEl?.closest?.('.screen[data-s="note"]')) {
    activeEl.blur?.();
  }

  const currentId = () => callGlobal('curId', typeof curId === 'function' ? curId : undefined);
  const navigate = target => callGlobal('go', typeof go === 'function' ? go : undefined, target);

  if (entry.action === 'home') {
    const st = typeof ST !== 'undefined' ? ST : globalThis.ST;
    const startScreen = ['plan', 'saved', 'more'].includes(st?.start) ? st.start : 'plan';
    navigate(startScreen);
    return true;
  }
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
  [-92, -120],
  [0, -156],
  [92, -120],
];

const FAN_STYLE_ID = 'flow-star-fan-style';

function injectFanStyle() {
  if (document.getElementById(FAN_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FAN_STYLE_ID;
  style.textContent = `
    #star,
    .nstar {
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
    }
    #starFanScrim {
      position: absolute;
      inset: 0;
      z-index: 25;
      pointer-events: none;
      opacity: 0;
      transition: opacity .22s ease;
    }
    #phone.star-fan-open #starFanScrim {
      opacity: 1;
      background: radial-gradient(88% 58% at 50% 82%, rgba(4, 5, 10, .84) 0%, rgba(4, 5, 10, .60) 56%, rgba(4, 5, 10, .28) 100%);
    }
    html[data-glow-android] #phone.star-fan-open #starFanScrim {
      background: radial-gradient(88% 58% at 50% 82%, rgba(4, 5, 10, .88) 0%, rgba(4, 5, 10, .62) 56%, rgba(4, 5, 10, .28) 100%);
    }
    #phone:not(.star-fan-open) #starFan {
      visibility: hidden;
    }
    #phone:not(.star-fan-open) #starFan :is(.sf-tile, .sf-gem) {
      will-change: auto;
    }
    #phone:not(.star-fan-open) #starFan .sf-box {
      box-shadow: none;
    }
    #starFan {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 0;
      height: 0;
      z-index: 48;
      contain: layout style;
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
      gap: 8px;
      opacity: 0;
      transform: translate3d(0, 0, 0) scale(.35);
      will-change: transform, opacity;
      pointer-events: none;
    }
    #starFan .sf-tile.on {
      z-index: 2;
    }
    #starFan .sf-box {
      position: relative;
      overflow: hidden;
      width: 68px;
      height: 68px;
      border-radius: 26px;
      display: grid;
      place-items: center;
      color: rgba(255, 255, 255, .88);
      background:
        var(--glow-grain-tile, none) repeat,
        linear-gradient(168deg, rgba(36, 40, 58, .78) 0%, rgba(16, 18, 28, .88) 100%);
      background-size: 86px 86px, 100% 100%;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .24),
        inset 0 0 0 1px rgba(255, 255, 255, .10),
        0 10px 24px rgba(0, 0, 0, .40);
      transition: color .2s ease;
    }
    html[data-glow-android] #starFan .sf-box {
      background:
        var(--glow-grain-tile, none) repeat,
        linear-gradient(168deg, rgba(32, 35, 50, .93) 0%, rgba(15, 16, 24, .97) 100%);
      background-size: 86px 86px, 100% 100%;
    }
    #starFan .sf-gem {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      opacity: 0;
      will-change: opacity;
      pointer-events: none;
      background:
        var(--glow-grain-tile, none) repeat,
        radial-gradient(110% 78% at 24% 0%, rgba(255, 255, 255, .34) 0%, rgba(255, 255, 255, .10) 48%, transparent 78%),
        linear-gradient(170deg, rgba(255, 255, 255, .24) 0%, rgba(255, 255, 255, .10) 54%, rgba(255, 255, 255, .04) 100%);
      background-size: 86px 86px, 100% 100%, 100% 100%;
      box-shadow:
        inset 0 1px 0 rgba(255, 255, 255, .58),
        inset 0 0 0 1px rgba(255, 255, 255, .24);
      transition: opacity .24s cubic-bezier(.22, 1, .36, 1);
    }
    #starFan .sf-tile.on .sf-gem {
      opacity: 1;
    }
    :is(html, html[data-glow-android]) #starFan .sf-tile.on .sf-box {
      color: #fff;
    }
    #starFan .sf-box svg {
      position: relative;
      z-index: 1;
      width: 24px;
      height: 24px;
      transition: transform .26s cubic-bezier(.22, 1.24, .36, 1);
    }
    #starFan .sf-tile.on .sf-box svg {
      transform: scale(1.08);
    }
    #starFan .sf-lbl {
      max-width: 84px;
      font-size: 11.5px;
      font-weight: 500;
      letter-spacing: -.01em;
      line-height: 1.15;
      color: rgba(244, 241, 236, .70);
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-shadow: 0 2px 8px rgba(0, 0, 0, .55);
      transition: color .14s ease;
    }
    #starFan .sf-tile.on .sf-lbl {
      color: #fff;
      font-weight: 600;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open :is(.screens, .head) {
      opacity: .12;
      transition: opacity .18s ease;
    }
    html[data-glow-android][data-glow-release] #phone.star-fan-open :is(.screens, .head),
    html[data-glow-android] #phone.star-fan-open :is(.screens, .head) {
      opacity: .10;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .dock .tab {
      opacity: .18;
      transition: opacity .2s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .dock .glow {
      opacity: 0;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .star .rays {
      opacity: .14;
      transition: opacity .22s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .star svg {
      transform: scale(.82) rotate(45deg);
      opacity: .72;
      transition: transform .22s cubic-bezier(.22, 1.24, .36, 1), opacity .2s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open #ntool .ts {
      opacity: .18;
      transition: opacity .2s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .nstar .rays {
      opacity: .14;
      transition: opacity .22s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .nstar svg {
      transform: scale(.82) rotate(45deg);
      opacity: .72;
      transition: transform .22s cubic-bezier(.22, 1.24, .36, 1), opacity .2s ease;
    }
    html[data-motion="off"] #starFan .sf-gem,
    html[data-motion="off"] #starFan .sf-box,
    html[data-motion="off"] #starFan .sf-box svg {
      transition: none;
    }
  `;
  document.head.appendChild(style);
}

export function connectStarFan({
  star,
  noteStar = null,
  phone,
  openNote,
  navigationReady = () => true,
  canHandoffFromVoice = () => false,
  cancelVoice = () => {},
} = {}) {
  if (!phone) return () => {};
  const resolvedNoteStar = noteStar || phone.querySelector?.('#ntool .nstar, .nstar') || null;
  if (!star && !resolvedNoteStar) return () => {};
  injectFanStyle();

  let slots = loadStarShortcuts();
  let activeSlots = slots;
  let activeAnchor = star || resolvedNoteStar;
  let scrim = document.getElementById('starFanScrim');
  let fan = document.getElementById('starFan');
  if (!scrim) {
    scrim = document.createElement('div');
    scrim.id = 'starFanScrim';
    scrim.setAttribute('aria-hidden', 'true');
    if (fan && fan.parentNode === phone) phone.insertBefore(scrim, fan);
    else phone.appendChild(scrim);
  }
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

  const FAN_SWAY = [
    [2.35, 0.0, 5.5, 1.8, 3.2],
    [2.05, 2.1, 6.0, 1.5, 2.8],
    [2.55, 4.2, 5.2, 1.8, 3.4],
  ];
  const FAN_HOVER_LAYOUT = {
    [-1]: [[0, 0, 0, 1, 1], [0, 0, 0, 1, 1], [0, 0, 0, 1, 1]],
    0: [[-8, -16, -2, 1.24, 1], [26, -2, 6, 0.90, 0.68], [18, 6, 4.5, 0.86, 0.60]],
    1: [[-26, 8, -7, 0.90, 0.66], [0, -18, 0, 1.26, 1], [26, 8, 7, 0.90, 0.66]],
    2: [[-18, 6, -4.5, 0.86, 0.60], [-26, -2, -6, 0.90, 0.68], [8, -16, 2, 1.24, 1]],
  };

  let springs = [];
  let hoveredIndex = -1;
  let rafId = 0;
  let openAt = 0;
  let lastTick = 0;

  const reducedMotion = () =>
    document.documentElement?.dataset?.motion === 'off' ||
    (typeof reduce === 'boolean' && reduce);

  function applyTileTransform(tile, x, y, rot, scale, alpha) {
    tile.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
    if (alpha !== null && alpha !== undefined) tile.style.opacity = alpha.toFixed(3);
  }

  function applyInstantLayout() {
    const layout = FAN_HOVER_LAYOUT[hoveredIndex] || FAN_HOVER_LAYOUT[-1];
    for (let i = 0; i < tiles.length; i++) {
      const [ox, oy] = FAN_OFFSETS[i];
      const [px, py, rot, scale, alpha] = layout[i] || [0, 0, 0, 1, 1];
      applyTileTransform(tiles[i], ox + px, oy + py, rot, scale, alpha);
    }
  }

  function stopSprings() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function stepSprings(now) {
    const dt = Math.min(0.032, Math.max(0.001, (now - lastTick) / 1000));
    lastTick = now;
    const elapsed = (now - openAt) / 1000;
    const layout = FAN_HOVER_LAYOUT[hoveredIndex] || FAN_HOVER_LAYOUT[-1];
    const kPos = 155;
    const cPos = 15.5;
    const kScale = 180;
    const cScale = 16.5;
    const kRot = 140;
    const cRot = 14.5;
    const alphaBlend = 1 - Math.exp(-12 * dt);
    const swayBlend = 1 - Math.exp(-8 * dt);

    for (let i = 0; i < tiles.length; i++) {
      const s = springs[i];
      if (!s) continue;
      const delay = i * 0.045;
      if (elapsed < delay) {
        applyTileTransform(tiles[i], 0, 0, 0, 0.35, 0);
        continue;
      }

      const [ox, oy] = FAN_OFFSETS[i];
      const [px, py, tRot, tScale, tAlpha] = layout[i] || [0, 0, 0, 1, 1];
      const tx = ox + px;
      const ty = oy + py;

      const ax = kPos * (tx - s.x) - cPos * s.vx;
      const ay = kPos * (ty - s.y) - cPos * s.vy;
      s.vx += ax * dt;
      s.vy += ay * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      const aS = kScale * (tScale - s.scale) - cScale * s.vScale;
      s.vScale += aS * dt;
      s.scale += s.vScale * dt;

      const aR = kRot * (tRot - s.rot) - cRot * s.vRot;
      s.vRot += aR * dt;
      s.rot += s.vRot * dt;

      s.alpha += (tAlpha - s.alpha) * alphaBlend;
      const targetSway = i === hoveredIndex ? 0.28 : 1;
      s.swayW += (targetSway - s.swayW) * swayBlend;

      const [freq, phase, ampY, ampX, ampRot] = FAN_SWAY[i] || [2.2, 0, 5.5, 1.6, 3];
      const swayFade = Math.min(1, Math.max(0, (elapsed - delay) / 0.35));
      const sw = s.swayW * swayFade;
      const sx = Math.sin(elapsed * freq * 0.78 + phase) * ampX * sw;
      const sy = Math.sin(elapsed * freq + phase) * ampY * sw;
      const srot = Math.cos(elapsed * freq * 0.85 + phase) * ampRot * sw;

      applyTileTransform(tiles[i], s.x + sx, s.y + sy, s.rot + srot, s.scale, s.lastAlpha === -1 || Math.abs(s.alpha - s.lastAlpha) > 0.002 ? (s.lastAlpha = s.alpha) : null);
    }

    rafId = requestAnimationFrame(stepSprings);
  }

  let renderedKey = '';

  function renderTiles(force = false) {
    const key = activeSlots.join(',');
    if (!force && renderedKey === key && tiles.length === activeSlots.length) return;
    renderedKey = key;
    fan.innerHTML = activeSlots.map((id, index) => {
      const entry = shortcutById(id);
      return `<div class="sf-tile" data-sf-index="${index}" data-sf-id="${readEsc(entry.id)}">
        <div class="sf-box"><span class="sf-gem" aria-hidden="true"></span>${shortcutIcon(entry.id)}</div>
        <span class="sf-lbl">${readEsc(entry.label)}</span>
      </div>`;
    }).join('');
    tiles = [...fan.querySelectorAll('.sf-tile')];
  }

  renderTiles();

  function positionFan(anchor = activeAnchor) {
    if (!anchor) return null;
    const pRect = phone.getBoundingClientRect();
    const sRect = anchor.getBoundingClientRect();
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
    hoveredIndex = index;
    fan.classList.toggle('has-on', index >= 0);
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].classList.toggle('on', i === index);
    }
    if (reducedMotion() && fan.classList.contains('on')) applyInstantLayout();
  }

  function closeFan() {
    stopSprings();
    phone.classList.remove('star-fan-open');
    fan.classList.remove('on');
    fan.setAttribute('aria-hidden', 'true');
    hoveredIndex = -1;
    fan.classList.remove('has-on');
    for (let i = 0; i < tiles.length; i++) {
      tiles[i].classList.remove('on');
      applyTileTransform(tiles[i], 0, 0, 0, 0.35, 0);
    }
    tileRects = [];
  }

  function openFan(anchor, mode = 'dock') {
    stopSprings();
    hoveredIndex = -1;
    activeAnchor = anchor;
    slots = loadStarShortcuts();
    if (mode === 'note') {
      if (document.getElementById('imenu')?.classList.contains('on')) {
        callGlobal('imenu', typeof imenu === 'function' ? imenu : undefined, false);
      }
      activeSlots = noteStarSlots(slots);
    } else {
      activeSlots = slots;
    }
    renderTiles();
    positionFan(anchor);
    tileRects = computeTargetRects();
    springs = tiles.map(() => ({
      x: 0, y: 0, vx: 0, vy: 0,
      scale: 0.35, vScale: 0,
      rot: 0, vRot: 0,
      alpha: 0, lastAlpha: -1, swayW: 1,
    }));
    phone.classList.add('star-fan-open');
    fan.classList.add('on');
    fan.setAttribute('aria-hidden', 'false');
    if (reducedMotion()) {
      applyInstantLayout();
    } else {
      openAt = lastTick = performance.now();
      rafId = requestAnimationFrame(stepSprings);
    }
    callGlobal('buzz', typeof buzz === 'function' ? buzz : undefined, 8);
    callGlobal('sfx', typeof sfx === 'function' ? sfx : undefined, 'tick');
  }

  function cancelGesture() {
    if (!gesture) return;
    const wasOpen = gesture.opened;
    gesture = null;
    if (wasOpen) closeFan();
  }

  function attachAnchor(anchor, mode) {
    if (!anchor) return () => {};
    let suppressCancel = false;

    const onPointerDown = event => {
      if (gesture || event.isPrimary === false || event.button) return;
      if (mode === 'note' && !phone.classList.contains('noting')) return;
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
        anchor,
        mode,
      };
    };

    const onPointerMove = event => {
      if (!gesture || gesture.anchor !== anchor || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;

      if (!gesture.opened) {
        if (mode === 'note') {
          if (dy > -20 || Math.abs(dy) < Math.abs(dx) * 0.75) return;
        } else {
          const as = readAS();
          const assistantOff = !as || as.state === 'off';
          const immediateDragUp = assistantOff && dy <= -20 && Math.abs(dy) >= Math.abs(dx) * 0.75;
          const handoffDragUp = !assistantOff && canHandoffFromVoice() && dy <= -34 && Math.abs(dy) >= Math.abs(dx) * 0.9;
          if (!immediateDragUp && !handoffDragUp) return;
          if (handoffDragUp) cancelVoice();
          else if (typeof PointerEvent === 'function') {
            suppressCancel = true;
            try {
              anchor.dispatchEvent(new PointerEvent('pointercancel', {
                pointerId: event.pointerId,
                pointerType: event.pointerType,
                bubbles: false,
                cancelable: false,
              }));
            } finally {
              suppressCancel = false;
            }
          }
        }

        gesture.opened = true;
        blockClick = true;
        try { anchor.setPointerCapture?.(event.pointerId); } catch {}
        openFan(anchor, mode);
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
      if (!gesture || gesture.anchor !== anchor || event.pointerId !== gesture.id) return;
      const wasOpen = gesture.opened;
      const chosen = gesture.hovered;
      const chosenSlots = activeSlots;
      gesture = null;
      if (!wasOpen) return;

      event.preventDefault();
      event.stopPropagation();
      blockClick = true;
      closeFan();
      if (chosen >= 0 && chosenSlots[chosen]) {
        callGlobal('buzz', typeof buzz === 'function' ? buzz : undefined, 10);
        callGlobal('sfx', typeof sfx === 'function' ? sfx : undefined, 'tick');
        runStarShortcut(chosenSlots[chosen], { openNote, navigationReady });
      }
    };

    const onPointerCancel = event => {
      if (suppressCancel) return;
      if (!gesture || gesture.anchor !== anchor || (event && event.pointerId !== gesture.id)) return;
      cancelGesture();
    };

    const onClick = event => {
      if (!blockClick || event.detail === 0) return;
      blockClick = false;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
    };

    anchor.addEventListener('pointerdown', onPointerDown, true);
    anchor.addEventListener('pointermove', onPointerMove, true);
    anchor.addEventListener('pointerup', onPointerUp, true);
    anchor.addEventListener('pointercancel', onPointerCancel, true);
    anchor.addEventListener('lostpointercapture', onPointerCancel, true);
    anchor.addEventListener('click', onClick, true);

    return () => {
      anchor.removeEventListener('pointerdown', onPointerDown, true);
      anchor.removeEventListener('pointermove', onPointerMove, true);
      anchor.removeEventListener('pointerup', onPointerUp, true);
      anchor.removeEventListener('pointercancel', onPointerCancel, true);
      anchor.removeEventListener('lostpointercapture', onPointerCancel, true);
      anchor.removeEventListener('click', onClick, true);
    };
  }

  const detachDock = attachAnchor(star, 'dock');
  const detachNote = attachAnchor(resolvedNoteStar, 'note');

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
    if (!fan.classList.contains('on')) {
      activeSlots = slots;
      renderTiles();
    }
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('flow:starshortcuts', onShortcutsChange);

  return () => {
    stopSprings();
    cancelGesture();
    detachDock();
    detachNote();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('flow:starshortcuts', onShortcutsChange);
  };
}
