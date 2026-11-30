import { label } from './glow-practice-ui.mjs';

const shape = { quads: 'legs', hamstrings: 'legs', calves: 'legs', adductors: 'legs', hip_flexors: 'legs', glutes: 'glutes',
  chest: 'chest', chest_upper: 'chest', chest_mid: 'chest', chest_lower: 'chest', lats: 'back', mid_back: 'back', lower_back: 'back',
  delts_front: 'shoulders', delts_side: 'shoulders', delts_rear: 'shoulders', abs: 'abs', abs_upper: 'abs', abs_lower: 'abs',
  obliques: 'abs', arms: 'arms', biceps: 'arms', triceps: 'arms', forearms: 'arms' };

export function prototypeExercise(raw, index) {
  const exercise = raw.raw || raw;
  const catalogId = exercise.exercise_id || raw.catalogId || '';
  const code = catalogId.replace(/^(bw|db|bb)_/, '');
  const id = Object.hasOwn(SPGIF, catalogId) ? catalogId : Object.hasOwn(SPGIF, code) ? code : '';
  const camera = { pushup: 'pushup', squat: 'squat', plank: 'plank', lateral: 'lateral' }[code];
  return { id, i: index, n: label(exercise.name), s: Number(exercise.sets) || 1,
    r: label(exercise.reps ?? exercise.target ?? '—'), hold: exercise.mode === 'timed' ? Number(exercise.work_seconds) : 0,
    kg: exercise.load?.kg ?? exercise.weight_kg ?? null, m: label(exercise.muscles?.label || ''), cam: camera,
    z: [...(exercise.muscles?.primary || []), ...(exercise.muscles?.secondary || [])].map(key => shape[key]).filter(Boolean) };
}

export function prototypeWorkout({ request, refresh, lastWeight, watch, review } = {}) {
  const original = R.sprun;
  let box, act, withoutCamera = false, leave, finishHTML, islandClock, minimizeButton;
  let progressStrip, progressPosition, progressResize;
  let manualReport;
  const analysisPolls = new WeakMap();
  function publishRest(next) {
    if (islandClock?.seconds === next?.seconds && islandClock?.paused === next?.paused
      && islandClock?.exercise === next?.exercise) return;
    islandClock = next;
    window.dispatchEvent(new CustomEvent('flow:glow-rest', { detail: next }));
  }
  const previousDay = spDay;
  const onFinishClose = () => { finishHTML = syOnClose = null; void act?.('panel-close'); };
  function clearFinish() {
    finishHTML = null;
    if (syOnClose !== onFinishClose) return;
    syOnClose = null;
    closeSy();
  }
  function mount(dialog, dispatch) {
    withoutCamera = false;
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
  const dose = (exercise) => exercise.mode === 'timed' ? spFmt(exercise.work_seconds) + ' с'
    : exercise.reps != null ? exercise.reps + ' повт.' : exercise.target || 'По самочувствию';
  const loadUnit = basis => ({ per_dumbbell: 'кг на гантель', additional: 'кг дополнительно', machine: 'кг на тренажёре' })[basis] || 'кг';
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
    return { index, amount: ((timed ? row?.actual_seconds : row?.actual_reps)
        ?? (timed && index === prior?.set_index ? measuredSeconds : null)
        ?? (timed ? exercise.work_seconds : parseInt(exercise.reps, 10))) || 1,
      weight: row?.status === 'confirmed' ? row.actual_kg : (row?.planned?.kg ?? exercise.load?.kg ?? null),
      keep: !!row && row.status !== 'skipped' };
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
      if (!card.querySelector('[data-spstep=lkg]') && !exercise.bodyweight && (exercise.mode !== 'timed' || exercise.load || /^(bb|db)_/.test(exercise.exercise_id || '') || values.some(v => v.weight != null))) {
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
  function workout({ model, sessionId, drafts, workout, technique, inline, camera }) {
    const raw = workout.blocks.flatMap(block => block.exercises);
    const exercises = raw.map(prototypeExercise);
    const rows = model.projection.sets;
    const previous = model.prior;
    const rest = model.phase === 'rest';
    const index = raw.findIndex(row => row.plan_exercise_id === (rest ? previous.plan_exercise_id : model.current.plan_exercise_id));
    const exercise = raw[index];
    const last = rows.filter(row => row.plan_exercise_id === exercise.plan_exercise_id && row.status === 'confirmed');
    const log = [];
    if (rest) {
      for (const row of last) log[row.set_index - 1] = { r: row.actual_reps ?? row.actual_seconds ?? '—', kg: row.actual_kg ?? '—' };
      log[previous.set_index - 1] ??= { r: '—', kg: '—' };
    }
    const timed = exercise.mode === 'timed';
    const groupEnd = rest && (!model.next || model.next.plan_exercise_id !== exercise.plan_exercise_id);
    restEntry = groupEnd ? { exercise, sessionId, drafts, prior: previous,
      measuredSeconds: timed && model.replay.rest?.workMs != null ? Math.max(1, Math.floor(model.replay.rest.workMs / 1000)) : null,
      rows: rows.filter(row => row.plan_exercise_id === exercise.plan_exercise_id).sort((a,b) => a.set_index - b.set_index) } : null;
    const following = raw.slice(index + 1).find(item => rows.filter(row => row.plan_exercise_id === item.plan_exercise_id).length < item.sets);
    nextEntry = following ? { exercise: following, technique } : null;
    const cameraOn = !!camera && !withoutCamera;
    if (!exercises[index].cam && cameraOn) exercises[index].cam = 'manual';
    const phase = rest ? 'rest' : model.phase === 'preparing' ? 'intro' : 'set';
    Object.assign(SPR, { i: index, phase, on: 1, perm: false, big: false, kg: {}, rp: {}, rir: previous?.rir ?? -1,
      done: raw.map(item => rows.filter(row => row.plan_exercise_id === item.plan_exercise_id && row.status === 'confirmed').length),
      last: rest ? index : null, log: { [index]: log } });
    const cameraSetting = SPD.cam;
    const timer = { ...TM };
    SPD.cam = cameraOn;
    if (rest) TM.left = Math.max(0, Math.ceil(model.remainingMs / 1000));
    spDay = () => exercises;
    const view = document.createElement('template');
    try { view.innerHTML = original(); }
    finally { SPD.cam = cameraSetting; Object.assign(TM, timer); spDay = previousDay; }
    const root = view.content;
    const progress = setProgress(raw, model);
    for (const bar of root.querySelectorAll('.sprtop')) {
      bar.classList.add('sprtop-sets');
      bar.dataset.exercise = JSON.stringify([sessionId, index]);
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Подходы по упражнениям');
      bar.innerHTML = progress;
    }
    if (camera === 'preview') {
      const permission = root.querySelector('.spperm');
      if (permission) {
        permission.querySelector('b').textContent = 'Предпросмотр камеры';
        permission.querySelector('small').textContent = 'Проверь положение в кадре. Результат вводится вручную';
      }
    }
    const bind = (selector, action) => root.querySelectorAll(selector).forEach(node => { node.dataset.sr = action; });
    bind('#spGo', 'start'); bind('#spDone', 'done'); bind('[data-spintro]', 'tech');
    bind('[data-spl="back"]', 'minimize'); bind('[data-spl="x"]', 'close-menu');
    bind('[data-spcam="perm"]', 'camera-coach');
    root.querySelectorAll('[data-spcam="off"]').forEach(node => { node.dataset.prototypeCameraOff = ''; });
    const inlineHost = root.querySelector('.spcam');
    if (inlineHost && inline) {
      inlineHost.innerHTML = inline;
      inlineHost.dataset.srSwipe = '';
    }
    const basis = exercise.load?.basis || exercise.weight_basis;
    const unit = loadUnit(basis);
    const planned = exercises[index].kg;
    const bodyweight = exercise.bodyweight === true;
    const reference = planned == null && !bodyweight ? lastWeight?.(exercise) : null;
    const loadLabel = planned != null ? spFmt(planned) + ' ' + unit : bodyweight ? 'Свой вес'
      : reference ? 'Прошлый вес: ' + spFmt(reference.kg) + (reference.basis === 'per_dumbbell' ? ' кг на гантель' : ' кг') : 'Вес не задан';
    const chip = root.querySelector('.spich > span:nth-child(2)');
    if (chip) chip.textContent = loadLabel;
    const metric = root.querySelector('.sprh .ezt em');
    if (metric) metric.textContent = dose(exercise) + ' · ' + loadLabel;
    const ordinal = root.querySelector('.sprh .ezt > small');
    if (ordinal) ordinal.textContent = 'Упражнение ' + (index + 1) + ' из ' + raw.length;
    root.querySelector('.spsets')?.remove();
    for (const controls of root.querySelectorAll('.spctl')) if (!controls.closest('.splog')) controls.remove();
    const startDose = root.querySelector('.spich > span:first-child');
    if (startDose) startDose.textContent = dose(exercise);
    const manual = root.querySelector('.spman > b');
    if (manual && !timed) manual.textContent = exercise.reps ?? exercise.target ?? '—';
    const currentMedia = spGid(exercises[index]);
    const cameraHeader = phase === 'set' && !manual ? root.querySelector('.sprh') : null;
    if (currentMedia && (manual || cameraHeader)) {
      const preview = document.createElement('button');
      preview.type = 'button';
      preview.className = 'run-current-media';
      preview.dataset.sr = 'tech';
      preview.setAttribute('aria-label', 'Техника упражнения');
      preview.innerHTML = spMedia(currentMedia);
      if (manual) {
        manual.parentElement.classList.add('spman-media');
        manual.previousElementSibling.replaceWith(preview);
        manual.classList.add('glass');
        manual.nextElementSibling.hidden = true;
        if (!timed) {
          const unit = document.createElement('small');
          unit.textContent = 'повт.';
          manual.append(unit);
        }
      } else cameraHeader.prepend(preview);
    }
    root.querySelector('.spnext,.spnx')?.remove();
    if (nextEntry) {
      const host = root.querySelector('.spside') || root.querySelector('.sprun');
      const nextMedia = spGid(exercises[raw.indexOf(following)]);
      const thumbnail = nextMedia ? '<span class="run-preview-media">' + spMedia(nextMedia) + '</span>' : '';
      host.insertAdjacentHTML('beforeend', '<button type="button" class="glass run-preview" data-run-preview>' + thumbnail + '<span><small>Далее</small><b>'
        + label(following.name) + '</b></span>' + ic.chev + '</button>');
    }
    if (!groupEnd) root.querySelector('.splog')?.remove();
    const steps = root.querySelector('.spit');
    if (steps) {
      const instructions = technique(exercise).replace(/^<ol>|<\/ol>$/g, '');
      if (instructions.startsWith('<li>')) steps.innerHTML = instructions;
      const restChip = root.querySelector('.spich span:last-child');
      if (restChip) restChip.textContent = `отдых ${exercise.rest_seconds || 0} с`;
    }
    const seconds = Math.max(0, Math.ceil(model.remainingMs / 1000));
    if (model.phase === 'preparing') {
      root.querySelector('.spich').insertAdjacentHTML('beforeend',
        `<span class="spready"${seconds ? '' : ' hidden'}>Подготовка <b data-sport-clock>${seconds}</b> с</span>`);
    } else if (model.timedWork) {
      const counter = root.querySelector('.spman > b');
      const number = `<span data-sport-clock>${seconds}</span><small class="prototype-clock-unit">с</small>`;
      if (counter) {
        counter.innerHTML = number;
        counter.nextElementSibling.textContent = 'Удержание';
      } else inlineHost?.insertAdjacentHTML('beforebegin',
        `<div class="glass spwork-clock"><span>Удержание</span><b>${number}</b></div>`);
      root.querySelector('#spDone').disabled = model.elapsedMs < 1000;
    }
    const visual = root.querySelector('.sprun:not(.land)');
    const interval = rest ? model.replay.rest : model.replay.open;
    if (visual && interval && (rest || visual.querySelector('.spman-media'))) {
      // Keep the same timer or animated image mounted during updates within a single interval.
      visual.dataset.runFrame = JSON.stringify([sessionId, phase, exercise.plan_exercise_id,
        interval.key.set_index, interval.started, groupEnd, model.next?.plan_exercise_id, model.next?.set_index, following?.plan_exercise_id]);
    }
    const previousGuess = root.querySelector('.spprev');
    previousGuess?.remove();
    root.querySelectorAll('[data-spiswap],[data-spgif]').forEach(button => { button.disabled = true; });
    if (rest) {
      if (model.next?.exercise.mode === 'timed' && model.next.set_index === 1 && model.next.plan_exercise_id !== previous.plan_exercise_id) {
        const clock = root.querySelector('#timerW');
        clock.dataset.sportNext = raw.find(item => item.plan_exercise_id === model.next.plan_exercise_id)?.name || '';
      }
      bind('[data-sprt="skip"]', 'advance'); bind('[data-sprt="pause"]', 'pause');
      root.querySelector('.sprest').dataset.srSwipe = '';
      root.querySelector('#tGo').innerHTML = model.paused ? spI.play : spI.pause;
      root.querySelector('#tGo').ariaLabel = model.paused ? 'Продолжить отсчёт' : 'Пауза';
      for (const button of root.querySelectorAll('[data-sprt="15"],[data-sprt="-15"]')) {
        button.dataset.sr = 'adjust'; button.dataset.value = button.dataset.sprt;
      }
      root.querySelector('.sprir')?.remove();
    }
    root.querySelector('canvas#spGif')?.parentElement.querySelector('small')?.remove();
    root.querySelector('canvas#spGif')?.remove();
    return view.innerHTML;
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
      const seconds = String(Math.max(0, Math.ceil(model.remainingMs / 1000)));
      const counter = dialog?.querySelector('[data-sport-clock]');
      if (counter) {
        if (counter.textContent !== seconds) counter.textContent = seconds;
        if (model.phase === 'preparing') counter.parentElement.hidden = seconds === '0';
        if (model.timedWork) {
          const done = dialog.querySelector('#spDone');
          const tooEarly = model.elapsedMs < 1000;
          if (done.disabled !== tooEarly) done.disabled = tooEarly;
        }
      }
      const clock = dialog?.querySelector('#timerW');
      publishRest(model.phase === 'rest' && clock ? { seconds: Number(seconds), paused: model.paused,
        exercise: model.current?.exercise?.name || '', toggle: () => dialog.querySelector('#tGo[data-sr]')?.click() } : null);
      if (!clock) return;
      const caption = clock.querySelector('.lbl');
      const title = clock.dataset.sportNext && Number(seconds) <= 5 ? `Подготовка · ${clock.dataset.sportNext}` : 'Отдых';
      if (caption.textContent !== title) caption.textContent = title;
      const number = clock.querySelector('#sec');
      if (number.textContent !== seconds) number.textContent = seconds;
      const fill = model.limit ? Math.max(0, Math.min(1, model.remainingMs / model.limit)).toFixed(3) : '0';
      if (clock.style.getPropertyValue('--lvl') !== fill) clock.style.setProperty('--lvl', fill);
    },
    paintDraft(dialog, _draft, idea, model) {
      const exercise = model.current.exercise;
      const caption = dialog.querySelector('.sprh .ezt em');
      if (model.phase === 'work' && idea.weight != null && !exercise.bodyweight && caption) {
        const value = dose(exercise) + ' · ' + spFmt(idea.weight) + ' ' + loadUnit(exercise.load?.basis);
        if (caption.textContent !== value) caption.textContent = value;
      }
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
      const start = dialog.querySelector('#spGo');
      if (start) start.onclick = () => { sfx('ok'); buzz(10); blurPulse(8, 400); };
      for (const button of dialog.querySelectorAll('[data-prototype-camera-off]')) button.onclick = () => {
        withoutCamera = true;
        dialog.dispatchEvent(new Event('prototype-sport-refresh'));
      };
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
