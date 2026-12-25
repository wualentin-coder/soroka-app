import { getModuleHost } from './runtime-session.js';
import { HEIGHT, TONES, WIDTH, auraOf, epicOf, evolveFoil, foilLook, foilStaging, foilWorks, formName, holdFoil, mountFoil, petFoil, pourFoil, releaseFoil, stopFoil, tierName, waterFoil } from './glow-card-foil.mjs';
import { plant25DUrl, warm25D } from './glow-plant-25d.mjs';
import { tiltCard } from './glow-card-tilt.mjs';
import { plantSheet } from './glow-plants-add.mjs';
import { plantArt } from './glow-plants-art.mjs';
import { plantSounds } from './glow-plants-sound.mjs';
import { isLive } from './glow-plants-toon.mjs';
import { LEVEL_NAMES } from './glow-plants-growth.mjs';
import { lightSlow, paintLight, seedOf } from './glow-plants-light.mjs';
import { fillStills, lookParts, lookPicker, mini, portrait, sample, still, trimMinis } from './glow-plants-look.mjs';
import { confirmMore, moreEmpty, moreField, moreForm, moreInput, moreList, moreRow, repaintMore } from './glow-more-ui.mjs';

ic.leaf = I('<path d="M5 19C3.5 10 9 4.5 20 4c.5 10-4.5 16-13 14.5"/><path d="M4 21c1.5-5 4.5-8.5 9.5-11"/>');
const drop = I('<path d="M12 3.5c3.8 4.3 6 7.3 6 10.3a6 6 0 0 1-12 0c0-3 2.2-6 6-10.3Z"/>');
const icons = {
  heart: I('<path d="M12 20.5 4 13C-2 6 6 0 12 6.7 18 0 26 6 20 13Z"/>'),
  drop, finger: I('<path d="M9 13V5.5a1.8 1.8 0 0 1 3.6 0V11l4 .9a2.4 2.4 0 0 1 1.9 2.6l-.4 3.5a3.5 3.5 0 0 1-3.5 3h-2.800a4 4 0 0 1-3.200-1.600L5 15.200a1.500 1.500 0 0 1 2.300-1.900L9 15"/>'),
  fed: I('<path d="M10 3h4M11 3v5l-4.600 8.500A3 3 0 0 0 9 21h6a3 3 0 0 0 2.600-4.500L13 8V3M8.200 14h7.600"/>'),
  turned: I('<path d="M4 12a8 3.800 0 1 1 4 3.300M8 12.500v3.300l3.300-.300"/><path d="M12 8V3M12 5c1.500-2 3-2 4-2 0 1.500-1.500 2.500-4 2.500"/>'),
  cleaned: I('<path d="M12 3l1.700 4.800L18.500 9.500l-4.800 1.700L12 16l-1.700-4.800L5.500 9.500l4.800-1.700ZM18.500 15l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8Z"/>'),
  flow: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 1C12.700 8.500 15.500 11.300 23 12 15.500 12.700 12.700 15.500 12 23 11.300 15.500 8.500 12.700 1 12 8.500 11.300 11.300 8.500 12 1Z"/></svg>',
};
const CHORE = { fed: ['Подкормить', 'Подкормка'], turned: ['Повернуть', 'Поворот к свету'], cleaned: ['Протереть', 'Чистые листья'] };
const REWARD = { water: 'Полив', time: 'Вовремя', streak: 'Серия', exact: 'В самый раз' };
const FEEL = { wet: 'грунт был влажный', ok: 'в самый раз', dry: 'пересох' };
const TOUCH = { moist: 'Полей, когда верх грунта чуть подсох', top: 'Полей, когда сухо на глубине двух фаланг', dry: 'Полей, когда сухо до дна. Проверь деревянной палочкой' };
const WHY = { pot: 'Горшок', fill: 'Размер куста', soil: 'Грунт', light: 'Свет сейчас', air: 'Воздух', rest: 'Зимний покой', marks: 'Твои отметки' };
const errors = { plant_name: 'Напиши название', plant_species: 'Выбери вид из списка', plant_invalid: 'Проверь поля', plant_missing: 'Растение уже убрали',
  plant_date_order: 'Есть более поздняя запись', plant_water_first: 'Сначала отметь полив', plant_too_early: 'Ещё рано', plant_city_unavailable: 'Город не нашёлся, попробуй позже' };

const gap = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const shortDay = day => Number(day.slice(8)) + ' ' + MONS[Number(day.slice(5, 7)) - 1];
const days = count => count + ' ' + fnPl(count, 'день', 'дня', 'дней');
const plain = text => text.toLocaleLowerCase('ru').replaceAll('ё', 'е');
const amount = ml => ml == null ? 'Замочи на 20–30 минут' : ml < 1000 ? ml + ' мл' : (ml / 1000).toLocaleString('ru', { maximumFractionDigits: 1 }) + ' л';
const range = plant => plant.from === plant.to ? shortDay(plant.due) : plant.from.slice(0, 7) === plant.to.slice(0, 7)
  ? Number(plant.from.slice(8)) + '–' + shortDay(plant.to) : shortDay(plant.from) + ' – ' + shortDay(plant.to);
function accusativePlant(name) {
  const words = String(name || '').trim().split(/\s+/);
  if (!words[0]) return '';
  const decline = (w, adj) => {
    if (adj && /ая$/i.test(w)) return w.slice(0, -2) + (w.endsWith('АЯ') ? 'УЮ' : 'ую');
    if (adj && /яя$/i.test(w)) return w.slice(0, -2) + (w.endsWith('ЯЯ') ? 'ЮЮ' : 'юю');
    if (/а$/i.test(w)) return w.slice(0, -1) + (w.endsWith('А') ? 'У' : 'у');
    if (/я$/i.test(w)) return w.slice(0, -1) + (w.endsWith('Я') ? 'Ю' : 'ю');
    return w;
  };
  words[0] = decline(words[0], false);
  if (words[1] && /^[А-ЯЁа-яё-]+(ая|яя)$/i.test(words[1])) words[1] = decline(words[1], true);
  return words.join(' ');
}

export function connectPlants() {
  const sound = plantSounds();
  let host, state = null, species = null, phase = 'idle', loading = null, busy = false, selected = null;
  let tab = 'care', part = 'style';
  const listeners = new Set();
  const notify = () => { for (const fn of listeners) try { fn(); } catch {} };
  for (const id of ['plants', 'plant']) {
    const screen = document.createElement('section');
    screen.className = 'screen sub';
    screen.dataset.s = id;
    screen.inert = true;
    $('main.screens').append(screen);
    SUBS[id] = 'more';
    screen.onclick = click;
  }
  PARENT.plant = 'plants';
  const current = () => state?.plants.find(plant => plant.id === selected);
  HEAD.plants = () => ['', 'Растения', 'plus', 'Добавить растение'];
  HEAD.plant = () => current() ? ['', current().spot || 'Растение', 'gear', 'Изменить растение'] : ['', 'Растение'];

  async function request(op, args = {}) {
    if (!host?.isCurrent()) {
      const captured = await getModuleHost('plants');
      const stop = captured.subscribe(() => {
        if (captured.isCurrent()) return;
        stop();
        if (host === captured) { host = state = null; phase = 'idle'; }
      });
      host = captured;
    }
    const owner = host;
    const answer = await owner.request(op, args).catch(error => { throw Error(errors[error?.message] || 'Не сохранилось. Проверь связь и повтори'); });
    if (!owner.isCurrent()) throw Error('Войди в Flow ещё раз');
    if (answer.plants) { state = answer; phase = 'ready'; const mine = wear && state.plants.find(plant => plant.id === wear.id); if (mine) Object.assign(mine, wear); notify(); }
    return answer;
  }
  const card = () => $('.screen[data-s="plant"] .plstage');
  // Карточка живёт, пока открыто растение: меняются только её подписи и то, что под ней.
  const repaint = () => {
    if (curId() === 'plant' && current() && card()?.dataset.id === selected) { dress(); below(); return; }
    for (const id of ['plants', 'plant', 'more']) if (curId() === id) repaintMore(id);
    fillStills($('main.screens'));
  };
  function load() {
    loading ||= request('list').catch(() => { phase = 'error'; }).finally(() => { loading = null; repaint(); });
    if (phase === 'idle') phase = 'loading';
    return loading;
  }
  const until = plant => plant.due ? gap(state.today, plant.due) : null;
  const due = plant => (until(plant) ?? 0) <= 0;
  const water = plant => plant.last ? Math.max(0, Math.round((1 - plant.progress) * 100)) : null;
  const element = plant => ['orchid', 'air', 'bromeliad'].includes(plant.kind) ? 'air' : plant.kind === 'cactus' ? 'cactus' : plant.need;
  // Пока сервер старой версии, уровень в ответе считается иначе.
  const grown = plant => ({ points: 0, share: 0, from: 0, next: null, streak: 0, ...plant.growth, level: Math.min(10, plant.growth?.level || 1) });
  // Показанный уровень догоняет настоящий через сцену эволюции. Растение, открытое впервые, показывается как есть.
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem('flow-plant-levels')) || {}; } catch { /* хранилище закрыто: просто без сцены */ }
  const see = (plant, level) => { seen[plant.id] = level; try { localStorage.setItem('flow-plant-levels', JSON.stringify(seen)); } catch { /* то же */ } };
  const stage = plant => { const { level } = grown(plant); if (!seen[plant.id] || seen[plant.id] > level) see(plant, level); return seen[plant.id]; };
  const ripe = plant => stage(plant) < grown(plant).level;
  const formOf = (plant, level) => formName(plant.species, level) || LEVEL_NAMES[level - 1];
  const stars = plant => stage(plant) > 7 ? 3 : stage(plant) > 3 ? 2 : 1;
  // Сцена на карточке: реплика, выражение и растение, каким оно было до ухода.
  let play = null;
  const acting = plant => play?.id === plant.id ? play : null;
  const night = () => { const hour = new Date().getHours(); return hour > 22 || hour < 7; };
  const mood = plant => acting(plant)?.mood || (!plant.last ? 'wonder' : until(plant) < 0 ? 'thirst' : due(plant) ? 'wonder' : night() ? 'sleep' : 'calm');
  // До полива листья опускаются понемногу каждый день, после срока быстрее и желтеют.
  const late = plant => Math.max(0, -(until(plant) ?? 0));
  const droop = plant => plant.last ? Math.min(.8, plant.progress * .4 + late(plant) * .05).toFixed(2) : 0;
  const wilt = plant => late(plant) ? .62 * (1 - Math.exp(-late(plant) * .14)) : 0; // желтеют старые листья, растение остаётся узнаваемым
  const picture = plant => isLive(plant.matter)
    ? `<img class="pl-art pl-25d" src="${plant25DUrl(plant.species, mood(plant), Number(droop(plant)), wilt(plant), (water(plant) ?? 30) / 100)}" alt="" draggable="false">`
    : plantArt({ ...plant, stage: stage(plant) }, mood(plant));
  const speech = plant => {
    const left = until(plant);
    if (acting(plant)?.words) return acting(plant).words;
    if (left === null) return 'Не помню, когда пил. Потрогай грунт';
    if (left < 0) return 'Жду воду уже ' + days(-left);
    if (left === 0) return 'Сегодня хочу пить';
    const chore = plant.chores?.find(item => item.ready);
    if (left === 1) return 'Завтра попрошу воды';
    return chore ? { fed: 'Воды хватает. Я бы перекусил', turned: 'Воды хватает. Поверни меня к свету', cleaned: 'Воды хватает. Листья запылились' }[chore.kind] : 'Мне хорошо. Пить захочу через ' + days(left);
  };
  const bar = (plant, from = water(plant)) => `<div class="plbar${due(plant) ? ' low' : ''}" role="meter" aria-label="Вода" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${water(plant) ?? 0}"><i style="--w:${(from ?? 0) / 100}"></i></div>`;
  const short = plant => {
    const left = until(plant);
    return left === null ? 'Проверить' : left < 0 ? 'Ждёт ' + days(-left) : left === 0 ? 'Сегодня' : left === 1 ? 'Завтра' : days(left);
  };
  const look = (plant, level = stage(plant)) => foilLook({ ...plant, stage: level }, element(plant), stars(plant), Number(droop(plant)), mood(plant), (water(plant) ?? 30) / 100, wilt(plant));
  // Вид миниатюры меняется ступенями, чтобы не перерисовывать её каждый день.
  const figure = plant => { const step = value => Math.round(value * 5) / 5; return mini({ ...foilLook({ ...plant, stage: stage(plant) }, element(plant), stars(plant), step(droop(plant)), late(plant) ? 'thirst' : 'calm', .6, step(wilt(plant))) }); };
  // Карточка сама показывает запас воды: до его уровня стекло наполнено преломлённым светом темы.
  const tile = plant => `<button type="button" class="glass pltile press${due(plant) ? ' due' : ''}" data-plant="${plant.id}" style="--h:${water(plant) ?? 0}%"><canvas class="pllight" aria-hidden="true"></canvas>${figure(plant)}<span class="pltext"><b${plant.name.length > 14 ? ' class="long"' : ''}>${esc2(plant.name)}</b><small>${ripe(plant) ? 'Растёт!' : short(plant)}</small></span></button>`;
  function homeRow() {
    const { home, weather } = state;
    const detail = [home.city || 'Укажи город для погоды', home.temp + '°', home.humidity ? 'влажность ' + Math.round(home.humidity) + '%' : ''];
    if (home.city && !weather) detail.push('погода не загрузилась');
    return moreList(moreRow(ic.gear, 'Дом', detail.filter(Boolean).join(' · '), 'data-plant-home'));
  }
  R.plants = () => {
    if (!state) return phase === 'error'
      ? moreEmpty('Список не загрузился') + '<button type="button" class="btn glass sygo" data-plant-retry>Повторить</button>' : moreEmpty('Загрузка…');
    if (!state.plants.length) return moreEmpty('Растений пока нет') + '<button type="button" class="btn main plfull" data-plant-add>Поселить первое</button><div class="gap"></div>' + homeRow();
    const sorted = [...state.plants].sort((a, b) => (until(a) ?? 0) - (until(b) ?? 0) || a.name.localeCompare(b.name, 'ru'));
    trimMinis(sorted.map(plant => plant.id));
    return `<div class="plgrid">${sorted.map(tile).join('')}</div><div class="gap"></div>` + homeRow();
  };

  const change = value => (value > 0 ? '+' : '−') + days(Math.max(1, Math.round(Math.abs(value))));
  function whySheet(plant) {
    const air = plant.why.room;
    const row = (name, value, detail = '') => `<div class="rw plwhy"><span><b>${name}</b>${detail ? `<small>${detail}</small>` : ''}</span><em>${value}</em></div>`;
    const trust = plant.accuracy ? `Прогноз ошибался в среднем на ${plant.accuracy.days < 0.75 ? 'полдня' : days(Math.round(plant.accuracy.days))}`
      : plant.sure ? 'Срок подстроен под твои отметки' : 'Срок примерный. Отмечай грунт при поливе, и он станет точнее';
    openSy(`<div class="syh">Почему такой срок<small>${trust}</small></div>` + moreList(row('Обычно для вида', days(plant.why.base))
      + plant.why.list.map(item => row(WHY[item.key], change(item.days), item.key === 'air' ? `${Math.round(air.temp)}°, влажность около ${Math.round(air.humidity)}%` : '')).join('')
      + row('При таких условиях', days(Math.max(1, Math.round(plant.why.now))))));
  }
  function historySheet(plant) {
    const all = [...plant.history.map((item, index) => ({ ...item, undo: index === 0 ? `data-plant-undo="${item.id}"` : '' })),
      ...(plant.care || []).map((item, index) => ({ ...item, undo: index === 0 ? `data-plant-uncare="${item.id}"` : '' }))].sort((a, b) => b.day.localeCompare(a.day));
    openSy('<div class="syh">Дневник</div>' + (all.length ? moreList(all.map(item => `<div class="rw"><span class="ic">${item.kind === 'watered' ? drop : item.kind === 'checked' ? icons.finger : icons[item.kind]}</span>
      <span><b>${item.kind === 'watered' ? 'Полив' : item.kind === 'checked' ? 'Проверка' : CHORE[item.kind][1]}${item.feel ? ', ' + FEEL[item.feel] : ''}</b><small>${shortDay(item.day)} · ${item.mine ? 'ты' : 'без тебя'}</small></span>
      ${item.undo ? `<button type="button" class="btn sm glass" ${item.undo}>Отменить</button>` : '<span></span>'}</div>`).join('')) : moreEmpty('Пока пусто')), sheet => {
      const undo = (selector, op) => { const button = $(selector, sheet); if (button) button.onclick = () => { closeSy(); void act(op, { id: button.dataset.plantUndo || button.dataset.plantUncare, plant: plant.id }, 'Запись отменена'); }; };
      undo('[data-plant-undo]', 'undo');
      undo('[data-plant-uncare]', 'uncare');
    });
  }
  const move = (icon, name, detail, data, state = '') => `<button type="button" class="glass plmove press ${state}" ${data}><span class="ic">${icon}</span><span><b>${name}</b><small>${detail}</small></span></button>`;
  const badge = plant => epicOf(stage(plant)) ? `<span class="plstars epic">${tierName(stage(plant))}</span>` : `<span class="plstars" aria-hidden="true">${icons.flow.repeat(stars(plant))}</span>`;
  const ring = plant => `<span class="pllevel" style="--share:${ripe(plant) ? 1 : grown(plant).share}" aria-label="Уровень ${stage(plant)}"><b>${stage(plant)}</b><small>ур.</small></span>`;
  const percent = plant => water(plant) === null ? '?' : water(plant) + '%';
  const classes = plant => `plcard el-${element(plant)} tier-${stars(plant)} mood-${mood(plant)}${epicOf(stage(plant)) ? ' epic' : ''}`;
  let paint = () => {};
  /** Обновляет карточку на месте: холст, наклон и сцена продолжаются. */
  function dress() {
    const box = card(), real = current();
    if (!box || !real) return;
    const plant = acting(real)?.plant || real, article = $('.plcard', box);
    article.className = classes(plant);
    article.style.setProperty('--droop', droop(plant));
    box.style.setProperty('--aura', auraOf(plant.species));
    $('.pllevel', box).outerHTML = ring(plant);
    $('.plstars', box).outerHTML = badge(plant);
    $('.plname', box).innerHTML = `<b>${esc2(plant.name)}</b><p>${speech(plant)}</p>`;
    const gauge = $('.plhp .plbar', box);
    if (!gauge.classList.contains('pour')) {
      gauge.classList.toggle('low', due(plant));
      gauge.setAttribute('aria-valuenow', water(plant) ?? 0);
      gauge.firstChild.style.setProperty('--w', acting(real)?.full ? 1 : (water(plant) ?? 0) / 100);
      $('.plhp > b', box).textContent = acting(real)?.full ? '100%' : percent(plant);
    }
    const view = look(plant);
    if (acting(real)?.full) Object.assign(view, { level: 1, droop: 0, wilt: 0, fade: 0 });
    const live = foilWorks(plant.matter), art = $('.plscene', box);
    if (live) { paint = mountFoil($('.plfoil', box), view); if (art.firstChild) art.replaceChildren(); }
    else { paint = () => {}; $('.plfoil', box).replaceChildren(); art.innerHTML = picture(plant); }
  }

  const chores = plant => (plant.chores || []).map(item => move(icons[item.kind], CHORE[item.kind][0], item.ready ? 'Пора' + (item.points ? ' · +' + item.points : '') : item.rest ? 'Весной' : 'Через ' + days(gap(state.today, item.next)),
    `data-plant-care="${item.kind}"`, item.ready ? 'ready' : 'wait')).join('');
  const tabs = {
    care: plant => `<div class="plmoves">${move(icons.heart, 'Погладить', '', 'data-plant-pet', 'pet')}${plant.last ? move(icons.finger, 'Проверить', grown(plant).check ? 'Грунт · +' + grown(plant).check : 'Грунт', 'data-plant-wet', grown(plant).check ? 'ready' : '') : ''}${chores(plant)}</div>
      <div class="gap"></div>${moreList(moreRow(ic.leaf, 'Почему такой срок', known(plant), 'data-plant-why') + moreRow(ic.reset, 'Дневник', '', 'data-plant-history'))}`,
    grow: plant => {
      const { points, next, share, level, streak } = grown(plant), now = stage(plant), waits = level > now;
      return `<div class="glass plgrow"><div><b>${esc2(formOf(plant, now))}</b><span>${next ? points + ' из ' + next : points}</span></div><div class="plxp"><i style="--w:${waits ? 1 : share}"></i></div>
        <p>${waits ? 'Готово к новому уровню' : next ? `До «${esc2(formOf(plant, level + 1))}» осталось опыта: ${next - points}` : 'Это вершина роста'}${streak > 1 ? `<br>Полито вовремя подряд: ${streak}` : ''}</p></div>
        <div class="plpath" role="list" aria-label="Уровни">${LEVEL_NAMES.map((_, i) => `<div role="listitem" class="${i + 1 > now ? 'later' : ''}${i + 1 === now ? ' now' : ''}${epicOf(i + 1) ? ' epic' : ''}"${i + 1 === now ? ' aria-current="step"' : ''}>${still(sample(plant.species, i + 1, isLive(plant.matter) ? {} : { matter: plant.matter, need: plant.need, kind: plant.kind }))}<b>${i + 1}</b><span>${esc2(formOf(plant, i + 1))}</span></div>`).join('')}</div>
        <div class="gap"></div>${moreList(moreRow(ic.leaf, 'За что даётся опыт', '', 'data-plant-rules'))}`;
    },
    look: plant => sseg('plant-look', lookParts(plant), part = lookParts(plant).some(([id]) => id === part) ? part : 'style') + `<div class="pllook">${lookPicker({ ...plant, stage: stage(plant) }, part)}</div>`,
  };
  const button = plant => `<button type="button" class="btn ${due(plant) ? 'main' : 'glass'} plwater" data-plant-water>${drop}<span><b>${plant.kind === 'air' ? 'Намочить' : 'Полить'}</b><small>${amount(plant.volume)}${plant.last && !due(plant) ? ' · ' + range(plant) : ''}</small></span></button>`;
  function body(plant) {
    return `<div class="plact">${button(plant)}</div>${sseg('plant-tab', [['care', 'Уход'], ['grow', 'Рост'], ['look', 'Облик']], tab)}<div class="pltab">${tabs[tab](plant)}</div>`;
  }
  // Карточка вписана так, чтобы полив и вкладки были видны без прокрутки. На вкладке облика она меньше,
  // стоит на месте, а листается только выбор под ней.
  function arrange() {
    const looking = tab === 'look', list = $('.pllook', plantScreen), box = card(), slot = $('.plslot', plantScreen);
    plantScreen.classList.toggle('looking', looking);
    if (!box || !slot?.offsetWidth) return;
    if (looking) plantScreen.scrollTop = 0;
    const dock = $('#dock').getBoundingClientRect(), floor = dock.height && dock.top > innerHeight / 2 ? dock.top : innerHeight;
    const top = plantScreen.getBoundingClientRect().top + slot.offsetTop;
    const fit = Math.min(1, (slot.offsetWidth - 8) / WIDTH, Math.max(.78, (floor - top - 146 - (box.offsetHeight - HEIGHT)) / HEIGHT)), size = looking ? .5 : fit;
    plantScreen.style.setProperty('--k', size.toFixed(4));
    slot.style.height = size * box.offsetHeight + 'px';
    fadeCard();
    if (looking && list) list.style.height = Math.max(150, floor - list.getBoundingClientRect().top - 6) + 'px';
    if (!box.classList.contains('set')) setTimeout(() => box.classList.add('set'), 80);
  }
  addEventListener('resize', () => { if (curId() === 'plant') arrange(); });
  function bind(root) {
    bindSyBits(root, null, (name, value) => {
      const plant = current();
      if (name === 'plant-tab') { tab = value; $('.pltab', root).innerHTML = tabs[tab](plant); arrange(); }
      else { part = value; const list = $('.pllook', root); list.innerHTML = lookPicker({ ...plant, stage: stage(plant) }, part); list.scrollTop = 0; fillStills(root); return; }
      bind($('.pltab', root));
      fillStills(root);
      showStep(root);
    });
  }
  const showStep = root => { const path = $('.plpath', root), now = path && $('.now', path); if (now) path.scrollLeft = now.offsetLeft - path.offsetLeft - (path.clientWidth - now.offsetWidth) / 2; };
  function below() {
    const root = $('.screen[data-s="plant"] .plbody'), plant = current();
    if (!root || !plant || foilStaging()) return; // во время сцены кнопка под пальцем не меняется
    const left = $('.plpath', root)?.scrollLeft, down = $('.pllook', root)?.scrollTop;
    root.innerHTML = body(plant);
    bind(root);
    arrange();
    if (down) $('.pllook', root).scrollTop = down;
    fillStills(root);
    if (left != null && $('.plpath', root)) $('.plpath', root).scrollLeft = left;
  }
  R.plant = () => {
    const plant = current();
    if (!plant) return moreEmpty(state ? 'Растение убрали из списка' : 'Загрузка…');
    return `<div class="plslot"><div class="plstage" data-id="${plant.id}" style="--glow:${TONES[element(plant)][1]};--aura:${auraOf(plant.species)}"><article class="${classes(plant)}" style="--droop:${droop(plant)}" aria-label="${esc2(plant.name)}, ${esc2(plant.species_name)}">
        <i class="pledge" aria-hidden="true"></i><i class="plfoil" aria-hidden="true"></i>${ring(plant)}${badge(plant)}
        <button type="button" class="plscene" data-plant-tap aria-label="Коснуться растения">${foilWorks(plant.matter) ? '' : picture(plant)}</button>
        <div class="plplates"><div class="plname"><b>${esc2(plant.name)}</b><p>${speech(plant)}</p></div>
          <div class="plhp"><span>${drop}</span><span>${bar(plant)}</span><b>${percent(plant)}</b></div></div>
        <i class="plglare" aria-hidden="true"></i><i class="plback" aria-hidden="true">${icons.flow}</i></article><div class="plburst" aria-hidden="true"></div><div class="plgains" role="status"></div></div></div>
      <div class="plbody">${body(plant)}</div>`;
  };
  const known = plant => late(plant) ? 'Срок был ' + shortDay(plant.due) : plant.last ? 'Полить ' + range(plant) : 'После первого полива';

  // ── Сцены: полив, награда, эволюция ──
  // По правилу Glow (DECISIONS 26.11): системный prefers-reduced-motion не отключает движение, только #phone.calm.
  const motion = () => !document.hidden && !$('#phone.calm');
  const lively = () => foilWorks(current()?.matter) && motion() && curId() === 'plant';
  // Возвращаем страницу к той же карточке. Звук и жест начинаются вместе, когда её уже видно.
  let rise = 0;
  function atTop(kind, start) {
    const box = card(), from = plantScreen.scrollTop, began = performance.now();
    const duration = motion() && from > 1 ? Math.min(390, 160 + from * .43) : 0;
    cancelAnimationFrame(rise);
    function frame(now) {
      rise = 0;
      if (!box?.isConnected || box !== card() || curId() !== 'plant' || document.hidden) return;
      const t = duration ? Math.min(1, Math.max(0, (now - began) / duration)) : 1;
      plantScreen.scrollTop = from * (1 - t) ** 3;
      fadeCard();
      if (t < 1) { rise = requestAnimationFrame(frame); return; }
      endReaction();
      box.dataset.action = kind;
      start();
    }
    frame(began);
  }
  function endReaction() {
    const box = card();
    if (!box) return;
    delete box.dataset.action;
    $('.plburst', box).replaceChildren();
    $('.plgains', box).replaceChildren();
    box.classList.remove('quake');
  }
  function dismiss() {
    cancelAnimationFrame(rise);
    rise = 0;
    clearTimeout(moodTimer);
    clearTimeout(press);
    sound.quiet();
    stopFoil();
    play = pour = null;
    $('.plbar.pour', plantScreen)?.classList.remove('pour');
    endReaction();
    if (curId() === 'plant') {
      dress();
      below();
    }
  }
  function react(kind, low) {
    const box = card();
    if (!box || !motion()) return;
    if (foilWorks(current()?.matter)) petFoil(kind, low);
    else {
      const art = $('.pl-art', box);
      art.classList.remove('pet');
      void art.getBoundingClientRect();
      art.classList.add('pet');
    }
    const heart = kind === 'pet', burst = $('.plburst', box);
    burst.innerHTML = Array.from({ length: heart ? 6 : 4 }, (_, i) =>
      `<span style="--side:${i % 2 ? 1 : -1};--i:${i}">${heart ? icons.heart : icons.flow}</span>`).join('');
  }
  let gainTimer, moodTimer, evolveTimer;
  function cheer(parts) {
    const box = $('.plgains', card() || document.createElement('i'));
    if (!box || !parts.length) return;
    clearTimeout(gainTimer);
    box.innerHTML = parts.map(([name, points], i) => `<span style="--i:${i}">${name}${points ? `<b>+${points}</b>` : ''}</span>`).join('');
    gainTimer = setTimeout(() => box.replaceChildren(), 2600 + parts.length * 300);
  }
  function say(id, words, mood, time) {
    clearTimeout(moodTimer);
    play = { id, words, mood };
    dress();
    moodTimer = setTimeout(() => {
      if (play?.id !== id || foilStaging()) return;
      play = null;
      dress();
      if (current() && ripe(current())) evolve();
      else endReaction();
    }, time);
  }
  function evolve() {
    const plant = current();
    if (!plant || play || rise || !ripe(plant) || document.hidden || curId() !== 'plant' || !card() || foilStaging()) return;
    if (busy || $('#sySheet')?.classList.contains('on')) { soon(); return; }
    atTop('evolve', () => showEvolution(plant));
  }
  function showEvolution(plant) {
    const { level } = grown(plant), box = card(), epic = !!epicOf(level);
    play = { id: plant.id, words: 'Ой, что-то происходит…' };
    const tell = step => {
      if (play?.id !== plant.id) return;
      if (step === 'change') {
        see(plant, level);
        sound.effect('bloom');
        sound.voice(plant.id, 'evolve');
        play = { id: plant.id, mood: 'joy', words: `Теперь я «${formOf(plant, level)}»!` };
        cheer([['Новый уровень: ' + level, 0]]);
        buzz(epic ? [20, 40, 60, 40, 90] : [12, 40, 24]);
        const burst = $('.plburst', box);
        if (burst) burst.innerHTML = motion() ? Array.from({ length: 22 }, (_, i) => `<i style="--x:${Math.cos(i * 2.4) * (90 + i % 5 * 26)}px;--y:${Math.sin(i * 2.4) * (80 + i % 5 * 23)}px;--s:${10 + i % 4 * 7}px;--t:${.9 + i % 3 * .3}s"></i>`).join('') : '';
      }
      if (step === 'end') { box.classList.remove('quake'); say(plant.id, `Теперь я «${formOf(plant, level)}»!`, 'joy', lively() ? 900 : 2600); below(); return; }
      dress();
    };
    if (!lively()) { tell('change'); tell('end'); return; }
    if (epic) { $('.plcard', box).classList.add('epic'); box.classList.add('quake'); }
    dress();
    evolveFoil(tell, look(plant, level));
  }
  function soon(time = 900) {
    clearTimeout(evolveTimer);
    evolveTimer = setTimeout(evolve, time);
  }
  /** Записано на сервере: вода прибавляется, когда струя дошла до земли, потом награда и рост. */
  function thank(old, op, kind, poured) {
    const plant = current();
    if (!plant || plant.id !== old.id || !card() || document.hidden || curId() !== 'plant') return;
    clearTimeout(moodTimer);
    const { reward, points } = grown(plant), gain = points - grown(old).points;
    const parts = op === 'water' ? (reward?.parts || []).map(([name, n]) => [name === 'streak' ? 'Серия ×' + grown(plant).streak : REWARD[name], n]) : gain > 0 ? [[op === 'check' ? 'Проверка' : CHORE[kind][1], gain]] : [];
    const finish = words => {
      say(plant.id, words, op === 'water' || kind === 'turned' ? 'joy' : 'bliss', 2600);
      below();
      cheer(parts);
      react(kind || op);
    };
    if (op !== 'water') {
      sound.effect(({ turned: 'leaves', fed: 'drops', cleaned: 'wipe' })[kind] || 'soil');
      sound.voice(plant.id, 'care');
      finish(({ turned: 'О, солнышко!', fed: 'М-м, вкусно!', cleaned: 'Листочки блестят!' })[kind] || 'Спасибо, что заглянул');
      return;
    }
    if (poured || !lively()) { sound.effect('drops'); sound.voice(plant.id, 'water'); finish('Ух, вкусно!'); return; }
    play = { id: old.id, plant: old };
    waterFoil(step => {
      if (play?.id !== old.id) return;
      if (step === 'end') { finish('Ух, вкусно!'); return; }
      if (step === 'drink') sound.effect('stream');
      if (step === 'joy') { sound.effect('drops'); sound.voice(plant.id, 'water'); }
      play = step === 'come' ? { id: old.id, plant: old, words: 'О, вода!' } : { id: old.id, words: step === 'drink' ? 'Буль-буль…' : 'Ух, вкусно!', mood: step === 'joy' ? 'joy' : '' };
      dress();
    });
  }
  // Удержание кнопки ведёт струю вручную. Вопрос о грунте идёт после, без ответа ничего не записывается.
  let press = 0, pour = null, skipClick = false;
  function gauge() {
    const box = $('.plhp .plbar', card());
    if (!box || !pour) return;
    const { from, at, plant } = pour, need = 1 - from;
    box.classList.add('pour');
    if (!$('s', box)) box.insertAdjacentHTML('beforeend', '<s></s>');
    box.firstChild.style.setProperty('--w', Math.min(1, (from + need * at) * .86));
    $('s', box).style.cssText = `left:${(from + need * .92) * 86}%;width:${Math.max(5, need * .16 * 86)}%`;
    $('.plhp > b', card()).textContent = Math.round(plant.volume * at / 10) * 10 + ' мл';
    pourFoil(from + need * at);
  }
  function hold(plant) {
    clearTimeout(moodTimer);
    pour = { plant, from: Math.min(.8, (water(plant) ?? 0) / 100), at: 0, run: false };
    play = { id: plant.id, words: 'О, вода!' };
    const mine = pour, started = holdFoil(step => {
      if (pour !== mine) return;
      if (step === 'drink') {
        if (!mine.left) sound.effect('stream');
        play = { id: plant.id, words: 'Отпусти в зелёной зоне' };
        if (!mine.left) { mine.run = true; let last = performance.now(); const tick = now => { if (pour !== mine || !mine.run) return; mine.at = Math.min(1.5, mine.at + (now - last) / 2600); last = now; gauge(); if (mine.at >= 1.5) release(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
      }
      if (step === 'joy') play = { id: plant.id, mood: 'joy', full: mine.at > .3, words: mine.at < .05 ? '' : mine.exact ? 'В самый раз!' : mine.at > 1.08 ? 'Ох, многовато' : 'Можно ещё чуть-чуть' };
      if (step === 'end') {
        const { exact, at } = mine;
        pour = null;
        endReaction();
        const box = $('.plhp .plbar', card());
        box?.classList.remove('pour');
        if (at < .05) { play = null; dress(); return; }
        play = { id: plant.id, full: true, words: 'Какой был грунт?' };
        dress();
        waterSheet(plant, exact);
        return;
      }
      dress();
    });
    if (!started) { pour = play = null; return false; }
    dress();
    return true;
  }
  function release() {
    if (!pour || pour.left) return;
    pour.left = true;
    sound.stopPour();
    pour.run = false;
    pour.exact = pour.at >= .92 && pour.at <= 1.08;
    releaseFoil();
  }
  const plantScreen = $('.screen[data-s="plant"]');
  plantScreen.addEventListener('pointerdown', event => {
    const plant = current();
    skipClick = false;
    if (event.button || !plant || !event.target.closest('[data-plant-water]')) return;
    if (event.isTrusted) sound.prepare();
    clearTimeout(press);
    press = setTimeout(() => {
      if (!lively() || busy || rise || plant.volume == null || foilStaging()) return;
      skipClick = true;
      atTop('pour', () => {
        if (press && hold(plant)) buzz(12);
        else endReaction();
      });
    }, 280);
  });
  for (const name of ['pointerup', 'pointercancel']) window.addEventListener(name, () => { clearTimeout(press); press = 0; release(); });
  for (const name of ['plants', 'plant']) { const screen = $(`.screen[data-s="${name}"]`); screen.addEventListener('scroll', () => screen.classList.toggle('away', screen.scrollTop > 20), { passive: true }); }
  // При прокрутке карточка гаснет и не проходит под кнопками шапки.
  function fadeCard() {
    const slot = $('.plslot', plantScreen);
    if (!slot) return;
    const opacity = Math.max(0, 1 - Math.max(0, plantScreen.scrollTop - 10) / 210);
    slot.style.opacity = opacity.toFixed(3);
    slot.inert = opacity === 0;
  }
  plantScreen.addEventListener('scroll', fadeCard, { passive: true });
  plantScreen.addEventListener('contextmenu', event => { if (event.target.closest('[data-plant-water]')) event.preventDefault(); });

  // ── Облик: виден сразу, сохраняется после паузы ──
  let wear = null, wearTimer;
  function putOn(plant, key, value) {
    if (plant[key] === value) return;
    plant[key] = value;
    const { id, face, shape, matter, tint, scene } = plant;
    wear = { id, face, shape, matter, tint, scene };
    dress();
    clearTimeout(wearTimer);
    wearTimer = setTimeout(async () => {
      const sent = wear;
      try { await request('look', sent); if (wear === sent) wear = null; }
      catch (error) { if (wear === sent) wear = null; toast(error.message); await load(); }
    }, 600);
  }
  function rulesSheet() {
    const row = (name, value, detail) => `<div class="rw plwhy"><span><b>${name}</b><small>${detail}</small></span><em>${value}</em></div>`;
    openSy('<div class="syh">За что даётся опыт<small>Чаще срока поливать невыгодно</small></div>' + moreList(row('День без жажды', '+1', 'Просрочка ничего не отнимает, но рост стоит')
      + row('Полив', '+1 за день', 'За каждый день с прошлого полива') + row('Полив вовремя', '+50 %', 'И ещё до 50 % за серию подряд') + row('Точный налив', '+15 %', 'Держи «Полить» и отпусти в зелёной зоне')
      + row('Проверить грунт', '+2', 'Раз в 5 дней') + row('Повернуть к свету', '+3', 'Раз в 2 недели') + row('Протереть листья', '+4', 'Раз в месяц') + row('Подкормить', '+5', 'По сезону')));
  }

  async function act(op, args, done, poured) {
    if (busy) return;
    busy = true;
    const old = state?.plants.find(plant => plant.id === args.plant);
    try {
      const answer = await request(op, args);
      const now = state.plants.find(plant => plant.id === args.plant);
      if (old && now && !answer.changed && ['water', 'check', 'care'].includes(op)) {
        if (current()?.id === old.id) atTop(args.kind || op, () => {
          buzz([12, 40, 18]);
          thank(old, op, args.kind, poured);
        });
        return;
      }
      play = null;
      endReaction();
      repaint();
      toast(answer.changed ? 'Уже отмечено на другом телефоне' : done);
    } catch (error) { play = null; endReaction(); repaint(); toast(error.message); }
    finally { busy = false; }
  }
  function waterSheet(plant, exact) {
    const poured = exact !== undefined;
    let sent = false;
    const event = crypto.randomUUID(); // повтор после обрыва связи отправит ту же запись
    let ago = 0;
    openSy(`<div class="syh">Какой был грунт?<small>${plant.kind !== 'air' && !plant.holes ? 'Отверстий нет, лишнюю воду слей. ' : ''}Ответ уточнит следующий срок</small></div>
      <div class="plfeel">${[['wet', 'Ещё влажный', 1], ['ok', 'В самый раз', .5], ['dry', 'Пересох', .06]].map(([feel, title, fill]) =>
        `<button type="button" class="glass press" data-feel="${feel}"><i style="--fill:${fill}"></i><b>${title}</b></button>`).join('')}</div>
      ${poured ? '' : sseg('ago', [['0', 'Сейчас'], ['1', 'Вчера'], ['2', 'Позавчера']], '0')}
      <button type="button" class="btn glass plfull" data-feel="">Полил, грунт не проверял</button>`, sheet => {
      bindSyBits(sheet, null, (_, value) => { ago = Number(value); });
      $$('[data-feel]', sheet).forEach(button => { button.onclick = () => {
        sent = true;
        closeSy();
        void act('water', { id: event, plant: plant.id, seen: plant.seen, feel: button.dataset.feel || null, days_ago: ago, exact: !!exact }, 'Полив записан', poured);
      }; });
      if (poured) syOnClose = () => { if (sent) return; play = null; dress(); toast('Полив не записан'); };
    });
  }
  function checkSheet(plant) {
    openSy(`<div class="syh">Какой грунт сейчас?<small>${TOUCH[plant.need]}</small></div><div class="plfeel two">
      <button type="button" class="glass press" data-check="wet"><i style="--fill:1"></i><b>Ещё влажный</b><small>Подождём</small></button>
      <button type="button" class="glass press" data-check="dry"><i style="--fill:.06"></i><b>Сухой</b><small>Пора полить</small></button></div>`, sheet => {
      $('[data-check=wet]', sheet).onclick = () => { closeSy(); void act('check', { id: crypto.randomUUID(), plant: plant.id, seen: plant.seen }, 'Срок сдвинут'); };
      $('[data-check=dry]', sheet).onclick = () => waterSheet(plant);
    });
  }
  function careNow(plant, kind) {
    const chore = plant.chores.find(item => item.kind === kind);
    if (chore.ready) void act('care', { id: crypto.randomUUID(), plant: plant.id, kind }, 'Записано');
    else toast(chore.rest ? 'Зимой растения отдыхают, подкормка с марта' : 'Рано. Следующий раз ' + shortDay(chore.next));
  }
  async function form(plant) {
    if (busy) return;
    if (!species) {
      busy = true;
      try { species = (await request('catalog')).species; } catch (error) { toast(error.message); return; } finally { busy = false; }
    }
    plantSheet({ plant, plants: state.plants, species,
      save: async values => {
        await request('save', values);
        if (!plant) { selected = values.id; tab = 'care'; go('plant'); }
        repaint();
        toast(plant ? 'Сохранено' : values.name + ' теперь с вами');
      },
      remove: () => confirmMore('Убрать растение?', plant.name + ' исчезнет у вас обоих', 'Убрать', async () => {
        await request('remove', { id: plant.id });
        selected = null;
        if (curId() === 'plant') pop(); else repaint();
        toast('Растение убрано');
      }) });
  }
  const check = (name, label, on) => `<label class="glass syq plcheck"><small>${label}</small><input type="checkbox" name="${name}"${on ? ' checked' : ''}></label>`;
  function homeForm() {
    const { home } = state;
    let place = { city: home.city, lat: home.lat, lon: home.lon };
    moreForm('Дом', moreField('Город', `<input name="city" value="${esc2(home.city)}" autocomplete="off" placeholder="Начни вводить">`) + '<div class="plfound" role="listbox" aria-label="Города"></div>'
      + moreInput('Температура дома, °C', 'temp', home.temp, 'type="number" min="10" max="35" step="0.5" required')
      + moreInput('Влажность, %', 'humidity', home.humidity ?? '', 'type="number" min="5" max="95" placeholder="Рассчитать по погоде"')
      + check('humidifier', 'Работает увлажнитель', home.humidifier), async data => {
      if (data.get('city').trim() !== place.city) throw Error('Выбери город из списка');
      await request('home', { ...place, temp: Number(data.get('temp')), humidity: data.get('humidity') ? Number(data.get('humidity')) : null, humidifier: data.has('humidifier') });
      repaint();
      toast('Сроки пересчитаны');
    }, { bind: el => {
      const input = el.elements.city, found = $('.plfound', el);
      let timer, cities = [], turn = 0;
      input.oninput = () => {
        clearTimeout(timer);
        const mine = ++turn, text = input.value.trim();
        found.replaceChildren();
        if (text.length < 2) return;
        timer = setTimeout(async () => {
          const answer = await request('cities', { q: text }).catch(() => null);
          if (mine !== turn || !el.isConnected) return;
          cities = answer?.cities || [];
          found.innerHTML = cities.length ? cities.map((city, index) => `<button type="button" class="chip" role="option" data-city="${index}">${esc2(city.name + (city.area ? ', ' + city.area : ''))}</button>`).join('')
            : `<p>${answer ? 'Такого города нет' : 'Поиск не ответил'}</p>`;
        }, 350);
      };
      found.onclick = event => {
        const city = cities[event.target.closest('[data-city]')?.dataset.city];
        if (!city) return;
        place = { city: city.name, lat: city.lat, lon: city.lon };
        input.value = city.name;
        found.replaceChildren();
      };
    } });
  }

  function click(event) {
    const button = event.target.closest('button');
    if (!button) return;
    const { dataset } = button, plant = current();
    if (skipClick && 'plantWater' in dataset) { skipClick = false; return; }
    if (event.isTrusted && button.matches('[data-plant],[data-plant-tap],[data-plant-pet],[data-plant-water],[data-plant-wet],[data-plant-care]')) sound.prepare();
    if (dataset.plant) { SUBS.plant = 'more'; PARENT.plant = 'plants'; selected = dataset.plant; tab = 'care'; go('plant'); }
    else if ('plantRetry' in dataset) { phase = 'idle'; void load(); repaint(); }
    else if ('plantAdd' in dataset) void form();
    else if ('plantHome' in dataset) homeForm();
    else if (!plant || busy || rise || foilStaging()) return;
    else if (dataset.look) { putOn(plant, dataset.look, dataset.v); $$(`[data-look="${dataset.look}"]`, plantScreen).forEach(item => item.setAttribute('aria-checked', item === button)); $(`[data-own="${dataset.look}"]`, plantScreen)?.parentElement.classList.remove('on'); if (part === 'style') below(); buzz(6); }
    else if ('plantRules' in dataset) rulesSheet();
    else if ('plantWater' in dataset) waterSheet(plant);
    else if ('plantWet' in dataset) checkSheet(plant);
    else if ('plantWhy' in dataset) whySheet(plant);
    else if ('plantHistory' in dataset) historySheet(plant);
    else if (dataset.plantCare) careNow(plant, dataset.plantCare);
    else if ('plantPet' in dataset || 'plantTap' in dataset) {
      const pet = 'plantPet' in dataset, kind = pet ? 'pet' : 'tap', box = $('.plfoil', card())?.getBoundingClientRect();
      // Нижняя половина карточки — горшок, верхняя — листья.
      const low = pet || !event.detail || !box || (event.clientY - box.top) / box.height > .47;
      atTop(kind, () => {
        // Жаждущему касание сил не даёт: листья остаются жёлтыми, пока не польют.
        const dry = !pet && until(plant) < 0;
        say(plant.id, pet ? 'Ещё немножко…' : dry ? 'Пить хочется…' : 'Я тут!', pet ? 'bliss' : dry ? '' : 'wonder', pet ? 2350 : dry ? 2600 : 1120);
        react(kind, low);
        if (pet) sound.effect('stroke');
        sound.voice(plant.id, kind);
        buzz(10);
      });
    }
  }
  plantScreen.addEventListener('input', event => {
    const { own } = event.target.dataset;
    if (!own || !current()) return;
    putOn(current(), own, event.target.value);
    $$(`[data-look="${own}"]`, plantScreen).forEach(item => item.setAttribute('aria-checked', 'false'));
    event.target.parentElement.classList.add('on');
  });
  $('#hAct').addEventListener('click', event => {
    if (!['plants', 'plant'].includes(curId())) return;
    event.stopImmediatePropagation();
    if (curId() === 'plant' ? current() : state) void form(curId() === 'plant' ? current() : undefined);
  }, true);
  let stopTilt = null, shown = null;
  new MutationObserver(() => {
    const box = card();
    if (box?.dataset.tilt) return;
    stopTilt?.();
    stopTilt = null;
    if (!box) return;
    box.dataset.tilt = '1';
    play = pour = null;
    dress();
    stopTilt = tiltCard(box, $('.plcard', box), { paint: (...pose) => paint(...pose), turns: shown !== selected ? -.5 : 0 });
    shown = selected;
    const root = $('.plbody', plantScreen);
    bind(root);
    arrange();
    fillStills(root);
    soon(1500);
  }).observe(plantScreen, { childList: true });
  new MutationObserver(() => {
    if (plantScreen.inert) { clearTimeout(evolveTimer); dismiss(); }
  }).observe(plantScreen, { attributes: true, attributeFilter: ['inert'] });
  // Свет в карточках списка медленно переливается, а после полива поднимается до нового уровня.
  const list = $('.screen[data-s="plants"]'), levels = new Map();
  let lit = 0, warming = 0;
  function shine() {
    const life = ++lit, grid = $('.plgrid', list);
    clearTimeout(warming);
    if (!grid || curId() !== 'plants') return;
    // Длинное название занимает не больше трёх строк, остаток сворачивается в многоточие.
    for (const name of $$('b.long', grid)) {
      const line = document.createRange(), over = () => { line.selectNodeContents(name); return line.getBoundingClientRect().bottom > name.getBoundingClientRect().bottom + 3; };
      while (name.textContent.includes(' ') && over()) name.textContent = name.textContent.replace(/ [^ ]*$/, '') + '…';
    }
    if (state.plants.some(plant => isLive(plant.matter))) warming = setTimeout(warm25D, 700);
    const cards = $$('.pltile', grid).map(place => {
      const id = place.dataset.plant, goal = parseFloat(place.style.getPropertyValue('--h')) / 100;
      return { place, canvas: $('.pllight', place), seed: seedOf(id), id, goal, level: levels.get(id) ?? goal };
    });
    let last = 0;
    const frame = now => {
      if (life !== lit || !grid.isConnected || curId() !== 'plants') return;
      const still = lightSlow() || Boolean($('#phone.calm'));
      if (!document.hidden && (still || now - last > 40)) {
        const step = Math.min(.1, (now - last) / 1000);
        last = now;
        for (const card of cards) {
          card.level = still || Math.abs(card.goal - card.level) < .003 ? card.goal : card.level + (card.goal - card.level) * step * 3;
          levels.set(card.id, card.level);
        }
        const seen = cards.filter(({ place }) => { const box = place.getBoundingClientRect(); return still || box.bottom > 0 && box.top < innerHeight; });
        const drawn = !seen.length || paintLight(seen, grid, still ? 0 : now / 1000);
        grid.classList.toggle('plain', !drawn);
        if (!drawn) return;
      }
      if (!still) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
  new MutationObserver(shine).observe(list, { childList: true, attributes: true, attributeFilter: ['class'] });
  new MutationObserver(() => {
    shine();
    if ($('#phone.calm') && (rise || play)) { dismiss(); soon(); }
  }).observe($('#phone'), { attributes: true, attributeFilter: ['data-pal', 'class'] });
  addEventListener('resize', shine);
  // Второй участник мог полить, пока экран был закрыт.
  const openScreen = go;
  go = id => { openScreen(id); if (id !== 'plant') { shown = null; play = pour = null; } if (id === 'plants') { fillStills($('.screen[data-s="plants"]')); void load(); } };
  document.addEventListener('visibilitychange', () => {
    if (curId() === 'plant' && document.hidden) dismiss();
    if (!document.hidden && ['plants', 'plant'].includes(curId())) void load().then(() => soon());
  });

  const dueToday = () => {
    if (!state?.plants?.length) return [];
    return state.plants
      .filter(due)
      .sort((a, b) => (until(a) ?? 0) - (until(b) ?? 0) || a.name.localeCompare(b.name, 'ru'))
      .map(plant => {
        const left = until(plant);
        const urgent = left !== null && left < 0;
        const lvl = (water(plant) ?? 10) / 100;
        return {
          id: plant.id,
          name: plant.name,
          title: (plant.kind === 'air' ? 'Намочить ' : 'Полить ') + accusativePlant(plant.name),
          subtitle: left === null ? 'Проверить грунт'
            : urgent ? 'Ждёт ' + days(-left) + ' · ' + amount(plant.volume)
            : 'Сегодня · ' + amount(plant.volume),
          urgent,
          img: portrait(plant, urgent ? 'thirst' : 'parched', urgent ? 0.65 : 0.42, urgent ? 0.50 : 0, lvl),
        };
      });
  };

  return {
    status() {
      if (!state) return 'Общий список';
      const now = state.plants.filter(due).length;
      if (now) return 'Проверить сегодня: ' + now;
      const next = Math.min(...state.plants.map(until));
      return state.plants.length ? next === 1 ? 'Полив завтра' : 'Полив через ' + days(next) : 'Общий список';
    },
    dueToday,
    preload() { if (phase === 'idle') void load(); },
    open(id, { fromPlan = false } = {}) {
      SUBS.plant = fromPlan ? 'plan' : 'more';
      PARENT.plant = fromPlan ? null : 'plants';
      selected = id;
      tab = 'care';
      if (!state) void load();
      go('plant');
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

const style = document.createElement('style');
style.textContent = `
  ${Object.entries(TONES).map(([name, tones]) => `.el-${name} { ${tones.map((tone, i) => `--e${i + 1}:${tone};`).join(' ')} }`).join(' ')}
  .pl-art { display:block; width:100%; height:100%; overflow:visible; }
  .pl-line { fill:none; stroke:#1a1230; stroke-width:3; stroke-linecap:round; }
  .pl-leaf { transform-origin:0 0; rotate:calc(var(--side)*var(--droop,0)*46deg); transition:rotate 1.4s cubic-bezier(.3,1.5,.5,1); }
  .pl-leaf.stiff { rotate:calc(var(--side)*var(--droop,0)*11deg); }
  .plgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(148px,1fr)); gap:10px; }
  #phone .pltile { position:relative; display:block; min-width:0; width:100%; height:128px; padding:0; border-radius:28px; overflow:hidden; color:var(--text); font:inherit; text-align:left; }
  .pltext { position:absolute; inset:0; text-shadow:0 1px 9px rgba(0,0,0,.55); display:flex; flex-direction:column; padding:13px 16px; }
  @media (max-width:479px) { .pltile:last-child:nth-child(odd) { grid-column:1/-1; } }
  #phone .pltext :is(b,small) { margin:0; overflow:hidden; color:inherit; }
  /* Монстрик занимает правый нижний угол: первая строка названия идёт над ним, остальные его обтекают. */
  .pltext b::before { content:''; float:right; width:55px; height:80px; shape-outside:inset(24px 0 0 0); }
  #phone .pltext b { display:block; max-height:3.6em; overflow-wrap:anywhere; font-size:17px; font-weight:650; line-height:1.2; letter-spacing:-.02em; } #phone .pltext small { margin-top:3px; font-size:13.5px; font-weight:600; line-height:1.35; }
  .pllight { position:absolute; inset:0; width:100%; height:100%; pointer-events:none; }
  #phone .pltext b.long { font-size:16px; letter-spacing:-.03em; }
  .plain .pltile { background:linear-gradient(0deg,color-mix(in srgb,var(--a2) 34%,transparent),color-mix(in srgb,var(--a3) 78%,transparent)) 0 100%/100% max(var(--h),8%) no-repeat,rgba(255,255,255,.05); }
  #phone .pltile.due > .pltext small { color:var(--a4); }
  .plstill { display:block; background-repeat:no-repeat; background-position:50% 30%; background-size:132% auto; opacity:0; transition:opacity .3s; }
  .plstill.pl25d { background-position:50% 62%; background-size:contain; }
  .plstill.on,.plstill:has(svg) { opacity:1; }
  #phone .pltile .plmini { position:absolute; right:6px; bottom:4px; width:64px; height:86px; pointer-events:none; background-size:contain,86% 18px; background-position:50% 100%,50% 100%; }
  #phone .pltile .plmini.pl25d { background-size:114px auto,86% 18px; background-position:50% -13px,50% 100%; }
  .plcard { --plate:rgba(12,13,20,.76); }
  .plbar { position:relative; height:8px; border-radius:9px; overflow:hidden; background:rgba(255,255,255,.14); }
  .plbar i { position:absolute; inset:0; border-radius:inherit; background:linear-gradient(90deg,var(--a2),var(--a3) 55%,var(--a4)); transform-origin:0 50%; transform:scaleX(var(--w)); transition:transform 1.5s .5s cubic-bezier(.2,.8,.2,1); }
  .plbar.low i { background:linear-gradient(90deg,#ff6a4a,#ffc46b); transform:scaleX(max(var(--w),.045)); }

  .plstage { position:relative; display:grid; grid-template-columns:minmax(0,1fr); place-items:center; padding:2px 0 16px; perspective:1000px; touch-action:pan-y; }
  .plcard { --tx:0; --ty:0; position:relative; width:${WIDTH}px; height:${HEIGHT}px; border-radius:38px; color:#fff; transform-style:preserve-3d; transform:rotateX(calc(var(--ty)*-11deg)) rotateY(calc(var(--tx)*17deg + var(--spin,0)*360deg)); }
  .plcard > * { position:relative; backface-visibility:hidden; -webkit-backface-visibility:hidden; }
  /* Свет за карточкой не выходит за экран: лишняя ширина рисовалась бы зря. */
  .plstage::before { content:''; position:absolute; left:calc(50% - min(280px,50vw/var(--k,1))); top:-70px; bottom:-50px; width:min(560px,100vw/var(--k,1)); pointer-events:none; background:radial-gradient(224px 40% at calc(50% - 56px) 40%,color-mix(in srgb,var(--a3) 42%,transparent),transparent),radial-gradient(224px 40% at calc(50% + 56px) 60%,color-mix(in srgb,var(--a1) 38%,transparent),transparent); }
  .plcard > :is(.pledge,.plfoil,.plglare) { position:absolute; inset:0; border-radius:inherit; pointer-events:none; }
  .pledge { background:linear-gradient(160deg,color-mix(in srgb,var(--a3) 34%,#141520),#0b0c12 45%,color-mix(in srgb,var(--a1) 30%,#0c0d14)); transform:translateZ(-9px); box-shadow:0 24px 54px rgba(0,0,0,.62),0 0 56px color-mix(in srgb,var(--a2) 22%,transparent); }
  .pledge::before { content:''; position:absolute; inset:0; border-radius:inherit; background:inherit; filter:brightness(.8); transform:translateZ(4px); }
  .pledge { transform-style:preserve-3d; }
  .plfoil { overflow:hidden; background:radial-gradient(85% 65% at 50% 38%,color-mix(in srgb,var(--a3) 18%,#12131d),#08080c 72%); box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--a3) 22%,rgba(255,255,255,.14)); }
  .plfoil:has(> .plfilm) { background:none; box-shadow:none; }
  .plcard:not([data-turned]) > .plback { display:none; }
  .plfilm { display:block; width:100%; height:100%; }
  .pl-25d { width:100%; height:100%; object-fit:contain; object-position:50% 48%; filter:drop-shadow(0 12px 24px rgba(0,0,0,.55)); animation:pl-breathe 3.6s ease-in-out infinite; }
  .pl-25d.pet { animation:pl-pet .7s; }
  .plcard > .plback { position:absolute; inset:0; display:grid; place-items:center; border-radius:inherit; overflow:hidden; transform:rotateY(180deg) translateZ(10px); color:rgba(255,255,255,.9); background:radial-gradient(60% 44% at 50% 50%,color-mix(in srgb,var(--e2) 80%,#fff),transparent),repeating-linear-gradient(118deg,#ff9ad8 0,#b9a2ff 14%,#7fe9ff 27%,var(--e1) 38%,var(--e2) 50%,#ff9ad8 62%); box-shadow:inset 0 0 0 10px rgba(29,29,54,.84),inset 0 0 0 11px rgba(255,255,255,.6); }
  .plback svg { width:120px; height:120px; filter:drop-shadow(0 6px 18px rgba(20,8,70,.5)); }
  .pllevel { position:absolute!important; left:10px; top:10px; z-index:1; display:grid; place-content:center; justify-items:center; width:50px; height:50px; border-radius:50%; background:var(--plate); transform:translate(calc(var(--tx)*7px),calc(var(--ty)*5px)) translateZ(40px); }
  .pllevel::before { content:''; position:absolute; inset:4px; border-radius:50%; background:conic-gradient(var(--e1) calc(var(--share)*1turn),rgba(255,255,255,.16) 0); -webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px)); mask:radial-gradient(closest-side,transparent calc(100% - 3.5px),#000 calc(100% - 3px)); }
  .pllevel b { font-size:20px; font-weight:700; line-height:1; } .pllevel small { font-size:10px; line-height:1; color:rgba(255,255,255,.75); }
  .plstars { position:absolute!important; right:14px; top:14px; z-index:1; display:flex; gap:2px; padding:7px 9px; border-radius:99px; background:var(--plate); transform:translate(calc(var(--tx)*5px),calc(var(--ty)*4px)) translateZ(30px); }
  .plstars svg { width:14px; height:14px; }
  #phone .plscene { display:block; width:100%; height:300px; padding:40px 0 14px; border:0; background:none; box-shadow:none; color:#fff; overflow:visible; transform-style:preserve-3d; }
  .plscene .pl-art { position:relative; filter:saturate(calc(1 - var(--droop,0)*.4)); backface-visibility:hidden; -webkit-backface-visibility:hidden; }
  .plcard > .plplates { position:absolute; left:14px; right:14px; bottom:14px; }
  .plplates { display:grid; grid-template-columns:minmax(0,1fr); gap:4px; transform-style:preserve-3d; transform:translate(calc(var(--tx)*4px),calc(var(--ty)*3px)) translateZ(14px); }
  .plplates > .plname { transform:translate(calc(var(--tx)*4px),calc(var(--ty)*3px)) translateZ(20px); }
  /* Тень не следит за наклоном: иначе плашки перерисовываются на каждом кадре и карточка дёргается. */
  .plplates > .plname,.pllevel,.plstars { box-shadow:0 7px 16px rgba(20,10,60,.30); }
  .plplates > .plname, .plhp > * { border-radius:20px; background:var(--plate); }
  .plname { height:60px; padding:7px 16px; }
  .plname b { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:23px; font-weight:600; letter-spacing:-.03em; line-height:1.15; }
  .plname p { margin:1px 0 0; font-size:13.5px; line-height:1.35; color:rgba(255,255,255,.84); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .plhp { display:grid; grid-template-columns:48px 1fr 64px; gap:4px; height:38px; }
  .plhp > * { display:grid; align-items:center; padding:0 14px; } .plhp > :is(:first-child,b) { place-items:center; padding:0; }
  .plhp svg { width:20px; height:20px; color:#9adcff; }
  .plhp .plbar { height:10px; }
  .plhp b { font-size:15.5px; font-weight:700; font-variant-numeric:tabular-nums; }
  .plcard > .plglare { overflow:hidden; transform:translateZ(17px); }
  /* Полоса занимает только себя и едет готовым слоем, без перерисовки. */
  .plglare::before { content:''; position:absolute; left:calc(50% - 170px); top:-45%; width:340px; height:190%; background:linear-gradient(90deg,transparent,rgba(168,240,255,.18) 29%,rgba(255,255,255,.38) 46%,rgba(255,152,220,.20) 62%,rgba(255,222,130,.14) 75%,transparent); will-change:transform,opacity; transform:translate(calc(var(--tx)*${Math.round(WIDTH * 2.2 * .48)}px),calc(var(--ty)*${Math.round(HEIGHT * 2.2 * .22)}px)) rotate(22deg); opacity:calc(.28 + max(var(--tx),0 - var(--tx))*.72); }

  .plbody { position:relative; z-index:1; display:grid; grid-template-columns:minmax(0,1fr); gap:12px; }
  .plbody .syseg { margin:0; }
  .plgrow { padding:14px 16px; border-radius:24px; }
  .plgrow > div:first-child { display:flex; align-items:baseline; justify-content:space-between; gap:12px; }
  .plgrow b { font-size:19px; font-weight:600; letter-spacing:-.02em; } .plgrow span { font-size:14px; font-weight:600; font-variant-numeric:tabular-nums; white-space:nowrap; }
  .plgrow p { margin:9px 0 0; font-size:13.5px; line-height:1.45; color:var(--muted); }
  .plxp { height:10px; margin-top:10px; border-radius:9px; overflow:hidden; background:rgba(255,255,255,.12); }
  .plxp i { display:block; height:100%; border-radius:inherit; background:linear-gradient(90deg,#a9e34b,#e6ff9a); transform:scaleX(var(--w)); transform-origin:0 50%; }
  .plpath { display:flex; gap:9px; margin:12px -16px 0; padding:3px 16px 8px; overflow-x:auto; scrollbar-width:none; }
  .plpath::-webkit-scrollbar { display:none; }
  .plpath > div { position:relative; flex:0 0 112px; padding-bottom:10px; border-radius:20px; overflow:hidden; background:rgba(255,255,255,.07); text-align:center; }
  .plpath .plstill { height:122px; margin-bottom:8px; }
  .plpath b { position:absolute; left:7px; top:7px; display:grid; place-items:center; min-width:26px; height:26px; border-radius:99px; background:rgba(29,29,54,.84); color:#fff; font-size:12.5px; }
  .plpath span { display:block; padding:0 6px; font-size:12.5px; font-weight:600; line-height:1.25; }
  .plpath .later .plstill { filter:grayscale(1) brightness(.4); } .plpath .later span { color:var(--muted); }
  .plpath .epic { box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--aura,#b8ff8a) 45%,transparent); }
  .plpath .now { box-shadow:0 0 0 2px var(--a3); }
  .phone .head .tt { transition:opacity .2s; }
  .phone:has(.screen.on:is([data-s="plants"],[data-s="plant"]).away) .head .tt { opacity:0; }
  .plslot .plstage { scale:var(--k,1); transform-origin:50% 0; }
  .plslot .plstage.set { transition:scale .35s cubic-bezier(.2,.8,.2,1); }
  .plburst span { position:absolute; width:22px; left:-11px; top:34px; color:#fffbd0;
    animation:pl-float 1s calc(.09s + var(--i)*.12s) both; filter:drop-shadow(0 1px 5px currentColor); }
  .plburst span svg { display:block; width:100%; fill:currentColor; }
  .plstage[data-action=pet] .plburst span { color:#ff91b5; }
  @keyframes pl-float {
    from { opacity:0; transform:translateX(calc(var(--side)*54px)) scale(.15); }
    28% { opacity:1; transform:translate(calc(var(--side)*88px),-32px) rotate(calc(var(--side)*12deg)) scale(1.12); }
    to { opacity:0; transform:translate(calc(var(--side)*(110px + var(--i)*6px)),-132px) rotate(calc(var(--side)*-22deg)) scale(.55); }
  }
  .screen[data-s="plant"] { overflow-x:hidden; } .screen[data-s="plant"].looking { overflow:hidden; }
  .plstage:has(.plcard.epic) { padding-top:24px; } .looking .plstage:has(.plcard.epic) { padding-top:12px; }
  .looking .plact { display:none; }
  .looking .pllook { margin-inline:-6px; padding:6px 6px 24px; overflow-y:auto; overscroll-behavior:contain; scrollbar-width:none; -webkit-mask:linear-gradient(#0000,#000 10px,#000 calc(100% - 28px),#0000); mask:linear-gradient(#0000,#000 10px,#000 calc(100% - 28px),#0000); }
  .pllook { align-content:start; display:grid; grid-template-columns:minmax(0,1fr); gap:16px; margin-top:12px; }
  .plfaces { display:grid; grid-template-columns:repeat(auto-fill,minmax(74px,1fr)); gap:8px; }
  .plfaces button { min-width:0; text-align:center; padding:0 2px 8px; border:0; border-radius:18px; overflow:hidden; font:inherit; font-size:12px; font-weight:500; color:var(--text); background:rgba(255,255,255,.07); }
  .plfaces.shapes button { padding-top:9px; } .plfaces.shapes svg { display:block; width:50px; height:40px; margin:0 auto 4px; fill:none; stroke:currentColor; stroke-width:2; stroke-linejoin:round; stroke-linecap:round; }
  .plfaces .mug { height:62px; margin-bottom:6px; background-position:50% 59%; background-size:300% auto; }
  .plfaces span { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .plstyles { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
  .plstyles button { min-width:0; padding:0 0 10px; border:0; border-radius:22px; overflow:hidden; font:inherit; font-size:14px; font-weight:500; text-align:center; color:var(--text); background:rgba(255,255,255,.07); }
  .plstyles .plstill { height:122px; margin-bottom:9px; background-size:auto 143%; background-position:50% 4%; }
  .plstyles .plstill.pl25d { background-size:auto 122%; background-position:50% 58%; }
  .plstyles [aria-checked=true] { background:color-mix(in srgb,var(--a3) 26%,transparent); box-shadow:inset 0 0 0 2px var(--a3); }
  .plswatches { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
  .plswatches button { min-width:0; text-align:center; padding:0; border:0; border-radius:18px; font:inherit; font-size:12.5px; font-weight:500; color:var(--text); background:none; }
  .plswatches button i { display:block; height:58px; margin-bottom:6px; border-radius:18px; }
  .pltints { display:flex; flex-wrap:wrap; gap:10px; }
  .pltints button { width:44px; height:44px; padding:0; border:0; border-radius:50%; background:none; } .pltints i { display:block; height:100%; border-radius:50%; }
  .plown { position:relative; display:block; width:44px; height:44px; border-radius:50%; background:conic-gradient(#ff6b6b,#ffd166,#7ddf8a,#5ab8ff,#b07cff,#ff6b6b); }
  .plswatches .plown { width:auto; height:58px; border-radius:18px; background:linear-gradient(100deg,#ff6b6b,#ffd166,#7ddf8a,#5ab8ff,#b07cff); }
  .plown input { position:absolute; inset:0; width:100%; height:100%; opacity:0; cursor:pointer; }
  .plfaces [aria-checked=true] { background:color-mix(in srgb,var(--a3) 26%,transparent); box-shadow:inset 0 0 0 2px var(--a3); }
  :is(.plswatches,.pltints) [aria-checked=true] i, .plown.on { box-shadow:0 0 0 2.5px var(--bg,#121118),0 0 0 5px var(--a3); }
  .pllook button:focus-visible, .plown:focus-within { outline:2px solid var(--a4); outline-offset:3px; }
  .plmoves { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
  #phone .plwater { width:100%; touch-action:pan-y; user-select:none; -webkit-user-select:none; -webkit-touch-callout:none; display:flex; align-items:center; justify-content:center; gap:12px; height:64px; border-radius:24px; }
  .plwater svg { width:26px; height:26px; }
  .plwater span { text-align:left; }
  .plwater :is(b,small) { display:block; line-height:1.25; }
  .plwater b { font-size:17px; } .plwater small { font-size:12.5px; font-weight:500; opacity:.8; }
  #phone .plmove { display:flex; align-items:center; gap:10px; min-width:0; min-height:62px; padding:9px 11px; border-radius:22px; text-align:left; color:var(--text); }
  .plmove .ic { flex:none; display:grid; place-items:center; width:36px; height:36px; border-radius:13px; background:rgba(255,255,255,.08); color:var(--muted); }
  .plmove .ic svg { width:20px; height:20px; }
  .plmove > span:last-child { min-width:0; }
  .plmove :is(b,small) { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .plmove b { font-size:14.5px; font-weight:600; } .plmove small { font-size:12px; color:var(--muted); }
  .plmove.ready .ic { background:color-mix(in srgb,var(--a3) 30%,transparent); color:var(--a4); }
  .plmove.ready small { color:var(--a4); }
  .plmove.wait b { color:var(--muted); }
  .plmove.pet { grid-column:1/-1; }
  .plmove.pet .ic { color:var(--a4); background:color-mix(in srgb,var(--a3) 24%,transparent); }

  .plcard.epic .plfoil { overflow:hidden; }
  .plstars.epic { padding:8px 12px; font-size:12.5px; font-weight:700; line-height:1; color:#0d0d1e; background:linear-gradient(100deg,#fff,var(--aura) 55%,#fff) 0/220% 100%; box-shadow:0 0 18px color-mix(in srgb,var(--aura) 60%,transparent); animation:pl-sheen 3.4s linear infinite; }
  .plcard.epic ~ .plgains { --edge:var(--aura); }
  .plgains { position:absolute; left:12px; right:12px; top:62px; z-index:5; display:flex; flex-wrap:wrap; justify-content:center; gap:6px; pointer-events:none; }
  .plgains span { padding:6px 12px; border-radius:99px; background:rgba(29,29,54,.93); color:#fff; font-size:14.5px; font-weight:600; animation:pl-gain 2.600s calc(var(--i)*.28s) both; }
  .plgains b { margin-left:7px; color:#d8ff9a; }
  .plburst { position:absolute; left:50%; top:180px; z-index:4; pointer-events:none; }
  .plburst i { position:absolute; width:var(--s); height:var(--s); margin:calc(var(--s)/-2); background:#fffbd0; clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%); animation:pl-burst var(--t) cubic-bezier(.1,.7,.3,1) both; }
  .plstage.quake { animation:pl-quake 3s linear both; }
  .plbar.pour { overflow:visible; } .plbar.pour i { transition:none; }
  .plbar s { position:absolute; top:-4px; bottom:-4px; display:none; border-radius:7px; background:rgba(198,255,106,.4); box-shadow:0 0 0 2px #d8ff9a; }
  .plbar.pour s { display:block; }
  @keyframes pl-gain { 0% { opacity:0; transform:translateY(20px) scale(.8); } 12%,78% { opacity:1; transform:none; } 100% { opacity:0; transform:translateY(-22px); } }
  @keyframes pl-sheen { to { background-position:-220% 0; } }
  @keyframes pl-burst { 0% { transform:scale(0); } 20% { transform:translate(calc(var(--x)*.4),calc(var(--y)*.4)) scale(1.2); } 100% { transform:translate(var(--x),var(--y)) rotate(90deg) scale(0); } }
  @keyframes pl-quake { 0%,30%,100% { transform:none; } 45% { transform:translate(1px,-1px); } 55% { transform:translate(-2px,1px); } 65% { transform:translate(2px,2px); } 75% { transform:translate(-3px,-1px); } 82% { transform:translate(3px,2px); } 90% { transform:translate(-4px,2px); } 96% { transform:translate(4px,-3px); } }
  @keyframes pl-sway { 50% { transform:rotate(calc(var(--side)*2.4deg)); } }
  @keyframes pl-blink { 0%,94%,100% { transform:none; } 97% { transform:scaleY(.08); } }
  @keyframes pl-pet { 20% { transform:rotate(-3deg) scale(1.04,.97); } 45% { transform:rotate(3deg) scale(.98,1.04); } 70% { transform:rotate(-1.5deg); } }
  @keyframes pl-breathe { 50% { transform:translateY(-3px); } }
  .screen.on .plscene .pl-leaf { animation:pl-sway 4.4s calc(var(--n)*-.63s) infinite ease-in-out; }
  .screen.on .plscene .pl-eye { animation:pl-blink 4.8s infinite; }
  .plscene .pl-body { transform-origin:100px 210px; }
  .plscene .pet .pl-body { animation:pl-pet .7s; }
  .calm :is(.pl-leaf,.pl-eye,.pl-art,.pl-body,.plstars.epic,.plstage,.plgains span,.plburst span) { animation:none!important; }

  .plfeel { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-bottom:12px; }
  .plfeel.two { grid-template-columns:1fr 1fr; }
  #phone .plfeel button { display:grid; justify-items:center; align-content:center; gap:2px; min-height:126px; padding:12px 6px; border-radius:22px; color:var(--text); }
  .plfeel i { width:44px; height:52px; margin-bottom:8px; background:linear-gradient(0deg,#5ab4ff calc(var(--fill)*100%),rgba(255,255,255,.16) 0); -webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 44 52'%3E%3Cpath d='M22 1C35 16 42 25 42 34a20 17 0 0 1-40 0C2 25 9 16 22 1Z'/%3E%3C/svg%3E") center/contain no-repeat; mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 44 52'%3E%3Cpath d='M22 1C35 16 42 25 42 34a20 17 0 0 1-40 0C2 25 9 16 22 1Z'/%3E%3C/svg%3E") center/contain no-repeat; }
  .plfeel :is(b,small) { text-align:center; } .plfeel b { font-size:13.5px; font-weight:600; } .plfeel small { font-size:12px; color:var(--muted); }
  /* На телефоне шторка не размывает фон: яркая карточка просвечивала бы сквозь текст. */
  #phone:has(.screen.on:is([data-s="plants"],[data-s="plant"])) #sySheet { background-color:#11131b!important; }
  .plfull { width:100%; margin-top:12px; }
  .rw.plwhy { grid-template-columns:1fr auto; }
  .rw.plwhy em { font-style:normal; font-size:14.5px; font-weight:500; font-variant-numeric:tabular-nums; }
  .plfound { display:flex; flex-wrap:wrap; gap:6px; }
  .plfound .chip { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .plfound p, .plnote { margin:0 6px; font-size:13px; color:var(--muted); }

  .pladd { display:grid; gap:14px; }
  .plhead { display:flex; align-items:center; gap:12px; }
  .plhead > div:last-child { flex:1; min-width:0; }
  .plhead h2 { margin:0; font-size:22px; font-weight:600; letter-spacing:-.03em; }
  .plhead p { margin:1px 0 0; font-size:13.5px; color:var(--muted); }
  .plface { flex:none; width:84px; height:84px; border-radius:24px; overflow:hidden; } .plface .plstill { height:100%; }
  .plsteps { display:flex; gap:5px; margin:10px 0 0; padding:0; list-style:none; }
  .plsteps li { flex:1; height:4px; border-radius:4px; background:rgba(255,255,255,.14); }
  .plsteps li.on { background:var(--a3); }
  .plstep { display:grid; gap:18px; }
  .plfield h3 { display:flex; justify-content:space-between; margin:0 4px 9px; font-size:13.5px; font-weight:500; color:var(--muted); }
  .plfield output { font-size:15px; font-weight:600; color:var(--text); }
  .plinput { width:100%; height:50px; padding:0 16px; border:0; border-radius:18px; font:inherit; font-size:16px; color:var(--text); background:rgba(255,255,255,.08); box-shadow:inset 0 0 0 1px rgba(255,255,255,.1); }
  .plinput::placeholder { color:var(--faint); }
  .plinput:focus { outline:0; box-shadow:inset 0 0 0 1.5px var(--a3); }
  .plchips { display:flex; flex-wrap:wrap; gap:7px; margin-bottom:9px; }
  .plchips .chip { height:40px; padding:0 14px; }
  .pltiles { display:grid; gap:8px; }
  .pltiles.two { grid-template-columns:1fr 1fr; } .pltiles.three { grid-template-columns:repeat(3,1fr); } .pltiles.five { grid-template-columns:repeat(5,1fr); gap:6px; }
  .pltiles button { display:grid; place-items:center; align-content:center; gap:5px; min-width:0; min-height:50px; padding:8px 4px; border:0; border-radius:18px; font:inherit; font-size:14px; color:var(--text); background:rgba(255,255,255,.07); transition:background .2s,box-shadow .2s; }
  .pltiles.five button { min-height:70px; font-size:11.5px; }
  .pltiles svg { width:23px; height:23px; }
  .pladd [role=radio][aria-checked=true], .plkinds [aria-pressed=true] { color:var(--text); background:color-mix(in srgb,var(--a3) 26%,transparent); box-shadow:inset 0 0 0 1.5px var(--a3); }
  .pladd button:focus-visible { outline:2px solid var(--a4); outline-offset:2px; }
  .plrange { appearance:none; width:100%; height:44px; margin:0; background:none; touch-action:pan-y; }
  .plrange::-webkit-slider-runnable-track { height:8px; border-radius:8px; background:linear-gradient(90deg,var(--a3),var(--a2)); }
  .plrange::-moz-range-track { height:8px; border-radius:8px; background:linear-gradient(90deg,var(--a3),var(--a2)); }
  .plrange::-webkit-slider-thumb { appearance:none; width:30px; height:30px; margin-top:-11px; border-radius:50%; background:#fff; box-shadow:0 3px 12px rgba(0,0,0,.45); }
  .plswitches { border-radius:22px; padding:2px 14px; }
  .pltoggle { display:flex; align-items:center; justify-content:space-between; width:100%; min-height:52px; padding:0; border:0; font:inherit; font-size:15px; color:var(--text); background:none; }
  .pltoggle + .pltoggle { border-top:1px solid rgba(255,255,255,.08); }
  .pltoggle i { width:46px; height:28px; border-radius:99px; background:radial-gradient(circle at 14px 50%,#fff 10px,transparent 10.6px) rgba(255,255,255,.14); }
  .pltoggle[aria-checked=true] i { background:radial-gradient(circle at 32px 50%,#fff 10px,transparent 10.6px) var(--a3); }
  .plkinds { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin-top:2px; }
  .plkinds button { min-width:0; padding:8px 4px 10px; border:0; border-radius:20px; font:inherit; font-size:12px; line-height:1.25; text-align:center; color:var(--text); background:rgba(255,255,255,.06); }
  .plkinds .plstill { height:88px; margin-bottom:6px; border-radius:15px; } .plkinds svg { height:88px; }
  .plkinds span { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; width:100%; min-height:30px; text-align:center; }
  .plvoice { --level:0; display:flex; align-items:center; gap:14px; }
  .plvoice button { position:relative; flex:none; display:grid; place-items:center; width:68px; height:68px; border:0; border-radius:50%; color:#1a0d08; background:linear-gradient(135deg,var(--a4),var(--a3) 55%,var(--a2)); }
  .plvoice button::before { content:''; position:absolute; inset:0; z-index:-1; border-radius:50%; background:var(--a3); opacity:.35; transform:scale(calc(1 + var(--level)*.5)); transition:transform .12s; }
  .plvoice svg { width:28px; height:28px; }
  .plvoice:is([data-state=requesting],[data-state=transcribing]) button { opacity:.6; }
  .plvoice p { margin:0; min-width:0; } .plvoice :is(b,small) { display:block; }
  .plvoice b { font-size:16.5px; font-weight:600; } .plvoice small { margin-top:2px; font-size:13px; line-height:1.35; color:var(--muted); }
  #phone .plkind { display:flex; align-items:center; justify-content:space-between; width:100%; min-height:58px; padding:8px 16px; border-radius:20px; text-align:left; color:var(--text); }
  .plkind :is(b,small) { display:block; } .plkind small { font-size:12px; color:var(--muted); } .plkind svg { width:18px; height:18px; }
  .plnav { display:grid; grid-template-columns:auto 1fr; gap:8px; position:sticky; z-index:2; bottom:0; margin:0 -16px; padding:14px 16px 0; background:linear-gradient(transparent,#121118 26%); box-shadow:0 24px 0 #121118; }
  .plmore > :not(summary) { margin-top:14px; }
  .plmore summary { min-height:44px; display:flex; align-items:center; padding:0 6px; font-size:14px; font-weight:600; color:var(--a4); cursor:pointer; }
  .plmore summary::after { content:'+'; margin-left:auto; font-size:20px; }
  .plmore[open] summary::after { content:'−'; }
  .more-form .plcheck { display:flex; flex-direction:row; align-items:center; justify-content:space-between; min-height:52px; }
  .more-form .plcheck input { appearance:none; flex:none; width:46px; height:28px; margin:0; border-radius:999px; cursor:pointer; background:radial-gradient(circle at 14px 50%,#fff 10px,transparent 10.6px) rgba(255,255,255,.14); }
  .more-form .plcheck input:checked { background:radial-gradient(circle at 32px 50%,#fff 10px,transparent 10.6px) var(--a3); }
  .more-form .plcheck input:focus-visible { outline:2px solid var(--a4); outline-offset:2px; }
  /* ── Растения в карточке повестки «Плана» (.agc) ── */
  .agc.has-plant-buddy { min-height:122px; overflow:hidden; }
  .agc.has-plant-buddy .ag-plant { padding-right:96px; }
  .agc.has-plant-buddy.one-plant .ev:last-of-type { padding-right:94px; }
  .ag-plant { position:relative; display:grid; grid-template-columns:42px 50px 1fr; align-items:center; width:100%; padding:11px 12px 11px 0; border:0; border-radius:20px; background:none; color:var(--text); font:inherit; text-align:left; cursor:pointer; -webkit-tap-highlight-color:transparent; transition:background .25s,opacity .25s; }
  .ag-plant:hover { background:rgba(255,255,255,.04); }
  .ag-plant:active { opacity:.76; }
  .ag-plant:focus-visible { outline:none; box-shadow:inset 0 0 0 2px color-mix(in srgb,var(--a3) 65%,transparent); }
  .ag-pchk { justify-self:center; width:26px; height:26px; border-radius:50%; display:grid; place-items:center; position:relative; z-index:1; background:var(--ink); color:#8de2ff; box-shadow:inset 0 0 0 1.5px rgba(141,226,255,.72),0 0 12px rgba(102,202,255,.28); }
  .ag-plant.urgent .ag-pchk { color:var(--a4); box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--a3) 86%,transparent),0 0 14px color-mix(in srgb,var(--a3) 38%,transparent); }
  .ag-pchk svg { width:13px; height:13px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
  .ag-ptag { font-size:12.5px; font-weight:600; color:var(--muted); }
  .ag-plant.urgent .ag-ptag { color:var(--a4); }
  .ag-ptxt { display:block; min-width:0; overflow-wrap:anywhere; }
  .ag-ptxt b { display:block; font-size:15.5px; font-weight:600; line-height:1.25; color:var(--text); }
  .ag-ptxt small { display:block; margin-top:1px; font-size:12.5px; color:var(--faint); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .ag-plant.urgent .ag-ptxt small { color:color-mix(in srgb,var(--a4) 76%,var(--muted)); }

  .agc-plant-buddy { position:absolute; right:6px; bottom:2px; z-index:3; width:90px; height:90px; padding:0; border:0; background:none; cursor:pointer; -webkit-tap-highlight-color:transparent; }
  .agc-plant-buddy::before { content:''; position:absolute; inset:6px -4px -8px; background:radial-gradient(ellipse 34% 8% at 50% 82%,rgba(0,0,0,.72),transparent),radial-gradient(ellipse 68% 58% at 52% 72%,rgba(141,226,255,.18),transparent 66%); pointer-events:none; }
  .agc-plant-buddy.urgent::before { background:radial-gradient(ellipse 34% 8% at 50% 82%,rgba(0,0,0,.72),transparent),radial-gradient(ellipse 70% 60% at 52% 72%,color-mix(in srgb,var(--a3) 28%,transparent),transparent 66%); }
  .agc-plant-buddy img { position:relative; display:block; width:100%; height:100%; object-fit:contain; object-position:50% 100%; transform-origin:50% 92%; animation:agc-plant-sigh 3.8s ease-in-out infinite; pointer-events:none; }
  .agc-plant-buddy:active img { transform:scale(.93); }
  .agc-plant-buddy:focus-visible { outline:2px solid var(--a4); outline-offset:2px; border-radius:20px; }
  .agc-plant-more { position:absolute; right:4px; top:6px; padding:2px 6px; border-radius:99px; background:rgba(16,15,24,.84); box-shadow:inset 0 0 0 1px rgba(255,255,255,.18); color:var(--a4); font-size:11px; font-weight:700; line-height:1.2; font-variant-numeric:tabular-nums; pointer-events:none; }
  @keyframes agc-plant-sigh {
    0%,100% { transform:translateY(0) rotate(-1.6deg) scale(1,1); }
    48% { transform:translateY(1.5px) rotate(1.4deg) scale(1.025,.97); }
  }
  .calm :is(.pl-leaf,.pl-eye,.pl-art,.pl-body,.plstars.epic,.plstage,.plgains span,.plburst span,.agc-plant-buddy img) { animation:none!important; transition:none!important; }
  .calm .plbar i { transition:none; }
  .calm .plburst { display:none; }
  @media (min-width:800px) { .screen[data-s="plant"] .plbody { max-width:560px; margin-inline:auto; } }
`;
document.head.append(style);
