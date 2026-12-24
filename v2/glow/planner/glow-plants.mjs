import { getModuleHost } from './runtime-session.js';
import { confirmMore, moreEmpty, moreField, moreForm, moreInput, moreList, moreRow, repaintMore } from './glow-more-ui.mjs';

ic.leaf = I('<path d="M5 19C3.5 10 9 4.5 20 4c.5 10-4.5 16-13 14.5"/><path d="M4 21c1.5-5 4.5-8.5 9.5-11"/>');
const drop = I('<path d="M12 3.5c3.8 4.3 6 7.3 6 10.3a6 6 0 0 1-12 0c0-3 2.2-6 6-10.3Z"/>');
const glyphs = {
  moist: I('<path d="M12 21V9M12 13C7 13 4.5 10.5 4 6c4.5 0 7.5 2.5 8 7ZM12 10.5c.5-4 3-6.5 7.5-7 0 4.5-2.5 7-7.5 7Z"/><path d="M8 21h8"/>'),
  top: ic.leaf,
  dry: I('<path d="M12 21C7 19 4 15.5 4 11.5c3 .5 5 2 6 4-1-4-.5-8 2-11.5 2.5 3.5 3 7.5 2 11.5 1-2 3-3.5 6-4 0 4-3 7.5-8 9.5Z"/>'),
  cactus: I('<path d="M9.5 21V6.5a2.5 2.5 0 0 1 5 0V21M9.5 15H7a2.5 2.5 0 0 1-2.5-2.5V10M14.5 13H17a2.5 2.5 0 0 0 2.5-2.5V8M7 21h10"/>'),
};
const LIGHT = [['sun', 'Прямое солнце'], ['bright', 'Светло, без солнца'], ['half', 'Полутень'], ['dark', 'Далеко от окна'], ['lamp', 'Под фитолампой']];
const SOIL = [['plain', 'Обычный'], ['airy', 'Рыхлый, с перлитом'], ['gritty', 'Для кактусов'], ['bark', 'Кора']];
const FILL = [['small', 'Маленький для горшка'], ['normal', 'По размеру'], ['tight', 'Корням тесно']];
const FEEL = { wet: 'грунт был влажный', ok: 'в самый раз', dry: 'пересох' };
const TOUCH = { moist: 'Полей, когда верх грунта чуть подсох', top: 'Полей, когда сухо на глубине двух фаланг', dry: 'Полей, когда сухо до дна. Проверь деревянной палочкой' };
const WHY = { pot: 'Горшок', fill: 'Размер куста', soil: 'Грунт', light: 'Свет сейчас', air: 'Воздух', rest: 'Зимний покой', marks: 'Твои отметки' };
const errors = { plant_name: 'Напиши название', plant_species: 'Выбери вид из списка', plant_invalid: 'Проверь поля', plant_missing: 'Растение уже убрали',
  plant_date_order: 'Есть более поздняя запись', plant_water_first: 'Сначала отметь полив', plant_city_unavailable: 'Город не нашёлся, попробуй позже' };

const gap = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
const shortDay = day => Number(day.slice(8)) + ' ' + MONS[Number(day.slice(5, 7)) - 1];
const days = count => count + ' ' + fnPl(count, 'день', 'дня', 'дней');
const plain = text => text.toLocaleLowerCase('ru').replaceAll('ё', 'е');
const amount = ml => ml == null ? 'Замочи на 20–30 минут' : ml < 1000 ? ml + ' мл' : (ml / 1000).toLocaleString('ru', { maximumFractionDigits: 1 }) + ' л';
const range = plant => plant.from === plant.to ? shortDay(plant.due) : plant.from.slice(0, 7) === plant.to.slice(0, 7)
  ? Number(plant.from.slice(8)) + '–' + shortDay(plant.to) : shortDay(plant.from) + ' – ' + shortDay(plant.to);

export function connectPlants() {
  let host, state = null, species = null, phase = 'idle', loading = null, busy = false, selected = null;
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
  HEAD.plant = () => current() ? ['', current().name, 'gear', 'Изменить растение'] : ['', 'Растение'];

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
    if (answer.plants) { state = answer; phase = 'ready'; }
    return answer;
  }
  const repaint = () => { for (const id of ['plants', 'plant', 'more']) if (curId() === id) repaintMore(id); };
  function load() {
    loading ||= request('list').catch(() => { phase = 'error'; }).finally(() => { loading = null; repaint(); });
    if (phase === 'idle') phase = 'loading';
    return loading;
  }
  const until = plant => plant.due ? gap(state.today, plant.due) : null;
  const when = plant => {
    const left = until(plant);
    return left === null ? 'Проверь грунт' : left < 0 ? 'Пора полить' : left === 0 ? 'Сегодня' : left === 1 ? 'Завтра' : 'Через ' + days(left);
  };
  const glyph = plant => glyphs[plant.kind === 'cactus' ? 'cactus' : plant.need].replace('<svg', '<svg class="glyph"');
  const water = plant => plant.last ? Math.max(0.04, 1 - plant.progress).toFixed(2) : '0.04';

  const due = plant => (until(plant) ?? 0) <= 0;
  const gauge = plant => plant.last ? `<i class="plwater" style="--water:${water(plant)}"></i>` : '';
  const short = plant => {
    const left = until(plant);
    return left === null ? 'Проверить' : left < 0 ? 'Пора' : left === 0 ? 'Сегодня' : days(left);
  };
  const tile = plant => `<button type="button" class="pltile press ${due(plant) ? 'due' : 'glass cat'}" data-plant="${plant.id}">
    ${glyph(plant)}${gauge(plant)}<b>${esc2(plant.name)}</b><small>${esc2(plant.spot || plant.species_name)}</small><em>${short(plant)}</em></button>`;
  function homeRow() {
    const { home, weather } = state;
    const detail = [home.city || 'Укажи город для погоды', home.temp + '°', home.humidity ? 'влажность ' + Math.round(home.humidity) + '%' : ''];
    if (home.city && !weather) detail.push('погода не загрузилась');
    return moreList(moreRow(ic.gear, 'Дом', detail.filter(Boolean).join(' · '), 'data-plant-home'));
  }
  R.plants = () => {
    if (!state) return phase === 'error'
      ? moreEmpty('Список не загрузился') + '<button type="button" class="btn glass sygo" data-plant-retry>Повторить</button>' : moreEmpty('Загрузка…');
    if (!state.plants.length) return moreEmpty('Растений пока нет') + '<button type="button" class="btn main plfull" data-plant-add>Добавить растение</button><div class="gap"></div>' + homeRow();
    const sorted = [...state.plants].sort((a, b) => (until(a) ?? 0) - (until(b) ?? 0) || a.name.localeCompare(b.name, 'ru'));
    const now = sorted.filter(due), later = sorted.filter(plant => !due(plant));
    const group = (title, list) => list.length ? `<div class="sect"><h2>${title}</h2><em>${list.length}</em></div><div class="plgrid">${list.map(tile).join('')}</div>` : '';
    return group('Проверить сегодня', now) + group('Полив через', later) + '<div class="gap"></div>' + homeRow();
  };

  R.plant = () => {
    const plant = current();
    if (!plant) return moreEmpty(state ? 'Растение убрали из списка' : 'Загрузка…');
    const known = plant.last;
    const events = plant.history.map((event, index) => `<div class="rw"><span class="ic">${event.kind === 'watered' ? drop : ic.check}</span>
      <span><b>${event.kind === 'watered' ? 'Полив' : 'Проверка'}${event.feel ? ', ' + FEEL[event.feel] : ''}</b><small>${shortDay(event.day)} · ${event.mine ? 'ты' : 'без тебя'}</small></span>
      ${index ? '<span></span>' : `<button type="button" class="btn sm glass" data-plant-undo="${event.id}">Отменить</button>`}</div>`).join('');
    const change = value => (value > 0 ? '+' : '−') + days(Math.max(1, Math.round(Math.abs(value))));
    const air = plant.why.room;
    const why = `<div class="rw plwhy"><span><b>Обычно для вида</b></span><em>${days(plant.why.base)}</em></div>` + plant.why.list.map(item =>
      `<div class="rw plwhy"><span><b>${WHY[item.key]}</b>${item.key === 'air' ? `<small>${Math.round(air.temp)}°, влажность около ${Math.round(air.humidity)}%</small>` : ''}</span><em>${change(item.days)}</em></div>`).join('')
      + `<div class="rw plwhy"><span><b>При таких условиях</b></span><em>${days(Math.max(1, Math.round(plant.why.now)))}</em></div>`;
    const trust = plant.accuracy ? `Прогноз ошибался в среднем на ${plant.accuracy.days < 0.75 ? 'полдня' : days(Math.round(plant.accuracy.days))}`
      : plant.sure ? 'Срок подстроен под твои отметки' : 'Срок примерный. Отмечай грунт при поливе, и он станет точнее';
    return `<div class="plhero ${due(plant) ? 'due' : 'glass'}">${glyph(plant)}${gauge(plant)}
        <strong>${when(plant)}</strong><p>${known ? range(plant) + ' · ' : ''}${amount(plant.volume)}</p></div>
      <p class="plhint">${TOUCH[plant.need]}${plant.holes ? '' : '. Отверстий нет, лишнюю воду слей'}</p>
      <div class="placts"><button type="button" class="btn main" data-plant-water>${plant.kind === 'air' ? 'Намочить' : 'Полить'}</button>
        ${known ? '<button type="button" class="btn glass" data-plant-wet>Ещё влажный</button>' : ''}</div>
      <p class="plhint">${trust}</p>
      <div class="sect"><h2>Почему такой срок</h2></div>${moreList(why)}
      ${events ? `<div class="sect"><h2>История</h2></div>${moreList(events)}` : ''}`;
  };

  async function act(op, args, done) {
    if (busy) return;
    busy = true;
    try {
      const answer = await request(op, args);
      repaint();
      toast(answer.changed ? 'Уже отмечено на другом телефоне' : done);
    } catch (error) { toast(error.message); }
    finally { busy = false; }
  }
  function waterSheet(plant) {
    const event = crypto.randomUUID(); // повтор после обрыва связи отправит ту же запись
    let ago = 0;
    openSy(`<div class="syh">Какой был грунт?<small>По ответу Flow уточнит следующий срок</small></div>
      <div class="seg plago" style="--n:3" data-sseg="ago"><span class="lamp"></span><button type="button" class="on" data-v="0">Сейчас</button><button type="button" data-v="1">Вчера</button><button type="button" data-v="2">Позавчера</button></div>
      <div class="glass list">${[['ok', ic.check, 'В самый раз'], ['wet', drop, 'Ещё влажный'], ['dry', ic.leaf, 'Пересох'], ['', ic.reset, 'Грунт не проверяли']]
        .map(([feel, icon, title]) => moreRow(icon, title, '', `data-feel="${feel}"`)).join('')}</div>`, sheet => {
      bindSyBits(sheet, null, (_, value) => { ago = Number(value); });
      $$('[data-feel]', sheet).forEach(button => { button.onclick = () => {
        closeSy();
        void act('water', { id: event, plant: plant.id, seen: plant.seen, feel: button.dataset.feel || null, days_ago: ago }, 'Полив записан');
      }; });
    });
  }

  const check = (name, label, on) => `<label class="glass syq plcheck"><small>${label}</small><input type="checkbox" name="${name}"${on ? ' checked' : ''}></label>`;
  const pick = (name, label, options, value) => `<fieldset class="glass syq plpick"><legend>${label}</legend><div>${options.map(([key, title]) =>
    `<label class="chip"><input type="radio" name="${name}" value="${key}"${key === value ? ' checked' : ''}>${title}</label>`).join('')}</div></fieldset>`;
  async function form(plant) {
    if (busy) return;
    if (!species) {
      busy = true;
      try { species = (await request('catalog')).species; } catch (error) { toast(error.message); return; } finally { busy = false; }
    }
    const id = plant?.id || crypto.randomUUID();
    let kind = species.find(item => item.id === plant?.species), soilTouched = !!plant;
    const past = [['', 'Не помню'], ['0', 'Сегодня'], ['1', 'Вчера'], ...[2, 3, 4, 5, 6, 7, 10, 14].map(count => [String(count), days(count)])];
    moreForm(plant ? 'Растение' : 'Новое растение',
      moreField('Вид', `<input name="find" value="${esc2(kind?.name || '')}" autocomplete="off" placeholder="Монстера" required>`) + '<div class="plfound" role="listbox" aria-label="Виды"></div>'
      + moreInput('Диаметр горшка, см', 'pot', plant?.pot ?? '', 'type="number" inputmode="decimal" min="4" max="80" step="0.5" required')
      + pick('light', 'Свет', LIGHT, plant?.light || 'bright') + (plant ? '' : pick('watered', 'Последний полив', past, ''))
      + moreInput('Название', 'name', plant?.name, 'maxlength="60" placeholder="Как у вида"') + moreInput('Где стоит', 'spot', plant?.spot, 'maxlength="40" placeholder="Кухня"')
      + `<details class="plmore"${plant ? ' open' : ''}><summary>Горшок и грунт точнее</summary>` + pick('fill', 'Куст', FILL, plant?.fill || 'normal') + pick('soil', 'Грунт', SOIL, plant?.soil || 'plain')
      + check('clay', 'Глина без глазури', plant?.clay) + check('holes', 'Есть отверстия внизу', plant?.holes ?? true) + check('balcony', 'Стоит на балконе', plant?.balcony) + '</details>',
      async data => {
        if (!kind) throw Error(errors.plant_species);
        const values = { id, species: kind.id, name: data.get('name').trim() || (kind.id.startsWith('other_') ? kind.name : kind.name.split(' ')[0]), spot: data.get('spot').trim(), pot: Number(data.get('pot')),
          light: data.get('light'), soil: data.get('soil'), fill: data.get('fill'), clay: data.has('clay'), holes: data.has('holes'), balcony: data.has('balcony') };
        if (data.get('watered')) values.watered_days = Number(data.get('watered'));
        await request('save', values);
        repaint();
        toast('Сохранено');
      }, {
        extra: plant ? '<button class="btn glass" type="button" data-plant-remove>Убрать</button>' : '',
        bind: el => {
          const input = el.elements.find, found = $('.plfound', el);
          el.elements.soil.forEach(option => { option.onchange = () => { soilTouched = true; }; });
          input.oninput = () => {
            const text = plain(input.value.trim());
            kind = species.find(item => plain(item.name) === text);
            const hits = text.length < 2 || kind ? [] : species.filter(item => plain(item.name + ' ' + item.also + ' ' + item.latin).includes(text)).slice(0, 8);
            const list = hits.length || text.length < 2 || kind ? hits : species.filter(item => item.id.startsWith('other_'));
            found.innerHTML = list.map(item => `<button type="button" class="chip" role="option" data-kind="${item.id}">${esc2(item.name)}</button>`).join('');
          };
          found.onclick = event => {
            const button = event.target.closest('[data-kind]');
            if (!button) return;
            kind = species.find(item => item.id === button.dataset.kind);
            input.value = kind.name;
            if (!soilTouched) el.elements.soil.value = kind.soil;
            found.replaceChildren();
          };
          const remove = $('[data-plant-remove]', el);
          if (remove) remove.onclick = () => confirmMore('Убрать растение?', plant.name + ' исчезнет у вас обоих', 'Убрать', async () => {
            await request('remove', { id });
            selected = null;
            if (curId() === 'plant') pop(); else repaint();
            toast('Растение убрано');
          });
        },
      });
  }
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
    if (dataset.plant) { selected = dataset.plant; go('plant'); }
    else if ('plantRetry' in dataset) { phase = 'idle'; void load(); repaint(); }
    else if ('plantAdd' in dataset) void form();
    else if ('plantHome' in dataset) homeForm();
    else if (!plant) return;
    else if ('plantWater' in dataset) waterSheet(plant);
    else if ('plantWet' in dataset) void act('check', { id: crypto.randomUUID(), plant: plant.id, seen: plant.seen }, 'Срок сдвинут');
    else if (dataset.plantUndo) void act('undo', { id: dataset.plantUndo, plant: plant.id }, 'Запись отменена');
  }
  $('#hAct').addEventListener('click', event => {
    if (!['plants', 'plant'].includes(curId())) return;
    event.stopImmediatePropagation();
    if (curId() === 'plant' ? current() : state) void form(curId() === 'plant' ? current() : undefined);
  }, true);
  // Второй участник мог полить, пока экран был закрыт.
  const openScreen = go;
  go = id => { openScreen(id); if (id === 'plants') void load(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && ['plants', 'plant'].includes(curId())) void load(); });

  return {
    status() {
      if (!state) return 'Общий список';
      const now = state.plants.filter(due).length;
      if (now) return 'Проверить сегодня: ' + now;
      const next = Math.min(...state.plants.map(until));
      return state.plants.length ? next === 1 ? 'Полив завтра' : 'Полив через ' + days(next) : 'Общий список';
    },
  };
}

const style = document.createElement('style');
style.textContent = `
  .plgrid { display:grid; grid-template-columns:repeat(auto-fill,minmax(156px,1fr)); gap:12px; }
  #phone .pltile { position:relative; display:flex; flex-direction:column; align-items:flex-start; justify-content:flex-start; gap:0; min-width:0; width:100%; height:164px; padding:17px 17px 15px; border-radius:28px; text-align:left; }
  #phone .pltile .glyph { width:26px; height:26px; margin:0 0 auto; color:#fff; }
  #phone .pltile :is(b,small,em) { width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; text-align:left; }
  #phone .pltile b { margin:0; font-size:14.5px; font-weight:500; color:#fff; }
  #phone .pltile small { font-size:12.5px; color:rgba(255,255,255,.66); }
  #phone .pltile em { margin-top:7px; font-style:normal; font-size:23px; font-weight:300; letter-spacing:-.045em; line-height:1.15; color:#fff; }
  #phone :is(.pltile,.plhero):not(.due) :is(b,small,em,strong,p) { text-shadow:0 1px 8px rgba(0,0,0,.6); }
  #phone :is(.pltile,.plhero).due { background:var(--lg-grain,var(--glow-grain-tile,none)) 0 0/64px 64px, var(--pr-color); box-shadow:0 14px 36px rgba(0,0,0,.38); }
  #phone :is(.pltile,.plhero).due :is(b,small,strong,p,em) { color:#fff; text-shadow:0 1px 10px rgba(0,0,0,.5); }
  @supports (corner-shape:superellipse(2)) { #phone :is(.pltile,.plhero).due { border-radius:58px; corner-shape:superellipse(2.217); } }
  .plwater { position:absolute; top:15px; right:15px; width:26px; height:26px; border-radius:50%; background:conic-gradient(#fff calc(var(--water)*1turn),rgba(255,255,255,.2) 0); -webkit-mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.4px)); mask:radial-gradient(closest-side,transparent calc(100% - 3px),#000 calc(100% - 2.4px)); }
  #phone .plhero { position:relative; display:flex; flex-direction:column; min-height:204px; padding:24px; border-radius:28px; }
  #phone .plhero .glyph { width:32px; height:32px; margin-bottom:auto; color:#fff; }
  #phone .plhero .plwater { top:22px; right:22px; width:38px; height:38px; }
  #phone .plhero strong { font-size:44px; font-weight:300; letter-spacing:-.055em; line-height:1.08; }
  #phone .plhero p { margin-top:8px; font-size:14.5px; color:rgba(255,255,255,.78); }
  .plhint { margin:14px 6px; font-size:13.5px; line-height:1.45; color:var(--muted); }
  .placts { display:flex; gap:8px; }
  .placts .btn { flex:1; }
  .plfull { width:100%; margin-top:12px; }
  .rw.plwhy { grid-template-columns:1fr auto; }
  .rw.plwhy em { font-style:normal; font-size:14.5px; font-weight:500; font-variant-numeric:tabular-nums; }
  .plago { margin-bottom:12px; }
  .plfound { display:flex; flex-wrap:wrap; gap:6px; }
  .plfound .chip { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .plfound p { margin:0 6px; font-size:13px; color:var(--muted); }
  .plpick { display:block; min-width:0; margin:0; border:0; }
  .plpick legend { float:left; width:100%; padding:0; font-size:12px; color:var(--muted); }
  .plpick div { clear:both; display:flex; flex-wrap:wrap; gap:6px; padding-top:8px; }
  .plpick .chip { position:relative; display:inline-flex; align-items:center; height:40px; padding:0 13px; }
  .plpick .chip input { position:absolute; inset:0; width:100%; height:100%; margin:0; opacity:0; }
  .plpick .chip:has(:checked) { color:var(--text); background:color-mix(in srgb,var(--a3) 26%,transparent); box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--a3) 65%,transparent); }
  .plpick .chip:has(:focus-visible) { outline:2px solid var(--a4); outline-offset:2px; }
  .plmore > :not(summary) { margin-top:8px; }
  .plmore summary { min-height:44px; display:flex; align-items:center; padding:0 6px; font-size:14px; font-weight:600; color:var(--a4); cursor:pointer; }
  .plmore summary::after { content:'+'; margin-left:auto; font-size:20px; }
  .plmore[open] summary::after { content:'−'; }
  .more-form .plcheck { display:flex; flex-direction:row; align-items:center; justify-content:space-between; min-height:52px; }
  .more-form .plcheck input { appearance:none; flex:none; width:46px; height:28px; margin:0; border-radius:999px; cursor:pointer; transition:background .24s; background:radial-gradient(circle at 14px 50%,#fff 10px,transparent 10.6px) 0 0/46px 28px no-repeat rgba(255,255,255,.14); }
  .more-form .plcheck input:checked { background:radial-gradient(circle at 32px 50%,#fff 10px,transparent 10.6px) 0 0/46px 28px no-repeat var(--a3); }
  .more-form .plcheck input:focus-visible { outline:2px solid var(--a4); outline-offset:2px; }
`;
document.head.append(style);
