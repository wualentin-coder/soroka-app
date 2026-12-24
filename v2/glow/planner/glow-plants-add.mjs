import { createPracticeVoice, voiceAvailable } from './glow-practice-voice.mjs';
import { fillStills, sample, still } from './glow-plants-look.mjs';
import { findSpecies, parsePlant } from './glow-plants-speech.mjs';

const svg = path => I(path);
const mic = svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>');
const LIGHT = [['sun', 'Солнце', svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>')],
  ['bright', 'Светло', svg('<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M12 4v16M5 12h14"/>')],
  ['half', 'Полутень', svg('<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15M12 8h5.5M12 12h7.4M12 16h5.5"/>')],
  ['dark', 'Темно', svg('<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z"/>')],
  ['lamp', 'Лампа', svg('<path d="M7 11a5 5 0 0 1 10 0ZM12 6V3M4.5 11h15M8 15l-1 3M12 15v4M16 15l1 3"/>')]];
export const LIGHT_NAME = Object.fromEntries(LIGHT.map(([key, name]) => [key, name]));
const SOIL = [['plain', 'Обычный'], ['airy', 'Рыхлый'], ['gritty', 'Для кактусов'], ['bark', 'Кора']];
const FILL = [['small', 'Маленький'], ['normal', 'По горшку'], ['tight', 'Корням тесно']];
const SPOTS = ['Кухня', 'Комната', 'Спальня', 'Гостиная', 'Ванная', 'Балкон'];
const PAST = [[0, 'Сегодня'], [1, 'Вчера'], [3, '3 дня назад'], [7, 'Неделю назад'], [14, '2 недели назад'], [null, 'Не помню']];
const plain = text => text.toLocaleLowerCase('ru').replaceAll('ё', 'е');

/** Добавление в три шага или одной фразой. С plant — правка всех полей на одном листе. */
export function plantSheet({ plant, plants, species, save, remove }) {
  const draft = plant ? { ...plant } : { id: crypto.randomUUID(), species: '', name: '', spot: '', pot: 16, light: 'bright', soil: 'plain', fill: 'normal', clay: false, holes: true, balcony: false, watered: null };
  let step = plant ? 'all' : 'who', find = '', heard = '', named = !!plant, soiled = !!plant, busy = false, wrong = '';
  const kind = () => species.find(item => item.id === draft.species);
  const nick = item => item.id.startsWith('other_') ? item.name : item.name.split(' ')[0];
  const spots = [...new Set([...plants.map(item => item.spot).filter(Boolean), ...SPOTS])].slice(0, 7);

  function take(values) {
    if (values.name) named = true;
    Object.assign(draft, values);
    const item = kind();
    if (!item) return;
    if (!named) draft.name = nick(item);
    if (!soiled) draft.soil = item.soil;
  }
  const art = face => still(sample(kind()?.id || 'other_top', 9, { face }));
  const tiles = (name, options, extra = '') => `<div class="pltiles ${extra}" role="radiogroup">${options.map(([value, label, icon = '']) =>
    `<button type="button" role="radio" aria-checked="${draft[name] === value}" data-set="${name}" data-v="${value}">${icon}<span>${esc2(label)}</span></button>`).join('')}</div>`;
  const toggle = (name, label) => `<button type="button" role="switch" class="pltoggle" aria-checked="${draft[name]}" data-toggle="${name}"><span>${label}</span><i></i></button>`;
  const field = (label, body) => `<div class="plfield"><h3>${label}</h3>${body}</div>`;
  const text = (name, label, holder, limit) => `<input class="plinput" name="${name}" value="${esc2(draft[name])}" maxlength="${limit}" placeholder="${holder}" aria-label="${label}" autocomplete="off">`;

  function results() {
    const query = plain(find.trim());
    const known = species.filter(item => !item.id.startsWith('other_'));
    const hits = query.length < 2 ? known.slice(0, 9) : known.filter(item => plain(item.name + ' ' + item.also + ' ' + item.latin).includes(query)).slice(0, 9);
    const near = query.length > 3 && !hits.length && findSpecies(find, species);
    const list = near ? [near] : hits.length ? hits : species.filter(item => item.id.startsWith('other_'));
    return (hits.length || near ? '' : '<p class="plnote">Такого вида в каталоге нет. Выбери, что ближе</p>')
      + `<div class="plkinds">${list.map(item => `<button type="button" data-kind="${item.id}" aria-pressed="${item.id === draft.species}">${still(sample(item.id))}<span>${esc2(item.name)}</span></button>`).join('')}</div>`;
  }
  const home = () => field('Горшок <output data-pot>' + String(draft.pot).replace('.', ',') + ' см</output>', `<input class="plrange" type="range" name="pot" min="6" max="${Math.max(40, draft.pot)}" step="0.5" value="${draft.pot}" aria-label="Диаметр горшка сверху, см">`)
    + field('Свет', tiles('light', LIGHT, 'five'))
    + field('Где стоит', `<div class="plchips">${spots.map(spot => `<button type="button" class="chip" role="radio" aria-checked="${draft.spot === spot}" data-set="spot" data-v="${esc2(spot)}">${esc2(spot)}</button>`).join('')}</div>${text('spot', 'Где стоит', 'Другое место', 40)}`);
  const extra = () => field('Грунт', tiles('soil', SOIL, 'two')) + field('Размер куста', tiles('fill', FILL, 'three'))
    + `<div class="glass plswitches">${toggle('clay', 'Глина без глазури')}${toggle('holes', 'Есть отверстия внизу')}${toggle('balcony', 'Стоит на балконе')}</div>`;
  const past = () => PAST.some(([value]) => value === draft.watered) ? PAST : [[draft.watered, draft.watered + ' ' + fnPl(draft.watered, 'день', 'дня', 'дней') + ' назад'], ...PAST];

  const views = {
    who: () => `${voiceAvailable() ? `<div class="plvoice" data-state="idle"><button type="button" data-mic aria-label="Рассказать голосом">${mic}</button><p><b data-voice>Расскажи о растении</b><small data-heard>${heard ? esc2('«' + heard + '»') : '«Монстера на кухне, горшок 18, поливал вчера»'}</small></p></div>` : ''}
      <input class="plinput" name="find" value="${esc2(find)}" placeholder="Или найди вид" aria-label="Вид растения" autocomplete="off"><div data-results>${results()}</div>`,
    home: () => home() + `<details class="plmore"><summary>Грунт и горшок точнее</summary>${extra()}</details>`,
    meet: () => field('Имя', text('name', 'Имя', nick(kind()), 60)) + field('Последний полив', tiles('watered', past(), 'two')),
    all: () => field('Имя', text('name', 'Имя', nick(kind()), 60)) + `<button type="button" class="glass plkind" data-change><span><small>Вид</small><b>${esc2(kind().name)}</b></span>${ic.chev}</button>` + home() + extra(),
  };
  const titles = { who: 'Кто у нас новенький?', home: 'Где будет жить?', meet: 'Познакомимся', all: 'Настройки' };

  openSy('<div class="pladd"></div>', sheet => {
    const root = $('.pladd', sheet);
    let session = 0;
    const voice = voiceAvailable() ? createPracticeVoice((_, state, message) => {
      const box = $('.plvoice', root);
      if (!box) return;
      box.dataset.state = state;
      $('[data-voice]', box).textContent = state === 'listening' ? 'Слушаю. Нажми, когда закончишь' : message || 'Расскажи о растении';
    }) : null;
    function listen() {
      const box = $('.plvoice', root);
      if (box.dataset.state === 'listening') { void voice.finish(); return; }
      if (box.dataset.state !== 'idle') return;
      const mine = ++session;
      void voice.start({ kind: 'plant', active: () => mine === session && root.isConnected && step === 'who',
        onLevel: level => box.style.setProperty('--level', Math.min(1, level * 2.4).toFixed(2)),
        onText: said => {
          heard = said;
          const values = parsePlant(said, species);
          if (values.soil) soiled = true;
          take(values);
          // onState('idle') приходит следом и трогает только этот экран
          queueMicrotask(() => { step = !values.species ? 'who' : values.pot && values.light ? 'meet' : 'home'; wrong = values.species ? '' : 'Вид не расслышал. Выбери его ниже, остальное запомнил'; render(); });
        } });
    }
    syOnClose = () => { session++; voice?.cancel(); };

    function render() {
      const steps = ['who', 'home', 'meet'], index = steps.indexOf(step);
      root.innerHTML = `<header class="plhead">${step === 'who' ? '' : `<div class="plface">${art(step === 'meet' ? 'love' : 'smile')}</div>`}<div><h2>${step === 'who' && plant ? 'Выбери вид' : titles[step]}</h2>
        ${step === 'home' || step === 'meet' ? `<p>${esc2(kind().name)}</p>` : ''}${plant ? '' : `<ol class="plsteps" aria-label="Шаг ${index + 1} из 3">${steps.map((_, i) => `<li${i <= index ? ' class="on"' : ''}></li>`).join('')}</ol>`}</div></header>
        <div class="plstep">${views[step]()}</div><p class="more-error" role="alert"${wrong ? '' : ' hidden'}>${esc2(wrong)}</p>
        ${step === 'who' ? '' : `<div class="plnav">${step === 'all' ? '<button type="button" class="btn glass" data-remove>Убрать</button>' : '<button type="button" class="btn glass" data-back>Назад</button>'}
          <button type="button" class="btn main" data-next>${step === 'home' ? 'Дальше' : step === 'meet' ? 'Поселить' : 'Сохранить'}</button></div>`}`;
      wrong = '';
      $('#syIn').scrollTop = 0;
      fillStills(root);
    }
    const fail = message => { const box = $('.more-error', root); box.textContent = message; box.hidden = false; };
    async function finish() {
      if (busy) return;
      busy = true;
      root.inert = true;
      const { id, species: kindId, pot, soil, light, fill, clay, holes, balcony } = draft;
      const values = { id, species: kindId, name: draft.name.trim() || nick(kind()), spot: draft.spot.trim(), pot, soil, light, fill, clay, holes, balcony };
      if (!plant && draft.watered !== null) values.watered_days = draft.watered;
      try { await save(values); if (root.isConnected) closeSy(); }
      catch (error) { if (root.isConnected) fail(error.message); }
      finally { busy = false; root.inert = false; }
    }
    root.oninput = ({ target }) => {
      if (target.name === 'find') { find = target.value; $('[data-results]', root).innerHTML = results(); fillStills(root); return; }
      if (target.name === 'pot') { draft.pot = Number(target.value); $('[data-pot]', root).textContent = target.value.replace('.', ',') + ' см'; return; }
      if (target.name === 'name') named = true;
      draft[target.name] = target.value;
      if (target.name === 'spot') $$('[data-set="spot"]', root).forEach(chip => chip.setAttribute('aria-checked', chip.dataset.v === target.value));
    };
    root.onclick = event => {
      const button = event.target.closest('button');
      if (!button) return;
      const { dataset } = button;
      if ('mic' in dataset) listen();
      else if (dataset.kind) { session++; voice?.cancel(); take({ species: dataset.kind }); if (!named) draft.name = nick(kind()); step = plant ? 'all' : 'home'; buzz(8); render(); }
      else if (dataset.set) {
        const { set: name, v } = dataset;
        draft[name] = name === 'watered' ? v === 'null' ? null : Number(v) : v;
        if (name === 'soil') soiled = true;
        if (name === 'spot') $('[name="spot"]', root).value = v;
        $$(`[data-set="${name}"]`, root).forEach(item => item.setAttribute('aria-checked', item === button));
        buzz(6);
      } else if (dataset.toggle) {
        draft[dataset.toggle] = !draft[dataset.toggle];
        button.setAttribute('aria-checked', draft[dataset.toggle]);
      } else if ('change' in dataset) { step = 'who'; render(); }
      else if ('back' in dataset) { step = step === 'meet' ? 'home' : 'who'; render(); }
      else if ('next' in dataset) { if (step === 'home') { step = 'meet'; render(); } else void finish(); }
      else if ('remove' in dataset) remove();
    };
    render();
  });
}
