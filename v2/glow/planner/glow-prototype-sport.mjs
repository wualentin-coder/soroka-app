import { connectGlowSport } from './glow-practice-sport.mjs';
import { workoutHistoryDate } from './glow-practice-sport2.mjs';
import { prototypeExercise, prototypeWorkout } from './glow-prototype-sport-run.mjs';
import { label } from './glow-practice-ui.mjs';
import { intakeChanges, intakeForDay, intakeLine, needsIntake, openIntake, readIntake } from './glow-sport-intake.mjs';
import { createPracticeVoice } from './glow-practice-voice.mjs';
import './practice/sport-tips.js';
import './practice/sport-catalog-core.js';
import './practice/sport-extra-core.js';
import './practice/sport-health.js';

const dateFormat = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('ru', { weekday: 'short', timeZone: 'UTC' });
const clockFormat = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });
const dayTime = date => new Date(`${date}T12:00:00Z`);
const equipmentKeys = { db: 'dumbbells', kb: 'kettlebell', bar: 'barbell', pull: 'pullup_bar', dip: 'parallel_bars', bench: 'bench', mat: 'mat' };
const muscleKeys = { Грудь: ['chest'], Спина: ['lats', 'mid_back', 'lower_back'], Плечи: ['delts_front', 'delts_side', 'delts_rear'],
  Руки: ['biceps', 'triceps', 'forearms'], Пресс: ['abs'], Ягодицы: ['glutes'], Ноги: ['quads', 'hamstrings', 'calves'] };
const targetUnits = { kg: 'кг', reps: 'повт.', seconds: 'с' };
const libraryGroups = { all: 'Все', legs: 'Ноги', chest: 'Грудь', back: 'Спина', shoulders: 'Плечи и шея', arms: 'Руки', abs: 'Корпус' };
let catalogRequest, substitutionRequest;
async function readExerciseData(file, error) {
  // The main release shares the catalog with the other Flow clients.
  const url = file === 'sport-catalog.json' && document.documentElement.dataset.glowRelease === 'true'
    ? new URL(file, document.baseURI) : new URL('./practice/' + file, import.meta.url);
  const reply = await fetch(url);
  if (!reply.ok) throw Error(error);
  return reply.json();
}
function exerciseCatalog() {
  catalogRequest ||= readExerciseData('sport-catalog.json', 'Каталог упражнений недоступен')
    .then(seed => window.SportCatalogCore.normalize(seed, { bands: ['band', 'mini_band'] }))
    .catch(error => { catalogRequest = null; throw error; });
  return catalogRequest;
}
function exerciseSubstitutions() {
  substitutionRequest ||= readExerciseData('sport-substitutions.json', 'Замены упражнений недоступны')
    .catch(error => { substitutionRequest = null; throw error; });
  return substitutionRequest;
}
const disabled = (root, selector) => root.querySelectorAll(selector).forEach(button => { button.disabled = true; });
const template = html => { const node = document.createElement('template'); node.innerHTML = html; return node; };
const setText = (root, selector, value) => { const node = root.querySelector(selector); if (node) node.textContent = value; };
const remove = (root, selector) => root.querySelectorAll(selector).forEach(node => node.remove());
const report = task => void Promise.resolve().then(task).catch(error => toast(error.message));

export function connectPrototypeSport() {
  const runner = prototypeWorkout({ request: (op, params) => api.modern.request(op, params),
    refresh: () => api.modern.load(),
    watch: (node, sessionId) => showWorkoutHealth(node, sessionId, 12),
    review: sessionId => api.request('consult', { mode: 'history', session_id: sessionId,
      messages: [{ role: 'user', text: 'Коротко разбери эту тренировку по подходам и пульсу.' }] }),
    maxDumbbell: () => Number(api.state()?.equipment?.dumbbells?.kg) || null,
    lastWeight(exercise) {
      const last = api.modern.lastLoad(exercise);
      if (last) return last;
      const entry = api.core()?.latestWeight?.(api.state(), exercise.name);
      return entry?.kilograms != null ? { kg: entry.kilograms, basis: entry.basis } : null;
    } });
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./glow-prototype-sport.css', import.meta.url).href;
  document.head.append(style);
  const selected = () => curId() === 'practice' && S.prac === 'sport';
  const sport = connectGlowSport({ active: () => true, selected, presentation: runner,
    redraw() { if (selected()) spPaint(); } });
  const api = sport.prototype;
  if (!SPEQ.some(([key]) => key === 'dip')) {
    SPS.eq.dip = [false, '—'];
    SPEQ.splice(SPEQ.findIndex(([key]) => key === 'pull') + 1, 0, ['dip', 'Брусья']);
  }
  const original = { today: spToday, program: spProg, history: spHist, ai: spAiSheet,
    settings: R.spset, preferences: R.spsetp, sport: bindSport, exercise: spExSheet };
  const readiness = new Map();
  const substitutions = new Map();
  const openWeeks = new Map(), openDays = new Map();
  let swappingSchedule = false, suppressDragClick = 0;
  const dismissedTips = new Set(), dismissedShifts = new Set();
  let selectedDate, weekDays, history = [], generationId, openedSheet = 0, measurementId;
  let calendarDay, calendarTimer;
  let suppressWeekTap = false;
  let selectedWorkoutKey;
  let schedule, scheduleKey, schedulePending = false, scheduleRetryAt = 0, tipSourcesOpen = false;
  let inventorySettings, inventoryLoading, inventoryEpoch, inventoryError, inventorySaving = false;
  // Тренировка дня (17.12): выбор фокуса, длительности и сложности; сборка идёт в фоне на сервере.
  // Выбор проще (17.12): один из типов дня прежней программы — Верх/Низ А и Б — или мобилити.
  const DAY_TYPES = [['upper_a', 'Верх А', 'грудь и спина'], ['lower_a', 'Низ А', 'квадрицепс и задняя поверхность'],
    ['upper_b', 'Верх Б', 'плечи и руки'], ['lower_b', 'Низ Б', 'ягодицы и бицепс бедра'], ['full', 'Фулбади', 'всё тело'], ['mobility', 'Мобилити', '3 части по желанию']];
  const DAY_LEVELS = [['light', 'Лёгкая'], ['normal', 'Обычная'], ['hard', 'Тяжёлая']];
  const dayChoice = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('flow.sport.day') || '{}');
      return { focus: new Set(), minutes: [30, 45, 60].includes(saved.minutes) ? saved.minutes : 45,
        level: DAY_LEVELS.some(([id]) => id === saved.level) ? saved.level : 'normal' };
    } catch { return { focus: new Set(), minutes: 45, level: 'normal' }; }
  })();
  let dayBuild = null, dayBuilderOpen = false, dayAvoid, dayTypePicked = false;
  /** The strength type after the last one done, in the order Верх А → Низ А → Верх Б → Низ Б. */
  function nextDayType() {
    const strength = DAY_TYPES.slice(0, 4);
    // Completed sessions come newest first.
    const last = api.modern.sessions().map(row => strength.findIndex(([, name]) => String(row.title || '').startsWith(name)))
      .find(index => index >= 0);
    return strength[last == null ? 0 : (last + 1) % strength.length][0];
  }

  // Сделанная тренировка стоит в календаре в тот день, когда её выполнили; её день в программе освобождается.
  const calendarDate = row => row.finished && row.doneDate ? row.doneDate : row.date;
  function calendar() {
    const today = api.today();
    if (!selectedDate || (selectedDate === calendarDay && today !== calendarDay)) {
      selectedDate = today;
      selectedWorkoutKey = null;
    }
    calendarDay = today;
    const core = api.core();
    const first = core.offsetDateKey(selectedDate, -((dayTime(selectedDate).getUTCDay() + 6) % 7));
    const workouts = api.workouts();
    weekDays = SPW.map((day, index) => core.offsetDateKey(first, index));
    for (const [index, key] of weekDays.entries()) {
      const day = dayTime(key);
      const rows = workouts.filter(row => calendarDate(row) === key);
      const workout = rows[0];
      SPW[index] = { d: dayFormat.format(day), n: day.getUTCDate(), t: workout ? label(workout.title) : null,
        st: workout?.finished ? 'done' : key === today && workout ? 'today' : workout ? 'plan' : 'rest' };
    }
    SPD.sel = Math.max(0, weekDays.indexOf(selectedDate));
    return workouts.filter(row => calendarDate(row) === selectedDate);
  }
  function activeKey() { return api.modern.activeWorkout()?.workout_key; }
  function shiftToday() {
    const shift = schedule?.last_shift;
    if (!shift || schedule.plan_version !== api.modern.activePlan()?.current_version) return null;
    const date = new Date(shift.created_at);
    return Number.isFinite(+date) && api.core().todayKey(date) === api.today() && Number(shift.days) > 0 ? shift : null;
  }
  async function reloadSchedulePlan(plan) {
    const stillCurrent = () => {
      const current = api.modern.activePlan();
      return current?.id === plan.id && current.current_version === plan.current_version;
    };
    await api.modern.load();
    // An existing load can finish with the version it read before the shift.
    if (stillCurrent() && !api.modern.error()) await api.modern.load();
    if (stillCurrent()) throw Error('Не удалось обновить расписание');
  }
  async function refreshSchedule() {
    const plan = api.modern.activePlan(), today = api.today();
    if (!plan?.id || !today || !navigator.onLine || schedulePending || activeKey() || isDayPlan()) return;
    const key = JSON.stringify([plan.id, plan.current_version, today]);
    if (key === scheduleKey && Date.now() < scheduleRetryAt) return;
    scheduleKey = key;
    schedulePending = true;
    scheduleRetryAt = Infinity;
    try {
      const status = await api.modern.request('schedule_status', { plan_id: plan.id });
      if (!selected() || SPD.tab !== 'today' || document.hidden || api.today() !== today
          || api.modern.activePlan() !== plan || activeKey()) {
        scheduleRetryAt = 0;
        return;
      }
      schedule = status;
      if (status.plan_version !== plan.current_version) {
        await reloadSchedulePlan(plan);
      } else if (status.today === today && status.missed > 0 && !status.blocked) {
        const reply = await api.modern.request('schedule_shift', {
          plan_id: plan.id, expected_version: status.plan_version,
        });
        if (reply.shifted || reply.duplicate) await reloadSchedulePlan(plan);
        else if (reply.blocked) schedule = reply;
      }
    } catch (error) {
      scheduleRetryAt = Date.now() + 60_000;
      if (error.message === 'schedule_stale') {
        try { await reloadSchedulePlan(plan); } catch { /* Retry on the next minute tick. */ }
      }
    } finally {
      schedulePending = false;
      if (selected() && SPD.tab === 'today' && scheduleRetryAt !== 0) spPaint();
    }
  }
  function coachTip(shift) {
    if (api.state()?.coachSettings?.dailyTips === false) return '';
    const workout = api.workouts().filter(row => row.date === api.today()).map(row => ({ ...row, kind: row.raw?.kind, workout: row.raw }));
    // Тренировка дня (18.12): несобранный день — день выбора, а не отдыха; советы — о тренировке.
    if (isDayPlan() && !workout.some(row => row.kind === 'main' || row.kind === 'splits')) workout.push({ kind: 'main', date: api.today() });
    const tip = window.SportTips.pickToday(api.state(), workout, api.today(), shift && { shifted: true, missed: shift.missed });
    if (!tip || dismissedTips.has(tip.id)) return '';
    const view = template(spTipHTML({ tp: tip.topic, t: label(tip.title), x: label(tip.text), src: tip.cites.map(source => label(source.cite)) }, tip.id, tipSourcesOpen));
    view.content.querySelectorAll('.sptsl .chip').forEach((node, index) => {
      const url = tip.cites[index].url;
      if (!/^https:\/\//i.test(url)) return;
      const link = document.createElement('a');
      link.className = node.className; link.textContent = node.textContent;
      link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      node.replaceWith(link);
    });
    const more = view.content.querySelector('[data-sptsrc]');
    more.setAttribute('aria-expanded', String(tipSourcesOpen));
    return view.innerHTML;
  }
  function availability() {
    return `<div class="glass empty in" role="status">${label(api.problem() || 'Загружаем тренировки…')}
      ${api.problem() ? '<button class="btn glass" data-sport-retry>Повторить</button>' : ''}</div>`;
  }
  const isDayPlan = () => api.modern.activePlan()?.content?.program?.id === 'flow-day';
  function avoided() {
    dayAvoid ||= new Map(Object.entries(api.state()?.dayAvoid || {}).map(([id, item]) => [id, item?.name || id]));
    return dayAvoid;
  }
  // Мышцы типа дня для фигуры в карточке (основные, второстепенные) — как у карточки тренировки.
  const DAY_ZONES = { upper_a: [['chest', 'back'], ['shoulders', 'arms']], upper_b: [['shoulders', 'arms'], ['chest']],
    lower_a: [['legs'], ['glutes', 'abs']], lower_b: [['glutes'], ['legs', 'abs']], full: [['legs', 'glutes', 'back', 'chest'], ['shoulders', 'arms', 'abs']], mobility: [[], ['back', 'shoulders', 'legs']] };
  /** Builder in the language of the day card (17.12): figure, title, the same rows as «Самочувствие/Боль». */
  function dayBuilder(hasWorkout) {
    const building = dayBuild?.status === 'queued' || dayBuild?.status === 'running';
    const next = nextDayType();
    if (!dayTypePicked || dayChoice.focus.has('mobility')) { dayChoice.focus = new Set([next]); dayTypePicked = false; }
    const type = [...dayChoice.focus][0];
    const [, name, sub] = DAY_TYPES.find(([id]) => id === type) || DAY_TYPES[0];
    const [primary, secondary] = DAY_ZONES[type] || [[], []];
    const level = DAY_LEVELS.find(([id]) => id === dayChoice.level)?.[1].toLowerCase();
    const avoid = [...avoided()];
    const off = building ? ' disabled' : '';
    const about = readIntake(api.core(), api.state());
    const mini = (cls, rows, current, attr) => `<div class="ezmini ${cls}">${rows.map(([id, text]) =>
      `<button type="button" class="${String(id) === String(current) ? 'on' : ''}" ${attr}="${id}" aria-pressed="${String(id) === String(current)}"${off}>${text}</button>`).join('')}</div>`;
    return `<div class="glass ezhero sphero sport-builder" data-sport-builder aria-label="Тренировка дня">
      <div class="ezh1">${spFig(primary, secondary)}<span class="ezt"><small>${building ? 'Тренер собирает…' : type === next ? 'Сегодня по очереди' : 'Собрать на сегодня'}</small><b>${name}</b><em>${sub} · ${type === 'full' ? `${dayChoice.minutes} мин вместе с мобилити` : `силовая ≈ ${dayChoice.minutes} мин + растяжка`} · ${level}</em></span>
        ${hasWorkout ? `<button type="button" class="spx" data-sport-day-close aria-label="Не пересобирать"${off}>${spI.x}</button>` : ''}</div>
      <div class="spask">
        <span>Тип</span>${mini('sp4 sport-day-types', [DAY_TYPES.find(([id]) => id === 'full'), ...DAY_TYPES.slice(0, 4)].map(([id, title]) => [id, title]), type, 'data-sport-day-focus')}
        <span>Время</span>${mini('sp3', [30, 45, 60].map(min => [min, `${min} мин`]), dayChoice.minutes, 'data-sport-day-min')}
        <span>Нагрузка</span>${mini('sp3', DAY_LEVELS, dayChoice.level, 'data-sport-day-level')}
      </div>
      ${avoid.length ? `<div class="spzones sport-builder-avoid"><small>Не ставить</small>${avoid.map(([id, title]) =>
        `<button type="button" class="chip" data-sport-day-unavoid="${label(id)}" aria-label="Вернуть ${label(title)}"${off}>${label(title)}${spI.x}</button>`).join('')}</div>` : ''}
      ${about.filled ? `<button type="button" class="sport-builder-about" data-sport-about${off}><span><small>Под тебя</small>${intakeLine(about)}</span>${ic.chev}</button>` : ''}
      ${dayBuild?.error ? `<div class="spstop" role="alert">${spI.flag}<span>${label(dayBuild.error)}</span></div>` : ''}
      <div class="ezbtns sport-builder-go"><button type="button" class="btn main" data-sport-day-build${off}>${spI.spark}${building ? 'Собираю…' : 'Собрать'}</button>
        <button type="button" class="btn glass" data-sport-day-mobility${off}>${spI.fire || spI.spark}Мобилити</button></div>
      ${!isDayPlan() && api.modern.activePlan() ? `<small class="spnote">«${label(api.modern.activePlan().title)}» уйдёт в архив, история останется</small>` : ''}
    </div>`;
  }
  /** The questionnaire; `after` runs once the answers are saved. */
  function showIntake(action, after) {
    openIntake({ answers: readIntake(api.core(), api.state()), icons: spI, figure: spFig, today: api.today(), active: selected, action, spark: !!after,
      async submit(answers) {
        await patchSettings(intakeChanges(api.core(), api.state(), answers));
        closeSy();
        if (selected()) spPaint();
        if (after) after(); else { sfx('ok'); toast('Сохранено'); }
      } });
  }
  /** The first workout waits for the questionnaire. */
  function startBuild() {
    if (!api.core() || !api.state()) return toast('Дождись загрузки Спорта');
    if (needsIntake(readIntake(api.core(), api.state()))) showIntake('Собрать тренировку', () => void buildDay());
    else void buildDay();
  }
  function pickDayFocus(id) {
    dayChoice.focus = new Set([id]);
    dayTypePicked = true;
  }
  function saveDayChoice() {
    try { localStorage.setItem('flow.sport.day', JSON.stringify({ minutes: dayChoice.minutes, level: dayChoice.level })); } catch { /* private mode */ }
  }
  async function buildDay() {
    if (!dayChoice.focus.size || dayBuild?.status === 'queued' || dayBuild?.status === 'running') return;
    saveDayChoice();
    const requestId = crypto.randomUUID();
    dayBuild = { requestId, status: 'queued' };
    spPaint();
    try {
      const { equipment, note } = intakeForDay(api.core(), api.state()), context = planPacket().context;
      const reply = await api.request('day_build', { requestId, focus: [...dayChoice.focus], minutes: dayChoice.minutes,
        level: dayChoice.level, ...(note ? { note } : {}), context: equipment ? { ...context, equipment } : context });
      if (dayBuild?.requestId !== requestId) return;
      dayBuild = { requestId, status: reply.status, error: reply.error };
      const until = Date.now() + 170_000;
      while (dayBuild?.requestId === requestId && ['queued', 'running'].includes(dayBuild.status) && Date.now() < until) {
        await new Promise(resolve => setTimeout(resolve, 3000));
        const status = await api.request('day_status', { requestId }).catch(() => null);
        if (status && dayBuild?.requestId === requestId) dayBuild = { requestId, status: status.status, error: status.error };
      }
      if (dayBuild?.requestId !== requestId) return;
      if (dayBuild.status === 'ready') {
        await api.modern.load();
        dayBuild = null; dayBuilderOpen = false; dayTypePicked = false;
        selectedDate = api.today(); selectedWorkoutKey = null;
        sfx('tick'); buzz(12);
        toast('Тренировка собрана');
      } else if (dayBuild.status !== 'failed') dayBuild = { requestId, status: 'failed', error: 'Тренер не успел. Попробуй ещё раз.' };
    } catch (error) {
      if (dayBuild?.requestId === requestId) dayBuild = { requestId, status: 'failed', error: error.message };
    } finally {
      if (selected()) spPaint();
    }
  }
  async function setAvoid(id, name, remove) {
    await api.request('day_avoid', { exercise_id: id, name, ...(remove ? { remove: true } : {}) });
    if (remove) avoided().delete(id); else avoided().set(id, name);
  }
  function renderToday() {
    if (!api.view() || !api.today()) return availability();
    const workouts = calendar();
    // Mobility day (02.12): several optional parts on one date, done in any order at any time.
    const parts = workouts.filter(row => row.raw?.kind === 'splits');
    const first = workouts.find(row => row.key === selectedWorkoutKey) || workouts.find(row => row.key === activeKey())
      || workouts.find(row => row.raw?.kind === 'main') || parts.find(row => !row.finished) || workouts[0];
    selectedWorkoutKey = first?.key;
    const selectedIndex = SPD.sel;
    const day = SPW[selectedIndex];
    const input = readiness.get(selectedDate);
    Object.assign(SPD, { ready: input?.ready || 0, pain: input?.pain || 'none', zone: input?.zone || null, auto: false, fix: false, warm: false });
    // Упражнения блока осанки — по самой программе (тип блока), а не только по отметке в списке упражнений.
    const planBlocks = first?.raw?.blocks || api.modern.activePlan()?.content?.workouts?.find(row => row.workout_key === first?.key)?.blocks || [];
    const postureIds = new Set(planBlocks.filter(block => block.type === 'posture').flatMap(block => block.exercises.map(item => item.plan_exercise_id)));
    const exerciseList = (first?.exercises || []).map((exercise, index) => ({
      ...prototypeExercise(exercise, index),
      posture: exercise.blockType === 'posture' || postureIds.has(exercise.id) || postureIds.has(exercise.raw?.plan_exercise_id),
      secondsPerSet: exercise.raw?.execution_seconds, rest: exercise.raw?.rest_seconds,
      // Between the sides there is only a short switch, not a full rest.
      sideSaving: exercise.raw?.sides === 2 ? exercise.sets / 2 * Math.max(0, (exercise.raw.rest_seconds || 0) - (exercise.raw.side_rest_seconds ?? 15)) : 0,
    }));
    const posture = exerciseList.filter(exercise => exercise.posture);
    const previousDay = spDay;
    const oldOn = SPR.on, previousPhase = SPR.phase;
    const current = activeKey();
    SPD.banHide = true;
    SPD.tips = false;
    SPD.tipX = first && !first.finished && !first.readOnly ? 'today' : 'rest';
    SPD.cam = api.state()?.coachSettings?.cameraCoach !== false;
    SPR.on = current && current === first?.key ? 1 : 0;
    SPR.phase = 'intro';
    // Render the same training-day card when looking back at an unstarted day.
    if (first) SPW[selectedIndex] = { ...day, t: label(first.title),
      st: first.finished ? 'done' : first.readOnly ? 'plan' : 'today' };
    spDay = () => exerciseList;
    let view;
    const preview = first?.readOnly || first?.finished;
    try {
      view = template(original.today(posture));
      if (preview) {
        SPW[selectedIndex] = { ...SPW[selectedIndex], st: 'today' };
        const details = template(original.today(posture)).content;
        for (const card of details.querySelectorAll('.spcomp:has([data-spex])')) {
          const heading = card.previousElementSibling;
          if (heading?.matches('.sylab')) view.content.append(heading);
          view.content.append(card);
        }
      }
    } finally { spDay = previousDay; SPR.on = oldOn; SPR.phase = previousPhase; SPW[selectedIndex] = day; }
    const root = view.content;
    // Muscle map of the day card comes from this workout's main exercises (the prototype draws a fixed
    // placeholder for other days, and the posture block would light up legs on an upper-body day).
    const mainMoves = exerciseList.filter(exercise => !exercise.posture);
    const dayFigure = root.querySelector('.sphero .ezh1 .spfig');
    if (dayFigure && mainMoves.length) {
      dayFigure.outerHTML = spFig(mainMoves.map(exercise => exercise.z[0]).filter(Boolean), mainMoves.flatMap(exercise => exercise.z.slice(1)));
    }
    const week = root.querySelector('.spweek');
    const weekStart = dayTime(weekDays[0]), weekEnd = dayTime(weekDays.at(-1));
    week.dataset.sportCalendarWeek = weekDays[0];
    week.setAttribute('role', 'group');
    week.setAttribute('aria-label', `Неделя ${dateFormat.formatRange(weekStart, weekEnd)}`);
    week.querySelectorAll('[data-spday]').forEach((button, index) => {
      button.setAttribute('aria-pressed', String(index === selectedIndex));
    });
    const fullBody = /^Фулбади/.test(root.querySelector('.sphero .ezh1 .ezt b')?.textContent.trim() || '');
    remove(root, '.spmot,.sptip,.sprec,.spwarm,.spwarmr');
    root.querySelectorAll('.sylab span:first-child').forEach(node => { if (/^Осанка · после основной/.test(node.textContent)) node.textContent = fullBody ? 'Мобилити · в конце тренировки' : 'Растяжка и осанка · после силовой'; });
    if (preview) remove(root, '.spcomp .spsw');
    const earlyStart = root.querySelector('[data-spnow]');
    if (earlyStart && current === first?.key) earlyStart.innerHTML = spI.play + 'Продолжить';
    const title = root.querySelector('.sphero .ezh1 .ezt small');
    if (title) title.textContent = dateFormat.format(dayTime(selectedDate)) + (first?.finished ? ' · сделано' : '');
    const meta = root.querySelector('.sphero .ezh1 .ezt > em');
    // Время силовой — без растяжки (18.12): растяжка идёт после и считается отдельно.
    const strengthMin = Math.round(mainMoves.reduce((sum, exercise) => sum + spBlockSec(exercise) - exercise.sideSaving, 0) / 60);
    if (meta && first) meta.textContent = `${mainMoves.length} упр. · ${spSets(mainMoves)} подходов${fullBody && posture.length ? ` · ≈ ${Math.round(exerciseList.reduce((sum, exercise) => sum + spBlockSec(exercise) - (exercise.sideSaving || 0), 0) / 60)} мин вместе с мобилити`
      : `${strengthMin ? ` · ≈ ${strengthMin} мин` : ''}${posture.length ? ` + растяжка ${spPostMin(posture)} мин` : ''}`}`;
    const finished = root.querySelector('.sphero .spok');
    if (first?.finished && finished) {
      finished.classList.add('glass', 'prototype-sport-complete');
      finished.querySelector('span').textContent = `Готово · ${first.counts.reduce((sum, count) => sum + count, 0)} из ${spSets(exerciseList)} подходов`;
    }
    disabled(root, '[data-spfix]');
    const changed = substitutions.get(first?.key);
    if (changed && changed.version === api.modern.activePlan()?.current_version && !first.finished && current !== first.key) {
      const replaced = root.querySelector(`[data-spswap="${changed.index}"]`);
      if (replaced) {
        replaced.removeAttribute('data-spswap'); replaced.dataset.sportUndoSwap = '';
        replaced.innerHTML = spI.undo; replaced.ariaLabel = 'Вернуть упражнение';
      }
    }
    if (current && current !== first?.key) {
      root.querySelector('.spweek').insertAdjacentHTML('afterend', `<button class="btn main sygo" data-sport-resume>${spI.play}Продолжить тренировку</button>`);
      disabled(root, '[data-sprun],[data-spnow]');
    }
    if (parts.length > 1) {
      const done = parts.filter(row => row.finished).length;
      root.querySelector('.sphero')?.insertAdjacentHTML('beforebegin', `<section class="glass sport-day-parts" aria-label="Части мобилити">
        <p><b>Мобилити · по желанию</b><small>Любая часть в любое время · сделано ${done} из ${parts.length}</small></p>
        <div role="group">${parts.map((row, index) => `<button type="button" data-sport-workout="${label(row.key)}" aria-pressed="${row.key === first?.key}"${row.finished ? ' data-done' : ''}>
          <small>Часть ${index + 1}${row.finished ? ' · сделано' : ''}</small><b>${label(String(row.title).replace(/^Мобилити · /, ''))}</b></button>`).join('')}</div></section>`);
    }
    if (selectedDate === api.today() && !current && api.core().isSport2Enabled(api.state())) {
      const pending = workouts.filter(row => !row.finished);
      const built = workouts.some(row => row.raw?.kind === 'main' || row.raw?.kind === 'splits');
      const hero = root.querySelector('.sphero');
      if (!built || dayBuilderOpen || dayBuild) {
        if (hero) hero.outerHTML = dayBuilder(built);
        else root.querySelector('.spweek').insertAdjacentHTML('afterend', dayBuilder(built));
      } else if (hero) {
        // «Пересобрать» живёт в карточке тренировки рядом с «Начать», как вторая кнопка пары.
        const go = hero.querySelector('[data-sprun],[data-spnow]');
        const again = `<button type="button" class="btn glass" data-sport-day-open>${spI.spark}${pending.length ? 'Пересобрать' : 'Собрать ещё'}</button>`;
        if (go && pending.length) go.outerHTML = `<div class="ezbtns sport-day-actions">${go.outerHTML}${again}</div>`;
        else hero.insertAdjacentHTML('beforeend', `<div class="ezbtns sport-day-actions">${again}</div>`);
      }
    }
    if (api.problem()) root.querySelector('.spweek').insertAdjacentHTML('afterend', availability());
    if (first && !api.core().isSport2Enabled(api.state())) {
      disabled(root, '[data-sprun],[data-spnow]');
      root.querySelector('.sphero').insertAdjacentHTML('beforeend', '<p class="spnote">Запуск на этом экране доступен в Спорте 2.0</p>');
    }
    if (selectedDate === api.today()) {
      const shift = shiftToday();
      const notice = shift && !dismissedShifts.has(shift.version) ? `<div class="glass spban moved"><span class="ic">${spI.prog}</span><span class="ezt"><b>Пропуск перенесён</b><em>Расписание сдвинуто на ${Number(shift.days)} ${fnPl(Number(shift.days), 'день', 'дня', 'дней')}</em></span><button class="spx" data-sport-shift-close aria-label="Скрыть">${spI.x}</button></div>` : '';
      const hero = root.querySelector('.sphero');
      if (hero) hero.insertAdjacentHTML('beforebegin', notice + coachTip(shift));
      const activePlan = api.modern.activePlan();
      const recent = api.modern.sessions()[0];
      if (hero && activePlan && api.core().isSport2Enabled(api.state())) hero.insertAdjacentHTML('afterend',
        `<div class="glass span" data-sport-analysis="" data-sport-analysis-optional hidden
          data-sport-analysis-plan="${label(activePlan.id)}"
          data-sport-analysis-source="${activePlan.current_version}:${label(recent?.id || '')}:${recent?.results_revision ?? 0}"></div>`);
    }
    return view.innerHTML;
  }
  function renderProgram() {
    const today = api.today();
    if (!api.view() || !today) return availability();
    const plan = api.modern.activePlan();
    const workouts = [...api.workouts()].sort((a, b) => a.date.localeCompare(b.date));
    const start = workouts[0]?.date;
    const weekFor = date => Math.max(0, Math.floor((dayTime(date) - dayTime(start)) / 604800000));
    const currentWeek = start ? weekFor(today) : 0;
    const weekCount = start ? weekFor(workouts.at(-1).date) + 1 : 0;
    const weeks = new Map();
    for (const row of workouts) {
      const week = weekFor(row.date);
      if (!weeks.has(week)) weeks.set(week, []);
      weeks.get(week).push(row);
    }
    SPV.splice(0, SPV.length, ...(plan ? [{ t: label(plan.title), s: `Версия ${Number(plan.current_version) || 1}`, d: dateFormat.format(dayTime(start || today)) }] : []));
    const view = template(original.program());
    const root = view.content;
    // Optional mobility parts are listed, but never counted as planned workouts.
    const required = workouts.filter(row => row.raw?.kind !== 'splits');
    const done = required.filter(row => row.finished).length;
    const heading = root.querySelector('.ezh1');
    heading.firstElementChild.outerHTML = ezRing(required.length ? done / required.length : 0, null, `<b>${done}</b><small>из ${required.length}</small>`);
    // План «Тренировка дня» (17.12) — журнал собранных тренировок, без недель программы.
    const dayPlan = isDayPlan() || !plan;
    remove(root, '[data-spai]');
    setText(root, '.ezh1 .ezt small', dayPlan ? 'Собирается на «Сегодня»' : start ? `Неделя ${Math.min(currentWeek + 1, weekCount)} из ${weekCount} · с ${dateFormat.format(dayTime(start))}` : 'Программа');
    setText(root, '.ezh1 .ezt b', plan?.title || 'Тренировка дня');
    if (dayPlan) {
      // Тренировка дня (18.12): ни кольца «N из N», ни недель программы, ни версий — фигура мышц, отработанных за 7 дней.
      const weekAgo = api.core().offsetDateKey(today, -6);
      const recent = required.filter(row => row.finished && calendarDate(row) >= weekAgo && calendarDate(row) <= today);
      const zones = recent.flatMap(row => row.exercises.filter(item => item.blockType !== 'posture' && item.blockType !== 'warmup')
        .map((item, index) => prototypeExercise(item, index).z || []));
      heading.firstElementChild.outerHTML = spFig(zones.map(z => z[0]).filter(Boolean), zones.flatMap(z => z.slice(1)));
      setText(root, '.ezh1 .ezt em', `За 7 дней: ${recent.length} ${fnPl(recent.length, 'тренировка', 'тренировки', 'тренировок')} · всего ${required.filter(row => row.finished).length}`);
      [...root.querySelectorAll('.sylab')].filter(node => /Версии/.test(node.textContent)).forEach(node => node.remove());
      remove(root, '.spver,.ezbtns,.spwks');
    } else setText(root, '.ezh1 .ezt em', required.length ? `Тренировок в плане: ${required.length}` : 'Можно составить новую программу');
    const strip = root.querySelector('.spwks');
    if (strip) strip.innerHTML = [...weeks].map(([week, rows]) => {
      const dots = rows.filter(row => row.raw?.kind !== 'splits').map(row => `<i class="${row.finished ? 'ok' : row.date === today ? 'now' : ''}"></i>`).join('');
      return `<span class="${week === currentWeek ? 'cur' : ''}"><small>${week + 1}</small>${dots}</span>`;
    }).join('');
    if (strip && !weeks.size) strip.remove();
    remove(root, '.spdl');
    const list = root.querySelector('.sylab + .list');
    list.previousElementSibling.remove();
    list.outerHTML = [...weeks].map(([week, rows]) => {
      const key = `${plan?.id || ''}:${week}`;
      const current = week === currentWeek;
      const open = openWeeks.get(key) ?? current;
      const firstDay = api.core().offsetDateKey(start, week * 7);
      const period = dateFormat.formatRange(dayTime(firstDay), dayTime(api.core().offsetDateKey(firstDay, 6)));
      const strength = rows.filter(row => row.raw?.kind !== 'splits').length;
      const count = `${strength} ${fnPl(strength, 'тренировка', 'тренировки', 'тренировок')}`;
      const movable = rows.filter(row => row.raw?.kind !== 'splits' && row.date >= today && !row.finished && row.key !== activeKey());
      const canSwap = new Set(movable.length > 1 && new Set(movable.map(row => row.date)).size > 1 ? movable.map(row => row.key) : []);
      const card = (row, part = 0) => {
        const date = dayTime(row.date);
        const status = row.finished ? (row.doneDate && row.doneDate !== row.date ? 'сделано ' + dateFormat.format(dayTime(row.doneDate)) : 'сделано')
          : row.date === today ? 'сегодня' : dayPlan && row.date < today ? 'не сделано' : 'по плану';
        const key = label(row.key);
        const grip = canSwap.has(row.key) ? `<button type="button" class="sport-plan-grip" data-sport-grip aria-label="Поменять местами: ${label(row.title)}">
          ${I('<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3" stroke-linecap="round"/>')}
        </button>` : '';
        return `<div class="sport-plan-row" data-sport-slot="${key}" data-date="${row.date}"><button type="button" class="rw" data-sport-workout="${key}"><span class="ic"><b>${date.getUTCDate()}</b></span><span><b>${label(part ? String(row.title).replace(/^Мобилити · /, '') : row.title)}</b><small>${part ? `часть ${part} · ${row.finished ? 'сделано' : 'по желанию'}` : `${dayFormat.format(date)} · ${status}`}</small></span>${row.finished ? `<span class="spdone">${ic.check}</span>` : ic.chev.replace('<svg','<svg class="chev"')}</button>${grip}</div>`;
      };
      // Mobility day (04.12): its optional parts sit in one card that opens to the list.
      const mobility = date => rows.filter(row => row.date === date && row.raw?.kind === 'splits');
      const cards = rows.map(row => {
        const parts = row.raw?.kind === 'splits' ? mobility(row.date) : [];
        if (parts.length < 2) return card(row);
        if (parts[0] !== row) return '';
        const date = dayTime(row.date), done = parts.filter(part => part.finished).length;
        const minutes = Math.round(parts.reduce((sum, part) => sum + part.exercises.reduce((total, item) =>
          total + item.sets * ((item.raw?.mode === 'timed' ? item.raw.work_seconds : item.raw?.execution_seconds) || 40) + Math.max(0, item.sets - 1) * (item.raw?.rest_seconds || 0), 0), 0) / 60);
        const key = `${plan?.id || ''}:${row.date}`;
        const status = done === parts.length ? 'сделано' : done ? `сделано ${done} из ${parts.length}` : row.date === today ? 'сегодня · по желанию' : 'по желанию';
        return `<details class="sport-plan-mobility" data-sport-mobility-day="${label(key)}"${openDays.get(key) ?? row.date === today ? ' open' : ''}>
          <summary class="rw"><span class="ic"><b>${date.getUTCDate()}</b></span><span><b>Мобилити · ${parts.length} ${fnPl(parts.length, 'часть', 'части', 'частей')}</b><small>${dayFormat.format(date)} · ${status}${minutes ? ` · ≈ ${minutes} мин` : ''}</small></span>${done === parts.length ? `<span class="spdone">${ic.check}</span>` : ic.chev.replace('<svg','<svg class="chev"')}</summary>
          <div class="sport-plan-mobility-parts">${parts.map((part, index) => card(part, index + 1)).join('')}</div></details>`;
      }).join('');
      return `<details class="glass list sport-plan-week" data-sport-plan-week="${label(key)}" data-current="${current}"${open ? ' open' : ''}>
        <summary><span class="ezt"><b>${dayPlan ? period : `Неделя ${week + 1}`}</b>${dayPlan ? '' : `<small>${period}</small>`}</span>
          <span class="sport-plan-week-count" aria-label="${count}">${strength}</span>${ic.chev}</summary>
        <div class="sport-plan-week-rows">${cards}</div></details>`;
    }).join('');
    disabled(root, '[data-spgo="sparch"]');
    return view.innerHTML;
  }
  async function swapSchedule(from, to, expected, planId) {
    if (swappingSchedule) throw Error('Подожди сохранения расписания');
    swappingSchedule = true;
    try {
      const reply = await api.modern.request('schedule_swap', {
        plan_id: planId, expected_version: expected, from_workout_key: from, to_workout_key: to,
      });
      await api.modern.load();
      const refreshed = api.modern.activePlan();
      if (!Number.isInteger(reply.version) || refreshed?.id !== planId || refreshed.current_version < reply.version) {
        throw Error('Даты сохранены. Обнови программу, чтобы увидеть изменения');
      }
      sfx('ok'); buzz(12); toast('Тренировки поменялись местами');
    } catch (error) {
      const messages = {
        plan_version_stale: 'Расписание обновилось. Выбери тренировки ещё раз',
        workout_started: 'Эта тренировка уже начата',
        workout_past: 'Можно менять только сегодняшние и будущие тренировки',
        different_workout_week: 'Выбери тренировку из той же недели',
      };
      if (!api.problem()) await api.modern.load();
      throw Error(messages[error.message] || error.message);
    } finally { swappingSchedule = false; }
  }

  function swapTargets(row) {
    return [...row.parentElement.querySelectorAll('[data-sport-slot]:has([data-sport-grip])')]
      .filter(target => target.dataset.date !== row.dataset.date);
  }

  function pickSwap(row) {
    const plan = api.modern.activePlan();
    const keys = swapTargets(row).map(target => target.dataset.sportSlot);
    const workouts = api.workouts().filter(workout => keys.includes(workout.key));
    if (!plan || !workouts.length) return;
    openSy('<div class="syh">Поменять местами</div><div class="glass list">' + workouts.map((workout, index) =>
      `<button type="button" class="rw" data-sport-swap-target="${index}"><span class="ic">${spI.swap}</span><span><b>${label(workout.title)}</b><small>${dateFormat.format(dayTime(workout.date))}</small></span>${ic.chev.replace('<svg','<svg class="chev"')}</button>`).join('') + '</div>', sheet => {
      for (const button of $$('[data-sport-swap-target]', sheet)) button.onclick = () => report(async () => {
        button.disabled = true;
        try {
          await swapSchedule(row.dataset.sportSlot, workouts[Number(button.dataset.sportSwapTarget)].key, plan.current_version, plan.id);
          if (button.isConnected) closeSy();
        } finally { button.disabled = false; }
      });
    });
  }

  function bindPlanGrip(grip) {
    const row = grip.closest('[data-sport-slot]');
    let drag;
    const targetAt = event => drag.targets.find(target => {
      const box = target.getBoundingClientRect();
      return event.clientY >= box.top && event.clientY < box.bottom && event.clientX >= box.left && event.clientX < box.right;
    });
    const targetMark = (target, enabled) => target?.toggleAttribute('data-sport-drop', enabled);
    grip.onpointerdown = event => {
      const plan = api.modern.activePlan();
      if (!event.isPrimary || event.button !== 0 || !plan || swappingSchedule) return;
      drag = { id: event.pointerId, y: event.clientY, version: plan.current_version, plan: plan.id, targets: swapTargets(row) };
      grip.setPointerCapture(event.pointerId);
    };
    grip.onpointermove = event => {
      if (event.pointerId !== drag?.id) return;
      const dy = event.clientY - drag.y;
      if (!drag.moving && Math.abs(dy) < 8) return;
      drag.moving = true;
      row.toggleAttribute('data-sport-dragging', true);
      row.style.translate = `0 ${dy}px`;
      const target = targetAt(event);
      if (target !== drag.target) {
        targetMark(drag.target, false);
        targetMark(drag.target = target, true);
      }
    };
    function end(event) {
      if (event.pointerId !== drag?.id) return;
      const { moving, version, plan } = drag;
      const target = moving && event.type === 'pointerup' ? targetAt(event) : null;
      targetMark(drag.target, false);
      drag = null;
      row.removeAttribute('data-sport-dragging');
      row.style.removeProperty('translate');
      if (moving) suppressDragClick = Date.now() + 350;
      if (target) report(() => swapSchedule(row.dataset.sportSlot, target.dataset.sportSlot, version, plan));
    }
    grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = end;
  }

  // History (04.12): progress and records from the sets actually saved, not prototype samples.
  let historySeries = [], historyExercise = null, historyCurve = null;
  const kgText = value => String(Math.round(value * 10) / 10).replace('.', ',');
  const setText2 = set => set.actual_kg != null && Number(set.actual_kg) > 0
    ? kgText(Number(set.actual_kg)) + ' кг × ' + (set.actual_reps ?? '—')
    : set.actual_reps != null ? '× ' + set.actual_reps : set.actual_seconds != null ? Number(set.actual_seconds) + ' с' : '—';
  function historyData() {
    const byId = new Map(api.modern.details().map(detail => [detail.session?.id, detail]));
    const series = new Map(), sessions = new Map();
    for (const row of history) {
      const detail = byId.get(row.id);
      if (!detail) continue;
      const date = workoutHistoryDate(row, api.core().todayKey);
      const plan = new Map((detail.session?.plan_snapshot?.workout?.blocks || []).flatMap(block =>
        block.exercises.map(item => [item.plan_exercise_id, { name: item.name, warmup: block.type === 'warmup' }])));
      const best = new Map(), shown = new Map();
      for (const set of detail.projection?.sets || []) {
        if (set.status !== 'confirmed') continue;
        const item = plan.get(set.plan_exercise_id);
        const name = set.performed_name || item?.name;
        if (!name || item?.warmup) continue;
        const key = set.exercise_id || name;
        const kg = Number(set.actual_kg), reps = Number(set.actual_reps);
        const value = kg > 0 && reps > 0 ? kg * (1 + reps / 30) : 0;
        const top = shown.get(key);
        if (!top || value > top.value || (!top.value && (Number(set.actual_reps) || Number(set.actual_seconds) || 0) > (Number(top.set.actual_reps) || Number(top.set.actual_seconds) || 0))) shown.set(key, { name, set, value });
        if (value && (!best.has(key) || best.get(key).value < value)) best.set(key, { name, value });
      }
      sessions.set(row.id, { date, sets: [...shown.values()], record: false });
      for (const [key, top] of best) {
        if (!series.has(key)) series.set(key, { key, name: top.name, points: [] });
        series.get(key).points.push({ date, value: top.value, session: row.id });
      }
    }
    const since = api.core().offsetDateKey(api.today(), -30);
    let records = 0;
    for (const item of series.values()) {
      item.points.sort((a, b) => a.date.localeCompare(b.date));
      let max = 0;
      item.points.forEach((point, index) => {
        if (index && point.value > max + 0.05) {
          sessions.get(point.session).record = true;
          if (point.date >= since) records++;
        }
        max = Math.max(max, point.value);
      });
    }
    return { sessions, records, series: [...series.values()].sort((a, b) => b.points.length - a.points.length || a.name.localeCompare(b.name, 'ru')) };
  }
  function renderHistory() {
    if (!api.view() || !api.today()) return availability();
    history = api.modern.sessions().filter(row => !row.status || row.status === 'completed');
    const data = historyData();
    historySeries = data.series;
    const pick = historySeries.find(item => item.key === historyExercise) || historySeries[0];
    historyExercise = pick?.key ?? null;
    historyCurve = pick?.points.length > 1 ? pick.points.map(point => point.value) : null;
    for (const key of Object.keys(SPHX)) delete SPHX[key];
    SPHX.real = [pick?.name || '', pick ? pick.points.map(point => point.value) : [0]];
    SPD.hx = 'real';
    SPH.splice(0, SPH.length, ...history.map(row => {
      const date = dayTime(workoutHistoryDate(row, api.core().todayKey));
      const info = data.sessions.get(row.id);
      return { d: Number.isFinite(+date) ? dateFormat.format(date) : '—', w: Number.isFinite(+date) ? dayFormat.format(date) : '—',
        t: label(row.title || 'Тренировка'), min: Math.floor((row.elapsed_seconds || 0) / 60), pr: info?.record ? 1 : 0,
        b: (info?.sets || []).map(top => [label(top.name), label(setText2(top.set))]) };
    }));
    const view = template(original.history());
    const root = view.content;
    setText(root, '.ezrow .ezstat:first-child b', history.length);
    setText(root, '.ezrow .ezstat:first-child small', fnPl(history.length, 'тренировка', 'тренировки', 'тренировок'));
    const lastMonth = api.core().offsetDateKey(api.today(), -30);
    const seconds = history.filter(row => workoutHistoryDate(row, api.core().todayKey) >= lastMonth)
      .reduce((sum, row) => sum + (row.elapsed_seconds || 0), 0);
    setText(root, '.ezrow .ezstat:nth-child(2) b', `${Math.floor(seconds / 3600)}ч ${Math.floor(seconds / 60) % 60}м`);
    setText(root, '.ezrow .ezstat:nth-child(3) b', data.records);
    setText(root, '.ezrow .ezstat:nth-child(3) small', fnPl(data.records, 'рекорд', 'рекорда', 'рекордов') + ' за месяц');
    const card = root.querySelector('.sph');
    if (card && !pick) {
      card.innerHTML = '<span class="ezt"><small>Сила</small><b>Пока нет данных</b><em>График появится после тренировок с весом</em></span>';
    } else if (card) {
      const first = pick.points[0], last = pick.points.at(-1);
      setText(card, '.ezt small', 'Сила · ' + pick.name);
      const big = card.querySelector('.ezt b');
      if (big) big.innerHTML = label(kgText(last.value)) + ' <i>кг</i>';
      const change = last.value - first.value;
      setText(card, '.ezt em', pick.points.length < 2 ? 'Первая запись · ' + dateFormat.format(dayTime(last.date))
        : (change >= 0 ? '+' : '−') + kgText(Math.abs(change)) + ' кг с ' + dateFormat.format(dayTime(first.date)));
      card.querySelector('.sphh .seg')?.remove();
      card.insertAdjacentHTML('beforeend', `<div class="sport-hist-pick" role="group" aria-label="Упражнение для графика">${historySeries.map((item, index) => `<button type="button" class="chip" data-sport-hist-ex="${index}" aria-pressed="${item === pick}">${label(item.name)}</button>`).join('')}</div>`);
      const graph = card.querySelector('#spCurve');
      if (!historyCurve) graph?.remove();
      setText(card, '.spnote', historyCurve ? 'Расчётный максимум по лучшему подходу каждой тренировки · разминка не считается'
        : 'Для графика нужны хотя бы две тренировки с этим упражнением');
      card.querySelector('.spnote')?.parentElement === card && card.append(card.querySelector('.spnote'));
    }
    root.querySelectorAll('.sphr').forEach((row, index) => {
      row.classList.remove('open');
      row.setAttribute('aria-expanded', 'false');
      const item = SPH[index];
      setText(row, 'small', [item.w, history[index].elapsed_seconds ? item.min + ' мин' : '', item.b.length ? item.b.length + ' упр.' : 'Подходы'].filter(Boolean).join(' · '));
    });
    if (!history.length) root.lastElementChild.innerHTML = '<div class="empty">Тренировок в истории пока нет</div>';
    return view.innerHTML;
  }
  async function readHistory(row, button) {
    if (!row) return;
    const list = button.querySelector('.rdx > span');
    const open = button.classList.toggle('open');
    button.setAttribute('aria-expanded', String(open));
    if (!open) {
      if (button.nextElementSibling?.hasAttribute('data-sport-history-extra')) button.nextElementSibling.remove();
      return;
    }
    button.insertAdjacentHTML('afterend', `<div class="sport-history-extra" data-sport-history-extra>
      <div class="glass span" data-sport-analysis="${label(row.id)}" data-sport-analysis-optional hidden></div>
      <div data-sport-history-health></div>
      <button type="button" class="btn glass" data-sport-history-coach>${spI.spark}Спросить тренера</button>
      </div>`);
    const panel = button.nextElementSibling;
    panel.querySelector('[data-sport-history-coach]').onclick = () => openCoach(row);
    void runner.showAnalysis(panel.querySelector('[data-sport-analysis]'));
    void showWorkoutHealth(panel.querySelector('[data-sport-history-health]'), row.id);
    list.textContent = 'Загружаем подходы…';
    const data = await api.modern.request('read_session', { session_id: row.id }).catch(() => null);
    if (!panel.isConnected) return;
    if (!data) { list.textContent = 'Подходы не загрузились'; return; }
    const values = data.projection?.sets || [];
    list.innerHTML = (data.session?.plan_snapshot?.workout?.blocks || []).flatMap(block => block.exercises).map(exercise => {
      const sets = values.filter(set => set.plan_exercise_id === exercise.plan_exercise_id && set.status === 'confirmed');
      const suffix = sets.map(set => [set.actual_kg == null ? '' : `${Number(set.actual_kg)} кг`, set.actual_reps ?? (set.actual_seconds == null ? '—' : `${Number(set.actual_seconds)} с`)].filter(Boolean).join(' × ')).join(' · ');
      return `<span class="spbs"><span>${label(exercise.name)}</span><b>${label(suffix || `${sets.length} из ${exercise.sets}`)}</b></span>`;
    }).join('');
  }
  let lastWatchSync;
  const watchPolls = new WeakMap();
  async function syncFinishWatch(sessionId, interval = 25_000) {
    const native = window.SportHealth;
    if (!native?.available || (lastWatchSync?.sessionId === sessionId && Date.now() - lastWatchSync.at < interval)) return;
    lastWatchSync = { sessionId, at: Date.now() };
    const state = await native.load();
    if (state?.enabled && ['ready', 'error'].includes(state.status)) await native.sync(true);
  }
  async function showWorkoutHealth(host, sessionId, left = 0) {
    clearTimeout(watchPolls.get(host));
    const finish = host.hasAttribute('data-sport-finish-health');
    const heading = '<span class="sptiph"><small>Данные с часов</small></span>';
    if (!host.isConnected) return;
    try {
      const data = await api.modern.request('health_session', { session_id: sessionId });
      if (!host.isConnected) return;
      const pulse = data.health;
      const candidates = data.candidates || [];
      const hasPulse = pulse?.hr_points >= 2;
      if (!finish && !pulse && !candidates.length) return;
      const checking = finish && !hasPulse && !candidates.length;
      const waiting = checking && left > 0;
      if (checking) {
        if (left === 12 || left === 6 || left === 0) void syncFinishWatch(sessionId, left ? 25_000 : 120_000);
        watchPolls.set(host, setTimeout(() => {
          if (host.isConnected && host.closest('.screen.on')) void showWorkoutHealth(host, sessionId, Math.max(0, left - 1));
        }, waiting ? 5000 : 20_000));
        const state = waiting ? 'waiting' : pulse ? 'linked' : 'empty';
        if (host.dataset.sportWatchState === state) return;
        host.dataset.sportWatchState = state;
      } else delete host.dataset.sportWatchState;
      host.classList.add('glass', 'span', 'sport-workout-health');
      host.innerHTML = `${heading}
        ${hasPulse ? `<b>Пульс · ${pulse.hr_avg_bpm} средний · ${pulse.hr_max_bpm} макс.</b>
          <p>${Math.floor(pulse.hr_coverage_s / 60)} мин покрытия${pulse.hr_timed_sets ? ` · подходы ${pulse.hr_matched_sets}/${pulse.hr_timed_sets}` : ''}</p>` :
          waiting ? '<p role="status">Ждём данные с часов…</p>' : pulse ? '<p>Тренировка привязана. Пульса пока недостаточно.</p>' :
            finish && !candidates.length ? '<p>Данные с часов пока не поступили</p>' : ''}
        ${candidates.map((item, index) => `<div class="spanb"><span>Совпадение · ${clockFormat.format(new Date(item.start))}–${clockFormat.format(new Date(item.end))}</span>
          <button type="button" class="btn sm glass" data-sport-link-watch="${index}">Привязать</button></div>`).join('')}
        ${finish && !hasPulse && !waiting && !candidates.length ? '<button type="button" class="btn sm glass" data-sport-watch-refresh>Обновить</button>' : ''}`;
      const refresh = host.querySelector('[data-sport-watch-refresh]');
      if (refresh) refresh.onclick = () => {
        refresh.disabled = true;
        void syncFinishWatch(sessionId, 0);
        void showWorkoutHealth(host, sessionId, 6);
      };
      host.querySelectorAll('[data-sport-link-watch]').forEach(button => {
        button.onclick = () => report(async () => {
          const controls = host.querySelectorAll('button');
          controls.forEach(control => { control.disabled = true; });
          try {
            await api.modern.request('health_link', { session_id: sessionId,
              record_id: candidates[Number(button.dataset.sportLinkWatch)].record_id, action: 'confirm' });
            await showWorkoutHealth(host, sessionId, finish ? 6 : 0);
          } finally { controls.forEach(control => { control.disabled = false; }); }
        });
      });
    } catch {
      if (!host.isConnected) return;
      delete host.dataset.sportWatchState;
      host.innerHTML = heading + '<p>Данные с часов недоступны</p><button type="button" class="btn sm glass">Повторить</button>';
      host.querySelector('button').onclick = event => {
        event.currentTarget.disabled = true;
        void showWorkoutHealth(host, sessionId, finish ? 12 : 0);
      };
    }
  }
  async function swapExercise(workout, index) {
    const exercise = workout?.exercises[index];
    if (!exercise) return;
    if (workout.finished || activeKey() === workout.key || workout.date < api.today()) {
      openSy('<div class="syh">Замена упражнения</div><p class="spnote">Состав можно менять до начала тренировки. Открытая тренировка уже сохранила свой состав.</p>');
      return;
    }
    const plan = api.modern.activePlan();
    if (!plan) throw Error('Активная программа недоступна');
    const [catalog, matrix] = await Promise.all([exerciseCatalog(), exerciseSubstitutions()]);
    const state = api.state();
    const profile = api.core().readSport2Profile(state?.sport2Profile);
    const available = new Set(['bodyweight', ...profile.equipment,
      ...Object.entries(state?.equipment || {}).filter(([, item]) => item.has).map(([id]) => id),
      ...workout.exercises.flatMap(row => catalog.find(item => item.id === row.catalogId)?.equipment || []).map(item => typeof item === 'string' ? item : item.id)]);
    if (available.has('pullup')) available.add('pullup_bar');
    const present = new Set(workout.raw.blocks.flatMap(block => block.exercises.map(row => row.exercise_id)));
    const source = exercise.catalogId || catalog.find(item => item.name === exercise.name)?.id;
    const options = window.SportExtraCore.alternativesFor(source, matrix, catalog, profile.limits).filter(item =>
      !item.blocked && !present.has(item.id) && item.equipment.every(id => available.has(id)));
    openSy(`<div class="syh">Заменить упражнение<small>${label(exercise.name)}</small></div><div class="glass list">${options.map((item, at) =>
      `<button class="rw" data-sport-pick-swap="${at}"><span class="ic">${spI.swap}</span><span><b>${label(item.name)}</b><small>${label(item.why)}</small></span>${ic.chev.replace('<svg', '<svg class="chev"')}</button>`).join('') || '<div class="empty">Доступных замен для этого упражнения нет</div>'}</div>
      ${source && options.length ? '<label class="sport-avoid-check"><input type="checkbox" data-sport-avoid checked><span>Неудобно выполнять — не ставить в следующие тренировки</span></label>' : ''}
      <p class="spnote">Замена применяется к выбранной тренировке</p>`, sheet => {
      for (const button of $$('[data-sport-pick-swap]', sheet)) button.onclick = () => report(async () => {
        const option = options[Number(button.dataset.sportPickSwap)];
        const controls = $$('[data-sport-pick-swap]', sheet);
        controls.forEach(control => { control.disabled = true; });
        try {
          const result = await api.modern.request('adapt_workout', { plan_id: plan.id, expected_version: plan.current_version, workout_key: workout.key,
            ops: [{ op: 'swap', plan_exercise_id: exercise.raw.plan_exercise_id, exercise_id: option.id, why: option.why }] });
          substitutions.set(workout.key, { index, version: result.version, from: result.from_version });
          if (source && sheet.querySelector('[data-sport-avoid]')?.checked) {
            void setAvoid(source, exercise.name, false).catch(() => toast('Не удалось запомнить неудобное упражнение'));
          }
          if (button.isConnected) closeSy();
          await api.modern.load();
          toast(`Замена · ${option.name}`);
        } catch (error) {
          if (error.message === 'plan_version_stale') { await api.modern.load(); throw Error('План обновился. Открой замены ещё раз'); }
          if (error.message === 'workout_started') throw Error('Тренировка уже начата');
          throw error;
        } finally { controls.forEach(control => { control.disabled = false; }); }
      });
    });
  }
  async function undoSwap(workout, button) {
    const update = substitutions.get(workout.key), plan = api.modern.activePlan();
    if (!update || update.version !== plan?.current_version) throw Error('Версия программы изменилась');
    button.disabled = true;
    try {
      await api.modern.request('restore_workout', { plan_id: plan.id, expected_version: plan.current_version,
        workout_key: workout.key, from_version: update.from });
      substitutions.delete(workout.key);
      await api.modern.load();
    } finally { button.disabled = false; }
  }
  function exerciseDetail(workout, index) {
    const raw = workout?.exercises[index];
    if (!raw) return;
    const item = prototypeExercise(raw, index);
    original.exercise(item);
    const sheet = $('#sySheet');
    const instructions = String(raw.technique || '').split(/\r?\n/).filter(Boolean);
    if (instructions.length) $('.sptech', sheet).innerHTML = instructions.map(step => `<li>${label(step)}</li>`).join('');
    else $('.sptech', sheet).remove();
    const swap = $('[data-spsw]', sheet);
    if (workout.readOnly || workout.finished) swap.remove();
    else swap.onclick = () => report(() => swapExercise(workout, index));
    const video = $('[data-spv]', sheet);
    const media = $('.spexg img', sheet);
    video.disabled = !media;
    video.onclick = () => media?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  let libraryCatalog, libraryError;
  const libraryRows = new Map();
  const emptyLibrary = spLibEmpty;
  const bindLibrary = bindSpLib;
  // Band exercises show up in the library only when there is a band at home.
  const ownLibrary = () => (libraryCatalog || []).filter(exercise => !exercise.id.startsWith('band_')
    || exercise.equipment.some(item => api.state()?.equipment?.[item.id]?.has));
  const libraryCount = () => libraryCatalog ? window.SportCatalogCore.countLabel(ownLibrary().length) : '';
  HEAD.splib = () => [libraryCount(), 'Библиотека'];
  spLibEmpty = () => libraryCatalog ? emptyLibrary() : libraryError || 'Загружаем упражнения…';
  spLibRows = () => window.SportCatalogCore.filterExercises(ownLibrary(), {
    group: libraryGroups[SPD.lf], query: SPD.lq,
  }).map(exercise => libraryRows.get(exercise.id)).filter(row => !SPD.lcam || row[3]);
  async function loadLibrary() {
    if (libraryCatalog) return;
    libraryError = null;
    try {
      const catalog = await exerciseCatalog();
      if (libraryCatalog) return;
      const rows = catalog.map(exercise => {
        const { cam } = prototypeExercise({ exercise_id: exercise.id, name: exercise.name }, -1);
        const row = [exercise.name, exercise.group, null, cam, exercise.id];
        libraryRows.set(exercise.id, row);
        return row;
      });
      SPLIB.splice(0, SPLIB.length, ...rows);
      libraryCatalog = catalog;
    } catch {
      libraryError = 'Каталог упражнений недоступен';
    }
  }
  bindSpLib = el => {
    bindLibrary(el);
    if (libraryCatalog) return;
    void loadLibrary().then(() => {
      if (curId() !== 'splib' || !el.isConnected) return;
      $('#spLq', el)?.dispatchEvent(new Event('input'));
      setHead('splib', 0);
    });
  };
  spExSheet = item => {
    const source = item?.catalogId && window.SportCatalogCore.byId(libraryCatalog || [], item.catalogId);
    if (source) {
      const figure = prototypeExercise({ exercise_id: source.id, name: source.name,
        muscles: { primary: source.primary.map(m => m.id), secondary: source.secondary.map(m => m.id) } }, -1);
      const media = spGid(figure);
      const equipment = source.equipment.map(entry => entry.label).join(' · ');
      const steps = source.steps || [];
      openSy(`<div class="syh">${label(source.name)}<small>${label(equipment)}</small></div>
        ${media ? `<div class="glass spig real spexg">${spMedia(media, label(source.name))}</div>` : ''}
        <div class="glass ezhero spexh"><div class="ezh1">${spFig(figure.z.slice(0, 1), figure.z.slice(1))}
          <span class="ezt"><b>${label(source.group)}</b></span></div>
          ${steps.length ? `<ul class="sptech">${steps.map(step => `<li>${label(step)}</li>`).join('')}</ul>` : ''}</div>`);
      return;
    }
    original.exercise(item);
    const sheet = $('#sySheet');
    disabled(sheet, '[data-spsw]');
    const media = $('.spexg img', sheet);
    const button = $('[data-spv]', sheet);
    if (!button) return;
    button.disabled = !media;
    button.onclick = () => media?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  spToday = renderToday; spProg = renderProgram; spHist = renderHistory;
  // Data can arrive after the week is already visible. Reuse stable cards,
  // including their focus and pressed state, when a sibling changes.
  const cardSource = new WeakMap();
  spPaint = (dir = 0) => {
    const el = $('.screen[data-s="practice"]'), body = $('#spBody', el);
    if (!body) return;
    // Reading scrollTop right after a tab tap forces a full style pass; navigation tracks it.
    const top = window.glowScreenScrollTop ? window.glowScreenScrollTop(el) : el.scrollTop, next = template(spBody());
    const previous = new Map();
    for (const node of body.children) {
      const key = cardSource.get(node);
      if (!previous.has(key)) previous.set(key, []);
      previous.get(key).push(node);
    }
    let cursor = body.firstElementChild;
    for (const candidate of [...next.content.children]) {
      const key = candidate.outerHTML;
      const kept = previous.get(key)?.shift();
      const card = kept || candidate;
      if (!kept) cardSource.set(card, key);
      if (card !== cursor) body.insertBefore(card, cursor);
      cursor = card.nextElementSibling;
    }
    while (cursor) { const nextCard = cursor.nextElementSibling; cursor.remove(); cursor = nextCard; }
    bindSpBody(el);
    // Writing scrollTop forces style and layout of the whole app; at the top there is nothing to restore.
    if (dir && SPD.tab === 'today') { if (top) el.scrollTop = 0; }
    else if (!dir && top) el.scrollTop = top;
  };
  bindSport = el => {
    original.sport(el);
    const chat = $('[data-spgo="spchat"]', el);
    if (chat) chat.onclick = () => openCoach();
    $('[data-sptab="today"]', el)?.addEventListener('click', event => {
      if (SPD.tab !== 'today' || !event.currentTarget.classList.contains('on')) return;
      event.stopImmediatePropagation();
      if (!api.today() || selectedDate === api.today()) return;
      selectedDate = api.today(); selectedWorkoutKey = null;
      sfx('tick'); buzz(6); blurPulse(8, 360); spPaint();
    }, { capture: true });
  };
  function refreshSportDate() {
    clearTimeout(calendarTimer);
    if (document.hidden || !selected() || SPD.tab !== 'today' || !api.view() || !calendarDay) return;
    if (api.today() !== calendarDay) {
      spPaint();
      return;
    }
    void refreshSchedule();
    calendarTimer = setTimeout(refreshSportDate, 60_000 - (Date.now() % 60_000));
  }
  document.addEventListener('visibilitychange', refreshSportDate);
  window.addEventListener('flow:resume', refreshSportDate);
  window.addEventListener('online', refreshSportDate);

  const boundSportWeeks = new WeakSet();
  function bindSportWeek(body, week) {
    if (boundSportWeeks.has(week)) return;
    boundSportWeeks.add(week);
    let gesture;
    function changeWeek(direction, keyboard = false) {
      selectedDate = api.core().offsetDateKey(selectedDate, direction * 7);
      selectedWorkoutKey = null;
      sfx('tick'); buzz(6);
      spPaint();
      const days = body.querySelectorAll('[data-sport-calendar-week] > [data-spday]');
      if (keyboard) days[SPD.sel]?.focus({ preventScroll: true });
      if (reduce || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      days.forEach(day => day.animate([
        { transform: `translateX(${direction * 12}px)`, opacity: 0.7 },
        { transform: 'none', opacity: 1 },
      ], { duration: 190, easing: 'ease-out' }));
    }
    week.onpointerdown = event => {
      if (!event.isPrimary) {
        if (gesture) suppressWeekTap = true;
        gesture = null;
        return;
      }
      if (event.button !== 0) return;
      suppressWeekTap = false;
      gesture = {
        id: event.pointerId, x: event.clientX, y: event.clientY, horizontal: false,
        started: event.timeStamp,
        day: event.pointerType === 'touch' ? event.target.closest('button[data-spday]') : null,
      };
    };
    week.onpointermove = event => {
      if (event.pointerId !== gesture?.id || gesture.horizontal) return;
      const dx = Math.abs(event.clientX - gesture.x), dy = Math.abs(event.clientY - gesture.y);
      if (dy >= 10 && dy > dx) { gesture = null; return; }
      if (dx >= 10 && dx > dy * 1.3) {
        gesture.horizontal = suppressWeekTap = true;
        week.setPointerCapture(event.pointerId);
      }
    };
    week.onpointerup = event => {
      if (event.pointerId !== gesture?.id) return;
      const { x, y, day, started, horizontal } = gesture;
      const dx = event.clientX - x, dy = event.clientY - y;
      gesture = null;
      if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        suppressWeekTap = true;
        requestAnimationFrame(() => {
          if (week.isConnected) changeWeek(dx < 0 ? 1 : -1);
        });
      } else if (day && !horizontal && Math.hypot(dx, dy) < 10 && event.timeStamp - started < 450) {
        // A touch immediately after a swipe can end without producing a native click.
        requestAnimationFrame(() => {
          if (day.isConnected && (Number(day.dataset.spday) !== SPD.sel || selectedWorkoutKey)) day.click();
        });
      }
    };
    week.onpointercancel = event => {
      if (event.pointerId === gesture?.id) gesture = null;
    };
    week.onlostpointercapture = event => {
      if (event.target === week && event.pointerId === gesture?.id) gesture = null;
    };
    week.onkeydown = event => {
      if (event.key !== 'PageUp' && event.key !== 'PageDown') return;
      event.preventDefault();
      changeWeek(event.key === 'PageDown' ? 1 : -1, true);
    };
  }

  bindSpBody = el => {
    const body = $('#spBody', el);
    for (const card of body.children) if (!cardSource.has(card)) cardSource.set(card, card.outerHTML);
    const calendarWeek = body.querySelector('[data-sport-calendar-week]');
    if (calendarWeek) bindSportWeek(body, calendarWeek);
    const analysis = body.querySelector('[data-sport-analysis=""]');
    if (analysis && !analysis.hasAttribute('data-sport-analysis-loaded')) {
      analysis.setAttribute('data-sport-analysis-loaded', '');
      void runner.showAnalysis(analysis);
    }
    for (const week of body.querySelectorAll('[data-sport-plan-week]')) {
      week.ontoggle = () => {
        if (week.isConnected) openWeeks.set(week.dataset.sportPlanWeek, week.open);
      };
    }
    for (const day of body.querySelectorAll('[data-sport-mobility-day]')) {
      day.ontoggle = () => { if (day.isConnected) openDays.set(day.dataset.sportMobilityDay, day.open); };
    }
    for (const grip of body.querySelectorAll('[data-sport-grip]')) bindPlanGrip(grip);
    const graph = body.querySelector('.sph #spCurve');
    if (graph && historyCurve) { const low = Math.min(...historyCurve) * .9; curve(graph, historyCurve.map(value => value - low)); }
    if (!api.view() && !api.problem()) void sport.open();
    refreshSportDate();
    body.onclick = event => {
      const button = event.target.closest('button,[data-spex]');
      if (!button || button.disabled) return;
      const data = button.dataset;
      if (data.spday != null || data.spweek != null) {
        if (data.spday != null && event.detail && suppressWeekTap) {
          suppressWeekTap = false;
          return;
        }
        const date = weekDays[Number(data.spday ?? data.spweek)];
        if (SPD.tab === 'today' && selectedDate === date && !selectedWorkoutKey) return;
        selectedDate = date; selectedWorkoutKey = null;
        sfx('tick'); buzz(6); blurPulse(8, 360);
        if (SPD.tab === 'today') spPaint(); else $('[data-sptab="today"]', el).click();
      } else if (data.sportGrip != null) {
        if (!swappingSchedule && (!event.detail || Date.now() > suppressDragClick)) pickSwap(button.closest('[data-sport-slot]'));
      } else if (data.sportWorkout != null) {
        const row = api.workouts().find(workout => workout.key === data.sportWorkout);
        if (!row) return;
        selectedDate = row.date; selectedWorkoutKey = row.key;
        if (SPD.tab === 'today') spPaint(); else $('[data-sptab="today"]', el).click();
      } else if (data.spready || data.sppain || data.spzone) {
        const state = readiness.get(selectedDate) || {};
        if (data.spready) state.ready = SPD.ready = Number(data.spready);
        if (data.sppain) { state.pain = SPD.pain = data.sppain; state.zone = SPD.zone = null; }
        if (data.spzone) state.zone = SPD.zone = data.spzone;
        readiness.set(selectedDate, state); spPaint();
      } else if (data.sportDayFocus != null) {
        pickDayFocus(data.sportDayFocus); sfx('tick'); buzz(6); spPaint();
      } else if (data.sportDayMin != null) {
        dayChoice.minutes = Number(data.sportDayMin); sfx('tick'); buzz(6); spPaint();
      } else if (data.sportDayLevel != null) {
        dayChoice.level = data.sportDayLevel; sfx('tick'); buzz(6); spPaint();
      } else if (data.sportDayBuild != null) {
        startBuild();
      } else if (data.sportDayMobility != null) {
        pickDayFocus('mobility'); startBuild();
      } else if (data.sportDayOpen != null) {
        dayBuilderOpen = true; spPaint();
      } else if (data.sportAbout != null) {
        showIntake('Сохранить');
      } else if (data.sportDayClose != null) {
        dayBuilderOpen = false; if (dayBuild?.status === 'failed') dayBuild = null; spPaint();
      } else if (data.sportDayUnavoid != null) {
        report(async () => { button.disabled = true; await setAvoid(data.sportDayUnavoid, '', true); spPaint(); });
      } else if (data.sportHistEx != null) {
        historyExercise = historySeries[Number(data.sportHistEx)]?.key ?? null;
        sfx('tick'); buzz(6); spPaint();
      } else if (data.sportShiftClose != null) {
        dismissedShifts.add(schedule.last_shift.version); button.closest('.spban').remove();
      } else if (data.sptipx) {
        dismissedTips.add(data.sptipx); button.closest('.sptip').remove();
      } else if (data.sptsrc) {
        tipSourcesOpen = button.classList.toggle('open');
        button.setAttribute('aria-expanded', String(tipSourcesOpen));
        button.nextElementSibling.classList.toggle('open', tipSourcesOpen);
      } else if (data.sprun || data.spnow != null) report(() => api.start(selectedWorkoutKey, button));
      else if (data.sportResume != null) report(() => api.modern.start(null, button));
      else if (data.sportRetry != null) report(() => api.view() ? api.modern.load() : api.retry());
      else if (data.spswap != null) report(() => swapExercise(api.workouts().find(row => row.key === selectedWorkoutKey), Number(data.spswap)));
      else if (data.sportUndoSwap != null) report(() => undoSwap(api.workouts().find(row => row.key === selectedWorkoutKey), button));
      else if (data.spex != null) exerciseDetail(api.workouts().find(row => row.key === selectedWorkoutKey), Number(data.spex));
      else if (data.sphist != null) report(() => readHistory(history[Number(data.sphist)], button));
      else if (data.spai) spAiSheet();
    };
  };

  function planPacket() {
    const core = api.core();
    const start = api.today();
    if (!core || !start) throw Error('Дождись загрузки Спорта');
    const state = api.state();
    const context = api.context();
    const targets = sportTargets(state).map(item => `${item.name} · ${spFmt(item.value)} ${targetUnits[item.metric]}`);
    const focus = SPGOAL[state?.sport2Focus];
    context.profile = { ...context.profile, ...(focus ? { 'Направление тренировки': focus } : {}),
      ...(targets.length ? { 'Измеримые цели': targets.join('; ').slice(0, 450) } : {}) };
    return { start, end: core.offsetDateKey(start, 55), context };
  }
  async function runGeneration(sheet, button, ticket, request) {
    const current = () => ticket === openedSheet && button.isConnected && sheet.classList.contains('on');
    button.disabled = true;
    const status = document.createElement('p');
    status.className = 'spnote'; status.setAttribute('role', 'status');
    sheet.querySelector('[role="status"]')?.remove();
    sheet.querySelector('[data-sport-plan-preview]')?.remove();
    button.before(status); status.textContent = 'Составляем программу…';
    try {
      let reply = await request();
      generationId = reply.requestId || generationId;
      while (current() && ['queued', 'running', 'building', 'processing'].includes(reply.status)) {
        await new Promise(resolve => setTimeout(resolve, 2500));
        if (!current()) return;
        reply = await api.request('generation');
        if (reply.requestId && reply.requestId !== generationId) throw Error('Черновик программы изменился');
        status.textContent = `Составляем программу · ${Number(reply.completedWeeks) || 0} из ${Number(reply.totalWeeks) || 8} недель`;
      }
      if (!current()) return;
      if (reply.status !== 'ready' || !reply.json || !generationId) throw Error(reply.error || 'Программа пока недоступна');
      const result = api.core().parsePlan(reply.json);
      status.textContent = `${result.program.title} · ${result.workouts.length} тренировок`;
      const preview = document.createElement('div');
      preview.className = 'glass list'; preview.dataset.sportPlanPreview = '';
      preview.innerHTML = result.workouts.map(row => `<div class="rw"><span class="ic">${spI.prog}</span><span><b>${label(row.title)}</b><small>${label(row.date || '')}</small></span></div>`).join('');
      status.after(preview);
      const plan = api.modern.activePlan(), reviewedId = generationId;
      button.textContent = 'Активировать программу';
      button.onclick = () => report(async () => {
        if (activeKey()) throw Error('Сначала закончи текущую тренировку');
        button.disabled = true;
        try {
          const update = await api.request('activate_generation', { requestId: reviewedId,
            expectedPlanId: plan?.id || null, expectedVersion: plan?.current_version || null });
          if (update.plan_id !== reviewedId || update.status !== 'active') throw Error('Сервер не подтвердил активацию');
          generationId = null;
          await api.modern.load();
          if (current()) closeSy();
          toast('Программа активирована');
        } finally { button.disabled = false; }
      });
    } catch (error) { if (current()) status.textContent = error.message; }
    finally { if (current()) button.disabled = false; }
  }
  spAiSheet = () => {
    original.ai();
    const ticket = ++openedSheet;
    const sheet = $('#sySheet'), button = $('#spAiGo', sheet);
    button.onclick = () => {
      const selected = field => $(`[data-sseg="${field}"] .on`, sheet)?.dataset.v;
      const requestId = generationId || crypto.randomUUID();
      const direction = { str: 'Сила', tone: 'Тонус', fit: 'Общая физическая форма' }[selected('aig')];
      const place = { home: 'Дом', gym: 'Зал' }[selected('aip')];
      const limits = $$('[data-ail].on', sheet).map(node => node.dataset.ail);
      void runGeneration(sheet, button, ticket, () => generationId ? api.request('generation') : api.request('generate', {
        ...planPacket(), requestId, direction, preferences: { direction, frequency: Number(selected('aid')), equipment: place,
          ...(limits.length ? { brief: `Ограничения: ${limits.join(', ')}` } : {}) },
      }));
    };
    report(async () => {
      const draft = await api.request('generation');
      if (ticket !== openedSheet || !button.isConnected || button.disabled) return;
      if (draft.requestId && draft.requestId !== api.modern.activePlan()?.id && ['ready', 'queued', 'running'].includes(draft.status)) {
        generationId = draft.requestId;
        await runGeneration(sheet, button, ticket, () => draft);
      }
    });
  };
  const coachHello = () => isDayPlan() ? 'Спроси о тренировке дня, технике или о том, что собрать сегодня.' : 'Спроси о своей программе или о следующей тренировке.';
  SPC.msgs.splice(0, SPC.msgs.length, { r: 'ai', t: coachHello() });
  const coachView = R.spchat;
  const bindCoach = bindSpChat;
  let failedMessage = null;
  let workoutChat = null;
  const programChat = { messages: SPC.msgs, failure: null };
  function openCoach(row = null) {
    if (SPC.busy && (row?.id ?? null) !== (workoutChat?.row.id ?? null)) {
      toast('Тренер ещё отвечает'); return;
    }
    if (row?.id !== workoutChat?.row.id) {
      if (workoutChat) {
        SPC.msgs = programChat.messages;
        failedMessage = programChat.failure;
      }
      workoutChat = row ? { row } : null;
      if (row) {
        programChat.failure = failedMessage;
        failedMessage = null;
        const date = dayTime(workoutHistoryDate(row, api.core().todayKey));
        SPC.msgs = [{ r: 'ai', t: `Разбираем «${row.title || 'Тренировка'}»${Number.isFinite(+date) ? ' · ' + dateFormat.format(date) : ''}.` }];
      }
    }
    go('spchat');
  }
  R.spchat = () => {
    // План загружается позже открытия модуля: приветствие подстраивается под режим, пока диалог не начат.
    if (SPC.msgs.length === 1 && SPC.msgs[0].r === 'ai') SPC.msgs[0].t = coachHello();
    return chatView();
  };
  const chatView = () => coachView() + (failedMessage
    ? `<div class="egm ai" role="status"><div class="egbub ai">${label(failedMessage.reason)}</div>
       <button type="button" class="chip" data-coach-retry>Повторить</button></div>` : '');
  bindSpChat = el => {
    bindCoach(el);
    if (workoutChat) {
      setText(el, '.egchd small', SPC.busy ? 'печатает…' : 'Разбор выбранной тренировки');
      const chips = $('.spcq', el);
      if (chips) chips.innerHTML = '<button type="button" class="chip" data-spcq="Разбери эту тренировку по подходам и пульсу">Разобрать тренировку</button>';
    }
    const retry = $('[data-coach-retry]', el);
    if (retry) retry.onclick = () => spChatSend(failedMessage?.turn.t, true);
    for (const button of $$('[data-spcy]', el)) {
      const message = SPC.msgs[Number(button.dataset.spcy)];
      const swap = message?.scheduleSwap;
      if (!swap) continue;
      button.disabled = !!message.applying;
      button.onclick = async event => {
        event.stopPropagation();
        if (message.applying || message.done) return;
        message.applying = true;
        button.disabled = true;
        const cancel = button.parentElement.querySelector('[data-spcn]');
        if (cancel) cancel.disabled = true;
        try {
          await swapSchedule(swap.from.key, swap.to.key, swap.expected_version, swap.plan_id);
          message.done = 'yes';
        } catch (error) { toast(error.message); }
        finally {
          message.applying = false;
          if (curId() === 'spchat') spChatPaint();
        }
      };
    }
  };
  spChatSend = async (text, retry = false) => {
    const message = String(text || '').trim();
    if (!message || SPC.busy) return;
    const turn = retry ? failedMessage?.turn : { r: 'me', t: message };
    if (!turn) return;
    if (!retry) {
      if (failedMessage) failedMessage.turn.failed = true;
      SPC.msgs.push(turn);
    }
    failedMessage = null;
    SPC.busy = true;
    if (curId() === 'spchat') spChatPaint();
    try {
      const messages = SPC.msgs.slice(1).filter(row => !row.failed).slice(-12)
        .map(row => ({ role: row.r === 'me' ? 'user' : 'assistant', text: row.t }));
      let args = { mode: 'history', session_id: workoutChat?.row.id, messages };
      if (!workoutChat) {
        const { context, start } = planPacket();
        const next = api.workouts().filter(row => row.date >= start && !row.finished)
          .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
        context.upcomingWorkouts = next.map(row => ({ title: row.title, date: row.date,
          exercises: row.exercises.slice(0, 32).map(({ name, sets }) => ({ name, sets })) }));
        args = { mode: 'coach', direction: 'profile', scheduleSwap: true, context, messages };
      }
      const result = await api.request('consult', args);
      if (typeof result?.message !== 'string' || !result.message.trim()) throw Error('Тренер не вернул ответ');
      const swap = result.swap;
      const card = swap?.from && swap?.to ? [
        'Поменять тренировки местами',
        label(`${dateFormat.format(dayTime(swap.from.date))} ↔ ${dateFormat.format(dayTime(swap.to.date))}`),
      ] : null;
      SPC.msgs.push({ r: 'ai', t: result.message, ...(card ? { card, scheduleSwap: swap } : {}) });
    } catch (error) {
      failedMessage = { turn, reason: error?.message || 'Не удалось получить ответ тренера' };
    } finally {
      SPC.busy = false;
      if (curId() === 'spchat') spChatPaint();
    }
  };
  let voiceState = 'idle';
  const voice = createPracticeVoice((kind, state, message) => {
    voiceState = state;
    const mic = $('#egMic');
    if (curId() !== 'spchat' || !mic) return;
    $('#egBar').classList.toggle('dict', state !== 'idle');
    mic.disabled = state === 'requesting' || state === 'transcribing';
    mic.setAttribute('aria-label', state === 'listening' ? 'Завершить запись' : 'Говорить голосом');
    if (state === 'idle' && message) toast(message);
  });
  spChatVoice = () => {
    if (voiceState === 'listening') { void voice.finish(); return; }
    void voice.start({ kind: 'sport', active: () => curId() === 'spchat', onText(text) {
      const input = $('#egIn');
      input.value = [input.value.trim(), text].filter(Boolean).join(' ');
      input.focus({ preventScroll: true });
    } });
  };
  new MutationObserver(() => {
    if (!phone.classList.contains('egchatting') || curId() !== 'spchat') voice.cancel();
  }).observe(phone, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('pagehide', () => voice.cancel());

  function save(action, changes) {
    return api.send({ kind: 'profile', action, changes, draftId: crypto.randomUUID() });
  }
  async function patchSettings(changes) {
    const reply = await api.request('patch', { requestId: crypto.randomUUID(), changes });
    if (!reply?.state) throw Error('Сервер не подтвердил изменение');
    await api.retry();
  }
  function sportTargets(state) {
    return Object.entries(state?.sport2Targets || {}).filter(([id, item]) =>
      /^[0-9a-f-]{36}$/i.test(id) && typeof item?.name === 'string' && Object.hasOwn(targetUnits, item.metric) && Number.isFinite(item.value) && item.value > 0)
      .map(([id, item]) => ({ ...item, id }));
  }
  function editTarget(target) {
    openSy(`<div class="syh">${target ? 'Изменить цель' : 'Новая цель'}</div><form class="glass list stv" id="sportTargetForm">
      <label class="syrow in"><span>Упражнение</span><input name="name" value="${label(target?.name)}" maxlength="100" required></label>
      <label class="syrow in"><span>Показатель</span><select name="metric">${Object.entries(targetUnits).map(([key, unit]) =>
        `<option value="${key}"${key === target?.metric ? ' selected' : ''}>${unit}</option>`).join('')}</select></label>
      <label class="syrow in"><span>Цель</span><input name="value" type="number" min="0.001" max="10000" step="any" value="${target?.value || ''}" required></label>
      <button type="submit" class="btn main sygo">Сохранить</button></form>`, sheet => {
      const form = $('#sportTargetForm', sheet);
      form.onsubmit = event => {
        event.preventDefault();
        report(async () => {
          const data = new FormData(form);
          const name = String(data.get('name') || '').trim(), metric = data.get('metric'), value = Number(data.get('value'));
          if (!name || !Object.hasOwn(targetUnits, metric) || !Number.isFinite(value) || value <= 0 || (metric !== 'kg' && !Number.isInteger(value))) throw Error('Проверь название и значение цели');
          const button = $('button[type="submit"]', form);
          button.disabled = true;
          try {
            await patchSettings([{ path: ['sport2Targets', target?.id || crypto.randomUUID()], value: { name, metric, value } }]);
            if (form.isConnected) closeSy();
            if (curId() === 'spsetp' && S.spp === 'goals') paint('spsetp');
          } finally { button.disabled = false; }
        });
      };
    });
  }
  function readSettings() {
    const state = api.state() || {};
    const profile = state.trainingProfile || {};
    const body = api.core();
    const profileGoal = body?.readSport2Profile(state.sport2Profile).goal;
    SPS.goal = Object.hasOwn(SPGOAL, state.sport2Focus) ? state.sport2Focus : ({ strength: 'str', form: 'tone' })[profileGoal] || '';
    SPS.mus = Object.keys(muscleKeys).filter(key => muscleKeys[key].some(id => state.targetMuscles?.includes(id)));
    SPS.target = [];
    SPS.per = String(profile.schedule || ''); SPS.dur = String(profile.sessionMinutes || '');
    SPS.sex = profile.sex ? (profile.sex === 'Женский' ? 'f' : 'm') : '';
    SPS.age = body?.ageFromBirthDate(profile.birthDate) ?? '—';
    SPS.place = state.trainingPlace?.where || 'home';
    SPD.cam = state.coachSettings?.cameraCoach !== false;
    SPD.voice = !!state.coachSettings?.cameraVoice;
    for (const [key, server] of Object.entries(equipmentKeys)) SPS.eq[key] = [!!state.equipment?.[server]?.has, state.equipment?.[server]?.kg ?? '—'];
    return state;
  }
  R.spset = () => {
    readSettings();
    const settings = inventoryEpoch === api.view()?.ownerEpoch ? inventorySettings : null;
    SPD.coachOn = settings?.enabled ?? false;
    SPD.coachMode = settings?.mode === 'auto_within_limits' ? 'auto' : 'ask';
    const view = template(original.settings());
    const root = view.content;
    // Тренировка дня (18.12): длительность выбирается в конструкторе, расписания нет.
    setText(root, '[data-spsetp="goals"] small', [SPS.per ? `${SPS.per} в неделю` : '', SPS.dur && !isDayPlan() ? `${SPS.dur} мин` : ''].filter(Boolean).join(' · ') || 'Готовность и цели');
    setText(root, '[data-spsetp="sched"] small', isDayPlan() ? 'Собирается в день занятия' : 'Расписание программы');
    setText(root, '[data-spsetp="prof"] small', SPS.age === '—' ? 'Анкета' : `${SPS.age} лет`);
    setText(root, '[data-spsetp="meas"] small', 'История измерений');
    setText(root, '[data-spsetp="watch"] small', 'Health Connect');
    const watch = window.SorokaAndroid?.sportWatch;
    void watch;
    setText(root, '[data-spgolib] small', libraryCount() || 'Техника упражнений');
    setText(root, '[data-spgoprog] small', api.modern.activePlan()?.title || 'Программы');
    // Голос тренера отложен, отдых задаёт программа — этих строк нет, чтобы не было кнопок, которые ничего не делают.
    root.querySelector('[data-spvoice]')?.closest('.syrow')?.remove();
    root.querySelector('[data-sseg="sprest"]')?.closest('.syrow')?.remove();
    const tips = root.querySelector('[data-sptips]');
    if (tips) {
      const on = api.state()?.coachSettings?.dailyTips !== false;
      tips.classList.toggle('on', on); tips.setAttribute('aria-checked', String(on));
    }
    if (!settings || inventorySaving || inventoryLoading || inventoryError) disabled(root, '[data-spcoach],[data-sseg="spcmode"] button');
    if (inventoryError) root.querySelector('[data-spcoach]')?.closest('.syrow')
      ?.insertAdjacentHTML('afterend', '<button type="button" class="btn sm glass" data-sport-settings-retry>Повторить загрузку настроек</button>');
    return view.innerHTML;
  };
  bindSpSet = el => {
    if (api.view() && !inventoryLoading && (inventoryEpoch !== api.view()?.ownerEpoch || (!inventorySettings && !inventoryError))) {
      void refreshInventory();
    }
    if (!libraryCatalog) void loadLibrary().then(() => {
      if (curId() === 'spset' && el.isConnected && libraryCatalog) setText(el, '[data-spgolib] small', libraryCount());
    });
    bindSyBits(el, (button, on) => report(async () => {
      if (button.hasAttribute('data-sport-watch')) {
        return window.SorokaAndroid?.sportWatch?.(on ? 'enable' : 'disable');
      }
      if (button.hasAttribute('data-spcoach')) return saveCoachPreferences({ enabled: on });
      if (button.hasAttribute('data-sptips')) {
        try { await patchSettings([{ path: ['coachSettings', 'dailyTips'], value: on }]); }
        finally { if (curId() === 'spset') paint('spset'); }
        return;
      }
      if (!button.dataset.spcam) return;
      button.disabled = true;
      try {
        const reply = await api.request('patch', { requestId: crypto.randomUUID(), changes: [{ path: ['coachSettings', 'cameraCoach'], value: on }] });
        if (reply.state?.coachSettings?.cameraCoach !== on) throw Error('Сервер не сохранил настройку камеры');
        await api.retry();
      } catch (error) { if (curId() === 'spset') paint('spset'); throw error; }
      finally { button.disabled = false; }
    }), (key, value) => {
      if (key === 'spcmode') report(() => saveCoachPreferences({ mode: value === 'auto' ? 'auto_within_limits' : 'confirm' }));
    });
    el.onclick = event => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;
      if (button.hasAttribute('data-sport-settings-retry')) { button.disabled = true; void refreshInventory(); }
      if (button.dataset.spsetp) { S.spp = button.dataset.spsetp; go('spsetp'); }
      if (button.dataset.spgoprog) { SPD.tab = 'prog'; pop(); }
      if (button.dataset.spgolib) go('splib');
      if (button.dataset.spexport) report(exportHistory);
    };
  };
  async function exportHistory() {
    const sessions = api.modern.sessions().filter(row => !row.status || row.status === 'completed');
    const csv = cell => `"${String(cell ?? '').replace(/^[=+@-]/, match => `'${match}`).replaceAll('"', '""')}"`;
    const items = await Promise.all(sessions.map(row => api.modern.request('read_session', { session_id: row.id })));
    const rows = items.flatMap(({ session, projection }) => session.plan_snapshot.workout.blocks.flatMap(block => block.exercises.flatMap(exercise =>
      (projection?.sets || []).filter(set => set.plan_exercise_id === exercise.plan_exercise_id && set.status === 'confirmed').map(set =>
        [workoutHistoryDate(session, api.core().todayKey), session.plan_snapshot.workout.title, exercise.name, set.set_index, set.actual_reps, set.actual_seconds, set.actual_kg]))));
    const file = new Blob(['\ufeff' + [['Дата', 'Тренировка', 'Упражнение', 'Подход', 'Повторы', 'Секунды', 'Вес, кг'], ...rows]
      .map(row => row.map(csv).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(file), link = document.createElement('a');
    link.href = url; link.download = 'sport-history.csv'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(`Выгружено подходов: ${rows.length}`);
  }


  function fingerPeople(state) {
    const core = api.core();
    if (!core?.fingerProfiles) return [];
    return core.fingerProfiles(state).map(person => ({
      id: person.id, name: person.id === 'self' ? 'Мои' : person.name || 'Без имени',
      up: person.updatedAt && Number.isFinite(+new Date(person.updatedAt)) ? dateFormat.format(new Date(person.updatedAt)) : '—',
      r: { left: { ...person.ringSizes?.left }, right: { ...person.ringSizes?.right } },
    })).filter(person => person.id === 'self' || Object.keys(person.r.left).length + Object.keys(person.r.right).length);
  }
  function fingerSheet(id) {
    const people = fingerPeople(api.state() || {});
    const source = people.find(person => person.id === id);
    const f = source ? structuredClone(source) : { id: 'p' + Date.now().toString(36), name: '', r: { left: {}, right: {} } };
    if (f.id === 'self') f.name = 'Мои';
    let sel = ['right', 'ring'], saving = false;
    const body = () => {
      const value = f.r[sel[0]][sel[1]], finger = SPFN.find(item => item[0] === sel[1])[1], hand = SPFH.find(item => item[0] === sel[0])[1].toLowerCase();
      return `<div class="syh">${f.id === 'self' ? 'Мои пальцы' : source ? label(f.name) : 'Новый человек'}<small>размер кольца · нажми палец</small></div>
        ${f.id === 'self' ? '' : `<label class="glass syq spfname"><input id="spfName" value="${label(f.name)}" placeholder="Имя" maxlength="60" autocomplete="off"></label>`}
        <div class="glass spfed"><span class="sphands">${spHand(f, 'left', sel)}${spHand(f, 'right', sel)}</span>
          <div class="spfsel"><span><b>${finger}</b><small>${hand} рука</small></span><span class="sstep" data-spfv="1"><button data-d="-1" aria-label="Меньше">${spI.minus}</button><b>${value == null ? '—' : spFmt(value)}</b><button data-d="1" aria-label="Больше">${spI.plus}</button></span>${value == null ? '' : `<button class="spx" data-spfclr="1" aria-label="Очистить">${spI.x}</button>`}</div></div>
        <div class="ezbtns">${source && f.id !== 'self' ? `<button class="btn glass ezsq" data-spfdel="1" aria-label="Удалить">${spI.x}</button>` : ''}<button class="btn main" data-spfsave="1"${saving ? ' disabled' : ''}>Сохранить</button></div>`;
    };
    const refresh = () => { if (curId() === 'spsetp' && S.spp === 'meas') paint('spsetp'); };
    const bind = sheet => {
      $$('[data-spfc]', sheet).forEach(cell => cell.onclick = () => { sel = cell.dataset.spfc.split(':'); sfx('tick'); repaint(); });
      $$('[data-spfv] button', sheet).forEach(button => button.onclick = () => {
        const current = f.r[sel[0]][sel[1]];
        f.r[sel[0]][sel[1]] = Math.max(10, Math.min(26, (current ?? 17) + (current == null ? 0 : Number(button.dataset.d) * .5)));
        sfx('tick'); repaint();
      });
      const clear = $('[data-spfclr]', sheet);
      if (clear) clear.onclick = () => { delete f.r[sel[0]][sel[1]]; repaint(); };
      const name = $('#spfName', sheet);
      if (name) name.oninput = () => { f.name = name.value; };
      $('[data-spfsave]', sheet).onclick = () => {
        if (f.id !== 'self' && !f.name.trim()) return toast('Введи имя');
        const ringSizes = {};
        for (const [hand] of SPFH) {
          ringSizes[hand] = {};
          for (const [finger] of SPFN) ringSizes[hand][finger] = f.r[hand]?.[finger] ?? null;
        }
        saving = true; repaint();
        report(async () => {
          try {
            const next = api.core().saveFingerProfile(api.state() || {}, f.id, { ...(f.id === 'self' ? {} : { name: f.name.trim() }), ringSizes }, new Date().toISOString());
            await patchSettings([{ path: ['fingerProfiles', f.id], value: next.fingerProfiles[f.id] }]);
            closeSy(); toast('Размеры сохранены'); refresh();
          } finally { saving = false; if ($('[data-spfsave]')) repaint(); }
        });
      };
      const del = $('[data-spfdel]', sheet);
      if (del) del.onclick = () => report(async () => {
        await patchSettings([{ path: ['fingerProfiles', f.id], remove: true }]);
        closeSy(); toast(`«${f.name}» удалён`); refresh();
      });
    };
    const repaint = () => { const inner = $('#syIn'); const y = inner.scrollTop; inner.innerHTML = body(); bind($('#sySheet')); inner.scrollTop = y; };
    openSy(body(), bind);
  }
  // Подписи значений на точках графика замеров и просмотр пальцем: число и дата точки под пальцем.
  function chartValues(svg, points, rows, unit) {
    if (!svg?.parentElement || points.length < 2) return;
    const W = 358, H = Number(svg.getAttribute('viewBox').split(' ')[3]) || 120, pad = 18;
    const shifted = points.map(value => value - Math.min(...points) + 1), max = Math.max(...shifted);
    const xy = shifted.map((value, index) => [pad + index * (W - 2 * pad) / (shifted.length - 1), H - 14 - (value / max) * (H - 36)]);
    const show = new Set(points.length <= 8 ? points.map((_, index) => index)
      : [0, points.length - 1, points.indexOf(Math.min(...points)), points.indexOf(Math.max(...points))]);
    const date = row => row?.recordedAt && Number.isFinite(+new Date(row.recordedAt)) ? dateFormat.format(new Date(row.recordedAt)) : '';
    let plot = svg.parentElement;
    if (!plot.classList.contains('spm-plot')) {
      plot = document.createElement('div');
      plot.className = 'spm-plot';
      svg.before(plot);
      plot.append(svg);
    }
    plot.querySelector('.spm-values')?.remove();
    const layer = document.createElement('div');
    layer.className = 'spm-values';
    layer.innerHTML = xy.map(([x, y], index) => show.has(index)
      ? `<span style="left:${x / W * 100}%;top:${y / H * 100}%">${spFmt(points[index])}</span>` : '').join('')
      + '<i class="spm-cursor" hidden></i><b class="spm-tip" hidden></b>';
    plot.append(layer);
    const cursor = layer.querySelector('.spm-cursor'), tip = layer.querySelector('.spm-tip');
    const pick = event => {
      const box = svg.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width * W;
      let best = 0;
      for (let index = 1; index < xy.length; index++) if (Math.abs(xy[index][0] - x) < Math.abs(xy[best][0] - x)) best = index;
      const left = xy[best][0] / W * 100;
      cursor.hidden = tip.hidden = false;
      layer.classList.add('scrubbing');
      cursor.style.left = left + '%';
      tip.style.left = Math.min(82, Math.max(18, left)) + '%';
      tip.style.top = xy[best][1] / H * 100 + '%';
      tip.textContent = `${spFmt(points[best])} ${unit}${date(rows[best]) ? ' · ' + date(rows[best]) : ''}`.trim();
    };
    const hide = () => { cursor.hidden = tip.hidden = true; layer.classList.remove('scrubbing'); };
    svg.style.touchAction = 'pan-y';
    svg.onpointerdown = event => { try { svg.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ } pick(event); };
    svg.onpointermove = event => { if (event.pointerType === 'mouse' || event.buttons) pick(event); };
    svg.onpointerup = svg.onpointercancel = svg.onpointerleave = hide;
  }

  function measurementRows(state) {
    const core = api.core();
    return (core?.measurementFields(state) || []).filter(field => !field.archived).map(field => ({
      field, rows: core.measurementHistory(state, field.id),
    }));
  }

  const onInventory = () => curId() === 'spsetp' && S.spp === 'inv';
  function repaintCoachSettings() {
    if (onInventory()) paint('spsetp');
    if (curId() === 'spset') paint('spset');
  }
  function currentInventory() {
    return api.core().inventoryLite(inventorySettings?.inventory || {});
  }
  function refreshInventory() {
    if (inventoryLoading) return inventoryLoading;
    const epoch = inventoryEpoch = api.view()?.ownerEpoch;
    inventoryError = '';
    inventoryLoading = api.modern.request('analysis_settings').then(({ settings }) => {
      if (api.view()?.ownerEpoch !== epoch) return;
      if (!Number.isInteger(settings?.revision)) throw Error('Инвентарь недоступен');
      api.core().inventoryLite(settings.inventory);
      inventorySettings = settings;
    }).catch(error => { if (api.view()?.ownerEpoch === epoch) inventoryError = error.message; }).finally(() => {
      inventoryLoading = null;
      repaintCoachSettings();
    });
    return inventoryLoading;
  }
  async function changeInventory(edit) {
    if (!inventorySettings || inventorySaving || inventoryEpoch !== api.view()?.ownerEpoch) return;
    const current = currentInventory();
    const next = current.handles ? current : {
      handles: { mass_kg: 2, count: 2, sleeve_slots: 4, collar_kg: 0 }, plates: [], limits: { max_per_dumbbell_kg: null },
    };
    edit(next);
    await saveCoachPreferences({ inventory: api.core().inventoryLite(next) });
  }
  async function saveCoachPreferences(change) {
    const epoch = api.view()?.ownerEpoch;
    if (!inventorySettings || inventorySaving || inventoryEpoch !== epoch) return;
    const { enabled, mode, inventory, revision } = inventorySettings;
    inventorySaving = true;
    repaintCoachSettings();
    try {
      const { settings } = await api.modern.request('analysis_settings', {
        expected_revision: revision, settings: { enabled, mode, inventory, ...change },
      });
      if (api.view()?.ownerEpoch !== epoch) return;
      if (!Number.isInteger(settings?.revision)) throw Error('Настройки не сохранены');
      api.core().inventoryLite(settings.inventory);
      inventorySettings = settings;
    } catch (error) {
      if (error.message === 'analysis_stale') {
        await refreshInventory();
        throw Error('Настройки уже изменились. Проверь значения и повтори');
      }
      throw error;
    } finally {
      inventorySaving = false;
      repaintCoachSettings();
    }
  }

  R.spsetp = () => {
    const state = readSettings();
    const inventory = S.spp === 'inv' && api.core() && inventoryEpoch === api.view()?.ownerEpoch ? currentInventory() : {};
    const weights = inventory.handles ? api.core().sportAchievable(inventory, inventory.handles.count) : [];
    if (S.spp === 'inv') {
      SPS.db.grip = inventory.handles?.mass_kg ?? 2;
      SPS.db.n = inventory.handles?.count ?? 2;
      SPS.db.plates = (inventory.plates || []).map(plate => [plate.mass_kg, plate.count]);
    }
    const view = template(original.preferences());
    const root = view.content;
    if (S.spp === 'goals') {
      const add = root.querySelector('[data-spsadd]');
      add.insertAdjacentHTML('beforebegin', sportTargets(state).map(item => `<button class="rw sptg" data-sport-target="${item.id}"><span class="ic">${spI.trophy}</span><span><b>${label(item.name)} · ${spFmt(item.value)} ${targetUnits[item.metric]}</b></span>${ic.chev.replace('<svg','<svg class="chev"')}</button>`).join(''));
    } else if (S.spp === 'inv') {
      const dumbbellWeight = root.querySelector('[data-speq="db"]')?.parentElement.querySelector('small');
      if (dumbbellWeight) dumbbellWeight.textContent = weights.length ? `${SPS.db.n} шт · до ${spFmt(weights.at(-1))} кг` : 'Разборные гантели';
      const db = root.querySelector('.spdb');
      if (db) {
        db.previousElementSibling.lastElementChild.textContent = weights.length ? `до ${spFmt(weights.at(-1))} кг на гантель` : '';
        const note = db.nextElementSibling;
        const steps = weights.slice(1).map((weight, index) => Math.round((weight - weights[index]) * 1000) / 1000).filter(step => step > 0);
        note.textContent = steps.length ? `Шаг ${spFmt(Math.min(...steps))} кг · для подсказок при сборке` : 'Укажи грифы и блины для расчёта веса';
        if (inventoryLoading || !inventorySettings || inventoryError) {
          note.textContent = inventoryError ? 'Инвентарь не загрузился' : 'Загружаем инвентарь…';
          if (inventoryError) note.insertAdjacentHTML('beforeend', ' <button type="button" class="btn sm glass" data-inventory-retry>Повторить</button>');
        }
        if (!inventorySettings || inventorySaving || inventoryLoading || inventoryError) disabled(db, 'button');
      }
      // «Улица» в приложении — «По-разному» (часть дней в зале, часть дома): так место хранится в анкете.
      const out = root.querySelector('[data-sseg="spplace"] [data-v="out"]');
      if (out) { out.dataset.v = 'mixed'; out.textContent = 'По-разному'; out.classList.toggle('on', SPS.place === 'mixed'); }
      for (const [key, server] of Object.entries(equipmentKeys)) {
        // Чего нет в справочнике инвентаря, того нет и в списке — не показываем выключенный переключатель.
        if (!api.core()?.EQUIPMENT.some(item => item.id === server)) root.querySelector(`[data-speq="${key}"]`)?.closest('.syrow')?.remove();
      }
    } else if (S.spp === 'prof') {
      const birth = state.trainingProfile?.birthDate || '';
      const ageLabel = root.querySelector('[data-sps="age"]')?.closest('.syrow')?.firstElementChild;
      if (ageLabel) ageLabel.textContent = 'Дата рождения';
      root.querySelector('[data-sps="age"]')?.replaceWith(template(`<label class="spval spbirth"><input type="date" data-sport-birth value="${label(birth)}" max="${api.today() || ''}" aria-label="Дата рождения">${SPS.age === '—' ? '' : `<small>${SPS.age} лет</small>`}</label>`).content);
      const height = measurementRows(state).find(item => /^рост$/i.test(item.field.label))?.rows?.[0];
      root.querySelector('[data-sps="hgt"]')?.replaceWith(template(`<button type="button" class="spval" data-sport-height>${height ? label(`${height.value} см`) : 'Указать в замерах'}</button>`).content);
      root.querySelector('[data-sseg="spexp"]')?.closest('.syrow')?.remove();
      const limits = root.querySelector('[data-splim]')?.closest('.spchips');
      limits?.previousElementSibling?.matches('.sylab') && limits.previousElementSibling.remove();
      limits?.remove();
    } else if (S.spp === 'meas') {
      const fields = measurementRows(state);
      const current = fields.find(item => item.field.id === measurementId) || fields[0];
      const currentValue = current?.rows[0];
      setText(root, '.spmh small', current?.field.label || 'Замеры');
      setText(root, '.spmh b', currentValue ? `${currentValue.value} ${current.field.unit || ''}`.trim() : '—');
      setText(root, '.spmh em', currentValue && Number.isFinite(+new Date(currentValue.recordedAt)) ? dateFormat.format(new Date(currentValue.recordedAt)) : '');
      remove(root, '.spmd,.spmr,.spnote,.spf,.spfc,.spfadd');
      root.querySelectorAll('.sylab').forEach((node, index) => { if (index > 0) node.remove(); });
      const people = fingerPeople(state);
      root.querySelector('[data-spmnew]')?.insertAdjacentHTML('afterend', `<div class="sylab"><span>Пальцы · размер кольца</span><span>${people.length} ${fnPl(people.length, 'человек', 'человека', 'человек')}</span></div>
        ${people.map(spFingCard).join('')}<button class="glass spfadd" data-spfnew="1">${spI.plus}Добавить человека</button>`);
      root.querySelector('.sylab span:last-child').textContent = `${fields.length} параметров`;
      root.querySelector('.list').innerHTML = fields.map(({ field, rows }, index) => `<button class="rw spmr${field.id === current?.field.id ? ' on' : ''}" data-sport-measurement="${index}"><span class="ic">${spI.ruler}</span><span><b>${label(field.label)}</b><small>${rows.length ? label(`${rows[0].value} ${field.unit || ''}`.trim()) : '—'}</small></span></button>`).join('');
    } else if (S.spp === 'watch') {
      const health = window.SportHealth, status = health?.available ? health.status() : null;
      const text = { unsupported: 'Health Connect недоступен на этом телефоне', install: 'Нужно обновить Health Connect', permission: 'Нет разрешения на тренировки и пульс',
        ready: 'Подключено', syncing: 'Читаю тренировки…', error: 'Синхронизация не удалась' }[status?.status] || (status?.enabled ? 'Подключено' : 'Не подключено');
      const last = status?.lastSuccessAt && Number.isFinite(+new Date(status.lastSuccessAt)) ? new Date(status.lastSuccessAt).toLocaleString('ru', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      root.replaceChildren(template(`<div class="glass ezhero spwt"><div class="ezh1"><span class="ic">${spI.watch}</span><span class="ezt"><small>Health Connect</small><b>Часы</b><em>${health?.available ? label(text) + (last ? ' · ' + label(last) : '') : 'Часы подключаются в приложении Flow на Android'}</em></span></div></div>
        ${window.SorokaAndroid?.sportWatch?.('available') ? `<div class="sylab"><span>Управление с браслета</span></div>
        <div class="glass list stv spst"><div class="syrow in"><span><b>Кнопки браслета</b><small>⏭ — подход выполнен или пропустить отдых, ⏸ — пауза отдыха</small></span>${sw(window.SorokaAndroid.sportWatch('enabled') === true, 'data-sport-watch aria-label="Управление с браслета"')}</div></div>` : ''}
        <div class="sylab"><span>Пульс и тренировки</span></div>
        <p class="spnote">Mi Band передаёт тренировки и пульс в Mi Fitness, оттуда — в Health Connect. Flow читает их за последние 14 дней и ничего не пишет обратно.</p>
        ${!health?.available ? '' : status?.enabled
          ? `<button type="button" class="btn main sygo" data-sport-health="sync">Синхронизировать</button><button type="button" class="btn glass sygo" data-sport-health="settings">Настройки Health Connect</button><button type="button" class="btn glass sygo" data-sport-health="disconnect">Отключить</button>`
          : `<button type="button" class="btn main sygo" data-sport-health="connect">Подключить Health Connect</button>`}`).content);
    } else if (S.spp === 'sched') {
      // Тренировка дня (18.12): не дни программы, а дни, когда за 4 недели правда тренировался.
      const since = api.core().offsetDateKey(api.today(), -27);
      const realDays = new Set(api.workouts().filter(row => !isDayPlan() || (row.finished && calendarDate(row) >= since))
        .map(row => (dayTime(isDayPlan() ? calendarDate(row) : row.date).getUTCDay() + 6) % 7));
      root.querySelectorAll('[data-spdayp]').forEach(button => { button.className = realDays.has(Number(button.dataset.spdayp)) ? 'on' : ''; });
      const days = root.querySelector('.spdays');
      days?.querySelectorAll('button').forEach(button => { button.tabIndex = -1; button.setAttribute('aria-disabled', 'true'); button.removeAttribute('data-spdayp'); });
      days?.classList.add('readonly');
      const count = root.querySelector('.sylab span:last-child');
      if (count) count.textContent = isDayPlan() ? 'за 4 недели' : `${realDays.size} в неделю`;
      if (days && isDayPlan()) {
        while (days.nextElementSibling) days.nextElementSibling.remove();
        days.insertAdjacentHTML('afterend', `<p class="spnote">Расписания нет: тренировку собираешь в день занятия — тип, время и нагрузку выбираешь на «Сегодня». Отмечены дни недели, когда ты тренировался за последние 4 недели.</p>
          <button type="button" class="btn glass sygo" data-sport-open-today>${spI.today || spI.play}Открыть «Сегодня»</button>`);
      } else if (days) {
        while (days.nextElementSibling) days.nextElementSibling.remove();
        days.insertAdjacentHTML('afterend', `<p class="spnote">Дни задаёт программа. Чтобы перенести тренировку, перетащи её во вкладке «Программа».</p>
          <button type="button" class="btn glass sygo" data-sport-open-program>${spI.prog}Открыть программу</button>`);
      }
    }
    return view.innerHTML;
  };
  bindSpSetp = el => {
    let pending = false;
    function submit(action, values) {
      if (pending) return;
      pending = true;
      report(async () => {
        try { if (!await save(action, values)) throw Error('Настройку не удалось сохранить'); }
        finally { pending = false; if (curId() === 'spsetp') paint('spsetp'); }
      });
    }
    bindSyBits(el, (button, on) => {
      const key = equipmentKeys[button.dataset.speq];
      if (key === 'parallel_bars') {
        const equipped = api.core().readSport2Profile(api.state()?.sport2Profile).equipment;
        const equipment = on ? [...new Set([...equipped, key])] : equipped.filter(item => item !== key);
        report(async () => {
          try {
            await patchSettings([{ path: ['equipment', key], value: { has: on } },
              { path: ['sport2Profile', 'equipment'], value: equipment }]);
          } finally { if (curId() === 'spsetp') paint('spsetp'); }
        });
      } else if (key) submit('saveEquipment', { equipment: { [key]: { has: on } } });
    }, (field, value) => {
      if (field === 'spplace') submit('saveEquipment', { trainingPlace: { where: value, gymDays: api.state()?.trainingPlace?.gymDays || [] } });
      if (field === 'spsex') submit('saveFields', { sex: value === 'f' ? 'Женский' : 'Мужской' });
      if (field === 'spper') submit('saveFields', { schedule: value });
      if (field === 'spdur') submit('saveFields', { sessionMinutes: value });
      if (field === 'spgoal') report(async () => {
        const changes = [{ path: ['sport2Focus'], value }];
        const goal = { str: 'strength', tone: 'form' }[value];
        changes.push(goal ? { path: ['sport2Profile', 'goal'], value: goal } : { path: ['sport2Profile', 'goal'], remove: true });
        try { await patchSettings(changes); }
        finally { if (curId() === 'spsetp' && S.spp === 'goals') paint('spsetp'); }
      });
    });
    $('[data-spsadd]', el)?.addEventListener('click', () => editTarget(null));
    for (const row of $$('[data-sport-target]', el)) row.onclick = () => editTarget(sportTargets(api.state()).find(item => item.id === row.dataset.sportTarget));
    for (const chip of $$('[data-spmus]', el)) chip.onclick = () => {
      const keys = muscleKeys[chip.dataset.spmus];
      const previous = api.state()?.targetMuscles || [];
      const targetMuscles = chip.classList.contains('on') ? previous.filter(key => !keys.includes(key)) : [...new Set([...previous, ...keys])];
      submit('saveMuscles', { targetMuscles });
    };
    if (S.spp === 'inv') {
      if (inventoryEpoch !== api.view()?.ownerEpoch) { inventorySettings = null; inventoryError = ''; }
      if ($('.spdb', el) && !inventorySettings && !inventoryError) void refreshInventory();
      $('[data-inventory-retry]', el)?.addEventListener('click', refreshInventory);
      $('[data-spaddo]', el)?.addEventListener('click', () => { SPS.db.add = true; paint('spsetp'); });
      for (const button of $$('[data-spadd]', el)) button.onclick = () => report(async () => {
        await changeInventory(inventory => {
          inventory.plates.push({ mass_kg: Number(button.dataset.spadd), count: 2 });
          SPS.db.add = false;
        });
      });
      for (const step of $$('.spdb [data-sps]', el)) {
        for (const button of $$('button', step)) button.onclick = () => report(() => changeInventory(inventory => {
          const delta = Number(button.dataset.d);
          const key = step.dataset.sps;
          if (key === 'dbg') inventory.handles.mass_kg = Math.round(Math.max(.001, Math.min(80, inventory.handles.mass_kg + .5 * delta)) * 1000) / 1000;
          else if (key === 'dbn') inventory.handles.count = Math.max(1, Math.min(2, inventory.handles.count + delta));
          else {
            const index = Number(key.slice(3));
            const plate = inventory.plates[index];
            plate.count = Math.min(64, plate.count + delta * 2);
            if (plate.count <= 0) inventory.plates.splice(index, 1);
          }
        }));
      }
    }
    for (const step of $$('[data-sps="eq-kb"],[data-sps="eq-bar"]', el)) {
      for (const button of $$('button', step)) button.onclick = () => {
        const key = step.dataset.sps === 'eq-kb' ? 'kettlebell' : 'barbell', size = key === 'kettlebell' ? 4 : 5;
        const current = Number(String(api.state()?.equipment?.[key]?.kg ?? '').replace(',', '.')) || 0;
        const kg = current ? Math.max(size, Math.min(200, current + Number(button.dataset.d) * size)) : (key === 'kettlebell' ? 16 : 20);
        submit('saveEquipment', { equipment: { [key]: { has: true, kg: String(kg) } } });
      };
    }
    $('[data-sport-birth]', el)?.addEventListener('change', event => {
      const value = event.target.value;
      if (value) submit('saveFields', { birthDate: value });
    });
    $('[data-sport-height]', el)?.addEventListener('click', () => { S.spp = 'meas'; paint('spsetp'); });
    $('[data-sport-open-program]', el)?.addEventListener('click', () => { SPD.tab = 'prog'; pop(); pop(); });
    $('[data-sport-open-today]', el)?.addEventListener('click', () => { SPD.tab = 'today'; selectedDate = api.today(); selectedWorkoutKey = null; pop(); pop(); });
    for (const button of $$('[data-sport-health]', el)) button.onclick = () => report(async () => {
      button.disabled = true;
      try { await window.SportHealth?.[button.dataset.sportHealth]?.(); }
      finally { if (curId() === 'spsetp' && S.spp === 'watch') paint('spsetp'); }
    });
    for (const card of $$('[data-spfp]', el)) card.onclick = () => fingerSheet(card.dataset.spfp);
    $('[data-sport-watch]', el)?.addEventListener('click', event => {
      const button = event.currentTarget, on = !button.classList.contains('on');
      window.SorokaAndroid?.sportWatch?.(on ? 'enable' : 'disable');
      button.classList.toggle('on', on); button.setAttribute('aria-checked', String(on));
      setTimeout(() => { if (curId() === 'spsetp' && S.spp === 'watch') paint('spsetp'); }, 600);
    });
    $('[data-spfnew]', el)?.addEventListener('click', () => fingerSheet(null));
    for (const button of $$('[data-sport-measurement]', el)) button.onclick = () => {
      measurementId = measurementRows(api.state() || {})[Number(button.dataset.sportMeasurement)]?.field.id;
      paint('spsetp');
    };
    if (S.spp === 'meas') {
      const data = measurementRows(api.state() || {});
      const series = (data.find(item => item.field.id === measurementId) || data[0])?.rows || [];
      const points = series.slice(0, 12).reverse().map(row => Number(String(row.value).replace(',', '.'))).filter(Number.isFinite);
      if (points.length < 2 && $('#spMc', el)) {
        $('#spMc', el).insertAdjacentHTML('afterend', `<p class="spm-empty">${points.length ? 'Пока один замер — график появится после следующего' : 'Замеров пока нет'}</p>`);
        $('#spMc', el).remove();
      }
      if (points.length > 1) {
        curve($('#spMc', el), points.map(value => value - Math.min(...points) + 1));
        const field = (data.find(item => item.field.id === measurementId) || data[0])?.field;
        const dated = series.slice(0, 12).reverse().filter(row => Number.isFinite(Number(String(row.value).replace(',', '.'))));
        chartValues($('#spMc', el), points, dated, label(field?.unit || ''));
      }
    }
    $('[data-spmnew]', el)?.addEventListener('click', () => {
      const fields = api.core()?.measurementFields(api.state()).filter(field => !field.archived) || [];
      if (!fields.length) return toast('Нет доступных параметров');
      // Как в прототипе: все параметры сразу, у каждого последнее значение и шаг «− / +»;
      // число можно и вписать. Сохраняются только изменённые параметры.
      const rows = measurementRows(api.state() || {});
      const lastOf = field => {
        const value = Number(String(rows.find(item => item.field.id === field.id)?.rows?.[0]?.value ?? '').replace(',', '.'));
        return Number.isFinite(value) && value > 0 ? value : null;
      };
      const unitOf = field => label(field.unit || (field.label === 'Вес' ? 'кг' : 'см'));
      const stepOf = field => unitOf(field) === 'кг' ? .1 : .5;
      const start = fields.map(lastOf);
      const values = [...start];
      const text = value => value == null ? '' : spFmt(Math.round(value * 10) / 10);
      const day = new Date().toLocaleDateString('ru', { day: 'numeric', month: 'long' });
      openSy(`<div class="syh">Новый замер<small>сегодня, ${day}</small></div><div class="glass list stv spmn">${fields.map((field, index) =>
        stLine(label(field.label), `<span class="sstep" data-meas="${index}"><button type="button" data-d="-1" aria-label="Меньше">${spI.minus}</button><b><input inputmode="decimal" value="${text(values[index])}" placeholder="—" aria-label="${label(field.label)}, ${unitOf(field)}"> <small>${unitOf(field)}</small></b><button type="button" data-d="1" aria-label="Больше">${spI.plus}</button></span>`)).join('')}</div>
        <button class="btn main sygo" data-meas-save>Сохранить замер</button>`, sheet => {
        for (const box of $$('[data-meas]', sheet)) {
          const index = Number(box.dataset.meas), input = $('input', box);
          input.oninput = () => {
            const value = Number(input.value.replace(',', '.'));
            values[index] = input.value.trim() && Number.isFinite(value) && value > 0 ? value : null;
          };
          for (const button of $$('button', box)) button.onclick = () => {
            const step = stepOf(fields[index]);
            const base = values[index] ?? start[index];
            // Параметр ещё ни разу не мерили — шагать не от чего, число вписывают.
            if (base == null) { input.focus(); return; }
            values[index] = Math.max(step, Math.round((base + Number(button.dataset.d) * step) * 10) / 10);
            input.value = text(values[index]);
            sfx('tick');
          };
        }
        const saveButton = $('[data-meas-save]', sheet);
        saveButton.onclick = () => {
          const changed = fields.map((field, index) => [field, values[index], start[index]])
            .filter(([, value, before]) => value != null && value !== before);
          if (!changed.length) return toast('Измени хотя бы один параметр');
          saveButton.disabled = true;
          report(async () => {
            try {
              for (const [field, value] of changed) {
                if (!await save('saveMeasurement', { fieldId: field.id, value: text(value) })) throw Error('Замер не сохранён');
              }
              if (saveButton.isConnected) closeSy();
              if (curId() === 'spsetp') paint('spsetp');
              toast('Замер сохранён');
              sfx('ok');
            } finally { saveButton.disabled = false; }
          });
        };
      });
    });
  };

  R.sprun = () => '';
  bindSpRun = () => {};
  spFinish = () => runner.closeMenu();
}
