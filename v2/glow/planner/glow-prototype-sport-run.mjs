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

export function prototypeWorkout({ request, refresh, lastWeight } = {}) {
  const original = R.sprun;
  let box, act, withoutCamera = false, leave, finishHTML, islandClock;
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
    leave = new MutationObserver(() => {
      if (box && curId() !== 'sprun') void act('minimize');
    });
    leave.observe(screen, { attributes: true, attributeFilter: ['class'] });
  }
  function unmount() {
    leave?.disconnect();
    clearFinish();
    if (ownsExerciseSheet()) closeSy();
    restEntry = nextEntry = null;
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
  function showResults(event) {
    const entry = restEntry;
    if (!entry) return;
    sheetTrigger = event.currentTarget;
    const timed = entry.exercise.mode === 'timed';
    const buttons = entry.rows.map(row => {
      const amount = timed ? row.actual_seconds : row.actual_reps;
      const actual = [amount == null ? '' : spFmt(amount) + (timed ? ' с' : ' повт.'), row.actual_kg == null ? '' : spFmt(row.actual_kg) + ' кг'].filter(Boolean).join(' · ');
      const skipped = row.status === 'skipped';
      return '<button type="button" data-run-set="' + row.set_index + '"' + (skipped ? ' disabled' : '') + '><b>Подход ' + row.set_index + '</b><span>'
        + (skipped ? 'Пропущен' : row.status === 'confirmed' ? label(actual) : 'Внести результат') + '</span></button>';
    });
    openSy('<div class="syh">Результаты подходов<small>' + label(entry.exercise.name) + '</small></div>'
      + '<div class="run-result-list">' + buttons.join('') + '</div>', sheet => {
        sheet.querySelectorAll('[data-run-set]').forEach(button => { button.onclick = () => editResult(entry, Number(button.dataset.runSet)); });
      });
    syOnClose = closeExerciseSheet;
  }
  function editResult(entry, index) {
    const row = entry.rows.find(item => item.set_index === index);
    if (!row || !row.work_ended_at || row.status === 'skipped') return;
    const { exercise, sessionId, drafts } = entry, timed = exercise.mode === 'timed';
    const draft = drafts[JSON.stringify([row.plan_exercise_id, index])] || {};
    const amount = timed ? draft.seconds ?? row.actual_seconds ?? (row === entry.prior ? entry.measuredSeconds : null) ?? row.planned?.seconds
      : draft.reps ?? row.actual_reps ?? row.planned?.reps_min;
    const weight = draft.weight ?? row.actual_kg ?? row.planned?.kg;
    const unit = loadUnit(row.actual_weight_basis ?? row.planned?.basis);
    const weighted = !exercise.bodyweight && (!timed || exercise.load != null || row.actual_kg != null || exercise.exercise_id?.startsWith('db_') || exercise.exercise_id?.startsWith('bb_'));
    const plan = dose(exercise) + (exercise.load ? ' · ' + spFmt(exercise.load.kg) + ' ' + loadUnit(exercise.load.basis) : '');
    openSy('<div class="syh">Подход ' + index + '<small>' + label(exercise.name) + '</small></div>'
      + '<form class="run-set-form"><div class="glass run-result-fields"><small>По плану · ' + label(plan) + '</small>'
      + '<label>' + (timed ? 'Время, с' : 'Повторения') + '<input name="amount" type="number" inputmode="numeric" min="1" max="' + (timed ? 86400 : 1000) + '" step="1" required value="' + label(amount ?? '') + '"></label>'
      + (weighted ? '<label>Вес, ' + label(unit) + '<input name="weight" type="number" inputmode="decimal" min="0" max="2000" step="any" value="' + label(weight ?? '') + '"></label>' : '')
      + '</div><p role="alert" hidden></p><button type="submit" class="btn main sygo">Сохранить подход</button></form>',
      sheet => {
        const form = sheet.querySelector('form'), button = form.querySelector('[type=submit]');
        form.onsubmit = async event => {
          event.preventDefault();
          if (button.disabled || !form.reportValidity()) return;
          const kgInput = form.elements.weight;
          button.disabled = true;
          try {
            await act('correct-exercise-set', { sessionId, row, amount: form.elements.amount.valueAsNumber,
              weight: kgInput?.value ? kgInput.valueAsNumber : null });
            if (form.isConnected && ownsExerciseSheet()) closeSy();
          } catch (error) {
            const note = form.querySelector('[role=alert]');
            note.textContent = error.message === 'stale_active_result' ? 'Результат изменился. Откройте подход заново.' : 'Не удалось сохранить подход. Проверьте значения и повторите.';
            note.hidden = false; button.disabled = false;
          }
        };
      });
    syOnClose = closeExerciseSheet;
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
    root.querySelectorAll('.spctl').forEach(node => node.remove());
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
      if (manual) manual.previousElementSibling.replaceWith(preview);
      else cameraHeader.prepend(preview);
    }
    root.querySelector('.spnext,.spnx')?.remove();
    if (nextEntry) {
      const host = root.querySelector('.spside') || root.querySelector('.sprun');
      const nextMedia = spGid(exercises[raw.indexOf(following)]);
      const thumbnail = nextMedia ? '<span class="run-preview-media">' + spMedia(nextMedia) + '</span>' : '';
      host.insertAdjacentHTML('beforeend', '<button type="button" class="glass run-preview" data-run-preview>' + thumbnail + '<span><small>Далее</small><b>'
        + label(following.name) + '</b></span>' + ic.chev + '</button>');
    }
    root.querySelector('.splog')?.remove();
    if (groupEnd) {
      const header = root.querySelector('.sprh') || root.querySelector('.splh2');
      const pencil = '<button type="button" class="ib run-edit-results" data-run-edit-results aria-label="Изменить результаты подходов" aria-haspopup="dialog">'
        + eic().pen + '</button>';
      if (header?.classList.contains('splh2')) header.lastElementChild.insertAdjacentHTML('beforebegin', pencil);
      else header?.insertAdjacentHTML('beforeend', pencil);
    }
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
  function summary({ completed, saved, title, workout, seconds, sets, edit, difficultyBlock, recover, actions, sessionId, difficulty }) {
    SPR.phase = completed ? 'done' : 'rest';
    const exercises = workout.blocks.flatMap(block => block.exercises);
    const count = sets.filter(set => set.status === 'confirmed').length;
    const total = exercises.reduce((sum, exercise) => sum + exercise.sets, 0);
    const duration = seconds < 60 ? `${seconds} с` : `${Math.floor(seconds / 60)} мин`;
    const view = document.createElement('template');
    view.innerHTML = `<div class="sprun fin">${spDoneHTML(exercises.map(prototypeExercise))}</div>`;
    const root = view.content.firstElementChild;
    for (const demo of root.querySelectorAll('.spwin,.span,.sptip')) demo.remove();
    const header = root.querySelector('.ezh1');
    header.firstElementChild.outerHTML = ezRing(total ? count / total : 0, '#5dff9e', completed ? ic.check : spI.clock);
    header.querySelector('.ezt > small').textContent = title;
    header.querySelector('.ezt > b').textContent = workout.title;
    header.querySelector('.ezt > em').textContent = `${count} из ${total} подходов`;
    const stats = root.querySelector('.ezsteps');
    const weighted = sets.filter(set => set.status === 'confirmed' && set.actual_kg != null && set.actual_reps != null);
    const volume = weighted.reduce((sum, set) => sum + set.actual_kg * set.actual_reps * (set.actual_weight_basis === 'per_dumbbell' ? (set.actual_units || 1) : 1), 0);
    stats.innerHTML = [[spI.clock, duration, 'время'], [spI.trophy, `${count}/${total}`, 'подходы'],
      [spI.heart, '—', 'пульс'], [spI.bolt || spI.today, weighted.length ? `${spFmt(Math.round(volume * 10) / 10)} кг` : '—', 'объём']]
      .map(([icon, value, name]) => `<span>${icon}<b>${value}</b><small>${name}</small></span>`).join('');
    const results = exercises.map((exercise, index) => {
      const planned = prototypeExercise(exercise, index);
      const slots = Array.from({ length: planned.s }, (_, i) => {
        const set = sets.find(row => row.plan_exercise_id === exercise.plan_exercise_id && row.set_index === i + 1);
        const value = set?.status === 'confirmed' ? resultText(set.actual_kg, set.actual_reps ?? set.actual_seconds, !!planned.hold) : '—';
        return `<span class="${set?.status === 'confirmed' ? 'ok' : 'nx'}" aria-label="Подход ${i + 1}: ${label(value)}">${label(value)}</span>`;
      });
      return `<div class="glass splog"><div class="splh"><span class="ezt"><small>План · ${spScheme(planned)}</small><b>${planned.n}</b></span></div><div class="splc">${slots.join('')}</div></div>`;
    }).join('');
    const detail = document.createElement('template');
    const review = `${results}${edit}${difficultyBlock ? `<details class="glass prototype-summary-difficulty"><summary>Сложность тренировки</summary>${difficultyBlock}</details>` : ''}${recover}`;
    if (completed) {
      const core = window.SportCore;
      const rir = sets.map(row => row.rir).filter(Number.isInteger);
      const tip = core.pickCoachTip(core.sessionTrigger({ difficulty, minRir: rir.length ? Math.min(...rir) : null }), core.todayKey());
      const tipHTML = tip ? spTipHTML({ tp: tip.topic, t: label(tip.title), x: label(tip.text), src: tip.cites.map(source => label(source.cite)) }, 'summary', false) : '';
      detail.innerHTML = `${saved ? `<div class="glass span run" data-sport-analysis="${label(sessionId)}"><span class="sptiph"><span class="spcav sm">${spI.spark}</span><small>Разбор тренировки</small></span><p>Загружаем разбор…</p></div>` : ''}${tipHTML}
        <div class="prototype-summary-actions">${actions}</div>`;
    } else detail.innerHTML = `${review}<div class="ezbtns prototype-summary-actions">${actions}</div>`;
    for (const button of detail.content.querySelectorAll('.ghost-button')) button.className = 'btn glass sygo';
    root.querySelector('#spFin').replaceWith(detail.content);
    return view.innerHTML;
  }
  async function showAnalysis(node, left = 8) {
    try {
      const { job } = await request('analysis_status', { session_id: node.dataset.sportAnalysis });
      if (!node.isConnected) return;
      const pending = job && ['queued', 'running'].includes(job.status);
      const heading = { proposed: 'Тренер предлагает на следующую', published: 'План обновлён',
        queued: 'Тренер разбирает тренировку', running: 'Тренер разбирает тренировку' }[job?.status] || 'Разбор тренировки';
      const changes = (job?.changes || []).slice(0, 5);
      const names = { load: 'вес', reps: 'повторы', seconds: 'время', sets: 'подходы', rest: 'отдых' };
      const value = input => typeof input === 'object' && input !== null ? input.kg ?? '—' : input ?? '—';
      node.classList.toggle('run', !!pending);
      node.innerHTML = `<span class="sptiph"><span class="spcav sm">${spI.spark}</span><small>${heading}</small></span>
        ${pending ? '<div class="spanbar"><i></i></div><p>Экран можно закрыть</p>' : `<b>${label(job?.summary || 'Предложений пока нет')}</b>`}
        ${changes.length ? `<div class="spdiff">${changes.map(row => `<div><span>${label(row.exercise_name || row.name || 'Упражнение')}<small>${label(names[row.field] || row.field)}</small></span><b>${label(value(row.before))} → ${label(value(row.after))}</b></div>`).join('')}</div>` : ''}
        ${job?.status === 'proposed' ? '<div class="spanb"><button class="btn sm main" data-sport-analysis-apply>Применить</button><button class="btn sm glass" data-sport-analysis-why>Почему</button></div>' : ''}`;
      if (pending && left > 0) setTimeout(() => { if (node.isConnected) void showAnalysis(node, left - 1); }, 2500);
      node.querySelector('[data-sport-analysis-why]')?.addEventListener('click', () =>
        openSy(`<div class="syh">Почему так</div><div class="glass spwhy">${(job.changes || []).map(row => `<p>${label(row.reason || row.exercise_name || '')}</p>`).join('') || `<p>${label(job.summary)}</p>`}</div>`));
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
        node.classList.remove('run');
        node.innerHTML = `<span class="sptiph"><span class="spcav sm">${spI.spark}</span><small>Разбор тренировки</small></span><p>Разбор недоступен</p>`;
      }
    }
  }
  function resultText(kg, amount, timed) {
    const value = amount == null ? '—' : spFmt(amount) + (timed ? ' с' : '');
    return kg == null ? value : `${spFmt(kg)} × ${value}`;
  }
  function finishMarkup({ total, confirmed, openStatus, phase, abandon }) {
    if (abandon) return `<template data-sr-panel data-prototype-finish><div class="syh">Отменить тренировку?<small>Тренировка не попадёт в историю</small></div>
      <div class="glass list"><button class="rw" data-sport-finish="confirm-abandon"><span class="ic" style="--tc:#ff6b4a">${spI.x}</span><span><b>Отменить тренировку</b></span></button></div>
      <button class="btn glass sygo" data-sport-finish="panel-close">Оставить тренировку</button></template>`;
    const view = document.createElement('template');
    view.innerHTML = spFinishHTML(confirmed, total);
    const root = view.content;
    root.querySelector('.list').insertAdjacentHTML('afterbegin',
      '<button type="button" class="rw" data-sport-finish="minimize"><span class="ic">' + spI.shrink + '</span><span><b>Свернуть тренировку</b></span></button>');
    const save = root.querySelector('[data-spq="save"]');
    save.dataset.sportFinish = 'review';
    root.querySelector('[data-spq="drop"]').dataset.sportFinish = 'ask-abandon';
    root.querySelector('[data-spq="back"]').dataset.sportFinish = 'panel-close';
    if (openStatus === 'blocked' || openStatus === 'empty') {
      save.dataset.sportFinish = openStatus === 'blocked' ? 'go-to-set' : 'skip-set';
      save.querySelector('b').textContent = openStatus === 'blocked' ? 'Вернуться к подходу' : 'Закрыть пустой подход';
      save.querySelector('small').textContent = openStatus === 'blocked' ? 'Сначала завершите текущий подход' : 'Этот подход останется без результата';
    } else if (phase === 'preparing') save.disabled = true;
    return `<template data-sr-panel data-prototype-finish>${view.innerHTML}</template>`;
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
  return { mount, unmount, workout, summary, compact, workDraft: true,
    figure(exercise) {
      const item = prototypeExercise(exercise, 0);
      const key = spGid(item);
      return key ? spMedia(key, 'Техника: ' + item.n) : '';
    },
    cancelled: pending => toast(pending ? 'Отмена тренировки в очереди' : 'Тренировка отменена'),
    finishMarkup,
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
    rendered(dialog) {
      const finish = dialog.querySelector('template[data-prototype-finish]');
      if (!finish) clearFinish();
      else if (finishHTML !== finish.innerHTML || syOnClose !== onFinishClose) {
        finishHTML = finish.innerHTML;
        openSy(finishHTML, sheet => {
          for (const button of sheet.querySelectorAll('[data-sport-finish]')) button.onclick = () => act?.(button.dataset.sportFinish);
        });
        syOnClose = onFinishClose;
      }
      const preview = dialog.querySelector('[data-run-preview]');
      if (preview) preview.onclick = showNext;
      const results = dialog.querySelector('[data-run-edit-results]');
      if (results) results.onclick = showResults;
      const start = dialog.querySelector('#spGo');
      if (start) start.onclick = () => { sfx('ok'); buzz(10); blurPulse(8, 400); };
      for (const button of dialog.querySelectorAll('[data-prototype-camera-off]')) button.onclick = () => {
        withoutCamera = true;
        dialog.dispatchEvent(new Event('prototype-sport-refresh'));
      };
      const screen = dialog.querySelector('.sr-screen');
      if (screen) stagger(screen);
      const analysis = dialog.querySelector('[data-sport-analysis]');
      if (analysis) void showAnalysis(analysis);
      const tip = dialog.querySelector('.fin .sptip');
      if (tip) {
        tip.querySelector('[data-sptipx]')?.addEventListener('click', () => tip.remove());
        tip.querySelector('[data-sptsrc]')?.addEventListener('click', event => {
          const button = event.currentTarget, open = button.classList.toggle('open');
          button.setAttribute('aria-expanded', String(open)); button.nextElementSibling.classList.toggle('open', open);
        });
      }
      const close = $('#hAct');
      if (curId() === 'sprun' && close) close.hidden = SPR.phase === 'done';
    },
  };
}
