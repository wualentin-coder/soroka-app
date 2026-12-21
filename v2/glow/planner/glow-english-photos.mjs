import { preparePhoto } from './assistant-attachments.mjs';
import { readWordPhotos, removeWordPhoto, saveWordPhoto, wordAnswer } from './glow-english-photo-store.mjs';
import { label, moreEmpty } from './glow-practice-ui.mjs';

const senses = word => [...new Set(String(word.ru || '').split(/\s*;\s*/).map(text => text.trim()).filter(Boolean))];
const letterCount = value => value.normalize('NFC').match(/\p{L}/gu)?.length || 0;
const photoImage = (src, alt) => `<img class="en-association-image" src="${label(src)}" alt="${label(alt)}">`;
const button = (text, action, classes = 'glass') =>
  `<button class="btn ${classes}" type="button" data-photo-action="${action}">${text}</button>`;

export function connectEnglishPhotos({ current, command, changed, canSpeak }) {
  let scope = null, cachedScope = null, album = [], loading = null, failure = '';
  let editor, round, review;
  const urls = new Map();

  const style = document.createElement('style');
  style.textContent = `
    .ezwr.en-photo-word { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) 36px 44px; }
    .en-photo-word .en-photo-trigger { height:44px; width:44px; display:grid; place-items:center; border-radius:14px; color:var(--muted); }
    .en-photo-trigger[data-has-photo] { color: var(--a4); background: color-mix(in srgb,var(--a3) 14%,transparent); }
    .en-photo-trigger svg { width:18px; height:18px; }
    [data-practice-action="photo-practice"] { margin-top:10px; width:100%; min-height:44px; }
    .en-photo-help { color:var(--muted); }
    .phone #sySheet:has(.en-photo-editor) {
      background-color: color-mix(in srgb, var(--ink) 94%, var(--text));
    }
    #syscrim:has(+ #sySheet .en-photo-editor) { background:rgb(0 0 0 / .64); }
    .en-photo-editor, .en-photo-review { display:grid; gap:10px; }
    .en-photo-editor [hidden], .en-photo-review [hidden] { display:none !important; }
    .en-photo-editor .en-photo-head {display:flex; justify-content:space-between; gap:10px; align-items:flex-start;}
    .en-photo-head h2 {margin:0; font-size:22px; overflow-wrap:anywhere;}
    .en-photo-head .en-photo-sense {display:block; margin-top:2px; color:var(--muted);}
    .en-photo-editor .en-photo-close {display:grid; flex:none; place-items:center; width:44px; height:44px; border-radius:16px;}
    .en-photo-close svg {width:18px; height:18px;}
    .en-photo-editor .en-photo-choices {display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px;}
    .en-photo-choices .btn {height:44px; padding-inline:6px; font-size:13px; border-radius:16px;}
    .en-photo-choices [data-photo-action="save"],
    .en-photo-choices [data-photo-action="remove"] {grid-column:1/-1;}
    .en-photo-editor .btn, .en-photo-review .btn { min-height:44px; }
    .en-photo-editor .en-photo-senses {display:flex; flex-wrap:wrap; gap:6px;}
    .en-photo-senses .chip {font-size:13px; min-height:44px; height:auto; white-space:normal; text-align:left;}
    .en-photo-senses .chip[aria-pressed="true"] {color:var(--a4); box-shadow:inset 0 0 0 1px var(--a3);}
    .en-photo-review input { font-size:16px; width:100%; color:var(--text); }
    .en-association-image { display:block; width:100%; height:clamp(120px, 34dvh, 360px);
      border-radius:20px; object-fit:contain; background:color-mix(in srgb,var(--ink) 25%,transparent); }
    .en-photo-frame { padding:8px; margin:0; border-radius:28px; }
    .en-photo-editor .en-photo-frame {padding:6px; border-radius:22px;}
    .en-photo-editor .en-photo-frame:has(img[hidden]) {display:none;}
    .en-photo-editor .en-association-image { height:clamp(90px, 34dvh, 290px); border-radius:16px; }
    .en-photo-review .en-photo-field {display:grid; gap:2px; padding:3px 12px 8px; border-radius:16px;}
    .en-photo-field:focus-within { box-shadow:inset 0 0 0 1px var(--a4); }
    .en-photo-field input { padding:2px 0; min-height:40px; border:0; outline:none; background:none; }
    .en-photo-field input::placeholder { color:var(--muted); }
    .en-photo-slots { display:flex; flex-wrap:wrap; gap:7px; padding:0 0 2px; }
    .en-photo-slots i { width:5px; height:5px; border-radius:50%; background:var(--muted); }
    .en-photo-slots i.on { background:var(--a4); }
    .en-photo-answer-actions {display:grid; grid-template-columns:1fr 1fr; gap:8px;}
    .en-photo-answer-actions .btn {height:44px; padding-inline:6px; font-size:13px; border-radius:16px;}
    .en-photo-review .en-photo-result {display:grid; gap:6px; padding:14px; border-radius:20px;}
    .en-photo-result b {font-size:26px; overflow-wrap:anywhere;}
    .en-photo-review form {display:grid; gap:8px;}
    .en-photo-prompt {display:grid; gap:6px; padding:2px 4px;}
    .en-photo-prompt > span {display:flex; justify-content:space-between; gap:8px; align-items:baseline;}
    .en-photo-prompt small {color:var(--muted); font-variant-numeric:tabular-nums; white-space:nowrap;}
    .en-photo-progress {height:3px; border-radius:4px; background:color-mix(in srgb,var(--text) 12%,transparent); overflow:hidden;}
    .en-photo-progress::after {content:''; display:block; height:100%; width:var(--progress); border-radius:inherit;
      background:linear-gradient(90deg,var(--a3),var(--a4));}
    .en-photo-editor [role=status]:empty, .en-photo-review [role=status]:empty { display:none; }
    .phone.kbon .en-photo-review .en-association-image { height:clamp(96px,calc((100dvh - var(--kb,0px)) * .34),170px); }
    @media(max-height:560px) { .en-photo-review .en-association-image { height:clamp(84px, 24dvh, 132px); } }
  `;
  document.head.append(style);

  function urlFor(photo) {
    if (!urls.has(photo)) urls.set(photo, URL.createObjectURL(photo.blob));
    return urls.get(photo);
  }
  function replaceAlbum(photos) {
    for (const [photo, src] of urls) {
      if (photos.includes(photo)) continue;
      URL.revokeObjectURL(src);
      urls.delete(photo);
    }
    album = photos;
  }
  const visible = () => !!scope && current(scope);
  const latest = id => visible() && album.find(photo => photo.wordId === Number(id));
  const matching = draft => visible() && album.find(photo => photo.wordId === draft.wordId && photo.sense === draft.sense);

  function reload() {
    if (!visible()) return;
    const owner = scope;
    if (loading?.owner === owner) return loading.promise;
    const job = { owner, promise: null };
    loading = job;
    job.promise = readWordPhotos(owner, () => loading === job && scope === owner && current(owner)).then(photos => {
      if (loading !== job || scope !== owner || !current(owner)) return;
      replaceAlbum(photos.sort((a,b) => b.updated - a.updated));
      cachedScope = owner;
      failure = '';
    }).catch(() => {
      if (loading === job && scope === owner) failure = 'Хранилище фотографий недоступно';
    }).finally(() => {
      if (loading !== job) return;
      loading = null;
      syncEditor();
      changed();
    });
    return job.promise;
  }

  function setOwner(owner) {
    if (owner === scope) return;
    scope = owner;
    loading = null;
    if (owner && cachedScope !== owner) { cachedScope = null; replaceAlbum([]); }
    if (owner && editor && editor.owner !== owner) closeEditor();
    if (owner && round && round.owner !== owner) finish();
    syncEditor();
    drawReview();
    if (owner && cachedScope !== owner) void reload();
  }

  function closeEditor() {
    if (!editor) return;
    if (editor.sheet.classList.contains('on') && $('#syIn').contains(editor.form)) closeSy();
    else forgetEditor(editor);
  }
  function forgetEditor(draft) {
    if (draft.preview) URL.revokeObjectURL(draft.preview);
    if (draft.sheet.getAttribute('aria-labelledby') === 'enPhotoTitle') draft.sheet.removeAttribute('aria-labelledby');
    if (editor === draft) editor = null;
  }
  function syncEditor() {
    if (!editor) return;
    const draft = editor, allowed = visible() && draft.owner === scope, saved = allowed && matching(draft);
    const image = $('.en-association-image', draft.form);
    const src = allowed && (draft.preview || (saved && urlFor(saved)));
    if (src) image.src = src;
    else image.removeAttribute('src');
    image.hidden = !src;
    for (const control of $$('button:not([data-photo-action="close"])', draft.form)) control.disabled = !allowed || draft.busy;
    for (const option of $$('[data-sense]', draft.form)) {
      option.setAttribute('aria-pressed', String(draft.sense === draft.translations[Number(option.dataset.sense)]));
    }
    $('[data-photo-action="save"]', draft.form).hidden = !draft.blob;
    $('[data-photo-action="remove"]', draft.form).hidden = !saved || !!draft.blob;
    $('[role="status"]', draft.form).textContent = allowed ? draft.message : 'Открываем словарь…';
  }
  function edit(word) {
    if (!visible()) throw Error('Открой Английский заново');
    const translations = senses(word);
    if (!Number.isSafeInteger(Number(word.id)) || !translations.length) throw Error('Для слова нужен перевод');
    closeEditor();
    openSy(`<div class="en-photo-editor"><header class="en-photo-head"><div><h2 lang="en" id="enPhotoTitle">${label(word.en)}</h2>
      ${translations.length === 1 ? `<span class="en-photo-sense">${label(translations[0])}</span>` : ''}</div>
      <button type="button" class="glass en-photo-close" data-photo-action="close" aria-label="Закрыть">${eic().x}</button></header>
      ${translations.length > 1 ? `<div class="en-photo-senses" role="group" aria-label="Значение">${translations.map((sense, index) =>
          `<button type="button" class="chip" data-sense="${index}">${label(sense)}</button>`).join('')}</div>` : ''}
      <figure class="glass en-photo-frame"><img class="en-association-image" alt="Фото для этого значения" hidden></figure>
      <div class="en-photo-choices">${button('Снять фото','camera')}${button('Из галереи','gallery')}${button('Убрать фото','remove')}${button('Сохранить','save','main')}</div>
      <input type="file" data-photo-picker="camera" accept="image/*" capture="environment" hidden>
      <input type="file" data-photo-picker="gallery" accept="image/*" hidden>
      <p class="synote" role="status"></p></div>`, sheet => {
      const lastSense = latest(word.id)?.sense;
      const draft = { owner: scope, wordId: Number(word.id), en: word.en, translations,
        sense: translations.includes(lastSense) ? lastSense : translations[0],
        form: $('.en-photo-editor',sheet), sheet, busy: false, message: '' };
      editor = draft;
      sheet.setAttribute('aria-labelledby', 'enPhotoTitle');
      syOnClose = () => forgetEditor(draft);
      for (const picker of $$('input[type="file"]', draft.form)) picker.onchange = async () => {
        const file = picker.files?.[0];
        picker.value = '';
        if (!file || editor !== draft) return;
        draft.busy = true;
        draft.message = '';
        syncEditor();
        try {
          const blob = await preparePhoto(file);
          if (editor !== draft) return;
          if (draft.preview) URL.revokeObjectURL(draft.preview);
          draft.blob = blob;
          draft.preview = URL.createObjectURL(blob);
        } catch (error) { draft.message = error.message || 'Не удалось открыть фото'; }
        finally { draft.busy = false; syncEditor(); }
      };
      draft.form.onclick = event => {
        const option = event.target.closest('[data-sense]');
        if (option && visible() && !draft.busy) {
          draft.sense = translations[Number(option.dataset.sense)];
          draft.message = '';
          syncEditor();
          return;
        }
        const action = event.target.closest('[data-photo-action]')?.dataset.photoAction;
        if (action === 'close') return closeEditor();
        if (['camera','gallery'].includes(action)) {
          return $(`[data-photo-picker="${action}"]`,draft.form).click();
        }
        if (action === 'save' || action === 'remove') void writePhoto(draft, action === 'remove');
      };
      syncEditor();
    });
  }

  async function writePhoto(draft, remove) {
    const valid = () => editor === draft && visible() && draft.owner === scope;
    if (!valid() || draft.busy || !remove && !draft.blob) return;
    const photo = { owner: draft.owner, wordId: draft.wordId, sense: draft.sense, en: draft.en,
      blob: draft.blob, updated: Date.now() };
    draft.busy = true;
    draft.message = '';
    syncEditor();
    try {
      if (remove) await removeWordPhoto(photo.owner, photo.wordId, photo.sense, valid);
      else await saveWordPhoto(photo, valid);
      if (scope === draft.owner) {
        const remaining = album.filter(item => item.wordId !== photo.wordId || item.sense !== photo.sense);
        replaceAlbum(remove ? remaining : [photo, ...remaining]);
        changed();
      }
      if (editor === draft) closeEditor();
    } catch { draft.message = 'Не удалось сохранить изменение. Попробуй ещё раз.'; }
    finally { draft.busy = false; syncEditor(); }
  }

  async function start() {
    if (!visible()) throw Error('Открой Английский заново');
    if (loading || cachedScope !== scope) await reload();
    if (!visible()) return;
    if (!album.length) {
      const help = $('#egBody [data-photo-help]');
      if (help) {
        help.textContent = failure || 'Нажми камеру рядом со словом и сохрани первое фото';
        help.hidden = false;
        const firstCamera = $('#egBody [data-practice-action="word-photo"]');
        const target = !failure && firstCamera || help;
        target.scrollIntoView({ block: 'center' });
        if (target === firstCamera) target.focus({ preventScroll: true });
      }
      return;
    }
    const cards = [...album];
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    round = { owner: scope, cards, index: 0, correct: 0, draft: '', result: null, busy: false, graded: new Set() };
    go('enphoto');
    review?.querySelector('input[name="answer"]')?.focus({ preventScroll: true });
  }
  function finish() { round = null; review = null; }
  function drawReview() {
    if (!review || !review.isConnected) return;
    const session = round;
    if (!session || session.owner !== scope || !visible()) {
      review.innerHTML = moreEmpty(session ? 'Открываем словарь…' : 'Добавь фото к слову в словаре');
      return;
    }
    const photo = session.cards[session.index];
    if (!photo) {
      review.innerHTML = `<div class="glass ezhero"><b>Верно ${session.correct} из ${session.cards.length}</b></div>${button('К словарю','back','main')}`;
      return;
    }
    const result = session.result, letters = letterCount(photo.en);
    review.innerHTML = `<div class="en-photo-prompt"><span><b>Напиши слово по-английски</b>
      <small>${session.index + 1} / ${session.cards.length}</small></span>
      <i class="en-photo-progress" aria-hidden="true" style="--progress:${session.index * 100 / session.cards.length}%"></i></div>
      <figure class="glass en-photo-frame">${photoImage(urlFor(photo),'Твоя фотоассоциация')}</figure>
      ${result ? `<div class="en-photo-result glass"><span role="status">${result.correct ? 'Верно' : result.revealed ? 'Ответ' : 'Неверно'}</span>
        <b lang="en">${label(photo.en)}</b><span>${label(photo.sense)}</span>
        ${canSpeak() ? button('Послушать','speak') : ''}</div>${button('Дальше','next','main')}` : `
      <form><label class="glass en-photo-field">
        <input name="answer" lang="en" aria-label="Слово по-английски" title="Букв в ответе: ${letters}" placeholder="Слово"
          value="${label(session.draft)}" maxlength="140" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done">
        <span class="en-photo-slots" aria-hidden="true">${'<i></i>'.repeat(letters)}</span></label>
        <div class="en-photo-answer-actions"><button class="btn main" type="submit">Проверить</button>
        ${button('Показать ответ','reveal')}</div><p class="synote" data-photo-notice role="status"></p></form>`}`;
    const form = $('form', review);
    if (!form) return;
    const input = form.elements.answer;
    const slots = $$('.en-photo-slots i', form);
    let composing = false;
    const syncAnswer = () => {
      session.draft = input.value;
      const entered = letterCount(session.draft);
      slots.forEach((slot, index) => slot.classList.toggle('on', index < entered));
      $('button[type="submit"]',form).disabled = !session.draft.trim();
    };
    input.oncompositionstart = () => { composing = true; };
    input.oncompositionend = () => { composing = false; syncAnswer(); };
    input.oninput = syncAnswer;
    form.onsubmit = event => { event.preventDefault(); if (!composing) void answer(false); };
    syncAnswer();
  }
  async function answer(revealed) {
    const session = round;
    if (!session || session.result || session.busy || !visible() || !review?.isConnected) return;
    const typed = wordAnswer(session.draft);
    if (!revealed && !typed) return;
    const photo = session.cards[session.index];
    const correct = !revealed && typed === wordAnswer(photo.en);
    const note = $('[data-photo-notice]', review);
    session.busy = true;
    for (const control of $$('form input, form button', review)) control.disabled = true;
    try {
      if (!session.graded.has(photo.wordId)) {
        await command('words.photoReview', { id: photo.wordId, know: correct });
        session.graded.add(photo.wordId);
      }
      session.result = { correct, revealed };
      if (correct) session.correct++;
      if (round === session) drawReview();
    } catch {
      if (note?.isConnected) {
        note.textContent = 'Повтор не записался. Попробуй ещё раз.';
        for (const control of $$('form input, form button', review)) control.disabled = false;
        $('button[type="submit"]', review).disabled = !typed;
      }
    } finally { session.busy = false; }
  }
  function bindReview(screen) {
    review = $('.en-photo-review', screen);
    if (!review) return;
    drawReview();
    review.onclick = event => {
      const action = event.target.closest('[data-photo-action]')?.dataset.photoAction;
      if (action === 'back') return pop();
      if (!round || !visible()) return;
      if (action === 'reveal') void answer(true);
      if (action === 'speak') void command('audio.speak', { text: round.cards[round.index].en }).catch(() => {});
      if (action === 'next' && round.result) {
        round.index++;
        round.result = null;
        round.draft = '';
        drawReview();
        review?.querySelector('input[name="answer"]')?.focus({ preventScroll: true });
      }
    };
  }
  return {
    setOwner, edit, start, finish, bindReview, closeEditor,
    empty: () => visible() && cachedScope === scope && !failure && !album.length,
    has: id => !!latest(id),
    deckImage(word) {
      const photo = latest(word?.id);
      return photo && photo.en === word.en && senses(word).includes(photo.sense)
        ? { src: urlFor(photo), sense: photo.sense } : null;
    },
  };
}
