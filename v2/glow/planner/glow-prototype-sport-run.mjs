import { label } from './glow-practice-ui.mjs';
import { asksEffort, EFFORT, effortLine, isBand, nextWeight } from './glow-sport-effort.mjs';

const shape = { quads: 'legs', hamstrings: 'legs', calves: 'legs', adductors: 'legs', hip_flexors: 'legs', glutes: 'glutes',
  chest: 'chest', chest_upper: 'chest', chest_mid: 'chest', chest_lower: 'chest', lats: 'back', mid_back: 'back', lower_back: 'back',
  delts_front: 'shoulders', delts_side: 'shoulders', delts_rear: 'shoulders', abs: 'abs', abs_upper: 'abs', abs_lower: 'abs',
  obliques: 'abs', arms: 'arms', biceps: 'arms', triceps: 'arms', forearms: 'arms', traps: 'back', neck: 'back' };

const repsPerHand = (exercise, id = exercise.exercise_id) =>
  id === 'db_one_arm_row' && exercise.mode !== 'timed'
  && /^\d+(?:\s*[-–—]\s*\d+)?$/.test(String(exercise.reps ?? '').trim());


/* Голос тренера и звуки тренировки. Работают от того же таймера, что и экран (каждые 100 мс):
   отсчёт 3-2-1 перед подходом и в конце удержания, «Подход 2 из 4», «Отдых», «Дальше — …», итог тренировки.
   Режим хранится на телефоне: голос и звуки → только звуки → тихо. */
const CUE_KEY = 'flow.sport.cues.v1';
// Голос тренера отложен по решению пользователя (02.12): пока только звуковые сигналы.
const CUE_MODES = ['sound', 'off'];
const CUE_LABEL = { voice: 'Голос тренера включён', sound: 'Звуки тренировки включены', off: 'Без звука' };
const CUE_ICON = {
  voice: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3l4.5-4v13L7 14.5H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3l4.5-4v13L7 14.5H4z"/><path d="M15.5 9.5a3.5 3.5 0 0 1 0 5"/></svg>',
  off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3l4.5-4v13L7 14.5H4z"/><path d="m16 10 5 5m0-5-5 5"/></svg>',
};
const NUMBERS = ['', 'Один', 'Два', 'Три'];
function readCueMode() {
  try { const value = localStorage.getItem(CUE_KEY); return CUE_MODES.includes(value) ? value : 'sound'; } catch { return 'sound'; }
}
function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
}
function spokenDose(exercise) {
  if (exercise.mode === 'timed') {
    const s = Number(exercise.work_seconds) || 0;
    return s ? `${s} ${plural(s, 'секунда', 'секунды', 'секунд')}` : '';
  }
  const range = /^(\d+)\s*[-–—]\s*(\d+)$/.exec(String(exercise.reps ?? '').trim());
  if (range) return `от ${range[1]} до ${range[2]} повторов`;
  const n = Number(exercise.reps);
  return Number.isInteger(n) && n > 0 ? `${n} ${plural(n, 'повтор', 'повтора', 'повторов')}` : '';
}
function spokenSet(exercise, setIndex) {
  const info = window.SportCore?.sportSetSide?.(exercise, setIndex) ?? { number: setIndex, total: exercise.sets, side: null };
  const side = info.side === 'left' ? ', левая сторона' : info.side === 'right' ? ', правая сторона' : '';
  return `Подход ${info.number} из ${info.total}${side}`;
}
export function workoutCues() {
  let mode = readCueMode();
  let audio = null, voice = null, last = null, second = null, half = false, finished = null;
  const ready = () => !document.hidden && mode !== 'off';
  function context() {
    if (audio) return audio;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    try { audio = new Context(); } catch { audio = null; }
    return audio;
  }
  // Только русский голос: английский голос читает русский текст с акцентом или по буквам.
  // Лучшие — нейронные («Natural», «Online», Google). Голоса браузер отдаёт не сразу — ждём voiceschanged.
  function pickVoice() {
    const all = window.speechSynthesis?.getVoices?.() || [];
    const ru = all.filter(item => /^ru(-|_|$)/i.test(item.lang));
    const score = item => (/natural|neural|online/i.test(item.name) ? 4 : 0) + (/google/i.test(item.name) ? 2 : 0) + (item.localService ? 0 : 1);
    voice = ru.sort((a, b) => score(b) - score(a))[0] || null;
    return voice;
  }
  if (window.speechSynthesis) {
    pickVoice();
    try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch { /* old engines */ }
  }
  function unlock() {
    const ctx = context();
    if (ctx?.state === 'suspended') void ctx.resume().catch(() => {});
    if (window.speechSynthesis && !voice) pickVoice();
  }
  function tone(kind) {
    if (!ready()) return;
    const ctx = context();
    if (!ctx || ctx.state !== 'running') return;
    // tick: короткий щелчок отсчёта; go: старт подхода; done: подход закончен (два мягких тона)
    const notes = { tick: [[880, 0, .09]], go: [[1175, 0, .32]], done: [[660, 0, .14], [990, .13, .22]], finish: [[523, 0, .18], [659, .16, .18], [784, .32, .36]] }[kind];
    const start = ctx.currentTime + .01;
    for (const [frequency, at, length] of notes) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start + at);
      gain.gain.exponentialRampToValueAtTime(kind === 'tick' ? .22 : .3, start + at + .012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start + at);
      osc.stop(start + at + length + .02);
    }
  }
  function say(text, { interrupt = false } = {}) {
    if (!ready() || mode !== 'voice' || !text) return;
    // Голос приложения Android (TextToSpeech, русский) — когда он есть в сборке; иначе голос браузера.
    const native = window.SorokaAndroid?.sportSpeak;
    if (typeof native === 'function') { try { if (native(String(text), interrupt) !== false) return; } catch { /* fall back */ } }
    if (!window.speechSynthesis || !(voice || pickVoice())) return;
    try {
      if (interrupt) speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voice.lang || 'ru-RU';
      utterance.voice = voice;
      utterance.rate = 1.05;
      speechSynthesis.speak(utterance);
    } catch { /* Синтез речи недоступен — остаются звуки. */ }
  }
  function enter(model, previous) {
    const phase = model.phase, slot = model.current, exercise = slot?.exercise;
    if (phase === 'preparing' && slot) {
      say(`Приготовься. ${exercise.name}. ${spokenDose(exercise)}`);
    } else if (phase === 'work' && slot) {
      tone('go');
      const newExercise = previous?.phase === 'preparing' || previous?.exercise !== slot.plan_exercise_id;
      const timed = exercise.mode === 'timed';
      if (newExercise) say(`${exercise.name}. ${timed ? 'Держим ' + spokenDose(exercise) : spokenDose(exercise)}`, { interrupt: true });
      else say(timed ? `${spokenSet(exercise, slot.set_index)}. Держим` : spokenSet(exercise, slot.set_index), { interrupt: true });
    } else if (phase === 'rest') {
      tone('done');
      const next = model.next, prior = model.prior;
      // Таймер уже успел отсчитать доли секунды — называем отдых круглым числом (30, 45, 90).
      const rest = Math.ceil(Math.max(0, model.remainingMs) / 5000) * 5;
      if (!next) say('Последний подход. Отлично!');
      else if (prior && next.plan_exercise_id === prior.plan_exercise_id) {
        say(rest >= 5 ? `Отдых ${rest} ${plural(rest, 'секунда', 'секунды', 'секунд')}` : 'Отдых');
      } else say(`Упражнение выполнено. Дальше — ${next.exercise.name}`);
    }
  }
  function update(model) {
    if (!model) return;
    const phase = model.phase;
    if (phase === 'review' || phase === 'completed') {
      const id = model.projection?.session_id ?? model.projection?.phase_started_at ?? 'done';
      if (finished !== id && last && last.phase !== 'review') {
        finished = id;
        tone('finish');
        say('Тренировка завершена. Отличная работа!', { interrupt: true });
      }
      last = { phase, exercise: null, key: phase };
      return;
    }
    const slot = model.current;
    const key = [phase, slot?.plan_exercise_id, slot?.set_index, model.prior?.plan_exercise_id, model.prior?.set_index,
      model.projection?.phase_started_at].join('|');
    if (!last || last.key !== key) {
      const previous = last;
      last = { phase, exercise: slot?.plan_exercise_id ?? previous?.exercise, key };
      second = null;
      half = false;
      // При первом показе (открыли экран посреди тренировки) не объявляем — только смену шагов.
      if (previous && !model.paused) enter(model, previous);
    }
    if (model.paused) return;
    const counting = phase === 'rest' || phase === 'preparing' || (phase === 'work' && model.timedWork);
    if (!counting) return;
    const seconds = Math.ceil(model.remainingMs / 1000);
    if (seconds === second) return;
    const previousSecond = second;
    second = seconds;
    if (previousSecond === null) return;
    if (seconds >= 1 && seconds <= 3) {
      tone('tick');
      say(NUMBERS[seconds], { interrupt: true });
    } else if (phase === 'rest' && seconds === 10 && previousSecond > 10) {
      say('Десять секунд');
    } else if (phase === 'work' && model.timedWork && !half) {
      const total = Number(slot?.exercise?.work_seconds) || 0;
      if (total >= 20 && seconds === Math.ceil(total / 2)) { half = true; say('Половина'); }
    }
  }
  return {
    update, unlock,
    get mode() { return mode; },
    toggle() {
      mode = CUE_MODES[(CUE_MODES.indexOf(mode) + 1) % CUE_MODES.length];
      try { localStorage.setItem(CUE_KEY, mode); } catch { /* Режим останется до перезапуска. */ }
      if (mode !== 'voice') try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
      unlock();
      if (mode === 'voice') say('Голос тренера включён', { interrupt: true });
      else if (mode === 'sound') tone('done');
      return mode;
    },
    reset() { last = null; second = null; half = false; try { window.speechSynthesis?.cancel(); } catch { /* ignore */ } },
  };
}

// Same movement, so the existing picture fits; other band moves show the muscles instead.
for (const [band, same] of Object.entries({ band_glute_bridge: 'bw_glute_bridge', band_squat: 'bw_squat', band_side_lying_abduction: 'bw_side_lying_hip_abduction',
  band_romanian_deadlift: 'bw_hip_hinge_shift', band_long_squat: 'bw_squat', band_row: 'cable_row' })) SPGIF[band] = SPGIF[same];

export function prototypeExercise(raw, index) {
  const exercise = raw.raw || raw;
  const catalogId = exercise.exercise_id || raw.catalogId || '';
  const code = catalogId.replace(/^(bw|db|bb)_/, '');
  const id = Object.hasOwn(SPGIF, catalogId) ? catalogId : Object.hasOwn(SPGIF, code) ? code : '';
  const camera = { pushup: 'pushup', squat: 'squat', plank: 'plank', lateral: 'lateral' }[code];
  return { id, i: index, n: label(exercise.name), s: Number(exercise.sets) || 1,
    r: label(exercise.reps ?? exercise.target ?? '—'), hold: exercise.mode === 'timed' ? Number(exercise.work_seconds) : 0,
    perHand: repsPerHand(exercise, catalogId),
    kg: exercise.load?.kg ?? exercise.weight_kg ?? null, m: label(exercise.muscles?.label || ''), cam: camera,
    z: [...(exercise.muscles?.primary || []), ...(exercise.muscles?.secondary || [])].map(key => shape[key]).filter(Boolean) };
}

export function prototypeWorkout({ request, refresh, lastWeight, maxDumbbell, watch, review } = {}) {
  let box, act, leave, finishHTML, islandClock, minimizeButton, cuesButton;
  const cues = workoutCues();
  const paintCues = () => {
    if (!cuesButton) return;
    cuesButton.innerHTML = CUE_ICON[cues.mode];
    cuesButton.ariaLabel = CUE_LABEL[cues.mode];
    cuesButton.dataset.mode = cues.mode;
  };
  let progressStrip, progressPosition, progressResize;
  let manualReport;
  const analysisPolls = new WeakMap();
  function publishRest(next) {
    if (islandClock?.seconds === next?.seconds && islandClock?.paused === next?.paused
      && islandClock?.exercise === next?.exercise) return;
    islandClock = next;
    window.dispatchEvent(new CustomEvent('flow:glow-rest', { detail: next }));
  }
  const onFinishClose = () => { finishHTML = syOnClose = null; void act?.('panel-close'); };
  function clearFinish() {
    finishHTML = null;
    if (syOnClose !== onFinishClose) return;
    syOnClose = null;
    closeSy();
  }
  function mount(dialog, dispatch) {
    box = dialog;
    act = dispatch;
    if (curId() !== 'sprun') go('sprun');
    const screen = $('.screen[data-s="sprun"]');
    screen.append(dialog);
    dialog.classList.add('prototype-sport-run');
    dialog.show();
    minimizeButton = document.createElement('button');
    minimizeButton.type = 'button';
    minimizeButton.className = 'ib glass';
    minimizeButton.dataset.glowRunMinimize = '';
    minimizeButton.ariaLabel = 'Свернуть тренировку';
    minimizeButton.innerHTML = spI.shrink;
    minimizeButton.hidden = true;
    minimizeButton.onclick = () => act?.('minimize');
    $('#hAct').before(minimizeButton);
    cuesButton = document.createElement('button');
    cuesButton.type = 'button';
    cuesButton.className = 'ib glass';
    cuesButton.dataset.glowRunCues = '';
    cuesButton.hidden = true;
    cuesButton.onclick = () => { cues.toggle(); paintCues(); toast(CUE_LABEL[cues.mode]); };
    paintCues();
    minimizeButton.before(cuesButton);
    // Звук и речь в WebView разрешаются только после касания — первое касание в тренировке их включает.
    dialog.addEventListener('pointerdown', () => cues.unlock(), { passive: true });
    cues.unlock();
    leave = new MutationObserver(() => {
      if (box && curId() !== 'sprun') void act('minimize');
    });
    leave.observe(screen, { attributes: true, attributeFilter: ['class'] });
  }
  function unmount() {
    leave?.disconnect();
    progressResize?.disconnect();
    progressStrip = progressPosition = progressResize = null;
    minimizeButton?.remove();
    minimizeButton = null;
    cuesButton?.remove();
    cuesButton = null;
    cues.reset();
    $('#hAct').hidden = false;
    clearFinish();
    if (ownsExerciseSheet()) closeSy();
    restEntry = nextEntry = setLog = null;
    box = act = null;
    publishRest(null);
    if (curId() === 'sprun') queueMicrotask(() => { if (!box && curId() === 'sprun') pop(); });
  }
  let restEntry, nextEntry, sheetTrigger;
  const ownsExerciseSheet = () => syOnClose === closeExerciseSheet;
  function closeExerciseSheet() {
    if (sheetTrigger?.isConnected) sheetTrigger.focus({ preventScroll: true });
    sheetTrigger = null;
  }
  const dose = (exercise) => {
    if (repsPerHand(exercise)) return spScheme({ s: Number(exercise.sets) || 1, r: exercise.reps, perHand: true });
    if (exercise.mode === 'timed') return spFmt(exercise.work_seconds) + ' с';
    return exercise.reps != null ? exercise.reps + ' повт.' : exercise.target || 'По самочувствию';
  };
  const loadUnit = basis => ({ per_dumbbell: 'кг на гантель', additional: 'кг дополнительно', machine: 'кг на тренажёре' })[basis] || 'кг';
  const trying = exercise => exercise.mode === 'reps' && !!exercise.load && !lastWeight?.(exercise);
  function showNext(event) {
    const entry = nextEntry;
    if (!entry) return;
    sheetTrigger = event.currentTarget;
    const { exercise, technique } = entry;
    const item = prototypeExercise(exercise, 0), mediaId = spGid(item);
    const load = exercise.load;
    const scheme = dose(exercise) + (load ? ' · ' + spFmt(load.kg) + ' ' + loadUnit(load.basis) : exercise.bodyweight ? ' · Свой вес' : '');
    openSy('<div class="syh">' + item.n + '<small>Следующее упражнение</small></div>'
      + (mediaId ? '<div class="glass spig real spexg">' + spMedia(mediaId, 'Техника: ' + item.n) + '</div>' : '')
      + '<div class="glass run-preview-body"><b>' + label(scheme) + '</b>' + technique(exercise) + '</div>'
      + '<button type="button" class="btn glass sygo" data-run-return>К тренировке</button>',
      sheet => { sheet.querySelector('[data-run-return]').onclick = closeSy; });
    syOnClose = closeExerciseSheet;
  }
  let setLog;
  function logValue(entry, index) {
    const { exercise, rows, prior, measuredSeconds } = entry;
    const row = rows.find(row => row.set_index === index);
    const timed = exercise.mode === 'timed';
    const draft = entry.drafts?.[setKey(exercise, index)];
    return { index, amount: (draft?.[timed ? 'seconds' : 'reps'] ?? (timed ? row?.actual_seconds : row?.actual_reps)
        ?? (index === prior?.set_index ? timed ? measuredSeconds : entry.idea?.reps : null)
        ?? (timed ? exercise.work_seconds : parseInt(exercise.reps, 10))) || 1,
      weight: row?.status === 'confirmed' ? row.actual_kg : (entry.drafts?.[setKey(entry.exercise, index)]?.weight ?? row?.planned?.kg ?? exercise.load?.kg ?? null),
      keep: !!row && row.status !== 'skipped' };
  }
  const setKey = (exercise, index) => JSON.stringify([exercise.plan_exercise_id, index]);
  let effortEntry;
  /** What the rest screen asks about the set just done; null when there is nothing to ask. */
  function effortState({ exercise, prior, rows, drafts, sessionId, last }) {
    const rir = row => drafts[setKey(exercise, row.set_index)]?.rir ?? row.rir;
    const before = rows.filter(row => row.plan_exercise_id === exercise.plan_exercise_id && row.set_index < prior.set_index);
    if (!asksEffort({ exercise, setIndex: prior.set_index, known: !!lastWeight?.(exercise), answers: before.map(rir), last })) return null;
    const weight = prior.status === 'confirmed' && prior.actual_kg != null ? prior.actual_kg
      : drafts[setKey(exercise, prior.set_index)]?.weight ?? exercise.load?.kg ?? null;
    return { exercise, prior, sessionId, last, weight, rir: rir(prior), cap: maxDumbbell?.() ?? null };
  }
  function effortMarkup(state) {
    const { exercise, rir, weight, last } = state, id = exercise.exercise_id || '';
    const next = rir == null ? weight : nextWeight(weight, rir, { id, cap: state.cap });
    const line = effortLine({ rir, weight, next, last, unit: loadUnit(exercise.load?.basis), dumbbell: id.startsWith('db_'), band: isBand(exercise) });
    return `<div class="glass speff" data-sport-effort><b>Сколько ещё повторов получилось бы?</b><div class="ezmini" role="group" aria-label="Запас повторов">${EFFORT.map(([value, name, hint]) =>
      `<button type="button" class="${rir === value ? 'on' : ''}" data-effort="${value}" aria-pressed="${rir === value}"><b>${name}</b><small>${hint}</small></button>`).join('')}</div>
      <p aria-live="polite">${line}</p></div>`;
  }
  function bindEffort(dialog) {
    const card = dialog.querySelector('[data-sport-effort]');
    if (!card || !effortEntry) return;
    const state = effortEntry;
    for (const button of card.querySelectorAll('[data-effort]')) button.onclick = async () => {
      const rir = Number(button.dataset.effort), id = state.exercise.exercise_id || '';
      sfx('tick'); buzz(5);
      if (setLog?.pending) await setLog.pending;
      try {
        await act('effort', { sessionId: state.sessionId, exerciseId: state.exercise.plan_exercise_id, setIndex: state.prior.set_index, rir,
          weight: state.last || state.weight == null ? null : nextWeight(state.weight, rir, { id, cap: state.cap }) });
      } catch { toast('Не удалось записать ответ'); }
    };
  }
  function recordedValues(entry) {
    return entry.rows.filter(row => row.status !== 'skipped').map(row => logValue(entry, row.set_index));
  }
  function paintLog(state) {
    const { card, values, entry, selected } = state;
    const { exercise } = entry;
    const timed = exercise.mode === 'timed', item = values.find(v => v.index === selected);
    card.querySelector('.splh small').textContent = 'Записано · ' + values.length + ' из ' + exercise.sets;
    const cells = card.querySelector('.splc');
    const length = Math.max(exercise.sets, ...values.map(v => v.index));
    while (cells.children.length < length) cells.append(document.createElement('span'));
    while (cells.children.length > length) cells.lastElementChild.remove();
    for (const [i, chip] of Array.from(cells.children).entries()) {
      const index = i + 1, value = values.find(v => v.index === index);
      chip.className = !value ? 'nx' : selected === index ? 'cur' : 'ok';
      chip.dataset.slot = index;
      chip.tabIndex = value ? 0 : -1;
      chip.setAttribute('role', 'button');
      chip.setAttribute('aria-disabled', String(!value));
      chip.setAttribute('aria-pressed', String(index === selected));
      const suffix = timed ? ' с' : '';
      chip.innerHTML = value ? (value.weight == null ? '' : '<b>' + spFmt(value.weight) + '</b>×') + value.amount + suffix : '—';
      chip.setAttribute('aria-label', 'Подход ' + index + (value ? ', ' + value.amount + (timed ? ' секунд' : ' повторений')
        + (value.weight == null ? '' : ', ' + spFmt(value.weight) + ' ' + loadUnit(exercise.load?.basis)) : ', пропущен'));
    }
    for (const step of card.querySelectorAll('[data-spstep]')) {
      const kg = step.dataset.spstep === 'lkg', value = kg ? item?.weight : item?.amount;
      const number = step.querySelector('b');
      number.firstChild.textContent = value == null ? '—' : spFmt(value);
      for (const button of step.querySelectorAll('button')) {
        const subtract = button.dataset.d === '-1';
        button.disabled = !item || (subtract ? (value ?? 0) <= (kg ? 0 : 1) : value >= (kg ? 2000 : timed ? 86400 : 1000));
        button.setAttribute('aria-label', (subtract ? 'Уменьшить ' : 'Увеличить ') + (kg ? 'вес' : timed ? 'время' : 'повторы') + ', подход ' + selected);
      }
    }
    card.querySelector('[data-count="-1"]').disabled = !values.length;
    card.querySelector('[data-count="1"]').disabled = values.length >= 100;
  }
  function storeLog(state) {
    if (state.pending) return;
    state.pending = Promise.resolve().then(async () => {
      try {
        let revision;
        do {
          revision = state.version;
          const { sessionId, exercise, rows } = state.entry;
          await act('correct-exercise-results', { sessionId, exerciseId: exercise.plan_exercise_id, baseline: rows,
            values: state.values.map(v => ({ ...v })) });
        } while (revision !== state.version);
        return true;
      } catch (error) {
        toast(error.message === 'stale_active_result' ? 'Подходы уже изменились. Проверьте значения.' : 'Не удалось сохранить изменение подхода');
        return false;
      } finally {
        state.pending = null;
        if (setLog === state && restEntry) bindLog(state.card, restEntry);
      }
    });
  }
  function bindLog(card, entry) {
    const { sessionId, exercise } = entry;
    const key = JSON.stringify([sessionId, exercise.plan_exercise_id]);
    if (setLog?.key !== key) {
      const values = recordedValues(entry);
      setLog = { key, card, entry, values, selected: values.at(-1)?.index, version: 0, pending: null, touched: 0 };
      const head = card.querySelector('.splh');
      head.insertAdjacentHTML('beforeend', '<span class="splog-count"><button type="button" class="glass" data-count="-1" aria-label="Убрать подход">' + spI.minus
        + '</button><button type="button" class="glass" data-count="1" aria-label="Добавить подход">' + spI.plus + '</button></span>');
      if (!card.querySelector('[data-spstep=lkg]') && !exercise.bodyweight && !isBand(exercise) && (exercise.mode !== 'timed' || exercise.load || /^(bb|db)_/.test(exercise.exercise_id || '') || values.some(v => v.weight != null))) {
        card.querySelector('.spctl').insertAdjacentHTML('afterbegin', spStep('lkg', '—', 'кг'));
      }
      const state = setLog;
      card.onkeydown = event => {
        if (event.target.hasAttribute('data-slot') && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault(); event.target.click();
        }
      };
      card.onclick = event => {
        const action = event.target.closest('[data-slot],button');
        if (!action || action.disabled) return;
        event.stopPropagation();
        const slot = Number(action.dataset.slot);
        state.touched = Date.now();
        if (slot) {
          if (state.values.some(v => v.index === slot)) state.selected = slot;
          paintLog(state);
          return;
        }
        const current = state.values.find(v => v.index === state.selected);
        if (action.hasAttribute('data-count')) {
          if (action.dataset.count === '1') {
            let index = 1;
            while (state.values.some(v => v.index === index)) index++;
            const value = logValue(state.entry, index);
            state.values.push({ ...value, keep: false, amount: current?.amount ?? value.amount, weight: current?.weight ?? value.weight });
            state.selected = index;
          } else {
            state.values = state.values.filter(v => v !== current);
            state.selected = state.values.at(-1)?.index;
          }
        } else if (current) {
          const kg = action.closest('[data-spstep]').dataset.spstep === 'lkg', timed = exercise.mode === 'timed';
          const delta = Number(action.dataset.d);
          if (kg) current.weight = Math.min(2000, Math.max(0, (current.weight ?? 0) + delta * ((current.weight ?? 0) >= 10 ? 2 : 1)));
          else current.amount = Math.min(timed ? 86400 : 1000, Math.max(1, current.amount + delta * (timed ? 5 : 1)));
          current.keep = false;
        } else return;
        state.version++;
        paintLog(state);
        if (action.hasAttribute('data-count')) {
          const strip = card.querySelector('.splc');
          const selectedChip = strip.querySelector('.cur');
          if (selectedChip && strip.scrollWidth > strip.clientWidth) {
            const viewport = strip.getBoundingClientRect(), chip = selectedChip.getBoundingClientRect();
            strip.scrollLeft += chip.left < viewport.left ? chip.left - viewport.left : Math.max(0, chip.right - viewport.right);
          }
        }
        sfx('tick'); buzz(5);
        storeLog(state);
      };
    }
    const state = setLog;
    state.entry = entry;
    if (card !== state.card) card.replaceWith(state.card);
    if (!state.pending) {
      state.values = recordedValues(entry);
      if (!state.values.some(v => v.index === state.selected)) state.selected = state.values.at(-1)?.index;
    }
    paintLog(state);
  }
  function setProgress(exercises, model) {
    const active = model.phase === 'rest' ? model.prior : model.current;
    const upcoming = model.phase === 'rest' ? model.next : model.current;
    return exercises.map(exercise => {
      const id = exercise.plan_exercise_id;
      const rows = new Map(model.projection.sets.filter(row => row.plan_exercise_id === id).map(row => [row.set_index, row.status]));
      // Omitted planned sets keep their place. Only recorded extra sets extend the group.
      const slots = Array.from({ length: exercise.sets }, (_, index) => index + 1);
      for (const [index, status] of rows) if (index > exercise.sets && status === 'confirmed') slots.push(index);
      const current = id === active?.plan_exercise_id;
      let remaining = 0;
      const segments = slots.map(index => {
        const status = rows.get(index);
        if (status) return '<span data-set-state="' + status + '"></span>';
        remaining++;
        const next = current && id === upcoming?.plan_exercise_id && index === upcoming.set_index;
        return '<span data-set-state="' + (next ? 'next' : 'pending') + '"></span>';
      });
      const description = label(exercise.name) + ' · подходов ' + slots.length + ' · осталось ' + remaining;
      return '<span class="sprtop-group" role="group" aria-label="' + description + '" data-current="' + current
        + '" style="--sets:' + slots.length + '">' + segments.join('') + '</span>';
    }).join('');
  }
  const clockText = seconds => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const setInfo = (exercise, setIndex) => window.SportCore?.sportSetSide?.(exercise, setIndex) ?? { number: setIndex, total: exercise.sets, side: null };
  const sideName = { left: 'левая', right: 'правая' };
  const setText = (exercise, setIndex) => {
    const info = setInfo(exercise, setIndex);
    return 'подход ' + info.number + ' из ' + info.total + (info.side ? ' · ' + sideName[info.side] : '');
  };
  /** The weight on the bar for a set: the user's own change, then the last set done, then the plan. */
  function setWeight(exercise, setIndex, rows, drafts) {
    const done = rows.filter(row => row.plan_exercise_id === exercise.plan_exercise_id && row.set_index < setIndex
      && row.status === 'confirmed' && row.actual_kg != null).at(-1);
    return drafts[setKey(exercise, setIndex)]?.weight ?? done?.actual_kg ?? exercise.load?.kg ?? null;
  }
  const weightStep = (exercise, value, d) => !/^db_/.test(exercise.exercise_id || '') ? 2.5 : value > 10 || (value === 10 && d > 0) ? 2 : 1;
  const stepper = (field, value, unit, name) => `<div class="glass runstep" data-run-field="${field}" data-value="${value}">
      <button type="button" data-run-step="-1" aria-label="${name}: меньше">${spI.minus}</button><span><b>${spFmt(value)}</b><small>${unit}</small></span>
      <button type="button" data-run-step="1" aria-label="${name}: больше">${spI.plus}</button></div>`;
  const plain = (value, unit) => `<div class="glass runstep plain"><span><b>${label(value)}</b><small>${unit}</small></span></div>`;
  /** One clock for rest and holds: big digits over a soft level that runs out. */
  const clock = ({ id, title, seconds, level, paused, adjust }) => {
    const side = value => adjust ? `<button type="button" class="glass" data-sr="adjust" data-value="${value}" aria-label="${value < 0 ? 'Убавить' : 'Добавить'} 15 секунд">${value < 0 ? '−' : '+'}15</button>` : '';
    return `<div class="glass runclock" id="${id}" style="--lvl:${level}"><i class="runclock-level"></i>
      <span class="runclock-num"><small class="lbl">${title}</small><b data-run-clock>${clockText(seconds)}</b></span>
      <span class="runclock-ctl">${side(-15)}<button type="button" class="glass" id="tGo" data-sr="pause" aria-label="${paused ? 'Продолжить отсчёт' : 'Пауза'}">${paused ? spI.play : spI.pause}</button>${side(15)}</span></div>`;
  };
  function workout({ model, sessionId, drafts, workout, technique, inline, camera, idea }) {
    const raw = workout.blocks.flatMap(block => block.exercises);
    const exercises = raw.map(prototypeExercise);
    const rows = model.projection.sets;
    const previous = model.prior;
    const rest = model.phase === 'rest', preparing = model.phase === 'preparing';
    const slot = rest ? previous : model.current;
    const index = raw.findIndex(row => row.plan_exercise_id === slot.plan_exercise_id);
    const exercise = raw[index], timed = exercise.mode === 'timed';
    const sameNext = rest && model.next?.plan_exercise_id === exercise.plan_exercise_id ? model.next : null;
    const groupEnd = rest && !sameNext;
    const entry = { exercise, sessionId, drafts, prior: previous, idea,
      measuredSeconds: rest && timed && model.replay.rest?.workMs != null ? Math.max(1, Math.floor(model.replay.rest.workMs / 1000)) : null,
      rows: rows.filter(row => row.plan_exercise_id === exercise.plan_exercise_id).sort((a,b) => a.set_index - b.set_index) };
    restEntry = groupEnd ? entry : null;
    const following = raw.slice(index + 1).find(item => rows.filter(row => row.plan_exercise_id === item.plan_exercise_id).length < item.sets);
    nextEntry = following ? { exercise: following, technique } : null;
    const working = workout.blocks.some(block => !['warmup', 'mobility', 'posture'].includes(block.type) && block.exercises.includes(exercise));
    effortEntry = rest && working && previous.status !== 'skipped' ? effortState({ exercise, prior: previous, rows, drafts, sessionId, last: groupEnd }) : null;
    Object.assign(SPR, { i: index, phase: rest ? 'rest' : preparing ? 'intro' : 'set', on: 1, perm: false, big: false, kg: {}, rp: {}, log: {}, last: null, rir: previous?.rir ?? -1,
      done: raw.map(item => rows.filter(row => row.plan_exercise_id === item.plan_exercise_id && row.status === 'confirmed').length) });
    stepEntry = { sessionId, exercise, setIndex: slot.set_index };

    const seconds = Math.max(0, Math.ceil(model.remainingMs / 1000));
    const level = model.limit ? Math.max(0, Math.min(1, model.remainingMs / model.limit)).toFixed(3) : 1;
    const loadText = (item, weight) => weight != null ? spFmt(weight) + ' ' + loadUnit(item.load?.basis || item.weight_basis) : isBand(item) ? 'резинка' : item.bodyweight ? 'свой вес' : '';
    const progress = `<div class="sprtop sprtop-sets" role="group" aria-label="Подходы по упражнениям" data-exercise="${label(JSON.stringify([sessionId, index]))}">${setProgress(raw, model)}</div>`;
    const mediaId = spGid(exercises[index]);

    let body;
    if (rest) {
      const value = logValue(entry, previous.set_index);
      const done = previous.status === 'skipped' ? '' : groupEnd
        ? `<div class="glass splog"><div class="splh"><span class="ezt"><small></small><b>${label(exercise.name)}</b></span></div><div class="splc"></div>
          <div class="spctl">${spStep('lr', '—', timed ? 'с' : 'повт.')}</div></div>`
        : `<div class="glass rundone" data-run-part="done"><span class="ezt"><small>Сделано · ${setText(exercise, previous.set_index)}</small></span><div class="runsteps">${
          exercise.load ? timed ? plain(spFmt(exercise.load.kg), loadUnit(exercise.load.basis)) : stepper('weight', value.weight ?? 0, 'кг', 'Вес') : ''}${
          stepper(timed ? 'seconds' : 'reps', value.amount, timed ? 'с' : 'повт.', timed ? 'Время' : 'Повторы')}</div></div>`;
      const upcoming = sameNext ? exercise : model.next ? raw.find(item => item.plan_exercise_id === model.next.plan_exercise_id) : null;
      let next = '';
      if (upcoming) {
        const thumb = spGid(exercises[raw.indexOf(upcoming)]);
        const parts = [dose(upcoming), loadText(upcoming, setWeight(upcoming, model.next.set_index, rows, drafts))].filter(Boolean).join(' · ');
        next = `<button type="button" class="glass runnext" data-run-part="next" ${sameNext ? 'data-sr="tech"' : 'data-run-preview'}>${thumb ? `<span class="run-preview-media">${spMedia(thumb)}</span>` : ''}
          <span class="ezt"><small>Дальше · ${setText(upcoming, model.next.set_index)}</small><b>${label(upcoming.name)}</b><em>${label(parts)}</em></span></button>`;
      }
      const info = sameNext && setInfo(exercise, sameNext.set_index);
      const go = info ? info.side ? `Начать · ${sideName[info.side]}` : `Начать подход ${info.number}` : model.next ? 'Следующее упражнение' : 'К итогам';
      const early = model.next?.exercise.mode === 'timed' && model.next.set_index === 1 && !sameNext ? label(upcoming.name) : '';
      body = clock({ id: 'timerW', title: 'Отдых', seconds, level, paused: model.paused, adjust: true }).replace('id="timerW"', `id="timerW" data-sport-next="${early}"`)
        + done + (effortEntry ? effortMarkup(effortEntry) : '') + next
        + `<button type="button" class="btn main sygo" data-sr="advance">${model.next ? spI.play : ic.check}${go}</button>`;
    } else {
      const weight = setWeight(exercise, slot.set_index, rows, drafts);
      const reference = weight == null && !exercise.bodyweight ? lastWeight?.(exercise) : null;
      const unit = exercises[index].perHand ? 'повторов на руку' : 'повторов';
      const tiles = (weight == null ? '' : exercise.load && !timed ? stepper('weight', weight, loadUnit(exercise.load.basis), 'Вес') : plain(spFmt(weight), loadUnit(exercise.load?.basis)))
        + (timed ? preparing ? plain(clockText(Number(exercise.work_seconds) || 0), 'держать') : '' : plain(exercise.reps ?? exercise.target ?? '—', unit
          + (isBand(exercise) ? ' · с резинкой' : exercise.bodyweight ? ' · свой вес' : reference ? ' · прошлый вес ' + spFmt(reference.kg) + ' кг' : '')));
      const picture = mediaId ? spMedia(mediaId) : `<span class="runviz-none">${exercises[index].z.length ? spFig(exercises[index].z.slice(0, 1), exercises[index].z.slice(1)) : ic.dumbbell}</span>`;
      const steps = technique(exercise);
      const eyebrow = 'Упражнение ' + (index + 1) + ' из ' + raw.length + ' · ' + setText(exercise, slot.set_index);
      body = (inline && !preparing ? `<div class="glass spcam">${inline}</div>`
        : `<div class="glass runviz"><button type="button" class="run-current-media" data-sr="tech" aria-label="Техника упражнения">${picture}</button>${
          camera && !preparing ? `<button type="button" class="glass ib runviz-cam" data-sr="camera-coach" aria-label="${camera === 'preview' ? 'Посмотреть на себя в камеру' : 'Глаз тренера: считать по камере'}">${spI.eye}</button>` : ''}</div>`)
        + `<div class="sprh"><span class="ezt"><small>${eyebrow}${preparing && seconds ? `<span class="spready"> · старт через <b data-sport-clock>${seconds}</b> с</span>` : ''}</small><b>${label(exercise.name)}</b>${
          trying(exercise) ? '<em>Подбираем вес: возьми этот, дальше подстроим</em>' : ''}</span></div>`
        + (timed && !preparing ? clock({ id: 'runHold', title: 'Осталось', seconds, level, paused: model.paused }) : '')
        + (tiles ? `<div class="runsteps" data-run-part="tiles">${tiles}</div>` : '')
        + (preparing && steps.includes('<li>') ? `<div class="runtech">${steps}</div>` : '')
        + (preparing ? `<button type="button" class="btn main sygo" id="spGo" data-sr="start">${spI.play}Начать подход</button>`
          : `<button type="button" class="btn main sygo" id="spDone" data-sr="done"${timed && model.elapsedMs < 1000 ? ' disabled' : ''}>${ic.check}${timed ? 'Закончить раньше' : exercises[index].perHand ? 'Готово · обе руки' : 'Готово'}</button>`);
    }
    // Keep the same clock and picture mounted while only the numbers change.
    const interval = rest ? model.replay.rest : model.replay.open;
    const frame = inline ? '' : JSON.stringify([sessionId, model.phase, exercise.plan_exercise_id, slot.set_index, interval?.started ?? null,
      model.next?.plan_exercise_id, model.next?.set_index, following?.plan_exercise_id, !!camera]);
    return `<div class="sprun run2${rest ? ' resting' : preparing ? ' intro' : ''}"${frame ? ` data-run-frame="${label(frame)}"` : ''}>${progress}${body}</div>`;
  }
  let stepEntry;
  function bindSteps(dialog) {
    for (const box of dialog.querySelectorAll('.runsteps')) box.onclick = async event => {
      const button = event.target.closest('[data-run-step]'), field = button?.closest('[data-run-field]');
      if (!field || !stepEntry) return;
      const d = Number(button.dataset.runStep), kind = field.dataset.runField, now = Number(field.dataset.value);
      const by = kind === 'weight' ? weightStep(stepEntry.exercise, now, d) : kind === 'seconds' ? 5 : 1;
      const value = Math.min(kind === 'weight' ? 2000 : 1000, Math.max(kind === 'weight' ? by : 1, now + d * by));
      if (value === now) return;
      sfx('tick'); buzz(5);
      // Show the number at once: quick taps must add up before the journal answers.
      field.dataset.value = value;
      field.querySelector('b').textContent = spFmt(value);
      try { await act('set-value', { sessionId: stepEntry.sessionId, exerciseId: stepEntry.exercise.plan_exercise_id, setIndex: stepEntry.setIndex, field: kind, value }); }
      catch { toast('Не удалось записать'); }
    };
  }
  function patchScreen(screen, html) {
    const current = screen.firstElementChild;
    if (!current?.dataset.runFrame) return false;
    const template = document.createElement('template');
    template.innerHTML = html;
    const next = template.content.firstElementChild;
    if (next?.dataset.runFrame !== current.dataset.runFrame) return false;
    const progress = current.querySelector('.sprtop-sets');
    const updated = next.querySelector('.sprtop-sets');
    if (progress.innerHTML !== updated.innerHTML) {
      const left = progress.scrollLeft;
      progress.replaceChildren(...updated.childNodes);
      progress.scrollLeft = left;
    }
    const pause = current.querySelector('#tGo');
    const nextPause = next.querySelector('#tGo');
    if (pause && pause.ariaLabel !== nextPause.ariaLabel) {
      pause.ariaLabel = nextPause.ariaLabel;
      pause.replaceChildren(...nextPause.childNodes);
    }
    const effort = current.querySelector('[data-sport-effort]'), answered = next.querySelector('[data-sport-effort]');
    if (effort && answered && effort.innerHTML !== answered.innerHTML) effort.replaceChildren(...answered.childNodes);
    for (const part of current.querySelectorAll('[data-run-part]')) {
      const fresh = next.querySelector(`[data-run-part="${part.dataset.runPart}"]`);
      if (fresh && part.innerHTML !== fresh.innerHTML) part.replaceChildren(...fresh.childNodes);
    }
    return true;
  }
  function layoutProgress(bar) {
    if (bar !== progressStrip) {
      progressResize?.disconnect();
      progressStrip = bar;
      if (!bar) return;
      const active = bar.querySelector('[data-current="true"]');
      if (progressPosition?.exercise === bar.dataset.exercise) bar.scrollLeft = progressPosition.left;
      else if (active) bar.scrollLeft = active.offsetLeft + (active.offsetWidth - bar.clientWidth) / 2;
      bar.onscroll = () => { if (bar === progressStrip) layoutProgress(bar); };
      progressResize = new ResizeObserver(() => {
        if (bar === progressStrip) layoutProgress(bar);
      });
      progressResize.observe(bar);
    }
    if (!bar) return;
    const remaining = bar.scrollWidth - bar.clientWidth - bar.scrollLeft;
    bar.tabIndex = bar.scrollWidth - bar.clientWidth > 1 ? 0 : -1;
    bar.dataset.before = String(bar.scrollLeft > 1);
    bar.dataset.after = String(remaining > 1);
    progressPosition = { exercise: bar.dataset.exercise, left: bar.scrollLeft };
  }
  function summary({ completed, saved, workout, seconds, sets, difficultyBlock, recover, actions, sessionId, difficulty }) {
    const exercises = workout.blocks.flatMap(block => block.exercises);
    restEntry = null;
    SPR.phase = completed ? 'done' : 'rest';
    const recorded = sets.filter(row => row.status === 'confirmed');
    const total = exercises.reduce((sum, exercise) => sum + exercise.sets, 0);
    const time = seconds < 60 ? seconds + ' с' : Math.floor(seconds / 60) + ' мин';
    const weighted = recorded.filter(row => row.actual_kg > 0 && row.actual_reps > 0);
    const kg = weighted.reduce((n, r) => n + r.actual_kg * r.actual_reps * (r.actual_weight_basis === 'per_dumbbell' ? r.actual_units || 1 : 1), 0);
    const value = kg >= 1000 ? spFmt(Math.round(kg / 10) / 100) + ' т' : spFmt(Math.round(kg * 10) / 10) + ' кг';
    const metrics = [[spI.clock, time, 'время'], [spI.today, recorded.length, 'подходы']];
    if (weighted.length) metrics.push([spI.bolt || ic.dumbbell, value, 'объём']);
    const metricHTML = metrics.map(([icon, number, name]) => '<span>' + icon + '<b>' + number + '</b><small>' + name + '</small></span>').join('');
    const rows = exercises.map(exercise => {
      const done = recorded.filter(row => row.plan_exercise_id === exercise.plan_exercise_id).length;
      return '<div class="run-finish-row"><b>' + label(exercise.name) + '</b><span>' + done + ' / ' + exercise.sets + '</span></div>';
    }).join('');
    const details = '<details class="glass run-finish-details"><summary>Результаты по упражнениям' + ic.chev + '</summary>' + rows
      + '</details>';
    const assessment = difficultyBlock ? '<details class="glass run-finish-details"><summary>Сложность тренировки' + ic.chev + '</summary>' + difficultyBlock + '</details>' : '';
    let feedback = '';
    if (completed) {
      const core = window.SportCore, rir = recorded.map(row => row.rir).filter(Number.isInteger);
      const tip = core.pickCoachTip(core.sessionTrigger({ difficulty, minRir: rir.length ? Math.min(...rir) : null }), core.todayKey());
      const tipHTML = tip ? spTipHTML({ tp: tip.topic, t: label(tip.title), x: label(tip.text), src: tip.cites.map(source => label(source.cite)) }, 'summary', false) : '';
      feedback = (saved ? `<div class="glass span sport-workout-health" data-sport-finish-health="${label(sessionId)}">
        <span class="sptiph"><small>Данные с часов</small></span><p role="status">Ждём данные с часов…</p></div>
        <div class="glass span run" data-sport-finish-report data-sport-analysis="${label(sessionId)}">
        <span class="sptiph"><span class="spcav sm">${spI.spark}</span><small>Отчёт тренера</small></span><p role="status">Проверяем готовность…</p></div>` : '') + tipHTML;
    }
    const heading = completed ? 'Тренировка завершена' : 'Итоги тренировки';
    const status = completed ? saved ? 'Сохранено' : 'Ожидает сохранения' : 'Результат';
    const root = document.createElement('template');
    root.innerHTML = '<div class="sprun fin"><div class="spwin"><span class="spwint">' + spI.trophy + '</span><b>' + heading + '</b></div>'
      + '<div class="glass ezhero spfin"><div class="ezh1">' + ezRing(total ? Math.min(1, recorded.length / total) : 0, '#5dff9e', completed ? ic.check : spI.clock)
      + '<span class="ezt"><small>' + status + '</small><b>' + label(workout.title) + '</b><em>По плану · ' + total + ' подх.</em></span></div><div class="ezsteps">' + metricHTML + '</div></div>'
      + feedback + details + assessment + recover + '<div class="run-finish-actions">' + actions + '</div></div>';
    for (const button of root.content.querySelectorAll('.ghost-button')) button.className = 'btn glass sygo';
    return root.innerHTML;
  }
  function showManualReport(panel, sessionId) {
    if (manualReport?.sessionId !== sessionId) manualReport = { sessionId, text: '', busy: false, failed: false };
    const result = manualReport;
    result.panel = panel;
    function paint() {
      const target = result.panel;
      if (!target.isConnected) return;
      target.innerHTML = result.text ? `<p class="run-finish-report-text">${label(result.text)}</p>`
        : result.busy ? '<p role="status">Тренер готовит отчёт…</p>'
          : `${result.failed ? '<p role="status">Отчёт не загрузился</p>' : ''}
            <button type="button" class="btn sm glass" data-sport-report-request>${result.failed ? 'Повторить' : 'Получить отчёт'}</button>`;
      const button = target.querySelector('[data-sport-report-request]');
      if (!button) return;
      button.onclick = async () => {
        if (result.busy) return;
        result.busy = true;
        paint();
        try {
          const answer = await review(sessionId);
          if (typeof answer?.message !== 'string' || !answer.message.trim()) throw Error('empty report');
          result.text = answer.message.trim();
          result.failed = false;
        } catch { result.failed = true; }
        finally { result.busy = false; paint(); }
      };
    }
    paint();
  }
  async function showAnalysis(node, left = 24) {
    clearTimeout(analysisPolls.get(node));
    try {
      const sessionId = node.dataset.sportAnalysis;
      const { job } = await request('analysis_status', sessionId ? { session_id: sessionId } : {});
      if (!node.isConnected) return;
      const planId = node.dataset.sportAnalysisPlan;
      if (node.hasAttribute('data-sport-analysis-optional') && (!job || (planId && planId !== job.plan_id))) {
        node.hidden = true; return;
      }
      node.hidden = false;
      const finish = node.hasAttribute('data-sport-finish-report');
      const failed = job?.status === 'failed';
      const pending = job && ['queued', 'running'].includes(job.status);
      if (pending && (left > 0 || finish)) analysisPolls.set(node, setTimeout(() => {
        if (node.isConnected && node.closest('.screen.on')) void showAnalysis(node, Math.max(0, left - 1));
      }, left > 0 ? 2500 : 15_000));
      if (finish && pending) {
        const state = left > 0 ? 'waiting' : 'slow';
        if (node.dataset.sportReportState === state) return;
        node.dataset.sportReportState = state;
      } else delete node.dataset.sportReportState;
      const published = job?.status === 'published';
      const canRevert = published && job.plan_id && Number.isInteger(job.published_version)
        && job.current_version === job.published_version;
      const heading = { proposed: 'Тренер предлагает на следующую', published: canRevert ? 'План обновлён' : 'План был обновлён',
        queued: 'Тренер разбирает тренировку', running: 'Тренер разбирает тренировку',
        failed: 'Разбор не удался', stale: 'Предложение устарело', superseded: 'Разбор заменён' }[job?.status] || 'Разбор тренировки';
      const changes = (job?.changes || []).slice(0, 5);
      const observations = (job?.items || []).filter(item => ['observation', 'safety'].includes(item.kind) && item.body?.text).slice(0, 4);
      const canExplain = changes.some(row => row.reason) || observations.length;
      const personalReport = finish && typeof review === 'function' && (!job || job.status === 'no_change');
      const names = { load: 'вес', reps: 'повторы', seconds: 'время', sets: 'подходы', rest: 'отдых' };
      const value = input => typeof input === 'object' && input !== null ? input.kg ?? '—' : input ?? '—';
      node.classList.toggle('run', !!pending);
      node.innerHTML = `<span class="sptiph"><span class="spcav sm">${spI.spark}</span><small>${finish ? 'Отчёт тренера' : heading}</small></span>
        ${finish && heading !== 'Разбор тренировки' ? `<p class="run-finish-report-state" role="status">${heading}</p>` : ''}
        ${pending ? `<div class="spanbar"><i></i></div><p>Экран можно закрыть</p>
          ${left === 0 ? '<button type="button" class="btn sm glass" data-sport-analysis-refresh>Обновить</button>' : ''}` : failed
          ? '<p>План остался прежним</p><div class="spanb"><button type="button" class="btn sm glass" data-sport-analysis-retry>Повторить</button></div>'
          : job?.summary || !personalReport ? `<b>${label(job?.summary || 'Предложений пока нет')}</b>` : ''}
        ${changes.length ? `<div class="spdiff">${changes.map(row => `<div><span>${label(row.exercise_name || row.name || 'Упражнение')}<small>${label(names[row.field] || row.field)}</small></span><b>${label(value(row.before))} → ${label(value(row.after))}</b></div>`).join('')}</div>` : ''}
        ${canExplain || canRevert || job?.status === 'proposed' ? `<div class="spanb">
          ${job?.status === 'proposed' ? '<button type="button" class="btn sm main" data-sport-analysis-apply>Применить</button>' : ''}
          ${canExplain ? '<button type="button" class="btn sm glass" data-sport-analysis-why>Почему</button>' : ''}
          ${canRevert ? '<button type="button" class="btn sm glass" data-sport-analysis-revert>Отменить изменения</button>' : ''}</div>` : ''}
        ${personalReport ? '<div class="run-finish-report-request" data-sport-report-output></div>' : ''}`;
      if (personalReport) showManualReport(node.querySelector('[data-sport-report-output]'), sessionId);
      node.querySelector('[data-sport-analysis-refresh]')?.addEventListener('click', event => {
        event.currentTarget.disabled = true;
        void showAnalysis(node);
      });
      node.querySelector('[data-sport-analysis-retry]')?.addEventListener('click', async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const result = await request('analysis_retry', { session_id: job.session_id || sessionId });
          if (result.status !== 'queued') throw Error('Разбор не удалось запустить повторно');
          if (node.isConnected) await showAnalysis(node);
        } catch (error) { toast(error.message); button.disabled = false; }
      });
      node.querySelector('[data-sport-analysis-why]')?.addEventListener('click', () =>
        openSy(`<div class="syh">Почему так</div><div class="glass spwhy">${[
          ...changes.map(row => row.reason), ...observations.map(item => item.body.text),
        ].filter(Boolean).map(reason => `<p>${label(reason)}</p>`).join('')}</div>`));
      node.querySelector('[data-sport-analysis-revert]')?.addEventListener('click', () =>
        openSy('<div class="syh">Отменить изменения тренера?</div><button type="button" class="btn main sygo" data-sport-revert-confirm>Отменить изменения</button>', sheet => {
          const button = sheet.querySelector('[data-sport-revert-confirm]');
          button.onclick = async () => {
            button.disabled = true;
            try {
              const result = await request('analysis_revert', { plan_id: job.plan_id, expected_version: job.published_version,
                target_version: job.base_version });
              if (result.version <= job.published_version || !Number.isInteger(result.version)) throw Error('Изменения не отменены');
              if (button.isConnected) closeSy();
              await refresh();
              if (node.isConnected) await showAnalysis(node, 0);
              toast('Изменения тренера отменены');
            } catch (error) {
              toast(error.message === 'analysis_stale' ? 'План уже изменился' : error.message);
              button.disabled = false;
              if (node.isConnected) await showAnalysis(node, 0);
            }
          };
        }));
      node.querySelector('[data-sport-analysis-apply]')?.addEventListener('click', async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          const result = await request('analysis_confirm', { job_id: job.id, expected_version: job.base_version, expected_revision: job.revision });
          if (result.status !== 'published') throw Error('План не обновлён');
          await refresh();
          if (node.isConnected) await showAnalysis(node, 0);
        } catch (error) { toast(error.message); button.disabled = false; }
      });
    } catch {
      if (node.isConnected) {
        if (node.hidden) return;
        delete node.dataset.sportReportState;
        node.classList.remove('run');
        const finish = node.hasAttribute('data-sport-finish-report');
        node.innerHTML = `<span class="sptiph"><span class="spcav sm">${spI.spark}</span><small>${finish ? 'Отчёт тренера' : 'Разбор тренировки'}</small></span>
          <p>Разбор недоступен</p><button type="button" class="btn sm glass">Повторить</button>`;
        node.querySelector('button').onclick = () => void showAnalysis(node);
      }
    }
  }
  function cancelMarkup(sessionId) {
    return `<template data-sr-panel data-prototype-finish><div class="glass list">
      <button type="button" class="rw" data-sport-finish="abandon-from-menu" data-session-id="${label(sessionId)}"><span class="ic" style="--tc:#ff6b4a">${spI.x}</span><span><b>Отменить тренировку</b></span></button>
      </div></template>`;
  }
  let mini, compactAction, compactState;
  function compact(model, dispatch) {
    if (!model) {
      mini?.remove();
      phone.classList.remove('has-run-mini');
      mini = compactState = compactAction = null;
      return;
    }
    compactAction = dispatch;
    if (!mini) {
      mini = document.createElement('aside');
      mini.className = 'glass glow-run-mini';
      mini.ariaLabel = 'Свёрнутая тренировка';
      mini.innerHTML = '<button type="button" data-mini="open" aria-label="Развернуть тренировку"><span class="mini-copy"><small></small><b></b></span><strong></strong></button><button type="button" data-mini="pause"></button><button type="button" data-mini-step></button>';
      mini.onclick = event => {
        const button = event.target.closest('button[data-mini]');
        if (button) void compactAction(button.dataset.mini);
      };
      phone.append(mini);
      phone.classList.add('has-run-mini');
    }
    const phase = model.phase, slot = model.current;
    const state = [phase, model.paused, slot?.plan_exercise_id, slot?.set_index].join('|');
    if (state !== compactState) {
      compactState = state;
      const title = ({ work: 'Подход', rest: 'Отдых', preparing: 'Подготовка', review: 'Итоги' })[phase] || 'Тренировка';
      mini.querySelector('small').textContent = model.paused ? title + ' · пауза' : title;
      mini.querySelector('b').textContent = slot?.exercise.name || 'Открыть тренировку';
      const pause = mini.querySelector('[data-mini="pause"]');
      pause.hidden = !['work','rest','preparing'].includes(phase);
      pause.innerHTML = model.paused ? spI.play : spI.pause;
      pause.ariaLabel = model.paused ? 'Продолжить отсчёт' : 'Пауза';
      const step = mini.querySelector('[data-mini-step]');
      step.hidden = !['work','rest','preparing'].includes(phase);
      step.dataset.mini = phase === 'rest' ? 'advance' : phase === 'work' ? 'done' : 'start';
      step.ariaLabel = phase === 'rest' ? 'Закончить отдых' : phase === 'work' ? 'Подход выполнен' : 'Начать подход';
      step.innerHTML = phase === 'work' ? ic.check : spI.skip;
    }
    const clock = mini.querySelector('strong');
    const seconds = phase === 'work' && !model.timedWork ? Math.floor(model.elapsedMs / 1000) : Math.max(0, Math.ceil(model.remainingMs / 1000));
    const value = phase === 'review' ? '' : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    if (clock.textContent !== value) clock.textContent = value;
  }
  return { mount, unmount, workout, patchScreen, summary, compact, showAnalysis, resumeOpenSession: true, workDraft: true, confirmPlanOnRest: true,
    editingRest() { return !!restEntry && !!setLog && (!!setLog.pending || Date.now() - setLog.touched < 3500); },
    commitResults() { return setLog?.pending ?? true; },
    figure(exercise) {
      const item = prototypeExercise(exercise, 0);
      const key = spGid(item);
      return key ? spMedia(key, 'Техника: ' + item.n) : '';
    },
    cancelled: pending => toast(pending ? 'Отмена тренировки в очереди' : 'Тренировка отменена'),
    cancelMarkup,
    closeMenu: () => act?.('close-menu'),
    paintClock(dialog, model) {
      try { cues.update(model); } catch { /* Голос не должен ломать таймер. */ }
      const seconds = String(Math.max(0, Math.ceil(model.remainingMs / 1000)));
      const counter = dialog?.querySelector('[data-sport-clock]');
      if (counter) {
        if (counter.textContent !== seconds) counter.textContent = seconds;
        if (model.phase === 'preparing') counter.parentElement.hidden = seconds === '0';
      }
      const hold = dialog?.querySelector('#runHold'), left = model.limit ? Math.max(0, Math.min(1, model.remainingMs / model.limit)).toFixed(3) : '0';
      if (hold) {
        const digits = hold.querySelector('[data-run-clock]'), text = clockText(Number(seconds));
        if (digits.textContent !== text) digits.textContent = text;
        if (hold.style.getPropertyValue('--lvl') !== left) hold.style.setProperty('--lvl', left);
        const done = dialog.querySelector('#spDone'), tooEarly = model.elapsedMs < 1000;
        if (done && done.disabled !== tooEarly) done.disabled = tooEarly;
      }
      const clock = dialog?.querySelector('#timerW');
      publishRest(model.phase === 'rest' && clock ? { seconds: Number(seconds), paused: model.paused,
        exercise: model.current?.exercise?.name || '', toggle: () => dialog.querySelector('#tGo[data-sr]')?.click() } : null);
      if (!clock) return;
      const caption = clock.querySelector('.lbl');
      const title = clock.dataset.sportNext && Number(seconds) <= 5 ? `Подготовка · ${clock.dataset.sportNext}` : 'Отдых';
      if (caption.textContent !== title) caption.textContent = title;
      const number = clock.querySelector('[data-run-clock]'), text = clockText(Number(seconds));
      if (number.textContent !== text) number.textContent = text;
      if (clock.style.getPropertyValue('--lvl') !== left) clock.style.setProperty('--lvl', left);
    },
    rendered(dialog, patched) {
      const finish = dialog.querySelector('template[data-prototype-finish]');
      if (!finish) clearFinish();
      else if (finishHTML !== finish.innerHTML || syOnClose !== onFinishClose) {
        finishHTML = finish.innerHTML;
        openSy(finishHTML, sheet => {
          const button = sheet.querySelector('[data-sport-finish]');
          button.onclick = () => act?.(button.dataset.sportFinish, { sessionId: button.dataset.sessionId });
        });
        syOnClose = onFinishClose;
      }
      const preview = dialog.querySelector('[data-run-preview]');
      if (preview) preview.onclick = showNext;
      const log = dialog.querySelector('.splog');
      if (log && restEntry) bindLog(log, restEntry);
      else setLog = null;
      bindEffort(dialog);
      bindSteps(dialog);
      const start = dialog.querySelector('#spGo');
      if (start) start.onclick = () => { sfx('ok'); buzz(10); blurPulse(8, 400); };
      const screen = dialog.querySelector('.sr-screen');
      layoutProgress(screen?.querySelector('.sprtop-sets'));
      if (screen && !patched) stagger(screen);
      const analysis = dialog.querySelector('[data-sport-analysis]');
      if (analysis && !analysis.hasAttribute('data-sport-finish-loaded')) {
        analysis.setAttribute('data-sport-finish-loaded', '');
        void showAnalysis(analysis);
      }
      const health = dialog.querySelector('[data-sport-finish-health]');
      if (health && !health.hasAttribute('data-sport-finish-loaded')) {
        health.setAttribute('data-sport-finish-loaded', '');
        void watch?.(health, health.dataset.sportFinishHealth);
      }
      const tip = dialog.querySelector('.fin .sptip');
      if (tip) {
        tip.querySelector('[data-sptipx]')?.addEventListener('click', () => tip.remove());
        tip.querySelector('[data-sptsrc]')?.addEventListener('click', event => {
          const button = event.currentTarget, open = button.classList.toggle('open');
          button.setAttribute('aria-expanded', String(open)); button.nextElementSibling.classList.toggle('open', open);
        });
      }
      if (curId() === 'sprun') {
        const close = $('#hAct');
        const active = ['preparing', 'work', 'rest', 'review'].includes(screen?.dataset.phase);
        minimizeButton.hidden = !active;
        if (cuesButton) cuesButton.hidden = !active || screen?.dataset.phase === 'review';
        close.hidden = !active || Boolean(screen.querySelector('[data-sr="seal"]:disabled'));
        if (!close.hidden) {
          close.style.visibility = 'visible';
          if (close.ariaLabel !== 'Отмена тренировки') {
            close.ariaLabel = 'Отмена тренировки';
            close.innerHTML = spI.x;
          }
        }
      }
    },
  };
}
