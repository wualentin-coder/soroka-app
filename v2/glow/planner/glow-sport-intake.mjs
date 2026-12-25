// The questionnaire before the first workout of the day: what the trainer must know, asked once, editable any time.
// Uses the prototype's globals (openSy, ic, spFmt…) like the other Sport modules.
const label = value => esc2(value ?? '');

export const GOALS = [
  { id: 'tone', name: 'Тонус', hint: 'Подтянуть тело', focus: 'tone', profile: 'form' },
  { id: 'fat', name: 'Стройность', hint: 'Снизить вес', focus: 'fat', profile: 'form' },
  { id: 'str', name: 'Сила', hint: 'Больше рабочий вес', focus: 'str', profile: 'strength' },
  { id: 'mass', name: 'Мышцы', hint: 'Добавить объём', focus: null, profile: 'mass' },
];
export const LEVELS = [
  { id: 'novice', name: 'Начинаю', hint: 'Тренировок ещё не было или был долгий перерыв' },
  { id: 'middle', name: 'Есть опыт', hint: 'Занятия от нескольких месяцев до двух лет' },
  { id: 'advanced', name: 'Опыт больше трёх лет', hint: 'Техника базовых упражнений знакома' },
];
const ZONES = [['glutes', 'Ягодицы', ['glutes']], ['legs', 'Ноги', ['quads', 'hamstrings', 'calves']], ['abs', 'Пресс', ['abs']],
  ['back', 'Спина', ['lats', 'mid_back', 'lower_back']], ['arms', 'Руки', ['biceps', 'triceps', 'forearms']],
  ['shoulders', 'Плечи', ['delts_front', 'delts_side', 'delts_rear']], ['chest', 'Грудь', ['chest']]];
// Only what the exercise catalogue can use.
const GEAR = [['dumbbells', 'Гантели'], ['mini_band', 'Мини-резинка'], ['band', 'Длинная резинка'], ['bench', 'Скамья'], ['pullup_bar', 'Турник'], ['kettlebell', 'Гиря'], ['barbell', 'Штанга'],
  ['parallel_bars', 'Брусья'], ['stretch_strap', 'Ремень для растяжки'], ['foam_roller', 'Массажный ролик']];
const LIMITS = [['knee', 'Колени'], ['back', 'Поясница'], ['shoulder', 'Плечи']];
// Buttons instead of a keyboard: where each number starts and how far it goes.
export const RANGE = { height: { start: 160, min: 120, max: 220, unit: 'см' }, weight: { start: 60, min: 30, max: 200, unit: 'кг' }, dumbbellKg: { start: 5, min: 1, max: 60, unit: 'кг' } };
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const two = value => String(value).padStart(2, '0');
export const nextNumber = (key, value, step) => Math.min(RANGE[key].max, Math.max(RANGE[key].min, step > 0 ? Math.floor(value) + step : Math.ceil(value) + step));
/** 31 February becomes the last real day of the month. */
export const birthKey = (year, month, day) => `${year}-${two(month)}-${two(Math.min(day, new Date(Date.UTC(year, month, 0)).getUTCDate()))}`;
const names = (rows, ids) => rows.filter(([id]) => ids.includes(id)).map(row => row[1]);
const number = value => { const n = Number(String(value ?? '').trim().replace(',', '.')); return n > 0 ? n : null; };
const lastMeasure = (core, state, title) => {
  const field = core.measurementFields(state).find(item => item.label.trim().toLowerCase() === title);
  return { field, value: field ? number(core.measurementHistory(state, field.id)[0]?.value) : null };
};

/** Everything already known, so nobody answers twice. */
export function readIntake(core, state) {
  const saved = state.sport2Intake || {}, profile = core.readSport2Profile(state.sport2Profile), own = state.trainingProfile || {};
  return {
    filled: !!saved.at,
    goal: GOALS.some(item => item.id === saved.goal) ? saved.goal
      : GOALS.find(item => item.focus && item.focus === state.sport2Focus)?.id || GOALS.find(item => item.profile && item.profile === profile.goal)?.id || null,
    zones: ZONES.filter(([, , ids]) => ids.some(id => state.targetMuscles?.includes(id))).map(([id]) => id),
    sex: ['Женский', 'Мужской'].includes(own.sex) ? own.sex : null,
    birthDate: own.birthDate || '',
    height: lastMeasure(core, state, 'рост').value ?? RANGE.height.start, weight: lastMeasure(core, state, 'вес').value ?? RANGE.weight.start,
    level: profile.experience,
    place: state.trainingPlace?.where === 'gym' ? 'gym' : state.trainingPlace?.where ? 'home' : null,
    gear: GEAR.map(([id]) => id).filter(id => state.equipment?.[id]?.has || profile.equipment.includes(id)),
    dumbbellKg: number(state.equipment?.dumbbells?.kg) ?? RANGE.dumbbellKg.start,
    limits: profile.limits, note: String(saved.note || ''),
  };
}

export const equipmentText = answers => answers.place === 'gym'
  ? 'Тренажёрный зал: тренажёры, блоки, штанга, гантели, гиря, скамья, турник, брусья'
  : [...names(GEAR, answers.gear).map(name => name === 'Гантели' && answers.dumbbellKg ? `Гантели до ${answers.dumbbellKg} кг` : name), 'свой вес'].join(', ');

/** Saved to the same places as Sport settings, so both screens show one answer. */
export function intakeChanges(core, state, answers, now = new Date(), uuid = () => crypto.randomUUID()) {
  const goal = GOALS.find(item => item.id === answers.goal);
  const put = (path, value) => value == null || value === '' ? { path, remove: true } : { path, value };
  const owned = answers.place === 'gym' ? null : answers.gear;
  const changes = [
    put(['sport2Focus'], goal.focus), put(['sport2Profile', 'goal'], goal.profile),
    put(['sport2Profile', 'experience'], answers.level), put(['sport2Profile', 'limits'], answers.limits),
    put(['targetMuscles'], ZONES.filter(([id]) => answers.zones.includes(id)).flatMap(row => row[2])),
    put(['trainingPlace'], { where: answers.place, gymDays: [] }),
    put(['sport2Intake'], { at: now.toISOString(), goal: answers.goal, note: answers.note.trim() }),
  ];
  if (answers.sex) changes.push(put(['trainingProfile', 'sex'], answers.sex));
  if (answers.birthDate) changes.push(put(['trainingProfile', 'birthDate'], answers.birthDate));
  // In a gym the home equipment stays as it was: it is not what these workouts use.
  changes.push(put(['sport2Profile', 'equipment'], owned && core.SPORT2_EQUIPMENT.map(item => item.id).filter(id => owned.includes(id))));
  if (owned) for (const [id] of GEAR) {
    const before = state.equipment?.[id] || {}, has = owned.includes(id);
    if (!!before.has === has && (id !== 'dumbbells' || number(before.kg) === answers.dumbbellKg)) continue;
    changes.push({ path: ['equipment', id], value: { ...before, has, ...(id === 'dumbbells' && has && answers.dumbbellKg ? { kg: answers.dumbbellKg } : {}) } });
  }
  for (const [title, value] of [['рост', answers.height], ['вес', answers.weight]]) {
    const { field, value: before } = lastMeasure(core, state, title);
    if (value && field && value !== before) changes.push({ path: ['measurementEntries', uuid()],
      value: { fieldId: field.id, value: String(value).replace('.', ','), recordedAt: now.toISOString() } });
  }
  return changes;
}

/** First time only: whoever already told the goal and experience in Sport settings is not asked again. */
export const needsIntake = answers => !answers.filled && !(answers.goal && answers.level);

/** What the trainer gets with every workout on top of the usual Sport context; empty until the questionnaire is saved. */
export function intakeForDay(core, state) {
  const answers = readIntake(core, state);
  if (!answers.filled) return {};
  const goal = GOALS.find(item => item.id === answers.goal);
  const note = [goal && `Цель: ${goal.name.toLowerCase()}, ${goal.hint.toLowerCase()}`,
    answers.zones.length && `Акцент: ${names(ZONES, answers.zones).join(', ').toLowerCase()}`, answers.note].filter(Boolean).join('. ');
  return { equipment: equipmentText(answers), note };
}
/** One line for the workout card. */
export const intakeLine = answers => [GOALS.find(item => item.id === answers.goal)?.name, LEVELS.find(item => item.id === answers.level)?.name,
  answers.place === 'gym' ? 'в зале' : 'дома'].filter(Boolean).join(' · ');

const STEPS = ['goal', 'you', 'place', 'care'];
const TITLES = { goal: 'Чего хочется?', you: 'Немного о тебе', place: 'Где занятия?', care: 'Что беречь?', check: 'Всё верно?' };
export const missing = (step, answers) => step === 'goal' ? !answers.goal && 'Выбери цель'
  : step === 'you' ? !answers.level && 'Выбери опыт'
  : step === 'place' ? !answers.place && 'Выбери место' : false;

/**
 * Shows the questionnaire in the shared sheet. `submit(answers)` runs at the end.
 * `action` names the last button.
 * `figure(primary, secondary)` draws the muscle figure, `icons` are the Sport icons.
 */
export function openIntake({ answers, icons, figure, today, submit, active, action, spark }) {
  let step = answers.filled && !STEPS.some(id => missing(id, answers)) ? 'check' : 'goal';
  let editing = step === 'check', busy = false, birthOpen = false;
  const thisYear = Number(today.slice(0, 4));
  const pressed = on => ` class="${on ? 'on' : ''}" aria-pressed="${!!on}"`;
  const chips = (rows, chosen, attr) => `<div class="spin-chips">${rows.map(([id, text]) =>
    `<button type="button" class="chip${chosen.includes(id) ? ' on' : ''}" ${attr}="${id}" aria-pressed="${chosen.includes(id)}">${text}</button>`).join('')}</div>`;
  const title = text => `<div class="sylab"><span>${text}</span></div>`;
  const pair = (attr, rows, value) => `<div class="ezmini spin-seg" style="--n:${rows.length}">${rows.map(([id, text]) =>
    `<button type="button" ${attr}="${id}"${pressed(id === value)}>${text}</button>`).join('')}</div>`;
  const stepper = (key, name) => `<span class="sstep spin-step" data-in-step="${key}" role="group" aria-label="${name}"><button type="button" data-d="-1" aria-label="${name}: меньше">${icons.minus}</button><b aria-live="polite">${spFmt(answers[key])} <small>${RANGE[key].unit}</small></b><button type="button" data-d="1" aria-label="${name}: больше">${icons.plus}</button></span>`;
  const birthText = () => { const [year, month, day] = answers.birthDate.split('-').map(Number); return `${day} ${MONTHS[month - 1]} ${year}`; };
  const wheel = (id, name, rows) => `<div class="wheel" data-in-wheel="${id}" aria-label="${name}">${rows.map(([value, text]) => `<button type="button" data-v="${value}">${text}</button>`).join('')}</div>`;
  const birth = () => `<button type="button" class="syrow in spin-birth" data-in-birth aria-expanded="${birthOpen}"><span>Дата рождения</span><span class="spval" data-in-birthtext>${answers.birthDate ? birthText() : 'Указать'}</span></button>
    ${birthOpen ? `<div class="tp spin-tp"><div class="band"></div>${wheel('day', 'День', Array.from({ length: 31 }, (_, i) => [i + 1, i + 1]))}${wheel('month', 'Месяц', MONTHS.map((name, i) => [i + 1, name]))}${wheel('year', 'Год', Array.from({ length: 81 }, (_, i) => [thisYear - 10 - i, thisYear - 10 - i]))}</div>` : ''}`;
  const VIEW = {
    goal: () => `<div class="spin-goal"><div class="spin-goals">${GOALS.map(item =>
        `<button type="button" class="spin-card${item.id === answers.goal ? ' on' : ''}" data-in-goal="${item.id}" aria-pressed="${item.id === answers.goal}"><b>${item.name}</b><small>${item.hint}</small></button>`).join('')}</div>
        <div class="spin-fig">${figure(answers.zones, [])}</div></div>
      ${title('Сделать акцент · по желанию')}${chips(ZONES, answers.zones, 'data-in-zone')}`,
    you: () => `${title('Опыт')}<div class="spin-rows">${LEVELS.map(item =>
        `<button type="button" class="spin-card${item.id === answers.level ? ' on' : ''}" data-in-level="${item.id}" aria-pressed="${item.id === answers.level}"><b>${item.name}</b><small>${item.hint}</small></button>`).join('')}</div>
      ${title('Для расчёта нагрузки')}
      <div class="glass list stv"><div class="syrow in"><span>Пол</span>${pair('data-in-sex', [['Женский', 'Женский'], ['Мужской', 'Мужской']], answers.sex)}</div>
        ${birth()}
        <div class="syrow in"><span>Рост</span>${stepper('height', 'Рост')}</div>
        <div class="syrow in"><span>Вес</span>${stepper('weight', 'Вес')}</div></div>`,
    place: () => `<div class="spin-goals two">${[['home', 'Дома', 'Свой вес и что есть под рукой'], ['gym', 'В зале', 'Тренажёры и свободные веса']].map(([id, name, hint]) =>
        `<button type="button" class="spin-card${id === answers.place ? ' on' : ''}" data-in-place="${id}" aria-pressed="${id === answers.place}"><b>${name}</b><small>${hint}</small></button>`).join('')}</div>
      ${answers.place !== 'home' ? '' : `${title('Что есть дома')}${chips(GEAR, answers.gear, 'data-in-gear')}
        ${answers.gear.includes('dumbbells') ? `<div class="glass spin-kg"><span>Самая тяжёлая гантель</span>${stepper('dumbbellKg', 'Гантель')}</div>` : ''}
        ${answers.gear.length ? '' : '<p class="spnote">Ничего нет? Упражнения будут со своим весом</p>'}`}`,
    care: () => `${chips(LIMITS, answers.limits, 'data-in-limit')}
      <p class="spnote">Упражнения с нагрузкой на эти зоны тренер не поставит</p>
      ${title('Что ещё учесть · по желанию')}
      <textarea class="glass spin-note" data-in-note rows="4" maxlength="180" placeholder="Травмы, беременность, нелюбимые упражнения">${label(answers.note)}</textarea>
      <p class="spnote">Если есть боль, травма или беременность, сначала спроси врача</p>`,
    check: () => `<div class="glass list">${rows().map(([id, name, value]) =>
        `<button type="button" class="rw spin-row" data-in-edit="${id}"><span><small>${name}</small><b>${label(value)}</b></span>${ic.chev.replace('<svg', '<svg class="chev"')}</button>`).join('')}</div>`,
  };
  function rows() {
    const goal = GOALS.find(item => item.id === answers.goal), level = LEVELS.find(item => item.id === answers.level);
    return [['goal', 'Цель', [goal.name, ...names(ZONES, answers.zones).map(name => name.toLowerCase())].join(' · ')],
      ['you', 'О тебе', [level.name, answers.height && `${spFmt(answers.height)} см`, answers.weight && `${spFmt(answers.weight)} кг`].filter(Boolean).join(' · ')],
      ['place', 'Место', answers.place === 'gym' ? 'В зале' : `Дома · ${equipmentText(answers).replace(/^./, first => first.toLowerCase())}`],
      ['care', 'Беречь', [...names(LIMITS, answers.limits), answers.note.trim()].filter(Boolean).join(' · ') || 'Ограничений нет']];
  }
  function draw() {
    const at = STEPS.indexOf(step);
    openSy(`<div class="spin" data-sport-intake="${step}">
      <div class="spin-head">${editing || at > 0 ? `<button type="button" class="ib" data-in-back aria-label="Назад">${ic.chev}</button>` : ''}
        <div class="syh">${TITLES[step]}</div>${editing || at < 0 ? '' : `<span class="spin-steps" role="img" aria-label="Шаг ${at + 1} из ${STEPS.length}">${STEPS.map((_, index) => `<i class="${index <= at ? 'on' : ''}"></i>`).join('')}</span>`}</div>
      <div class="spin-body">${VIEW[step]()}</div>
      <div class="spin-foot"><button type="button" class="btn main sygo" data-in-next>${step === 'check' ? (spark ? icons.spark : '') + action : editing ? 'Готово' : 'Дальше'}</button></div></div>`, bind);
  }
  function repaint(sheet) {
    const body = sheet.querySelector('.spin-body');
    body.innerHTML = VIEW[step]();
    bindBody(sheet);
  }
  function bindBody(sheet) {
    const all = (name, act) => sheet.querySelectorAll(`[data-in-${name}]`).forEach(node => {
      node.onclick = () => { act(node.getAttribute(`data-in-${name}`)); sfx('tick'); buzz(6); repaint(sheet); sheet.querySelector(`[data-in-${name}="${node.getAttribute(`data-in-${name}`)}"]`)?.focus({ preventScroll: true }); };
    });
    const flip = (key, id) => { answers[key] = answers[key].includes(id) ? answers[key].filter(item => item !== id) : [...answers[key], id]; };
    all('goal', id => { answers.goal = id; });
    all('zone', id => flip('zones', id));
    all('level', id => { answers.level = id; });
    all('sex', id => { answers.sex = answers.sex === id ? null : id; });
    all('place', id => { answers.place = id; });
    all('gear', id => flip('gear', id));
    all('limit', id => flip('limits', id));
    sheet.querySelectorAll('[data-in-step]').forEach(group => {
      const key = group.dataset.inStep, value = group.querySelector('b');
      group.querySelectorAll('button').forEach(button => {
        const d = Number(button.dataset.d);
        let timer, held = false;
        const tick = step => {
          const next = nextNumber(key, answers[key], step);
          if (next === answers[key]) return;
          answers[key] = next; value.firstChild.data = `${spFmt(next)} `; sfx('tick'); buzz(4);
        };
        const stop = () => clearTimeout(timer);
        // Holding the button keeps counting, faster with time.
        button.onpointerdown = () => { held = false; let n = 0; const run = () => { if (!button.isConnected) return; held = true; tick(d); timer = setTimeout(run, ++n > 8 ? 45 : 110); }; timer = setTimeout(run, 420); };
        button.onpointerup = button.onpointerleave = button.onpointercancel = stop;
        button.oncontextmenu = event => event.preventDefault();
        button.onclick = () => { if (!held) tick(d); held = false; };
      });
    });
    const birthRow = sheet.querySelector('[data-in-birth]');
    if (birthRow) birthRow.onclick = () => {
      birthOpen = !birthOpen;
      if (birthOpen && !answers.birthDate) answers.birthDate = birthKey(2000, 1, 1);
      sfx('tick'); repaint(sheet); sheet.querySelector('[data-in-birth]').focus({ preventScroll: true });
    };
    const wheels = [...sheet.querySelectorAll('[data-in-wheel]')];
    if (wheels.length) {
      const [year, month, day] = answers.birthDate.split('-').map(Number), picked = { year, month, day };
      wheels.forEach(node => {
        const key = node.dataset.inWheel, rows = [...node.children];
        const light = at => rows.forEach((row, index) => row.classList.toggle('on', index === at));
        const at = Math.max(0, rows.findIndex(row => Number(row.dataset.v) === picked[key]));
        node.scrollTop = at * 40; light(at);
        node.onscroll = () => {
          const index = Math.max(0, Math.min(rows.length - 1, Math.round(node.scrollTop / 40))), value = Number(rows[index].dataset.v);
          if (value === picked[key]) return;
          picked[key] = value; light(index); buzz(4);
          answers.birthDate = birthKey(picked.year, picked.month, picked.day);
          sheet.querySelector('[data-in-birthtext]').textContent = birthText();
        };
        rows.forEach((row, index) => { row.onclick = () => node.scrollTo({ top: index * 40, behavior: 'smooth' }); });
      });
      wheels[0].closest('.tp').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const note = sheet.querySelector('[data-in-note]');
    if (note) note.oninput = () => { answers.note = note.value; };
    sheet.querySelectorAll('[data-in-edit]').forEach(node => { node.onclick = () => { step = node.dataset.inEdit; sfx('tick'); draw(); }; });
  }
  function bind(sheet) {
    bindBody(sheet);
    const back = sheet.querySelector('[data-in-back]');
    if (back && step === 'check') back.remove();
    else if (back) back.onclick = () => { step = editing ? 'check' : STEPS[STEPS.indexOf(step) - 1]; draw(); };
    const next = sheet.querySelector('[data-in-next]');
    next.onclick = async () => {
      if (busy) return;
      const problem = missing(step, answers);
      if (problem) return toast(problem);
      sfx('tick');
      if (step !== 'check') {
        step = editing ? 'check' : STEPS[STEPS.indexOf(step) + 1] || 'check';
        if (step === 'check') editing = true;
        return draw();
      }
      busy = true; next.disabled = true;
      try { await submit(answers); }
      catch (error) { if (active()) toast(error.message); }
      finally { busy = false; if (next.isConnected) next.disabled = false; }
    };
  }
  draw();
}
