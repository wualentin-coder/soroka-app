import { getEnglishHost } from './runtime-session.js';
import { safeURL } from './glow-library-store.mjs';
import { moreList, moreRow } from './glow-more-ui.mjs';
import { createPracticeVoice, voiceAvailable } from './glow-practice-voice.mjs';
import { createPracticeSongs } from './glow-practice-songs.mjs';
import { connectEnglishPhotos } from './glow-english-photos.mjs';
import { delegatePractice, label, moreEmpty, numberOrDash, practiceButton, practiceMessage, practiceTabs, progress,
  slug, unslug } from './glow-practice-ui.mjs';

const tabsByRoute = { enrun: 'today', endeck: 'words', enphoto: 'words', encourse: 'course', enphr: 'words', enprog: 'progress',
  enlist: 'words', enchat: 'chat', enread: 'read' };
const routeTitles = { enrun: 'Занятие', endeck: 'Слова', encourse: 'Курс', enphr: 'Фразы', enprog: 'Прогресс',
  enlist: 'Словарь', enchat: 'Эмма', enread: 'Медиатека', ensong: 'Песня', enphoto: 'Фото → слово' };
const exerciseModes = [['cards','Карточки','copy'], ['build','Собери фразу','grip'], ['gap','Пропуск','pen'],
  ['dictation','Диктант','play'], ['translate','Перевод','msg']];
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
  let voiceField, player, playerScope, songObjectURL, songMessage = '';
  const voice = createPracticeVoice((kind, state, message) => {
    if (work?.isConnected) work.voiceInput = { kind, state, message };
    if (state === 'idle') voiceField = null;
  });
  const music = createPracticeSongs({ host: () => host, active: () => env.selected('english') && tab === 'media',
    onOpen(item) { songs = null; songError = ''; showSong(item); } });
  const workspaceModel = (model, id) => id === 'enchat' ? { ...model, task: null, taskKind: null, nativeView: null } : model;
  const data = () => model?.data || {};
  const photos = connectEnglishPhotos({
    current: scope => host?.captureOwner()?.scope === scope,
    command: (name, args) => owner.command(name, args),
    changed() {
      if (work?.isConnected) work.wordPhoto = photos.deckImage;
      if (touchWords?.isConnected) paintWords(touchWords);
      const start = touchWords?.closest('#pracBody')?.querySelector('[data-practice-action="photo-practice"]');
      if (start) start.hidden = !photos.available();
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
      song = songs = null; requested.clear();
      if (curId() === 'ensong') pop();
    }
    if (work?.isConnected) work.model = workspaceModel(next, curId());
    if (voiceField && (!voiceField.isConnected || next.suspended)) voice.cancel();
    if (env.selected('english') && (!previous || previous.status !== next.status ||
      JSON.stringify([previous.data.today, previous.data.words]) !== JSON.stringify([next.data.today, next.data.words]))) env.redraw('english');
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
    refreshResource('today');
    if (tab === 'learn') {
      refreshResource('words');
      refreshResource('wordlist', { q: wordQuery, filter: wordFilter });
    } else if (tab === 'media') {
      refreshResource('books');
      if (songs === null && !songError) {
        const source = host, lease = source?.captureOwner();
        songError = 'Загрузка…';
        void music.list().then(value => { if (source === host && source.isCurrent(lease)) { songs = value.items; songError = value.warning; } })
          .catch(() => { if (source === host && source.isCurrent(lease)) songError = 'Песни недоступны'; })
          .finally(() => env.redraw('english'));
      }
    }
  }
  async function open() {
    if (owner) {
      if (model?.suspended) await owner.command('resume').catch(() => {});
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
    return tools.createEnglishDomain({ host, storage: localStorage, locks: navigator.locks, cores,
      effects: { ...audio, ...tools.englishPersistence(host, localStorage), ...(window.speechSynthesis ? { speak } : {}),
        stop() { audio.stop(); speakStop(); } } });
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
    return `<div class="glass ezhero ezvocab"><div class="ezh1">${ezRing(fraction, '#6cb6ff', `<b>${word?.total ? Math.round(fraction * 100) + '%' : '—'}</b>`)}
      <span class="ezt"><small>Словарь</small><b>${numberOrDash(word?.known)} <i>${word?.total ? 'из ' + numberOrDash(word.total) : ''}</i></b>
      <em>${Number.isFinite(word?.learning) ? 'Учу сейчас ' + word.learning : ''}</em></span>
      ${bands.length ? `<span class="ezbands" aria-hidden="true">${bands.map(band =>
        `<span style="--v:${progress(band.known, band.size || band.to - band.from + 1)}"><i></i><small>${Math.ceil(band.to / 1000)}к</small></span>`).join('')}</span>` : ''}</div>
      <div class="ezbtns">${model?.capabilities.deck ? `<button class="btn main" type="button" data-practice-action="deck">${eic().words}Учить слова</button>` : ''}${practiceButton('phrases', 'Фразы', eic().msg)}</div>
      ${practiceButton('photo-practice','Фото → слово',fic().camera, photos.available() ? '' : 'hidden')}</div>
      <div class="sylab">Курс</div><button class="glass ezhero ezcourse" type="button" data-practice-action="course"><span class="ezh1"><span class="ezt">
      <small>${label([level?.level, coursePosition].filter(Boolean).join(' · '))}</small>
      <b>${label(level?.grammar || level?.title || 'Программа')}</b><em>${label(level?.topic?.title)}</em></span>
      ${ezRing(courseFraction, '#a78bff', `<b>${level?.total ? Math.round(courseFraction * 100) + '%' : '—'}</b>`)}</span></button>
      ${model.capabilities.authoredPractice ? '<div class="sylab">По ситуациям</div><div class="ezgrid">'
        + practiceKinds.map(([kind, title, detail, icon, color]) => '<button class="glass eztile" data-practice-action="authored-catalog" data-kind="'
          + kind + '" style="--c:' + color + '"><span class="ic">' + eic()[icon] + '</span><b>' + title + '</b><small>' + detail + '</small></button>').join('') + '</div>' : ''}
      ${model.capabilities.lesson ? '<div class="sylab">Упражнения</div><div class="ezscroll">' + exerciseModes.map(([mode, title, icon]) =>
        '<button class="glass ezmt" data-practice-action="exercise" data-mode="' + mode + '"><span class="ic">' + (eic()[icon] || eic().learn)
          + '</span><b>' + title + '</b></button>').join('') + '</div>' : ''}
      <div class="sylab">Словарь</div><div class="ezfind"><label class="glass syq">${eic().search}<input id="egWq" value="${label(wordQuery)}" placeholder="Слово" aria-label="Найти слово"></label>
      <div class="ezmini">${[['learning','Учу'],['known','Знаю'],['all','Все']].map(([key,title]) => '<button type="button" class="'
        + (key === wordFilter ? 'on' : '') + '" aria-pressed="' + (key === wordFilter) + '" data-practice-action="word-filter" data-filter="' + key + '">' + title + '</button>').join('')}</div></div>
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
      <div class="sylab"><span>Песни</span><button type="button" class="ezup" data-practice-action="add-song" aria-label="Добавить песню">${ic.plus}Добавить</button></div>
      <label class="glass syq ezsq2">${eic().search}<input id="egSq" placeholder="Найти в песнях" aria-label="Найти в песнях"></label>
      ${songError === 'Сетевая медиатека недоступна' ? '<p role="status">Сетевая медиатека недоступна</p>' : ''}
      <div class="glass ezsongs" id="egSongs">${songRows('')}</div>
      ${songError && songError !== 'Загрузка…' ? practiceButton('retry-songs', 'Обновить песни') : ''}`;
  }
  function songRows(query) {
    const rows = (songs || []).filter(item => norm(String(item.title || '') + ' ' + String(item.artist || '')).includes(norm(query)));
    return rows.length ? rows.map(item => `<button type="button" class="ezsong" data-practice-action="song" data-song="${slug(item.id)}">
      <span class="ic" style="--c:#ff7aa8">${eic().music}</span><span><b>${label(item.title || 'Песня')}</b>
      ${item.artist ? `<small>${label(item.artist)}</small>` : ''}</span></button>`).join('')
      : moreEmpty(songError || (query ? 'Ничего не найдено' : 'Песен пока нет'));
  }
  function render() {
    const header = `<div class="srow egcaps">${capsHTML(ETAB, tab, 'data-etab', eic())}</div>`;
    return header + (!owner || model?.status !== 'ready' ? practiceMessage(error || 'Подключаем английский…', !!error)
      : `<div id="egBody" data-english-tab="${tab}">${tab === 'today' ? lesson() : tab === 'learn' ? learn() : media()}</div>`);
  }
  async function to(route, operation, args) {
    const domain = await open();
    if (!domain || !env.selected('english')) return;
    if (operation) {
      if (operation === 'lesson.start' && model.taskKind === 'lesson' && !model.confirmed) {
        go(route);
        return;
      }
      await domain.command(operation, args);
    }
    if (env.selected('english')) go(route);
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
    const songsFilter = $('#egSq', el);
    if (songsFilter) songsFilter.oninput = () => { $('#egSongs', el).innerHTML = songRows(songsFilter.value); };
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
      'word-photo': button => {
        const word = data().wordlist?.items?.find(item => Number(item.id) === Number(button.dataset.wordId));
        if (word) photos.edit(word);
      },
      'photo-practice': photos.start,
      speak: button => owner.command('audio.speak', { text: unslug(button.dataset.englishWord) }),
      'add-song': () => music.add(),
      'retry-songs'() { songs = null; songError = ''; warm(); },
      async song(button) {
        const item = songs?.find(row => row.id === unslug(button.dataset.song));
        if (!item) throw Error('Песня не найдена');
        showSong(await music.track(item));
      },
    });
  }
  function showSong(item) {
    if (!env.selected('english') || tab !== 'media') return;
    song = item;
    selectedSong = item.id;
    songMessage = '';
    go('ensong');
  }
  function lyricRows(lines) {
    return lines.length ? moreList(lines.map((line, index) => `<div class="syrow in" data-song-line="${index}"><span><b lang="en">${label(line.en)}</b><br><small>${label(line.ru)}</small></span></div>`).join(''))
      : moreEmpty('Текст пока недоступен');
  }
  function renderSong() {
    if (!song || song.id !== selectedSong) return moreEmpty('Песня недоступна');
    const watch = safeURL(song.watchUrl);
    const lines = Array.isArray(song.lines) ? song.lines : [];
    return `<div class="glass ezhero"><div class="ezh1"><span class="ic">${eic().music}</span>
      <span class="ezt"><small>${label(song.artist)}</small><b>${label(song.title)}</b></span></div>
      <audio controls preload="none"${song.youtubeId ? ' hidden' : ''}></audio>
      ${watch ? `<div class="glow-practice-actions">${practiceButton('play-video', 'Смотреть здесь', eic().play)}
        <a class="btn glass" href="${label(watch)}" target="_blank" rel="noopener noreferrer">Открыть YouTube</a></div><div data-song-video></div>` : ''}</div>
      <p data-song-status role="status">${label(songMessage)}</p>
      ${song.youtubeId ? practiceButton('load-lyrics', lines.length ? 'Обновить текст' : 'Загрузить текст') : ''}
      ${song.youtubeId && lines.length && song.lyricResult?.translationComplete === false ? practiceButton('translate-song', 'Повторить перевод') : ''}
      <div data-song-lyrics>${lyricRows(lines)}</div>`;
  }
  function stopSong() {
    playerScope?.abort();
    player?.dispose();
    player = playerScope = null;
    if (songObjectURL) URL.revokeObjectURL(songObjectURL);
    songObjectURL = null;
  }
  function bindSong(el) {
    if (!song || song.id !== selectedSong) return;
    stopSong();
    const track = song, id = track.id, current = () => el.isConnected && selectedSong === id && curId() === 'ensong';
    const note = $('[data-song-status]', el);
    const setStatus = text => { if (current()) { songMessage = text; note.textContent = text; } };
    const native = $('audio', el);
    const src = track.local && track.file instanceof Blob ? (songObjectURL = URL.createObjectURL(track.file)) : safeURL(track.source);
    const media = player = new window.FlowSongMedia(native);
    const signal = (playerScope = new AbortController()).signal;
    if (track.youtubeId || src) media.setTrack({ ...track, source: src });
    media.addEventListener('error', () => setStatus(media.error?.message || 'Не удалось воспроизвести песню'), { signal });
    let currentLine = -1;
    media.addEventListener('timeupdate', () => {
      if (!current()) return;
      const at = (song.lines || []).findLastIndex(line => Number.isFinite(line.time) && line.time <= media.currentTime);
      if (at === currentLine) return;
      $('[data-song-line="' + currentLine + '"]', el)?.removeAttribute('aria-current');
      $('[data-song-line="' + at + '"]', el)?.setAttribute('aria-current', 'true');
      currentLine = at;
    }, { signal });
    async function load(force, translation = false) {
      const buttons = $$('[data-practice-action="load-lyrics"],[data-practice-action="translate-song"]', el);
      buttons.forEach(button => { button.disabled = true; });
      try {
        const saved = await music.importLyrics(song, { force, translation, current, progress: setStatus });
        if (saved && current()) {
          song = saved;
          songs = null;
          $('[data-song-lyrics]', el).innerHTML = lyricRows(saved.lines);
          const loadButton = $('[data-practice-action="load-lyrics"]', el);
          loadButton.textContent = 'Обновить текст';
          const translate = $('[data-practice-action="translate-song"]', el);
          if (saved.lyricResult?.translationComplete === false && !translate) {
            loadButton.insertAdjacentHTML('afterend', practiceButton('translate-song', 'Повторить перевод'));
          } else if (translate && saved.lyricResult?.translationComplete !== false) translate.remove();
          setStatus(saved.lyricResult?.translationComplete === false ? 'Текст сохранён. Перевод можно повторить' : 'Текст сохранён');
        }
      } catch (error) { setStatus(error.message || 'Текст пока недоступен'); }
      finally { buttons.forEach(button => { button.disabled = false; }); }
    }
    delegatePractice(el, {
      'play-video': async button => { button.hidden = true; await media.mount($('[data-song-video]', el)); },
      'load-lyrics': () => load(!!song.lines?.length),
      'translate-song': () => load(false, true),
    });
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
    element.wordPhoto = photos.deckImage;
    element.model = workspaceModel(model, id);
    element.tab = tabsByRoute[id] || 'today';
    if (voiceAvailable()) element.voiceInput = { state: 'idle' };
    element.addEventListener('flow-english-intent', async event => {
      event.preventDefault();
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
        await domain.command(name, args, options);
        if (element.isConnected && curId() === id) {
          element.settle(requestId, { ok: true });
          const closed = ['lesson.close', 'rule.close', 'exercise.close', 'deck.quit', 'reader.close', 'chat.close'].includes(name);
          if (name === 'close' && id === 'endeck' || closed && ['enrun', 'endeck', 'enread', 'enchat'].includes(id)) pop();
        }
      } catch (failure) { if (element.isConnected) element.settle(requestId, { ok: false, error: failure.message }); }
    });
    if (id === 'enchat' || !model.task && !model.reader?.book) element.selectTab(element.tab);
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden && env.active('english')) void open(); });
  return {
    open, render, bind, suspend, bindScreen,
    leave(from, to) {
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
      if (from === 'ensong') { stopSong(); song = null; selectedSong = null; }
      if (from !== 'practice') work?.closeWindows();
    },
    title: id => routeTitles[id],
    screen: id => id === 'ensong' ? renderSong() : id === 'enphoto' ? '<div class="en-photo-review"></div>' : moreEmpty('Подключаем занятие…'),
    tile: () => ({ detail: data().today?.plan?.doneToday ? 'Выполнено' : unit()?.topic?.title,
      done: data().today?.plan?.doneToday === true, fraction: data().today?.plan?.doneToday ? 1 : 0 }),
  };
}
