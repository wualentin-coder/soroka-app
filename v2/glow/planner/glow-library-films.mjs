import { getModuleHost } from './runtime-session.js';
import { createRecords, libraryLease, newId, openExternal, palette, records, refreshLibraryScreen, rowId, safeURL, saveRecord, titleOf } from './glow-library-store.mjs';
import { confirmMore } from './glow-more-ui.mjs';
import { imageLoading, imageShown, warmImages } from './glow-images.mjs';

/* Обложка прототипа. Уже показанная обложка рисуется сразу целиком (без названия-заглушки и без ленивой загрузки). */
const posterShapes = { sun: '<i class="ps sun"></i><i class="ps hz"></i>', wave: '<i class="ps wave"></i><i class="ps wave w2"></i>',
  dune: '<i class="ps dune"></i><i class="ps dune d2"></i><i class="ps sun s2"></i>',
  grid: '<i class="ps grid"></i><i class="ps sun s3"></i>', ring: '<i class="ps ring"></i><i class="ps ring r2"></i>' };
poster = (f, cls = '') => {
  const shown = imageShown(f.img);
  const img = f.img ? `<img class="pimg" src="${esc2(f.img)}" alt="" ${imageLoading(f.img)} referrerpolicy="no-referrer" draggable="false"
    onload="glowImageShown(this)" onerror="glowImageFailed(this)">` : '';
  return `<span class="poster-art ${cls}${shown ? ' has-img' : ''}" style="--p1:${f.p[0]};--p2:${f.p[1]}">${posterShapes[f.sh] || ''}<span class="pt">${esc2(f.t)}</span><span class="py">${f.y}</span>${img}</span>`;
};

const status = { want: 'Хочу посмотреть', watching: 'Смотрю', done: 'Посмотрел', dropped: 'Бросил' };
const phase = Object.fromEntries(Object.entries(status).map(([key, value]) => [value, key]));
const imdbId = value => String(value || '').match(/(?:^|\/title\/)(tt\d+)(?:\/|$)/)?.[1] || '';
const cartoon = genre => /мульт|анимац|аниме|\b(?:animation|animated|cartoons?)\b/i.test(genre);
const seasonSelection = new Map();
const candidateIds = new Map();
let searchVersion = 0;
let marathonsLoaded = false;
let marathonsPending;
let marathonsRevision = 0;
let marathonDraft;
let editingMarathon = null;
const storyOrders = new Map();
let lookupOwner;

function movieGenres(row) {
  const genres = Array.isArray(row.genres) ? row.genres : [];
  const tags = Array.isArray(row.tags) ? row.tags : [];
  return [...new Set([row.genre, ...genres, ...tags].filter(Boolean))];
}

function catalogueItem(row) {
  return { i: imdbId(row.imdbUrl), t: titleOf(row), y: Number(row.year) || '', s: row.kind === 'series', a: movieGenres(row).some(cartoon),
    g: esc2(row.genre || ''), img: safeURL(row.poster || row.coverPath), kp: Number(row.kpRating ?? row.kinopoiskRating) || 0,
    im: Number(row.imdbRating) || 0, why: row.why || '', record: row };
}

export function adoptMovies(snapshot) {
  const browsing = S.sub === 'savedCat' && S.cat === 'movies';
  const previousDeck = browsing ? wantDeck() : [];
  const previousTop = previousDeck[S.deck % previousDeck.length]?.id;
  FILMS.splice(0, FILMS.length, ...(snapshot?.saved.movies || []).filter(row => !row.skipped).map(record => {
    const row = record;
    const c = catalogueItem(row);
    applyFilmCard(c, filmCards.get(row.id)?.data);
    const series = watchGrid(record);
    return { ...c, id: rowId(record.id), st: phase[row.status] || 'want', k: kindOf(c), p: palette,
      sh: 'ring', bm: !!row.pinned, r: Math.min(10, Math.max(0, Number(row.rating) || 0)), rev: row.review || '',
      desc: row.plot || row.hook || row.description, d: row.minutes > 0 ? Number(row.minutes) + ' мин' : '', series, record };
  }));
  if (!snapshot) { deckRanks.clear(); S.deck = 0; }
  else if (previousTop) {
    const deck = wantDeck();
    const position = deck.findIndex(film => film.id === previousTop);
    S.deck = position >= 0 ? position : S.deck % Math.max(1, deck.length);
  }
  CATF.splice(0, CATF.length, ...FILMS.filter(film => film.i));
  // Сначала «Хочу» (колода), затем «Смотрю» и остальное — чтобы обложки были в кэше до первого показа.
  const order = { want: 0, watching: 1, done: 2 };
  warmImages([...FILMS].sort((a, b) => (order[a.st] ?? 3) - (order[b.st] ?? 3)).slice(0, 400).map(film => film.img));
  if (!snapshot) {
    MARATHONS.length = RECO.length = FR.length = 0;
    S.rpicks = [];
    S.rgone.clear();
    S.mnew = { t: '', items: [] };
    S.marArrival = null;
    marathonsLoaded = false;
    marathonsPending = marathonDraft = editingMarathon = null;
    storyOrders.clear();
    candidateIds.clear();
    findCache.clear();
    addedHere.clear();
    seasonSelection.clear();
    scheduleCache.clear();
    seriesFilled.clear();
    filmCards.clear();
    lookupOwner = null;
    if ($('#fsheet').classList.contains('on')) closeFS();
  }
}
CATF.length = RECO.length = MARATHONS.length = FR.length = 0;
async function movieCall(operation, data = {}) {
  const lease = libraryLease();
  lookupOwner ||= getModuleHost('movies').catch(error => { lookupOwner = null; throw error; });
  const host = await lookupOwner;
  const result = await host.request(operation, data);
  if (!host.isCurrent() || lease !== libraryLease() || !result || result.error) throw Error('movie_provider');
  return result;
}

function match(candidate) {
  const existing = Number(candidate.record?.existing);
  return records('movies').find(row => (existing > 0 && row.id === 'movie:' + existing) || (candidate.i && imdbId(row.imdbUrl) === candidate.i) ||
    ((!row.kind || (row.kind === 'series') === candidate.s) && (!imdbId(row.imdbUrl) || !candidate.i) &&
      norm(row.title || '') === norm(candidate.t) && (!row.year || !candidate.y || row.year === candidate.y)));
}
function visibleMatch(candidate) {
  const row = match(candidate);
  return row && !row.skipped ? row : null;
}
function movieFields(candidate) {
  const row = candidate.record;
  const [genre = '', ...tags] = movieGenres(row);
  return {
    title: candidate.t, year: candidate.y || undefined, kind: candidate.s ? 'series' : 'movie', originalTitle: row.originalTitle || '',
    genre, tags, description: row.why || '', imdbUrl: row.imdbUrl || '', kinopoiskUrl: row.kpUrl || '',
    kinopoiskRating: candidate.kp, imdbRating: candidate.im, coverPath: safeURL(row.poster || row.coverPath),
    ...(row.director ? { director: row.director } : {}), ...(row.countries?.length ? { countries: row.countries } : {}),
    ...(row.minutes > 0 ? { minutes: row.minutes } : {}), ...(row.plot ? { plot: row.plot } : {}),
    ...(row.cast?.length ? { cast: row.cast } : {}), ...(row.infoReady ? { infoReady: true } : {}),
  };
}
async function saveCandidate(candidate, stage, control) {
  const row = candidate.record;
  const existing = match(candidate);
  const key = candidate.i || candidate.t + candidate.y;
  if (!candidateIds.has(key)) candidateIds.set(key, newId());
  control.disabled = true;
  const id = await saveRecord('movies', existing?.id || candidateIds.get(key), target => {
    if (!existing) Object.assign(target, movieFields(candidate));
    target.status = status[stage];
    target.skipped = stage === 'dropped';
  }, { create: !existing });
  control.disabled = false;
  if (id) { candidateIds.delete(key); sfx('pick'); buzz(8); }
  return id;
}

// ── Добавление фильма: поиск по своей коллекции и каталогу, предпросмотр, быстрое добавление ──
// Своё находится сразу; каталог — с видимым процессом (свет по строке поиска и заготовки строк),
// ответы запоминаются на время сессии. Нажатие на найденное открывает предпросмотр карточки
// в том же окне; «+» и кнопки статуса отмечают сразу, сохранение идёт следом.
const rawFind = openFS;
const findCache = new Map();
const addedHere = new Set();
const candidateKey = c => c.i || norm(c.t) + c.y;
const findState = { term: '', status: 'idle', candidates: [], note: '', slow: false, byTitle: false };
let slowTimer;
const fsMotion = () => !reduce && !sysReduce && document.documentElement.dataset.glowRelease !== 'true';
openFS = mode => {
  searchVersion++;
  closePreview(false);
  rawFind(mode);
  Object.assign(findState, { term: '', status: 'idle', candidates: [], note: '', slow: false, byTitle: false });
  setSearching(false);
  $('#fsres').candidates = null;
  $('#fsres').replaceChildren();
};
function searchLabel() { return $('#fsheet .fsh .search'); }
function setSearching(on) {
  const label = searchLabel();
  if (!label) return;
  if (!$('.fslight', label)) label.insertAdjacentHTML('beforeend', '<span class="fslight" aria-hidden="true"></span>');
  label.toggleAttribute('data-searching', on);
}
const skeleton = () => `<div class="fsk" aria-hidden="true">${'<div class="fskr"><i></i><span><b></b><b></b><b></b></span></div>'.repeat(3)}</div>`;
function catalogRow(c, index) {
  const added = !!visibleMatch(c);
  return fsRow({ ...catFilm(c), i: String(index), s: c.s }, false)
    .replace('<div class="fsr" ', `<div class="fsr fscat" data-pick="${index}" role="button" tabindex="0" aria-label="Подробнее: ${esc2(c.t)}" `)
    .replace(/<button class="fadd"/, added ? '<button class="fadd done" disabled' : '<button class="fadd"')
    .replace(/(<button class="fadd done" disabled[^>]*>)[\s\S]*?(<\/button>)/, `$1${ic.check}$2`);
}
function renderFind({ animate = false } = {}) {
  const box = $('#fsres');
  const { term, status: state, candidates, note, slow } = findState;
  const key = norm(term);
  const savedMatches = new Set(candidates.filter(c => !addedHere.has(candidateKey(c))).map(c => visibleMatch(c)?.id).filter(Boolean));
  const terms = key.split(/[^\p{L}\p{N}]+/u).filter(word => word.length > 2);
  const mine = key ? FILMS.filter(film => norm(film.t).includes(key) || norm(film.record?.originalTitle || '').includes(key)) : [];
  const plotSearch = !mine.length && !findState.byTitle;
  const shown = new Set(mine.map(f => f.record.id));
  for (const film of FILMS) {
    if (!key || shown.has(film.record.id)) continue;
    const plot = norm([film.record.plot, film.record.hook, film.record.description].filter(Boolean).join(' '));
    if (savedMatches.has(film.record.id) || (plotSearch && mine.length < 6 && terms.length && terms.every(word => plot.includes(word)))) {
      mine.push(film);
      shown.add(film.record.id);
    }
  }
  let html = mine.length ? `<div class="fsl">В коллекции</div>${mine.map(f => fsRow(f, true)).join('')}` : '';
  if (term.length >= 2) {
    const label = `<div class="fsl fslc">Каталог${state === 'searching' ? `<span class="fsdots" aria-hidden="true"><i></i><i></i><i></i></span>` : ''}</div>`;
    if (state === 'searching') html += label + (slow ? '<p class="fsnote" role="status">Ищу по описанию…</p>' : '') + skeleton();
    else if (state === 'error') html += label + '<div class="fsempty" role="status">Каталог не ответил<button type="button" class="btn glass" data-fsretry>Повторить</button></div>';
    else if (state === 'done') {
      // Уже сохранённое раньше видно в «В коллекции»; добавленное сейчас остаётся с галочкой.
      const rows = candidates.map((c, index) => !visibleMatch(c) || addedHere.has(candidateKey(c)) ? catalogRow(c, index) : '').join('');
      if (rows || !mine.length) html += label + (rows || `<div class="fsempty" role="status">${esc2(candidates.length ? 'Всё найденное уже в коллекции' : note || 'Ничего не нашлось')}</div>`);
    }
  }
  box.innerHTML = html;
  box.candidates = candidates;
  if (animate && fsMotion()) $$('.fscat', box).forEach((row, index) => row.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
    { duration: 380, delay: index * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
}
async function runFind(term, version) {
  const lease = libraryLease();
  const cached = findCache.get(norm(term));
  if (cached) { Object.assign(findState, { status: 'done', ...cached }); setSearching(false); renderFind({ animate: true }); return; }
  Object.assign(findState, { status: 'searching', slow: false });
  setSearching(true);
  renderFind();
  clearTimeout(slowTimer);
  slowTimer = setTimeout(() => { if (version === searchVersion && findState.status === 'searching') { findState.slow = true; renderFind(); } }, 3500);
  try {
    const answer = await movieCall('movie_find', { query: term.slice(0, 500) });
    if (version !== searchVersion || lease !== libraryLease() || !$('#fsheet').classList.contains('on')) return;
    const candidates = (answer.found || []).filter(item => item?.title).map(catalogueItem);
    const page = { candidates, note: answer.note || '', byTitle: answer.byTitle === true };
    findCache.set(norm(term), page);
    if (findCache.size > 40) findCache.delete(findCache.keys().next().value);
    Object.assign(findState, { status: 'done', ...page });
  } catch {
    if (version !== searchVersion || lease !== libraryLease()) return;
    Object.assign(findState, { status: 'error', candidates: [] });
  }
  clearTimeout(slowTimer);
  setSearching(false);
  renderFind({ animate: true });
}
let searchDelay;
function onFindInput(input, immediate = false) {
  clearTimeout(searchDelay);
  clearTimeout(slowTimer);
  const term = input.value.trim();
  const version = ++searchVersion;
  closePreview(false);
  Object.assign(findState, { term, status: term.length >= 2 ? 'searching' : 'idle', candidates: [], note: '', slow: false, byTitle: false });
  setSearching(term.length >= 2);
  if (term.length < 2) { renderFind(); return; }
  if (findCache.has(norm(term))) { void runFind(term, version); return; }
  renderFind();
  searchDelay = setTimeout(() => void runFind(term, version), immediate ? 0 : 380);
}
$('#fsq').oninput = event => onFindInput(event.currentTarget);
$('#fsq').addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); onFindInput(event.currentTarget, true); } });

// Добавление: отметка сразу, сохранение следом; не вышло — отметка снимается.
async function addCandidate(candidate, stage, control) {
  const done = () => { control.classList.add('done'); control.disabled = true; control.innerHTML = ic.check; control.setAttribute('aria-label', 'Добавлено'); };
  const undo = () => { control.classList.remove('done'); control.disabled = false; control.innerHTML = ic.plus; control.setAttribute('aria-label', `Добавить в «Хочу»: ${candidate.t}`); };
  done();
  addedHere.add(candidateKey(candidate));
  if (fsMotion()) control.animate([{ transform: 'scale(.8)' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)' });
  sfx('pick'); buzz(8);
  const id = await saveCandidate(candidate, stage, { set disabled(value) {} });
  if (!id) { addedHere.delete(candidateKey(candidate)); undo(); toast('Не удалось добавить'); }
  return id;
}
$('#fsres').addEventListener('pointerdown', event => { if (event.target.closest('.fadd')) event.preventDefault(); }, true);
$('#fsres').addEventListener('click', event => {
  if (event.target.closest('[data-fsretry]')) { event.stopImmediatePropagation(); onFindInput($('#fsq'), true); return; }
  const add = event.target.closest('[data-addc]');
  const pick = event.target.closest('[data-pick]');
  const candidates = $('#fsres').candidates || [];
  if (add) {
    event.stopImmediatePropagation();
    const candidate = candidates[Number(add.dataset.addc)];
    if (candidate && !add.disabled) void addCandidate(candidate, 'want', add);
    return;
  }
  if (pick) {
    event.stopImmediatePropagation();
    const candidate = candidates[Number(pick.dataset.pick)];
    if (candidate) openPreview(candidate, pick);
  }
}, true);
$('#fsres').addEventListener('keydown', event => {
  const saved = event.target.closest?.('[data-open]');
  if (saved && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); saved.click(); return; }
  const pick = event.target.closest?.('[data-pick]');
  if (pick && (event.key === 'Enter' || event.key === ' ') && event.target === pick) { event.preventDefault(); pick.click(); }
});

// Предпросмотр карточки в окне поиска.
function previewHTML(c) {
  const row = c.record || {};
  const saved = visibleMatch(c);
  const facts = [c.y, (row.genres?.length ? row.genres : movieGenres(row)).slice(0, 2).join(', '), c.s ? 'сериал' : row.minutes ? row.minutes + ' мин' : '',
    (row.countries || []).slice(0, 2).join(', ')].filter(Boolean).join(' · ');
  const cast = (row.cast || []).slice(0, 6);
  const plot = row.plot || row.why || '';
  const film = { ...catFilm(c), s: c.s };
  return `<div class="fpvh"><button type="button" class="ib glass" data-pvback aria-label="Назад к поиску">${ic.back}</button></div>
    <div class="fpvs">
      <div class="fpvhero"><i class="fpvbg" style="--p1:${film.p[0]};--p2:${film.p[1]}">${film.img ? `<img src="${esc2(film.img)}" alt="" referrerpolicy="no-referrer">` : ''}</i>
        <span class="fpvp">${poster(film, 'big')}</span></div>
      <h2 class="fpvt">${esc2(c.t)}</h2>
      ${row.originalTitle && norm(row.originalTitle) !== norm(c.t) ? `<p class="fpvo">${esc2(row.originalTitle)}</p>` : ''}
      ${facts ? `<p class="fpvf">${esc2(facts)}</p>` : ''}
      <div class="fpvr">${rchips(film)}</div>
      ${row.director || cast.length || plot ? `<div class="glass finfo fpvi">
        ${row.director ? `<div class="frow"><small>${/,/.test(row.director) ? 'Режиссёры' : 'Режиссёр'}</small><b>${esc2(row.director)}</b></div>` : ''}
        ${cast.length ? `<div class="frow"><small>В ролях</small></div><div class="fcast">${cast.map(name => `<span class="fperson">${esc2(name)}</span>`).join('')}</div>` : ''}
        ${plot ? `<p class="fplot open">${esc2(plot)}</p>` : ''}
      </div>` : ''}
    </div>
    <div class="fpva" data-pvactions>${saved ? previewSaved(saved) : `<button type="button" class="btn main" data-pvadd="want">Хочу посмотреть</button>
      <div class="fpva2"><button type="button" class="btn glass" data-pvadd="watching">Смотрю</button><button type="button" class="btn glass" data-pvadd="done">Посмотрел</button></div>`}</div>`;
}
function previewSaved(record) {
  return `<div class="fpvdone"><span>${ic.check}${esc2(record.status || 'В коллекции')}</span><button type="button" class="btn main" data-pvopen="${rowId(record.id)}">Открыть карточку</button></div>`;
}
let previewCandidate = null;
function openPreview(candidate, from) {
  const sheet = $('#fsheet');
  let view = $('#fpv');
  if (!view) { sheet.insertAdjacentHTML('beforeend', '<div class="fpv" id="fpv" role="region" aria-label="Предпросмотр фильма"></div>'); view = $('#fpv'); bindPreview(view); }
  previewCandidate = candidate;
  view.innerHTML = previewHTML(candidate);
  if (candidate.record?.infoReady === false && candidate.i) {
    movieCall('movie_find', {query: candidate.record.imdbUrl}).then(answer => {
      const details = answer.found?.find(row => imdbId(row.imdbUrl) === candidate.i && row.infoReady);
      if (!details || previewCandidate !== candidate) return;
      Object.assign(candidate, catalogueItem({...details, title:candidate.t, why:candidate.why}));
      const fresh = document.createElement('template');
      fresh.innerHTML = previewHTML(candidate);
      for (const selector of ['.fpvf', '.fpvr', '.fpvi']) {
        const next = fresh.content.querySelector(selector), current = view.querySelector(selector);
        if (next && current) current.replaceWith(next);
        else if (next) view.querySelector('.fpvs').append(next);
      }
    }).catch(() => {});
  }
  $('#fsq').blur(); kbShow(false);
  sheet.classList.add('pv');
  view.scrollTop = 0;
  view.querySelector('[data-pvback]').focus({ preventScroll: true });
  if (fsMotion()) {
    view.animate([{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.19,1,.22,1)' });
    const box = from?.querySelector('.fsp')?.getBoundingClientRect(), target = $('.fpvp', view)?.getBoundingClientRect();
    if (box && target?.width) $('.fpvp', view).animate([{ transform: `translate(${box.left - target.left}px,${box.top - target.top}px) scale(${box.width / target.width})`, transformOrigin: '0 0' },
      { transform: 'none', transformOrigin: '0 0' }], { duration: 480, easing: 'cubic-bezier(.19,1,.22,1)' });
    $$('.fpvt,.fpvo,.fpvf,.fpvr,.fpvi,.fpva', view).forEach((node, index) => node.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
      { duration: 420, delay: 80 + index * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  }
  sfx('tick'); buzz(5);
}
function closePreview(animate = true) {
  const sheet = $('#fsheet'), view = $('#fpv');
  if (!sheet?.classList.contains('pv')) return;
  const candidate = previewCandidate;
  previewCandidate = null;
  const end = () => {
    sheet.classList.remove('pv');
    renderFind();
    if (sheet.classList.contains('on') && candidate) {
      const index = findState.candidates.findIndex(row => candidateKey(row) === candidateKey(candidate));
      const target = $('#fsres [data-pick="' + index + '"]') || $('#fsq');
      target.focus({ preventScroll: true });
    }
  };
  if (animate && fsMotion() && view) view.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(40px)' }], { duration: 220, easing: 'cubic-bezier(.4,0,1,1)' }).onfinish = end;
  else end();
}
function bindPreview(view) {
  view.addEventListener('click', async event => {
    if (event.target.closest('[data-pvback]')) { closePreview(); return; }
    const open = event.target.closest('[data-pvopen]');
    if (open) { closeFS(); openFilm(open.dataset.pvopen); return; }
    const add = event.target.closest('[data-pvadd]');
    const candidate = previewCandidate;
    if (!add || !candidate) return;
    const actions = $('[data-pvactions]', view);
    const stage = add.dataset.pvadd;
    addedHere.add(candidateKey(candidate));
    const previewButtons = actions.innerHTML;
    actions.innerHTML = `<div class="fpvdone"><span>${ic.check}${esc2(status[stage])}</span><button type="button" class="btn main" disabled>Открыть карточку</button></div>`;
    if (fsMotion()) actions.animate([{ opacity: .4, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    sfx('pick'); buzz([10, 30, 10]);
    const id = await saveCandidate(candidate, stage, { set disabled(value) {} });
    if (previewCandidate !== candidate || !actions.isConnected) return;
    if (!id) { addedHere.delete(candidateKey(candidate)); toast('Не удалось добавить'); actions.innerHTML = previewButtons; return; }
    const saved = records('movies').find(row => row.id === id);
    if (saved) actions.innerHTML = previewSaved(saved);
  });
}
$('#fsheet').addEventListener('keydown', event => { if (event.key === 'Escape' && $('#fsheet').classList.contains('pv')) { event.stopImmediatePropagation(); closePreview(); } }, true);

const scheduleCache = new Map();
const releaseDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' });
const releaseLong = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const releaseShort = new Intl.DateTimeFormat('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'short' });

function releaseEpisodes(record) {
  const cached = scheduleCache.get(record.id);
  const source = cached?.schedule ?? (record.nextEpisode ? [record.nextEpisode] : []);
  const valid = source.filter(ep => ep && Number.isInteger(ep.season) && ep.season > 0 &&
    Number.isInteger(ep.episode) && ep.episode > 0 && (!ep.date ||
      /^\d{4}-\d{2}-\d{2}$/.test(ep.date) && Number.isFinite(Date.parse(ep.date))));
  const groups = new Map();
  for (const ep of valid) {
    if (!groups.has(ep.season)) groups.set(ep.season, []);
    groups.get(ep.season).push(ep);
  }
  const announced = [];
  for (const [number, rows] of groups) {
    const [ep] = rows;
    // Безымянная SxxE01 без даты часто служит единственной записью для будущего сезона.
    if (rows.length === 1 && ep.episode === 1 && !ep.date && !ep.title?.trim() &&
        !cached?.dubs?.some(d => d.season === number && d.episode === 1) &&
        !record.episodes?.some(s => s.n === number && s.seen?.includes(1))) {
      announced.push(number);
      groups.delete(number);
    }
  }
  return { seasons:groups, episodes:[...groups.values()].flat(), announced:announced.sort((a,b)=>a-b) };
}

function isReleased(ep, today, dubbed) {
  return (ep.date && ep.date <= today) || dubbed.has(ep.season + ':' + ep.episode);
}

function watchGrid(record) {
  if (record.kind !== 'series') return null;
  const progress = record.episodes || [];
  const catalog = scheduleCache.get(record.id);
  const today = releaseDay.format(new Date());
  const dubbed = new Set((catalog?.dubs || []).map(ep => ep.season + ':' + ep.episode));
  const rows = new Map();
  function add(n, episode, released) {
    if (!rows.has(n)) rows.set(n, new Map());
    rows.get(n).set(episode, released);
  }
  if (!catalog?.schedule?.length) {
    for (const season of progress) {
      if (!Number.isInteger(season.count) || season.count < 1 || season.count > 200) continue;
      const seen = new Set(season.seen || []);
      // Пока расписание загружается, старый счётчик не подтверждает выход каждой серии внутри диапазона.
      for (let i=1; i<=season.count; i++) add(season.n, i, seen.has(i) || !!catalog?.error);
    }
  }
  for (const ep of releaseEpisodes(record).episodes) add(ep.season, ep.episode, isReleased(ep, today, dubbed));
  const seasons = [...rows].sort(([a],[b]) => a-b).map(([n, entries]) => {
    const numbers = [...entries.keys()].sort((a,b) => a-b);
    const available = numbers.filter(i => entries.get(i));
    const seen = (progress.find(season => season.n === n)?.seen || []).filter(i => entries.get(i));
    return { n, count:numbers.length, numbers, available, seen };
  });
  if (!seasons.length) return null;
  const cur = Math.max(0, seasons.findIndex(s => s.n === seasonSelection.get(record.id)));
  return { seasons, cur, eps:seasons.map(s => s.count), seen:seasons.map(s => s.seen.length) };
}

function releaseSchedule(f) {
  const cached = scheduleCache.get(f.record.id);
  const {seasons, episodes, announced} = releaseEpisodes(f.record);
  const today = releaseDay.format(new Date());
  const heading = '<h2>График выхода</h2>';
  const announcements = announced.map(n => `<div class="glass er-announced"><b>Сезон ${n}</b><span>Анонсирован · дата неизвестна</span></div>`).join('');
  if (!episodes.length) {
    if (announcements) return `<section class="film-release"><header class="er-heading">${heading}</header>${announcements}</section>`;
    const message = cached?.schedule ? 'Даты серий пока не объявлены.' : cached?.error ? 'Расписание пока недоступно.' : 'Загружаем расписание…';
    return `<section class="film-release"><header class="er-heading">${heading}</header><div class="glass er-hero">${message}</div></section>`;
  }
  const studios = new Map();
  for (const d of cached?.dubs || []) {
    const name = dubStudios.find(([key]) => key === d.studio)?.[1];
    const key = d.season + ':' + d.episode;
    if (!studios.has(key)) studios.set(key, []);
    if (name) studios.get(key).push(name);
  }
  const numbers = [...seasons.keys()].sort((a,b) => b-a);
  const released = ep => isReleased(ep, today, studios);
  const next = episodes.filter(ep => ep.date && !released(ep)).sort((a,b) => a.date.localeCompare(b.date) || a.season-b.season || a.episode-b.episode)[0];
  const season = next?.season ?? numbers[0];
  const ordered = n => seasons.get(n).slice().sort((a,b) => a.episode-b.episode);
  const current = ordered(season);
  const aired = current.filter(released);
  const chevron = '<i class="er-chev" aria-hidden="true"></i>';
  const fmt = (date, formatter) => formatter.format(new Date(date+'T12:00:00Z'));
  const row = ep => {
    const dubs = studios.get(ep.season+':'+ep.episode);
    const detail = [ep === next ? 'Следующая серия' : '', dubs?.length ? 'Озвучка · '+dubs.join(', ') : ''].filter(Boolean).join(' · ');
    const confirmedEarly = dubs && (!ep.date || ep.date > today);
    return `<div class="er-row${released(ep) ? ' er-pastrow' : ep === next ? ' er-next' : ''}"><span class="er-num">${String(ep.episode).padStart(2,'0')}</span>
      <div class="er-name">${esc2(ep.title || 'Серия '+ep.episode)}${detail ? '<small class="er-sub">'+esc2(detail)+'</small>' : ''}</div>
      <span class="er-when">${confirmedEarly ? 'Вышла' : ep.date ? '<time datetime="'+ep.date+'">'+fmt(ep.date,releaseShort)+'</time>' : 'Без даты'}</span></div>`;
  };
  const days = next ? Math.round((Date.parse(next.date)-Date.parse(today))/86400000) : 0;
  const hero = next ? `<div class="er-hero-main"><div><p class="er-kicker"><i class="er-dot"></i>Следующая · ${next.episode} серия</p>
      <h3>${esc2(next.title || 'Серия '+next.episode)}</h3><p class="er-date">${fmt(next.date,releaseLong)}</p></div>
      ${days ? '<div class="er-count"><b>'+days+'</b><small>'+filmPlural(days,'день','дня','дней')+' до выхода</small></div>' : ''}</div>` : '<p class="er-date">Дата следующей серии пока неизвестна.</p>';
  const last = current.at(-1);
  const lastDate = last.date && !released(last) && last !== next ? '<span>До '+fmt(last.date,releaseShort)+'</span>' : '';
  const progress = cached?.schedule ? `<div class="er-progress"><i style="width:${100*aired.length/current.length}%"></i></div><div class="er-facts"><span>Вышло ${aired.length} из ${current.length}</span>${lastDate}</div>` : '';

  return `<section class="film-release"><header class="er-heading">${heading}<span class="er-season">Сезон ${season}</span></header>
    <div class="glass er-hero">${hero}${progress}</div>
    <details open class="glass er-list"><summary>Сезон ${season}<span class="er-span">${current.length} ${filmPlural(current.length,'серия','серии','серий')}${chevron}</span></summary>
      ${current.map(row).join('')}</details>
    ${numbers.filter(n=>n!==season).map(n=>'<details class="glass er-past"><summary>Сезон '+n+'<span class="er-span">'+seasons.get(n).length+' '+filmPlural(seasons.get(n).length,'серия','серии','серий')+chevron+'</span></summary>'+ordered(n).map(row).join('')+'</details>').join('')}${announcements}</section>`;
}
function refreshReleaseSchedule(f) {
  const current = filmScreen(f)?.querySelector('.film-release');
  if (current) current.outerHTML = releaseSchedule(f);
}

const filmGridBinding = bindFilms;
bindFilms = screen => {
  filmGridBinding(screen);
  screen.removeEventListener('click', screen._bmH, true);
  const $deck = $('#deck', screen);
  const saveWatching = async (film, card) => {
    if (!film || card?.dataset.saving || $deck.matches('.flying, .shuf')) return;
    if (card) card.dataset.saving = '1';
    const control = $('[data-watch]', screen);
    control.disabled = true;
    control.textContent = 'Сохраняю…';
    const end = { translate: '65px 0' };
    if (fadeFilmContent()) end.opacity = .25;
    const flight = card && !reduce && !sysReduce ? card.animate([{}, end], { duration: 240 }) : null;
    const ok = await saveRecord('movies', film.record.id, target => { target.status = status.watching; });
    flight?.cancel();
    control.disabled = false;
    control.textContent = 'Смотреть';
    if (card) delete card.dataset.saving;
    if (ok) { sfx('pick'); toast('Перенесено в «Смотрю»'); }
    else card?.style.removeProperty('transform');
  };
  $('[data-watch]', screen).onclick = () => {
    const top = $('.dcard[data-k="0"]', $deck);
    if (top) void saveWatching(filmById(top.dataset.film), top);
  };
  let down;
  $deck.onpointerdown = event => {
    const card = event.target.closest('.dcard[data-k="0"]');
    down = card && !event.target.closest('[data-bm]') ? { id: event.pointerId, x: event.clientX, card } : null;
  };
  $deck.addEventListener('pointerup', event => {
    const gesture = down;
    down = null;
    if (gesture?.id !== event.pointerId || event.clientX - gesture.x <= 90) return;
    event.stopImmediatePropagation();
    gesture.card.onpointercancel?.();
    void saveWatching(filmById(gesture.card.dataset.film), gesture.card);
  }, true);
  // Capture runs before the card handler, even if pointer capture moved the target onto the card itself.
  $deck.addEventListener('pointerdown', $deck.onpointerdown, true);
  $deck.onpointerdown = null;
  $deck.addEventListener('keydown', event => {
    const card = event.target.closest('.dcard[data-k="0"]');
    if (!card || event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    void saveWatching(filmById(card.dataset.film), card);
  }, true);
  screen.addEventListener('click', screen._bmH = event => {
    const button = event.target.closest('[data-bm]');
    if (!button || !screen.contains(button)) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    const film = filmById(button.dataset.bm);
    if (button.closest('.dcard') && $deck.matches('.flying, .shuf')) return;
    if (!film || button.getAttribute('aria-busy') === 'true') return;
    const before = film.bm, pinned = !before;
    const buttons = $$('[data-bm]', screen).filter(node => node.dataset.bm === film.id);
    const mark = value => buttons.forEach(node => {
      node.classList.toggle('on', value);
      node.setAttribute('aria-pressed', String(value));
      node.setAttribute('aria-label', value ? 'Убрать из закладок' : 'В закладки');
    });
    buttons.forEach(node => node.setAttribute('aria-busy', 'true'));
    mark(pinned);
    void saveRecord('movies', film.record.id, target => { target.pinned = pinned; }).then(ok => {
      if (!ok) mark(before);
    }).finally(() => buttons.forEach(node => node.removeAttribute('aria-busy')));
  }, true);
  if (!marathonsLoaded && !marathonsPending) void loadMarathons();
  $('[data-newmar]', screen).addEventListener('click', () => { marathonDraft = null; editingMarathon = null; });
  bindDeckBackdrop(screen, $deck);
};
// За стопкой — обложка верхнего фильма во всю ширину (как задник карточки); при перетасовке
// новая плавно проступает поверх старой. Размытие у картинки, затухание — маской обёртки.
// Задник (кадр или обложка): размытие, затемнение и плавные края рисуются на холсте.
// В Android CSS-фильтры и маски внутри приложения отключены (glow-android.js — обход ошибки
// WebView), поэтому filter/mask на элементе там не работали: кадр был резким и обрывался полосой.
const BACKDROP = {
  // Кадр: сверху чёткий, книзу размывается (blurIn — где проявляется размытая копия) и растворяется.
  card: { blur: 18, dim: .72, sat: 1.15, y: .35, blurIn: [[0, 0], [.34, 0], [.7, 1]], stops: [[0, 0], [.08, 1], [.5, 1], [.74, .5], [.9, .12], [1, 0]] },
  poster: { blur: 20, dim: .72, sat: 1.25, y: .22, stops: [[0, 0], [.09, 1], [.42, 1], [.68, .55], [.86, .15], [1, 0]] },
  deck: { blur: 18, dim: .74, sat: 1.15, y: .4, blurIn: [[0, 0], [.4, 0], [.78, 1]], stops: [[0, 0], [.12, 1], [.72, 1], [1, 0]] },
  deckPoster: { blur: 22, dim: .72, sat: 1.3, y: .3, stops: [[0, 0], [.14, 1], [.72, 1], [1, 0]] },
};
const backdropImages = new Map();
function backdropImage(url) {
  let task = backdropImages.get(url);
  if (!task) {
    task = new Promise((resolve, reject) => {
      const image = new Image();
      image.referrerPolicy = 'no-referrer';
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    task.catch(() => backdropImages.delete(url));
    backdropImages.set(url, task);
    if (backdropImages.size > 40) backdropImages.delete(backdropImages.keys().next().value);
  }
  return task;
}
async function paintBackdrop(holder, url, kind) {
  const look = BACKDROP[kind] || BACKDROP.card;
  const image = await backdropImage(url);
  await image.decode?.().catch(() => {});
  for (let tries = 0; !holder.clientWidth && tries < 30 && holder.isConnected; tries++) await new Promise(next => requestAnimationFrame(next));
  if (!holder.isConnected) return;
  // Чёткому кадру нужна полная плотность пикселей; полностью размытому хватает половины.
  const scale = look.blurIn ? Math.min(2, devicePixelRatio || 1) : .5;
  const width = Math.max(120, Math.round(holder.clientWidth * scale)), height = Math.max(90, Math.round(holder.clientHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const blur = look.blur * scale, pad = blur * 2.5;
  const ratio = Math.max((width + pad * 2) / image.naturalWidth, (height + pad * 2) / image.naturalHeight);
  const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio, x = (width - w) / 2, y = (height - h) * look.y;
  const tone = `brightness(${look.dim}) saturate(${look.sat})`;
  if (look.blurIn) {
    // Сверху — чёткий кадр, поверх — размытая копия, проявляющаяся книзу. Размытой хватает четверти точек.
    ctx.filter = tone;
    ctx.drawImage(image, x, y, w, h);
    const part = .25, soft = document.createElement('canvas');
    soft.width = Math.ceil(width * part); soft.height = Math.ceil(height * part);
    const sctx = soft.getContext('2d');
    sctx.filter = `blur(${blur * part}px) ${tone}`;
    sctx.drawImage(image, x * part, y * part, w * part, h * part);
    sctx.filter = 'none';
    sctx.globalCompositeOperation = 'destination-in';
    const reveal = sctx.createLinearGradient(0, 0, 0, soft.height);
    for (const [at, alpha] of look.blurIn) reveal.addColorStop(at, `rgba(0,0,0,${alpha})`);
    sctx.fillStyle = reveal;
    sctx.fillRect(0, 0, soft.width, soft.height);
    ctx.filter = 'none';
    ctx.drawImage(soft, 0, 0, width, height);
  } else {
    ctx.filter = `blur(${blur}px) ${tone}`;
    ctx.drawImage(image, x, y, w, h);
  }
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, height);
  for (const [at, alpha] of look.stops) fade.addColorStop(at, `rgba(0,0,0,${alpha})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, width, height);
  holder.querySelector('canvas')?.remove();
  holder.append(canvas);
  holder.classList.add('ready');
}
function fadeCastEdges(scope) {
  const strip = $('.fcast', scope);
  if (!strip || strip.dataset.fade) return;
  strip.dataset.fade = '1';
  const zone = 56; // ширина затухания у края блока
  const paint = () => {
    const box = strip.getBoundingClientRect(), from = box.left, to = box.right;
    for (const chip of strip.children) {
      const r = chip.getBoundingClientRect();
      // Градиент прозрачности внутри плашки (текст, подложка, грань): у края блока — ноль.
      const l0 = from - r.left, r0 = to - r.left;
      const near = l0 + zone > 0 || r0 - zone < r.width;
      chip.classList.toggle('edge', near);
      if (!near) continue;
      chip.style.setProperty('--l0', l0.toFixed(1) + 'px');
      chip.style.setProperty('--l1', (l0 + zone).toFixed(1) + 'px');
      chip.style.setProperty('--r1', (r0 - zone).toFixed(1) + 'px');
      chip.style.setProperty('--r0', r0.toFixed(1) + 'px');
    }
  };
  strip.addEventListener('scroll', () => requestAnimationFrame(paint), { passive: true });
  requestAnimationFrame(paint);
  setTimeout(paint, 700);
}
function paintBackdrops(scope) {
  for (const holder of scope.querySelectorAll('.fhero .fstill[data-src]:not([data-painted])')) {
    holder.dataset.painted = '1';
    paintBackdrop(holder, holder.dataset.src, holder.classList.contains('poster') ? 'poster' : 'card').catch(() => holder.remove());
  }
}

// Перетасовка выбирает итоговую карту сразу и передаёт всю последовательность в preloadFilmPosters
// (шестой элемент — итоговая); остальные вызовы — не больше пяти фильмов.
let deckFinal = null;
const rawPreloadFilmPosters = preloadFilmPosters;
preloadFilmPosters = films => {
  if (films.length > 5 && films[5]) deckFinal = { film: films[5], at: Date.now() };
  return rawPreloadFilmPosters(films);
};
function bindDeckBackdrop(screen, deck) {
  const wrap = deck?.closest('.deckw');
  if (!wrap) return;
  let current = '', wanted = null, rest = 0;
  // Кадр рисуется, когда карты уже легли: на телефоне его размытие отнимало кадры у самого движения.
  const show = (url, film) => {
    if (!wrap.isConnected || url === current) return;
    if (deck.matches('.shuf, .flying, .held')) { rest = setTimeout(show, 120, url, film); return; }
    current = url;
    const old = $$(':scope > .dbg', wrap);
    if (url) {
      const layer = document.createElement('i');
      layer.className = 'dbg' + (url === film?.img ? ' poster' : '');
      layer.setAttribute('aria-hidden', 'true');
      wrap.prepend(layer);
      paintBackdrop(layer, url, url === film?.img ? 'deckPoster' : 'deck').then(() => layer.classList.add('on'), () => layer.remove());
    }
    for (const node of old) {
      node.classList.remove('on');
      setTimeout(() => node.remove(), 900);
    }
  };
  const sync = () => {
    if (!wrap.isConnected) { observer.disconnect(); return; }
    let film;
    if (deck.classList.contains('shuf')) {
      // Пока крутится — только итоговая карта: её кадр грузится, пока идёт анимация.
      if (!deckFinal || Date.now() - deckFinal.at > 4000) return;
      film = deckFinal.film;
    } else {
      const top = $('.dcard[data-k="0"]', deck);
      film = top ? filmById(top.dataset.film) : null;
    }
    const card = film ? filmCard(film) : null;
    if (film && !card) {
      loadFilmCard(film);
      const waitCard = (tries = 0) => setTimeout(() => {
        if (!wrap.isConnected) return;
        if (filmCard(film)?.state === 'loading' && tries < 40) waitCard(tries + 1); else sync();
      }, 400);
      waitCard();
    }
    if (deck.classList.contains('shuf') && (!card || card.state === 'loading')) return;
    const url = safeURL(card?.data?.still || '') || film?.img || '';
    if (url === wanted) return;
    const first = wanted === null;
    wanted = url;
    clearTimeout(rest);
    if (url) backdropImage(url).then(image => image.decode?.()).catch(() => {});
    if (first) show(url, film); else rest = setTimeout(show, 260, url, film);
  };
  const observer = new MutationObserver(() => requestAnimationFrame(sync));
  observer.observe(deck, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-k', 'data-film', 'class'] });
  sync();
}


const filmCardStyle = document.createElement('style');
filmCardStyle.textContent = `
  .film-filter-row #kseg,.film-filter-row [data-addfilm]{background-color:rgba(24,20,31,.28)}
  .film-filter-row #kseg button:not(.on){color:var(--muted);opacity:1}

.film-release{display:block;margin:18px 0 12px;color:var(--text)}
.film-release h2,.film-release h3,.film-release p{margin:0}
.er-heading,.er-hero-main,.er-facts,.film-release summary,.er-span{display:flex;align-items:center;justify-content:space-between;gap:8px}
.er-heading{margin:0 3px 10px}.er-heading h2{font-size:18px;letter-spacing:-.6px}.er-season,.er-date{font-size:13px;color:var(--muted)}
.film-release>.glass{border-radius:22px}
.er-hero{padding:16px 15px 13px}.er-hero h3{font-size:30px;line-height:1.2;letter-spacing:-1px;margin:5px 0}
.er-kicker{display:flex;align-items:center;gap:7px;color:var(--a4);font-size:10px;font-weight:750;letter-spacing:.09em;text-transform:uppercase}
.er-dot{width:6px;height:6px;border-radius:50%;background:var(--a4)}
.er-count{flex:none;text-align:center;padding:8px;border-radius:14px;background:rgba(255,255,255,.045);box-shadow:inset 0 0 0 1px rgba(255,255,255,.09)}
.er-count b{display:block;font-size:26px;line-height:1.05;color:var(--a4)}.er-count small{font-size:10px;color:var(--muted)}
.er-progress{height:4px;border-radius:4px;overflow:hidden;background:rgba(255,255,255,.10);margin:16px 0 7px}.er-progress i{display:block;height:100%;background:linear-gradient(90deg,var(--a2),var(--a4));border-radius:inherit}
.er-facts{font-size:11px;color:var(--muted)}
.er-announced{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 12px;margin-top:12px;padding:14px;font-size:13px}.er-announced span{color:var(--muted)}
.er-list,.er-past{margin-top:12px;padding:0 14px}.er-past p{font-size:13px;color:var(--muted);padding:0 0 12px}
.film-release summary{list-style:none;min-height:46px;cursor:pointer;font-size:13px;font-weight:650}.film-release summary::-webkit-details-marker{display:none}
.er-chev{width:7px;height:7px;border:solid var(--muted);border-width:0 1.5px 1.5px 0;transform:rotate(45deg);margin:0 4px 4px 9px}.film-release details[open]>summary .er-chev{transform:rotate(225deg);margin-top:6px}
.er-row{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:8px;min-height:53px;border-top:1px solid rgba(255,255,255,.075);padding:8px 0}
.er-num,.er-when{font-variant-numeric:tabular-nums;font-size:12px;color:var(--muted)}.er-name{font-size:14px;font-weight:700;letter-spacing:-.25px}.er-sub{display:block;font-size:11px;font-weight:500;color:var(--muted);margin-top:3px}.er-when{text-align:right;white-space:nowrap}
.er-next{border-radius:13px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.045);margin:1px -7px;padding-inline:6px}.er-next .er-num,.er-next .er-sub{color:var(--a4)}.er-next+.er-row{border-top-color:transparent}.er-span{font-size:11px;color:var(--muted)}

.series-review-hidden{display:none!important}
.er-row:is(.er-pastrow,.er-last){opacity:.64}
.er-row:is(.er-pastrow,.er-last) :is(.er-num,.er-when,.er-sub){color:var(--text)}

  .forig{text-align:center;margin-top:2px;font-size:13px;color:var(--faint)}
  .finfo{margin-top:12px;padding:14px 16px;border-radius:22px;display:grid;gap:8px}
  .finfo .frow{display:flex;align-items:baseline;gap:10px;min-width:0}
  .finfo .frow small{flex:none;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
  .finfo .frow b{font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis}
  .fcast{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -16px;padding:0 16px 2px}
  .fperson{flex:none;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 12px 0 4px;border-radius:18px;font-size:13px;font-weight:600;
    color:var(--text);background:rgba(255,255,255,.05);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08);white-space:nowrap}
  .fperson i{display:grid;place-items:center;width:28px;height:28px;border-radius:50%;font-style:normal;font-size:12px;font-weight:800;color:var(--text);
    background:linear-gradient(160deg,color-mix(in srgb,var(--a3) 55%,transparent),color-mix(in srgb,var(--a1) 45%,transparent))}
  .fplot{margin:4px 0 0;font-size:14px;line-height:1.55;color:rgba(255,255,255,.78);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
  .fplot.open{display:block}
  .fmore{justify-self:start;padding:0;border:0;background:none;color:var(--a4);font:600 13px Manrope,sans-serif}
  .finfo.loading{gap:10px}
  .finfo.loading i{display:block;height:12px;border-radius:6px;background:linear-gradient(90deg,rgba(255,255,255,.05),rgba(255,255,255,.12),rgba(255,255,255,.05));
    background-size:200% 100%;animation:finfo-shine 1.2s linear infinite}
  .finfo.loading i:nth-child(1){width:55%}.finfo.loading i:nth-child(3){width:80%}
  @keyframes finfo-shine{to{background-position:-200% 0}}
  .fser2,.fdubs{padding:14px}
  .fdubs{margin-top:12px}
  .fdubs .dub-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .fdubs .chip{min-width:0;min-height:44px;padding-inline:6px;justify-content:center;text-align:center}
  .fserh{display:grid;gap:8px;margin-bottom:12px}
  .fserh>span:first-child{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
  .fserh b{font-size:16px;font-weight:800}.fserh small{font-size:13px;color:var(--muted)}
  .fserbar{display:block;height:4px}
  .fserall{width:100%;height:42px;margin-bottom:12px;gap:8px}
  .fserall svg{width:16px;height:16px}
  .fsc{display:inline-flex;align-items:center;gap:6px;flex:none}
  .fsc small{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
  .fsc.on small{color:inherit;opacity:.8}
  .fsc svg{width:13px;height:13px;color:#5dff9e}
  .fseason{display:flex;align-items:center;justify-content:space-between;margin-top:12px;font-size:13px;color:var(--muted)}
  .fsall{padding:6px 10px;border:0;border-radius:12px;background:rgba(255,255,255,.06);color:var(--text);font:600 12.5px Manrope,sans-serif}
  .fser2 .eps{margin-top:10px}
  .fser2 .ep{height:42px}
  .fser2 .ep:disabled,.fser2 [data-season-toggle]:disabled{opacity:.4;cursor:default;box-shadow:none}
  /* Единый язык карточки: подписи блоков одинаковые, актёры — имена, действия — текстом */
  .finfo .frow small,.flabel{flex:none;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
  .fserh>span:first-child{align-items:center}
  .fserh>span:first-child small:last-child{font-size:13px;color:var(--text);font-variant-numeric:tabular-nums}
  .fperson{padding:0 14px}
  .fperson i{display:none}
  /* Лента актёров уходит за края блока плавно, а не обрезается */
  /* У края блока плашка гаснет градиентом: в Android маски отключены, поэтому прозрачность
     нарисована самими слоями фона — текст (clip:text), подложка и грань */
  .fcast .fperson.edge{color:transparent;box-shadow:none;
    background-image:
      linear-gradient(90deg,rgba(255,255,255,0) var(--l0),var(--text) var(--l1),var(--text) var(--r1),rgba(255,255,255,0) var(--r0)),
      linear-gradient(90deg,rgba(255,255,255,0) var(--l0),rgba(255,255,255,.075) var(--l1),rgba(255,255,255,.075) var(--r1),rgba(255,255,255,0) var(--r0));
    background-color:transparent;-webkit-background-clip:text,border-box;background-clip:text,border-box}
  .fser2 .fsall{display:block;margin-top:12px;padding:0;background:none;border-radius:0;color:var(--a4);font:600 13px Manrope,sans-serif}
  .fser2{margin-top:12px}
  #rnum:empty{display:none}
  .frate-row[hidden],.frev[hidden]{display:none}
/* огонёк «Занятия» рисуется в меньшей рамке, чем соседние знаки — выравниваем видимый размер, толщина линии та же */
#dock .tab[data-t="practice"] svg path{transform:scale(1.2);transform-origin:12px 11px;vector-effect:non-scaling-stroke}
.mrate{margin-top:0}
  /* Окно добавления: свет по строке поиска, заготовки строк, предпросмотр */
  #fsheet .fsh .search{position:relative;overflow:hidden}
  .fslight{position:absolute;inset:0;z-index:3;border-radius:inherit;pointer-events:none;opacity:0;transition:opacity .22s ease-out;
    background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--a3) 55%,transparent),transparent) center bottom / 100% 1px no-repeat}
  .search[data-searching] .fslight{opacity:1;transition-duration:.08s}
  .fslight::before{content:"";position:absolute;left:0;bottom:0;width:54%;height:28px;transform:translateX(-46%);
    background:radial-gradient(ellipse at 50% 100%,color-mix(in srgb,var(--a3) 55%,transparent),transparent 69%),
      linear-gradient(90deg,transparent,var(--a2) 28%,var(--a4) 57%,transparent) center bottom / 100% 2px no-repeat}
  .search[data-searching] .fslight::before{animation:mnsearch-sweep 1.1s linear infinite}
  .fslc{display:flex;align-items:center;gap:8px}
  .fsdots{display:inline-flex;gap:3px}.fsdots i{width:4px;height:4px;border-radius:50%;background:var(--a4);animation:fsdot 1s ease-in-out infinite}
  .fsdots i:nth-child(2){animation-delay:.15s}.fsdots i:nth-child(3){animation-delay:.3s}
  @keyframes fsdot{0%,100%{opacity:.25;transform:translateY(0)}50%{opacity:1;transform:translateY(-3px)}}
  .fsnote{margin:-2px 8px 6px;font-size:12.5px;color:var(--muted)}
  .fsk{display:grid;gap:4px}
  .fskr{display:grid;grid-template-columns:52px 1fr;gap:12px;align-items:center;padding:8px;position:relative;overflow:hidden;border-radius:18px}
  .fskr i{width:52px;height:78px;border-radius:12px;background:rgba(255,255,255,.06)}
  .fskr span{display:grid;gap:7px}.fskr b{height:11px;border-radius:6px;background:rgba(255,255,255,.07)}
  .fskr b:nth-child(1){width:72%;height:13px}.fskr b:nth-child(2){width:38%}.fskr b:nth-child(3){width:52%}
  .fskr::after{content:"";position:absolute;inset:0;transform:translateX(-100%);
    background:linear-gradient(100deg,transparent 30%,color-mix(in srgb,var(--a3) 12%,rgba(255,255,255,.05)) 50%,transparent 70%);animation:fsk 1.3s cubic-bezier(.4,0,.2,1) infinite}
  .fskr:nth-child(2)::after{animation-delay:.12s}.fskr:nth-child(3)::after{animation-delay:.24s}
  @keyframes fsk{to{transform:translateX(100%)}}
  .fsempty{display:grid;justify-items:center;gap:10px;padding:18px 12px;text-align:center;font-size:14px;color:var(--muted)}
  .fsempty .btn{height:40px;padding:0 18px;font-size:13.5px}
  .fscat{cursor:pointer}.fscat:active{background:rgba(255,255,255,.05)}
  .fsheet.pv .fsh,.fsheet.pv .fsres{visibility:hidden}
  .fpv{position:absolute;inset:0;z-index:8;display:none;flex-direction:column;border-radius:inherit;overflow:hidden}
  .fsheet.pv .fpv{display:flex}
  .fpvh{position:absolute;top:10px;left:10px;z-index:3}.fpvh .ib{width:44px;height:44px}
  .fpvs{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:0 14px 14px;scrollbar-width:none}.fpvs::-webkit-scrollbar{display:none}
  .fpvhero{position:relative;display:grid;place-items:center;padding:26px 0 14px;margin:0 -14px}
  .fpvbg{position:absolute;inset:0 0 -40px;overflow:hidden;opacity:.55;
    background:radial-gradient(60% 50% at 50% 40%,color-mix(in srgb,var(--p1) 70%,transparent),transparent 72%);
    -webkit-mask-image:linear-gradient(#000 40%,transparent);mask-image:linear-gradient(#000 40%,transparent)}
  .fpvbg img{width:100%;height:100%;object-fit:cover;filter:blur(28px) saturate(1.2);transform:scale(1.2);opacity:.6}
  .fpvp{position:relative;display:block;width:132px;height:198px;border-radius:20px;overflow:hidden;box-shadow:0 26px 50px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.14)}
  .fpvp .poster-art{width:100%;height:100%}
  .fpvt{margin:6px 0 0;text-align:center;font-size:22px;line-height:1.15;font-weight:800}
  .fpvo{margin:3px 0 0;text-align:center;font-size:13px;color:var(--faint)}
  .fpvf{margin:6px 0 0;text-align:center;font-size:13px;color:var(--muted)}
  .fpvr{display:flex;justify-content:center;gap:6px;margin-top:10px}.fpvr:empty{display:none}
  .fpvi{margin-top:14px}
  .fpva{position:relative;z-index:2;display:grid;gap:8px;padding:10px 12px 12px;border-top:1px solid rgba(255,255,255,.06);background:linear-gradient(transparent,rgba(0,0,0,.25))}
  .fpva .btn{height:48px;font-size:15px}
  .fpva2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.fpva2 .btn{height:44px;font-size:14px}
  .fpvdone{display:grid;gap:8px}
  .fpvdone span{display:flex;align-items:center;justify-content:center;gap:6px;font-size:13.5px;font-weight:700;color:var(--a4)}
  .fpvdone span svg{width:16px;height:16px}
  @media (prefers-reduced-motion:reduce){.search[data-searching] .fslight::before,.fskr::after,.fsdots i{animation:none}}
  .phone.calm .search[data-searching] .fslight::before,.phone.calm .fskr::after,.phone.calm .fsdots i{animation:none}
  /* Свет за постером: без blur+mask — Android WebView обрезал размытие по низу блока (резкая полоса).
     Градиенты сами гаснут до краёв, блок опущен ниже, чтобы свет уходил плавно. */
  .fhero .fback,.mhero .fback{inset:0 0 -110px;filter:none;opacity:.7;-webkit-mask-image:none;mask-image:none;
    background:radial-gradient(62% 40% at 50% 40%,color-mix(in srgb,var(--p1) 85%,transparent),transparent 72%),radial-gradient(60% 36% at 55% 66%,color-mix(in srgb,var(--p2) 70%,transparent),transparent 74%)}
  .fhero .fstill{position:absolute;left:0;right:0;top:0;height:calc(100% + 130px);pointer-events:none}
  .fhero .fstill canvas,.deckw .dbg canvas{position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity .8s ease-out}
  .fhero .fstill.ready canvas{opacity:1}
  .deckw .dbg canvas{opacity:1;transition:none}
  .fhero .fstill.shown canvas{transition:none}
  .fhero .fstill ~ .fback{opacity:.25}
  .deckw .dbg{position:absolute;left:-16px;right:-16px;top:-70px;bottom:-70px;z-index:0;pointer-events:none;opacity:0;transition:opacity .8s ease}
  .deckw .dbg.on{opacity:1}
  .deckw .deck{z-index:1}
  .deckw .dbg ~ .dglow{opacity:.35}
  .fanim{animation:fanim-up .5s var(--fd,120ms) cubic-bezier(.2,.8,.2,1) both}
  @keyframes fanim-up{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.fanim{animation:none}}
  .fser2 .ep.on{color:#fff;background:linear-gradient(160deg,color-mix(in srgb,var(--a3) 75%,transparent),color-mix(in srgb,var(--a1) 60%,transparent));box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}
  .fser2 .ep.next{color:var(--text);box-shadow:inset 0 0 0 1.5px var(--a4)}
  .film-delete .empty{padding:8px 2px;color:var(--text);text-align:start;overflow-wrap:anywhere}
  .film-delete .more-actions .btn{flex:1}
`;
document.head.append(filmCardStyle);
const rawFilm = R.film;
// Сведения о фильме с сервера (режиссёр, актёры, описание, страны, длительность): movie_card один раз за открытие.
const filmCards = new Map();
const seriesFilled = new Map();
let seriesRefreshTimer;
function refreshOpenSeries() {
  if (document.hidden || curId() !== 'film') return;
  const f = filmById(S.film);
  if (f?.s) fillSeries(f);
}
document.addEventListener('visibilitychange', refreshOpenSeries);
function filmCard(f) { return filmCards.get(f.record.id); }
function applyFilmCard(f, data) {
  if (!data) return;
  f.img ||= safeURL(data.coverPath);
  f.y ||= Number(data.year) || '';
  f.i ||= imdbId(data.imdbUrl);
  f.kp ||= Number(data.kinopoiskRating) || 0;
  f.im ||= Number(data.imdbRating) || 0;
}
async function loadFilmCard(f) {
  const id = f.record.id;
  const cached = filmCards.get(id);
  if (cached && (!cached.retryAt || cached.retryAt > Date.now())) {
    applyFilmCard(f, cached.data);
    return;
  }
  const pending = { state: 'loading' };
  filmCards.set(id, pending);
  const data = await movieCall('movie_card', { ref: id }).catch(() => null);
  if (filmCards.get(id) !== pending) return;
  const current = FILMS.find(movie => movie.record.id === id);
  if (current) applyFilmCard(current, data);
  const retryAt = !data ? Date.now() + 15000 : !data.infoReady || !data.coverPath ? Date.now() + 60000 : 0;
  filmCards.set(id, { state: data ? 'ready' : 'error', data, retryAt });
  patchFilmInfo(id);
}
// Сезоны и число серий — с IMDb (series_fill). Отмеченное сохраняется: сервер переносит отметки,
// а то, что успели отметить за время запроса, накладывается сверху.
function fillSeries(f) {
  const id = f.record.id;
  if (f.record.kind !== 'series') return;
  const now = Date.now();
  const expires = seriesFilled.get(id) || 0;
  const midnight = Date.parse(releaseDay.format(new Date(now)) + 'T00:00:00+03:00') + 86400000;
  const refreshAt = expires > now ? expires : Math.min(midnight, now + 3600000);
  clearTimeout(seriesRefreshTimer);
  seriesRefreshTimer = setTimeout(refreshOpenSeries, refreshAt - now + 50);
  if (expires > now) return;
  seriesFilled.set(id, refreshAt);
  const lease = libraryLease();
  const baseline = new Map((f.record.episodes || []).map(season => [season.n, new Set(season.seen || [])]));
  movieCall('series_fill', { id }).then(answer => {
    if (libraryLease() !== lease) return;
    if (Array.isArray(answer.schedule)) scheduleCache.set(id, {schedule: answer.schedule, dubs: answer.dubs});
    else {
      if (!scheduleCache.get(id)?.schedule) scheduleCache.set(id, {error:true});
      seriesFilled.set(id, Date.now() + 60000);
    }
    refreshReleaseSchedule(f);
    const active = filmScreen(f);
    if (active) renderSeries(active, f.id, id);
    if (!Array.isArray(answer?.episodes) || !answer.episodes.length) return;
    const record = records('movies').find(row => row.id === id);
    if (!record) return;
    const merged = answer.episodes.map(season => {
      const before = baseline.get(season.n) || new Set();
      const current = new Set(record.episodes?.find(row => row.n === season.n)?.seen || []);
      const seen = new Set(season.seen || []);
      for (const episode of before) if (!current.has(episode)) seen.delete(episode);
      for (const episode of current) if (!before.has(episode)) seen.add(episode);
      return { n: season.n, count: season.count, seen: [...seen].filter(e => Number.isInteger(e) && e > 0 && e <= season.count).sort((a, b) => a - b) };
    });
    if (JSON.stringify(merged) === JSON.stringify(record.episodes || [])) return;
    return saveRecord('movies', id, target => { target.episodes = merged; }).then(() => {
      const current = filmById(S.film);
      if (curId() !== 'film' || current?.record.id !== id) return;
      const screen = $('.screen[data-s="film"]');
      if ($('.fser2', screen)) renderSeries(screen, current.id, id, true); else refreshLibraryScreen('film');
    });
  }).catch(() => {
    if (lease !== libraryLease()) return;
    if (!scheduleCache.get(id)?.schedule) scheduleCache.set(id, {error:true});
    seriesFilled.set(id, Date.now() + 60000);
    refreshReleaseSchedule(f);
    const active = filmScreen(f);
    if (active) renderSeries(active, f.id, id);
  });
}
const filmPlural = (n, one, few, many) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
function seasonDone(season) { return season.count > 0 && (season.seen?.length || 0) >= season.count; }
const dubStudios = [['lostfilm','LostFilm'],['hdrezka','HDRezka Studio'],['rhs','RHS'],['kubik','Кубик в Кубе']];
const enabledDubs = record => record.dubStudios ?? dubStudios.map(([id]) => id);
function dubBlock(record) {
  const selected = enabledDubs(record);
  return `<section class="glass fdubs" aria-label="Уведомления об озвучке">
    <header class="fserh"><small class="flabel">Уведомления об озвучке</small></header><div class="dub-options">` +
    dubStudios.map(([key,name]) => `<button type="button" class="chip fsc${selected.includes(key) ? ' on' : ''}" data-dub="${key}" aria-pressed="${selected.includes(key)}">${name}</button>`).join('') + '</div></section>';
}
function seriesBlock(f) {
  const s = f.series;
  const total = s.seasons.reduce((sum, season) => sum + season.count, 0);
  const seen = s.seasons.reduce((sum, season) => sum + (season.seen?.length || 0), 0);
  const season = s.seasons[s.cur];
  const offer = f.st === 'done' && s.seasons.some(row => row.seen.length < row.available.length);
  const caughtUp = season.available.length > 0 && season.seen.length === season.available.length;
  return `<div class="glass fser fser2">
    <div class="fserh"><span><small class="flabel">Серии</small><small>${seen} из ${total}</small></span>
      <span class="lbar2 fserbar"><i style="--v:${total ? seen / total : 0}"></i></span></div>
    ${offer ? `<button type="button" class="btn glass fserall" data-series-all>${ic.check}Отметить всё просмотренным</button>` : ''}
    <div class="sesc">${s.seasons.map((row, i) => `<button class="chip fsc${i === s.cur ? ' on' : ''}${seasonDone(row) ? ' done' : ''}" data-season="${i}">${seasonDone(row) ? ic.check : ''}Сезон ${row.n}<small>${row.seen?.length || 0}/${row.count}</small></button>`).join('')}</div>
    <div class="eps" id="eps">${epsHTML(s)}</div>
    <button type="button" class="fmore fsall" data-season-toggle ${season.available.length ? '' : 'disabled'}>${caughtUp ? 'Снять отметки сезона' : season.available.length < season.count ? 'Отметить вышедшие серии' : 'Отметить весь сезон'}</button></div>`;
}
function peopleBlock(f) {
  const card = filmCard(f);
  const data = card?.data || {};
  const director = data.director || f.record.director || '';
  const cast = (data.cast?.length ? data.cast : f.record.cast || []).filter(Boolean).slice(0, 14);
  const plot = data.plot || f.record.plot || '';
  if (card?.state === 'loading' && !director && !cast.length && !plot) {
    return `<div class="glass finfo loading" aria-busy="true"><i></i><i></i><i></i></div>`;
  }
  if (!director && !cast.length && !plot) return '';
  return `<div class="glass finfo">
    ${director ? `<div class="frow"><small>${/,/.test(director) ? 'Режиссёры' : 'Режиссёр'}</small><b>${esc2(director)}</b></div>` : ''}
    ${cast.length ? `<div class="frow"><small>В ролях</small></div><div class="fcast">${cast.map(name => `<span class="fperson">${esc2(name)}</span>`).join('')}</div>` : ''}
    ${plot ? `<p class="fplot" data-fplot>${esc2(plot)}</p>${plot.length > 90 ? '<button type="button" class="fmore" data-fmore>Подробнее</button>' : ''}` : ''}
  </div>`;
}
function updateFilmFacts(container, f, data) {
  const facts = [f.y || data.year, (data.genres?.length ? data.genres.slice(0, 2).join(', ') : f.g) || '',
    (data.minutes || f.record.minutes) && f.record.kind !== 'series' ? (data.minutes || f.record.minutes) + ' мин' : '',
    (data.countries || []).slice(0, 2).join(', '),
    f.series ? f.series.seasons.length + ' ' + filmPlural(f.series.seasons.length, 'сезон', 'сезона', 'сезонов') : ''].filter(Boolean);
  const meta = container.querySelector('.fmeta');
  if (meta) meta.textContent = facts.join(' · ');
}
R.film = () => {
  const f = filmById(S.film);
  if (!f) return '<div class="glass empty">Фильм недоступен</div>';
  loadFilmCard(f);
  f.series = watchGrid(f.record);
  fillSeries(f);
  const view = document.createElement('template');
  view.innerHTML = rawFilm();
  const root = view.content;
  const data = filmCard(f)?.data || {};
  updateFilmFacts(root, f, data);
  if (data.originalTitle && data.originalTitle !== f.t) root.querySelector('.ftitle')?.insertAdjacentHTML('afterend', `<div class="forig">${esc2(data.originalTitle)}</div>`);
  // Короткое «почему» остаётся, если описания с сервера нет; иначе описание — в блоке сведений.
  const desc = root.querySelector('.fdesc');
  const people = peopleBlock(f);
  if (desc && (data.plot || f.record.plot)) desc.remove();
  root.querySelector('.frate-row')?.insertAdjacentHTML('afterend', people);
  const ser = root.querySelector('.fser');
  if (ser && f.series) {
    ser.outerHTML = seriesBlock(f);
    // У сериала серии — главное действие: сразу под статусом.
    const block = root.querySelector('.fser2'), stage = root.querySelector('#fst');
    if (block && stage) stage.after(block);
  }
  if (f.st === 'want') root.querySelectorAll('#frate, .frev').forEach(node => { node.hidden = true; });
  if (f.s) {
    root.querySelector('.frev')?.classList.add('series-review-hidden');
    const tail = document.createElement('template');
    tail.innerHTML = releaseSchedule(f) + dubBlock(f.record);
    root.append(tail.content);
  }
  const score = root.querySelector('#rnum');
  if (score && !f.r) score.textContent = '';
  const review = root.querySelector('#frev');
  if (review && f.s) review.placeholder = 'Пара слов о сериале';
  // Задник — кадр из фильма (IMDb, movie_card.still) на всю ширину, затемнён и растворяется книзу;
  // затухание — маской обёртки, не картинки (на одном элементе Android обрезал полосой). Нет кадра — свечение.
  const back = root.querySelector('.fhero .fback');
  // Нет кадра — та же подача обложкой (чуть размыта, чтобы не повторять постер спереди).
  const frame = safeURL(data.still || ''), still = frame || f.img || '';
  if (back && still) back.insertAdjacentHTML('beforebegin', `<i class="fstill${frame ? '' : ' poster'}${stillShown.has(still) ? ' shown' : ''}" aria-hidden="true" data-src="${esc2(still)}"></i>`);
  if (still) stillShown.add(still);
  // Анимация появления блоков — только при первом открытии карточки, не при каждом обновлении.
  if (animatedFilm !== f.id) {
    animatedFilm = f.id;
    root.querySelectorAll('.finfo,.fser2,.frev').forEach((node, index) => { node.classList.add('fanim'); node.style.setProperty('--fd', (120 + index * 70) + 'ms'); });
  }
  return view.innerHTML;
};
let animatedFilm = null;
const stillShown = new Set();
let seriesSaving = 0;
const episodeBatches = new Map();
// Обновление на месте: сведения с сервера и серии меняют только свой блок, без перерисовки экрана.
function filmScreen(f) {
  return curId() === 'film' && filmById(S.film)?.record.id === f.record.id ? $('.screen[data-s="film"]') : null;
}
function patchFilmInfo(id) {
  const f = filmById(S.film);
  if (!f || f.record.id !== id) return;
  const screen = filmScreen(f);
  if (!screen) return;
  const fresh = document.createElement('template');
  fresh.innerHTML = R.film();
  const next = fresh.content;
  // Кадр пришёл с movie_card — меняет задник-обложку (или появляется) плавно, без перерисовки экрана.
  const still = next.querySelector('.fstill'), oldStill = $('.fhero .fstill', screen);
  if (still && (!oldStill || oldStill.classList.contains('poster') && !still.classList.contains('poster'))) {
    still.classList.remove('shown');
    if (oldStill) { oldStill.after(still); oldStill.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }).onfinish = () => oldStill.remove(); }
    else $('.fhero .fback', screen)?.before(still);
    paintBackdrops(screen);
  }
  const cover = next.querySelector('.fhero .fpw');
  if (cover?.querySelector('.pimg') && !$('.fhero .fpw .pimg', screen)) $('.fhero .fpw', screen)?.replaceWith(cover);
  const ratings = next.querySelector('.rcs.fr'), currentRatings = $('.rcs.fr', screen);
  if (ratings && currentRatings && ratings.textContent !== currentRatings.textContent) currentRatings.replaceWith(ratings);
  const meta = $('.fmeta', screen), nextMeta = next.querySelector('.fmeta');
  if (meta && nextMeta && meta.textContent !== nextMeta.textContent) meta.textContent = nextMeta.textContent;
  const orig = next.querySelector('.forig');
  if (orig && !$('.forig', screen)) { $('.ftitle', screen)?.after(orig); orig.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); }
  const info = next.querySelector('.finfo');
  const old = $('.finfo', screen);
  if (info) {
    info.classList.remove('fanim');
    if (old) old.replaceWith(info); else $('.frate-row', screen)?.after(info);
    info.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    bindFilmInfo(screen);
  } else if (old?.classList.contains('loading')) old.remove();
  if (!next.querySelector('.fdesc')) $('.fdesc', screen)?.remove();
}
// «Подробнее» — когда текст на экране правда обрезан (длина в символах не годится: на телефоне
// крупнее шрифт, и 177 символов уже не влезали в 4 строки без кнопки). Раскрыть можно и тапом по тексту.
function bindFilmInfo(screen) {
  fadeCastEdges(screen);
  const plot = $('[data-fplot]', screen), more = $('[data-fmore]', screen);
  if (!plot) return;
  const open = () => {
    if (plot.classList.contains('open')) return;
    const from = plot.offsetHeight;
    plot.classList.add('open');
    plot.animate([{ height: from + 'px' }, { height: plot.offsetHeight + 'px' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    $('[data-fmore]', screen)?.remove();
  };
  more?.addEventListener('click', open);
  plot.addEventListener('click', open);
  const check = (tries = 0) => requestAnimationFrame(() => {
    if (!plot.isConnected || plot.classList.contains('open')) return;
    if (!plot.clientHeight) { if (tries < 20) setTimeout(() => check(tries + 1), 150); return; }
    const clipped = plot.scrollHeight > plot.clientHeight + 1;
    if (!clipped) $('[data-fmore]', screen)?.remove();
    else if (!$('[data-fmore]', screen)) plot.insertAdjacentHTML('afterend', '<button type="button" class="fmore" data-fmore>Подробнее</button>'), $('[data-fmore]', screen).addEventListener('click', open);
  });
  check();
}
const rawEpisodes = epsHTML;
epsHTML = s => {
  if (!s.seasons) return rawEpisodes(s);
  const season = s.seasons[s.cur];
  const seen = new Set(season.seen || []);
  const next = season.available.find(i => !seen.has(i));
  const available = new Set(season.available);
  return season.numbers.map(i =>
    `<button type="button" class="ep${seen.has(i) ? ' on' : i === next ? ' next' : ''}" data-ep="${i}" aria-label="Серия ${i}${available.has(i) ? '' : ' · ещё не вышла'}" aria-pressed="${seen.has(i)}" ${available.has(i) ? '' : 'disabled'}>${i}</button>`).join('');
};
const prototypeFilm = bindFilm;
bindFilm = screen => {
  const f = filmById(S.film);
  if (!f) return;
  prototypeFilm(screen);
  paintBackdrops(screen);
  const filmId = f.record.id;
  const same = () => curId() === 'film' && S.film === f.id;
  const panel = $('#fst', screen);
  const showStatus = stage => {
    f.st = stage;
    panel.style.setProperty('--i', FST.findIndex(([key]) => key === stage));
    for (const button of panel.querySelectorAll('[data-st]')) {
      const selected = button.dataset.st === stage;
      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    }
    // Оценка и отзыв — когда фильм уже смотрят; в «Хочу» их нет.
    for (const node of $$('#frate, .frev', screen)) {
      const hide = stage === 'want';
      if (node.hidden === hide) continue;
      node.hidden = hide;
      if (!hide && !reduce) node.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    }
  };
  let revision = 0;
  const update = async (fn, changesControls = true) => {
    const attempt = changesControls ? ++revision : revision;
    const result = await saveRecord('movies', filmId, fn);
    if (changesControls && attempt === revision && same() && panel.isConnected) {
      const row = filmById(f.id)?.record;
      if (row) {
        showStatus(phase[row.status] || 'want');
        f.r = Number(row.rating) || 0;
        $('#frate', screen).setAttribute('aria-valuenow', f.r);
        $('#rnum', screen).textContent = f.r || '—';
        $$('#stars i', screen).forEach((star, i) => star.classList.toggle('on', i < f.r));
      }
    }
    return result;
  };
  const dubButtons = $$('[data-dub]', screen);
  for (const button of dubButtons) button.onclick = async () => {
    dubButtons.forEach(b => { b.disabled = true; });
    const id = button.dataset.dub;
    const enable = button.getAttribute('aria-pressed') !== 'true';
    try {
      const ok = await update(target => {
        const rest = enabledDubs(target).filter(s => s !== id);
        target.dubStudios = enable ? [...rest,id] : rest;
        target.dubStudiosVersion = 2;
      }, false);
      if (!ok) toast('Не удалось сохранить подписку');
    } catch { toast('Не удалось сохранить подписку'); 
    } finally {
      const latest = filmById(f.id)?.record || f.record;
      for (const b of dubButtons) {
        const on = enabledDubs(latest).includes(b.dataset.dub);
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', String(on));
        b.disabled = false;
      }
    }
  };
  const play = $('[data-fplay]', screen);
  // «Смотреть» — на reyoho.ru по номеру Кинопоиска (/film/N, сериалы сайт переадресует сам);
  // без номера — своя ссылка «где смотреть», Кинопоиск или IMDb.
  const kp = String(f.record.kinopoiskUrl || '').match(/kinopoisk\.ru\/(?:film|series)\/(\d+)/)?.[1];
  const url = kp ? `https://reyoho.ru/film/${kp}` : safeURL(f.record.where) || safeURL(f.record.kinopoiskUrl) || safeURL(f.record.imdbUrl);
  play.disabled = !url;
  play.setAttribute('aria-label', kp ? 'Смотреть на YoHo' : 'Смотреть');
  play.onclick = () => {
    if (openExternal(url) && f.st === 'want') { showStatus('watching'); void update(target => { target.status = status.watching; }); }
  };
  $$('[data-st]', screen).forEach(button => {
    button.setAttribute('aria-pressed', String(f.st === button.dataset.st));
    button.onclick = () => {
      const stage = button.dataset.st;
      if (stage === f.st) return;
      showStatus(stage);
      void update(target => { target.status = status[stage]; });
    };
  });
  const stars = $('#stars', screen);
  const rate = $('#frate', screen);
  const pointerDown = stars.onpointerdown;
  const pointerUp = stars.onpointerup;
  const keyDown = rate.onkeydown;
  const number = $('#rnum', screen);
  let before = 0, startX = 0;
  // Повторное нажатие на текущую оценку (или на цифру) снимает её.
  const clearRating = () => {
    f.r = 0;
    rate.setAttribute('aria-valuenow', 0);
    $$('i', stars).forEach(star => star.classList.remove('on'));
    number.textContent = '—';
    reduce || number.animate([{ transform: 'scale(.7)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.19,1,.22,1)' });
    navigator.vibrate?.(6);
    void update(target => { target.rating = 0; });
  };
  stars.onpointerdown = event => { before = f.r; startX = event.clientX; pointerDown(event); };
  stars.onpointerup = event => {
    const tap = Math.abs(event.clientX - startX) < 8;
    pointerUp(event);
    if (tap && before > 0 && f.r === before) { clearRating(); showStatus(phase[filmById(f.id)?.record.status] || f.st); return; }
    const score = f.r;
    void update(target => { target.rating = score; if (!f.series && phase[target.status] !== 'done') target.status = status.done; });
  };
  number.setAttribute('role', 'button');
  number.setAttribute('aria-label', 'Снять оценку');
  number.style.cursor = 'pointer';
  number.onclick = () => { if (f.r > 0) clearRating(); };
  rate.onkeydown = event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    keyDown(event);
    const score = f.r;
    void update(target => { target.rating = score; });
  };
  const review = $('#frev', screen);
  review.oninput = null;
  const sendReview = () => {
    const text = review.value.trim();
    if (text !== (filmById(f.id)?.record.review || '')) void update(target => { target.review = text; }, false);
  };
  review.onchange = sendReview;
  bindFilmInfo(screen);
  if (f.series) bindSeries(screen, f.id, filmId);
};
// Серии: переключение сезона и отметки меняют только блок серий (без мерцания всего экрана).
function renderSeries(screen, filmKey, filmId, animateEpisodes = false) {
  const fresh = filmById(filmKey);
  const block = $('.fser2', screen);
  if (!fresh?.s || filmScreen(fresh) !== screen) return;
  fresh.series = watchGrid(fresh.record);
  updateFilmFacts(screen, fresh, filmCard(fresh)?.data || {});
  if (!fresh.series) { block?.remove(); return; }
  const next = document.createElement('template');
  next.innerHTML = seriesBlock(fresh);
  const node = next.content.firstElementChild;
  const bar = block?.querySelector('.fserbar i')?.style.getPropertyValue('--v');
  if (block) block.replaceWith(node); else $('#fst', screen)?.after(node);
  if (bar != null) {
    const target = node.querySelector('.fserbar i');
    const to = target.style.getPropertyValue('--v');
    target.animate([{ width: `${(Number(bar) || 0) * 100}%` }, { width: `${(Number(to) || 0) * 100}%` }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
  if (animateEpisodes) $$('.ep', node).forEach((ep, index) => ep.animate([{ opacity: 0, transform: 'scale(.86)' }, { opacity: 1, transform: 'none' }],
    { duration: 260, delay: index * 14, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
  bindSeries(screen, filmKey, filmId);
}
function bindSeries(screen, filmKey, filmId) {
  const f = filmById(filmKey);
  if (!f?.series) return;
  // У кнопок серий остаются обработчики прототипа («отмечено до N» с перерисовкой ряда) —
  // они перехватывали нажатие раньше нашего и показывали не те серии.
  $$('[data-ep]', screen).forEach(button => { button.onclick = null; });
  // Сохранения идут очередью; блок перерисовывается по данным сервера, когда очередь опустела,
  // иначе промежуточный ответ на миг «откатывал» только что отмеченные серии.
  const save = fn => { seriesSaving++; return saveRecord('movies', filmId, fn).catch(() => toast('Не удалось сохранить серии'))
    .finally(() => { if (--seriesSaving === 0 && screen.isConnected) renderSeries(screen, filmKey, filmId); }); };
  $$('[data-season]', screen).forEach((button, index) => {
    button.onclick = () => {
      if (f.series.cur === index) return;
      f.series.cur = index;
      seasonSelection.set(filmId, f.series.seasons[index].n);
      renderSeries(screen, filmKey, filmId, true);
      $('.fsc.on', screen)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    };
  });
  $('[data-season-toggle]', screen)?.addEventListener('click', () => {
    const season = f.series.seasons[f.series.cur];
    const eps = $$('.ep:not(:disabled)', screen);
    if (!eps.length) return;
    const clear = eps.every(ep => ep.classList.contains('on'));
    eps.forEach(ep => ep.classList.toggle('on', !clear));
    void save(target => {
      const found = target.episodes?.find(row => row.n === season.n);
      if (found) found.seen = clear ? [] : [...season.available];
    });
  });
  $('[data-series-all]', screen)?.addEventListener('click', () => {
    void save(target => {
      for (const row of target.episodes || []) {
        const season = f.series.seasons.find(s => s.n === row.n);
        if (season) row.seen = [...season.available];
      }
    });
  });
  $('#eps', screen).onclick = event => {
    const button = event.target.closest('[data-ep]');
    if (!button || button.disabled) return;
    const episode = Number(button.dataset.ep);
    const season = f.series.seasons[f.series.cur];
    // Сразу на экране; в запись идёт только эта серия — поверх актуальных отметок, а не старой копии.
    const want = !button.classList.contains('on');
    button.classList.toggle('on', want);
    button.animate([{ transform: 'scale(.84)' }, { transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    // Быстрые нажатия копятся и уходят одной записью: пока запись ждёт очереди, новые
    // отметки добавляются в ту же пачку (4 серии подряд — одно сохранение, а не четыре).
    let batch = episodeBatches.get(filmId);
    if (batch && !batch.taken) { batch.marks.set(season.n + ':' + episode, { n: season.n, episode, want }); return; }
    batch = { taken: false, marks: new Map([[season.n + ':' + episode, { n: season.n, episode, want }]]) };
    episodeBatches.set(filmId, batch);
    void save(target => {
      batch.taken = true;
      for (const { n, episode: number, want: on } of batch.marks.values()) {
        const found = target.episodes?.find(row => row.n === n);
        if (!found) continue;
        const seen = new Set(found.seen || []);
        on ? seen.add(number) : seen.delete(number);
        found.seen = [...seen].sort((a, b) => a - b);
      }
    }).finally(() => { if (episodeBatches.get(filmId) === batch) episodeBatches.delete(filmId); });
  };
}
const pendingFilmDeletions = new Set();

export function deleteFilm(trigger) {
  const film = filmById(S.film);
  if (!film || pendingFilmDeletions.has(film.record.id)) return;
  const id = film.record.id;
  const lease = libraryLease();
  const sameCard = () => libraryLease() === lease && curId() === 'film' && S.film === film.id;
  const title = film.s ? 'Удалить сериал?' : 'Удалить фильм?';
  confirmMore(title, film.t, 'Удалить', async (_fields, form) => {
    if (!sameCard() || pendingFilmDeletions.has(id)) return false;
    pendingFilmDeletions.add(id);
    try {
      if (!await saveRecord('movies', id, () => {}, { remove: true })) {
        throw Error('Не удалось удалить. Попробуй ещё раз.');
      }
      if (form.closest('#sySheet.on')) closeSy();
      if (sameCard()) pop();
      return false;
    } finally {
      pendingFilmDeletions.delete(id);
    }
  }, form => {
    const sheet = form.closest('#sySheet');
    const cancel = $('[data-more-close]', form);
    const confirm = $('[type="submit"]', form);
    form.classList.add('film-delete');
    $('.empty', form).id = 'film-delete-name';
    sheet.setAttribute('aria-label', title);
    sheet.setAttribute('aria-describedby', 'film-delete-name');
    confirm.classList.replace('main', 'glass');
    confirm.classList.add('arm');
    confirm.before(cancel);
    cancel.focus({ preventScroll: true });
    syOnClose = () => {
      sheet.removeAttribute('aria-label');
      sheet.removeAttribute('aria-describedby');
      if (sameCard() && filmById(film.id)) trigger.focus({ preventScroll: true });
    };
  });
}

function renderPicks(box, picks, note) {
  box.innerHTML = picks.length ? picks.map((choice, index) => recoCard({ ...choice, i: String(index), g: choice.g }, index)).join('')
    : `<div class="glass empty">${esc2(note || 'Подборка пока пуста')}</div>`;
  const decide = async (card, stage, button) => {
    const candidate = picks[Number(card.dataset.rc)];
    if (!candidate || card.dataset.saving) return;
    card.dataset.saving = '1';
    const saved = await saveCandidate(candidate, stage, button);
    delete card.dataset.saving;
    if (saved && card.isConnected) card.animate([{ opacity: 1 }, { opacity: 0, translate: (stage === 'want' ? 60 : -60) + 'px 0' }], { duration: 260 }).onfinish = () => card.remove();
  };
  $$('[data-rc]', box).forEach(card => {
    const controls = [['data-rno', 'dropped'], ['data-rseen', 'done'], ['data-rwant', 'want']];
    for (const [key, stage] of controls) {
      const button = $('[' + key + ']', card);
      button.onclick = () => void decide(card, stage, button);
    }
    let x;
    card.onpointerdown = event => { if (!event.target.closest('button')) x = event.clientX; };
    card.onpointerup = event => {
      const delta = event.clientX - x;
      x = undefined;
      if (Math.abs(delta) < 70 || !Number.isFinite(delta)) return;
      const stage = delta > 0 ? 'want' : 'dropped';
      void decide(card, stage, $(delta > 0 ? '[data-rwant]' : '[data-rno]', card));
    };
    card.onpointercancel = () => { x = undefined; };
  });
}

bindReco = screen => {
  const go = $('#rgo', screen);
  const list = $('#rlist', screen);
  let filter = 0;
  const setFilter = () => { filter++; go.disabled = false; go.classList.remove('busy'); list.replaceChildren(); };
  bindCaps(screen, 'data-rkind', key => { S.rkind = key; setFilter(); });
  $$('[data-rgen]', screen).forEach(button => {
    button.onclick = () => {
      const name = button.dataset.rgen;
      S.rgen.has(name) ? S.rgen.delete(name) : S.rgen.add(name);
      button.classList.toggle('on', S.rgen.has(name));
      setFilter();
    };
  });
  setFilter();
  go.onclick = async () => {
    const current = ++filter;
    go.disabled = true;
    go.classList.add('busy');
    list.innerHTML = recoSkel();
    const kind = S.rkind === 's' ? 'series' : S.rkind === 'all' ? 'any' : 'movie';
    const genre = [...S.rgen, ...(S.rkind === 'a' ? ['Анимация'] : [])].join(', ');
    try {
      let answer = await movieCall('movie_recommend', { kind, genre });
      const began = Date.now();
      while (answer.pending && current === filter && go.isConnected && Date.now() - began < 170000) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (current !== filter || !go.isConnected) return;
        answer = await movieCall('movie_reco_get');
      }
      if (current !== filter || !go.isConnected) return;
      const picks = (answer.picks || []).filter(item => item?.title).map(catalogueItem);
      renderPicks(list, picks, answer.pending ? 'Подборка ещё готовится. Откройте её позже' : answer.note);
    } catch { if (current === filter && go.isConnected) renderPicks(list, [], 'Не удалось получить подборку'); }
    finally { if (current === filter) { go.disabled = false; go.classList.remove('busy'); } }
  };
};

async function universe(action, data = {}) {
  const lease = libraryLease();
  const owner = window.sorokaPlannerSession?.owner();
  if (!owner) throw Error('unauthorized');
  const answer = await window.sorokaUniverse(action, data);
  if (lease !== libraryLease() || !window.sorokaPlannerSession?.isCurrent(owner) || !answer || answer.error) throw Error('universe_unavailable');
  return answer;
}
function makeMarathon(row) {
  const items = (row.parts || []).map(marathonItem);
  return { id: rowId(row.id), t: esc2(titleOf(row)), p: palette, record: row,
    items, seen: new Set(items.filter(part => row.progress?.[part.i] === true).map(part => part.i)) };
}
const marathonItem = part => ({ ...catalogueItem(part), i: part.imdbId, part });
const toPart = choice => choice.part || {
  imdbId: choice.i, title: choice.t, kind: choice.s ? 'series' : 'movie', year: choice.y || null,
  coverPath: safeURL(choice.record.poster || choice.record.coverPath), originalTitle: choice.record.originalTitle || '',
};
const storyKey = items => items.map(item => item.i).sort().join('|');
const releaseDate = item => item.part?.released || item.record.released || (item.y ? item.y + '-01-01' : '9999');
const releaseOrder = items => [...items].sort((a, b) => releaseDate(a).localeCompare(releaseDate(b)));
// Каталог ищет по началу названия, поэтому «ланс фон триер» (опечатка в одном слове) ничего не даёт, а «триер» находит.
// Если фраза пуста, повторяем по самым длинным словам — сначала самое характерное.
async function findMarathonCollections(term, current) {
  const found = await findCollectionsExact(term, current);
  const words = [...new Set(term.toLocaleLowerCase().split(/[\s,.;:—–-]+/).filter(word => word.length >= 4))]
    .sort((a, b) => b.length - a.length).slice(0, 3);
  if (found.length || words.length < 2 && words[0] === term.toLocaleLowerCase()) return found;
  for (const word of words) {
    if (!current()) break;
    try {
      const items = await findCollectionsExact(word, current);
      if (items.length) return items;
    } catch { /* следующее слово */ }
  }
  return found;
}
async function findCollectionsExact(term, current) {
  const options = { query: term, discover: true };
  let answer;
  try {
    answer = await universe('search', options);
  } catch (error) {
    const unavailable = error.message === 'catalog_unavailable' || error.message === 'universe_unavailable' || error.status >= 500;
    if (!term || !unavailable || !current()) throw error;
    await new Promise(resolve => setTimeout(resolve, 600));
    if (!current()) throw error;
    answer = await universe('search', options);
  }
  return (answer.items || []).filter(choice => choice?.source && choice.title);
}
async function readMarathonCollection(choice) {
  const answer = await universe('open', { source: choice.source });
  const parts = new Map();
  for (const part of answer.parts || []) {
    if (parts.size >= 200) break;
    if (/^tt\d{1,12}$/.test(part?.imdbId) && part.title && !parts.has(part.imdbId)) parts.set(part.imdbId, marathonItem(part));
  }
  if (parts.size < 2) return null;
  const items = releaseOrder([...parts.values()]);
  return { name: answer.title || choice.title, items, limited: answer.limited,
    collection: { source: answer.source || choice.source, key: storyKey(items), description: answer.description } };
}
const localFilmCollections = bindFilmCollections;
bindFilmCollections = box => localFilmCollections(box, {
  find: findMarathonCollections,
  async load(choice) {
    const found = await readMarathonCollection(choice);
    if (!found) return null;
    return { t: found.name, collectionTitle: found.name, items: found.items, collection: found.collection, orderMode: 'release' };
  },
  open(draft) {
    marathonDraft = editingMarathon = null;
    openFilmCollectionDraft(draft);
  },
});
const orderItems = (items, mode) => {
  if (mode === 'release') return releaseOrder(items);
  if (mode !== 'story') return items;
  const story = storyOrders.get(storyKey(items));
  if (!story) return releaseOrder(items);
  const byId = new Map(items.map(item => [item.i, item]));
  return [...story.order.map(id => byId.get(id)), ...releaseOrder(story.unplaced.map(id => byId.get(id)))];
};
async function findStory(items) {
  const key = storyKey(items);
  if (storyOrders.has(key)) return true;
  const answer = await universe('order', { parts: items.map(toPart) });
  if (answer.status !== 'ready' || !Array.isArray(answer.order) || answer.order.length < 2 || !Array.isArray(answer.unplaced)) return false;
  const ids = [...answer.order, ...answer.unplaced];
  if (ids.length !== items.length || [...new Set(ids)].sort().join('|') !== key) return false;
  if (storyOrders.size >= 24) storyOrders.delete(storyOrders.keys().next().value);
  storyOrders.set(key, answer);
  return true;
}
const directorCollection = source => source?.startsWith('director:');
const orderLabel = { release: 'По выходу', story: 'Хронология' };
const showOrder = model => !!model.record || !!model.collection;
marathonOrderControls = model => {
  if (!showOrder(model) || model.items.length < 2) return '<div data-mn-order hidden></div>';
  const source = model.record?.source || model.collection?.source;
  const mode = model.record?.order_mode || model.orderMode;
  return `<div data-mn-order class="mnorder">${directorCollection(source) ? '' : `
    <div class="seg" style="--n:2;--i:${mode === 'story' ? 1 : 0}" role="group" aria-label="Порядок просмотра">
    ${mode === 'manual' || !mode ? '' : '<i class="lamp"></i>'}
    ${Object.entries(orderLabel).map(([key, title]) => `<button type="button" class="${mode === key ? 'on' : ''}" data-mn-mode="${key}" aria-pressed="${mode === key}">${title}</button>`).join('')}</div>`}
    <p class="mnorder-note" data-mn-order-note role="status">${directorCollection(source) ? orderLabel.release : ''}</p>
    </div>`;
};
const markUnplaced = (screen, items, mode, rowData) => {
  if (mode !== 'story') return;
  const unplaced = storyOrders.get(storyKey(items))?.unplaced || [];
  for (const id of unplaced) {
    const meta = $(`[${rowData}="${CSS.escape(id)}"] .mb small`, screen);
    if (meta) meta.textContent += ' · Место не подтверждено';
  }
};
function refreshMarathonCards() {
  if (curId() !== 'savedCat' || S.cat !== 'movies') return;
  const screen = $('.screen.on[data-s="savedCat"]');
  if (!screen) return;
  const row = $('.mrow', screen);
  const add = row && $('[data-newmar]', row);
  if (add) {
    $$('[data-mar]', row).forEach(card => card.remove());
    add.insertAdjacentHTML('beforebegin', filmMarathonCards());
    instantImgs(row);
    bindFilmMarathons(row);
  }
  const grid = $('#fgrid', screen);
  if (!grid || S.fst !== 'done') return;
  $$('[data-mar]', grid).forEach(card => card.remove());
  const archive = marathonArchiveCards();
  if (archive) {
    $('.empty', grid)?.remove();
    grid.insertAdjacentHTML('afterbegin', archive);
  } else if (!grid.firstElementChild) {
    grid.innerHTML = filmGrid();
  }
  instantImgs(grid);
  bindFilmMarathons(grid);
}
async function loadMarathons() {
  const lease = libraryLease();
  const revision = marathonsRevision;
  marathonsPending = universe('lists');
  try {
    const answer = await marathonsPending;
    if (lease !== libraryLease() || !Array.isArray(answer.lists)) return;
    marathonsLoaded = true;
    if (revision !== marathonsRevision) {
      marathonsLoaded = false;
      return;
    }
    MARATHONS.splice(0, MARATHONS.length, ...answer.lists.map(makeMarathon));
    refreshMarathonCards();
  } catch {
    if (lease === libraryLease() && curId() === 'savedCat' && S.cat === 'movies') toast('Не удалось загрузить марафоны');
  } finally {
    if (lease === libraryLease()) {
      marathonsPending = null;
      if (revision !== marathonsRevision && !marathonsLoaded) void loadMarathons();
    }
  }
}
const rawMarathon = R.marathon;
R.marathon = () => {
  const m = marById(S.mar);
  return m ? rawMarathon({ ...m, items: orderItems(m.items, m.record.order_mode) }) : '<div class="glass empty">Марафон недоступен</div>';
};
const rawMarNew = bindMarNew;
bindMarNew = screen => {
  const draft = S.mnew;
  const title = $('#mnt', screen);
  const query = $('#mnq', screen);
  const shelf = $('#mnauto', screen);
  const results = $('#mnres', screen);
  const active = () => curId() === 'marnew' && S.mnew === draft && query.isConnected;
  let choices = [];
  let starters = [];
  let movies = new Map();
  let selectionMessage = '';
  let request = 0;
  let timer;
  const pending = new Set();
  const failed = new Set();
  const availableMovies = () => {
    const have = new Set(draft.items.map(item => item.i));
    return [...movies.values()].filter(item => !have.has(item.i)).slice(0, 8);
  };
  const renderMatches = () => mnRes(query.value, availableMovies(), false);
  const refresh = rawMarNew(screen, {
    localCollections: false, renderMatches, findMovie: id => movies.get(id) || FILMS.find(film => film.i === id),
  });
  const initialIds = () => draft.items.map(item => item.i).join('|');
  let orderedIds = initialIds();
  const repaintOrder = () => {
    const previous = $('[data-mn-order]', screen);
    const focused = previous.contains(document.activeElement);
    previous.outerHTML = marathonOrderControls(draft);
    bindOrder();
    if (focused) $('[data-mn-mode][aria-pressed="true"]', screen)?.focus({ preventScroll: true });
    markUnplaced(screen, draft.items, draft.orderMode, 'data-ci');
  };
  function renderChoices(reveal = false) {
    shelf.innerHTML = choices.map((choice, index) => {
      const art = (choice.preview || []).map(part => `<span class="mpa">${poster(catFilm(marathonItem(part)), 'sm')}</span>`).join('');
      return `<button type="button" class="glass mna${query.value.trim() ? ' hit' : ''}" data-mn-choice="${index}" aria-label="${esc2(choice.title)}"${draft.collectionBusy ? ' disabled' : ''}>
        ${art ? `<span class="mnas" aria-hidden="true">${art}</span>` : ''}<b>${esc2(choice.title)}</b><em>${Number(choice.count) || (directorCollection(choice.source) ? 'Фильмы' : '')}</em></button>`;
    }).join('');
    instantImgs(shelf);
    if (reveal) revealMarathonMatches(shelf, '.mna.hit');
  }
  function renderStatus() {
    const term = query.value.trim();
    const searching = !selectionMessage && term.length >= 2 && (timer !== undefined || pending.size > 0);
    showMarathonSearch(query, searching, selectionMessage || (
      failed.size === 2 ? 'Каталог недоступен. Повторите поиск' :
      failed.has('collections') ? 'Подборки сейчас недоступны' :
      failed.has('films') ? 'Поиск отдельных фильмов недоступен' :
      term.length >= 2 && !choices.length && !movies.size ? 'Ничего не нашлось' : ''
    ));
  }
  function resetSearch(immediate = false) {
    clearTimeout(timer);
    timer = undefined;
    const version = ++request;
    const lease = libraryLease();
    const term = query.value.trim(), key = norm(term);
    pending.clear();
    failed.clear();
    selectionMessage = '';
    choices = key ? starters.filter(choice => norm(choice.title).includes(key)) : starters;
    movies = new Map(key ? FILMS.filter(film => film.i && [film.t, film.record.originalTitle || '']
      .some(value => norm(value).includes(key))).map(film => [film.i, film]) : []);
    renderChoices();
    results.innerHTML = renderMatches();
    if (term.length === 1 || !term && starters.length) {
      renderStatus();
      return;
    }
    const current = () => active() && version === request && lease === libraryLease();
    async function lookup(kind, requestResult, applyResult) {
      pending.add(kind);
      renderStatus();
      try {
        const answer = await requestResult();
        if (current()) applyResult(answer);
      } catch {
        if (current()) failed.add(kind);
      } finally {
        if (current()) { pending.delete(kind); renderStatus(); }
      }
    }
    const start = () => {
      timer = undefined;
      if (!current()) return;
      void lookup('collections', () => findMarathonCollections(term, current), matches => {
        choices = matches;
        if (!term) starters = choices;
        renderChoices(Boolean(term));
      });
      if (term) void lookup('films', () => movieCall('movie_find', { query: term }), answer => {
        for (const match of (answer.found || []).map(catalogueItem)) if (match.i) movies.set(match.i, match);
        results.innerHTML = renderMatches();
        instantImgs(results);
        revealMarathonMatches(results, '.fsr');
      });
    };
    if (immediate) start();
    else {
      timer = setTimeout(start, 300);
      renderStatus();
    }
  }
  query.oninput = event => {
    if (!event.isComposing) resetSearch();
  };
  query.onkeydown = event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    resetSearch(true);
  };
  shelf.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-mn-choice]')) event.preventDefault();
  });
  shelf.addEventListener('click', async event => {
    const card = event.target.closest('[data-mn-choice]');
    const selected = card && choices[Number(card.dataset.mnChoice)];
    if (draft.collectionBusy || draft.saving || !selected) return;
    const operation = Symbol();
    draft.collectionBusy = operation;
    mnBar();
    card.disabled = true;
    const searchVersion = request;
    selectionMessage = 'Загружаю состав…';
    renderStatus();
    try {
      const found = await readMarathonCollection(selected);
      if (!active() || draft.collectionBusy !== operation) return;
      if (!found) { selectionMessage = 'В каталоге меньше двух подтверждённых частей'; return; }
      if (found.collection.source === draft.collection?.source && found.collection.key === storyKey(draft.items)) {
        selectionMessage = 'Эта подборка уже в марафоне';
        return;
      }
      nameMarathonCollection(draft, title, found.name);
      draft.collection = found.collection;
      draft.items = found.items;
      draft.orderMode = 'release';
      orderedIds = initialIds();
      refresh();
      repaintOrder();
      instantImgs(screen);
      if (request === searchVersion) {
        document.activeElement?.blur();
        kbShow(false);
      }
      sfx('pick');
      buzz(8);
      selectionMessage = found.limited ? 'Показаны первые 200 частей' : '';
    } catch {
      if (draft.collectionBusy === operation) selectionMessage = 'Не удалось загрузить состав. Нажмите на подборку ещё раз';
    } finally {
      if (draft.collectionBusy === operation) {
        draft.collectionBusy = null;
        if (active()) {
          if (request !== searchVersion) selectionMessage = '';
          renderChoices();
          renderStatus();
          mnBar();
        }
      }
    }
  });
  $('#mnreset').onclick = () => {
    if (!active() || draft.saving) return;
    clearMarathonComposition(draft, title);
    orderedIds = initialIds();
    selectionMessage = '';
    refresh();
    repaintOrder();
    renderChoices();
    renderStatus();
  };
  function bindOrder() {
    const panel = $('[data-mn-order]', screen);
    if (!panel) return;
    panel.onclick = async event => {
      const button = event.target.closest('[data-mn-mode]');
      const mode = button?.dataset.mnMode;
      if (!mode || draft.collectionBusy || draft.saving || draft.items.length < 2 || mode === draft.orderMode && initialIds() === orderedIds && (mode !== 'story' || storyOrders.has(storyKey(draft.items)))) return;
      const note = $('[data-mn-order-note]', panel);
      const expected = initialIds();
      const operation = Symbol();
      draft.collectionBusy = operation;
      mnBar();
      try {
        if (mode === 'story') {
          note.textContent = 'Проверяю хронологию…';
          if (!await findStory(draft.items)) {
            if (active()) note.textContent = 'Подтверждённой хронологии пока нет';
            return;
          }
        }
        if (!active() || draft.collectionBusy !== operation || expected !== initialIds()) return;
        draft.items = orderItems(draft.items, mode);
        draft.orderMode = mode;
        orderedIds = initialIds();
        refresh();
        repaintOrder();
      } catch {
        if (active()) note.textContent = 'Не удалось проверить хронологию. Нажмите ещё раз';
      } finally {
        if (draft.collectionBusy === operation) {
          draft.collectionBusy = null;
          if (active()) mnBar();
        }
      }
    };
  }
  draft.readOrderMode = () => initialIds() === orderedIds ? draft.orderMode || 'manual' : 'manual';
  bindOrder();
  resetSearch(true);
};
const rawMarBar = mnBar;
mnBar = () => {
  rawMarBar();
  const button = $('#mnsave');
  if (editingMarathon && S.mnew.items.length >= 2 && !S.mnew.saving) button.textContent = 'Сохранить марафон';
};
function replaceMarathon(row) {
  const m = makeMarathon(row);
  const i = MARATHONS.findIndex(item => item.id === m.id);
  if (i < 0) MARATHONS.unshift(m);
  else MARATHONS[i] = m;
  marathonsRevision++;
  return m;
}
saveMarathon = async () => {
  const draft = S.mnew;
  if (draft.items.length < 2 || draft.collectionBusy || draft.saving) return;
  const button = $('#mnsave');
  if (button.disabled) return;
  draft.saving = button.disabled = true;
  marathonDraft ||= crypto.randomUUID();
  const raw = editingMarathon?.record;
  const parts = draft.items.map(toPart);
  const collection = draft.collection?.key === storyKey(draft.items) ? draft.collection : null;
  const mode = draft.readOrderMode?.() || 'manual';
  try {
    const answer = await universe('save', { id: raw?.id || marathonDraft, version: raw?.version,
      title: draft.t.trim() || 'Новый марафон', parts, order_mode: mode,
      source: mode === 'manual' ? null : collection?.source || null, description: collection?.description || raw?.description,
      include_series: raw?.include_series, progress: raw?.progress });
    const m = replaceMarathon(answer.list);
    importedMarathons.add(m.id);
    void addMarathonFilms(m.items, part => m.seen.has(part.i) ? 'done' : 'want');
    if (editingMarathon && curId() === 'marnew') placeMarathonAfterMark(m, marathonComplete(editingMarathon));
    marathonDraft = editingMarathon = null;
    if (curId() === 'marnew') { S.mar = m.id; go('marathon'); }
    else refreshMarathonCards();
  } catch { if (curId() === 'marnew') toast('Не удалось сохранить марафон'); }
  finally {
    draft.saving = false;
    if (curId() === 'marnew' && S.mnew === draft) mnBar();
  }
};

const partCandidate = part => ({ ...part, i: part.i, record: {
  ...part.record, imdbUrl: 'https://www.imdb.com/title/' + part.i + '/',
  kpUrl: /^\d+$/.test(part.part?.kpId || '') ? 'https://www.kinopoisk.ru/' + (part.s ? 'series/' : 'film/') + part.part.kpId + '/' : '',
} });
// Фильмы марафона живут и в коллекции: недостающие добавляются одним сохранением, отмеченные — сразу «Посмотрел».
const importedMarathons = new Set();
async function addMarathonFilms(items, stageOf = () => 'want') {
  const seen = new Set();
  const rows = [];
  for (const part of items) {
    const candidate = partCandidate(part);
    if (!part.i || seen.has(part.i) || match(candidate)) continue;
    seen.add(part.i);
    rows.push({ id: newId(), fill: target => Object.assign(target, movieFields(candidate), { status: status[stageOf(part)], skipped: false }) });
  }
  return rows.length ? createRecords('movies', rows) : true;
}
function rateFilm(row) {
  const lease = libraryLease();
  const id = row.id;
  let score = 0;
  openSy(`<div class="syh lsheet">${esc2(titleOf(row))}<small>Посмотрел · как тебе?</small></div>
    <div class="glass frate-row mrate" role="slider" aria-label="Оценка" aria-valuemin="0" aria-valuemax="10" aria-valuenow="0" tabindex="0">
      <span class="stars">${starsHTML(0)}</span><b class="lit">—</b></div>
    <div class="mact"><button class="btn main" type="button" data-rate-save disabled>Оценить</button><button class="btn glass" type="button" data-rate-later>Позже</button></div>`, sheet => {
    const box = $('.mrate', sheet), stars = $('.stars', box), save = $('[data-rate-save]', sheet);
    const paint = value => {
      if (value === score) return;
      score = value;
      $$('i', stars).forEach((star, i) => star.classList.toggle('on', i < score));
      $('.lit', box).textContent = score || '—';
      box.setAttribute('aria-valuenow', score);
      save.disabled = !score;
      navigator.vibrate?.(4);
    };
    const at = event => { const r = stars.getBoundingClientRect(); return Math.max(1, Math.min(10, Math.ceil((event.clientX - r.left) / r.width * 10))); };
    let dragging = false, before = 0, startX = 0;
    stars.onpointerdown = event => { dragging = true; before = score; startX = event.clientX; stars.setPointerCapture?.(event.pointerId); paint(at(event)); };
    stars.onpointermove = event => { if (dragging) paint(at(event)); };
    stars.onpointerup = event => { if (dragging && before && score === before && Math.abs(event.clientX - startX) < 8) paint(0); dragging = false; };
    stars.onpointercancel = () => { dragging = false; };
    box.onkeydown = event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); paint(Math.max(1, Math.min(10, score + (event.key === 'ArrowRight' ? 1 : -1)))); }
    };
    $('[data-rate-later]', sheet).onclick = closeSy;
    save.onclick = async () => {
      if (!score) return;
      save.disabled = true;
      const value = score;
      closeSy();
      if (lease !== libraryLease()) return;
      if (!await saveRecord('movies', id, target => { target.rating = value; })) toast('Не удалось сохранить оценку');
      else { sfx('pick'); buzz(8); }
    };
  });
}
async function markFilmWatched(part) {
  const candidate = partCandidate(part);
  let row = match(candidate);
  if (!row) { await addMarathonFilms([part], () => 'done'); row = match(candidate); }
  else if (!row.skipped && phase[row.status] !== 'done') await saveRecord('movies', row.id, target => { target.status = status.done; });
  row = row && match(candidate);
  if (row && !row.skipped && !(Number(row.rating) > 0) && curId() === 'marathon') rateFilm(row);
}

function showMarathonPart(part) {
  const candidate = partCandidate(part);
  const movie = match(candidate);
  if (movie && !movie.skipped) { openFilm(rowId(movie.id)); return; }
  const lease = libraryLease();
  openSy(`<div class="syh">${esc2(part.t)}<small>${part.y || ''}</small></div>
    <div data-part-info></div><div class="mact"><button class="btn main" data-part-save>В «Хочу»</button>
    <button class="btn glass" data-part-open>Открыть в IMDb</button></div>`, sheet => {
    const info = $('[data-part-info]', sheet);
    $('[data-part-open]', sheet).onclick = () => openExternal(candidate.record.imdbUrl);
    $('[data-part-save]', sheet).onclick = async event => {
      const control = event.currentTarget;
      const id = await saveCandidate(candidate, 'want', control);
      if (id && control.isConnected && libraryLease() === lease) { closeSy(); openFilm(rowId(id)); }
    };
    void universe('part', { imdbId: part.i }).then(value => {
      if (libraryLease() !== lease || !info.isConnected) return;
      info.textContent = [value.genres?.join(', '), value.runtime_minutes ? value.runtime_minutes + ' мин' : '', value.plot].filter(Boolean).join(' · ');
    }).catch(() => {});
  });
}

bindMarathon = screen => {
  const m = marById(S.mar);
  if (!m) return;
  const list = $('#mlist', screen);
  const panel = $('[data-mn-order]', screen);
  const mode = m.record.order_mode;
  const active = () => curId() === 'marathon' && S.mar === m.id && list.isConnected;
  let busy = false;
  const note = $('[data-mn-order-note]', panel);
  async function changeOrder(next, persist) {
    if (busy) return;
    busy = true;
    try {
      if (next === 'story') {
        note.textContent = 'Проверяю хронологию…';
        if (!await findStory(m.items)) {
          if (active()) note.textContent = persist ? 'Подтверждённой хронологии пока нет' : 'Хронология недоступна. Ниже порядок выхода';
          return;
        }
      }
      if (!active()) return;
      if (persist) {
        const answer = await universe('save', { ...m.record, order_mode: next, parts: orderItems(m.items, next).map(toPart) });
        replaceMarathon(answer.list);
      }
      if (active()) refreshLibraryScreen('marathon');
    } catch {
      if (active()) note.textContent = persist ? 'Не удалось изменить порядок. Нажмите ещё раз' : 'Не удалось проверить хронологию. Ниже порядок выхода';
    } finally { busy = false; }
  }
  panel.onclick = event => {
    const next = event.target.closest('[data-mn-mode]')?.dataset.mnMode;
    if (next && (next !== mode || next === 'story' && !storyOrders.has(storyKey(m.items)))) void changeOrder(next, next !== mode);
  };
  if (mode === 'story' && note && !storyOrders.has(storyKey(m.items))) void changeOrder(mode, false);
  markUnplaced(screen, m.items, mode, 'data-mi');
  // Марафоны, созданные раньше, догружают свои фильмы в коллекцию при первом открытии.
  if (!importedMarathons.has(m.id)) { importedMarathons.add(m.id); void addMarathonFilms(m.items, part => m.seen.has(part.i) ? 'done' : 'want'); }
  for (const row of $$('[data-mi]', list)) {
    const heading = $('.mb', row);
    heading.setAttribute('role', 'button');
    heading.tabIndex = 0;
    heading.onkeydown = event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); heading.click(); } };
  }
  list.onclick = async event => {
    const row = event.target.closest('[data-mi]');
    if (!row || busy) return;
    const id = row.dataset.mi;
    const button = event.target.closest('[data-mchk]');
    if (!button) {
      const part = m.items.find(item => item.i === id);
      if (part) showMarathonPart(part);
      return;
    }
    busy = true;
    const watched = !m.seen.has(id);
    try {
      const raw = m.record;
      const answer = await universe('save', { id: raw.id, version: raw.version, title: raw.title, parts: raw.parts, source: raw.source,
        description: raw.description, order_mode: raw.order_mode, include_series: raw.include_series,
        progress: { ...raw.progress, [id]: watched } });
      const updated = replaceMarathon(answer.list);
      const part = m.items.find(item => item.i === id);
      if (watched && part) void markFilmWatched(part);
      if (curId() === 'marathon' && S.mar === m.id) {
        placeMarathonAfterMark(updated, marathonComplete(m));
        refreshLibraryScreen('marathon');
      } else refreshMarathonCards();
    } catch { toast('Не удалось сохранить отметку'); }
    finally { busy = false; }
  };
};

export function editMarathon() {
  const m = marById(S.mar);
  if (!m) return;
  openSy(`<div class="syh">Марафон</div><div class="mact"><button class="btn main" data-maredit>Изменить</button>
    <button class="btn glass" data-mardelete>Удалить</button></div>`, sheet => {
    $('[data-maredit]', sheet).onclick = () => {
      editingMarathon = m;
      S.mnew = { t: m.record.title, items: orderItems(m.items, m.record.order_mode).slice(), orderMode: m.record.order_mode,
        collection: { source: m.record.source, key: storyKey(m.items), description: m.record.description } };
      closeSy();
      go('marnew');
    };
    const remove = $('[data-mardelete]', sheet);
    remove.onclick = async () => {
      if (remove.dataset.confirm !== 'yes') { remove.dataset.confirm = 'yes'; remove.textContent = 'Подтвердить удаление'; return; }
      remove.disabled = true;
      try {
        await universe('delete', { id: m.record.id, version: m.record.version });
        MARATHONS.splice(MARATHONS.indexOf(m), 1);
        marathonsRevision++;
        closeSy();
        if (curId() === 'marathon') pop();
        else refreshMarathonCards();
      } catch { toast('Не удалось удалить марафон'); }
      finally { remove.disabled = false; }
    };
  });
}

