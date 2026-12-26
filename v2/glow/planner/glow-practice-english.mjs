import { getEnglishHost } from './runtime-session.js';
import { safeURL } from './glow-library-store.mjs';
import { moreList, moreRow } from './glow-more-ui.mjs';
import { createPracticeVoice, voiceAvailable } from './glow-practice-voice.mjs';
import { handoffLocks } from './glow-writer-locks.mjs';
import { createPracticeSongs } from './glow-practice-songs.mjs';
import { tokens, timedWords, spokenWordAt } from './practice/song-word-timing.mjs';
import { connectEnglishPhotos } from './glow-english-photos.mjs';
import { delegatePractice, label, moreEmpty, numberOrDash, practiceButton, practiceMessage, practiceTabs, progress,
  slug, unslug } from './glow-practice-ui.mjs';

const tabsByRoute = { enrun: 'today', endeck: 'words', enphoto: 'words', encourse: 'course', enphr: 'words', enprog: 'progress',
  enlist: 'words', enchat: 'chat', enread: 'read', ensong: 'read' };
const routeTitles = { enrun: 'Занятие', endeck: 'Слова', encourse: 'Курс', enphr: 'Фразы', enprog: 'Прогресс',
  enlist: 'Словарь', enchat: 'Эмма', enread: 'Медиатека', ensong: 'Песня', enphoto: 'Фото → слово' };
const exerciseModes = [['cards','Карточки','copy'], ['build','Собери фразу','grip'], ['gap','Пропуск','pen'],
  ['dictation','Диктант','play'], ['translate','Перевод','msg']];
const songExerciseModes = [
  ['lyrics', 'Пропуски в песнях', 'music'],
  ['quiz', 'Перевод строк песни', 'msg'],
];
const practiceKinds = [
  ['mission','Ситуации','Диалоги и ролевые задачи','flag','#5dff9e'],
  ['sounds','Звуки','Слушать и различать','ear','#6cb6ff'],
  ['story','Истории','Читать и пересказывать','book','#ffb547'],
  ['radio','Аудирование','Понимать на слух','radio','#ff8a5c'],
];
const situations = [
  { unitKey:'cafe', title:'В кафе', label:'Заказать кофе', opener:'Hi! What can I get for you?' },
  { unitKey:'apartment', title:'Квартира', label:'Снять квартиру', opener:'Welcome! What are you looking for in an apartment?' },
  { unitKey:'support', title:'Поддержка', label:'Позвонить в поддержку', opener:'Hello, support here. How can I help?' },
  { unitKey:'interview', title:'Собеседование', label:'Собеседование', opener:'Welcome! Tell me a little about yourself.' },
];
const bookLevels = new Set(['A1', 'A2', 'B1', 'B2']);
const songId = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const directVideo = value => /\.(?:mp4|webm|m4v|mov)(?:[?#]|$)/i.test(value || '');
const directAudio = value => /\.(?:mp3|m4a|aac|ogg|opus|wav|flac)(?:[?#]|$)/i.test(value || '');
let runtime;
function loadEnglishRuntime() {
  runtime ||= Promise.all([
    import('./practice/flow-ui/english-workspace.js'),
    import('./practice/english-practice-core.js').then(() => import('./practice/english-media-practice-core.js'))
      .then(() => import('./practice/english-lyrics-practice-core.js')),
    import('./practice/english-domain.mjs'), import('./practice/english-host-adapter.js'),
    import('./practice/english-audio.js'), import('./practice/english-persistence.js'),
  ]).then(([, , domain, adapter, audio, persistence]) => ({ ...domain, ...adapter, ...audio, ...persistence }))
    .catch(error => { runtime = null; throw error; });
  return runtime;
}

export function connectGlowEnglish(env) {
  let host, owner, stop, audio, model, opening, error, work, song, selectedSong, songs = null, songError = '';
  let tab = 'today', wordQuery = '', wordFilter = 'all', wordTimer, touchWords, queryGeneration = 0, requested = new Set();
  let spoken, startChatVoice = false;
  let voiceField, player, playerScope, songObjectURL, songOwner, exercisePlayer, songMessage = '';
  let songView, songExerciseOwner;
  let lyricAdvanceTimer = 0, advancedLyric = '';
  let startedLyric = '', finishedLyric = '';
  let dismissSongWord;
  let songQuery = '', songOpen = 0;
  const voice = createPracticeVoice((kind, state, message) => {
    if (work?.isConnected) work.voiceInput = { kind, state, message };
    if (state === 'idle') voiceField = null;
  });
  const music = createPracticeSongs({ host: () => host, active: () => env.selected('english') && tab === 'media',
    onOpen(item) { songs = null; songError = ''; showSong(item); } });
  let theoryRoute = null;
  function workspaceModel(model, route) {
    const ownsTask = route === 'enrun' || route === 'endeck' && model.taskKind === 'deck';
    return { ...model, task: ownsTask ? model.task : null, taskKind: ownsTask ? model.taskKind : null,
      nativeView: route === theoryRoute ? model.nativeView : null };
  }
  const data = () => model?.data || {};
  const photos = connectEnglishPhotos({
    current: scope => host?.captureOwner()?.scope === scope,
    command: (name, args) => owner.command(name, args),
    changed() {
      if (work?.isConnected) work.wordPhoto = photos.deckImage;
      if (touchWords?.isConnected) {
        paintWords(touchWords);
        const hint = $('#egBody [data-photo-empty]');
        if (hint) hint.hidden = !photos.empty();
      }
    },
    canSpeak: () => !!model?.capabilities.speech,
  });
  const unit = () => data().today?.unit;
  const words = () => data().words || data().today?.words;
  const speak = ({ text, signal, isCurrent = () => true }) => {
    if (!window.speechSynthesis || typeof text !== 'string' || !text.trim() || signal?.aborted || !isCurrent()) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    const voice = speechSynthesis.getVoices().find(item => item.localService && item.lang.startsWith('en'));
    if (voice) utterance.voice = voice;
    speakStop();
    return new Promise(resolve => {
      function finish() {
        signal?.removeEventListener('abort', cancel);
        if (spoken === cancel) spoken = null;
        resolve();
      }
      function cancel() {
        speechSynthesis.cancel();
        finish();
      }
      spoken = cancel;
      signal?.addEventListener('abort', cancel, { once: true });
      utterance.onend = utterance.onerror = finish;
      speechSynthesis.speak(utterance);
    });
  };
  function speakStop() { spoken?.(); }
  function adopt(next) {
    const previous = model;
    model = next;
    photos.setOwner(next.owner);
    if (!next.owner) {
      music.stop(true); stopSong(); voice.cancel();
      songs = null; songError = ''; requested.clear();
    }
    if (song && curId() === 'ensong' && (previous?.owner !== next.owner ||
      previous?.status !== next.status || previous?.suspended !== next.suspended)) {
      if (next.owner && next.owner !== songOwner) pop();
      else paint('ensong');
    }
    if (songExerciseOwner && curId() === 'enrun' && next.owner && next.owner !== songExerciseOwner) go('practice');
    if (work?.isConnected) work.model = workspaceModel(next, curId());
    scheduleLyricPlayback();
    scheduleLyricAdvance();
    if (voiceField && (!voiceField.isConnected || next.suspended)) voice.cancel();
    const invalidated = ['today','words','wordlist'].filter(resource => previous?.data[resource] && !next.data[resource]);
    for (const resource of invalidated) requested.delete(resource);
    if (env.selected('english') && (!previous || previous.status !== next.status ||
      JSON.stringify([previous.data.today, previous.data.words]) !== JSON.stringify([next.data.today, next.data.words]))) env.redraw('english');
    if (invalidated.length && env.selected('english') && next.status === 'ready' && !next.suspended) warm();
  }
  function refreshResource(resource, args = {}) {
    if (!owner || requested.has(resource)) return;
    requested.add(resource);
    void owner.command('load', { resource, args }).catch(() => { requested.delete(resource); })
      .finally(() => {
        if (tab === 'media' && resource === 'books') env.redraw('english');
        if (resource === 'wordlist') paintWords(touchWords);
      });
  }
  function warm() {
    // Tabs can be selected before open() finishes. It warms the selected tab once ready.
    if (!host || !owner || !model?.owner || model.status !== 'ready' || model.suspended) return;
    refreshResource('today');
    if (tab === 'learn') {
      refreshResource('words');
      refreshResource('wordlist', { q: wordQuery, filter: wordFilter });
    } else if (tab === 'media') {
      refreshResource('books');
      if (songs === null && !songError) {
        const source = host, lease = source.captureOwner();
        if (!lease || !source.isCurrent(lease)) return;
        songError = 'Загрузка…';
        void music.list().then(value => { if (source === host && source.isCurrent(lease)) { songs = value.items; songError = value.warning; } })
          .catch(() => { if (source === host && source.isCurrent(lease)) songError = 'Песни недоступны'; })
          .finally(() => env.redraw('english'));
      }
    }
  }
  // Фоновая загрузка не забирает занятие у другого окна: право просим, только когда Английский открыт.
  const wanted = () => !document.hidden && env.active('english');
  const moved = () => !!owner && model?.status === 'blocked';
  async function open() {
    if (owner) {
      if (moved()) await owner.command('connect').catch(() => {});
      if (owner.getSnapshot().suspended) await owner.command('resume').catch(() => {});
      if (model?.status === 'ready') warm();
      return owner;
    }
    if (opening || error) return opening;
    opening = (async () => {
      try {
        const [tools, native] = await Promise.all([loadEnglishRuntime(), getEnglishHost()]);
        host = tools.bindEnglishHost(native);
        const cores = { authored: window.FlowEnglishPracticeCore, media: window.FlowEnglishMediaPracticeCore,
          lyrics: window.FlowEnglishLyricsPracticeCore };
        audio = tools.localAudioEffects(cores.authored, { explicitOnly: true });
        const domain = createEnglishDomainInstance(tools, cores);
        owner = domain;
        stop = domain.subscribe(adopt);
        await domain.ready;
        adopt(domain.getSnapshot());
        if (model.status !== 'ready') throw Error('Не удалось подтвердить учебную сессию');
        warm();
        return domain;
      } catch (failure) {
        stop?.();
        await owner?.dispose();
        owner = model = host = stop = null;
        error = failure.message === 'english_owner_not_ready' ? 'Открой Flow заново, чтобы продолжить занятия'
          : failure.message?.startsWith('english_') ? 'Не удалось подключить Английский' : failure.message || 'Английский недоступен';
      } finally { opening = null; env.redraw('english'); }
    })();
    return opening;
  }
  function createEnglishDomainInstance(tools, cores) {
    return tools.createEnglishDomain({ host, storage: localStorage, locks: handoffLocks({ ask: wanted }), cores,
      effects: { ...audio, ...tools.englishPersistence(host, localStorage), ...(window.speechSynthesis ? { speak } : {}),
        play(request) { return request.clip.media ? playSongExercise(request) : audio.play(request); },
        stop() { audio.stop(); exercisePlayer?.pause(); speakStop(); } } });
  }
  function lesson() {
    const today = data().today;
    if (!today) return practiceMessage(model?.error ? 'Не удалось загрузить урок' : 'Загружаем занятие…', !!model?.error);
    const u = today.unit || {}, plan = today.plan || {}, streak = today.streak;
    const assigned = today.rules?.assigned?.[0], studied = today.rules?.studied?.[0];
    const ruleAction = assigned && model.capabilities.lesson && model.capabilities.actions?.rules;
    const theoryAction = u.key && model.capabilities.lesson;
    const activeStep = plan.newWords > 0 ? 'words' : plan.phraseReviews > 0 ? 'retry' : 'learn';
    const lessonInfo = [u.number ? 'Урок ' + u.number : '', u.grammar || u.title].filter(Boolean).join(' · ');
    return `<div class="glass ezhero"><div class="ezh1">${ezRing(plan.doneToday ? 1 : 0, null, `<b>${numberOrDash(streak)}</b><small>дней</small>`)}
      <span class="ezt"><small>${label([u.level, Number.isFinite(plan.minutes) ? `≈ ${plan.minutes} мин` : ''].filter(Boolean).join(' · '))}</small>
      <b>${label(u.topic?.title || (plan.doneToday ? 'Занятие пройдено' : 'Занятие на сегодня'))}</b>
      <em>${label(lessonInfo)}</em></span></div>
      <div class="ezsteps">${[['words', plan.newWords, 'слов'], ['retry', plan.phraseReviews, 'фраз'], ['learn', u.number, 'урок'], ['mic', null, 'разговор']].map(([icon, value, title]) =>
        `<span class="${plan.doneToday ? 'ok' : icon === activeStep ? 'cur' : ''}">${eic()[icon]}${Number.isFinite(value) ? `<b>${value}</b>` : ''}<small>${title}</small></span>`).join('')}</div>
      ${model?.capabilities.lesson ? `<button class="btn main sygo" data-practice-action="lesson">${eic().play}${model.taskKind === 'lesson' && !model.confirmed ? 'Продолжить занятие' : plan.doneToday ? 'Ещё занятие' : 'Начать занятие'}</button>`
        : practiceButton('course', 'К курсу', eic().learn)}</div>
      <div class="ezrow"><button class="glass ezstat" data-practice-action="learn"><b>${numberOrDash(words()?.known)}</b><small>слов</small></button>
      <button class="glass ezstat" data-practice-action="course"><b>${numberOrDash(u.number)}<i>${u.total ? '/' + u.total : ''}</i></b><small>урок</small></button>
      <button class="glass ezstat" data-practice-action="progress">${eic().chart}<small>Прогресс</small></button></div>
      ${ruleAction ? `<button type="button" class="glass ezemma" data-practice-action="assigned-rule" data-rule="${Number(assigned.id)}">
        <span class="egav sm">Э<i></i></span><span class="ezt"><small>Задано Эммой</small><b>${label(assigned.title)}</b></span>
        <span class="btn sm main">Разобрать</span></button>` : ''}
      ${studied || theoryAction ? `<div class="ezchips">
        ${studied ? `<span class="chip ezok">${ic.check}${label(studied.title)}${Number.isFinite(studied.uses) && studied.need ? ` · ${studied.uses}/${studied.need}` : ''}</span>` : ''}
        ${theoryAction ? `<button type="button" class="chip" data-practice-action="theory">${eic().learn}Правило</button>` : ''}</div>` : ''}
      <div class="sylab">Разговор</div><div class="glass ezhero ezchat"><div class="ezh1"><span class="egav">Э<i></i></span>
      <span class="ezt"><b>Эмма</b><small>${label(u.topic?.title)}</small></span></div>
      <div class="ezbtns">${practiceButton('chat', 'Написать', eic().chat)}
      ${voiceAvailable() ? practiceButton('chat-voice', 'Голосом', eic().mic) : ''}</div></div>
      ${model.capabilities.conversation ? '<div class="sylab">Ситуации</div><div class="ezscroll">'
        + situations.map(({ label: title }, index) => '<button class="glass ezmt wide" data-practice-action="situation" data-index="'
          + index + '"><span class="ic">' + eic().flag + '</span><b>' + label(title) + '</b></button>').join('') + '</div>' : ''}`;
  }
  function wordRows() {
    return (data().wordlist?.items || []).map(item => {
      const hasPhoto = photos.has(item.id);
      return `<div class="ezwr en-photo-word"><b lang="en">${label(item.en)}</b><span>${label(item.ru)}</span>
        <button class="ezsay" data-practice-action="speak" data-english-word="${slug(item.en)}" aria-label="Послушать">${eic().say}</button>
        <button type="button" class="en-photo-trigger" data-practice-action="word-photo" data-word-id="${Number(item.id)}"
          ${hasPhoto ? 'data-has-photo' : ''} aria-label="${hasPhoto ? 'Изменить фото для' : 'Добавить фото для'} ${label(item.en)}">${fic().camera}</button></div>`;
    }).join('');
  }
  function paintWords(el) {
    if (env.selected('english') && el?.isConnected) el.innerHTML = wordRows() || moreEmpty(requested.has('wordlist') && !data().wordlist ? 'Поиск…' : 'Нет слов');
  }
  function learn() {
    const word = words(), level = unit(), fraction = progress(word?.known, word?.total);
    const courseFraction = progress((level?.number ?? 1) - 1, level?.total);
    const coursePosition = level?.number && level?.total ? `урок ${level.number} из ${level.total}` : '';
    const bands = Array.isArray(word?.bands) ? word.bands : [];
    const tile = (action, mode, title, icon) => `<button type="button" class="glass ezmt"
      data-practice-action="${action}" data-mode="${mode}"><span class="ic">${eic()[icon]}</span><b>${title}</b></button>`;
    const exercises = model.capabilities.lesson ? exerciseModes.map(args => tile('exercise', ...args)) : [];
    if (model.capabilities.lyricsPractice) exercises.splice(2, 0, ...songExerciseModes.map(args => tile('song-exercises', ...args)));
    return `<div class="glass ezhero ezvocab"><div class="ezh1">${ezRing(fraction, '#6cb6ff', `<b>${word?.total ? Math.round(fraction * 100) + '%' : '—'}</b>`)}
      <span class="ezt"><small>Словарь</small><b>${numberOrDash(word?.known)} <i>${word?.total ? 'из ' + numberOrDash(word.total) : ''}</i></b>
      <em>${Number.isFinite(word?.learning) ? 'Учу сейчас ' + word.learning : ''}</em></span>
      ${bands.length ? `<span class="ezbands" aria-hidden="true">${bands.map(band =>
        `<span style="--v:${progress(band.known, band.size || band.to - band.from + 1)}"><i></i><small>${Math.ceil(band.to / 1000)}к</small></span>`).join('')}</span>` : ''}</div>
      <div class="ezbtns">${model?.capabilities.deck ? `<button class="btn main" type="button" data-practice-action="deck">${eic().words}Учить слова</button>` : ''}${practiceButton('phrases', 'Фразы', eic().msg)}</div>
      ${practiceButton('photo-practice','Фото → слово',fic().camera)}
      <p class="synote" data-photo-empty ${photos.empty() ? '' : 'hidden'}>Для первого занятия добавь фото к слову в словаре ниже.</p></div>
      <div class="sylab">Курс</div><button class="glass ezhero ezcourse" type="button" data-practice-action="course"><span class="ezh1"><span class="ezt">
      <small>${label([level?.level, coursePosition].filter(Boolean).join(' · '))}</small>
      <b>${label(level?.grammar || level?.title || 'Программа')}</b><em>${label(level?.topic?.title)}</em></span>
      ${ezRing(courseFraction, '#a78bff', `<b>${level?.total ? Math.round(courseFraction * 100) + '%' : '—'}</b>`)}</span></button>
      ${model.capabilities.authoredPractice ? '<div class="sylab">По ситуациям</div><div class="ezgrid">'
        + practiceKinds.map(([kind, title, detail, icon, color]) => '<button class="glass eztile" data-practice-action="authored-catalog" data-kind="'
          + kind + '" style="--c:' + color + '"><span class="ic">' + eic()[icon] + '</span><b>' + title + '</b><small>' + detail + '</small></button>').join('') + '</div>' : ''}
      ${exercises.length ? `<div class="sylab">Упражнения</div><div class="ezscroll">${exercises.join('')}</div>` : ''}
      <div class="sylab">Словарь</div><div class="ezfind"><label class="glass syq">${eic().search}<input id="egWq" value="${label(wordQuery)}" placeholder="Слово" aria-label="Найти слово"></label>
      <div class="ezmini">${[['learning','Учу'],['known','Знаю'],['all','Все']].map(([key,title]) => '<button type="button" class="'
        + (key === wordFilter ? 'on' : '') + '" aria-pressed="' + (key === wordFilter) + '" data-practice-action="word-filter" data-filter="' + key + '">' + title + '</button>').join('')}</div></div>
      <p class="synote en-photo-help" data-photo-help role="status" hidden></p>
      <div class="glass ezwl" id="egWl">${wordRows() || moreEmpty('Нет слов')}</div>`;
  }
  function media() {
    const books = data().books?.items || [];
    const current = books.filter(book => book.opened_at && Number.isFinite(book.page) && book.pages > 0)
      .reduce((latest, book) => !latest || book.opened_at > latest.opened_at ? book : latest, null);
    const shelf = books.filter(book => book !== current);
    const cover = book => `<span class="egcov${bookLevels.has(book.level) ? ' lv-' + book.level : ''}">${label(book.level || '')}</span>`;
    return `${current ? `<button type="button" class="glass ezcont" data-practice-action="book" data-book="${Number(current.id)}">
      ${cover(current)}<span class="ezt"><small>Продолжить · стр. ${current.page + 1} из ${current.pages}</small><b>${label(current.title)}</b>
      ${eBar(current.page + 1, current.pages)}</span><span class="ezplay">${eic().play}</span></button>` : ''}
      <div class="sylab">Книги<button type="button" class="ezup" data-practice-action="reader" aria-label="Открыть медиатеку">${eic().book}Медиатека</button></div>
      ${shelf.length ? `<div class="egshelf">${shelf.map(book => `<button class="ezbook" type="button" data-practice-action="book" data-book="${Number(book.id)}">
      ${cover(book)}<b>${label(book.title)}</b>${Number.isFinite(book.pages) ? `<small>${numberOrDash(book.pages)} стр.</small>` : ''}</button>`).join('')}</div>`
      : current ? ''
      : moreEmpty(data().books ? 'Книг пока нет' : 'Загружаем книги…')}
      <div class="sylab" id="egMusic"><span>Песни</span><small>текст и перевод</small></div>
      <form class="glass syq ezsq2" data-song-search><button type="submit" aria-label="Найти на YouTube">${eic().search}</button>
        <input id="egSq" value="${label(songQuery)}" placeholder="Название или ссылка" aria-label="Название или ссылка YouTube" autocomplete="off" maxlength="1500">
        <button type="button" data-practice-action="add-song" aria-label="Добавить песню">${ic.plus}</button></form>
      ${songError === 'Сетевая медиатека недоступна' ? '<p role="status">Сетевая медиатека недоступна</p>' : ''}
      <div class="glass ezsongs" id="egSongs">${songRows(songQuery)}</div>
      ${songError && songError !== 'Загрузка…' ? practiceButton('retry-songs', 'Обновить песни') : ''}`;
  }
  function songRows(query) {
    const rows = (songs || []).filter(item => norm(String(item.title || '') + ' ' + String(item.artist || '')).includes(norm(query)));
    return rows.length ? rows.map(item => `<button type="button" class="ezsong" data-practice-action="song" data-song="${slug(item.id)}">
      <span class="ic" style="--c:#ff7aa8">${eic().music}</span><span><b>${label(item.title || 'Песня')}</b>
      ${item.artist ? `<small>${label(item.artist)}</small>` : ''}</span>
      ${item.favorite ? `<i class="ezfav" aria-label="Любимая">${eic().star}</i>` : ''}</button>`).join('')
      : moreEmpty(songError || (query ? 'Ничего не найдено' : 'Песен пока нет'));
  }
  function render() {
    const header = `<div class="srow egcaps">${capsHTML(ETAB, tab, 'data-etab', eic())}</div>`;
    return header + (!owner || model?.status !== 'ready' ? practiceMessage(error || (moved() ? 'Английский открыт в другом окне Flow' : 'Подключаем английский…'), !!error || moved())
      : `<div id="egBody" data-english-tab="${tab}">${tab === 'today' ? lesson() : tab === 'learn' ? learn() : media()}</div>`);
  }
  function canResume(operation, args) {
    if (operation === 'deck.start') return model.taskKind === 'deck' && !model.task.done;
    return operation === 'lesson.start' && model.taskKind === 'lesson' && !model.confirmed &&
      (!args?.unit || args.unit === model.task?.unit?.key);
  }
  async function to(route, operation, args) {
    const domain = await open();
    if (!domain || !env.selected('english')) return;
    if (operation) {
      if (canResume(operation, args)) {
        go(route);
        return;
      }
      await domain.command(operation, args);
    }
    if (env.selected('english')) {
      if (operation === 'theory.open') theoryRoute = route;
      go(route);
    }
  }
  async function refresh() {
    if (owner && model?.status === 'ready') {
      requested.clear(); songError = ''; warm();
    } else { error = ''; env.redraw('english'); await open(); }
  }
  function authoredCatalog(kind) {
    const group = practiceKinds.find(row => row[0] === kind);
    const rows = (model.catalog || []).filter(item => item.kind === kind);
    if (!group || !rows.length) return;
    openSy('<div class="syh">' + group[1] + '</div><div class="glass list">' + rows.map(item =>
      moreRow(eic()[group[3]], item.title, [item.level, item.steps + ' шагов'].filter(Boolean).join(' · '),
        'data-practice-action="authored-start" data-item="' + slug(item.id) + '"')).join('') + '</div>', sheet => {
      delegatePractice(sheet, { 'authored-start': async button => {
        const id = unslug(button.dataset.item);
        if (!rows.some(item => item.id === id)) return;
        const [seed] = crypto.getRandomValues(new Uint32Array(1));
        await to('enrun', 'practice.start', { kind, id, seed });
        if (curId() === 'enrun') closeSy();
      } });
    });
  }
  function songTranslation(track) {
    const lines = (track.lines || []).filter(line => line.en?.trim() && line.ru?.trim());
    const answers = [...new Set(lines.map(line => line.ru.trim()))];
    if (answers.length < 2) throw Error('Для упражнения нужны две разные переведённые строки');
    const questions = lines.slice(0, 3).map(({ en, ru }) => {
      const answer = ru.trim();
      const options = answers.filter(text => text !== answer).slice(0, 2);
      options.splice(Math.floor(Math.random() * (options.length + 1)), 0, answer);
      return { en, answer, options };
    });
    let index = 0, correct = 0;
    openSy('<div data-song-quiz></div>', sheet => {
      const quiz = $('[data-song-quiz]', sheet);
      const paintQuestion = (choice = null) => {
        const question = questions[index];
        quiz.innerHTML = `<div class="syh">${label(track.title || 'Песня')}</div>` + (question
          ? `<p class="egkick">${index + 1} из ${questions.length} · Как перевести эту строку?</p>
            <h2 class="egpr" lang="en">${label(question.en)}</h2><div class="egopts col">${question.options.map((option, i) =>
              `<button type="button" class="egopt${choice === null ? '' : option === question.answer ? ' right' : i === choice ? ' wrong' : ' muted'}"
                data-practice-action="quiz-pick" data-choice="${i}"${choice === null ? '' : ' disabled'}>${label(option)}</button>`).join('')}</div>
            ${choice === null ? '' : `<p role="status" class="synote">${question.options[choice] === question.answer ? 'Верно' : 'Правильно: ' + label(question.answer)}</p>
            <button class="btn main sygo" type="button" data-practice-action="quiz-next">Дальше</button>`}`
          : `<p class="synote" role="status">Верно ${correct} из ${questions.length}</p>
            <button class="btn main sygo" type="button" data-practice-action="quiz-close">Готово</button>`);
      };
      paintQuestion();
      delegatePractice(quiz, {
        'quiz-pick': button => {
          const choice = Number(button.dataset.choice);
          if (questions[index].options[choice] === questions[index].answer) correct++;
          paintQuestion(choice);
        },
        'quiz-next': () => { index++; paintQuestion(); },
        'quiz-close': closeSy,
      });
    });
  }
  function songExercises(mode) {
    const lease = model.owner;
    const domain = owner;
    const title = songExerciseModes.find(([value]) => value === mode)[1];
    openSy(`<div data-song-exercise-picker><div class="syh">${title}</div>
      <p class="synote" role="status">Загружаем песни…</p><div class="glass list" data-song-choices hidden></div></div>`, sheet => {
      const picker = $('[data-song-exercise-picker]', sheet);
      const status = $('[role="status"]', picker);
      const list = $('[data-song-choices]', picker);
      let items = [], loading = false;
      const current = () => picker.isConnected && sheet.classList.contains('on') && env.selected('english') &&
        curId() === 'practice' && tab === 'learn' && model?.owner === lease;
      const showStatus = message => {
        status.textContent = message;
        status.hidden = !message;
      };
      delegatePractice(picker, { 'start-song-exercise': async button => {
        const item = items.find(row => row.id === unslug(button.dataset.song));
        if (!item || loading || !current()) return;
        loading = button.disabled = true;
        showStatus('');
        try {
          const track = await music.track(item);
          if (!current()) return;
          if (mode === 'quiz') {
            songTranslation(track);
            return;
          }
          const source = lyricFragment(track);
          if (!source) throw Error('Для упражнения нужен текст с таймкодами');
          await domain.command('media.start', { style: 'lyrics', source, gapPercent: 40,
            seed: crypto.getRandomValues(new Uint32Array(1))[0] });
          if (current()) {
            songExerciseOwner = lease;
            closeSy();
            go('enrun');
          }
        } catch (error) {
          if (current()) showStatus(error.message || 'Не удалось открыть упражнение');
        } finally { loading = button.disabled = false; }
      } });
      void music.list().then(result => {
        if (!current()) return;
        items = result.items.filter(item => songId.test(item.id) && !item.local && item.lyricCount !== 0);
        list.innerHTML = items.map(item => moreRow(eic().music, item.title || 'Песня', item.artist,
          `data-practice-action="start-song-exercise" data-song="${slug(item.id)}"`)).join('');
        list.hidden = !items.length;
        showStatus(result.warning || (items.length ? '' : 'Нет песен с текстом для упражнения'));
      }).catch(error => {
        if (current()) showStatus(error.message || 'Песни недоступны');
      });
    });
  }
  function queryWords() {
    const attempt = ++queryGeneration;
    return owner.command('words.query', { filter: wordFilter, q: wordQuery }).then(() => {
      if (attempt === queryGeneration) paintWords(touchWords);
    });
  }
  function bind(el) {
    practiceTabs(el, 'data-etab', key => { if (tab === 'media') music.stop(true); tab = key; env.redraw('english'); warm(); });
    const word = $('#egWq', el);
    touchWords = $('#egWl', el);
    if (word) word.oninput = () => {
      wordQuery = word.value;
      clearTimeout(wordTimer);
      wordTimer = setTimeout(() => {
        if (env.selected('english') && word.isConnected) void queryWords().catch(() => {});
      }, 230);
    };
    const startPhoto = $('[data-practice-action="photo-practice"]', el);
    if (startPhoto) startPhoto.onclick = () => {
      // Focus must stay in the original tap for the mobile software keyboard.
      void photos.start().catch(error => toast(error.message || 'Не удалось открыть упражнение'));
    };
    const songsFilter = $('#egSq', el);
    if (songsFilter) {
      songsFilter.oninput = () => { $('#egSongs', el).innerHTML = songRows(songQuery = songsFilter.value); };
      songsFilter.form.onsubmit = event => {
        event.preventDefault();
        const query = songsFilter.value.trim();
        if (query) music.add(query);
      };
    }
    delegatePractice(el, {
      retry: refresh, lesson: () => to('enrun', 'lesson.start'), course: () => to('encourse'),
      theory: () => to('encourse', 'theory.open', { unit: unit()?.key }),
      'assigned-rule': button => to('enrun', 'rule.start', { id: Number(button.dataset.rule) }),
      'authored-catalog': button => authoredCatalog(button.dataset.kind),
      'word-filter': button => {
        wordFilter = button.dataset.filter;
        clearTimeout(wordTimer);
        for (const item of $$('[data-practice-action="word-filter"]', el)) {
          item.classList.toggle('on', item === button);
          item.setAttribute('aria-pressed', String(item === button));
        }
        return queryWords();
      },
      exercise: button => to('enrun', 'exercise.start', { mode: button.dataset.mode }),
      'chat-voice': async () => {
        startChatVoice = true;
        try { await to('enchat', model.chat ? null : 'chat.start'); }
        finally { if (curId() !== 'enchat') startChatVoice = false; }
      },
      situation: button => {
        const { unitKey, title, opener } = situations[Number(button.dataset.index)];
        return to('enchat', 'chat.start', { unitKey, title, opener });
      },
      deck: () => to('endeck', 'deck.start'), phrases: () => to('enphr'), progress: () => to('enprog'), chat: () => to('enchat'),
      reader: () => to('enread'), book: button => to('enread', 'reader.open', { id: Number(button.dataset.book) }),
      learn() { tab = 'learn'; env.redraw('english'); warm(); },
      'song-exercises': button => songExercises(button.dataset.mode),
      'word-photo': button => {
        const word = data().wordlist?.items?.find(item => Number(item.id) === Number(button.dataset.wordId));
        if (word) photos.edit(word);
      },
      speak: button => owner.command('audio.speak', { text: unslug(button.dataset.englishWord) }),
      'add-song': () => music.add(),
      'retry-songs'() { songs = null; songError = ''; warm(); },
      async song(button) {
        const item = songs?.find(row => row.id === unslug(button.dataset.song));
        if (!item) throw Error('Песня не найдена');
        const attempt = ++songOpen;
        const track = await music.track(item);
        if (attempt === songOpen) showSong(track);
      },
    });
  }
  function showSong(item) {
    if (!env.selected('english') || tab !== 'media') return;
    song = item;
    songOwner = model.owner;
    selectedSong = item.id;
    songMessage = '';
    songQuery = '';
    songView = { translate: true, rate: item.rate === .75 ? .75 : 1, time: item.position ?? item.start ?? 0, videoShown: false };
    go('ensong');
    void open();
  }
  function lyricRows(lines) {
    return lines.length ? lines.map((line, index) => {
      const text = String(line.en || '');
      let at = 0;
      const words = tokens(text).map(({ text: word, at: start }) => {
        const prefix = label(text.slice(at, start));
        at = start + word.length;
        return prefix + (/^[A-Za-z]+(?:['’][A-Za-z]+)*$/.test(word)
          ? `<button type="button" class="egw" data-practice-action="song-word" data-word-at="${start}"
            data-word="${label(word.toLowerCase())}">${label(word)}</button>`
          : `<span class="egw" data-word-at="${start}">${label(word)}</span>`);
      }).join('') + label(text.slice(at));
      return `<div class="egl" data-song-line="${index}" tabindex="0"><div class="eg-lyric-copy">
        <p lang="en">${words}</p>
        ${line.ru ? `<small lang="ru" data-song-translation${songView.translate ? '' : ' hidden'}>${label(line.ru)}</small>` : ''}</div></div>`;
    }).join('')
      : moreEmpty('Текст пока недоступен');
  }
  function lyricFragment(track) {
    if (!songId.test(track?.id || '') || track.local || (!track.youtubeId && !safeURL(track.source))) return null;
    const lines = track.lines || [], offset = track.lyricOffset || 0;
    const bounds = lines.map((line, index) => {
      const next = lines[index + 1]?.time;
      const end = Number.isFinite(line.end) ? line.end : Number.isFinite(next) ? next : Number(track.duration);
      return [Number.isFinite(line.time) ? line.time + offset : NaN, end + offset];
    }).filter(([start, end]) => Number.isFinite(start) && Number.isFinite(end) && start >= 0 && end > start && end <= 7200 && end - start <= 120);
    if (!bounds.length) return null;
    const start = bounds[0][0];
    const end = Math.max(...bounds.filter(([, end]) => end <= start + 120).slice(0, 8).map(([, end]) => end));
    return { type: 'song', songId: track.id, start, end };
  }
  async function playSongExercise({ clip, signal, isCurrent, onSample, onEnded, slow }) {
    const media = exercisePlayer;
    if (!media || signal.aborted || !isCurrent()) return;
    const key = work?.taskKey;
    let entered = false, clock, previousTime, previousPaused;
    finishedLyric = '';
    const listeners = new AbortController();
    const stop = () => {
      clearInterval(clock);
      listeners.abort();
      signal.removeEventListener('abort', stop);
      media.pause();
    };
    const sample = (ended = false) => {
      if (signal.aborted || !isCurrent()) return stop();
      const time = media.currentTime;
      const paused = media.paused;
      const atBoundary = time >= clip.end;
      // YouTube can still report the previous position while seeking to the new clip.
      if (!entered) {
        if (paused || time < clip.start - .15 || atBoundary) return;
        entered = true;
      }
      // Forward only a new clock position or play state. A repeated YouTube value
      // must not shorten the measured interval before the next genuine sample.
      if (!ended && !atBoundary && time === previousTime && paused === previousPaused) return;
      previousTime = time;
      previousPaused = paused;
      onSample({ time: Math.min(time, clip.end), paused, rate: media.playbackRate, ended: atBoundary });
      if (ended || atBoundary) {
        finishedLyric = key;
        stop();
        onEnded();
        scheduleLyricAdvance();
      }
    };
    signal.addEventListener('abort', stop, { once: true });
    for (const event of ['timeupdate', 'play', 'pause', 'ratechange', 'ended']) {
      media.addEventListener(event, () => sample(event === 'ended'), { signal: listeners.signal });
    }
    for (const event of ['error', 'autoplayblocked']) {
      media.addEventListener(event, stop, { signal: listeners.signal, once: true });
    }
    clock = setInterval(sample, 50);
    media.playbackRate = slow ? .75 : 1;
    try {
      await media.playRange(clip.start, clip.end, { signal, maxDuration: 120 });
    } catch (error) {
      if (!signal.aborted) {
        stop();
        if (error.name === 'NotAllowedError') toast('Нажми ▶, чтобы запустить строку');
      }
      throw error;
    }
  }
  function playableLyric() {
    const task = model?.task;
    return curId() === 'enrun' && work?.isConnected && exercisePlayer && !document.hidden &&
      model.status === 'ready' && !model.suspended && task?.items?.[task.index]?.stage === 'lyrics'
      ? work.taskKey : '';
  }
  function scheduleLyricPlayback() {
    const key = playableLyric();
    if (!key || key === startedLyric) return;
    startedLyric = key;
    queueMicrotask(() => {
      if (key !== playableLyric()) {
        if (startedLyric === key) startedLyric = '';
        return;
      }
      void owner.command('practice.play', { key: 'clip:0' }).catch(error => {
        if (key === playableLyric()) toast(error.message);
      });
    });
  }
  function readyLyric() {
    const key = playableLyric();
    return key && key === finishedLyric && model.readiness?.canNext ? key : '';
  }
  function scheduleLyricAdvance() {
    const key = readyLyric();
    if (!key || key === advancedLyric || lyricAdvanceTimer) return;
    lyricAdvanceTimer = setTimeout(() => {
      lyricAdvanceTimer = 0;
      if (key !== readyLyric()) { scheduleLyricAdvance(); return; }
      advancedLyric = key;
      void owner.command('practice.next').catch(failure => {
        if (curId() === 'enrun' && key === work?.taskKey) {
          advancedLyric = '';
          toast(failure.message || 'Не удалось сохранить строку');
        }
      });
    }, reduce ? 120 : 320);
  }
  function renderSong() {
    if (!song || song.id !== selectedSong) return moreEmpty('Песня недоступна');
    if (model?.owner !== songOwner || model.status !== 'ready' || model.suspended) return moreEmpty('Подключаем Английский…');
    const watch = safeURL(song.watchUrl);
    const lines = Array.isArray(song.lines) ? song.lines : [];
    const control = (action, icon, title, pressed = null) => `<button type="button" class="eg-song-control"
      data-practice-action="${action}" aria-label="${title}"${pressed === null ? '' : ` aria-pressed="${pressed}"`}>
      ${icon}</button>`;
    return `<div class="eg-song-view"><div class="glass egvid">
      ${directVideo(song.source) ? `<video data-song-video preload="metadata" playsinline${songView.videoShown ? '' : ' hidden'}></video>` : '<audio preload="metadata" hidden></audio>'}
      ${watch && !directVideo(song.source) ? '<div data-song-video hidden><div></div></div>' : ''}
      ${watch ? `<button class="glass eg-song-options" type="button" data-practice-action="song-options" aria-label="Ещё">${ic.more || ic.gear}</button>` : ''}
      <i class="egvp" style="--v:${progress(songView.time, song.duration)}" aria-hidden="true"></i></div>
      <p class="synote" data-song-status role="status"${songMessage ? '' : ' hidden'}>
        <span>${label(songMessage)}</span>
        ${watch ? `<a data-song-fallback href="${label(watch)}" target="_blank" rel="noopener noreferrer"${songView.videoError ? '' : ' hidden'}>Открыть на YouTube</a>` : ''}
      </p>
      <div class="eg-song-reading">
        <div class="eg-song-lens" aria-hidden="true"${lines.length ? '' : ' hidden'}></div>
        <div class="eg-song-scroll" data-song-scroll><div class="eglyr"><div data-song-lyrics>${lyricRows(lines)}</div></div></div>
      </div>
      <div class="glass eg-song-controls" role="group" aria-label="Управление песней">
        ${control('song-speed', `<b>${songView.rate < 1 ? '0,75×' : '1×'}</b>`, 'Скорость', songView.rate < 1)}
        <button class="eg-song-control eg-song-play" type="button" data-practice-action="play-song" aria-label="Воспроизвести">${eic().play}</button>
        ${control('song-translation', eic().msg, 'Перевод', songView.translate)}
      </div></div>`;
  }
  function stopSong() {
    dismissSongWord?.();
    playerScope?.abort();
    player?.dispose();
    player = playerScope = null;
    if (songObjectURL) URL.revokeObjectURL(songObjectURL);
    songObjectURL = null;
  }
  function bindLyricSelection(lyrics, signal) {
    const marks = document.createElement('div');
    marks.className = 'eg-lyric-selection';
    marks.setAttribute('aria-hidden', 'true');
    lyrics.before(marks);
    let frame = 0;
    const selectedRange = () => {
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed || !lyrics.contains(selection.anchorNode) ||
        !lyrics.contains(selection.focusNode)) return null;
      return selection.getRangeAt(0);
    };
    function render() {
      frame = 0;
      const range = selectedRange();
      const bounds = marks.getBoundingClientRect();
      const rects = [];
      if (range) {
        const walker = document.createTreeWalker(lyrics, NodeFilter.SHOW_TEXT);
        const part = document.createRange();
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!range.intersectsNode(node)) continue;
          part.setStart(node, node === range.startContainer ? range.startOffset : 0);
          part.setEnd(node, node === range.endContainer ? range.endOffset : node.length);
          for (const rect of part.getClientRects()) if (rect.width > 0 && rect.height > 0) rects.push(rect);
        }
      }
      rects.sort((a, b) => a.top - b.top || a.left - b.left);
      const rows = [];
      for (const rect of rects) {
        const last = rows.at(-1);
        if (last && Math.abs(last.top - rect.top) < 2 && rect.left <= last.right + 6) {
          last.right = Math.max(last.right, rect.right);
          last.bottom = Math.max(last.bottom, rect.bottom);
        } else rows.push({ top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right });
      }
      const fragment = document.createDocumentFragment();
      for (const row of rows) {
        const mark = document.createElement('i');
        mark.style.left = row.left - bounds.left - 5 + 'px';
        mark.style.top = row.top - bounds.top - 2 + 'px';
        mark.style.width = row.right - row.left + 10 + 'px';
        mark.style.height = row.bottom - row.top + 4 + 'px';
        fragment.append(mark);
      }
      marks.replaceChildren(fragment);
      lyrics.classList.toggle('is-selecting', rows.length > 0);
    }
    const refresh = () => { if (!frame) frame = requestAnimationFrame(render); };
    const resize = new ResizeObserver(refresh);
    resize.observe(lyrics);
    document.addEventListener('selectionchange', refresh, { signal });
    signal.addEventListener('abort', () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      marks.remove();
      lyrics.classList.remove('is-selecting');
    }, { once: true });
    return selectedRange;
  }
  async function openSongWord(el, anchor, track, line, current) {
    if (!line) return;
    dismissSongWord?.();
    const word = anchor.dataset.word;
    const popover = document.createElement('div');
    popover.className = 'glass egpop';
    popover.dataset.songWordPop = '';
    popover.innerHTML = `<b lang="en">${label(word)}</b><span role="status">Ищу значение…</span>`;
    const rect = anchor.getBoundingClientRect(), screen = el.getBoundingClientRect();
    el.append(popover);
    popover.style.left = Math.max(8, Math.min(el.clientWidth - popover.offsetWidth - 8, rect.left - screen.left)) + 'px';
    popover.style.top = rect.bottom - screen.top + el.scrollTop + 6 + 'px';
    const listeners = new AbortController();
    dismissSongWord = () => {
      listeners.abort();
      popover.remove();
      dismissSongWord = null;
    };
    const close = event => {
      if (event.type === 'keydown' && event.key !== 'Escape') return;
      if (event.type === 'pointerdown' && popover.contains(event.target)) return;
      dismissSongWord?.();
      if (event.type === 'keydown') {
        event.stopImmediatePropagation();
        anchor.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', close, { signal: listeners.signal });
    document.addEventListener('keydown', close, { signal: listeners.signal, capture: true });
    const visible = () => current() && popover.isConnected;
    let lookedUp = {}, error = '';
    try { lookedUp = await music.lookup(track, word, line); }
    catch (failure) { error = failure.message; }
    if (!visible()) return;
    popover.innerHTML = `<form>
      <b lang="en">${label(word)}</b>
      ${lookedUp.ru ? `<span>${label(lookedUp.ru)}</span>` :
        '<input name="translation" placeholder="Твой перевод" aria-label="Твой перевод" maxlength="300" required>'}
      ${lookedUp.note ? `<span>${label(lookedUp.note)}</span>` : ''}
      <span role="status">${label(error)}</span>
      <button type="submit" class="btn sm main">${eic().plus}В мои слова</button></form>`;
    const form = $('form', popover);
    const button = $('button', popover);
    form.onsubmit = async event => {
      event.preventDefault();
      if (!visible() || button.disabled) return;
      const ru = lookedUp.ru || form.elements.translation.value.trim();
      if (!ru) return;
      button.disabled = true;
      try {
        const marks = await music.learnWord(track, { word, ru, sentence: line.en, lemma: lookedUp.lemma,
          phrase: lookedUp.phrase, phraseRu: lookedUp.phraseRu });
        if (!current()) return;
        song.marks = marks;
        for (const key of ['words', 'wordlist']) requested.delete(key);
        if (visible()) {
          dismissSongWord?.();
          anchor.focus({ preventScroll: true });
          toast('Слово добавлено для повторения');
        }
      } catch (failure) {
        if (visible()) $('[role=status]', popover).textContent = failure.message;
      } finally { button.disabled = false; }
    };
  }
  function bindSong(el) {
    if (!song || song.id !== selectedSong || model?.owner !== songOwner || model.status !== 'ready' || model.suspended) return;
    stopSong();
    const track = song, id = track.id, lease = songOwner, view = songView;
    const note = $('[data-song-status]', el);
    const native = $('audio,video', el);
    const src = track.local && track.file instanceof Blob ? (songObjectURL = URL.createObjectURL(track.file)) : safeURL(track.source);
    const media = player = new window.FlowSongMedia(native);
    const signal = (playerScope = new AbortController()).signal;
    const lyrics = $('[data-song-lyrics]', el);
    const scroller = $('[data-song-scroll]', el);
    const lens = $('.eg-song-lens', el);
    const selectedLyrics = bindLyricSelection(lyrics, signal);
    const followLyric = window.bindGlowLyricLens(lens.parentElement, { signal, reduced: () => reduce, canFollow: () => !selectedLyrics() });
    const current = () => !signal.aborted && el.isConnected && selectedSong === id && curId() === 'ensong' && model?.owner === lease;
    const setStatus = (text, videoError = false) => {
      if (!current()) return;
      songMessage = text;
      view.videoError = videoError;
      $('span', note).textContent = text;
      const fallback = $('[data-song-fallback]', note);
      if (fallback) fallback.hidden = !videoError;
      note.hidden = !text;
    };
    const canPlay = !!(track.youtubeId || src);
    const hero = $('.egvid', el), play = $('[data-practice-action="play-song"]', el);
    const video = $('[data-song-video]', el);
    const bar = $('.egvp', el);
    let loading = false, wordClock = 0;
    let currentLine, currentWord, wordTimes = [];
    scroller.addEventListener('scroll', () => dismissSongWord?.(), { signal });
    signal.addEventListener('abort', () => clearInterval(wordClock), { once: true });
    if (canPlay) {
      media.setTrack({ ...track, start: view.time, source: src });
      media.playbackRate = view.rate;
      if (!track.youtubeId) media.currentTime = view.time;
      else media.addEventListener('loadedmetadata', () => { media.playbackRate = view.rate; }, { signal, once: true });
    }
    play.disabled = !canPlay;
    const syncPlay = () => {
      if (!current()) return;
      hero.classList.toggle('on', !media.paused);
      play.innerHTML = media.paused ? eic().play : eic().pause;
      play.setAttribute('aria-label', media.paused ? 'Воспроизвести' : 'Пауза');
      play.toggleAttribute('data-playing', !media.paused);
      clearInterval(wordClock);
      if (!media.paused) wordClock = setInterval(syncTime, 55);
      syncTime(!media.paused);
    };
    media.addEventListener('error', () => setStatus(media.error?.message || 'Не удалось воспроизвести песню', !!track.youtubeId), { signal });
    for (const event of ['play', 'pause', 'ended']) media.addEventListener(event, syncPlay, { signal });
    function markLine(index, time, follow = false) {
      const next = $('[data-song-line="' + index + '"]', lyrics);
      if (next !== currentLine) {
        const hadLine = !!currentLine;
        currentLine = next;
        const line = song.lines?.[index];
        const offset = song.lyricOffset || 0;
        const end = line?.end ?? song.lines?.[index + 1]?.time ?? song.duration;
        wordTimes = next && Number.isFinite(line?.time) && end > line.time
          ? timedWords(line.en, line.time + offset, end + offset, line.words, offset) : [];
        followLyric(next, hadLine);
      } else if (follow) followLyric(next);
      const word = spokenWordAt(wordTimes, time);
      const token = word ? currentLine?.querySelector('[data-word-at="' + word.at + '"]') : null;
      if (token !== currentWord) {
        currentWord?.classList.remove('speaking');
        token?.classList.add('speaking');
        currentWord = token;
      }
    }
    function syncTime(follow = false) {
      if (!current()) return;
      if (canPlay) view.time = media.currentTime;
      bar.style.setProperty('--v', progress(view.time, media.duration || song.duration));
      const at = (song.lines || []).findLastIndex(line => Number.isFinite(line.time) && line.time + (song.lyricOffset || 0) <= view.time);
      if (at >= 0 || (song.lines || []).some(line => Number.isFinite(line.time))) markLine(at, view.time, follow);
    }
    for (const event of ['timeupdate', 'loadedmetadata', 'seeked']) media.addEventListener(event, () => syncTime(), { signal });
    syncTime();
    async function playSong(at) {
      if (play.disabled) return;
      if (Number.isFinite(at)) media.currentTime = at;
      else if (!media.paused) { media.pause(); return; }
      play.disabled = true;
      try {
        if (video?.hidden) {
          video.hidden = false;
          if (track.youtubeId) await media.mount(video.firstElementChild);
          else view.videoShown = true;
        }
        if (!current()) return;
        await media.play();
        if (!media.error) setStatus('');
      } catch (error) { setStatus(error.message || 'Не удалось воспроизвести песню', !!track.youtubeId); }
      finally { if (current()) play.disabled = false; }
    }
    async function load(force, translation = false) {
      if (!song.youtubeId || loading) return;
      loading = true;
      try {
        const saved = await music.importLyrics(song, { force, translation, current, progress: setStatus });
        if (saved && current()) {
          song = saved;
          songs = null;
          lyrics.innerHTML = lyricRows(saved.lines);
          lens.hidden = !saved.lines.length;
          setHead('ensong', 0);
          syncTime();
          setStatus(saved.lyricResult?.translationComplete === false ? 'Текст сохранён. Перевод можно повторить' : 'Текст сохранён');
        }
      } catch (error) { setStatus(error.message || 'Текст пока недоступен'); }
      finally { loading = false; }
    }
    delegatePractice(el, {
      'play-song': () => playSong(),
      'song-speed': button => {
        view.rate = view.rate === 1 ? .75 : 1;
        media.playbackRate = view.rate;
        $('b', button).textContent = view.rate < 1 ? '0,75×' : '1×';
        button.setAttribute('aria-pressed', String(view.rate < 1));
      },
      'song-translation': button => {
        view.translate = !view.translate;
        $$('[data-song-translation]', el).forEach(row => { row.hidden = !view.translate; });
        button.setAttribute('aria-pressed', String(view.translate));
        followLyric(currentLine, false);
      },
      'song-options': () => {
        const watch = safeURL(song.watchUrl);
        if (!watch) return;
        openSy(`<div class="syh">${label(song.title)}</div><div class="glass list">
          ${moreRow(eic().msg, song.lines?.length ? 'Обновить текст' : 'Загрузить текст', '', 'data-practice-action="load-lyrics"')}
          ${song.lyricResult?.translationComplete === false ? moreRow(eic().words, 'Повторить перевод', '', 'data-practice-action="translate-song"') : ''}
          </div><a class="btn glass sygo" href="${label(watch)}" target="_blank" rel="noopener noreferrer">Открыть YouTube</a>`, sheet => {
          delegatePractice(sheet, {
            'load-lyrics': () => { closeSy(); return load(!!song.lines?.length); },
            'translate-song': () => { closeSy(); return load(false, true); },
          });
        });
      },
      'song-word': button => {
        if (selectedLyrics()) return;
        const line = song.lines[Number(button.closest('[data-song-line]').dataset.songLine)];
        media.pause();
        return openSongWord(el, button, song, line, current);
      },
    });
    const playLine = row => {
      const i = Number(row.dataset.songLine), line = song.lines[i];
      if (!line) return;
      markLine(i);
      if (canPlay && Number.isFinite(line.time)) return playSong(Math.max(0, line.time + (song.lyricOffset || 0)));
      media.pause();
      return owner.command('audio.speak', { text: line.en, slow: view.rate < 1 });
    };
    for (const event of ['click', 'keydown']) el.addEventListener(event, ev => {
      const row = ev.target.closest('[data-song-line]');
      if (!row || ev.target.closest('button') || (event === 'click' && selectedLyrics()) ||
        (event === 'keydown' && !['Enter', ' '].includes(ev.key))) return;
      ev.preventDefault();
      void Promise.resolve(playLine(row)).catch(error => setStatus(error.message));
    }, { signal });
    if (track.youtubeId && !track.lines?.length) void load(false);
  }
  async function bindScreen(id, el) {
    if (id === 'enphoto') { photos.bindReview(el); return; }
    if (id === 'ensong') { bindSong(el); return; }
    const domain = await open();
    if (!domain || curId() !== id || !el.isConnected) {
      if (curId() === id && el.isConnected) el.innerHTML = practiceMessage(error || 'Английский недоступен', false);
      return;
    }
    const element = document.createElement('flow-english-workspace');
    element.className = 'glow-practice-workspace';
    work = element;
    el.replaceChildren(element);
    if (id === 'enrun' && model.task?.sourceMeta && model.task.items?.[0]?.stage === 'lyrics') {
      const source = model.task.sourceMeta;
      const inlineVideo = !source.youtubeId && Boolean(source.source) && !directAudio(source.source);
      const audio = document.createElement(inlineVideo ? 'video' : 'audio');
      const video = document.createElement('div');
      audio.hidden = !inlineVideo;
      audio.preload = 'metadata';
      audio.playsInline = true;
      audio.disablePictureInPicture = true;
      video.className = 'glass glow-song-exercise-video';
      video.hidden = !source.youtubeId && !inlineVideo;
      const playerMount = document.createElement('div');
      if (inlineVideo) video.append(audio);
      else { video.append(playerMount); el.prepend(audio); }
      el.insertBefore(video, element);
      exercisePlayer = new window.FlowSongMedia(audio, { controls: false, captions: false });
      exercisePlayer.setTrack(source);
      const media = exercisePlayer;
      const failure = document.createElement('div');
      const status = document.createElement('p');
      status.setAttribute('role', 'status');
      failure.className = 'glow-song-exercise-error';
      failure.hidden = true;
      failure.append(status);
      if (source.youtubeId) {
        const link = document.createElement('a');
        link.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(source.youtubeId);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Открыть на YouTube';
        failure.append(link);
        void media.mount(playerMount);
      }
      video.append(failure);
      media.addEventListener('error', () => {
        if (exercisePlayer !== media || !failure.isConnected) return;
        status.textContent = media.error?.message || 'Видео недоступно';
        failure.hidden = false;
      });
      media.addEventListener('play', () => { failure.hidden = true; });
      media.addEventListener('autoplayblocked', () => {
        if (exercisePlayer === media) toast('Нажми ▶, чтобы запустить строку');
      });
      if (inlineVideo && !directVideo(source.source)) {
        audio.addEventListener('loadedmetadata', () => { video.hidden = audio.videoWidth === 0; }, { once: true });
      }
    }
    element.wordPhoto = photos.deckImage;
    element.model = workspaceModel(model, id);
    element.tab = tabsByRoute[id] || 'today';
    if (voiceAvailable()) element.voiceInput = { state: 'idle' };
    element.addEventListener('flow-english-intent', async event => {
      event.preventDefault();
      if (element !== work || curId() !== id) return;
      const { requestId, name, args, options } = event.detail;
      if (name.startsWith('voice.')) {
        element.settle(requestId, { ok: true });
        if (name === 'voice.finish') { void voice.finish(); return; }
        if (name === 'voice.cancel') { voice.cancel(); return; }
        const field = element.shadowRoot.querySelector(`[data-input="${args.kind === 'chat' ? 'chat' : 'lesson-answer'}"]`);
        const lease = host?.captureOwner();
        if (!field || field.disabled || !lease) return;
        voiceField = field;
        void voice.start({ kind: args.kind, active: () => curId() === id && field.isConnected && element === work && host.isCurrent(lease),
          onText(text) {
            const limit = args.kind === 'chat' ? 600 : 4000;
            field.value = [field.value.trim(), text].filter(Boolean).join(' ').slice(0, limit);
            field.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
          } });
        return;
      }
      try {
        if (!canResume(name, args)) await domain.command(name, args, options);
        if (curId() === id && name === 'theory.open' && model.nativeView) {
          theoryRoute = id === 'enrun' ? id : 'encourse';
          if (id !== theoryRoute) {
            element.settle(requestId, { ok: true });
            go(theoryRoute);
            return;
          }
          element.model = workspaceModel(model, id);
        }
        if (curId() === id && !['enrun','endeck'].includes(id) && model.task &&
            ['practice.start','exercise.start','lesson.start','rule.start','deck.start'].includes(name)) {
          element.settle(requestId, { ok: true });
          go(name === 'deck.start' ? 'endeck' : 'enrun');
          return;
        }
        if (element.isConnected && curId() === id) {
          element.settle(requestId, { ok: true });
          const closed = ['lesson.close', 'rule.close', 'exercise.close', 'deck.quit', 'reader.close', 'chat.close'].includes(name);
          if (name === 'close' && ['endeck','enrun'].includes(id) || closed && ['enrun', 'endeck', 'enread', 'enchat'].includes(id)) pop();
        }
      } catch (failure) { if (element.isConnected) element.settle(requestId, { ok: false, error: failure.message }); }
    });
    if (id === 'enrun') {
      scheduleLyricPlayback();
      scheduleLyricAdvance();
    }
    const visibleModel = workspaceModel(model, id);
    if (!visibleModel.task && !visibleModel.nativeView && !(id === 'enread' && model.reader?.book)) element.selectTab(element.tab);
    if (id === 'enchat' && startChatVoice) {
      startChatVoice = false;
      requestAnimationFrame(() => {
        if (element === work && element.isConnected && curId() === 'enchat') {
          element.shadowRoot.querySelector('[data-command="voice.start"]')?.click();
        }
      });
    }
    if (id === 'enphr') {
      await domain.command('load', { resource: 'phrases' }).catch(() => {});
      if (element.isConnected && model.data?.phrases?.items?.length) {
        const phrases = document.createElement('div');
        phrases.className = 'glass list';
        phrases.innerHTML = model.data.phrases.items.map(row => `<div class="syrow in"><span><b>${label(row.en || row.phrase)}</b><br><small>${label(row.ru)}</small></span></div>`).join('');
        el.prepend(phrases);
      }
    }
  }
  function suspend() { audio?.stop(); speakStop(); voice.cancel(); music.stop(true); player?.pause(); void owner?.command('suspend').catch(() => {}); }
  window.addEventListener('pagehide', suspend);
  window.addEventListener('flow:resume', () => { if (env.active('english')) void open(); });
  window.addEventListener('focus', () => { if (moved() && env.active('english')) void open(); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && env.active('english')) {
      void open();
      scheduleLyricPlayback();
      scheduleLyricAdvance();
    }
  });
  return {
    open, render, bind, suspend, bindScreen,
    // Фоновое подключение. Неудача не запоминается: при открытии Английского попытка повторится.
    prewarm() {
      if (owner || opening || error) return;
      void open().then(() => {
        if (owner) return;
        error = '';
        if (wanted()) void open();
      });
    },
    leave(from, to) {
      if (theoryRoute === from && from !== to) theoryRoute = null;
      photos.closeEditor();
      if (from === 'enphoto') {
        photos.finish();
        for (const resource of ['today', 'words', 'wordlist']) requested.delete(resource);
      }
      if (from === 'enread') requested.delete('books');
      voice.cancel();
      music.stop(true);
      if (to === 'practice' || tabsByRoute[to]) { audio?.stop(); speakStop(); }
      else suspend();
      if (from === 'ensong') {
        stopSong();
        song = null; selectedSong = null; songView = null;
      }
      if (from === 'enrun') {
        clearTimeout(lyricAdvanceTimer);
        lyricAdvanceTimer = 0;
        advancedLyric = '';
        startedLyric = finishedLyric = '';
        exercisePlayer?.dispose();
        exercisePlayer = null;
        songExerciseOwner = null;
      }
      if (from !== 'practice') {
        work?.closeWindows();
        work = null;
      }
    },
    title: id => id === 'ensong' && model?.owner === songOwner ? song?.title || routeTitles.ensong
      : id === 'enrun' && model?.task?.items?.[0]?.stage === 'lyrics' ? model.task.title || 'Пропуски' : routeTitles[id],
    screen: id => id === 'ensong' ? renderSong()
      : id === 'enphoto' ? '<div class="en-photo-review"></div>' : moreEmpty('Подключаем занятие…'),
    tile: () => ({ detail: data().today?.plan?.doneToday ? 'Выполнено' : unit()?.topic?.title,
      done: data().today?.plan?.doneToday === true, fraction: data().today?.plan?.doneToday ? 1 : 0 }),
  };
}
