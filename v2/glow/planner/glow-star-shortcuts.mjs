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
  { id: 'plants', label: 'Растения', title: 'Растения', icon: 'leaf', screen: 'plants' },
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
const STAR_HOLD_MS = 240;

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
      visibility: hidden;
      background: radial-gradient(88% 58% at 50% 82%, rgba(4, 5, 10, .84) 0%, rgba(4, 5, 10, .60) 56%, rgba(4, 5, 10, .28) 100%);
      transition: opacity .26s ease, visibility 0s .26s;
    }
    html[data-glow-android] #starFanScrim {
      background: radial-gradient(88% 58% at 50% 82%, rgba(4, 5, 10, .88) 0%, rgba(4, 5, 10, .62) 56%, rgba(4, 5, 10, .28) 100%);
    }
    #phone.star-fan-open #starFanScrim {
      opacity: 1;
      visibility: visible;
      transition: opacity .22s ease;
    }
    /* .on: the fan is open. .out: the tiles are flying home and no longer answer. */
    #starFan:not(.on, .out) {
      visibility: hidden;
    }
    #starFan:not(.on, .out) :is(.sf-tile, .sf-gem) {
      will-change: auto;
    }
    #starFan:not(.on, .out) .sf-box {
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
      padding: 0;
      border: 0;
      background: none;
      font: inherit;
      outline: none;
      -webkit-tap-highlight-color: transparent;
    }
    /* A tap or a released hold leaves the fan open and waiting for a second tap. */
    #phone.star-fan-stay #starFanScrim {
      z-index: 29;
      pointer-events: auto;
      touch-action: none;
    }
    #phone.star-fan-stay #starFan .sf-tile {
      pointer-events: auto;
      cursor: pointer;
    }
    #starFan .sf-tile:focus-visible .sf-box {
      outline: 2px solid rgba(255, 255, 255, .8);
      outline-offset: 3px;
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
    #phone #starFan .sf-box[data-lens] {
      overflow: visible;
      background: none;
    }
    /* Light: a halo behind the tile, a lamp under the icon, a beam from the Star. Plain gradients, so only opacity and transform move. */
    #starFan :is(.sf-halo, .sf-lamp, .sf-beam, .sf-wave) {
      position: absolute;
      pointer-events: none;
    }
    #starFan .sf-halo {
      left: 50%;
      top: 34px;
      width: 176px;
      height: 176px;
      margin: -88px 0 0 -88px;
      z-index: -1;
      opacity: .34;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--a3) 58%, transparent) 0%, color-mix(in srgb, var(--a3) 26%, transparent) 40%, color-mix(in srgb, var(--a3) 7%, transparent) 70%, transparent 100%);
      transform: scale(.8);
      transition: opacity .3s ease, transform .42s cubic-bezier(.22, 1.24, .36, 1);
    }
    #starFan .sf-tile.on .sf-halo {
      opacity: .95;
      transform: none;
    }
    #starFan .sf-lamp {
      inset: 4px;
      opacity: .8;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--a4) 46%, transparent) 0%, color-mix(in srgb, var(--a3) 26%, transparent) 44%, transparent 100%);
    }
    #starFan .sf-beam {
      left: -38px;
      bottom: 0;
      width: 76px;
      opacity: 0;
      transform-origin: 50% 100%;
      transform: rotate(var(--turn)) scaleY(.5);
      background: radial-gradient(closest-side, color-mix(in srgb, var(--a4) 28%, transparent) 0%, color-mix(in srgb, var(--a3) 13%, transparent) 46%, transparent 100%);
      transition: opacity .24s ease, transform .4s cubic-bezier(.22, 1.1, .36, 1);
    }
    #starFan .sf-beam.on {
      opacity: .85;
      transform: rotate(var(--turn)) scaleY(1.2);
    }
    #starFan .sf-wave {
      left: -190px;
      top: -190px;
      width: 380px;
      height: 380px;
      opacity: 0;
      background: radial-gradient(closest-side, color-mix(in srgb, var(--a3) 8%, transparent) 0%, transparent 60%, color-mix(in srgb, var(--a4) 15%, transparent) 88%, transparent 100%);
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
    #starFan .sf-box[data-lens] .sf-gem {
      /* The light fades before the edge, so the tile keeps a single rim. */
      inset: 1px;
      border-radius: 50%;
      box-shadow: none;
      background: radial-gradient(closest-side at 50% 54%, color-mix(in srgb, var(--a4) 74%, transparent) 0%, color-mix(in srgb, var(--a3) 62%, transparent) 36%, color-mix(in srgb, var(--a3) 24%, transparent) 70%, transparent 100%);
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
      width: 25px;
      height: 25px;
      color: color-mix(in srgb, var(--a4) 22%, #fff);
      filter: drop-shadow(0 0 7px color-mix(in srgb, var(--a3) 72%, transparent));
      transition: transform .3s cubic-bezier(.22, 1.6, .36, 1);
    }
    #starFan .sf-tile.on .sf-box svg {
      transform: translateY(-2px) scale(1.14);
    }
    /* Opening: a ring of light leaves the Star, beams follow it, and light draws every icon. */
    #starFan.on:not(.still) .sf-wave { animation: sf-wave .72s cubic-bezier(.16, .8, .3, 1) both; }
    #starFan.on:not(.still) .sf-beam { animation: sf-beam .62s ease-out calc(var(--i) * 45ms) 1; }
    #starFan.on:not(.still) .sf-lamp { animation: sf-lamp 3.4s ease-in-out calc(var(--i) * -1.1s) infinite; }
    #starFan.on:not(.still) .sf-box svg { animation: sf-icon .56s cubic-bezier(.22, 1, .36, 1) calc(var(--i) * 45ms + 70ms) backwards; }
    #starFan.on:not(.still) .sf-box svg [pathLength] { animation: sf-draw .6s cubic-bezier(.5, 0, .2, 1) calc(var(--i) * 45ms + 90ms) backwards; }
    @keyframes sf-wave { 0% { opacity: 0; transform: scale(.12); } 26% { opacity: .8; } 100% { opacity: 0; transform: scale(1); } }
    @keyframes sf-beam { 0% { opacity: 0; transform: rotate(var(--turn)) scaleY(.1); } 34% { opacity: .7; } 100% { opacity: 0; transform: rotate(var(--turn)) scaleY(1.05); } }
    @keyframes sf-lamp { 0%, 100% { opacity: .62; scale: .94; } 50% { opacity: 1; scale: 1.08; } }
    @keyframes sf-icon { 0% { scale: .5; rotate: -28deg; } 58% { scale: 1.12; rotate: 4deg; } 100% { scale: 1; rotate: 0deg; } }
    @keyframes sf-draw { from { stroke-dasharray: 1 2; stroke-dashoffset: 1.02; } to { stroke-dasharray: 1 2; stroke-dashoffset: 0; } }
    /* Leaving: the chosen tile blooms and melts, the others return to the Star. */
    #starFan.out .sf-tile {
      transition: transform .26s cubic-bezier(.5, 0, .78, .36) calc(var(--i) * 18ms), opacity .2s ease-in calc(var(--i) * 18ms + 50ms);
    }
    #starFan.out .sf-tile.go {
      z-index: 3;
      transition: transform .38s cubic-bezier(.16, 1, .3, 1), opacity .3s ease-in .05s;
    }
    #starFan.out .sf-tile.go .sf-halo {
      transform: scale(1.25);
    }
    #phone.star-fan-out :is(.screens, .head:is(.sub, .more-head)) {
      transition: opacity .26s ease;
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
    :is(html, html[data-glow-release]) #phone.star-fan-open :is(.screens, .head:is(.sub, .more-head)) {
      opacity: .12;
      transition: opacity .18s ease;
    }
    html[data-glow-android][data-glow-release] #phone.star-fan-open :is(.screens, .head:is(.sub, .more-head)),
    html[data-glow-android] #phone.star-fan-open :is(.screens, .head:is(.sub, .more-head)) {
      opacity: .10;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .dock .tab {
      opacity: .18;
      transition: opacity .2s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open .dock .glow {
      opacity: 0;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open :is(.star, .nstar) .rays {
      opacity: .8;
      transition: opacity .22s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open :is(.star, .nstar) svg {
      transform: scale(.84) rotate(45deg);
      opacity: .94;
      transition: transform .34s cubic-bezier(.22, 1.5, .36, 1), opacity .2s ease;
    }
    :is(html, html[data-glow-release]) #phone.star-fan-open #ntool .ts {
      opacity: .18;
      transition: opacity .2s ease;
    }
    #starFan.still :is(.sf-gem, .sf-box, .sf-box svg, .sf-halo, .sf-beam) {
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
  ready = () => true,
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
  let beams = [];
  let leaving = 0;
  let gesture = null;
  let blockClick = false;
  let staying = false;
  let originY = 0;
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
    fan.innerHTML = `<i class="sf-wave" aria-hidden="true"></i>` + activeSlots.map((id, index) => {
      const [x, y] = FAN_OFFSETS[index];
      return `<i class="sf-beam" aria-hidden="true" style="--i:${index};--turn:${Math.atan2(x, -y).toFixed(3)}rad;height:${Math.round(Math.hypot(x, y))}px"></i>`;
    }).join('') + activeSlots.map((id, index) => {
      const entry = shortcutById(id);
      return `<button type="button" class="sf-tile" style="--i:${index}" data-sf-index="${index}" data-sf-id="${readEsc(entry.id)}" aria-label="${readEsc(entry.title)}">
        <span class="sf-halo" aria-hidden="true"></span>
        <span class="sf-box"><span class="sf-lamp" aria-hidden="true"></span><span class="sf-gem" aria-hidden="true"></span>${shortcutIcon(entry.id)}</span>
        <span class="sf-lbl">${readEsc(entry.label)}</span>
      </button>`;
    }).join('');
    tiles = [...fan.querySelectorAll('.sf-tile')];
    beams = [...fan.querySelectorAll('.sf-beam')];
    for (const line of fan.querySelectorAll('.sf-box svg :is(path, circle, rect, line, polyline, ellipse)')) line.setAttribute('pathLength', '1');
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
      beams[i]?.classList.toggle('on', i === index);
    }
    if (reducedMotion() && fan.classList.contains('on')) applyInstantLayout();
  }

  function settleFan() {
    clearTimeout(leaving);
    leaving = 0;
    fan.classList.remove('out');
    phone.classList.remove('star-fan-out');
    for (const tile of tiles) {
      tile.classList.remove('on', 'go');
      applyTileTransform(tile, 0, 0, 0, 0.35, 0);
    }
  }

  function closeFan(chosen = -1) {
    const flying = fan.classList.contains('on') && !fan.classList.contains('still') && !document.hidden;
    stopSprings();
    staying = false;
    if (fan.contains(document.activeElement)) activeAnchor?.focus?.({ preventScroll: true });
    phone.classList.remove('star-fan-open', 'star-fan-stay');
    star?.setAttribute('aria-expanded', 'false');
    fan.classList.remove('on');
    fan.setAttribute('aria-hidden', 'true');
    hoveredIndex = -1;
    fan.classList.remove('has-on');
    for (const beam of beams) beam.classList.remove('on');
    tileRects = [];
    if (!flying) { settleFan(); return; }
    fan.classList.add('out');
    phone.classList.add('star-fan-out');
    tiles.forEach((tile, i) => {
      const s = springs[i];
      tile.classList.toggle('go', i === chosen);
      tile.classList.toggle('on', i === chosen);
      if (i === chosen && s) applyTileTransform(tile, s.x, s.y - 10, 0, 1.62, 0);
      else applyTileTransform(tile, 0, 0, 0, 0.3, 0);
    });
    leaving = setTimeout(settleFan, 440);
  }

  function openFan(anchor, mode = 'dock') {
    stopSprings();
    settleFan();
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
    originY = phone.getBoundingClientRect().top + (parseFloat(fan.style.top) || 0);
    springs = tiles.map(() => ({
      x: 0, y: 0, vx: 0, vy: 0,
      scale: 0.35, vScale: 0,
      rot: 0, vRot: 0,
      alpha: 0, lastAlpha: -1, swayW: 1,
    }));
    phone.classList.add('star-fan-open');
    fan.classList.toggle('still', Boolean(reducedMotion()));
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

  function stayOpen(focusFirst = false) {
    staying = true;
    phone.classList.add('star-fan-stay');
    star?.setAttribute('aria-expanded', 'true');
    if (focusFirst) tiles[0]?.focus({ preventScroll: true });
  }

  function choose(index) {
    const id = activeSlots[index];
    closeFan(index);
    if (!id) return;
    callGlobal('buzz', typeof buzz === 'function' ? buzz : undefined, 10);
    callGlobal('sfx', typeof sfx === 'function' ? sfx : undefined, 'tick');
    runStarShortcut(id, { openNote, navigationReady });
  }

  function cancelGesture() {
    if (!gesture) return;
    clearTimeout(gesture.timer);
    const wasOpen = gesture.opened;
    gesture = null;
    if (wasOpen) closeFan();
  }

  function attachAnchor(anchor, mode) {
    if (!anchor) return () => {};

    const beginFan = () => {
      gesture.opened = true;
      blockClick = true;
      try { anchor.setPointerCapture?.(gesture.id); } catch {}
      openFan(anchor, mode);
    };

    const onPointerDown = event => {
      if (gesture || event.isPrimary === false || event.button) return;
      blockClick = false;
      if (staying) return;
      if (mode === 'dock' && !ready()) return;
      if (mode === 'note' && !phone.classList.contains('noting')) return;
      if (document.querySelector('.sheet.on')) return;
      if (document.getElementById('asx')?.classList.contains('on')) return;
      if (readISL()?.open) return;
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        opened: false,
        hovered: -1,
        far: false,
        timer: 0,
        anchor,
        mode,
      };
      if (mode === 'dock') gesture.timer = setTimeout(beginFan, STAR_HOLD_MS);
    };

    const onPointerMove = event => {
      if (!gesture || gesture.anchor !== anchor || event.pointerId !== gesture.id) return;
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;

      const distance = Math.hypot(dx, dy);
      if (distance > 36) gesture.far = true;

      if (!gesture.opened) {
        // A finger that wandered off is neither a hold nor a tap, but it can still pull the fan up.
        if (mode === 'dock' && distance > 14) {
          clearTimeout(gesture.timer);
          blockClick = true;
        }
        if (dy > -20 || Math.abs(dy) < Math.abs(dx) * 0.75) return;
        clearTimeout(gesture.timer);
        beginFan();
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
      const { opened, hovered: chosen, far } = gesture;
      clearTimeout(gesture.timer);
      gesture = null;
      if (!opened) return;

      event.preventDefault();
      event.stopPropagation();
      blockClick = true;
      if (chosen < 0 && !far) stayOpen();
      else choose(chosen);
    };

    const onPointerCancel = event => {
      if (!gesture || gesture.anchor !== anchor || (event && event.pointerId !== gesture.id)) return;
      // A touch belongs to the icon inside the Star first. When the Star itself takes it over, the gesture goes on.
      if (event?.type === 'lostpointercapture' && event.target !== anchor) return;
      cancelGesture();
    };

    const onClick = event => {
      const spent = blockClick && event.detail !== 0;
      const tap = !spent && mode === 'dock' && (staying || ready());
      if (!spent && !tap && !staying) return;
      blockClick = false;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (spent) return;
      if (staying) { closeFan(); return; }
      if (readISL()?.open) callGlobal('islClose', typeof islClose === 'function' ? islClose : undefined);
      openFan(anchor, mode);
      stayOpen(event.detail === 0);
    };
    const onContextMenu = event => event.preventDefault();

    anchor.addEventListener('pointerdown', onPointerDown, true);
    anchor.addEventListener('pointermove', onPointerMove, true);
    anchor.addEventListener('pointerup', onPointerUp, true);
    anchor.addEventListener('pointercancel', onPointerCancel, true);
    anchor.addEventListener('lostpointercapture', onPointerCancel, true);
    anchor.addEventListener('click', onClick, true);
    anchor.addEventListener('contextmenu', onContextMenu);

    return () => {
      anchor.removeEventListener('pointerdown', onPointerDown, true);
      anchor.removeEventListener('pointermove', onPointerMove, true);
      anchor.removeEventListener('pointerup', onPointerUp, true);
      anchor.removeEventListener('pointercancel', onPointerCancel, true);
      anchor.removeEventListener('lostpointercapture', onPointerCancel, true);
      anchor.removeEventListener('click', onClick, true);
      anchor.removeEventListener('contextmenu', onContextMenu);
    };
  }

  const detachDock = attachAnchor(star, 'dock');
  const detachNote = attachAnchor(resolvedNoteStar, 'note');

  const slotAt = event => {
    // Only the keyboard names a tile. On their way out the tiles still cover the Star, so a finger is judged by its place.
    const tile = event.type === 'click' && event.detail === 0 && event.target.closest?.('.sf-tile');
    if (tile) return tiles.indexOf(tile);
    return pickStarFanSlot({ clientX: event.clientX, clientY: event.clientY, originY, tileRects });
  };
  const onStayPoint = event => {
    if (event.type === 'pointerdown') blockClick = false;
    if (!staying || activeAnchor.contains(event.target)) return;
    const next = slotAt(event);
    if (next !== hoveredIndex) setHovered(next);
  };
  const onStayClick = event => {
    if (!staying || activeAnchor.contains(event.target)) return;
    // The click of the very press that opened the fan can land on a tile that has not left the Star yet.
    if (blockClick && event.detail !== 0) {
      blockClick = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    // Dock tabs and the island keep their own action.
    if (event.target !== scrim && !fan.contains(event.target)) { closeFan(); return; }
    event.preventDefault();
    event.stopPropagation();
    choose(slotAt(event));
  };
  const onStayFocus = event => {
    if (staying) setHovered(tiles.indexOf(event.target));
  };
  const dismiss = () => {
    cancelGesture();
    if (staying) closeFan();
  };
  const onResize = () => { if (staying) closeFan(); };
  star?.setAttribute('aria-label', 'Быстрый доступ');
  star?.setAttribute('aria-expanded', 'false');

  const onVisibilityChange = () => {
    if (document.hidden) dismiss();
  };

  const onKeyDown = event => {
    if (event.key === 'Escape' && (staying || gesture?.opened)) {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }
  };

  const onShortcutsChange = event => {
    slots = normalizeStarShortcuts(event.detail);
    if (!fan.classList.contains('on')) {
      activeSlots = slots;
      renderTiles();
    }
  };

  phone.addEventListener('pointerdown', onStayPoint, true);
  phone.addEventListener('pointermove', onStayPoint, true);
  phone.addEventListener('click', onStayClick, true);
  fan.addEventListener('focusin', onStayFocus);
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('flow:starshortcuts', onShortcutsChange);

  return () => {
    stopSprings();
    dismiss();
    settleFan();
    detachDock();
    detachNote();
    phone.removeEventListener('pointerdown', onStayPoint, true);
    phone.removeEventListener('pointermove', onStayPoint, true);
    phone.removeEventListener('click', onStayClick, true);
    fan.removeEventListener('focusin', onStayFocus);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('flow:starshortcuts', onShortcutsChange);
  };
}
